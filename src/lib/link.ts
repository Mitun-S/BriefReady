import { chosen, confirmedText, fieldsOf, KINDS, TOP } from "./brief.ts";
import type { Kind, Project } from "./types.ts";

/** The questions travel inside the link, after the "#". Browsers do not send that part to a server. */
export interface Asked {
  kind: Kind;
  title: string;
  questions: { field: string; label: string; text: string }[];
  /** What we noted as confirmed, so that the client can say if it is wrong. Empty in older links. */
  facts: { label: string; text: string }[];
}
export const START = "#answer=";
const VERSION = 1;
const MAX = 24_000;

export function answerLink(p: Project, page: string): string {
  const list = chosen(p).map((q) => [q.field.id, q.text.slice(0, 500)]);
  if (!list.length) return "";
  const facts = fieldsOf(p).filter((f) => !p.added[f.id]).map((f) => [f.id, confirmedText(p, f.id).slice(0, 200)]).filter(([, text]) => text);
  const bytes = new TextEncoder().encode(JSON.stringify([VERSION, p.kind, p.title.slice(0, 60), list, facts]));
  const code = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return page.replace(/#.*$/, "") + START + code.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Anyone can write a link, so every part is checked. null means the link is broken. */
export function readLink(hash: string): Asked | null {
  if (!hash.startsWith(START) || hash.length > MAX) return null;
  try {
    const code = hash.slice(START.length).replaceAll("-", "+").replaceAll("_", "/");
    const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
    const [version, kind, title, list, noted = []] = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (version !== VERSION || !Object.hasOwn(KINDS, kind) || typeof title !== "string" || title.length > 60) return null;
    if (!Array.isArray(list) || !list.length || list.length > TOP) return null;
    const questions: Asked["questions"] = [];
    for (const [field, text] of list) {
      const known = KINDS[kind as Kind].fields.find((f) => f.id === field);
      if (!known || typeof text !== "string" || !text.trim() || text.length > 500 || questions.some((q) => q.field === field)) return null;
      questions.push({ field, label: known.label, text });
    }
    if (!Array.isArray(noted) || noted.length > KINDS[kind as Kind].fields.length) return null;
    const facts: Asked["facts"] = [];
    for (const [field, text] of noted) {
      const known = KINDS[kind as Kind].fields.find((f) => f.id === field);
      if (!known || typeof text !== "string" || !text.trim() || text.length > 200) return null;
      facts.push({ label: known.label, text });
    }
    return { kind, title, questions, facts };
  } catch {
    return null;
  }
}

export const OPEN = "not decided yet";
const WRONG = "Correction";
/** The client's own correction in a reply. We always show it, also if no check understood it. */
export const correctionIn = (reply: string) => new RegExp(`^${WRONG}: (.+)$`, "m").exec(reply)?.[1].trim() ?? "";
const oneLine = (t: string) => t.trim().replace(/([.,;:!?])?\s*[\r\n]+\s*/g, (_, end) => `${end ?? ";"} `);

/** One line for each answer, with the name of the decision in front. Questions left empty are left out. */
export function replyText(asked: Asked, answers: Record<string, string>, open: Record<string, boolean>, wrong = ""): string {
  return [...asked.questions
    .map((q) => [q.label, open[q.field] ? OPEN : oneLine(answers[q.field] ?? "")]), [WRONG, oneLine(wrong)]]
    .filter(([, text]) => text)
    .map(([label, text]) => `${label}: ${text}`)
    .join("\n");
}
