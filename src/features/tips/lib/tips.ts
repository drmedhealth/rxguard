import type { Medication } from "@/domain/schemas";
import type { ChatMessage } from "@/lib/ai";

export function costTipsMessages(meds: Medication[]): ChatMessage[] {
  const list = meds
    .map((m) => `- ${m.name}${m.strength ? ` ${m.strength}` : ""}${m.dose ? `, ${m.dose}` : ""}`)
    .join("\n");
  return [
    {
      role: "system",
      content:
        "You give general, non-personalised information about saving money on medications. You are not a pharmacist. Never advise changing a dose or switching drugs without the prescriber. Answer in short markdown: a '### ' heading per medication followed by '- ' bullets, using **bold** sparingly. No tables, no links.",
    },
    {
      role: "user",
      content: `For each medication below, say whether a generic commonly exists, typical ways people lower the cost (generic substitution, 90-day supplies, pharmacy discount programs, manufacturer assistance, lower-cost alternatives to ASK the prescriber about), and one question to ask the pharmacist. Finish with one line reminding that prices and coverage vary by country and plan.

${list}`,
    },
  ];
}

export type TipBlock =
  | { kind: "heading"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "paragraph"; text: string };

/**
 * Pure: parses the small markdown subset we ask for into blocks, so streamed
 * model text can be rendered safely without HTML injection.
 */
export function parseTips(markdown: string): TipBlock[] {
  const blocks: TipBlock[] = [];
  for (const rawLine of markdown.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading?.[1]) {
      blocks.push({ kind: "heading", text: heading[1] });
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line) ?? /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet?.[1]) {
      blocks.push({ kind: "bullet", text: bullet[1] });
      continue;
    }
    blocks.push({ kind: "paragraph", text: line });
  }
  return blocks;
}

/** Splits "**bold** text" into segments for safe rendering. */
export function splitBold(text: string): Array<{ text: string; bold: boolean }> {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4
        ? { text: part.slice(2, -2), bold: true }
        : { text: part, bold: false },
    );
}
