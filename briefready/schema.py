"""The shapes that go in and out. Anything that does not fit is rejected before the checks run."""
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

KINDS = json.loads((Path(__file__).parent / "decisions.json").read_text("utf-8"))
FIELDS = {kind: {f["id"]: f for f in spec["fields"]} for kind, spec in KINDS.items()}
ALL_FIELDS = list(dict.fromkeys(f for spec in FIELDS.values() for f in spec))
MAX_CHARS = 4000
MAX_ENTRIES = 6


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RawClaim(Strict):
    """One claim as the AI suggests it. It is only a suggestion."""
    field: str = Field(max_length=20)
    value: str = Field(min_length=1, max_length=300)
    unit: str = Field("", max_length=40)
    deliverable: str = Field("", max_length=120)
    scope: Literal["include", "exclude"]
    sentence_id: str = Field(max_length=8)
    quote: str = Field(min_length=1, max_length=600)


class Claim(Strict):
    """One claim after the checks. Positions count as the browser counts them."""
    id: str = Field(max_length=8)
    field: str = Field(max_length=20)
    value: str = Field(max_length=900)
    deliverable: str = Field("", max_length=200)
    scope: Literal["include", "exclude"]
    status: Literal["confirmed", "unclear", "resolved"]
    reasons: list[str] = Field(default_factory=list, max_length=30)
    note: str = Field("", max_length=300)
    entry: int = Field(ge=0, lt=MAX_ENTRIES)
    sentence_id: str = Field(max_length=8)
    start: int = Field(ge=0)
    end: int = Field(ge=0)
    quote: str = Field(max_length=900)
    said: str = Field("", max_length=300)  # the AI's own words before our checks. Empty if a word rule found it


class Asked(Strict):
    field: str = Field(max_length=20)
    question: str = Field(max_length=500)


class ReviewRequest(Strict):
    """The first message, then any replies. With replies, 'previous' holds the claims found so far."""
    entries: list[str] = Field(min_length=1, max_length=MAX_ENTRIES)
    mode: Literal["ai", "basic"] = "ai"
    consent: bool = False
    kind: Literal["website", "design", "project"] | None = None
    previous: list[Claim] = Field(default_factory=list, max_length=200)
    asked: list[Asked] = Field(default_factory=list, max_length=12)
