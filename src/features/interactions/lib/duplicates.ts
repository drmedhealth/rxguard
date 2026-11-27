/**
 * Deterministic duplicate-therapy checks. These need no AI model and no
 * network: they compare RxCUIs, names and active ingredients on the list.
 *
 * - same product listed twice (same RxCUI or same name)
 * - the same active ingredient in more than one product (e.g. Tylenol + Norco
 *   both contain acetaminophen)
 * - two products from the same drug class (e.g. two NSAIDs)
 * - total daily acetaminophen, when it can be computed
 */
import type { Medication, Severity } from "@/domain/schemas";
import {
  type DoseAmount,
  dosesPerDay,
  ingredientStrength,
  medIngredients,
  parseDoseAmount,
} from "@/features/meds/lib/ingredients";
import { titleCase } from "@/lib/utils";
import { sortBySeverity } from "./severity";

export type DuplicateKind = "same-product" | "shared-ingredient" | "same-class" | "acetaminophen";

export interface DuplicateFinding {
  kind: DuplicateKind;
  /** Stable key for React lists. */
  key: string;
  severity: Severity;
  medIds: string[];
  title: string;
  detail: string;
}

interface DrugClass {
  name: string;
  severity: Severity;
  members: string[];
  advice: string;
}

/** Well-established classes where taking two members is usually unintended. */
const DRUG_CLASSES: DrugClass[] = [
  {
    name: "NSAID pain relievers",
    severity: "major",
    members: [
      "ibuprofen",
      "naproxen",
      "diclofenac",
      "celecoxib",
      "meloxicam",
      "ketorolac",
      "indomethacin",
      "etodolac",
      "nabumetone",
      "piroxicam",
      "ketoprofen",
    ],
    advice:
      "Taking two NSAIDs together raises the risk of stomach bleeding and kidney problems without adding much pain relief.",
  },
  {
    name: "opioids",
    severity: "major",
    members: [
      "hydrocodone",
      "oxycodone",
      "morphine",
      "codeine",
      "tramadol",
      "tapentadol",
      "hydromorphone",
      "fentanyl",
      "methadone",
      "oxymorphone",
      "buprenorphine",
    ],
    advice:
      "More than one opioid adds to drowsiness and the risk of slowed breathing. Sometimes this is intended (a long-acting plus a short-acting one); confirm with your prescriber.",
  },
  {
    name: "benzodiazepines",
    severity: "major",
    members: [
      "alprazolam",
      "lorazepam",
      "clonazepam",
      "diazepam",
      "temazepam",
      "chlordiazepoxide",
      "triazolam",
      "midazolam",
      "clorazepate",
      "oxazepam",
    ],
    advice:
      "Two benzodiazepines add to sedation, falls and slowed breathing. Confirm both are intended.",
  },
  {
    name: "blood thinners (anticoagulants)",
    severity: "major",
    members: ["warfarin", "apixaban", "rivaroxaban", "dabigatran", "edoxaban", "enoxaparin"],
    advice:
      "Two anticoagulants together greatly increase bleeding risk. This is usually only done briefly when switching, under close supervision.",
  },
  {
    name: "SSRI antidepressants",
    severity: "major",
    members: [
      "fluoxetine",
      "sertraline",
      "paroxetine",
      "citalopram",
      "escitalopram",
      "fluvoxamine",
    ],
    advice: "Two SSRIs together raise the risk of serotonin syndrome. Confirm both are intended.",
  },
  {
    name: "statins",
    severity: "moderate",
    members: [
      "atorvastatin",
      "simvastatin",
      "rosuvastatin",
      "pravastatin",
      "lovastatin",
      "pitavastatin",
      "fluvastatin",
    ],
    advice: "Two statins are rarely intended and add to the risk of muscle problems.",
  },
  {
    name: "proton pump inhibitors",
    severity: "moderate",
    members: [
      "omeprazole",
      "esomeprazole",
      "lansoprazole",
      "pantoprazole",
      "rabeprazole",
      "dexlansoprazole",
    ],
    advice: "Two acid reducers from the same class are rarely intended.",
  },
  {
    name: "ACE inhibitors",
    severity: "moderate",
    members: [
      "lisinopril",
      "enalapril",
      "ramipril",
      "benazepril",
      "quinapril",
      "captopril",
      "fosinopril",
      "perindopril",
      "trandolapril",
      "moexipril",
    ],
    advice: "Two ACE inhibitors can cause low blood pressure, high potassium and kidney problems.",
  },
  {
    name: "angiotensin receptor blockers (ARBs)",
    severity: "moderate",
    members: [
      "losartan",
      "valsartan",
      "irbesartan",
      "olmesartan",
      "candesartan",
      "telmisartan",
      "azilsartan",
      "eprosartan",
    ],
    advice: "Two ARBs can cause low blood pressure, high potassium and kidney problems.",
  },
];

