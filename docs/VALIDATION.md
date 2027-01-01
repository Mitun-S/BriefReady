# What we measured, and how far to trust it

**All texts here are made up.** An AI assistant (Claude Code) wrote them together with the right answers, and no second person has checked them. The numbers show that the checks do their job on hard examples. They are **not** an accuracy rate for real clients.

## The sets

| Set | Size | Used to improve the app? | File |
|---|---:|---|---|
| Trap claims | 70 | Yes, two rules | [`claims.py`](../evaluation/claims.py) |
| Practice requests | 20 | Yes | [`cases.py`](../evaluation/cases.py) |
| Fresh requests | 12 | No | [`cases.py`](../evaluation/cases.py) |
| Wider requests: apps, videos, writing, chats, lists with headings, Hindi | 16 | Yes, one word, after the first run | [`cases.py`](../evaluation/cases.py) |
| Practice replies | 12 | Yes | [`replies.py`](../evaluation/replies.py) |
| Fresh replies | 10 | No | [`replies.py`](../evaluation/replies.py) |

"Fresh" texts were written after the first run and before the next one. No rule or instruction was changed because of them.

## Requests

| Run | Wrongly Confirmed | Clear facts found | Vague words caught | Requests without an AI answer |
|---|---:|---:|---:|---:|
| Practice, 1 January, first run | 4 of 144 (2.8%) | 27 of 28 | 9 of 9 | 6 of 20 |
| Practice, 1 January, after fixes | 1 of 216 (0.5%) | 38 of 39 | 12 of 12 | 0 of 20 |
| Fresh, 1 January | 1 of 132 (0.8%) | 25 of 29 | 5 of 5 | 0 of 12 |
| Wider, 2 January, **first run** | 1 of 168 (0.6%) | 34 of 39 | 4 of 5 | 0 of 16 |
| Practice, 2 January, the app as it is now | 2 of 204 (1.0%) | 37 of 38 | 12 of 12 | 1 of 20 |
| Fresh, 2 January, the app as it is now | 2 of 132 (1.5%) | 25 of 29 | 5 of 5 | 0 of 12 |
| Wider, 2 January, the app as it is now | 0 of 168 (0.0%) | 35 of 39 | 5 of 5 | 0 of 16 |

What the first run showed, and what we changed:

- "Photography work" was taken as a goal. The instruction now says that the kind of business is not a goal.
- "Colourful" was taken as a clear style. It is now on the list of vague words.
- "By 5 March. Actually no, by 20 February" showed only one date. Both are now shown, and we ask.
- Six requests got no AI answer. The test now spaces its calls, and the app has a backup model that works.

**Still wrong in the last run:** "I want an online shop for handmade soap" was accepted as a feature. "The committee will test the event form" was taken as who approves the work. Twice, a gallery, a form or a timetable was written down as a settled list of pages. We did not change anything because of the fresh requests, so these mistakes are still in the app.

**The same test can give a different number.** On 1 January the fresh set had 1 wrong decision, and on 2 January it had 2. The instruction for the AI had changed, and the AI also does not answer the same way each time. One practice request got no answer from Google on 2 January and is left out of that row.

### What changed on 2 January

We wrote six messages the way a judge might, and ran them on the real AI. Most went wrong: a mobile app and a promo video were refused, a time stamp in a WhatsApp chat became a deadline, "Not needed" above a list was ignored, "nahi chahiye" (Hindi: not wanted) was not seen as a no, and "6 weeks from advance payment" became "6 weeks". We fixed all of them, and then wrote the 16 wider requests. [Their right answers were committed](https://github.com/Mitun-S/BriefReady/commits/main/evaluation/cases.py) before the first run.

That first run took "energetic" as a clear style. We added it and three similar words (lively, youthful, fun) to the list of vague words, and ran all sets again.

## Against one careful prompt

[`baseline.py`](../evaluation/baseline.py) asks the same model once, without our checks. The prompt was written before the run, run once, and not changed.

| Same 32 requests, same Gemini model | One careful prompt | BriefReady |
|---|---:|---:|
| **Wrongly Confirmed**, 20 practice requests | 7 of 216 | **2 of 204** |
| **Wrongly Confirmed**, 12 fresh requests | 3 of 132 | **2 of 132** |
| Clear facts found | **67 of 68** | 62 of 67 |
| Vague words caught | 15 of 17 | **17 of 17** |
| Quotes that are not word for word in the message | 2 | **0**, they are thrown away |
| Seconds, middle value | **1.6** | 2.8 |

What the prompt wrongly confirmed, by our labels:

| Words in the message | Taken as | Our view |
|---|---|---|
| "Show us a prototype by 12 January" | The deadline | Wrong: the launch date is open |
| "Our budget is 50000" | The budget | Wrong: no currency |
| "The fest is on 12 February" | The poster's deadline | Wrong: that is the event |
| "colourful and eye-catching", "simple", "elegant" | The style, three times | Wrong: these words can mean many things |
| "I want an online shop" | A feature | Wrong, and BriefReady made the same mistake |
| "A gallery and a contact form are a must. Maybe add a blog later" | The features | Can be argued: only the blog is open |
| "Room booking form kandippa venum. Blog paakalam" | The features | Can be argued: only the blog is open |
| "more enquiries from families" | The audience | Can be argued |

The prompt was right about every old price, and it found four more clear facts than BriefReady.

## Replies

| | Practice, first run | Practice, now | Fresh |
|---|---:|---:|---:|
| Replies | 12 | 12 | 10 |
| **Decisions wrongly settled** | 0 | 0 | 0 |
| Clear answers found | 9 of 13 | 15 of 15 | 10 of 11 |
| Changed answers opened again | 1 of 1 | 1 of 1 | 1 of 1 |
| Replies without an AI answer | 1 | 0 | 0 |

Replies without an AI answer are left out of the other rows.

The practice replies ran again on 2 January, with the app as it is now. The fresh replies are from 1 January. We started them again on 2 January, but Google's daily limit stopped 8 of the 10, so that run says nothing and we kept the older one.

What the first run showed, and what we changed:

- A short answer such as "₹35,000" stayed open, because the second check did not read it together with the question. Now it does.
- "Leave the blog out" was not seen as a clear no. Now it is.
- "₹30,000 at most" lost its "at most". The second check stopped it. Now the limit stays with the amount. This came up in the second practice run, so the practice numbers are from a third run. The fresh replies hold no such words.

**Still missed:** "40,000 rupees", followed by "not fixed yet" for the next question. The second check read the two lines as one. The budget stays open, so the freelancer asks again.

## What we could not test

- Real messages from people outside the team, with right answers from two reviewers.
- Real users. The [session sheet](USER_SESSIONS.md) is ready.
- Long chats, voice notes, pictures, and languages other than English and Tamil mixed with English.

## Run it again

See [Run it yourself](../README.md#run-it-yourself). Every run writes its full result to [`evaluation/`](../evaluation). The AI can answer differently each time, so the numbers can move a little.
