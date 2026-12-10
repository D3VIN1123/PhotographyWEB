---
name: album-page-design
description: Design or redesign a photo album ("project") page of this photography portfolio as a refined, literary editorial piece that captures the place — a page style (theme), chapter openings, a colour journey, line drawings and patterns, light/motion effects, typography and bilingual (Chinese + English) captions and verses, built from the site's own modules and verified on desktop and phone. Use this whenever the owner asks to make an album page "精致 / 文艺 / 有氛围 / 体现当地风情 / 按你的感觉 / 重新做这一集", adds photos to an album and wants them woven in "按之前的风格", asks for a new page style for a place or city, asks for 简笔画 / 图案 / 特效 / 动效 / 配文 on a project page, or wants another album to look like 彩云之南, Paris, 徽州 or 皇城根 — even if they don't say "design" or "theme".
---

# Album page design

The owner is a photographer. Each album should feel like a small, well-made book about one place: it reads in
chapters, the page itself changes colour as the story moves, and every decoration is something you could find
*in that place* (a Paris street sign, a palace plaque, a red seal, a tie-dye medallion). "要有扎实的感觉，不要显得廉价"
is the bar: texture, real craft detail and restraint, never flat clip-art.

Read `references/toolkit.md` before building (what already exists in `site.js` / the CSS and how to add to it) and
`references/themes.md` for the four finished pages this method produced — use them as a standard to meet, not
as templates to copy.

## 1. Look before you design

Open every photo's thumbnail (`public/photo/uploads/<id>_s.jpg`) and write a one-line inventory per photo: what it is,
where (only if you can actually tell), light / time of day, orientation, and whether it is a hero shot.
- Spot duplicates (same frame, different export) — keep one in the list, keep the file, tell the owner.
- Group photos into 4–9 chapters by place or by time (day → dusk → night is a strong spine).
- Note the place's signature objects, materials and colours *as they appear in these photos* — they become
  the ornaments, palette and drawings. Videos go where the story peaks, and they autoplay muted on view.

## 2. Decide the design (say it in a few lines before building)

- **Signature chapter opening**: one object that says the place, in CSS/SVG. Examples that worked: blue enamel
  street sign (Paris), blue-and-gold vertical plaque between key-fret bands (Beijing), red seal + brush-written
  vertical title over ink-wash hills (Huizhou), vertical Song title + numeral + drifting coloured clouds (Yunnan).
- **Colour journey**: 3–7 tones (page colour + ink + accent) given to chapter blocks, so the whole page re-dyes as
  each chapter scrolls in. Alternate light and dark for rhythm; let the last chapter land somewhere emotional
  (night, dusk). Pick colours from the photos and the place's materials (limestone, zinc, palace red, rice paper).
- **Texture**: a faint noise/grain plus soft uneven light on every paper section; optionally a material motif
  (stone courses, tie-dye dots, brick). Flat colour reads cheap.
- **Typography**: system fonts only (no web-font download). One display face with character (Didot, Kaiti,
  Xingkai, Songti, Iowan), one quiet text face. Big vertical titles for Chinese places.
- **Line drawings (简笔画)**: one scene per few chapters (a façade, a bridge, a procession) and small doodles above
  verses. Drawn in with stroke-dash animation; accent colour for the "gold" details; fill buildings so lines
  behind don't show through.
- **One hero effect per chapter, tied to the photo**: fireworks only over firework photos, sparkle only on lit
  structures, mist only on misty photos, sunrise only on a dawn photo. Effects that ignore the photo feel cheap.

## 3. Write the words

Captions are two lines: Chinese first, then English (`中文\nEnglish`). Chapter text: two or three sentences,
Chinese then English. Verses between sections: one line, centred.
- Describe what is in the photo, with a little poetry ("江水撞上岩壁的声音，大得盖过了心跳"). Never invent the
  owner's experiences ("we waited three days", "my last night").
- Name places only when the photo makes them certain; otherwise describe ("a lone Gothic tower among the
  rooftops"). Use facts only when sure (Pont Neuf is the oldest bridge in Paris; 7.8 km central axis). Quote
  public inscriptions you can read in the photos (a door couplet) — they make the best verses.
- Tell the owner which names / facts to double-check.
- The owner's own portrait (if any) goes last, framed, captioned as "the one behind the camera".

## 4. Build

- **Back up first**: copy `public/photo/data/content.json` (and any code you touch) into `.backups/` with a clear name.
- **Content**: write a small Python script that reads content.json, changes only the target project's `photos`
  (+ theme / description / subtitle), checks every photo is used exactly once, and writes atomically. Check the
  file wasn't changed by someone else in between. If the owner has the backstage open, tell them to reload
  (the server refuses stale saves with a conflict message).
- **Code**: reuse existing pieces (see toolkit). A new place usually needs: a page-style CSS file, a chapter
  template function, a few tones + `BASE_TONE`, maybe a scene / doodle / effect, and the backstage options.
  Update `AGENTS.md` (schema) and `README.md` (owner-facing, Chinese) in the same pass.
- When a shell heredoc contains `$$(` or backticks, write the patch to a scratch `.py` file and run that.

## 5. Keep it fast (the owner notices stutter)

- Animate only `transform` and `opacity`. Never animate things under a live, full-screen SVG filter: bake
  heavy SVG (blurs, many shapes) into an `<img>` data URL once, then fade/scale that image.
- Canvas / JS effects run only while visible (IntersectionObserver); CSS loops are paused until `.in`.
- Pages show the 2560px AVIF display copy (`mid`); the 5120px original loads only in zoom.
- In the scroll loop, read all rects first, then write (`rect()` cache).

## 6. Verify — desktop and phone

- Browser pane at 1440×900, then the mobile preset (375×812). Run a check for elements wider than the screen
  (horizontal overflow). Everything side-by-side must stack on phones; nothing may overlap text.
- The pane throttles to ~1 fps when hidden: wait several seconds before screenshots, show the pane, and never
  trust frame timings from it — measure with DOM state (classes, computed vars, rects) instead.
- Console must be clean. Then tell the owner: the concept, what each chapter does, which facts/names to check,
  what you couldn't test (real trackpad feel, Safari, real phones), and that nothing is published until they
  commit + push.
