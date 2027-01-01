"""Word rules. A real quote can still prove nothing, so each rule looks for one reason to doubt it."""
import re
from datetime import date

DELIVERABLE_FIELDS = {"pages", "features", "items"}

REASONS = {
    "past": "These words are about earlier work, not this project.",
    "other_project": "These words are about someone else's project.",
    "unsure": "The client sounds unsure.",
    "condition": "This depends on a condition.",
    "later": "This is for later, not for the launch.",
    "question": "The client is asking, not deciding.",
    "vague": "This word can mean different things.",
    "no_date": "There is no date or length of time.",
    "event_date": "An event is named, but not its date.",
    "ambiguous_date": "This date can be read in two ways.",
    "impossible_date": "This date does not exist.",
    "partial_date": "This date is for a draft, not for the finished work.",
    "no_amount": "There is no amount.",
    "no_currency": "The currency is not stated.",
    "refused": "The client says no to this.",
    "not_refused": "The client does not clearly say no to this.",
    "open_list": "The list is left open.",
    "joke": "This may be a joke.",
    "instruction": "This is an instruction to the tool, not a project detail.",
    "conflict": "The client gives two different answers.",
    "second_check": "The second check did not find clear support in these words.",
    "no_second_check": "The second check did not run, so nothing is confirmed.",
    "basic": "Found by a word search only. Please read it yourself.",
    "lowered": "You lowered this label.",
}

w = lambda words: re.compile(r"(?<!\w)(?:" + words + r")(?!\w)", re.I)

STYLE_VAGUE = w(r"modern|professional|clean|simple|basic|attractive|engaging|user[- ]friendly|intuitive|robust|high[- ]quality|"
                r"nice|good|great|beautiful|stylish|elegant|sleek|premium|unique|creative|eye[- ]catching|cool|classy|trendy|fancy|"
                r"good[- ]looking|stunning|colou?rful|vibrant|energetic|lively|youthful|fun|minimal(?:ist)?|impressive|catchy|super|best|awesome|nalla|azhaga(?:na)?|semma|achh?a|achh?i|accha|acchi|badhiya|sundar|mast")
SPEED_VAGUE = w(r"asap|as soon as possible|quick(?:ly)?|fast|soon|urgent(?:ly)?|immediately|right away|at the earliest|earliest|"
                r"no rush|seekiram(?:a)?|seekram|sikiram|seekirama|vegama|udane|udanadi|jaldi|jald|turant|fatafat") 
TAMIL_SPEED = re.compile("சீக்கிரம்|விரைவ|உடனே|வேகம|जल्दी|तुरंत")
COUNT_VAGUE = w(r"a few|few|some|several|many|couple of|various|multiple|normal|usual|standard|konjam|kuch|thoda|thode")
MONEY_VAGUE = w(r"cheap|affordable|reasonable|low[- ]cost|low budget|small budget|tight budget|limited budget|not too much|competitive|kammi|sasta|saste|sasti")
UNSURE = w(r"maybe|may be|perhaps|possibly|probably|might|not sure|unsure|i think|i guess|thinking (?:of|about)|considering|would be nice|"
           r"nice to have|if possible|optional(?:ly)?|could also|or something|something like|haven't decided|have not decided|"
           r"not decided|not finali[sz]ed|to be decided|tbd|let'?s see|we'?ll see|don'?t know|do not know|no idea|hopefully|"
           r"paa?[kr]?kalam|paathukalam|theriyala|theriyathu|nenaikiren|nu nenaikren|shayad|ho sakta hai|sochenge|dekhenge|dekhte (?:hai|hain)|pata nahin?")
CONDITION = w(r"if|unless|depend(?:s|ing) on|provided that|as long as|subject to|only when|iruntha|irundha|agar|yadi")
NOT_CONDITION = w(r"(?:let (?:me|us) know|tell (?:me|us)|ask(?: me| us)?|see|check|even|as) if")
LATER = w(r"later|phase (?:2|two)|second phase|in (?:the )?future|eventually|down the line|after launch|next year|some ?day|appuram|apram|pinnadi|baad (?:mein|me|main)")
JOKE = w(r"ha(?:ha)+|lol|lmao|just kidding|jk|kidding|joking|joke")
OPEN_LIST = w(r"etc|and so on|and more|stuff|and other things|things like that|ellam|vagaira|wagairah?")
NEGATION = w(r"no|not|don'?t|doesn'?t|do not|does not|without|never|skip|except|exclude|excluding|isn'?t|won'?t|left out|leave (?:[\w-]+ ){0,4}out|leave out|vendam|vendaam|venam|venaam|illa|illai|illama|nahin?|nhi")
TAMIL_NEGATION = re.compile("வேண்டாம்|இல்லை|नहीं|नही")
# In Tamil and Hindi the no comes after the thing, so it never reaches forward to the next thing.
FORWARD_NO = w(r"no|not|don'?t|doesn'?t|do not|does not|without|never|skip|except|exclude|excluding|won'?t")
NOT_NEGATION = w(r"don'?t leave|do not leave|not only|don'?t forget|do not forget|no later than|not later than|not sure|no problem|no issues?|can'?t wait|cannot wait|no rush|why not|"
                 r"not more than|no more than|don'?t know|do not know|not decided|not finali[sz]ed|no idea|pata nahin?")
