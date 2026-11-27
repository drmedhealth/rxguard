"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import type { Medication } from "@/domain/schemas";
import { plural } from "@/lib/utils";
import { useMedsStore } from "@/stores/medsStore";
import { usePrnStore } from "@/stores/prnStore";
import { useState } from "react";
import { toast } from "sonner";
import { refill, supplyStatus } from "../lib/refill";

function RefillForm({ med, now, onDone }: { med: Medication; now: Date; onDone: () => void }) {
  const doses = usePrnStore((s) => s.doses);
  const [amount, setAmount] = useState("");
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const added = Number(amount);
        if (!med.supply || !Number.isFinite(added) || added <= 0) return;
        const before = med.supply;
        useMedsStore
          .getState()
          .update(med.id, { supply: refill(before, supplyStatus(med, doses, now), added, now) });
        toast.success(`${med.name} refilled`, {
          action: {
            label: "Undo",
            onClick: () => useMedsStore.getState().update(med.id, { supply: before }),
          },
        });
        onDone();
      }}
    >
      <label className="text-muted flex flex-col gap-1 text-xs">
        Amount added
        <Input
          type="number"
          inputMode="decimal"
          min={1}
          value={amount}
          autoFocus
          onChange={(e) => setAmount(e.target.value)}
          className="w-28"
        />
      </label>
      <Button size="sm" type="submit" variant="primary">
        Save
      </Button>
      <Button size="sm" variant="ghost" onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}

/** Refill tracking: estimated supply, days left and low-supply alerts. */
export function SupplyCard({ meds, now }: { meds: Medication[]; now: Date }) {
  const doses = usePrnStore((s) => s.doses);
  const [refilling, setRefilling] = useState<string | null>(null);
  const tracked = meds.filter((m) => m.supply);
  if (tracked.length === 0) {
    return (
      <Card className="p-5">
        <CardHeader
          as="h3"
          title="Refills"
          description="Add the amount on hand in a medicine's details to see days left and get low-supply alerts."
        />
      </Card>
    );
  }
  return (
    <Card className="p-5">
      <CardHeader
        as="h3"
        title="Refills"
        description="Estimates from your schedule and dose log."
      />
      <ul className="mt-4 flex flex-col gap-3">
        {tracked.map((med) => {
          const status = supplyStatus(med, doses, now);
          if (!status) return null;
          return (
            <li key={med.id} className="border-line bg-surface-solid rounded-xl border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-fg font-semibold">{med.name}</p>
                  <p className="text-muted text-sm">
                    About {status.remaining} left
                    {status.daysLeft !== null
                      ? ` · ${plural(status.daysLeft, "day")}${med.frequency === "as-needed" ? " at the daily maximum" : ""}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {status.low ? <Badge tone="major">Low supply</Badge> : null}
                  <Button
                    size="sm"
                    icon="refresh"
                    aria-expanded={refilling === med.id}
                    onClick={() => setRefilling(refilling === med.id ? null : med.id)}
                  >
                    Refilled
                  </Button>
                </div>
              </div>
              {refilling === med.id ? (
                <RefillForm med={med} now={now} onDone={() => setRefilling(null)} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
