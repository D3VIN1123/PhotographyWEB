---
name: spatial-album
description: Lay out or redo a photo album of this portfolio as a 时空集 "Spatial Album" — the style first made for 新疆 and then used for Fujisan and Deep in the Alps — a page that becomes a room changing colour chapter by chapter, a textile strip from the place beside each vertical chapter title, framed photographs that hang in the room and turn towards you, and the "air" of each chapter (snow, sand, glints, motes, petals, bokeh, fireflies, stars, leaves) drifting behind the page. Use this whenever the owner says 时空集, "the way you did 新疆", "像新疆那样", "spatial album", or adds a new project and asks for it to be laid out in that style — even if they only name the album.
---

# 时空集 · Spatial Album

**Codename: 时空集** (Spatial Album). The owner recalls it as "时空集" or "the way you did 新疆". It carries the
home page's 时空画廊 (floating room, dust, film-edge type, hover glow) into an album page, and mixes it with the
place's own look. Built examples: 新疆 (`theme: "xinjiang"`), 富士 (`"fuji"`), 阿尔卑斯 (`"alps"`), 彩云之南 (`"dian"`, 扎染 strip,
rain air), 灵隐寺 (`"lingyin"`, lattice-window strip), London (`"london"`, glen check), South Downs (`"downs"`, gansey
knit), 苏州 (`"suzhou"`, 宋锦 brocade; black-and-white photos → ink-and-paper tones with one red seal), Astra (`"astra"`, star chart).

Also follow the general album method in `.claude/skills/album-page-design/SKILL.md` (look at every photo first, honest
captions, verify on desktop + phone). This skill adds what is specific to 时空集.

## What a 时空集 page is

- **A room, not paper.** `body.spatial`: the whole page (html background off) takes the chapter tones; paper sections are
  transparent. 4–6 chapters, each with its own tone, alternating light and dark, ending somewhere emotional (night, dusk).
- **Quiet chapter openings** (`spatialChapterHTML`): mono meta row (Ch. n / N · coords · frame count), a vertical textile
  strip from the place, a small coloured square with the numeral (壹贰叁…), a vertical Song-light title, an English italic
  kicker, two or three sentences that light up word by word, and a faint line drawing in the empty half (`sketchSVG`) of
  something in that chapter's photos. No pinned sections: chapters flow into each other by colour.
- **Hung photographs**: framed photos turn towards you as they reach the middle of the screen (`--p/--a` set in `Xj.scroll`,
  CSS `rotate: y` + `translate: z`) and glow on hover. Full-width photos stay as they are.
- **The air** (`Xj`, one fixed canvas behind the page): each chapter's `ornament` picks its particles; they switch over
  gently when the chapter changes, wrap round the screen, and slide with scroll by depth. Kinds: snow · sand · glint ·
  motes · petals · bokeh · fireflies · stars · leaves · rain · lungta (printed papers) · flagbits (prayer-flag colours) · ripple (light on water) · cloud. Pick what is *in that chapter's photos* (stars only over star photos,
  fireflies on summer dusk, petals under blossom).

## Rules the owner has set (do not break)

- **Never fade, mask, tint or overlap a photograph's edges** (绝对不要渐变边框). Particles live behind the page, not on photos.
- **No per-chapter fly-through.** A pinned 3D flight through the chapter's photos was tried for 新疆 and removed
  ("每一小节的时空画廊可以去掉"). Keep openings quiet.
- System fonts only, no build step, no dependencies; `public/` stays static.

## Before you start: the ledger

Run `python3 photo/scripts/ledger.py` (see "Project ledger" in AGENTS.md). NEW albums get this style; CHANGED albums: ask the
owner whether to blend as always — unless they said "added photo(s)", which means blend into the album's existing
style. Afterwards `python3 photo/scripts/ledger.py --record agent "<what you did>" <album>`.

## Blending added photos ("added photo")

