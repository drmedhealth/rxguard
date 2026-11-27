import { describe, expect, it } from "vitest";
import { currentStep } from "./FirstRunGuide";

describe("currentStep", () => {
  it("walks through add meds -> key or demo -> run check", () => {
    expect(currentStep({ hasMeds: false, hasKey: false, checked: false })).toBe(0);
    expect(currentStep({ hasMeds: true, hasKey: false, checked: false })).toBe(1);
    expect(currentStep({ hasMeds: true, hasKey: true, checked: false })).toBe(2);
    expect(currentStep({ hasMeds: true, hasKey: true, checked: true })).toBe(-1);
  });
});
