#!/usr/bin/env python3
"""Make the display copies (<id>_m.avif, 2560px on the long side) the website shows instead of the full-size photos.

The backstage makes these automatically for every new upload. This script fills them in for photos
uploaded before that existed (or still have an older JPEG copy), and records them in content.json as "mid"
(hero: "imageMid"). Old <id>_m.jpg copies that nothing uses any more are deleted afterwards.
It also makes the large copy for the magnifier (<id>_l.avif: every pixel of the original, AVIF 75, about 38 % of the JPEG).
content.json never mentions it: the deploy (prune_unused.py) publishes it in place of the JPEG, which stays in the repo.
Uses macOS's built-in `sips`, so it needs no installs. Safe to run again: existing copies are reused.

    python3 photo/scripts/make_display.py            # all projects
    python3 photo/scripts/make_display.py --large    # only the large copies, content.json untouched
    python3 photo/scripts/make_display.py --dry-run  # only list what would be made
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]   # repo root (this file: photo/scripts/)
CONTENT = Path(os.environ.get("CONTENT_DIR") or ROOT / "public" / "photo")
DATA = CONTENT / "data" / "content.json"
EDGE = 2560      # sharp on 2K (2560×1440) screens
LARGE_Q = 75     # chosen Dec 31 2026 against WebP 80/90 and AVIF 55/65/82: 65 smears the grain of skies, 82 is a third bigger for nothing one can see
QUALITY = 60     # AVIF 60 looks the same as JPEG 82 at about 40 % of the size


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


def make(src):
    """uploads/<id>.jpg → uploads/<id>_m.jpg; returns the relative path, or '' if not worth it."""
    if not src or not src.startswith("uploads/") or src.startswith("uploads/demo/"):
        return ""
    stem, ext = os.path.splitext(src)
    if ext.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
        return ""
    rel = stem + "_m.avif"
    out, inp = CONTENT / rel, CONTENT / src
    if out.exists() and not ("--fix-odd" in sys.argv and odd(out)):
        return rel
    if not inp.exists():
        return ""
    w, h = dims(inp)
    if max(w, h) <= EDGE * 1.1:          # already small: the original is the display copy
        return ""
    if "--dry-run" in sys.argv:
        print("would make", rel)
        return ""
    tw, th = even_size(w, h, EDGE)
    turn = upright(inp)
    subprocess.run(["sips", "-z", str(th), str(tw)] + (["-r", str(turn)] if turn else []) + ["-s", "format", "avif", "-s", "formatOptions", str(QUALITY),
                    str(inp), "--out", str(out)], check=True, stdout=subprocess.DEVNULL)
    print("made", rel, "%d KB" % (out.stat().st_size // 1024))
    return rel


def make_large(src):
    """uploads/<id>.jpg → uploads/<id>_l.avif, same pixels (at most one row / column cut: both sides must be even)."""
    inp = CONTENT / src
    out = inp.with_name(inp.stem + "_l.avif")
    if out.exists() or not inp.exists():
        return 0
    w, h = dims(inp)
    turn = upright(inp)
    tmp = out.with_name(out.stem + ".part.avif")   # never leave half a file under the real name
    subprocess.run(["sips"] + (["-c", str(h // 2 * 2), str(w // 2 * 2)] if w % 2 or h % 2 else []) + (["-r", str(turn)] if turn else []) +
                   ["-s", "format", "avif", "-s", "formatOptions", str(LARGE_Q), str(inp), "--out", str(tmp)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if odd(tmp):
        tmp.unlink()
        raise ValueError("odd size: " + src)
    os.replace(str(tmp), str(out))
    return 1


def all_large(doc):
    srcs = {doc.get("hero", {}).get("image")}
    for p in doc.get("projects", []):
        for ph in p.get("photos", []):
            if (ph.get("type") or "image") in ("image", "stack"):
                srcs.add(ph.get("src"))
                srcs.update(l.get("src") for l in ph.get("layers", []) or [])
    srcs = sorted(s for s in srcs if s and s.startswith("uploads/") and not s.startswith("uploads/demo/") and s.lower().endswith((".jpg", ".jpeg", ".png")))
    with ThreadPoolExecutor(4) as pool:   # sips uses about two cores each
        print("large copies: %d made, %d photographs" % (sum(pool.map(make_large, srcs)), len(srcs)))


def even_size(w, h, edge):
    """Scaled size with the long side = edge and BOTH sides even. Chrome cannot decode the AVIFs sips writes
    when a side is odd (e.g. 2560 x 1707): the image stays blank and never falls back. Found Nov 2026."""
    k = edge / float(max(w, h))
    return max(2, int(round(w * k)) // 2 * 2), max(2, int(round(h * k)) // 2 * 2)


def odd(path):
    w, h = dims(path)
    return w % 2 or h % 2


def dims(path):
    r = subprocess.run(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
                       capture_output=True, text=True, check=True).stdout
    vals = [int(line.split(":")[1]) for line in r.splitlines() if "pixel" in line]
    return vals[0], vals[1]


def main():
    doc = json.loads(DATA.read_text("utf-8"))
    if "--dry-run" not in sys.argv:
        all_large(doc)
    if "--large" in sys.argv:      # only these; content.json is not touched
        return
    for p in doc.get("projects", []):
        for ph in p.get("photos", []):
            kind = ph.get("type") or "image"
            if kind == "stack":
                for layer in ph.get("layers", []):
                    layer["mid"] = make(layer.get("src")) or ""
                if ph.get("layers"):
                    ph["mid"] = ph["layers"][0].get("mid", "")
            elif kind == "image":
                ph["mid"] = make(ph.get("src")) or ""
    hero = doc.get("hero", {})
    if hero.get("image"):
        hero["imageMid"] = make(hero["image"]) or ""
    if "--dry-run" in sys.argv:
        return
    # re-read just before writing and only add the "mid" fields, so edits made meanwhile are kept
    fresh = json.loads(DATA.read_text("utf-8"))
    mids = {}
    for p in doc.get("projects", []):
        for ph in p.get("photos", []):
            if ph.get("src") and ph.get("mid"):
                mids[ph["src"]] = ph["mid"]
            for layer in ph.get("layers", []) or []:
                if layer.get("src") and layer.get("mid"):
                    mids[layer["src"]] = layer["mid"]
    for p in fresh.get("projects", []):
        for ph in p.get("photos", []):
            if ph.get("src") in mids and (ph.get("type") or "image") in ("image", "stack"):
                ph["mid"] = mids[ph["src"]]
            for layer in ph.get("layers", []) or []:
                if layer.get("src") in mids:
                    layer["mid"] = mids[layer["src"]]
    fh = fresh.get("hero", {})
    if fh.get("image") and hero.get("imageMid") and fh["image"] == hero.get("image"):
        fh["imageMid"] = hero["imageMid"]
    tmp = DATA.with_suffix(".tmp")
    tmp.write_text(json.dumps(fresh, ensure_ascii=False, indent=2), "utf-8")
    os.replace(tmp, DATA)
    print("content.json updated")
    text = DATA.read_text("utf-8")
    for old in (CONTENT / "uploads").glob("*_m.jpg"):   # superseded JPEG copies
        if ("uploads/" + old.name) not in text:
            old.unlink()
            print("removed old", old.name)


if __name__ == "__main__":
    main()
