/** A copied WhatsApp chat: who said what. Only the client's own lines may ever count as the client's words. */
export interface Chat {
  speakers: string[];
  lines: { who: string; text: string }[];
}

const DAY = String.raw`\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}`;
const TIME = String.raw`\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?`;
// WhatsApp on a computer: [10:32 am, 28/12/2026] Name:   iPhone: [28/12/26, 10:32:15 AM] Name:   Android: 28/12/26, 10:32 am - Name:
const STAMP = new RegExp(String.raw`^\s*(?:\[(?:${TIME},?\s*${DAY}|${DAY},?\s*${TIME})\]\s*|${DAY},?\s*${TIME}\s*[-–]\s*)(.*)$`, "i");
const NOTHING = /^(?:<[^>]*omitted>|(?:image|video|audio|sticker|gif|document|contact card) omitted|this message was deleted|you deleted this message|null)\.?$/i;
const HIDDEN = /[\u200e\u200f\u202a-\u202e]/g;

/** Chat lines with names and times, but other text comes first. We cannot tell who wrote that text. */
export const halfChat = (text: string) => !readChat(text) && text.replace(HIDDEN, "").replace(/\u202f/g, " ").split(/\r?\n/).some((row) => /^[^:]{1,60}:/.test(STAMP.exec(row)?.[1] ?? ""));

export function readChat(text: string): Chat | null {
  const lines: Chat["lines"] = [];
  let stamps = 0;
  let open = true; // false after a system line such as "Messages are encrypted"
  for (const row of text.replace(HIDDEN, "").replace(/\u202f/g, " ").split(/\r?\n/)) {
    const m = STAMP.exec(row);
    if (m) {
      const said = /^([^:]{1,60}):\s?(.*)$/.exec(m[1]);
      open = !!said;
      if (said) {
        stamps++;
        lines.push({ who: said[1].trim(), text: said[2].trim() });
      }
    } else if (!row.trim()) continue;
    else if (!stamps && open) return null; // normal text comes first, so this is not a pure chat
    else if (open) lines[lines.length - 1].text += `\n${row.trim()}`;
  }
  const kept = lines.filter((l) => l.text && !NOTHING.test(l.text.trim()));
  return stamps && kept.length ? { speakers: [...new Set(kept.map((l) => l.who))], lines: kept } : null;
}

/** The client's lines, one message per line. Names, times and everyone else's lines stay in the browser. */
export const linesOf = (chat: Chat, who: string) => chat.lines.filter((l) => l.who === who).map((l) => l.text).join("\n");
