import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { acetaminophenDailyTotal, findDuplicates, findExistingDuplicate } from "./duplicates";

const tylenol = makeMed({
  id: "tylenol",
  name: "Acetaminophen (Tylenol)",
  rxcui: "209387",
  ingredients: ["acetaminophen"],
  strength: "500 mg",
  dose: "2 tablets",
  frequency: "four-times-daily",
  times: ["08:00", "12:00", "16:00", "20:00"],
});
const norco = makeMed({
  id: "norco",
  name: "Acetaminophen / Hydrocodone Bitartrate (Norco)",
  rxcui: "856999",
  ingredients: ["acetaminophen", "hydrocodone"],
  strength: "325 mg / 5 mg",
  dose: "1 tablet",
  frequency: "three-times-daily",
  times: ["08:00", "14:00", "20:00"],
});

describe("findExistingDuplicate", () => {
  it("matches by RxCUI or by name, ignoring the medication being edited", () => {
    const meds = [tylenol];
    expect(findExistingDuplicate(meds, { name: "Other", rxcui: "209387" })?.id).toBe("tylenol");
    expect(
      findExistingDuplicate(meds, { name: " acetaminophen (tylenol) ", rxcui: null })?.id,
    ).toBe("tylenol");
    expect(
      findExistingDuplicate(meds, { id: "tylenol", name: tylenol.name, rxcui: "209387" }),
    ).toBe(null);
    expect(findExistingDuplicate(meds, { name: "Ibuprofen", rxcui: "5640" })).toBeNull();
  });
});

describe("findDuplicates", () => {
  it("flags acetaminophen in Tylenol + Norco with a daily total", () => {
    const findings = findDuplicates([tylenol, norco]);
    const shared = findings.find((f) => f.kind === "shared-ingredient");
    expect(shared?.severity).toBe("major");
    expect(shared?.medIds.sort()).toEqual(["norco", "tylenol"]);
    expect(shared?.title).toContain("Acetaminophen");
    // 500 mg x 2 x 4 = 4000, plus 325 x 3 = 975 -> 4975 mg
    expect(shared?.detail).toContain("4,975 mg");
    expect(shared?.detail).toContain("above the usual daily maximum");
  });

  it("flags the same product listed twice once, not again as a shared ingredient", () => {
    const findings = findDuplicates([tylenol, { ...tylenol, id: "tylenol-2" }]);
    expect(findings[0]?.kind).toBe("same-product");
    expect(findings.some((f) => f.kind === "shared-ingredient")).toBe(false);
    // Both entries together would exceed the acetaminophen maximum, which is still reported.
    expect(findings.some((f) => f.kind === "acetaminophen")).toBe(true);
  });

  it("matches an unlinked manual entry against a linked one by name", () => {
    const manual = makeMed({ id: "manual", name: tylenol.name, rxcui: null, ingredients: [] });
    expect(findDuplicates([tylenol, manual])[0]?.kind).toBe("same-product");
  });

  it("flags two drugs from the same class", () => {
    const ibuprofen = makeMed({ id: "ibu", name: "Ibuprofen", ingredients: ["ibuprofen"] });
    const naproxen = makeMed({ id: "nap", name: "Naproxen", ingredients: ["naproxen sodium"] });
    const findings = findDuplicates([ibuprofen, naproxen]);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.kind).toBe("same-class");
    expect(findings[0]?.title).toContain("NSAID");
  });

  it("reports nothing for unrelated medications", () => {
    const a = makeMed({ id: "a", name: "Metformin", ingredients: ["metformin"] });
    const b = makeMed({ id: "b", name: "Lisinopril", ingredients: ["lisinopril"] });
    expect(findDuplicates([a, b])).toEqual([]);
  });

  it("warns when a single product exceeds the acetaminophen maximum", () => {
    const heavy = { ...tylenol, dose: "3 tablets" }; // 500 x 3 x 4 = 6000
    const findings = findDuplicates([heavy]);
    expect(findings[0]?.kind).toBe("acetaminophen");
    expect(findings[0]?.detail).toContain("6,000 mg");
  });
});

describe("acetaminophenDailyTotal", () => {
  it("lists medications whose amount cannot be computed", () => {
    const prn = makeMed({
      id: "prn",
      name: "Tylenol",
      ingredients: ["acetaminophen"],
      strength: "500 mg",
      frequency: "as-needed",
      times: [],
    });
    const total = acetaminophenDailyTotal([prn, norco]);
    expect(total?.totalMg).toBe(975);
    expect(total?.unknown).toEqual(["prn"]);
    expect(acetaminophenDailyTotal([makeMed()])).toBeNull();
  });

  it("handles liquids measured in ml", () => {
    const liquid = makeMed({
      name: "Acetaminophen",
      ingredients: ["acetaminophen"],
      strength: "160 mg/5ml",
      dose: "10 ml",
      times: ["08:00", "20:00"],
      frequency: "twice-daily",
    });
    expect(acetaminophenDailyTotal([liquid])?.totalMg).toBe(640);
  });
});
