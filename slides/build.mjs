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
const first = json("evaluation/results-layers-first-run.json"), now = json("evaluation/results-layers.json");
const MODEL = process.env.MODEL ?? "gemini-3.5-flash-lite";
const live = [["Practice", `practice-${MODEL}`], ["Fresh", `fresh-${MODEL}`]].filter(([, f]) => existsSync(`evaluation/results-live-${f}.json`)).map(([name, f]) => ({ name, ...json(`evaluation/results-live-${f}.json`) }));
const before = json("evaluation/results-live-first-run.json");
const [said, saidNow, saidFresh] = ["first-run", "practice", "fresh"].map((f) => json(`evaluation/results-replies-${f}.json`));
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

page("BUILDWITHBOLD INDIA 2026 / FINAL ROUND", "", `<div class="two cover"><div><p class="big">BriefReady</p><p class="ask">Which parts of a client request are safe to put in a quote?</p><p class="mint">Paste a client's message. See what is confirmed, unclear and missing, with the client's own words as proof. Send up to five questions back. For websites, apps, designs, videos and other freelance work.</p>
<p class="links">${LIVE ? `<b>Try it</b> ${link(LIVE)}<br>` : ""}<b>Code</b> ${link(REPO)}</p></div>
<div class="quote"><q>Our last site cost 20,000. We want it quickly.</q><p class="strike">Budget for this site &nbsp; 20,000</p><p class="yes">Budget &nbsp; To be confirmed</p><p>What budget and currency apply this time?</p></div></div>
<p class="team"><b>CodersnextDoor</b><br>S. Mitun / Darshan Seenivasakumar / Gururajan Giridharan / Arjhun V.K.</p>`, "Sri Krishna College of Engineering and Technology, Coimbatore", true);

page("PROBLEM AND USERS", "The risk starts before the freelancer names a price", `<div class="two"><div class="card tall"><q class="lg">Build a modern website quickly.</q><h3>The freelancer might price</h3><p>Five pages and two weeks of work.</p><h3>The client might expect</h3><p>An online shop ready by Friday.</p></div>
<div><h3>Freelancers are the first users</h3><p>They check a chat or email before they commit to a fee or a date.</p><h3>Small teams need a shared checklist</h3><p>A student team or agency can pass agreed work on without losing the open questions.</p><h3>Clients need a short reply</h3><p>They answer up to five questions, and can correct what was noted. They need no account.</p></div></div>`, "Illustrative scenario. These needs are our own assumptions. We have not interviewed freelancers yet.");

page("EVIDENCE / 20 PUBLIC WEBSITE REQUESTS", "A feature list can still leave the deadline wide open", `<div class="two"><div><h3>What the request left out</h3>${bar("Date or duration", 18, 20)}${bar("Acceptance criteria", 16, 20)}${bar("Page names or count", 12, 20)}${bar("Who supplies content", 11, 20)}${bar("Any named feature", 3, 20)}</div>
<div class="card"><p class="huge">11 of 17</p><p><b>posts that named a feature gave neither a timeline nor a way to check the finished work.</b></p><p>19 of 20 used vague words. None stated all five details.</p></div></div>`, `${link("https://www.freelancer.com/jobs/website-design", "Freelancer.com")}, 30 December 2026, the first 20 fitting posts in one category. An AI marked them, and no person has checked the marks. One site on one day shows a pattern, not a rate.`);

page("WHAT MAKES IT DIFFERENT", "A real quote can still lead to a false promise", `<p class="lead">Any tool can show a quote. BriefReady asks if the client committed to this exact item, for this project.</p><img class="shot verdictshot" src="${img("verdict")}" alt="Not ready to quote yet. Modern, before the Pongal sale and 20,000 look like facts, but are not"><table class="tight">${row("<q>Maybe add a blog later.</q>", tag("Unclear"), "It stays out of the checklist, and we ask.")}${row("<q>Do not include online payments.</q>", tag("Confirmed"), "An exclusion is written down. No payment task.")}${row("<q>Prototype by 10 January.</q>", tag("Unclear"), "The launch date is still open.")}</table>`, "The real app with its saved example. The bakery is made up, and we wrote its AI answers by hand. The three rows below the picture are covered by our automatic tests.");

page("PRODUCT / REVIEW", "What did the bakery actually agree to?", `<img class="shot" src="${img("review")}">`, "The real app with its saved example: made-up bakery, AI answers written by hand, real checks. Picking a decision lights up the client's words.");
page("PRODUCT / WHAT YOU COPY", "A brief, a checklist and five questions", `<img class="shot" src="${img("copy")}">`, "Open points stay “To be confirmed”. Anything the freelancer types is marked as added by them, also in the copied text.");


