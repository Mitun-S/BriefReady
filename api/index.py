"""One review route and one health route. No database, and no message text in any log."""
import logging
import sys
import time
from collections import defaultdict, deque
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from briefready.gemini import MODELS, Gemini
from briefready.pipeline import review
from briefready.rules import REASONS
from briefready.schema import MAX_CHARS, ReviewRequest

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
log = logging.getLogger("briefready")
PER_MINUTE = 5
visits: dict[str, deque] = defaultdict(deque)


def too_many(ip: str) -> bool:
    """A second line of defence. Vercel's firewall counts across all servers, this counts on one."""
    now = time.monotonic()
    if len(visits) > 5000:
        visits.clear()
    seen = visits[ip]
    while seen and now - seen[0] > 60:
        seen.popleft()
    if len(seen) >= PER_MINUTE:
        return True
    seen.append(now)
    return False


def fail(status: int, code: str) -> JSONResponse:
    return JSONResponse({"outcome": "error", "code": code}, status, headers={"Cache-Control": "no-store"})


@app.exception_handler(RequestValidationError)
async def bad_request(request: Request, error: RequestValidationError):
    return fail(422, "bad_request")  # the default answer would repeat the message


@app.middleware("http")
async def small_only(request: Request, call_next):
    if int(request.headers.get("content-length") or 0) > 250_000:
        return fail(413, "too_long")
    return await call_next(request)


@app.get("/api/health")
def health():
    return {"ok": True, "ai_ready": bool(Gemini().key), "provider": "Google Gemini", "models": MODELS}


@app.post("/api/review")
def review_route(body: ReviewRequest, request: Request):
    ip = request.headers.get("x-real-ip") or (request.client.host if request.client else "?")
    if too_many(ip):
        return fail(429, "too_many")
    if any(len(t) > MAX_CHARS for t in body.entries):
        return fail(413, "too_long")
    if body.mode == "ai" and not body.consent:
        return fail(400, "no_consent")
    began = time.monotonic()
    ai = Gemini() if body.mode == "ai" else None
    try:
        result = review(body, ai)
    except Exception as error:  # the type only: the text of an error can hold the message
        log.error("review failed type=%s", type(error).__name__)
        return fail(500, "server")
    log.warning("review outcome=%s mode=%s ai_error=%s tries=%s ms=%d", result["outcome"], result.get("mode"), result.get("ai_error"), ai.tries if ai else [], (time.monotonic() - began) * 1000)
    result["reason_texts"] = REASONS
    return JSONResponse(result, headers={"Cache-Control": "no-store"})
