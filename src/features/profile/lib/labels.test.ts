import { describe, expect, it } from "vitest";
import { toKg } from "./labels";

describe("toKg", () => {
  it("converts and validates weights", () => {
    expect(toKg(70, "kg")).toBe(70);
    expect(toKg(154, "lb")).toBe(69.9);
    expect(toKg(0, "kg")).toBeNull();
    expect(toKg(2000, "lb")).toBeNull();
  });
});
