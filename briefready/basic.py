"""A word search for when there is no AI. It finds passages to read. It never confirms anything."""
import re

from .rules import CALENDAR, DAY_MONTH, EVENT, ISO_DATE, MONEY_VAGUE, NUMERIC_DATE, SPEED_VAGUE, STYLE_VAGUE, TAMIL_SPEED, money, w
from .text import Sentence

WEBSITE = re.compile(r"(?<!\w)(?:web ?sites?|web ?pages?|web ?apps?|sites?|landing pages?|online (?:shop|store)|e-?commerce|portal|wordpress|shopify)(?!\w)|வெப்சைட்|இணையதள", re.I)
DESIGN = re.compile(r"(?<!\w)(?:logos?|posters?|flyers?|banners?|brochures?|invitations?|business cards?|standees?|leaflets?|pamphlets?)(?!\w)|போஸ்டர்|லோகோ", re.I)
PROJECT = re.compile(r"(?<!\w)(?:(?:mobile |android |ios |iphone )?apps?|software|videos?|reels?|animations?|podcasts?|articles?|blog posts?|e-?books?|scripts?|photo ?shoots?|photography|"
                     r"translat\w+|presentations?|ppt|slides|spreadsheets?|excel|chat ?bots?|automation|games?|illustrations?|voice-?overs?|editing|writing)(?!\w)", re.I)

NAMED_PAGES = re.compile(r"(?<!\w)[A-Z]\w*(?:\s[A-Z]\w*)?(?:\s*(?:,\s*(?:and\s+)?|\s(?:and|&)\s)\s*[A-Z]\w*(?:\s[A-Z]\w*)?)*\s+pages?(?!\w)|(?<!\w)[Pp]ages?\s*(?::|-|are)\s*[A-Z]\w*(?:(?:\s*,\s*|\s+(?:and|&)\s+)[A-Z]\w*)*")
SEARCH = {
    "website": {
        "goal": w(r"so that [\w ]{3,60}|(?:get|want|need|bring) more \w+(?: \w+)?|our goal [\w ]{3,60}|the (?:goal|aim|purpose) [\w ]{3,60}|(?:increase|grow|improve) [\w ]{3,30}"),
        "audience": w(r"(?:our|for|target) (?:\w+ )?(?:customers|audience|visitors|students|parents|patients|members|tourists|clients|users|guests)"),
        "pages": w(r"(?:\d{1,3}|one|two|three|four|five|six|seven|eight|ten|a few|few|some|several)(?:\s*(?:-|to)\s*\d+)?\s+pages?"),
        "features": w(r"(?:[\w-]+ )?(?:forms?|gallery|blog|log ?in|sign ?up|search|cart|check ?out|live chat|chat ?bot|calendar|map|newsletter|catalogue|catalog|"
                      r"booking(?: system)?|online (?:payments?|orders?|ordering|booking|shop|store)|payment gateway|whatsapp(?: button)?|admin panel|dashboard)"
                      r"|(?:form|page|option|place) (?:for|to) [\w]+(?: [\w]+)?"),
        "hosting": w(r"(?:\w+ )?(?:domain(?: name)?|hosting|web address|godaddy|hostinger)"),
        "support": w(r"(?:maintenance|maintain|support|updates? after|after (?:the )?launch|amc)"),
    },
    "design": {
        "goal": w(r"so that [\w ]{3,60}|(?:get|want|need|bring) more \w+(?: \w+)?|to (?:promote|announce|advertise|invite) [\w ]{3,40}"),
        "audience": w(r"(?:our|for|target) (?:\w+ )?(?:customers|audience|visitors|students|parents|patients|members|tourists|clients|users|guests)"),
        "items": w(r"(?:\d{1,3}|an?|one|two|three|four|five|oru|rendu)\s+(?:\w+ ){0,2}(?:logos?|posters?|flyers?|banners?|brochures?|invitations?|business cards?|standees?|leaflets?)"),
        "size": w(r"a[0-6]|\d+\s*(?:x|by|×)\s*\d+(?:\s*(?:cm|mm|inch(?:es)?|in|ft|feet|px|pixels))?"),
        "usage": w(r"print(?:ed|ing)?|instagram|facebook|whatsapp status|social media|online|notice ?boards?|hoarding|t-?shirts?"),
        "filetype": w(r"pdf|png|jpe?g|svg|psd|ai file|vector|source files?|canva"),
    },
    "project": {
        "goal": w(r"so that [\w ]{3,60}|(?:get|want|need|bring) more \w+(?: \w+)?|our goal [\w ]{3,60}|the (?:goal|aim|purpose) [\w ]{3,60}"),
        "audience": w(r"(?:our|for|target) (?:\w+ )?(?:customers|audience|visitors|students|parents|patients|members|tourists|clients|users|guests|readers)"),
        "items": w(r"(?:\d{1,3}|an?|one|two|three|four|five|ten|oru|rendu|ek|do)\s+(?:[\w-]+ ){0,3}(?:apps?|videos?|reels?|articles?|posts?|presentations?|animations?|scripts?|e-?books?|photos?|illustrations?)"),
        "features": w(r"(?:[\w-]+ )?(?:log ?in|sign ?up|search|tracking|notifications?|payments?|subtitles?|captions?|voice-?over|music|dashboard|chat|maps?|reports?)"),
        "format": w(r"android|ios|iphone|ipad|windows|mp4|pdf|word|excel|powerpoint|instagram|youtube|facebook|whatsapp status|\d+\s*(?:x|by|×)\s*\d+"),
        "support": w(r"(?:maintenance|maintain|support|updates? after|after (?:the )?(?:launch|delivery)|amc)"),
    },
}
SHARED = {
    "content": w(r"(?:photos?|pictures?|images?|text|content|write[- ]?up|logo|matter)"),
    "acceptance": w(r"(?:done|finished|complete) (?:when|once|if) [\w ]{3,60}|(?:rounds? of )?(?:revisions?|changes included)|we will (?:test|check) [\w ]{3,40}"),
    "approver": w(r"(?:[\w']+ ){0,3}(?:approves?|final say|sign(?:s)? off|final decision|decides?)"),
}
SUPPLY = w(r"send|sends|provide|provides|supply|give|gives|share|have|has|write|writes|ready|anupuren|anuppuren|tharen|tharuven|iruku|irukku|you (?:write|make|take)")


