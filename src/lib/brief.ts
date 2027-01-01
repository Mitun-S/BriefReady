import kinds from "../../briefready/decisions.json" with { type: "json" };
import type { Change, Claim, Field, Kind, Project, Status } from "./types.ts";

export const KINDS = kinds as Record<Kind, { label: string; noun: string; fields: Field[] }>;
export const DELIVERABLE_FIELDS = ["pages", "items", "features"];
export const TBC = "To be confirmed";
export const TOP = 5;

export const fieldsOf = (p: Project) => KINDS[p.kind].fields;
export const live = (p: Project, field: string) => p.claims.filter((c) => c.field === field && c.status !== "resolved");

export function statusOf(p: Project, field: string): Status {
  if (p.added[field]) return "added";
  const claims = live(p, field);
  if (!claims.length) return "missing";
  return claims.some((c) => c.status === "unclear") ? "unclear" : "confirmed";
}

export function counts(p: Project): Record<Status, number> {
  const out = { confirmed: 0, unclear: 0, missing: 0, added: 0 };
  for (const f of fieldsOf(p)) out[statusOf(p, f.id)]++;
  return out;
}

export const nameOf = (c: Claim) => c.deliverable || c.value;
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const unique = (list: string[]) => list.filter((x, i) => list.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);

function joinNames(names: string[]): string {
  const all = names.length > 1 && names.every((n) => / page$/i.test(n)) ? names.map((n) => n.replace(/ page$/i, "")) : names;
  const text = all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
  return all === names ? text : `${text} pages`;
}

/** Only confirmed words of the client. Open points never get in here. */
export function confirmedText(p: Project, field: string): string {
  const firm = live(p, field).filter((c) => c.status === "confirmed");
  const yes = unique(firm.filter((c) => c.scope === "include").map(nameOf));
  const no = unique(firm.filter((c) => c.scope === "exclude").map(nameOf));
  return [yes.length ? capital(joinNames(yes)) : "", no.length ? `Not included: ${no.join(", ")}` : ""].filter(Boolean).join(". ");
}

export interface BriefLine {
  field: Field;
  status: Status;
  text: string;
  open: boolean;
  quotes: string[];
}

export function briefLines(p: Project): BriefLine[] {
  return fieldsOf(p).map((field) => {
    const status = statusOf(p, field.id);
    const said = confirmedText(p, field.id);
    const quotes = unique(live(p, field.id).filter((c) => c.status === "confirmed").map((c) => c.quote));
    if (status === "added") return { field, status, text: p.added[field.id], open: false, quotes: [] };
    if (status === "unclear" && said) return { field, status, text: `${said}. The rest: ${TBC.toLowerCase()}`, open: true, quotes };
    return { field, status, text: said || TBC, open: status !== "confirmed", quotes };
  });
}

export interface Deliverable {
  key: string;
  name: string;
  byYou: boolean;
}

/** The checklist holds only confirmed, included things, and things the freelancer typed. */
export function deliverables(p: Project): Deliverable[] {
  const out: Deliverable[] = [];
  for (const field of DELIVERABLE_FIELDS) {
    if (p.added[field]) {
      for (const name of p.added[field].split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) out.push({ key: name.toLowerCase(), name: capital(name), byYou: true });
    } else {
      for (const c of live(p, field)) if (c.status === "confirmed" && c.scope === "include") out.push({ key: nameOf(c).toLowerCase(), name: capital(nameOf(c)), byYou: false });
    }
  }
  return out.filter((d, i) => out.findIndex((x) => x.key === d.key) === i);
}

/** +3 blocks the start, +2 changes price or time, +1 others depend on it. If part is settled, it no longer blocks the start. */
export function score(p: Project, f: Field): number {
  const partly = live(p, f.id).some((c) => c.status === "confirmed");
  return (partly ? 0 : f.blocks) + f.price + f.depends;
}

