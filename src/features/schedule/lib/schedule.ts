import type { Frequency, Medication } from "@/domain/schemas";
import { clockToMinutes, toISODate } from "@/lib/utils";

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  "once-daily": "Once daily",
  "twice-daily": "Twice daily",
  "three-times-daily": "Three times daily",
  "four-times-daily": "Four times daily",
  bedtime: "At bedtime",
  "as-needed": "As needed",
  custom: "Custom times",
};

const DEFAULT_TIMES: Record<Frequency, string[]> = {
  "once-daily": ["08:00"],
  "twice-daily": ["08:00", "20:00"],
  "three-times-daily": ["08:00", "14:00", "20:00"],
  "four-times-daily": ["08:00", "12:00", "16:00", "20:00"],
  bedtime: ["22:00"],
  "as-needed": [],
  custom: ["09:00"],
};

export function defaultTimesFor(frequency: Frequency): string[] {
  return [...DEFAULT_TIMES[frequency]];
}

/** Sorted, de-duplicated HH:MM list. */
export function normalizeTimes(times: readonly string[]): string[] {
  return [...new Set(times)].sort((a, b) => clockToMinutes(a) - clockToMinutes(b));
}

export interface DoseSlot {
  /** Stable id: `${date}|${medId}|${time}` (matches AdherenceRecord.id). */
  id: string;
  date: string;
  time: string;
  med: Medication;
}

export function doseId(date: string, medId: string, time: string): string {
  return `${date}|${medId}|${time}`;
}

/** All scheduled doses for one day, ordered by time then medication name. */
export function buildDailyTimeline(meds: readonly Medication[], date: string): DoseSlot[] {
  return meds
    .filter((med) => med.frequency !== "as-needed")
    .flatMap((med) =>
      normalizeTimes(med.times).map((time) => ({
        id: doseId(date, med.id, time),
        date,
        time,
        med,
      })),
    )
    .sort(
      (a, b) =>
        clockToMinutes(a.time) - clockToMinutes(b.time) || a.med.name.localeCompare(b.med.name),
    );
}

/**
 * True when a dose slot (local date + HH:MM) falls before the medication was
 * added, so it can never have been taken in the app and must not count as missed.
 */
export function isBeforeAdded(
  med: Pick<Medication, "addedAt">,
  date: string,
  time: string,
): boolean {
  const added = new Date(med.addedAt);
  if (Number.isNaN(added.getTime())) return false;
  const addedDate = toISODate(added);
  if (date !== addedDate) return date < addedDate;
  return clockToMinutes(time) < added.getHours() * 60 + added.getMinutes();
}

export type SlotState = "taken" | "skipped" | "due" | "missed" | "upcoming";

/** Grace window after a scheduled time before a dose counts as missed. */
export const DUE_WINDOW_MIN = 60;

/**
 * Pure: the state of a dose slot for the given "now" (minutes after midnight
 * on the same day), given an optional recorded status.
 */
export function slotState(
  time: string,
  nowMinutes: number,
  recorded: "taken" | "skipped" | undefined,
  isToday: boolean,
  isPast: boolean,
): SlotState {
  if (recorded) return recorded;
  if (isPast) return "missed";
  if (!isToday) return "upcoming";
  const t = clockToMinutes(time);
  if (nowMinutes < t) return "upcoming";
  return nowMinutes - t <= DUE_WINDOW_MIN ? "due" : "missed";
}

/** Next upcoming slot today, if any. */
export function nextDose(slots: readonly DoseSlot[], nowMinutes: number): DoseSlot | null {
  return slots.find((slot) => clockToMinutes(slot.time) >= nowMinutes) ?? null;
}

/**
 * How late a reminder may still fire. Browsers throttle timers in background
 * tabs (to once a minute or less), so a narrow window silently drops reminders.
 */
export const REMINDER_WINDOW_MIN = 10;

/**
 * Pure: slots whose time arrived within the last `windowMin` minutes and that
 * have neither been recorded nor already notified.
 */
export function slotsDueForReminder(
  slots: readonly DoseSlot[],
  nowMinutes: number,
  isHandled: (slotId: string) => boolean,
  windowMin = REMINDER_WINDOW_MIN,
): DoseSlot[] {
  return slots.filter((slot) => {
    const t = clockToMinutes(slot.time);
    return nowMinutes >= t && nowMinutes - t < windowMin && !isHandled(slot.id);
  });
}

/**
 * Pure: how dose records should follow a medication whose times changed.
 * Times kept as-is map to themselves; the remaining old times are paired, in
 * order, with the remaining new times (08:00 -> 09:00 when one time moved).
 * Old times with no counterpart are left out (that slot no longer exists).
 */
export function planTimeMigration(
  oldTimes: readonly string[],
  newTimes: readonly string[],
): Map<string, string> {
  const before = normalizeTimes(oldTimes);
  const after = normalizeTimes(newTimes);
  const mapping = new Map<string, string>();
  const removed = before.filter((t) => !after.includes(t));
  const added = after.filter((t) => !before.includes(t));
  removed.forEach((time, i) => {
    const target = added[i];
    if (target) mapping.set(time, target);
  });
  return mapping;
}

/** Pure: records of `medId` moved to their new time slot (ids follow the time). */
export function migrateRecords<R extends { id: string; date: string; medId: string; time: string }>(
  records: readonly R[],
  medId: string,
  mapping: Map<string, string>,
): { put: R[]; remove: string[] } {
  const existing = new Set(records.map((r) => r.id));
  const put: R[] = [];
  const remove: string[] = [];
  for (const record of records) {
    if (record.medId !== medId) continue;
    const time = mapping.get(record.time);
    if (!time) continue;
    const id = doseId(record.date, medId, time);
    remove.push(record.id);
    // Never overwrite a record already logged for the new slot.
    if (!existing.has(id)) put.push({ ...record, id, time });
  }
  return { put, remove };
}

/**
 * Pure: reminder candidates around `now`, including yesterday's late-evening
 * slots so a 23:58 dose still reminds at 00:03 (timers in background tabs are
 * throttled). Each slot's `minutes` is relative to today's midnight.
 */
export function remindersDue(
  meds: readonly Medication[],
  now: Date,
  isHandled: (slotId: string) => boolean,
  windowMin = REMINDER_WINDOW_MIN,
): DoseSlot[] {
  const today = toISODate(now);
  const yesterday = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const candidates = [
    ...buildDailyTimeline(meds, yesterday).map((slot) => ({
      slot,
      minutes: clockToMinutes(slot.time) - 24 * 60,
    })),
    ...buildDailyTimeline(meds, today).map((slot) => ({
      slot,
      minutes: clockToMinutes(slot.time),
    })),
  ];
  return candidates
    .filter(
      ({ slot, minutes }) =>
        nowMinutes >= minutes && nowMinutes - minutes < windowMin && !isHandled(slot.id),
    )
    .map(({ slot }) => slot);
}
