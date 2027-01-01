"""Split a message into numbered sentences and find a quote in it again."""
import re
from dataclasses import dataclass

ABBREVIATIONS = {"rs", "mr", "mrs", "ms", "dr", "e.g", "i.e", "no", "vs", "approx", "st", "inr"}
BULLET = re.compile(r"\s*(?:[-*•▪–]\s+|\(?\d{1,2}[.)]\s+)?")
END = re.compile(r"[.!?…।]+[\"'”’)\]]*(?=\s)")


@dataclass
class Sentence:
    id: str
    entry: int  # 0 is the first message, 1 and up are the client's replies
    start: int
    end: int
    text: str
    heading: str = ""  # the heading above a list, such as "Not needed:"


HEADING = re.compile(r"\s*[*_#]{0,3}\s*([^\r\n.!?]{2,60}?)\s*(?::\s*[*_]{0,3}|(?<=[*_]))\s*")


def split_sentences(text: str, entry: int = 0, first: int = 1) -> list[Sentence]:
    spans = []
    heading, in_list, last_end = "", False, 0
    for line in re.finditer(r"[^\r\n]+", text):
        bullet = BULLET.match(line.group()).end()
        listed = bool(line.group()[:bullet].strip())
        gap = len(re.findall(r"\r\n|\r|\n", text[last_end:line.start()])) > 1 or not line.group().strip()
        last_end = line.end()
        if not line.group().strip():
            continue
        title = HEADING.fullmatch(line.group()[bullet:])
        # A heading covers the list below it. Normal text after the list, or a new "Label: value" line, ends it.
        if title:
            heading, in_list = title.group(1), False
        elif not listed and (in_list or gap or re.match(r"\s*[^\s:][^:]{1,40}:\s", line.group())):
            heading = ""
        in_list = in_list or listed
        above = "" if title else heading
        start = line.start() + bullet
        for stop in END.finditer(text, start, line.end()):
            word = re.search(r"([\w.]*\w)\.$", text[start:stop.start() + 1])
            if word and text[stop.start()] == "." and word.group(1).lower() in ABBREVIATIONS:
                continue
            spans.append((start, stop.end(), above))
            start = stop.end()
        spans.append((start, line.end(), above))
    out = []
    for a, b, above in spans:
        while a < b and text[a].isspace():
            a += 1
        while b > a and text[b - 1].isspace():
            b -= 1
        if re.search(r"\w", text[a:b]):
            out.append(Sentence(f"S{first + len(out)}", entry, a, b, text[a:b], above))
    return out


SAME = {"“": '"', "”": '"', "„": '"', "«": '"', "»": '"', "‘": "'", "’": "'", "`": "'", "–": "-", "—": "-", "‑": "-"}
SKIP = "\u200b\u200c\u200d\ufeff\u00ad"


def normalise(text: str) -> tuple[str, list[int]]:
    """Ignore case, spacing and quote style. Keep a map back to the real positions."""
    chars, places = [], []
    for i, char in enumerate(text):
        if char in SKIP:
            continue
        if char.isspace():
            if chars and chars[-1] == " ":
                continue
            char = " "
        for c in SAME.get(char, char).lower():
            chars.append(c)
            places.append(i)
    return "".join(chars), places


def locate(quote: str, text: str) -> tuple[int, int] | None:
    """Where the quote stands in the text as whole words and whole numbers, or None."""
    needle = normalise(quote)[0].strip(" \"'.,;:!?…")
    if not re.search(r"\w", needle):
        return None
    hay, places = normalise(text)
    at = hay.find(needle)
    while at >= 0:
        end = at + len(needle)
        before, after = hay[:at], hay[end:]
        ok = not (needle[0].isalnum() and re.search(r"\w$", before))
        ok &= not (needle[-1].isalnum() and re.match(r"\w", after))
        ok &= not (needle[0].isdigit() and re.search(r"\d[.,]$", before))
        ok &= not (needle[-1].isdigit() and re.match(r"[.,]\d", after))
        if ok:
            return places[at], places[end - 1] + 1
        at = hay.find(needle, at + 1)
    return None


def utf16(text: str, index: int) -> int:
    """Browsers count an emoji as two characters. Python counts one."""
    return len(text[:index].encode("utf-16-le")) // 2


EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PHONE = re.compile(r"(?<![\w₹$€£])(?<!\d[.,])(?<!rs )(?<!rs\. )(?![0-5]\d{4}\s?-\s?\d{5}(?!\d))\+?\(?\d(?:[\s().-]{0,2}\d){9,13}(?!\w|,\d)", re.I)


def mask(text: str) -> str:
    """The browser does this first. The server repeats it before any text goes to the AI."""
    return PHONE.sub("[phone hidden]", EMAIL.sub("[email hidden]", text))
