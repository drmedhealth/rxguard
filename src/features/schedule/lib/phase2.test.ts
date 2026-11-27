import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { buildIcs, escapeIcsText, foldIcsLine } from "./ics";
import { prnStatus, prnWarnings } from "./asNeeded";
import { refill, supplyStatus } from "./refill";

const now = new Date(2026, 10, 27, 12, 0);
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

describe("prnStatus", () => {
  const ibuprofen = makeMed({
    id: "ibu",
    name: "Ibuprofen",
    frequency: "as-needed",
    times: [],
    prn: { minIntervalHours: 6, maxPerDay: 3 },
  });

  it("reports last dose, 24h count and the next allowed time", () => {
    const doses = [
      { id: "1", medId: "ibu", takenAt: hoursAgo(2) },
      { id: "2", medId: "ibu", takenAt: hoursAgo(10) },
      { id: "3", medId: "ibu", takenAt: hoursAgo(30) },
      { id: "4", medId: "other", takenAt: hoursAgo(1) },
    ];
    const status = prnStatus(ibuprofen, doses, now);
    expect(status.lastTakenAt?.toISOString()).toBe(hoursAgo(2));
    expect(status.takenLast24h).toBe(2);
    expect(status.nextAllowedAt?.toISOString()).toBe(hoursAgo(-4));
    expect(status.tooSoon).toBe(true);
    expect(status.maxReached).toBe(false);
    expect(prnWarnings(ibuprofen, status)).toHaveLength(1);
  });

  it("warns when the daily maximum is reached", () => {
    const doses = [7, 14, 21].map((h, i) => ({
      id: String(i),
      medId: "ibu",
      takenAt: hoursAgo(h),
    }));
    const status = prnStatus(ibuprofen, doses, now);
    expect(status.maxReached).toBe(true);
    expect(status.tooSoon).toBe(false);
    expect(prnWarnings(ibuprofen, status)[0]).toMatch(/limit is 3/);
  });

  it("has no warnings without limits or doses", () => {
    const plain = makeMed({ id: "p", frequency: "as-needed", times: [] });
    expect(prnWarnings(plain, prnStatus(plain, [], now))).toEqual([]);
  });
});

describe("supplyStatus and refill", () => {
  it("estimates days left for a scheduled medicine", () => {
    const med = makeMed({
      dose: "2 tablets",
      frequency: "twice-daily",
      times: ["08:00", "20:00"],
      supply: { onHand: 60, countedAt: hoursAgo(24 * 5 + 1), lowDays: 7 },
    });
    // 4 a day for 5 whole days = 20 used, 40 left = 10 days.
    expect(supplyStatus(med, [], now)).toEqual({
      remaining: 40,
      perDay: 4,
      daysLeft: 10,
      low: false,
    });
    const low = { ...med, supply: { onHand: 60, countedAt: hoursAgo(24 * 5 + 1), lowDays: 10 } };
    expect(supplyStatus(low, [], now)?.low).toBe(true);
  });

  it("subtracts logged doses for as-needed medicines", () => {
    const med = makeMed({
      id: "prn",
      frequency: "as-needed",
      times: [],
      dose: "1 tablet",
      prn: { minIntervalHours: null, maxPerDay: null },
      supply: { onHand: 10, countedAt: hoursAgo(48), lowDays: 3 },
    });
    const doses = [
      { id: "a", medId: "prn", takenAt: hoursAgo(5) },
      { id: "b", medId: "prn", takenAt: hoursAgo(72) }, // before the count
    ];
    expect(supplyStatus(med, doses, now)).toMatchObject({
      remaining: 9,
      daysLeft: null,
      low: false,
    });
  });

  it("adds a refill to the current estimate and restarts the count", () => {
    const supply = { onHand: 60, countedAt: hoursAgo(240), lowDays: 7 };
    const next = refill(supply, { remaining: 5, perDay: 2, daysLeft: 2, low: true }, 90, now);
    expect(next).toEqual({ onHand: 95, countedAt: now.toISOString(), lowDays: 7 });
  });

  it("returns null when refill tracking is off", () => {
    expect(supplyStatus(makeMed(), [], now)).toBeNull();
  });
});

describe("buildIcs", () => {
  it("creates one daily event with an alert per dose time", () => {
    const meds = [
      makeMed({
        id: "m1",
        name: "Metformin, ER",
        strength: "500 mg",
        times: ["08:00", "20:00"],
        frequency: "twice-daily",
      }),
      makeMed({ id: "m2", name: "Ibuprofen", frequency: "as-needed", times: [] }),
    ];
    const ics = buildIcs(meds, now);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("RRULE:FREQ=DAILY");
    expect(ics).toContain("DTSTART:20261127T080000");
    expect(ics).toContain("DTSTART:20261127T200000");
    expect(ics).toContain("SUMMARY:Take Metformin\\, ER 500 mg");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).not.toContain("Ibuprofen");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("escapes and folds long lines", () => {
    expect(escapeIcsText("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
    const folded = foldIcsLine(`SUMMARY:${"x".repeat(200)}`);
    for (const line of folded.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(`SUMMARY:${"x".repeat(200)}`);
  });
});