export interface Question {
  field: Field;
  text: string;
  score: number;
}

export function questions(p: Project): Question[] {
  const order = fieldsOf(p);
  return order
    .filter((f) => ["unclear", "missing"].includes(statusOf(p, f.id)))
    .map((field) => ({ field, score: score(p, field), text: p.questions[field.id] ?? ask(p, field.id) }))
    .sort((a, b) => b.score - a.score || Number(b.field.id === "acceptance") - Number(a.field.id === "acceptance") || order.indexOf(a.field) - order.indexOf(b.field));
}

export const chosen = (p: Project) => questions(p).filter((q) => !p.skipped.includes(q.field.id)).slice(0, TOP);

const said = (c: Claim) => `You wrote “${c.quote.replace(/[\s.,;:]+$/, "")}”.`;
const has = (c: Claim | undefined, ...reasons: string[]) => !!c && reasons.some((r) => c.reasons.includes(r));

/** Questions come from fixed sentences. Examples stay inside the question and never enter the brief. */
export function ask(p: Project, field: string): string {
  const open = live(p, field).filter((c) => c.status === "unclear");
  const c = open[0];
  const noun = KINDS[p.kind].noun;
  const clash = open.filter((x) => x.reasons.includes("conflict"));
  if (clash.length > 1) return `You wrote “${clash[0].quote}” and also “${clash.at(-1)!.quote}”. Which one is right?`;
  const doubt = c && (has(c, "unsure", "condition", "later", "question", "open_list") || (c.status === "unclear" && DELIVERABLE_FIELDS.includes(field)));

  switch (field) {
    case "budget":
      if (has(c, "past")) return `${said(c)} What budget and currency apply this time?`;
      if (has(c, "no_currency")) return `${said(c)} Which currency is that, and is it the most you can spend?`;
      if (c) return `${said(c)} What is the most you can spend on this project, and in which currency?`;
      return "What can you spend on this project? A range is fine, for example “up to ₹30,000”.";
    case "deadline": {
      if (has(c, "partial_date")) return `${said(c)} That is for the first draft. When must the finished ${noun} be ready?`;
      if (has(c, "ambiguous_date", "impossible_date")) return `${said(c)} Which day and month do you mean?`;
      const event = c && has(c, "event_date") ? c.quote.match(/(?:before|by|for|in time for|until|till)\s+(?:the\s+|our\s+|my\s+|this\s+|next\s+)?(.+?)[\s.,;:]*$/i) : null;
      if (event) return `You wrote “${c!.quote.replace(/[\s.,;:]+$/, "")}”. What date is the ${event[1]}, and how many days before it must the ${noun} be ready?`;
      if (c) return `${said(c)} What exact date must the ${noun} be ready?`;
      return `What date must the ${noun} be ready? Is that date fixed, or can it move?`;
    }
    case "goal":
      if (c) return `${said(c)} What one result matters most to you?`;
      if (p.kind === "project") return "What one result should this work bring you? For example, more orders, or less work by hand.";
      return p.kind === "website"
        ? "What should the site do first for you: bring orders or enquiries, show information, or something else?"
        : "What should people do after they see the design: come to an event, buy something, or remember the name?";
    case "audience":
      return c ? `${said(c)} Who exactly is this for?` : `Who will mostly ${{ website: "visit the site", design: "see the design", project: "use it or see it" }[p.kind]}? For example, new customers nearby, or people who know you already.`;
    case "pages":
      if (c && doubt) return `${said(c)} Which pages do you need at launch? Please list their names.`;
      return "Which pages do you need at launch? For example, Home, About and Contact.";
    case "features":
      if (has(c, "later", "unsure", "condition")) return `${said(c)} Should that be part of the first version, or left out for now?`;
      if (p.kind === "project") return c ? `${said(c)} What exactly must it do or contain?` : "What must it do or contain? For an app, for example, log in, order and pay. For a video, subtitles or a voice-over.";
      if (c) return `${said(c)} What exactly should visitors be able to do on the site?`;
      return "What should visitors be able to do on the site? For example, send a form, book a time or pay online.";
    case "items":
      if (c) return `${said(c)} Which pieces do you need now, and how many of each?`;
      if (p.kind === "project") return "What exactly should be handed over, and how many? For example, one Android app, or three videos of 30 seconds.";
      return "Which pieces do you need, and how many of each? For example, one logo and two posters.";
    case "content":
      if (c) return `${said(c)} Who will send the final text and photos, and by when?`;
      if (p.kind === "project") return "What will you supply, such as text, photos, footage or a logo, and is it ready?";
      return p.kind === "website" ? "Who will supply the text and photos, and are they ready?" : "What exact words must appear, and who will send the photos or logo?";
    case "style":
      if (c) {
        const word = `By “${c.quote.replace(/[\s.,;:]+$/, "")}”`;
        if (p.kind === "design") return `${word}, do you mean bold colours and large text, or something else? A picture of one you like also helps.`;
        if (p.kind === "project") return `${word}, what do you have in mind? A link to one you like helps most.`;
        return `${word}, do you mean large photos and a simple layout, or something else? A link to one you like also helps.`;
      }
      if (p.kind === "project") return "Can you send a link to something similar that you like, and say what you like about it?";
      return `Can you send a link or picture of one or two ${noun}s you like, and say what you like about them?`;
    case "hosting":
      return c ? `${said(c)} Who will own and pay for the web address and hosting?` : "Do you already have a web address (domain) and hosting, or should we set them up in your name?";
    case "acceptance": {
      if (c) return `${said(c)} What will you check before you say it is finished?`;
      const form = deliverables(p).find((d) => /form|order|booking|shop|cart/i.test(d.name));
      if (form) return `How will we both know the work is finished? For example, what should happen when we test the ${form.name.toLowerCase()}?`;
      if (p.kind === "project") return "How will we both know the work is finished? What will you check, and how many rounds of changes do you expect?";
      return p.kind === "website" ? "How will we both know the site is finished? What will you check before you approve it?" : "How many rounds of changes do you expect, and what makes the design final for you?";
    }
    case "approver":
      return c ? `${said(c)} Which one person gives the final yes?` : "Who gives the final yes on the work: you, or someone else?";
    case "support":
      if (p.kind === "project") return c ? `${said(c)} For how long, and for which kind of changes?` : "After delivery, who will make changes or fix problems, and for how long?";
      return c ? `${said(c)} For how long after launch, and for which kind of changes?` : "After launch, who will make small changes, such as new prices or photos?";
    case "size":
      return c ? `${said(c)} What exact size do you need?` : "What size do you need? For example, A3 for print, or 1080 by 1080 pixels for Instagram.";
    case "usage":
      return c ? `${said(c)} Will it be printed, used on a screen, or both?` : "Will it be printed, used on a screen, or both?";
    case "format":
      return c ? `${said(c)} Where exactly will it be used, and in which format?` : "Where will it be used, and in which format? For example, Android and iPhone, or MP4 for Instagram.";
    case "filetype":
      return c ? `${said(c)} Which file types do you need at the end?` : "Which files do you need at the end? For example, PDF for the printer, PNG for WhatsApp, or the source file.";
    default:
      return c ? `${said(c)} Can you tell me more?` : "Can you tell me more?";
  }
}

