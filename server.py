"""
Year-End Party photo upload server.

Receives up to 10 images per request and saves them into a folder inside
your OneDrive sync folder, so the OneDrive desktop app uploads them to the
company OneDrive automatically.

Run:
    ONEDRIVE_PHOTO_DIR="C:/Users/you/OneDrive - PAEC/Year-End Party Photos" \
    ALLOWED_ORIGIN="https://YOUR-USERNAME.github.io" \
    python server.py
"""

import os
import uuid
from datetime import datetime
from pathlib import Path

from flask import Flask, jsonify, request

UPLOAD_DIR = Path(os.environ["ONEDRIVE_PHOTO_DIR"]).expanduser()
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")
PORT = int(os.environ.get("PORT", "5000"))

MAX_FILES = 10
MAX_BYTES = 20 * 1024 * 1024  # 20 MB per photo
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".heic", ".webp", ".gif"}

app = Flask(__name__)


@app.after_request
def add_cors_headers(resp):
    resp.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    resp.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return resp


@app.route("/upload", methods=["POST", "OPTIONS"])
def upload():
    if request.method == "OPTIONS":
        return ("", 204)

    files = request.files.getlist("photos")
    if not files:
        return jsonify(error="No photos received."), 400
    if len(files) > MAX_FILES:
        return jsonify(error=f"You can upload at most {MAX_FILES} photos at once."), 400

    # Validate everything first so a bad file doesn't leave a partial upload.
    payloads = []
    for f in files:
        ext = Path(f.filename or "").suffix.lower()
        if ext not in ALLOWED_EXT:
            return jsonify(error=f"'{f.filename}' is not a supported image type."), 400
        data = f.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            return jsonify(error=f"'{f.filename}' is larger than 20 MB."), 413
        payloads.append((ext, data))

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    saved = []
    for ext, data in payloads:
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        name = f"{stamp}_{uuid.uuid4().hex[:8]}{ext}"
        (UPLOAD_DIR / name).write_bytes(data)
        saved.append(name)

    return jsonify(saved=saved)


if __name__ == "__main__":
    # Listen on all interfaces so the tunnel (or LAN) can reach it.
    app.run(host="0.0.0.0", port=PORT)
