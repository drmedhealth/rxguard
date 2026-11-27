"use client";

import { Button } from "@/components/ui/Button";
import { useState } from "react";

/** Copies text to the clipboard and confirms in place (announced politely). */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <>
      <Button size="sm" icon="copy" onClick={() => void copy()} aria-label={label}>
        {state === "copied" ? "Copied" : "Copy"}
      </Button>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Address copied" : state === "failed" ? "Copy failed" : ""}
      </span>
    </>
  );
}
