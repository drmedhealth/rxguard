"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Alert, EmptyState, SkeletonList } from "@/components/ui/Feedback";
import { Switch } from "@/components/ui/Switch";
import { addDays, cn, formatClock, toISODate } from "@/lib/utils";
import { useAdherenceStore } from "@/stores/adherenceStore";
import { useMedsStore } from "@/stores/medsStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, useUIStore } from "@/stores/uiStore";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { computeAdherence } from "../lib/adherence";
import { buildDailyTimeline, isBeforeAdded, type SlotState, slotState } from "../lib/schedule";
import { useNow } from "../lib/useNow";
import { buildIcs } from "../lib/ics";
import { supplyStatus } from "../lib/refill";
import { AsNeededLog } from "./AsNeededLog";
import { SupplyCard } from "./SupplyCard";
import { downloadText } from "@/lib/download";
import { usePrnStore } from "@/stores/prnStore";

/** How many past days can be logged late. */
const BACKFILL_DAYS = 7;

const STATE_STYLE: Record<SlotState, { label: string; dot: string; text: string }> = {
  taken: { label: "Taken", dot: "bg-minor", text: "text-minor" },
  skipped: { label: "Skipped", dot: "bg-muted", text: "text-muted" },
  due: { label: "Due now", dot: "bg-moderate", text: "text-moderate" },
  missed: { label: "Missed", dot: "bg-major", text: "text-major" },
  upcoming: { label: "Upcoming", dot: "bg-line-strong", text: "text-muted" },
};

/** Asks for notification permission; in-app reminders work regardless of the answer. */
async function requestNotifications(): Promise<void> {
  if (typeof Notification === "undefined") {
    toast.info("This browser does not support notifications. In-app reminders will still appear.");
    return;
  }
  if (Notification.permission === "granted") return;
  if (Notification.permission === "denied") {
    toast.warning("Notifications are blocked for this site", {
      description: "In-app reminders will still appear while RxGuard is open.",
    });
    return;
  }
  const result = await Notification.requestPermission();
  if (result !== "granted")
    toast.info("In-app reminders only", { description: "System notifications were not allowed." });
}

