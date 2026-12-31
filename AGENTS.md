# AGENTS.md — handoff notes for any coding agent (Claude Code, Codex, Cursor, …)

**dewentao.com** — the owner's site, one repo (folder `dewentaoWEB`, GitHub repo D3VIN1123/PhotographyWEB), split into
**sections**, each a subpage with its own folder:

| Section | Address | Published files | Working files (not deployed) | Status |
|---|---|---|---|---|
| Photography | `/photo` | `public/photo/` | `photo/` (backstage `photo/admin`, `photo/scripts`, `photo/versions`, `photo/docs`) | live |
| 3D (3D works, animation, game design) | `/3d` | `public/3d/` | `3d/` | hard-drive archive + album pages + backstage tab (Dec 10 2026); works are placeholders |
| root | `/` | `public/index.html`, `robots.txt` | — | forwards to `/photo` (old `#/p/<slug>` links too); may become a hub later |

**Work on one section at a time and say which** (in commits and the session log: "photo: …", "3d: …"). A section
must not reach into another's folder; anything genuinely shared (e.g. a common nav later) goes in `public/shared/`.
Most of this file is about the photography section, which came first. Each new section adds its own part below.

**Section switch** (owner, Dec 25 2026; `public/shared/switch.css` + `switch.js`): `[ Photography | 3D ]` beside the name on
`/photo` (all pages) and `/3d`. One link: a click anywhere slides the block across, then opens the other section. It stands in
until the root page exists. Colours per page via `--sw-fg` / `--sw-bg`. On /3d it stands in the hall and on the index
(start page, hall and index share one header); on /3d phones under INDEX. The photo brand shows
`site.title` without the word "Photography" (full title in `data-title`, used by the loading screen).

## Photography section (`/photo`)

Photography portfolio with a quiet "zen" UI and a small admin ("backstage").
Current look is **v3 "zen"** (Nov 2026): no glass anywhere; plain type on photographs, grey rice-paper sections,
lots of empty space. **Type (remastered Dec 29 2026, owner: the English "feels not quite the pace and style"; before: letter-spaced mono capitals +
italic Cormorant, which visitors without that font never saw):** all English faces are served from `public/photo/fonts/` (open licences beside them; so an
album slug must not be `fonts` either). `--serif` = Italiana for names and big lines, always upright (one cut, no fake italic); `--read` / `--lab` =
Instrument Sans for captions, text and every label, in sentence case without letter-spacing; `--mono` = DM Mono only for type printed on the film's edge
(`.fe-*`, `.sg-fe`, the strips of 胶片集); heavy Song in one plain colour for big Chinese titles (`--song`; English inside Chinese text falls to
Instrument Sans through the unicode-range face "Instrument Latin"). Paris keeps its Didot, the unpublished Yunnan page its own serif.
v2 ("paper + glass") is in `.backups/before-zen-redesign/`; v1 (all-dark) is in `photo/versions/v1-liquid-glass/` — do not delete either.

## Session log — keeps Claude sessions on different computers in sync

The owner works from two computers (Mac + Windows) with separate Claude sessions that cannot see each other's chats.
`SESSION_LOG.md` is their shared memory.

- **At the start of a session:** `git pull`, then read the top few entries of `SESSION_LOG.md`.
- **Before you finish a task that changed the site** (or when the owner made a decision worth remembering): add a short
  entry at the top — date · computer · what changed · what the owner decided or rejected · what is still open. A rough
  summary, not a transcript. Commit it with the work.
- If the change alters how the site works, also update the matching section of this file (AGENTS.md stays the
  reference; the log is the diary). Rules that should hold forever go under "Owner's standing rules".

## Project ledger — read this first when the owner talks about albums

The table below records, per album, its style, what it held, a fingerprint (`Sig`) of it, a version (bumped by each
agent pass) and who changed it last. `python3 photo/scripts/ledger.py` compares it with the live backstage content
(`public/photo/data/content.json`) and prints every album that is **NEW**, **CHANGED** (edited in the backstage since its
row was written: photos added / removed / reordered, captions, title, cover…) or **REMOVED**.

**Workflow** — run the check at the start of any request about albums ("build the new projects", "added photo",
"update X", "what changed?"), then:

1. **NEW album** and the owner wants new albums built → lay it out in the site's current house style for albums,
   which is **时空集** (skill `.claude/skills/spatial-album/`; the 新疆 approach): new place tones, textile strip,
   chapters, captions. Ask nothing first unless the photos are ambiguous.
2. **CHANGED album** → do not assume. **Ask the owner**: "Should I continue as always? (blend the new photographs into
   the rest of the album)" — or follow their own instructions instead.
   **Exception:** when the owner's message already says **"added photo(s)"** for that album, that *is* the answer:
   blend the new photographs into the album's existing style (chapter, caption in the album's voice, layout that keeps
   the rhythm; no style change).
3. **REMOVED album** → mention it; `--record` drops the row.
4. After you change an album: `python3 photo/scripts/ledger.py --record agent "<what you did>" <title|slug|id>`.
   If the owner says to leave their edit as it is: `--record user "<their edit>" <album>` (no version bump).
5. Never edit the table by hand except the Notes cell; the script writes it.

<!-- ledger:start -->
| Album | id | Style | Items | Sig | Ver | Last change | Notes |
|---|---|---|---|---|---|---|---|
| 山水 | `lgjshan` | lgshan | 55 ph / 5 txt | b1501c0d | v2 | agent 2026-12-31 | captions for 17 photographs the owner added (Dec 31); the owner's own edits kept |
| 楼台 | `lgjtai` | lgtai | 57 ph / 4 txt | 9ed07e71 | v2 | agent 2026-12-31 | captions for 17 photographs the owner added (Dec 31); the owner's own edits kept |
| 市井 | `lgjshi` | lgshi | 30 ph / 3 txt | f73f045c | v2 | agent 2026-12-31 | captions for 17 photographs the owner added (Dec 31); the owner's own edits kept |
| 朝暮 | `lgjzhao` | lgzhao | 37 ph / 5 txt | 52cb1ebb | v2 | agent 2026-12-31 | captions for 17 photographs the owner added (Dec 31); the owner's own edits kept |
| 西行 | `myaurdbwmkwvi` | lgxi | 81 ph / 12 txt | 7d0a75cd | v3 | agent 2026-12-31 | golden peak: light to play with (HDR) |
| 拾遗 | `lgjyi` | lgyi | 19 ph / 1 txt | 3220c37d | v1 | agent 2026-12-30 | new: 流光记, laid out from the place albums' photographs |
| Paris | `mwl4fiotklvap` | paris | 35 ph / 18 txt | 4c1f75f2 | v2 | agent 2026-11-21 | lone singles: side notes / pairs (Nov 21) |
| 北京 | `mwl4oippauve5` | beijing | 39 ph / 8 txt | e7ef9c91 | v4 | agent 2026-12-31 | captions for 17 photographs the owner added (Dec 31); the owner's own edits kept |
| 徽州 | `mwmr1dqe105a5` | huizhou | 21 ph / 7 txt | 674d2b6a | v3 | agent 2026-12-07 | slug renamed for /photo addresses (Dec 7) |
| 彩云之南 | `mwl4uvcugvpo0` | dian | 39 ph / 13 txt | bef5cbe6 | v3 | agent 2026-12-07 | slug renamed for /photo addresses (Dec 7) |
| 新疆 | `mwjmi8ubzaj03` | xinjiang | 14 ph / 6 txt | c8da3d66 | v3 | agent 2026-12-07 | slug renamed for /photo addresses (Dec 7) |
| Fujisan | `mwpc8f4i4e7ja` | fuji | 10 ph / 5 txt | 4cf5492f | v2 | agent 2026-11-21 | lone singles: side notes / pairs (Nov 21); chapter line drawings (code, Nov 21) |
| Deep in the Alps | `mwl4kwkz15m33` | alps | 10 ph / 5 txt | a7dd6de3 | v2 | agent 2026-11-21 | lone singles: side notes / pairs (Nov 21); chapter line drawings (code, Nov 21) |
| 灵隐寺 | `mwpc344zeznhz` | lingyin | 12 ph / 5 txt | e469f073 | v3 | agent 2026-12-07 | slug renamed for /photo addresses (Dec 7) |
| London | `mx1aiv98wnz2c` | london | 31 ph / 5 txt | 102e050e | v1 | agent 2026-11-29 | new: 时空集 london (glen check), 5 chapters; exact duplicate 26112983a95437d9 left out (file kept) |
| South Downs | `mx1aljpgudyrp` | downs | 32 ph / 6 txt | 1d8ddd0e | v1 | agent 2026-11-29 | new: 时空集 downs (gansey), 6 chapters + moon stack + film; dups dropped from list |
| 苏州 | `mx1aw49k9rgmj` | suzhou | 11 ph / 4 txt | bb2f0b14 | v2 | agent 2026-12-07 | slug renamed for /photo addresses (Dec 7) |
| Astra | `mx1b8uc98y0gi` | astra | 6 ph / 2 txt | 982d0ff5 | v1 | agent 2026-11-29 | new: 时空集 astra (star chart), 2 chapters |
<!-- ledger:end -->

## Owner's standing rules (so every computer and every agent follows them)

- **"added photo(s)"** to an album = blend the new photographs into that album's existing style (right chapter, caption
  in the album's voice, same rhythm). Do not ask first. Albums the owner edited *without* saying so → run
  `photo/scripts/ledger.py` and ask "should I continue as always?" (see Project ledger above).
