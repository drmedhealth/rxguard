"use client";

import { Badge } from "@/components/ui/Badge";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { type TabItem, Tabs } from "@/components/ui/Tabs";
import { InteractionsPanel } from "@/features/interactions/components/InteractionsPanel";
import { maxSeverity } from "@/features/interactions/lib/severity";
import { MedsPanel } from "@/features/meds/components/MedsPanel";
import { ProfilePanel } from "@/features/profile/components/ProfilePanel";
import { SchedulePanel } from "@/features/schedule/components/SchedulePanel";
import { CostTips } from "@/features/tips/components/CostTips";
import { WalletCard } from "@/features/wallet-card/components/WalletCard";
import { DemoBanner } from "@/features/demo/components/DemoBanner";
import { FirstRunGuide } from "@/features/settings/components/FirstRunGuide";
import { useCurrentReport } from "@/features/interactions/lib/useCurrentReport";
import { useMedsStore } from "@/stores/medsStore";
import { TAB_LABEL, TABS, type TabId, useUIStore } from "@/stores/uiStore";
import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";

const PANELS: Record<TabId, () => ReactNode> = {
  meds: () => <MedsPanel />,
  interactions: () => <InteractionsPanel />,
  schedule: () => <SchedulePanel />,
  profile: () => <ProfilePanel />,
  card: () => (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <WalletCard />
      <CostTips />
    </div>
  ),
};

/** The tabbed app area below the hero. */
export function Workspace() {
  const tab = useUIStore((s) => s.tab);
  const setTab = useUIStore((s) => s.setTab);
  const hydrated = useUIStore((s) => s.hydrated);
  const count = useMedsStore((s) => s.meds.length);
  // Only current, matched findings count; stale results are never badged.
  const { findings, duplicates } = useCurrentReport();
  const severities = [...findings, ...duplicates].map((f) => f.severity);
  const worst = maxSeverity(severities);

  const items: TabItem<TabId>[] = TABS.map((id) => ({
    id,
    label: TAB_LABEL[id],
    badge:
      hydrated && id === "meds" && count > 0 ? (
        <Badge className="py-0">{count}</Badge>
      ) : hydrated && id === "interactions" && worst ? (
        <Badge tone={tab === id ? "neutral" : worst} className="py-0">
          {severities.length}
        </Badge>
      ) : undefined,
  }));

  return (
    <section
      id="workspace"
      aria-label="RxGuard workspace"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 sm:px-6"
    >
      <DemoBanner />
      <FirstRunGuide />
      <div className="print:hidden">
        <Tabs
          items={items}
          value={tab}
          onChange={setTab}
          label="Workspace sections"
          idPrefix="ws"
        />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          id={`ws-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`ws-tab-${tab}`}
          tabIndex={0}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="mt-6 min-h-[60vh] rounded-2xl focus-visible:outline-offset-4"
        >
          <ErrorBoundary area={TAB_LABEL[tab]}>{PANELS[tab]()}</ErrorBoundary>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
