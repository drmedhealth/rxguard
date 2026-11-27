import type { ReportFinding } from "@/domain/schemas";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { buildGraph, layoutPositions } from "./graphLayout";
import { pairKey } from "./pairs";

describe("layoutPositions", () => {
  it("returns one position per node, deterministically", () => {
    for (const n of [0, 1, 3, 6, 7, 12]) {
      expect(layoutPositions(n)).toHaveLength(n);
      expect(layoutPositions(n)).toEqual(layoutPositions(n));
    }
  });

  it("keeps nodes apart", () => {
    const pts = layoutPositions(8);
    for (let i = 0; i < pts.length; i += 1) {
      for (let j = i + 1; j < pts.length; j += 1) {
        const [a, b] = [pts[i], pts[j]];
        if (!a || !b) continue;
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(0.5);
      }
    }
  });
});

describe("buildGraph", () => {
  it("creates edges for findings and marks the worst severity per node", () => {
    const meds = [makeMed({ id: "a" }), makeMed({ id: "b" }), makeMed({ id: "c" })];
    const finding = (a: string, b: string, severity: ReportFinding["severity"]): ReportFinding => ({
      medAId: a,
      medBId: b,
      pairKey: pairKey(a, b),
      severity,
      title: "t",
      mechanism: "",
      management: "",
      confidence: "high",
      evidence: [],
    });
    const { nodes, edges } = buildGraph(meds, [
      finding("a", "b", "minor"),
      finding("a", "c", "major"),
      finding("a", "zz", "major"),
    ]);
    expect(edges).toHaveLength(2);
    expect(nodes.find((n) => n.id === "a")?.worst).toBe("major");
    expect(nodes.find((n) => n.id === "b")?.worst).toBe("minor");
  });
});
