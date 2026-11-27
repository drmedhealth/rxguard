/**
 * Interaction analysis pipeline:
 * 1. fetch an FDA label per medication (openFDA, cached)
 * 2. build grounded excerpts focused on the other medications
 * 3. ask the model for pairwise findings and, in parallel, lifestyle and
 *    condition-aware notes
 * 4. resolve ids, verify citations, sort by severity
 */
import {
  ContextLLMOutputSchema,
  InteractionLLMOutputSchema,
  type InteractionReport,
  type LabelSource,
  type Medication,
  type Profile,
} from "@/domain/schemas";
import type { LLMProvider } from "@/lib/ai";
import {
  buildMedGrounding,
  CONTEXT_SECTIONS,
  CONTEXT_TERMS,
  type GroundedMed,
  INTERACTION_SECTIONS,
  type MedGrounding,
} from "./grounding";
import { type DrugLabel, fetchLabel } from "./openfda";
import { generatePairs } from "./pairs";
import { contextMessages, interactionMessages } from "./prompts";
import { countUnresolvedFindings, type RefIndex, resolveFindings, resolveMedRefs } from "./verify";

export type AnalysisStage = "labels" | "analyzing" | "done";

export interface AnalyzeOptions {
  signal?: AbortSignal;
  onStage?: (stage: AnalysisStage) => void;
  /** Injected for tests. */
  labelFetcher?: (ingredient: string, signal?: AbortSignal) => Promise<DrugLabel | null>;
}

interface LabelLookup {
  label: DrugLabel | null;
  /** True when at least one lookup errored and none succeeded. */
  failed: boolean;
}

/** Fetches the first available label among a medication's ingredients. */
async function labelFor(
  med: Medication,
  fetcher: NonNullable<AnalyzeOptions["labelFetcher"]>,
  signal?: AbortSignal,
): Promise<LabelLookup> {
  const names = med.ingredients.length > 0 ? med.ingredients : [med.name];
  let failed = false;
  for (const name of names) {
    try {
      const label = await fetcher(name, signal);
      if (label) return { label, failed: false };
    } catch (error) {
      if (signal?.aborted) throw error;
      failed = true;
      console.warn(`[openfda] label lookup failed for ${name}`, error);
    }
  }
  return { label: null, failed };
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
  { signal, onStage, labelFetcher = fetchLabel }: AnalyzeOptions = {},
): Promise<InteractionReport> {
  onStage?.("labels");
  const lookups = await Promise.all(meds.map((med) => labelFor(med, labelFetcher, signal)));
  const grounded: GroundedMed[] = meds.map((med, i) => ({
    med,
    ref: `m${i + 1}`,
    label: lookups[i]?.label ?? null,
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

  onStage?.("analyzing");
  const interactionIndex: RefIndex = { toId, grounding: interactionGrounding };
  const contextIndex: RefIndex = { toId, grounding: contextGrounding };

  const textsOf = (map: Map<string, MedGrounding>) => [...map.values()].map((g) => g.text);
  const [interactionOut, contextOut] = await Promise.all([
    pairs.length > 0
      ? provider.generateJSON(
          InteractionLLMOutputSchema,
          interactionMessages(
            textsOf(interactionGrounding),
            pairs.map((p) => ({ a: toRef.get(p.a.id) ?? "", b: toRef.get(p.b.id) ?? "" })),
          ),
          [],
          { signal, schemaName: "interaction_findings" },
        )
      : Promise.resolve({
          findings: [],
          summary: "Add at least two medications to check interactions.",
        }),
    provider.generateJSON(
      ContextLLMOutputSchema,
      contextMessages(textsOf(contextGrounding), profile),
      [],
      {
        signal,
        schemaName: "context_notes",
      },
    ),
  ]);

  const sources: LabelSource[] = grounded.flatMap((g) =>
    g.label
      ? [
          {
            medId: g.med.id,
            title: g.label.title,
            setId: g.label.setId,
            effectiveTime: g.label.effectiveTime,
            sections: Object.keys(g.label.sections) as LabelSource["sections"],
          },
        ]
      : [],
  );

  const allowedPairs = new Set(pairs.map((p) => p.key));
  onStage?.("done");
  return {
    generatedAt: new Date().toISOString(),
    provider: provider.id,
    model: provider.model,
    isDemo: false,
    medIds: meds.map((m) => m.id),
    pairsChecked: pairs.length,
    findings: resolveFindings(interactionOut.findings, interactionIndex, allowedPairs),
    lifestyle: resolveMedRefs(contextOut.lifestyle, contextIndex),
    conditionAlerts: resolveMedRefs(contextOut.conditionAlerts, contextIndex),
    sources,
    unresolvedFindings: countUnresolvedFindings(
      interactionOut.findings,
      interactionIndex,
      allowedPairs,
    ),
    labelErrors: meds.filter((_, i) => lookups[i]?.failed).map((m) => m.id),
    inputKey: reportInputKey(meds, profile),
    summary: interactionOut.summary,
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
