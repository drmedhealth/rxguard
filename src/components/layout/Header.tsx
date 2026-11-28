"use client";

import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { PROVIDERS } from "@/lib/ai/providers";
import { REPO_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import { isProviderReady, useSettingsStore } from "@/stores/settingsStore";
import { navigateToTab, TAB_LABEL, type TabId, useUIStore } from "@/stores/uiStore";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const NAV: TabId[] = ["meds", "interactions", "schedule", "card"];

const PAGE_LINKS = [
  { href: "/support", label: "Support" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

const navItem =
  "text-muted hover:bg-surface-2 hover:text-fg rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors";

export function Header() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const hydrated = useUIStore((s) => s.hydrated);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const setPaletteOpen = useUIStore((s) => s.setPaletteOpen);
  const provider = useSettingsStore((s) => s.provider);
  const ready = useSettingsStore(isProviderReady);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);

  // Close the mobile menu on Escape and return focus to its button.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const tabLink = (tab: TabId, className: string) =>
    onHome ? (
      <button
        type="button"
        onClick={() => {
          setMenuOpen(false);
          navigateToTab(tab);
        }}
        className={className}
      >
        {TAB_LABEL[tab]}
      </button>
    ) : (
      <Link
        href="/#workspace"
        onClick={() => {
          setMenuOpen(false);
          useUIStore.getState().setTab(tab);
        }}
        className={className}
      >
        {TAB_LABEL[tab]}
      </Link>
    );

  return (
    <header className="border-line bg-surface sticky top-0 z-40 border-b backdrop-blur-xl print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link
          href={onHome ? "#top" : "/"}
          className="flex items-center gap-2 rounded-lg font-semibold tracking-tight"
        >
          <span className="bg-accent text-accent-fg grid h-8 w-8 place-items-center rounded-xl">
            <Icon name="shield" size={18} />
          </span>
          <span className="text-fg max-[359px]:sr-only">RxGuard</span>
        </Link>

        <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((tab) => (
            <span key={tab}>{tabLink(tab, navItem)}</span>
          ))}
          <Link href="/support" className={navItem}>
            Support
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="border-line-strong text-fg hover:border-accent hover:text-accent hidden h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium whitespace-nowrap transition-colors sm:inline-flex lg:hidden xl:inline-flex"
          >
            <Icon name="star" size={15} />
            <span>Star on GitHub</span>
          </a>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="border-line-strong text-muted hover:text-fg hidden h-9 items-center gap-2 rounded-xl border px-3 text-sm transition-colors xl:inline-flex"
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
            aria-label={`Settings (${PROVIDERS[provider].label}, ${ready ? "connected" : "no key"})`}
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
          <Button
            ref={menuButton}
            variant="secondary"
            size="sm"
            icon={menuOpen ? "x" : "menu"}
            className="h-9 lg:hidden"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((v) => !v)}
          />
        </div>
      </div>
      {menuOpen ? (
        <nav
          id={menuId}
          aria-label="Mobile"
          className="border-line bg-surface-solid border-t px-4 py-3 lg:hidden"
        >
          <ul className="grid gap-1">
            {NAV.map((tab) => (
              <li key={tab}>{tabLink(tab, cn(navItem, "block w-full text-left"))}</li>
            ))}
            {PAGE_LINKS.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  className={cn(navItem, "block")}
                  onClick={() => setMenuOpen(false)}
                >
                  {page.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={REPO_URL} target="_blank" rel="noreferrer" className={cn(navItem, "block")}>
                <span aria-hidden="true">⭐ </span>Star on GitHub
              </a>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
