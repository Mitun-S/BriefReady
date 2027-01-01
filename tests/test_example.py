import json
from pathlib import Path

from evaluation.make_example import ROOT, build


def test_saved_example_is_up_to_date():
    assert json.loads((Path(ROOT) / "src" / "example.json").read_text("utf-8")) == build()
