/**
 * Pure helpers for comparing active ingredients across products. RxNorm
 * ingredient names (IN) are used when a medication came from search; for
 * manual entries a small table of common brand names fills in the gap.
 */
import type { Medication } from "@/domain/schemas";

/** Salt and hydrate words that do not change which drug an ingredient is. */
const SALT_WORDS = new Set([
  "sodium",
  "potassium",
  "calcium",
  "magnesium",
  "hydrochloride",
  "hcl",
  "hydrobromide",
  "bitartrate",
  "tartrate",
  "succinate",
  "maleate",
  "mesylate",
  "besylate",
  "citrate",
  "sulfate",
  "phosphate",
  "acetate",
  "fumarate",
  "bromide",
  "monohydrate",
  "dihydrate",
  "trihydrate",
  "anhydrous",
]);

/** Common synonyms that refer to the same ingredient. */
const SYNONYMS: Record<string, string> = {
  paracetamol: "acetaminophen",
  apap: "acetaminophen",
  "acetylsalicylic acid": "aspirin",
  asa: "aspirin",
};

/**
 * Brand names (and a few common products) mapped to their active ingredients.
 * Best-effort for manual entries only: RxNorm-linked medications use RxNav.
 */
const KNOWN_PRODUCTS: Record<string, string[]> = {
  tylenol: ["acetaminophen"],
  panadol: ["acetaminophen"],
  norco: ["acetaminophen", "hydrocodone"],
  vicodin: ["acetaminophen", "hydrocodone"],
  lortab: ["acetaminophen", "hydrocodone"],
  percocet: ["acetaminophen", "oxycodone"],
  endocet: ["acetaminophen", "oxycodone"],
  "tylenol with codeine": ["acetaminophen", "codeine"],
  excedrin: ["acetaminophen", "aspirin", "caffeine"],
  nyquil: ["acetaminophen", "dextromethorphan", "doxylamine"],
  dayquil: ["acetaminophen", "dextromethorphan", "phenylephrine"],
  advil: ["ibuprofen"],
  motrin: ["ibuprofen"],
  aleve: ["naproxen"],
  bayer: ["aspirin"],
  coumadin: ["warfarin"],
  jantoven: ["warfarin"],
  eliquis: ["apixaban"],
  xarelto: ["rivaroxaban"],
  lipitor: ["atorvastatin"],
  zocor: ["simvastatin"],
  crestor: ["rosuvastatin"],
  prilosec: ["omeprazole"],
  nexium: ["esomeprazole"],
  zoloft: ["sertraline"],
  prozac: ["fluoxetine"],
  xanax: ["alprazolam"],
  ativan: ["lorazepam"],
  klonopin: ["clonazepam"],
  valium: ["diazepam"],
};

/**
 * Pure: canonical form of an ingredient name for comparison
 * ("Hydrocodone Bitartrate" -> "hydrocodone", "Paracetamol" -> "acetaminophen").
 */
export function normalizeIngredient(name: string): string {
  const words = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !SALT_WORDS.has(w));
  const base = words.join(" ").trim();
  return SYNONYMS[base] ?? base;
}

/** Pure: ingredients for a known brand or product name typed manually, or null. */
export function knownProductIngredients(name: string): string[] | null {
  const key = name
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\d+(\.\d+)?\s*(mg|mcg|g|ml)\b/g, " ")
    .replace(
      /\b(extra|regular|strength|arthritis|tablets?|caplets?|capsules?|liquid|gels?|pm)\b/g,
      " ",
    )
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!key) return null;
  if (KNOWN_PRODUCTS[key]) return [...(KNOWN_PRODUCTS[key] ?? [])];
  const first = key.split(" ")[0] ?? "";
  return KNOWN_PRODUCTS[first] ? [...(KNOWN_PRODUCTS[first] ?? [])] : null;
}

/** Pure: ingredient list to store for a manually named medication. */
export function ingredientsForManualName(name: string): string[] {
  const known = knownProductIngredients(name);
  if (known) return known;
  const raw = name.trim().toLowerCase();
  return [SYNONYMS[raw] ?? raw];
}

