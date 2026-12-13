/* ============================================================
   Home landing — 时空画廊 "Gallery in time" (Nov 2026)
   A dark (or paper, indigo, …) room in which photographs from every album hang in depth. The viewer drifts
   slowly forward through them; scrolling the page flies further in before the index arrives. Each photograph
   carries film-edge type (frame number ▸ letter, album name, coordinates). Hovering one makes it glow, dims the
   rest and opens its album's title and the photo's caption beside it; clicking enters the album.
   Plugs into site.js through window.HomeLanding (html / setup); site.js passes helpers in `api`.
   ============================================================ */
window.HomeLanding = (() => {
  'use strict';
  const BGS = [
    { k: 'ink', zh: '墨', c: '#0e0e0d', light: false },
    { k: 'indigo', zh: '黛', c: '#121827', light: false },
    { k: 'moss', zh: '苔', c: '#121713', light: false },
    { k: 'mist', zh: '雾', c: '#c9cbcc', light: true },
    { k: 'paper', zh: '宣', c: '#ebe8e1', light: true },
  ];
  const DEPTH = 10000, NEAR = 120, PERSP = 900;
  let lens = 1100;   // camera perspective in px (CSS perspective of .sg-stage, the dust uses the same); phones see deeper
  let api, el, stick, world, info, items = [], raf = 0, lastT = 0, travel = 0, v = 0, scrollP = 0;
  let mx = 0, my = 0, cx = 0, cy = 0, hov = null, hovT = 0, visible = true, io = null;
  const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const stored = () => { try { return localStorage.getItem('sg-bg'); } catch (e) { return null; } };

  function seeded(n) { return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }

  // photographs from every album, interleaved so neighbours come from different places
  function pick() {
    const { projects, coverOf, kindOf } = api;
    const want = isLook() ? 36 : innerWidth <= 760 ? 24 : 40, per = Math.max(3, Math.ceil(want / Math.max(1, projects.length)));
    const lists = projects.map((p, pi) => {
      const vis = (p.photos || []).filter(x => kindOf(x) === 'image' && x.src);
      const num = new Map(vis.map((x, i) => [x, i + 1]));
      const cov = coverOf(p), rest = vis.filter(x => x !== cov), out = cov && kindOf(cov) === 'image' ? [cov] : [];
      const step = Math.max(1, rest.length / (per - out.length));
      for (let i = 0; out.length < per && Math.floor(i) < rest.length; i += step) out.push(rest[Math.floor(i)]);
      return out.map(ph => ({ p, pi, ph, n: num.get(ph) || 1 }));
    });
    const all = [];
    for (let r = 0; all.length < want && lists.some(l => l[r]); r++) lists.forEach(l => { if (l[r] && all.length < want) all.push(l[r]); });
    return all;
  }

  function feHTML(it, side) {
    const { esc, pad2, placeOf } = api, pl = placeOf(it.p), n = it.n;
    const name = (pl.en || it.p.title || '').toUpperCase();
    return `<div class="sg-fe sg-row"><span><b>${n}</b> ▸ ${n}A</span><span>${esc(name)}</span><span>${n + 1} ▸</span></div>` +
      `<div class="sg-fe sg-col ${side < 0 ? 'r' : 'l'}"><span>${pad2(n)}</span><i></i><span>${esc(pl.big)}</span>${pl.coords ? `<i></i><span>${esc(pl.coords)}</span>` : ''}</div>`;
  }

  function html(a) {
    api = a;
    const { esc, content } = api, site = content.site || {};
    const list = pick(); if (!list.length) return '';
    const bg = BGS.find(b => b.k === stored()) || BGS[0];
    return `
    <section class="sg" id="sg" data-bg="${bg.k}">
      <div class="sg-stick">
        <div class="sg-veil"></div>
        <canvas class="sg-dust back" aria-hidden="true"></canvas>
        <div class="sg-stage"><div class="sg-world">
          ${list.map((it, i) => `<figure class="sg-it" data-i="${i}"><div class="sg-ph"><img src="${esc(it.ph.thumb || it.ph.mid || it.ph.src)}" alt="${esc(it.ph.caption || '')}" draggable="false" decoding="async" style="object-position:${(it.ph.focus || [50, 50]).join('% ')}%"></div></figure>`).join('')}
        </div></div>
        <canvas class="sg-dust front" aria-hidden="true"></canvas>
        <div class="sg-top"><span>A photographic record</span><i></i><span>${esc(site.title || '')}</span></div>
        <div class="sg-info" aria-live="polite"></div>
        <div class="sg-aim" aria-hidden="true"><i></i></div>
        <div class="sg-foot">
          <span class="sg-hint">Hover a photograph · scroll to go deeper</span>
          <button class="sg-gyro" type="button" hidden aria-label="Tilt the phone to look around"><i></i>Tilt · 转动</button>
          <div class="sg-bgs" role="group" aria-label="Room colour">${BGS.map(b => `<button type="button" data-bg="${b.k}" style="--c:${b.c}" aria-label="${b.k}"${b === bg ? ' class="on"' : ''}><i></i><span>${b.zh}</span></button>`).join('')}</div>
        </div>
      </div>
    </section>`;
  }

  // place every photograph in the room: two loose walls either side of a corridor, at even steps in depth
  function layout() {
    if (look) return layoutLook();
    const vw = innerWidth, vh = innerHeight, narrow = vw <= 760, rnd = seeded(41);
    const list = pick(), N = items.length, base = narrow ? vw * 0.66 : Math.min(390, vw * 0.28);
    lens = narrow ? 1900 : 1100;
    const stage = el && el.querySelector('.sg-stage'); if (stage) stage.style.perspective = lens + 'px';
    items.forEach((it, i) => {
      it.data = list[i] || it.data;
      const side = i % 2 ? 1 : -1, ph = it.data.ph, ar = ph.w && ph.h ? ph.w / ph.h : 1.5;
      if (narrow) {
        // phones, portrait (Dec 13 2026): a tall, narrow room. The two walls stand close to the edges of the screen
        // and the photographs hang on them in five heights instead of three, small enough (landscape long side ≈ 40 %
        // of the width, portrait short side ≈ 29 %) that the corridor down the middle stays open to look along.
        const w = (ar >= 1 ? vw * 0.40 : vw * 0.29) * (0.88 + rnd() * 0.24), h = w / ar;
        it.w = w; it.h = h; it.side = side;
        const lane = [0, 2, 4, 1, 3][Math.floor(i / 2) % 5];   // neighbours on the same wall never hang at the next height, so they overlap less
        it.x = side * (vw * 0.5 - w * 0.3 - vw * rnd() * 0.08);   // the nearest ones pass out past the edges of the screen
        it.y = ((lane - 2) * 0.2 + (rnd() - 0.5) * 0.08) * vh;
        it.z0 = (i / N) * DEPTH + rnd() * (DEPTH / N) * 0.6;
        it.ry = -side * (12 + rnd() * 12);
        it.el.style.width = w.toFixed(0) + 'px'; it.el.style.height = h.toFixed(0) + 'px';
        it.el.insertAdjacentHTML('beforeend', it.fe ? '' : feHTML(it.data, side)); it.fe = true;
        return;
      }
      // desktop (owner, Dec 2026): at the front of the room a landscape is 25 % of the screen width on its long side,
      // a portrait 20 % on its short side. Phones keep the looser sizes.
      const w = narrow ? base * (0.75 + rnd() * 0.5) * (ar < 1 ? 0.78 : 1) : vw * (ar >= 1 ? 0.25 : 0.20), h = w / ar;
      if (!narrow) rnd();   // keep the rest of the seeded layout where it was
      it.w = w; it.h = h; it.side = side;
      // lanes: high, middle and low on each wall, so photographs rarely cover one another
      const lane = Math.floor(i / 2) % 3;
      it.x = side * (narrow ? vw * (0.18 + rnd() * 0.22) : vw * (0.24 + rnd() * 0.3));
      it.y = ((lane - 1) * 0.36 + (rnd() - 0.5) * 0.16) * vh * (narrow ? 1.1 : 1);
      it.z0 = (i / N) * DEPTH + rnd() * (DEPTH / N) * 0.6;
      it.ry = -side * (6 + rnd() * 16);
      it.el.style.width = w.toFixed(0) + 'px'; it.el.style.height = h.toFixed(0) + 'px';
      it.el.insertAdjacentHTML('beforeend', it.fe ? '' : feHTML(it.data, side)); it.fe = true;
    });
  }

  // ---------- dust in the room ----------
  // Motes of light that share the photographs' space: same depth, same forward drift, same camera turn, so they
  // make the depth readable between the pictures. Far ones are fine points; near ones grow into soft out-of-focus
  // discs. Motes far away are drawn behind the photographs, the nearest few in front of them. When the room
  // moves fast (the fly-in from the loading screen) they stretch into streaks.
  const Dust = (() => {
    let back, front, bx, fx, W = 0, H = 0, dpr = 1, motes = [], ink = '236,232,223', lastT = -1, sprite = null;
    function setup(root) {
      back = root.querySelector('.sg-dust.back'); front = root.querySelector('.sg-dust.front');
      bx = back.getContext('2d'); fx = front.getContext('2d');
      size(); colour();
    }
    function size() {
      if (!back) return;
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      for (const c of [back, front]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const n = W <= 760 ? 200 : 420;
      motes = Array.from({ length: n }, () => ({
        x: (Math.random() * 2 - 1) * W * 0.9, y: (Math.random() * 2 - 1) * H * 0.75, z0: Math.random() * DEPTH,
        r: 0.8 + Math.random() * Math.random() * 2.4, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.5, a: 0.5 + Math.random() * 0.5,
        // each mote has its own pace: some drift slower than the photographs, some overtake them
        k: Math.random() < 0.5 ? 0.35 + Math.random() * 0.6 : 1.1 + Math.random() * 0.9,
        px: NaN, py: NaN,
      }));
    }
    function colour() {
      if (!el) return;
      const c = getComputedStyle(el).getPropertyValue('--sg-ink').trim(), m = c.match(/^#([0-9a-f]{6})$/i);
      ink = m ? [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16)).join(',') : '236,232,223';
      // a soft disc, drawn once, for motes close to the eye
      sprite = document.createElement('canvas'); sprite.width = sprite.height = 64;
      const g = sprite.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${ink},.7)`); gr.addColorStop(0.4, `rgba(${ink},.3)`); gr.addColorStop(1, `rgba(${ink},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    function draw(T, dt, t) {
      if (!back || !W) return;
      const ry = cx * 7 * Math.PI / 180, rx = -cy * 5 * Math.PI / 180, sy = Math.sin(ry), cyy = Math.cos(ry), sx = Math.sin(rx), cxx = Math.cos(rx);
      const fast = Math.min(1, Math.max(0, (v - 220) / 1600)), dim = hov ? 0.45 : 1;
      for (const c of [bx, fx]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); }
      bx.fillStyle = fx.fillStyle = `rgb(${ink})`; bx.lineCap = fx.lineCap = 'round';
      for (const m of motes) {
        let z = ((m.z0 + T * m.k) % DEPTH + DEPTH) % DEPTH - DEPTH + NEAR;
        const far = Math.min(1, (z + DEPTH * 0.55) / (DEPTH * 0.2)), near = Math.min(1, Math.max(0, (NEAR + 200 - z) / 300));
        const o = Math.min(far, near) * m.a * dim;
        // a little float of their own
        const x0 = m.x + Math.sin(t / 1000 * m.sp + m.ph) * 14, y0 = m.y + Math.cos(t / 1300 * m.sp + m.ph) * 10;
        // the same camera turn as the photographs (rotateY after rotateX, about the room's centre)
        const y1 = y0 * cxx - z * sx, z1 = y0 * sx + z * cxx;
        const x2 = x0 * cyy + z1 * sy, z2 = -x0 * sy + z1 * cyy;
        if (o <= 0.01 || z2 > lens - 40) { m.px = NaN; continue; }
        const k = lens / (lens - z2), X = W / 2 + x2 * k, Y = H / 2 + y1 * k;
        if (X < -60 || X > W + 60 || Y < -60 || Y > H + 60) { m.px = NaN; continue; }
        const c = z2 > -520 ? fx : bx, rad = m.r * k;
        if (fast > 0 && m.px === m.px) {
          // a streak back towards where it was, never longer than 110 px whatever the frame rate
          let dx = m.px - X, dy = m.py - Y; const len = Math.hypot(dx, dy), cap = 110 * fast;
          if (len > cap) { dx *= cap / len; dy *= cap / len; }
          c.globalAlpha = o * 0.42; c.strokeStyle = `rgb(${ink})`; c.lineWidth = Math.max(0.5, Math.min(1.6, rad * 0.6));
          c.beginPath(); c.moveTo(X + dx, Y + dy); c.lineTo(X, Y); c.stroke();
        } else if (rad > 2.4) {
          const d = rad * 5; c.globalAlpha = o * Math.min(1, 6 / rad); c.drawImage(sprite, X - d / 2, Y - d / 2, d, d);
        } else {
          c.globalAlpha = o * (0.6 + Math.min(0.4, rad * 0.3)); c.beginPath(); c.arc(X, Y, Math.max(0.5, rad), 0, 6.283); c.fill();
        }
        m.px = X; m.py = Y;
      }
      bx.globalAlpha = fx.globalAlpha = 1;
    }
    return { setup, size, colour, draw };
  })();

  function setup(view, a) {
    api = a; cancelAnimationFrame(raf); raf = 0; hov = null;
    el = view.querySelector('#sg'); if (!el) return;
    stick = el.querySelector('.sg-stick'); world = el.querySelector('.sg-world'); info = el.querySelector('.sg-info');
    items = [...el.querySelectorAll('.sg-it')].map(e => ({ el: e, data: null, o: -1 }));
    look = isLook(); el.classList.toggle('look', look); gazeIt = null; dragYaw = 0;
    layout();
    Dust.setup(el);
    items.forEach(it => {
      it.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !look) setHov(it); });
      it.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hov === it) setHov(null); });
      it.el.addEventListener('click', e => {
        e.stopPropagation();
        if (look) tapAt = performance.now();
        if (!fine() && hov !== it) { setHov(it); return; }   // a phone: the first tap shows the album, the second enters
        api.go('/photo/' + it.data.p.slug);
      });
    });
    el.addEventListener('click', () => setHov(null));
    setupLook();
    el.querySelectorAll('.sg-bgs button').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); const bg = BGS.find(x => x.k === b.dataset.bg);
      el.dataset.bg = bg.k; room(bg); Dust.colour();
      el.querySelectorAll('.sg-bgs button').forEach(x => x.classList.toggle('on', x === b));
      try { localStorage.setItem('sg-bg', bg.k); } catch (err) { /* private mode */ }
    }));
    room(BGS.find(b => b.k === el.dataset.bg) || BGS[0]);
    setupRest(view);
    if (io) io.disconnect();
    io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 });
    io.observe(el);
    lastT = 0; raf = requestAnimationFrame(tick);
    requestAnimationFrame(() => el && el.classList.add('ready'));
  }

  function setHov(it) {
    if (it === hov) return;
    if (hov) hov.el.classList.remove('on');
    hov = it; el.classList.toggle('hov', !!it);
    if (!it) { info.classList.remove('show'); return; }
    it.el.classList.add('on');
    // the display copy, sharper than the thumbnail, once you look at it closely
    const im = it.el.querySelector('img'), ph = it.data.ph;
    if (ph.mid && !im.dataset.up) { im.dataset.up = 1; const pre = new Image(); pre.onload = () => { im.src = ph.mid; }; pre.src = ph.mid; }
    const { esc, pad2, placeOf, capRich, isCJK, countOf, projects } = api, p = it.data.p, pl = placeOf(p);
    info.classList.remove('show'); void info.offsetWidth;
    info.innerHTML = `
      <div class="sg-i-top"><span>Album ${pad2(it.data.pi + 1)} / ${pad2(projects.length)}</span><i></i><span>${pad2(countOf(p))} frames</span></div>
      <div class="sg-i-big${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</div>
      ${pl.en ? `<div class="sg-i-en">${esc(pl.en)}</div>` : ''}
      ${ph.caption ? `<div class="sg-i-cap"><b>${pad2(it.data.n)}</b>${capRich(ph.caption)}</div>` : ''}
      <div class="sg-i-go">${pl.big !== p.title ? esc(p.title) + ' · ' : ''}Enter album ↗</div>`;
    info.classList.add('show');
    hovT = performance.now();
  }

  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('resize', () => {
    if (!el || !el.isConnected) return;
    const m = isLook();   // turning the phone (or reshaping the window) swaps room <-> look-around on the spot
    if (m !== look) { look = m; el.classList.toggle('look', m); setHov(null); gazeIt = null; items.forEach(it => { it.o = -1; }); world.style.transform = ''; }
    layout(); Dust.size();
  });

  function tick(t) {
    if (!el || !el.isConnected) { raf = 0; if (io) io.disconnect(); return; }
    raf = requestAnimationFrame(tick);
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
    if (document.hidden) return;
    const vw = innerWidth, vh = innerHeight, r = el.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
    const target = api.reduceMotion ? 0 : (hov ? 5 : 64);   // a chosen photograph still drifts towards you, very slowly
    v += (target - v) * Math.min(1, dt * (hov ? 4 : 1.2));
    travel += v * dt;
    cx += (mx - cx) * Math.min(1, dt * 2.4); cy += (my - cy) * Math.min(1, dt * 2.4);
    if (look) { tickLook(t, dt, vw, vh, r); return; }
    const T = travel + scrollP * DEPTH * 0.55;
    rest(vh);
    // the dust keeps drifting forward as you read on below the gallery
    Dust.draw(T + Math.max(0, vh - r.bottom) * 1.1, dt, t);
    if (!visible) return;
    // at the end of the gallery the photographs dissolve into the distance and the room is left empty
    // (phones: they stay, and the room scrolls away with them, so no empty screen comes before the index)
    const q = vw <= 760 ? 0 : Math.min(1, Math.max(0, (scrollP - 0.68) / 0.3)), keep = 1 - q * q * (3 - 2 * q);
    if (keep !== el._keep) { el._keep = keep; chrome.forEach(c => { c.style.opacity = keep; }); }
    // the camera: a slight turn towards the mouse; scrolling flies further in
    world.style.transform = `translateZ(0) rotateY(${(cx * 7).toFixed(2)}deg) rotateX(${(-cy * 5).toFixed(2)}deg)`;
    for (const it of items) {
      let z = ((it.z0 + T) % DEPTH + DEPTH) % DEPTH - DEPTH + NEAR;
      const far = Math.min(1, (z + DEPTH * 0.4) / (DEPTH * 0.15)), near = Math.min(1, Math.max(0, (NEAR - 140 - z) / 420));
      let o = Math.max(0, Math.min(far, near));   // only the nearer half of the room is lit
      if (it === hov) { o = Math.max(o, 0.98); }
      o = Math.round(o * keep * 100) / 100;
      it.el.style.transform = `translate3d(${(it.x - it.w / 2).toFixed(1)}px,${(it.y - it.h / 2).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${it.ry.toFixed(1)}deg)`;
      if (o !== it.o) { it.o = o; it.el.style.opacity = o; it.el.style.pointerEvents = o > 0.35 ? '' : 'none'; it.el.style.visibility = o ? '' : 'hidden'; }
    }
    if (hov && info.classList.contains('show')) placeInfo(vw, vh);
  }

  // ---------- the room around you (Dec 13 2026): 时空画廊 on tall screens ----------
  // Screens taller than wide (isLook): the photographs hang all around you on a curved wall (±80° to either side, five
  // heights) and still drift towards you. The phone is a window into the room: turning or tilting it turns your view
  // (gyroscope, deviceorientation — iPhones ask once, through the "Tilt to look" button), dragging sideways does the
  // same, and when nothing moves it the view sways slowly by itself. The ring in the middle of the screen is your gaze:
  // hold a photograph in it for a moment and it lights up with its album underneath; a tap enters.
  // A deck version (one photograph at a time) was tried first and rejected: .backups/deck-demo/.
  let look = false, tapAt = -1e9, aim = null, gyroBtn = null, yaw = 0, pitch = 0, dragYaw = 0, lastIn = -1e9, gazeIt = null, gazeT = 0;
  const G = { on: false, a0: null, b0: 0, yaw: 0, pitch: 0 };
  // phones and tablets held upright only (a touch screen, taller than wide); every mouse screen keeps the room (owner)
  const touch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const isLook = () => innerWidth / innerHeight < 0.75 && touch();
  const EYE = 1100;   // the CSS perspective: where the eye stands
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function layoutLook() {
    const vw = innerWidth, vh = innerHeight, rnd = seeded(77), N = items.length, list = pick();
    lens = EYE; const stage = el && el.querySelector('.sg-stage'); if (stage) stage.style.perspective = EYE + 'px';
    items.forEach((it, i) => {
      it.data = list[i] || it.data;
      const ph = it.data.ph, ar = ph.w && ph.h ? ph.w / ph.h : 1.5, side = i % 2 ? 1 : -1;
      const w = (ar >= 1 ? vw * 0.5 : vw * 0.36) * (0.85 + rnd() * 0.3), h = w / ar;
      it.w = w; it.h = h; it.side = side;
      it.th = (((i * 0.618034) % 1) * 2 - 1) * 62;   // angle around you, spread evenly (golden ratio)
      it.y = ([0, 2, 4, 1, 3][i % 5] - 2) * 0.17 * vh + (rnd() - 0.5) * 0.05 * vh;
      it.z0 = (i / N) * DEPTH + rnd() * (DEPTH / N) * 0.5;
      it.el.style.width = w.toFixed(0) + 'px'; it.el.style.height = h.toFixed(0) + 'px';
      it.el.insertAdjacentHTML('beforeend', it.fe ? '' : feHTML(it.data, side)); it.fe = true;
    });
  }
  // the gyroscope: turning the phone (compass) and tilting it left/right turn the view; tilting it back looks up
  const wrap = a => ((a + 540) % 360) - 180;
  function onTilt(e) {
    if (e.beta == null) return;
    G.on = true; lastIn = performance.now();
    if (gyroBtn && !gyroBtn.hidden) gyroBtn.hidden = true;
    if (G.a0 == null) { G.a0 = e.alpha || 0; G.b0 = e.beta; }
    G.yaw = -wrap((e.alpha || 0) - G.a0) + (e.gamma || 0) * 1.1;
    G.pitch = (e.beta - G.b0) * 0.7;
    G.b0 += (e.beta - G.b0) * 0.004;   // slowly forgets how the phone is held, so the view drifts back level
  }
  let tiltBound = false;
  function bindTilt() { if (tiltBound) return; tiltBound = true; addEventListener('deviceorientation', onTilt); }
  function setupLook() {
    aim = el.querySelector('.sg-aim'); gyroBtn = el.querySelector('.sg-gyro');
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {   // iPhone: needs a tap to ask
      gyroBtn.hidden = !!G.on;
      gyroBtn.addEventListener('click', e => {
        e.stopPropagation();
        DOE.requestPermission().then(s => { if (s === 'granted') { bindTilt(); gyroBtn.hidden = true; } }).catch(() => { gyroBtn.hidden = true; });
      });
    } else if (DOE) bindTilt();
    // drag sideways to look around (vertical moves still scroll the page)
    const st = el.querySelector('.sg-stick'); let px = null, moved = 0;
    st.addEventListener('pointerdown', e => { if (look) { px = e.clientX; moved = 0; } });
    addEventListener('pointermove', e => {
      if (px == null || !look) return;
      const dx = e.clientX - px; px = e.clientX; moved += Math.abs(dx);
      dragYaw = clamp(dragYaw - dx / innerWidth * 80, -75, 75); lastIn = performance.now();
    }, { passive: true });
    const up = () => { px = null; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    st.addEventListener('click', e => { if (moved > 12) { e.stopPropagation(); e.preventDefault(); } moved = 0; }, true);   // a drag is not a tap
  }
  function tickLook(t, dt, vw, vh, r) {
    const T = travel + scrollP * DEPTH * 0.35;
    rest(vh);
    Dust.draw(T + Math.max(0, vh - r.bottom) * 1.1, dt, t);
    if (!visible) return;
    if (el._keep !== 1) { el._keep = 1; chrome.forEach(c => { c.style.opacity = 1; }); }
    // where you look: gyroscope + drag + the mouse (tall desktop windows); idle → a slow sway
    const idle = performance.now() - lastIn > 4000 && !G.on;
    const sway = idle && !api.reduceMotion ? Math.sin(t / 1000 * 0.11) * 24 : 0;
    const yT = clamp(G.yaw + dragYaw + sway + cx * 40, -75, 75), pT = clamp(G.pitch - cy * 14, -24, 24);
    const k0 = Math.min(1, dt * 4); yaw += (yT - yaw) * k0; pitch += (pT - pitch) * k0;
    world.style.transform = `translateZ(${EYE}px) rotateX(${pitch.toFixed(2)}deg) rotateY(${yaw.toFixed(2)}deg)`;
    const sp = Math.sin(pitch * Math.PI / 180), cp = Math.cos(pitch * Math.PI / 180);
    let best = null, bd = 1e9;
    for (const it of items) {
      const z = ((it.z0 + T) % DEPTH + DEPTH) % DEPTH - DEPTH + NEAR;   // the drift, as in the room
      const dist = 380 - z * 0.42;                                     // ≈ 330 (passing you) … 4500 (far)
      const th = it.th * Math.PI / 180, rel = (it.th - yaw) * Math.PI / 180;
      const y = it.y * (0.55 + 0.45 * Math.min(2.4, dist / EYE));
      const far = clamp((4500 - dist) / 1100, 0, 1), near = clamp((dist - 420) / 380, 0, 1), side = clamp((Math.cos(rel) - 0.3) / 0.3, 0, 1);
      let o = Math.min(far, near) * side;
      if (it === hov) o = Math.max(o, side > 0 ? 0.98 : 0);
      o = Math.round(o * 100) / 100;
      if (o > 0) it.el.style.transform = `translate3d(${(dist * Math.sin(th) - it.w / 2).toFixed(1)}px,${(y - it.h / 2).toFixed(1)}px,${(-dist * Math.cos(th)).toFixed(1)}px) rotateY(${(-it.th).toFixed(1)}deg)`;
      if (o !== it.o) { it.o = o; it.el.style.opacity = o; it.el.style.pointerEvents = o > 0.35 ? '' : 'none'; it.el.style.visibility = o ? '' : 'hidden'; }
      if (o < 0.6) continue;
      // gaze: where its centre lands on the screen
      const xr = dist * Math.sin(rel), zr = -dist * Math.cos(rel);
      const y2 = y * cp - zr * sp, z2 = y * sp + zr * cp, k = EYE / -z2;
      if (!(k > 0)) continue;
      const X = xr * k, Y = y2 * k, inside = it.w * k > vw * 0.26 && Math.abs(X) < it.w * k / 2 && Math.abs(Y) < it.h * k / 2;   // near enough to read
      const dd = Math.hypot(X, Y); if (inside && dd < bd) { bd = dd; best = it; }
    }
    // hold a photograph in the ring for a moment → it lights up with its album
    if (best !== gazeIt) { gazeIt = best; gazeT = 0; }
    else gazeT += dt;
    const g = gazeIt ? Math.min(1, gazeT / 0.9) : 0;
    aim.style.setProperty('--g', g.toFixed(3));
    aim.classList.toggle('on', !!gazeIt);
    if (gazeIt && g >= 1 && hov !== gazeIt) setHov(gazeIt);
    else if (!gazeIt && hov && gazeT > 1.2 && performance.now() - tapAt > 4000) setHov(null);
    if (hov && info.classList.contains('show')) placeInfo(vw, vh);
  }

  function placeInfo(vw, vh) {
    if (vw <= 760) { info.style.transform = ''; return; }
    const r = hov.el.querySelector('.sg-ph').getBoundingClientRect(), W = info.offsetWidth, H = info.offsetHeight;
    const right = r.left + r.width / 2 < vw / 2;
    let x = right ? r.right + 56 : r.left - 56 - W;
    x = Math.max(24, Math.min(vw - W - 24, x));
    const y = Math.max(96, Math.min(vh - H - 80, r.top + r.height * 0.1));
    info.style.transform = `translate3d(${x.toFixed(0)}px,${y.toFixed(0)}px,0)`;
  }

  // ---------- the rest of the home page, in the same room ----------
  // No paper after the gallery: the room carries on. The dust keeps drifting, the introduction lights up word by
  // word, the index lists the albums (hovering one shows its cover floating beside the cursor), and then each album
  // hangs in the room as one large framed photograph with film-edge type, turned a little until it reaches the
  // middle of the screen, with a few of its other photographs floating at other depths around it.
  let chrome = [], albums = [], peek = null, revealIO = null, aura = null, auraOf = null, auraOn = -1;
  const tints = new Map();
  function room(bg) {
    document.body.dataset.room = bg.k;
    [el, ...document.querySelectorAll('#view .rm')].forEach(x => x.toggleAttribute('data-onlight', bg.light));
  }
  function feFor(p, n, side) {
    const { esc, pad2, placeOf } = api, pl = placeOf(p), name = (pl.en || p.title || '').toUpperCase();
    return `<div class="sg-fe sg-row"><span><b>${n}</b> ▸ ${n}A</span><span>${esc(name)}</span><span>${n + 1} ▸</span></div>` +
      `<div class="sg-fe sg-col ${side}"><span>${pad2(n)}</span><i></i><span>${esc(pl.big)}</span>${pl.coords ? `<i></i><span>${esc(pl.coords)}</span>` : ''}</div>`;
  }
  function after(a) {
    api = a;
    const { esc, pad2, placeOf, capRich, isCJK, countOf, coverOf, kindOf, words, text, projects, content } = api, site = content.site || {};
    const intro = site.intro || site.tagline || '';
    const im = (ph, cls, big) => `<img class="${cls || ''}" src="${esc(big ? (ph.mid || ph.src) : (ph.thumb || ph.mid || ph.src))}" alt="${esc(ph.caption || '')}" loading="lazy" decoding="async" draggable="false" style="object-position:${(ph.focus || [50, 50]).join('% ')}%"${big && ph.mid ? ` onerror="if(this.getAttribute('src')!=='${esc(ph.src)}')this.src='${esc(ph.src)}'"` : ''}>`;
    let h = `
    <section class="rm rm-intro">
      <div class="rm-label rv"><span>Index</span><i></i><b>${pad2(projects.length)} albums</b></div>
      ${intro ? `<p class="statement words rm-statement">${words(intro)}</p>` : ''}
    </section>
    <section class="rm rm-albums">
      <div class="rm-aura" aria-hidden="true"><i class="b0"></i><i class="b1"></i><i class="b2"></i></div>`;
    projects.forEach((p, i) => {
      const c = coverOf(p); if (!c) return;
      const pl = placeOf(p), flip = i % 2 === 1, ar = c.w && c.h ? c.w / c.h : 1.5;
      const n = (p.photos || []).filter(x => kindOf(x) === 'image' && x.src).indexOf(c) + 1 || 1;
      h += `
      <a class="rm-al${flip ? ' flip' : ''}${ar < 1 ? ' tall' : ''}" id="proj-${esc(p.slug)}" href="/photo/${esc(p.slug)}" style="--ar:${ar.toFixed(3)}" data-tint="${esc(c.thumb || c.mid || c.src)}" data-i="${i}">
        <figure class="rm-ph"><div class="rm-img">${im(c, '', true)}<i class="rm-glare" aria-hidden="true"></i></div>${feFor(p, n, flip ? 'l' : 'r')}</figure>
        <div class="rm-tx">
          <div class="rm-top"><span>Album ${pad2(i + 1)} / ${pad2(projects.length)}</span><i></i><span>${esc(pl.coords)}</span></div>
          <h2 class="plate-big rm-big${isCJK(pl.big) ? ' cjk' : ''} t-${/^[a-z]+$/.test(p.theme || '') ? p.theme : 'plain'}">${esc(pl.big)}</h2>
          ${pl.en ? `<div class="rm-en">${esc(pl.en)}</div>` : ''}
          ${c.caption ? `<div class="rm-cap">${capRich(c.caption)}</div>` : ''}
          <div class="rm-meta"><span>${pad2(countOf(p))} frames</span>${pl.big !== p.title ? `<span>${esc(p.title)}</span>` : ''}</div>
          <span class="rm-go">Enter album <b>↗</b></span>
        </div>
      </a>`;
    });
    const links = [];
    if (site.email) links.push(`<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`);
    if (site.instagram) {
      const ig = String(site.instagram).replace(/^@/, '');
      links.push(`<a href="${esc(/^https?:/.test(ig) ? ig : 'https://instagram.com/' + ig)}" target="_blank" rel="noopener">Instagram</a>`);
    }
    h += `
    </section>
    ${aboutHTML()}
    <footer class="rm rm-foot">
      <div class="rm-label rv"><span>Afterword</span><i></i><b>${esc(site.title || '')}</b></div>
      <p class="rm-foot-text rv">${text(site.footer || site.tagline || '')}</p>
      <div class="rm-foot-row rv"><nav>${links.join('')}</nav><a class="rm-up" href="/photo" data-up>Back into the room ↑</a></div>
    </footer>`;
    return h;
  }
  // about the photographer (Dec 2026): site.about (English and Chinese lines, written in the backstage), the name,
  // and a few facts counted from the albums themselves
  function aboutHTML() {
    const { esc, text, isCJK, placeOf, countOf, projects, content } = api, site = content.site || {};
    const about = String(site.about || '').trim(); if (!about) return '';
    const L = about.split(/\n+/).map(t => t.trim()).filter(Boolean);
    const en = L.filter(t => !isCJK(t)), zh = L.filter(isCJK);
    const name = site.author || String(site.title || '').replace(/\s*photograph(y|s)\s*$/i, '').trim() || site.title || '';
    const frames = projects.reduce((n, p) => n + countOf(p), 0);
    const places = projects.map(p => placeOf(p).en || p.title).filter((x, i, a) => x && a.indexOf(x) === i);
    return `
    <section class="rm rm-about" id="about">
      <div class="rm-label rv"><span>About</span><i></i><b>The photographer</b></div>
      <div class="rm-ab">
        <div class="rv">
          <h2 class="rm-ab-name">${esc(name)}</h2>
          <div class="rm-ab-role">${esc(site.role || 'Photographer')}</div>
        </div>
        <div>
          <p class="rm-ab-text rv">${en.map(t => text(t)).join('<br>')}${zh.length ? `<span class="zh">${zh.map(t => esc(t)).join('<br>')}</span>` : ''}</p>
          <div class="rm-ab-facts rv"><span><b>${String(projects.length).padStart(2, '0')}</b>Albums</span><span><b>${frames}</b>Frames</span><span><b>${places.length}</b>Places</span></div>
          <p class="rm-ab-places rv">${places.map(esc).join(' · ')}</p>
        </div>
      </div>
    </section>`;
  }
  function setupRest(view) {
    chrome = [...el.querySelectorAll('.sg-top, .sg-foot, .sg-dust.front')];
    albums = [...view.querySelectorAll('.rm-al')].map(e => ({ el: e, p: 9 }));
    aura = view.querySelector('.rm-aura'); auraOf = null; auraOn = -1;
    peek = view.querySelector('.rm-peek');
    if (revealIO) revealIO.disconnect();
    revealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { threshold: 0.2 });
    view.querySelectorAll('.rm .rv').forEach(x => revealIO.observe(x));
    const up = view.querySelector('[data-up]');
    if (up) up.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
    // the index: the hovered album's cover floats beside the cursor
    if (peek && fine()) {
      const img = peek.querySelector('img'); let px = 0, py = 0;
      view.querySelectorAll('.rm-list a').forEach(a => {
        a.addEventListener('pointerenter', () => { if (a.dataset.peek) { img.src = a.dataset.peek; peek.classList.add('on'); } });
        a.addEventListener('pointerleave', () => peek.classList.remove('on'));
        a.addEventListener('pointermove', e => {
          const r = peek.parentElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          const tilt = Math.max(-8, Math.min(8, (x - px) * 0.6)); px = x; py = y;
          peek.style.transform = `translate3d(${x + 36}px,${y - 90}px,0) rotate(${tilt.toFixed(1)}deg)`;
        });
      });
    }
  }
  // each album frame: --p is where it sits on the screen (-1 below … 0 centred … 1 above), --a = |p|
  function rest(vh) {
    let cur = null, best = 2;
    for (const a of albums) {
      const r = a.el.getBoundingClientRect();
      if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) continue;
      const p = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / (vh * 0.9) * -1));
      if (Math.abs(p) < best) { best = Math.abs(p); cur = a; }
      if (api.reduceMotion) continue;
      const k = Math.round(p * 1000) / 1000;
      if (k !== a.p) { a.p = k; a.el.style.setProperty('--p', k); a.el.style.setProperty('--a', Math.abs(k)); }
    }
    // 星云 behind the albums: on while an album is near the middle, in that album's own colour
    const on = cur && best < 0.85 ? 1 : 0;
    if (aura && on !== auraOn) { auraOn = on; aura.classList.toggle('on', !!on); }
    if (aura && cur && cur !== auraOf) { auraOf = cur; tintFor(cur.el.dataset.tint, api.projects[+cur.el.dataset.i], c => { if (auraOf === cur) paint(c); }); }
  }

  // ---------- 星云 Nebula (owner's name, Dec 10 2026) ----------
  // The soft glow behind the albums. Rule (owner): only the album's main colour and its close neighbours on the colour
  // wheel — never a complementary colour — kept fairly pure. The main colour is the album's character, not
  // necessarily the cover's: Beijing is red. Order: the album's "nebula" field (#hex, backstage) → NEBULA by page
  // style → the cover's strongest colour family.
  const NEBULA = {
    beijing: '#b8322a',   // 宫墙红 palace-wall red
    huizhou: '#2f7f86',   // 黛青 ink-teal of tiles, ponds and hills
    paris: '#4a5fa8',     // blue hour over the zinc roofs
    dian: '#2f4fa0', caiyun: '#2f4fa0', yunnan: '#2f4fa0', indigo: '#2f4fa0',   // 扎染 indigo
    xinjiang: '#c27a2c',  // 戈壁 ochre
    fuji: '#3f78c0',      // Fuji sky blue
    alps: '#3f9a6a',      // alpine meadow green
    lingyin: '#c7962e',   // incense gold of the temple
    london: '#3a5d9c',    // the Thames at dusk
    downs: '#6f9a3c',     // chalk-down grass
    suzhou: '#3f9686',    // canal celadon
    astra: '#5a4fb0',     // night-sky violet
  };
  const hexHSL = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return null; const n = parseInt(m[1], 16); return hsl(n >> 16, (n >> 8) & 255, n & 255); };
  function nebula([h, sat]) {
    const S = Math.round(Math.max(0.55, Math.min(0.8, sat)) * 100);
    return [`hsl(${Math.round(h)} ${S}% 50%)`, `hsl(${Math.round((h + 344) % 360)} ${S}% 44%)`, `hsl(${Math.round((h + 18) % 360)} ${Math.max(45, S - 8)}% 58%)`];
  }
  function tintFor(src, proj, done) {
    const key = (proj && proj.id) || src; if (!key) return;
    if (tints.has(key)) { const t = tints.get(key); if (t) done(t); return; }
    const fixed = proj && (hexHSL(proj.nebula) || hexHSL(NEBULA[proj.theme]));
    if (fixed) { const t = nebula(fixed); tints.set(key, t); done(t); return; }
    if (!src) return;
    tints.set(key, null);
    const im = new Image();
    im.onload = () => {   // no colour set: the cover's strongest colour family (hue buckets, weighted by saturation)
      const B = Array.from({ length: 12 }, () => ({ r: 0, g: 0, b: 0, w: 0 }));
      try {
        const cv = document.createElement('canvas'); cv.width = cv.height = 32;
        const c2 = cv.getContext('2d', { willReadFrequently: true }); c2.drawImage(im, 0, 0, 32, 32);
        const d = c2.getImageData(0, 0, 32, 32).data;
        for (let i = 0; i < d.length; i += 4) {
          const [h, sat, l] = hsl(d[i], d[i + 1], d[i + 2]);
          if (sat < 0.12 || l < 0.08 || l > 0.94) continue;
          const w = sat * sat * (1 - Math.abs(l - 0.5)), k = Math.floor(h / 30) % 12;
          B[k].r += d[i] * w; B[k].g += d[i + 1] * w; B[k].b += d[i + 2] * w; B[k].w += w;
        }
      } catch (e) { return; }
      const top = B.filter(x => x.w > 0).sort((a, b) => b.w - a.w)[0];
      const t = nebula(top ? hsl(top.r / top.w, top.g / top.w, top.b / top.w) : [30, 0.6, 0.5]);
      tints.set(key, t); done(t);
    };
    im.src = src;
  }
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx2 = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx2 + mn) / 2, d = mx2 - mn;
    if (!d) return [30, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = mx2 === r ? ((g - b) / d) % 6 : mx2 === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  }
  function paint(t) { t.forEach((c, i) => aura.style.setProperty('--c' + i, c)); }

  // called by the loading screen as the viewer flies in: start at speed, then the usual easing slows it to a drift
  function warp() { if (el && el.isConnected && !api.reduceMotion) { v = 5600; lastT = 0; } }

  return { html, after, setup, warp };
})();
