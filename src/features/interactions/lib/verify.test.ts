import type { InteractionFinding } from "@/domain/schemas";
import { describe, expect, it } from "vitest";
import { pairKey } from "./pairs";
import { quoteAppearsIn, type RefIndex, resolveFindings, resolveMedRefs } from "./verify";

const index: RefIndex = {
  toId: new Map([
    ["m1", "warfarin"],
    ["m2", "aspirin"],
    ["m3", "statin"],
  ]),
  grounding: new Map([
    [
      "warfarin",
      {
        text: "",
        excerpts: { drug_interactions: "Concomitant use of drugs that increase bleeding risk." },
      },
    ],
    ["aspirin", { text: "", excerpts: {} }],
  ]),
};

const finding = (overrides: Partial<InteractionFinding> = {}): InteractionFinding => ({
  medAId: "m1",
  medBId: "m2",
  severity: "major",
  title: "Bleeding",
  mechanism: "x",
  management: "y",
  confidence: "high",
  evidence: [
    { medId: "m1", section: "drug_interactions", quote: "drugs that increase bleeding risk" },
  ],
  ...overrides,
});

describe("quoteAppearsIn", () => {
  it("ignores case, punctuation and quote marks", () => {
    expect(
      quoteAppearsIn(
        "“Drugs that INCREASE bleeding-risk”",
        "Use of drugs that increase bleeding risk.",
      ),
    ).toBe(true);
  });
  it("rejects invented or very short quotes", () => {
    expect(
      quoteAppearsIn("causes spontaneous levitation", "Use of drugs that increase bleeding risk."),
    ).toBe(false);
    expect(quoteAppearsIn("risk", "risk")).toBe(false);
  });
  it("rejects a quote whose opening is real but whose remainder is invented", () => {
    const label =
      "Concomitant use of drugs that increase bleeding risk, such as antiplatelet agents, requires monitoring.";
    expect(
      quoteAppearsIn(
        "Concomitant use of drugs that increase bleeding risk is absolutely safe at any dose",
        label,
      ),
    ).toBe(false);
  });
  it("accepts elided quotes only when every segment appears in order", () => {
    const label =
      "Concomitant use of drugs that increase bleeding risk, such as antiplatelet agents, requires monitoring.";
    expect(quoteAppearsIn("Concomitant use of drugs … requires monitoring", label)).toBe(true);
    expect(quoteAppearsIn("Concomitant use of drugs... requires monitoring", label)).toBe(true);
    expect(quoteAppearsIn("requires monitoring … Concomitant use of drugs", label)).toBe(false);
    expect(quoteAppearsIn("Concomitant use of drugs … is never needed", label)).toBe(false);
  });
});

describe("resolveFindings", () => {
  const allowed = new Set([pairKey("warfarin", "aspirin"), pairKey("warfarin", "statin")]);

  it("maps refs to ids and verifies quotes against the sent excerpt", () => {
    const [resolved] = resolveFindings([finding()], index, allowed);
    expect(resolved?.medAId).toBe("warfarin");
    expect(resolved?.pairKey).toBe(pairKey("warfarin", "aspirin"));
    expect(resolved?.evidence[0]?.verified).toBe(true);
  });

  it("marks citations to sections that were not sent as unverified", () => {
    const [resolved] = resolveFindings(
      [
        finding({
          evidence: [
            { medId: "m2", section: "warnings", quote: "drugs that increase bleeding risk" },
          ],
        }),
      ],
      index,
      allowed,
    );
    expect(resolved?.evidence[0]?.verified).toBe(false);
  });

  it("drops unknown refs, self pairs and pairs that were not requested", () => {
    const out = resolveFindings(
      [
        finding({ medBId: "m9" }),
        finding({ medBId: "m1" }),
        finding({ medAId: "m2", medBId: "m3" }),
      ],
      index,
      allowed,
    );
    expect(out).toEqual([]);
  });

  it("keeps the most severe duplicate and sorts by severity", () => {
    const out = resolveFindings(
      [
        finding({ medAId: "m1", medBId: "m3", severity: "minor" }),
        finding({ severity: "moderate" }),
        finding({ medAId: "m2", medBId: "m1", severity: "major" }),
      ],
      index,
      allowed,
    );
    expect(out.map((f) => f.severity)).toEqual(["major", "minor"]);
  });
});

describe("resolveMedRefs", () => {
  it("maps refs and drops unknown medications", () => {
    const out = resolveMedRefs(
      [
        {
          medId: "m1",
          kind: "food",
          agent: "kale",
          severity: "moderate",
          note: "",
          section: "general_knowledge",
        },
        {
          medId: "m7",
          kind: "alcohol",
          agent: "beer",
          severity: "major",
          note: "",
          section: "warnings",
        },
      ],
      index,
    );
    expect(out).toHaveLength(1);
    expect(out[0]?.medId).toBe("warfarin");
  });
});
