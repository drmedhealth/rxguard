"use client";

import { InlineDisclaimer } from "@/components/layout/Disclaimer";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, EmptyState, SkeletonList } from "@/components/ui/Feedback";
import { OnboardingCard } from "@/features/settings/components/OnboardingCard";
import { plural } from "@/lib/utils";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useDemoStore } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { hasProfileData, useProfileStore } from "@/stores/profileStore";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { useMemo } from "react";
import { notifyRunResult } from "../lib/notify";
import { pairCount } from "../lib/pairs";
import { cancelAnalysis, runAnalysis } from "../lib/runAnalysis";
import { dailyMedUrl } from "../lib/sections";
import { maxSeverity, SEVERITY_DESCRIPTION, SEVERITY_LABEL } from "../lib/severity";
import { useCurrentReport } from "../lib/useCurrentReport";
import { ContextNotes } from "./ContextNotes";
import { DuplicateFindings } from "./DuplicateFindings";
import { FindingCard } from "./FindingCard";
import { InteractionGraph } from "./InteractionGraph";

const STAGE_LABEL = {
  labels: "Fetching FDA labels from openFDA…",
  analyzing: "Analysing every pair with your AI model…",
  done: "Done",
} as const;

const OVERALL_TONE = {
  major: "text-major",
  moderate: "text-moderate",
  minor: "text-minor",
} as const;

function Progress({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="progressbar"
        aria-label="Interaction check progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${total} parts done`}
        className="bg-surface-2 h-2 w-full overflow-hidden rounded-full"
      >
        <div
          className="bg-accent h-full rounded-full transition-[width] duration-300"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>
      {total > 2 ? (
        <p className="text-muted text-xs">
          {done} of {total} parts done (long lists are checked in parts)
        </p>
      ) : null}
    </div>
  );
}