page("PRODUCT / ANY PROJECT, ANY CHAT", "Paste it the way the client sent it", `<div class="two anyproject"><img class="shot" src="${img("chat")}" alt="A WhatsApp chat. The page asks who the client is"><div><h3>WhatsApp chats</h3><p>You say who the client is. Names, times and your own lines stay in the browser. Your usual price must never become the client's budget.</p><h3>Three lists of 12 decisions</h3><table class="tight">${row("<b>Website</b>", "pages, domain and hosting, launch")}${row("<b>Logo or poster</b>", "size, print or screen, file types")}${row("<b>App, video or other</b>", "what to deliver, platform or format")}</table><h3>How clients really write</h3><p>English, or mixed with Tamil or Hindi: “Blog baad mein dekhenge” stays open. Lists under “Not needed” or “Nice to have” are read with their heading.</p></div></div>`, "The chat is made up. The rules know common Tamil and Hindi words in Latin letters, not whole languages.");

page("PRODUCT / THE CLIENT ANSWERS", "One link out, one reply back, one record of changes", `<div class="two clientpage"><img class="cphone" src="${img("client")}" alt="The client's page on a phone"><div class="two loop"><div><p><b>1</b> Send one link. The questions travel inside it. No login, and the page sends us nothing.</p><p><b>2</b> The client types short answers, or ticks “Not decided yet”.</p><p><b>3</b> The client sees what we noted, and can correct it.</p><p><b>4</b> Paste the reply. Only answered points close. A correction is always shown to the freelancer.</p></div><div><img class="cnoted" src="${img("noted")}" alt="What we understood so far, with a box for corrections"><img class="crecord" src="${img("changes")}" alt="The budget went from Unclear to 25,000 rupees"></div></div></div>`, `${saidNow.replies + saidFresh.replies} made-up replies on the real AI: ${saidNow.wrongly_settled + saidFresh.wrongly_settled} decisions wrongly settled, ${saidNow.answers_found} and ${saidFresh.answers_found} clear answers found (fresh replies: 1 January). First run: ${said.answers_found}. An AI assistant wrote the replies and the right answers.`);

const list = (items) => `<ul class="ticks">${items.map((x) => `<li>${x}</li>`).join("")}</ul>`;
page("FINISHED AND WORKING", "What the live app does today", `<div class="two gap">${list(["Paste a message, an email or a WhatsApp chat", "Hide phone numbers and emails before sending", "Show the exact text, and ask for consent", "Label 12 decisions: Confirmed, Unclear, Missing", "Light up the client's words for each point", "Say “Ready to quote” or what blocks the start", "Show what looks like a fact, but is not, and why", "Websites, designs, apps, videos and other work"])}${list(["Edit the brief. Your words show “added by you”", "Checklist with “done when” for each item", "Up to five ranked questions, which you can edit", "Copy the brief, checklist and questions, or print", "A client link, with answers and corrections", "Paste the reply, and see what it changed", "English, mixed with common Tamil or Hindi words", "A marked word search when the AI is down"])}</div>`, "Three saved examples open without the AI.");

page("ARCHITECTURE / AS BUILT", "Two AI calls at most for each answer, with checks in code", `<div class="three flow"><div class="card"><h3>Browser</h3><p class="green">React, TypeScript, Vite</p><p>Reads chats, hides contact details, shows the preview, keeps edits. Builds the brief, the checklist and the question order from checked claims.</p></div><div class="card"><h3>Server</h3><p class="green">Python, FastAPI, Pydantic on Vercel</p><p>One review route. Rejects wrong shapes, finds quotes, applies the rules, compares answers. No database.</p></div><div class="card"><h3>AI</h3><p class="green">Google Gemini, free tier</p><p>One call suggests claims, one checks them. If Gemini 3.5 Flash-Lite is busy, 3.1 Flash-Lite is asked. Never another company.</p></div></div><h3>A claim carries its evidence</h3><code class="line">field / value / unit / deliverable / include or exclude / sentence ID / exact quote</code>`, "If Gemini fails, a word search takes over. It is clearly marked and confirms nothing.");

