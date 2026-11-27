import type { Frequency, LabelScan, Medication } from "@/domain/schemas";
import { defaultTimesFor, normalizeTimes } from "@/features/schedule/lib/schedule";
import { ClockTimeSchema, NO_PRN_LIMITS } from "@/domain/schemas";
import { titleCase } from "@/lib/utils";

const STRENGTH =
  /(\d+(?:\.\d+)?\s*(?:MG|MCG|G|ML|UNT|UNITS?|%|MEQ)(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?(?:ML|ACTUAT|HR|G|MG))?)/i;
const DOSE_FORMS =
  /\b(extended release|delayed release|chewable|disintegrating|oral|tablet|capsule|injectable|injection|topical|inhal\w*|dry powder|metered dose|transdermal|ophthalmic|nasal|rectal|vaginal)\b.*$/i;

/** Release type from the dose form, kept because ER and IR products differ. */
function releaseSuffix(text: string, hours: string | undefined): string {
  if (/extended release/i.test(text)) return hours ? ` ER (${hours} hr)` : " ER";
  if (/delayed release/i.test(text)) return " DR";
  return hours ? ` (${hours} hr)` : "";
}

/**
 * Pure: turns an RxNorm name into a readable display name and strength.
 * Handles single and combination products, brand names in brackets and the
 * "12 HR"/"24 HR" prefix of extended-release products:
 *
 * - "warfarin sodium 5 MG Oral Tablet [Coumadin]" -> "Warfarin Sodium (Coumadin)", "5 mg"
 * - "acetaminophen 325 MG / hydrocodone bitartrate 5 MG Oral Tablet [Norco]"
 *   -> "Acetaminophen / Hydrocodone Bitartrate (Norco)", "325 mg / 5 mg"
 * - "24 HR metformin hydrochloride 500 MG Extended Release Oral Tablet"
 *   -> "Metformin Hydrochloride ER (24 hr)", "500 mg"
 */
export function splitRxNormName(raw: string): { name: string; strength: string } {
  const brand = /\[([^\]]+)\]/.exec(raw)?.[1]?.trim();
  let text = raw
    .replace(/\[[^\]]+\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Packs ("{21 (...) } Pack") are rare in search results; keep the readable part.
  text = text.replace(/[{}]/g, "").trim();
  const hours = /^(\d+)\s*HR\s+/i.exec(text)?.[1];
  if (hours) text = text.replace(/^(\d+)\s*HR\s+/i, "");
  const release = releaseSuffix(text, hours);

  // Ingredients are separated by " / " (with spaces); "250 MG/5ML" has none.
  const parts = text.split(/\s+\/\s+/);
  const names: string[] = [];
  const strengths: string[] = [];
  for (const part of parts) {
    const match = STRENGTH.exec(part);
    if (match) {
      names.push(part.slice(0, match.index).trim());
      strengths.push(match[1]?.replace(/\s+/g, " ").toLowerCase() ?? "");
    } else {
      names.push(part.replace(DOSE_FORMS, "").trim());
    }
  }
  const cleanNames = names.map((n) => n.replace(DOSE_FORMS, "").trim()).filter(Boolean);
  const base = cleanNames.length > 0 ? cleanNames.map(titleCase).join(" / ") : titleCase(text);
  const name = `${base}${release}`;
  return { name: brand ? `${name} (${brand})` : name, strength: strengths.join(" / ") };
}

export type MedDraft = Omit<Medication, "id" | "addedAt"> & { id?: string };

export function emptyDraft(): MedDraft {
  return {
    name: "",
    rxcui: null,
    ingredients: [],
    strength: "",
    dose: "1 tablet",
    frequency: "once-daily",
    times: defaultTimesFor("once-daily"),
    instructions: "",
    source: "manual",
    prn: NO_PRN_LIMITS,
    supply: null,
  };
}

/** Pure: converts a vision label scan into an editable draft. */
export function draftFromScan(scan: LabelScan): MedDraft {
  const validTimes = scan.times.filter((t) => ClockTimeSchema.safeParse(t).success);
  const frequency: Frequency = scan.frequency;
  return {
    ...emptyDraft(),
    name: titleCase(scan.drugName.trim()),
    strength: scan.strength.trim(),
    dose: scan.dose.trim() || "1 tablet",
    frequency,
    times: validTimes.length > 0 ? normalizeTimes(validTimes) : defaultTimesFor(frequency),
    instructions: scan.instructions.trim(),
    source: "scan",
  };
}
