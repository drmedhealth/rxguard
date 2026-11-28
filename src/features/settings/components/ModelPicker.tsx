"use client";

import { Field, Input, Select } from "@/components/ui/Field";
import type { ProviderId } from "@/domain/schemas";
import { PROVIDERS } from "@/lib/ai/providers";
import { useSettingsStore } from "@/stores/settingsStore";
import { useState } from "react";

export const CUSTOM_MODEL = "__custom__";

/** Real dropdown of known models for a provider, plus "Custom model…" for any other id. */
export function ModelPicker({ provider }: { provider: ProviderId }) {
  const info = PROVIDERS[provider];
  const model = useSettingsStore((s) => s.models[provider]);
  const setModel = useSettingsStore((s) => s.setModel);
  const known = info.modelOptions.some((o) => o.id === model);
  // Set while the user is entering a custom id: the model selected when they picked
  // "Custom model…" and the text typed since. The field stays open while the stored model is
  // one of the two, even if the text passes through a listed id (e.g. "gpt-5.4-mini" on the
  // way to "gpt-5.4-mini-ft"), and collapses if the model changes elsewhere (Reset defaults,
  // backup restore) without setting state in an effect.
  const [custom, setCustom] = useState<{ from: string; text: string } | null>(null);
  const editingCustom = custom !== null && (model === custom.text || model === custom.from);
  const showCustom = !known || editingCustom;

  return (
    <div className="flex flex-col gap-3">
      <Field label="Model" hint={`Default: ${info.defaultModel}`}>
        {(props) => (
          <Select
            {...props}
            value={showCustom ? CUSTOM_MODEL : model}
            onChange={(e) => {
              const next = e.target.value;
              if (next === CUSTOM_MODEL) {
                setCustom({ from: model, text: "" });
                return;
              }
              setCustom(null);
              setModel(provider, next);
            }}
          >
            {info.modelOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.id} ({o.note})
              </option>
            ))}
            <option value={CUSTOM_MODEL}>Custom model…</option>
          </Select>
        )}
      </Field>
      {showCustom ? (
        <Field
          label="Custom model id"
          hint={`Any ${info.label} model id that supports structured JSON output. Leave empty to use the default.`}
        >
          {(props) => (
            <Input
              {...props}
              value={known && custom?.text !== model ? "" : model}
              placeholder={info.defaultModel}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                const text = e.target.value;
                setCustom({ from: custom?.from ?? model, text });
                setModel(provider, text);
              }}
              onBlur={(e) => {
                if (!e.target.value.trim()) setModel(provider, info.defaultModel);
              }}
            />
          )}
        </Field>
      ) : null}
    </div>
  );
}
