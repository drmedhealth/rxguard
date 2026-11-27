import { DEMO_MEDS, DEMO_REPORT } from "@/features/demo/lib/demoData";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FindingCard } from "./FindingCard";

const medsById = new Map(DEMO_MEDS.map((m) => [m.id, m]));

describe("FindingCard", () => {
  it("shows severity as text, the pair, and verified citations", () => {
    const finding = DEMO_REPORT.findings[0];
    if (!finding) throw new Error("demo report has findings");
    render(
      <FindingCard finding={finding} medsById={medsById} selected={false} onSelect={() => {}} />,
    );
    expect(screen.getByRole("heading", { name: finding.title })).toBeInTheDocument();
    expect(screen.getByText("Major")).toBeInTheDocument();
    expect(screen.getByText(/Warfarin/, { selector: "p" })).toHaveTextContent("Aspirin");
    expect(screen.getAllByText("Quote verified").length).toBeGreaterThan(0);
  });

  it("labels non-label knowledge honestly", () => {
    const finding = DEMO_REPORT.findings.find((f) =>
      f.evidence.some((e) => e.section === "general_knowledge"),
    );
    if (!finding) throw new Error("expected a general knowledge finding");
    render(
      <FindingCard finding={finding} medsById={medsById} selected={false} onSelect={() => {}} />,
    );
    expect(screen.getByText("Not from label")).toBeInTheDocument();
  });

  it("toggles graph highlight from the keyboard", async () => {
    const finding = DEMO_REPORT.findings[0];
    if (!finding) throw new Error("demo report has findings");
    const onSelect = vi.fn();
    render(<FindingCard finding={finding} medsById={medsById} selected onSelect={onSelect} />);
    const button = screen.getByRole("button", { name: /highlight warfarin and aspirin/i });
    expect(button).toHaveAttribute("aria-pressed", "true");
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
