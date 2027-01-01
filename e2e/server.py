"""The real app with a stand-in for Google, for browser tests. Never deployed."""
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
os.environ["GEMINI_API_KEY"] = "test-key"

import httpx
import uvicorn
from fastapi.staticfiles import StaticFiles
from fake import BAKERY_CLAIMS, raw

from api import index
from briefready import gemini


def google(request):
    data = json.loads(json.loads(request.content)["contents"][0]["parts"][0]["text"])
    if "items" in data:
        out = {"results": [{"id": i["id"], "verdict": "yes", "reason": ""} for i in data["items"]]}
    else:
        new = data["sentences"]
        said = " ".join(s["text"] for s in new)
        if "FAIL" in said:
            return httpx.Response(429)
        if "capital of France" in said:
            out = {"kind": "other", "title": "", "claims": []}
        elif "₹25,000" in said:
            out = {"kind": "website", "title": "", "claims": [raw("budget", "₹25,000", new[0]["id"], "₹25,000")]}
        else:
            out = {"kind": "website", "title": "Bakery website", "claims": BAKERY_CLAIMS}
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(out)}]}}]})


real = gemini.Gemini.__init__
gemini.Gemini.__init__ = lambda self: real(self, client=httpx.Client(transport=httpx.MockTransport(google)))
index.PER_MINUTE = 10_000
index.app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
uvicorn.run(index.app, host="127.0.0.1", port=int(sys.argv[1]), log_level="warning")
