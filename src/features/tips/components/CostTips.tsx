"use client";

import { InlineDisclaimer } from "@/components/layout/Disclaimer";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, SkeletonList } from "@/components/ui/Feedback";
import { OnboardingCard } from "@/features/settings/components/OnboardingCard";
import { useMedsStore } from "@/stores/medsStore";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { useDemoStore } from "@/stores/demoStore";
import { Fragment, useEffect } from "react";
import { parseTips, splitBold } from "../lib/tips";
import { tipsKey, useTipsStore } from "../lib/tipsStore";

function RichText({ text }: { text: string }) {
  return (
    <>
      {splitBold(text).map((part, i) =>
        part.bold ? (
          <strong key={i} className="text-fg font-semibold">
            {part.text}
          </strong>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/** Streams general generic/cost information from the selected model. */
export function CostTips() {
  const meds = useMedsStore((s) => s.meds);
  const ready = useSettingsStore(isProviderReady);
  const demo = useDemoStore((s) => s.active);
  const { text, key, streaming, error, generate, stop, invalidate } = useTipsStore();
  const currentKey = tipsKey(meds);

  // Tips for a different list are dropped as soon as the list changes.
  useEffect(() => invalidate(currentKey), [currentKey, invalidate]);
  const valid = key === currentKey;
  const shown = valid ? text : "";
  const run = () => void generate(meds);

  const blocks = parseTips(shown);

  return (
    <Card className="p-5 print:hidden">
      <CardHeader
        as="h3"
        title="Generic & cost tips"
        description="General ways people lower medicine costs, and questions to ask."
        actions={
          <>
            <Badge tone="moderate">General information</Badge>
            {streaming ? (
              <Button size="sm" variant="ghost" icon="stop" onClick={stop}>
                Stop
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                icon="sparkles"
                onClick={run}
                disabled={meds.length === 0 || (!ready && !demo)}
              >
                {shown ? "Regenerate" : "Get tips"}
              </Button>
            )}
          </>
        }
      />
      <div className="mt-4 flex flex-col gap-3" aria-live="polite" aria-busy={streaming}>
        {!ready && !demo ? <OnboardingCard /> : null}
        {error ? (
          <Alert tone="error" title={error.title} onRetry={run}>
            {error.hint}
          </Alert>
        ) : null}
        {streaming && !shown ? <SkeletonList rows={2} label="Generating tips" /> : null}
        {blocks.length ? (
          <div className="text-muted flex flex-col gap-1.5 text-sm">
            {blocks.map((block, i) =>
              block.kind === "heading" ? (
                <h4 key={i} className="text-fg mt-3 font-semibold first:mt-0">
                  <RichText text={block.text} />
                </h4>
              ) : block.kind === "bullet" ? (
                <p key={i} className="flex gap-2">
                  <span aria-hidden="true" className="text-accent">
                    •
                  </span>
                  <span>
                    <RichText text={block.text} />
                  </span>
                </p>
              ) : (
                <p key={i}>
                  <RichText text={block.text} />
                </p>
              ),
            )}
          </div>
        ) : null}
        <InlineDisclaimer>
          General information only, not pricing or medical advice. Never switch or stop a medicine
          without your prescriber; ask your pharmacist about generics and savings programs.
        </InlineDisclaimer>
      </div>
    </Card>
  );
}
