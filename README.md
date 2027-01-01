<h1 align="center">BriefReady</h1>

<p align="center"><b>Can I name a price yet?</b><br>
Paste a client's message. BriefReady says what the client really agreed to, what only looks agreed, and which questions to ask first. For websites, apps, designs, videos and other freelance work. Paste an email or a WhatsApp chat, in English or mixed with Tamil or Hindi. No login.</p>

<p align="center"><a href="https://briefready-nine-pearl.vercel.app"><b>Open BriefReady</b></a> · <a href="docs/VALIDATION.md">How it was tested</a> · <a href="docs/ARCHITECTURE.md">How it is built</a> · <a href="BriefReady_CodersnextDoor_Final.pdf">Final PDF</a> · <a href="docs/DEMO.md">Two-minute demo</a></p>

![Not ready to quote yet: three answers still block the start. Three points look like facts but are not: modern, before the Pongal sale, and 20,000, which was the price of the last site](docs/img/verdict.png)

## The problem, in four lines

- A client writes "Build a modern website quickly". The freelancer prices five pages. The client expected an online shop by Friday.
- We read [20 public website requests](https://www.freelancer.com/jobs/website-design). **18** gave no date, **16** did not say how the work will be checked, and **none** had all five basic details.
- An AI can write a neat brief from such a message. The danger is the part that **sounds** agreed.
- "Our last site cost 20,000" is really in the message. It is still **not** this project's budget.

Many tools can show a quote. BriefReady asks if the quote **settles the point, for this project**. If not, the brief says "To be confirmed".

It is for freelancers and student teams before they name a price, and for the client, who gets a few short questions instead of a surprise.

## Open BriefReady

| How | What to do |
|---|---|
| **Look first** | Open https://briefready-nine-pearl.vercel.app and press **See a finished example**. No AI runs, and nothing is sent |
| **Try your own text** | Paste a made-up request on the same page. A check usually takes under 10 seconds |
| **On your own computer** | [Run it yourself](#run-it-yourself). Without a key, the basic check still works |

## Use it, step by step

All pictures show made-up requests. In the saved examples, we wrote the AI's answers by hand, so that they open without Google. The checks are the real ones.

### 1. Paste the message and see what will be sent

Phone numbers and emails are hidden in your browser first. Names are not, so please remove them. Nothing leaves the page before you agree.

![The preview: the phone number and the email address are hidden, and a box asks for consent to send the text to Google Gemini](docs/img/preview.png)

**A copied WhatsApp chat works too.** The page asks who the client is. Names, times and your own lines stay in your browser, so your usual price can't become the client's budget.

![A WhatsApp chat is pasted, and the page asks who the client is](docs/img/chat.png)

### 2. Read the verdict

**Ready to quote** or **Not ready to quote yet**, and which answers block the start. Below it stands every point that looks like a fact but is not, beside what BriefReady writes instead, and why. That is the picture at the top of this page.

### 3. Check the 12 decisions

Pick a decision, and the client's words light up in the message. You can lower a label. If you know an answer, type it. It will always show "added by you", and never "Confirmed".

![The bakery's message on the left, twelve decisions on the right, and the old price marked as Unclear](docs/img/review.png)

### 4. Copy the brief, the checklist and the questions

Open points stay "To be confirmed". The questions are ranked: first what blocks the start, then what changes the price or the date.

![The brief with open points marked To be confirmed, and five questions for the client](docs/img/copy.png)

### 5. Send one link, and get one reply

Press **Copy answer link**. The client types short answers on a simple page, or ticks "Not decided yet". The client also sees what you noted as confirmed, and can correct it. Then the client sends you one finished reply. No account is needed, and that page sends us nothing. Paste the reply: each answer closes only its own decision, a correction is always shown to you, and the page keeps the old and the new answer.

| The client's page | The client can correct you | What the reply changed |
|---|---|---|
| <img src="docs/img/client.png" width="260" alt="Five questions on a phone, each with a box and Not decided yet"> | <img src="docs/img/noted.png" width="260" alt="What we understood so far, with a box for a correction"> | <img src="docs/img/changes.png" width="380" alt="The budget went from Unclear to 25,000 rupees, with the client's words"> |

### 6. Use it for any freelance work, the way clients really write

There are three lists of 12 decisions. **Websites** ask about pages, domain and hosting. **Logos and posters** ask about size, print or screen, and file types. **Apps, videos and other work** ask what to deliver, and on which platform or in which format.

Clients mix languages and write lists. "Blog baad mein dekhenge" (Hindi: we will see about the blog later) stays open. A list under "Not needed" is read as a no, and one under "Nice to have" as a maybe.

| Tamil and English: "Pona site 15,000 aachu" is an old price | A poster: the date of the fest is not the date the poster must be ready |
|---|---|
| ![Verdict for a message in Tamil and English](docs/img/tamil.png) | ![Verdict for a poster request](docs/img/poster.png) |

## How it works

```mermaid
flowchart TB
  A[Message<br>contact details hidden] --> B[AI call 1<br>suggests claims with quotes]
  B --> C{Quote really<br>in the message?}
  C -->|no| X[Thrown away]
  C -->|yes| D{Word rules:<br>old, maybe, if, no,<br>and the heading above}
  D -->|doubt| U[Unclear]
  D -->|no doubt| E{AI call 2:<br>does it prove the point?}
  E -->|no clear yes| U
  E -->|yes| F[Confirmed]
  F --> G[Brief and checklist,<br>put together by code]
  U --> H[Questions, ranked]
```

| Step | What happens | Why | Files |
|---|---|---|---|
| Read a chat | Only the lines of the chosen client are kept | Your words are not the client's words | [`chat.ts`](src/lib/chat.ts) |
| Hide | Phone numbers and emails are replaced, in the browser and again on the server | The AI does not need them | [`mask.ts`](src/lib/mask.ts) [`text.py`](briefready/text.py) |
| Suggest | The AI lists claims, each with an exact quote | Reading messy text is what an AI is good at | [`gemini.py`](briefready/gemini.py) |
| Find the quote | Whole words and whole numbers must match. "20,000" does not match "120,000" | An AI can invent a quote | [`pipeline.py`](briefready/pipeline.py) |
| Doubt it | Rules look for old work, other people's projects, maybe, if, vague words, unclear dates | A real quote can still prove nothing | [`rules.py`](briefready/rules.py) |
| Ask again | A second AI call gets the claim and the words, but not the first answer. Only a clear yes counts | Some traps need meaning, not words | [`gemini.py`](briefready/gemini.py) |
| Write | Code builds the brief, the checklist and the questions | The AI cannot add a line to them | [`brief.ts`](src/lib/brief.ts) |

**The AI suggests, code decides.** If the AI uses a word or number the client did not write, the client's own words are shown instead.

**Question order:** 3 points if work cannot start without the answer, 2 if it changes the price or the date, 1 if other decisions depend on it. These points are our own guess.

**If the AI fails,** a second Gemini model is asked. If that fails too, a word search takes over. It is clearly marked, confirms nothing, and never says "Ready". More in [how it is built](docs/ARCHITECTURE.md).

## Does it work?

"Why not just ask an AI?" We tried it. The same Gemini model got [one careful prompt](evaluation/baseline.py) with the same 12 decisions and a clear warning about old prices, maybes and vague words, but none of our checks.

| Same 32 requests, same Gemini model | One careful prompt | BriefReady |
|---|---:|---:|
| **Wrongly Confirmed**, 20 practice requests | 7 of 216 | **2 of 204** |
| **Wrongly Confirmed**, 12 fresh requests | 3 of 132 | **2 of 132** |
| Clear facts found | **67 of 68** | 62 of 67 |
| Vague words caught | 15 of 17 | **17 of 17** |
| Quotes that are not word for word in the message | 2 | **0**, they are thrown away |
| Seconds, middle value | **1.6** | 2.8 |

**What this means:** a good prompt already avoids most traps. BriefReady makes fewer false promises, and pays for it with time and a few missed facts. A missed fact becomes a question. A false promise becomes a quarrel.

**How far to trust it:** in this run one practice request got no answer from Google, so BriefReady's rows hold 31 requests. The practice requests helped us improve BriefReady, so the fresh row is the fairer one. There the gap is small: 3 against 2. Three of the prompt's ten mistakes can be argued about, because part of the decision was settled. We ran the prompt once.

**All texts are made up. An AI assistant wrote them and the right answers, and no second person has checked them. This shows that the checks do their job. It is not an accuracy rate for real clients.**

### Why the results can be trusted

- **Every layer earns its place.** On 70 trap claims, checking only that the quote exists gave **41** false confirmations. With the word rules it was **3**, and with the second AI check **0**. The price: of 24 good claims, 21 were still Confirmed.
- **Replies are tested too.** In 22 made-up client replies, nothing was wrongly settled. The app found 15 of 15 clear answers in the practice replies and 10 of 11 in the fresh ones.
- **Apps, videos, chats and Hindi are tested too.** We saved the right answers for 16 wider requests before the first run. That run confirmed 1 of 168 decisions wrongly (“energetic” was taken as a clear style) and found 34 of 39 clear facts. We added that word to our list. Now it is 0 of 168, and 35 of 39 facts.
- **Fresh means fresh.** No rule or instruction was changed because of a fresh request or reply.
- **First runs are kept.** At first, 4 of 144 decisions (2.8%) were wrongly Confirmed, over our limit of 2%, and only 9 of 13 clear answers in replies were found.
- **Misses are printed.** [How it was tested](docs/VALIDATION.md) lists what is still wrong.

### What it can't do

- **Show that it saves time.** No freelancer has used it yet. [The session sheet](docs/USER_SESSIONS.md) is ready.
- **Promise the same result on real messages.** We have no requests from people outside the team.
- **Notice every trap.** In our fresh requests, "The committee will test the event form" was wrongly taken as who approves the work.
- **Understand irony or hidden meaning.** Check before you send.
- **Read all Tamil or Hindi.** The rules know common words in Latin letters. Other languages are not tested.
- **Understand a bare "ok" in a chat.** Your question is left out, so an "ok" to it settles nothing. In a group chat you can pick only one client.
- **Give the same answer every time.** In one run the AI missed "My budget is ₹15,000 max", and in the next it found it. A miss becomes a question.
- **Work without limits.** Five checks a minute for each network, 4,000 characters a message, five replies, and Google's daily limit of 500 calls for each of the two models. One check uses up to two calls. After that, the word search takes over.
- **Read voice notes, pictures or files,** or share a project between two people. A draft stays in one browser.
- **Set a price or contact the client.** You do both.

## What we promised, and where it stands

From our Round 1 plan (30 December 2026).

| Promise | Status | Where to see it |
|---|---|---|
| Paste box beside the result, three labels with quotes | **Met** | The live app |
| Quote check, word rules and a second check | **Met** | [`briefready/`](briefready) |
| 12 decisions, five ranked questions, brief and checklist, copy buttons | **Met** | The live app |
| Phone numbers and emails hidden before sending | **Met**, in the browser and on the server | [`mask_cases.json`](tests/mask_cases.json) |
| A marked fallback when the AI is down | **Met** | [`basic.py`](briefready/basic.py) |
| Improvement 1: paste the client's reply | **Met** | [Results](docs/VALIDATION.md#replies) |
| Improvement 2: Tamil and English mixed | **Met** for common Tamil words, with the 15 tests we promised | [`test_rules.py`](tests/test_rules.py) |
| Improvement 3: logo and poster requests | **Met** | [`decisions.json`](briefready/decisions.json) |
| Not planned: apps, videos and other work, WhatsApp chats, Hindi, list headings | **Added** after our own test requests failed on 2 January | [`decisions.json`](briefready/decisions.json) [`chat.ts`](src/lib/chat.ts) |
| Not planned: the client can correct what we noted | **Added** | [`Answer.tsx`](src/Answer.tsx) |
| After the event: the client answers on a link | **Built early** | [`link.ts`](src/lib/link.ts) |
| After the event: a record of what changed | **Built early**, for replies | [`brief.ts`](src/lib/brief.ts) |
| 2% or less wrongly Confirmed | **Met on made-up requests only** | [Validation](docs/VALIDATION.md) |
| 90% of vague words caught, a result in under 15 seconds | **Met on made-up requests only** | [Validation](docs/VALIDATION.md) |
| 40 requests from people outside the team, two reviewers | **Not done** | |
| Five people try it, results published even if poor | **Not done yet** | [The sheet we will use](docs/USER_SESSIONS.md) |
| Each person saves their own code under their own name | **Not met**: all commits come from one account | `git log` |
| Up to 10,000 letters in one message | **Changed** to 4,000, to save free AI calls. The page warns, and never cuts text | [`Ask.tsx`](src/Ask.tsx) |
| The user can change any label | **Changed**: a label can only go down. Typed answers show "added by you" | [`Workspace.tsx`](src/Workspace.tsx) |
| Groq as a second AI company | **Changed**: a second Gemini model instead, so the text never goes to another company | [`gemini.py`](briefready/gemini.py) |

## How it was built, stage by stage

| Stage | When | What came out |
|---|---|---|
| 1 Plan | 29 to 30 Dec | 20 public requests read, 12 decisions chosen, screens drawn. No code |
| 2 First version | 1 Jan | All checks, 12 decisions, questions, replies, logos and posters, and a word-search fallback |
| 3 First run on the real AI | 1 Jan | **2.8% wrongly Confirmed**, over our limit of 2%. 6 of 20 requests got no AI answer |
| 4 Fixes | 1 Jan | 0.5% on the same requests, 0.8% on 12 fresh ones. A backup model that works |
| 5 Live | 1 Jan | On Vercel. A slow spell at Google showed that our waits were too long, so we cut them |
| 6 Client link and change record | 1 Jan | Two ideas from our "after the event" list |
| 7 Replies on the real AI | 1 Jan | First run: nothing wrongly settled, but only 9 of 13 clear answers found. After fixes: 15 of 15, and 10 of 11 on 10 fresh replies |
| 8 Verdict and comparison | 1 Jan | "Can I quote now?" at the top, what our checks stopped, and a test against one plain AI prompt |
| 9 Any project, any chat | 2 Jan | We wrote six messages the way a judge might. An app and a video were refused, a chat time stamp became a deadline, and Hindi was missed. All fixed, then measured on 16 new requests |
| 10 Real people | Open | Five user sessions |

## Run it yourself

You need Python 3.12 or newer and Node 22.18 or newer.

```bash
pip install -r requirements-dev.txt
npm install
npm run build
python -m uvicorn api.index:app --port 8000 --env-file .env.local   # first terminal
npm run dev                                                        # second terminal
```

Copy `.env.example` to `.env.local` and add a free key from [Google AI Studio](https://aistudio.google.com/apikey). The key is never committed and never reaches the browser.

**Tests**, free and without Google:

```bash
python -m pytest                  # checks, server and this page
npm test                          # page logic
npm run build && npm run e2e      # real browser, needs Chrome
python evaluation/layers.py       # the 70 trap claims, without the second AI check
```

**With the real AI** (needs the key, and spaces its calls for the free plan):

```bash
python evaluation/run_live.py practice   # 20 requests; also: fresh, wider
python evaluation/replies.py practice    # 12 client replies; also: fresh
python evaluation/baseline.py            # one plain prompt on the same requests
```

**Pictures and the final PDF:** `npm run build && node slides/build.mjs` takes the pictures again and builds the PDF.

**Host it free:** import the repository in Vercel, add `GEMINI_API_KEY`, and add one firewall rule: 5 requests a minute per IP address on `/api/review`.

### Where each number comes from

A test ([`test_readme.py`](tests/test_readme.py)) fails when a number here differs from these files.

| Number | File |
|---|---|
| BriefReady on practice, fresh and wider requests | `evaluation/results-live-*.json` |
| One plain prompt | `evaluation/results-baseline.json` |
| 70 trap claims | `evaluation/results-layers.json` |
| Client replies | `evaluation/results-replies-*.json` |

The count of 20 public posts was made by an AI assistant on 30 December 2026, on one site. No person has checked its marks.

## What is where

| Folder | What it holds |
|---|---|
| `src/` | The page: React, TypeScript, Vite |
| `api/` | One review route and one health route: FastAPI on Vercel |
| `briefready/` | The checks, the rules, the AI calls and the three lists of 12 decisions |
| `evaluation/` | Made-up requests, trap claims, replies and every result |
| `tests/`, `e2e/` | Tests for the checks, the server, the page and this README |
| `docs/` | How it is built, how it was tested, the demo, the session sheet, pictures |
| `slides/` | The script that builds the PDF |

## Data rules we follow

- **With your consent** the text goes to Google Gemini's free plan. Google may use it to improve its products, and people may read it ([terms](https://ai.google.dev/gemini-api/terms)). Use made-up requests only.
- **No database.** Our logs hold the time, the outcome and the kind of error, never the message.
- **A draft stays in your browser,** and only if you tick the box.
- **The questions and the confirmed points in an answer link** travel inside the link. Send it only to your client.

## Team CodersnextDoor

S. Mitun, Darshan Seenivasakumar, Gururajan Giridharan and Arjhun V.K., Sri Krishna College of Engineering and Technology, Coimbatore. Made for BuildWithBold India 2026.

**Tools we used:** Claude Code (AI coding assistant) wrote the code, the tests, the made-up requests with their right answers, the documents and the slides, directed by the team. ChatGPT helped with the Round 1 plan. The app itself uses Google Gemini.
