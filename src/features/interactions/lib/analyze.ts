/**
 * Interaction analysis pipeline:
 * 1. fetch an FDA label per ingredient (openFDA, cached), so combination
 *    products are grounded in every ingredient's label
 * 2. build grounded excerpts focused on the other medications
 * 3. ask the model for pairwise findings (in batches for long lists) and, in
 *    parallel, lifestyle and condition-aware notes
 * 4. resolve ids, verify citations, merge batches, sort by severity
 */
import {
  ContextLLMOutputSchema,
  InteractionLLMOutputSchema,
  type InteractionReport,
  type LabelSource,
  type Medication,
  type Profile,
  type ReportFinding,
  SEVERITIES,
} from "@/domain/schemas";
import type { LLMProvider } from "@/lib/ai";
import {
  buildMedGrounding,
  CONTEXT_SECTIONS,
  CONTEXT_TERMS,
  type GroundedMed,
  INTERACTION_SECTIONS,
  LABEL_PART_SEPARATOR,
  type MedGrounding,
} from "./grounding";
import { type DrugLabel, fetchLabel } from "./openfda";
import { generatePairs, type Pair } from "./pairs";
import { contextMessages, interactionMessages } from "./prompts";
import { countBySeverity, SEVERITY_RANK, sortBySeverity } from "./severity";
import { countUnresolvedFindings, type RefIndex, resolveFindings, resolveMedRefs } from "./verify";

export type AnalysisStage = "labels" | "analyzing" | "done";

export interface AnalyzeOptions {
  signal?: AbortSignal;
  onStage?: (stage: AnalysisStage) => void;
  /** Called as model calls finish: `done` of `total` calls (pair batches + context). */
  onProgress?: (done: number, total: number) => void;
  /** Injected for tests. */
  labelFetcher?: (ingredient: string, signal?: AbortSignal) => Promise<DrugLabel | null>;
  /** Pairs per model call; long lists are split so answers are not truncated. */
  pairsPerBatch?: number;
}

/** Pairs sent in one model call. 45 pairs (10 medications) become 3 calls. */
export const PAIRS_PER_BATCH = 18;
/** Model calls in flight at once, to stay friendly to provider rate limits. */
const BATCH_CONCURRENCY = 2;

interface LabelLookup {
  /** One label per ingredient that has one (merged for grounding). */
  labels: DrugLabel[];
  /** True when lookups errored and no label at all was found. */
  failed: boolean;
  /** Ingredients of a multi-ingredient product with no label (missing or errored). */
  gaps: string[];
}

type LabelFetcher = (ingredient: string) => Promise<DrugLabel | null>;

/** Pure: merges per-ingredient labels into one label for grounding. */
export function mergeLabels(labels: readonly DrugLabel[]): DrugLabel | null {
  const [first] = labels;
  if (!first) return null;
  if (labels.length === 1) return first;
  const sections: DrugLabel["sections"] = {};
  for (const label of labels) {
    for (const [section, text] of Object.entries(label.sections) as Array<
      [keyof DrugLabel["sections"], string]
    >) {
      const existing = sections[section];
      sections[section] = existing ? `${existing}${LABEL_PART_SEPARATOR}${text}` : text;
    }
  }
  return {
    title: labels.map((l) => l.title).join(" + "),
    setId: first.setId,
    effectiveTime: first.effectiveTime,
    sections,
  };
}

/**
 * Fetches a label for every ingredient of a medication (a combination product
 * such as acetaminophen/hydrocodone needs both labels). Lookups are shared
 * across medications through `fetchOnce`, so each ingredient is fetched once.
 */
