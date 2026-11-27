import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

export const DISCLAIMER_TEXT =
  "RxGuard is not medical advice. Always confirm with a pharmacist or doctor before changing how you take any medicine. In an emergency, call your local emergency number.";

/** The disclaimer shown at the top of every view and inside every AI result. */
export function DisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Medical disclaimer"
      className="border-moderate/30 bg-moderate-soft border-b"
    >
      <p className="text-fg mx-auto flex max-w-7xl items-start gap-2 px-4 py-2 text-xs sm:items-center sm:px-6">
        <Icon name="alert" size={15} className="text-moderate mt-0.5 shrink-0 sm:mt-0" />
        <span>
          <strong className="font-semibold">Not medical advice.</strong> Consult a pharmacist or
          doctor before making changes. In an emergency, call your local emergency services.
        </span>
      </p>
    </div>
  );
}

/** Compact inline reminder placed next to AI-generated content. */
export function InlineDisclaimer({
  className,
  children,
}: {
  className?: string;
  children?: string;
}) {
  return (
    <p className={cn("text-muted flex items-start gap-1.5 text-xs", className)}>
      <Icon name="info" size={14} className="mt-0.5 shrink-0" />
      <span>{children ?? DISCLAIMER_TEXT}</span>
    </p>
  );
}