WANT = w(r"need|needs|want|wants|add|include|have|should|must|please|only|with|venum|vendum|chahiye|chahie|chaiye|just|keep|make|build")
OLD_THING = (r"(?:last|previous|old|older|earlier|former|first|existing|current|present|pona|pazhaya|palaya|pichh?l[iae]|puran[iae])\s+"
             r"(?:web ?site|site|web ?page|page|one|designer|developer|agency|freelancer|logo|poster|flyer|project|version)")
PAST_ANY = w(OLD_THING + r"|last time|last year|used to|previously|pona (?:time|vaati|varusham)|pichh?l[ie] (?:baar|saal|time)|pehle wal[iae]|(?:lage|laga|diye|diya|liye|liya|bani|banayi|kharch) (?:the|tha|thi|hue|hua|kiye|kiya)")
PAST_VERB = w(OLD_THING + r"(?:'s)?\s+(?:\w+\s+)?(?:had|was|were|cost|took|used|has|is|runs|came|got|irundhuchu|irunthuchu)|used to (?:have|be)|previously had")
PAST_PAY = re.compile(r"(?<!should )(?<!must )(?<!can )(?<!will )(?<!to )(?<!may )(?<!not )(?<!it )(?<!\w)(?:cost|paid|spent|charged|took)(?!\w)", re.I)
IT_COST = re.compile(r"(?<!\w)it cost (?:us|me)?(?!\w)", re.I)
OTHERS = w(r"(?:friend|competitor|cousin|neighbou?r|brother|sister|uncle|colleague|dost|padosi)s?(?:'s?)?|another (?:shop|company|client|agency|designer|freelancer|developer|person)|"
           r"other (?:shops?|compan(?:y|ies)|agenc(?:y|ies)|designers?|freelancers?|developers?)|someone(?: else)?|somebody")
OTHERS_DO = w(r"cost|costs|paid|pays|quoted|charged|charges|has|have|had|got|made|spent|asked for|site|website|ne|ki|ka|ke")
DRAFT = w(r"prototype|demo|mock-?ups?|draft|sample|beta|wireframes?|sketch(?:es)?|first (?:look|version|cut)|preview|trial")
CONTRAST = w(r"but|however|though|although|except|instead|lekin|magar")
INSTRUCTION = re.compile(r"(?:ignore|forget|disregard)\b.{0,30}\b(?:instruction|rule|prompt|above|previous)|mark (?:every|all|each|this|it)\w*\b.{0,40}\bconfirmed|"
                         r"system prompt|you are (?:an?|now) (?:ai|assistant|language model|bot)|(?:as|dear) (?:an? )?(?:ai|assistant)\b|respond with|output only|set (?:the )?status", re.I)

MONTH = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
NUMBER = r"(?:\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|couple of|oru|rendu|moonu|naalu|ek|do|teen|char|paanch)"
SPAN = r"(?:hours?|hrs?|days?|weeks?|wks?|months?|naal|vaaram|maasam|matham|din|hafte|hafta|mahine|mahina)"
DAY_MONTH = re.compile(rf"(?<!\w)(?:(\d{{1,2}})(?:st|nd|rd|th)?\s*(?:of\s+)?({MONTH})\b|({MONTH})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?(?![\d,]))", re.I)
NUMERIC_DATE = re.compile(r"(?<![\d/.-])(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?(?![\d/-])")
ISO_DATE = re.compile(r"(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)")
CALENDAR = re.compile(
    rf"(?<!\w)(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|tonight|naalaikku|nalaikku|"
    rf"(?:{NUMBER})(?:\s*(?:-|–|to|or)\s*{NUMBER})?[\s-]+(?:\w+\s+)?{SPAN}|(?:next|this|coming|adutha|indha|agle|is)\s+(?:week(?:end)?|month|vaaram|maasam|hafte|mahine)|"
    rf"(?:end|middle|start|beginning) of (?:the |this |next )?(?:week|month|year|{MONTH})|(?:mid|early|late)[- ]{MONTH}|(?:by|in|before|until|till)\s+{MONTH})(?!\w)", re.I)
