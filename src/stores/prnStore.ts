import { type PrnDose, PrnDoseSchema } from "@/domain/schemas";
import { createId } from "@/lib/utils";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions } from "./persist";

/** How long as-needed dose entries are kept. */
export const PRN_RETENTION_DAYS = 90;

interface PrnState {
  doses: PrnDose[];
  log: (medId: string, takenAt?: string) => PrnDose;
  remove: (id: string) => PrnDose | undefined;
  restore: (dose: PrnDose) => void;
  replaceAll: (doses: PrnDose[]) => void;
}

function prune(doses: PrnDose[], now = Date.now()): PrnDose[] {
  const cutoff = now - PRN_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return doses
    .filter((d) => new Date(d.takenAt).getTime() >= cutoff)
    .sort((a, b) => a.takenAt.localeCompare(b.takenAt));
}

/** Log of as-needed (PRN) doses, newest last. */
export const usePrnStore = create<PrnState>()(
  persist(
    (set, get) => ({
      doses: [],
      log: (medId, takenAt = new Date().toISOString()) => {
        const dose = PrnDoseSchema.parse({ id: createId("prn"), medId, takenAt });
        set((s) => ({ doses: prune([...s.doses, dose]) }));
        return dose;
      },
      remove: (id) => {
        const dose = get().doses.find((d) => d.id === id);
        set((s) => ({ doses: s.doses.filter((d) => d.id !== id) }));
        return dose;
      },
      restore: (dose) =>
        set((s) =>
          s.doses.some((d) => d.id === dose.id) ? s : { doses: prune([...s.doses, dose]) },
        ),
      replaceAll: (doses) => set({ doses: prune(doses) }),
    }),
    {
      ...persistOptions<PrnState, Pick<PrnState, "doses">>("prn", 1, (s) => ({ doses: s.doses })),
      merge: (persisted, current) => {
        const raw = (persisted as { doses?: unknown } | undefined)?.doses;
        const doses = Array.isArray(raw)
          ? raw.flatMap((d) => {
              const parsed = PrnDoseSchema.safeParse(d);
              return parsed.success ? [parsed.data] : [];
            })
          : [];
        return { ...current, doses: prune(doses) };
      },
    },
  ),
);
