import { type Severity, SEVERITIES } from "@/domain/schemas";

export const SEVERITY_RANK: Record<Severity, number> = { major: 3, moderate: 2, minor: 1 };

export const SEVERITY_LABEL: Record<Severity, string> = {
  major: "Major",
  moderate: "Moderate",
  minor: "Minor",
};

export const SEVERITY_DESCRIPTION: Record<Severity, string> = {
  major:
    "Potentially serious. Discuss with your pharmacist or doctor soon; do not stop any medicine on your own.",
  moderate: "May need monitoring, a dose change or spacing doses apart. Ask your pharmacist.",
  minor: "Usually low clinical significance. Mention it at your next pharmacy visit.",
};

/** Theme-aware CSS variable for each severity (defined in globals.css). */
export const SEVERITY_COLOR_VAR: Record<Severity, string> = {
  major: "var(--sev-major)",
  moderate: "var(--sev-moderate)",
  minor: "var(--sev-minor)",
};

const SYNONYMS: Record<string, Severity> = {
  major: "major",
  severe: "major",
  serious: "major",
  high: "major",
  contraindicated: "major",
  critical: "major",
  moderate: "moderate",
  medium: "moderate",
  significant: "moderate",
  minor: "minor",
  mild: "minor",
  low: "minor",
  minimal: "minor",
};

/** Maps free-form severity words to our scale; unknown values become null. */
export function normalizeSeverity(value: string): Severity | null {
  const word =
    value
      .trim()
      .toLowerCase()
      .split(/[\s/_-]+/)[0] ?? "";
  return SYNONYMS[word] ?? null;
}

export function compareSeverity(a: Severity, b: Severity): number {
  return SEVERITY_RANK[b] - SEVERITY_RANK[a];
}

/** Highest severity in a list, or null when empty. */
export function maxSeverity(severities: readonly Severity[]): Severity | null {
  let best: Severity | null = null;
  for (const s of severities) if (!best || SEVERITY_RANK[s] > SEVERITY_RANK[best]) best = s;
  return best;
}

export function countBySeverity(severities: readonly Severity[]): Record<Severity, number> {
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
  for (const s of severities) counts[s] += 1;
  return counts;
}

/** Sorts items most-severe first (stable). */
export function sortBySeverity<T extends { severity: Severity }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareSeverity(a.severity, b.severity));
}
