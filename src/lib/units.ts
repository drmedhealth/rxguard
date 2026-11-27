/**
 * Body-measurement units. RxGuard stores every measurement in metric and
 * converts exactly for display and entry, so switching units never loses data.
 */
import type { UnitSystem } from "@/domain/schemas";

/** Exact by definition (international avoirdupois pound). */
export const KG_PER_LB = 0.45359237;

/** Stored weight limits in kilograms (matches ProfileSchema). */
export const WEIGHT_MIN_KG = 1;
export const WEIGHT_MAX_KG = 500;

export type WeightUnit = "kg" | "lb";

/** Regions where US customary units are the everyday default. */
const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);

export function weightUnit(system: UnitSystem): WeightUnit {
  return system === "imperial" ? "lb" : "kg";
}

/** Pure: rounds to one decimal place (half away from zero for positive values). */
export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

/** Pure: a stored kg value expressed in `unit`, rounded to one decimal. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return round1(unit === "kg" ? kg : kgToLb(kg));
}

/** Pure: "80 kg" or "176.4 lb" (one decimal at most, trailing ".0" dropped). */
export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${fromKg(kg, unit).toLocaleString("en-US", { maximumFractionDigits: 1 })} ${unit}`;
}

/** Pure: metric first, then US units, e.g. "80 kg (176.4 lb)" (used in the AI prompt). */
export function formatWeightBoth(kg: number): string {
  return `${formatWeight(kg, "kg")} (${formatWeight(kg, "lb")})`;
}

/** Inclusive entry limits in `unit`, rounded inwards so they always fit the stored range. */
export function weightLimits(unit: WeightUnit): { min: number; max: number } {
  if (unit === "kg") return { min: WEIGHT_MIN_KG, max: WEIGHT_MAX_KG };
  return {
    min: Math.ceil(kgToLb(WEIGHT_MIN_KG) * 10) / 10,
    max: Math.floor(kgToLb(WEIGHT_MAX_KG) * 10) / 10,
  };
}

export type WeightParse = { ok: true; kg: number | null } | { ok: false; error: string };

/**
 * Pure: validates a typed weight in `unit` and returns kilograms. Input is
 * rounded to one decimal in the unit the user typed, then converted exactly.
 * An empty string clears the weight. Errors are phrased in the active unit.
 */
export function parseWeight(text: string, unit: WeightUnit): WeightParse {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return { ok: true, kg: null };
  const { min, max } = weightLimits(unit);
  const range = `Enter a weight between ${min} and ${max.toLocaleString("en-US")} ${unit}.`;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, error: range };
  const rounded = round1(value);
  if (rounded < min || rounded > max) return { ok: false, error: range };
  return { ok: true, kg: unit === "kg" ? rounded : lbToKg(rounded) };
}

/**
 * Pure: the default unit system for a browser with no saved preference.
 * Imperial when the primary locale is en-US or its region is US, LR or MM.
 */
export function defaultUnitSystem(locales: readonly string[] | undefined): UnitSystem {
  const primary = locales?.find((l) => typeof l === "string" && l.trim() !== "");
  if (!primary) return "metric";
  let region: string | undefined;
  try {
    region = new Intl.Locale(primary).region;
  } catch {
    region = primary.split(/[-_]/)[1];
  }
  // Only an explicit region counts: a bare "en" or "fr" falls back to metric.
  return region && IMPERIAL_REGIONS.has(region.toUpperCase()) ? "imperial" : "metric";
}

/** The browser's locale list, or undefined outside a browser. */
export function browserLocales(): readonly string[] | undefined {
  if (typeof navigator === "undefined") return undefined;
  if (navigator.languages?.length) return navigator.languages;
  return navigator.language ? [navigator.language] : undefined;
}
