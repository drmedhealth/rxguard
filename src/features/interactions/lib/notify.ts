import { useAnalysisStore } from "@/stores/analysisStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "sonner";
import type { RunResult } from "./runAnalysis";

/** User feedback for the outcome of an interaction check. */
export function notifyRunResult(result: RunResult): void {
  switch (result) {
    case "ok":
      toast.success("Interaction check complete");
      break;
    case "demo":
      toast.info("Showing pre-computed demo results", {
        description: "Add an API key in Settings to run a live check.",
      });
      break;
    case "demo-edited":
      toast.warning("Sample results only cover the unchanged demo list", {
        description: "Add an AI key to check your edits, or exit demo mode.",
        action: { label: "Settings", onClick: () => useUIStore.getState().setSettingsOpen(true) },
      });
      break;
    case "needs-key":
      toast.warning("Add an AI key to check this list", {
        description: "Or try the demo sandbox to explore with sample results.",
        action: { label: "Settings", onClick: () => useUIStore.getState().setSettingsOpen(true) },
      });
      break;
    case "too-few":
      toast.info("Add medications first");
      break;
    case "cancelled":
      toast("Check cancelled");
      break;
    case "error": {
      const error = useAnalysisStore.getState().error;
      toast.error(error?.title ?? "The check failed", { description: error?.hint });
      break;
    }
  }
}
