import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { applyMedEdit, validateDraft } from "./edit";
import { emptyDraft } from "./naming";

const linked = makeMed({
  id: "x",
  name: "Warfarin Sodium (Coumadin)",
  rxcui: "855332",
  ingredients: ["warfarin"],
  strength: "5 mg",
  source: "search",
});

describe("applyMedEdit", () => {
  it("clears the RxCUI and ingredients when the name changes", () => {
    const { draft, unlinked } = applyMedEdit(linked, { ...linked, name: "Tylenol" });
    expect(unlinked).toBe(true);
    expect(draft.rxcui).toBeNull();
    expect(draft.source).toBe("manual");
    expect(draft.ingredients).toEqual(["acetaminophen"]);
  });

  it("drops only the RxCUI when the strength changes", () => {
    const { draft, unlinked } = applyMedEdit(linked, { ...linked, strength: "2 mg" });
    expect(unlinked).toBe(false);
    expect(draft.rxcui).toBeNull();
    expect(draft.ingredients).toEqual(["warfarin"]);
    expect(draft.source).toBe("search");
  });

  it("keeps everything when only schedule fields change", () => {
    const { draft } = applyMedEdit(linked, { ...linked, times: ["09:00"] });
    expect(draft.rxcui).toBe("855332");
  });
});

describe("validateDraft", () => {
  it("rejects a scheduled medication with no dose times", () => {
    expect(validateDraft({ ...emptyDraft(), name: "A", times: [] })).toMatch(/dose time/);
    expect(validateDraft({ ...emptyDraft(), name: "A", frequency: "as-needed", times: [] })).toBe(
      null,
    );
    expect(validateDraft({ ...emptyDraft(), name: " " })).toMatch(/name/);
  });
});
