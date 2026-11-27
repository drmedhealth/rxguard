import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import {
  buildDailyTimeline,
  defaultTimesFor,
  doseId,
  nextDose,
  normalizeTimes,
  migrateRecords,
  planTimeMigration,
  remindersDue,
  slotsDueForReminder,
  slotState,
} from "./schedule";

describe("defaultTimesFor", () => {
  it("returns sensible defaults and fresh arrays", () => {
    expect(defaultTimesFor("twice-daily")).toEqual(["08:00", "20:00"]);
    expect(defaultTimesFor("as-needed")).toEqual([]);
    const a = defaultTimesFor("once-daily");
    a.push("12:00");
    expect(defaultTimesFor("once-daily")).toEqual(["08:00"]);
  });
});

describe("normalizeTimes", () => {
  it("sorts chronologically and removes duplicates", () => {
    expect(normalizeTimes(["20:00", "08:00", "20:00", "13:30"])).toEqual([
      "08:00",
      "13:30",
      "20:00",
    ]);
  });
});

describe("buildDailyTimeline", () => {
  const meds = [
    makeMed({ id: "b", name: "Beta", times: ["20:00", "08:00"], frequency: "twice-daily" }),
    makeMed({ id: "a", name: "Alpha", times: ["08:00"] }),
    makeMed({ id: "p", name: "Prn", times: ["09:00"], frequency: "as-needed" }),
  ];

  it("orders by time then name and skips as-needed medicines", () => {
    const slots = buildDailyTimeline(meds, "2026-03-01");
    expect(slots.map((s) => `${s.time} ${s.med.name}`)).toEqual([
      "08:00 Alpha",
      "08:00 Beta",
      "20:00 Beta",
    ]);
    expect(slots[0]?.id).toBe(doseId("2026-03-01", "a", "08:00"));
  });

  it("finds the next dose", () => {
    const slots = buildDailyTimeline(meds, "2026-03-01");
    expect(nextDose(slots, 9 * 60)?.time).toBe("20:00");
    expect(nextDose(slots, 21 * 60)).toBeNull();
  });
});

describe("slotState", () => {
  it("covers every state", () => {
    expect(slotState("08:00", 7 * 60, undefined, true, false)).toBe("upcoming");
    expect(slotState("08:00", 8 * 60 + 30, undefined, true, false)).toBe("due");
    expect(slotState("08:00", 10 * 60, undefined, true, false)).toBe("missed");
    expect(slotState("08:00", 10 * 60, "taken", true, false)).toBe("taken");
    expect(slotState("08:00", 0, undefined, false, true)).toBe("missed");
    expect(slotState("08:00", 0, undefined, false, false)).toBe("upcoming");
  });
});

describe("slotsDueForReminder", () => {
  const slots = buildDailyTimeline([makeMed({ id: "a", times: ["08:00"] })], "2026-03-01");

  it("fires within the window only once", () => {
    expect(slotsDueForReminder(slots, 8 * 60, () => false)).toHaveLength(1);
    expect(slotsDueForReminder(slots, 8 * 60 + 1, () => false)).toHaveLength(1);
    // Still fires when a throttled background tab only ticks a few minutes late.
    expect(slotsDueForReminder(slots, 8 * 60 + 5, () => false)).toHaveLength(1);
    expect(slotsDueForReminder(slots, 8 * 60 + 10, () => false)).toHaveLength(0);
    expect(slotsDueForReminder(slots, 7 * 60 + 59, () => false)).toHaveLength(0);
    expect(slotsDueForReminder(slots, 8 * 60, () => true)).toHaveLength(0);
  });
});

describe("dose time migration", () => {
  it("maps moved times in order and keeps unchanged ones", () => {
    expect([...planTimeMigration(["08:00", "20:00"], ["09:00", "20:00"])]).toEqual([
      ["08:00", "09:00"],
    ]);
    expect(planTimeMigration(["08:00"], ["08:00", "20:00"]).size).toBe(0);
    expect([...planTimeMigration(["08:00", "14:00"], ["07:00"])]).toEqual([["08:00", "07:00"]]);
  });

  it("moves records to the new slot id without overwriting existing ones", () => {
    const rec = (date: string, time: string) => ({
      id: doseId(date, "m", time),
      date,
      medId: "m",
      time,
      status: "taken" as const,
      recordedAt: "",
    });
    const records = [
      rec("2026-03-01", "08:00"),
      rec("2026-03-02", "08:00"),
      rec("2026-03-02", "09:00"),
    ];
    const { put, remove } = migrateRecords(records, "m", new Map([["08:00", "09:00"]]));
    expect(remove).toEqual([
      doseId("2026-03-01", "m", "08:00"),
      doseId("2026-03-02", "m", "08:00"),
    ]);
    expect(put.map((r) => r.id)).toEqual([doseId("2026-03-01", "m", "09:00")]);
  });
});

describe("remindersDue across midnight", () => {
  const late = makeMed({ id: "late", times: ["23:58"], frequency: "bedtime" });

  it("still reminds for yesterday's 23:58 dose at 00:03", () => {
    const due = remindersDue([late], new Date(2026, 2, 8, 0, 3), () => false);
    expect(due.map((s) => s.id)).toEqual([doseId("2026-03-07", "late", "23:58")]);
  });

  it("does not remind outside the window or when already handled", () => {
    expect(remindersDue([late], new Date(2026, 2, 8, 0, 30), () => false)).toEqual([]);
    expect(remindersDue([late], new Date(2026, 2, 8, 0, 3), () => true)).toEqual([]);
    expect(remindersDue([late], new Date(2026, 2, 7, 23, 59), () => false)).toHaveLength(1);
  });
});
