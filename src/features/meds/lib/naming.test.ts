import { describe, expect, it } from "vitest";
import { draftFromScan, splitRxNormName } from "./naming";

describe("splitRxNormName", () => {
  it.each([
    ["warfarin sodium 5 MG Oral Tablet [Coumadin]", "Warfarin Sodium (Coumadin)", "5 mg"],
    ["atorvastatin 40 MG Oral Tablet", "Atorvastatin", "40 mg"],
    ["amoxicillin 250 MG/5ML Oral Suspension", "Amoxicillin", "250 mg/5ml"],
    ["warfarin", "Warfarin", ""],
    ["omeprazole Delayed Release Oral Capsule", "Omeprazole", ""],
  ])("%s", (raw, name, strength) => {
    expect(splitRxNormName(raw)).toEqual({ name, strength });
  });
});

describe("draftFromScan", () => {
  it("keeps valid times and falls back to frequency defaults", () => {
    const base = {
      isMedicationLabel: true,
      drugName: "LISINOPRIL",
      strength: "10 mg",
      dose: "",
      frequency: "twice-daily" as const,
      instructions: "Take with water",
      confidence: "high" as const,
    };
    expect(draftFromScan({ ...base, times: ["21:00", "bad", "07:00"] }).times).toEqual([
      "07:00",
      "21:00",
    ]);
    const fallback = draftFromScan({ ...base, times: [] });
    expect(fallback.times).toEqual(["08:00", "20:00"]);
    expect(fallback.name).toBe("Lisinopril");
    expect(fallback.dose).toBe("1 tablet");
    expect(fallback.source).toBe("scan");
  });
});
