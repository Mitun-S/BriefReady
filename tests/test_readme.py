"""The README and the documents must say what the result files say, and every file they point to must exist."""
import re
import sys
from pathlib import Path

import pytest

from evaluation.readme_numbers import compare_table, load, runs_table, trust

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["README.md", *(f"docs/{p.name}" for p in sorted((ROOT / "docs").glob("*.md")))]
read = lambda name: (ROOT / name).read_text("utf-8")
slug = lambda h: re.sub(r"[^\w\- ]", "", h.strip().lower()).replace(" ", "-")


def test_the_readme_shows_the_result_files():
    assert compare_table() in read("README.md")
    assert trust() in read("README.md")
    assert compare_table() in read("docs/VALIDATION.md")
    assert runs_table() in read("docs/VALIDATION.md")


def test_the_stages_show_the_result_files():
    first, practice, fresh = load("live-first-run"), load("live-practice-1-jan"), load("live-fresh-1-jan")
    rate = lambda r: f"{r['wrongly_confirmed'] / r['decisions']:.1%}"
    for text in (f"**{rate(first)} wrongly Confirmed**", f"{rate(practice)} on the same requests, {rate(fresh)} on 12 fresh ones"):
        assert text in read("README.md"), text


@pytest.mark.parametrize("page", PAGES)
def test_every_link_and_picture_exists(page):
    text = read(page)
    for target in re.findall(r"\]\(([^)\s]+)\)", text) + re.findall(r'(?:src|href)="([^"]+)"', text):
        if target.startswith("http"):
            continue
        name, _, anchor = target.partition("#")
        file = (ROOT / page).parent / name if name else ROOT / page
        assert file.exists(), target
        if anchor:
            assert anchor in {slug(h) for h in re.findall(r"^#+ (.+)$", file.read_text("utf-8"), re.M)}, target


def test_every_picture_says_what_it_shows():
    text = read("README.md")
    assert all(len(alt) > 15 for alt in re.findall(r"!\[([^\]]*)\]", text) + re.findall(r'<img[^>]*alt="([^"]*)"', text))
    assert text.count("<img") == len(re.findall(r'<img[^>]*alt="', text))


def test_no_script_hides_a_python_module():
    """Running evaluation/layers.py puts its folder first, so a file named numbers.py there would break Python itself."""
    assert not {p.stem for folder in ("evaluation", "e2e", "tests") for p in (ROOT / folder).glob("*.py")} & sys.stdlib_module_names
