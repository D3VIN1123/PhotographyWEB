# Session log — where we left off

Shared memory between Claude sessions on different computers (Mac + Windows). Newest entry on top.
Each entry: date · computer · what changed on the site · what the owner decided or rejected · what is still open.
Keep entries short (a few lines). Durable rules go in AGENTS.md, not here.

## 2026-12-31 · Mac — photo: large pictures published as AVIF, site back under 1 GB
- The deploy had grown to 1.84 GB (GitHub Pages allows 1 GB). Owner: use WebP or whatever format is best → measured JPEG, WebP and AVIF on nine photographs, chose AVIF 75. New `<id>_l.avif` beside each original (320, 529 MB); the deploy
  publishes these in place of the JPEGs, about 690 MB in all. Originals untouched. See AGENTS.md, "Large copies for the magnifier". Backup: `.backups/before-avif-large-20261231/`.
- After uploading on Windows: run `python3 photo/scripts/make_display.py --large` on the Mac (Windows has no `sips`).

## 2026-12-31 · Mac · photo: 西行, the fifth book of 流光记
- Owner: finished adding photographs; lay the book out; the photographs with people = a chapter named **六月会** (ritual in 青海·黄南); don't forget line drawings and particles.
- Done: ten chapters, 78 of 79 photographs, captions, own strip, ten new line drawings, two new airs (papers in 六月会, flag colours in 风马). 六月会 holds the 17 photographs of the ritual; the camel riders (沙上) and the person in blue (望远) are elsewhere.
  Left out of the list: 26123199c9ae26bb, almost the same eaves at night as the one kept (file still on disk).
- Checked in headless Chrome: whole page at 1440 and 390, both languages, home (projector), menu, 60 fps, no console errors. Not in Safari, on a real phone, or logged in to the backstage.
- For the owner to confirm: places left blank (lake, desert stupas, camels, red canyon, blossom valley, wheat field, prayer-flag hill); two dates of 六月会 come from the files (2024-07-27).
- Second round: the owner reordered the book, chose the prayer-flag hill as the cover and added three apricot-blossom photographs (from 新疆), which now form a 屏风 at the start of 入山. Design adjusted to the new order: petals and a rose accent in 入山,
  blossom branch over the horse, side notes for three photographs that had come to stand alone, warm dark page after the drums stop, stronger sand, new airs for lake and clouds. Backup: .backups/before-xixing-2-20261231/.
- Third round, owner: 流光记 · 其一 … over the title in the projection room, and ideas to show the six as one set → three drafts at /photo?set=a|b|c, not decided. All albums: photographs side by side lie flat, a 屏风 rests on its last photograph,
  three times the space between full-screen photographs, and these fly closer whole instead of opening a crop. The golden peak: light to play with, HDR where the screen can. Not seen on a real HDR screen by the agent. Backup: .backups/before-pj-set-20261231/.
- The three drafts for 流光记 as a set were rejected and taken out (Mac: .backups/pj-set-drafts-abc-20261231/): instead 流光记 · 其几 is large and vibrant orange.
- Projection room: every album's picture in one shape, 3:2 on wide screens (4:3 was tried first), 5:4 on upright ones (owner: "crop them by minimum loss"). Read as the pictures of the album list, not the photographs inside the albums.
- Fourth round, owner: the 屏风 had broken edges → first made a solid turning from face to face, which the owner rejected (Mac: .backups/screen-prism-rejected-20261231/); then the zigzag fold too: the row now only slides, photographs flat and whole, no other motion. No gradients on any title. Backup: .backups/before-screen-prism-20261231/.
- Open: photographs that now hang both in 西行 and in 山水 / 楼台 / 朝暮 / 拾遗. Nothing pushed yet. Backup: .backups/before-xixing-20261231/.

## 2026-12-31 · Mac · photo: folding screen speaks instead of measuring
- Owner: the progress bar under the 屏风 out, words that change gradually with the photographs in its place. Done in all albums; captions under the single panels went into that line (phones keep them).
- Checked in the built-in browser: all 17 albums at 1440 × 900, 流光记 also at 640 high, 820 and 390 wide, both languages, contrast ≥ 4.5. Not in Safari.
- Deploy of 8c6ee79 failed on GitHub's side (its Actions incident; "no artifact found"); the live site was still a41b260. Backup: .backups/before-screen-words-20261231/.
- The 17 photographs the owner added to 流光记 and 北京 have captions now (written from what can be seen). Place only on the one with a street sign (Rose Street WC2, Covent Garden); the other places and all dates are for the owner to give.
- Open: the owner's new photographs stand at the end of their chapters, as the backstage adds them: snow mountains and lakes in 草木 (would suit 照雪 / 江行), two sunlit ridges in 繁星 (斜阳), the snowy roofs in 北京 · 夜 (雪). Order not touched.

## 2026-12-30 · Mac · photo: 流光记, four books and loose leaves in place of 千字文
- Owner decided: series **流光记** (name borrowed from a song by 银临), four books **山水 · 楼台 · 市井 · 朝暮** and **拾遗** as an appendix. City views go into 楼台, chapter **登楼**. Wants a 古风, poetic tone, nothing literal, nothing fixed too tightly.
  Then: build them, in front of the place albums; keep the place albums; delete the twelve 千字文 albums.
- Final naming: 其一 山水 Mountains & Water (照雪 · 江行 · 潮信 · 草木) · 其二 楼台 Halls & Towers (登楼 · 飞檐 · 听影) · 其三 市井 Streets & People (长街 · 灯会 · 末班车) · 其四 朝暮 Dawn & Dusk (初晓 · 斜阳 · 晚来 · 借宿) · 附 拾遗 Gleanings.
  草木, 灯会 and 斜阳 were added while laying out; 江行 stands before 潮信 so that the snow runs down to the sea. Chapter and English names are proposals.
