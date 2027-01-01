"""From a pasted message to checked claims. The AI suggests, this code decides."""
import re
import time

from pydantic import ValidationError

from . import basic, rules
from .gemini import AIError
from .rules import DELIVERABLE_FIELDS, REASONS, _stem, clause, doubts, grounded, money
from .schema import FIELDS, KINDS, Claim, RawClaim, ReviewRequest
from .text import Sentence, locate, mask, split_sentences, utf16

SINGLE = {"deadline", "budget", "approver"}
CUES = {"deadline": basic.DATE_CUE, "budget": basic.MONEY_CUE}
# A firm answer elsewhere settles these doubts. The others stay open until the client answers.
SETTLED_BY_ANSWER = {"vague", "no_date", "event_date", "past", "other_project", "no_amount", "partial_date", "second_check", "basic", "no_currency", "ambiguous_date", "impossible_date"}


def _numbers(text: str) -> tuple:
    return tuple(re.sub(r"[,.]", "", n) for n in re.findall(r"\d[\d,.]*", text))


def _value(field: str, raw: RawClaim, sentence: str, start: int, end: int) -> str:
    """What the brief will say. If the AI used a word the client did not, the client's words win."""
    quote = sentence[start:end]
    if field == "budget":
        a, b = clause(sentence, start, end)
        found = money(sentence[a:b])
        if found and a + found.end() > start and a + found.start() < end:
            return found.group().strip(" ,")
        found = money(quote)
        if found:
            return found.group().strip(" ,")
    source = quote
    value = raw.value.strip()
    if field == "deadline":
        return rules.date_phrase(quote)
    if field not in DELIVERABLE_FIELDS and rules.is_negative(sentence, start, end) and not rules.NEGATION.search(value):
        a, b = clause(sentence, start, end)
        return sentence[a:b].strip(" ,")
    return value if grounded(value, source) else quote


def _deliverable(raw: RawClaim, field: str, value: str, quote: str) -> str:
    if field not in DELIVERABLE_FIELDS:
        return ""
    name = raw.deliverable.strip()
    return name if name and grounded(name, quote) else value


def check(raws: list[dict], sentences: list[Sentence], texts: list[str], kind: str, first_id: int, from_ai: int = 0) -> tuple[list[Claim], int]:
    """Steps 1 and 2: is the quote real, and is there a word that puts it in doubt?"""
    by_id = {s.id: s for s in sentences}
    claims, dropped, seen = [], 0, set()
    for number, item in enumerate(raws):
        try:
            raw = RawClaim.model_validate(item)
        except ValidationError:
            dropped += 1
            continue
        if raw.field not in FIELDS[kind]:
            dropped += 1
            continue
        s = by_id.get(raw.sentence_id)
        place = locate(raw.quote, s.text) if s else None
        if not place:
            # A wrong sentence number with a real quote is a slip. Use the one sentence that holds the quote.
            hits = [(x, p) for x in sentences if (p := locate(raw.quote, x.text))]
            if len(hits) != 1:
                dropped += 1
                continue
            s, place = hits[0]
        start, end = place
        quote = s.text[start:end]
        value = _value(raw.field, raw, s.text, start, end)
        deliverable = _deliverable(raw, raw.field, value, quote)
        key = (raw.field, s.id, deliverable.lower() or value.lower(), raw.scope)
        if key in seen:
            continue
        seen.add(key)
        reasons = doubts(raw.field, raw.scope, s.text, start, end, s.heading)
        text = texts[s.entry]
        claims.append(Claim(
            id=f"C{first_id + len(claims)}", field=raw.field, value=value, deliverable=deliverable, scope=raw.scope,
            status="unclear", reasons=reasons, entry=s.entry, sentence_id=s.id,
            start=utf16(text, s.start + start), end=utf16(text, s.start + end), quote=quote,
            said=(raw.deliverable or raw.value).strip()[:300] if number < from_ai else ""))
    return claims, dropped


