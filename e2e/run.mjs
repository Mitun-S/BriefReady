// The real page in a real browser. Run "npm run build" first, then "npm run e2e".
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const PORT = 8765;
const URL_ = process.env.APP_URL ?? `http://127.0.0.1:${PORT}`;
const shots = "test-results";
mkdirSync(shots, { recursive: true });
const server = process.env.APP_URL ? null : spawn("python", ["e2e/server.py", String(PORT)], { stdio: "inherit" });
for (let i = 0; i < 60; i++) {
  if (await fetch(`${URL_}/api/health`).then((r) => r.ok).catch(() => false)) break;
  await new Promise((r) => setTimeout(r, 250));
}
const browser = await chromium.launch({ channel: process.env.BROWSER ?? "chrome" });
const BAKERY = "Hi, we need a modern website for our bakery. It should have Home, Menu and Contact pages, and a form for cake orders. Our last site cost 20,000. We want it quickly, before the Pongal sale. My sister will send the photos and text.";

async function page(size = { width: 1280, height: 860 }, url = URL_) {
  const context = await browser.newContext({ viewport: size, permissions: ["clipboard-read", "clipboard-write"] });
  const p = await context.newPage();
  p.setDefaultTimeout(10_000);
  p.errors = [];
  p.calls = [];  // every request, from the first one
  p.on("request", (r) => p.calls.push(r.url()));
  p.on("pageerror", (e) => p.errors.push(String(e)));
  p.on("console", (m) => m.type() === "error" && !/status of (4|5)/.test(m.text()) && p.errors.push(m.text()));
  p.on("dialog", (d) => d.accept());
  await p.goto(url);
  return p;
}
async function check(p, text) {
  await p.fill("#message", text);
  await p.click("text=Preview what will be sent");
  await p.check(".consent input");
  await p.click("text=Check this request");
}
// The clipboard is shared by all pages, so each test catches its own copy.
async function copied(p, button) {
  await p.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  await p.click(`text=${button}`);
  return p.evaluate(() => window.copied);
}
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

