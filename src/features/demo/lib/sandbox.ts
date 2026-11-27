import { reportInputKey } from "@/features/interactions/lib/analyze";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { DEMO_MEDS, DEMO_PROFILE, DEMO_REPORT } from "./demoData";

/** Replaces the current list with the demo list, profile and pre-computed report. */
export function loadDemo(): void {
  useMedsStore.getState().replaceAll(DEMO_MEDS);
  useProfileStore.getState().setProfile(DEMO_PROFILE);
  useAnalysisStore.getState().setReport({
    ...DEMO_REPORT,
    generatedAt: new Date().toISOString(),
    inputKey: reportInputKey(DEMO_MEDS, DEMO_PROFILE),
  });
}

export function isDemoActive(medIds: readonly string[]): boolean {
  return medIds.length > 0 && medIds.every((id) => id.startsWith("demo_"));
}
