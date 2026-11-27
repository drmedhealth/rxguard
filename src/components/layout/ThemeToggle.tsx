"use client";

import { Segmented } from "@/components/ui/Segmented";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

type ThemeChoice = "light" | "dark" | "system";

const subscribe = () => () => {};

/** Light / dark / system switch. Persisted by next-themes in localStorage. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known on the client; render a neutral value until then.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const value: ThemeChoice = mounted && (theme === "light" || theme === "dark") ? theme : "system";

  return (
    <Segmented<ThemeChoice>
      label="Colour theme"
      iconOnly
      size="sm"
      value={value}
      onChange={setTheme}
      options={[
        { value: "light", label: "Light theme", icon: "sun" },
        { value: "dark", label: "Dark theme", icon: "moon" },
        { value: "system", label: "Match system theme", icon: "monitor" },
      ]}
    />
  );
}