- Done: 200 of the 247 photographs, clips and stacks laid out; contents page, bookmark, one-line pages; old 千字文 addresses forwarded. Place and time of 238 of the 247 kept in photo/docs/photo-places.json (the other nine are not known or not worked out).
  Backup on the Mac: .backups/before-liuguangji-20261230/.
- Checked in headless Chrome: all five from top to bottom at 1440, first pages at 820 and 390, both languages, home (table, projector, the other three landings), menu, links, forwards, page builder. Not in Safari, on a real phone, on Windows, or logged in to the backstage.
- Planned (owner, Dec 31): a fifth book **西行** for photographs from western Sichuan and Tibet (川藏), before 拾遗; not built, the photographs are not uploaded yet. The owner is choosing photographs in the backstage in the meantime.
- Open: the owner's look at selection, chapter names and texts. Ideas not used: new names for the place albums (旧雪 北京, 鱼龙夜 徽州, 杏花西 新疆, 浮金 巴黎). The rule "at most a fifth shared with the place albums" cannot hold
  until new photographs arrive: for now every photograph in a book also hangs in its place album, with the same caption.

## 2026-12-30 · Mac · photo: one photograph, one file (photo library in the backstage); Yunnan album deleted
- Owner: delete the hidden Yunnan album; let albums share one source file, as in Unreal's content browser, ready for the new albums, whose name is **流光记** (it takes the place of 千字文; poetic names, thick albums like
  moving photo books, many photographs still to come, so nothing about their number or names is fixed).
- Done: photo library, duplicate check on upload, "also in" on every card, safe deletion. Yunnan's 150 files (270 MB) moved to .backups on the Mac; 20 of its photographs were in no other album.
- Checked on a throwaway copy with headless Chrome: pick, search, upload the same file / a second export / a new one, delete an entry, a photograph, an album. Not in Safari.
- 千字文 not deleted: it shares every file with the place albums (0 MB to gain) and holds the place and time of the photographs, which 流光记 needs.
- Open: published size is about 1.4 GB (Pages allows 1): the 5120 px originals at 4096 px / quality 75 would bring it to about 0.7; the owner has not decided. The deploy of a41b260 waited 2 h 45 min for a GitHub runner, then ran in 3 minutes (live 19:55 UTC); nothing was wrong on our side.

## 2026-12-30 · Mac · photo: 放映室, light table and projector as the landing and album list
- Owner: wants an interactive landing with film or slides, album covers thrown by an old projector: blurred while scrolling, solid on Enter, then into the album. Free hand otherwise.
- Built: 35 mm projector in a dark room (own WebGL2, no libraries), one frame per album, beam in the photograph's colours, focus pull, camera into the wall, ends exactly on
  the album's cover. Optional projector sound (off). 胶片集 and 时空集 unchanged, reachable with the switch. The album list under the landing is left out in this version.