const mark = (byYou: boolean) => (byYou ? " [added by the freelancer]" : "");

export function briefToText(p: Project, withQuotes = false): string {
  const lines = briefLines(p).flatMap((l) => [
    `${l.field.label}: ${l.text}${mark(l.status === "added")}`,
    ...(withQuotes ? l.quotes.map((q) => `   Client: “${q}”`) : []),
  ]);
  return [`PROJECT BRIEF: ${p.title}`, "", ...lines].join("\n");
}

export function checklistToText(p: Project): string {
  const list = deliverables(p);
  const rows = list.map((d) => `[ ] ${d.name}${mark(d.byYou)}\n    Done when: ${p.doneWhen[d.key] ? p.doneWhen[d.key] + mark(true) : TBC.toLowerCase()}`);
  return [`DELIVERABLES: ${p.title}`, "", ...(rows.length ? rows : ["Nothing is confirmed yet."])].join("\n");
}

export function questionsToText(p: Project): string {
  const list = chosen(p);
  if (!list.length) return "";
  const many = list.length === 1 ? "one short question" : `${list.length} short questions`;
  return [`Hi! Before I give you a price, I have ${many} about the project (${p.title}):`, "", ...list.map((q, i) => `${i + 1}. ${q.text}`), "", "Short answers are fine. Thank you!"].join("\n");
}

