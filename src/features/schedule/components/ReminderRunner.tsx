"use client";

import { useAdherenceStore } from "@/stores/adherenceStore";
import { useMedsStore } from "@/stores/medsStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { toISODate } from "@/lib/utils";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { buildDailyTimeline, slotsDueForReminder } from "../lib/schedule";
import { useNow } from "../lib/useNow";

/**
 * Fires dose reminders while the app is open: a system notification when
 * permission is granted, and an in-app toast with a "Taken" action either way.
 * Browsers do not allow web pages to schedule notifications once closed.
 */
export function ReminderRunner() {
  const hydrated = useUIStore((s) => s.hydrated);
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  const meds = useMedsStore((s) => s.meds);
  const records = useAdherenceStore((s) => s.records);
  const loaded = useAdherenceStore((s) => s.loaded);
  const now = useNow();
  const notified = useRef(new Set<string>());

  useEffect(() => {
    if (hydrated && !loaded) void useAdherenceStore.getState().load();
  }, [hydrated, loaded]);

  useEffect(() => {
    if (!hydrated || !enabled || !now) return;
    const date = toISODate(now);
    const recorded = new Set(records.map((r) => r.id));
    const due = slotsDueForReminder(
      buildDailyTimeline(meds, date),
      now.getHours() * 60 + now.getMinutes(),
      (id) => recorded.has(id) || notified.current.has(id),
    );
    for (const slot of due) {
      notified.current.add(slot.id);
      const body = `${slot.med.name}${slot.med.strength ? ` ${slot.med.strength}` : ""} · ${slot.med.dose || "1 dose"}`;
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification("RxGuard dose reminder", { body, tag: slot.id });
        } catch {
          // Some mobile browsers only allow notifications from a service worker.
        }
      }
      toast(`Time for ${slot.med.name}`, {
        description: body,
        duration: 60_000,
        action: {
          label: "Taken",
          onClick: () =>
            void useAdherenceStore.getState().mark(slot.date, slot.med.id, slot.time, "taken"),
        },
      });
    }
  }, [hydrated, enabled, now, meds, records]);

  return null;
}
