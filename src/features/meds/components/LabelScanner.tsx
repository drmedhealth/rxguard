"use client";

import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { getActiveProvider } from "@/features/settings/lib/activeProvider";
import { describeError, isAIError } from "@/lib/ai/errors";
import { cn, fileToBase64 } from "@/lib/utils";
import { useUIStore } from "@/stores/uiStore";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { draftFromScan, type MedDraft } from "../lib/naming";
import { resolveDrug, getIngredients } from "../lib/rxnav";
import { isSupportedImageType, MAX_IMAGE_BYTES, scanLabel } from "../lib/scan";

interface LabelScannerProps {
  onResult: (draft: MedDraft, notice: string) => void;
}

/** Photo of a pill bottle or label -> vision model -> editable draft. */
export function LabelScanner({ onResult }: LabelScannerProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; hint?: string; needsKey?: boolean } | null>(
    null,
  );
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  const scan = async (file: File) => {
    setError(null);
    if (!isSupportedImageType(file.type)) {
      setError({ title: "Unsupported image type.", hint: "Use a JPEG, PNG, WebP or GIF photo." });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError({
        title: "That photo is larger than 5 MB.",
        hint: "Crop it or take a smaller photo.",
      });
      return;
    }
    setLastFile(file);
    setPreview(URL.createObjectURL(file));
    const provider = await getActiveProvider();
    if (!provider) {
      setError({
        title: "Label scanning needs an AI key.",
        hint: "Add one in Settings, or type the name instead.",
        needsKey: true,
      });
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    try {
      const result = await scanLabel(
        provider,
        { mediaType: file.type, base64: await fileToBase64(file) },
        controller.signal,
      );
      if (!result.isMedicationLabel || !result.drugName.trim()) {
        setError({
          title: "No medication label found in that photo.",
          hint: "Try a sharper, well-lit photo of the label.",
        });
        return;
      }
      const draft = draftFromScan(result);
      const match = await resolveDrug(result.drugName, controller.signal).catch(() => null);
      if (match) {
        draft.rxcui = match.rxcui;
        draft.ingredients = await getIngredients(match.rxcui, controller.signal).catch(() => []);
      }
      onResult(
        draft,
        `Read from photo (${result.confidence} confidence). Please double-check every field.`,
      );
      setPreview(null);
    } catch (e) {
      if (!(isAIError(e) && e.kind === "aborted")) setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void scan(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center gap-3 rounded-2xl border border-dashed p-5 text-center transition-colors",
          dragging ? "border-accent bg-accent-soft" : "border-line-strong",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimisable
          <img
            src={preview}
            alt="Selected label photo"
            className="max-h-40 rounded-xl object-contain"
          />
        ) : (
          <span className="bg-accent-soft text-accent grid h-11 w-11 place-items-center rounded-2xl">
            <Icon name="camera" size={22} />
          </span>
        )}
        <div>
          <p className="text-fg text-sm font-semibold">Scan a pill bottle or label</p>
          <p className="text-muted text-xs">
            Drop a photo here or choose one. The image goes only to your AI provider.
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          capture="environment"
          className="sr-only"
          aria-label="Choose a label photo"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void scan(file);
          }}
        />
        <div className="flex gap-2">
          <Button icon="upload" loading={busy} onClick={() => inputRef.current?.click()}>
            {busy ? "Reading label…" : "Choose photo"}
          </Button>
          {busy ? (
            <Button variant="ghost" icon="stop" onClick={() => abortRef.current?.abort()}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <Alert
          tone="error"
          title={error.title}
          onRetry={!error.needsKey && lastFile ? () => void scan(lastFile) : undefined}
        >
          {error.hint}
          {error.needsKey ? (
            <button
              type="button"
              className="text-accent ml-1 font-medium underline"
              onClick={() => useUIStore.getState().setSettingsOpen(true)}
            >
              Open settings
            </button>
          ) : null}
        </Alert>
      ) : null}
    </div>
  );
}
