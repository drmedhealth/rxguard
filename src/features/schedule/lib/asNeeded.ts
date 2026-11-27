import type { Medication, PrnDose } from "@/domain/schemas";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export interface PrnStatus {
  lastTakenAt: Date | null;
  /** Doses logged in the 24 hours before `now`. */
  takenLast24h: number;
  /** When the minimum interval since the last dose ends, if set. */
  nextAllowedAt: Date | null;
  /** Taking a dose now would be sooner than the minimum interval. */
  tooSoon: boolean;
  /** The 24-hour maximum has already been reached. */
  maxReached: boolean;
}

/** Pure: status of an as-needed medicine from its logged doses. */
export function prnStatus(
  med: Pick<Medication, "id" | "prn">,
  doses: readonly PrnDose[],
  now: Date,
): PrnStatus {
  const times = doses
    .filter((d) => d.medId === med.id)
    .map((d) => new Date(d.takenAt).getTime())
    .filter((t) => Number.isFinite(t) && t <= now.getTime())
    .sort((a, b) => b - a);
  const last = times[0];
  const takenLast24h = times.filter((t) => now.getTime() - t < DAY_MS).length;
  const interval = med.prn.minIntervalHours;
  const nextAllowed = last !== undefined && interval ? last + interval * HOUR_MS : null;
  return {
    lastTakenAt: last === undefined ? null : new Date(last),
    takenLast24h,
    nextAllowedAt: nextAllowed === null ? null : new Date(nextAllowed),
    tooSoon: nextAllowed !== null && now.getTime() < nextAllowed,
    maxReached: med.prn.maxPerDay !== null && takenLast24h >= med.prn.maxPerDay,
  };
}

/** Pure: plain-language warnings before logging another dose now. */
export function prnWarnings(med: Pick<Medication, "name" | "prn">, status: PrnStatus): string[] {
  const warnings: string[] = [];
  if (status.maxReached && med.prn.maxPerDay !== null) {
    warnings.push(
      `You have already logged ${status.takenLast24h} doses of ${med.name} in the last 24 hours (your limit is ${med.prn.maxPerDay}).`,
    );
  }
  if (status.tooSoon && status.nextAllowedAt && med.prn.minIntervalHours) {
    warnings.push(
      `Your last dose was less than ${med.prn.minIntervalHours} hours ago. The next dose is due from ${status.nextAllowedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`,
    );
  }
  return warnings;
}
