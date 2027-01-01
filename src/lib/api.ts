import type { Claim, Kind, Project, Review } from "./types.ts";

export type Outcome = Review | { outcome: "too_short" } | { outcome: "unsupported"; guess: Kind | null } | { outcome: "error"; code: string };

export interface ReviewBody {
  entries: string[];
  mode: "ai" | "basic";
  consent: boolean;
  kind?: Kind;
  previous?: Claim[];
  asked?: { field: string; question: string }[];
}

export async function sendReview(body: ReviewBody): Promise<Outcome> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 58_000);
  try {
    const answer = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
    if (answer.status === 429) return { outcome: "error", code: "too_many" };
    const data = await answer.json();
    return data?.outcome ? data : { outcome: "error", code: "server" };
  } catch {
    return { outcome: "error", code: navigator.onLine ? "server" : "offline" };
  } finally {
    clearTimeout(timer);
  }
}

export function toProject(r: Review): Project {
  return { kind: r.kind, title: r.title, entries: r.entries, claims: r.claims, added: {}, doneWhen: {}, questions: {}, skipped: [], reasonTexts: r.reason_texts };
}

/** A confirmed answer from the client takes the place of what the freelancer typed for that decision. */
export function withReply(before: Project, r: Review): { project: Project; replaced: string[] } {
  const newest = r.entries.length - 1;
  const answered = new Set(r.claims.filter((c) => c.entry === newest && c.status === "confirmed").map((c) => c.field));
  const replaced = Object.keys(before.added).filter((f) => answered.has(f));
  const keep = <T,>(o: Record<string, T>, drop: (k: string) => boolean) => Object.fromEntries(Object.entries(o).filter(([k]) => !drop(k)));
  const touched = new Set(r.claims.filter((c) => c.entry === newest).map((c) => c.field));
  return {
    replaced,
    project: {
      ...before, entries: r.entries, claims: r.claims, reasonTexts: r.reason_texts,
      added: keep(before.added, (f) => answered.has(f)),
      questions: keep(before.questions, (f) => touched.has(f)),
    },
  };
}
