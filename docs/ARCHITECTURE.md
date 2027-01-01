# How BriefReady works inside

One page, one review route, no database, no login.

## The path of one message

| Step | Where | What happens |
|---|---|---|
| 0. Read a chat | Browser, [`chat.ts`](../src/lib/chat.ts) | If the text is a WhatsApp copy, the user says who the client is. Names, times and all other lines stay in the browser |
| 1. Hide | Browser, [`mask.ts`](../src/lib/mask.ts) | Phone numbers and emails are replaced. The user sees the exact text and must agree before it is sent |
| 2. Gate | Server, [`api/index.py`](../api/index.py) | Up to 4,000 characters a message, one message and five replies, five checks a minute |
| 3. Hide again | Server, [`text.py`](../briefready/text.py) | The same rules, in case the browser was skipped. The text is split into numbered sentences, and each list item remembers its heading |
| 4. Suggest | AI call 1, [`gemini.py`](../briefready/gemini.py) | Claims, each with a decision, a value, a sentence number and an exact quote |
| 5. Quote check | Code, [`pipeline.py`](../briefready/pipeline.py) | The quote must stand in the message as whole words and whole numbers. If not, the claim is thrown away |
| 6. Word rules | Code, [`rules.py`](../briefready/rules.py) | Old prices, other people's sites, "maybe", "if", vague words, questions, unclear dates, and headings such as "Not needed" or "Nice to have": the claim becomes Unclear, with the reason |
| 7. Second check | AI call 2 | It sees only the claims that are still clean, with the sentences around them. It is not told about the first answer. Without a clear yes, the claim stays Unclear |
| 8. Compare | Code | Two different firm answers are both Unclear. A firm answer settles an older vague one |
| 9. Write | Browser, [`brief.ts`](../src/lib/brief.ts) | The brief, the checklist, the questions and their order are put together by code |

## What the AI may and may not do

| The AI may | The AI may not |
|---|---|
| Suggest a claim with a quote | Mark anything as Confirmed by itself |
| Say yes, no or unsure to a claim | Turn an Unclear claim back to Confirmed |
| Suggest a short project title | Write the brief, the checklist or a question |

If the AI uses a word or number that the client did not write, the client's own words are shown instead.

## Three lists of 12 decisions

[`decisions.json`](../briefready/decisions.json) holds one list for websites, one for logos and posters, and one for all other work, such as apps, videos and writing. The AI suggests the kind. If it says "this is no project", the user can still start a basic check with any of the three lists.

## When something fails

| Problem | What the user gets |
|---|---|
| Gemini 3.5 Flash-Lite is busy, or silent for 10 seconds | Gemini 3.1 Flash-Lite is asked |
| Both fail | A word search, marked "Basic check". It confirms nothing |
| Only the second check fails | The claims are shown, and none is Confirmed |
| The whole check takes 30 seconds | It stops waiting for the AI and uses what it has |
| The text is not a project request | The page says so and writes no brief |

## A reply from the client

The reply is checked like a new message, together with the questions that were asked. Older claims come back from the browser, and the server checks that their quotes still stand in the text. A reply changes only the decisions it talks about, and the page lists each change with the client's words.

**The answer link** ([`link.ts`](../src/lib/link.ts)) holds the project name, up to five questions and the confirmed points after the `#` sign. Browsers do not send that part of an address to a server. The client's page calls no route and saves nothing: the client copies the reply and sends it. Anyone who has the link can read what is in it. If the client corrects a point, the reply gets a line "Correction: ...". The checks read it like any other sentence, and the page always shows it to the freelancer, even if no check understood it.

## Why there is no database

The message is used once and then forgotten. Logs hold the time, the outcome and the kind of error, never the text. A draft stays in the user's browser, and only if they tick the box. That also means: no history on another device, and no shared projects.
