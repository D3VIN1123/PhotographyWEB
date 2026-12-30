#!/usr/bin/env python3
"""Small copies for the light table (public/photo/js/light-table.js): public/photo/data/table/<photo id>.avif

The table shows some seventy photographs at once; the usual 640px JPEG thumbs and 2560px display copies made that 11 MB.
These are cut to the size a strip needs. Which photographs: PICKS in light-table.js. Run it again after changing PICKS;
copies no strip uses any more are deleted. A photograph without a copy still works (the page falls back to its thumb).
Uses macOS's built-in `sips`, no installs.

    python3 photo/scripts/make_table.py
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / "public" / "photo"
OUT = PHOTO / "data" / "table"
SMALL, LARGE = (560, 50), (1500, 55)      # long side in px, AVIF quality: small strips, large strip


def even(v):                               # Chrome cannot decode sips' AVIFs with an odd side
    return max(2, int(round(v)) // 2 * 2)


def main():
    js = (PHOTO / "js" / "light-table.js").read_text("utf-8")
    strips = [r.split() for r in re.findall(r"'([0-9a-z ]{40,})'", js[js.index("const PICKS"):js.index("].map(")])]
    if len(strips) != 3:
        sys.exit("PICKS in light-table.js should hold three strips, found %d" % len(strips))
    photos = {}
    for p in json.loads((PHOTO / "data" / "content.json").read_text("utf-8"))["projects"]:
        for ph in p["photos"]:
            photos[ph.get("id")] = ph
    OUT.mkdir(parents=True, exist_ok=True)
    keep, made = set(), 0
    for n, strip in enumerate(strips):
        edge, quality = LARGE if n == 1 else SMALL
        for pid in strip:
            ph = photos.get(pid)
            if not ph or not (PHOTO / ph["src"]).exists():
                print("not found:", pid)
                continue
            out = OUT / (pid + ".avif")
            keep.add(out.name)
            if out.exists() and "--force" not in sys.argv:
                continue
            k = edge / float(max(ph["w"], ph["h"]))
            subprocess.run(["sips", "-z", str(even(ph["h"] * k)), str(even(ph["w"] * k)), "-s", "format", "avif", "-s", "formatOptions", str(quality),
                            str(PHOTO / ph["src"]), "--out", str(out)], check=True, stdout=subprocess.DEVNULL)
            made += 1
    for f in OUT.glob("*.avif"):
        if f.name not in keep:
            f.unlink()
    print("made %d, %d in all, %.1f MB" % (made, len(keep), sum(f.stat().st_size for f in OUT.glob("*.avif")) / 1e6))


if __name__ == "__main__":
    main()
