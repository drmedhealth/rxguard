import type { AdherenceRecord, Medication } from "@/domain/schemas";
import { addDays, clockToMinutes, toISODate } from "@/lib/utils";
import { buildDailyTimeline, DUE_WINDOW_MIN, isBeforeAdded } from "./schedule";

export interface DayAdherence {
  date: string;
  scheduled: number;
  taken: number;
  skipped: number;
  /** taken / scheduled, or null when nothing was scheduled. */
  rate: number | null;
}

export interface AdherenceSummary {
  days: DayAdherence[];
  scheduled: number;
  taken: number;
  /** Overall taken / scheduled across the window, or null. */
  rate: number | null;
  /** Consecutive fully-adherent days ending at the most recent complete day. */
  streak: number;
}

/**
 * Pure: adherence over the `windowDays` days ending at `today` (inclusive).
 * A medication only counts from the moment it was added. Today counts only the
 * doses that were recorded or whose grace window (DUE_WINDOW_MIN) has ended.
 */
export function computeAdherence(
  meds: readonly Medication[],
  records: readonly AdherenceRecord[],
  today: Date,
  windowDays = 7,
): AdherenceSummary {
  const byId = new Map(records.map((r) => [r.id, r]));
  const todayISO = toISODate(today);
  const nowMinutes = today.getHours() * 60 + today.getMinutes();
  const days: DayAdherence[] = [];

  for (let offset = windowDays - 1; offset >= 0; offset -= 1) {
    const date = toISODate(addDays(today, -offset));
    const active = meds.filter((m) => toISODate(new Date(m.addedAt)) <= date);
    const slots = buildDailyTimeline(active, date).filter(
      (slot) =>
        // Today, a dose only counts once it is recorded or its grace window has ended
        // (it is still "due", not missed, during the window).
        (date !== todayISO ||
          byId.has(slot.id) ||
          nowMinutes - clockToMinutes(slot.time) > DUE_WINDOW_MIN) &&
        // Doses scheduled before the medication was added only count if recorded.
        (byId.has(slot.id) || !isBeforeAdded(slot.med, date, slot.time)),
    );
    let taken = 0;
    let skipped = 0;
    for (const slot of slots) {
      const status = byId.get(slot.id)?.status;
      if (status === "taken") taken += 1;
      else if (status === "skipped") skipped += 1;
    }
    days.push({
      date,
      scheduled: slots.length,
      taken,
      skipped,
      rate: slots.length ? taken / slots.length : null,
    });
  }

  const scheduled = days.reduce((sum, d) => sum + d.scheduled, 0);
  const taken = days.reduce((sum, d) => sum + d.taken, 0);

  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const day = days[i];
    if (!day) break;
    if (day.date === todayISO && (day.rate === null || day.rate < 1)) continue; // today still in progress
    if (day.rate === 1) streak += 1;
    else if (day.rate === null) continue;
    else break;
  }

  return { days, scheduled, taken, rate: scheduled ? taken / scheduled : null, streak };
}
