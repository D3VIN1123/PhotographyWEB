#!/usr/bin/env python3
"""
Photography site server — zero dependencies (Python 3.8+ standard library only).

  python3 server.py            → site at http://localhost:4173/photo  ·  admin at /admin

Serves the static public site from ./public (photography in ./public/photo), the admin UI from ./photo/admin,
and a small JSON API the admin uses to edit content + upload images.

Environment variables (all optional):
  PORT            port to listen on (default 4173)
  HOST            interface to bind (default 127.0.0.1; use 0.0.0.0 on a server)
  ADMIN_PASSWORD  admin password (overrides the one created in the browser)
  CONTENT_DIR     folder holding data/content.json and uploads/ (default ./public/photo)

The backstage edits one *section* at a time (?section=photo | 3d on the API; photo when left out). Each section
has its own content file and uploads folder — see SECTIONS. New subpages (/art, /design, …) are added there.
"""
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
PHOTO = PUBLIC / "photo"   # the photography section: index.html, css, js, data, uploads
ADMIN = ROOT / "photo" / "admin"
CONTENT = Path(os.environ.get("CONTENT_DIR") or PHOTO).resolve()
DATA_FILE = CONTENT / "data" / "content.json"
UPLOADS = CONTENT / "uploads"
BACKUPS = ROOT / ".backups"
AUTH_FILE = ROOT / ".admin.json"

PORT = int(os.environ.get("PORT", "4173"))
HOST = os.environ.get("HOST", "127.0.0.1")
ENV_PASSWORD = os.environ.get("ADMIN_PASSWORD") or ""

MAX_UPLOAD = 60 * 1024 * 1024
MAX_VIDEO = 95 * 1024 * 1024          # GitHub refuses files over 100 MB
MAX_JSON = 8 * 1024 * 1024
SESSION_TTL = 60 * 60 * 24 * 14
UPLOAD_EXT = {"jpg", "jpeg", "png", "webp", "avif", "gif"}
VIDEO_EXT = {"mp4", "m4v", "webm", "mov"}

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("video/mp4", ".m4v")
mimetypes.add_type("video/webm", ".webm")
mimetypes.add_type("video/quicktime", ".mov")

SESSIONS = {}  # token -> expiry timestamp
LOCK = threading.Lock()
LARGE_LOCK = threading.Lock()
FAILS = {"count": 0, "until": 0.0}

DEFAULT_CONTENT = {
    "site": {"title": "Studio Name", "tagline": "Photography", "footer": "", "email": "", "instagram": ""},
    "hero": {"mode": "custom", "projectId": "", "kicker": "Latest", "title": "Welcome",
             "text": "Open /admin to add your first project.", "image": "", "focus": [50, 50],
             "linkLabel": "", "linkUrl": ""},
    "projects": [],
}


DEFAULT_3D = {"site": {"title": "DEWEN TAO", "subtitle": "THREE-DIMENSIONAL WORKS"}, "columns": []}

# Sections the backstage can edit: folder (holds the content file + uploads/), content file, a validity check
# for a saved document, the document to start from, the prefix of its backups. Add future subpages here, and
# give the backstage a matching entry in photo/admin/sections.js.
SECTIONS = {
    "photo": {"dir": CONTENT, "file": "data/content.json", "default": DEFAULT_CONTENT, "backup": "content",
              "ok": lambda d: isinstance(d.get("projects"), list) and isinstance(d.get("site"), dict)
              and isinstance(d.get("hero"), dict)},
    "3d": {"dir": (PUBLIC / "3d").resolve(), "file": "data/works.json", "default": DEFAULT_3D, "backup": "3d",
           "ok": lambda d: isinstance(d.get("columns"), list)},
}
SPA = {"photo": PHOTO, "3d": PUBLIC / "3d"}   # sections whose every address (/<key>/<slug>) is one page


def section_of(query):
    return SECTIONS.get((query.get("section", ["photo"])[0] or "photo"))


def data_file(sec):
    return sec["dir"] / sec["file"]


