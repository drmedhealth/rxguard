import { NO_PRN_LIMITS } from "@/domain/schemas";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import {
  dosesPerDay,
  ingredientStrength,
  ingredientsForManualName,
  knownProductIngredients,
  normalizeIngredient,
  parseDoseAmount,
  parseStrengthMg,
} from "./ingredients";

describe("normalizeIngredient", () => {
  it.each([
    ["Hydrocodone Bitartrate", "hydrocodone"],
    ["metoprolol succinate", "metoprolol"],
    ["Paracetamol", "acetaminophen"],
    ["ACETAMINOPHEN", "acetaminophen"],
    ["warfarin sodium", "warfarin"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeIngredient(input)).toBe(expected);
  });
});

describe("known products", () => {
  it("maps common brands typed manually", () => {
    expect(knownProductIngredients("Tylenol Extra Strength")).toEqual(["acetaminophen"]);
    expect(knownProductIngredients("Norco 5/325")).toEqual(["acetaminophen", "hydrocodone"]);
    expect(knownProductIngredients("Metformin")).toBeNull();
    expect(ingredientsForManualName("Paracetamol")).toEqual(["acetaminophen"]);
    expect(ingredientsForManualName("Metformin")).toEqual(["metformin"]);
  });
});

describe("strength and dose parsing", () => {
  it("parses strengths", () => {
    expect(parseStrengthMg("500 mg")).toEqual({ mg: 500, perMl: null });
    expect(parseStrengthMg("1 g")).toEqual({ mg: 1000, perMl: null });
    expect(parseStrengthMg("160 mg/5ml")).toEqual({ mg: 160, perMl: 5 });
    expect(parseStrengthMg("")).toBeNull();
  });

  it("parses doses", () => {
    expect(parseDoseAmount("2 tablets")).toEqual({ amount: 2, unit: "unit" });
    expect(parseDoseAmount("1 capsule")).toEqual({ amount: 1, unit: "unit" });
    expect(parseDoseAmount("10 ml")).toEqual({ amount: 10, unit: "ml" });
    expect(parseDoseAmount("half tablet")).toEqual({ amount: 0.5, unit: "unit" });
    expect(parseDoseAmount("")).toEqual({ amount: 1, unit: "unit" });
    expect(parseDoseAmount("one puff")).toBeNull();
  });

  it("aligns combination strengths with ingredient names", () => {
    const norco = makeMed({
      name: "Acetaminophen / Hydrocodone Bitartrate (Norco)",
      strength: "325 mg / 5 mg",
      ingredients: ["acetaminophen", "hydrocodone"],
    });
    expect(ingredientStrength(norco, "acetaminophen")).toEqual({ mg: 325, perMl: null });
    expect(ingredientStrength(norco, "hydrocodone")).toEqual({ mg: 5, perMl: null });
    expect(ingredientStrength(norco, "ibuprofen")).toBeNull();
  });

  it("counts doses per day", () => {
    expect(dosesPerDay(makeMed({ times: ["08:00", "20:00"], frequency: "twice-daily" }))).toBe(2);
    expect(dosesPerDay(makeMed({ frequency: "as-needed", times: [], prn: NO_PRN_LIMITS }))).toBe(
      null,
    );
    expect(
      dosesPerDay(
        makeMed({ frequency: "as-needed", times: [], prn: { minIntervalHours: 4, maxPerDay: 6 } }),
      ),
    ).toBe(6);
  });
});
