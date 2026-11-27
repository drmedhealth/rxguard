import type { AdherenceRecord } from "@/domain/schemas";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { computeAdherence } from "./adherence";
import { doseId } from "./schedule";

const med = makeMed({
  id: "m",
  times: ["08:00", "20:00"],
  frequency: "twice-daily",
  addedAt: "2026-02-01T00:00:00",
});

function record(
  date: string,
  time: string,
  status: AdherenceRecord["status"] = "taken",
): AdherenceRecord {
  return {
    id: doseId(date, "m", time),
    date,
    medId: "m",
    time,
    status,
    recordedAt: `${date}T09:00:00Z`,
  };
}

describe("computeAdherence", () => {
  // Local time 2026-03-07 21:00, after both doses.
  const today = new Date(2026, 2, 7, 21, 0);

  it("computes per-day and overall rates", () => {
    const records = [
      record("2026-03-07", "08:00"),
      record("2026-03-07", "20:00"),
      record("2026-03-06", "08:00"),
      record("2026-03-06", "20:00", "skipped"),
    ];
    const summary = computeAdherence([med], records, today, 2);
    expect(summary.days.map((d) => [d.date, d.taken, d.skipped, d.scheduled])).toEqual([
      ["2026-03-06", 1, 1, 2],
      ["2026-03-07", 2, 0, 2],
    ]);
    expect(summary.rate).toBe(0.75);
  });

  it("counts a streak of fully adherent days", () => {
    const records = ["2026-03-05", "2026-03-06", "2026-03-07"].flatMap((d) => [
      record(d, "08:00"),
      record(d, "20:00"),
    ]);
    expect(computeAdherence([med], records, today, 7).streak).toBe(3);
  });

  it("does not break the streak for a today that is still in progress", () => {
    const morning = new Date(2026, 2, 7, 9, 0);
    const records = [
      record("2026-03-06", "08:00"),
      record("2026-03-06", "20:00"),
      // today: 08:00 not yet recorded
    ];
    const summary = computeAdherence([med], records, morning, 7);
    // 08:00 is still inside its grace window at 09:00, so it is not counted yet.
    expect(summary.days.at(-1)?.scheduled).toBe(0);
    expect(summary.streak).toBe(1);
  });

  it("ignores days before a medication was added", () => {
    const newMed = { ...med, addedAt: new Date(2026, 2, 7, 7, 0).toISOString() };
    const summary = computeAdherence([newMed], [], today, 3);
    // At 21:00 the 20:00 dose is still inside its grace window.
    expect(summary.days.map((d) => d.scheduled)).toEqual([0, 0, 1]);
    expect(summary.days[0]?.rate).toBeNull();
  });

  it("does not count doses that were due before the medication was added that day", () => {
    // Added at 15:00 on the 7th: the 08:00 dose that day was never possible.
    const newMed = { ...med, addedAt: new Date(2026, 2, 7, 15, 0).toISOString() };
    const summary = computeAdherence([newMed], [record("2026-03-07", "20:00")], today, 1);
    expect(summary.days[0]).toMatchObject({ scheduled: 1, taken: 1, rate: 1 });
  });

  it("still counts an early dose that was recorded anyway", () => {
    const newMed = { ...med, addedAt: new Date(2026, 2, 7, 15, 0).toISOString() };
    const records = [record("2026-03-07", "08:00"), record("2026-03-07", "20:00")];
    expect(computeAdherence([newMed], records, today, 1).days[0]?.scheduled).toBe(2);
  });
});

describe("computeAdherence grace window", () => {
  it("does not count today's dose as scheduled while it is still due", () => {
    // 20:30: the 20:00 dose is inside its 60-minute grace window.
    const summary = computeAdherence(
      [med],
      [record("2026-03-07", "08:00")],
      new Date(2026, 2, 7, 20, 30),
      1,
    );
    expect(summary.days[0]).toMatchObject({ scheduled: 1, taken: 1, rate: 1 });
  });

  it("counts it once the window has ended, or as soon as it is recorded", () => {
    const late = computeAdherence(
      [med],
      [record("2026-03-07", "08:00")],
      new Date(2026, 2, 7, 21, 1),
      1,
    );
    expect(late.days[0]).toMatchObject({ scheduled: 2, taken: 1 });
    const recorded = computeAdherence(
      [med],
      [record("2026-03-07", "08:00"), record("2026-03-07", "20:00")],
      new Date(2026, 2, 7, 20, 5),
      1,
    );
    expect(recorded.days[0]).toMatchObject({ scheduled: 2, taken: 2 });
  });
});