- **New albums** are built as **时空集** (owner's codename for the 新疆-style layout; skill `.claude/skills/spatial-album/`).
  No per-chapter fly-through.
- **星云 (Nebula)** = the glow behind the albums on the home page. Only the album's main colour and its neighbouring
  colours, a little pure; no complementary colours. The main colour is the album's character, not necessarily the
  cover's (北京 is red).
- **Never fade photo or video edges** ("绝对不要用这种渐变边框"): no masks, gradients or overlaps on photographs; merge
  sections with layout, colour and type around them, or with temporal blur/opacity, never by fading the photo.
  (The exception of Dec 29 2026, the soft rim of the covers in the home page's album list, went with that list on Dec 30.)
- **Chapter titles and lettering (owner, Dec 30 2026):** no Kaiti and no copybook squares ("太小学生课本了"); chapters open with the pattern strip and the light Song title ("高级，文艺，书画感").
  No huge gold characters on a photograph (the 日照金山 poster was removed). No idioms / classical four-character lines as titles unless one fits exactly: plain, free, a wandering poet's voice.
- Keep backups of what you change in `.backups/` (local only; it is gitignored). Never enter passwords for the owner.
- **One branch: `main`** (owner, Dec 25 2026: combine the branches, stop pushing two separately). Work, commit and push on `main` in the main folder;
  no feature branches or worktrees unless the owner asks. A push to `main` publishes dewentao.com.
- Working on two computers: `git pull` before starting, commit + push when done; photos uploaded in the backstage
  must be committed too. `.admin.json` (backstage password) is per computer: set it at first run of `/admin`.

## Hard constraints

- **No dependencies, no build step.** Vanilla HTML/CSS/JS; the server is Python **standard library only**.
  The machine has system Python 3.9 and **no Node** — do not add npm, bundlers, frameworks or pip packages
  without asking. Keep Python 3.8/3.9-compatible syntax (no `match`, no `X | Y` type unions).
- **`public/` must stay a fully static site.** It is deployed as-is (GitHub Pages via
  `.github/workflows/pages.yml`). It may only read `data/content.json` and `uploads/*`; it must never call `/api/*`.
- **Addresses (Dec 2026):** the site lives at the root of **dewentao.com** (GitHub Pages custom domain, DNS on Cloudflare).
  Pages are `/photo` (home) and `/photo/<slug>` (album), routed with the History API (`parse` / `navigate` / `fixAddress`
  in site.js; `popstate`). `public/photo/index.html` has `<base href="/photo/">`, so asset URLs stay relative (`css/…`,
  `data/…`, `uploads/…` — also every path stored in content.json) and resolve inside `public/photo/`; internal links are
  `/photo…`. The bare domain (`public/index.html`), old `#/p/<slug>` links and renamed slugs (`OLD_SLUGS`) are forwarded.
  `photo/scripts/build_pages.py public` (run by the Pages workflow) writes `public/photo/<slug>/index.html` per published album
  (own title, description, Open Graph preview = cover thumb), on the deploy also the home's own copy over
  `public/photo/index.html`, plus `public/404.html` (same app → any unknown path opens /photo) and `public/sitemap.xml`; the
  generated ones are gitignored. `server.py` serves `public/photo/index.html` for `/photo…` paths that aren't files.
  Album slugs must not be `css`, `js`, `data` or `uploads` (those are folders under /photo/; `fonts` too). Sections beside
  `/photo`: `/3d` (started Dec 2026); `/art`, `/design` maybe later.
  Changing a slug changes an album's address: add the old one to `OLD_SLUGS`.
- 时空集 pages have their own phone block at the end of `css/spatial.css` (Dec 13 2026: chapter = vertical poster —
  strip down the left edge, seal + vertical title right, drawing in between; photos hang alternately left/right; frames tilt
  on the scroll axis via `.clip`). Desktop-first, with a phone layout in `public/photo/css/mobile.css` (loaded last; `max-width: 760px`): album tabs hidden
  (brand pill leads home), every side-by-side layout stacked, full-screen shots shown whole via `--ar` on `.panel.shot`.

## Run

```bash
python3 server.py          # http://localhost:4173/photo · /3d · backstage http://localhost:4173/admin
python3 photo/scripts/make_demo.py --force   # regenerate placeholder SVG "photos" + sample content
```

Env: `PORT`, `HOST` (default 127.0.0.1), `ADMIN_PASSWORD` (overrides `.admin.json`), `CONTENT_DIR`.
`start.command` is the owner's double-click launcher. There are no automated tests; verify in a browser.

## Layout

```
server.py              static server for all of public/ + the backstage's JSON API (auth, content, uploads), per section (SECTIONS)
start.command          macOS launcher (opens the backstage)
public/                THE WHOLE SITE dewentao.com (static, deployed as-is)
  index.html           dewentao.com → forwards to /photo
  robots.txt           AI-crawler blocks + sitemap
  photo/               PHOTOGRAPHY section (/photo)
    index.html         shell: nav, albums menu, #view, HUD (<base href="/photo/">)
    css/site.css       shared styling (themes: yunnan/paris/huizhou/beijing/…css, phones: mobile.css)
    js/site.js         router, templates, threshold, scroll loop, charge, zoom lens (+ home-gallery.js, light-table.js, home-projector.js, projector-scene.js, home-film.js, home-moon.js, loader.js)
    data/content.json  all content (written by the backstage)
    uploads/           images (<id>.jpg original + <id>_s.jpg thumb + <id>_m.avif display copy + <id>_l.avif large copy); uploads/demo/ = placeholders
  shared/              used by several sections: switch.css · switch.js (Photography | 3D)
  3d/                  3D section (/3d): index.html · js/drive.js (drive + dock parts, textures) · js/crystal.js (the hall in glass) · js/scene.js (the older hall, fallback) · js/archive.js (UI + album pages) · js/dotfont.js
                       · js/optics.js (shared lamps, code texture, finish) · js/passage.js (glass way into an album) · css/archive.css · data/works.json · uploads/ (3D media, made by the backstage)
photo/                 photography working files (NOT deployed)
  promo/               announcement pictures for Instagram (Dec 29 2026)
  admin/               backstage UI, served at /admin by server.py — index.html · admin.css · admin.js (photo)
                       · library.js (photo library: one file per photograph) · sheet.js · sections.js (tab bar: one tab per site section) · admin3d.js (3D tab)
  scripts/             build_pages · prune_unused (deploy), ledger, make_display, make_demo
  versions/            frozen copies of earlier looks      docs/  README screenshots (taken from v1)
3d/                    3D working files (NOT deployed)
.admin.json            password hash (gitignored)   .backups/  local backups (gitignored)
```

## Content schema (`public/photo/data/content.json`)

```jsonc
{
  "site": { "title", "tagline", "intro", "footer", "email", "instagram", "about", "role", "author" },  // intro = big statement on the home page; about = author text (English line(s) + Chinese line(s)), role = line under the name, author = name (else title minus "Photography")
  "hero": {                       // the pinned top page ("常驻页面")
    "mode": "project" | "custom", // project = feature + link to a project; custom = free content
    "projectId", "kicker", "title", "text",   // empty title/text fall back to the project's
    "linkLabel", "linkUrl",       // linkUrl used in custom mode only
    "image", "imageThumb", "focus": [x%, y%]  // custom background
  },
  "film": {                       // home page 胶片集 backdrop, written by the backstage (filmBuild) — never by hand
    "sig", "src": "uploads/film<sig>_s.jpg", "cell": [216, 144],   // one long image, one cell per photograph
    "items": ["<projectId>/<photoId>", …] },                      // what each cell shows (for the edge print)
  "sheet": { … },                 // every published photograph, small, in one image (landing 明月), written by the backstage (sheetBuild) — never by hand
  "projects": [{                  // array order = gallery order = "next project" queue (wraps around)
    "id", "slug", "title", "subtitle", "description",
    "set": "" | "流光记",           // belongs to the set of albums by content (above the place albums on the home page); "" = an album of a place
    "nameZh", "nameEn",            // optional: the album's name in Chinese / English when it can't be read from the lines below (placeOf in site.js)
    "place", "placeEn", "coords",  // title plate: big word (else title), English italic line (else subtitle), "39.92°N · 116.39°E"
    "cover": "<photo id>", "published": true, "nebula": "#rrggbb",   // nebula = home-page 星云 main colour ("" = by page style / cover)
    "theme": "" | "indigo" | "yunnan" | "paris" | "huizhou" | "beijing" | "caiyun" | "xinjiang" | "fuji" | "alps" | "dian" | "lingyin" | "london" | "downs" | "suzhou" | "astra" | "lgshan" | "lgtai" | "lgshi" | "lgzhao" | "lgyi" (流光记), // page style; indigo = dark tie-dye, yunnan = editorial field journal,
                                  // paris = limestone + Didot, street-sign chapters (public/photo/css/paris.css)
    "photos": [{ "type": "image"|"stack"|"video"|"youtube"|"text",   // missing = image
                 "id", "src", "thumb", "w", "h", "caption",
                 "focus": [x%, y%],             // object-position when cropped to fill
                 "layout": "auto"|"fill"|"fit"|"wide"|"pair"|"screen",   // pair = sit side by side with the next photo; screen = neighbours marked "screen" form one 屏风 row
                 "where": "北京 · 角楼\nBeijing · the Corner Tower", "when": "2025-04-11 20:44",   // place and time of this photograph (流光记 shows them beside it); when also
                                                       // "2026-07" | "2026 autumn" | "2024-12-01 evening" | "film": only as exact as is really known, never guessed
                 "note": "中文\nEnglish",              // side note: shown beside the photo when it ends up as a single framed photo
                                                       // (.spread.single.note, sideNote in site.js); ignored in pairs / full-bleed
                 "mid": "uploads/<id>_m.avif",  // 2560px AVIF display copy the page shows; "src" (5120px) only loads in zoom
                 "pano": false,                 // 2.5:1+ photos only: false = no panorama scroll (shown as a normal photo)
                 "fx": "" | "mist" | "dawn" | "sunlight" | "sparkle" | "embers" | "fireworks" }]   // embers = rising sparks (CSS), fireworks = canvas bursts while on screen (startFireworks)   // sparkle = twinkling lights on the bright parts (sparkleHTML / placeSparkles)  // mist = drifting cloud overlay; dawn = pinned, scroll raises the sun   // fill = always full-bleed, fit = always framed on paper,
                                                       // wide = whole photo at screen width (.panel.wide), snaps by its centre
  }]
}
// stack:   + "layers": [{ "id","src","thumb","w","h","label" }]  — src/thumb/w/h mirror layers[0] (admin syncStack)
//            layout "fill" = full screen, otherwise framed on paper
// video:   src = uploads/<id>.mp4|mov|webm, thumb = poster jpg (may be ""), layout "fill" | framed
// youtube: "yt" (11-char id), "url", thumb = i.ytimg.com poster, w/h = aspect ratio; always framed
// stack:   layout "scroll" = horizontal handscroll (rollHTML / sizeRolls / rolls in frame)
// text:    "style": "" | "chapter" (numbered 壹贰叁…, vertical title, "kicker" English line, "ornament"
//          (时空集 pages: "sketch" = chapter line drawing, see Gotchas → 时空集)
//          contour|flags|shibori|roofs|rose|opera|seine|versailles|huiwalls|fishdance|eaves|studs|none; scenes (SCENES) draw on
//          paris / huizhou / beijing pages, studs only on beijing —
//          opera/seine/versailles are line-drawn scenes (SCENES). On a paris page a plain text block's "ornament" can be a
//          small line drawing above the verse: metro|cafe|lamp|chandelier|eiffel|fish|lantern|cloud (DOODLES)., plus "kicker" on plain blocks too. shibori = tie-dye medallions
//          (`drawShibori`, seeded, avoids the text boxes).
// text:    "tone": "" | indigo|dye|jade|maroon|dusk|night — indigo pages only: the whole page re-dyes to that
//          colour as the block scrolls in (`TONES`, `applyTones` in frame → --cloth/--cloth-hi/--cloth-lo/--pink*/
//          --accent/--pat on body). "" = keep the previous colour. --pat fades in the tie-dye dot tile (.paper::before).
// text:    subtitle block on paper — "title", "caption", "align" left|center|right, "height" px ("" = auto),
//          "size" / "csize" px ("" = auto), "font" serif|sans|song|kai|mono, "color" #rrggbb ("" = ink).
//          Not counted or numbered as a picture (`countOf`, `num[]` in layoutShots); breaks auto pairs.
```
Only image and stack modules can be a project cover (`visual()` in both JS files).

Unpublished projects are filtered client-side, so they are still present in the public JSON.

## API (`server.py`, cookie session, all JSON)

Every content/upload/delete call takes `?section=photo|3d` (left out = photo); each section has its own content file,
`uploads/` folder, revision and backups (`SECTIONS` in server.py: photo → `public/photo/data/content.json`, 3d →
`public/3d/data/works.json`). `/photo/…` and `/3d/…` addresses that aren't files serve that section's index.html (`SPA`).

`GET /api/state` · `POST /api/setup {password}` (localhost only, first run) · `POST /api/login` · `POST /api/logout`
· `GET|PUT /api/content` (PUT replaces the whole document, backs up the old one; GET returns an `X-Content-Rev`
header = sha1 of content.json, and PUT must send it back as `If-Match` or gets **409** — so a stale backstage tab,
or one opened before an agent edited content.json by hand, can't overwrite newer content. This actually happened
once: keep it) ·
`POST /api/upload?ext=jpg[&id=…&thumb=1][&same=1]` (raw body, streamed to disk; images ≤ 60 MB, videos mp4/m4v/mov/webm ≤ 95 MB
because GitHub refuses files over 100 MB) · `POST /api/delete-file {files:[…]}` · `POST /api/password`.

Static files are served with HTTP byte ranges (Safari needs them for `<video>`).
**Display copies (performance):** the page never shows the 5120px originals (≈5.5 MB / 17 MP each — decoding ~30 of
them per page was what made scrolling stutter). `img()` uses `mid` (2560px AVIF q60, ≈0.3 MB; browsers without AVIF fall back to the original via `onerror`) and keeps the original in
`data-full`; `openZoom` swaps the original in for the magnifier. New uploads: the server makes `<id>_m.avif` with `sips` (`make_display` in server.py, returned as `mid`); only where
sips is missing does `processFile` upload a JPEG copy (`/api/upload?size=m`); `photo/scripts/make_display.py` (macOS `sips`) fills in older photos — run it if a photo has no `mid`.
**Large copies for the magnifier (Dec 31 2026):** the JPEG originals alone were 1.67 GB, over GitHub Pages' 1 GB. Beside each lies `<id>_l.avif`: every pixel of it, AVIF 75, 529 MB for all 320. Measured on the owner's photographs:
smaller than WebP for the same likeness and quicker to decode; 65 smears the grain of skies. content.json never mentions them: `src` stays the JPEG (kept in the repo, shown on the local site), and on the deploy
`photo/scripts/prune_unused.py` puts the `_l.avif` in its place, then leaves out every upload no album references. The whole site publishes at about 690 MB. No copy → the JPEG is published as before.
The server makes the copy after each upload (`make_large`, macOS only) and deletes it with its original; `python3 photo/scripts/make_display.py --large` fills in what is missing: **run it on the Mac after uploads made on Windows.**
A browser without AVIF gets the small JPEG thumbnail (`FALL` in site.js).

Images are resized **in the browser** (`admin.js → processFile`, max edge 5120px, thumb 640px; the AVIF display copy is made by the server) because the
server has no image library.

## Front-end map (`public/photo/js/site.js`)

- **Routes**: `/photo` home (`.threshold` → paper `.intro` with statement + album index → one `.panel.proj` per project →
  paper footer); `/photo/<slug>` project (cover panel → paper `.preface` → photos → `.next` block). `render()` swaps `#view` with a dissolve.
- **Threshold** (`thresholdHTML` / `Threshold` in site.js): the home page's first screen. Paper with a round opening (clip-path circle
  on `.th-ap`) ringed by a baked dry-brush ensō (`ensoURL`, drawn in with a conic mask). Album covers cross-fade inside it every 5.6 s;
  it breathes, drifts with the mouse and closes/reopens on each change; hovering a name in `.th-list` holds that album. Scrolling
  (290vh section) opens the circle to full screen and fades in the title plate. `hero.projectId` picks the first album.
- **Home page = a landing + the projector as album list + About + afterword.** Four landings (owner, Dec 30 2026: "keep ONLY 时空集, 胶片集, 明月 and this new one"), in this order in the switch bottom right:
  放映室 (light table, then projector; default) | 胶片集 | 明月 | 时空集. Remembered in localStorage `landing` (`old` = one of the last three, which one: `sg-mode`); `?hero=table|film|sea|room` opens one for that visit only.
  Taken out the same day: 镜湖, 涟漪, 万重山, 扇面, 一日, 万象 and the twelve animated scenes of the older album list (git `a879ce0`; on the Mac also `.backups/landings-and-album-scenes-20261230/`).
- **Light table** (看片台 / 灯箱; Dec 30 2026): the first screen, in front of 放映室, for a visitor who gives the site ten seconds.
  `js/light-table.js` (`window.LightTable`, own WebGL2 canvas, one pass) + `css/light-table.css`. Some 66 photographs on three strips of film on a glowing table (upright screens: four), `site.title` large between them.
  - *Order:* one photograph full screen (`HERO`) → the camera draws back, it is a frame on the table (`OPEN`, 1 + 3.1 s, once per load) → scrolling slides every strip along its own axis (owner), the large one until the
    first album's cover is in the middle → past `HALF` it plays to the end by itself: the lamps go out, that cover stays lit and lands exactly on the projector's picture (`wallAt` in home-projector.js).
  - *Negative → positive* (owner, Dec 30): on loading, every strip is a colour negative (orange film, inverted photographs); once the table is in view the developer runs out from the opening photograph and turns
    them all, the three colour layers one after the other (`DEV`, `uWave` in the shader). Not on the way back from an album, nor with reduced motion; scrolling or a click hurries it.
  - *Selection:* `PICKS`, photo ids per strip (small, large, small; every photograph in its own shape). Missing ids are skipped, an album without a picture in it gets its cover added. Not in the backstage yet.
    Pictures count for their place albums (`api.pool`). **After changing PICKS (or the first album) run `python3 photo/scripts/make_table.py`**: it cuts small AVIF copies into `public/photo/data/table/` (commit them). Without a copy the thumb is used.
  - *Mouse:* the loupe is the site's zoom glass (2×, refracting rim, nothing drawn on it); its caption takes the place of the line over the buttons. It covers the whole strips (`near`: edges, perforations, bars between frames; owner: must not go out on a border). Click = the frame up close, ←/→ along the strip, Enter = its album, Esc or scroll = back.
  - *Type* is DOM on the table, moved by the camera's own matrix. `body.lt-lit` = dark header ink (the header stays while the table is lit, the brand gives way to the large title).
  - *Speed:* 60 fps at 3024 × 1720 on the owner's Mac (headless Chrome); 4.1 MB before the page opens (was 14.4). The projector's own pictures load once the table is up (`pictures`).
    Half the frames after 5 s without input. No WebGL2 → older landing; table's graphics lost → straight to the projector.
- **放映室 "Projection room"** (Dec 30 2026; working name, the owner has not named it): the default landing, and **the album list under all four landings** (owner: "for the album list, use the new projector list").
  `js/home-projector.js` (scroll, focus, camera, type, sound) + `js/projector-scene.js` (plain WebGL2: `window.ProjectorScene`) + `css/home-projector.css`.
  A 35 mm projector in a dark room; one film frame per published album, in album order (流光记 first, then the places; the marks at the left edge and the counter keep the two apart: `sets`).
  - *Plug-in:* wraps `window.HomeLanding` of home-gallery.js. No WebGL2 / no float targets / context lost → the other landings with a plain list of covers (`.rm-plain`, home-gallery.js).
  - *Under another landing* (`below`, `.pj.below`): the section is already pinned behind the landing's last two screens (negative margins in home-gallery.css) and stands dark until that one clears away: 胶片集 by its passage,
    明月 and 时空集 by their lights going down (`lightsOut`, opacity over time only). Then the lamp strikes. `T` = where on the page the first frame is (`where()`, measured, because the landings differ in length); a flick
    from the landing stops at the first album (`gate`); above it the page scrolls as everywhere. While it is out of sight it draws nothing, and the landing sleeps once the projector has the screen.
  - *Scroll:* pinned section, `step` px of page = one frame. At rest the film clicks on to the next whole frame and the page is set to that frame too (unseen, it is pinned).
    Keys: arrows, space, Home, Enter. Click a frame of the film, a mark at the left edge, or the picture. After the last album: 完 and Rewind. Fingers: `step` is 620 px instead of 300, so a fling passes one or two albums.
  - *Entering (`go`):* the lamp comes up to full (`LAMP` → 1), then the camera flies into the wall. `arrival()` must match `.panel.cover .bg img` (116 % tall, top -8 %): change both together.
    `.pj-hand` covers the page change. The defocus lens (`FS_LENS`) is still in the scene, used only when the lamp first strikes without the light table.
  - *Always clear* (owner, Dec 30, after comparing soft / finds focus by itself / clear): no blur at rest or while the film runs; the sharp picture travels with the film (`uOff`) and the smoke clears in front of it (`uClear`).
  - *Charging scroll* (owner: the trackpad was too sensitive): the wheel does not move the page here, `wheel()` loads the film (`q`): it leans out of the gate against a spring, the line by the number fills, at full load it clicks on by
    one album; let go early and it slides back. One swipe = one album however hard; the rest of the swipe is ignored until a new push (`armed`). Mouse: two notches (owner: keep; the charge waits half a second for the second one). `PUSH` = 120:
    about 180 px of trackpad per album (owner asked for a shorter trigger, it was about 500). Touch and keys as before.
  - *Hand-over from the table:* both pictures must have the same place and brightness or it flickers: the room ignores the mouse until the table is gone (`free`), the lamp is not faded, `uKeep` ends at .955.
    Between two albums only the photographs reach the wall, never the brown film (`in1` in `FS_GATE`).
  - *Beam:* 30 steps per pixel at half size through moving smoke, coloured by the part of the photograph each ray carries. Colours up to 0.8 leave the finish unchanged.
  - *Speed:* 61 fps at 2258 × 1284 on the owner's Mac (headless Chrome); fewer pixels by itself when frames run late, half the frames after 6 s without input.
  - *流光记 as a set* (owner, Dec 31 2026): the line over the title reads 流光记 · 其五, large and in vibrant orange (`.pj-vol`, `volOf`). Three other ways (a heading with all books, a paper leaf round the photograph, a row of small pictures) were shown and rejected.
  - *One shape for every album* (owner, Dec 31 2026): the picture on the wall and the frames of the film show 3:2 of the cover on wide screens, 5:4 on upright ones: the largest such part, placed by the focus point or by `AIM` (photo id → position). Files are not cut. `whole` = where
    the full cover lies, `opened` = how far the window is open: only on the way into the album; at the hand-over from the light table the rest of the first cover goes out with the table. After choosing a new upright cover look at its crop and add it to `AIM` if the subject is cut.
  - `Projector.state()` / `.run(k)` / `.go(k)` in the console for checking.
- **Landing page plug-in** (Nov 2026 trial): a script loaded before site.js may set `window.HomeLanding = { html(api), setup(view, api) }`;
  `homeHTML` then uses it instead of the threshold. `js/home-gallery.js` + `css/home-gallery.css` = 时空画廊 (photos floating in a 3D room,
  slow forward drift, film-edge type, hover glow + album card, room-colour swatches; `Dust` = light motes on two canvases
  behind/in front of the photos, projected with the same camera, streaking when the room moves fast).
  Dec 10 2026: room photos are sized at the front to 25 % of the screen width (landscape, long side) / 20 % (portrait,
  short side) on desktop. Phones (Dec 13 2026, own branch in `layout()`): ≈40 % / 29 %, walls at the screen
  edges, five heights (order 0-2-4-1-3), deeper camera (`lens` 1900, CSS perspective set from JS, dust shares it), photos do
  not dissolve before the index, `.sg` 175vh.
  **The drifting wall** (Dec 14 2026, phones/tablets held upright: `isPan()` = touch screen and width < ¾ height, `.sg.pan`,
  `layoutPan` / `tickPan`): 30 photos in columns (two per column, on one vertical axis) on two walls — near (z 0) and far
  (z −760, dimmed, slower = parallax) — drifting slowly left → right (3.5 % of the width per second, slower while a photo
  is chosen); page scroll moves them on px for px; columns turn a little towards you as they pass. Tap = album card, second
  tap enters. Rotating swaps room ↔ wall live. Mouse screens (any shape) and landscape keep the room (owner). Rejected
  before it: a gyroscope look-around room with a gaze ring (`.backups/gyro-room/`) and a one-photo deck (`.backups/deck-demo/`).
  **胶片集** (owner's name for this landing page; use it from now on. Dec 20–21 2026, from the owner's sketch; `js/home-film.js` = `window.FilmHall`, **WebGL2**, canvas
  `.sg-film`): a switch in the bar under the gallery (`.sg-mode`: 时空集 | 胶片集, localStorage `sg-mode`, **default
  胶片集** since Dec 25, 2026; shown only where WebGL2 works) swaps the room for a dark hall of film strips. Film mode is dark only
  (colour dots hidden) and its section is longer (`.sg.film` 510vh, phones 420vh: "a longer run before the albums").
  **Single strips only**, **rigid** straight bands (owner: no floppy strips, no rails into the distance, no light on
  the film) at different distances — `STRIPS` (fractions of an upright screen, mirrored on the diagonal for wide
  screens; `d` = nearness, near ones extra wide, "bigger, bold"; `tilt` leans one end away; **the nearest has tilt 0
  and the camera only moves, never turns, so it always faces the screen square-on**). Each strip's loop (12 frames) is
  a canvas (`tape`: holes cut through, orange edge print, photos cropped into frames, upright ones sideways) uploaded
  as a repeating texture; its length is a whole number of sprocket holes with the spare length shared between frames,
  so it has no seam. **Only the `NEAR` nearest strips can be chosen** (Dec 21: 2 of 5); the others are backdrop and take their
  frames from **one pre-rendered image** (content.json `film`, see schema; made by the backstage, `filmBuild` in
  admin.js, whenever the selection of photographs changes — the old file is deleted). Without it they load thumbnails
  one by one. Near strips load through a 6-at-a-time queue; the loading screen waits for them and the backdrop image
  (`HomeLanding.progress`). A frame whose photo is not there yet is **unexposed amber film** with its print and develops
  in over 0.9 s (`uDev`; time only). Scroll pushes the film (`boost`, dies away quickly: `SETTLE` 4/s, push = scroll
  delta × 5): motion blur (9 taps over a 1/30 s shutter), a small lean into the hall (`dolly`); mouse = parallax.
  **Leak + memory projection (owner selected the Dec 21 demo).** Film has one dark background. Ignore any old
  sg-film-bg preference. Room keeps all its colours. FS_ROOM renders moving amber edge leaks until hover or first tap.
  project() uses the same cached thumbnail as the selected print, enlarged and blurred. It snapshots the current
  blend for the next transition. TINT affects the projection only. Reduced motion freezes the leak and skips blending.
  Smooth change (Dec 22): the two blurred plates are CPU canvases (`willReadFrequently`; a GPU canvas copied into
  WebGL stalled the first hover frame ~130 ms), cross-faded in the shader (`uMemory` → `uNext`, `uBlend`, 0.7 s);
  leak ↔ projection (`uMix`) follows a critically damped spring (in 6.5, out 4.2), so it answers at once and reverses smoothly.
  Five rigid strips, two selectable. Brightness 100 / 85 / 65 / 40 / 40 percent, focus radii 0 / 1.55 / 4.1 / 9 / 9
  at a 760px short edge. FS_STRIP samples a disc across both image and rebate. Edge print keeps the top name,
  lower coordinates and DWT 400 every fourth frame on near strips. The landing buttons sit in a
  hairline-bordered `.sg-ctl` box, active underlined in the print orange (#ff8e30). Hover / first tap: the strip winds down to 15 % in ≈0.5 s (never stops dead; scroll still pushes it fully; picks up
  again in ≈1 s), the camera keeps drifting with the mouse at 30 % (`camK`, eased, no freeze or jump),
  shows **the print** (`.fc`, `printFor` / `showPrint` / `movePrint`): white photographic paper with the whole upright
  photograph, place, caption, n/N, "Open album ↗", and a cinnabar **seal** (印章, `sealHTML` in site.js → landing API `seal`):
  时空集 albums get a tall 1:5 window on their own textile strip carved in white, others their name in two stacked characters; anchored beside the *frame* (not the pointer), eased with one
  transform per frame, each print built and measured once. No lift, outline or halo on the frame. `FilmHall.hit` is
  CPU geometry (no `readPixels`), run every frame by `chooseFrame`, 90 ms wait before showing, 180 ms before hiding;
  none while the film runs fast. **Way out (owner, Dec 25; "不够丝滑" → one movement
  without a stop):** the other strips part like a curtain while the nearest one turns **clockwise until level**, growing until its
  photographs fill the screen (first half, `COVER`), then the film runs out: its tail crosses the screen **left to right** and
  uncovers the album list behind it (hard edge, no fade; `.sg-stick.over` = in front of the list). `FilmHall.part(p)` maps the one
  value p (0 → 1). What keeps it smooth, keep it so: the growing never stops at `COVER`, only slows (`ON`); the tail starts with
  speed; the film's own run dies down as the tail comes in (`run`), so photographs and tail leave as one piece; p follows the page
  through a critically damped spring (`pass`), never the raw scroll. `Glide` plays it: as soon as the wheel reaches the passage
  (fingers: once the page rests) the page runs to the list on one minimum-jerk curve (`TIME` 3000 ms) and lands on the first
  album; scrolling up, a touch or a key takes over. It runs backwards with the scroll; reduced motion: no glide. `.rm-intro` has a
  negative margin (130vh, phones 100vh), so the list comes up behind the film; the first two covers are decoded early.
  The nearest strip always reads left to right (`size()` swaps its ends on upright screens), so it ends the right way up.
  Before: `.backups/before-passage-smooth/`, `.backups/before-exit-zoom-wipe/`, `.backups/before-exit-turn-switch/`. Edge print prints only what fits, never "…". Hint and switches stand on solid pieces of the room
  colour. The film
  is not drawn while off screen. A room colour change fires `roomchange` so site.js rechecks the nav ink. Backups:
  `.backups/before-leak-memory-1221/`, `.backups/before-film-darkroom-20261221/`; before that `.backups/before-jiaopianji/`; earlier versions in
  `.backups/film-2d/` (flat 2D, floppy 3D, 3D with a lantern + rays), `.backups/before-film/`.
  **明月 "Moon over the sea"** (Dec 29 2026; the owner kept it out of eight trials): `js/home-moon.js` = `window.MoonHall` (WebGL2, instanced rectangles). 海上生明月: the bluest part of each blue photograph makes six rows of
  waves (phones eight), the palest skies and walls make the moon. Moon and tide follow the pointer, the pointer pushes the water (`stir`), drag = sail, moonlight = slivers of the moon's own photographs; hover / tap: a piece
  unfolds into its whole photograph (`unfold`), a click lets it grow to the screen on the way into the album (`enter`). `study` / `best` / `choose` pick photographs, and the part of them, by colour. `laySea`, `crest`, `drawSea`.
  Small sizes come from one contact sheet: content.json `sheet` { sig, src, w, h, row, items: ["<projectId>/<photoId> x y width rrggbb"] }, about 3 MB for 245 photographs, made by
  the backstage after a save that changes the selection (`photo/admin/sheet.js`, `sheetBuild` in admin.js; never by hand). Larger ones load their own thumbnail / display copy (`copy`).
  **Desktop room, Dec 14:** the far ends of the two walls lean 12 % towards the vanishing point, but each wall keeps ≥ 4.5 %
  of the screen width clear of the middle (`fz` / `gap` in `tick`), so the corridor stays open. 
  **流光记 "Notes on Passing Light" — albums by content (Dec 30 2026; it took the place of the twelve 千字文 albums, deleted at the owner's request).** Name chosen by the owner, borrowed from a song by 银临.
  Five books and loose leaves: 其一 山水 (照雪 · 江行 · 潮信 · 草木) · 其二 楼台 (登楼 · 飞檐 · 听影) · 其三 市井 (长街 · 灯会 · 末班车) · 其四 朝暮 (初晓 · 斜阳 · 晚来 · 借宿) · 其五 西行 (夜雨 · 入山 · 金顶 · 风马 · 六月会 · 沙上 · 望远 · 湖岸 · 日光 · 云上) · 附 拾遗 (no chapters).
  Book names are the owner's decision; chapter names, English names and texts were proposed by the agent and may change. The framework stays open: many photographs are still to come and become new chapters.
  - *西行 Westward* (Dec 31 2026, the owner's fifth book, `lgxi`, `/photo/xixing`): the one book that is a journey, from an old town in the rain to Lhasa, then back above the clouds. **六月会** is the owner's name for the chapter of the ritual in 青海·黄南: every
    photograph of it goes there. Its own strip `pangdenSVG` (striped apron 邦典, crosses, beam-ends, endless knot), ten line drawings (gatetower · horse · banner · flagcone · drum · camel · lookout · shore · potala · cloudsea) and four airs: `lungta` (printed
    papers, 六月会), `flagbits` (five flag colours, 风马), `ripple` (light on the lake, 湖岸) and `cloud` (large soft clouds, 云上). The page darkens to lamplight after the last drum (`lgxi12`). A one-line page may carry an air too (`ornament` on the text block). More than six chapters: contents in rows of five (`.lg-toc.many`).
    Most of its photographs hang in no place album; some also hang in 山水, 楼台, 朝暮 or 拾遗, put there by the owner.
  - *Which book:* by what is seen first. Nature → 山水; a city as a whole or a building → 楼台 (city views: 登楼); people and streets → 市井; a photograph that would not stand without its light → 朝暮. A night view of a city in doubt → 登楼.
    拾遗 = photographs the owner likes that fit none of the four, never leftovers. No photograph twice within the set; no cover shared with a place album.
  - *Home order (owner):* landing → 流光记 → place albums (both on the projector's film) → About. **The place albums stay as they are** ("保留现在的地点文件夹"): don't delete, hide or rename them unless the owner says so.
  - *Data:* ordinary projects with `set: "流光记"`; photographs are the same files (and the same photo ids) as in the place albums, 200 of the 247 modules there. `Liuguang.pool` / `PhotoSheet.once` make every photograph count once: place albums speak first.
    The first album's cover must also be a photograph of a place album with the same id, or the light table does not start (`choose` in light-table.js); put it into its `PICKS` and run make_table.py.
  - *Files:* `js/liuguang.js` (volumes, themes, tones; also read by the backstage), `css/liuguang.css`. Page family 时空集; the strip is 灵隐's lattice with the lotus in every chapter's own colour (西行 has its own).
  - *Book parts:* contents after the preface (`contentsHTML`), a bookmark of the chapters at the right edge while reading (`markHTML`, `.lg-mark`, not on phones), blank pages with one line (text module without a title, centred: `.lg-line`), the books of the set at the end (`setHTML`).
  - *Old addresses* `/photo/sky` … `/photo/dusk` are forwarded to the book that holds most of their photographs (`OLD_SLUGS`).
  - *Place and time:* `atHTML` prints `where` / `when` with every photograph; the label opens the same photograph in its place album (`findShot`). The last page of a book (`whereaboutsHTML`) puts its
    photographs on one day line from 0 to 24 h (tick = jump to it) and lists places and dates. Times are camera times corrected to local time and checked against the sun's height; unsure ones show only the part of the day.
    `photo/docs/photo-places.json` keeps place and time per photo id for 238 of the 247, most of those in no book too: use it when one is added.
  - *New photographs:* add them to the place album as always; into a book only if the owner asks. Deleting an album or photograph in the backstage keeps files that another album still uses (server.py, `delete-file`).
  The album index list is no longer on the home page
  (the nav's "Albums" menu has it). `aboutHTML` = "About" section before the afterword (`site.about`, `site.role`,
  `site.author` optional; facts counted from the albums). Before this: `.backups/before-home-glow/`. The "Matrix" trial (canvas slideshow with character transitions) was not chosen;
  it is kept locally in `.backups/matrix-home/` (gitignored) and the runnable `../PhotographyWEB-matrix` folder.
- **Loading screen** (`#loader` markup + `js/loader.js` right after it, `css/loader.css`): starfield, site name, hairline bar with
  real progress (content + the gallery's images, ≥1.4 s, gives up at 10 s). On the home page at 100 % the stars streak (fly forward),
  then `HomeLanding.warp()` starts 时空画廊 at speed and it eases down to its drift. Other routes just fade it out. `html.loading`
  locks scrolling meanwhile. Colour follows the gallery room colour (localStorage `sg-bg`).
- **Title plate** (`plate()`): the screenshot layout over covers, home panels and the opened threshold — mono top row (album n/N,
  coords), big title bottom-left, English italic + cover caption (`capRich`) + frame count beside it. The outlined pill
  ("View full frame" / "Open album") was removed on all pages (owner, Dec 10 2026); `plate()` still accepts `btn` but no caller passes it.
- **Nav / menu**: brand left, `#where` (album number + place) centre, "Albums" right opens `#menu`, a full-screen index with a
  cover peek. There is no album tab bar any more.
- **Language** (Dec 29 2026, owner): the site stays bilingual; what changes is which language leads. Chinese system → Chinese names, captions and chapter titles large and first, English small; anything else the other
  way round. `lang` in site.js (localStorage `photo-lang`, else the browser's language), switched by `#lang-btn` (中 / EN; phones show only the other one) without losing the place on the page. `turnLines()` puts every
  "中文\nEnglish" text in order once, in memory (content.json is never changed), so templates set line one as the main one; `placeOf` gives `big` / `en` (leading / second name) and `zh` / `lat` (by language, used for the
  film's edge print); short interface words go through `ui()`. English chapter titles lie flat in Italiana (`.latin`), Chinese ones stand upright. The street signs of the Paris page stay French.
- **About link**: last row of the Albums menu, from any page, also `/photo#about` (`toAbout`). The text is edited in the backstage: 网站设置 → 关于作者 / 身份.
- **Captions** everywhere go through `capRich`: the leading language first and larger, the other small.
- **Film-edge text** (`frame1`, "Film-edge text" in site.css): framed photos carry the type that runs along a negative's rebate —
  a row `7 ▸ 7A  ALBUM NAME  8 ▸` and a vertical line (number — album — coords). Variants fe-a / fe-b / fe-c alternate. No film drawn.
- **Photo layout** (`layoutShots`): auto landscapes alternate between a full-bleed `.panel.shot` and a paper
  `.spread` holding a pair of framed photos (`.frame`, numbered caption underneath); portraits are always framed;
  a leftover photo becomes a `.spread.single`. `fill` forces full-bleed, `fit` forces framed.
  **Dec 10 2026:** two photos of different shapes side by side share one height (`.spread.pair.even`, grid columns =
  their aspect ratios, so top and bottom edges line up); two portraits: every other pair on the page lines up that
  way, the rest keep the stagger. Full-screen photos back to back keep a wide gap (`.panel.shot + .panel.shot`).
  **屏风 folding screen** (`screenHTML`, `.roll.screen`): 3+ portraits in a row (auto/pair/fit, no note/fx) or photos
  with layout "screen" stand on one strip, pinned, sliding sideways with scroll (handscroll machinery: `sizeRolls`,
  roll loop).
  **The row only slides** (owner, Dec 31 2026: "直接平移就行，什么动画都不需要"): photographs lie flat and whole, no fold, no drift inside the frame, no opening, no hover effect, in every theme. Rejected before: the zigzag fold, and a solid turning from face to face ("looks trash").
  Phones / reduced motion: swipe (`.screen.native`). Backup: `.backups/before-screen/`.
  **Words under the row (Dec 31 2026, owner: progress bar and mini-map out, "变成会随着照片渐变的文字"):** one photograph speaks at a time (`sayHTML`, `Say`, `.scr-say`): its caption large, the other language, place and
  time small; its number above the frame turns gold. Scrolling hands the turn from the first photograph to the last; the words change along one soft front (a mask on the type only, never on photographs) in ≈ 1 s of time, so the
  line never stops half written; going back it runs the other way. Colour = the photograph's average from content.json `sheet`, made purer and mixed 32 % into the ink (`hueOf`). No caption → the chapter's name. Captions under the
  single panels show only on phones.
- **Paper sections** (`.paper`): light background, dark ink (`--pink*` tokens), serif (`--serif`, system fonts
  only — no web-font download). While a `.paper` section is under the nav the scroll loop sets `body.on-light`,
  which turns the nav type to dark ink.
- **Scroll-driven motion** (all in `frame`): `.panel.grow` gets `--f` (1 = far, 0 =
  full-bleed): the whole photograph flies closer; `.words` statements light up word by word. A pair of two landscapes is a `.spread.swap`: a 230vh section with a sticky `.stick`,
  where the loop trades the two photos' sizes (`--s`, grid columns 7fr/4fr ↔ 4fr/7fr) and rewinds on scroll-up.
  Landscape + portrait pairs do not swap. Clicking any photo (`ZOOMABLE`: framed photos, full-screen shots, the album cover, time stacks — not home-page
  panels, which are links, and not videos) opens it full screen (`openZoom` / `closeZoom`; `zoomFrom` animates from the
  exact cropped spot using a uniform scale + clip-path) —
  "zoom mode". In zoom mode a mouse pointer becomes a 2× glass magnifier (`Lens`: canvas; the photo is read into memory once
  per zoom at ½/¼/⅛ resolutions too, and a per-pixel lookup table is built once). Centre 2×; the rim (`B`) refracts like a
  glass bead edge, sampling up to `EDGE`× the radius away, with red/green/blue split by `DISPERSION`; squeezed rim pixels
  read from the smaller copies to avoid sparkle. Nothing opaque is drawn (owner's request: no shadow, tint or solid
  ring). A bevelled "small lens" edge between centre and rim was tried and rejected by the owner. Sizes: R 144, B 33. Cursor hidden over the photo.
  **Touch** (Nov 24 2026): hold a finger ~0.28 s on the zoomed photo → the same glass as on desktop appears (magnifying what is
  under its own centre), lifted so the fingertip sits just below its lower edge — never flips below; it stays on, even off the
  photo, until the finger leaves the screen; drag to move; a tap still closes (owner, Nov 24: not "magnify under the finger").
  `.zoom` has `touch-action: none` + no touch-callout so the system long-press menu doesn't fire; R 96 on phones; a
  "长按放大 · Hold to magnify" hint shows for 2.6 s. A swipe (>40 px) without the loupe still closes zoom.
- **Panorama** (`panoHTML`, `panos` in `frame`, sizes in `sizeRolls`; Dec 10 2026, copied from the owner's reference
  video): any auto/fill/wide photo of 2.5 : 1 or wider (`PANO_AR`, `isPano`, no fx, `pano` not false — backstage switch
  全景滑动) grows from a strip into a pinned band that fills the screen from under the nav to a 64 px bottom bar, while the
  screen around it goes black (`.pano-dark`, nav keeps light ink), pans left → right with scroll, then settles to the
  whole photo at screen width on paper. Grow ≈ 0.95 screen of scroll, settle ≈ 0.85 (owner: slower). Mono bar under it:
  n/N, caption, place, mini-map with the visible part boxed, "4.70 : 1 · Panorama". Too short to pan / reduced motion →
  shown whole (`.pano.still`). Zoomable.
- **Sunrise** (`dawnHTML`, fx dawn): scrolling raises the sun on a pinned photograph; the ordinary small caption (`.dawn-cap`) comes with the light. The gold poster lettering was removed (owner, Dec 30 2026).
- **Sunlight one can play with** (fx `sunlight`, `js/dawn-light.js`, Dec 31 2026; the golden peak in 西行): the pinned sunrise, drawn by WebGPU from the photograph's own colours. Scroll brings the light down the mountain; then the mouse or a finger
  carries it over the snow; left alone the photograph is itself again. On an HDR screen the lit snow is brighter than the page's white (`HEAD`), with a switch. No WebGPU → the older sunrise.
- **Full-screen photographs fly closer** (owner, Dec 31 2026): `.panel.grow` scales whole from .7 to 1 as it comes up (`--f`), no cropping frame, no parallax inside, and stays full on the way out. The space between two of them is `clamp(36px, 12vw, 210px)`.
  A 屏风 rests on its last photograph for half a screen (`ro.hold`) before the page moves on. In 时空集 albums two photographs side by side lie flat; only single ones with a note still turn.
- Handscroll (`rollHTML`) photos all share one height and top line (no stagger, Dec 10 2026). Aligned pairs
  (`.even`) keep the film-edge row under both photos so their tops line up.
- **Time stacks** (`stackHTML`, `stacks` in `frame`): a tall section with a sticky frame; scroll progress cross-fades
  layer to layer (hold → fade → hold), so mid-fade is a 50/50 average. Tick marks + layer `label` update with it.
- **Video / YouTube** (`mediaHTML`, `playMedia`): muted autoplay when ≥35 % on screen, pause when off. YouTube iframes
  (youtube-nocookie) are created on first view and paused/resumed via the iframe postMessage API. Framed media are not zoomable. Framed photos and paper text reveal once via the IntersectionObserver (`.in`).
- **Eased wheel scrolling** (`Smooth`, `SMOOTH = 0.13`): wheel/trackpad input moves a target and the page glides to it
  (non-linear, frame-rate independent); keys, scrollbar and touch stay native; inner scrollers and zoom mode are left
  alone. Set `SMOOTH = 0` to turn it off. `trySnap` waits until it has settled.
- **Scroll loop** (`frame`): all element rects are read first (`rect()` cache per frame), then styles are written — keep
  it that way (a read after a write forces a full layout mid-frame). parallax on `.bg img` (`data-plx` = % of travel), picks the centred panel to drive
  the caption HUD (full-bleed shots only), and decays the charge.
- **Keep-scrolling charge** (`feed` / `fire`): only counts once the page has rested at the very bottom for
  380 ms (so trackpad inertia does not trigger it). Wheel/touch/keys add to `charge.v` (0→1), exposed to CSS as
  `--charge` on `#next`. It drains at 0.9/s when input stops. At 1, a `.warp` overlay grows from the block to
  full screen, then the route changes underneath it. Tune feel via the divisors in the `wheel`/`touchmove`
  listeners and the decay rate.
- **Liquid Glass was removed** (owner's request, Nov 2026). The zoom-mode magnifier (`Lens`) is still there.
- **Auto-hiding chrome** (`setUI` / `poke`, `body.ui-off` / `body.ui-on`): scrolling down half a screen (`HIDE_DOWN`) or `IDLE_MS` (5 s) without
  input wipes away the nav, caption HUD, project cover card and scroll hints with an iridescent mask sweep;
  only a click/tap, mouse movement inside the top 20 % of the screen (`TOP_ZONE`; ignored for 700 ms after
  any scroll), Tab, or scrolling up by half a screen (`SHOW_UP`, measured from the lowest point reached)
  restores them. The home-page cards (`.hero .card`, `.proj .card`) are
  intentionally excluded — to change what hides, edit the selector list in the "Auto-hiding chrome" CSS block.
- Photos stay untouched: no overlays tint them (the 徽州 lantern glow hides over photographs).

- **Captions** may have two lines ("中文\nEnglish"): `capHTML` sets them as main + small line; the HUD joins them.
- **彩云之南** (project-vpo0) is the showcase for the indigo theme: chapters, handscroll, mist, dawn. Its pre-redesign
  content is in `.backups/content-before-yunnan-redesign.json`.
- **Yunnan** (`mwmd69nuoum0t`): **the album was deleted at the owner's request on Dec 30 2026** (git before that; Mac: `.backups/yunnan-album-deleted-20261230/`, 20 of its 50 photographs are in no other album). The page style stays in the code, unused. Its `theme: "yunnan"`
  uses `yunnanHTML` in `site.js` and scoped `public/photo/css/yunnan.css`: five English chapters, paper/indigo spreads,
  original-photo handscroll, scroll-lit mountain and a fixed chapter guide. Chapter text (`style: "chapter"`),
  captions, photos and stacks are ordinary backstage modules. The guide derives from these chapters; no new
  content fields. All 51 original photos are retained (five river photos are layers in a scroll stack).
  Reduced motion / narrow screens use a native horizontal river gallery. Pre-edit copies are in
  `.backups/yunnan-journal-original/`. Do not apply this design to 彩云之南 or frozen versions.
  Chapter colours: mist green → uneven indigo dye → warm earth with a red-ochre opening → mineral grey →
  midnight blue. `ynDyeHTML` adds stitched resist-dye rings/petal knots to the old-town opening and interlude;
  patterns stay on the page around the photographs. The chapter guide follows the existing auto-hiding chrome.

## Admin map (`photo/admin/admin.js`)

**Photo library: one photograph = one source file** (Dec 30 2026, owner: like Unreal's content browser; `photo/admin/library.js` = `window.PhotoLibrary`). Albums only point to a file: entries with the same `src`
are the same photograph, in any number of albums. There is no second list: the library is read from content.json itself. Caption, layout, focus, note belong to each album's own entry (its own `id`).
- *＋ 从照片库选* in an album: every photograph once, search, filter by album, pick several (`Lib.entry` copies the files' paths and starts from the caption, place and time already known).
- *Uploading:* a photograph that looks the same as one in the library (`twin`: 24 × 24 grey, likeness > .985; the closest two different ones on the site reach .952) is taken from there if the bytes are the same, else the
  two are shown side by side and the owner chooses. `POST /api/upload?same=1` never stores identical bytes twice (`twin_of`; answers `same: true`). The 3D section does not send it.
- *Deleting* an entry or album keeps files another album uses; the card says where else a photograph hangs ("也在"). **By hand or by script: add a photograph to a second album by copying its `src` / `mid` / `thumb`, never the file.**

Content cards and stack layers are reordered with a pointer-based sortable (press anywhere that isn't an input,
drag; others slide aside via FLIP; the dragged card is moved to `<body>` while lifted because `.cardbox` has a
backdrop-filter that would trap `position: fixed`). Stacks are uploaded as a group (sorted by file name), videos via
XHR so progress shows, YouTube via a pasted link (`parseYouTube`).

One in-memory `doc`; inputs carry `data-bind="path.into.doc"`, buttons `data-act="…"`; every change calls
`dirty()` → debounced `save()` (PUT whole doc). Structural changes call `render()`; typing does not re-render.
`sel` is `'hero' | 'site' | <project id>`.

## Owner's wishes about AI

The owner does not want their photographs used to train AI. `index.html` carries `noai`/`noimageai` and
`tdm-reservation` meta tags and `public/robots.txt` blocks AI-training crawlers (effective once the site has its own
domain). Keep these.

## Gotchas

- **Zen design concept** (owner's name for it): the shared approach of the 徽州, 北京 and 彩云之南 pages — quiet tones that change per
  chapter, vertical Song-light titles, one small seal/dot for the number, one drawn line per chapter, faint ornaments, lots of
  empty space, photos that reveal softly. 彩云之南 used `theme: "caiyun"` until Nov 21 2026 (now 时空集 `dian`; the zen code is kept: `caiyunChapterHTML`, `css/caiyun.css`, tones cloud /
  indigodusk / jadewater / ochre / snowlight / night); the old dark `indigo` theme is unused but kept.
- **No lone single photos on one side** (owner, Nov 21 2026): a framed photo that would sit alone on one side of an empty
  page must either pair with a neighbour (`layout: "pair"` on the first) or carry a `note` (a few lines in the album's
  voice, 中文\nEnglish), which fills the free half. No fitting text → pair it. 北京 centres its singles on the axis
  (beijing.css) and is left as is.
- **Seamless paper** (owner, Dec 2026; `css/seamless.css`): the paper styles (徽州 / Paris / caiyun / indigo) paint their
  cloth gradient and grain once on a fixed `body::before/::after`, sections are transparent, so there are no hard joins
  between sections; chapter openings that clip ornaments (`.chapter`, `.hz-ch`, `.pa-ch`) fade at top and bottom with a
  mask (they hold no photos; not 北京, whose axis must stay unbroken, nor 时空集). A "large print" version of the
  full-width photos (`.spread.bigshot`, aligned to the nav's edges) was tried on Dec 7–9 and taken back at the owner's
  request: full-width photos stay full width. Its CSS is still in seamless.css, unused.
- **Zoom + wheel**: in zoom mode, scrolling ~140 px (`ZW1`) grows the photo to the screen width (or, if it already is, to
  fill the screen; the mouse pans a photo taller than the screen); scrolling back up returns; scrolling on past `ZW2`
  (360 px more) leaves zoom mode. A 500 ms pause resets the count. `zoomStage` / `zoomPlace` in site.js.
- **No fades on photos or video** (owner: 绝对不要): never put gradient/mask edges, paper gradients or overlaps on photographs or
  films — they keep hard full edges. The `.next` hand-off is a blurred copy (`.next-blur`) whose opacity drops as the block
  scrolls in (`--nb`, set in `frame`), not a spatial gradient.
- **Full-width film**: a YouTube module with `layout: "fill"` plays muted with `controls=0` (iframe scaled 1.24 to crop YouTube's
  overlays, pointer-events off); clicking opens `.ytmodal` full screen with sound (`openFilm`).
- **时空集 "Spatial Album"** (codename; skill `.claude/skills/spatial-album/`): themes `xinjiang` / `fuji` / `alps` / `dian` (彩云之南) / `lingyin` (灵隐寺) / `london` / `downs` (South Downs) /
  `suzhou` (苏州) / `astra` (Astra, 密云) (`SPATIAL` in
  site.js → `body.spatial`, `css/spatial.css`). Quiet chapter openings (`spatialChapterHTML`: meta row, the place's textile strip —
  `ikatSVG` 艾德莱斯 / `seigaihaSVG` 青海波 / `stitchSVG` Swiss cross-stitch / `zharanSVG` 白族扎染 (always indigo + white) /
  `latticeSVG` 灵隐 窗棂 lattice + lotus / `checkSVG` glen check / `ganseySVG` fisherman's gansey /
  `songjinSVG` 宋锦 八达晕 / `starmapSVG` star chart — plus a line drawing in the empty half (`sketchSVG`, library `SKETCHES`: road · dunes ·
  lake · willow · blossom · fuji · lakelamp · torii · toro · chochin · chalet · peaks · starhut · matterhorn · clouds · umbrella ·
  river · stupa · milkyway · incense · lattice · eave · bamboo · lotus · thames · towers · bus · bigben · parktree · chalk · archrock · cove · oak · pier · moontree ·
  canal · hexwin · taihu · vase · dish · dishstars; chapter field `sketch`, else `SPATIAL[theme].sketches[n-1]`,
  "none" = off; drawn in stroke by stroke when the chapter scrolls in; names for the backstage in `SKETCH_NAMES` in admin.js) — numeral, vertical title, text); the page re-dyes per
  chapter (tones xj… / fj… / al… / dn… / ly… / ln… / dw… / sz… / as…). Framed photos turn towards you via `--p/--a` (set in `Xj.scroll`) and glow on hover. `.xj-air`
  (fixed canvas behind the page, html background off) = the chapter's air from the chapter block's `ornament`: snow · sand · glint ·
  motes · petals · bokeh · fireflies · stars · leaves · rain · lungta · flagbits · ripple · cloud. A per-chapter fly-through was tried and removed at the owner's request
  (`.backups/site-xinjiang-with-flights.js`). Content backups: `content-before-xinjiang.json`, `content-before-fuji-alps.json`,
  `content-before-dian-lingyin.json` (彩云之南 as the zen `caiyun` page, before it became 时空集),
  `content-before-four-albums.json` (London / South Downs / 苏州 / Astra as uploaded, Nov 29).
- **Title colour**: big Chinese titles are one plain ivory, no gradients on any title (owner, Dec 31 2026). The per-album `--gold` fades are gone.

- **AVIF display copies must have even width and height.** Chrome cannot decode sips' AVIFs with an odd side (2560×1707):
  the image stays blank and `onerror` never fires, so there is no fallback. `make_display` (server.py) and
  `photo/scripts/make_display.py` now size to even numbers; `python3 photo/scripts/make_display.py --fix-odd` remakes old odd ones.
- **Film scans with an orientation tag:** sips ignores EXIF orientation when it writes AVIF, so the display copy lay on its side (7 South Downs photographs, live until fixed Dec 29 2026).
  `upright()` in server.py and make_display.py now turns them; the thumbnail, made in the browser, was always right.

- **徽州 (zen)**: `huizhouChapterHTML` — ghost characters, one ink ridge line, ink-drop bloom, tiny seal; photos bloom in through a
  growing radial mask (`--bloom`) and gain colour; centred verses are vertical; `Lantern` glow on dark tones. **北京 (zen)**:
  `beijingChapterHTML` — central axis hairline, title split across it, seal on the line; singles centred; `.bj-ruler` counts
  0 → 7.8 km (永定门 → 钟鼓楼) with scroll.

- `transform` on `.bg img` belongs to the JS parallax; CSS effects on those images use the separate `scale`
  property. `.next .bg img` is driven by `--charge` and has no `data-plx`.
- There is no CSS scroll-snap (the owner found it too pushy). `trySnap` eases a full-screen panel into place only
  when scrolling has rested within `SNAP_NEAR` (10 % of the screen) of its exact fit; any input cancels it.
- `.panel.grow` scales only its `.bg` / `.shade`; the glass card is not clipped and follows the frame inward with the
  `translate` property (`transform` on cards is used by hover).
- Changing a project's `slug` changes its URL (`/photo/<slug>`); keep the old one working via `OLD_SLUGS` in site.js.
- When adding content fields: update the schema above, `admin.js` (form), `site.js` (template) and
  `photo/scripts/make_demo.py`.

## 3D section (`/3d`)

Home page = **"Archive OS"** (Dec 10 2026): layout and motion follow a screen recording the owner supplied (a Rhine Lab /
Arknights concept UI by someone else), branding is the owner's own. Plain WebGL2, no libraries. **Dark mode** throughout.
Second pass the same day, from the owner's own drawings (HDD front; HDD over a socket; red lines going up):

- **Every file is a 3.5" hard drive** (101.6 × 147 × 26.1 mm). **V2 (Dec 10 2026, owner: "not a sticker — real layers")**:
  `js/drive.js` (`window.DriveModel`) builds the drive from ~80 parts given in millimetres, in four layers from the top:
  **L1** on the glass — colour screen, dot-matrix screen, aluminium island with two lens rings, engraved metal plate;
  **L2** the glass panel (drawn last, blended); **L3** under the glass — flex cables (`flexH/flexV` straight runs + `flexC`
  90° folds; 12 parallel, evenly spaced conductors), ZIF connectors J1–J5, controller U1 (substrate + gold pads + lid +
  engraved "DWT A1" plateau + a seam glowing in the nebula colour), shield cans (NAND, PMU), coils, crystal, screws;
  **L4** the logic board (MacBook-teardown look: dark grey, silver SMD parts, copper pours, silkscreen; every connector,
  can, coil and crystal is wired to U1 or the SATA pins) in a metal body with an outer rim + a graphite inner border.
  Back: brushed aluminium, a random barcode sticker and a **QR sticker → https://dewentao.com** (easter egg; matrix in
  `QR`, made with CoreImage and checked by decoding a screenshot of the rendered drive). All textures are painted once
  into a 2048² atlas (`atlas()`). **Efficiency:** in the hall every drive — the selected one too — is one box wearing
  `lodCanvas()` (a flat picture of the same parts; the selected box shows the cover and the log on its screens, `sel` on
  kind 0), drawn with a bevelled 108-triangle mesh (`nIdxLow`) instead of the 300-triangle rounded one. The drive built
  from parts (+ glass, + dock) is uploaded and drawn only once it lifts out (`cardOut`). Renderer (`js/scene.js`): one rounded-box mesh,
  instanced; each instance has its own size, corner radius, which axes are rounded (cylinders = rounded in y/z only),
  texture rectangle and LED pattern (32 floats). Kinds (`K` in drive.js) pick the material in the shader. The glass glare
  light (`uGP`) is placed from the drive once it is out, so phones (far camera) don't get one flat highlight over the face.
  The selected drive's **colour screen shows the album cover** (image, or a muted looping video), its **dot-matrix screen
  a log** (`[NO.010] TITLE · COLUMN · YEAR` scrolling + red `X-010 READY_`), `js/dotfont.js` = the 5×7 dot font (also the
  album titles). V1 (one painted texture) is in `.backups/before-hdd-v2/`.
  **V3 front (Dec 11 2026, owner: V2 "too ugly, too bloated"; Nothing-style, transparent, screens must not move):** the two
  screens stay exactly where they are (colour 9–92.6 × 9–57 mm, dots 44–92.6 × 61–73.4 mm — **never move them**). Around
  them: thin 2 mm rim + graphite inner border; camera island (two lenses); three straight white flex cables (F1–F3); the
  controller in a window bottom-left; one white cover plate chamfered bottom-left holding a coil disk with a glowing
  **glyph ring** (moving arc) plus a diagonal and a vertical **glyph strip** (white light, brighter when plugged); an
  engraved aluminium plate chamfered top-left (V1-style "ARCHIVE DRIVE 3.5") and an engraved bar along the bottom; glass
  with an edge catch-light and a soft reflection. Chamfers: part option `ch: [corner, mm]` (1 BR · 2 TR · 3 TL · 4 BL) —
  the shader discards the corner (`w = corner + 10 × mm`, kinds METAL/WHITE/GRAPH) and a thin wall part closes it.
  **V2 (layered, busier) is kept**: `.backups/hdd-v2-layered/` and git tag `3d-hdd-v2-layered` — to go back, restore
  `public/3d/js/drive.js` + `scene.js` from either. V3 likewise: `.backups/hdd-v3-clean/`, tag `3d-hdd-v3-clean`.
  **V4 = current (Dec 11 2026): built exactly from the owner's drawing, with the drawing's colours** (`C` in drive.js; flat-
  colour kind `PAINT`, colour carried in the instance's uv slot, lit flat in the shader so colours stay as drawn). Top down:
  **silver shell** (#b6b6b6, darker inset band #8a8a8a, chamfers) running from the bottom-right up the right side and over
  the top — the topmost layer; **glass + the two screens**; under the glass: **orange flex** (#f19a38 / #f2a93c, same fine
  parallel conductors as the silver flex) from both screens (grey connectors) to **two black controllers** with orange pads;
  **two purple capacitors** (#552a74, #8e3fd6) as lying cylinders; the lower-left board (`lower` texture: grey shields,
  silver flex across + quarter turn + down, striped connector, engraved label); two silver "coins" on dark squares; the
  rest is **bare black PCB** (#1b1b1b) with neat rows of 0402 resistors/capacitors. Dark rim #3c3c3c. Board top at
  18.7 mm = 4.9 mm under the glass (owner: 30 % shallower than the first V4). Each orange flex bends up at its screen
  (riser → grey connector under the glass → tab through the glass into the screen edge). Capacitors are fuse-style:
  purple body, metal end caps, each end held in a clip socket on a solder pad. Chamfer sizes are in 0.1 mm.
- **星云 Nebula under the rack**: the selected drive's colour (file `nebula`, else its column's) plus the two neighbouring
  hues lights the floor and the drives' lower sides around it only; the rest stays dark. Not applied to a drive taken out.
- Field / detail as before (←/→ column, ↑/↓ file, wheel, Enter opens, drag = turn, Esc back, `/` index, saved files in
  localStorage `arch-saved`).
  **Hall interface (Dec 12 2026):** a one-panel widget was tried and rejected by the owner (too small for the info).
  **Composition** (owner: "balanced, designed properly"): a 12-column grid (`--m` 48 px margins, 24 px gutters, `--cw`
  in archive.css) and three bands — header (brand · INDEX, closed by a hairline `.hline` with end ticks at `--hy`), stage
  (the drive centred in columns 1–7 via `stageX()` in archive.js; file info in columns 8–12, centred on the stage's
  middle: crumb, FILE NUMBER, rule, English + Chinese name, info line tag / tools / year / status, 3-line abstract, one
  white **OPEN FILE**), rail (`.rail`, opened by a matching hairline: counter left · ↑ ticks ↓ centre · ← column → right),
  footer line (status · key hints · PHOTOGRAPHY). A soft dark strip behind the rail (`.ui::before`). Every clickable box
  is the same hairline box that fills with ink on hover (`.tbtn`, `.sq`, `.back`); ← ARCHIVE OVERVIEW sits in the header
  row in detail. Phones: info block above the rail, no counter / key hints. Before: `.backups/before-ui-simplify/`,
  `.backups/before-composition/`. The selected drive rises to 1.92 (`retarget`), so the colour
  screen's bottom border shows above its neighbours (owner). Hall camera 10 % closer (`DIST * 0.9` in `fieldCamera`). A reload or a `/3d#X-0nn` address always lands in the hall
  (that drive is only picked out, not opened; the address is cleaned to `/3d`). `/3d/<slug>` still opens the album. Columns may hold any number of files (`setColumns`).
- **Flow (Dec 13 2026, UX pass):** hall → **OPEN FILE** (or Enter, or a pick in the index) goes **straight to the album**:
  the drive lifts out on its way to the dock (`plugging` also raises `card.t`), plugs in, the trails run. The old middle
  stop (detail sheet + 360° view) is no longer on the path (its code stays: `open()`, `.detail`). **Any click / key /
  wheel during the hand-off skips to the album** (`skipPlay`, `Trails.stop`, `S.skipPlug`; hint `.skiphint`). Leaving the
  album lands **straight in the hall** (`S.home()`: drive back in its slot at once, no eject; owner, Dec 13) at `/3d`.
  **Ceremony (Dec 13, owner: slower, ceremonial, geeky):** one clock `card.c` in scene.js — lift (0–1.3 s) while it
  already glides over the dock, then drops in (0.35–4.15 s; a full turn showing the back was tried and removed by the
  owner — too much motion; the original move, only calmer); then the mount lines
  land (~1.1 s) and the trails run (HEAD 2000 ms, wall held 950 ms, TAIL 1500 ms). Owner then found ~10 s slow: every
  timing × `PACE` 0.75 (archive.js; scene clock `card.c` runs at 1/0.75) → about 7.4 s, all skippable.
  `Boot` in archive.js (`#boot`): typed boot log bottom-left (ACQUIRE · EXTRACT · VERIFY · ALIGN · SEAT · MOUNT ·
  STREAM) + a 24×6 sector map bottom-right in the file's nebula colour; the trails rise over both. Smoothness: the
  album DOM is built only once the trails' wall is solid (`onWall`), the 3D scene pauses as the wall lifts
  (`onRelease`), the album clip is written only while tails climb, no style reads per frame.
  **Preview deck** (`renderDeck`, `#deck` in `.fileinfo` between abstract and OPEN FILE): three more media of the file
  (not the cover; image / video (plays on hover) / YouTube poster), empty slots say NO SIGNAL, "+n" on the third if
  there are more; filled after flipping settles (220 ms), revealed with a stepped scan; a tile opens the album and
  scrolls to that piece (`focusMedia`, figures carry `data-mid`). Before: `.backups/before-ceremony/`.
  **Click a drive** (Dec 13): `S.pick(x, y)` (scene.js: hull of each box's 8 projected corners, nearest wins, boxes
  behind the camera skipped, scenery boxes outside the real columns ignored) — clicking the picked-out drive opens it,
  another drive gets picked out; the cursor turns to a hand over drives. **One-time hint** `.hint1` (first visit only,
  localStorage `arch-hinted`, shown 3 s after load, gone after the first move / click / open).
  **Idle columns** (Dec 13, owner: not enough works for 40): a column with `published: false` is left out of the page,
  the numbering and `build_pages.py`, but kept in works.json (backstage: column switch 显示这一列). Now shown:
  Environments + Game Design, 8 drives each; Characters, Animation, Experiments idle. Numbers X-001… restart from these.
  **Loading screen** (`#ld3`, `js/loader3d.js`): see "One interface" below. (Until Dec 25 2026: "PROJECTBASE", a turning wireframe on grey.)
  **Wheel in the hall:** one drive per mouse-wheel notch; a trackpad needs `WHEEL_STEP` (150 px) per drive and at most
  one drive per `WHEEL_GAP` (230 ms), so momentum can't run through the rack. Before: `.backups/before-ux-direct/`.
- **Start page (Dec 25 2026; owner on the glass title before it: "a bit extra and weird on the website … make something that matches with the
  website overall style more"):** plain `/3d` opens on the hall itself, seen whole from further off, with OTHER WORLDS in the hall's own flat type.
  No separate title sequence, no second visual style: header, hairline, rail and footer stand exactly where they stand in the hall.
  - *Order:* loader → its glass lifts off the start page → **ENTER ARCHIVE** = one move of the same camera (1.9 s) down to the picked drive, the info comes in
    as it arrives. The name in the header leads back out the same way.
  - *Ways in:* the button, a click anywhere, Enter, Space, Esc, arrows, wheel, swipe. A click on a column's name or on a drive goes to that one; INDEX and `/` work too.
    `/3d/<slug>`, `/3d#X-0nn` and leaving an album skip the start page.
  - *Files:* `Home` in archive.js (mode `home`), `.home` / `.h-title` / `.h-rail` in archive.css, `S.view(on, now)` and `frames.start` (x, y, height, yaw, pitch) in crystal.js;
    the start frame is set in `frames()` in archive.js (beside the title on wide screens, above it on tall ones). The older hall has no second view: it only shifts its drive aside.
  - The glass title (js/glass.js, OTHER WORLDS in ray-traced glass, camera through the O) is out of the site: `.backups/glass-title-start-20261225/` (Mac only; the
    owner may delete it) and git before this change. The older one: `.backups/before-glass-hero-20261223/`. Safari refuses port 4190, use another `PORT` for previews.
- **Crystal hall (Dec 23 2026, owner: "does the original disk hall match the new aesthetics? … you can do ANYTHING"):** the hall in the title's material,
  `js/crystal.js` (`window.CrystalScene`, same calls as scene.js; archive.js picks one as `S`). The bullets about the drives, nebula and dock above and below
  describe the older hall (`scene.js`), which is kept as the fallback and to compare: `/3d?hall=drives`.
  - *Drive:* the owner's 3.5" drive at its real size, cast in clear crystal. Screens at the owner's exact positions (still: never move them). `boardCanvas()` takes
    `DriveModel.lodCanvas()`, drops the black board and silver shell and leaves fine engraved lines, the purple capacitors and the orange flex as separate glowing traces (`trace`).
    Every drive wears its own cover (`S.setShelf`, one texture layer per file); no cover yet = number + NO SIGNAL. The picked one gets the sharp cover or video and the dot screen.
  - *Room:* the title's code wall laid flat as the floor; ember far away, the file's nebula colour round the picked drive. Next files wait behind it, passed ones have sunk
    into the floor, other columns lie low until chosen, a ring of light runs out on every change. `calm` keeps the info's side quiet.
  - *Picture:* hall (ray per pixel through the rack, `FS_HALL`) → average with the last frames (`FS_AVG`) → depth of field (`FS_LENS`) → picked drive + dock at full
    resolution, 4 rays × 3 wavelengths (`FS_DRIVE`) → finish of optics.js. Same lamps as the title: change them in optics.js and both follow.
  - *Hand-off:* same clock and moves as the older hall (no full turn: the owner took it out), dock now black glass (`DOCK`), trails unchanged. Phones: dock higher, above the log.
  - *Speed:* `probe()` under the loader sets the ray budget (`CrystalScene.info`), it drops further when frames run late. At most 60 frames a second; 30 while the
    glass rods climb (`S.half`) and after 12 s without input; none while the index is open or an album covers it (`S.rest()` also gives the big textures back). Too slow, no float targets or a lost
    graphics context → `olderHall()` in archive.js fetches scene.js (only then) and puts it on a fresh canvas in the same place; `touch(canvas)` hands it the pointer.
  - Before: `.backups/glass-title-dewen-tao-20261223/` (DEWEN TAO title + older hall; Mac only, the owner may delete it).
  **Tablets held upright** (Dec 23 2026): the drive's height is a share of the screen's height, so on tall, narrow screens it used to grow over the info.
  `stageFit()` in archive.js caps it by the width of columns 1–7 (left edge on the page margin, ≥ 32 px before the info); wide screens keep 0.58. The rules
  for 761–1024 px (button, hint, clock, arrows) sit after `.hint1` in archive.css. Check 768 × 1024, 820 × 1180 and 1024 × 1366 when the hall's layout changes.
- **Glass passage (Dec 23 2026, owner: "see what you can do with the transition … with the new GlassCode style"):** the way from the plugged-in drive to the
  album page, `js/passage.js` (`window.GlassPassage`, canvas `#passage`, line of type `#passLine`). The owner's move is kept (lines leave the dock, climb, close into
  a wall, lift away); it replaces the flat trails described below, which stay as the fallback (`Trails`: older hall, reduced motion, lost graphics, no WebGL2).
  - *Order (≈ 2.8 s, any click / key / wheel skips):* light runs out of the dock along nested lines → from each a square glass rod climbs with a quarter turn, the hall bent
    inside it → the rods lock into one wall, this site's code behind it, the number (real preload) spelled in brighter code → one move up, middle first
    (0.85 s): an ember edge burns the code into the album page and each rod's foot follows right behind it, the real page below. The skip hint fades as it starts (`plug-out`).
    Owner (Dec 23): the first ending (line runs down, then the rods climb out, 1.9 s) was "a bit long and extra" → never reveal the page twice; keep the way out short.
  - *How:* `FS_RODS` traces each rod (twisted square, 5 wavelengths); `ground()` = what stands behind: hall frame (`S.onframe`), code, page. `snap(el)` draws the album
    page's first screen into a canvas (text, pictures, lines) for the glass to bend; the sharp page is always the real one, seen where there is no glass (alpha).
    Behind the shut wall one heavy job per frame: `onWall` builds the page, then snap, upload, `onCovered` uncovers it.
  - *Bars and code (Dec 25 2026, owner: this screen is great, but the bars' heads are "not the same width as the body"; bring the ASCII code wall back into it):* every rod faces
    the viewer and is measured across what is seen, so head and body are one width. The wall of code stands in ember outside the glass, lights up from the dock with the
    light, and is read in the file's colour inside the rods, with the album's cover (`picture`) shining through it (`ground`, `column`, `unread`).
    `hot` in the ground shader needs its `max(k, 0.)`: without it one frame before the glass lets go is pure white.
  - *Tuning:* `RISE` / `LIFT` / `LEAD` (seconds; `LEAD` = how far the ember edge runs ahead of the glass), rod width in `lay()` (66 px desktop, 39 px phone), order in `p.up` / `p.out`. Tried and dropped: many thin pointed
    rods (icicles, too busy) and random heights. Rays follow what the hall measured (`setSpeed`). Checking moments: `GlassPassage.info()`, `.hold(true)`.
  - Before: `.backups/crystal-hall-flat-trails-20261223/` (Mac only, the owner may delete it).
- **One interface (Dec 25 2026, owner: "统一 /3d 的整个 UI 视觉风格", "优化网页性能"):** loading, title, hall, index and album pages are one system. The rules are at the top of
  archive.css; keep to them for anything new:
  - *Ground* `--bg` #030304, the black the canvases end in. *Two accents only:* `--ember` (live, waiting, unread) and `--nb` / `--nbl` (the file in hand; set by `tone(f)`).
  - *Type:* `--lab` for every label, number and key hint (one size) · heavy Avenir for names (the dot-matrix titles are only on the drives' own screens now) · PingFang for Chinese.
  - *Frame:* 12 columns, `--m`, one hairline with end ticks; header and `.line` (the line of type under the title, the number and the loader) stay in place between screens.
    Buttons are hairline boxes that fill with ink. `.hline`, `.brand` and `.top` exist in the hall, the loader and the index: scope mode rules to `.ui`.
  - *Loading (new Dec 25, owner: "a new loading page with the new glass and code textures"):* the glass passage in small. Wall of ember code behind, one bar of glass per
    66 px (39 on phones), one width from head to foot, climbing with the real progress, code read through them lit; the number in lit characters; list of real files left.
    At 100 the bars lock into one wall and lift off the page that already stands behind them. Own small shader in loader3d.js (`FS`; nothing else is loaded yet), same film curve
    as optics.js; its context is given back afterwards. Without WebGL2: the plain wall and number, fading out. ≥ 1.2 s (0.55 s on an album's address); a script that
    failed is not waited for. `window.CodeWall.sheet()` paints a flat code wall for anyone (head of the album pages).
  - *Index* (`/`): a page of its own frame, also over an album (it used to open behind it). Up to 1180 px the names stack and the column is left out.
  - *Album page:* picture in columns 1–7, facts in 8–12, code wall in the file's colour behind the title, NEXT FILE as a full-width box.
  - *Loading order:* an album's address shows the album first and starts the hall 3 s later (or on ← ARCHIVE); the passage's shaders load once the hall is at rest (`warm`).
    Measured on the owner's Mac (M1 Max, headless Chrome, 2560 × 1310 @2x): title 2.7 → 2.2 s, album address 2.4 → 1.1 s and 939 → 705 KB, hall ≈ 9.5 → 6.2 ms a frame.
  - Before: `.backups/before-3d-unify-20261225/` (Mac only, the owner may delete it).
- **Enter album** (button on the sheet, or Enter in detail; now straight from the hall, see Flow): the drive squares up, moves to the bottom centre and **plugs into
  a dock** (`DriveModel.dock()`: graphite housing, aluminium top plates round the slot, light strips in the album colour
  with data running along them, front plate "DATA DOCK" with status LEDs, vents, screws, side fins, feet, a cable away),
  seen turned a little and from above (`PLUG_YAW/PLUG_PITCH`), rising from below (drive sits `INS` deep); then
  **data trails** (`Trails` in archive.js, canvas `#trails`): one line per screen column runs from the socket's bottom edge
  down to the screen edge, along it, then straight up, widening with height until **solid above 75 % of the screen**;
  once a trail's head is past 75 % it runs 15 % faster (`BOOST`), as do the hold and the tails.
  **Trails V2 (Dec 12 2026, owner gave free hand, same move):** traces nested like a circuit (45° corners, never cross:
  the innermost column exits nearest the socket's edge and turns highest), columns over the dock shoot straight up out
  of it, hex glyphs run up inside the columns (`glyphStrip`), the solid band carries a READING X-0nn / nnn% / blocks
  readout tied to the real preload (holds at 92 % until the pictures are in), one scan line down the finished wall, and a
  bright edge on each column's tail as it uncovers the album. A glow (`glowPass`) and a
  glitch (`glitchPass`) were tried as a visual test and **turned off by the owner** (Dec 10); the code stays, `FX` in archive.js.
  The wall holds while the album's first pictures preload (≤ 4 s), then the trails' tails climb out of the top and the
  album page (`#album`, built underneath, revealed with a stepped `clip-path` that follows the tails) is left behind.
  Leaving the album (← ARCHIVE / Esc / browser back): the page fades, the drive ejects back to the detail view.
- **Album page** `/3d/<slug>` (History API; served by the server's `SPA` fallback, on GitHub Pages by
  `build_pages.py`, which writes `public/3d/<slug>/index.html`): mono meta row, dot-matrix title, Chinese title, cover with
  hard edges + specs + abstract, then media (image / video autoplays when on screen / YouTube on click / text; layouts
  auto · fit · full · pair), process notes + version log, "next" link. No fades on media edges.
- **Content** `public/3d/data/works.json`: `site {title, subtitle}`, `columns [{id, key, zh, en, nebula, files [{id, slug,
  published, title, zh, tag, series, tools, year, status, abstract, notes[], log[], nebula, cover (media id), media [{id,
  type image|video|youtube|text, src, mid, thumb, w, h, caption, layout, (yt, url | kicker, title)}]}]}]`. Numbers X-001…
  follow the order of published files. Uploads live in `public/3d/uploads/`. All 40 entries are still placeholders.
- **Backstage**: `/admin` has a section bar (`photo/admin/sections.js`): **摄影 Photography | 3D 作品**. The 3D tab
  (`admin3d.js`) edits works.json: columns (names, nebula colour, order), albums (fields, publish switch, move between
  columns, order), media (upload images — resized in the browser like photos — videos, YouTube, text; caption, layout,
  cover, order, delete). Logged out on the 3D tab → it opens the login and comes back. **New subpage later** (/art,
  /design): add it to `SECTIONS` + `SPA` in server.py, to the list in sections.js, and write its editor
  (`window.BackstageEditors[key] = { mount(el) }`).
