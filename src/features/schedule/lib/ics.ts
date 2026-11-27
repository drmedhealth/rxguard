import type { Medication } from "@/domain/schemas";
import { normalizeTimes } from "./schedule";

/** Escapes text for an iCalendar TEXT value (RFC 5545, section 3.3.11). */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/** Folds a content line at 75 octets (RFC 5545, section 3.1). */
export function foldIcsLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const charSize = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (size + charSize > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const pad = (n: number) => String(n).padStart(2, "0");

function utcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/**
 * Pure: an iCalendar file with one daily repeating event (and an alert) per
 * dose time of every scheduled medication. Times are "floating" local times,
 * so they stay at the same clock time in the user's own calendar. Generated
 * on the device; nothing is uploaded.
 */
export function buildIcs(meds: readonly Medication[], now: Date): string {
  const startDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RxGuard//Dose reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:RxGuard doses",
  ];
  for (const med of meds) {
    if (med.frequency === "as-needed") continue;
    for (const time of normalizeTimes(med.times)) {
      const [h = "00", m = "00"] = time.split(":");
      const title = `Take ${med.name}${med.strength ? ` ${med.strength}` : ""}`;
      const description = [med.dose, med.instructions].filter(Boolean).join(". ");
      lines.push(
        "BEGIN:VEVENT",
        `UID:${med.id}-${h}${m}@rxguard.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${startDate}T${h}${m}00`,
        "DURATION:PT15M",
        "RRULE:FREQ=DAILY",
        `SUMMARY:${escapeIcsText(title)}`,
        ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcsText(title)}`,
        "TRIGGER:PT0M",
        "END:VALARM",
        "END:VEVENT",
      );
    }
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}
