import { type InteractionReport, InteractionReportSchema } from "@/domain/schemas";
import type { AnalysisStage } from "@/features/interactions/lib/analyze";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions } from "./persist";

export type AnalysisStatus = "idle" | "running" | "success" | "error";

interface AnalysisState {
  report: InteractionReport | null;
  status: AnalysisStatus;
  stage: AnalysisStage | null;
  /** Model calls finished out of the total, while a check runs. */
  progress: { done: number; total: number } | null;
  error: { title: string; hint?: string } | null;
  setRunning: () => void;
  setStage: (stage: AnalysisStage) => void;
  setProgress: (done: number, total: number) => void;
  setReport: (report: InteractionReport) => void;
  setError: (error: { title: string; hint?: string }) => void;
  setIdle: () => void;
  clear: () => void;
}

export const useAnalysisStore = create<AnalysisState>()(
  persist(
    (set) => ({
      report: null,
      status: "idle",
      stage: null,
      progress: null,
      error: null,
      setRunning: () => set({ status: "running", stage: "labels", progress: null, error: null }),
      setStage: (stage) => set({ stage }),
      setProgress: (done, total) => set({ progress: { done, total } }),
      setReport: (report) =>
        set({ report, status: "success", stage: "done", progress: null, error: null }),
      setError: (error) => set({ status: "error", stage: null, progress: null, error }),
      setIdle: () => set({ status: "idle", stage: null, progress: null }),
      clear: () => set({ report: null, status: "idle", stage: null, progress: null, error: null }),
    }),
    {
      ...persistOptions<AnalysisState, Pick<AnalysisState, "report">>("analysis", 1, (s) => ({
        report: s.report,
      })),
      merge: (persisted, current) => {
        const parsed = InteractionReportSchema.safeParse(
          (persisted as { report?: unknown } | undefined)?.report,
        );
        return { ...current, report: parsed.success ? parsed.data : null };
      },
    },
  ),
);
