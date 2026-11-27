"use client";

import { ConfirmHost } from "@/components/ui/ConfirmDialog";
import { ReminderRunner } from "@/features/schedule/components/ReminderRunner";
import { SettingsDrawer } from "@/features/settings/components/SettingsDrawer";
import { MotionConfig } from "framer-motion";
import { ThemeProvider, useTheme } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { CommandPalette } from "./CommandPalette";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { ServiceWorker } from "./ServiceWorker";
import { StoreHydrator } from "./StoreHydrator";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "light" ? "light" : "dark"}
      position="bottom-right"
      closeButton
      toastOptions={{ className: "!rounded-xl !border-line !font-sans" }}
    />
  );
}

/** Client-side providers and app-wide singletons (drawer, palette, reminders). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user">
        <StoreHydrator />
        <KeyboardShortcuts />
        {children}
        <SettingsDrawer />
        <CommandPalette />
        <ReminderRunner />
        <ConfirmHost />
        <ServiceWorker />
        <ThemedToaster />
      </MotionConfig>
    </ThemeProvider>
  );
}
