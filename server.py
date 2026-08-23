"""server.py - Lightweight Standard Library HTTP Server for NumberThingy.

Serves static web files (HTML, CSS, JS) and handles the JSON parsing API endpoint.
No external dependencies required (zero pip packages).

Usage:
    py server.py            # Serves on default port 8765
    py server.py 9000       # Serves on custom port 9000
"""

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Union
from urllib.parse import parse_qs, urlparse

from words_to_numbers import words_to_number

# Base directory for static files
BASE_DIR = Path(__file__).resolve().parent

# Supported MIME types for static assets
MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
}


class NumberThingyHandler(BaseHTTPRequestHandler):
    """HTTP Request Handler for static files and the words-to-number JSON API."""

    def _send(self, code: int, body: Union[str, bytes], content_type: str) -> None:
        """Send HTTP response with headers and payload."""
        payload = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self) -> None:
        """Handle GET requests for static files and the /api/parse route."""
        route = urlparse(self.path)
        path = route.path

        # 1. Root and index route
        if path in ("/", "/index.html"):
            self._serve_file(BASE_DIR / "index.html")

        # 2. JSON API route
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

        # 3. Static asset route with path traversal security check
        else:
            file_path = (BASE_DIR / path.lstrip("/")).resolve()
            if (file_path == BASE_DIR or BASE_DIR in file_path.parents) and file_path.is_file():
                self._serve_file(file_path)
            else:
                self._send(404, "404 Not Found", "text/plain; charset=utf-8")

    def _serve_file(self, file_path: Path) -> None:
        """Read and serve a local static file with its appropriate MIME type."""
        if not file_path.is_file():
            self._send(404, "404 Not Found", "text/plain; charset=utf-8")
            return

        content_type = MIME_TYPES.get(file_path.suffix.lower(), "application/octet-stream")
        content = file_path.read_bytes()
        self._send(200, content, content_type)

    def log_message(self, format: str, *args) -> None:
        """Silence standard console access logs for clean terminal output."""
        pass


def main() -> None:
    """Start the multi-threaded HTTP server."""
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server_address = ("127.0.0.1", port)
    httpd = ThreadingHTTPServer(server_address, NumberThingyHandler)
    print(f"Serving NumberThingy on http://127.0.0.1:{port} (Ctrl+C to stop)", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        httpd.server_close()


if __name__ == "__main__":
    main()
