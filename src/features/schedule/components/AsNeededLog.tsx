"use client";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Field";
import type { Medication } from "@/domain/schemas";
import { plural } from "@/lib/utils";
import { usePrnStore } from "@/stores/prnStore";
import { useState } from "react";
import { toast } from "sonner";
import { prnStatus, prnWarnings } from "../lib/asNeeded";

const HISTORY_DAYS = 7;

function timeLabel(date: Date, now: Date): string {
  const sameDay = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return sameDay
    ? `today ${time}`
    : `${date.toLocaleDateString([], { weekday: "short", day: "numeric" })} ${time}`;
}

/** "YYYY-MM-DDTHH:MM" in local time, for datetime-local inputs. */
function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function PrnRow({ med, now }: { med: Medication; now: Date }) {
  const doses = usePrnStore((s) => s.doses);
  const [earlier, setEarlier] = useState<string | null>(null);
  const status = prnStatus(med, doses, now);
  const history = doses
    .filter(
      (d) =>
        d.medId === med.id &&
        now.getTime() - new Date(d.takenAt).getTime() < HISTORY_DAYS * 86_400_000,
    )
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt));

  const log = async (takenAt?: Date) => {
    const at = takenAt ?? new Date();
    if (at.getTime() > Date.now() + 60_000) {
      toast.error("That time is in the future");
      return;
    }
    const warnings = prnWarnings(med, prnStatus(med, doses, at));
    if (warnings.length > 0) {
      const ok = await confirmDialog({
        title: `Log another dose of ${med.name}?`,
        description: (
          <>
            {warnings.map((w) => (
              <p key={w} className="mb-2">
                {w}
              </p>
            ))}
            <p>
              Taking more than directed can be harmful. If you are unsure, ask your pharmacist. In
              an emergency or possible overdose, call your local emergency number or poison control.
            </p>
          </>
        ),
        confirmLabel: "Log dose anyway",
        tone: "danger",
      });
      if (!ok) return;
    }
    const dose = usePrnStore.getState().log(med.id, at.toISOString());
    setEarlier(null);
    toast.success(`${med.name} dose logged`, {
      description: timeLabel(at, new Date()),
      action: { label: "Undo", onClick: () => usePrnStore.getState().remove(dose.id) },
    });
  };

  return (
    <li className="border-line bg-surface-solid rounded-xl border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-fg font-semibold">
            {med.name}{" "}
            {med.strength ? <span className="text-muted font-normal">{med.strength}</span> : null}
          </p>
          <p className="text-muted text-sm">
            {status.lastTakenAt
              ? `Last taken ${timeLabel(status.lastTakenAt, now)}`
              : "No doses logged yet"}
            {` · ${plural(status.takenLast24h, "dose")} in 24 h`}
            {med.prn.maxPerDay !== null ? ` (max ${med.prn.maxPerDay})` : ""}
          </p>
          {status.tooSoon && status.nextAllowedAt ? (
            <p className="text-moderate text-xs font-semibold">
              Next dose from{" "}
              {status.nextAllowedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </p>
          ) : null}
          {status.maxReached ? (
            <p className="text-major text-xs font-semibold">Daily maximum reached</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" icon="check" onClick={() => void log()}>
            Took a dose
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon="clock"
            aria-expanded={earlier !== null}
            onClick={() => setEarlier((v) => (v === null ? toLocalInput(new Date()) : null))}
          >
            Earlier
          </Button>
        </div>
      </div>
      {earlier !== null ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const at = new Date(earlier);
            if (!Number.isNaN(at.getTime())) void log(at);
          }}
        >
          <label className="text-muted flex flex-col gap-1 text-xs">
            When did you take it?
            <Input
              type="datetime-local"
              value={earlier}
              max={toLocalInput(new Date())}
              onChange={(e) => setEarlier(e.target.value)}
              className="w-auto"
            />
          </label>
          <Button size="sm" type="submit">
            Log
          </Button>
        </form>
      ) : null}
      {history.length ? (
        <details className="mt-3">
          <summary className="text-muted cursor-pointer text-xs font-medium">
            History, last {HISTORY_DAYS} days ({history.length})
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {history.map((dose) => (
              <li
                key={dose.id}
                className="text-muted flex items-center justify-between gap-2 text-sm"
              >
                <time dateTime={dose.takenAt}>{timeLabel(new Date(dose.takenAt), now)}</time>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  aria-label={`Remove dose logged ${timeLabel(new Date(dose.takenAt), now)}`}
                  onClick={() => {
                    const removed = usePrnStore.getState().remove(dose.id);
                    if (removed)
                      toast("Dose removed", {
                        action: {
                          label: "Undo",
                          onClick: () => usePrnStore.getState().restore(removed),
                        },
                      });
                  }}
                />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

/** Log for as-needed (PRN) medicines with interval and daily-maximum warnings. */
export function AsNeededLog({ meds, now }: { meds: Medication[]; now: Date }) {
  if (meds.length === 0) return null;
  return (
    <Card className="p-5">
      <CardHeader
        as="h3"
        title="As needed"
        description="Log doses when you take them. Set limits in each medicine's details to get warnings."
      />
      <ul className="mt-4 flex flex-col gap-3">
        {meds.map((med) => (
          <PrnRow key={med.id} med={med} now={now} />
        ))}
      </ul>
    </Card>
  );
}
