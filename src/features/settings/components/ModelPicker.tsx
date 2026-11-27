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
  // The model that was selected when "Custom model…" was picked. Deriving visibility from it
  // (instead of a boolean) collapses the custom field again if the model changes elsewhere,
  // e.g. after a backup restore, without setting state in an effect.
  const [customFrom, setCustomFrom] = useState<string | null>(null);
  const showCustom = !known || customFrom === model;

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
                setCustomFrom(model);
                return;
              }
              setCustomFrom(null);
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
              value={known ? "" : model}
              placeholder={info.defaultModel}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => setModel(provider, e.target.value)}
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
