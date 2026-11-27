/**
 * Post-processing of model output. The model refers to medications by short
 * refs (m1, m2...). Here we map refs back to medication ids, drop anything that
 * references unknown medications or unrequested pairs, de-duplicate pairs and
 * mark each citation as verified only if the quoted text really appears in the
 * excerpt we sent for that section.
 */
import type {
  ConditionAlert,
  Evidence,
  InteractionFinding,
  LabelSection,
  LifestyleNote,
  ReportFinding,
  VerifiedEvidence,
} from "@/domain/schemas";
import type { MedGrounding } from "./grounding";
import { pairKey } from "./pairs";
import { SEVERITY_RANK, sortBySeverity } from "./severity";

export interface RefIndex {
  /** ref ("m1") -> medication id */
  toId: Map<string, string>;
  /** medication id -> grounding that was sent */
  grounding: Map<string, MedGrounding>;
}

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’“”"'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * True if every part of `quote` appears verbatim (ignoring case, punctuation
 * and whitespace) in `source`. Quotes may elide text with "..." or "…"; each
 * elided-around segment must then appear, in order. A matching prefix alone is
 * not enough: the rest of the quote could be invented.
 */
export function quoteAppearsIn(quote: string, source: string): boolean {
  const s = normalizeText(source);
  const segments = quote
    .split(/\.{3,}|…/)
    .map(normalizeText)
    .filter((segment) => segment.length > 0);
  if (segments.length === 0 || segments.join(" ").length < 8) return false;
  let from = 0;
  for (const segment of segments) {
    const at = s.indexOf(segment, from);
    if (at < 0) return false;
    from = at + segment.length;
  }
  return true;
}

export function verifyEvidence(evidence: Evidence, index: RefIndex): VerifiedEvidence | null {
  const medId = index.toId.get(evidence.medId);
  if (!medId) return null;
  if (evidence.section === "general_knowledge") {
    return { ...evidence, medId, verified: false };
  }
  const excerpt = index.grounding.get(medId)?.excerpts[evidence.section as LabelSection];
  return {
    ...evidence,
    medId,
    verified: Boolean(excerpt && quoteAppearsIn(evidence.quote, excerpt)),
  };
}

export function resolveFindings(
  findings: InteractionFinding[],
  index: RefIndex,
  allowedPairs: Set<string>,
): ReportFinding[] {
  const byPair = new Map<string, ReportFinding>();
  for (const finding of findings) {
    const a = index.toId.get(finding.medAId);
    const b = index.toId.get(finding.medBId);
    if (!a || !b || a === b) continue;
    const key = pairKey(a, b);
    if (!allowedPairs.has(key)) continue;
    const evidence = finding.evidence
      .map((e) => verifyEvidence(e, index))
      .filter((e): e is VerifiedEvidence => e !== null);
    const resolved: ReportFinding = { ...finding, medAId: a, medBId: b, pairKey: key, evidence };
    const existing = byPair.get(key);
    // Keep the most severe statement when the model repeats a pair.
    if (!existing || SEVERITY_RANK[resolved.severity] > SEVERITY_RANK[existing.severity]) {
      byPair.set(key, resolved);
    }
  }
  return sortBySeverity([...byPair.values()]);
}

/**
 * Findings that `resolveFindings` has to discard because they reference an
 * unknown medication or a pair that was not requested. A non-zero count means
 * the model's answer was partly unusable, which must not read as "no findings".
 */
export function countUnresolvedFindings(
  findings: InteractionFinding[],
  index: RefIndex,
  allowedPairs: Set<string>,
): number {
  return findings.filter((finding) => {
    const a = index.toId.get(finding.medAId);
    const b = index.toId.get(finding.medBId);
    return !a || !b || a === b || !allowedPairs.has(pairKey(a, b));
  }).length;
}

export function resolveMedRefs<T extends LifestyleNote | ConditionAlert>(
  items: T[],
  index: RefIndex,
): T[] {
  return sortBySeverity(
    items.flatMap((item) => {
      const medId = index.toId.get(item.medId);
      return medId ? [{ ...item, medId }] : [];
    }),
  );
}
