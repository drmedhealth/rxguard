import { type Medication, MedicationSchema } from "@/domain/schemas";
import { normalizeTimes } from "@/features/schedule/lib/schedule";
import type { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createId } from "@/lib/utils";
import { persistOptions } from "./persist";

export type NewMedication = Omit<Medication, "id" | "addedAt" | "prn" | "supply"> &
  Partial<Pick<Medication, "id" | "addedAt" | "prn" | "supply">>;

interface MedsState {
  meds: Medication[];
  /** When the list last changed (ISO), shown as "Updated" on the wallet card. */
  updatedAt: string | null;
  add: (med: NewMedication) => Medication;
  update: (id: string, patch: Partial<Omit<Medication, "id">>) => void;
  remove: (id: string) => Medication | undefined;
  restore: (med: Medication) => void;
  replaceAll: (meds: Medication[]) => void;
  clear: () => void;
}

function sanitize(med: z.input<typeof MedicationSchema>): Medication {
  return MedicationSchema.parse({
    ...med,
    name: med.name.trim(),
    times: normalizeTimes(med.times),
  });
}

const now = () => new Date().toISOString();

export const useMedsStore = create<MedsState>()(
  persist(
    (set, get) => ({
      meds: [],
      updatedAt: null,
      add: (input) => {
        const med = sanitize({
          ...input,
          id: input.id ?? createId("med"),
          addedAt: input.addedAt ?? now(),
        });
        set((s) => ({ meds: [...s.meds, med], updatedAt: now() }));
        return med;
      },
      update: (id, patch) =>
        set((s) => ({
          meds: s.meds.map((m) => (m.id === id ? sanitize({ ...m, ...patch }) : m)),
          updatedAt: now(),
        })),
      remove: (id) => {
        const med = get().meds.find((m) => m.id === id);
        set((s) => ({ meds: s.meds.filter((m) => m.id !== id), updatedAt: now() }));
        return med;
      },
      restore: (med) =>
        set((s) =>
          s.meds.some((m) => m.id === med.id) ? s : { meds: [...s.meds, med], updatedAt: now() },
        ),
      replaceAll: (meds) => set({ meds: meds.map(sanitize), updatedAt: now() }),
      clear: () => set({ meds: [], updatedAt: now() }),
    }),
    {
      ...persistOptions<MedsState, Pick<MedsState, "meds" | "updatedAt">>("meds", 1, (s) => ({
        meds: s.meds,
        updatedAt: s.updatedAt,
      })),
      merge: (persisted, current) => {
        const state = persisted as { meds?: unknown; updatedAt?: unknown } | undefined;
        const raw = state?.meds;
        const meds = Array.isArray(raw)
          ? raw.flatMap((m) => {
              const parsed = MedicationSchema.safeParse(m);
              return parsed.success ? [parsed.data] : [];
            })
          : [];
        const updatedAt = typeof state?.updatedAt === "string" ? state.updatedAt : null;
        return { ...current, meds, updatedAt };
      },
    },
  ),
);
