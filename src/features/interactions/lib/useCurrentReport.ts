"use client";

import type { InteractionReport, Medication, Profile, ReportFinding } from "@/domain/schemas";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { useMemo } from "react";
import { isReportStale } from "./analyze";
import { type DuplicateFinding, findDuplicates } from "./duplicates";

export interface CurrentReport {
  report: InteractionReport | null;
  /** True when the report no longer matches the list or profile. */
  stale: boolean;
  /** Report findings whose medications are both still on the list (empty when stale). */
  findings: ReportFinding[];
  /** Deterministic duplicate-therapy findings, always computed from the live list. */
  duplicates: DuplicateFinding[];
}

/** Pure: the parts of a report that may be shown for the current list and profile. */
export function currentReport(
  report: InteractionReport | null,
  meds: Medication[],
  profile: Profile,
): CurrentReport {
  const duplicates = findDuplicates(meds);
  if (!report) return { report: null, stale: false, findings: [], duplicates };
  const stale = isReportStale(report, meds, profile);
  const ids = new Set(meds.map((m) => m.id));
  const findings = stale
    ? []
    : report.findings.filter((f) => ids.has(f.medAId) && ids.has(f.medBId));
  return { report, stale, findings, duplicates };
}

/** Live view of the latest report, safe to render: stale results are withheld. */
export function useCurrentReport(): CurrentReport {
  const report = useAnalysisStore((s) => s.report);
  const meds = useMedsStore((s) => s.meds);
  const profile = useProfileStore((s) => s.profile);
  return useMemo(() => currentReport(report, meds, profile), [report, meds, profile]);
}
