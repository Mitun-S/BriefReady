// Takes fresh pictures of the app and builds BriefReady_CodersnextDoor_Final.pdf. Numbers come from the result files.
// Usage: npm run build && node slides/build.mjs [live address]
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const json = (f) => JSON.parse(readFileSync(f, "utf8"));
const LIVE = process.argv[2] ?? "";
const APP = "http://127.0.0.1:8766";
const server = spawn("python", ["e2e/server.py", "8766"], { stdio: "ignore" });
for (let i = 0; i < 60 && !(await fetch(`${APP}/api/health`).then((r) => r.ok).catch(() => false)); i++) await new Promise((r) => setTimeout(r, 250));
const browser = await chromium.launch({ channel: process.env.BROWSER ?? "chrome" });

async function shots() {
  const big = await (await browser.newContext({ viewport: { width: 1240, height: 535 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  await big.goto(APP);
  await big.setViewportSize({ width: 1240, height: 760 });
  await big.screenshot({ path: "docs/img/start.png" });
  await big.setViewportSize({ width: 1240, height: 535 });
  await big.click("text=See a finished example");
  await big.click("#d-budget .head");
  await big.evaluate(() => window.scrollTo(0, document.querySelector("#d-content").getBoundingClientRect().top + scrollY - 85));
  await big.screenshot({ path: "docs/img/review.png" });
  await big.click("#d-budget .head");
  await big.addStyleTag({ content: ".bar{position:static!important}" });
  const box = await big.evaluate(() => { const r = document.querySelector(".outputs").getBoundingClientRect(); return { x: 0, y: r.top + scrollY - 12, width: 1240, height: 535 }; });
  await big.screenshot({ path: "docs/img/copy.png", clip: box, fullPage: true });
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 })).newPage();
  await phone.goto(APP);
  await phone.screenshot({ path: "docs/img/phone.png" });

  // What will be sent, and the verdict of each saved example.
  const wide = await (await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  await wide.goto(APP);
  await wide.fill("#message", "We need a website for our bakery with a form for cake orders. Call me on 98765 43210 or write to orders@example.com.");
  await wide.click("text=Preview what will be sent");
  await wide.addStyleTag({ content: ".paste section{padding:20px 24px!important}" });
  await wide.locator(".paste section").screenshot({ path: "docs/img/preview.png" });
  await wide.click("text=Edit message");
  await wide.click("text=WhatsApp chat");
  await wide.check(".who label:has-text('Ravi') input");
  await wide.addStyleTag({ content: ".paste form{padding:20px 24px!important} .paste form>button,.paste form .spread{display:none!important} #message{height:190px}" });
  await wide.locator(".paste form").screenshot({ path: "docs/img/chat.png" });
  await wide.fill("#message", "");
  await wide.addStyleTag({ content: ".verdict{margin:0!important}" });
  for (const [name, button] of [["verdict", "See a finished example"], ["tamil", "Finished, in Tamil and English"], ["poster", "Finished, for a poster"]]) {
    await wide.click(`text=${button}`);
    await wide.locator(".verdict").screenshot({ path: `docs/img/${name}.png` });
    wide.once("dialog", (d) => d.accept());
    await wide.click("text=New request");
  }

  // The client's page on a phone, and the change record after the reply.
  const desk = await (await browser.newContext({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  await desk.goto(APP);
  await desk.click("text=See a finished example");
  await desk.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  await desk.click("text=Copy answer link");
  const link = await desk.evaluate(() => window.copied);
  await phone.goto("about:blank");
  await phone.goto(link);
  await phone.fill("#a-budget", "We can spend ₹25,000.");
  await phone.check(".questions li:nth-child(2) input");
  await phone.screenshot({ path: "docs/img/client.png" });
  await phone.fill("#wrong", "We have no Menu page yet, please leave it out.");
  await phone.locator(".noted").screenshot({ path: "docs/img/noted.png" });
  await desk.fill("#reply", "Budget: We can spend ₹25,000.\nDeadline: not decided yet");
  await desk.check(".reply .consent input");
  await desk.click("text=Check the reply");
  await desk.waitForSelector(".changes");
  await desk.addStyleTag({ content: ".bar{position:static!important} section[aria-labelledby=changed]{background:#f8f5ed;padding:20px 24px!important}" });
  await desk.locator("section[aria-labelledby=changed]").screenshot({ path: "docs/img/changes.png" });
}
await shots();
server.kill();

const img = (f) => pathToFileURL(`docs/img/${f}.png`).href;
const now = json("evaluation/results-layers.json");
const MODEL = process.env.MODEL ?? "gemini-3.5-flash-lite";
const live = [["Practice", `practice-${MODEL}`], ["Fresh", `fresh-${MODEL}`]].filter(([, f]) => existsSync(`evaluation/results-live-${f}.json`)).map(([name, f]) => ({ name, ...json(`evaluation/results-live-${f}.json`) }));
const q = now.quote_check_only, r = now.with_word_rules, ai = now.with_second_ai_check;
const counts = json("evaluation/test-counts.json");
const tag = (s) => `<span class="tag ${s.toLowerCase()}">${s}</span>`;
const pages = [];
const page = (crumb, title, body, foot = "", dark = false) =>
  pages.push(`<section class="${dark ? "dark" : ""}"><header><b>BriefReady</b><code>${crumb}</code><code class="no">FINAL / ${String(pages.length + 1).padStart(2, "0")}</code></header>${title ? `<h1>${title}</h1>` : ""}<div class="body">${body}</div><footer>${foot}</footer></section>`);
const card = (h, p) => `<div class="card"><h3>${h}</h3><p>${p}</p></div>`;
const row = (...cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
const bar = (label, n, max, cls = "") => `<div class="bar ${cls}"><span>${label}</span><div><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b></div>`;
const link = (u, t = u.replace(/^https:\/\//, "")) => `<a href="${u}">${t}</a>`;
const REPO = "https://github.com/Mitun-S/BriefReady";

const wider = json(`evaluation/results-live-wider-${MODEL}.json`);
const runs = [...live, wider];
const sum = (f) => runs.reduce((n, x) => n + f(x), 0);
const part = (key, i) => sum((x) => Number(x[key].match(/\d+/g)[i]));
const list = (items) => `<ul class="ticks">${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
const step = (n, who, h, p) => `<div class="step"><span>${n}</span><em>${who}</em><h3>${h}</h3><p>${p}</p></div>`;
const stat = (n, p) => `<div class="stat"><b>${n}</b><p>${p}</p></div>`;

page("BUILDWITHBOLD INDIA 2026 / FINAL ROUND", "", `<div class="two cover"><div><p class="big">BriefReady</p><p class="ask">Turn a vague client message into a clear project brief</p><p class="mint">It shows what the client confirmed, what is unclear and what is missing. Then it writes the questions to ask, before anyone names a price.</p>
<p class="links">${LIVE ? `<b>Live app</b> ${link(LIVE)}<br>` : ""}<b>Code</b> ${link(REPO)}</p></div>
<div class="quote"><q>Our last site cost 20,000. We want it quickly.</q><p class="strike">Budget for this site &nbsp; 20,000</p><p class="yes">Budget &nbsp; To be confirmed</p><p>What budget and currency apply this time?</p></div></div>
<p class="team"><b>CodersnextDoor</b><br>S. Mitun / Darshan Seenivasakumar / Gururajan Giridharan / Arjhun V.K.</p>`, "Sri Krishna College of Engineering and Technology, Coimbatore", true);

page("PROBLEM", "The price comes before the facts are clear", `<div class="two"><div class="card tall"><q class="lg">Build a modern website quickly.</q><h3>The freelancer prices</h3><p>Five pages and two weeks of work.</p><h3>The client expects</h3><p>An online shop, ready by Friday.</p><h3>The result</h3><p>Unpaid extra work, late delivery and arguments.</p></div>
<div><h3>What 20 public website requests left out</h3>${bar("Date or duration", 18, 20)}${bar("How work is checked", 16, 20)}${bar("Page names or count", 12, 20)}${bar("Who supplies content", 11, 20)}<p class="after"><b>None of the 20</b> gave all five basic details. 19 of them used vague words.</p></div></div>`, `The message is an example. The 20 requests are from ${link("https://www.freelancer.com/jobs/website-design", "Freelancer.com")}, 30 December 2026, marked with AI help. One site on one day, so a pattern, not a rate.`);

page("PROPOSED SOLUTION", "Paste the message. Get a brief you can trust", `<div class="three high"><div class="card"><h3>In</h3><p class="green">What the client wrote</p><p>An email, a message or a WhatsApp chat. In English, or mixed with Tamil or Hindi.</p><p>For websites, logos, posters, apps, videos and other freelance work.</p></div><div class="card"><h3>Check</h3><p class="green">12 decisions for each project</p><p>${tag("Confirmed")} The client's own words settle it.</p><p>${tag("Unclear")} Mentioned, but still open.</p><p>${tag("Missing")} Nobody said anything.</p></div><div class="card"><h3>Out</h3><p class="green">What the freelancer needs</p><p>Ready to quote, or not yet.</p><p>A project brief and a work checklist.</p><p>Up to five questions, most important first.</p></div></div><p class="lead"><b>For</b> freelancers, student teams and small agencies, and for the clients who answer them.</p>`, "The freelancer stays in control. BriefReady never sets a price and never contacts the client.");

page("WORKFLOW", "From a messy message to agreed work, in six steps", `<div class="steps">${step(1, "Freelancer", "Paste", "Adds the client's message. In a chat, picks who the client is.")}${step(2, "Freelancer", "Preview", "Sees the exact text, with phone numbers and emails hidden, and agrees to send it.")}${step(3, "BriefReady", "Check", "Labels 12 decisions and shows the client's words for each one.")}${step(4, "BriefReady", "Write", "Builds the brief, the checklist and up to five questions.")}${step(5, "Client", "Answer", "Opens one link, types short answers and corrects what is wrong. No login.")}${step(6, "Freelancer", "Update", "Pastes the reply. Answered points close, and every change is recorded.")}</div>`, "Steps 5 and 6 repeat, up to five replies, until the important points are settled.");

page("PRODUCT / REVIEW", "Every label shows the client's own words", `<img class="shot" src="${img("review")}" alt="The client's message on the left, decisions with labels on the right">`, "The live app with its saved example. Pick a decision, and its words light up in the message. “20,000” stays Unclear, because it was the price of the last site.");

page("PRODUCT / BRIEF AND QUESTIONS", "A brief, a checklist and questions, ready to copy", `<img class="shot" src="${img("copy")}" alt="The project brief on the left, five questions for the client on the right">`, "Open points stay “To be confirmed”. Anything the freelancer types is marked “added by you”.");

page("PRODUCT / CLIENT LINK", "The client answers on a phone, without an account", `<div class="two clientpage"><img class="cphone" src="${img("client")}" alt="The client's page on a phone"><div class="two loop"><div><h3>Short answers</h3><p>The client types a line, or ticks “Not decided yet”.</p><h3>A chance to correct</h3><p>The client sees what we noted, and can say what is wrong.</p><h3>A clear record</h3><p>The reply closes only the points it answers. Old and new answers stay side by side.</p></div><div><img class="cnoted" src="${img("noted")}" alt="What we understood so far, with a box for corrections"><img class="crecord" src="${img("changes")}" alt="The budget went from Unclear to 25,000 rupees"></div></div></div>`, "The questions travel inside the link, so no database is needed. The client copies the reply and sends it in the usual chat.");

page("KEY FEATURES", "What the live app does today", `<div class="two gap">${list(["WhatsApp chats: only the client's lines are used", "Three lists of 12 decisions, by type of project", "“Ready to quote”, or what blocks the start", "Points that look like facts, but are not, and why", "The client's words light up for each decision", "Headings count: “Not needed”, “Nice to have”", "English, mixed with common Tamil or Hindi words"])}${list(["A brief that the freelancer can edit", "A checklist with “done when” for each item", "Up to five ranked questions", "A client link with answers and corrections", "A record of what each reply changed", "Contact details hidden, with a preview and consent", "A marked word search when the AI is down"])}</div>`, `Try them at ${link(LIVE || REPO)}. Three finished examples open without the AI.`);

page("NOVELTY", "A real quote is not enough. It must settle the point", `<div class="newidea"><img class="shot" src="${img("verdict")}" alt="Not ready to quote yet. Modern, before the Pongal sale and 20,000 look like facts, but are not"><table class="tight">${[["", "Brief form", "One AI prompt", "BriefReady"], ["Code checks that each quote is real", "No", "No", "<b>Yes</b>"], ["Old prices and “maybe” stay open", "By hand", "Mostly", "<b>Rules and a second check</b>"], ["Who writes the brief", "The client", "The AI", "<b>Code, from checked points</b>"], ["Client reply updates the same brief", "By hand", "New prompt", "<b>Yes, with a record</b>"]].map((r, i) => i ? row(...r) : `<tr>${r.map((c) => `<th>${c}</th>`).join("")}</tr>`).join("")}</table></div><p class="lead"><b>The new idea:</b> doubt can lower a label, but only the client's words can confirm a point.</p>`, "“Brief form” means a blank form for the client. “One AI prompt” means a single careful prompt to the same Gemini model, which we tested.");

page("ARCHITECTURE", "The AI suggests. Code decides", `<div class="arch"><div class="card"><h3>Browser</h3><p class="green">React 19, TypeScript, Vite</p><p>Keeps only the client's chat lines</p><p>Hides contact details</p><p>Preview and consent</p><p>Builds the brief, checklist and questions</p></div><i>→<br>←</i><div class="card"><h3>Server</h3><p class="green">Python, FastAPI, Pydantic on Vercel</p><p>Hides contact details again</p><p>Finds each quote in the message</p><p>Applies the word rules</p><p>Compares answers and sets labels</p></div><i>→<br>←</i><div class="card"><h3>AI</h3><p class="green">Google Gemini Flash-Lite</p><p>Call 1 suggests points with quotes</p><p>Call 2 checks them, without seeing the first answer</p><p>Backup: a second Gemini model</p></div></div><div class="three small"><p><b>No database.</b> The message is used once. Logs never hold it.</p><p><b>No login.</b> A draft stays in the user's browser, if they want one.</p><p><b>If the AI fails,</b> a word search takes over. It confirms nothing.</p></div>`, "Each point carries its evidence: decision, value, sentence number and exact quote.");

page("TECHNICAL APPROACH", "Three checks must agree before a point is confirmed", `<div class="two"><div><h3>1 Is the quote real?</h3><p>It must be in the message, as whole words and whole numbers. “20,000” does not match “120,000”.</p><h3>2 Is there doubt?</h3><p>Rules in code look for old work, other people's projects, maybe, if, later, vague words, a missing currency and impossible dates.</p><h3>3 Does it prove the point?</h3><p>A second AI call reads the words again. Without a clear yes, the point stays Unclear.</p></div><div class="card"><h3>False confirmations on ${q.claims} trap claims</h3>${bar("Check 1 only", q.wrongly_confirmed, q.wrongly_confirmed, "bad")}${bar("Checks 1 and 2", r.wrongly_confirmed, q.wrongly_confirmed)}${bar("All three checks", ai.wrongly_confirmed, q.wrongly_confirmed)}<p class="after"><b>The price of being careful:</b> of ${q.should_be_confirmed} good claims, ${ai.correctly_confirmed} were still confirmed. The others become questions.</p></div></div>`, "Trap claims are tricky sentences that we wrote with AI help. Two rules were improved after we saw the first results.");

page("IMPACT AND BENEFITS", "Fewer surprises for both sides", `<div class="three high"><div class="card"><h3>Freelancers</h3><p>Know if it is safe to quote.</p><p>Ask the right questions at once, not one by one.</p><p>Have the client's words ready if there is a disagreement.</p></div><div class="card"><h3>Clients</h3><p>Get a few short questions in simple words.</p><p>Can correct a misunderstanding before work starts.</p><p>Need no account and no technical knowledge.</p></div><div class="card"><h3>Teams and agencies</h3><p>Copy one checklist with “done when” lines for everyone.</p><p>See what each client reply changed.</p><p>New members can follow the same 12 points.</p></div></div><p class="lead"><b>Social and economic value:</b> free to use, made for the way people in India write to each other, and most helpful to beginners who can't afford unpaid work.</p>`, "These are the benefits we expect. Next we will measure them: minutes needed and open points noticed, with and without BriefReady.");

page("FEASIBILITY", "It is live, it is tested, and it costs nothing to run today", `<div class="stats">${stat(`${sum((x) => x.wrongly_confirmed)} of ${sum((x) => x.decisions)}`, "decisions wrongly confirmed on the real AI")}${stat(`${part("supportable_facts_found", 0)} of ${part("supportable_facts_found", 1)}`, "clear facts found")}${stat(`${Math.min(...runs.map((x) => x.seconds_median))} to ${Math.max(...runs.map((x) => x.seconds_median))} s`, "typical time for one check")}${stat(counts.python + counts.browser_logic + counts.browser, "automatic tests, all passing")}</div><table class="tight risks"><tr><th>Risk</th><th>What we do about it</th></tr>${row("The AI makes a mistake", "Three checks, and the client's words beside every label for a last look")}${row("The AI is slow or its free limit is used up", "A second model, then a marked word search that confirms nothing")}${row("Private details in a message", "Contact details hidden twice, exact preview, consent, no database")}${row("Many users at once", "Paid Gemini and Vercel plans. The server keeps no projects, so more copies can run side by side")}</table>`, `Measured on ${sum((x) => x.requests)} made-up requests, written and labelled with AI help. Some of them helped us improve the app. Not yet an accuracy rate for real clients.`);

page("ROADMAP AND TEAM", "What comes next, and who builds it", `<div class="two gap"><div><h3>Next steps</h3><table class="tight roadmap">${row("<b>Now</b>", "The live app, free to try")}${row("<b>Next</b>", "Test with five freelancers, and with 25 to 40 real requests from outside the team")}${row("<b>Then</b>", "Own decision lists for videos and apps. More Indian languages")}${row("<b>Later</b>", "Voice notes and pictures. Shared projects for teams")}</table><h3 class="after">How it can earn money</h3><p>Free for single freelancers. A paid plan for agencies, with shared projects and their own lists of decisions.</p></div><div><h3>Team CodersnextDoor</h3><table class="people">${row("<b>S. Mitun</b>", "Team lead, AI verification")}${row("<b>Darshan Seenivasakumar</b>", "Backend, deployment")}${row("<b>Gururajan Giridharan</b>", "Frontend, accessibility")}${row("<b>Arjhun V.K.</b>", "Evaluation, documentation")}</table><p class="links after"><b>Live app</b> ${link(LIVE || REPO)}<br><b>Code</b> ${link(REPO)}</p></div></div>`, "Roles as planned in Round 1. Tools we used: Claude Code (AI coding assistant) wrote the code, tests and this PDF, directed by the team. ChatGPT helped with the plan. The app uses Google Gemini.");

const css = `@page{size:1280px 720px;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font:21px/1.42 "Segoe UI",sans-serif;color:#102a46;-webkit-print-color-adjust:exact}
section{width:1280px;height:720px;padding:28px 57px 26px;display:flex;flex-direction:column;break-after:page;overflow:hidden}header{display:flex;gap:60px;align-items:baseline;border-bottom:1px solid #d5dfe6;padding-bottom:14px}header b{font-size:20px}code{font:16px Consolas,monospace;color:#006e5c}.no{margin-left:auto}
h1{font-size:39px;line-height:1.2;margin:20px 0 18px}h3{font-size:23px;margin:0 0 5px}.body{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:20px}.body p{margin-bottom:14px}footer{border-top:1px solid #d5dfe6;padding-top:11px;font-size:17px;line-height:1.35;color:#3a5069;min-height:48px}
a{color:#006e5c}.dark{background:#102a46;color:#fff}.dark a,.dark code,.mint{color:#73e8bc}.dark header,.dark footer{border-color:#3a5069}.dark footer{color:#c9d6e2}
.two{display:grid;grid-template-columns:1fr 1fr;gap:54px;align-items:center}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:26px}.card{background:#f8f5ed;border-radius:12px;padding:22px 26px}.card p:last-child{margin:0}.high .card{min-height:300px}.green{color:#006e5c;font-weight:600}
q{font-family:Georgia,serif;font-style:italic;quotes:"“" "”"}.lg{display:block;font-size:34px;margin-bottom:26px}.lead{font-size:24px}.huge{font-size:62px;font-weight:700;color:#006e5c;line-height:1.1}.big{font-size:84px;font-weight:700;line-height:1}.ask{font-size:33px;font-weight:600;line-height:1.3}.mint{font-size:22px}.links{line-height:1.7}.team{font-size:20px}.team b{color:#73e8bc}
.quote{background:#f8f5ed;color:#102a46;border-radius:14px;padding:34px 38px;font-size:24px}.quote q{font-size:33px;line-height:1.35;display:block;margin-bottom:28px}.strike{color:#a3293d;text-decoration:line-through;font-weight:600}.yes{color:#006e5c;font-weight:700;font-size:27px}
.tag{display:inline-block;border-radius:6px;padding:2px 11px;font-weight:700;font-size:18px}.confirmed{background:#c2f1da;color:#00594a}.unclear{background:#ffe5a3;color:#7a4100}.missing{background:#fce1e1;color:#98243a}
table{width:100%;border-collapse:collapse}td,th{padding:13px 12px 13px 0;border-bottom:1px solid #d5dfe6;text-align:left;vertical-align:top}.dark td{border-color:#3a5069}.tight td,.tight th{padding:5px 10px 5px 0;font-size:18px}.people td{padding:9px 0}
.bar{display:grid;grid-template-columns:225px 1fr 42px;gap:14px;align-items:center;margin:11px 0;font-size:19px}.bar div{background:#eaeff3;border-radius:4px}.bar i{display:block;height:22px;background:#006e5c;border-radius:4px}.bar.bad i{background:#b2394c}.bar b{font-size:22px}
.shot{max-width:100%;max-height:484px;object-fit:contain;object-position:top;border:1px solid #d5dfe6;border-radius:10px;align-self:center}.anyproject{grid-template-columns:1.15fr 1fr;gap:36px}.anyproject p{font-size:19px;margin-bottom:10px}.anyproject .tight{margin-bottom:12px}.loop{grid-template-columns:1fr 1fr;gap:30px;align-items:center}.cnoted{width:100%;max-height:270px;object-fit:contain;object-position:left;margin-bottom:14px}.ticks{list-style:none}.ticks li{padding:9px 0 9px 34px;border-bottom:1px solid #d5dfe6;position:relative}.ticks li::before{content:"✓";position:absolute;left:4px;color:#006e5c;font-weight:700}.measured{grid-template-columns:1.7fr 1fr;gap:36px}.after{margin-top:14px}.changed td{padding:9px 14px 9px 0}.changed td:first-child{width:130px}.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:26px 34px}.step{background:#f8f5ed;border-radius:12px;padding:18px 22px;position:relative;min-height:205px}.step span{display:inline-block;width:40px;height:40px;border-radius:50%;background:#006e5c;color:#fff;font-weight:700;text-align:center;line-height:40px}.step em{float:right;font-style:normal;font-size:17px;color:#006e5c;padding-top:8px}.step h3{margin-top:10px}.step p{margin:0;font-size:19px}.step:not(:nth-child(3n))::after{content:"→";position:absolute;right:-29px;top:82px;font-size:25px;color:#006e5c}.newidea{display:grid;gap:14px;justify-items:center}.newidea .shot{max-height:232px}.newidea td,.newidea th{font-size:18px;padding:5px 12px 5px 0}.arch{display:grid;grid-template-columns:1fr 34px 1fr 34px 1fr;gap:12px;align-items:stretch}.arch i{align-self:center;text-align:center;font-style:normal;font-size:30px;color:#006e5c;line-height:1.3}.arch .card p{margin-bottom:8px;font-size:19px}.small p{font-size:19px;margin:0}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}.stat{background:#f8f5ed;border-radius:12px;padding:16px 20px}.stat b{font-size:35px;color:#006e5c}.stat p{margin:0;font-size:18px;line-height:1.3}.risks td:first-child{width:380px;font-weight:600}.risks td,.risks th{padding:8px 12px 8px 0}.roadmap td:first-child{width:80px}.roadmap td{padding:8px 0}.gap{align-items:start}.compare{grid-template-columns:1.55fr 1fr;gap:36px}.compare .tight td,.compare .tight th{padding:11px 12px 11px 0}.line{display:block;font-size:19px}.clientpage{grid-template-columns:225px 1fr;gap:48px}.cphone{width:225px;border:1px solid #d5dfe6;border-radius:14px}.crecord{width:100%;max-height:150px;object-fit:contain;object-position:left;margin-bottom:10px}.clientpage p{margin-bottom:9px;font-size:20px}`;
const doc = await browser.newPage();
await doc.goto(pathToFileURL("slides/build.mjs").href);
await doc.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>BriefReady, Team CodersnextDoor, final round</title><style>${css}</style></head><body>${pages.join("")}</body></html>`, { waitUntil: "load" });
await doc.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
const over = await doc.evaluate(() => [...document.querySelectorAll("section")].flatMap((s, i) => { const b = s.querySelector(".body"); return b.scrollHeight > b.clientHeight + 1 ? [`page ${i + 1}: ${b.scrollHeight - b.clientHeight}px too tall`] : []; }));
console.log(over.length ? over.join("\n") : "every page fits");
await doc.pdf({ path: "BriefReady_CodersnextDoor_Final.pdf", width: "1280px", height: "720px", printBackground: true, tagged: true });
await browser.close();
