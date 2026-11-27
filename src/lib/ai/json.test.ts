import { describe, expect, it } from "vitest";
import { z } from "zod";
import { extractJSON, parseWithSchema } from "./json";

describe("extractJSON", () => {
  it("parses plain JSON", () => {
    expect(extractJSON('{"a":1}')).toEqual({ a: 1 });
  });
  it("strips code fences and surrounding prose", () => {
    expect(extractJSON('Here you go:\n```json\n{"a": [1, 2]}\n```\nThanks')).toEqual({ a: [1, 2] });
    expect(extractJSON('Sure! {"a": "x { y }"} hope that helps')).toEqual({ a: "x { y }" });
  });
  it("repairs trailing commas", () => {
    expect(extractJSON('{"a": [1, 2,], }')).toEqual({ a: [1, 2] });
  });
  it("returns undefined when nothing parses", () => {
    expect(extractJSON("no json here")).toBeUndefined();
    expect(extractJSON('{"a": ')).toBeUndefined();
  });
});

describe("parseWithSchema", () => {
  const schema = z.object({ ok: z.boolean(), n: z.number() });
  it("validates", () => {
    expect(parseWithSchema(schema, '{"ok": true, "n": 2}')).toEqual({
      ok: true,
      data: { ok: true, n: 2 },
    });
  });
  it("reports issues with paths", () => {
    const result = parseWithSchema(schema, '{"ok": "yes"}');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toContain("ok");
      expect(result.issues).toContain("n");
    }
  });
});
