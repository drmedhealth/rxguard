import { describe, expect, it } from "vitest";
import {
  defaultUnitSystem,
  formatWeight,
  formatWeightBoth,
  fromKg,
  KG_PER_LB,
  kgToLb,
  lbToKg,
  parseWeight,
  weightLimits,
} from "./units";

describe("weight conversion", () => {
  it("uses the exact pound definition", () => {
    expect(KG_PER_LB).toBe(0.45359237);
    expect(lbToKg(1)).toBe(0.45359237);
    expect(lbToKg(100)).toBeCloseTo(45.359237, 10);
    expect(kgToLb(0.45359237)).toBe(1);
  });

  it("round-trips a typed value without drift", () => {
    for (const lb of [2.3, 100, 154, 176, 176.4, 250.5, 1102.3]) {
      expect(fromKg(lbToKg(lb), "lb")).toBe(lb);
    }
    for (const kg of [1, 45.5, 70, 80, 500]) expect(fromKg(kg, "kg")).toBe(kg);
  });

  it("formats with at most one decimal in the requested unit", () => {
    expect(formatWeight(80, "kg")).toBe("80 kg");
    expect(formatWeight(80, "lb")).toBe("176.4 lb");
    expect(formatWeight(lbToKg(176), "lb")).toBe("176 lb");
    expect(formatWeight(lbToKg(176), "kg")).toBe("79.8 kg");
    expect(formatWeightBoth(80)).toBe("80 kg (176.4 lb)");
  });
});

describe("parseWeight", () => {
  it("stores metric, converting pounds exactly", () => {
    expect(parseWeight("70", "kg")).toEqual({ ok: true, kg: 70 });
    expect(parseWeight(" 176 ", "lb")).toEqual({ ok: true, kg: 176 * KG_PER_LB });
    expect(parseWeight("176.44", "lb")).toEqual({ ok: true, kg: 176.4 * KG_PER_LB });
    expect(parseWeight("70,5", "kg")).toEqual({ ok: true, kg: 70.5 });
    expect(parseWeight("", "lb")).toEqual({ ok: true, kg: null });
  });

  it("keeps limits inside the stored range and words errors in the active unit", () => {
    expect(weightLimits("kg")).toEqual({ min: 1, max: 500 });
    expect(weightLimits("lb")).toEqual({ min: 2.3, max: 1102.3 });
    expect(parseWeight("2000", "lb")).toEqual({
      ok: false,
      error: "Enter a weight between 2.3 and 1,102.3 lb.",
    });
    expect(parseWeight("0", "kg")).toEqual({
      ok: false,
      error: "Enter a weight between 1 and 500 kg.",
    });
    expect(parseWeight("abc", "lb")).toMatchObject({ ok: false, error: /lb\.$/ });
  });
});

describe("defaultUnitSystem", () => {
  it("picks imperial for en-US and the US, Liberia and Myanmar regions", () => {
    expect(defaultUnitSystem(["en-US", "en"])).toBe("imperial");
    expect(defaultUnitSystem(["es-US"])).toBe("imperial");
    expect(defaultUnitSystem(["en-LR"])).toBe("imperial");
    expect(defaultUnitSystem(["my-MM"])).toBe("imperial");
    expect(defaultUnitSystem(["en_us"])).toBe("imperial");
  });

  it("picks metric elsewhere or when the region is unknown", () => {
    expect(defaultUnitSystem(["en-GB", "en-US"])).toBe("metric");
    expect(defaultUnitSystem(["de-DE"])).toBe("metric");
    expect(defaultUnitSystem(["en"])).toBe("metric");
    expect(defaultUnitSystem([])).toBe("metric");
    expect(defaultUnitSystem(undefined)).toBe("metric");
  });
});
