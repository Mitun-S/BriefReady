"""Build the saved bakery example. The claims are written by hand, not by an AI. The checks are the real ones."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]

from fake import BAKERY, BAKERY_CLAIMS, FakeAI

from briefready.pipeline import review
from briefready.rules import REASONS
from briefready.schema import ReviewRequest


def build() -> dict:
    r = review(ReviewRequest(entries=[BAKERY]), FakeAI(BAKERY_CLAIMS))
    return {**r, "ms": 0, "model": "", "reason_texts": REASONS}


if __name__ == "__main__":
    (ROOT / "src" / "example.json").write_text(json.dumps(build(), indent=1, ensure_ascii=False) + "\n", "utf-8")
