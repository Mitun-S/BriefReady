"""Compare the checking layers on the same claims. Run: python evaluation/layers.py [--ai]

--ai adds the second AI check and needs GEMINI_API_KEY. Without it only the two layers in code are measured.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")

from briefready.gemini import Gemini
from briefready.pipeline import check, second_check
from briefready.text import split_sentences
from evaluation.claims import ROWS


def judge(message, field, scope, value, quote, ai=None):
    sentences = split_sentences(message)
    raw = {"field": field, "value": value, "scope": scope, "quote": quote, "sentence_id": "S1",
           "deliverable": value if field in ("pages", "features") else ""}
    claims, _ = check([raw], sentences, [message], "website", 1)
    if not claims:
        return "dropped", "dropped", "dropped", []
    c = claims[0]
    rules, final = "unclear" if c.reasons else "confirmed", ""
    if ai:
        second_check(ai, claims, sentences, "website", {})
        final = claims[0].status
    return "confirmed", rules, final, c.reasons


def score(rows, got):
    right = [r[5] for r in rows]
    shown = sum(g == "confirmed" for g in got)
    good = sum(g == r == "confirmed" for g, r in zip(got, right))
    return {"claims": len(rows), "should_be_confirmed": right.count("confirmed"), "shown_as_confirmed": shown, "correctly_confirmed": good,
            "wrongly_confirmed": shown - good, "missed": right.count("confirmed") - good, "invented_quotes_dropped": sum(g == r == "dropped" for g, r in zip(got, right))}


if __name__ == "__main__":
    out, wrong = [], []
    for row in ROWS:
        ai = Gemini() if "--ai" in sys.argv else None
        result = judge(*row[:5], ai=ai)
        out.append(result)
        if result[1] != row[5]:
            wrong.append({"message": row[0], "field": row[1], "scope": row[2], "quote": row[4], "right": row[5], "rules_said": result[1], "reasons": result[3]})
    report = {"quote_check_only": score(ROWS, [o[0] for o in out]), "with_word_rules": score(ROWS, [o[1] for o in out]), "word_rules_got_wrong": wrong}
    if "--ai" in sys.argv:
        report["with_second_ai_check"] = score(ROWS, [o[2] for o in out])
    if "--save" in sys.argv:
        (ROOT / "evaluation" / sys.argv[sys.argv.index("--save") + 1]).write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps(report, indent=1, ensure_ascii=False))
