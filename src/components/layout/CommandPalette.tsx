"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import { exitDemo, startDemo } from "@/features/demo/lib/sandbox";
import { useDemoStore } from "@/stores/demoStore";
import { runAnalysis } from "@/features/interactions/lib/runAnalysis";
import { notifyRunResult } from "@/features/interactions/lib/notify";
import { Command } from "cmdk";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { navigateToTab, TAB_LABEL, TABS, useUIStore } from "@/stores/uiStore";

interface Action {
  id: string;
  label: string;
  icon: IconName;
  group: "Navigate" | "Actions" | "Appearance";
  shortcut?: string;
  run: () => void;
}

/** Ctrl/Cmd+K command palette (cmdk) for keyboard-first navigation. */
export function CommandPalette() {
  const open = useUIStore((s) => s.paletteOpen);
  const setOpen = useUIStore((s) => s.setPaletteOpen);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const { setTheme } = useTheme();
  const demoActive = useDemoStore((s) => s.active);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const actions: Action[] = [
    ...TABS.map((tab): Action => ({
      id: `nav-${tab}`,
      label: `Go to ${TAB_LABEL[tab]}`,
      icon:
        tab === "meds"
          ? "pill"
          : tab === "interactions"
            ? "network"
            : tab === "schedule"
              ? "clock"
              : tab === "profile"
                ? "user"
                : "card",
      group: "Navigate",
      run: () => navigateToTab(tab),
    })),
    {
      id: "add-med",
      label: "Add a medication",
      icon: "plus",
      group: "Actions",
      shortcut: "/",
      run: () => {
        navigateToTab("meds");
        requestAnimationFrame(() => document.getElementById("med-search")?.focus());
      },
    },
    {
      id: "check",
      label: "Check interactions",
      icon: "shield",
      group: "Actions",
      run: () => {
        navigateToTab("interactions");
        void runAnalysis().then(notifyRunResult);
      },
    },
    demoActive
      ? {
          id: "demo",
          label: "Exit demo mode",
          icon: "x",
          group: "Actions",
          run: () => void exitDemo().then(() => toast.success("Demo closed")),
        }
      : {
          id: "demo",
          label: "Try the demo (sandbox, your data is untouched)",
          icon: "sparkles",
          group: "Actions",
          run: startDemo,
        },
    {
      id: "print",
      label: "Print wallet card",
      icon: "printer",
      group: "Actions",
      run: () => {
        navigateToTab("card");
        setTimeout(() => window.print(), 300);
      },
    },
    {
      id: "settings",
      label: "Settings",
      icon: "settings",
      group: "Actions",
      run: () => setSettingsOpen(true),
    },
    {
      id: "theme-light",
      label: "Light theme",
      icon: "sun",
      group: "Appearance",
      run: () => setTheme("light"),
    },
    {
      id: "theme-dark",
      label: "Dark theme",
      icon: "moon",
      group: "Appearance",
      run: () => setTheme("dark"),
    },
    {
      id: "theme-system",
      label: "System theme",
      icon: "monitor",
      group: "Appearance",
      run: () => setTheme("system"),
    },
  ];

  const groups = ["Navigate", "Actions", "Appearance"] as const;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === dialogRef.current) setOpen(false);
      }}
      className="bg-surface-solid text-fg border-line mx-auto mt-[12vh] w-[min(36rem,calc(100%-2rem))] rounded-2xl border p-0 shadow-2xl"
    >
      {open ? (
        <Command label="Command palette" loop>
          <div className="border-line flex items-center gap-2 border-b px-4">
            <Icon name="search" className="text-muted" />
            <Command.Input
              autoFocus
              placeholder="Type a command or search…"
              className="placeholder:text-muted h-12 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="text-muted px-3 py-6 text-center text-sm">
              No matching commands.
            </Command.Empty>
            {groups.map((group) => (
              <Command.Group
                key={group}
                heading={group}
                className="[&_[cmdk-group-heading]]:text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold"
              >
                {actions
                  .filter((a) => a.group === group)
                  .map((action) => (
                    <Command.Item
                      key={action.id}
                      value={action.label}
                      onSelect={() => {
                        setOpen(false);
                        action.run();
                      }}
                      className="data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg text-muted flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm"
                    >
                      <Icon name={action.icon} />
                      <span className="flex-1">{action.label}</span>
                      {action.shortcut ? (
                        <span className="text-muted font-mono text-xs">{action.shortcut}</span>
                      ) : null}
                    </Command.Item>
                  ))}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
      ) : null}
    </dialog>
  );
}