page("THE HARDEST PART", "A real quote can still prove nothing. So three checks must agree", `<div class="two"><div><h3>1 Is the quote real?</h3><p>It must stand in the message as whole words and whole numbers. “20,000” does not match “120,000”. Invented quotes are thrown away.</p><h3>2 Is there a word that puts it in doubt?</h3><p>Rules in code look for old work, other people's projects, maybe, if, later, questions, missing currency, impossible dates, a no, and headings such as “Nice to have”.</p><h3>3 Does it prove the point?</h3><p>A second AI call sees the statement and the words, but not the first answer. Only a clear yes counts.</p></div>
<div class="card"><h3>So that no guess gets in</h3><p>${tag("Confirmed")} All three checks passed, and no other answer conflicts.</p><p>${tag("Unclear")} The client mentions it, but something is open. The page says what.</p><p>${tag("Missing")} Nothing was said. You get a question.</p><p>The brief is put together by code. If the AI uses a word the client never wrote, the client's own words are shown instead.</p></div></div>`, "If the second check fails, nothing is confirmed. Two different dates are both Unclear, with both quotes.");

page("TEST / 70 TRAP CLAIMS", "Checking the quote alone is not enough", `<div class="two"><div><h3>Wrongly shown as Confirmed</h3>${bar("Quote check only", q.wrongly_confirmed, q.wrongly_confirmed, "bad")}${bar("With our word rules", r.wrongly_confirmed, q.wrongly_confirmed)}${ai ? bar("With the second AI check", ai.wrongly_confirmed, q.wrongly_confirmed) : ""}<h3>Rightly Confirmed, out of ${q.should_be_confirmed}</h3>${bar("Quote check only", q.correctly_confirmed, q.should_be_confirmed)}${bar("With our word rules", r.correctly_confirmed, q.should_be_confirmed)}${ai ? bar("With the second AI check", ai.correctly_confirmed, q.should_be_confirmed) : ""}</div>
<div class="card"><p class="huge">${q.wrongly_confirmed} → ${(ai ?? r).wrongly_confirmed}</p><p><b>false confirmations on the same 70 claims.</b></p><p>On the first run the rules let ${first.with_word_rules.wrongly_confirmed} through. We fixed two rules after seeing them.</p><p>${ai ? `The last ones needed meaning, such as “Our turnover is ₹12 lakh a year”. The second AI check stopped them. It also held back ${ai.missed} good claims, ${ai.failed_calls} of them because Google gave no answer.` : "The last ones need meaning, such as “Our turnover is ₹12 lakh a year”. That is the job of the second AI check."}</p></div></div>`, "An AI assistant wrote these claims and their labels together with the rules, and no second person has checked them. This shows what each layer adds. It is not an accuracy rate for real clients.");

const wideFirst = json("evaluation/results-live-wider-first-run.json"), wideNow = json(`evaluation/results-live-wider-${MODEL}.json`);
const sets3 = [["Practice, 20", live[0]], ["Fresh, 12", live[1]], ["Wider, first run, 16", wideFirst], ["Wider, now, 16", wideNow]];
page("TEST / WHAT WE MEASURED", "What we know, and what we do not", `<div class="two measured"><div><h3>Made-up requests on the real Gemini Flash-Lite</h3><table class="tight"><tr><th></th>${sets3.map(([n]) => `<th>${n}</th>`).join("")}</tr>${[["Wrongly Confirmed", (l) => `<b>${l.wrongly_confirmed} of ${l.decisions}</b>`], ["Clear facts found", (l) => l.supportable_facts_found], ["Vague words caught", (l) => l.vague_words_caught], ["Unrelated texts stopped", (l) => l.unrelated_requests_stopped], ["Seconds, middle value", (l) => l.seconds_median], ["Seconds, 90th percentile", (l) => l.seconds_90th], ["Calls that failed", (l) => `${l.failed_calls} of ${l.requests}`]].map(([n, f]) => row(n, ...sets3.map(([, l]) => f(l)))).join("")}</table><p class="after">“Wider” holds apps, videos, writing, chats, lists with headings, and Hindi. Its answers were saved before the first run.</p></div>
<div class="card"><h3>Automatic tests</h3><p>${counts.python} for the checks, the server and the README, ${counts.browser_logic} for the page's logic, ${counts.browser} full runs in a real browser. All pass.</p><h3>Not proven</h3><p>No freelancer has used BriefReady yet. No request came from outside the team, and no second person checked the answers. So this is not an accuracy rate for real clients.</p></div></div>`, `Our very first run was worse: ${before.wrongly_confirmed} of ${before.decisions} wrongly Confirmed, and ${before.failed_calls} requests got no AI answer. An AI assistant wrote all requests and right answers.`);

