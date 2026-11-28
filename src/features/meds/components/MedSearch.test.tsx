import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MedSearch } from "./MedSearch";

vi.mock("../lib/rxnav", () => ({
  searchDrugs: vi.fn(async () => [{ rxcui: "11289", name: "warfarin" }]),
  spellingSuggestions: vi.fn(async () => []),
}));

describe("MedSearch", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("keeps the list open when the field is refocused right after a blur", async () => {
    render(<MedSearch onPick={() => {}} onManual={() => {}} />);
    const input = screen.getByRole("combobox", { name: "Search RxNorm" });

    fireEvent.focus(input);
    fireEvent.blur(input);
    // Back within the 150 ms close delay, then type.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "warfarin" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("option", { name: /RxCUI 11289/ })).toBeInTheDocument();
  });

  it("closes the list after a blur", async () => {
    render(<MedSearch onPick={() => {}} onManual={() => {}} />);
    const input = screen.getByRole("combobox", { name: "Search RxNorm" });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "warfarin" } });
    fireEvent.blur(input);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(input).toHaveAttribute("aria-expanded", "false");
  });
});