- Checked in headless Chrome: desktop, tablet, phone (both ways up), touch, keys, Back, reduced motion, no WebGL, lost graphics. Not on a real phone, not in Safari.
- Owner, same day: the projector is good for choosing albums but not strong enough as the first thing a jobhunter's reader, teacher or visitor sees; wants more photographs at first glance, same technical feeling.
  Built: the light table in front of it (66 photographs, loupe, close look; its last lit frame becomes the projector's picture). Also the comparison the owner asked for: Soft / Finds focus / Clear.
- Owner chose **always clear** for the projector; switch and blur are out. Light table reworked at the owner's request: strips slide along their axis for a few scrolls, then the projector; title "Dewen Tao Photography";
  charging scroll on the projector (one swipe = one album); small copies for the table (photo/scripts/make_table.py), 14.4 → 4.1 MB before the page opens.
- Second round from the owner: no brown strip between projected pictures, shorter swipe (mouse stays at two notches), no flicker from table to projector, the table's film turns from negative to positive on loading,
  contact email set in site settings and shown under the name in About.
- Third round from the owner: publish it on main, no branch; keep only 时空集, 胶片集, 明月 and the new landing; the projector is the album list everywhere.
  Done: 放映室 is the default, the projector (24 albums, 千字文 and places kept apart) also lies under the other three; type and both languages as on the rest of the site; fingers pass one or two albums per fling.
  Taken out: 镜湖, 涟漪, 万重山, 扇面, 一日, 万象, the twelve animated album scenes (git a879ce0; Mac: .backups/landings-and-album-scenes-20261230/).
  Published together with the other Dec 29–30 work below, which until now was only on the Mac.
- Checked in headless Chrome: all four landings and the way into the list, album and back, About, language switch, wheel, trackpad-like swipes, finger flings, keys; 1440, 1366 × 680, 768 × 1024, phone both ways; reduced motion,
  no WebGL; 60 frames a second at 2880 × 1720. Not in Safari, on a real phone, or on Windows.
- Owner: the loupe must cover the whole film strips and not go out on a border. Done; its caption is no longer cut off (two lines, one on low screens).
- Owner: the turn from negative to positive 25 % faster: 2.3 → 1.84 s (`DEV` in light-table.js); the camera's way back is unchanged.
- Open: the owner's look at the live site; the selection on the table; the name 放映室; the footer still says "© Studio Name".

## 2026-12-30 · Mac · photo: strip and Song titles back, gold 日照金山 lettering out
- Owner: copybook squares and Kaiti look like a school book; bring back the pattern strip everywhere; take the 日照金山 lettering away; too many idioms, no poetry; 千字文 as a grouping is so-so.
  Wants a new grouping proposed first, combining content with the best place albums; build only after the owner agrees.
- Done: all content albums open with the lattice strip and the light Song title; sunrise photographs have an ordinary small caption (also in 彩云之南).
- Checked in headless Chrome: 1440 and 390, both languages, three albums plus 彩云之南.
- Open: owner answers the proposal (places kept whole + seven albums in plain words). 千字文 titles and texts stay as they are until then.

## 2026-12-29 · Mac · photo: 千字文, twelve albums by content above the albums by place
- Owner: albums by place feel too narrow; organise all photographs by content as a named set (春花秋月 / 天地万象), layout to match, so that each photograph's place and time become useful. Think first.
  Don't delete the old albums; order: landing, new, old, bio.
- Done: 天地玄黄 宇宙洪荒 日月盈昃 = twelve albums, 230 of 251 photographs, own colours, chapters, texts, home scenes; place + time on every photograph (click = the same photograph in its place album);
  day line at the end of each album; the set stands in the Albums menu too. Backstage: fields 地点 / 时间 / 合集, page styles, colours; files used by two albums are no longer deleted with one of them.
- Checked in headless Chrome: 1440, 768 × 1024, 1180 × 820, phone 390; both languages, all twelve pages, back button, place links, reduced motion, page builder; 60 frames a second. Backstage tried logged in on a
  copy (form, save, delete). Not on a real phone, in Safari or on Windows.
- Open: owner looks at it, confirms inferred dates (Paris without date = 2026 autumn, 呈坎 = 2026.07, some Alps / Xinjiang photographs = month only, film and 苏州 without date); whether the place albums go later.
  Ledger still shows six place albums as changed: the owner's own earlier edits, not touched here.

## 2026-12-29 · Mac · photo: covers stand beside the scene's subject, new fish for 徽州
- Owner: likes all twelve backgrounds except the 徽州 fish (too cartoonish, above all head and eye); photographs must not cover the main part of a background (新疆's sun, Fuji), size may change.
- Done: photograph and words now share one side, the sun / peak / rose window / bridge … has the other; on phones the subject is above, the photograph under it, the words at the foot. Covers a little smaller.
  The fish is redrawn as a silk lantern in the manner of a gongbi carp; it hovers beside the photograph, tail and fin sway (it no longer swims across).
- Checked in headless Chrome: all twelve on 1440, 820 × 1180, 390 and landscape phone; some on 2560, 1100, 360; both languages, resizing, back button, reduced motion; median 60 frames a second, slowest
  frame 0.1 s. Not on a real phone, in Safari or on Windows.
- Open: owner looks at it; landing still to be picked (default 胶片集).

## 2026-12-29 · Mac · photo: a scene behind every album on the home page, language order, About link
- Owner: put the landing aside for now. Album list: a full-screen animated background per album made from its place, cover in front with a wide blurred rim (the one exception to "no fades"), colours flowing
  from album to album. Match the visitor's system language by swapping which language is large. Link to the bio in the Albums menu.
- Done: twelve scenes (`js/home-scenes.js`), soft rim, 中 / EN switch (automatic until used, then remembered), English chapter titles lie flat, About row in the menu and `/photo#about`,
  two optional name fields per album in the backstage. Details in AGENTS.md.
- Checked in headless Chrome: 2560, 1440, tablet, phones 390 and 360, landscape phone, reduced motion, back button, page builder; median 60 frames a second, two frames of 0.1 s in a fast run through all albums.
  Not on a real phone, in Safari or on Windows; the new backstage fields not tried logged in.
- Open: owner looks at the scenes; landing still to be picked (default 胶片集).

## 2026-12-29 · Mac · photo: 万重山 stays, new sun, two more pictures made of photographs
- Owner: likes 万重山, keep it; its sun was plain; make one or two more in this spirit, free hand with effects, layout and mouse.
- 万重山: the sun is now made of the sunsets, lamps and gilded halls in the archive, and turns slowly. A second version (upright slips) is at `?hero=hills&sun=strips`.
- New: 明月 (a sea of blue photographs, a moon of pale ones) and 扇面 (a folding fan per album, page in the album's colour). 一日 and 万象 are out of the switch, still there by address.
- Found and fixed: 7 square film scans in South Downs lay on their side on the album page (also on the live site until the next push). Display copies remade from the originals, converter fixed in
  server.py and make_display.py; all 301 display copies compared with their thumbnails. Old copies in `.backups/before-upright-20261229/`.
- Checked in headless Chrome: desktop, phone, tablet, landscape, reduced motion, switching, lost graphics; 60 frames a second. Not on a real phone, in Safari or on Windows.
- Open: owner picks the landing (default still 胶片集). server.py's fix works after the next start of the backstage.

## 2026-12-29 · Mac · photo: three new landings that show every photograph
- Owner: 镜湖 and 涟漪 are nice for single images; the versions with many photographs on them (built the same day) were rejected and taken out. Asked for something from scratch for viewing many.
- New, all on trial in the switch: 万重山 (photographs as slips forming mountain ridges), 一日 (all of them sorted by light, dawn to night), 万象 (a wall that swells where you point).
  Each has its own upright version for phones. Details in AGENTS.md. Default is still 胶片集.
- New file made by the backstage: a contact sheet of all published photographs (content.json "sheet").
- Checked in headless Chrome: desktop, 2560 wide, tablet, phone both ways, drag, tap, click, switching, reduced motion, lost graphics. Not on a real phone, in Safari or on Windows;
  the backstage's own rebuild of the sheet has not been tried logged in.
- Open: owner picks the landing. The footer placeholders are still there.

## 2026-12-29 · Mac · photo: new English type, two water landings (trial), Instagram pictures
- Owner: remaster the English fonts; design a more engaging hero landing with motion to play with; a 16:9 Instagram picture announcing the photography site (not 3d yet).
- Type: Italiana (names) + Instrument Sans (text, labels in sentence case) + DM Mono (film edge only), now served by the site itself. Cormorant was only installed on
  the Mac, so visitors had been seeing a fallback.
- Landing: 镜湖 (covers on a still lake) and 涟漪 (a drop opens the next place) added to the switch for comparison; default unchanged. Details in AGENTS.md.
- Pictures in photo/promo/: peak, twelve albums, paper (16:9, 4K) and the peak upright (9:16).
- Fixed: the Albums menu was light on light when opened from a dark album.
- Checked in headless Chrome: desktop, phone and tablet size, drag, swipe, keys, lost graphics, reduced motion, /3d. Not on a real phone, not in Safari, not on Windows.
- Open: owner picks the landing and the picture. Footer still says "© Studio Name" and hello@example.com (backstage → site): fix before announcing.

## 2026-12-25 · Mac · 3d: new start page, new loading page
- Owner: the glass title "feels a bit extra and weird on the website"; wants a start page in the site's own style and a loading page in the new glass and code.
- Start page = the hall itself from further off, OTHER WORLDS in flat type on the hall's grid, columns + ENTER ARCHIVE on the rail; entering is one camera move.
  Loading page = glass bars climbing over the code wall with the real progress, then lifting off the start page.
- The glass title is out of the site (js/glass.js, its outlines and the Mac script). Backup (Mac): .backups/glass-title-start-20261225/.
- Checked: 8 screen sizes, keys / mouse / wheel, album addresses, older hall, no graphics, reduced motion, Safari's engine, deploy build. Not on a real phone.
- Owner: "push everything and publish the site": all of the Dec 25 work (3d and photo) goes to main together.
- Owner: one branch from now on. claude/3d-glass-hero is fully in main; only main gets pushed.

## 2026-12-25 · Mac · photo: 胶片集 passage into the albums
- Owner: the nearest strip should grow to the full screen as it turns, then slide off left to right, as a transition into
  the album list. Built that way; it plays itself (≈3 s) and lands on the first album.
- Owner: first version "不够丝滑". No frames were dropped; the movement itself stopped and jumped (speed jump at the hand-over,
  half a second of standstill at full screen). Now one continuous curve from the first scroll step to the list.
- Phones: the nearest strip's photographs are now the right way up. Checked at desktop and phone size in the app's browser;
  not yet on a real phone.

## 2026-12-25 · Mac · 3d: glass interface merged into the main folder
- Owner: the main folder still had the old /3d; merge the glass UI into it so the other chat can work there, with screenshots of the old /3d kept first.
- Local `main` now holds everything from claude/3d-glass-hero. Work on /3d from the main folder, not from the branch's worktree. Not pushed: the interface of Dec 25 is not on dewentao.com yet.
- The section switch below was moved onto the new header (hall + index).
- Backup of the old /3d (Mac): .backups/old-3d-site-20261225/ (screenshots, code, and the main folder's uncommitted changes from before the merge).

## 2026-12-25 · Mac · photo + 3d: film exit, 胶片集 default, section switch
- Owner: at the end of 胶片集 the nearest strip turns clockwise until level and keeps speeding up into the albums; 胶片集 is
  now the default landing (a visitor who picked 时空集 keeps it).
- Owner: `[ Photography | 3D ]` switch by the name on /photo and /3d, until a root page is made (public/shared/).
- Checked at desktop and phone size (emulated), both directions, light pages, deploy build. Not on a real phone; frame
  rate not watched live (window hidden), drawing measured at ≈1 ms a frame.

## 2026-12-25 · Mac · photo: 胶片集 — seal stays cinnabar
- Owner compared the card's seal in cinnabar and film orange (#e8731a) and chose **cinnabar** (#b8321f, `--seal` on `.fc`).
  Trial switch removed. Card checked at phone size too (emulated); not on a real phone.

## 2026-12-25 · Mac · 3d: one interface, faster, bars of one width (for review)
- Owner: optimise performance, unify the whole /3d look; the passage's bars should have heads as wide as their bodies, and the ASCII code wall should come back, blended with the bars.
- Passage: bars are one width from head to foot; ember code outside the glass, the file's colour and the album cover inside it. Also fixed: one pure white frame just before the glass lets go.
- Look: loading, title, hall, index and album pages share one frame, one label style, two accents (ember + the file's colour). New loading screen (wall of code), index as a full page
  (now also works on top of an album), album page rebuilt on the hall's grid. Rules: top of archive.css and "One interface" in AGENTS.md.
- Speed: see AGENTS.md for numbers. The older hall's script is fetched only when needed; its pointer control after a graphics loss works again.
- Checked in headless Chrome at 10+ sizes, skipping, back button, lost graphics, missing pictures, reduced motion, older hall. Not on a real phone or iPad, not on Windows.
- Backup (Mac): .backups/before-3d-unify-20261225/. Open: the owner's look at it; works' texts are placeholders.

## 2026-12-23 · Mac · 3d: hall on tablets held upright (for review)
- The owner committed the shorter ending and merged claude/3d-glass-hero into main (PR 1): glass title, crystal hall and passage are live on dewentao.com/3d.
- Seen on the live site: on a tablet held upright the glass drive covered the first letters of the info. Owner: "Fix the overlap".
- The drive is now also limited by the width of its own columns (`stageFit`); 1024 × 768, 1440 × 900 and wider are unchanged. On 761–819 px wide screens the
  OPEN FILE button, file number, hint, clock and arrows also stay inside the margin and apart.
- Checked at 20 sizes in headless Chrome, incl. live resizing, skipping, and the passage at 820 × 1180. Not on a real iPad. Still open: the works' texts are placeholders.

## 2026-12-23 · Mac · 3d: shorter glass ending (for review)
- Owner on the passage: great, but the glass outro is "a bit long and extra", make it shorter and compact.
- The two steps (line runs down, then rods climb out) are now one move up: the code burns into the page with the glass lifting off right behind. 1.9 s → 0.85 s,
  whole passage 3.9 s → 2.8 s; everything before it is unchanged. The "click or press any key to skip" line fades when the ending starts.
- Checked again: skipping, back button, resize, lost graphics, reduced motion, missing pictures, phone / sideways / ultrawide, no late frames in Chrome, Safari's engine.

## 2026-12-23 · Mac · 3d: glass passage from the dock to the album (for review)
- Owner on the crystal hall and the new title: "NICE HIT". Then: do the drive → album transition in the same glass and code style.
- New js/passage.js: rods of glass climb out of the dock, lock into a wall of code with the loading number, the code turns into the album page, the rods lift
  away. Same move as the flat trails, which stay as the fallback. Details in AGENTS.md.
- Checked: skipping at four moments, back button, resize mid-way, lost graphics, reduced motion, missing pictures, other columns, preview tiles; no late frames in
  Chrome on the Mac; Safari's engine draws the same. Not on a real phone, not on Windows. Committed and pushed on branch claude/3d-glass-hero; not live until it is merged into main.
- The film's working files (film/) had landed in this repo's folder: moved to ~/Movies/DO ANYTHING YOU WANT (Mac), never committed.
- Backup (Mac): .backups/crystal-hall-flat-trails-20261223/, besides the two below. Remind the owner they may delete them.

## 2026-12-23 · Mac · 3d: OTHER WORLDS + the hall in crystal (for review)
- Owner: "nice transition", but their name as the big title is questionable; does the old disk hall match? Free hand ("ANYTHING").
- Title now OTHER WORLDS (compared with HELLO, WORLD · WORLDS · NEW WORLDS · DEEP WORK), name small under it; clearer glass faces.
- Hall rebuilt in the title's glass: js/crystal.js + js/optics.js (shared with glass.js). The owner's drive cast in crystal, screens unmoved, code floor,
  glass dock. The older hall stays as the fallback and at /3d?hall=drives. Details in AGENTS.md.
- Also: sideways-phone layout no longer overlaps; title no longer gives up in a background tab; server.py accepts more connections at once.
- Checked in headless Chrome (entries, exits, fallbacks, phone sizes, graphics crash, video cover, 60 fps on the Mac) and in Safari's engine
  (title + a still of the hall). Not on a real phone, not on Windows.
- Backups (Mac): .backups/glass-title-dewen-tao-20261223/ and .backups/before-glass-hero-20261223/. Remind the owner they may delete them.
- Open: owner's verdict on the word and the hall; real works instead of placeholders.

## 2026-12-23 · Mac · 3d: glass title in front of the hall (for review)
- Owner: loved the glass title shot of the film, wanted that effect on /3d, joined smoothly, free hand with the old parts.
- /3d opens on DEWEN TAO in real-time glass, then flies through the O into the hall; the header name flies back out. New js/glass.js,
  data/glass-title.json, 3d/scripts/glass_outline.swift; loader exit, camera glide and page modes changed to fit. Details in AGENTS.md.
- Built on branch claude/3d-glass-hero, on top of the Dec 13 hall (two columns, loader), which was never published: publishing this
  publishes that too.
- Checked in headless Chrome: desktop, phone size, small and wide windows, reduced motion, no-WebGL, album and drive addresses; 60 fps on
  the Mac. Stills only in Safari's engine. Not on a real phone, not on Windows.
- Backup of both earlier versions: .backups/before-glass-hero-20261223/ (Mac). Owner may delete it once happy; remind them.
- Open: owner's verdict; all works are still placeholders.

## 2026-12-22 · Mac · photo: 胶片集 — smooth leak → projection on hover
- Tested the page (hover, prints, scroll to the albums): works, no errors.
- Owner: the change from the light leak to the blurred photo felt laggy. Cause: a ~130 ms GPU stall when the blurred
  plate was handed to WebGL, plus a slow-starting fade. Now CPU plates + shader cross-fade + a spring for the fade;
  worst frame 33 ms (was 117–140). Backup .backups/before-smooth-projection/. Not on a real phone; not committed.
- Owner: the strip snapping still on hover felt dumb → it now winds down to 15 % over ≈0.5 s instead of stopping, scroll
  keeps full push, camera keeps drifting (softer) instead of freezing and jumping. Owner chose this over "never slow down".
- Owner: the card needs a 山水画 seal → cinnabar seal right of the caption: 时空集 albums show a tall piece of their own
  textile strip (owner pointed at the 灵隐 strip: "这种"), Paris/北京/徽州 their name carved. Square crops tried first: too cut.

## 2026-12-21 · Mac · photo: 胶片集 — light leak + memory projection
- Owner chose the five-strip depth-of-field demo, dark only. Removed the light table and its preference from Film and loader.
- Hover or first tap projects the selected image behind the strips. Leaving restores the leak. Room stays the default.
- Checked with Chrome and touch emulation. Physical phone still untested.

## 2026-12-21 · Mac · photo: 胶片集 — darkroom pass (for review)
- Owner gave a free hand: "按你认为最优解，完事我验收，做好被打回的准备".
- No aurora, no colour cycling: FS_ROOM = warm ink #16130f + one fixed soft amber lamp (upper left) + grain/vignette;
  light = warm-white light table #f2f0eb. HALLS + loader.js updated; the switch is now 暗房 | 灯箱.
- 3 strips only: the hero diagonal, a right upright, one thin far line (dim via uDim, top print only); NEAR 2.
  Edge print quieter: bottom line dimmer, DWT 400 every 4th frame. Controls in a hairline box, orange active
  underline; hint adds "hover a frame".
- Checked 1600×900 + 390×844, both rooms, hover print, scroll parting (headless Chrome); not on a real phone.
- Backup .backups/before-film-darkroom-20261221/; screenshots .backups/film-test/shots/.

## 2026-12-21 · Mac · photo: the film landing is now called 胶片集; design pass
- Owner: name it **胶片集** from now on; optimise it as a designer, free hand; new hover card (old one stuttered, ugly).
- New card = a small photographic print beside the frame (whole photo, place, caption), glides, no GPU read-back.
- Rooms: dark a shade lighter than the film, light a little whiter; strips part like a curtain before the albums; edge
  print never cut with "…"; hint/switches on solid ground, top line removed; nav readable on white. Section 420vh.
- Checked in the browser on desktop and phone size (60 fps at rest, hovering, scrolling); not on a real phone.
- Open: owner's verdict; backdrop image still to be made by opening the backstage; nothing committed yet.

## 2026-12-20 · Mac · photo: 胶片 film hall as a second landing, switch 时空 | 胶片
- From the owner's sketch: black film strips (orange edge print, the shots as frames) criss-cross a dark hall lit by a
  point of light at the vanishing point; they run slowly, scrolling speeds them up with motion blur, they settle by
  themselves. Dust from 时空画廊 kept. Switch in the bar under the landing; default stays 时空.
- Dec 21, owner: only single strips (depth by distance instead), and a more zen light → 8 single strips at different
  depths; the light is now a breathing lantern in mist with a slow ripple ring (projector flicker/flare removed).
- Then "make the bigger ones bigger, bold": near strips now grow extra wide (the long diagonal ≈ 2.4× the base).
- Then "something still feels strange" + slow images / loop breaks + "maxxed creativity": rebuilt in WebGL2 as a real
  3D hall — ribbons that flex and turn, two rails into the light, camera parallax and a lean towards the light on scroll,
  GPU motion blur, light rays through the gaps and holes. Unloaded frames are unexposed film that develops in; near
  strips load first and the loader waits for them; the loop is seamless by construction. Film mode is always dark.
  60 fps on the Mac. 2D version kept in .backups/film-2d/.
- Owner: no floppy soft strips → rigid again (still 3D); the light source is now a larger soft glow.
- Owner, round 3: shorter run-on after scrolling; longer landing scroll in film mode; no light on the strips; no rail
  into the distance; lantern replaced by an aurora (album colours, random order, random drift); nearest strip always
  square to the screen; only the three nearest strips can be chosen — the rest is backdrop from one image the backstage
  pre-renders (content.json "film", remade when the albums change, old file deleted). The image does not exist yet:
  it is made the first time the backstage is opened (logged in); until then the backdrop loads thumbnails as before.
- Owner: aurora "不够通透，有点脏" → one album's colour family at a time (main + neighbours), then the whole sky changes
  to another family; clouds now add light instead of covering each other.
- Owner: switch (film mode only) is now 黑 | 白 — colour aurora on black, or colour aurora on white paper (a white
  aurora was tried first and removed). Remembered per browser (sg-film-bg).
- Owner: hovered frame gets a white halo ring (thin line + soft glow on the film around it) instead of the orange border; then "太廉价" → just a halo → "不如不做": no highlight at all now
  (the frame still lifts and its strip slows).
- Open: not committed; owner to judge on a real phone and after the push (thumbnails come over the network there).

## 2026-12-14 · Mac · photo: 时空画廊 on phones = drifting wall; desktop walls closer to the middle
- Owner dropped the gyroscope room (pushed as 3c7fa5e) for a sideways pan: upright touch screens get photos in columns on
  two walls drifting left → right, scroll moves them along. Gyro version kept in .backups/gyro-room/.
- Desktop room: far photos lean 12 % towards the vanishing point; a gap of ≥ 9 % of the width always stays in the middle.
- Open: owner to try it on a real phone.

## 2026-12-13 · Mac · 3d: two columns, click a drive, loader, calmer hand-off
- Rack trimmed to Environments + Game Design (8 drives each); Characters / Animation / Experiments are idle columns
  (`published: false`, content kept, backstage switch per column) — owner: bring them back in later updates.
- Click a drive to pick it out; click the picked-out one to open. One-time hint on the first visit.
- Hand-off: the full turn is gone (owner: too much motion) — straight glide + drop like before, same total ~7.4 s.
- New loading screen "PROJECTBASE" for /3d: code manifest with real steps, wireframe icosahedron, glyphs, % bar.
  Its exit is now a smooth fly-in into the hall (camera glide + drives rising), not the stepped wipe (owner: too jerky).
- Open: owner to check phone performance; nothing pushed yet.

## 2026-12-13 · Mac · 3d: quit to hall, preview deck, slower mount ceremony
- Leaving an album now lands directly in the hall (no eject sequence).
- File panel in the hall got a preview deck: 3 more pieces of the album; a tile opens the album at that piece.
- Hand-off is slower and staged (skippable); owner then asked 25 % shorter → ~7.4 s (`PACE` 0.75): lift, full turn, seat, typed boot log + sector map, slower trails.
  Album page is built behind the solid wall to avoid lag. Owner asked for my opinion on the landing page (given in chat).
- Open: on main, not pushed yet (needs the owner's go-ahead in GitHub Desktop).

## 2026-12-13 · Mac · 3d: fewer steps to an album, precise wheel
- Wheel in the hall: one drive per notch / per 150 px of trackpad travel (owner: 1:1 was too fast).
- UX pass (owner asked for a UX designer's view): OPEN FILE goes straight from the hall to the album (no detail sheet
  in between); the plug-in + data trails can be skipped with any click / key / wheel; back ejects straight into the rack.
- Pushed earlier: the five hall commits and the backstage Megastructure Scene commit (the latter still waits for a push).
- Open: in works.json the first Characters entry (characters-01) is also titled "Megastructure Scene" — owner's data, left as is.

## 2026-12-13 · Mac — photo: 时空集 and 时空画廊 on phones
- Phones (≤760px) only, desktop untouched. Chapter opening = vertical poster: textile strip down the left edge, seal +
  vertical title on the right (size fits the title's length, `--n` set in spatialChapterHTML), line drawing in the
  empty half between them, kicker + text below. Photos hang alternately left/right (pairs 88 %, portraits 72–80 %),
  pairs kept close; frames no longer skew sideways — the picture tilts on the scroll axis (rotateX on `.clip`).
- Checked all 9 时空集 albums at 375 and 320 px: no overflow, no overlaps. Backup `.backups/before-spatial-phone/`.
- 时空画廊 (home) on phones — owner: "the big issue". Room photos were 2/3 of the screen wide in a narrow corridor →
  pile-up. Now: own phone layout in `layout()` (landscape ≈40 % / portrait ≈29 % of the width, walls at the screen edges,
  five heights in the order 0-2-4-1-3 so neighbours don't overlap), deeper camera on phones (`lens` 1900 vs 1100, dust
  uses the same), photos no longer dissolve before the index (no empty screen), shorter fly-in (175vh), album card box
  hidden until a photo is tapped. Desktop unchanged. Backup `.backups/before-gallery-phone/`.
- Open: owner to look on a real phone (both changes).
- Owner: phone room still wastes the screen → asked for a separate portrait version. Built option 1 "the deck"
  (DEMO, not committed): screens with width < ¾ height get `.sg.deck` — one photo large in front, the next ones
  waiting behind (smaller, dimmer, stepping up and to alternate sides), hold 3.5 s → glide past; scroll pulls the
  deck too; album + caption under the front photo (no tap card); one tap enters. Swaps live with rotation.
  Rejected ideas: vertical shaft, zigzag column. Backup before it: `.backups/before-deck/`.
- Owner: the deck "feels a bit weird" (one big image covering the screen) → asked for gyroscope ideas. Deck replaced
  (kept in `.backups/deck-demo/`) by **the room around you** (DEMO, not committed): tall screens get `.sg.look` — 36
  photos on a curved wall ±62° around you, still drifting closer; gyroscope (compass turn + left/right tilt = look
  around, tilt back = look up; iPhone asks via a "Tilt · 转动" button), sideways drag, idle sway; a gaze ring in the
  centre — hold a readable photo in it 0.9 s → it glows + album card; tap enters. Rotating swaps room ↔ look live.
  Owner: publish it for phones only (touch + upright); landscape and every mouse screen keep the 时空画廊 room.

## 2026-12-12 · Mac — 3d: simpler hall, higher drive, new data-flow transition
- Hall UI: one navigator panel + one white OPEN FILE button; all other controls the same hairline boxes; removed the
  separate counter / ticks / column bar / key row / clock clutter (backup `.backups/before-ui-simplify/`).
- Selected drive rises higher (shows the colour screen's bottom border).
- Transition V2: circuit-style traces, glyphs streaming in the columns, READING % readout on the wall, scan line.
- Reload always lands in the hall (owner): `#X-0nn` only picks the drive, never opens it.
- Hall camera 10 % closer; the panel shows the file's short info again (tag / tools / year / status + abstract).
- Owner: the one-panel widget was too small → back to the older spread layout, clearer (bigger name, info line,
  abstract, white OPEN FILE, boxed buttons, one bottom bar, dark strip behind it).
- Hall composition redesigned on a 12-column grid: header / stage / rail / footer bands with matching hairlines; drive
  centred in the left 7 columns, info in the right 5 on the same centre line; rail = counter · files · column.

## 2026-12-11 · Mac — 3d: lighter hall
- Owner asked for a lighter landing page. The selected drive in the hall was the full part model all the time; now it
  is one box like the rest until it lifts out (cover + log still on its screens), and the ~1000 rack drives use a
  108-triangle bevelled box instead of 300 (≈ 64 % fewer triangles in the hall, shadow pass included).

## 2026-12-11 · Mac — 3d: V4 tweaks
- Orange flex now runs up into both screens; glass-to-board depth 30 % less; purple capacitors got fuse-style metal end
  caps held by clip sockets (owner offered fuse holders or wires; holders built, wires not).

## 2026-12-11 · Mac — 3d: hard drive V4, exactly the owner's drawing
- Owner sent a coloured layout drawing: "make the HDD exactly the same, keep all colours". Built it: silver top shell
  (topmost), glass + screens, orange flex to both screens ending at two black controllers, purple capacitors as 3D
  cylinders, grey/silver lower-left board, black PCB with neat rows of resistors/capacitors. Screens kept in place.
- V3 saved too (`.backups/hdd-v3-clean/`, tag `3d-hdd-v3-clean`); V2 as before.

## 2026-12-11 · Mac — 3d: hard drive V3 front (clean Nothing look)
- Owner found V2 too ugly/bloated. New front: screens untouched (owner: they must never move); one white chamfered cover
  plate with a coil disk + glyph ring, diagonal + vertical glyph strips, three straight flex cables, chip window, V1-style
  chamfered engraved plate, engraved bottom bar, thin rim, clearer glass edge. Fewer parts than V2.
- V2 saved for rollback: `.backups/hdd-v2-layered/` + git tag `3d-hdd-v2-layered` (tags are local until pushed with tags).
- Open: owner's verdict on V3.

## 2026-12-10 · Mac — 3d: hard drive V2 (real layers), stickers, dock, trail effects
- Owner: "not a sticker" → the open drive is now ~80 real 3D parts in four layers (screens + metal plates on the glass /
  glass / flex cables, chip, cans / logic board) inside a rim + inner border; MacBook-teardown board, Nothing-style white
  parts. Flex cables have straight, parallel, evenly spaced conductors and real 90° folds; every node is wired to something.
- Back: random barcode sticker + QR sticker that scans to dewentao.com (easter egg; checked by decoding the render).
- Dock rebuilt (light strips in album colour, labelled front plate, LEDs, vents, fins). Trails: 15 % faster past 75 %,
  glow + glitch tried as a visual test, then turned off by the owner (`FX` in archive.js). Rack drives stay one box each (fast).
- Open: works still placeholders. Branch not merged to main.

## 2026-12-10 · Mac — 3d: hard drives, plug-in transition, album pages, 3D backstage tab
- Owner's drawings → every file is now a 3.5" HDD (metal + glass + PCB, Nothing-style; colour screen = album cover, dot-matrix
  screen = log). Whole /3d is dark; nebula glow under the selected drive only. "Enter album" plugs the drive into a socket
  at the bottom, data trails run to the bottom edge and up, solid above 75 %, then reveal the album page (/3d/<slug>).
- Backstage: one /admin with a section bar (Photography | 3D); 3D tab edits columns, albums, media, covers. Server API takes
  `?section=`; new subpages plug in via SECTIONS (server.py) + sections.js. Deploy writes /3d/<slug> pages.
- Album page layout was not specified by the owner: Claude chose a dark Nothing-style page (dot title, cover, media list) — ask
  if they want it changed. Works are still placeholders. Branch not merged to main.

## 2026-12-10 · Mac — 3d: "Archive OS" home page
- Owner asked for the design in their screen recording (a Rhine Lab / Arknights concept UI), "exactly the same", as the
  /3d home page. Built it in plain WebGL2: field of white file slabs, rising column, file flies out as a frosted panel with
  a detail sheet, archive index, saved files, keyboard/wheel/swipe. Branding swapped to the owner's name (not Rhine Lab).
- Open: all 40 works in `public/3d/data/works.json` are placeholders — owner to send real works (and whether renders
  should show inside the file). Branch `claude/dewentao-3d-portfolio-d2df55`, not merged to main yet.

## 2026-12-10 · Mac — site split into sections (photo + 3d)
- Folder renamed **PhotographyWEB → dewentaoWEB** (GitHub repo name unchanged). Photography moved: site files →
  `public/photo/`, backstage/scripts/versions/docs → `photo/`. New `public/3d/` (placeholder page) + `3d/` working folder.
  `public/index.html` forwards dewentao.com → /photo. Paths in server, backstage, scripts, deploy workflow updated.
- Fixed: commit d88f84a left an empty (null) entry in 北京's photo list, which crashed the whole site on load. Removed it
  and site.js now skips empty entries. (Backup `.backups/content-before-null-fix.json`.)
- Plan (suggested by Claude, owner asked): one chat per section, naming the section in each request. Next: design /3d (3D works, animation,
  game design) in a new chat. **Windows:** after `git pull`, the folder layout changes; restart `server.py`.

## 2026-12-10 · Mac — panoramas round 2
- Owner: pinned panorama band now fills from under the nav to a slim bottom bar (caption + mini-map), screen goes
  black around it; only 2.5 : 1 and wider counts (彩云之南 ×2, South Downs ×1); grow/settle scroll made longer.
  Backstage switch 全景滑动 per wide photo (`pano: false` = off). Backup `.backups/before-pano-v2/`. Not committed.

## 2026-12-10 · Mac — panoramas, 日照金山 poster, aligned rows
- "View full frame" button removed from every album cover (and "Open album" from home plates).
- Panoramas (2.2 : 1 and wider) now work like the owner's reference video: grow into a pinned band, pan left → right,
  settle to the whole photo; mono bar with caption, place, mini-map, ratio. In 彩云之南, 新疆, Alps, 灵隐寺, South Downs.
- 日照金山 title set as a poster (huge vertical gold Song + large italic English). Handscroll photos one height;
  landscape + portrait pairs line up exactly on 时空集 pages too. Backup `.backups/before-pano-poster/`. Not committed.

## 2026-12-10 · Mac — 星云
- Owner named the home-page glow **星云 (Nebula)**. New rule: only the album's main colour + neighbouring hues, purer,
  no complementary colours; main colour chosen per album (北京 red, 徽州 ink-teal, Paris blue hour, 新疆 ochre,
  Fuji sky blue, Alps meadow green, 灵隐寺 incense gold, London Thames blue, South Downs grass green, 苏州 celadon,
  Astra violet, 彩云之南 indigo). Backstage field 星云颜色 overrides per album. Not committed.

## 2026-12-10 · Mac — home page round 2
- Glow behind the albums now uses the cover's own colours + the album's place colour (was complementary colours).
- Glass glare on covers reduced to a faint touch. Album index list removed from the home page (still in the Albums menu).
- New "About" section at the bottom of the home page; backstage fields 关于作者 About / 身份 Role. The bio text is a
  **draft written by Claude** — owner to rewrite it. Content backup: `.backups/content-before-about.json`. Not committed.

## 2026-12-10 · Mac — album pages: 屏风, aligned pairs, gaps
- New 屏风 (folding screen, idea from a friend's site): 3+ portraits in a row, or photos set to "屏风 Folding screen"
  in the backstage, become one sideways-scrolling row (zigzag fold, progress line, mini-map). Automatically only on
  北京 (白塔) for now; owner to choose more places with the backstage option.
- Landscape+portrait pairs now line up top and bottom; portrait pairs: every other one lines up, the rest staggered.
- Small gap between full-screen photos that follow each other. Backup `.backups/before-screen/`. Not committed.

## 2026-12-10 · Mac — home page
- 时空画廊 opening room: photos at the front = 25 % screen width (landscape long side) / 20 % (portrait short side), desktop.
- Album section below the index: small floating photos removed; big covers get a glass reflection (light at top-right,
  stronger as the frame turns towards it); a Gemini-like liquid light behind them takes the complementary colours of
  the centred cover. Backup: `.backups/before-home-glow/`. Owner to review the look; not committed yet.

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