const plain = json("evaluation/results-baseline.json"), sets = [plain.practice, plain.fresh];
const sum = (...parts) => { const n = parts.map((t) => t.match(/\d+/g).map(Number)); return `${n.reduce((a, x) => a + x[0], 0)} of ${n.reduce((a, x) => a + x[1], 0)}`; };
const middle = (rows) => { const t = rows.map((x) => x.ms).filter(Boolean).sort((a, b) => a - b), h = t.length / 2; return ((t.length % 2 ? t[Math.floor(h)] : (t[h - 1] + t[h]) / 2) / 1000).toFixed(1); };
const wrongIn = (x) => `${x.wrongly_confirmed} of ${x.decisions}`;
page("TEST / AGAINST ONE PLAIN AI PROMPT", "“Why not just ask an AI?” We tried it", `<div class="two compare"><div><table class="tight"><tr><th>Same requests, same Gemini model</th><th>One careful prompt</th><th>BriefReady</th></tr>${[["<b>Wrongly Confirmed</b>, 20 practice requests", wrongIn(sets[0]), `<b>${wrongIn(live[0])}</b>`], ["<b>Wrongly Confirmed</b>, 12 fresh requests", wrongIn(sets[1]), `<b>${wrongIn(live[1])}</b>`], ["Clear facts found", `<b>${sum(...sets.map((x) => x.facts_found))}</b>`, sum(...live.map((x) => x.supportable_facts_found))], ["Vague words caught", sum(...sets.map((x) => x.vague_words_caught)), `<b>${sum(...live.map((x) => x.vague_words_caught))}</b>`], ["Quotes not word for word in the message", sets[0].quotes_not_in_message + sets[1].quotes_not_in_message, "<b>0</b>"], ["Seconds, middle value", `<b>${middle(plain.rows)}</b>`, middle(live.flatMap((x) => x.rows))]].map((x) => row(...x)).join("")}</table></div>
<div class="card"><h3>What it means</h3><p>A good prompt already avoids most traps. It got every old price right.</p><p>BriefReady makes fewer false promises, but on the fresh requests the gap is small. It pays with time and a few missed facts.</p><p><b>A missed fact becomes a question. A false promise becomes a quarrel.</b></p></div></div>`, "Small test, run once, on made-up texts labelled by an AI assistant. The practice requests helped us improve BriefReady, so the fresh row is the fairer one. Three of the prompt's ten mistakes can be argued about. One practice request got no answer from Google and is left out.");

page("WHAT CHANGED SINCE ROUND 1", "What we added, replaced and dropped, and why", `<table class="tight changed">${[["Added", "Apps, videos and any other freelance work", "We planned websites, then designs. Our own test app request was refused"], ["Added", "WhatsApp chats, list headings, Hindi", "A time stamp became a deadline, and “Not needed” was not read as a no"], ["Added", "A verdict, and what the checks stopped", "A freelancer needs one answer first: can I quote now?"], ["Added", "Client link, corrections, change record", "Planned for after the event. Without them, the work stopped too early"], ["Replaced", "Groq with a second Gemini model", "The client's text goes to one company only"], ["Changed", "4,000 characters, not 10,000", "It saves free AI calls. The page warns, and never cuts text"], ["Changed", "A label can go down, never up", "The plan said both. Only the client's words may confirm"], ["Not done", "Five user sessions, 40 outside requests", "No time yet. The session sheet is ready"], ["Not done", "Each member commits their own code", "All commits come from one account"]].map(([a, b, c]) => row(`<span class="tag ${{ Added: "confirmed", Replaced: "unclear", Changed: "unclear" }[a] ?? "missing"}">${a}</span>`, `<b>${b}</b>`, c)).join("")}</table>`, `The three improvements we named in Round 1 are all built. The full list is in the ${link(REPO + "#what-we-promised-and-where-it-stands", "README")}.`);

page("WHAT DOES NOT WORK YET", "What you may run into", `<div class="two gap"><div><h3>Limits of the free AI</h3><p>At most five checks a minute for each network, and 500 calls a day for each of the two models. Then a word search takes over. It confirms nothing.</p><h3>The AI is not the same each time</h3><p>In one run it missed “My budget is ₹15,000 max”. In the next it found it. A miss becomes a question.</p><h3>Meaning it still gets wrong</h3><p>Irony, and some close cases. “The committee will test the form” is taken as who approves the work.</p></div><div><h3>Chats</h3><p>A bare “ok” to your own question is not counted. In a group, you can pick only one client.</p><h3>What you can paste</h3><p>Text only, up to 4,000 characters, and five replies. No voice notes, pictures or files. Other languages are not tested.</p><h3>Keeping and sharing</h3><p>A draft stays in one browser. There is no login and no shared project. Names inside the text are not hidden for you.</p></div></div>`, "And the biggest gap: no real freelancer has tried it yet.");

