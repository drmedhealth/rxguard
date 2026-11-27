import { EMPTY_PROFILE, type InteractionLLMOutput, type ContextLLMOutput } from "@/domain/schemas";
import type { LLMProvider } from "@/lib/ai";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it, vi } from "vitest";
import { analyzeInteractions, isReportStale } from "./analyze";
import type { DrugLabel } from "./openfda";

const warfarin = makeMed({ id: "w", name: "Warfarin", ingredients: ["warfarin"] });
const aspirin = makeMed({ id: "a", name: "Aspirin", ingredients: ["aspirin"] });

const labels: Record<string, DrugLabel> = {
  warfarin: {
    title: "warfarin sodium",
    setId: "set-w",
    effectiveTime: "20250101",
    sections: {
      drug_interactions: "Concomitant use of drugs that increase bleeding risk. Aspirin is one.",
    },
  },
};

function fakeProvider(interactions: InteractionLLMOutput, context: ContextLLMOutput) {
  const generateJSON = vi.fn(
    async (
      _schema: unknown,
      _messages: unknown,
      _images: unknown,
      options?: { schemaName?: string },
    ) => (options?.schemaName === "interaction_findings" ? interactions : context),
  );
  const provider = {
    id: "anthropic",
    model: "test-model",
    generateJSON,
    streamText: vi.fn(),
  } as unknown as LLMProvider;
  return { provider, generateJSON };
}

describe("analyzeInteractions", () => {
  it("grounds the prompt in labels and returns a verified, resolved report", async () => {
    const { provider, generateJSON } = fakeProvider(
      {
        summary: "Bleeding risk.",
        findings: [
          {
            medAId: "m1",
            medBId: "m2",
            severity: "major",
            title: "Bleeding",
            mechanism: "Additive",
            management: "Ask your doctor",
            confidence: "high",
            evidence: [
              {
                medId: "m1",
                section: "drug_interactions",
                quote: "drugs that increase bleeding risk",
              },
            ],
          },
        ],
      },
      {
        lifestyle: [
          {
            medId: "m1",
            kind: "food",
            agent: "Leafy greens",
            severity: "moderate",
            note: "Keep steady",
            section: "general_knowledge",
          },
        ],
        conditionAlerts: [],
      },
    );
    const stages: string[] = [];
    const report = await analyzeInteractions(provider, [warfarin, aspirin], EMPTY_PROFILE, {
      labelFetcher: async (name) => labels[name] ?? null,
      onStage: (s) => stages.push(s),
    });

    expect(stages).toEqual(["labels", "analyzing", "done"]);
    expect(generateJSON).toHaveBeenCalledTimes(2);
    const interactionPrompt = JSON.stringify(generateJSON.mock.calls[0]?.[1]);
    expect(interactionPrompt).toContain("drugs that increase bleeding risk");
    expect(interactionPrompt).toContain("m1 + m2");

    expect(report.pairsChecked).toBe(1);
    expect(report.findings[0]?.medAId).toBe("w");
    expect(report.findings[0]?.evidence[0]?.verified).toBe(true);
    expect(report.lifestyle[0]?.medId).toBe("w");
    expect(report.sources).toEqual([
      {
        medId: "w",
        title: "warfarin sodium",
        setId: "set-w",
        effectiveTime: "20250101",
        sections: ["drug_interactions"],
      },
    ]);
  });

  it("skips the pairwise call for a single medication", async () => {
    const { provider, generateJSON } = fakeProvider(
      { summary: "", findings: [] },
      { lifestyle: [], conditionAlerts: [] },
    );
    const report = await analyzeInteractions(provider, [warfarin], EMPTY_PROFILE, {
      labelFetcher: async () => null,
    });
    expect(generateJSON).toHaveBeenCalledTimes(1);
    expect(report.pairsChecked).toBe(0);
  });

  it("keeps going when a label lookup fails", async () => {
    const { provider } = fakeProvider(
      { summary: "", findings: [] },
      { lifestyle: [], conditionAlerts: [] },
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const report = await analyzeInteractions(provider, [warfarin, aspirin], EMPTY_PROFILE, {
      labelFetcher: async () => {
        throw new Error("openFDA down");
      },
    });
    expect(report.sources).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });
});

describe("isReportStale", () => {
  it("detects added or removed medications", () => {
    const base = { medIds: ["w", "a"] } as Parameters<typeof isReportStale>[0];
    expect(isReportStale(base, [warfarin, aspirin])).toBe(false);
    expect(isReportStale(base, [warfarin])).toBe(true);
    expect(isReportStale(base, [warfarin, makeMed({ id: "x" })])).toBe(true);
  });
});