def uploads_of(sec):
    return sec["dir"] / "uploads"


# ---------- auth helpers ----------
def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), 200_000)
    return {"salt": salt, "hash": digest.hex()}


def stored_auth():
    try:
        return json.loads(AUTH_FILE.read_text("utf-8"))
    except Exception:
        return None


def needs_setup():
    return not ENV_PASSWORD and stored_auth() is None


def check_password(password):
    if ENV_PASSWORD:
        return hmac.compare_digest(password.encode("utf-8"), ENV_PASSWORD.encode("utf-8"))
    auth = stored_auth()
    if not auth:
        return False
    candidate = hash_password(password, auth["salt"])["hash"]
    return hmac.compare_digest(candidate, auth["hash"])


# ---------- content helpers ----------
def read_content(sec=None):
    sec = sec or SECTIONS["photo"]
    try:
        return json.loads(data_file(sec).read_text("utf-8"))
    except FileNotFoundError:
        return json.loads(json.dumps(sec["default"]))


def content_rev(sec=None):
    """A fingerprint of content.json as it is on disk. The admin sends it back with every save,
    so a backstage tab that was opened before someone (or something) else changed the file
    cannot silently write its older copy over the newer one."""
    sec = sec or SECTIONS["photo"]
    try:
        return hashlib.sha1(data_file(sec).read_bytes()).hexdigest()[:16]
    except FileNotFoundError:
        return "none"


def write_content(doc, expect_rev=None, sec=None):
    """Write a section's content file (backing up the old one). If expect_rev is given and the file has changed
    since, nothing is written and None is returned; otherwise the new rev is returned."""
    sec = sec or SECTIONS["photo"]
    target = data_file(sec)
    target.parent.mkdir(parents=True, exist_ok=True)
    with LOCK:
        if expect_rev is not None and expect_rev != content_rev(sec):
            return None
        if target.exists():
            BACKUPS.mkdir(exist_ok=True)
            stamp = time.strftime("%Y%m%d-%H%M%S")
            shutil.copy2(target, BACKUPS / ("%s-%s.json" % (sec["backup"], stamp)))
            old = sorted(BACKUPS.glob("%s-2*.json" % sec["backup"]))   # timestamped ones only; named backups are kept
            for f in old[:-40]:
                f.unlink()
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(doc, ensure_ascii=False, indent=2), "utf-8")
        os.replace(tmp, target)
        return content_rev(sec)


DISPLAY_EDGE = 2560   # long side of the copy the website shows (sharp on 2K / 1440p screens)
DISPLAY_Q = 60        # AVIF quality: looks the same as JPEG 82 at about 40 % of the size


def upright(path):
    """Degrees (clockwise) a JPEG must be turned to stand upright, from its EXIF orientation. sips ignores the tag and
    AVIF loses it, so such photographs came out lying on their side (South Downs, found Dec 2026)."""
    try:
        with open(str(path), "rb") as f:
            b = f.read(262144)
        i = 2
        while b[:2] == b"\xff\xd8" and i + 4 < len(b) and b[i] == 0xFF and b[i + 1] != 0xDA:
            n = int.from_bytes(b[i + 2:i + 4], "big")
            if b[i + 1] == 0xE1 and b[i + 4:i + 10] == b"Exif\x00\x00":
                t = b[i + 10:i + 2 + n]
                e = "little" if t[:2] == b"II" else "big"
                o = int.from_bytes(t[4:8], e)
                for k in range(int.from_bytes(t[o:o + 2], e)):
                    r = t[o + 2 + k * 12:o + 14 + k * 12]
                    if int.from_bytes(r[:2], e) == 274:
                        return {3: 180, 6: 90, 8: 270}.get(int.from_bytes(r[8:10], e), 0)
            i += 2 + n
    except Exception:
        pass
    return 0