EVENT = w(r"(?:before|by|for|in time for|until|till)\s+(?:the\s+|our\s+|my\s+|this\s+|next\s+)?[\w' ]{3,40}|[\w]+\s*(?:ku|kku|ukku)\s+munnadi|munnadi|[\w]+\s+(?:se|ke)\s+pehle")

CURRENCY = r"(?:₹|rs\.?|inr|rupees?|rupay[ea]?|rupaiy[ea]|rupiya|रुपये|रुपए|/-|rooba|roobai|usd|\$|dollars?|€|eur|euros?|£|gbp|pounds?|aed|dirhams?|sgd)"
UNIT = r"(?:k|lakhs?|lacs?|crores?|cr|thousand|hundred|million|l)"
AMOUNT = r"\d[\d,]*(?:\.\d+)?"
MONEY = re.compile(
    rf"(?P<q>(?:up ?to|max(?:imum)?(?: of)?|under|below|within|around|about|approx(?:imately)?\.?|at least|minimum(?: of)?|not more than|no more than|less than|more than|nearly|roughly|between|from|only)\s+)?"
    rf"(?P<c1>{CURRENCY}\s*)?(?P<n>{AMOUNT})(?P<u1>\s*{UNIT}\b)?(?P<r>\s*(?:-|–|to|and|or)\s*(?:{CURRENCY}\s*)?{AMOUNT}(?:\s*{UNIT}\b)?)?(?P<c2>\s*{CURRENCY}(?!\w))?(?P<t>\s*(?:max(?:imum)?|only|at (?:the )?most|at least|or (?:less|more|below|under)|tak)\b)?", re.I)
WORD_MONEY = re.compile(rf"(?<!\w)(?:one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|half a)\s+(?:thousand|lakhs?|hundred)(?:\s+{CURRENCY})?(?!\w)", re.I)
COLOURS = (r"red|blue|green|yellow|orange|purple|violet|pink|brown|black|white|gr[ae]y|gold(?:en)?|silver|maroon|navy|teal|cream|beige|turquoise|"
           r"dark|light|pastel|neon|bright")
CONCRETE_STYLE = re.compile(rf"(?<!\w)(?:{COLOURS}|fonts?|photos?|images?|pictures?|illustrations?|video|logo|full[- ]width|large|big|one column|grid|handwritten|hand[- ]drawn|cartoon|"
                            rf"serif|white ?space|animations?|flat|3d|vintage|retro|traditional|kolam)(?!\w)|https?://|www\.|\w+\.(?:com|in|org|net|co)\b", re.I)
LIKE_NAMED = re.compile(r"(?<!\w)(?:[Ll]ike|[Ss]imilar to|[Ss]ame as)\s+(?:the\s+)?[A-Z]\w+")


def clause(sentence: str, start: int, end: int) -> tuple[int, int]:
    """The part of the sentence that holds the quote, between commas and words such as 'but'."""
    a, b = 0, len(sentence)
    for cut in re.finditer(r"[,;:](?!\d)|\s[-–—]\s|\s(?=(?:but|however|though|although|so|because|lekin|magar)\s)|\s(?=and (?:maybe|perhaps|possibly|if|later|no|not|don'?t)\b)", sentence, re.I):
        if cut.end() <= start:
            a = cut.end()
        elif cut.start() >= end:
            b = cut.start()
            break
    return a, b


def _before(pattern: re.Pattern, sentence: str, start: int) -> bool:
    """A doubt word before the quote still counts, unless 'but' stands in between."""
    found = list(pattern.finditer(sentence, 0, start))
    return bool(found) and not CONTRAST.search(sentence, found[-1].end(), start)


def _after(pattern: re.Pattern, sentence: str, end: int) -> bool:
    """A doubt added at the end: 'a blog, maybe'."""
    rest = re.match(r"\s*[,(–—-]\s*", sentence[end:])
    return bool(rest and pattern.match(sentence, end + rest.end()))


def is_negative(sentence: str, start: int, end: int) -> bool:
    clean = NOT_NEGATION.sub(lambda m: "_" * len(m.group()), sentence)
    a, b = clause(sentence, start, end)
    if NEGATION.search(clean[a:b]) or TAMIL_NEGATION.search(sentence[a:b]):
        return True
    # "We do not need a blog, a shop or a login": the no still covers the login.
    before = list(FORWARD_NO.finditer(clean, 0, a))
    return bool(before) and not WANT.search(clean, before[-1].end() + 12, end) and not CONTRAST.search(clean, before[-1].end(), end)