export function InteractionsPanel() {
  const hydrated = useUIStore((s) => s.hydrated);
  const selected = useUIStore((s) => s.selectedPair);
  const setSelected = useUIStore((s) => s.setSelectedPair);
  const meds = useMedsStore((s) => s.meds);
  const profile = useProfileStore((s) => s.profile);
  const ready = useSettingsStore(isProviderReady);
  const demo = useDemoStore((s) => s.active);
  const { status, stage, progress, error } = useAnalysisStore();
  const { report, stale, findings, duplicates } = useCurrentReport();
  const medsById = useMemo(() => new Map(meds.map((m) => [m.id, m])), [meds]);

  const run = () => void runAnalysis().then(notifyRunResult);
  const running = status === "running";
  const canRun = ready || demo;
  // Everything below is withheld while the report is stale: old results must never read as current.
  const current = report && !stale ? report : null;
  const overall = maxSeverity(findings.map((f) => f.severity));
  const majorCount = findings.filter((f) => f.severity === "major").length;
  // Medications analysed without FDA label grounding (lookup failed or no label exists).
  const labelFailed = current ? current.labelErrors.filter((id) => medsById.has(id)) : [];
  const withSource = new Set(current?.sources.map((s) => s.medId));
  const unlabeled = current
    ? current.medIds.filter(
        (id) => medsById.has(id) && !withSource.has(id) && !labelFailed.includes(id),
      )
    : [];
  const gaps = current ? current.labelGaps.filter((g) => medsById.has(g.medId)) : [];
  const sources = current ? current.sources.filter((s) => medsById.has(s.medId)) : [];
  const incomplete =
    labelFailed.length + unlabeled.length + gaps.length > 0 ||
    (current?.unresolvedFindings ?? 0) > 0;
  const namesOf = (ids: string[]) => ids.map((id) => medsById.get(id)?.name ?? id).join(", ");

  if (!hydrated) return <SkeletonList rows={4} label="Loading interaction checker" />;

  if (meds.length === 0) {
    return (
      <EmptyState
        icon="network"
        title="Add medications to check interactions"
        description="RxGuard checks every pair on your list against FDA label text."
        action={
          <Button variant="primary" icon="plus" onClick={() => navigateToTab("meds")}>
            Add medications
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DuplicateFindings duplicates={duplicates} medsById={medsById} />

      {!canRun ? <OnboardingCard /> : null}

      <Card className="p-5">
        <CardHeader
          title="Interaction check"
          description={`${plural(meds.length, "medication")} · ${plural(pairCount(meds.length), "pair")} · grounded in openFDA label text`}
          actions={
            running ? (
              <Button variant="danger" icon="stop" onClick={cancelAnalysis}>
                Cancel
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={report ? "refresh" : "shield"}
                onClick={run}
                disabled={!canRun}
              >
                {report ? "Re-run check" : "Check interactions"}
              </Button>
            )
          }
        />
        <div className="mt-4 flex flex-col gap-3" aria-live="polite">
          {running && stage ? (
            <div className="flex flex-col gap-3" role="status">
              <p className="text-muted text-sm">{STAGE_LABEL[stage]}</p>
              <Progress done={progress?.done ?? 0} total={progress?.total ?? 0} />
            </div>
          ) : null}
          {status === "error" && error ? (
            <Alert tone="error" title={error.title} onRetry={canRun ? run : undefined}>
              {error.hint}
            </Alert>
          ) : null}
          {stale && !running ? (
            <Alert
              tone="warning"
              title="Your medications or profile changed since the last check"
              onRetry={canRun ? run : undefined}
              retryLabel="Re-run"
            >
              The previous results are hidden because they no longer match your list.
              {canRun
                ? " Re-run the check to see results for your current list."
                : " Add an AI key to re-run the check."}
            </Alert>
          ) : null}
          {current && !current.isDemo && labelFailed.length > 0 ? (
            <Alert tone="warning" title="Some FDA labels could not be retrieved">
              openFDA could not be reached for {namesOf(labelFailed)}. Results for{" "}
              {labelFailed.length === 1 ? "it" : "them"} rely on the AI model&apos;s general
              knowledge only and are less reliable. Re-run the check later.
            </Alert>
          ) : null}
          {current && !current.isDemo && unlabeled.length > 0 ? (
            <Alert tone="warning" title="No FDA label found for some medications">
              {namesOf(unlabeled)}: no matching label in openFDA, so results rely on the AI
              model&apos;s general knowledge only. Ask your pharmacist to review{" "}
              {unlabeled.length === 1 ? "it" : "them"}.
            </Alert>
          ) : null}
          {gaps.length > 0 ? (
            <Alert tone="warning" title="Part of a combination product has no FDA label">
              {gaps
                .map((g) => `${g.ingredient} (in ${medsById.get(g.medId)?.name ?? "a product"})`)
                .join(", ")}
              : no label was found for this ingredient, so its interactions rely on the AI
              model&apos;s general knowledge only. Ask your pharmacist to review it.
            </Alert>
          ) : null}
          {current && current.unresolvedFindings > 0 ? (
            <Alert tone="warning" title="Part of the AI answer could not be used">
              {plural(current.unresolvedFindings, "finding")} from the model referred to medications
              that are not on your list and {current.unresolvedFindings === 1 ? "was" : "were"}{" "}
              hidden. Re-run the check, or try a different model.
            </Alert>
          ) : null}
          {current?.isDemo ? (
            <Alert tone="info" title="Demo results">
              These are pre-computed sample results for the demo list. Add your own key for live
              checks.
            </Alert>
          ) : null}
        </div>
      </Card>

      {running && !current ? <SkeletonList rows={3} label="Analysing interactions" /> : null}

      {current ? (
        <>
          {majorCount > 0 ? (
            <Alert tone="error" title={`${plural(majorCount, "major interaction")} flagged`}>
              Contact your pharmacist or doctor soon to discuss{" "}
              {majorCount === 1 ? "this combination" : "these combinations"}. Do not stop or change
              any medicine on your own. If you have symptoms such as unusual bleeding, severe
              dizziness or fainting, seek urgent care.
            </Alert>
          ) : null}
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-3xl">
                <h3 className="text-fg text-base font-semibold">Summary</h3>
                <p className="text-muted mt-1 text-sm">{current.summary}</p>
              </div>
              <div className="text-right">
                <p className="text-muted text-xs">Highest severity</p>
                <p
                  className={`text-lg font-semibold ${overall ? OVERALL_TONE[overall] : "text-minor"}`}
                >
                  {overall ? SEVERITY_LABEL[overall] : "None identified"}
                </p>
                {overall ? (
                  <p className="text-muted max-w-56 text-xs">{SEVERITY_DESCRIPTION[overall]}</p>
                ) : null}
              </div>
            </div>
            <div className="mt-5">
              <InteractionGraph meds={meds} findings={findings} />
            </div>
            <InlineDisclaimer className="mt-4" />
          </Card>

          <section aria-labelledby="findings-title" className="flex flex-col gap-3">
            <h3 id="findings-title" className="text-fg text-lg font-semibold">
              Findings <Badge className="ml-1 align-middle">{findings.length}</Badge>
            </h3>
            {findings.length === 0 ? (
              <EmptyState
                icon="check"
                title="No interactions identified by this check"
                description={
                  incomplete
                    ? "Parts of this check were incomplete (see the warnings above), so this result is not reliable. Ask your pharmacist to review your full list."
                    : "This is not a guarantee that the combination is safe. AI checks can miss interactions; keep your pharmacist informed about everything you take."
                }
              />
            ) : (
              findings.map((finding) => (
                <FindingCard
                  key={finding.pairKey}
                  finding={finding}
                  medsById={medsById}
                  selected={selected === finding.pairKey}
                  onSelect={() =>
                    setSelected(selected === finding.pairKey ? null : finding.pairKey)
                  }
                />
              ))
            )}
          </section>

          <ContextNotes
            lifestyle={current.lifestyle.filter((n) => medsById.has(n.medId))}
            alerts={current.conditionAlerts.filter((a) => medsById.has(a.medId))}
            medsById={medsById}
            hasProfile={hasProfileData(profile)}
          />

          <Card className="p-5">
            <CardHeader
              as="h3"
              title="Label sources"
              description="FDA Structured Product Labels retrieved through openFDA."
            />
            {sources.length === 0 ? (
              <p className="text-muted mt-3 text-sm">No FDA labels were used for this check.</p>
            ) : (
              <ul className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                {sources.map((source, index) => (
                  <li
                    key={`${source.medId}-${source.setId ?? source.title}-${index}`}
                    className="border-line bg-surface-solid rounded-xl border p-3"
                  >
                    <p className="text-fg font-medium">
                      {medsById.get(source.medId)?.name ?? source.title}
                    </p>
                    <p className="text-muted text-xs">
                      {source.title}
                      {source.effectiveTime ? ` · effective ${source.effectiveTime}` : ""}
                    </p>
                    {source.setId ? (
                      <a
                        href={dailyMedUrl(source.setId)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-accent mt-1 inline-block text-xs underline underline-offset-2"
                      >
                        View full label on DailyMed
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-muted mt-3 text-xs">
              Generated {new Date(current.generatedAt).toLocaleString()} · {current.provider} /{" "}
              {current.model}. openFDA data is not intended for clinical decisions.
            </p>
          </Card>
        </>
      ) : !running && !report ? (
        <EmptyState
          icon="shield"
          title="Ready when you are"
          description="Run a check to see every interaction, food and alcohol notes, and alerts for your profile."
        />
      ) : null}
    </div>
  );
}
