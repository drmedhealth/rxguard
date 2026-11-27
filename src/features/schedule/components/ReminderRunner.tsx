"use client";

import { useAdherenceStore } from "@/stores/adherenceStore";
import { useDemoStore } from "@/stores/demoStore";
import { useMedsStore } from "@/stores/medsStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { remindersDue } from "../lib/schedule";
import { useNow } from "../lib/useNow";

/**
 * Fires dose reminders while the app is open: a system notification when
 * permission is granted, and an in-app toast with a "Taken" action either way.
 * Browsers do not allow web pages to schedule notifications once closed.
 */
export function ReminderRunner() {
  const hydrated = useUIStore((s) => s.hydrated);
  const enabled = useSettingsStore((s) => s.remindersEnabled);
  // No reminders for the sample list while the demo sandbox is open.
  const demo = useDemoStore((s) => s.active);
  const meds = useMedsStore((s) => s.meds);
  const records = useAdherenceStore((s) => s.records);
  const loaded = useAdherenceStore((s) => s.loaded);
  const now = useNow();
  const notified = useRef(new Set<string>());

  useEffect(() => {
    if (hydrated && !loaded) void useAdherenceStore.getState().load();
  }, [hydrated, loaded]);

  useEffect(() => {
    if (!hydrated || !enabled || demo || !now) return;
    const recorded = new Set(records.map((r) => r.id));
    // Includes yesterday's late slots, so a 23:58 dose still reminds just after midnight.
    const due = remindersDue(meds, now, (id) => recorded.has(id) || notified.current.has(id));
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
  }, [hydrated, enabled, demo, now, meds, records]);

  return null;
}
