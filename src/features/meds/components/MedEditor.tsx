"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import { FREQUENCIES, type Frequency } from "@/domain/schemas";
import { defaultTimesFor, FREQUENCY_LABEL } from "@/features/schedule/lib/schedule";
import { type FormEvent, useEffect, useRef, useState } from "react";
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
  const formRef = useRef<HTMLFormElement>(null);

  // Bring the new form into view and move focus to its first field.
  useEffect(() => {
    const form = formRef.current;
    form?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    form?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  }, []);
  const set = <K extends keyof MedDraft>(key: K, value: MedDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const setFrequency = (frequency: Frequency) =>
    setDraft((d) => ({ ...d, frequency, times: defaultTimesFor(frequency) }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setError("Enter the medication name.");
      return;
    }
    onSave({ ...draft, name: draft.name.trim() });
  };

  const isEdit = Boolean(draft.id);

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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={error}>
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
          <fieldset>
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
                onClick={() =>
                  setDraft((d) => ({ ...d, frequency: "custom", times: [...d.times, "12:00"] }))
                }
              >
                Add time
              </Button>
            </div>
          </fieldset>
        ) : null}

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
