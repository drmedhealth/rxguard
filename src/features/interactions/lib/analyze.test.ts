import { EMPTY_PROFILE, type InteractionLLMOutput, type ContextLLMOutput } from "@/domain/schemas";
import type { LLMProvider } from "@/lib/ai";
import { makeMed } from "@/test/fixtures";
import { describe, expect, it, vi } from "vitest";
import { analyzeInteractions, isReportStale, reportInputKey } from "./analyze";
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
    // A failed lookup is recorded so the UI can warn instead of implying full grounding.
    expect(report.labelErrors).toEqual(["w", "a"]);
    expect(warn).toHaveBeenCalled();
  });

  it("does not record a label error when openFDA simply has no label", async () => {
    const { provider } = fakeProvider(
      { summary: "", findings: [] },
      { lifestyle: [], conditionAlerts: [] },
    );
    const report = await analyzeInteractions(provider, [warfarin, aspirin], EMPTY_PROFILE, {
      labelFetcher: async () => null,
    });
    expect(report.labelErrors).toEqual([]);
    expect(report.sources).toEqual([]);
  });

  it("counts model findings that reference unknown medications", async () => {
    const finding = {
      severity: "major" as const,
      title: "x",
      mechanism: "x",
      management: "x",
      confidence: "high" as const,
      evidence: [],
    };
    const { provider } = fakeProvider(
      {
        summary: "",
        findings: [
          { ...finding, medAId: "Warfarin", medBId: "Aspirin" },
          { ...finding, medAId: "m1", medBId: "m2" },
        ],
      },
      { lifestyle: [], conditionAlerts: [] },
    );
    const report = await analyzeInteractions(provider, [warfarin, aspirin], EMPTY_PROFILE, {
      labelFetcher: async () => null,
    });
    expect(report.findings).toHaveLength(1);
    expect(report.unresolvedFindings).toBe(1);
  });
});

describe("isReportStale", () => {
  it("detects added or removed medications", () => {
    const base = { medIds: ["w", "a"] } as Parameters<typeof isReportStale>[0];
    expect(isReportStale(base, [warfarin, aspirin])).toBe(false);
    expect(isReportStale(base, [warfarin])).toBe(true);
    expect(isReportStale(base, [warfarin, makeMed({ id: "x" })])).toBe(true);
  });

  it("detects an edited medication or a changed profile", () => {
    const base = {
      medIds: ["w", "a"],
      inputKey: reportInputKey([warfarin, aspirin], EMPTY_PROFILE),
    } as Parameters<typeof isReportStale>[0];
    expect(isReportStale(base, [aspirin, warfarin], EMPTY_PROFILE)).toBe(false);
    const edited = { ...aspirin, name: "Ibuprofen", ingredients: ["ibuprofen"] };
    expect(isReportStale(base, [warfarin, edited], EMPTY_PROFILE)).toBe(true);
    expect(isReportStale(base, [warfarin, { ...aspirin, strength: "325 mg" }], EMPTY_PROFILE)).toBe(
      true,
    );
    expect(
      isReportStale(base, [warfarin, aspirin], { ...EMPTY_PROFILE, pregnancy: "pregnant" }),
    ).toBe(true);
    // Dose times do not change the interaction analysis.
    expect(isReportStale(base, [warfarin, { ...aspirin, times: ["22:00"] }], EMPTY_PROFILE)).toBe(
      false,
    );
  });

  it("falls back to id comparison for reports without a fingerprint", () => {
    const legacy = { medIds: ["w", "a"], inputKey: "" } as Parameters<typeof isReportStale>[0];
    expect(isReportStale(legacy, [warfarin, aspirin], EMPTY_PROFILE)).toBe(false);
  });
});

