/* ============================================================
   放映室 "Projection room" (Dec 30 2026): the home page's landing, and its album list under every landing.
   Every album is one frame on a strip of 35 mm film. Scrolling runs the film through a projector; the picture on the wall
   is always clear. Choosing an album (click, Enter) brings the lamp up to full,
   then the camera goes into the wall and arrives exactly on the album's own cover.

   Two places (owner, Dec 30 2026: "for the album list, use the new projector list"):
   - by itself, behind the light table: the default landing;
   - as the album list (`below`) under the three other landings of home-gallery.js (胶片集 film, 明月 sea, 时空集 room), which are
     reached with the switch at the bottom. It lies in the dark behind them; the lamp comes on as they clear away.
   Same plug-in calls as they have: html / after / setup / warp / progress. The picture is drawn by projector-scene.js.
   No WebGL2 (or it is lost) → the older landings with a plain list of covers.

   Before it lies the light table (light-table.js): the first T px of the section. Its last lit frame lands exactly on the
   picture on the wall, so the table goes out and the projector is simply there.

   The wheel (mouse, trackpad) does not move the page here, it loads the film: a push leans it out of the gate against a
   spring (q, -1 … 1); fully loaded it lets go and clicks on by one album; let go early and it slides back. What is left
   of the swipe is ignored until the hand pushes again (armed). See `wheel`.

   How the scroll works: the section is pinned; STEP px of page = one frame. While the page moves, the film follows it;
   when it rests, the film clicks on to the next whole frame in the direction of travel and the page is quietly put
   on that frame too (it is pinned, so nothing is seen to move).
   ============================================================ */
