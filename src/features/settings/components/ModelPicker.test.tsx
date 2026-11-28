import { PROVIDERS } from "@/lib/ai/providers";
import { useSettingsStore } from "@/stores/settingsStore";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CUSTOM_MODEL, ModelPicker } from "./ModelPicker";

const model = () => useSettingsStore.getState().models.anthropic;

describe("ModelPicker", () => {
  beforeEach(() => {
    useSettingsStore.getState().setModel("anthropic", PROVIDERS.anthropic.defaultModel);
  });

  it("lists every known model plus a custom option", () => {
    render(<ModelPicker provider="anthropic" />);
    const select = screen.getByLabelText("Model") as HTMLSelectElement;
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual([...PROVIDERS.anthropic.modelOptions.map((o) => o.id), CUSTOM_MODEL]);
    expect(select.value).toBe(PROVIDERS.anthropic.defaultModel);
    expect(
      screen.getByRole("option", { name: "claude-sonnet-5-5 (faster, lower cost)" }),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Custom model id")).toBeNull();
  });

  it("switches to another listed model", () => {
    render(<ModelPicker provider="anthropic" />);
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "claude-haiku-5-5" } });
    expect(model()).toBe("claude-haiku-5-5");
  });

  it("accepts a custom model id", () => {
    render(<ModelPicker provider="anthropic" />);
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: CUSTOM_MODEL } });
    const input = screen.getByLabelText("Custom model id");
    fireEvent.change(input, { target: { value: "claude-opus-5" } });
    expect(model()).toBe("claude-opus-5");
    expect((screen.getByLabelText("Model") as HTMLSelectElement).value).toBe(CUSTOM_MODEL);
  });

  it("keeps the custom field open while typing through a listed id", () => {
    render(<ModelPicker provider="anthropic" />);
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: CUSTOM_MODEL } });
    for (const text of ["claude-sonnet-5-", "claude-sonnet-5-5", "claude-sonnet-5-5-ft"]) {
      fireEvent.change(screen.getByLabelText("Custom model id"), { target: { value: text } });
    }
    expect(model()).toBe("claude-sonnet-5-5-ft");
    expect((screen.getByLabelText("Custom model id") as HTMLInputElement).value).toBe(
      "claude-sonnet-5-5-ft",
    );
  });

  it("shows a saved unknown model as custom", () => {
    useSettingsStore.getState().setModel("anthropic", "my-model");
    render(<ModelPicker provider="anthropic" />);
    expect((screen.getByLabelText("Model") as HTMLSelectElement).value).toBe(CUSTOM_MODEL);
    expect((screen.getByLabelText("Custom model id") as HTMLInputElement).value).toBe("my-model");
  });

  it("offers only current models with notes for every provider", () => {
    for (const info of Object.values(PROVIDERS)) {
      expect(info.modelOptions.map((o) => o.id)).toContain(info.defaultModel);
      for (const o of info.modelOptions) expect(o.note.length).toBeGreaterThan(0);
    }
    expect(PROVIDERS.openai.modelOptions.map((o) => o.id)).not.toContain("gpt-5.1");
  });
});
