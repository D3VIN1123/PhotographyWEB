# Toolkit — what already exists (public/photo/js/site.js, public/photo/css/*.css, photo/admin/admin.js)

## Contents
1. Page styles (themes) and tones
2. Modules and layouts
3. Chapter openings and ornaments
4. Line drawings: scenes and doodles
5. Photo effects (fx)
6. Adding a new page style — checklist
7. Patterns worth reusing

## 1. Page styles and tones
`project.theme` → `body[data-theme]`, one CSS file each: `indigo` (site.css section), `paris.css`, `huizhou.css`,
`beijing.css` (`yunnan.css` belongs to a separate journal layout). `mobile.css` loads last and overrides all.

Tones (`TONES` in site.js): `{ bg, hi, lo, ink, ac, pat }` → CSS vars `--cloth --cloth-hi --cloth-lo --pink
--pink-2 --pink-3 --accent --pat` on `<body>`. A text block with `tone` re-dyes the page as it scrolls in
(`applyTones`, blended, rewinds). `BASE_TONE[theme]` = colour before the first toned block. Paper sections use
`background-color: var(--cloth)` + noise + two radial gradients of `--cloth-hi/lo`. Dark tones keep the nav ink
light automatically (`toneDark`). Existing: indigo dye jade maroon dusk night · stone zinc lilac vitrail gilt
seine · whitewall misty lanternnight · hutong palace apricot.

## 2. Modules and layouts
Photo `layout`: auto · fill (full-bleed panel) · fit (framed on paper) · wide (whole photo at screen width) ·
pair (side by side with the next; two landscapes become a pinned size-swap). Stack = time cross-fade, or
`scroll` = handscroll. Video / YouTube autoplay muted when on screen. Text blocks: plain (centred verse) or
`style: chapter`. Captions: `中文\nEnglish`.

## 3. Chapter openings
`chapterHTML` dispatches on `pageTheme`: default/indigo (vertical title + numeral + clouds; ornaments contour /
flags / shibori), `parisChapterHTML` (street sign; roofs / rose / scenes), `huizhouChapterHTML` (ink hills, red
seal, brush title; scenes), `beijingChapterHTML` (plaque, key-fret bands; studs / scenes). Chapter text uses
`.words` → lights up word by word. Reveal classes: `.reveal` → `.in` via IntersectionObserver.

## 4. Line drawings
`SCENES` (1000×300, along a chapter's foot): opera, seine, versailles, huiwalls, fishdance, eaves (palace hall).
Each returns `[[pathData, class]]`; classes: `tower` (faint, distant), `gold` (accent), `occ` (filled silhouette
that hides lines behind). `DOODLES` (200×200, above a verse via text-block `ornament`): metro cafe lamp
chandelier eiffel fish lantern cloud. Pages that draw them: `DRAW_THEMES`. Paths use `pathLength="1"` and draw
in with `stroke-dashoffset` when the chapter/doodle gets `.in`.

## 5. Photo effects (`fx`, full-screen panels)
mist (drifting fog), dawn (pinned; scroll raises the sun), sparkle (twinkles, only on bright pixels of the
thumbnail), embers (sparks rising, CSS), fireworks (canvas bursts while visible + embers).

## 6. New page style — checklist
1. `public/photo/css/<theme>.css`: vars (`--cloth…`, fonts), `.paper` texture, cover/preface/verse typography,
   chapter classes, `@media (max-width: 760px)` and reduced-motion rules. Link it in `index.html` before `mobile.css`.
2. site.js: tones in `TONES` (Object.assign), `BASE_TONE[theme]`, chapter template + dispatch line, add theme to
   `DRAW_THEMES` if it uses drawings, any new SCENES / DOODLES / fx (+ `fxIn`, setup in `setupView`).
3. admin.js: theme `<option>`, tones list, ornament / doodle / fx options, any label hints.
4. Content script for the album. 5. AGENTS.md + README.md. 6. Verify desktop + mobile.

## 7. Patterns worth reusing
- Craft details sell quality: lead lines between stained-glass panes, an enamel sheen crossing a sign once,
  a seal that "stamps" in, gold-gradient text on a plaque, a glint sweep, studs popping in a diagonal wave.
- Seeded randomness (`seeded(n)`) so drawings look the same on every visit.
- Measure the text boxes and keep ornaments out of them (see `drawShibori`'s `clear()`), or lay them out in
  separate columns.
- Vertical text in a grid column inflates the column — use flex or `width: max-content`.