/** Pure: the normalized, de-duplicated ingredients of a medication. */
export function medIngredients(med: Pick<Medication, "ingredients" | "name">): string[] {
  const raw = med.ingredients.length > 0 ? med.ingredients : [med.name];
  return [...new Set(raw.map(normalizeIngredient).filter(Boolean))];
}

/* -------------------------------------------------------------------------- */
/* Strength and dose parsing                                                  */
/* -------------------------------------------------------------------------- */

export interface StrengthMg {
  mg: number;
  /** Set for liquids, e.g. 160 mg / 5 ml -> perMl 5. */
  perMl: number | null;
}

/** Pure: parses "500 mg", "160 mg/5ml", "1 g" into milligrams. */
export function parseStrengthMg(text: string): StrengthMg | null {
  const match = /(\d+(?:\.\d+)?)\s*(mg|mcg|g)\b(?:\s*\/\s*(\d+(?:\.\d+)?)?\s*ml)?/i.exec(text);
  if (!match?.[1] || !match[2]) return null;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mg = unit === "g" ? value * 1000 : unit === "mcg" ? value / 1000 : value;
  const perMl = /\/\s*(\d+(?:\.\d+)?)?\s*ml/i.test(match[0]) ? Number(match[3] ?? "1") : null;
  return { mg, perMl };
}

export interface DoseAmount {
  amount: number;
  unit: "ml" | "unit";
}

/** Pure: parses "2 tablets", "1 capsule", "10 ml", "1" into an amount. */
export function parseDoseAmount(text: string): DoseAmount | null {
  const trimmed = text.trim().toLowerCase();
  if (!trimmed) return { amount: 1, unit: "unit" };
  const half = /^(half|½)\b/.test(trimmed) ? 0.5 : null;
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)/.exec(trimmed);
  const amount = half ?? (match?.[1] ? Number(match[1]) : NaN);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const word = half ? (trimmed.split(/\s+/)[1] ?? "") : (match?.[2] ?? "");
  if (/^(ml|milliliters?|millilitres?|cc)$/.test(word)) return { amount, unit: "ml" };
  if (
    word === "" ||
    /^(tabs?|tablets?|caps?|capsules?|caplets?|pills?|gelcaps?|softgels?|gels?|lozenges?|pieces?)$/.test(
      word,
    )
  ) {
    return { amount, unit: "unit" };
  }
  return null;
}

/**
 * Pure: milligrams of `ingredient` in one unit (or per ml) of a medication.
 * Combination products are aligned by position: "Acetaminophen / Hydrocodone
 * Bitartrate" with "325 mg / 5 mg".
 */
export function ingredientStrength(
  med: Pick<Medication, "name" | "strength" | "ingredients">,
  ingredient: string,
): StrengthMg | null {
  const target = normalizeIngredient(ingredient);
  const ingredients = medIngredients(med);
  if (!ingredients.includes(target)) return null;
  const strengths = med.strength.split(/\s+\/\s+/).filter(Boolean);
  if (ingredients.length === 1 && strengths.length === 1) {
    return parseStrengthMg(strengths[0] ?? "");
  }
  const names = med.name
    .replace(/\(.*?\)\s*$/, "")
    .split(/\s+\/\s+/)
    .map((n) => normalizeIngredient(n.replace(/\b(ER|DR|XR|SR|IR)\b.*$/i, "")));
  if (names.length !== strengths.length) return null;
  const index = names.findIndex((n) => n === target || n.startsWith(`${target} `));
  return index >= 0 ? parseStrengthMg(strengths[index] ?? "") : null;
}

/** Pure: units (tablets, ml...) taken per day, or null when not computable. */
export function dosesPerDay(med: Pick<Medication, "frequency" | "times" | "prn">): number | null {
  if (med.frequency === "as-needed") return med.prn.maxPerDay;
  const count = new Set(med.times).size;
  return count > 0 ? count : null;
}
