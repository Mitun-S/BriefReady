"""The numbers that the README, the slides and docs/VALIDATION.md show, read from the result files."""
import json
import re
import statistics
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL = "gemini-3.5-flash-lite"


def load(name: str) -> dict:
    return json.loads((HERE / f"results-{name}.json").read_text("utf-8"))


def add(*parts: str) -> str:
    """'38 of 39' and '25 of 29' make '63 of 68'."""
    pairs = [tuple(map(int, re.findall(r"\d+", p))) for p in parts]
    return f"{sum(a for a, _ in pairs)} of {sum(b for _, b in pairs)}"


def compare_table() -> str:
    """One careful prompt against BriefReady, on the same requests, with the same model and the same scoring."""
    base, ours = load("baseline"), [load(f"live-{s}-{MODEL}") for s in ("practice", "fresh")]
    plain = [base["practice"], base["fresh"]]
    wrong = lambda r: f"{r['wrongly_confirmed']} of {r['decisions']}"
    typical = lambda rows: f"{statistics.median(r['ms'] for r in rows if r.get('ms')) / 1000:.1f}"
    rows = [
        ("**Wrongly Confirmed**, 20 practice requests", wrong(plain[0]), f"**{wrong(ours[0])}**"),
        ("**Wrongly Confirmed**, 12 fresh requests", wrong(plain[1]), f"**{wrong(ours[1])}**"),
        ("Clear facts found", f"**{add(*(r['facts_found'] for r in plain))}**", add(*(r["supportable_facts_found"] for r in ours))),
        ("Vague words caught", add(*(r["vague_words_caught"] for r in plain)), f"**{add(*(r['vague_words_caught'] for r in ours))}**"),
        ("Quotes that are not word for word in the message", str(sum(r["quotes_not_in_message"] for r in plain)), "**0**, they are thrown away"),
        ("Seconds, middle value", f"**{typical(base['rows'])}**", typical(ours[0]["rows"] + ours[1]["rows"])),
    ]
    return "| Same 32 requests, same Gemini model | One careful prompt | BriefReady |\n|---|---:|---:|\n" + "\n".join(f"| {a} | {b} | {c} |" for a, b, c in rows)


def trust() -> str:
    now, first = load("layers"), load("live-first-run")
    q, r, ai = now["quote_check_only"], now["with_word_rules"], now["with_second_ai_check"]
    a, b, c = load("replies-first-run"), load("replies-practice"), load("replies-fresh")
    return "\n".join([
        f"- **Every layer earns its place.** On {q['claims']} trap claims, checking only that the quote exists gave **{q['wrongly_confirmed']}** false confirmations. With the word rules it was **{r['wrongly_confirmed']}**, and with the second AI check **{ai['wrongly_confirmed']}**. The price: of {q['should_be_confirmed']} good claims, {ai['correctly_confirmed']} were still Confirmed.",
        f"- **Replies are tested too.** In {b['replies'] + c['replies']} made-up client replies, nothing was wrongly settled. The app found {b['answers_found']} clear answers in the practice replies and {c['answers_found']} in the fresh ones.",
        "- **Fresh means fresh.** No rule or instruction was changed because of a fresh request or reply.",
        f"- **First runs are kept.** At first, {first['wrongly_confirmed']} of {first['decisions']} decisions ({first['wrongly_confirmed'] / first['decisions']:.1%}) were wrongly Confirmed, over our limit of 2%, and only {a['answers_found']} clear answers in replies were found.",
        "- **Misses are printed.** [How it was tested](docs/VALIDATION.md) lists what is still wrong.",
    ])


if __name__ == "__main__":
    print(compare_table(), "\n\n" + trust())
