import { makeMed } from "@/test/fixtures";
import { beforeEach, describe, expect, it } from "vitest";
import { tipsKey, useTipsStore } from "./tipsStore";

beforeEach(() => useTipsStore.setState({ text: "", key: null, streaming: false, error: null }));

describe("tips cache", () => {
  it("keys tips by name, strength and dose, ignoring order", () => {
    const a = makeMed({ id: "a", name: "A" });
    const b = makeMed({ id: "b", name: "B" });
    expect(tipsKey([a, b])).toBe(tipsKey([b, a]));
    expect(tipsKey([a])).not.toBe(tipsKey([{ ...a, strength: "20 mg" }]));
  });

  it("drops tips once the list changes, and keeps them otherwise", () => {
    const key = tipsKey([makeMed()]);
    useTipsStore.setState({ text: "### Tips", key });
    useTipsStore.getState().invalidate(key);
    expect(useTipsStore.getState().text).toBe("### Tips");
    useTipsStore.getState().invalidate(tipsKey([makeMed({ name: "Other" })]));
    expect(useTipsStore.getState().text).toBe("");
    expect(useTipsStore.getState().key).toBeNull();
  });
});
