import type { Frequency, LabelScan, Medication } from "@/domain/schemas";
import { defaultTimesFor, normalizeTimes } from "@/features/schedule/lib/schedule";
import { ClockTimeSchema } from "@/domain/schemas";
import { titleCase } from "@/lib/utils";

const STRENGTH =
  /(\d+(?:\.\d+)?\s*(?:MG|MCG|G|ML|UNT|UNITS?|%|MEQ)(?:\s*\/\s*(?:\d+(?:\.\d+)?\s*)?(?:ML|ACTUAT|HR|G))?)/i;
const DOSE_FORMS =
  /\b(oral tablet|oral capsule|delayed release oral capsule|extended release oral tablet|oral solution|oral suspension|chewable tablet|tablet|capsule|injection|topical cream|inhalation)\b.*$/i;

/**
 * Pure: splits an RxNorm name such as "warfarin sodium 5 MG Oral Tablet [Coumadin]"
 * into a readable display name and a strength.
 */
export function splitRxNormName(raw: string): { name: string; strength: string } {
  const brand = /\[([^\]]+)\]/.exec(raw)?.[1];
  const withoutBrand = raw.replace(/\[[^\]]+\]/g, "").trim();
  const strengthMatch = STRENGTH.exec(withoutBrand);
  const strength = strengthMatch?.[1]?.replace(/\s+/g, " ").toLowerCase() ?? "";
  const base = (
    strengthMatch
      ? withoutBrand.slice(0, strengthMatch.index)
      : withoutBrand.replace(DOSE_FORMS, "")
  )
    .replace(/\s+/g, " ")
    .trim();
  const name = titleCase(base || withoutBrand);
  return { name: brand ? `${name} (${brand})` : name, strength };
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