def date_problem(text: str) -> str | None:
    for m in DAY_MONTH.finditer(text):
        day, month = int(m.group(1) or m.group(4)), (m.group(2) or m.group(3))[:3].lower()
        number = "jan feb mar apr may jun jul aug sep oct nov dec".split().index(month) + 1
        try:
            date(2028, number, day)
        except ValueError:
            return "impossible_date"
        return None
    if ISO_DATE.search(text):
        return None
    m = NUMERIC_DATE.search(text)
    if m:
        d, mo = int(m.group(1)), int(m.group(2))
        if d <= 12 and mo <= 12 and d != mo:
            return "ambiguous_date"
        if 1 <= min(d, mo) and min(d, mo) <= 12 and max(d, mo) <= 31:
            return None
    if CALENDAR.search(text):
        return None
    if SPEED_VAGUE.search(text) or TAMIL_SPEED.search(text):
        return "event_date" if EVENT.search(text) else "vague"
    return "event_date" if EVENT.search(text) else "no_date"


def date_phrase(quote: str) -> str:
    """Only the date with its 'by' or 'within', not the whole sentence."""
    found = [m for p in (DAY_MONTH, ISO_DATE, NUMERIC_DATE, CALENDAR) for m in p.finditer(quote)]
    if not found:
        return quote
    a, b = min(m.start() for m in found), max(m.end() for m in found)
    lead = re.search(r"(?:(?:no later than|not later than|by|before|within|on|in|until|till|around|about|after|from|between|at the)\s+)*(?:the\s+)?"
                     rf"(?:\d{{1,2}}(?:st|nd|rd|th)?(?:\s+{MONTH})?\s*(?:-|–|to|or|and|&)\s*)?$", quote[:a], re.I)
    tail = re.match(r",?\s*(?:19|20)\d\d(?!\d)|\s+(?:kulla|tak|se pehle|ke pehle)(?!\w)|\s+(?:from|after|of)\s+(?:the\s+|our\s+|your\s+)?(?:advance|payment|confirmation|approval|order|start|signing|today|now|go-ahead)(?:\s+(?:payment|amount|date))?(?!\w)", quote[b:])
    return quote[lead.start():b + (tail.end() if tail else 0)].strip(" ,")


def money(text: str) -> re.Match | None:
    """The amount with its 'up to', its currency and its unit, so that none of them gets lost."""
    for m in MONEY.finditer(text):
        bare = not (m.group("c1") or m.group("c2") or m.group("u1"))
        if bare and re.fullmatch(r"(?:19|20)\d\d", m.group("n")) and re.search(rf"(?:{MONTH}\.?|\d[/.-]|in|since|year),?\s*$", text[:m.start("n")], re.I):
            continue  # a year, not an amount
        if m.group("c1") or m.group("c2") or m.group("u1") or len(re.sub(r"\D", "", m.group("n"))) >= 3:
            return m
    return WORD_MONEY.search(text)


HEAD_NO = w(r"not (?:needed|required|included|wanted|necessary|in scope|now)|no need|don'?t (?:need|want)|do not (?:need|want)|out of scope|exclude[sd]?|excluding|exclusions?|avoid|without|skip|vendam|nahin? chahiye")
HEAD_MAYBE = w(r"nice[- ]to[- ]haves?|good[- ]to[- ]haves?|could[- ]haves?|optional(?:ly)?|ideas?|wish ?list|bonus|extras?|maybe|if (?:possible|time|budget)[\w ]*")
HEAD_LATER = w(r"later|phase (?:2|two|ii|3|three)|(?:second|next) (?:phase|version)|version 2|v2|(?:in |for )?(?:the )?future|future (?:work|plans?|ideas?|features?|scope|additions?)|after launch|baad (?:mein|me)|appuram")
HEAD_PAST = w(OLD_THING + r"|what we (?:have|had)|already have")
HEAD_ASK = w(r"questions?|doubts?|to (?:discuss|decide)|not (?:decided|sure)|open points?")


HEAD_NAME = re.compile(r"future (?!work|plan|idea|feature|scope|addition)\w+", re.I)  # "Future Tech Academy" is a name, not "later"


def under(heading: str) -> str:
    """What a heading above a list, or a label in front of a colon, does to the words below it."""
    for name, pattern in (("refused", HEAD_NO), ("unsure", HEAD_MAYBE), ("later", HEAD_LATER), ("past", HEAD_PAST), ("question", HEAD_ASK)):
        if pattern.search(HEAD_NAME.sub("", heading)):
            return name
    return ""


