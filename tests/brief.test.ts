import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { toProject, withReply } from "../src/lib/api.ts";
import { ask, briefLines, briefToText, checklistToText, chosen, counts, deliverables, KINDS, questions, questionsToText, score, statusOf } from "../src/lib/brief.ts";
import { countHidden, mask } from "../src/lib/mask.ts";
import type { Claim, Project, Review } from "../src/lib/types.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const example: Review & { statuses: Record<string, string> } = read("../src/example.json");
const bakery = (): Project => structuredClone(toProject(example));
const claim = (over: Partial<Claim>): Claim => ({ id: "C90", field: "budget", value: "", deliverable: "", scope: "include", status: "confirmed", reasons: [], note: "", entry: 0, sentence_id: "S1", start: 0, end: 1, quote: "q", ...over });

test("browser and server hide the same contact details", () => {
  for (const [before, after] of read("./mask_cases.json")) assert.equal(mask(before), after);
  assert.equal(countHidden("a@b.co and 9876543210"), 2);
});

test("browser and server give the same labels", () => {
  for (const f of KINDS.website.fields) assert.equal(statusOf(bakery(), f.id), example.statuses[f.id]);
});

test("the bakery counts match the plan: 3 confirmed, 3 unclear, 6 missing", () => {
  assert.deepEqual(counts(bakery()), { confirmed: 3, unclear: 3, missing: 6, added: 0 });
});

test("the five bakery questions come in the planned order", () => {
  assert.deepEqual(chosen(bakery()).map((q) => [q.field.id, q.score]), [["budget", 6], ["deadline", 5], ["goal", 4], ["acceptance", 3], ["style", 3]]);
  assert.match(chosen(bakery())[0].text, /last site cost 20,000.*this time/);
  assert.match(chosen(bakery())[1].text, /What date is the Pongal sale/);
});

test("points for every decision match the plan", () => {
  const empty = { ...bakery(), claims: [] };
  const points = Object.fromEntries(KINDS.website.fields.map((f) => [f.id, score(empty, f)]));
  assert.deepEqual(points, { goal: 4, audience: 1, pages: 5, features: 6, content: 2, style: 3, deadline: 5, budget: 6, hosting: 2, acceptance: 3, approver: 1, support: 2 });
});

test("the brief has no open point as a fact", () => {
  const text = briefToText(bakery());
  assert.match(text, /Pages: Home, Menu and Contact pages/);
  assert.match(text, /Budget: To be confirmed/);
  assert.doesNotMatch(text, /20,000|modern|Pongal/);
  assert.equal(briefLines(bakery()).filter((l) => l.open).length, 9);
});

test("the checklist lists the four confirmed things", () => {
  assert.deepEqual(deliverables(bakery()).map((d) => d.name), ["Home page", "Menu page", "Contact page", "Cake order form"]);
  assert.match(checklistToText(bakery()), /\[ \] Home page\n {4}Done when: to be confirmed/);
});

test("lowering a label takes it out of the brief and puts a question in", () => {
  const p = bakery();
  p.claims = p.claims.map((c) => (c.field === "features" ? { ...c, status: "unclear", reasons: ["lowered"] } : c));
  assert.equal(deliverables(p).length, 3);
  assert.equal(chosen(p)[0].field.id, "features");
});

test("what the freelancer types is always marked", () => {
  const p = bakery();
  p.added.budget = "₹25,000 agreed by phone";
  assert.equal(statusOf(p, "budget"), "added");
  assert.match(briefToText(p), /₹25,000 agreed by phone \[added by the freelancer\]/);
  assert.ok(!questions(p).some((q) => q.field.id === "budget"));
});

test("an exclusion is recorded and never becomes a task", () => {
  const p = bakery();
  p.claims.push(claim({ field: "features", value: "online payments", deliverable: "online payments", scope: "exclude" }));
  assert.match(briefToText(p), /Not included: online payments/);
  assert.ok(!deliverables(p).some((d) => /payment/.test(d.name)));
});

test("a maybe stays out of the checklist but keeps its question", () => {
  const p = bakery();
  p.claims.push(claim({ field: "features", value: "blog", deliverable: "blog", status: "unclear", reasons: ["unsure", "later"], quote: "Maybe add a blog later" }));
  assert.ok(!deliverables(p).some((d) => /blog/i.test(d.name)));
  assert.match(ask(p, "features"), /Maybe add a blog later.*first version/);
  assert.equal(questions(p).find((q) => q.field.id === "features")!.score, 3);
});

test("a skipped question lets the next one in", () => {
  const p = { ...bakery(), skipped: ["style"] };
  assert.equal(chosen(p).length, 5);
  assert.ok(!chosen(p).some((q) => q.field.id === "style"));
  assert.match(questionsToText(p), /5 short questions/);
});

test("two dates are asked about with both quotes", () => {
  const p = { ...bakery(), claims: [claim({ field: "deadline", status: "unclear", reasons: ["conflict"], quote: "by 10 January" }), claim({ id: "C91", field: "deadline", status: "unclear", reasons: ["conflict"], quote: "by 15 January" })] };
  assert.equal(ask(p, "deadline"), "You wrote “by 10 January” and also “by 15 January”. Which one is right?");
});

test("a client's answer replaces the freelancer's own note", () => {
  const p = bakery();
  p.added = { budget: "₹30,000?", goal: "orders" };
  const reply = { ...example, entries: [...example.entries, "₹25,000"], claims: [...p.claims, claim({ entry: 1, value: "₹25,000" })] } as Review;
  const next = withReply(p, reply);
  assert.deepEqual(next.replaced, ["budget"]);
  assert.deepEqual(next.project.added, { goal: "orders" });
});

test("a poster project never asks about hosting", () => {
  const p: Project = { ...bakery(), kind: "design", claims: [] };
  const all = questions(p).map((q) => q.text).join(" ");
  assert.match(all, /A3/);
  assert.match(all, /PNG/);
  assert.doesNotMatch(all, /hosting|domain/);
});