Look at each new photo, put it in the chapter it belongs to (not at the end where the backstage appends it), caption it
in the album's voice, pick a layout that keeps the rhythm (do not break a `pair` + `auto` couple), keep the style.
A photo that ends up as a single framed photo needs a side `note` (中文\nEnglish) or a pair partner — never leave it alone
on one side of the page.

## Adding a new place

1. **Look** at every thumbnail (`public/photo/uploads/<id>_s.jpg`), inventory them, spot duplicate exports (keep one in the
   list, keep the file, tell the owner), group into chapters, find the place's signature textile / pattern.
2. **Code** (`public/photo/js/site.js`):
   - 4–6 tones in `TONES` (`{ bg, hi, lo, ink, ac, pat: 0 }`), prefix them per place (`xj…`, `fj…`, `al…`).
   - `BASE_TONE[theme]` = the first tone.
   - A strip function returning `<svg class="xj-strip …" viewBox="0 0 36 640" preserveAspectRatio="xMidYMin slice">`
     drawn with classes `a` (accent fill), `b` (ink fill), `c` (page colour fill), `ring sa|sb` (accent / ink strokes).
     Existing: `ikatSVG` (艾德莱斯 atlas ikat, stepped feathered diamonds), `seigaihaSVG` (青海波 waves),
     `stitchSVG` (Swiss cross-stitch hearts + edelweiss), `zharanSVG` (Bai tie-dye, fixed indigo via CSS),
     `latticeSVG` (灵隐 window lattice + lotus). A pattern from the photos themselves is fine when the place has no textile. Use `seeded(n)` so it looks the same each visit.
   - An entry in `SPATIAL`: `{ strip: n => mySVG(n), airs: [default air per chapter], sketches: [line drawing per chapter] }`.
   - New line drawings go in `SKETCHES` (200×200, a few single-stroke paths, `[d, 'a']` for the accent stroke; helpers
     `ring`, `flower`, `star`) and their label in `SKETCH_NAMES` in admin.js. Draw what is in the photos; check them all on
     one sheet before shipping.
   - A new air kind only if the place needs one: add it to `XJ_AIR`, its spawn edge, size, colour (`C`), motion, draw.
3. **CSS** (`public/photo/css/spatial.css`): a `body[data-theme="<theme>"]` block with the first tone's vars.
   Cover titles are one plain colour, no gradient (owner, Dec 31 2026).
4. **Backstage** (`photo/admin/admin.js`): theme `<option>` labelled `时空集 · <place>`, the theme in the tone-select list, its
   tones in `TONES`; new air kinds in the chapter Ornament select.
5. **Content**: a Python script (back up `content.json` to `.backups/` first, check the file did not change meanwhile,
   write atomically) that sets `theme`, `place` (big Chinese word), `placeEn`, `coords` (only if sure), `description`
   (中文\nEnglish), and the `photos` order: a chapter text block (`style: "chapter"`, `title`, `kicker`, `caption`,
   `tone`, `ornament` = air) before each group; captions `中文\nEnglish`; layouts: `fill` for the big landscapes, `fit`
   for portraits and quieter frames, `wide` for 2:1 panoramas, a time stack for the same view at two times. The owner's
   own camera / portrait shot goes last, framed, as "the one behind the camera".
6. **Docs**: AGENTS.md (Gotchas → 时空集) and README.md (page-style row).
7. **Verify**: 1440×900 and the mobile preset; no horizontal overflow; console clean; enlarge the strip in an overlay to
   check it; the browser pane runs at ~1 fps when hidden and the loading screen then lingers — judge with DOM checks.

## Words

Describe only what is in the photos; never invent the owner's experiences. Name places only when certain (the
Matterhorn, Mount Fuji); otherwise describe ("a village in the gorge"). Quote inscriptions you can read (「不动明王」).
List for the owner every name or fact to double-check, and any duplicate you dropped.
