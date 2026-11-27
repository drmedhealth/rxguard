"use client";

import { SCENE_PALETTE, type ScenePalette } from "@/lib/theme/palette";
import { useSettingsStore } from "@/stores/settingsStore";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import { useCallback, useState } from "react";

export type EffectiveQuality = "high" | "low" | "off";

export interface SceneSettings {
  palette: ScenePalette;
  isDark: boolean;
  quality: EffectiveQuality;
  reducedMotion: boolean;
  dpr: [number, number];
  /** Pass to drei's <PerformanceMonitor onDecline>: auto mode drops to "low". */
  onDecline: () => void;
}

/**
 * Resolves the user's 3D quality setting, the theme and reduced-motion
 * preference into concrete render settings for a canvas.
 */
export function useSceneSettings(): SceneSettings {
  const { resolvedTheme } = useTheme();
  const setting = useSettingsStore((s) => s.quality);
  const reducedMotion = useReducedMotion() ?? false;
  const [degraded, setDegraded] = useState(false);
  const isDark = resolvedTheme !== "light";

  const quality: EffectiveQuality =
    setting === "off"
      ? "off"
      : setting === "low" || (setting === "auto" && degraded)
        ? "low"
        : "high";

  const onDecline = useCallback(() => {
    if (setting === "auto") setDegraded(true);
  }, [setting]);

  return {
    palette: SCENE_PALETTE[isDark ? "dark" : "light"],
    isDark,
    quality,
    reducedMotion,
    dpr: quality === "high" ? [1, 1.75] : [1, 1],
    onDecline,
  };
}