describe("combination products", () => {
  const norco = makeMed({
    id: "n",
    name: "Acetaminophen / Hydrocodone Bitartrate (Norco)",
    ingredients: ["acetaminophen", "hydrocodone"],
    strength: "325 mg / 5 mg",
  });
  const apapLabel: DrugLabel = {
    title: "acetaminophen",
    setId: "set-apap",
    effectiveTime: null,
    sections: { warnings: "Liver warning: severe liver damage may occur." },
  };
  const hydrocodoneLabel: DrugLabel = {
    title: "hydrocodone bitartrate",
    setId: "set-hc",
    effectiveTime: null,
    sections: {
      boxed_warning: "Respiratory depression may occur with CNS depressants.",
    },
  };

  it("fetches a label for every ingredient, once each, and grounds both", async () => {
    const { provider, generateJSON } = fakeProvider(
      { summary: "ok", findings: [] },
      { lifestyle: [], conditionAlerts: [] },
    );
    const fetcher = vi.fn(async (name: string) =>
      name === "acetaminophen" ? apapLabel : name === "hydrocodone" ? hydrocodoneLabel : null,
    );
    const tylenol = makeMed({ id: "t", name: "Tylenol", ingredients: ["acetaminophen"] });
    const report = await analyzeInteractions(provider, [norco, tylenol], EMPTY_PROFILE, {
      labelFetcher: fetcher,
    });
    // acetaminophen is shared by both products but fetched once.
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(report.sources.filter((s) => s.medId === "n").map((s) => s.title)).toEqual([
      "acetaminophen",
      "hydrocodone bitartrate",
    ]);
    expect(report.labelGaps).toEqual([]);
    const prompt = JSON.stringify(generateJSON.mock.calls[0]?.[1]);
    expect(prompt).toContain("Liver warning");
    expect(prompt).toContain("Respiratory depression");
  });

  it("reports an ingredient whose label is missing", async () => {
    const { provider } = fakeProvider(
      { summary: "ok", findings: [] },
      { lifestyle: [], conditionAlerts: [] },
    );
    const report = await analyzeInteractions(provider, [norco, warfarin], EMPTY_PROFILE, {
      labelFetcher: async (name) => (name === "acetaminophen" ? apapLabel : null),
    });
    expect(report.labelGaps).toEqual([{ medId: "n", ingredient: "hydrocodone" }]);
    expect(report.labelErrors).toEqual([]);
  });
});

describe("batching long lists", () => {
  it("splits pairs across calls, reports progress and merges findings", async () => {
    const meds = Array.from({ length: 6 }, (_, i) =>
      makeMed({ id: `d${i}`, name: `Drug ${i}`, ingredients: [`drug${i}`] }),
    );
    const calls: string[][] = [];
    const generateJSON = vi.fn(
      async (
        _schema: unknown,
        messages: Array<{ content: string }>,
        _images: unknown,
        options?: { schemaName?: string },
      ) => {
        if (options?.schemaName !== "interaction_findings")
          return { lifestyle: [], conditionAlerts: [] };
        const asked = [...(messages[1]?.content ?? "").matchAll(/- (m\d+) \+ (m\d+)/g)].map(
          (m) => `${m[1]}+${m[2]}`,
        );
        calls.push(asked);
        return {
          summary: "batch",
          findings: asked.includes("m1+m2")
            ? [
                {
                  medAId: "m1",
                  medBId: "m2",
                  severity: "major",
                  title: "Serious",
                  mechanism: "x",
                  management: "y",
                  confidence: "high",
                  evidence: [],
                },
              ]
            : [],
        };
      },
    );
    const provider = {
      id: "openai",
      model: "m",
      generateJSON,
      streamText: vi.fn(),
    } as unknown as LLMProvider;
    const progress: Array<[number, number]> = [];
    const report = await analyzeInteractions(provider, meds, EMPTY_PROFILE, {
      labelFetcher: async () => null,
      pairsPerBatch: 4,
      onProgress: (done, total) => progress.push([done, total]),
    });
    // 15 pairs in batches of 4 -> 4 interaction calls + 1 context call.
    expect(calls).toHaveLength(4);
    expect(calls.flat()).toHaveLength(15);
    expect(progress[0]).toEqual([0, 5]);
    expect(progress.at(-1)).toEqual([5, 5]);
    expect(report.pairsChecked).toBe(15);
    expect(report.findings).toHaveLength(1);
    expect(report.summary).toContain("Checked 15 pairs in 4 parts");
    expect(report.summary).toContain("Drug 0 + Drug 1");
  });
});