(() => {
  'use strict';
  const Old = window.HomeLanding, Scene = window.ProjectorScene, Table = window.LightTable;
  if (!Old || !Scene) return;
  const KEY = 'landing', LEAD = 6, TAIL = 3;     // blank and numbered frames before the first album / clear film after the last
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };
  const LAMP = .88;   // brightness of the picture while choosing; 1 = exactly as on the album page
  let ok = null;
  const usable = () => ok === null ? (ok = Scene.supported()) : ok;
  // ?hero=table (or film, sea, room) opens that landing for this visit only
  const on = () => { const h = new URLSearchParams(location.search).get('hero'); return usable() && (h === 'table' || !/^(film|sea|room)$/.test(h || '') && get(KEY) !== 'old'); };
  let below = false, lead = 0, sets = [];   // below: the album list under another landing; lead: px of page before its first frame; sets: 流光记 and the places, [first, how many]

  let T = 0, tp = 1, tover = 1, table = false, wallAt = null, gate = -1, pushed = 0, loaded = 0, pictures = null, up = [];   // up: pictures waiting for the graphics card, one per frame   // the light table: its length in px, how far through, how much of it is gone
  let api, el, cv, list = [], N = 0, raf = 0, last = 0, clock = 0;
  let step = 300, vw = 1, vh = 1, scale = 1, slow = 0, layout = null, back = null;
  // the film
  let x = 0, v = 0, dir = 1, lastY = 0, movedAt = 0, touching = false, title = -99, spin = [0, 0];
  // lamp, focus, pointer
  let lamp = 0, struck = 0, blur = 1, bv = 0, ring = 0, over = '', mx = 0, my = 0, cx = 0, cy = 0, free = 1, fresh = false, inView = true, io = null;
  let enter = null, busy = false, ran = false, frames = 0, glow = [1, 1], thumbs = 0, waiting = false, idleAt = 0, odd = 0;

  // ---------- markup ----------
  function html(a, under) {
    api = a; const { esc, placeOf, coverOf, kindOf, ui } = api;
    list = api.projects.filter(p => { const c = coverOf(p); return c && kindOf(c) === 'image' && c.src; }); N = list.length;
    if (!N) return '';
    const n = list.filter(p => p.set).length; sets = n && n < N && list.slice(0, n).every(p => p.set) ? [[0, n, ui('By theme')], [n, N - n, ui('By place')]] : [[0, N, '']];
    const ways = [['', '放映室'], ['film', '胶片集'], ...(api.content.sheet && window.MoonHall ? [['sea', '明月']] : []), ['room', '时空集']];
    return `
    <section class="pj${under ? ' below' : ''}" id="pj" aria-label="${ui('Albums')}">
      <div class="pj-stick">
        <canvas class="pj-cv" aria-hidden="true"></canvas>
        ${!under && Table && Table.supported() ? Table.html(api, list) : ''}
        <nav class="pj-reel" aria-label="${ui('Albums')}" style="--n:${N}">${sets.map(([from, many, name]) => `<div>${name ? `<button type="button" class="pj-set" data-k="${from}">${name}</button>` : ''}${list.slice(from, from + many).map((p, i) => `<button type="button" data-k="${from + i}" aria-label="${esc(placeOf(p).big)}"><i></i><span>${esc(placeOf(p).big)}</span></button>`).join('')}</div>`).join('')}</nav>
        <div class="pj-card" aria-live="polite"></div>
        <div class="pj-foot">
          <button type="button" class="pj-snd" aria-pressed="false" aria-label="${ui('Projector sound')}" title="${ui('Projector sound')}"><i></i><i></i><i></i><i></i></button>${under ? '' : `
          <div class="pj-mode" role="group" aria-label="Landing">${ways.map(([k, t]) => `<button type="button"${k ? '' : ' class="on"'} data-old="${k}">${t}</button>`).join('')}</div>`}
        </div>
      </div>
    </section>`;
  }
  const volOf = p => { const Q = window.Liuguang; return p.set && Q && Q.themes[p.theme] ? Q.vol(p.theme, api.lang() === 'zh' ? 'zh' : 'en') : ''; };
  function card(k) {
    const { esc, pad2, placeOf, isCJK, countOf, ui, frames, setLine } = api;
    if (k >= N) return `<div class="pj-in end"><div class="pj-no"><span>${ui('End of reel')}</span><i></i><span>${pad2(N)} ${ui('Albums')}</span></div>
      <div class="pj-row"><div class="pj-big cjk">完</div><div class="pj-side"><button type="button" class="pj-go" data-rewind><b>${ui('Rewind')}</b><kbd>↑</kbd></button></div></div></div>`;
    const p = list[clamp(k, 0, N - 1)], pl = placeOf(p), en = String(pl.en || '').split('·').map(q => q.trim()).filter(q => q && q.toLowerCase() !== String(pl.big).toLowerCase()).join(' · ');
    const [from, many, name] = sets.find(q => k < q[0] + q[1]) || sets[0], line = setLine(p);
    const vol = volOf(p);   // a book of 流光记: the set and its number, large, in orange (owner, Dec 31 2026)
    return `<div class="pj-in"><div class="pj-no${vol ? ' set' : ''}"><span${vol ? ' class="pj-vol"' : ''}>${vol ? esc(vol) : `${name ? name + ' ' : ''}${pad2(k - from + 1)} / ${pad2(many)}`}</span><i></i><span class="pj-at${line ? ' cjk' : ''}">${line || esc(pl.coords || '')}</span><span class="pj-hint">${matchMedia('(pointer: coarse)').matches ? ui('Swipe up') : ui('Scroll to run the film')}</span></div>
      <div class="pj-row"><h1 class="pj-big${isCJK(pl.big) ? ' cjk' : ''}${[...pl.big].length > (isCJK(pl.big) ? 3 : 8) ? ' long' : ''}${!isCJK(pl.big) && pl.big.length > 11 ? ' xl' : ''}">${esc(pl.big)}</h1>
      <div class="pj-side">${en ? `<div class="pj-en${isCJK(en) ? ' cjk' : ''}">${esc(en)}</div>` : ''}<div class="pj-n">${frames(countOf(p))}</div></div></div>
      <a class="pj-go" href="/photo/${esc(p.slug)}" data-enter><b>${ui('Enter album')}</b><kbd>↵</kbd></a></div>`;
  }
  // under the projector: only who made the photographs, and the afterword. The albums have all just passed by.
  function after(a) {
    const t = document.createElement('template'); t.innerHTML = Old.after(a);
    t.content.querySelectorAll('.rm-plain').forEach(q => q.remove());
    const up = t.content.querySelector('[data-up]'); if (up && !below) up.textContent = a.ui('Rewind the film') + ' ↑';
    return t.innerHTML;
  }

  // ---------- the film itself: one canvas per frame ----------
  const MM = Scene.MM, LW = Scene.LW, LH = Scene.LH;
  function strip(clear) {
    const c = document.createElement('canvas'); c.width = LW; c.height = LH; const g = c.getContext('2d');
    g.fillStyle = clear || '#1a0e07'; g.fillRect(0, 0, LW, LH); return [c, g];
  }
  function holes(g) {
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 4; i++) for (const q of [2.05, 35 - 2.05 - 2.75]) { g.beginPath(); g.roundRect(q * MM, ((i + .5) / 4) * LH - 1 * MM, 2.75 * MM, 2 * MM, .55 * MM); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  function edge(g, left, right, ink = '#f08a2c') {   // the maker's print beside the holes
    g.fillStyle = ink; g.font = '20px "DM Mono", ui-monospace, Menlo, monospace'; g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const [t, px, r] of [[left, 1.02 * MM, -Math.PI / 2], [right, (35 - 1.02) * MM, -Math.PI / 2]]) { g.save(); g.translate(px, LH / 2); g.rotate(r); g.fillText(t, 0, 0, LH * .9); g.restore(); }
  }
  const PX = 5.5 * MM, PY = 1.5 * MM, PW = 24 * MM, PH = 16 * MM;
  // Every album is shown in one shape (owner, Dec 31 2026): 3:2 on wide screens, 5:4 on upright ones, the largest such part of the
  // cover, placed by its focus point. Nothing is cut from the file: on the way into the album the window opens to the whole cover.
  // AIM: covers that lose much to the common shape, and which part of them to keep (photo id → x %, y %).
  const AIM = { '261118e8a738112b': [50, 80], '261120f8b4a62af8': [50, 48], '261129b8b50385ce': [50, 35], '2611290973c23400': [50, 93] };   // 徽州 · 富士 · South Downs · 密云
  const shape = () => innerWidth / innerHeight >= 1 ? 3 / 2 : 5 / 4, box = () => fit({ w: shape(), h: 1 });
  function whole(ph) {   // where the whole cover lies when its shown part fills the box: centre (from the middle), size; in parts of the frame
    const [w, h] = box(), r = ph.w && ph.h ? ph.w / ph.h : 1.5, fo = AIM[ph.id] || ph.focus || [50, 50], W = r > shape() ? r * h / 1.5 : w, H = r > shape() ? h : 1.5 * w / r;
    return [(w - W) * (fo[0] / 100 - .5), (h - H) * (.5 - fo[1] / 100), W, H];
  }
  let film1 = () => {}, opened = 0, cutFor = 0;   // how far the window is open; the shape the film was cut for
  function fit(ph) { const a = (ph.w && ph.h ? ph.w / ph.h : 1.5) / 1.5; return a >= 1 ? [1, 1 / a] : [a, 1]; }
  function frameLayer(k, img) {
    const { placeOf, pad2 } = api, p = list[k], [c, g] = strip(), pl = placeOf(p);
    g.fillStyle = '#000'; g.fillRect(PX, PY, PW, PH);
    if (img) { const [a, b] = box(), [sx, sy, sw, sh] = whole({ w: img.naturalWidth, h: img.naturalHeight, focus: api.coverOf(p).focus, id: api.coverOf(p).id }); g.save(); g.beginPath(); g.rect(PX + PW * (1 - a) / 2, PY + PH * (1 - b) / 2, PW * a, PH * b); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(img, PX + PW * (.5 + sx - sw / 2), PY + PH * (.5 - sy - sh / 2), PW * sw, PH * sh); g.restore(); }
    edge(g, String(pl.lat || p.title || '').toUpperCase(), `▸ ${pad2(k + 1)}   ${pad2(k + 1)}A`); holes(g); return c;
  }
  function leaderLayer(k) {   // k = -LEAD … -1
    const n = -k, [c, g] = strip('#14100b'), mxx = PX + PW / 2, my2 = PY + PH / 2;
    if (n <= 4) {
      g.fillStyle = '#b9ad98'; g.fillRect(PX, PY, PW, PH); g.strokeStyle = '#2a241c'; g.fillStyle = '#2a241c'; g.lineWidth = 3;
      g.save(); g.beginPath(); g.rect(PX, PY, PW, PH); g.clip();
      g.globalAlpha = .3; g.beginPath(); g.moveTo(mxx, my2); g.arc(mxx, my2, 500, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (n % 2 ? .62 : .3)); g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.moveTo(PX, my2); g.lineTo(PX + PW, my2); g.moveTo(mxx, PY); g.lineTo(mxx, PY + PH); g.stroke();
      for (const r of [96, 112]) { g.beginPath(); g.arc(mxx, my2, r, 0, 7); g.stroke(); }
      g.font = '700 150px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), mxx, my2 + 8); g.restore();
    }
    edge(g, 'HEAD', 'PICTURE START', '#b9ad98'); holes(g); return c;
  }
  function tailLayer(k) {
    const [c, g] = strip('#2a1a0d'); g.fillStyle = '#f1e2c4'; g.fillRect(PX, PY - 40, PW, PH + 80);
    if (k === N) { g.fillStyle = '#3a2f22'; g.font = '900 170px "Songti SC", "STSong", "Noto Serif SC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('完', PX + PW / 2, PY + PH / 2 + 6); }
    g.strokeStyle = 'rgba(70,50,30,.35)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { const q = PX + PW * (.13 + .19 * i + .03 * Math.sin(i * 9 + k)); g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 3 * Math.sin(i), LH); g.stroke(); }
    edge(g, 'TAIL', 'END OF REEL', '#b9ad98'); holes(g); return c;
  }
  const load = (src, alt) => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im)); im.onerror = () => { if (alt && alt !== src) load(alt).then(res, rej); else rej(new Error(src)); }; im.src = src; });
  const asked = new Map();
  function full(k) {   // the display copy, for the moment the picture is sharp
    if (k < 0 || k >= N) return Promise.resolve(); if (Scene.hasPhoto(k)) return Promise.resolve(true);
    if (asked.has(k)) return asked.get(k);
    const c = api.coverOf(list[k]), here = el, q = load(c.mid || c.src, c.src).then(im => { asked.delete(k); return window.createImageBitmap ? createImageBitmap(im).catch(() => im) : im; }).then(b => { if (el === here && el.isConnected) { Scene.photo(k, b); fresh = true; if (b.close) b.close(); return true; } }, () => { asked.delete(k); });
    asked.set(k, q); return q;
  }

  // ---------- the room: where things stand, for wide and for upright screens ----------
  function measure() {
    vw = innerWidth; vh = el.querySelector('.pj-stick').offsetHeight || innerHeight; const a = vw / vh;
    const coarse = matchMedia('(pointer: coarse)').matches; step = coarse ? 620 : 300;   // a finger's fling is long: it should pass one album, a hard one two
    lead = below ? Math.round(Old.lead() * innerHeight) : table ? (coarse ? 1500 : 2000) : 0; el.style.height = `calc(100svh + ${lead + N * step}px)`; where();
    if (a >= 1) {
      const t = Math.max(.287, .467 / a), k = Math.min(1, a / 1.6);
      layout = { cam: { pos: [0, .3, 4], look: [.0, .27, WZ()], tan: t }, wall: [-1.42 * k, .72, 5.75], m: { pos: [mix(.98, 1.16, k), .2, 0], yaw: .335, pitch: .035, scale: .8 } };
    } else {
      const t = Math.max(.40, .185 / a);
      layout = { cam: { pos: [0, .3, 4], look: [0, .3, WZ()], tan: t }, wall: [0, .3 + 11 * t * .40, 11 * t * a * 2 * 1.08], m: { pos: [4 * t * a * .34, .3 - 4 * t * .30, 0], yaw: .30, pitch: .09, scale: .62 } };
    }
    sizeCanvas(); if (cutFor && cutFor !== shape() && !pictures) film1();   // the screen was turned: cut the film anew
  }
  // T: where on the page the first frame is. Under another landing it moves when that one changes its length
  function where() { if (!below) { T = lead; return; } const l = Math.round(Old.lead() * innerHeight); if (l !== lead) { lead = l; el.style.height = `calc(100svh + ${lead + N * step}px)`; } T = Math.round(el.getBoundingClientRect().top + scrollY + lead); }
  const WZ = () => Scene.WZ;
  function sizeCanvas() {
    const d = Math.min(2, devicePixelRatio || 1), cap = 2.9e6, q = Math.min(1, Math.sqrt(cap / (vw * vh * d * d))) * scale;
    Scene.size(Math.max(2, Math.round(vw * d * q)), Math.max(2, Math.round(vh * d * q)));
  }
  // the end of the way in: the photograph lies on the screen just as the album page's cover does (.panel.cover .bg img:
  // object-fit cover in a box 116 % as tall as the screen, moved up by 8 %)
  function arrival(k) {
    const c = api.coverOf(list[k]), f = whole(c), W = layout.wall[2] * f[2], H = layout.wall[2] / 1.5 * f[3], a = vw / vh, fo = c.focus || [50, 50], X = layout.wall[0] + layout.wall[2] * f[0], Y = layout.wall[1] + layout.wall[2] / 1.5 * f[1];
    const V = Math.min(H / 1.16, W / a);
    return { pos: [X + (V * a - W) * (.5 - fo[0] / 100), Y - (V * 1.16 - H) * (.5 - fo[1] / 100), WZ() + V / 2 / layout.cam.tan], dir: [0, 0, -1] };
  }

  // ---------- set up ----------
  function setup(view, a) {
    api = a; cancelAnimationFrame(raf); raf = 0; const was = el; el = view.querySelector('#pj'); if (was) { Scene.dispose(); if (Table) Table.dispose(); }
    if (!el) { if (was) Sound.stop(); Old.setup(view, a); if (view.querySelector('#sg')) offer(view); return; }
    if (below) { Old.setup(view, a); offer(view); } else { document.body.dataset.room = 'projector'; dispatchEvent(new Event('roomchange')); }
    cv = el.querySelector('.pj-cv');
    if (!Scene.setup(cv, LEAD + N + TAIL, -LEAD)) { ok = false; api.go('/photo'); return; }
    const mine = el; cv.addEventListener('webglcontextlost', () => { if (mine.isConnected && !enter) { ok = false; api.go('/photo'); } });
    el.classList.toggle('ran', ran);
    enter = null; busy = false; asked.clear(); up.length = 0; free = 0; thumbs = 0; title = -99; over = ''; scale = 1; slow = 0; v = 0; bv = 0; blur = seen0() ? 0 : 1; q = 0; armed = true; struck = 0; lamp = 0; clock = 0; last = 0;
    for (let k = -LEAD; k < 0; k++) Scene.layer(k, leaderLayer(k));
    for (let k = N; k < N + TAIL; k++) Scene.layer(k, tailLayer(k));
    list.forEach((p, k) => Scene.layer(k, frameLayer(k)));
    cutFor = 0; opened = 0; pictures = () => { pictures = null; film1(); };
    film1 = () => { cutFor = shape(); list.forEach((p, k) => { const c = api.coverOf(p), here = el; load(c.thumb || c.mid || c.src, c.src).then(im => up.push(() => { if (el === here) Scene.layer(k, frameLayer(k, im)); }), () => {}).then(() => { thumbs++; }); }); };
    const again = back || history.state || {}, seen = list.findIndex(p => p.slug === again.pj);
    table = !!el.querySelector('.lt') && Table.setup(el, a, { p: seen >= 0 ? 1 : 0, quiet: seen >= 0 || !!again.lt, lead: api.coverOf(list[0]).id, albums: () => run(0), about, open: slug => { try { history.replaceState({ lt: 1 }, ''); } catch (e) { /* nothing depends on it */ } back = { lt: 1 }; api.go('/photo/' + slug); } });
    if (!table) el.querySelectorAll('.lt').forEach(q => q.remove()); tp = tover = table && seen < 0 ? 0 : 1; wallAt = null;
    if (tp >= 1 && !below) pictures();   // behind the light table they can wait until it is up; under another landing until that one is
    measure();
    // coming back from an album: the same frame is still in the gate
    const k0 = Math.max(0, seen); back = null;
    const loading = !!document.querySelector('.loader:not(.done)'); waiting = loading || below && seen < 0; x = k0;
    if (below) { if (seen >= 0) pictures(); else if (!loading) later(); }
    if (seen >= 0) scrollTo({ top: T + k0 * step, behavior: 'instant' });
    lastY = scrollY; if (!waiting) { strike(false); if (table) Table.start(); }
    bind(view); if (!below) rest(view);
    if (io) io.disconnect(); io = new IntersectionObserver(es => { inView = es[0].isIntersecting; }); io.observe(el);
    raf = requestAnimationFrame(tick);
  }
  const later = () => setTimeout(() => { if (pictures && el && el.isConnected) pictures(); }, 1500);
  function rest(view) {   // the texts below appear as they come into view
    const r = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); r.unobserve(e.target); } }), { threshold: .2 });
    view.querySelectorAll('.rm .rv').forEach(q => r.observe(q));
    const up = view.querySelector('[data-up]'); if (up) up.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (table) top(); else run(0); });
  }
  function turnTo(k) { put(KEY, k === 'projector' ? k : 'old'); if (k !== 'projector') put('sg-mode', k); history.replaceState(null, '', '/photo'); back = null; scrollTo(0, 0); api.go('/photo'); }
  function offer(view) {   // the way back from the other landings
    view.querySelectorAll('.sg-mode').forEach(m => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>放映室</span>'; b.setAttribute('aria-label', '放映室 Projection room');
      b.addEventListener('click', e => { e.stopPropagation(); turnTo('projector'); }); m.prepend(b);
    });
  }
  function strike(leader) {   // the lamp comes on; on a first visit the leader runs through before the first album
    waiting = false; struck = clock + .001;
    if (leader && !api.reduceMotion) { x = Math.round(x) - 4.4; v = 0; }
  }
  function warp() { if (below) { Old.warp(); if (seen0()) strike(false); later(); } else if (on() && el && el.isConnected) { if (waiting) strike(!table); if (table) Table.start(); } else Old.warp(); }
  const progress = () => on() && !below && el && el.isConnected ? (table && tp < 1 ? Table.progress() : thumbs / Math.max(1, N)) : Old.progress();

  // ---------- input ----------
  const pinned = () => { where(); return scrollY < T + N * step + vh * .35 && (!below || scrollY > T - vh * .35); }, film = () => tp > .9;
  const top = () => { scrollTo({ top: 0, behavior: 'instant' }); lastY = 0; dir = -1; movedAt = 0; idleAt = clock; };
  const about = () => { const q = document.querySelector('.rm-about'); if (q) scrollTo({ top: q.getBoundingClientRect().top + scrollY - vh * .06, behavior: 'instant' }); };
  const now = () => clamp(Math.round(x), 0, N);
  function run(k) { where(); k = clamp(k, 0, N); ran = true; el.classList.add('ran'); dir = Math.sign(T + k * step - scrollY) || dir; scrollTo({ top: T + k * step, behavior: 'instant' }); lastY = scrollY; movedAt = 0; idleAt = clock; gate = k ? -1 : gate; }
  const inside = (q, X, Y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > Y) !== (q[j][1] > Y) && X < (q[j][0] - q[i][0]) * (Y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
  function pick(X, Y) {   // what is under the pointer: a frame of the film, or the picture on the wall
    X /= vw; Y /= vh;
    for (let k = Math.ceil(x - 2.7); k <= x + 2.7; k++) if (k >= 0 && k < N && inside(Scene.frameAt((x - k) * Scene.PITCH), X, Y)) return { k, film: true };
    const k = now(); if (k >= N) return null;
    const f = box(), [cx0, cy0, W] = layout.wall, a = Scene.project([cx0 - W * f[0] / 2, cy0 + W * f[1] / 3, WZ()]), b = Scene.project([cx0 + W * f[0] / 2, cy0 - W * f[1] / 3, WZ()]);
    return X > a[0] && X < b[0] && Y > a[1] && Y < b[1] ? { k, film: false } : null;
  }
  let bound = false;
  function bind(view) {
    const stick = el.querySelector('.pj-stick');
    cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || enter) return; const h = pick(e.clientX, e.clientY - stick.getBoundingClientRect().top); over = h ? (h.film && h.k !== now() ? 'film' : 'wall') : ''; cv.style.cursor = h ? 'pointer' : ''; });
    cv.addEventListener('pointerleave', () => { over = ''; });
    cv.addEventListener('click', e => { if (enter) return; const h = pick(e.clientX, e.clientY - stick.getBoundingClientRect().top); if (!h) return; if (h.k === now()) go(h.k); else run(h.k); });
    el.querySelector('.pj-card').addEventListener('click', e => {
      if (e.target.closest('[data-rewind]')) { run(0); return; }
      const l = e.target.closest('[data-enter]'); if (!l || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); e.stopPropagation(); go(now());
    });
    el.querySelector('.pj-card').addEventListener('pointerover', e => { over = e.target.closest('[data-enter]') ? 'wall' : ''; });
    el.querySelector('.pj-card').addEventListener('pointerleave', () => { over = ''; });
    el.querySelector('.pj-reel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const k = +b.dataset.k; if (k === now()) go(k); else run(k); } });
    el.querySelector('.pj-snd').addEventListener('click', e => { const s = Sound.toggle(); e.currentTarget.classList.toggle('on', s); e.currentTarget.setAttribute('aria-pressed', s); });
    el.querySelectorAll('.pj-mode [data-old]').forEach(b => b.addEventListener('click', () => { if (b.dataset.old && !enter) turnTo(b.dataset.old); }));
    if (bound) return; bound = true;
    const live = () => el && el.isConnected && !document.body.classList.contains('menu-open');
    addEventListener('keydown', e => {
      if (!live() || e.metaKey || e.ctrlKey || e.altKey || (e.target.closest && e.target.closest('input,textarea'))) return;
      if (enter) { if (e.key !== 'Tab') e.preventDefault(); return; }
      if (!pinned()) return;
      if (table && Table.key(e)) return;
      const onButton = e.target.closest && e.target.closest('a,button'), k = film() ? Math.round((scrollY - T) / step) : -1;
      if (e.key === 'Enter' && !film()) { if (!onButton) { e.preventDefault(); run(0); } return; }
      if (e.key === 'Enter') { if (!onButton && now() < N) { e.preventDefault(); go(now()); } return; }
      if (e.key === ' ' && onButton) return;
      const d = { ArrowDown: 1, ArrowRight: 1, ' ': e.shiftKey ? -1 : 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
      if (d) { if (k + d > N) return; if (below && k + d < 0) return; e.preventDefault(); if (k + d < 0) { if (table) top(); } else run(k + d); }
      else if (e.key === 'Home' && !below) { e.preventDefault(); if (table) top(); else run(0); }
    });
    addEventListener('wheel', e => { if (live()) wheel(e); }, { passive: false, capture: true });
    const hold = e => { if (enter && live()) { e.preventDefault(); e.stopImmediatePropagation(); } };
    addEventListener('wheel', hold, { passive: false, capture: true }); addEventListener('touchmove', hold, { passive: false, capture: true });
    addEventListener('touchstart', () => { touching = true; }, { passive: true });
    for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { touching = false; movedAt = performance.now(); }, { passive: true });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; idleAt = clock; } }, { passive: true });
    addEventListener('resize', () => { if (el && el.isConnected && !enter) { const k = now(), was = pinned() && film(); if (table) Table.size(scale); wallAt = null; measure(); if (was) { scrollTo({ top: T + k * step, behavior: 'instant' }); lastY = scrollY; } } });
  }

  // ---------- the wheel ----------
  let q = 0, armed = true, wheelAt = 0, firedAt = 0, pace = 0, firePace = 0, push1 = 0, rising = 0, byNotch = false;
  const PUSH = 120;   // px of trackpad that load the film (about 150 with the spring); a mouse: two notches
  const seen0 = () => !!(back || (history.state && history.state.pj));
  const lean = () => { const k = Math.abs(q), end = (q < 0 && now() === 0 && !table && !below) || (q > 0 && now() === N); return Math.sign(q) * (1 - (1 - k) * (1 - k)) * (end ? .07 : .23); };
  const soft = d => Math.min(d, 50) + Math.max(0, d - 50) * .35;   // a hard flick counts for less than its length
  function wheel(e) {
    if (e.ctrlKey || enter) return; where(); const Y = scrollY, k = Math.round((Y - T) / step), unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1, lines = e.deltaMode === 1 || Math.abs(e.deltaY / 4.000244140625 % 1) < 1e-6;   // a mouse on a Mac counts in steps of 4.000244…, a trackpad in whole pixels
    const D = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit, d = Math.abs(D), s = Math.sign(D), t = performance.now(), gap = t - wheelAt; if (!d) return;
    if (Y > T + N * step + 1) { wheelAt = t; armed = false; firedAt = t; return; }   // below the projector the page scrolls as everywhere
    if (below && Y < T - vh * .06) { wheelAt = t; armed = false; firedAt = t; firePace = pace; return; }   // the landing before it scrolls in its own way
    wheelAt = t; idleAt = clock; const rate = d / clamp(gap, 8, 60), notch = gap > 75 && (d >= 80 || lines);
    // after a click the rest of the swipe runs out; a new push is a pause, a swipe that grows again, or one that keeps on instead of dying away
    rising = d > push1 * 1.25 + 3 ? rising + 1 : 0; push1 += (d - push1) * .3; pace += (rate - pace) * .3; if (!armed) firePace = Math.max(firePace, pace);
    if (!armed) { if (gap > 140 || t - firedAt > 380 && (rising >= 2 || notch) || t - firedAt > 750 && d > 8 && pace > firePace * .75) { armed = true; pace = rate; q = 0; } else { e.preventDefault(); return; } }
    if (Y >= T - 1 && k >= N && s > 0 && now() === N) return;   // the end of the reel: on to About
    if (below && k <= 0 && s < 0 && now() === 0) return;   // back up to the landing
    e.preventDefault();
    if (table && Y < T - 1) {   // the light table: the strips follow the hand
      const to = clamp(Y + s * (notch ? 230 : soft(d) * .6), 0, T); scrollTo({ top: to, behavior: 'instant' }); if (to >= T) { armed = false; firedAt = t; } return;
    }
    if (table && tp < .97) { armed = false; firedAt = t; return; }
    if (q && Math.sign(q) !== s) q = 0;
    byNotch = notch; q += s * (notch ? .56 : soft(d) / (PUSH * (1 + .5 * Math.abs(q))));
    if (Math.abs(q) < 1) return;
    q = 0; armed = false; firedAt = t; firePace = pace;
    if (k + s >= 0) run(Math.min(N, k + s)); else if (table) { scrollTo({ top: T * (Table.HALF - .08), behavior: 'instant' }); }
  }

  // ---------- into the album ----------
  function go(k) {
    if (enter || busy || k >= N) return;
    if (table && tover < 1) { Table.jump(1); tp = tover = 1; }   // clicked while the light table was still going out: nothing of it may lie over the flight
    run(k); enter = { k, t: 0, from: blur, fly: 0, ready: Scene.hasPhoto(k) }; el.classList.add('entering'); cv.style.cursor = ''; Sound.focus();
    full(k).then(() => { if (enter) enter.ready = true; });
  }
  async function arrive(k) {
    if (busy) return; busy = true;
    const p = list[k], c = api.coverOf(p), box = document.createElement('div'), im = new Image();
    box.className = 'pj-hand'; im.alt = ''; im.src = c.mid || c.src; im.style.objectPosition = (c.focus || [50, 50]).join('% ') + '%'; im.onerror = () => { im.onerror = null; im.src = c.src; };
    box.appendChild(im); document.body.appendChild(box);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await Promise.race([im.decode ? im.decode().catch(() => {}) : wait(200), wait(1500)]);
    box.classList.add('on'); await wait(api.reduceMotion ? 320 : 200);
    try { history.replaceState({ pj: p.slug }, ''); } catch (e) { /* nothing depends on it */ }
    back = { pj: p.slug }; await api.go('/photo/' + p.slug);
    const there = document.querySelector('#view .cover .bg img');
    for (let i = 0; there && !there.classList.contains('loaded') && i < 40; i++) await wait(50);
    if (there) { there.style.transition = 'none'; there.style.opacity = 1; }
    await wait(60); box.classList.add('off'); setTimeout(() => box.remove(), 900);
  }

  // ---------- one frame ----------
  function follow(dt, t) {
    let Y = scrollY; const d = Y - lastY; lastY = Y;
    if (Math.abs(d) > .5) { dir = Math.sign(d); movedAt = t; idleAt = clock; if (!ran) { ran = true; el.classList.add('ran'); } }
    if (table) { onTable(dt, t, Y); if (!table) Y = scrollY; }
    // a hard push on the table ends at the first album: the film waits until the table is gone and the hand has let go
    const before = table ? tp < .93 : below && Y < T - 1;
    if (before) gate = 0; else if (gate === 0) { gate = t; if (below) pushed = t; }
    if (!before && gate !== -1 && Y > T && Y < T + N * step && dir > 0 && tp > 0) {
      if (Math.abs(d) > .5) pushed = t;
      if (gate === 0 || t - pushed < 170 && t - gate < 1300) {
        const put = () => scrollTo({ top: T, behavior: 'instant' }); put(); lastY = Y = scrollY; setTimeout(put);   // again after this frame: the page's eased wheel (Smooth in site.js) writes later in the same one, and lets go only when it sees the page elsewhere
      }
    }
    if (gate > 0 && (t - pushed >= 170 || t - gate >= 1300)) gate = -1;
    const y = Y - T, raw = clamp(y / step, 0, N), moving = touching || t - movedAt < 130;
    let goal = raw;
    if (!moving) {
      goal = Math.abs(raw - Math.round(raw)) < .02 ? Math.round(raw) : clamp(dir > 0 ? Math.ceil(raw - .16) : Math.floor(raw + .16), 0, N);
      if (y > 0 && y < N * step && Math.abs(goal * step - y) > 1 && !document.body.classList.contains('menu-open')) { scrollTo({ top: T + goal * step, behavior: 'instant' }); lastY = scrollY; }
    }
    if (waiting) { if (below && !Old.covers()) strike(false); else return; }
    if (api.reduceMotion) { v = 0; x += (goal - x) * Math.min(1, dt * 14); if (Math.abs(goal - x) < .002) x = goal; return; }
    // a spring with a little give: the claw pulls the frame down and it settles in the gate
    if (t - wheelAt > (byNotch ? 520 : 110)) {   // a mouse's second notch may take its time
      q -= q * Math.min(1, dt * 5.5); if (Math.abs(q) < .002) q = 0; }
    if (!moving) goal += lean();
    const far = Math.abs(goal - x), w = far > 1.6 ? 5.2 : moving ? 10.5 : 8.6, z = moving ? 1 : .84;
    for (let i = 0; i < 4; i++) { const h = dt / 4; v += (w * w * (goal - x) - 2 * z * w * v) * h; v = clamp(v, -11, 11); x += v * h; }
    if (!moving && Math.abs(goal - x) < .0006 && Math.abs(v) < .004) { x = goal; v = 0; }
  }
  // the first part of the scroll belongs to the table. Past its middle there is no resting half-way: it goes out, or comes back on
  function onTable(dt, t, Y) {
    const raw = clamp(Y / T), moving = touching || t - movedAt < 130; let goal = raw;
    if (!moving && raw > Table.HALF && raw < 1) { goal = dir > 0 || raw > .9 ? 1 : Table.HALF - .05; if (!document.body.classList.contains('menu-open')) { scrollTo({ top: goal * T, behavior: 'instant' }); lastY = scrollY; } }
    if (tp >= 1 && goal >= 1) { tover = 1; return; }
    if (!wallAt) { const f = whole(api.coverOf(list[0])), W = layout.wall[2], x0 = layout.wall[0] + f[0] * W, y0 = layout.wall[1] + f[1] * W / 1.5, C = { pos: layout.cam.pos, dir: layout.cam.look.map((v, i) => v - layout.cam.pos[i]), tan: layout.cam.tan }, q = Scene.project([x0, y0, WZ()], C), u = Scene.project([x0, y0 + W / 3 * f[3], WZ()], C), b = Scene.project([x0, y0 - W / 3 * f[3], WZ()], C); wallAt = [(q[0] - .5) * vw / vh, (u[1] + b[1]) / 2 - .5, b[1] - u[1]]; }
    const s = Table.tick(dt, { goal, moving, wall: wallAt, list }); tp = s.p; tover = s.over; if (pictures && (s.calm || goal > .05)) pictures();
    if (Table.lost()) { table = false; tp = tover = 1; el.querySelectorAll('.lt').forEach(q => q.remove()); measure(); run(0); }
  }
  function names() {   // the title keeps still while the film runs fast and changes as a frame arrives
    const k = now(), quick = Math.abs(v) > 3.2 && !api.reduceMotion;
    el.classList.toggle('running', quick); el.classList.toggle('table', !film());
    if (waiting || quick || k === title || x < -.6) return;
    title = k; const box = el.querySelector('.pj-card'), old = box.querySelector('.pj-in:not(.gone)');
    if (old) { old.classList.add('gone'); old.inert = true; setTimeout(() => old.remove(), 420); }
    box.insertAdjacentHTML('beforeend', card(k)); const fresh = box.lastElementChild; void fresh.offsetWidth; fresh.classList.add('on');
    el.querySelectorAll('.pj-reel button').forEach((b, i) => { b.classList.toggle('on', i === k); if (i === k) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    clearTimeout(names.t); names.t = setTimeout(function go1() { if (pictures) { names.t = setTimeout(go1, 400); return; } if (el && el.isConnected && now() === k) full(k).then(() => { if (now() === k) full(k + 1).then(() => { if (now() === k) full(k - 1); }); }); }, 260);
  }
  function tick(t) {
    if (!el || !el.isConnected) { raf = 0; Scene.dispose(); if (table) Table.dispose(); Sound.stop(); if (io) io.disconnect(); return; }
    raf = requestAnimationFrame(tick);
    const real = last ? (t - last) / 1000 : 0; last = t; if (document.hidden) return;
    const dt = Math.min(.05, real); clock += dt;
    if (below) { where(); if (!enter && Old.covers() && frames > 3) { Sound.speed(0); return; } }   // still behind the landing: nothing of it can be seen
    if (!inView && !enter) { Sound.speed(0); if (table && scrollY > T) { Table.jump(1); tp = tover = 1; } return; }
    if (document.body.classList.contains('menu-open') && !enter) return;
    // nothing touched for a while: only the smoke moves, half the frames are enough
    if (!enter && clock - idleAt > 5 && (tp >= 1 ? v === 0 && clock - struck > 4 : tp === 0 && clock > 7) && (odd = !odd)) { last = t - real * 1000; clock -= dt; return; }
    // too slow for this machine: fewer pixels, step by step (before anything is drawn: a new size wipes the canvas)
    if (real > 0 && real < .25 && clock > 2.5) { slow = slow * .96 + (real > .024 ? 1 : 0) * .04; if (slow > .6 && scale > .5 && !(table && tp > .4 && tp < 1)) { scale *= .82; slow = 0; sizeCanvas(); if (table) Table.size(scale); } }
    if (up.length) { up.shift()(); fresh = !up.length; }
    if (!enter) follow(dt, t); else { v = 0; x += (enter.k - x) * Math.min(1, dt * 12); }
    const load1 = Math.abs(q); if (load1 !== loaded) { loaded = load1; el.querySelector('.pj-card').style.setProperty('--q', load1.toFixed(3)); }
    names(); if (tover <= 0 && frames > 2 && !fresh) { last = t; return; }   // only the table is to be seen; one frame when new pictures came, so nothing is left to do at the hand-over
    fresh = false;

    const speed = Math.abs(v), still = api.reduceMotion;
    const s0 = struck ? clock - struck : 0;
    lamp = !struck ? 0 : still ? clamp(s0 / .5) : clamp(s0 / 1.1) * (s0 < 1.1 ? .55 + .45 * Math.sin(s0 * 41) * Math.exp(-s0 * 2.4) + .45 * clamp(s0 / 1.1) : 1);
    // the picture is always clear; only the lamp's first moment is out of focus
    if (tover < 1) { blur = 0; bv = 0; } else if (!enter) { bv += (-11 * blur - 5.7 * bv) * dt; blur = Math.max(0, blur + bv * dt); }
    // under the light table the room keeps still, so its picture lies exactly on the table's; the hand moves it only afterwards
    free = tover < 1 ? 0 : Math.min(1, free + dt / 1.6); const hand = ease(free);
    cx += (mx * hand - cx) * Math.min(1, dt * 2.2); cy += (my * hand - cy) * Math.min(1, dt * 2.2); if (tover < 1) cx = cy = 0;
    let f = blur, fly = 0, haze = 1, bright = LAMP, sharp = 0;
    if (!enter) { sharp = clamp(1 - f / .11) * clamp(1.9 - speed * .8); sharp = sharp * sharp * (3 - 2 * sharp); }

    if (enter) {
      const e = enter;
      // the lamp comes up, then the camera goes; it waits for the large picture
      if (e.t < .5 || e.ready || e.t > 5) e.t += dt; else e.t = .5001;
      f = e.from * (1 - ease(e.t / .4)); sharp = clamp(1 - f / .11); bright = mix(LAMP, 1, ease(e.t / .55)); haze = 1 - .55 * ease(e.t / .7); ring += dt * 2.2 * clamp(1 - e.t / .6);
      const f0 = still ? .5 : .52, T1 = 1.6; fly = still ? 0 : clamp((e.t - f0) / T1);
      if (still ? e.t > f0 : fly >= 1) arrive(e.k);
      else if (fly > .4) full(e.k);
      Sound.speed(0);
    } else { ring += (f - (tick.f || f)) * -2.4; Sound.speed(speed); }
    tick.f = f;
    spin[0] += v * dt * Scene.PITCH / .3; spin[1] += v * dt * Scene.PITCH / .3;
    const prog = clamp((x + LEAD) / (N + LEAD)), wound = [Math.sqrt(mix(.15 ** 2, .385 ** 2, prog)), Math.sqrt(mix(.385 ** 2, .15 ** 2, prog))];
    const L = layout, m = still ? 0 : 1, drift = m * (1 - fly);
    const pos = [L.cam.pos[0] + cx * .34 * drift, L.cam.pos[1] - cy * .18 * drift, L.cam.pos[2] - .0];
    let look = [L.cam.look[0] - pos[0] + cx * .5 * m, L.cam.look[1] - pos[1], L.cam.look[2] - pos[2]], cam = { pos, dir: look, tan: L.cam.tan };
    if (fly > 0) {   // into the wall: slow away from the machine, slow on arrival
      const g = ease(fly), a = arrival(enter.k), l = Math.hypot(...look); look = look.map(q => q / l);
      const side = ease(fly * 1.25);
      cam = { pos: [mix(pos[0], a.pos[0], side), mix(pos[1], a.pos[1], side), mix(pos[2], a.pos[2], g)], dir: look.map((q, i) => mix(q, a.dir[i], g)), tan: L.cam.tan };
      haze *= 1 - ease(fly * 1.6);
    }
    const k = clamp(Math.round(x), 0, N - 1), grow = 1 + f * .022, flick = still ? 0 : Math.min(1, speed / 3) * .05 * (Math.sin(clock * 151) * .5 + Math.sin(clock * 97) * .5);
    const weave = still ? [0, 0] : [Math.sin(clock * 61) * .0012 * Math.min(1, speed), Math.sin(clock * 47) * .002 * Math.min(1, speed)];
    // the album page takes the whole cover, so the window opens on the way in. The light table lies on top with the whole first cover:
    // what is more than the common shape goes out together with the table
    opened = enter ? ease(fly * 1.7) : 0;
    const bx = box(), wh = whole(api.coverOf(list[k])), shown = [wh[0] * opened, wh[1] * opened, mix(bx[0], wh[2], opened), mix(bx[1], wh[3], opened)];
    glow = glow.map((g, i) => g + (Math.min(1, shown[i + 2]) - g) * Math.min(1, dt * 7));
    Scene.draw({
      t: clock, film: x, smear: still ? 0 : v / 60 * .9, weave, blur: f * .046, sharp, photo: k, whole: wh, shown,
      wall: [L.wall[0], L.wall[1], L.wall[2] * grow, L.wall[2] / 1.5 * grow], lamp: lamp * bright * (1 - flick) * (1 + .01 * m * Math.sin(clock * 2.3)), halo: 1, glow, frame: still ? 0 : ++frames,
      dim: ease((fly - .35) / .6), haze: haze * lamp, clear: clamp(1 - f / .3) * (1 - fly), spin, wound, ring, cam, machine: L.m, motes: still ? 0 : vw < 760 ? 260 : 520, grain: .016, seed: still ? 1 : Math.floor(clock * 24) % 997,
    });
  }

  // ---------- sound: made here, off until asked for ----------
  const Sound = (() => {
    let ac = null, out, motor, hiss, live = false, sp = 0, passed = 0;
    function make() {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
      const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; make.n = n;
      const s = ac.createBufferSource(); s.buffer = n; s.loop = true; hiss = ac.createBiquadFilter(); hiss.type = 'bandpass'; hiss.frequency.value = 620; hiss.Q.value = .7;
      motor = ac.createGain(); motor.gain.value = 0; s.connect(hiss).connect(motor).connect(out); s.start();
      const fan = ac.createBufferSource(); fan.buffer = n; fan.loop = true; const lo = ac.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 170; const fg = ac.createGain(); fg.gain.value = .22; fan.connect(lo).connect(fg).connect(out); fan.start();
    }
    function tap(f, g, len) { if (!live) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(), t = ac.currentTime; s.buffer = make.n; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0004, t + len); s.connect(b).connect(a).connect(out); s.start(t, Math.random() * 1.5, len + .02); }
    return {
      toggle() { if (!ac) make(); live = !live; ac.resume(); out.gain.setTargetAtTime(live ? .5 : 0, ac.currentTime, .12); return live; },
      speed(q) { if (!live) return; sp = q; motor.gain.setTargetAtTime(Math.min(.5, q * .09), ac.currentTime, .05); hiss.frequency.setTargetAtTime(480 + q * 110, ac.currentTime, .08);
        const c = Math.floor(x * 4); if (c !== passed) { passed = c; tap(c % 4 ? 2300 : 1100, c % 4 ? .10 : .34, c % 4 ? .025 : .07); } },   // four holes a frame; the fourth seats it
      focus() { for (let i = 0; i < 9; i++) setTimeout(() => tap(3400 - i * 90, .07, .018), i * 62); },
      stop() { if (ac && live) { live = false; out.gain.setTargetAtTime(0, ac.currentTime, .15); } },
    };
  })();

  window.HomeLanding = {
    html: a => { below = false; const own = on() && html(a); if (own) return own; const h = Old.html(a); below = !!h && usable(); return h; },
    after: a => { if (below) { const h = html(a, true); if (h) return h + after(a); below = false; } else if (on() && N) return after(a); return Old.after(a); },
    setup, warp, progress,
    // the header lies on the dark room, whatever colour the landing before it has
    ink: () => below && el && el.isConnected && scrollY > T - vh * .45 ? false : null,
    // before the page is drawn again in the other language: the same album stays in the gate
    hold() { const k = now(), p = el && el.isConnected && pinned() && film() && !waiting && list[Math.min(k, N - 1)]; try { history.replaceState(null, ''); } catch (e) { /* nothing depends on it */ } back = p ? { pj: p.slug } : { lt: 1 }; return !!p; },
  };
  window.Projector = { state: () => ({ x, v, blur, lamp, enter: enter && { ...enter }, scale, thumbs, N, step, ...Scene.info() }), run, go, table: () => ({ T, lead, below, waiting, tp, tover, q, armed, ...(Table ? Table.state() : {}) }) };   // for checking
})();
