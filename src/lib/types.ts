export type Kind = "website" | "design" | "project";
export type Status = "confirmed" | "unclear" | "missing" | "added";

export interface Claim {
  id: string;
  field: string;
  value: string;
  deliverable: string;
  scope: "include" | "exclude";
  status: "confirmed" | "unclear" | "resolved";
  reasons: string[];
  note: string;
  entry: number;
  sentence_id: string;
  start: number;
  end: number;
  quote: string;
  /** The AI's own words before our checks. Empty if a word rule found the claim. Missing in older drafts. */
  said?: string;
}

export interface Field {
  id: string;
  group: string;
  label: string;
  blocks: number;
  price: number;
  depends: number;
}

export interface Review {
  outcome: "reviewed";
  mode: "ai" | "basic";
  ai_error: string;
  second_check: boolean;
  kind: Kind;
  title: string;
  entries: string[];
  claims: Claim[];
  dropped: number;
  instructions_found: boolean;
  model: string;
  ms: number;
  reason_texts: Record<string, string>;
}

/** What one reply did to one decision. */
export interface Change {
  reply: number;
  date: string;
  field: string;
  label: string;
  before: string;
  after: string;
  quote: string;
}

/** Everything the page knows about one project. It lives in the browser only. */
export interface Project {
  kind: Kind;
  title: string;
  entries: string[];
  claims: Claim[];
  /** What the freelancer typed. It is never shown as the client's words. */
  added: Record<string, string>;
  /** "Done when" for a deliverable, typed by the freelancer. */
  doneWhen: Record<string, string>;
  questions: Record<string, string>;
  skipped: string[];
  reasonTexts: Record<string, string>;
  /** Missing in drafts saved before this existed. */
  history?: Change[];
}
