import assert from "node:assert/strict";
import { test } from "node:test";
import { halfChat, linesOf, readChat } from "../src/lib/chat.ts";

const WEB = `[10:32 am, 28/12/2026] Ravi: Hi bro, need a website for my bike rental shop
[10:33 am, 28/12/2026] Me: Sure, should it have online payment? I usually charge 25,000 rupees
[10:35 am, 28/12/2026] Ravi: Yes, payment venum.
And a booking page
[10:36 am, 28/12/2026] Ravi: my budget is 15k max`;

test("the client's lines are kept apart from ours, without names and times", () => {
  const chat = readChat(WEB)!;
  assert.deepEqual(chat.speakers, ["Ravi", "Me"]);
  const text = linesOf(chat, "Ravi");
  assert.equal(text, "Hi bro, need a website for my bike rental shop\nYes, payment venum.\nAnd a booking page\nmy budget is 15k max");
  assert.doesNotMatch(text, /25,000|2026|Ravi|10:3/);
});

test("Android and iPhone exports are read too", () => {
  const android = "28/12/26, 10:31 am - Messages and calls are end-to-end encrypted.\n28/12/26, 10:32\u202fam - +91 98765 43210: Need a logo: round\n28/12/26, 10:33 am - Me: <Media omitted>";
  assert.deepEqual(readChat(android), { speakers: ["+91 98765 43210"], lines: [{ who: "+91 98765 43210", text: "Need a logo: round" }] });
  const iphone = "\u200e[28/12/26, 10:32:15 AM] Asha: Need a poster\n\u200e[28/12/26, 10:33:01 AM] Me: Which size?\n[28/12/26, 10:34:00 AM] Asha: A3";
  assert.equal(linesOf(readChat(iphone)!, "Asha"), "Need a poster\nA3");
});

test("a chat copied from the middle of a message gets a warning", () => {
  assert.equal(halfChat("need a site\n" + WEB), true);
  for (const t of [WEB, "We need it by 28/12/2026, 10:30 am - sharp.", "28/12/2026, 10:30 am - Shop opening", "Budget: 20,000"]) assert.equal(halfChat(t), false, t);
});

test("normal text with a date or a colon is not a chat", () => {
  for (const t of ["We need it by 28/12/2026, 10:30 am - sharp.", "Budget: 20,000 rupees\nDeadline: 5 March", "Hi!\n[10:32 am, 28/12/2026] Ravi: need a website", ""]) assert.equal(readChat(t), null);
});
