"""Build the three saved examples. The claims are written by hand, not by an AI. The checks are the real ones."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]

from fake import BAKERY, BAKERY_CLAIMS, FakeAI, raw

from briefready.pipeline import review
from briefready.rules import REASONS
from briefready.schema import ReviewRequest

TAMIL = "Anna, enga kadaikku oru website venum, seekiram. Home, Products and Contact pages venum. Login vendam. Photos naan anupuren. Pona site 15,000 aachu."
TAMIL_PAGES = "Home, Products and Contact pages"
TAMIL_CLAIMS = [
    raw("deadline", "quickly", "S1", "seekiram"),
    *[raw("pages", n, "S2", TAMIL_PAGES, f"{n} page") for n in ("Home", "Products", "Contact")],
    raw("features", "Login", "S3", "Login vendam", "Login", "exclude"),
    raw("content", "Client sends the photos", "S4", "Photos naan anupuren"),
    raw("budget", "15,000", "S5", "Pona site 15,000 aachu"),
]
POSTER = ("We need a poster for our college music fest. It should be colourful and eye-catching. The fest is on 12 February. "
          "I will send the logo and the band names. Budget is ₹2,500.")
POSTER_CLAIMS = [
    raw("items", "poster", "S1", "a poster", "Poster"), raw("style", "colourful and eye-catching", "S2", "colourful and eye-catching"),
    raw("deadline", "12 February", "S3", "The fest is on 12 February"), raw("content", "Client sends the logo and band names", "S4", "I will send the logo and the band names"),
    raw("budget", "₹2,500", "S5", "Budget is ₹2,500"),
]
EXAMPLES = {
    "example": (BAKERY, BAKERY_CLAIMS, "website", "Bakery website"),
    "example-tamil": (TAMIL, TAMIL_CLAIMS, "website", "Website venum"),
    "example-poster": (POSTER, POSTER_CLAIMS, "design", "College music fest poster"),
}


def build(name: str = "example") -> dict:
    text, claims, kind, title = EXAMPLES[name]
    # The date of an event is not the date the work must be ready. Only the second check can see that.
    second = lambda item: "no" if "fest is on" in item["marked_sentence"] else "yes"
    r = review(ReviewRequest(entries=[text]), FakeAI(claims, kind=kind, title=title, verdict=second))
    for c in r["claims"]:
        c["note"] = "This is the date of the fest, not of the poster." if c["note"] else ""
    return {**r, "ms": 0, "model": "", "reason_texts": REASONS}


if __name__ == "__main__":
    for name in EXAMPLES:
        (ROOT / "src" / f"{name}.json").write_text(json.dumps(build(name), indent=1, ensure_ascii=False) + "\n", "utf-8")
