#!/usr/bin/env python3
"""Deploy-time: give every address of the site a real page on GitHub Pages.

The photography section is one page (public/photo/index.html + js/site.js, <base href="/photo/">) that shows
/photo (the photography home) or /photo/<album> depending on the address. GitHub Pages only serves files, so this
writes a copy of that page at
    photo/<slug>/index.html   for every published album
each with its own <title>, description and link-preview image (Open Graph / Twitter), plus
    photo/index.html  the home's own title + preview — only on the deploy (GITHUB_ACTIONS), since locally it is
                      the tracked source page itself
    404.html          the same page, so any other address still opens the site (it then shows /photo)
    sitemap.xml       for search engines (robots.txt points to it)
and the same for the 3D section: 3d/<slug>/index.html (a copy of public/3d/index.html) for every published album.
Run by .github/workflows/pages.yml on GitHub's copy of public/. Running it here is harmless but leaves the
generated files in public/ (they are gitignored): python3 photo/scripts/build_pages.py public
Python 3.8+, standard library only.
"""
import html
import json
import os
import sys
from pathlib import Path

SITE = "https://dewentao.com"   # the custom domain (GitHub Pages → Settings → Pages → Custom domain)

root = Path(sys.argv[1] if len(sys.argv) > 1 else "public")
shell = (root / "photo" / "index.html").read_text("utf-8")
doc = json.loads((root / "photo" / "data" / "content.json").read_text("utf-8"))
site = doc.get("site") or {}
site_title = site.get("title") or "Photography"
projects = [p for p in doc.get("projects") or [] if p.get("published", True) and p.get("slug")]


def cover(p):
    photos = [x for x in p.get("photos") or [] if (x.get("type") or "image") in ("image", "stack")]
    c = next((x for x in photos if x.get("id") == p.get("cover")), photos[0] if photos else None)
    if not c:
        return ""
    return c.get("thumb") or ""   # the 640px JPEG: every link-preview service (WeChat included) accepts it


def first_line(text, n=200):
    t = " ".join((text or "").split())
    return t[:n].rstrip() + ("…" if len(t) > n else "")


def page(title, desc, path, image):
    head = [
        '<title>%s</title>' % html.escape(title),
        '<meta name="description" content="%s">' % html.escape(desc),
        '<link rel="canonical" href="%s%s">' % (SITE, path),
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="%s">' % html.escape(site_title),
        '<meta property="og:title" content="%s">' % html.escape(title),
        '<meta property="og:description" content="%s">' % html.escape(desc),
        '<meta property="og:url" content="%s%s">' % (SITE, path),
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    if image:
        head.append('<meta property="og:image" content="%s/photo/%s">' % (SITE, html.escape(image)))
    out = shell.replace("<title>Photography</title>", "\n".join(head), 1)
    assert out != shell, "index.html has no <title>Photography</title> to replace"
    return out


def write(rel, text):
    f = root / rel
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(text, "utf-8")


home_desc = first_line(site.get("intro") or site.get("tagline") or "Photographs by " + site_title)
home_img = cover(next((p for p in projects if p.get("id") == (doc.get("hero") or {}).get("projectId")), projects[0] if projects else {}))
if os.environ.get("GITHUB_ACTIONS") == "true":
    write("photo/index.html", page(site_title, home_desc, "/photo", home_img))
write("404.html", page(site_title, home_desc, "/photo", home_img))
urls = ["/photo"]
for p in projects:
    path = "/photo/" + p["slug"]
    desc = first_line((p.get("description") or "").split("\n")[-1] or p.get("subtitle") or "")
    write("photo/%s/index.html" % p["slug"], page("%s — %s" % (" ".join(x for x in (p.get("title") or p["slug"], p.get("set") and p.get("nameEn")) if x), site_title), desc, path, cover(p)))
    urls.append(path)
# ---- 3D section: /3d/<slug> album pages (the 3D page routes them itself, like /photo) ----
shell3d_path = root / "3d" / "index.html"
works_path = root / "3d" / "data" / "works.json"
n3d = 0
if shell3d_path.exists() and works_path.exists():
    shell3d = shell3d_path.read_text("utf-8")
    works = json.loads(works_path.read_text("utf-8"))
    urls.append("/3d")
    for col in works.get("columns") or []:
        if col.get("published") is False:      # idle column: not on the page
            continue
        for f in col.get("files") or []:
            if f.get("published") is False or not f.get("slug"):
                continue
            media = [m for m in f.get("media") or [] if m.get("type") in ("image", "video")]
            cv = next((m for m in media if m.get("id") == f.get("cover")), media[0] if media else None)
            title = "%s — Dewen Tao 3D" % (f.get("title") or f["slug"])
            head = ['<title>%s</title>' % html.escape(title),
                    '<meta property="og:title" content="%s">' % html.escape(title),
                    '<meta property="og:url" content="%s/3d/%s">' % (SITE, html.escape(f["slug"])),
                    '<link rel="canonical" href="%s/3d/%s">' % (SITE, html.escape(f["slug"]))]
            if f.get("abstract"):
                head.append('<meta name="description" content="%s">' % html.escape(first_line(f["abstract"])))
            if cv and cv.get("thumb"):
                head.append('<meta property="og:image" content="%s/3d/%s">' % (SITE, html.escape(cv["thumb"])))
            out = shell3d.replace("<title>3D Archive — Dewen Tao</title>", "\n".join(head), 1)
            write("3d/%s/index.html" % f["slug"], out)
            urls.append("/3d/" + f["slug"])
            n3d += 1

write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      + "".join("  <url><loc>%s%s</loc></url>\n" % (SITE, html.escape(u)) for u in urls) + "</urlset>\n")
print("wrote %d photo album pages, %d 3D album pages, /photo, 404.html and sitemap.xml" % (len(projects), n3d))
