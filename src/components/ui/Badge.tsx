import type { Severity } from "@/domain/schemas";
import { SEVERITY_LABEL } from "@/features/interactions/lib/severity";
import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

type Tone = "neutral" | "accent" | Severity;

const TONES: Record<Tone, string> = {
  neutral: "border-line-strong bg-surface-2 text-muted",
  accent: "border-accent/40 bg-accent-soft text-accent",
  major: "border-major/40 bg-major-soft text-major",
  moderate: "border-moderate/40 bg-moderate-soft text-moderate",
  minor: "border-minor/40 bg-minor-soft text-minor",
};

export function Badge({
  tone = "neutral",
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        TONES[tone],
        className,
      )}
      {...rest}
    />
  );
}

const SEVERITY_SHAPE: Record<Severity, string> = {
  major: "▲",
  moderate: "◆",
  minor: "●",
};

/** Severity is conveyed by text and shape as well as colour (WCAG 1.4.1). */
export function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <Badge tone={severity} className={className}>
      <span aria-hidden="true" className="text-[0.6rem]">
        {SEVERITY_SHAPE[severity]}
      </span>
      {SEVERITY_LABEL[severity]}
    </Badge>
  );
}
