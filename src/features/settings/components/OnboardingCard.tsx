"use client";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { startDemo } from "@/features/demo/lib/sandbox";
import { useUIStore } from "@/stores/uiStore";

/** Friendly prompt shown when no AI provider is configured. */
export function OnboardingCard({ showDemo = true }: { showDemo?: boolean }) {
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  return (
    <Card className="border-accent/40 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="bg-accent-soft text-accent grid h-12 w-12 shrink-0 place-items-center rounded-2xl">
          <Icon name="key" size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-fg font-semibold">Connect an AI model to run live checks</p>
          <p className="text-muted mt-1 text-sm">
            RxGuard uses your own key with Anthropic (default), OpenAI, Gemini, OpenRouter, or a
            local Ollama model. The key stays encrypted in this browser and requests go straight to
            the provider.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon="settings" onClick={() => setSettingsOpen(true)}>
            Add a key
          </Button>
          {showDemo ? (
            <Button icon="play" onClick={startDemo}>
              Try the demo
            </Button>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