const tests = {
  async "paste, preview, check, copy"() {
    const p = await page();
    let sent = "";
    p.on("request", (r) => { if (r.url().endsWith("/api/review")) sent = r.postData(); });
    await p.fill("#message", `${BAKERY} Call 98765 43210.`);
    await p.click("text=Preview what will be sent");
    assert.match(await p.textContent(".sheet"), /Call \[phone hidden\]/);
    assert.ok(await p.isDisabled("text=Check this request"), "needs consent first");
    await p.check(".consent input");
    await p.click("text=Check this request");
    await p.waitForSelector(".decision");
    assert.ok(!sent.includes("98765"), "the phone number stays in the browser");
    assert.equal(await p.textContent(".counts"), "3 confirmed3 unclear6 missing");
    const q = await copied(p, "Copy questions");
    assert.match(q, /1\. You wrote “Our last site cost 20,000”\. What budget/);
    assert.equal(q.match(/^\d\./gm).length, 5);
    const b = await copied(p, "Copy brief");
    assert.match(b, /Budget: To be confirmed/);
    assert.ok(!b.includes("20,000"));
    assert.match(await copied(p, "Copy checklist"), /\[ \] Cake order form/);
    await p.screenshot({ path: `${shots}/desktop.png`, fullPage: true });
    return p;
  },
  async "a decision lights up its words, and a label can only go down"() {
    const p = await page();
    await p.click("text=See a finished example");
    await p.click("#d-budget .head");
    assert.equal(await p.textContent("mark.on"), "Our last site cost 20,000");
    await p.click("#d-features .head");
    assert.equal(await p.locator("#d-features .detail button", { hasText: /^Confirm/ }).count(), 0);
    await p.click("#d-features >> text=Lower to Unclear");
    assert.equal(await p.textContent("#d-features .tag"), "Unclear");
    assert.ok(!(await p.textContent(".todo")).includes("Cake order form"));
    await p.click("mark >> text=modern");
    assert.equal(await p.getAttribute("#d-style .head", "aria-expanded"), "true");
    return p;
  },
  async "the verdict and the three saved examples need no AI call"() {
    const p = await page();
    const calls = [];
    p.on("request", (r) => r.url().includes("/api/review") && calls.push(r.url()));
    for (const [button, blocked, stop] of [["See a finished example", "goal, deadline and budget", "20,000"], ["Finished, in Tamil and English", "goal, deadline and budget", "15,000"], ["Finished, for a poster", "goal, size, print or screen and deadline", "12 February"]]) {
      await p.click(`text=${button}`);
      assert.equal(await p.textContent(".verdict h2"), "Not ready to quote yet");
      assert.ok((await p.textContent(".verdict p")).includes(blocked), await p.textContent(".verdict p"));
      assert.ok((await p.textContent(".verdict table")).includes(stop));
      assert.ok(!(await copied(p, "Copy brief")).includes(stop));
      await p.click("text=New request");
    }
    assert.deepEqual(calls, []);
    await p.click("text=See a finished example");
    for (const [f, t] of [["goal", "More orders"], ["deadline", "10 January"], ["budget", "₹25,000"]]) {
      await p.click(`.verdict .link >> text=${f}`);
      await p.fill(`#own-${f}`, t);
      await p.click(`#d-${f} >> text=Save`);
    }
    assert.equal(await p.textContent(".verdict h2"), "Ready to quote");
    await p.setViewportSize({ width: 360, height: 740 });
    assert.ok(await fits(p), "the verdict fits on a phone");
    await p.locator(".verdict").screenshot({ path: `${shots}/verdict-phone.png` });
    return p;
  },
  async "typed answers are marked and close the question"() {
    const p = await page();
    await p.click("text=See a finished example");
    await p.click("#d-budget .head");
    await p.fill("#own-budget", "₹30,000 by phone");
    await p.click("#d-budget >> text=Save");
    assert.equal(await p.textContent("#d-budget .tag"), "Added by you");
    assert.match(await copied(p, "Copy brief"), /₹30,000 by phone \[added by the freelancer\]/);
    assert.ok(!(await p.textContent(".questions")).includes("20,000"));
    await p.fill(".todo input >> nth=0", "Priya has read it");
    assert.match(await copied(p, "Copy checklist"), /Done when: Priya has read it \[added by the freelancer\]/);
    await p.click(".ask >> text=Edit");
    await p.fill(".questions textarea >> nth=0", "When do you need it?");
    assert.match(await copied(p, "Copy questions"), /1\. When do you need it\?/);
    return p;
  },
  async "a reply closes only the budget"() {
    const p = await page();
    await check(p, BAKERY);
    await p.fill("#reply", "We can spend ₹25,000.");
    await p.check(".reply .consent input");
    await p.click("text=Check the reply");
    await p.waitForSelector(".reply .note");
    assert.match(await p.textContent(".reply .note"), /settled: budget\. 9 open decisions before, 8 now/);
    assert.equal(await p.textContent(".counts"), "4 confirmed2 unclear6 missing");
    assert.match(await p.textContent(".review .paper"), /Reply 1We can spend ₹25,000/);
    return p;
  },
  async "the client answers on a link, and only those answers count"() {
    const p = await page();
    await check(p, BAKERY);
    await p.waitForSelector(".decision");
    const link = await copied(p, "Copy answer link");
    const client = await page({ width: 360, height: 740 }, link);  // a fresh browser that never saw the start page
    await client.waitForSelector(".answer");
    assert.equal(await client.locator(".answer .questions textarea").count(), 5);
    assert.ok(await fits(client), "client page fits");
    assert.ok(await client.isDisabled("text=Copy my reply"));
    await client.fill("#a-budget", "We can spend ₹25,000.");
    await client.check(".questions li:nth-child(2) input");
    await client.screenshot({ path: `${shots}/client.png`, fullPage: true });
    assert.match(await client.textContent(".noted"), /PagesHome, Menu and Contact pages/);
    assert.ok(!/20,000|modern/i.test(await client.textContent(".noted")), "only confirmed points are listed");
    await client.fill("#wrong", "We have no menu yet");
    const reply = await copied(client, "Copy my reply");
    assert.equal(reply, "Budget: We can spend ₹25,000.\nDeadline: not decided yet\nCorrection: We have no menu yet");
    assert.ok(p.calls.some((u) => u.endsWith("/api/health")), "the counter sees calls on the normal page");
    assert.deepEqual(client.calls.filter((u) => u.includes("/api/")), [], "the client page calls no server route");
    assert.ok(client.calls.every((u) => !new URL(u).pathname.includes("answer") && !u.split("#")[0].includes(link.split("=")[1])), "the questions are not in any request");
    assert.deepEqual(client.errors, []);
    await p.fill("#reply", reply);
    await p.check(".reply .consent input");
    await p.click("text=Check the reply");
    await p.waitForSelector(".changes");
    assert.match(await p.textContent(".reply .note"), /sent a correction: “We have no menu yet”/);
    assert.equal(await p.textContent("#d-budget .tag"), "Confirmed");
    assert.equal(await p.textContent("#d-deadline .tag"), "Unclear");
    assert.match(await p.textContent(".changes"), /Budget: Unclear: “Our last site cost 20,000” → ₹25,000/);
    assert.match(await copied(p, "Copy changes"), /WHAT CHANGED: Bakery website/);
    await p.locator(".outputs").screenshot({ path: `${shots}/changes.png` });
    await client.goto("about:blank");
    await client.goto(link.slice(0, -20));
    await client.waitForSelector("text=This link is not complete");
    return p;
  },
  async "a WhatsApp chat: only the client's lines are sent"() {
    const p = await page();
    let sent = "";
    p.on("request", (r) => { if (r.url().endsWith("/api/review")) sent = r.postData(); });
    await p.click("text=WhatsApp chat");
    assert.ok(await p.isDisabled("text=Preview what will be sent"), "the client must be chosen first");
    await p.check(".who label:has-text('Ravi') input");
    await p.click("text=Preview what will be sent");
    const shown = await p.textContent("blockquote");
    assert.match(shown, /bike rental shop[^]*₹15,000 max/);
    assert.doesNotMatch(shown, /25,000|2026|Ravi|Me:/);
    await p.screenshot({ path: `${shots}/chat.png` });
    await p.check(".consent input");
    await p.click("text=Check this request");
    await p.waitForSelector(".decision");
    assert.doesNotMatch(sent, /25,000|28\/12|Ravi/);
    return p;
  },
  async "a refresh asks first, and text that is no project can still be checked"() {
    const p = await page();
    const asked = [];
    p.on("dialog", (d) => asked.push(d.type()));
    await check(p, BAKERY);
    await p.waitForSelector(".decision");
    await p.reload();
    assert.deepEqual(asked, ["beforeunload"]);
    await check(p, "What is the capital of France please");
    await p.click("text=App, video or other");
    await p.waitForSelector(".decision");
    assert.match(await p.textContent(".decisions"), /12 decisions[^]*Platform or format/);
    assert.equal(await p.textContent(".verdict h2"), "Not ready to quote yet");
    return p;
  },
  async "AI trouble, unrelated text and short text"() {
    const p = await page();
    await check(p, "Website");
    assert.match(await p.textContent("[role=alert]"), /very short/);
    await p.click("text=Edit message");
    const long = "We need a website with a contact form. ".repeat(110) + "Our budget is ₹30,000.";
    await p.fill("#message", "");
    await p.evaluate((t) => { document.querySelector("#message").focus(); document.execCommand("insertText", false, t); }, long);
    assert.equal(await p.inputValue("#message"), long, "a long message is never cut in silence");
    assert.match(await p.textContent("form [role=alert]"), /too long. Nothing was cut/);
    assert.ok(await p.isDisabled("text=Preview what will be sent"));
    await check(p, "What is the capital of France please");
    await p.waitForSelector("text=does not look like a request");
    await p.click("text=Edit message");
    await check(p, `FAIL ${BAKERY}`);
    await p.waitForSelector(".decision");
    assert.match(await p.textContent(".alert"), /Basic check.*no free calls left/);
    assert.match(await p.textContent(".counts"), /^0 confirmed/);
    return p;
  },
  async "phone layout, keyboard and saved draft"() {
    const p = await page({ width: 360, height: 740 });
    assert.ok(await fits(p), "start page fits");
    await p.keyboard.press("Tab");
    assert.equal(await p.evaluate(() => document.activeElement.textContent), "See a finished example");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".decision");
    assert.ok(await fits(p), "review page fits");
    await p.focus("#d-deadline .head");
    await p.keyboard.press("Enter");
    assert.equal(await p.textContent("mark.on"), "quickly, before the Pongal sale");
    assert.ok(await fits(p), "open decision fits");
    await p.screenshot({ path: `${shots}/phone.png`, fullPage: true });
    assert.equal(await p.evaluate(() => localStorage.length), 0);
    await p.check("text=Keep this draft on this device");
    await p.reload();
    await p.waitForSelector(".decision");
    await p.click("text=New request");
    await p.waitForSelector("#message");
    assert.equal(await p.evaluate(() => localStorage.length), 0);
    await p.screenshot({ path: `${shots}/phone-start.png`, fullPage: true });
    return p;
  },
};

let failed = 0;
await Promise.all(Object.entries(tests).map(async ([name, run]) => {
  try {
    const p = await run();
    assert.deepEqual(p.errors, []);
    console.log("ok  ", name);
  } catch (error) {
    failed++;
    console.log("FAIL", name, "\n", error.message);
  }
}));
await browser.close();
server?.kill();
process.exit(failed ? 1 : 0);