def second_check(ai, claims: list[Claim], sentences: list[Sentence], kind: str, asked: dict[str, str]) -> bool:
    """Step 3: another AI call sees the statement and the words, but not the first answer. No clear yes, no Confirmed."""
    waiting = [c for c in claims if not c.reasons]
    if not waiting:
        return True
    order = {s.id: i for i, s in enumerate(sentences)}
    items = []
    for c in waiting:
        i = order[c.sentence_id]
        near = lambda j: sentences[j].text if 0 <= j < len(sentences) and sentences[j].entry == sentences[i].entry else ""
        said = c.deliverable if c.field in DELIVERABLE_FIELDS else c.value
        item = {"id": c.id, "statement": f"{FIELDS[kind][c.field]['label']}: {said}" + (" (the client does NOT want this)" if c.scope == "exclude" else ""),
                "topic": FIELDS[kind][c.field]["means"], "before": near(i - 1), "marked_sentence": sentences[i].text, "after": near(i + 1)}
        if sentences[i].heading:
            item["heading"] = sentences[i].heading
        if c.entry and c.field in asked:
            item["question"] = asked[c.field]
        items.append(item)
    try:
        results = ai.verify(items).get("results", [])
        verdicts = {}
        for r in results:
            if r["id"] in verdicts:
                verdicts[r["id"]] = ("unsure", "")  # two answers for one item are no clear yes
            else:
                verdicts[r["id"]] = (r["verdict"], str(r.get("reason", "")))
    except (AIError, KeyError, TypeError, AttributeError):
        for c in waiting:
            c.reasons.append("no_second_check")
        return False
    for c in waiting:
        verdict, why = verdicts.get(c.id, ("", ""))
        if verdict == "yes":
            c.status = "confirmed"
        else:
            c.reasons.append("second_check")
            c.note = re.sub(r"[\x00-\x1f<>]", " ", why)[:140].strip()
    return True


def _same_thing(a: Claim, b: Claim) -> bool:
    words = lambda c: {_stem(x) for x in re.findall(r"[^\W\d_]+", c.deliverable or c.value)} - {_stem(x) for x in "a an the page pages form maybe add no not later and for to of option section".split()}
    x, y = words(a), words(b)
    return bool(x and y) and (x <= y or y <= x)


def compare(claims: list[Claim]) -> None:
    """Two firm answers that differ are both Unclear. A firm answer settles an older vague one."""
    for field in {c.field for c in claims}:
        group = [c for c in claims if c.field == field and c.status != "resolved"]
        firm = [c for c in group if c.status == "confirmed"]
        clash = []
        if field in CUES:  # "by 5 March. Actually no, by 20 February": show both and ask
            for c in group:
                if c.reasons == ["second_check"] and _numbers(c.value) and CUES[field].search(c.quote):
                    for f in firm:
                        if f.entry == c.entry and _numbers(f.value) != _numbers(c.value):
                            clash += [c, f]
        for i, a in enumerate(firm):
            for b in firm[i + 1:]:
                if field in SINGLE:
                    differ = _numbers(a.value) != _numbers(b.value) if field != "approver" else not _same_thing(a, b)
                    if field == "deadline" and not differ:
                        differ = not grounded(a.value, b.value) and not grounded(b.value, a.value)
                elif field == "pages" and a.scope == b.scope == "include":
                    x, y = _numbers(a.value), _numbers(b.value)
                    differ = bool(x and y) and x != y
                else:
                    differ = a.scope != b.scope and _same_thing(a, b)
                if differ:
                    clash += [a, b]
        for c in clash:
            c.status = "unclear"
            if "conflict" not in c.reasons:
                c.reasons.append("conflict")
        firm = [c for c in group if c.status == "confirmed"]
        for c in group:
            if c.status != "unclear" or not firm:
                continue
            newer = [f for f in firm if f.entry > c.entry]
            if field in DELIVERABLE_FIELDS:
                done = set(c.reasons) <= {"vague"} or any(_same_thing(f, c) for f in newer)
            else:
                done = set(c.reasons) <= SETTLED_BY_ANSWER or (bool(newer) and "conflict" not in c.reasons)
            if done:
                c.status = "resolved"


