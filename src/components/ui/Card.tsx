import { cn } from "@/lib/utils";
import type { HTMLAttributes, ReactNode } from "react";

/** Glass surface: solid translucent fill + backdrop blur. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "border-line bg-surface shadow-card rounded-2xl border backdrop-blur-xl backdrop-saturate-150",
        className,
      )}
      {...rest}
    />
  );
}

interface CardHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h2" | "h3";
  id?: string;
}

export function CardHeader({
  title,
  description,
  actions,
  as: Heading = "h2",
  id,
}: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Heading id={id} className="text-fg text-lg font-semibold tracking-tight">
          {title}
        </Heading>
        {description ? <p className="text-muted mt-1 text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
