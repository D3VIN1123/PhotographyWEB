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
  const HALL = { k: 'hall', c: '#16130f', light: false };
  const DEPTH = 10000, NEAR = 120, PERSP = 900;
  let lens = 1100;   // camera perspective in px (CSS perspective of .sg-stage, the dust uses the same); phones see deeper
  let api, el, stick, world, info, items = [], raf = 0, lastT = 0, travel = 0, v = 0, scrollP = 0;
  let mx = 0, my = 0, cx = 0, cy = 0, hov = null, hovT = 0, visible = true, io = null;
  const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
  const stored = () => { try { return localStorage.getItem('sg-bg'); } catch (e) { return null; } };
  // landing switch (Dec 2026): 胶片集, the film hall (home-film.js; default since Dec 25) or the 时空集 room
  const MODES = [{ k: 'room', zh: '时空集', en: 'Room' }, { k: 'film', zh: '胶片集', en: 'Film' },
    { k: 'lake', zh: '镜湖', en: 'Still lake' }, { k: 'ripple', zh: '涟漪', en: 'Ripple' },   // home-water.js, one photograph at a time, on trial (Dec 29)
    { k: 'hills', zh: '万重山', en: 'Ten thousand mountains' }, { k: 'sea', zh: '明月', en: 'Moon over the sea' }, { k: 'fan', zh: '扇面', en: 'Folding fans' },   // home-many.js, pictures made of photographs, on trial (Dec 29)
    { k: 'day', zh: '一日', en: 'One day', off: true }, { k: 'all', zh: '万象', en: 'Everything', off: true }];   // same file; not in the switch, only by address (?hero=day, ?hero=all)
  const wet = m => m === 'lake' || m === 'ripple', WATER = { k: 'water', c: '#0b0d0f', light: false };
  const many = m => m === 'hills' || m === 'sea' || m === 'fan' || m === 'day' || m === 'all';
  // ?hero=lake (or ripple, film, room) opens that one, for this visit only
  const storedMode = () => { const q = new URLSearchParams(location.search).get('hero'); if (MODES.some(m => m.k === q)) return q; try { return localStorage.getItem('sg-mode'); } catch (e) { return null; } };
  const firstMode = () => { const m = storedMode(); return (wet(m) && waterOK) || (many(m) && manyOK) ? m : filmOK && m !== 'room' ? 'film' : 'room'; };
  const HINT = { room: ['Hover a photograph · scroll to go deeper', 'Tap a photograph'], film: ['Scroll to run the film · hover a frame', 'Scroll to run the film'],
    lake: ['Touch the water · drag to travel', 'Touch the water · swipe to travel'], ripple: ['Click anywhere to let a drop fall', 'Tap to let a drop fall'],
    sea: ['Move, and moon and tide follow · drag to sail', 'Tap the water · swipe to sail'], fan: ['Drag or click beside the fan for the next place', 'Swipe to turn the fan'],
    hills: ['Move along the ridges · drag to sail on', 'Tap a slip · swipe to sail on'], day: ['Move from first light to night', 'Scroll through the day'], all: ['Move over the wall', 'Scroll · slide a row'] };
  const hintFor = m => HINT[m][fine() ? 0 : 1];
  let after0 = null;   // the first block under the gallery
  let mode = 'room', filmOn = false, filmOK = false, waterOK = false, manyOK = false, filmHov = null, lastSY = 0;

  function seeded(n) { return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }

  // photographs from every album, interleaved so neighbours come from different places
  function pick(n) {
    const { projects: every, pool: projects, coverOf, kindOf } = api;   // pool: each photograph once (place albums before the 千字文 set)
    const want = n || (isPan() ? 30 : innerWidth <= 760 ? 24 : 40), per = Math.max(3, Math.ceil(want / Math.max(1, projects.length)));
    const lists = projects.map(p => { const pi = every.indexOf(p);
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
    const name = pl.lat.toUpperCase();
    return `<div class="sg-fe sg-row"><span><b>${n}</b> ▸ ${n}A</span><span>${esc(name)}</span><span>${n + 1} ▸</span></div>` +
      `<div class="sg-fe sg-col ${side < 0 ? 'r' : 'l'}"><span>${pad2(n)}</span><i></i><span>${esc(pl.big)}</span>${pl.coords ? `<i></i><span>${esc(pl.coords)}</span>` : ''}</div>`;
  }

  function html(a) {
    api = a;
    const { esc, content } = api, site = content.site || {};
    const list = pick(); if (!list.length) return '';
    filmOK = !!(window.FilmHall && FilmHall.supported());
    const bg = BGS.find(b => b.k === stored()) || BGS[0], md = (waterOK = !!(window.WaterHall && WaterHall.supported()), manyOK = !!(window.ManyHall && content.sheet && ManyHall.supported()), firstMode());
    return `
    <section class="sg${md === 'film' ? ' film' : wet(md) ? ' water ' + md : many(md) ? ' many ' + md : ''}" data-mode="${md}" id="sg" data-bg="${bg.k}">
      <div class="sg-stick">
        <div class="sg-veil"></div>
        <canvas class="sg-dust back" aria-hidden="true"></canvas>
        <div class="sg-stage"><div class="sg-world">
          ${list.map((it, i) => `<figure class="sg-it" data-i="${i}"><div class="sg-ph"><img src="${esc(it.ph.thumb || it.ph.mid || it.ph.src)}" alt="${esc(it.ph.caption || '')}" draggable="false" decoding="async" style="object-position:${(it.ph.focus || [50, 50]).join('% ')}%"></div></figure>`).join('')}
        </div></div>
        ${filmOK ? '<canvas class="sg-film" aria-hidden="true"></canvas>' : ''}
        ${waterOK ? '<canvas class="sg-water" aria-hidden="true"></canvas>' : ''}
        ${manyOK ? '<canvas class="sg-many" aria-hidden="true"></canvas>' : ''}
        <canvas class="sg-dust front" aria-hidden="true"></canvas>
        <div class="sg-top"><span>A photographic record</span><i></i><span>${esc(site.title || '')}</span></div>
        <div class="sg-info" aria-live="polite"></div>
        ${filmOK ? '<div class="fc" aria-live="polite"></div>' : ''}
        ${waterOK || manyOK ? '<div class="wt"><a class="wt-tx" aria-live="polite"></a><nav class="wt-idx" aria-label="Albums"></nav></div>' : ''}
        <div class="sg-foot">
          <span class="sg-hint">${hintFor(md)}</span>
          <div class="sg-ctl">
          ${filmOK || waterOK || manyOK ? `<div class="sg-mode" role="group" aria-label="Landing">${MODES.filter(m => (!m.off || m.k === md) && (m.k === 'room' || (wet(m.k) ? waterOK : many(m.k) ? manyOK : filmOK))).map(m => `<button type="button" data-mode="${m.k}" aria-label="${m.zh} ${m.en}"${m.k === md ? ' class="on"' : ''}><span>${m.zh}</span></button>`).join('')}</div>` : ''}
          <div class="sg-bgs" role="group" aria-label="Room colour">${BGS.map(b => `<button type="button" data-bg="${b.k}" style="--c:${b.c}" aria-label="${b.k}"${b === bg ? ' class="on"' : ''}><i></i><span>${b.zh}</span></button>`).join('')}</div>
          </div>
        </div>
      </div>
    </section>`;
  }

  // place every photograph in the room: two loose walls either side of a corridor, at even steps in depth
  function layout() {
    if (pan) return layoutPan();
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
      if (AlbumScenes.covers()) return;   // an album's own scene fills the screen
      if (!back || !W) return;
      const ry = cx * 7 * Math.PI / 180, rx = -cy * 5 * Math.PI / 180, sy = Math.sin(ry), cyy = Math.cos(ry), sx = Math.sin(rx), cxx = Math.cos(rx);
      const fast = Math.min(1, Math.max(0, (v - 220) / 1600)), dim = hov ? 0.45 : 1;
      for (const c of [bx, fx]) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); }
      bx.fillStyle = fx.fillStyle = `rgb(${ink})`; bx.lineCap = fx.lineCap = 'round';
      for (let i = 0, n = mode === 'film' ? motes.length * 0.55 | 0 : motes.length; i < n; i++) {
        const m = motes[i];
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
    pan = isPan(); el.classList.toggle('pan', pan); panV = 0;
    layout();
    Dust.setup(el);
    items.forEach(it => {
      it.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !pan) setHov(it); });
      it.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && hov === it) setHov(null); });
      it.el.addEventListener('click', e => {
        e.stopPropagation();
        if (!fine() && hov !== it) { setHov(it); return; }   // a phone: the first tap shows the album, the second enters
        api.go('/photo/' + it.data.p.slug);
      });
    });
    el.addEventListener('click', () => setHov(null));
    el.querySelectorAll('.sg-bgs button').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); const bg = BGS.find(x => x.k === b.dataset.bg);
      el.dataset.bg = bg.k; room(bg); Dust.colour();
      el.querySelectorAll('.sg-bgs button').forEach(x => x.classList.toggle('on', x === b));
      try { localStorage.setItem('sg-bg', bg.k); } catch (err) { /* private mode */ }
    }));
    room(BGS.find(b => b.k === el.dataset.bg) || BGS[0]);
    filmOn = false; filmHov = null; ptr.on = false; prints.clear(); lastSY = scrollY; Glide.reset(); pass.x = pass.v = 0;
    // the first covers are uncovered in the middle of the passage: have them decoded before
    if (el.classList.contains('film')) [...view.querySelectorAll('.rm-img img')].slice(0, 2).forEach(im => { im.loading = 'eager'; if (im.decode) im.decode().catch(() => {}); });
    after0 = view.querySelector('.rm-intro');
    setupWater(); setupMany();
    setMode(el.dataset.mode);
    el.querySelectorAll('.sg-mode button[data-mode]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); setMode(b.dataset.mode);
      try { localStorage.setItem('sg-mode', b.dataset.mode); } catch (err) { /* private mode */ }
    }));
    const fc = el.querySelector('.sg-film');
    if (fc) {
      fc.addEventListener('webglcontextlost', () => {
        if (!fc.isConnected) return;
        filmOK = filmOn = false;
        setMode('room');
        el.querySelectorAll('.sg-mode button[data-mode="film"]').forEach(x => x.remove());
      });
      fc.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; } }, { passive: true });
      fc.addEventListener('pointerleave', () => { ptr.on = false; });
      fc.addEventListener('click', e => {
        e.stopPropagation();
        const h = FilmHall.hit(e.clientX, e.clientY);
        if (!h) { showPrint(null); return; }
        if (!fine() && (!filmHov || filmHov.key !== h.key)) { showPrint(h); return; }   // phones: first tap shows the print, second enters
        api.go('/photo/' + h.it.p.slug);
      });
    }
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
    info.classList.remove('show'); void info.offsetWidth;
    info.innerHTML = cardHTML(it.data);
    info.classList.add('show');
    hovT = performance.now();
  }
  function cardHTML(d) {
    const { esc, pad2, placeOf, capRich, isCJK, countOf, projects, ui, frames } = api, p = d.p, ph = d.ph, pl = placeOf(p);
    return `
      <div class="sg-i-top"><span>${ui('Album')} ${pad2(d.pi + 1)} / ${pad2(projects.length)}</span><i></i><span>${frames(countOf(p))}</span></div>
      <div class="sg-i-big${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</div>
      ${pl.en ? `<div class="sg-i-en${isCJK(pl.en) ? ' cjk' : ''}">${esc(pl.en)}</div>` : ''}
      ${ph.caption ? `<div class="sg-i-cap"><b>${pad2(d.n)}</b>${capRich(ph.caption)}</div>` : ''}
      <div class="sg-i-go">${ui('Enter album')} ↗</div>`;
  }

  // ---------- the film hall (home-film.js) ----------
  function setMode(m) {
    if (many(m) && !(manyOK && ManyHall.setup(el.querySelector('.sg-many'), api, d => showPlace(mode === 'fan' && d ? covers().findIndex(x => x.p === d.p) : -1, d && { d }), paintHour, dyed))) { noMany(); m = 'film'; }
    if (m !== 'day' && m !== 'fan') ['--sg-bg', '--sg-ink', '--sg-ink-2'].forEach(k => document.body.style.removeProperty(k));
    if (wet(m) && !(waterOK && WaterHall.setup(el.querySelector('.sg-water'), api, covers(), showPlace))) { waterOK = false; m = 'film'; el.querySelectorAll('.sg-mode button[data-mode="lake"], .sg-mode button[data-mode="ripple"]').forEach(x => x.remove()); }
    if (m === 'film' && !filmOK) m = 'room';
    if (m === 'film' && !filmOn) {
      filmOn = FilmHall.setup(el.querySelector('.sg-film'), api, n => pick(n));
      if (!filmOn) { filmOK = false; m = 'room'; el.querySelectorAll('.sg-mode button[data-mode="film"]').forEach(x => x.remove()); }
    }
    mode = m; el.classList.toggle('film', m === 'film'); el.classList.toggle('water', wet(m)); el.classList.toggle('lake', m === 'lake'); el.classList.toggle('ripple', m === 'ripple');
    el.classList.toggle('many', many(m)); ['hills', 'sea', 'fan', 'day', 'all'].forEach(k => el.classList.toggle(k, m === k));
    const tx = el.querySelector('.wt-tx'); if (tx) { clearTimeout(placeT); tx.innerHTML = ''; tx.classList.remove('on'); }
    el.classList.remove('ran', 'over-photo', 'entering', 'ink-dark'); stick.classList.remove('over'); if (wet(m)) { WaterHall.setLook(m); WaterHall.size(); }
    setHov(null); showPrint(null);
    const bg = m === 'film' ? HALL : wet(m) || m === 'all' ? WATER : m === 'hills' || m === 'day' ? BGS[4] : m === 'sea' || m === 'fan' ? BGS[1] : (BGS.find(b => b.k === stored()) || BGS[0]);
    el.dataset.bg = bg.k; room(bg); Dust.colour(); if (many(m)) ManyHall.setLook(m);
    el.querySelectorAll('.sg-mode button[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    const hint = el.querySelector('.sg-hint');
    if (hint) hint.textContent = hintFor(m);
    if (m !== 'film') { chrome.forEach(c => { c.style.opacity = ''; }); chrome.forEach(c => { c.style.visibility = ''; }); items.forEach(it => { it.o = -1; }); el._keep = -1; }
  }
  // ---------- the two water landings (home-water.js) ----------
  // one photograph for each album: its cover (a time stack or a film gives way to the first plain photograph)
  function covers() {
    const { projects: every, pool: projects, coverOf, kindOf } = api;
    return projects.map(p => { const pi = every.indexOf(p), c = coverOf(p), ph = c && kindOf(c) === 'image' && c.src ? c : (p.photos || []).find(x => kindOf(x) === 'image' && x.src); return ph && { p, pi, ph, n: 1 }; }).filter(Boolean);
  }
  let placeT = 0;
  // nothing chosen in the many-photograph landings: their own title
  function showTitle(tx) {
    const m = MODES.find(x => x.k === mode), n = ManyHall.count(), line = { hills: '轻舟已过', sea: '海上生明月，天涯共此时', day: '晓昼暮夜', all: '' }[mode];
    tx.removeAttribute('href'); tx.innerHTML = `<b class="wt-big cjk">${m.zh}</b><span class="wt-side"><span class="wt-en">${m.en}</span>${line ? `<span class="wt-cap cjk">${line}</span>` : ''}<span class="wt-cap">${n} photographs from ${api.pool.length} places</span></span>`;
  }
  function showPlace(i, it) {
    if (!it) { const tx = el.querySelector('.wt-tx'); clearTimeout(placeT); tx.classList.remove('on'); placeT = setTimeout(() => { showTitle(tx); tx.classList.add('on'); }, 260); return; }
    const { esc, pad2, placeOf, isCJK, countOf, projects } = api, p = it.d.p, pl = placeOf(p), tx = el.querySelector('.wt-tx');
    const cap = String(it.d.ph.caption || '').split('\n').map(q => q.trim()).filter(Boolean), en = String(pl.en || '').split('·').map(q => q.trim()).filter(q => q && q.toLowerCase() !== String(pl.big).toLowerCase()).join(' · ');
    clearTimeout(placeT); tx.classList.remove('on');
    placeT = setTimeout(() => {
      tx.href = '/photo/' + p.slug; el.classList.toggle('ink-dark', mode === 'ripple' && it.bright > 0.62);
      tx.innerHTML = `<b class="wt-big${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</b><span class="wt-side">${en ? `<span class="wt-en${isCJK(en) ? ' cjk' : ''}">${esc(en)}</span>` : ''}${cap.map(q => `<span class="wt-cap${isCJK(q) ? ' cjk' : ''}">${esc(q)}</span>`).join('')}<span class="wt-go">${api.ui('Open album')} <i>${api.frames(countOf(p))}</i></span></span>`;
      tx.classList.add('on');
    }, tx.innerHTML ? (many(mode) ? 160 : 520) : 0);
    el.querySelectorAll('.wt-idx button').forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  // ---------- every photograph at once (home-many.js) ----------
  function noMany() { manyOK = false; el.querySelectorAll('.sg-mode button').forEach(x => { if (many(x.dataset.mode)) x.remove(); }); }
  // 扇面: the page is dyed in the colour of the place (its 星云 colour, deep and quiet, like book cloth)
  function dyed(p) { const c = hexHSL(p.nebula) || hexHSL(NEBULA[p.theme]) || [215, 0.3, 0.3], h = c[0] / 60, S = Math.min(0.52, c[1] * 0.8), L = 0.2, C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(h % 2 - 1)), m = L - C / 2; return [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][Math.floor(h) % 6].map(v => v + m); }
  // 一日: the whole page takes the colour of the hour
  let hourLight = null;
  function paintHour(c, t) {
    const L = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, light = L > (hourLight ? 0.46 : 0.5), b = document.body.style, ink = light ? '31, 30, 27' : '241, 237, 228';
    b.setProperty('--sg-bg', `rgb(${c.map(Math.round).join(', ')})`); b.setProperty('--sg-ink', `rgb(${ink})`); b.setProperty('--sg-ink-2', `rgba(${ink}, .6)`);
    if (light !== hourLight || el._hour !== light) { hourLight = el._hour = light; [el, ...document.querySelectorAll('#view .rm')].forEach(x => x.toggleAttribute('data-onlight', light)); dispatchEvent(new Event('roomchange')); }
  }
  function setupMany() {
    const c = el.querySelector('.sg-many'); if (!c) return; let down = null; const at = e => e.clientY - c.getBoundingClientRect().top;
    c.addEventListener('webglcontextlost', () => { if (!c.isConnected || !manyOK) return; const was = many(mode); noMany(); if (was) setMode('film'); });
    c.addEventListener('pointerdown', e => { if (e.button) return; down = { x: e.clientX, y: e.clientY, moved: false }; if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => {
      if (down && !down.moved && Math.abs(e.clientX - down.x) > 8 && ManyHall.grab(e.clientX)) { down.moved = true; el.classList.add('dragging'); }
      if (down && down.moved) { ManyHall.pull(e.clientX); return; }
      if (e.pointerType === 'mouse') el.classList.toggle('over-photo', ManyHall.over(e.clientX, at(e)));
    });
    const end = e => {
      if (!down) return; const d = down; down = null; el.classList.remove('dragging'); if (d.moved) { ManyHall.release(); return; }
      if (e.type !== 'pointerup' || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      const r = ManyHall.tap(e.clientX, at(e), e.pointerType !== 'mouse'); if (!r) return;
      if (r.slug) { const to = () => api.go('/photo/' + r.slug); if (mode === 'sea' || mode === 'fan') { el.classList.add('entering'); ManyHall.enter(to); } else to(); } else if (r.to != null) scrollTo({ top: scrollY + el.getBoundingClientRect().top + r.to * (el.offsetHeight - innerHeight), behavior: api.reduceMotion ? 'auto' : 'smooth' });
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', () => { ManyHall.out(); el.classList.remove('over-photo'); });
    c.addEventListener('click', e => e.stopPropagation());
  }
  function tickMany(t, dt, vh) {
    rest(vh); if (!visible) return;
    ManyHall.draw(dt, t, scrollP, scrollP * Math.max(0, el.offsetHeight - vh), api.reduceMotion);
    const keep = (mode === 'hills' || mode === 'sea' || mode === 'fan') && !ManyHall.upright() ? Math.round(Math.max(0, 1 - scrollP * 2.6) * 100) / 100 : 1;
    if (el._keep !== keep) { el._keep = keep; [el.querySelector('.sg-foot'), el.querySelector('.wt')].forEach(c => { c.style.opacity = keep; c.style.visibility = keep ? '' : 'hidden'; }); }
  }
  function setupWater() {
    const c = el.querySelector('.sg-water'); if (!c) return;
    const nav = el.querySelector('.wt-idx'), list = covers();
    if (!nav.children.length) nav.innerHTML = list.map((d, i) => `<button type="button" data-i="${i}" aria-label="${api.esc(api.placeOf(d.p).big)}"><i></i></button>`).join('');
    nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); if (mode === 'fan') ManyHall.goTo(list[+b.dataset.i].p.id); else WaterHall.go(+b.dataset.i); } });
    c.addEventListener('webglcontextlost', () => { if (!c.isConnected || !waterOK) return; waterOK = false; el.querySelectorAll('.sg-mode button[data-mode="lake"], .sg-mode button[data-mode="ripple"]').forEach(x => x.remove()); if (wet(mode)) setMode('film'); });
    let down = null;
    c.addEventListener('pointerdown', e => { if (e.button) return; const r = c.getBoundingClientRect(); down = { x: e.clientX, y: e.clientY, moved: false }; WaterHall.touch(); if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); down.top = r.top; });
    c.addEventListener('pointermove', e => {
      const y = e.clientY - c.getBoundingClientRect().top;
      WaterHall.stroke(e.clientX, y);
      if (down && !down.moved && Math.abs(e.clientX - down.x) > 8 && mode === 'lake') { down.moved = true; WaterHall.grab(e.clientX); el.classList.add('dragging'); }
      if (down && down.moved) { WaterHall.pull(e.clientX); return; }
      if (e.pointerType === 'mouse') el.classList.toggle('over-photo', !!WaterHall.hit(e.clientX, y));
    });
    const end = e => {
      if (!down) return; const d = down, y = e.clientY - c.getBoundingClientRect().top; down = null; WaterHall.lift(); el.classList.remove('dragging');
      if (d.moved) { WaterHall.release(); return; }
      if (e.type !== 'pointerup' || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      if (mode === 'ripple') { WaterHall.step(1, e.clientX, y); return; }
      const h = WaterHall.hit(e.clientX, y);
      if (h && h.off) WaterHall.step(h.off); else if (h) api.go('/photo/' + h.d.p.slug); else WaterHall.stone(e.clientX, y);
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', () => WaterHall.lift());
    c.addEventListener('click', e => e.stopPropagation());
  }
  addEventListener('keydown', e => {
    if (!(wet(mode) || many(mode)) || !el || !el.isConnected || !visible || scrollP > 0.3 || document.body.classList.contains('menu-open') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); (many(mode) ? ManyHall : WaterHall).step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  function tickWater(t, dt, vh) {
    rest(vh); Dust.draw(travel, dt, t);
    if (!visible) return;
    const p = mode === 'lake' ? scrollP : 0; WaterHall.draw(dt, t, p, api.reduceMotion);
    const keep = mode === 'lake' ? Math.round(Math.max(0, 1 - scrollP * 3.2) * 100) / 100 : 1;
    if (el._keep !== keep) { el._keep = keep; [...chrome.filter(c => !c.classList.contains('sg-dust')), el.querySelector('.wt')].forEach(c => { c.style.opacity = keep; c.style.visibility = keep ? '' : 'hidden'; }); }
  }

  // ---------- the print: what a chosen frame shows ----------
  // A small photographic print hangs beside the frame: the whole photograph, upright, on white paper, with its place and
  // caption under it. It is anchored to the frame, not to the pointer, and glides (one transform per frame, sizes
  // measured once per print), so it stays calm while the mouse moves. Each print is built once and kept.
  const ptr = { x: 0, y: 0, on: false }, prints = new Map(), pc = { x: 0, y: 0, side: 1, cur: null, cand: '', since: 0, seen: 0 };
  function printFor(it) {
    const key = it.p.id + '/' + it.ph.id; let c = prints.get(key); if (c) return c;
    const { esc, pad2, placeOf, isCJK, countOf } = api, ph = it.ph, pl = placeOf(it.p), cap = String(ph.caption || '').split('\n').map(q => q.trim()).filter(Boolean);
    const en = String(pl.en || '').split('·').map(q => q.trim()).filter(q => q && q.toLowerCase() !== String(pl.big).toLowerCase()).join(' · ');   // the place once, not twice
    const ar = ph.w && ph.h ? ph.w / ph.h : 1.5, d = document.createElement('div');
    d.className = 'fc-card' + (ar < 1 ? ' up' : '');
    d.innerHTML = `<img src="${esc(ph.thumb || ph.mid || ph.src)}" alt="" decoding="async" draggable="false" style="aspect-ratio:${ar.toFixed(4)}">
      <div class="fc-tx">
        ${api.seal ? api.seal(it.p, it.n) : ''}
        <div class="fc-name"><b${isCJK(pl.big) ? ' class="cjk"' : ''}>${esc(pl.big)}</b>${en ? `<em${isCJK(en) ? ' class="cjk"' : ''}>${esc(en)}</em>` : ''}</div>
        ${cap.map(q => `<p${isCJK(q) ? ' class="cjk"' : ''}>${esc(q)}</p>`).join('')}
        <div class="fc-row"><span>${pad2(it.n)} / ${pad2(countOf(it.p))}</span><span>${api.ui('Open album')} ↗</span></div>
      </div>`;
    el.querySelector('.fc').appendChild(d);
    c = { d, w: d.offsetWidth, h: d.offsetHeight }; prints.set(key, c); return c;
  }
  function showPrint(h) {
    const box = el && el.querySelector('.fc'); if (!box) return;
    filmHov = h; FilmHall.setHover(h); el.classList.toggle('film-hov', !!h);
    if (!h) { if (pc.cur) pc.cur.d.classList.remove('on'); pc.cur = null; return; }
    const c = printFor(h.it), first = !pc.cur;
    if (pc.cur && pc.cur !== c) pc.cur.d.classList.remove('on');
    c.d.classList.add('on'); pc.cur = c;
    pc.side = (h.box[0] + h.box[2]) / 2 < innerWidth / 2 ? 1 : -1;   // the side of the frame with more room
    movePrint(h, first ? 1 : 0, box);
  }
  function movePrint(h, k, box) {
    const c = pc.cur, vw = innerWidth, vh = innerHeight; if (!c) return;
    if (vw <= 760) { box.style.transform = ''; return; }   // phones: the print has its own place (css)
    let x = pc.side > 0 ? h.box[2] + 20 : h.box[0] - 20 - c.w;
    x = Math.max(20, Math.min(vw - c.w - 20, x));
    const y = Math.max(72, Math.min(vh - c.h - 72, (h.box[1] + h.box[3]) / 2 - c.h / 2));
    pc.x += (x - pc.x) * k; pc.y += (y - pc.y) * k;
    box.style.transform = `translate3d(${pc.x.toFixed(2)}px,${pc.y.toFixed(2)}px,0)`;
  }
  // once per frame: what is under the pointer now (the film moves, too), with a short wait before a print comes or goes
  function chooseFrame(t, dt, fastest) {
    if (pc.cur && fastest > 900) { showPrint(null); return; }
    if (!fine()) return;   // touch: taps only
    const h = ptr.on && fastest < 500 ? FilmHall.hit(ptr.x, ptr.y) : null, key = h ? h.key : '';
    if (key !== pc.cand) { pc.cand = key; pc.since = t; }
    if (h && filmHov && key === filmHov.key) { filmHov = h; pc.seen = t; movePrint(h, 1 - Math.exp(-dt * 10), el.querySelector('.fc')); return; }
    if (h) { if (t - pc.since > (pc.cur ? 60 : 90)) { showPrint(h); pc.seen = t; } }
    else if (pc.cur && t - pc.seen > 180) showPrint(null);
  }

  // where the passage is: follows its goal without overshoot, continuous in speed
  const pass = { x: 0, v: 0, to(g, dt) {
    if (api.reduceMotion) { this.x = g; this.v = 0; return; }
    const o = 16, e = Math.exp(-o * dt), a = this.x - g, b = this.v + o * a;
    this.x = g + (a + b * dt) * e; this.v = (this.v - o * b * dt) * e;
  } };
  // The passage plays itself (owner, Dec 25: "a transition, then go to the album list"): as soon as the wheel reaches it
  // the page glides through to the list in one go, a minimum-jerk curve that starts at the speed the page already has
  // and comes to rest. Scrolling up, a touch or a key takes over at once.
  const Glide = (() => {
    const FROM = 0.04, TIME = 3000;
    let run = null, by = '', at = 0, down = false, moved = 0, dir = 0, quiet = 0, y0 = 0, y1 = 0, v0 = 0, T = TIME, exact = 0;
    const live = () => filmOn && mode === 'film' && el && el.isConnected && !api.reduceMotion;
    function stop() { run = null; exact = 0; }
    function step(t) {   // before anything is measured in this frame
      if (!run) return;
      if (!live() || document.body.classList.contains('menu-open')) return stop();
      if (!run.t) run.t = t;
      const k = Math.min(1, (t - run.t) / T), k3 = k * k * k, k4 = k3 * k, k5 = k4 * k;
      const y = y0 + (k - 6 * k3 + 8 * k4 - 3 * k5) * v0 + (10 * k3 - 15 * k4 + 6 * k5) * (y1 - y0);
      window.scrollTo({ top: y, behavior: 'instant' });
      exact = y - scrollY;   // the browser may round the position; the film uses the exact one
      if (k >= 1) { stop(); quiet = performance.now(); }
    }
    const rest = () => exact;
    function watch(t, dt, d, p, left) {   // p = the passage, left = px to go until the list stands free
      if (d) { moved = t; dir = Math.sign(d); }
      if (run || !live() || dir <= 0 || p < FROM || p > 0.97 || down || !by || performance.now() - at > 4000) return;
      if (by !== 'wheel' && t - moved < 100) return;   // fingers and keys: once the page has come to rest
      y0 = scrollY; y1 = Math.round(y0 + left);
      T = Math.max(900, TIME * Math.sqrt(1 - Math.max(0, p)));   // less to go, less time
      v0 = by === 'wheel' && dt ? Math.min(1.4 * left, Math.max(0, d) / dt * T / 1000) : 0;
      run = { t: 0 };
    }
    const seen = kind => { by = kind; at = performance.now(); };
    addEventListener('wheel', e => {
      if (!live() || e.ctrlKey) return;
      const now = performance.now();
      if (e.deltaY < 0) { stop(); quiet = 0; seen('wheel'); return; }
      // while it plays, and for the trackpad's leftover momentum right after, the wheel does not add to it
      if (run || (quiet && now - quiet < 160)) { if (!run) quiet = now; e.preventDefault(); e.stopImmediatePropagation(); return; }
      seen('wheel');
    }, { passive: false, capture: true });
    addEventListener('touchstart', () => { down = true; stop(); seen('touch'); }, { passive: true });
    for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { down = false; seen('touch'); }, { passive: true });
    addEventListener('keydown', () => { stop(); seen('key'); });
    return { step, rest, watch, stop, reset: () => { stop(); by = ''; dir = 0; quiet = 0; } };
  })();

  function tickFilm(t, dt, vw, vh, r) {
    const sy = scrollY, d = sy - lastSY; lastSY = sy;
    // the way out, measured from where the album list stands: it comes up behind the film (lap = how far it reaches up
    // under the gallery, its negative margin) and stands free when the passage is over. The passage follows the page
    // through a critically damped spring, so wheel steps and whole pixels never show in the film's movement.
    const at = after0 ? after0.getBoundingClientRect().top : r.bottom, lap = (r.bottom - at) / vh;
    const span = (lap + 0.72) * vh, left = at - Glide.rest() - (1.02 - lap) * vh, goal = 1 - left / span;
    pass.to(Math.min(1.02, Math.max(-0.02, goal)), dt);
    const { q, w } = FilmHall.part(Math.min(1, Math.max(0, pass.x)));
    stick.classList.toggle('over', q > 0 && w < 1);
    Glide.watch(t, dt, d, goal, left);
    let fastest = 0;
    if (visible) {
      fastest = FilmHall.draw(dt, t, api.reduceMotion ? 0 : d * 5 * (1 - q), cx, cy, api.reduceMotion);
      if (q > 0 && filmHov) showPrint(null);
      else if (!q) chooseFrame(t, dt, fastest);
    }
    // the dust drifts at the film's pace and streaks when it runs fast
    v = 64 + Math.max(0, fastest - 30) * 0.9; travel += v * dt;
    rest(vh);
    Dust.draw(travel, dt, t);
    const keep = Math.round((1 - Math.min(1, q * 1.6)) * 100) / 100;
    if (el._keep !== keep) { el._keep = keep; chrome.forEach(c => { if (!c.classList.contains('sg-dust')) { c.style.opacity = keep; c.style.visibility = keep ? '' : 'hidden'; } }); }
    el.classList.toggle('ran', scrollP > 0.02);   // the hint has done its work
  }

  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('resize', () => {
    if (el && el.isConnected && many(mode)) ManyHall.size();
    if (!el || !el.isConnected) return;
    const m = isPan();   // turning the phone swaps room <-> drifting wall on the spot
    if (m !== pan) { pan = m; el.classList.toggle('pan', m); setHov(null); items.forEach(it => { it.o = -1; }); world.style.transform = ''; }
    layout(); Dust.size();
    if (filmOn) { showPrint(null); prints.forEach(c => c.d.remove()); prints.clear(); FilmHall.size(); }
    if (wet(mode)) WaterHall.size();
  });

  function tick(t) {
    if (!el || !el.isConnected) { raf = 0; if (io) io.disconnect(); return; }
    raf = requestAnimationFrame(tick);
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
    if (document.hidden) return;
    Glide.step(t);
    const vw = innerWidth, vh = innerHeight, r = el.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
    const target = api.reduceMotion ? 0 : (hov ? 5 : 64);   // a chosen photograph still drifts towards you, very slowly
    v += (target - v) * Math.min(1, dt * (hov ? 4 : 1.2));
    travel += v * dt;
    cx += (mx - cx) * Math.min(1, dt * 2.4); cy += (my - cy) * Math.min(1, dt * 2.4);
    if (wet(mode)) { tickWater(t, dt, vh); return; }
    if (many(mode)) { tickMany(t, dt, vh); return; }
    if (mode === 'film') { tickFilm(t, dt, vw, vh, r); return; }
    if (pan) { tickPan(t, dt, vw, vh, r); return; }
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
      // the far ends of the two walls lean in towards the vanishing point (owner, Dec 14: up to 12 % closer), but each
      // wall keeps at least 4.5 % of the screen width clear of the middle, so the corridor stays open
      const fz = Math.min(1, Math.max(0, -z / (DEPTH * 0.4))), kz = lens / (lens - z), gap = vw * 0.045 / kz;
      let x = it.x * (1 - 0.12 * fz);
      if (Math.abs(x) - it.w / 2 < gap) x = Math.sign(it.x) * Math.min(Math.abs(it.x), it.w / 2 + gap);
      it.el.style.transform = `translate3d(${(x - it.w / 2).toFixed(1)}px,${(it.y - it.h / 2).toFixed(1)}px,${z.toFixed(1)}px) rotateY(${it.ry.toFixed(1)}deg)`;
      if (o !== it.o) { it.o = o; it.el.style.opacity = o; it.el.style.pointerEvents = o > 0.35 ? '' : 'none'; it.el.style.visibility = o ? '' : 'hidden'; }
    }
    if (hov && info.classList.contains('show')) placeInfo(vw, vh);
  }

  // ---------- the drifting wall (Dec 14 2026): 时空画廊 on upright phones ----------
  // Touch screens held upright: the photographs hang in columns — the photos of a column share one vertical axis — on
  // two walls at different depths, and the whole room drifts slowly from left to right; scrolling the page moves it on
  // at the pace of the finger. The far wall slides slower than the near one (parallax). A tap shows the album card,
  // a second tap enters. Mouse screens (any shape) and landscape keep the room.
  // Tried first and dropped by the owner: a gyroscope "look around" room (.backups/gyro-room/) and a one-photo deck
  // (.backups/deck-demo/).
  let pan = false, panAuto = 0, panV = 0, panLen = [1, 1];
  const touch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const isPan = () => innerWidth / innerHeight < 0.75 && touch();
  const LAYERS = [0, -760];   // near wall, far wall
  function layoutPan() {
    const vw = innerWidth, vh = innerHeight, rnd = seeded(23), list = pick();
    lens = 1100; const stage = el && el.querySelector('.sg-stage'); if (stage) stage.style.perspective = lens + 'px';
    // two photographs per column
    const cols = []; let cur = null;
    items.forEach((it, i) => {
      it.data = list[i] || it.data;
      if (!cur || cur.length >= 2) { cur = []; cols.push(cur); }
      cur.push(it);
    });
    const S = vw * 0.92, count = [0, 0];   // near columns this far apart; the far wall's columns show in the gaps
    cols.forEach((c, ci) => {
      const layer = ci % 2, k = lens / (lens - LAYERS[layer]), scale = layer ? 1.05 : 1, n = count[layer]++;
      const xc = (n * S + (layer ? S * 0.5 : 0)) / k, z = LAYERS[layer] + (rnd() - 0.5) * 80, g = 50 * scale;
      c.forEach(it => {
        const ph = it.data.ph, ar = ph.w && ph.h ? ph.w / ph.h : 1.5;
        it.w = (ar >= 1 ? vw * 0.58 : vw * 0.4) * scale * (0.92 + rnd() * 0.16); it.h = it.w / ar;
      });
      const H = c.reduce((s, it) => s + it.h, 0) + g * (c.length - 1);
      let y = (-0.03 * vh + (rnd() - 0.5) * 0.06 * vh) / k - H / 2;
      c.forEach((it, j) => {
        it.layer = layer; it.z = z; it.side = j % 2 ? 1 : -1;
        it.x0 = xc + (rnd() - 0.5) * 12;   // all but on the column's axis
        it.y = y + it.h / 2; y += it.h + g;
        it.el.style.width = it.w.toFixed(0) + 'px'; it.el.style.height = it.h.toFixed(0) + 'px';
        it.el.insertAdjacentHTML('beforeend', it.fe ? '' : feHTML(it.data, it.side)); it.fe = true;
      });
    });
    panLen = [Math.max(1, count[0]) * S, Math.max(1, count[1]) * S / (lens / (lens - LAYERS[1]))];
  }
  function tickPan(t, dt, vw, vh, r) {
    rest(vh);
    Dust.draw(travel + Math.max(0, vh - r.bottom) * 1.1, dt, t);
    if (!visible) return;
    if (el._keep !== 1) { el._keep = 1; chrome.forEach(c => { c.style.opacity = 1; }); }
    world.style.transform = 'translateZ(0)';
    // the drift: slow, slower still while a photograph is chosen; the fly-in from the loading screen starts it fast
    const base = api.reduceMotion ? 0 : vw * 0.035 * (hov ? 0.15 : 1);
    panV += (base - panV) * Math.min(1, dt * 1.4);
    panAuto += panV * dt;
    const off = panAuto + Math.max(0, Math.min(r.height - vh, -r.top));   // + the scroll, px for px
    for (const it of items) {
      const L = panLen[it.layer], k = lens / (lens - it.z);
      const x = ((it.x0 + off) % L + L) % L - L / 2, sx = x * k;
      const ry = Math.max(-12, Math.min(12, -sx / vw * 16));   // a column turns a little towards you as it passes
      it.el.style.transform = `translate3d(${(x - it.w / 2).toFixed(1)}px,${(it.y - it.h / 2).toFixed(1)}px,${it.z.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg)`;
      const o = it === hov ? 1 : it.layer ? 0.55 : 1;
      if (o !== it.o) { it.o = o; it.el.style.opacity = o; it.el.style.pointerEvents = ''; it.el.style.visibility = ''; }
    }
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
  let chrome = [], albums = [], peek = null, revealIO = null;
  function room(bg) {
    document.body.dataset.room = bg.k;
    [el, ...document.querySelectorAll('#view .rm')].forEach(x => x.toggleAttribute('data-onlight', bg.light));
    dispatchEvent(new Event('roomchange'));   // site.js looks again at what the nav lies on
  }
  function after(a) {
    api = a;
    const { esc, pad2, placeOf, capRich, isCJK, countOf, coverOf, words, text, projects, content, ui, frames } = api, site = content.site || {};
    const intro = site.intro || site.tagline || '';
    const im = (ph, cls, big) => `<img class="${cls || ''}" src="${esc(big ? (ph.mid || ph.src) : (ph.thumb || ph.mid || ph.src))}" alt="${esc(ph.caption || '')}" loading="lazy" decoding="async" draggable="false" style="object-position:${(ph.focus || [50, 50]).join('% ')}%"${big && ph.mid ? ` onerror="if(this.getAttribute('src')!=='${esc(ph.src)}')this.src='${esc(ph.src)}'"` : ''}>`;
    let h = `
    <section class="rm rm-intro">
      <div class="rm-label rv"><span>${ui('Albums')}</span><i></i><b>${pad2(projects.length)}</b></div>
      ${intro ? `<p class="statement words rm-statement">${words(intro)}</p>` : ''}
    </section>
    <section class="rm-albums">
      ${AlbumScenes.html()}`;
    const own = projects.filter(p => !p.set), set = projects.filter(p => p.set); let turned = false;
    projects.forEach((p, i) => {
      const c = coverOf(p); if (!c) return;
      // the set comes first, then the same photographs by place
      if (!p.set && set.length && !turned) { turned = true; h += `
      <div class="rm-turn${AlbumScenes.ink(p.theme) === 'dark' ? ' lt' : ''}"><h2>${ui('By place')}</h2><p>${ui('The same photographs, one journey at a time.')}</p></div>`; }
      const group = p.set ? set : own, line = api.setLine(p);
      const pl = placeOf(p), flip = i % 2 === 1, ar = c.w && c.h ? c.w / c.h : 1.5, dark = AlbumScenes.ink(p.theme) === 'dark';
      h += `
      <a class="rm-al${flip ? ' flip' : ''}${ar < 1 ? ' tall' : ''}${dark ? ' lt' : ''}${AlbumScenes.under(p.theme) ? ' under' : ''}" id="proj-${esc(p.slug)}" href="/photo/${esc(p.slug)}" style="--ar:${ar.toFixed(3)}" data-soft="${esc(c.thumb || c.mid || c.src)}" data-i="${i}">
        <div class="rm-in">
        <figure class="rm-ph"><div class="rm-img"><canvas class="rm-halo" width="2" height="2" aria-hidden="true"></canvas>${im(c, '', true)}</div></figure>
        <div class="rm-tx">
          <div class="rm-top"><span>${line ? `<span class="rm-set">${line}</span>` : `${ui('Album')} ${pad2(group.indexOf(p) + 1)} / ${pad2(group.length)}`}</span><i></i><span>${line ? `${ui('Thousand Character Classic')} ${pad2(group.indexOf(p) + 1)} / ${pad2(group.length)}` : esc(pl.coords)}</span></div>
          <h2 style="--n:${Math.max(2, [...pl.big].length)}" class="plate-big rm-big${isCJK(pl.big) ? ' cjk' : ''} t-${/^[a-z]+$/.test(p.theme || '') ? p.theme : 'plain'}">${esc(pl.big)}</h2>
          ${pl.en ? `<div class="rm-en${isCJK(pl.en) ? ' cjk' : ''}">${esc(pl.en)}</div>` : ''}
          ${c.caption ? `<div class="rm-cap">${capRich(c.caption)}</div>` : ''}
          <div class="rm-meta"><span>${frames(countOf(p))}</span>${line ? `<span>${esc([...new Set(p.photos.map(x => api.whereOf(x).split(' · ')[0]).filter(Boolean))].slice(0, 4).join(api.lang() === 'zh' ? '、' : ', '))}</span>` : pl.where ? `<span>${esc(pl.where)}</span>` : ''}</div>
          <span class="rm-go">${ui('Enter album')} <b>↗</b></span>
        </div>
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
      <div class="rm-label rv"><span>${ui('Afterword')}</span><i></i><b>${esc(site.title || '')}</b></div>
      <p class="rm-foot-text rv">${text(site.footer || site.tagline || '')}</p>
      <div class="rm-foot-row rv"><nav>${links.join('')}</nav><a class="rm-up" href="/photo" data-up>${ui('Back to the top')} ↑</a></div>
    </footer>`;
    return h;
  }
  // about the photographer (Dec 2026): site.about (English and Chinese lines, written in the backstage), the name,
  // and a few facts counted from the albums themselves
  function aboutHTML() {
    const { esc, text, isCJK, placeOf, countOf, pool: projects, content, ui } = api, site = content.site || {}, zh1 = api.lang() === 'zh';
    const about = String(site.about || '').trim(); if (!about) return '';
    const L = about.split(/\n+/).map(t => t.trim()).filter(Boolean);
    const en = L.filter(t => !isCJK(t)), zh = L.filter(isCJK);
    const E = en.length ? `<span class="en">${en.map(t => text(t)).join('<br>')}</span>` : '', Z = zh.length ? `<span class="zh">${zh.map(t => esc(t)).join('<br>')}</span>` : '';
    const name = site.author || String(site.title || '').replace(/\s*photograph(y|s)\s*$/i, '').trim() || site.title || '';
    const frames = projects.reduce((n, p) => n + countOf(p), 0);
    const places = projects.map(p => placeOf(p).big).filter((x, i, a) => x && a.indexOf(x) === i);
    return `
    <section class="rm rm-about" id="about">
      <div class="rm-label rv"><span>${ui('About')}</span><i></i><b>${ui('The photographer')}</b></div>
      <div class="rm-ab">
        <div class="rv">
          <h2 class="rm-ab-name">${esc(name)}</h2>
          <div class="rm-ab-role">${esc(!site.role || site.role === 'Photographer' ? ui('Photographer') : site.role)}</div>
        </div>
        <div>
          <p class="rm-ab-text rv${zh1 && zh.length ? ' zh1' : ''}">${(zh1 ? [Z, E] : [E, Z]).join('')}</p>
          <div class="rm-ab-facts rv"><span><b>${String(api.projects.length).padStart(2, '0')}</b>${ui('Albums')}</span><span><b>${frames}</b>${ui('Frames')}</span><span><b>${places.length}</b>${ui('Places')}</span></div>
          <p class="rm-ab-places rv">${places.map(esc).join(' · ')}</p>
        </div>
      </div>
    </section>`;
  }
  function setupRest(view) {
    chrome = [...el.querySelectorAll('.sg-top, .sg-foot, .sg-dust.front')];
    albums = [...view.querySelectorAll('.rm-al')].map(e => ({ el: e, p: 9 }));
    AlbumScenes.setup(view, albums.map(a => { const p = api.projects[+a.el.dataset.i]; return { el: a.el, theme: p.nebula ? '' : p.theme, colour: hexHSL(p.nebula) || hexHSL(NEBULA[p.theme]) || [215, 0.3, 0.3] }; }), { still: api.reduceMotion });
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
  // The album list: every album holds still for a moment on its own stage (home-scenes.js), then gives way to the next.
  // --e: 0 while it holds, up to 1 while it is still coming up from below, down to -1 as it leaves at the top.
  let restT = 0;
  function rest(vh) {
    if (!albums.length) return;
    const t = performance.now(), dt = Math.min(0.05, (t - restT) / 1000); restT = t;
    const at = albums.map(a => { const r = a.el.getBoundingClientRect(); return { top: r.top, h: r.height }; });
    albums.forEach((a, i) => {
      const { top, h } = at[i], foot = top + h; if (foot < -vh || top > vh * 2.4) return;
      if (!a.soft) { a.soft = true; AlbumScenes.halo(a.el.querySelector('.rm-halo'), a.el.dataset.soft, +a.el.style.getPropertyValue('--ar'), () => a.el.classList.add('soft')); }
      const e = api.reduceMotion ? 0 : Math.round(Math.max(-1, Math.min(1, top > 0 ? top / vh : foot < vh ? foot / vh - 1 : 0)) * 1000) / 1000;
      if (e !== a.p) { a.p = e; a.el.style.setProperty('--e', e); a.el.style.setProperty('--a', Math.abs(e)); }
    });
    AlbumScenes.place(at, vh, t, dt, mx);
  }

  // ---------- 星云 Nebula (owner's name, Dec 10 2026): an album's main colour ----------
  // Since Dec 29 2026 the light behind an album belongs to its scene (home-scenes.js). These colours dye the fans (扇面)
  // and the plain scene of a page style that has no scene of its own; a colour typed into the backstage ("nebula") goes
  // first and gives the album that plain scene.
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
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx2 = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx2 + mn) / 2, d = mx2 - mn;
    if (!d) return [30, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = mx2 === r ? ((g - b) / d) % 6 : mx2 === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  }

  // called by the loading screen as the viewer flies in: start at speed, then the usual easing slows it to a drift
  function warp() { if (el && el.isConnected && !api.reduceMotion) { v = 5600; lastT = 0; panV = innerWidth * 2.2; if (mode === 'film') FilmHall.kick(2600); else if (wet(mode)) WaterHall.rain(); else if (many(mode)) ManyHall.start(); } }

  // the loading screen asks how far the landing's pictures are (the film hall paints its own, outside the DOM)
  function progress() { return mode === 'film' && filmOn ? FilmHall.progress() : wet(mode) ? WaterHall.progress() : many(mode) ? ManyHall.progress() : null; }
  return { html, after, setup, warp, progress };
})();
