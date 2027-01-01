import json
from pathlib import Path

from briefready.text import locate, mask, split_sentences, utf16


def texts(message):
    return [s.text for s in split_sentences(message)]


def test_sentences_and_positions():
    message = "Hi! We need 5 pages.\n- Home page\n2. Menu page\nBudget is Rs. 20,000. Thanks"
    found = split_sentences(message)
    assert [s.text for s in found] == ["Hi!", "We need 5 pages.", "Home page", "Menu page", "Budget is Rs. 20,000.", "Thanks"]
    assert all(message[s.start:s.end] == s.text for s in found)
    assert [s.id for s in found] == ["S1", "S2", "S3", "S4", "S5", "S6"]


def test_decimals_and_sites_do_not_split():
    assert texts("Version 2.5 like example.com please") == ["Version 2.5 like example.com please"]


def test_quote_ignores_case_spacing_and_quote_style():
    text = "We  want “Home”\u00a0and Menu"
    a, b = locate('want "home" and menu', text)
    assert text[a:b] == "want “Home”\u00a0and Menu"


def test_numbers_must_match_whole():
    assert locate("20,000", "We can spend 120,000") is None
    assert locate("20,000", "We can spend 20,000,000") is None
    assert locate("2 January", "by 12 January") is None
    assert locate("20", "20,000") is None
    assert locate("20,000", "We can spend ₹20,000.")


def test_words_must_match_whole():
    assert locate("log", "a blog page") is None
    assert locate("...", "a blog page") is None


def test_browser_positions_with_emoji():
    assert utf16("🎂 cake", 2) == 3


def test_contact_details_are_hidden_but_prices_stay():
    for before, after in json.loads((Path(__file__).parent / "mask_cases.json").read_text("utf-8")):
        assert mask(before) == after
