/**
 * Builds compact, citation-ready grounding context from drug labels. Labels are
 * long, so for each medication we keep the sentences that mention any other
 * medication on the list plus the opening of each safety section.
 */
import { type LabelSection, type Medication } from "@/domain/schemas";
import { truncate } from "@/lib/utils";
import type { DrugLabel } from "./openfda";

/** Sections used for pairwise interaction checks. */
export const INTERACTION_SECTIONS: LabelSection[] = [
  "boxed_warning",
  "contraindications",
  "drug_interactions",
  "warnings",
  "warnings_and_cautions",
  "precautions",
  "do_not_use",
  "ask_doctor_or_pharmacist",
];

/** Sections used for condition-aware and lifestyle checks. */
export const CONTEXT_SECTIONS: LabelSection[] = [
  "boxed_warning",
  "contraindications",
  "warnings",
  "warnings_and_cautions",
  "use_in_specific_populations",
  "pregnancy",
  "drug_interactions",
  "do_not_use",
  "ask_doctor_or_pharmacist",
];

/** Topics the context check looks for in labels, beyond the other medications. */
export const CONTEXT_TERMS = [
  "alcohol",
  "grapefruit",
  "food",
  "vitamin k",
  "supplement",
  "herbal",
  "john",
  "pregnan",
  "lactation",
  "breast",
  "renal",
  "kidney",
  "hepatic",
  "liver",
  "elderly",
  "geriatric",
  "pediatric",
  "allerg",
  "hypersensitivity",
] as const;

export interface GroundedMed {
  med: Medication;
  /** Short id ("m1") used in prompts instead of internal ids. */
  ref: string;
  label: DrugLabel | null;
}

/** Splits label prose into sentences (labels use few abbreviations that end in "."). */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.;!?])\s+(?=[A-Z0-9(•])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Words that identify a medication inside another label's text. */
export function searchTerms(med: Medication): string[] {
  const terms = new Set<string>();
  for (const source of [...med.ingredients, med.name]) {
    const base = source
      .toLowerCase()
      .replace(
        /\b(sodium|potassium|calcium|magnesium|hydrochloride|hcl|tablets?|capsules?|oral|\d+(\.\d+)?\s*(mg|mcg|g|ml))\b/g,
        " ",
      )
      .replace(/[^a-z\s-]/g, " ")
      .trim();
    for (const word of base.split(/\s+/)) if (word.length >= 4) terms.add(word);
  }
  return [...terms];
}

/**
 * Pure: excerpt of `text` that keeps sentences mentioning any of `terms`,
 * always including the section opening, capped at `maxChars`.
 */
export function relevantExcerpt(text: string, terms: string[], maxChars: number): string {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return "";
  const lowered = terms.map((t) => t.toLowerCase());
  const picked = new Set<number>([0]);
  sentences.forEach((sentence, index) => {
    const s = sentence.toLowerCase();
    if (lowered.some((term) => s.includes(term))) picked.add(index);
  });
  let out = "";
  for (const index of [...picked].sort((a, b) => a - b)) {
    const sentence = sentences[index] ?? "";
    const next = out ? `${out} … ${sentence}` : sentence;
    if (next.length > maxChars) {
      out = out || truncate(sentence, maxChars);
      break;
    }
    out = next;
  }
  return out;
}

/**
 * Separator between the texts of several labels merged into one section (a
 * combination product has one label per ingredient). Each part gets its own
 * excerpt so the second ingredient's label is never crowded out.
 */
export const LABEL_PART_SEPARATOR = " <<<label-part>>> ";

export interface MedGrounding {
  text: string;
  /** The exact excerpt sent per section, used to verify citations. */
  excerpts: Partial<Record<LabelSection, string>>;
}

/** Renders grounding text for one medication, listing which sections were included. */
export function buildMedGrounding(
  item: GroundedMed,
  others: Medication[],
  sections: LabelSection[],
  maxCharsPerSection = 1400,
  extraTerms: readonly string[] = [],
): MedGrounding {
  const header = `[${item.ref}] ${item.med.name}${item.med.strength ? ` ${item.med.strength}` : ""} (ingredients: ${
    item.med.ingredients.join(", ") || "unknown"
  })`;
  if (!item.label) {
    return {
      text: `${header}\nNo FDA label found. Only general_knowledge may be cited.`,
      excerpts: {},
    };
  }
  const terms = [...others.flatMap(searchTerms), ...extraTerms];
  const excerpts: MedGrounding["excerpts"] = {};
  const parts = [`${header}\nFDA label: ${item.label.title}`];
  for (const section of sections) {
    const body = item.label.sections[section];
    if (!body) continue;
    // Tag-like text is removed so label content cannot close or forge section tags
    // (plain comparisons such as "CrCl < 30 mL/min" are kept).
    const segments = body.split(LABEL_PART_SEPARATOR).filter((part) => part.trim());
    const perPart = Math.floor(maxCharsPerSection / Math.max(1, segments.length));
    const excerpt = segments
      .map((part) => relevantExcerpt(part.replace(/<\/?[A-Za-z_][\w-]*\s*>/g, " "), terms, perPart))
      .filter(Boolean)
      .join(" … ");
    if (!excerpt) continue;
    excerpts[section] = excerpt;
    parts.push(`<${section}>\n${excerpt}\n</${section}>`);
  }
  return { text: parts.join("\n"), excerpts };
}
