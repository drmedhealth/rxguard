import type { Medication } from "@/domain/schemas";
import { ingredientsForManualName } from "./ingredients";
import type { MedDraft } from "./naming";

function same(a: string, b: string): boolean {
  return (
    a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ")
  );
}

export interface EditOutcome {
  draft: MedDraft;
  /** True when the RxNorm link was removed because the name changed. */
  unlinked: boolean;
}

/**
 * Pure: applies an edit without keeping stale RxNorm data. Renaming a
 * medication means its RxCUI and ingredients no longer describe it, so they
 * are cleared and the medication becomes a manual entry (ingredients are
 * re-derived from the new name). A strength change keeps the ingredients but
 * drops the RxCUI, which identifies one specific strength.
 */
export function applyMedEdit(original: Medication, draft: MedDraft): EditOutcome {
  if (!same(original.name, draft.name)) {
    return {
      draft: {
        ...draft,
        rxcui: null,
        ingredients: ingredientsForManualName(draft.name),
        source: "manual",
      },
      unlinked: original.rxcui !== null || original.source !== "manual",
    };
  }
  if (!same(original.strength, draft.strength) && draft.rxcui !== null) {
    return { draft: { ...draft, rxcui: null }, unlinked: false };
  }
  return { draft, unlinked: false };
}

/** Pure: validation message for a draft, or null when it can be saved. */
export function validateDraft(draft: MedDraft): string | null {
  if (!draft.name.trim()) return "Enter the medication name.";
  if (draft.frequency !== "as-needed" && draft.times.length === 0) {
    return "Add at least one dose time, or choose “As needed”.";
  }
  return null;
}
