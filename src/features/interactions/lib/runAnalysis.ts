/**
 * App-level action that runs an interaction check against the stores. Only one
 * analysis runs at a time; starting a new one cancels the previous request.
 */
import { DEMO_REPORT, demoInputKey } from "@/features/demo/lib/demoData";
import { getActiveProvider } from "@/features/settings/lib/activeProvider";
import { describeError, isAIError } from "@/lib/ai/errors";
import { isAbortError } from "@/lib/utils";
import { useAnalysisStore } from "@/stores/analysisStore";
import { isDemoSandbox } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import type { Medication, Profile } from "@/domain/schemas";
import { analyzeInteractions, reportInputKey } from "./analyze";

let controller: AbortController | null = null;

export type RunResult =
  "ok" | "demo" | "demo-edited" | "needs-key" | "cancelled" | "error" | "too-few";

/**
 * True only when the demo sandbox is active and the list and profile are
 * exactly the untouched sample, so the pre-computed results apply. Matching by
 * id alone is not enough: an edited demo medication keeps its id.
 */
export function isUneditedDemo(meds: readonly Medication[], profile: Profile): boolean {
  return isDemoSandbox() && reportInputKey(meds, profile) === demoInputKey();
}

export async function runAnalysis(): Promise<RunResult> {
  const meds = useMedsStore.getState().meds;
  const analysis = useAnalysisStore.getState();
  if (meds.length === 0) return "too-few";

  const profile = useProfileStore.getState().profile;
  const provider = await getActiveProvider();
  if (!provider) {
    if (isUneditedDemo(meds, profile)) {
      analysis.setReport({
        ...DEMO_REPORT,
        generatedAt: new Date().toISOString(),
        inputKey: demoInputKey(),
      });
      return "demo";
    }
    return isDemoSandbox() ? "demo-edited" : "needs-key";
  }

  controller?.abort();
  const current = new AbortController();
  controller = current;
  analysis.setRunning();
  try {
    const report = await analyzeInteractions(provider, meds, profile, {
      signal: current.signal,
      onStage: (stage) => {
        if (controller === current) useAnalysisStore.getState().setStage(stage);
      },
      onProgress: (done, total) => {
        if (controller === current) useAnalysisStore.getState().setProgress(done, total);
      },
    });
    if (controller === current) useAnalysisStore.getState().setReport(report);
    return "ok";
  } catch (error) {
    if (
      current.signal.aborted ||
      isAbortError(error) ||
      (isAIError(error) && error.kind === "aborted")
    ) {
      if (controller === current) useAnalysisStore.getState().setIdle();
      return "cancelled";
    }
    if (controller === current) useAnalysisStore.getState().setError(describeError(error));
    return "error";
  } finally {
    if (controller === current) controller = null;
  }
}

export function cancelAnalysis(): void {
  controller?.abort();
}
