<h1 align="center">BriefReady</h1>
<p align="center"><b>Which parts of a client request are safe to put in a quote?</b><br>
Paste the message. See what is confirmed, unclear and missing, with the client's own words as proof. Copy five questions to send back.</p>
<p align="center"><a href="https://briefready-nine-pearl.vercel.app">Open the live app</a> · <a href="BriefReady_Slides.pdf">Slides (PDF)</a> · <a href="#what-the-tests-show">Tests</a> · <a href="#run-it-yourself">Run it yourself</a></p>

![The review page: the bakery's message on the left, twelve decisions on the right, and the old price marked as Unclear](docs/img/review.png)

## The problem, in four lines

- A client writes "Build a modern website quickly". The freelancer prices five pages. The client expected an online shop by Friday.
- We read [20 public website requests](https://www.freelancer.com/jobs/website-design). **18** gave no date, **16** did not say how the work will be checked, and **none** had all five basic details.
- Tools that show a quote can still be wrong. "Our last site cost 20,000" is really in the message, but it is **not** this project's budget.
- BriefReady checks whether the client's words **settle** the point. If not, the brief says "To be confirmed" and you get a question to ask.

## Use it, step by step

1. **Paste** the client's message, or press **See a finished example**.
2. **Look at the preview.** Phone numbers and emails are hidden in your browser first. Nothing is sent before you agree.
3. **Review** the 12 decisions. Pick one, and its words light up in the message.
4. **Correct it.** You can lower a label. If you know an answer, type it. It will always show "added by you".
5. **Copy** the brief, the checklist or the questions. You send them yourself.
6. **Paste the client's reply.** Each new answer closes only its own decision.

![The brief with open points marked To be confirmed, and five questions for the client](docs/img/copy.png)

It reads requests for **websites, logos and posters**, in **English, or Tamil and English mixed** ("website venum, seekiram").

## How it works

```mermaid
flowchart LR
  A[Message<br>contact details hidden] --> B[AI call 1<br>suggests claims with quotes]
  B --> C{Quote really<br>in the message?}
  C -->|no| X[Thrown away]
  C -->|yes| D{Word rules:<br>old, maybe, if, no...}
  D -->|doubt| U[Unclear]
  D -->|no doubt| E{AI call 2:<br>does it prove the point?}
  E -->|no clear yes| U
  E -->|yes| F[Confirmed]
  F --> G[Brief and checklist,<br>put together by code]
  U --> H[Questions, ranked]
```

| The client writes | Label | Why |
|---|---|---|
| "Our last site cost 20,000." | Unclear | Past spend cannot set today's budget |
| "We can spend up to ₹20,000." | Confirmed | "Up to" stays in the brief |
| "Maybe add a blog later." | Unclear | It stays out of the checklist |
| "Do not include online payments." | Confirmed | An exclusion is written down |
| "Live by 10 January." and "by 15 January" | Unclear | Both quotes are shown, and we ask which is right |

**The AI suggests, code decides.** The AI never writes the brief. If it uses a word or number the client did not write, the client's own words are shown instead.

**Question order:** 3 points if work cannot start without the answer, 2 if it changes the price or the date, 1 if other decisions depend on it. If part of a decision is settled, it loses the 3 points. These points are our own guess.

**If the AI fails,** a second Gemini model is tried (3.5 Flash-Lite first, then 3.1 Flash-Lite). If that fails too, a word search takes over. It is clearly marked and confirms nothing. Your text never goes to another company.

| Part | Files |
|---|---|
| Page: React, TypeScript, Vite | [`src/`](src) |
| One review route: FastAPI on Vercel | [`api/index.py`](api/index.py) |
| Quote check, word rules, second check, replies | [`briefready/`](briefready) |
| The two lists of 12 decisions | [`briefready/decisions.json`](briefready/decisions.json) |

## What the tests show

**70 trap claims**, such as old prices, other people's sites, maybes and invented quotes. The same claims went through each layer:

| Checks used | Wrongly Confirmed | Rightly Confirmed, of 24 |
|---|---:|---:|
| Is the quote in the message? | 41 | 24 |
| + our word rules, first run | 5 | 24 |
| + our word rules, now | 3 | 24 |
| + the second AI check | **0** | **21** |

We fixed two rules after the first run ([results then](evaluation/results-layers-first-run.json), [now](evaluation/results-layers.json)). The last three needed meaning, such as "Our turnover is ₹12 lakh a year", and the second AI check stopped them. It also held back three good claims, two of them because Google gave no answer. Those become questions, not promises.

> An AI assistant wrote these claims and their labels together with the rules, and no second person has checked them. This shows what each layer adds. It is **not** an accuracy rate for real clients.

**32 made-up requests with the real AI** (Gemini 3.5 Flash-Lite, free plan):

| | Practice, first run | Practice, now | Fresh |
|---|---:|---:|---:|
| Requests | 20 | 20 | 12 |
| **Wrongly Confirmed** (target: 2% or less) | 4 of 144 (2.8%) | 1 of 216 (0.5%) | 1 of 132 (0.8%) |
| Facts found | 27 of 28 | 38 of 39 | 25 of 29 |
| Vague words caught | 9 of 9 | 12 of 12 | 5 of 5 |
| Unrelated texts stopped | 2 of 2 | 2 of 2 | 1 of 1 |
| Seconds for 9 in 10 requests (target: under 15) | 9.1 | 7.5 | 4.0 |
| Requests without an AI answer | 6 | 0 | 0 |

We used the practice requests to improve the rules and the AI instructions. The fresh ones were never used for changes. Requests without an AI answer are left out of the other rows. On the practice requests the backup model, Gemini 3.1 Flash-Lite, wrongly confirmed 2 of 204 (1.0%). Gemini 3.8 Flash was our first backup, but on the free plan all 20 requests failed. An AI assistant wrote all [requests and labels](evaluation/cases.py).

**Automatic tests:** 84 for the checks and the server, 15 for the page's logic, 6 full runs in a real browser. In these tests a stand-in plays Google, so they are free and repeatable.

## What is not done

- **No freelancer has used it yet.** The five user sessions from our Round 1 plan are still open, so we cannot say that it saves time.
- No requests from people outside the team, and no labels by two reviewers.
- Groq as a second AI company was in our plan. We did not build it.
- The word rules know common Tamil words in Latin letters, not all of them.
- Irony and hidden meaning can still be read wrongly. Check before you send.

## Privacy

- Phone numbers and emails are hidden in the browser and again on the server. **Names are not.** Please remove them.
- With your consent the text goes to **Google Gemini's free plan**. Google may use it to improve its products, and people may read it ([terms](https://ai.google.dev/gemini-api/terms)). Use made-up requests only.
- We have no database. Our logs hold the time and the kind of error, never the message. A draft is saved only in your browser, and only if you tick the box.

## Run it yourself

You need Python 3.12 or newer and Node 22.18 or newer.

```bash
pip install -r requirements-dev.txt
npm install
npm run build
python -m uvicorn api.index:app --port 8000 --env-file .env.local   # first terminal
npm run dev                                                        # second terminal
```

Copy `.env.example` to `.env.local` and add a free key from [Google AI Studio](https://aistudio.google.com/apikey). Without a key the basic check still works.

```bash
python -m pytest                  # checks and server
npm test                          # page logic
npm run build && npm run e2e      # real browser, needs Chrome
python evaluation/layers.py       # the 70 trap claims
python evaluation/run_live.py practice   # the 20 requests with the real AI
python evaluation/run_live.py fresh      # 12 more, never used for changes
```

**Deploy:** import the repository in Vercel, add `GEMINI_API_KEY` as an environment variable, and add one firewall rule: 5 requests a minute per IP address on `/api/review`.

## Team CodersnextDoor

S. Mitun, Darshan Seenivasakumar, Gururajan Giridharan and Arjhun V.K., Sri Krishna College of Engineering and Technology, Coimbatore. Made for BuildWithBold India 2026.

**AI we used:** Claude Code wrote the code, the tests, the practice requests with their labels, and the slides, directed by the team. ChatGPT helped with the Round 1 plan. The app itself uses Google Gemini.