/** Typical adult labelled maximum for acetaminophen from all sources. */
export const ACETAMINOPHEN_MAX_MG = 4000;

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

function nameList(meds: readonly Medication[]): string {
  const names = meds.map((m) => m.name);
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Pure: the duplicate entry (same RxCUI or name) for a draft, if any. */
export function findExistingDuplicate(
  meds: readonly Medication[],
  draft: Pick<Medication, "name" | "rxcui"> & { id?: string },
): Medication | null {
  const name = normalizeName(draft.name);
  return (
    meds.find(
      (m) =>
        m.id !== draft.id &&
        ((draft.rxcui !== null && m.rxcui === draft.rxcui) || normalizeName(m.name) === name),
    ) ?? null
  );
}

export interface AcetaminophenTotal {
  /** Sum over medications whose daily amount is computable. */
  totalMg: number;
  contributors: Array<{ medId: string; mgPerDay: number }>;
  /** Acetaminophen-containing medications whose daily amount is unknown. */
  unknown: string[];
}

function unitMg(strength: { mg: number; perMl: number | null }, dose: DoseAmount): number | null {
  if (strength.perMl !== null) {
    return dose.unit === "ml" ? (strength.mg / strength.perMl) * dose.amount : null;
  }
  return dose.unit === "unit" ? strength.mg * dose.amount : null;
}

/** Pure: total daily acetaminophen across the list, or null if none contains it. */
export function acetaminophenDailyTotal(meds: readonly Medication[]): AcetaminophenTotal | null {
  const containing = meds.filter((m) => medIngredients(m).includes("acetaminophen"));
  if (containing.length === 0) return null;
  const result: AcetaminophenTotal = { totalMg: 0, contributors: [], unknown: [] };
  for (const med of containing) {
    const strength = ingredientStrength(med, "acetaminophen");
    const dose = parseDoseAmount(med.dose);
    const perDay = dosesPerDay(med);
    const perDose = strength && dose ? unitMg(strength, dose) : null;
    if (perDose === null || perDay === null) {
      result.unknown.push(med.id);
      continue;
    }
    const mgPerDay = Math.round(perDose * perDay);
    result.contributors.push({ medId: med.id, mgPerDay });
    result.totalMg += mgPerDay;
  }
  return result;
}

function formatMg(mg: number): string {
  return `${mg.toLocaleString("en-US")} mg`;
}

/** Pure: every deterministic duplicate-therapy finding for the list, most severe first. */
export function findDuplicates(meds: readonly Medication[]): DuplicateFinding[] {
  const out: DuplicateFinding[] = [];
  const byId = new Map(meds.map((m) => [m.id, m]));

  // 1. The same product listed more than once.
  const groups = new Map<string, Medication[]>();
  for (const med of meds) {
    const key = med.rxcui ? `rxcui:${med.rxcui}` : `name:${normalizeName(med.name)}`;
    groups.set(key, [...(groups.get(key) ?? []), med]);
  }
  // Same name but one entry linked to RxNorm and one not.
  for (const med of meds) {
    if (!med.rxcui) continue;
    const nameKey = `name:${normalizeName(med.name)}`;
    const unlinked = groups.get(nameKey);
    if (unlinked) {
      groups.delete(nameKey);
      const key = `rxcui:${med.rxcui}`;
      groups.set(key, [...(groups.get(key) ?? []), ...unlinked]);
    }
  }
  const sameProductSets: Array<Set<string>> = [];
  for (const [key, group] of groups) {
    if (group.length < 2) continue;
    sameProductSets.push(new Set(group.map((m) => m.id)));
    out.push({
      kind: "same-product",
      key: `same:${key}`,
      severity: "major",
      medIds: group.map((m) => m.id),
      title: `${group[0]?.name ?? "A medication"} is listed ${group.length} times`,
      detail:
        "If these are really the same medicine, taking both entries would double the dose. Remove the extra entry, or check with your pharmacist if they are meant to be different.",
    });
  }
  const allSameProduct = (ids: string[]) =>
    sameProductSets.some((set) => ids.every((id) => set.has(id)));

  // 2. The same active ingredient in more than one product.
  const byIngredient = new Map<string, string[]>();
  for (const med of meds) {
    for (const ingredient of medIngredients(med)) {
      byIngredient.set(ingredient, [...(byIngredient.get(ingredient) ?? []), med.id]);
    }
  }
  const sharedIngredientSets: Array<Set<string>> = [];
  const acetaminophen = acetaminophenDailyTotal(meds);
  for (const [ingredient, ids] of byIngredient) {
    const unique = [...new Set(ids)];
    if (unique.length < 2) continue;
    sharedIngredientSets.push(new Set(unique));
    if (allSameProduct(unique)) continue;
    const products = unique.flatMap((id) => byId.get(id) ?? []);
    let detail = `${nameList(products)} all contain ${ingredient}. Taking them together can add up to more ${ingredient} than intended. Ask your pharmacist whether you should take all of them.`;
    if (ingredient === "acetaminophen" && acetaminophen) {
      detail += ` ${describeAcetaminophen(acetaminophen, byId)}`;
    }
    out.push({
      kind: "shared-ingredient",
      key: `ingredient:${ingredient}`,
      severity: "major",
      medIds: unique,
      title: `Same active ingredient: ${titleCase(ingredient)}`,
      detail,
    });
  }

  // 3. Acetaminophen above the labelled maximum even without a shared ingredient.
  if (
    acetaminophen &&
    acetaminophen.totalMg > ACETAMINOPHEN_MAX_MG &&
    !out.some((f) => f.key === "ingredient:acetaminophen")
  ) {
    out.push({
      kind: "acetaminophen",
      key: "acetaminophen-total",
      severity: "major",
      medIds: acetaminophen.contributors.map((c) => c.medId),
      title: "Acetaminophen may exceed the daily maximum",
      detail: describeAcetaminophen(acetaminophen, byId),
    });
  }

  // 4. Two products from the same drug class.
  for (const drugClass of DRUG_CLASSES) {
    const members = meds.filter((m) =>
      medIngredients(m).some((i) => drugClass.members.includes(i)),
    );
    const ids = members.map((m) => m.id);
    if (ids.length < 2) continue;
    // Already reported as the same product or the same ingredient.
    if (allSameProduct(ids) || sharedIngredientSets.some((set) => ids.every((id) => set.has(id))))
      continue;
    out.push({
      kind: "same-class",
      key: `class:${drugClass.name}`,
      severity: drugClass.severity,
      medIds: ids,
      title: `More than one of the ${drugClass.name}`,
      detail: `${nameList(members)} are in the same drug class. ${drugClass.advice}`,
    });
  }

  return sortBySeverity(out);
}

function describeAcetaminophen(total: AcetaminophenTotal, byId: Map<string, Medication>): string {
  const unknownNames = total.unknown.map((id) => byId.get(id)?.name ?? id);
  const parts: string[] = [];
  if (total.contributors.length > 0) {
    const prefix = unknownNames.length > 0 ? "At least" : "About";
    parts.push(
      `${prefix} ${formatMg(total.totalMg)} of acetaminophen a day from your scheduled doses${
        total.contributors.length > 1
          ? ` (${total.contributors
              .map((c) => `${byId.get(c.medId)?.name ?? c.medId}: ${formatMg(c.mgPerDay)}`)
              .join("; ")})`
          : ""
      }.`,
    );
  }
  if (unknownNames.length > 0) {
    parts.push(
      `The daily amount could not be worked out for ${unknownNames.join(", ")} (check the strength, dose and how often you take it).`,
    );
  }
  parts.push(
    `Adult labels say not to exceed ${formatMg(ACETAMINOPHEN_MAX_MG)} in 24 hours, and many over-the-counter labels say 3,000 mg; lower limits often apply with liver disease, regular alcohol use or low body weight.`,
  );
  if (total.totalMg > ACETAMINOPHEN_MAX_MG) {
    parts.unshift(
      "This is above the usual daily maximum. Contact your pharmacist or doctor today.",
    );
  }
  return parts.join(" ");
}
