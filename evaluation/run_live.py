"""Run the made-up requests through the real AI. Needs GEMINI_API_KEY in the environment or in .env.local.

python evaluation/run_live.py practice|fresh|wider [model]     Results go to evaluation/results-live-<set>-<model>.json
Calls are spaced out, because the free plan counts them by the minute. A call that still fails is counted as failed.
"""
import json
import os
import statistics
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.stdout.reconfigure(encoding="utf-8")
if (ROOT / ".env.local").exists():
    for line in (ROOT / ".env.local").read_text("utf-8").splitlines():
        name, _, value = line.partition("=")
        if value.strip() and not name.startswith("#"):
            os.environ.setdefault(name.strip(), value.strip().strip("\"'"))

from briefready.gemini import MODELS, Gemini
from briefready.pipeline import review
from briefready.schema import ReviewRequest
from briefready.text import locate, utf16
from evaluation.cases import CASES, FRESH, WIDER

which = sys.argv[1] if len(sys.argv) > 1 else "practice"
model = sys.argv[2] if len(sys.argv) > 2 else MODELS[0]
CASES = {"practice": CASES, "fresh": FRESH, "wider": WIDER}[which]
GAP, gate, last = 4.2, threading.Lock(), [0.0]


class Paced(Gemini):
    def _ask(self, *a):
        with gate:
            time.sleep(max(0, last[0] + GAP - time.monotonic()))
            last[0] = time.monotonic()
        began = time.monotonic()
        try:
            return super()._ask(*a)
        finally:
            self.seconds = getattr(self, "seconds", 0) + time.monotonic() - began


def one(case):
    for wait in (0, 20):  # one second try, because free limits count by the minute
        time.sleep(wait)
        ai = Paced(models=[model], seconds=300)
        r = review(ReviewRequest(entries=[case["text"]], consent=True), ai)
        r["ms"], r["tries"] = round(ai.seconds * 1000), ai.tries
        if not r.get("ai_error") and r.get("second_check", True):
            break
    return r


def measure(case, r):
    row = {"text": case["text"][:60], "kind": r.get("kind"), "ms": r.get("ms"), "tries": r["tries"], "failed": bool(r.get("ai_error")) or not r.get("second_check", True)}
    if case["kind"] == "other" or r["outcome"] != "reviewed":
        row["stopped_rightly"] = (case["kind"] == "other") == (r["outcome"] == "unsupported")
        return row
    got = {f for f, s in r["statuses"].items() if s == "confirmed"}
    want = set(case["confirmed"])
    row |= {"slots": len(r["statuses"]), "wrongly_confirmed": sorted(got - want), "missed": sorted(want - got), "right": len(got & want), "want": len(want),
            "wrong_quotes": [f"{c['field']}: {c['quote']}" for c in r["claims"] if c["status"] == "confirmed" and c["field"] in got - want]}
    open_ = [(c["start"], c["end"]) for c in r["claims"] if c["status"] == "unclear"]
    caught = 0
    for word in case["vague"]:
        a, b = (utf16(case["text"], i) for i in locate(word, case["text"]))
        caught += any(s < b and a < e for s, e in open_)
    return row | {"vague": len(case["vague"]), "vague_caught": caught}


if __name__ == "__main__":
    if not Gemini().key:
        sys.exit("GEMINI_API_KEY is not set. See .env.example.")
    with ThreadPoolExecutor(4) as pool:
        rows = [measure(c, r) for c, r in zip(CASES, pool.map(one, CASES))]
    done = [r for r in rows if not r["failed"]]
    total = lambda key: sum(len(r[key]) if isinstance(r.get(key), list) else r.get(key, 0) for r in done)
    times = sorted(r["ms"] for r in done if r["ms"])
    shown = total("right") + total("wrongly_confirmed")
    report = {
        "set": which, "model": model, "date": time.strftime("%Y-%m-%d"), "requests": len(CASES), "failed_calls": len(rows) - len(done),
        "decisions": total("slots"), "wrongly_confirmed": total("wrongly_confirmed"), "confirmed_and_right": f"{total('right')} of {shown}",
        "supportable_facts_found": f"{total('right')} of {total('want')}", "vague_words_caught": f"{total('vague_caught')} of {total('vague')}",
        "unrelated_requests_stopped": f"{sum(r.get('stopped_rightly', False) for r in done)} of {sum(c['kind'] == 'other' for c in CASES)}",
        "seconds_median": round(statistics.median(times) / 1000, 1) if times else None,
        "seconds_90th": round(times[max(0, -(-len(times) * 9 // 10) - 1)] / 1000, 1) if times else None, "rows": rows}
    (ROOT / "evaluation" / f"results-live-{which}-{model}.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "rows"}, indent=1, ensure_ascii=False))
    for r in rows:
        if r["failed"] or r.get("wrongly_confirmed") or r.get("missed"):
            print(r["text"], "| wrong:", r.get("wrong_quotes"), "| missed:", r.get("missed"), "| failed:", r["failed"], r["tries"])