/** What a reader of the change record needs to see for one decision. */
function stand(p: Project, l: BriefLine): string {
  if (l.status === "missing") return "No answer";
  if (l.status === "added") return `${l.text} (typed by the freelancer)`;
  if (l.status === "confirmed") return l.text;
  const open = unique(live(p, l.field.id).filter((c) => c.status === "unclear").map((c) => `“${c.quote}”`));
  return `Unclear: ${open.join(" and ")}`;
}

/** Only the decisions that this reply changed. */
export function changes(before: Project, after: Project, date: string): Change[] {
  const reply = after.entries.length - 1;
  const old = briefLines(before);
  return briefLines(after).flatMap((l, i) => {
    const [a, b] = [stand(before, old[i]), stand(after, l)];
    if (a === b) return [];
    const quote = unique(after.claims.filter((c) => c.field === l.field.id && c.entry === reply && c.status !== "resolved").map((c) => c.quote)).join(" / ");
    return [{ reply, date, field: l.field.id, label: l.field.label, before: a, after: b, quote }];
  });
}

export function historyToText(p: Project): string {
  const rows = (p.history ?? []).map((h) => `Reply ${h.reply}, ${h.date}. ${h.label}: ${h.before} → ${h.after}${h.quote ? `\n   Client: “${h.quote}”` : ""}`);
  return rows.length ? [`WHAT CHANGED: ${p.title}`, "", ...rows].join("\n") : "";
}

export interface Verdict {
  ready: boolean;
  /** Decisions that block the start and have no settled part yet. */
  blocking: Field[];
  /** Everything else that is still open. */
  smaller: number;
}

/** Can the freelancer name a price now? A basic check confirms nothing, so it is never ready. */
export function verdict(p: Project, mode: "ai" | "basic"): Verdict {
  const open = fieldsOf(p).filter((f) => ["unclear", "missing"].includes(statusOf(p, f.id)));
  const blocking = open.filter((f) => f.blocks > 0 && !live(p, f.id).some((c) => c.status === "confirmed"));
  return { ready: mode === "ai" && !blocking.length, blocking, smaller: open.length - blocking.length };
}

export interface Stopped {
  field: Field;
  /** What a brief would say if every quote were trusted. */
  trusted: string;
  ours: string;
  why: string;
}

/** What the AI picked up and our checks did not let into the brief as a fact. */
export function stopped(p: Project): Stopped[] {
  return briefLines(p).flatMap((l) => {
    const held = live(p, l.field.id).filter((c) => c.status === "unclear" && c.said && !c.reasons.includes("lowered"));
    if (!held.length || l.status === "added") return [];
    const why = unique(held.flatMap((c) => (c.note ? [c.note] : c.reasons.map((r) => p.reasonTexts[r]).filter(Boolean))));
    return [{ field: l.field, trusted: unique(held.map((c) => (c.scope === "exclude" ? `no ${c.said}` : capital(c.said!)))).join(", "), ours: l.text, why: why[0] ?? "" }];
  });
}
