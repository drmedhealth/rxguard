"use client";

import { Field, Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import type { UnitSystem } from "@/domain/schemas";
import { fromKg, KG_PER_LB, parseWeight, round1, weightUnit } from "@/lib/units";
import { useState } from "react";

export const UNIT_OPTIONS: Array<{ value: UnitSystem; label: string }> = [
  { value: "imperial", label: "lb" },
  { value: "metric", label: "kg" },
];

interface WeightFieldProps {
  /** Stored weight in kilograms. */
  weightKg: number | null;
  onWeightChange: (kg: number | null) => void;
  units: UnitSystem;
  onUnitsChange: (units: UnitSystem) => void;
}

/**
 * Weight entry in the user's unit system with an Imperial / Metric toggle.
 * The value is always saved in kilograms; switching units converts what is
 * on screen instead of clearing it, and errors are phrased in the active unit.
 */
export function WeightField({ weightKg, onWeightChange, units, onUnitsChange }: WeightFieldProps) {
  const unit = weightUnit(units);
  // Text being typed; null shows the stored value in the current unit.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = draft ?? (weightKg === null ? "" : String(fromKg(weightKg, unit)));

  const onType = (text: string) => {
    setDraft(text);
    const result = parseWeight(text, unit);
    if (result.ok) {
      setError(null);
      onWeightChange(result.kg);
    } else if (error) {
      setError(result.error);
    }
  };

  const onBlur = () => {
    if (draft === null) return;
    const result = parseWeight(draft, unit);
    if (result.ok) setDraft(null);
    else setError(result.error);
  };

  const switchUnits = (next: UnitSystem) => {
    if (next === units) return;
    const nextUnit = weightUnit(next);
    if (draft !== null) {
      const typed = Number(draft.trim().replace(",", "."));
      if (draft.trim() !== "" && Number.isFinite(typed)) {
        // Convert the number on screen, even if it is out of range.
        const converted = round1(nextUnit === "kg" ? typed * KG_PER_LB : typed / KG_PER_LB);
        const result = parseWeight(String(converted), nextUnit);
        if (result.ok) {
          // Valid: the stored kg already matches, so show it in the new unit.
          setDraft(null);
          setError(null);
        } else {
          setDraft(String(converted));
          setError(result.error);
        }
      } else if (error) {
        const result = parseWeight(draft, nextUnit);
        setError(result.ok ? null : result.error);
      }
    }
    onUnitsChange(next);
  };

  return (
    <Field
      label={`Weight (${unit})`}
      hint="Optional: used for weight-based dosing cautions"
      error={error ?? undefined}
    >
      {(p) => (
        <div className="flex items-center gap-2">
          <Input
            {...p}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={unit === "lb" ? "e.g. 165" : "e.g. 75"}
            className="min-w-0 flex-1"
            value={shown}
            onChange={(e) => onType(e.target.value)}
            onBlur={onBlur}
          />
          <Segmented<UnitSystem>
            label="Weight units"
            size="md"
            value={units}
            onChange={switchUnits}
            options={UNIT_OPTIONS}
          />
        </div>
      )}
    </Field>
  );
}
