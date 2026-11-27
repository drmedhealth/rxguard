"use client";

import { InlineDisclaimer } from "@/components/layout/Disclaimer";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, SkeletonList } from "@/components/ui/Feedback";
import { DEMO_TIPS } from "@/features/demo/lib/demoData";
import { isDemoActive } from "@/features/demo/lib/loadDemo";
import { OnboardingCard } from "@/features/settings/components/OnboardingCard";
import { getActiveProvider } from "@/features/settings/lib/activeProvider";
import { describeError, isAIError } from "@/lib/ai/errors";
import { useMedsStore } from "@/stores/medsStore";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { Fragment, useEffect, useRef, useState } from "react";
import { costTipsMessages, parseTips, splitBold } from "../lib/tips";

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
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<{ title: string; hint?: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const demo = isDemoActive(meds.map((m) => m.id));

  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = async () => {
    setError(null);
    const provider = await getActiveProvider();
    if (!provider) {
      if (demo) setText(DEMO_TIPS);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setText("");
    setStreaming(true);
    try {
      let acc = "";
      for await (const chunk of provider.streamText(costTipsMessages(meds), [], {
        signal: controller.signal,
      })) {
        acc += chunk;
        setText(acc);
      }
    } catch (e) {
      if (abortRef.current !== controller) return; // superseded by a newer run
      if (!(isAIError(e) && e.kind === "aborted")) {
        // Partial text from a refused, truncated or failed stream is not trustworthy.
        setText("");
        setError(describeError(e));
      }
    } finally {
      if (abortRef.current === controller) setStreaming(false);
    }
  };

  const blocks = parseTips(text);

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
              <Button
                size="sm"
                variant="ghost"
                icon="stop"
                onClick={() => abortRef.current?.abort()}
              >
                Stop
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                icon="sparkles"
                onClick={() => void generate()}
                disabled={meds.length === 0 || (!ready && !demo)}
              >
                {text ? "Regenerate" : "Get tips"}
              </Button>
            )}
          </>
        }
      />
      <div className="mt-4 flex flex-col gap-3" aria-live="polite" aria-busy={streaming}>
        {!ready && !demo ? <OnboardingCard /> : null}
        {error ? (
          <Alert tone="error" title={error.title} onRetry={() => void generate()}>
            {error.hint}
          </Alert>
        ) : null}
        {streaming && !text ? <SkeletonList rows={2} label="Generating tips" /> : null}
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