def find_kind(text: str) -> str | None:
    site, design = len(WEBSITE.findall(text)), len(DESIGN.findall(text))
    if site:
        return "website"
    if design:
        return "design"
    return "project" if PROJECT.search(text) else None


def _claim(field: str, s: Sentence, m, deliverable: str = "") -> dict:
    quote = m.group().strip(" ,")
    return {"field": field, "value": quote, "unit": "", "deliverable": deliverable, "scope": "include", "sentence_id": s.id, "quote": quote}


def date_match(text: str):
    for pattern in (DAY_MONTH, ISO_DATE, NUMERIC_DATE, CALENDAR):
        m = pattern.search(text)
        if m:
            return m
    return None


def vague_claims(sentences: list[Sentence], taken: set[str]) -> list[dict]:
    """Vague look and speed words that no claim covers. This runs after the AI too, so none slips through."""
    out = []
    for field, patterns in (("style", [STYLE_VAGUE]), ("deadline", [SPEED_VAGUE, TAMIL_SPEED]), ("budget", [MONEY_VAGUE])):
        if field in taken:
            continue
        hit = next(((s, m) for s in sentences for p in patterns if (m := p.search(s.text))), None)
        if hit:
            s, m = hit
            event = EVENT.search(s.text, m.end()) if field == "deadline" else None
            if event and not re.search(r"[.;]", s.text[m.start():event.start()]):
                quote = s.text[m.start():event.end()].strip(" ,")
                out.append({"field": field, "value": quote, "unit": "", "deliverable": "", "scope": "include", "sentence_id": s.id, "quote": quote})
            else:
                out.append(_claim(field, s, m))
    return out


DATE_CUE = w(r"by|before|launch|live|ready|deadline|finish(?:ed)?|deliver(?:y|ed)?|need(?:ed)? it|within|kulla|venum|instead|make it|change")
MONEY_CUE = w(r"budget|spend|pay|afford|fee|quote|price|maximum|max|limit")


def other_values(sentences: list[Sentence], claims: list[dict]) -> list[dict]:
    """Dates and amounts that the AI left out. Two answers must never look like one."""
    out = []
    for field, find, cue in (("deadline", date_match, DATE_CUE), ("budget", money, MONEY_CUE)):
        used = {c["sentence_id"] for c in claims if c["field"] == field}
        if not used:
            continue
        for s in sentences:
            m = find(s.text)
            if m and s.id not in used and cue.search(s.text):
                whole = s.text.strip(" .!")  # the cue word, such as "by", must stay in the quote
                out.append({**_claim(field, s, m), "quote": whole, "value": whole})
    return out


def search(sentences: list[Sentence], kind: str) -> list[dict]:
    out = []
    for s in sentences:
        if kind == "website":
            for m in NAMED_PAGES.finditer(s.text):
                out.append(_claim("pages", s, m))
        for field, pattern in SEARCH[kind].items():
            for m in pattern.finditer(s.text):
                if field == "features" and re.fullmatch(r"(?:an?|the) page \w+ .*|page for .*", m.group(), re.I):
                    continue
                out.append(_claim(field, s, m, m.group() if field in ("features", "items") else ""))
        for field, pattern in SHARED.items():
            m = pattern.search(s.text)
            if m and (field != "content" or SUPPLY.search(s.text)):
                whole = s.text.strip(" .!")
                out.append({**_claim(field, s, m), "quote": whole, "value": whole} if field == "content" else _claim(field, s, m))
        m = date_match(s.text)
        if m:
            out.append(_claim("deadline", s, m))
        m = money(s.text)
        if m:
            whole = s.text.strip(" .!")
            out.append({**_claim("budget", s, m), "quote": whole, "value": whole})
    return out + vague_claims(sentences, {c["field"] for c in out})
