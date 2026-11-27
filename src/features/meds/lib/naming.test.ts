import { describe, expect, it } from "vitest";
import { draftFromScan, splitRxNormName } from "./naming";

describe("splitRxNormName", () => {
  it.each([
    ["warfarin sodium 5 MG Oral Tablet [Coumadin]", "Warfarin Sodium (Coumadin)", "5 mg"],
    ["atorvastatin 40 MG Oral Tablet", "Atorvastatin", "40 mg"],
    ["amoxicillin 250 MG/5ML Oral Suspension", "Amoxicillin", "250 mg/5ml"],
    ["warfarin", "Warfarin", ""],
    ["omeprazole Delayed Release Oral Capsule", "Omeprazole DR", ""],
    // Real RxNav formats for combination and extended-release products
    [
      "acetaminophen 325 MG / hydrocodone bitartrate 5 MG Oral Tablet [Norco]",
      "Acetaminophen / Hydrocodone Bitartrate (Norco)",
      "325 mg / 5 mg",
    ],
    [
      "acetaminophen 325 MG / hydrocodone bitartrate 5 MG Oral Tablet",
      "Acetaminophen / Hydrocodone Bitartrate",
      "325 mg / 5 mg",
    ],
    [
      "amoxicillin 875 MG / clavulanate potassium 125 MG Oral Tablet [Augmentin]",
      "Amoxicillin / Clavulanate Potassium (Augmentin)",
      "875 mg / 125 mg",
    ],
    [
      "24 HR metformin hydrochloride 500 MG Extended Release Oral Tablet",
      "Metformin Hydrochloride ER (24 hr)",
      "500 mg",
    ],
    [
      "24 HR metoprolol succinate 25 MG Extended Release Oral Tablet [Toprol]",
      "Metoprolol Succinate ER (24 hr) (Toprol)",
      "25 mg",
    ],
    [
      "12 HR guaifenesin 600 MG / pseudoephedrine hydrochloride 60 MG Extended Release Oral Tablet [Mucinex D]",
      "Guaifenesin / Pseudoephedrine Hydrochloride ER (12 hr) (Mucinex D)",
      "600 mg / 60 mg",
    ],
    [
      "fluticasone propionate 0.25 MG/ACTUAT / salmeterol 0.05 MG/ACTUAT Dry Powder Inhaler [Advair]",
      "Fluticasone Propionate / Salmeterol (Advair)",
      "0.25 mg/actuat / 0.05 mg/actuat",
    ],
    [
      "omeprazole 20 MG Delayed Release Oral Capsule [Prilosec]",
      "Omeprazole DR (Prilosec)",
      "20 mg",
    ],
    [
      "insulin glargine 100 UNT/ML Injectable Solution [Lantus]",
      "Insulin Glargine (Lantus)",
      "100 unt/ml",
    ],
    ["acetaminophen / hydrocodone Oral Tablet", "Acetaminophen / Hydrocodone", ""],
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
