"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useDemoStore } from "@/stores/demoStore";
import { toast } from "sonner";
import { exitDemo } from "../lib/sandbox";

/** Persistent notice while the demo sandbox is active, with a way out. */
export function DemoBanner() {
  const active = useDemoStore((s) => s.active);
  if (!active) return null;
  return (
    <div
      role="region"
      aria-label="Demo mode"
      className="border-accent/40 bg-surface-solid shadow-card sticky top-16 z-30 mb-4 flex flex-wrap items-center gap-3 rounded-2xl border p-3 print:hidden"
    >
      <span className="bg-accent-soft text-accent grid h-9 w-9 shrink-0 place-items-center rounded-xl">
        <Icon name="play" size={16} />
      </span>
      <p className="text-fg min-w-0 flex-1 text-sm">
        <strong className="font-semibold">Demo mode</strong>
        <span className="text-muted">
          {" "}
          · Sample data in a sandbox. Your own list, profile and history are untouched, and nothing
          you change here is saved.
        </span>
      </p>
      <Button
        variant="primary"
        size="sm"
        icon="x"
        onClick={() =>
          void exitDemo().then(() =>
            toast.success("Demo closed", { description: "Your own data is back." }),
          )
        }
      >
        Exit demo
      </Button>
    </div>
  );
}
