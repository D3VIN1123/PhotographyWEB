/* dewentao.com/3d — the loading screen, and the flat wall of code it shares with the album pages (Dec 25 2026).
   Plain script right after its markup (#ld3), before the other scripts.
   Look: the first picture of the glass world, before there is any glass. The same header, margins and type as the hall; behind
   it the wall of ember code lights up from the number outwards as the page loads, and the number itself is written in lit
   characters, as in the glass passage (js/passage.js). Then the wall rushes at the viewer and the glass title cuts in.
   Progress is real: one line of the manifest per step (scripts seen as their globals, works.json, shaders, first cover);
   archive.js reports through window.Loader3D.step(name). Never faster than ~1.2 s, gives up waiting after 10 s. An album's
   own address waits only for that album (~0.6 s), not for the hall behind it. */
(function codeWall() {
  'use strict';
  // the text on the wall is real: this very file, comments and line breaks taken out
  var SRC = codeWall.toString().replace(/(^|\s)\/\/[^\n]*/g, '$1').replace(/[^\x21-\x7e]+/g, ' ');
  var MONO = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace';
  function h1(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function rows(y) { var p = y * 0.37 + 9, i = Math.floor(p), f = p - i; f = f * f * (3 - 2 * f); var n = h1(i) * (1 - f) + h1(i + 1) * f; return 0.24 + 0.76 * n * n * n; }     // most lines dim, a few bright
  function line(r, n, seed) { var a = (r * 173 + seed * 611) % SRC.length, t = SRC.slice(a, a + n); while (t.length < n) t += SRC.slice(0, n - t.length); return t; }
  // a sheet of code, w × h css px. rgb: its ink · gain: how bright the brightest line is. → { cv, cw, ch, cols, rows }
  function sheet(w, h, dpr, o) {
    var c = document.createElement('canvas'), x, ch = o.row, cw, n, m, r;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); x = c.getContext('2d'); x.scale(dpr, dpr);
    x.font = '500 ' + (ch / 1.2).toFixed(2) + 'px ' + MONO; x.textBaseline = 'middle'; cw = x.measureText('0000000000').width / 10; n = Math.ceil(w / cw) + 1; m = Math.ceil(h / ch);
    for (r = 0; r < m; r++) { x.fillStyle = 'rgba(' + o.rgb + ',' + (rows(r + (o.seed || 0)) * o.gain).toFixed(3) + ')'; x.fillText(line(r, n, o.seed || 0), 0, (r + 0.5) * ch); }
    return { cv: c, cw: cw, ch: ch, cols: n, rows: m, font: x.font };
  }
  window.CodeWall = { sheet: sheet, line: line };

  var L = document.getElementById('ld3'); if (!L) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, page = /^\/3d\/[^\/]+/.test(location.pathname);
  var cv = L.querySelector('canvas'), x = cv.getContext('2d'), list = L.querySelector('.ld-list'), bar = L.querySelector('.ld-bar i'), num = L.querySelector('.ld-num'), stat = L.querySelector('.ld-stat');
  var done = {}, li = [], t0 = performance.now(), shown = 0, out = false, MIN = page ? 550 : 1200;
  var STEPS = [
    ['js/optics.js', 'LIGHT · LENS', function () { return !!window.Optics; }],
    ['js/crystal.js', 'RAY TRACER', function () { return !!(window.CrystalScene || window.ArchiveScene || done.ui); }],
    ['js/archive.js', 'ARCHIVE OS', function () { return done.ui; }],
    ['data/works.json', 'DATABASE', function () { return done.works; }]
  ].concat(page ? [['media/cover', 'FIRST PICTURE', function () { return done.cover; }]] : [
    ['js/glass.js', 'REFRACTION', function () { return done.ui && (!window.GlassHero || window.GlassHero.state() !== 'loading'); }],
    ['shaders', 'COMPILE', function () { return done.gl; }],
    ['media/cover', 'FIRST PICTURE', function () { return done.cover; }]
  ]);
  STEPS.forEach(function (s) { var e = document.createElement('li'); e.innerHTML = '<b></b><span>' + s[0] + '</span><em>' + s[1] + '</em>'; list.appendChild(e); li.push(e); });
  window.Loader3D = { step: function (k) { done[k] = true; } };

  /* ---------- the wall ---------- */
  var W, H, dpr, S, base, bx, order, at = 0, hot = [], box, maskWas = '', digits = document.createElement('canvas'), mask = [];
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; var phone = W <= 760;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    S = sheet(W, H, dpr, { row: Math.max(phone ? 13 : 15, H * 0.0185), rgb: '255,122,56', gain: phone ? 0.34 : 0.46 });
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height; bx = base.getContext('2d');
    // the number: three digits in columns 8–12 of the hall's grid, where the file's name will stand
    var m = phone ? 16 : W <= 1180 ? 36 : 48, cw = (W - 2 * m + 24) / 12, w = phone ? W - 2 * m : 5 * cw - 24, fs = Math.min(w / 1.84, H * (phone ? 0.2 : 0.42));
    box = { x: phone ? (W - fs * 1.84) / 2 : W - m - fs * 1.84, y: phone ? H * 0.31 : H * 0.49, fs: fs };
    var ox = (box.x + fs * 0.92) / W, oy = box.y / H, asp = W / H, c, r, a, far = 0;
    order = [];
    for (r = 0; r < S.rows; r++) for (c = 0; c < S.cols; c++) { a = Math.hypot(((c + 0.5) * S.cw / W - ox) * asp, (r + 0.5) * S.ch / H - oy) + h1(c * 3.7 + r * 91.3) * 0.22; far = Math.max(far, a); order.push([a, c, r]); }
    order.forEach(function (o) { o[0] /= far; }); order.sort(function (p, q) { return p[0] - q[0]; });
    at = 0; hot = []; maskWas = ''; light(shown, 0, true);
  }
  function cell(c, r) { var u = S.cw * dpr, v = S.ch * dpr, a = Math.floor(c * u), b = Math.floor(r * v), w = Math.ceil(u), h = Math.ceil(v); bx.drawImage(S.cv, a, b, w, h, a, b, w, h); }
  function light(p, now, quiet) {            // everything nearer than the front is on; one in eight flares as it comes on
    for (; at < order.length && order[at][0] <= p; at++) { cell(order[at][1], order[at][2]); if (!quiet && at % 8 === 0) hot.push([order[at][1], order[at][2], now]); }
  }
  function number(p) {                       // which characters belong to the number: it is drawn small, one pixel per character
    var s = String(Math.min(100, Math.floor(p * 100 + 1e-6))), t = ('00' + s).slice(-3); if (t === maskWas) return; maskWas = t;
    digits.width = S.cols; digits.height = S.rows; var q = digits.getContext('2d', { willReadFrequently: true }), d, r, c, run;
    q.setTransform(1 / S.cw, 0, 0, 1 / S.ch, 0, 0); q.font = '700 ' + box.fs + 'px ' + MONO; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(t, box.x, box.y);
    d = q.getImageData(0, 0, S.cols, S.rows).data; mask = [];
    for (r = 0; r < S.rows; r++) for (c = 0, run = null; c <= S.cols; c++) {
      if (c < S.cols && d[(r * S.cols + c) * 4 + 3] > 120) { if (!run) run = [r, c, 0]; run[2]++; } else if (run) { mask.push(run); run = null; }
    }
    num.textContent = t;
  }
  function draw(now, zoom, fade) {
    var i, k, m;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
    var z = zoom || 1, ox = (box.x + box.fs * 0.92) * dpr, oy = box.y * dpr;
    x.setTransform(z, 0, 0, z, ox - ox * z, oy - oy * z); x.globalAlpha = 1; x.drawImage(base, 0, 0);
    x.scale(dpr, dpr); x.font = S.font; x.textBaseline = 'middle';
    for (i = hot.length - 1; i >= 0; i--) {
      k = 1 - (now - hot[i][2]) / 420; if (k <= 0) { hot.splice(i, 1); continue; }
      x.fillStyle = 'rgba(255,' + (150 + 90 * k | 0) + ',' + (80 + 130 * k | 0) + ',' + k.toFixed(2) + ')'; x.fillText(line(hot[i][1], hot[i][0] + 1, 0)[hot[i][0]], hot[i][0] * S.cw, (hot[i][1] + 0.5) * S.ch);
    }
    x.globalAlpha = fade === undefined ? 1 : fade;
    x.fillStyle = 'rgba(226,92,32,.72)'; for (i = 0; i < mask.length; i++) { m = mask[i]; x.fillRect(m[1] * S.cw, m[0] * S.ch, m[2] * S.cw + 0.4, S.ch + 0.4); }
    x.fillStyle = '#fff6ee'; for (i = 0; i < mask.length; i++) { m = mask[i]; x.fillText(line(m[0], m[1] + m[2], 0).slice(m[1]), m[1] * S.cw, (m[0] + 0.5) * S.ch); }
    x.globalAlpha = 1;
  }
  size(); addEventListener('resize', size);

  function frame(now) {
    if (out) return;
    var n = 0, cur = -1;
    STEPS.forEach(function (s, i) { var ok = s[2]() || now - t0 > 10000; if (ok) n++; else if (cur < 0) cur = i; li[i].className = ok ? 'ok' : i === cur ? 'now' : ''; });
    shown = Math.min(n / STEPS.length, shown + 0.035, (now - t0) / MIN);
    bar.style.transform = 'scaleX(' + shown.toFixed(4) + ')'; stat.textContent = n + ' / ' + STEPS.length + ' FILES';
    number(shown); light(reduce ? 1 : shown, now, reduce); draw(now);
    if (shown >= 1) { out = true; setTimeout(leave, reduce || page ? 0 : 260); return; }
    requestAnimationFrame(frame);
  }

  /* ---------- the way out ---------- */
  function gone() { removeEventListener('resize', size); L.remove(); window.Loader3D = { step: function () {} }; }
  // with the glass title ready, the wall rushes at the viewer and the first glass shot cuts in on its flash
  function cutToGlass() {
    L.classList.add('cut'); var from = performance.now();
    requestAnimationFrame(function rush(now) {
      var p = Math.min(1, (now - from) / 520); draw(now, 1 + 7 * p * p * p, 1 - p * p);
      if (p < 1) return requestAnimationFrame(rush);
      window.ArchiveHero.start(); gone();
    });
  }
  function leave() {
    if (window.ArchiveHero && !page) { if (window.ArchiveHero.ready()) { if (!reduce) return cutToGlass(); window.ArchiveHero.start(); gone(); return; } window.ArchiveHero.none(); }
    var hall = !page && window.ArchiveHall && window.ArchiveHall(); if (hall) { hall.intro(); document.body.classList.add('intro'); }
    L.classList.add('out'); var from = performance.now(), T = page ? 420 : 1100;
    if (!reduce && !page) requestAnimationFrame(function fly(now) { var p = Math.min(1, (now - from) / T); draw(now, 1 + 1.6 * p * p, 1 - p); if (p < 1) requestAnimationFrame(fly); });
    setTimeout(function () { document.body.classList.remove('intro'); }, reduce ? 0 : 1300);
    setTimeout(gone, reduce ? 0 : T + 150);
  }
  requestAnimationFrame(frame);
})();
