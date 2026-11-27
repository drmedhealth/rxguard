"use client";

import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { Skeleton } from "@/components/ui/Feedback";
import type { Medication, ReportFinding } from "@/domain/schemas";
import { useSceneSettings } from "@/lib/three/useSceneSettings";
import { useUIStore } from "@/stores/uiStore";
import dynamic from "next/dynamic";
import { type RefObject, useMemo, useRef } from "react";
import { buildGraph } from "../lib/graphLayout";
import { countBySeverity, SEVERITY_LABEL } from "../lib/severity";
import { SEVERITIES } from "@/domain/schemas";
import { plural } from "@/lib/utils";

const InteractionGraphScene = dynamic(() => import("./InteractionGraphScene"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-2xl" />,
});

const LEGEND_SWATCH = { major: "bg-major", moderate: "bg-moderate", minor: "bg-minor" } as const;

export function InteractionGraph({
  meds,
  findings,
}: {
  meds: Medication[];
  findings: ReportFinding[];
}) {
  const settings = useSceneSettings();
  const overlayRef = useRef<HTMLDivElement>(null);
  const selected = useUIStore((s) => s.selectedPair);
  const setSelected = useUIStore((s) => s.setSelectedPair);
  const { nodes, edges } = useMemo(() => buildGraph(meds, findings), [meds, findings]);
  const counts = countBySeverity(findings.map((f) => f.severity));
  const summary = `Interaction network of ${plural(meds.length, "medication")} with ${plural(findings.length, "interaction")}: ${SEVERITIES.map(
    (s) => `${counts[s]} ${s}`,
  ).join(", ")}. The list below contains the same information.`;

  const onSelect = (key: string | null) => {
    setSelected(key);
    if (key)
      document
        .getElementById(`finding-${key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <figure className="border-line bg-surface-2/40 relative overflow-hidden rounded-2xl border">
      <div className="relative h-80 sm:h-96" role="img" aria-label={summary}>
        {settings.quality === "off" ? (
          <p className="text-muted grid h-full place-items-center px-6 text-center text-sm">
            3D graph is turned off in Settings. All findings are listed below.
          </p>
        ) : (
          <ErrorBoundary
            area="Interaction graph"
            fallback={() => (
              <p className="text-muted grid h-full place-items-center px-6 text-center text-sm">
                The 3D graph could not start on this device (WebGL unavailable). All findings are
                listed below.
              </p>
            )}
          >
            <InteractionGraphScene
              nodes={nodes}
              edges={edges}
              selected={selected}
              onSelect={onSelect}
              settings={settings}
              portal={overlayRef as RefObject<HTMLElement>}
            />
          </ErrorBoundary>
        )}
        <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
      </div>
      <figcaption className="border-line text-muted flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-xs">
        {SEVERITIES.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-4 rounded-full ${LEGEND_SWATCH[s]}`} />
            {SEVERITY_LABEL[s]} ({counts[s]})
          </span>
        ))}
        <span className="ml-auto hidden sm:inline">
          Drag to rotate · hover or click an edge
          {meds.length > 8 ? " · hover a node to see its name" : ""}
        </span>
      </figcaption>
    </figure>
  );
}
