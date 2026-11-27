import { makeMed } from "@/test/fixtures";
import { describe, expect, it } from "vitest";
import { costTipsMessages, parseTips, splitBold } from "./tips";

describe("parseTips", () => {
  it("parses headings, bullets and paragraphs", () => {
    expect(parseTips("### Warfarin\n- **Generic** available\n1. Ask\n\nPrices vary.")).toEqual([
      { kind: "heading", text: "Warfarin" },
      { kind: "bullet", text: "**Generic** available" },
      { kind: "bullet", text: "Ask" },
      { kind: "paragraph", text: "Prices vary." },
    ]);
  });
  it("treats HTML as plain text (rendered escaped by React)", () => {
    expect(parseTips("<script>x</script>")).toEqual([
      { kind: "paragraph", text: "<script>x</script>" },
    ]);
  });
});

describe("splitBold", () => {
  it("splits bold segments", () => {
    expect(splitBold("a **b** c")).toEqual([
      { text: "a ", bold: false },
      { text: "b", bold: true },
      { text: " c", bold: false },
    ]);
  });
});

describe("costTipsMessages", () => {
  it("lists every medication and labels the output as general information", () => {
    const messages = costTipsMessages([makeMed({ name: "Warfarin", strength: "5 mg" })]);
    expect(messages[0]?.content).toContain("non-personalised");
    expect(messages[1]?.content).toContain("- Warfarin 5 mg");
  });
});
