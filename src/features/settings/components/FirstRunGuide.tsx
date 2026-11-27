"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { startDemo } from "@/features/demo/lib/sandbox";
import { notifyRunResult } from "@/features/interactions/lib/notify";
import { runAnalysis } from "@/features/interactions/lib/runAnalysis";
import { useCurrentReport } from "@/features/interactions/lib/useCurrentReport";
import { cn } from "@/lib/utils";
import { useDemoStore } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import type { ReactNode } from "react";

export interface GuideProgress {
  hasMeds: boolean;
  hasKey: boolean;
  checked: boolean;
}

/** Pure: index of the first unfinished step, or -1 when every step is done. */
export function currentStep(progress: GuideProgress): number {
  if (!progress.hasMeds) return 0;
  if (!progress.hasKey) return 1;
  if (!progress.checked) return 2;
  return -1;
}

function Step({
  index,
  title,
  done,
  active,
  children,
}: {
  index: number;
  title: string;
  done: boolean;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={cn(
        "flex flex-1 flex-col gap-2 rounded-xl border p-4",
        active ? "border-accent bg-surface-solid" : "border-line",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold",
            done
              ? "bg-minor text-accent-fg"
              : active
                ? "bg-accent text-accent-fg"
                : "bg-surface-2 text-muted",
          )}
        >
          {done ? <Icon name="check" size={14} /> : index + 1}
        </span>
        <p className="text-fg text-sm font-semibold">
          {title}
          {done ? <span className="sr-only"> (done)</span> : null}
        </p>
      </div>
      {children}
    </li>
  );
}

/** Three-step first-run guide: add meds, add a key or try the demo, run a check. */
export function FirstRunGuide() {
  const hydrated = useUIStore((s) => s.hydrated);
  const demo = useDemoStore((s) => s.active);
  const meds = useMedsStore((s) => s.meds);
  const hasKey = useSettingsStore(isProviderReady);
  const dismissed = useSettingsStore((s) => s.onboardingDismissed);
  const setDismissed = useSettingsStore((s) => s.setOnboardingDismissed);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const { report, stale } = useCurrentReport();

  const progress: GuideProgress = {
    hasMeds: meds.length > 0,
    hasKey,
    checked: Boolean(report && !stale),
  };
  const step = currentStep(progress);
  if (!hydrated || demo || dismissed || step === -1) return null;

  return (
    <Card className="mb-6 p-5" aria-labelledby="guide-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="guide-title" className="text-fg text-lg font-semibold tracking-tight">
            Get started in three steps
          </h2>
          <p className="text-muted mt-1 text-sm">
            Everything stays in this browser. No account needed.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          icon="x"
          aria-label="Hide the getting started guide"
          onClick={() => setDismissed(true)}
        />
      </div>
      <ol className="mt-4 flex flex-col gap-3 md:flex-row">
        <Step index={0} title="Add your medications" done={progress.hasMeds} active={step === 0}>
          <p className="text-muted text-xs">
            Search RxNorm or scan a label. Include over-the-counter medicines and supplements.
          </p>
          {step === 0 ? (
            <div>
              <Button
                size="sm"
                variant="primary"
                icon="plus"
                onClick={() => {
                  navigateToTab("meds");
                  requestAnimationFrame(() => document.getElementById("med-search")?.focus());
                }}
              >
                Add a medication
              </Button>
            </div>
          ) : null}
        </Step>
        <Step
          index={1}
          title="Add an AI key, or try the demo"
          done={progress.hasKey}
          active={step === 1}
        >
          <p className="text-muted text-xs">
            Your own key for Anthropic, OpenAI, Gemini, OpenRouter or a local Ollama. The demo runs
            in a sandbox and never touches your list.
          </p>
          {step <= 1 ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={step === 1 ? "primary" : "secondary"}
                icon="key"
                onClick={() => setSettingsOpen(true)}
              >
                Add a key
              </Button>
              <Button size="sm" icon="play" onClick={startDemo}>
                Try the demo
              </Button>
            </div>
          ) : null}
        </Step>
        <Step
          index={2}
          title="Run the interaction check"
          done={progress.checked}
          active={step === 2}
        >
          <p className="text-muted text-xs">
            Every pair is checked against FDA label text. Duplicate ingredients are flagged even
            without a key.
          </p>
          {step === 2 ? (
            <div>
              <Button
                size="sm"
                variant="primary"
                icon="shield"
                onClick={() => {
                  navigateToTab("interactions");
                  void runAnalysis().then(notifyRunResult);
                }}
              >
                Check interactions
              </Button>
            </div>
          ) : null}
        </Step>
      </ol>
    </Card>
  );
}
