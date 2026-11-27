import type { Medication, ReportFinding, Severity } from "@/domain/schemas";

export type Vec3 = [number, number, number];

export interface GraphNode {
  id: string;
  label: string;
  position: Vec3;
  /** Most severe finding touching this node, or null. */
  worst: Severity | null;
}

export interface GraphEdge {
  key: string;
  from: Vec3;
  to: Vec3;
  severity: Severity;
  title: string;
}

/**
 * Pure, deterministic layout: up to six nodes sit on a tilted ring; larger
 * lists use a Fibonacci sphere so nodes stay evenly spaced in 3D.
 */
export function layoutPositions(count: number, radius = 2.4): Vec3[] {
  if (count <= 0) return [];
  if (count === 1) return [[0, 0, 0]];
  if (count <= 6) {
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.75;
      return [round(x), round(y), round(Math.sin(angle * 2) * 0.4)];
    });
  }
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    return [
      round(Math.cos(theta) * r * radius),
      round(y * radius * 0.8),
      round(Math.sin(theta) * r * radius),
    ];
  });
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const RANK: Record<Severity, number> = { major: 3, moderate: 2, minor: 1 };

export function buildGraph(
  meds: readonly Medication[],
  findings: readonly ReportFinding[],
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const positions = layoutPositions(meds.length);
  const nodes: GraphNode[] = meds.map((med, i) => ({
    id: med.id,
    label: med.name,
    position: positions[i] ?? [0, 0, 0],
    worst: null,
  }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: GraphEdge[] = [];
  for (const finding of findings) {
    const a = byId.get(finding.medAId);
    const b = byId.get(finding.medBId);
    if (!a || !b) continue;
    for (const node of [a, b]) {
      if (!node.worst || RANK[finding.severity] > RANK[node.worst]) node.worst = finding.severity;
    }
    edges.push({
      key: finding.pairKey,
      from: a.position,
      to: b.position,
      severity: finding.severity,
      title: finding.title,
    });
  }
  return { nodes, edges };
}