def field_status(claims: list[Claim], field: str) -> str:
    live = [c for c in claims if c.field == field and c.status != "resolved"]
    if not live:
        return "missing"
    return "unclear" if any(c.status == "unclear" for c in live) else "confirmed"


def _title(title: str, text: str, kind: str) -> str:
    title = re.sub(r"\s+", " ", str(title)).strip(" .\"'")[:60]
    return title if title and grounded(title, text) else f"{KINDS[kind]['label']} project"


def review(request: ReviewRequest, ai=None) -> dict:
    began = time.monotonic()
    texts = [mask(t) for t in request.entries]
    text = texts[-1]
    is_reply = len(texts) > 1
    if not is_reply and len(re.findall(r"\w+", text)) < 3:
        return {"outcome": "too_short"}
    if is_reply and not re.search(r"\w", text):
        return {"outcome": "too_short"}

    sentences: list[Sentence] = []
    for i, t in enumerate(texts):
        sentences += split_sentences(t, i, len(sentences) + 1)
    new = [s for s in sentences if s.entry == len(texts) - 1]
    guess = basic.find_kind(texts[0])
    kind, title, raws, ai_error = request.kind, "", None, ""
    asked = {a.field: a.question for a in request.asked}

    if request.mode == "ai" and ai:
        data = {"sentences": [{"id": s.id, "text": s.text} for s in new]}
        if is_reply:
            data["note"] = "This is the client's reply to a freelancer's questions about a project of kind: " + (kind or "website")
            data["earlier_message"] = texts[0]
            data["questions_asked"] = [a.model_dump() for a in request.asked]
        try:
            answer = ai.extract(data)
            raws = answer.get("claims")
            if not isinstance(raws, list):
                raise AIError("bad_answer")
            if not is_reply and not request.kind:
                kind = answer.get("kind") if answer.get("kind") in KINDS else None
                if not kind:
                    return {"outcome": "unsupported", "guess": guess}
            title = answer.get("title", "")
        except AIError as error:
            ai_error, raws = error.code, None
    kind = kind or guess
    if not kind:
        return {"outcome": "unsupported", "guess": None, "ai_error": ai_error}

    mode = "ai" if raws is not None else "basic"
    from_ai = 0
    if raws is None:
        raws = basic.search(new, kind)
    else:
        raws = raws[:80]
        from_ai = len(raws)
        known = [r for r in raws if isinstance(r, dict) and r.get("field") and r.get("sentence_id")]
        taken = {r["field"] for r in known} | {c.field for c in request.previous}
        raws = raws + basic.vague_claims(new, taken) + basic.other_values(new, known)

    # Earlier claims come back from the browser. Their quotes must still be in the text.
    earlier = []
    if is_reply:
        for c in request.previous:
            if c.field in FIELDS[kind] and c.entry < len(texts) - 1:
                inside = texts[c.entry].encode("utf-16-le")[c.start * 2:c.end * 2].decode("utf-16-le", "ignore")
                if inside and inside == c.quote:
                    earlier.append(c)
    first_id = 1 + max((int(c.id[1:]) for c in earlier if c.id[1:].isdigit()), default=0)
    claims, dropped = check(raws, new, texts, kind, first_id, from_ai)

    checked = False
    if mode == "ai":
        checked = second_check(ai, claims, sentences, kind, asked)
    else:
        for c in claims:
            if not c.reasons:
                c.reasons.append("basic")
    everything = earlier + claims
    compare(everything)
    return {
        "outcome": "reviewed", "mode": mode, "ai_error": ai_error, "second_check": checked, "kind": kind,
        "title": _title(title, texts[0], kind), "entries": texts, "claims": [c.model_dump() for c in everything],
        "statuses": {f: field_status(everything, f) for f in FIELDS[kind]},
        "dropped": dropped, "instructions_found": any(rules.INSTRUCTION.search(s.text) for s in new),
        "model": ai.used if ai and mode == "ai" else "", "ms": round((time.monotonic() - began) * 1000),
    }
