import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { toProject, withReply } from "../src/lib/api.ts";
import { ask, briefLines, briefToText, changes, checklistToText, chosen, counts, deliverables, historyToText, KINDS, questions, questionsToText, score, statusOf, stopped, verdict } from "../src/lib/brief.ts";
import { answerLink, correctionIn, readLink, replyText, START } from "../src/lib/link.ts";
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

const hashOf = (p: Project) => new URL(answerLink(p, "https://x.test/?a=1#old")).hash;
const pack = (data: unknown) => START + Buffer.from(JSON.stringify(data)).toString("base64url");

test("an answer link carries the chosen questions, also in Tamil and with emoji", () => {
  const p = { ...bakery(), title: "பேக்கரி 🍰", questions: { goal: "உங்கள் <b>இலக்கு</b> என்ன? 🎂" } };
  const back = readLink(hashOf(p))!;
  assert.equal(back.title, "பேக்கரி 🍰");
  assert.deepEqual(back.questions.map((q) => [q.field, q.text]), chosen(p).map((q) => [q.field.id, q.text]));
  assert.equal(new URL(answerLink(p, "https://x.test/?a=1#old")).search, "?a=1");
  assert.equal(answerLink({ ...p, skipped: KINDS.website.fields.map((f) => f.id) }, "https://x.test/"), "");
});

test("a broken or changed link opens nothing", () => {
  const good = [1, "website", "T", [["goal", "Why?"]]];
  assert.ok(readLink(pack(good)));
  const bad = [[2, "website", "T", [["goal", "Why?"]]], [1, "__proto__", "T", [["goal", "Why?"]]], [1, "website", "T".repeat(61), [["goal", "Why?"]]], [1, "website", "T", []],
    [1, "website", "T", [["password", "Your password?"]]], [1, "website", "T", [["goal", "a"], ["goal", "b"]]], [1, "website", "T", [["goal", "x".repeat(501)]]], [1, "website", "T", [["goal", 5]]], null, {}];
  for (const b of bad) assert.equal(readLink(pack(b)), null, JSON.stringify(b)?.slice(0, 60));
  for (const h of ["", "#answer=", "#answer=%%%", hashOf(bakery()).slice(0, -9), START + "A".repeat(20_000)]) assert.equal(readLink(h), null);
});

test("the client's reply names each decision and leaves empty answers out", () => {
  const asked = readLink(hashOf(bakery()))!;
  assert.equal(replyText(asked, { budget: " ₹25,000 for this site \n", goal: "More orders.\nAlso calls\nand visits", style: "  " }, { deadline: true }),
    "Budget: ₹25,000 for this site\nDeadline: not decided yet\nGoal: More orders. Also calls; and visits");
});

test("the change record lists only what the reply changed", () => {
  const before = bakery();
  const claims = before.claims.map((c) => (c.field === "budget" ? { ...c, status: "resolved" as const } : c));
  const after = { ...before, entries: [...before.entries, "We can spend ₹25,000. Logo: maybe."], claims: [...claims, claim({ value: "₹25,000", quote: "₹25,000", entry: 1 })] };
  const made = changes(before, after, "1 January 2027");
  assert.deepEqual(made, [{ reply: 1, date: "1 January 2027", field: "budget", label: "Budget", before: "Unclear: “Our last site cost 20,000”", after: "₹25,000", quote: "₹25,000" }]);
  assert.match(historyToText({ ...after, history: made }), /Reply 1, 1 January 2027\. Budget: Unclear.*→ ₹25,000\n {3}Client: “₹25,000”/);
  assert.equal(historyToText(before), "");
});

test("the verdict names what blocks the start", () => {
  const p = bakery();
  assert.deepEqual([verdict(p, "ai").ready, verdict(p, "ai").blocking.map((f) => f.id), verdict(p, "ai").smaller], [false, ["goal", "deadline", "budget"], 6]);
  const typed = { ...p, added: { goal: "orders", deadline: "10 January", budget: "₹25,000" } };
  assert.deepEqual([verdict(typed, "ai").ready, verdict(typed, "ai").smaller], [true, 6]);
  assert.equal(verdict(typed, "basic").ready, false);
  const partly = { ...typed, claims: [...p.claims, claim({ id: "C91", field: "features", status: "unclear", reasons: ["later"], quote: "maybe a blog" })] };
  assert.equal(verdict(partly, "ai").ready, true);
  assert.equal(statusOf(partly, "features"), "unclear");
});

test("the comparison shows the AI's own words, and only where our checks said no", () => {
  const p = bakery();
  assert.deepEqual(stopped(p).map((s) => [s.field.id, s.trusted, s.ours]), [["style", "Modern", "To be confirmed"], ["deadline", "Before the Pongal sale", "To be confirmed"], ["budget", "20,000", "To be confirmed"]]);
  assert.ok(stopped(p).every((s) => s.why));
  assert.deepEqual(stopped({ ...p, claims: p.claims.map((c) => ({ ...c, said: "" })) }), []);
  assert.equal(stopped({ ...p, added: { budget: "₹25,000" } }).length, 2);
});

test("the client link lists only confirmed points, and a correction travels in the reply", () => {
  const p = { ...bakery(), added: { goal: "typed by the freelancer" } };
  const asked = readLink(hashOf(p))!;
  assert.deepEqual(asked.facts.map((f) => f.label), ["Pages", "Features", "Photos and text"]);
  const reply = replyText(asked, { budget: "₹25,000" }, {}, "No Menu page.\nWe have no menu yet");
  assert.match(reply, /^Budget: ₹25,000\nCorrection: No Menu page. We have no menu yet$/);
  assert.equal(correctionIn(reply), "No Menu page. We have no menu yet");
  assert.equal(correctionIn("Budget: ₹25,000"), "");
});

test("a link made before corrections existed still opens", () => {
  const old = Buffer.from(JSON.stringify([1, "website", "T", [["goal", "Why?"]]])).toString("base64url");
  assert.deepEqual(readLink(START + old)!.facts, []);
  const bad = Buffer.from(JSON.stringify([1, "website", "T", [["goal", "Why?"]], [["password", "x"]]])).toString("base64url");
  assert.equal(readLink(START + bad), null);
});

test("questions fit the kind of project", () => {
  const app: Project = { ...bakery(), kind: "project", claims: [] };
  const all = questions(app).map((q) => q.text).join(" ");
  assert.match(all, /Android/);
  assert.doesNotMatch(all, /\bsite\b|hosting|Can you tell me more/);
  const style = claim({ id: "C90", field: "style", status: "unclear", reasons: ["vague"], quote: "modern" });
  assert.doesNotMatch(ask({ ...app, claims: [style] }, "style"), /layout/);
});
