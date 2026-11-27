"use client";

import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { PROVIDERS } from "@/lib/ai/providers";
import { cn } from "@/lib/utils";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, TAB_LABEL, type TabId, useUIStore } from "@/stores/uiStore";
import { ThemeToggle } from "./ThemeToggle";

const NAV: TabId[] = ["meds", "interactions", "schedule", "card"];

export function Header() {
  const hydrated = useUIStore((s) => s.hydrated);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen);
  const provider = useSettingsStore((s) => s.provider);
  const ready = useSettingsStore(isProviderReady);

  return (
    <header className="border-line bg-surface sticky top-0 z-40 border-b backdrop-blur-xl print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2 rounded-lg font-semibold tracking-tight">
          <span className="bg-accent text-accent-fg grid h-8 w-8 place-items-center rounded-xl">
            <Icon name="shield" size={18} />
          </span>
          <span className="text-fg">RxGuard</span>
        </a>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => navigateToTab(tab)}
              className="text-muted hover:bg-surface-2 hover:text-fg rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
            >
              {TAB_LABEL[tab]}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="border-line-strong text-muted hover:text-fg hidden h-9 items-center gap-2 rounded-xl border px-3 text-sm transition-colors sm:inline-flex"
            aria-keyshortcuts="Control+K Meta+K"
          >
            <Icon name="search" size={15} />
            <span>Commands</span>
            <Kbd>Ctrl K</Kbd>
          </button>
          <ThemeToggle />
          <Button
            variant="secondary"
            size="sm"
            icon="settings"
            onClick={() => setSettingsOpen(true)}
            aria-label={`AI settings (${PROVIDERS[provider].label}, ${ready ? "connected" : "no key"})`}
            className="h-9"
          >
            <span className="hidden lg:inline">{PROVIDERS[provider].label}</span>
            <span
              aria-hidden="true"
              className={cn(
                "h-2 w-2 rounded-full",
                !hydrated ? "bg-line-strong" : ready ? "bg-minor" : "bg-moderate",
              )}
            />
          </Button>
        </div>
      </div>
    </header>
  );
}
