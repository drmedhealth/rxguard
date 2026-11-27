import type { Severity } from "@/domain/schemas";

/**
 * Solid colours for WebGL scenes, mirroring the CSS tokens in globals.css
 * (WebGL materials cannot read CSS variables).
 */
export interface ScenePalette {
  background: string;
  accent: string;
  accentAlt: string;
  capsuleShell: string;
  node: string;
  nodeHover: string;
  label: string;
  edgeIdle: string;
  severity: Record<Severity, string>;
  ambient: number;
  key: number;
  /** Bloom reads poorly on light backgrounds, so it is reduced there. */
  bloom: number;
}

export const SCENE_PALETTE: Record<"light" | "dark", ScenePalette> = {
  light: {
    background: "#f2f5f3",
    accent: "#059669",
    accentAlt: "#d97706",
    capsuleShell: "#ffffff",
    node: "#0f766e",
    nodeHover: "#047857",
    label: "#0b1d16",
    edgeIdle: "#94a39c",
    severity: { major: "#e11d48", moderate: "#d97706", minor: "#16a34a" },
    ambient: 0.9,
    key: 2.2,
    bloom: 0.15,
  },
  dark: {
    background: "#060d0a",
    accent: "#34d399",
    accentAlt: "#fbbf24",
    capsuleShell: "#e5f1eb",
    node: "#34d399",
    nodeHover: "#6ee7b7",
    label: "#e5f1eb",
    edgeIdle: "#3b4f46",
    severity: { major: "#fb7185", moderate: "#fbbf24", minor: "#4ade80" },
    ambient: 0.35,
    key: 2.6,
    bloom: 0.9,
  },
};
