"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { FREQUENCIES, type Frequency } from "@/domain/schemas";
import { defaultTimesFor, FREQUENCY_LABEL } from "@/features/schedule/lib/schedule";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { validateDraft } from "../lib/edit";
import type { MedDraft } from "../lib/naming";

interface MedEditorProps {
  initial: MedDraft;
  onSave: (draft: MedDraft) => void;
  onCancel: () => void;
  /** Shown above the form, e.g. scan confidence. */
  notice?: string;
}

export function MedEditor({ initial, onSave, onCancel, notice }: MedEditorProps) {
  const [draft, setDraft] = useState<MedDraft>(initial);
  const [error, setError] = useState<string | undefined>();
  const [timesError, setTimesError] = useState<string | undefined>();
  const formRef = useRef<HTMLFormElement>(null);

  // Bring the new form into view and move focus to its first field.
  useEffect(() => {
    const form = formRef.current;
    form?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    form?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  }, []);
  const set = <K extends keyof MedDraft>(key: K, value: MedDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const setFrequency = (frequency: Frequency) => {
    setTimesError(undefined);
    setDraft((d) => ({
      ...d,
      frequency,
      // Keep custom times the user already set when switching to "custom".
      times: frequency === "custom" && d.times.length > 0 ? d.times : defaultTimesFor(frequency),
    }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const message = validateDraft(draft);
    if (message) {
      if (draft.name.trim()) setTimesError(message);
      else setError(message);
      return;
    }
    onSave({ ...draft, name: draft.name.trim() });
  };

  const isEdit = Boolean(draft.id);
  const renamed =
    isEdit &&
    initial.rxcui !== null &&
    draft.name.trim().toLowerCase() !== initial.name.trim().toLowerCase();
  const setPrn = (patch: Partial<MedDraft["prn"]>) =>
    setDraft((d) => ({ ...d, prn: { ...d.prn, ...patch } }));
  const numberOrNull = (value: string) => {
    if (value.trim() === "") return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  return (
    <Card className="p-5">
      <form
        ref={formRef}
        onSubmit={submit}
        className="flex flex-col gap-5"
        aria-labelledby="med-editor-title"
      >
        <CardHeader
          id="med-editor-title"
          as="h3"
          title={isEdit ? `Edit ${initial.name}` : "Medication details"}
          description={notice ?? "Check the details against your prescription label."}
          actions={
            draft.rxcui ? (
              <Badge tone="accent">RxCUI {draft.rxcui}</Badge>
            ) : (
              <Badge>Not linked to RxNorm</Badge>
            )
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Name"
            error={error}
            hint={
              renamed ? "Renaming removes the RxNorm link; search again to re-link it." : undefined
            }
          >
            {(p) => (
              <Input
                {...p}
                value={draft.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  setError(undefined);
                }}
                required
              />
            )}
          </Field>
          <Field label="Strength" hint="e.g. 5 mg">
            {(p) => (
              <Input
                {...p}
                value={draft.strength}
                onChange={(e) => set("strength", e.target.value)}
              />
            )}
          </Field>
          <Field label="Dose" hint="Amount per dose, e.g. 1 tablet">
            {(p) => (
              <Input {...p} value={draft.dose} onChange={(e) => set("dose", e.target.value)} />
            )}
          </Field>
          <Field label="How often">
            {(p) => (
              <Select
                {...p}
                value={draft.frequency}
                onChange={(e) => setFrequency(e.target.value as Frequency)}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {FREQUENCY_LABEL[f]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        {draft.frequency !== "as-needed" ? (
          <fieldset aria-describedby={timesError ? "dose-times-error" : undefined}>
            <legend className="text-fg text-sm font-medium">Dose times</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {draft.times.map((time, index) => (
                <div key={index} className="flex items-center gap-1">
                  <Input
                    type="time"
                    aria-label={`Dose time ${index + 1}`}
                    value={time}
                    onChange={(e) =>
                      set(
                        "times",
                        draft.times.map((t, i) => (i === index ? e.target.value : t)),
                      )
                    }
                    className="w-32"
                    required
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    icon="x"
                    aria-label={`Remove dose time ${index + 1}`}
                    onClick={() =>
                      set(
                        "times",
                        draft.times.filter((_, i) => i !== index),
                      )
                    }
                  />
                </div>
              ))}
              <Button
                size="sm"
                icon="plus"
                onClick={() => {
                  setTimesError(undefined);
                  setDraft((d) => ({ ...d, frequency: "custom", times: [...d.times, "12:00"] }));
                }}
              >
                Add time
              </Button>
            </div>
            {draft.times.length === 0 ? (
              <p
                id="dose-times-error"
                role={timesError ? "alert" : undefined}
                className={cn(
                  "mt-2 text-xs font-medium",
                  timesError ? "text-major" : "text-moderate",
                )}
              >
                {timesError ?? "No dose times: add one, or choose “As needed”."}
              </p>
            ) : null}
          </fieldset>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Minimum hours between doses" hint="Optional, e.g. 4 for “every 4 hours”">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={72}
                  step={0.5}
                  value={draft.prn.minIntervalHours ?? ""}
                  onChange={(e) => setPrn({ minIntervalHours: numberOrNull(e.target.value) })}
                />
              )}
            </Field>
            <Field label="Maximum doses in 24 hours" hint="Optional, from your label">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={48}
                  value={draft.prn.maxPerDay ?? ""}
                  onChange={(e) => {
                    const n = numberOrNull(e.target.value);
                    setPrn({ maxPerDay: n === null ? null : Math.round(n) });
                  }}
                />
              )}
            </Field>
          </div>
        )}

        <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <legend className="text-fg mb-2 text-sm font-medium">Refill tracking (optional)</legend>
          <Field label="Amount on hand" hint="Tablets, capsules or ml you have now">
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="decimal"
                min={0}
                value={draft.supply?.onHand ?? ""}
                onChange={(e) => {
                  const value = e.target.value;
                  setDraft((d) => ({
                    ...d,
                    supply:
                      value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0
                        ? null
                        : {
                            onHand: Number(value),
                            countedAt: new Date().toISOString(),
                            lowDays: d.supply?.lowDays ?? 7,
                          },
                  }));
                }}
              />
            )}
          </Field>
          <Field label="Warn when this many days are left">
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                disabled={!draft.supply}
                value={draft.supply?.lowDays ?? 7}
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  setDraft((d) =>
                    d.supply && Number.isFinite(n) && n >= 0 && n <= 90
                      ? { ...d, supply: { ...d.supply, lowDays: n } }
                      : d,
                  );
                }}
              />
            )}
          </Field>
        </fieldset>

        <Field label="Instructions" hint="Optional: with food, avoid alcohol, etc.">
          {(p) => (
            <Textarea
              {...p}
              value={draft.instructions}
              onChange={(e) => set("instructions", e.target.value)}
            />
          )}
        </Field>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon="check">
            {isEdit ? "Save changes" : "Add to my list"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
