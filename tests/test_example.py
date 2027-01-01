import json
from pathlib import Path

import pytest

from evaluation.make_example import EXAMPLES, ROOT, build


@pytest.mark.parametrize("name", EXAMPLES)
def test_saved_examples_are_up_to_date(name):
    assert json.loads((Path(ROOT) / "src" / f"{name}.json").read_text("utf-8")) == build(name)


def test_the_examples_show_what_they_are_for():
    tamil, poster = build("example-tamil")["statuses"], build("example-poster")["statuses"]
    assert [tamil[f] for f in ("pages", "features", "content", "budget", "deadline")] == ["confirmed"] * 3 + ["unclear"] * 2
    assert [poster[f] for f in ("items", "budget", "content", "style", "deadline")] == ["confirmed"] * 3 + ["unclear"] * 2
