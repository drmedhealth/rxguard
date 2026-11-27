/**
 * Demo sandbox. Entering the demo swaps sample data into the in-memory stores
 * while every persistent write is blocked (see stores/persist.ts and the
 * adherence store), so the user's own medications, profile, results and dose
 * history are never read into the demo or overwritten by it. Exiting reloads
 * the user's data from storage. Reloading the page also ends the demo.
 */
import { cancelAnalysis } from "@/features/interactions/lib/runAnalysis";
import { useAdherenceStore } from "@/stores/adherenceStore";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useDemoStore } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { EMPTY_WALLET_INFO } from "@/domain/schemas";
import { usePrnStore } from "@/stores/prnStore";
import { useProfileStore } from "@/stores/profileStore";
import { useWalletStore } from "@/stores/walletStore";
import { navigateToTab } from "@/stores/uiStore";
import { toast } from "sonner";
import { DEMO_MEDS, DEMO_PROFILE, DEMO_REPORT, demoInputKey } from "./demoData";

/** Opens the demo sandbox with the sample list, profile and pre-computed report. */
export function enterDemo(): void {
  cancelAnalysis();
  // Block persistence first, then swap in-memory data.
  useDemoStore.getState().setActive(true);
  useAdherenceStore.getState().enterSandbox();
  useMedsStore.getState().replaceAll(DEMO_MEDS);
  useProfileStore.setState({ profile: DEMO_PROFILE });
  usePrnStore.setState({ doses: [] });
  useWalletStore.setState({ info: EMPTY_WALLET_INFO });
  useAnalysisStore.getState().clear();
  useAnalysisStore.getState().setReport({
    ...DEMO_REPORT,
    generatedAt: new Date().toISOString(),
    inputKey: demoInputKey(),
  });
}

/** Leaves the sandbox and restores the user's own data from storage. */
export async function exitDemo(): Promise<void> {
  if (!useDemoStore.getState().active) return;
  cancelAnalysis();
  useAnalysisStore.getState().clear();
  useDemoStore.getState().setActive(false);
  await Promise.all([
    useMedsStore.persist.rehydrate(),
    useProfileStore.persist.rehydrate(),
    useAnalysisStore.persist.rehydrate(),
    usePrnStore.persist.rehydrate(),
    useWalletStore.persist.rehydrate(),
  ]);
  await useAdherenceStore.getState().exitSandbox();
}

/** True while the demo sandbox is active. */
export function isDemoActive(): boolean {
  return useDemoStore.getState().active;
}

/** UI entry point: opens the sandbox and shows the sample results. */
export function startDemo(): void {
  enterDemo();
  navigateToTab("interactions");
  toast.success("Demo mode", {
    description: "Sample data in a sandbox. Your own list is untouched; exit any time.",
  });
}