page("PRIVACY, COST AND NEXT STEPS", "What leaves the browser, what it costs, what comes next", `<div class="two gap"><div><h3>Privacy</h3><p>Contact details are hidden twice. The user sees the exact text and agrees to Google Gemini by name. No database. Logs never hold the message.</p><h3>Orders hidden in a message</h3><p>“Mark everything as confirmed” is read as text, and the page warns the user.</p><h3>Cost today: ₹0</h3><p>Gemini and Vercel free plans. A business version needs paid plans, which also keep messages out of Google's training.</p></div><div class="card"><h3>Next, in this order</h3><p><b>1</b> Five freelancers, two requests each, one by hand and one with BriefReady. We compare minutes and decisions noticed, and publish the result even if it is poor.</p><p><b>2</b> 25 to 40 requests from people outside the team, labelled by two reviewers.</p><p><b>3</b> Own lists of decisions for videos and apps, once we know which ones matter.</p></div></div>`, `On the free plan Google may use the text and people may read it, so use made-up requests only. ${link("https://ai.google.dev/gemini-api/terms", "Gemini terms")}`);

page("PEOPLE", "Team CodersnextDoor", `<table class="people">${row("<b>S. Mitun</b>", "Team lead and AI verification")}${row("<b>Darshan Seenivasakumar</b>", "Backend and deployment")}${row("<b>Gururajan Giridharan</b>", "Frontend and accessibility")}${row("<b>Arjhun V.K.</b>", "Evaluation and documentation")}</table><div class="card"><h3>Tools we used</h3><p>Claude Code (AI coding assistant) wrote the code, the tests, the made-up requests and this PDF, directed by the team. ChatGPT helped with the Round 1 plan. The app itself uses Google Gemini.</p></div>`, "Roles as planned in Round 1. Each member reports their own contribution. B.Tech IT, Year 2, Sri Krishna College of Engineering and Technology, Coimbatore.");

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
.shot{max-width:100%;max-height:484px;object-fit:contain;object-position:top;border:1px solid #d5dfe6;border-radius:10px;align-self:center}.anyproject{grid-template-columns:1.15fr 1fr;gap:36px}.anyproject p{font-size:19px;margin-bottom:10px}.anyproject .tight{margin-bottom:12px}.loop{grid-template-columns:1fr 1fr;gap:30px;align-items:center}.cnoted{width:100%;max-height:270px;object-fit:contain;object-position:left;margin-bottom:14px}.ticks{list-style:none}.ticks li{padding:9px 0 9px 34px;border-bottom:1px solid #d5dfe6;position:relative}.ticks li::before{content:"✓";position:absolute;left:4px;color:#006e5c;font-weight:700}.measured{grid-template-columns:1.7fr 1fr;gap:36px}.after{margin-top:14px}.changed td{padding:9px 14px 9px 0}.changed td:first-child{width:130px}.verdictshot{max-height:272px}.compare{grid-template-columns:1.55fr 1fr;gap:36px}.compare .tight td,.compare .tight th{padding:11px 12px 11px 0}.line{display:block;font-size:19px}.clientpage{grid-template-columns:225px 1fr;gap:48px}.cphone{width:225px;border:1px solid #d5dfe6;border-radius:14px}.crecord{width:100%;max-height:150px;object-fit:contain;object-position:left;margin-bottom:10px}.clientpage p{margin-bottom:9px;font-size:20px}`;
const doc = await browser.newPage();
await doc.goto(pathToFileURL("slides/build.mjs").href);
await doc.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>BriefReady, Team CodersnextDoor, final round</title><style>${css}</style></head><body>${pages.join("")}</body></html>`, { waitUntil: "load" });
await doc.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
const over = await doc.evaluate(() => [...document.querySelectorAll("section")].flatMap((s, i) => { const b = s.querySelector(".body"); return b.scrollHeight > b.clientHeight + 1 ? [`page ${i + 1}: ${b.scrollHeight - b.clientHeight}px too tall`] : []; }));
console.log(over.length ? over.join("\n") : "every page fits");
await doc.pdf({ path: "BriefReady_CodersnextDoor_Final.pdf", width: "1280px", height: "720px", printBackground: true, tagged: true });
await browser.close();
