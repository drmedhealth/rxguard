import { describe, expect, it } from "vitest";
import { generatePairs, pairCount, pairKey } from "./pairs";

const items = (ids: string[]) => ids.map((id) => ({ id }));

describe("pairKey", () => {
  it("is order independent", () => {
    expect(pairKey("b", "a")).toBe(pairKey("a", "b"));
    expect(pairKey("a", "b")).toBe("a::b");
  });
});

describe("generatePairs", () => {
  it("returns no pairs for fewer than two items", () => {
    expect(generatePairs(items([]))).toEqual([]);
    expect(generatePairs(items(["a"]))).toEqual([]);
  });

  it("returns every unordered pair exactly once", () => {
    const pairs = generatePairs(items(["a", "b", "c", "d"]));
    expect(pairs).toHaveLength(6);
    expect(new Set(pairs.map((p) => p.key)).size).toBe(6);
    expect(pairs.map((p) => p.key)).toContain("a::d");
  });

  it("never pairs an item with itself, even with duplicate ids", () => {
    const pairs = generatePairs(items(["a", "a", "b"]));
    expect(pairs.map((p) => p.key)).toEqual(["a::b"]);
  });

  it("matches the n(n-1)/2 formula", () => {
    for (const n of [0, 1, 2, 5, 9]) {
      const ids = Array.from({ length: n }, (_, i) => `m${i}`);
      expect(generatePairs(items(ids))).toHaveLength(pairCount(n));
    }
  });
});
