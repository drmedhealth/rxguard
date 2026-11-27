import { type Medication, MedicationSchema } from "@/domain/schemas";
import { normalizeTimes } from "@/features/schedule/lib/schedule";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createId } from "@/lib/utils";
import { persistOptions } from "./persist";

export type NewMedication = Omit<Medication, "id" | "addedAt"> &
  Partial<Pick<Medication, "id" | "addedAt">>;

interface MedsState {
  meds: Medication[];
  add: (med: NewMedication) => Medication;
  update: (id: string, patch: Partial<Omit<Medication, "id">>) => void;
  remove: (id: string) => Medication | undefined;
  restore: (med: Medication) => void;
  replaceAll: (meds: Medication[]) => void;
  clear: () => void;
}

function sanitize(med: Medication): Medication {
  return MedicationSchema.parse({
    ...med,
    name: med.name.trim(),
    times: normalizeTimes(med.times),
  });
}

export const useMedsStore = create<MedsState>()(
  persist(
    (set, get) => ({
      meds: [],
      add: (input) => {
        const med = sanitize({
          ...input,
          id: input.id ?? createId("med"),
          addedAt: input.addedAt ?? new Date().toISOString(),
        });
        set((s) => ({ meds: [...s.meds, med] }));
        return med;
      },
      update: (id, patch) =>
        set((s) => ({ meds: s.meds.map((m) => (m.id === id ? sanitize({ ...m, ...patch }) : m)) })),
      remove: (id) => {
        const med = get().meds.find((m) => m.id === id);
        set((s) => ({ meds: s.meds.filter((m) => m.id !== id) }));
        return med;
      },
      restore: (med) =>
        set((s) => (s.meds.some((m) => m.id === med.id) ? s : { meds: [...s.meds, med] })),
      replaceAll: (meds) => set({ meds: meds.map(sanitize) }),
      clear: () => set({ meds: [] }),
    }),
    {
      ...persistOptions<MedsState, Pick<MedsState, "meds">>("meds", 1, (s) => ({ meds: s.meds })),
      merge: (persisted, current) => {
        const raw = (persisted as { meds?: unknown } | undefined)?.meds;
        const meds = Array.isArray(raw)
          ? raw.flatMap((m) => {
              const parsed = MedicationSchema.safeParse(m);
              return parsed.success ? [parsed.data] : [];
            })
          : [];
        return { ...current, meds };
      },
    },
  ),
);
