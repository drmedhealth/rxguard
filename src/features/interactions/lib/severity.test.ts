import { describe, expect, it } from "vitest";
import { countBySeverity, maxSeverity, normalizeSeverity, sortBySeverity } from "./severity";

describe("normalizeSeverity", () => {
  it.each([
    ["major", "major"],
    ["Severe", "major"],
    ["contraindicated", "major"],
    ["  MODERATE ", "moderate"],
    ["medium", "moderate"],
    ["mild", "minor"],
    ["Low-risk", "minor"],
  ] as const)("maps %s to %s", (input, expected) => {
    expect(normalizeSeverity(input)).toBe(expected);
  });

  it("returns null for unknown words", () => {
    expect(normalizeSeverity("unknown")).toBeNull();
    expect(normalizeSeverity("")).toBeNull();
  });
});

describe("severity helpers", () => {
  it("finds the highest severity", () => {
    expect(maxSeverity(["minor", "major", "moderate"])).toBe("major");
    expect(maxSeverity([])).toBeNull();
  });

  it("counts each level", () => {
    expect(countBySeverity(["minor", "minor", "major"])).toEqual({
      major: 1,
      moderate: 0,
      minor: 2,
    });
  });

  it("sorts most severe first and keeps order within a level", () => {
    const sorted = sortBySeverity([
      { severity: "minor" as const, n: 1 },
      { severity: "major" as const, n: 2 },
      { severity: "minor" as const, n: 3 },
      { severity: "moderate" as const, n: 4 },
    ]);
    expect(sorted.map((s) => s.n)).toEqual([2, 4, 1, 3]);
  });
});
