"""Compare the checking layers on the same claims. Run: python evaluation/layers.py [--ai]

--ai adds the second AI check and needs GEMINI_API_KEY. Without it only the two layers in code are measured.
"""
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")

if (ROOT / ".env.local").exists():
    for line in (ROOT / ".env.local").read_text("utf-8").splitlines():
        name, _, key = line.partition("=")
        if key.strip() and not name.startswith("#"):
            os.environ.setdefault(name.strip(), key.strip().strip("\"'"))

from briefready.gemini import MODELS, Gemini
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
    found = list(c.reasons)
    rules, final = "unclear" if c.reasons else "confirmed", ""
    if ai:
        began = time.monotonic()
        if not second_check(ai, claims, sentences, "website", {}):
            final = "failed"  # no answer from Google is not a result
        else:
            final = claims[0].status
        if not c.reasons or "second_check" in c.reasons or final == "failed":
            time.sleep(max(0, 4.2 - (time.monotonic() - began)))  # the free plan counts calls by the minute
    return "confirmed", rules, final, found


def score(rows, got):
    right = [r[5] for r in rows]
    shown = sum(g == "confirmed" for g in got)
    good = sum(g == r == "confirmed" for g, r in zip(got, right))
    return {"claims": len(rows), "should_be_confirmed": right.count("confirmed"), "shown_as_confirmed": shown, "correctly_confirmed": good,
            "wrongly_confirmed": shown - good, "missed": right.count("confirmed") - good, "invented_quotes_dropped": sum(g == r == "dropped" for g, r in zip(got, right))}


if __name__ == "__main__":
    out, wrong = [], []
    for row in ROWS:
        ai = Gemini(models=MODELS[:1]) if "--ai" in sys.argv else None
        result = judge(*row[:5], ai=ai)
        out.append(result)
        if result[1] != row[5]:
            wrong.append({"message": row[0], "field": row[1], "scope": row[2], "quote": row[4], "right": row[5], "rules_said": result[1], "reasons": result[3]})
    report = {"quote_check_only": score(ROWS, [o[0] for o in out]), "with_word_rules": score(ROWS, [o[1] for o in out]), "word_rules_got_wrong": wrong}
    if "--ai" in sys.argv:
        report["with_second_ai_check"] = {**score(ROWS, [o[2] for o in out]), "model": MODELS[0], "failed_calls": sum(o[2] == "failed" for o in out)}
        report["second_ai_check_got_wrong"] = [{"message": r[0], "field": r[1], "quote": r[4], "right": r[5], "said": o[2]} for r, o in zip(ROWS, out) if o[2] != r[5]]
    if "--save" in sys.argv:
        (ROOT / "evaluation" / sys.argv[sys.argv.index("--save") + 1]).write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps(report, indent=1, ensure_ascii=False))
