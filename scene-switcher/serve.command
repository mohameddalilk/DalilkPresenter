#!/bin/bash
# Double-click this file (or run it) to serve the app locally.
# IMPORTANT: serve over http://localhost — NOT file:// (localStorage is flaky)
# and NOT https:// (the browser blocks the plain-http call to Companion as
# mixed content). Port 5500 avoids colliding with Companion on 8000.
cd "$(dirname "$0")"
PORT=5500
echo "Serving Scene Switcher at http://localhost:$PORT  (Ctrl+C to stop)"
open "http://localhost:$PORT" 2>/dev/null || true
exec python3 -m http.server "$PORT"
