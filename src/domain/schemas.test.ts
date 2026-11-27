import { toProviderJSONSchema } from "@/lib/ai/json";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import {
  AdherenceRecordSchema,
  ClockTimeSchema,
  InteractionLLMOutputSchema,
  InteractionReportSchema,
  LabelScanSchema,
  MedicationSchema,
  ProfileSchema,
} from "./schemas";
import { DEMO_MEDS, DEMO_PROFILE, DEMO_REPORT } from "@/features/demo/lib/demoData";

describe("domain schemas", () => {
  it("validates clock times", () => {
    expect(ClockTimeSchema.safeParse("08:30").success).toBe(true);
    expect(ClockTimeSchema.safeParse("24:00").success).toBe(false);
    expect(ClockTimeSchema.safeParse("8:30").success).toBe(false);
  });

  it("requires a medication name", () => {
    expect(MedicationSchema.safeParse(makeMed()).success).toBe(true);
    expect(MedicationSchema.safeParse(makeMed({ name: "  " })).success).toBe(false);
  });

  it("bounds the profile age", () => {
    expect(ProfileSchema.safeParse({ ...DEMO_PROFILE, age: 200 }).success).toBe(false);
  });

  it("accepts the demo data", () => {
    expect(DEMO_MEDS.every((m) => MedicationSchema.safeParse(m).success)).toBe(true);
    expect(InteractionReportSchema.safeParse(DEMO_REPORT).success).toBe(true);
  });

  it("loads reports saved before labelErrors / inputKey existed", () => {
    const { labelErrors: _l, inputKey: _k, unresolvedFindings: _u, ...legacy } = DEMO_REPORT;
    const parsed = InteractionReportSchema.parse(legacy);
    expect(parsed.labelErrors).toEqual([]);
    expect(parsed.inputKey).toBe("");
    expect(parsed.unresolvedFindings).toBe(0);
  });

  it("rejects malformed LLM output", () => {
    expect(
      InteractionLLMOutputSchema.safeParse({
        summary: "",
        findings: [{ medAId: "m1", medBId: "m2", severity: "catastrophic" }],
      }).success,
    ).toBe(false);
  });

  it("rejects adherence rows with bad dates", () => {
    expect(
      AdherenceRecordSchema.safeParse({
        id: "x",
        date: "03/01/2026",
        medId: "m",
        time: "08:00",
        status: "taken",
        recordedAt: "",
      }).success,
    ).toBe(false);
  });
});

describe("provider JSON schemas", () => {
  it("are closed objects with every property required (strict mode compatible)", () => {
    const schema = toProviderJSONSchema(LabelScanSchema);
    expect(schema.$schema).toBeUndefined();
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(Object.keys(schema.properties as object));

    const nested = toProviderJSONSchema(InteractionLLMOutputSchema) as {
      properties: { findings: { items: { additionalProperties: boolean; required: string[] } } };
    };
    expect(nested.properties.findings.items.additionalProperties).toBe(false);
    expect(nested.properties.findings.items.required).toContain("evidence");
  });
});
