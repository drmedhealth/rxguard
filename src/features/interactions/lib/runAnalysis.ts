/**
 * App-level action that runs an interaction check against the stores. Only one
 * analysis runs at a time; starting a new one cancels the previous request.
 */
import { DEMO_REPORT } from "@/features/demo/lib/demoData";
import { getActiveProvider } from "@/features/settings/lib/activeProvider";
import { describeError, isAIError } from "@/lib/ai/errors";
import { isAbortError } from "@/lib/utils";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { analyzeInteractions, reportInputKey } from "./analyze";

let controller: AbortController | null = null;

export type RunResult = "ok" | "demo" | "needs-key" | "cancelled" | "error" | "too-few";

/** True when the list is exactly the demo list, so pre-computed results apply. */
function isDemoList(ids: string[]): boolean {
  return (
    ids.length === DEMO_REPORT.medIds.length && DEMO_REPORT.medIds.every((id) => ids.includes(id))
  );
}

export async function runAnalysis(): Promise<RunResult> {
  const meds = useMedsStore.getState().meds;
  const analysis = useAnalysisStore.getState();
  if (meds.length === 0) return "too-few";

  const provider = await getActiveProvider();
  if (!provider) {
    if (isDemoList(meds.map((m) => m.id))) {
      analysis.setReport({
        ...DEMO_REPORT,
        generatedAt: new Date().toISOString(),
        inputKey: reportInputKey(meds, useProfileStore.getState().profile),
      });
      return "demo";
    }
    return "needs-key";
  }

  controller?.abort();
  const current = new AbortController();
  controller = current;
  analysis.setRunning();
  try {
    const report = await analyzeInteractions(provider, meds, useProfileStore.getState().profile, {
      signal: current.signal,
      onStage: (stage) => useAnalysisStore.getState().setStage(stage),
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
    useAnalysisStore.getState().setError(describeError(error));
    return "error";
  } finally {
    if (controller === current) controller = null;
  }
}

export function cancelAnalysis(): void {
  controller?.abort();
}
