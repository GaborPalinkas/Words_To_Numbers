"""A tiny local web UI for words_to_number. Stdlib only.

    py server.py            # http://127.0.0.1:8765
    py server.py 9000       # pick a port
"""

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from words_to_numbers import words_to_number

BASE_DIR = Path(__file__).resolve().parent

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
}


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, content_type):
        payload = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        route = urlparse(self.path)
        path = route.path

        if path in ("/", "/index.html"):
            self._serve_file(BASE_DIR / "index.html")
        elif path == "/api/parse":
            text = parse_qs(route.query).get("q", [""])[0]
            try:
                value = words_to_number(text)
                body = {
                    "ok": True,
                    "value": value,
                    "display": f"{value:,}",
                    "digits": len(str(abs(value))),
                }
            except ValueError as exc:
                body = {"ok": False, "error": str(exc)}
            self._send(200, json.dumps(body), "application/json; charset=utf-8")
        else:
            file_path = (BASE_DIR / path.lstrip("/")).resolve()
            if (file_path == BASE_DIR or BASE_DIR in file_path.parents) and file_path.is_file():
                self._serve_file(file_path)
            else:
                self._send(404, "not found", "text/plain; charset=utf-8")

    def _serve_file(self, file_path: Path):
        if not file_path.is_file():
            self._send(404, "not found", "text/plain; charset=utf-8")
            return
        content_type = MIME_TYPES.get(file_path.suffix.lower(), "application/octet-stream")
        content = file_path.read_bytes()
        self._send(200, content, content_type)

    def log_message(self, fmt, *args):
        pass  # quiet


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"serving on http://127.0.0.1:{port}  (ctrl-c to stop)", flush=True)
    server.serve_forever()
