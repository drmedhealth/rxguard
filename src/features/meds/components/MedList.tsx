"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import type { Medication } from "@/domain/schemas";
import { FREQUENCY_LABEL } from "@/features/schedule/lib/schedule";
import { formatClock } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";

interface MedListProps {
  meds: Medication[];
  onEdit: (med: Medication) => void;
  onRemove: (med: Medication) => void;
}

const SOURCE_LABEL: Record<Medication["source"], string> = {
  search: "RxNorm",
  scan: "Scanned",
  manual: "Manual",
  demo: "Demo",
};

export function MedList({ meds, onEdit, onRemove }: MedListProps) {
  return (
    <ul className="flex flex-col gap-3" aria-label="Your medications">
      <AnimatePresence initial={false}>
        {meds.map((med) => (
          <motion.li
            key={med.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="border-line bg-surface-solid hover:border-line-strong group flex items-start gap-4 rounded-2xl border p-4 transition-colors"
          >
            <span className="bg-accent-soft text-accent grid h-10 w-10 shrink-0 place-items-center rounded-xl">
              <Icon name="pill" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-fg font-semibold">{med.name}</p>
                {med.strength ? <span className="text-muted text-sm">{med.strength}</span> : null}
                <Badge>{SOURCE_LABEL[med.source]}</Badge>
              </div>
              <p className="text-muted mt-1 text-sm">
                {med.dose ? `${med.dose} · ` : ""}
                {FREQUENCY_LABEL[med.frequency]}
                {med.times.length && med.frequency !== "as-needed"
                  ? ` · ${med.times.map((t) => formatClock(t)).join(", ")}`
                  : ""}
              </p>
              {med.instructions ? (
                <p className="text-muted mt-1 text-xs">{med.instructions}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                size="icon"
                icon="edit"
                aria-label={`Edit ${med.name}`}
                onClick={() => onEdit(med)}
              />
              <Button
                variant="ghost"
                size="icon"
                icon="trash"
                aria-label={`Remove ${med.name}`}
                onClick={() => onRemove(med)}
              />
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
