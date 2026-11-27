import { EMPTY_PROFILE } from "@/domain/schemas";
import { describe, expect, it } from "vitest";
import { contextMessages } from "./prompts";

const userText = (weightKg: number | null) =>
  contextMessages(["[m1] Example"], { ...EMPTY_PROFILE, weightKg })[1]?.content ?? "";

describe("contextMessages", () => {
  it("sends the weight in both kg and lb", () => {
    expect(userText(80)).toContain("Weight: 80 kg (176.4 lb)");
    expect(userText(176 * 0.45359237)).toContain("Weight: 79.8 kg (176 lb)");
    expect(userText(null)).toContain("Weight: not given");
  });
});
