"""A stand-in for the AI, so that tests are free and give the same result each time."""
from briefready.gemini import AIError

BAKERY = ("Hi, we need a modern website for our bakery. It should have Home, Menu and Contact pages, and a form for cake orders. "
          "Our last site cost 20,000. We want it quickly, before the Pongal sale. My sister will send the photos and text.")


def raw(field, value, sentence, quote, deliverable="", scope="include", unit=""):
    return {"field": field, "value": value, "unit": unit, "deliverable": deliverable, "scope": scope, "sentence_id": sentence, "quote": quote}


PAGES = "Home, Menu and Contact pages"
BAKERY_CLAIMS = [
    raw("style", "modern", "S1", "modern"),
    raw("pages", "Home", "S2", PAGES, "Home page"), raw("pages", "Menu", "S2", PAGES, "Menu page"), raw("pages", "Contact", "S2", PAGES, "Contact page"),
    raw("features", "Cake order form", "S2", "a form for cake orders", "Cake order form"),
    raw("budget", "20,000", "S3", "Our last site cost 20,000"),
    raw("deadline", "before the Pongal sale", "S4", "quickly, before the Pongal sale"),
    raw("content", "Client's sister supplies photos and text", "S5", "My sister will send the photos and text"),
]


class FakeAI:
    used = "fake-model"

    def __init__(self, claims, kind="website", title="Bakery website", verdict="yes", fail_first="", fail_second=""):
        self.claims, self.kind, self.title, self.verdict = claims, kind, title, verdict
        self.fail_first, self.fail_second, self.seen = fail_first, fail_second, []

    def extract(self, data):
        self.data = data
        if self.fail_first:
            raise AIError(self.fail_first)
        return {"kind": self.kind, "title": self.title, "claims": self.claims}

    def verify(self, items):
        self.seen = items
        if self.fail_second:
            raise AIError(self.fail_second)
        say = self.verdict if callable(self.verdict) else (lambda item: self.verdict)
        return {"results": [{"id": i["id"], "verdict": say(i), "reason": "test"} for i in items]}
