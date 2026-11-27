import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("bg-surface-2 animate-pulse rounded-lg", className)} />
  );
}

/** Accessible loading placeholder: announces once, renders shimmering rows. */
export function SkeletonList({ rows = 3, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="border-line-strong flex flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-10 text-center">
      <span className="bg-accent-soft text-accent grid h-12 w-12 place-items-center rounded-2xl">
        <Icon name={icon} size={22} />
      </span>
      <div>
        <p className="text-fg font-semibold">{title}</p>
        {description ? (
          <p className="text-muted mx-auto mt-1 max-w-md text-sm">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

interface AlertProps {
  tone?: "error" | "warning" | "info";
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}

const ALERT_TONE = {
  error: { box: "border-major/40 bg-major-soft", text: "text-major", icon: "alert" },
  warning: { box: "border-moderate/40 bg-moderate-soft", text: "text-moderate", icon: "alert" },
  info: { box: "border-accent/40 bg-accent-soft", text: "text-accent", icon: "info" },
} as const;

export function Alert({
  tone = "info",
  title,
  children,
  onRetry,
  retryLabel = "Retry",
}: AlertProps) {
  const t = ALERT_TONE[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border p-4 text-sm", t.box)}
    >
      <Icon name={t.icon} className={cn("mt-0.5 shrink-0", t.text)} />
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold", t.text)}>{title}</p>
        {children ? <div className="text-fg mt-1">{children}</div> : null}
      </div>
      {onRetry ? (
        <Button size="sm" icon="refresh" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="border-line-strong bg-surface-2 text-muted rounded-md border px-1.5 py-0.5 font-mono text-[0.7rem]">
      {children}
    </kbd>
  );
}