async function labelsFor(
  med: Medication,
  fetchOnce: LabelFetcher,
  signal?: AbortSignal,
): Promise<LabelLookup> {
  const seen = new Set<string>();
  const names = (med.ingredients.length > 0 ? med.ingredients : [med.name]).filter((name) => {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const labels: DrugLabel[] = [];
  const missing: string[] = [];
  let errored = false;
  for (const name of names) {
    try {
      const label = await fetchOnce(name);
      if (label) labels.push(label);
      else missing.push(name);
    } catch (error) {
      if (signal?.aborted) throw error;
      errored = true;
      missing.push(name);
      console.warn(`[openfda] label lookup failed for ${name}`, error);
    }
  }
  return {
    labels,
    failed: labels.length === 0 && errored,
    gaps: labels.length > 0 && names.length > 1 ? missing : [],
  };
}

/** Pure: splits items into batches of at most `size`. */
export function batchPairs<T>(pairs: readonly T[], size = PAIRS_PER_BATCH): T[][] {
  const step = Math.max(1, Math.floor(size));
  const batches: T[][] = [];
  for (let i = 0; i < pairs.length; i += step) batches.push(pairs.slice(i, i + step));
  return batches;
}

/** Runs async tasks with at most `limit` in flight, preserving result order. */
async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Pure: overall summary for a check that was split across several model calls. */
export function batchedSummary(
  findings: readonly ReportFinding[],
  meds: readonly Medication[],
  pairsChecked: number,
  batches: number,
): string {
  const name = (id: string) => meds.find((m) => m.id === id)?.name ?? "a medication";
  const counts = countBySeverity(findings.map((f) => f.severity));
  const intro = `Checked ${pairsChecked} pairs in ${batches} parts.`;
  if (findings.length === 0) {
    return `${intro} No clinically relevant interactions were identified. This is not a guarantee that the combination is safe; keep your pharmacist informed about everything you take.`;
  }
  const parts = SEVERITIES.filter((s) => counts[s] > 0).map((s) => `${counts[s]} ${s}`);
  const top = findings
    .slice(0, 3)
    .map((f) => `${name(f.medAId)} + ${name(f.medBId)} (${f.title})`)
    .join("; ");
  return `${intro} Found ${parts.join(", ")} interaction${findings.length === 1 ? "" : "s"}. Most important: ${top}.`;
}

/**
 * Order-independent fingerprint of everything an analysis depends on: the
 * medications' identity and composition, and the patient profile.
 */
export function reportInputKey(meds: readonly Medication[], profile: Profile): string {
  const medParts = meds
    .map((m) =>
      [
        m.id,
        m.name.trim().toLowerCase(),
        m.strength.trim().toLowerCase(),
        m.rxcui ?? "",
        [...m.ingredients]
          .map((i) => i.trim().toLowerCase())
          .sort()
          .join("+"),
      ].join("|"),
    )
    .sort();
  const profilePart = JSON.stringify([
    profile.age,
    profile.sex,
    profile.weightKg,
    profile.pregnancy,
    profile.kidney,
    profile.liver,
    [...profile.allergies].map((a) => a.trim().toLowerCase()).sort(),
    [...profile.conditions].map((c) => c.trim().toLowerCase()).sort(),
  ]);
  return `${medParts.join(";")}#${profilePart}`;
}

export async function analyzeInteractions(
  provider: LLMProvider,
  meds: Medication[],
  profile: Profile,
  {
    signal,
    onStage,
    onProgress,
    labelFetcher = fetchLabel,
    pairsPerBatch = PAIRS_PER_BATCH,
  }: AnalyzeOptions = {},
): Promise<InteractionReport> {
  onStage?.("labels");
  const memo = new Map<string, Promise<DrugLabel | null>>();
  const fetchOnce: LabelFetcher = (ingredient) => {
    const key = ingredient.trim().toLowerCase();
    let pending = memo.get(key);
    if (!pending) {
      pending = labelFetcher(ingredient, signal);
      memo.set(key, pending);
    }
    return pending;
  };
  const lookups = await Promise.all(meds.map((med) => labelsFor(med, fetchOnce, signal)));
  const grounded: GroundedMed[] = meds.map((med, i) => ({
    med,
    ref: `m${i + 1}`,
    label: mergeLabels(lookups[i]?.labels ?? []),
  }));

  const interactionGrounding = new Map<string, MedGrounding>();
  const contextGrounding = new Map<string, MedGrounding>();
  for (const item of grounded) {
    const others = meds.filter((m) => m.id !== item.med.id);
    interactionGrounding.set(item.med.id, buildMedGrounding(item, others, INTERACTION_SECTIONS));
    contextGrounding.set(
      item.med.id,
      buildMedGrounding(item, others, CONTEXT_SECTIONS, 900, CONTEXT_TERMS),
    );
  }
  const toId = new Map(grounded.map((g) => [g.ref, g.med.id]));
  const toRef = new Map(grounded.map((g) => [g.med.id, g.ref]));
  const pairs = generatePairs(meds);
  const batches = batchPairs(pairs, pairsPerBatch);

  onStage?.("analyzing");
  const interactionIndex: RefIndex = { toId, grounding: interactionGrounding };
  const contextIndex: RefIndex = { toId, grounding: contextGrounding };
  const totalCalls = batches.length + 1;
  let doneCalls = 0;
  const finished = <T>(value: T): T => {
    doneCalls += 1;
    onProgress?.(doneCalls, totalCalls);
    return value;
  };
  onProgress?.(0, totalCalls);

  const runBatch = async (batch: Pair<Medication>[]) => {
    // Only the medications that appear in this batch are sent with it.
    const ids = new Set(batch.flatMap((p) => [p.a.id, p.b.id]));
    const texts = meds
      .filter((m) => ids.has(m.id))
      .map((m) => interactionGrounding.get(m.id)?.text ?? "");
    const out = await provider.generateJSON(
      InteractionLLMOutputSchema,
      interactionMessages(
        texts,
        batch.map((p) => ({ a: toRef.get(p.a.id) ?? "", b: toRef.get(p.b.id) ?? "" })),
      ),
      [],
      { signal, schemaName: "interaction_findings" },
    );
    const allowed = new Set(batch.map((p) => p.key));
    return finished({
      findings: resolveFindings(out.findings, interactionIndex, allowed),
      unresolved: countUnresolvedFindings(out.findings, interactionIndex, allowed),
      summary: out.summary,
    });
  };

  const [batchResults, contextOut] = await Promise.all([
    mapLimited(batches, BATCH_CONCURRENCY, runBatch),
    provider
      .generateJSON(
        ContextLLMOutputSchema,
        contextMessages(
          [...contextGrounding.values()].map((g) => g.text),
          profile,
        ),
        [],
        { signal, schemaName: "context_notes" },
      )
      .then(finished),
  ]);

  // Merge batches, keeping the most severe statement per pair.
  const byPair = new Map<string, ReportFinding>();
  for (const finding of batchResults.flatMap((b) => b.findings)) {
    const existing = byPair.get(finding.pairKey);
    if (!existing || SEVERITY_RANK[finding.severity] > SEVERITY_RANK[existing.severity]) {
      byPair.set(finding.pairKey, finding);
    }
  }
  const findings = sortBySeverity([...byPair.values()]);
  const summary =
    pairs.length === 0
      ? "Add at least two medications to check interactions."
      : batchResults.length === 1
        ? (batchResults[0]?.summary ?? "")
        : batchedSummary(findings, meds, pairs.length, batchResults.length);

  const sources: LabelSource[] = grounded.flatMap((g, i) =>
    (lookups[i]?.labels ?? []).map((label) => ({
      medId: g.med.id,
      title: label.title,
      setId: label.setId,
      effectiveTime: label.effectiveTime,
      sections: Object.keys(label.sections) as LabelSource["sections"],
    })),
  );

  onStage?.("done");
  return {
    generatedAt: new Date().toISOString(),
    provider: provider.id,
    model: provider.model,
    isDemo: false,
    medIds: meds.map((m) => m.id),
    pairsChecked: pairs.length,
    findings,
    lifestyle: resolveMedRefs(contextOut.lifestyle, contextIndex),
    conditionAlerts: resolveMedRefs(contextOut.conditionAlerts, contextIndex),
    sources,
    unresolvedFindings: batchResults.reduce((sum, b) => sum + b.unresolved, 0),
    labelErrors: meds.filter((_, i) => lookups[i]?.failed).map((m) => m.id),
    labelGaps: meds.flatMap((med, i) =>
      (lookups[i]?.gaps ?? []).map((ingredient) => ({ medId: med.id, ingredient })),
    ),
    inputKey: reportInputKey(meds, profile),
    summary,
  };
}

/**
 * True when the report no longer matches the current medication list or
 * profile: a medication was added, removed or edited (name, strength,
 * ingredients), or the profile changed.
 */
export function isReportStale(
  report: InteractionReport,
  meds: Medication[],
  profile?: Profile,
): boolean {
  const current = new Set(meds.map((m) => m.id));
  if (report.medIds.length !== current.size || report.medIds.some((id) => !current.has(id))) {
    return true;
  }
  // Older reports carry no fingerprint: fall back to the id comparison above.
  if (!report.inputKey || !profile) return false;
  return report.inputKey !== reportInputKey(meds, profile);
}
