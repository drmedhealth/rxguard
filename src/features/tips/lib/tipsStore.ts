import type { Medication } from "@/domain/schemas";
import { DEMO_TIPS } from "@/features/demo/lib/demoData";
import { isUneditedDemo } from "@/features/interactions/lib/runAnalysis";
import { getActiveProvider } from "@/features/settings/lib/activeProvider";
import { describeError, isAIError } from "@/lib/ai/errors";
import { useProfileStore } from "@/stores/profileStore";
import { create } from "zustand";
import { costTipsMessages } from "./tips";

/** Pure: fingerprint of what the tips depend on (names, strengths, doses). */
export function tipsKey(meds: readonly Medication[]): string {
  return meds
    .map((m) => [m.name, m.strength, m.dose].map((p) => p.trim().toLowerCase()).join("|"))
    .sort()
    .join(";");
}

interface TipsState {
  text: string;
  /** tipsKey of the list the text was generated for. */
  key: string | null;
  streaming: boolean;
  error: { title: string; hint?: string } | null;
  generate: (meds: Medication[]) => Promise<void>;
  stop: () => void;
  /** Drops tips (and stops a stream) that no longer match the list. */
  invalidate: (currentKey: string) => void;
}

// The stream lives outside React, so it keeps going while the tab is switched.
let controller: AbortController | null = null;

export const useTipsStore = create<TipsState>()((set, get) => ({
  text: "",
  key: null,
  streaming: false,
  error: null,
  generate: async (meds) => {
    const key = tipsKey(meds);
    set({ error: null });
    const provider = await getActiveProvider();
    if (!provider) {
      if (isUneditedDemo(meds, useProfileStore.getState().profile)) {
        set({ text: DEMO_TIPS, key, streaming: false });
      }
      return;
    }
    controller?.abort();
    const current = new AbortController();
    controller = current;
    set({ text: "", key, streaming: true });
    try {
      let acc = "";
      for await (const chunk of provider.streamText(costTipsMessages(meds), [], {
        signal: current.signal,
      })) {
        if (controller !== current) return;
        acc += chunk;
        set({ text: acc });
      }
    } catch (e) {
      if (controller !== current) return; // superseded by a newer run
      if (!(isAIError(e) && e.kind === "aborted") && !current.signal.aborted) {
        // Partial text from a refused, truncated or failed stream is not trustworthy.
        set({ text: "", key: null, error: describeError(e) });
      }
    } finally {
      if (controller === current) {
        controller = null;
        set({ streaming: false });
      }
    }
  },
  stop: () => controller?.abort(),
  invalidate: (currentKey) => {
    const { key, text, streaming } = get();
    if (key === null || key === currentKey) return;
    if (streaming) {
      controller?.abort();
      controller = null;
    }
    if (text || streaming) set({ text: "", key: null, streaming: false, error: null });
  },
}));
