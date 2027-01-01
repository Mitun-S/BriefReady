import json
import logging

import httpx
import pytest
from fastapi.testclient import TestClient
from fake import BAKERY, BAKERY_CLAIMS

from api import index
from briefready import gemini

web = TestClient(index.app)


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    index.visits.clear()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)


def google(monkeypatch, *answers):
    """Play Google's side. Each answer is a status code or a JSON object."""
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    calls, todo = [], list(answers)

    def handle(request):
        calls.append(request)
        a = todo.pop(0)
        if isinstance(a, int):
            return httpx.Response(a, json={"error": {"message": "x"}})
        text = a if isinstance(a, str) else json.dumps(a)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "thinking", "thought": True}, {"text": text}]}}]})

    real = gemini.Gemini.__init__
    monkeypatch.setattr(gemini.Gemini, "__init__", lambda self: real(self, client=httpx.Client(transport=httpx.MockTransport(handle))))
    return calls


FIRST = {"kind": "website", "title": "Bakery website", "claims": BAKERY_CLAIMS}
YES = {"results": [{"id": f"C{i}", "verdict": "yes", "reason": ""} for i in range(1, 9)]}


def post(**kw):
    return web.post("/api/review", json={"entries": [BAKERY], "consent": True, **kw})


def test_full_path_takes_two_calls_and_keeps_the_key_in_a_header(monkeypatch):
    calls = google(monkeypatch, FIRST, YES)
    r = post().json()
    assert [f for f, s in r["statuses"].items() if s == "confirmed"] == ["pages", "features", "content"]
    assert len(calls) == 2 and all("test-key" not in str(c.url) and c.headers["x-goog-api-key"] == "test-key" for c in calls)


def test_second_model_of_the_same_company_takes_over(monkeypatch):
    calls = google(monkeypatch, 429, FIRST, 503, YES)
    assert post().json()["mode"] == "ai"
    assert all(c.url.host == "generativelanguage.googleapis.com" for c in calls)


@pytest.mark.parametrize("answers,code", [((429, 429), "busy"), ((500, 500), "down"), (("not json", "[]"), "bad_answer")])
def test_ai_trouble_gives_a_marked_basic_check(monkeypatch, answers, code):
    google(monkeypatch, *answers)
    r = post().json()
    assert (r["mode"], r["ai_error"]) == ("basic", code) and "confirmed" not in r["statuses"].values()


def test_no_key_still_works():
    assert post().json()["ai_error"] == "not_configured"
    assert web.get("/api/health").json()["ai_ready"] is False


def test_no_consent_no_ai(monkeypatch):
    calls = google(monkeypatch, FIRST, YES)
    assert post(consent=False).status_code == 400 and not calls
    assert post(consent=False, mode="basic").json()["mode"] == "basic" and not calls


def test_limits():
    assert web.post("/api/review", json={"entries": ["a" * 4001], "mode": "basic"}).status_code == 413
    assert web.post("/api/review", content="x" * 300_000).status_code == 413
    codes = [post(mode="basic").status_code for _ in range(6)]
    assert codes[-1] == 429


def test_errors_and_logs_never_repeat_the_message(caplog, monkeypatch):
    secret = "SECRET-CAKE"
    r = web.post("/api/review", json={"entries": [secret], "wrong": secret})
    assert r.status_code == 422 and secret not in r.text
    monkeypatch.setattr(index, "review", lambda *a: 1 / 0 if not a else (_ for _ in ()).throw(ValueError(secret)))
    with caplog.at_level(logging.DEBUG, logger="briefready"):
        r = web.post("/api/review", json={"entries": [secret + " website please"], "mode": "basic"})
    assert r.status_code == 500 and secret not in r.text and secret not in caplog.text
