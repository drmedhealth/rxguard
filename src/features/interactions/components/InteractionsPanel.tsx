"use client";

import { InlineDisclaimer } from "@/components/layout/Disclaimer";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, EmptyState, Skeleton, SkeletonList } from "@/components/ui/Feedback";
import { isDemoActive } from "@/features/demo/lib/loadDemo";
import { OnboardingCard } from "@/features/settings/components/OnboardingCard";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { hasProfileData, useProfileStore } from "@/stores/profileStore";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { useMemo } from "react";
import { isReportStale } from "../lib/analyze";
import { notifyRunResult } from "../lib/notify";
import { pairCount } from "../lib/pairs";
import { cancelAnalysis, runAnalysis } from "../lib/runAnalysis";
import { dailyMedUrl } from "../lib/sections";
import { maxSeverity, SEVERITY_DESCRIPTION, SEVERITY_LABEL } from "../lib/severity";
import { ContextNotes } from "./ContextNotes";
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

export function InteractionsPanel() {
  const hydrated = useUIStore((s) => s.hydrated);
  const selected = useUIStore((s) => s.selectedPair);
  const setSelected = useUIStore((s) => s.setSelectedPair);
  const meds = useMedsStore((s) => s.meds);
  const profile = useProfileStore((s) => s.profile);
  const ready = useSettingsStore(isProviderReady);
  const { report, status, stage, error } = useAnalysisStore();
  const medsById = useMemo(() => new Map(meds.map((m) => [m.id, m])), [meds]);

  const run = () => void runAnalysis().then(notifyRunResult);
  const running = status === "running";
  const demo = isDemoActive(meds.map((m) => m.id));
  const stale = report ? isReportStale(report, meds, profile) : false;
  // Only render findings for medications that still exist.
  const findings = report
    ? report.findings.filter((f) => medsById.has(f.medAId) && medsById.has(f.medBId))
    : [];
  const overall = maxSeverity(findings.map((f) => f.severity));
  const majorCount = findings.filter((f) => f.severity === "major").length;
  // Medications analysed without FDA label grounding (lookup failed or no label exists).
  const labelFailed = report ? report.labelErrors.filter((id) => medsById.has(id)) : [];
  const withSource = new Set(report?.sources.map((s) => s.medId));
  const unlabeled = report
    ? report.medIds.filter(
        (id) => medsById.has(id) && !withSource.has(id) && !labelFailed.includes(id),
      )
    : [];
  const incomplete =
    labelFailed.length + unlabeled.length > 0 || (report?.unresolvedFindings ?? 0) > 0;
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
      {!ready && !demo ? <OnboardingCard /> : null}

      <Card className="p-5">
        <CardHeader
          title="Interaction check"
          description={`${meds.length} medications · ${pairCount(meds.length)} pairs · grounded in openFDA label text`}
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
                disabled={!ready && !demo}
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
              <Skeleton className="h-2 w-full" />
            </div>
          ) : null}
          {status === "error" && error ? (
            <Alert tone="error" title={error.title} onRetry={run}>
              {error.hint}
            </Alert>
          ) : null}
          {stale && !running ? (
            <Alert tone="warning" title="Your medications or profile changed since the last check">
              These results may be out of date. Re-run the check to cover your current list.
            </Alert>
          ) : null}
          {report && !report.isDemo && labelFailed.length > 0 ? (
            <Alert tone="warning" title="Some FDA labels could not be retrieved">
              openFDA could not be reached for {namesOf(labelFailed)}. Results for{" "}
              {labelFailed.length === 1 ? "it" : "them"} rely on the AI model&apos;s general
              knowledge only and are less reliable. Re-run the check later.
            </Alert>
          ) : null}
          {report && !report.isDemo && unlabeled.length > 0 ? (
            <Alert tone="warning" title="No FDA label found for some medications">
              {namesOf(unlabeled)}: no matching label in openFDA, so results rely on the AI
              model&apos;s general knowledge only. Ask your pharmacist to review{" "}
              {unlabeled.length === 1 ? "it" : "them"}.
            </Alert>
          ) : null}
          {report && report.unresolvedFindings > 0 ? (
            <Alert tone="warning" title="Part of the AI answer could not be used">
              {report.unresolvedFindings} finding{report.unresolvedFindings === 1 ? "" : "s"} from
              the model referred to medications that are not on your list and{" "}
              {report.unresolvedFindings === 1 ? "was" : "were"} hidden. Re-run the check, or try a
              different model.
            </Alert>
          ) : null}
          {report?.isDemo ? (
            <Alert tone="info" title="Demo results">
              These are pre-computed sample results for the demo list. Add your own key for live
              checks.
            </Alert>
          ) : null}
        </div>
      </Card>

      {running && !report ? <SkeletonList rows={3} label="Analysing interactions" /> : null}

      {report ? (
        <>
          {majorCount > 0 ? (
            <Alert
              tone="error"
              title={`${majorCount} major interaction${majorCount === 1 ? "" : "s"} flagged`}
            >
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
                <p className="text-muted mt-1 text-sm">{report.summary}</p>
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
            lifestyle={report.lifestyle.filter((n) => medsById.has(n.medId))}
            alerts={report.conditionAlerts.filter((a) => medsById.has(a.medId))}
            medsById={medsById}
            hasProfile={hasProfileData(profile)}
          />

          <Card className="p-5">
            <CardHeader
              as="h3"
              title="Label sources"
              description="FDA Structured Product Labels retrieved through openFDA."
            />
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {report.sources.map((source) => (
                <li
                  key={source.medId}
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
            <p className="text-muted mt-3 text-xs">
              Generated {new Date(report.generatedAt).toLocaleString()} · {report.provider} /{" "}
              {report.model}. openFDA data is not intended for clinical decisions.
            </p>
          </Card>
        </>
      ) : !running ? (
        <EmptyState
          icon="shield"
          title="Ready when you are"
          description="Run a check to see every interaction, food and alcohol notes, and alerts for your profile."
        />
      ) : null}
    </div>
  );
}
