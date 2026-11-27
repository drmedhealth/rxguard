"use client";

import { Badge, SeverityBadge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import type { Medication, ReportFinding } from "@/domain/schemas";
import { cn } from "@/lib/utils";
import { SECTION_LABEL } from "../lib/sections";

const SEVERITY_BORDER = {
  major: "border-l-major",
  moderate: "border-l-moderate",
  minor: "border-l-minor",
} as const;

interface FindingCardProps {
  finding: ReportFinding;
  medsById: Map<string, Medication>;
  selected: boolean;
  onSelect: () => void;
}

export function FindingCard({ finding, medsById, selected, onSelect }: FindingCardProps) {
  const a = medsById.get(finding.medAId)?.name ?? "Unknown";
  const b = medsById.get(finding.medBId)?.name ?? "Unknown";
  return (
    <article
      id={`finding-${finding.pairKey}`}
      aria-labelledby={`finding-${finding.pairKey}-title`}
      className={cn(
        "bg-surface-solid scroll-mt-24 rounded-2xl border border-l-4 p-5 transition-shadow",
        SEVERITY_BORDER[finding.severity],
        selected ? "border-accent ring-accent/40 ring-2" : "border-line",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted text-sm font-medium">
            {a} <span aria-hidden="true">+</span>
            <span className="sr-only">and</span> {b}
          </p>
          <h3
            id={`finding-${finding.pairKey}-title`}
            className="text-fg mt-0.5 text-base font-semibold"
          >
            {finding.title}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <SeverityBadge severity={finding.severity} />
          <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className="text-muted hover:text-accent rounded-lg p-1 transition-colors"
            aria-label={`Highlight ${a} and ${b} in the graph`}
          >
            <Icon name="network" size={16} />
          </button>
        </div>
      </header>
      <dl className="mt-4 grid gap-3 text-sm">
        <div>
          <dt className="text-fg font-semibold">Why it happens</dt>
          <dd className="text-muted mt-0.5">{finding.mechanism}</dd>
        </div>
        <div>
          <dt className="text-fg font-semibold">What to do</dt>
          <dd className="text-muted mt-0.5">{finding.management}</dd>
        </div>
      </dl>
      {finding.evidence.length ? (
        <div className="border-line mt-4 border-t pt-3">
          <p className="text-fg text-xs font-semibold tracking-wide uppercase">Sources</p>
          <ul className="mt-2 flex flex-col gap-2">
            {finding.evidence.map((e, i) => (
              <li key={i} className="text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-fg font-medium">
                    {medsById.get(e.medId)?.name ?? "Label"}
                  </span>
                  <span className="text-muted">· {SECTION_LABEL[e.section]}</span>
                  {e.section === "general_knowledge" ? (
                    <Badge>Not from label</Badge>
                  ) : e.verified ? (
                    <Badge tone="minor">
                      <Icon name="check" size={11} /> Quote verified
                    </Badge>
                  ) : (
                    <Badge tone="moderate">Unverified quote</Badge>
                  )}
                </div>
                {e.quote ? (
                  <blockquote className="text-muted border-line mt-1 border-l-2 pl-2 italic">
                    “{e.quote}”
                  </blockquote>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-muted mt-3 text-xs">Confidence: {finding.confidence}</p>
    </article>
  );
}
