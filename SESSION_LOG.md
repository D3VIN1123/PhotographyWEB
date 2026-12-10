# Session log — where we left off

Shared memory between Claude sessions on different computers (Mac + Windows). Newest entry on top.
Each entry: date · computer · what changed on the site · what the owner decided or rejected · what is still open.
Keep entries short (a few lines). Durable rules go in AGENTS.md, not here.

## 2026-12-10 · Mac
- Set up for a second computer (Windows): `.claude/skills/` and `.claude/launch.json` are now in git; owner's standing
  rules added to AGENTS.md; this log started.
- Windows notes: start the site with `python server.py`; `sips` is Mac-only, so new uploads get a JPEG display copy
  instead of AVIF and `scripts/make_display.py` won't run there.
- Open: owner to `git push` (commit 918d7ed and this one were made but not pushed).

## 2026-12-07 → 12-09 · Mac
- Seamless paper (`css/seamless.css`): no hard joins between sections on 徽州 / Paris / caiyun pages. Kept.
- Zoom mode: scrolling grows the photo to screen width, more scrolling leaves zoom. Kept.
- "Large print" full-width photos (narrower, aligned to the nav) tried, then **rejected**: full-width photos are back
  everywhere (commit cb8c940). A bordered "hanging" version was also rejected ("not borders like this").

## 2026-12-07 · Mac
- Site moved to **dewentao.com/photo** (`/photo/<slug>` per album, History-API routing, `build_pages.py` writes
  per-album pages + sitemap at deploy). DNS on Cloudflare; GitHub DNS check passed; HTTPS cert issued.
- Open: tick **Enforce HTTPS** in GitHub → Settings → Pages if not done. `/art` and `/design` planned beside `/photo`.

## 2026-11-29 · Mac
- New 时空集 albums: London, South Downs, 苏州, Astra. Added photos blended into 新疆 and 北京. Yunnan unpublished by owner.
- Phone layout + touch loupe (hold ~0.28 s; glass sits above the finger, stays until the finger lifts).
