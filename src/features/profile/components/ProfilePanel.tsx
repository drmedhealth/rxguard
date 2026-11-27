"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { SkeletonList } from "@/components/ui/Feedback";
import { Field, Input, Select } from "@/components/ui/Field";
import { OrganFunctionSchema, PregnancyStatusSchema } from "@/domain/schemas";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { notifyRunResult } from "@/features/interactions/lib/notify";
import { runAnalysis } from "@/features/interactions/lib/runAnalysis";
import { EMPTY_PROFILE, SexSchema } from "@/domain/schemas";
import { useProfileStore } from "@/stores/profileStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { ORGAN_LABEL, PREGNANCY_LABEL, SEX_LABEL, toKg } from "../lib/labels";

function TagInput({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const addTag = (event: FormEvent) => {
    event.preventDefault();
    const value = draft.trim();
    if (value && !values.some((v) => v.toLowerCase() === value.toLowerCase()))
      onChange([...values, value]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-2">
      <Field label={label} hint="Press Enter to add">
        {(p) => (
          <Input
            {...p}
            value={draft}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") addTag(e);
            }}
          />
        )}
      </Field>
      {values.length ? (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {values.map((v) => (
            <li key={v}>
              <Badge tone="accent" className="py-1">
                {v}
                <button
                  type="button"
                  aria-label={`Remove ${v}`}
                  className="hover:text-fg ml-1"
                  onClick={() => onChange(values.filter((x) => x !== v))}
                >
                  ×
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ProfilePanel() {
  const hydrated = useUIStore((s) => s.hydrated);
  const profile = useProfileStore((s) => s.profile);
  const { setProfile, reset } = useProfileStore.getState();
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const weightShown =
    weightDraft ??
    (profile.weightKg === null
      ? ""
      : String(unit === "kg" ? profile.weightKg : Math.round(profile.weightKg / 0.45359237)));

  const recheck = () => {
    navigateToTab("interactions");
    void runAnalysis().then(notifyRunResult);
  };

  const onReset = async () => {
    const ok = await confirmDialog({
      title: "Reset your health profile?",
      description:
        "Age, sex, weight, pregnancy, kidney and liver details, allergies and conditions will be cleared.",
      confirmLabel: "Reset profile",
      tone: "danger",
    });
    if (!ok) return;
    const previous = profile;
    reset();
    toast("Profile reset", {
      action: { label: "Undo", onClick: () => setProfile(previous) },
    });
  };

  if (!hydrated) return <SkeletonList rows={3} label="Loading profile" />;

  return (
    <Card className="p-5">
      <CardHeader
        title="Health profile"
        description="Optional. Used only for condition-aware checks and stored only in this browser."
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void onReset()}
              disabled={JSON.stringify(profile) === JSON.stringify(EMPTY_PROFILE)}
            >
              Reset
            </Button>
            <Button variant="primary" size="sm" icon="shield" onClick={recheck}>
              Re-check with profile
            </Button>
          </>
        }
      />
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <Field label="Age" hint="Older adults are more sensitive to many medicines">
          {(p) => (
            <Input
              {...p}
              type="number"
              inputMode="numeric"
              min={0}
              max={130}
              value={profile.age ?? ""}
              onChange={(e) => {
                const n = e.target.value === "" ? null : Math.round(Number(e.target.value));
                if (n === null || (n >= 0 && n <= 130)) setProfile({ age: n });
              }}
            />
          )}
        </Field>
        <Field label="Sex" hint="Optional: some doses and label warnings differ by sex">
          {(p) => (
            <Select
              {...p}
              value={profile.sex}
              onChange={(e) => setProfile({ sex: SexSchema.parse(e.target.value) })}
            >
              {SexSchema.options.map((o) => (
                <option key={o} value={o}>
                  {SEX_LABEL[o]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Weight" hint="Optional: used for weight-based dosing cautions">
          {(p) => (
            <div className="flex gap-2">
              <Input
                {...p}
                type="number"
                inputMode="decimal"
                min={1}
                value={weightShown}
                onChange={(e) => {
                  const value = e.target.value;
                  setWeightDraft(value);
                  if (value.trim() === "") setProfile({ weightKg: null });
                  else {
                    const kg = toKg(Number(value), unit);
                    if (kg !== null) setProfile({ weightKg: kg });
                  }
                }}
                onBlur={() => setWeightDraft(null)}
              />
              <Select
                aria-label="Weight unit"
                className="w-24"
                value={unit}
                onChange={(e) => {
                  setWeightDraft(null);
                  setUnit(e.target.value === "lb" ? "lb" : "kg");
                }}
              >
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </Select>
            </div>
          )}
        </Field>
        <Field label="Pregnancy">
          {(p) => (
            <Select
              {...p}
              value={profile.pregnancy}
              onChange={(e) =>
                setProfile({ pregnancy: PregnancyStatusSchema.parse(e.target.value) })
              }
            >
              {PregnancyStatusSchema.options.map((o) => (
                <option key={o} value={o}>
                  {PREGNANCY_LABEL[o]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Kidney function">
          {(p) => (
            <Select
              {...p}
              value={profile.kidney}
              onChange={(e) => setProfile({ kidney: OrganFunctionSchema.parse(e.target.value) })}
            >
              {OrganFunctionSchema.options.map((o) => (
                <option key={o} value={o}>
                  {ORGAN_LABEL[o]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Liver function">
          {(p) => (
            <Select
              {...p}
              value={profile.liver}
              onChange={(e) => setProfile({ liver: OrganFunctionSchema.parse(e.target.value) })}
            >
              {OrganFunctionSchema.options.map((o) => (
                <option key={o} value={o}>
                  {ORGAN_LABEL[o]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <TagInput
          label="Allergies"
          placeholder="e.g. penicillin, sulfa"
          values={profile.allergies}
          onChange={(allergies) => setProfile({ allergies })}
        />
        <TagInput
          label="Conditions"
          placeholder="e.g. asthma, diabetes"
          values={profile.conditions}
          onChange={(conditions) => setProfile({ conditions })}
        />
      </div>
    </Card>
  );
}
