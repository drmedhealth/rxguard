import type { Medication, PrnDose, Supply } from "@/domain/schemas";
import { dosesPerDay, parseDoseAmount } from "@/features/meds/lib/ingredients";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SupplyStatus {
  /** Estimated units left now. */
  remaining: number;
  /** Units used per day, or null when it cannot be estimated. */
  perDay: number | null;
  /** Whole days of supply left, or null when unknown. */
  daysLeft: number | null;
  /** True when days left are at or below the medication's threshold. */
  low: boolean;
}

/** Pure: units taken per dose (1 when the dose text has no number). */
function unitsPerDose(med: Pick<Medication, "dose">): number {
  return parseDoseAmount(med.dose)?.amount ?? 1;
}

/**
 * Pure: estimated supply. Scheduled medicines use their schedule since the
 * last count (whole days); as-needed medicines subtract the doses logged since.
 */
export function supplyStatus(
  med: Pick<Medication, "id" | "dose" | "frequency" | "times" | "prn" | "supply">,
  prnDoses: readonly PrnDose[],
  now: Date,
): SupplyStatus | null {
  const supply = med.supply;
  if (!supply) return null;
  const counted = new Date(supply.countedAt).getTime();
  const elapsedDays = Number.isFinite(counted)
    ? Math.max(0, (now.getTime() - counted) / DAY_MS)
    : 0;
  const perDose = unitsPerDose(med);
  let used: number;
  let perDay: number | null;
  if (med.frequency === "as-needed") {
    const taken = prnDoses.filter((d) => {
      const t = new Date(d.takenAt).getTime();
      return d.medId === med.id && t >= counted && t <= now.getTime();
    }).length;
    used = taken * perDose;
    // Planning uses the daily maximum when one is set (worst case).
    const max = med.prn.maxPerDay;
    perDay = max === null ? null : max * perDose;
  } else {
    const doses = dosesPerDay(med);
    perDay = doses === null ? null : doses * perDose;
    used = perDay === null ? 0 : perDay * Math.floor(elapsedDays);
  }
  const remaining = Math.max(0, Math.round((supply.onHand - used) * 10) / 10);
  const daysLeft = perDay && perDay > 0 ? Math.floor(remaining / perDay) : null;
  return {
    remaining,
    perDay,
    daysLeft,
    low: daysLeft !== null ? daysLeft <= supply.lowDays : remaining === 0,
  };
}

/** Pure: supply after a refill of `added` units (counted from the estimate now). */
export function refill(
  current: Supply,
  status: SupplyStatus | null,
  added: number,
  now: Date,
): Supply {
  return {
    ...current,
    onHand: Math.round(((status?.remaining ?? current.onHand) + Math.max(0, added)) * 10) / 10,
    countedAt: now.toISOString(),
  };
}