export function SchedulePanel() {
  const hydrated = useUIStore((s) => s.hydrated);
  const meds = useMedsStore((s) => s.meds);
  const { records, loaded, error } = useAdherenceStore();
  const remindersEnabled = useSettingsStore((s) => s.remindersEnabled);
  const setRemindersEnabled = useSettingsStore((s) => s.setRemindersEnabled);
  const now = useNow();

  // 0 = today; 1..BACKFILL_DAYS = earlier days that can still be logged late.
  const [dayOffset, setDayOffset] = useState(0);
  const today = now ? toISODate(now) : null;
  const viewDate = now ? toISODate(addDays(now, -dayOffset)) : null;
  const isToday = dayOffset === 0;
  const recordById = useMemo(() => new Map(records.map((r) => [r.id, r])), [records]);
  // Doses that were due before a medication was added are not shown as missed.
  const slots = useMemo(
    () =>
      viewDate
        ? buildDailyTimeline(meds, viewDate).filter(
            (slot) => recordById.has(slot.id) || !isBeforeAdded(slot.med, viewDate, slot.time),
          )
        : [],
    [meds, viewDate, recordById],
  );
  const summary = useMemo(
    () => (now ? computeAdherence(meds, records, now, 7) : null),
    [meds, records, now],
  );
  const asNeeded = meds.filter((m) => m.frequency === "as-needed");
  const prnDoses = usePrnStore((s) => s.doses);
  const lowSupply = now
    ? meds.flatMap((med) => {
        const status = supplyStatus(med, prnDoses, now);
        return status?.low ? [{ med, daysLeft: status.daysLeft }] : [];
      })
    : [];

  if (!hydrated || !now || !loaded) return <SkeletonList rows={4} label="Loading schedule" />;

  if (meds.length === 0) {
    return (
      <EmptyState
        icon="clock"
        title="Your daily timeline appears here"
        description="Add medications with dose times to see today's schedule and track what you've taken."
        action={
          <Button variant="primary" icon="plus" onClick={() => navigateToTab("meds")}>
            Add medications
          </Button>
        }
      />
    );
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const mark = (slot: (typeof slots)[number], status: "taken" | "skipped") =>
    useAdherenceStore
      .getState()
      .mark(slot.date, slot.med.id, slot.time, status)
      .catch(() => toast.error("Could not save to this browser's storage"));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card className="p-5">
        <CardHeader
          title={isToday ? "Today" : "Log a past day"}
          description={new Date(`${viewDate}T12:00:00`).toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        />
        <div
          role="group"
          aria-label="Choose a day to view or log"
          className="mt-4 flex gap-1.5 overflow-x-auto pb-1"
        >
          {Array.from({ length: BACKFILL_DAYS + 1 }, (_, offset) => {
            const date = addDays(now, -offset);
            const label =
              offset === 0
                ? "Today"
                : offset === 1
                  ? "Yesterday"
                  : date.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
            return (
              <button
                key={offset}
                type="button"
                aria-pressed={offset === dayOffset}
                onClick={() => setDayOffset(offset)}
                className={cn(
                  "shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  offset === dayOffset
                    ? "border-accent bg-accent text-accent-fg"
                    : "border-line-strong text-muted hover:text-fg",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        {!isToday ? (
          <p className="text-muted mt-3 text-xs">
            Forgot to log something? Mark doses from the last {BACKFILL_DAYS} days here.
          </p>
        ) : null}
        {lowSupply.length ? (
          <div className="mt-4">
            <Alert tone="warning" title="Running low">
              {lowSupply
                .map(({ med, daysLeft }) =>
                  daysLeft === null
                    ? `${med.name} (nearly out)`
                    : `${med.name} (${daysLeft} days left)`,
                )
                .join(", ")}
              . Arrange a refill with your pharmacy.
            </Alert>
          </div>
        ) : null}
        {error ? (
          <div className="mt-4">
            <Alert tone="error" title="Dose history is unavailable">
              {error}
            </Alert>
          </div>
        ) : null}
        {slots.length === 0 ? (
          <p className="text-muted mt-4 text-sm">
            No scheduled doses {isToday ? "today" : "on this day"}. As-needed medicines are listed
            separately.
          </p>
        ) : (
          <ol
            className="border-line relative mt-5 ml-2 border-l"
            aria-label={isToday ? "Today's doses" : `Doses on ${viewDate}`}
          >
            {slots.map((slot) => {
              const record = recordById.get(slot.id);
              const state = slotState(
                slot.time,
                nowMinutes,
                record?.status,
                isToday,
                !isToday && (viewDate ?? "") < (today ?? ""),
              );
              const style = STATE_STYLE[state];
              return (
                <li key={slot.id} className="relative pb-5 pl-6 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "ring-bg absolute top-1.5 -left-[7px] h-3 w-3 rounded-full ring-4",
                      style.dot,
                    )}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-fg font-semibold">
                        <time>{formatClock(slot.time)}</time> · {slot.med.name}
                      </p>
                      <p className="text-muted text-sm">
                        {slot.med.dose}
                        {slot.med.strength ? ` · ${slot.med.strength}` : ""}
                        {slot.med.instructions ? ` · ${slot.med.instructions}` : ""}
                      </p>
                      <p className={cn("text-xs font-semibold", style.text)}>{style.label}</p>
                    </div>
                    <div className="flex gap-2">
                      {record ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="refresh"
                          onClick={() =>
                            void useAdherenceStore
                              .getState()
                              .unmark(slot.date, slot.med.id, slot.time)
                          }
                          aria-label={`Undo ${record.status} for ${slot.med.name} at ${formatClock(slot.time)}`}
                        >
                          Undo
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            icon="check"
                            onClick={() => void mark(slot, "taken")}
                            aria-label={`Mark ${slot.med.name} at ${formatClock(slot.time)} as taken`}
                          >
                            Taken
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void mark(slot, "skipped")}
                            aria-label={`Mark ${slot.med.name} at ${formatClock(slot.time)} as skipped`}
                          >
                            Skip
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <div className="flex flex-col gap-6">
        <AsNeededLog meds={asNeeded} now={now} />
        <Card className="p-5">
          <CardHeader as="h3" title="Reminders" />
          <div className="mt-4">
            <Switch
              label="Remind me at dose times"
              description="Works while RxGuard is open in a tab. Uses browser notifications if you allow them."
              checked={remindersEnabled}
              onChange={(on) => {
                if (!on) {
                  setRemindersEnabled(false);
                  return;
                }
                void requestNotifications().then(() => setRemindersEnabled(true));
              }}
            />
          </div>
          <div className="border-line mt-4 flex flex-col gap-2 border-t pt-4">
            <p className="text-muted text-xs">
              Browsers cannot remind you once this tab is closed. Add your dose times to your own
              calendar app instead: the file is created on this device.
            </p>
            <div>
              <Button
                size="sm"
                icon="calendar"
                disabled={meds.every((m) => m.frequency === "as-needed" || m.times.length === 0)}
                onClick={() => {
                  downloadText("rxguard-doses.ics", buildIcs(meds, new Date()), "text/calendar");
                  toast.success("Calendar file downloaded", {
                    description: "Open it to add daily dose reminders to your calendar.",
                  });
                }}
              >
                Add to calendar (.ics)
              </Button>
            </div>
          </div>
        </Card>

        <SupplyCard meds={meds} now={now} />

        <Card className="p-5">
          <CardHeader
            as="h3"
            title="Last 7 days"
            description={
              summary?.rate !== null && summary
                ? `${Math.round(summary.rate * 100)}% of scheduled doses taken`
                : "No doses scheduled yet"
            }
            actions={
              summary && summary.streak > 0 ? (
                <Badge tone="minor">{summary.streak}-day streak</Badge>
              ) : null
            }
          />
          <ul className="mt-5 grid grid-cols-7 gap-2" aria-label="Daily adherence, last 7 days">
            {summary?.days.map((day) => {
              const pct = day.rate === null ? 0 : Math.round(day.rate * 100);
              const date = new Date(`${day.date}T12:00:00`);
              return (
                <li key={day.date} className="flex flex-col items-center gap-1.5">
                  <div
                    className="bg-surface-2 relative h-24 w-full overflow-hidden rounded-lg"
                    role="img"
                    aria-label={`${date.toLocaleDateString(undefined, { weekday: "long" })}: ${
                      day.rate === null
                        ? "nothing scheduled"
                        : `${day.taken} of ${day.scheduled} doses taken`
                    }`}
                  >
                    <div
                      className={cn(
                        "absolute inset-x-0 bottom-0 rounded-lg",
                        pct === 100 ? "bg-minor" : "bg-accent",
                      )}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-muted text-xs">
                    {date.toLocaleDateString(undefined, { weekday: "narrow" })}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-muted mt-4 text-xs">
            History is stored in this browser&apos;s IndexedDB only.
          </p>
        </Card>
      </div>
    </div>
  );
}