def make_display(path, pid, uploads=None):
    """Make the AVIF display copy (<id>_m.avif) with macOS's built-in `sips`. Returns its path, or ''
    when sips isn't there (another OS) — the backstage then makes a JPEG copy in the browser instead."""
    sips = shutil.which("sips")
    if not sips:
        return ""
    out = (uploads or UPLOADS) / ("%s_m.avif" % pid)
    try:
        # both sides must be even: Chrome can't decode sips' AVIFs with an odd side (they stay blank)
        r = subprocess.run([sips, "-g", "pixelWidth", "-g", "pixelHeight", str(path)], capture_output=True, text=True, timeout=30).stdout
        w, h = [int(line.split(":")[1]) for line in r.splitlines() if "pixel" in line][:2]
        k = DISPLAY_EDGE / float(max(w, h))
        tw, th = max(2, int(round(w * k)) // 2 * 2), max(2, int(round(h * k)) // 2 * 2)
        turn = upright(path)
        subprocess.run([sips, "-z", str(th), str(tw)] + (["-r", str(turn)] if turn else []) + ["-s", "format", "avif", "-s", "formatOptions", str(DISPLAY_Q),
                        str(path), "--out", str(out)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                       timeout=60)
    except Exception:
        return ""
    return "uploads/" + out.name if out.exists() else ""


def make_large(path):
    """The large copy for the magnifier (<id>_l.avif, every pixel, AVIF 75), made after the upload has been answered.
    The deploy publishes it instead of the JPEG; photo/scripts/make_display.py fills in any that are missing."""
    sips = shutil.which("sips")
    if not sips or path.suffix.lower() not in (".jpg", ".jpeg", ".png"):
        return
    out, tmp = path.with_name(path.stem + "_l.avif"), path.with_name(path.stem + "_l.part.avif")
    try:
        with LARGE_LOCK:   # one at a time: a batch of uploads must not take the whole computer
            r = subprocess.run([sips, "-g", "pixelWidth", "-g", "pixelHeight", str(path)], capture_output=True, text=True, timeout=30).stdout
            w, h = [int(line.split(":")[1]) for line in r.splitlines() if "pixel" in line][:2]
            turn = upright(path)
            subprocess.run([sips] + (["-c", str(h // 2 * 2), str(w // 2 * 2)] if w % 2 or h % 2 else []) + (["-r", str(turn)] if turn else []) +
                           ["-s", "format", "avif", "-s", "formatOptions", "75", str(path), "--out", str(tmp)],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
            if path.exists():      # not deleted meanwhile
                os.replace(str(tmp), str(out))
    except Exception:
        pass
    finally:
        if tmp.exists():
            tmp.unlink()


def twin_of(tmp, uploads, used):
    """The file in uploads/ with exactly the same bytes as the one just received, or None: a photograph that stands in
    several albums is stored once. Same size first (cheap), then sha1; a file the content mentions wins over a leftover."""
    def digest(p):
        h = hashlib.sha1()
        with open(p, "rb") as f:
            for chunk in iter(lambda: f.read(1048576), b""):
                h.update(chunk)
        return h.digest()

    size = tmp.stat().st_size
    same = [f for f in uploads.iterdir() if f.is_file() and f.suffix not in (".part", ".avif")
            and not f.stem.endswith(("_s", "_m")) and f.stat().st_size == size]
    if not same:
        return None
    want = digest(tmp)
    same = sorted((f for f in same if digest(f) == want), key=lambda f: ('"uploads/%s"' % f.name not in used, f.name))
    return same[0] if same else None


def safe_join(base, rel):
    """Resolve rel inside base; return None if it escapes."""
    base = base.resolve()
    target = (base / rel.lstrip("/")).resolve()
    if target == base or base in target.parents:
        return target
    return None


class Handler(BaseHTTPRequestHandler):
    server_version = "DewentaoSite/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/"):
            sys.stderr.write("%s %s\n" % (self.command, self.path))

    # ----- low-level responses -----
    def send_json(self, obj, status=200, headers=None):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path):
        if path.is_dir():
            path = path / "index.html"
        if not path.is_file():
            return self.send_text("Not found", 404)
        ctype = mimetypes.guess_type(str(path))[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        size = path.stat().st_size
        start, end = 0, size - 1
        m = re.fullmatch(r"bytes=(\d*)-(\d*)", (self.headers.get("Range") or "").strip())
        partial = bool(m and (m.group(1) or m.group(2)) and size)
        if partial:   # byte ranges: Safari needs these to play video
            if m.group(1):
                start = int(m.group(1))
                end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
            else:
                start = max(0, size - int(m.group(2)))
            if start > end or start >= size:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
        self.send_response(206 if partial else 200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        if partial:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        cache = "public, max-age=604800" if "uploads" in path.parts else "no-cache"
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command != "HEAD":
            with open(path, "rb") as f:
                f.seek(start)
                left = end - start + 1
                try:
                    while left > 0:
                        chunk = f.read(min(262144, left))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        left -= len(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    pass

    def send_text(self, text, status=200):
        body = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def redirect(self, to):
        self.send_response(302)
        self.send_header("Location", to)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def read_body(self, limit):
        length = int(self.headers.get("Content-Length") or 0)
        if length > limit:
            return None
        return self.rfile.read(length) if length else b""

    def discard_body(self, length):
        while length > 0:
            chunk = self.rfile.read(min(1048576, length))
            if not chunk:
                break
            length -= len(chunk)

    def read_json(self):
        raw = self.read_body(MAX_JSON)
        if raw is None:
            return None
        try:
            return json.loads(raw.decode("utf-8") or "{}")
        except Exception:
            return None

    # ----- session -----
    def token(self):
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "sid":
                return v
        return ""

    def authed(self):
        tok = self.token()
        exp = SESSIONS.get(tok)
        if not exp:
            return False
        if exp < time.time():
            SESSIONS.pop(tok, None)
            return False
        return True

    def start_session(self):
        tok = secrets.token_urlsafe(32)
        SESSIONS[tok] = time.time() + SESSION_TTL
        secure = "; Secure" if self.headers.get("X-Forwarded-Proto") == "https" else ""
        return {"Set-Cookie": "sid=%s; Path=/; HttpOnly; SameSite=Strict; Max-Age=%d%s" % (tok, SESSION_TTL, secure)}

    def is_local(self):
        return self.client_address[0] in ("127.0.0.1", "::1") and not self.headers.get("X-Forwarded-For")

    # ----- routing -----
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        url = urlparse(self.path)
        path = unquote(url.path)
        if path == "/api/state":
            return self.send_json({"authed": self.authed(), "needsSetup": needs_setup(),
                                   "canSetup": self.is_local()})
        if path == "/api/content":
            if not self.authed():
                return self.send_json({"error": "unauthorized"}, 401)
            sec = section_of(parse_qs(url.query))
            if not sec:
                return self.send_json({"error": "unknown section"}, 404)
            with LOCK:
                doc, rev = read_content(sec), content_rev(sec)
            return self.send_json(doc, headers={"X-Content-Rev": rev})
        if path.startswith("/api/"):
            return self.send_json({"error": "not found"}, 404)
        if path == "/admin":
            return self.redirect("/admin/")
        if path.startswith("/admin/"):
            target = safe_join(ADMIN, path[len("/admin/"):])
        elif path.startswith("/photo/data/") or path.startswith("/photo/uploads/"):
            target = safe_join(CONTENT, path[len("/photo"):])
        elif path.split("/")[1] in SPA:
            key = path.split("/")[1]
            base = SPA[key]
            rest = path[len(key) + 2:]
            target = safe_join(base, rest) if rest else None
            if target is None or not target.is_file():
                target = base / "index.html"   # album addresses: the single-page section routes them
        else:
            target = safe_join(PUBLIC, path)
        if target is None or any(p.startswith(".") for p in Path(path).parts if p != "/"):
            return self.send_text("Not found", 404)
        return self.send_file(target)

    def do_POST(self):
        url = urlparse(self.path)
        path = url.path
        query = parse_qs(url.query)

        if path == "/api/setup":
            body = self.read_json() or {}
            pw = str(body.get("password") or "")
            if not needs_setup():
                return self.send_json({"error": "Password already set."}, 400)
            if not self.is_local():
                return self.send_json({"error": "First-time setup only works on this computer (localhost)."}, 403)
            if len(pw) < 6:
                return self.send_json({"error": "Use at least 6 characters."}, 400)
            AUTH_FILE.write_text(json.dumps(hash_password(pw)), "utf-8")
            os.chmod(AUTH_FILE, 0o600)
            return self.send_json({"ok": True}, headers=self.start_session())

        if path == "/api/login":
            body = self.read_json() or {}
            now = time.time()
            if FAILS["until"] > now:
                return self.send_json({"error": "Too many attempts. Wait a moment."}, 429)
            if check_password(str(body.get("password") or "")):
                FAILS["count"] = 0
                return self.send_json({"ok": True}, headers=self.start_session())
            FAILS["count"] += 1
            time.sleep(0.6)
            if FAILS["count"] >= 6:
                FAILS["until"] = now + 60
                FAILS["count"] = 0
            return self.send_json({"error": "Wrong password."}, 401)

        if path == "/api/logout":
            self.read_body(MAX_JSON)
            SESSIONS.pop(self.token(), None)
            return self.send_json({"ok": True}, headers={"Set-Cookie": "sid=; Path=/; Max-Age=0"})

        if not self.authed():
            self.read_body(MAX_UPLOAD)
            return self.send_json({"error": "unauthorized"}, 401)

        sec = section_of(query)
        if sec is None:
            self.read_body(MAX_JSON)
            return self.send_json({"error": "unknown section"}, 404)
        uploads = uploads_of(sec)

        if path == "/api/upload":
            ext = (query.get("ext", ["jpg"])[0] or "jpg").lower()
            pid = query.get("id", [""])[0]
            thumb = query.get("thumb", [""])[0] == "1"
            mid = query.get("size", [""])[0] == "m"   # 2400px display copy (<id>_m.jpg); the original is kept for zoom
            video = ext in VIDEO_EXT and not thumb and not mid
            limit = MAX_VIDEO if video else MAX_UPLOAD
            length = int(self.headers.get("Content-Length") or 0)
            if ext not in UPLOAD_EXT and not video:
                self.discard_body(length)
                return self.send_json({"error": "Unsupported file type."}, 400)
            if pid and not re.fullmatch(r"[a-z0-9]{8,40}", pid):
                self.discard_body(length)
                return self.send_json({"error": "Bad id."}, 400)
            if length > limit:
                self.discard_body(length)
                return self.send_json({"error": "File too large (max %d MB)." % (limit // 1048576)}, 413)
            if not length:
                return self.send_json({"error": "Empty upload."}, 400)
            pid = pid or (time.strftime("%y%m%d") + secrets.token_hex(5))
            ext = "jpg" if ext == "jpeg" else ext
            name = "%s%s.%s" % (pid, "_s" if thumb else "_m" if mid else "", ext)
            uploads.mkdir(parents=True, exist_ok=True)
            tmp = uploads / (name + ".part")
            left = length
            with open(tmp, "wb") as f:   # streamed to disk, so large videos never sit in memory
                while left > 0:
                    chunk = self.rfile.read(min(1048576, left))
                    if not chunk:
                        break
                    f.write(chunk)
                    left -= len(chunk)
            if left:
                tmp.unlink()
                return self.send_json({"error": "Upload interrupted."}, 400)
            if query.get("same", [""])[0] == "1" and not thumb and not mid:
                try:
                    used = data_file(sec).read_text("utf-8")
                except OSError:
                    used = ""
                twin = twin_of(tmp, uploads, used)
                if twin:   # already here: point to it instead of keeping a second copy
                    tmp.unlink()
                    out = {"ok": True, "same": True, "id": twin.stem, "src": "uploads/" + twin.name}
                    for key, names in (("mid", ("_m.avif", "_m.jpg")), ("thumb", ("_s.jpg",))):
                        for n in names:
                            if key not in out and (uploads / (twin.stem + n)).is_file():
                                out[key] = "uploads/" + twin.stem + n
                    return self.send_json(out)
            os.replace(str(tmp), str(uploads / name))
            out = {"ok": True, "id": pid, "src": "uploads/" + name}
            if not thumb and not mid and not video:
                m = make_display(uploads / name, pid, uploads)
                if m:
                    out["mid"] = m
                if uploads == UPLOADS:   # photography only: the 3D pages show their originals
                    threading.Thread(target=make_large, args=(uploads / name,), daemon=True).start()
            return self.send_json(out)

        if path == "/api/delete-file":
            body = self.read_json() or {}
            removed = kept = 0
            # one photograph can stand in several albums (its place and the 流光记 set): a file that the saved content
            # still mentions stays
            try:
                used = data_file(sec).read_text("utf-8")
            except OSError:
                used = ""
            for src in body.get("files") or []:
                src = str(src)
                if not src.startswith("uploads/"):
                    continue
                if '"%s"' % src in used:
                    kept += 1
                    continue
                target = safe_join(sec["dir"], src)
                if target and target.is_file() and uploads.resolve() in target.parents:
                    target.unlink()
                    removed += 1
                    large = target.with_name(target.stem + "_l.avif")   # its copy for the magnifier goes with it
                    if large.is_file():
                        large.unlink()
            return self.send_json({"ok": True, "removed": removed, "kept": kept})

        if path == "/api/password":
            body = self.read_json() or {}
            if ENV_PASSWORD:
                return self.send_json({"error": "Password is set by ADMIN_PASSWORD on the server."}, 400)
            if not check_password(str(body.get("current") or "")):
                return self.send_json({"error": "Current password is wrong."}, 401)
            new = str(body.get("password") or "")
            if len(new) < 6:
                return self.send_json({"error": "Use at least 6 characters."}, 400)
            AUTH_FILE.write_text(json.dumps(hash_password(new)), "utf-8")
            os.chmod(AUTH_FILE, 0o600)
            return self.send_json({"ok": True})

        self.read_body(MAX_JSON)
        return self.send_json({"error": "not found"}, 404)

    def do_PUT(self):
        url = urlparse(self.path)
        if url.path != "/api/content":
            self.read_body(MAX_JSON)
            return self.send_json({"error": "not found"}, 404)
        if not self.authed():
            self.read_body(MAX_JSON)
            return self.send_json({"error": "unauthorized"}, 401)
        sec = section_of(parse_qs(url.query))
        doc = self.read_json()
        if sec is None or not isinstance(doc, dict) or not sec["ok"](doc):
            return self.send_json({"error": "Invalid content."}, 400)
        # The tab must say which version it started from. A tab that doesn't (an old admin page still
        # open from before this check existed) or that is behind is refused instead of overwriting.
        rev = write_content(doc, self.headers.get("If-Match") or "missing", sec)
        if rev is None:
            return self.send_json({"error": "内容已在别处更新，请刷新后台页面（⌘R）。 "
                                            "Content changed elsewhere — reload this page.",
                                   "conflict": True}, 409)
        return self.send_json({"ok": True, "savedAt": int(time.time()), "rev": rev}, headers={"X-Content-Rev": rev})


def main():
    UPLOADS.mkdir(parents=True, exist_ok=True)
    if not DATA_FILE.exists():
        write_content(json.loads(json.dumps(DEFAULT_CONTENT)))
    ThreadingHTTPServer.request_queue_size = 64      # a page asks for many files at once; with the default of 5 some were refused
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    httpd.daemon_threads = True
    shown = "localhost" if HOST in ("127.0.0.1", "0.0.0.0") else HOST
    print("\n  Photo  →  http://%s:%d/photo" % (shown, PORT))
    print("  3D     →  http://%s:%d/3d" % (shown, PORT))
    print("  Admin  →  http://%s:%d/admin   (backstage: photo + 3D tabs)\n" % (shown, PORT))
    if needs_setup():
        print("  First run: open the Admin link to create your password.\n")
    print("  Press Ctrl+C to stop.\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