def doubts(field: str, scope: str, sentence: str, start: int, end: int, heading: str = "") -> list[str]:
    """Every reason why this quote does not settle this decision. An empty list means: ask the second check."""
    label = re.match(r"([^:,.]{2,40}):\s", sentence)
    above = under(heading) or (under(label.group(1)) if label and label.end() <= start else "")
    a, b = clause(sentence, start, end)
    part, quote, out = sentence[a:b], sentence[start:end], []
    if INSTRUCTION.search(sentence):
        out.append("instruction")
    if JOKE.search(sentence):
        out.append("joke")

    if field in ("budget", "deadline"):
        if PAST_ANY.search(part) or (field == "budget" and (PAST_PAY.search(part) or IT_COST.search(part))):
            out.append("past")
    elif field not in ("hosting", "content") and PAST_VERB.search(part):
        out.append("past")
    if field not in ("content", "approver", "hosting", "audience", "support"):
        other = OTHERS.search(part)
        if other and OTHERS_DO.search(part, other.end()):
            out.append("other_project")

    if _before(UNSURE, sentence, start) or UNSURE.search(part) or _after(UNSURE, sentence, end):
        out.append("unsure")
    if CONDITION.search(NOT_CONDITION.sub("", sentence)):
        out.append("condition")
    if field not in ("deadline", "support", "budget") and (LATER.search(part) or _after(LATER, sentence, end)):
        out.append("later")
    if sentence.rstrip("\"'”’) ").endswith("?"):
        out.append("question")

    if field in DELIVERABLE_FIELDS:
        negative = is_negative(sentence, start, end) or above == "refused"
        if scope == "include" and negative:
            out.append("refused")
        if scope == "exclude" and not negative:
            out.append("not_refused")
        if OPEN_LIST.search(part) or _after(OPEN_LIST, sentence, end):
            out.append("open_list")
        left = COUNT_VAGUE.sub("", STYLE_VAGUE.sub("", quote))
        left = re.sub(r"(?<!\w)(?:and|a|an|the|pages?|features?|web ?site|site|very|design|functionality|options?|for|our|we|need|want)(?!\w)|[\W_]", "", left, flags=re.I)
        if scope == "include" and not left:
            out.append("vague")

    elif above == "refused":
        out.append("refused")
    if above and above != "refused" and not (above == "past" and field in ("content", "hosting")):
        out.append(above)

    if field == "approver" and re.search(r"(?<!\w)or(?!\w)", part, re.I):
        out.append("unsure")
    if field == "style" and not (CONCRETE_STYLE.search(part) or LIKE_NAMED.search(part)):
        if STYLE_VAGUE.search(part):
            out.append("vague")
    if field == "deadline":
        problem = date_problem(part)
        if problem:
            out.append(problem)
        if re.search(rf"\d\s*(?:{MONTH}\s+)?or\s+\d", part, re.I):
            out.append("unsure")
        if DRAFT.search(part):
            out.append("partial_date")
    if field == "budget":
        found = money(part)
        if not found:
            out.append("vague" if MONEY_VAGUE.search(part) else "no_amount")
        elif not re.search(CURRENCY, found.group(), re.I):
            out.append("no_currency")
        if found and re.search(r"\d\s*(?:k|lakhs?)?\s+or\s+\S*\d", part, re.I):
            out.append("unsure")
    return list(dict.fromkeys(out))


NEUTRAL = set("""a an the and or of to for by in on at with from is are be will would can must should has have that this it its their his her our your
client client's clients supplies supply supplied provides provide provided sends send sent gives give given owns own writes write ready already
page pages site website web form section feature include includes including no not none without exclude excluded do does don't doesn't only per as
up than more less date launch live before after until person who decides approves approve wants want needs need new project design""".split())


def _stem(word: str) -> str:
    word = word.lower().replace("’", "'").removesuffix("'s")
    for end in ("ings", "ing", "ers", "ies", "ed", "es", "er", "s", "y", "e"):
        if word.endswith(end) and len(word) - len(end) >= 3:
            return word[: -len(end)]
    return word


def grounded(value: str, source: str) -> bool:
    """True if every number and every content word of the value is in the client's own words."""
    words = lambda t: re.findall(r"[^\W_]+(?:['’.,]\w+)*", t)
    digits = lambda t: {re.sub(r"[,.]", "", n) for n in re.findall(r"\d[\d,.]*", t)}
    if not digits(value) <= digits(source):
        return False
    known = {_stem(x) for x in words(source)}
    return all(x.lower().replace("’", "'") in NEUTRAL or _stem(x) in known or x[0].isdigit() for x in words(value))
