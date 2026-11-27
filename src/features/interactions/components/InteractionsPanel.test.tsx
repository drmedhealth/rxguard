import { EMPTY_PROFILE, type InteractionReport } from "@/domain/schemas";
import { DEMO_REPORT } from "@/features/demo/lib/demoData";
import { useAnalysisStore } from "@/stores/analysisStore";
import { useMedsStore } from "@/stores/medsStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { makeMed } from "@/test/fixtures";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { reportInputKey } from "../lib/analyze";
import { InteractionsPanel } from "./InteractionsPanel";

const warfarin = makeMed({ id: "w", name: "Warfarin", ingredients: ["warfarin"] });
const aspirin = makeMed({ id: "a", name: "Aspirin", ingredients: ["aspirin"] });
const meds = [warfarin, aspirin];

function report(overrides: Partial<InteractionReport> = {}): InteractionReport {
  return {
    ...DEMO_REPORT,
    isDemo: false,
    provider: "anthropic",
    model: "claude-opus-5-5",
    medIds: ["w", "a"],
    pairsChecked: 1,
    findings: [],
    lifestyle: [],
    conditionAlerts: [],
    sources: [
      { medId: "w", title: "warfarin", setId: null, effectiveTime: null, sections: [] },
      { medId: "a", title: "aspirin", setId: null, effectiveTime: null, sections: [] },
    ],
    labelErrors: [],
    unresolvedFindings: 0,
    inputKey: reportInputKey(meds, EMPTY_PROFILE),
    summary: "Summary text.",
    ...overrides,
  };
}

beforeEach(() => {
  useUIStore.getState().setHydrated();
  useSettingsStore.setState({ quality: "off", provider: "anthropic", storedKeys: ["anthropic"] });
  useMedsStore.getState().replaceAll(meds);
  useProfileStore.setState({ profile: EMPTY_PROFILE });
  useAnalysisStore.getState().clear();
});

describe("InteractionsPanel safety states", () => {
  it("flags major findings prominently without telling the user to stop a medicine", () => {
    const major = DEMO_REPORT.findings.find((f) => f.severity === "major");
    if (!major) throw new Error("demo has a major finding");
    useAnalysisStore
      .getState()
      .setReport(report({ findings: [{ ...major, medAId: "w", medBId: "a", pairKey: "a::w" }] }));
    render(<InteractionsPanel />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("1 major interaction flagged");
    expect(alert).toHaveTextContent(/do not stop or change any medicine on your own/i);
  });

  it("never presents an ungrounded result as a clean 'no interactions'", () => {
    useAnalysisStore
      .getState()
      .setReport(report({ sources: [], labelErrors: ["w", "a"], findings: [] }));
    render(<InteractionsPanel />);
    expect(screen.getByText("Some FDA labels could not be retrieved")).toBeInTheDocument();
    expect(screen.getByText(/this result is not reliable/i)).toBeInTheDocument();
  });

  it("warns when medications had no FDA label at all", () => {
    useAnalysisStore.getState().setReport(report({ sources: report().sources.slice(0, 1) }));
    render(<InteractionsPanel />);
    expect(screen.getByText("No FDA label found for some medications")).toBeInTheDocument();
    expect(screen.getByText(/Aspirin: no matching label/)).toBeInTheDocument();
  });

  it("warns when part of the model answer had to be discarded", () => {
    useAnalysisStore.getState().setReport(report({ unresolvedFindings: 2 }));
    render(<InteractionsPanel />);
    expect(screen.getByText("Part of the AI answer could not be used")).toBeInTheDocument();
  });

  it("marks results stale after a medication is edited", () => {
    useAnalysisStore.getState().setReport(report());
    useMedsStore.getState().replaceAll([warfarin, { ...aspirin, strength: "325 mg" }]);
    render(<InteractionsPanel />);
    expect(
      screen.getByText("Your medications or profile changed since the last check"),
    ).toBeInTheDocument();
  });

  it("shows a hedged empty state for a complete, clean check", () => {
    useAnalysisStore.getState().setReport(report());
    render(<InteractionsPanel />);
    expect(screen.getByText("No interactions identified by this check")).toBeInTheDocument();
    expect(screen.getByText(/not a guarantee/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("InteractionsPanel stale and deterministic results", () => {
  it("hides the summary, findings and sources of a stale report and offers Re-run", () => {
    const major = DEMO_REPORT.findings.find((f) => f.severity === "major");
    if (!major) throw new Error("demo has a major finding");
    useAnalysisStore
      .getState()
      .setReport(report({ findings: [{ ...major, medAId: "w", medBId: "a", pairKey: "a::w" }] }));
    useMedsStore.getState().replaceAll([warfarin, { ...aspirin, name: "Aspirin EC" }]);
    render(<InteractionsPanel />);
    expect(screen.getByRole("button", { name: "Re-run" })).toBeInTheDocument();
    expect(screen.queryByText("Summary text.")).not.toBeInTheDocument();
    expect(screen.queryByText("Findings")).not.toBeInTheDocument();
    expect(screen.queryByText(/No interactions identified/)).not.toBeInTheDocument();
    expect(screen.queryByText("Label sources")).not.toBeInTheDocument();
    expect(screen.queryByText(/major interaction flagged/)).not.toBeInTheDocument();
  });

  it("shows duplicate-ingredient warnings without an API key", () => {
    useSettingsStore.setState({ storedKeys: [] });
    useMedsStore.getState().replaceAll([
      makeMed({ id: "t", name: "Tylenol", ingredients: ["acetaminophen"] }),
      makeMed({
        id: "n",
        name: "Acetaminophen / Hydrocodone Bitartrate (Norco)",
        ingredients: ["acetaminophen", "hydrocodone"],
        strength: "325 mg / 5 mg",
      }),
    ]);
    render(<InteractionsPanel />);
    expect(screen.getByText("Possible duplicate therapy")).toBeInTheDocument();
    expect(screen.getByText("Same active ingredient: Acetaminophen")).toBeInTheDocument();
  });
});
