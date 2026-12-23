/* dewentao.com/3d — loading screen "PROJECTBASE" (Dec 13 2026). Plain script right after its markup (#ld3), before the
   other scripts. Progress is real: one line of the build manifest per step — the scripts arriving (seen as their
   globals), the glass (js/glass.js), works.json, the WebGL scene (shaders + texture atlas), the first cover on the drive. archive.js reports the
   last three through window.Loader3D.step(name). Never faster than ~1.6 s, gives up waiting after 10 s.
   Look: a turning wireframe icosahedron with vertex numbers, faint code glyphs that flicker on a grid, a typed
   manifest, one hairline bar. Leaves smoothly (Dec 13, owner: the stepped wipe felt jerky): the text drifts away, the
   wireframe flies past the viewer, the screen dissolves while the hall's camera glides in (intro of the hall in use). */
(function () {
  'use strict';
  var L = document.getElementById('ld3'); if (!L) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = L.querySelector('canvas'), x = cv.getContext('2d'), list = L.querySelector('.ld-list'), bar = L.querySelector('.ld-bar i'),
      pct = L.querySelector('.ld-pct'), stat = L.querySelector('.ld-stat');
  var STEPS = [
    ['dotfont', 'lib/dotfont.js', 'DOT MATRIX 5×7', function () { return !!window.DotFont; }],
    ['drive', 'mesh/drive.js', 'HDD 3.5" · 80 PARTS', function () { return !!window.DriveModel; }],
    ['scene', 'gl/crystal.js', 'WEBGL2 RAY TRACER', function () { return !!(window.CrystalScene || window.ArchiveScene); }],
    ['ui', 'ui/archive.js', 'ARCHIVE OS', function () { return done.ui; }],
    ['glass', 'gl/glass.js', 'CRYSTAL · REFRACTION', function () { return done.ui && (!window.GlassHero || window.GlassHero.state() !== 'loading'); }],
    ['works', 'data/works.json', 'PROJECTBASE INDEX', function () { return done.works; }],
    ['gl', 'shaders + atlas 2048²', 'COMPILE · BAKE', function () { return done.gl; }],
    ['cover', 'media/cover', 'FIRST FRAME', function () { return done.cover; }]
  ];
  var done = {}, rows = [], t0 = performance.now(), shown = 0, out = false;
  STEPS.forEach(function (s, i) {
    var li = document.createElement('li');
    li.innerHTML = '<b>[    ]</b><span>' + s[1] + '</span><em>' + s[2] + '</em>';
    list.appendChild(li); rows.push(li);
  });
  window.Loader3D = { step: function (k) { done[k] = true; } };

  // ---------- background: a glyph grid that flickers + a wireframe icosahedron ----------
  var W, H, dpr, cells = [], G = 26, zoom = 1, mid = 0;      // mid: how far the wireframe has moved to the centre
 
  var RUNES = '</>{}[]();=>#*+-:/\\|01xyzvf∆◇▲⌘∑λ'.split('');
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cells = [];
    for (var gy = G; gy < H; gy += G) for (var gx = G; gx < W; gx += G) cells.push({ x: gx, y: gy, a: 0, ch: '' });
  }
  size(); addEventListener('resize', size);
  var t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  var E = [];
  for (var a = 0; a < 12; a++) for (var b = a + 1; b < 12; b++) {
    var d = Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]); if (d < 2.1) E.push([a, b]);
  }
  var mono = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace';
  function draw(now) {
    var s = (now - t0) / 1000;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    // glyphs: a few cells light up each frame and fade
    x.font = '500 10px ' + mono; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (var n = 0; n < 6; n++) { var c = cells[Math.floor(Math.random() * cells.length)]; if (c) { c.a = 0.55 + Math.random() * 0.45; c.ch = RUNES[Math.floor(Math.random() * RUNES.length)]; } }
    for (var i = 0; i < cells.length; i++) {
      var q = cells[i];
      if (q.a > 0.01) { x.fillStyle = 'rgba(236,235,231,' + (q.a * 0.22).toFixed(3) + ')'; x.fillText(q.ch, q.x, q.y); q.a *= 0.94; }
      else if ((i * 7) % 11 === 0) { x.fillStyle = 'rgba(236,235,231,.05)'; x.fillRect(q.x - 0.5, q.y - 0.5, 1, 1); }
    }
    // the wireframe: right half of the screen, turning slowly, vertex indices beside the points
    var R = Math.min(W, H) * (W < 760 ? 0.2 : 0.17) * zoom, cx = W < 760 ? W / 2 : W * (0.7 - 0.2 * mid), cy = (W < 760 ? H * 0.3 : H * 0.46); cy += (H / 2 - cy) * mid;
    var ay = s * 0.45, ax = 0.42 + Math.sin(s * 0.3) * 0.15, P = [];
    for (var k = 0; k < 12; k++) {
      var v = V[k], x1 = v[0] * Math.cos(ay) + v[2] * Math.sin(ay), z1 = -v[0] * Math.sin(ay) + v[2] * Math.cos(ay);
      var y2 = v[1] * Math.cos(ax) - z1 * Math.sin(ax), z2 = v[1] * Math.sin(ax) + z1 * Math.cos(ax), pz = 4.2 / (4.2 + z2);
      P.push([cx + x1 * R * 0.55 * pz, cy - y2 * R * 0.55 * pz, z2]);
    }
    var build = Math.min(1, shown * 1.15 + 0.08);                  // the edges draw in as the build goes on
    x.lineWidth = 1;
    E.forEach(function (e, j) {
      var f = Math.max(0, Math.min(1, build * E.length - j)); if (!f) return;
      var p = P[e[0]], r = P[e[1]], back = (p[2] + r[2]) / 2 > 0;
      x.strokeStyle = back ? 'rgba(236,235,231,.16)' : 'rgba(236,235,231,.62)';
      x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + (r[0] - p[0]) * f, p[1] + (r[1] - p[1]) * f); x.stroke();
    });
    x.font = '500 8.5px ' + mono; x.textAlign = 'left';
    P.forEach(function (p, k) {
      var front = p[2] < 0;
      x.fillStyle = front ? '#ecebe7' : 'rgba(236,235,231,.3)'; x.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);
      if (front && W >= 760) { x.fillStyle = 'rgba(236,235,231,.45)'; x.fillText('v' + k, p[0] + 6, p[1] - 6); }
    });
    if (W >= 760 && zoom === 1) {                                    // a caption under the mesh, like a viewport overlay
      x.fillStyle = 'rgba(236,235,231,.35)'; x.textAlign = 'center';
      x.fillText('ICOSPHERE · 12 v · 30 e · 20 f · ROT ' + ((ay * 57.3) % 360).toFixed(1) + '°', cx, cy + R + 34);
    }
  }

  function frame(now) {
    if (out) return;
    var n = 0;
    STEPS.forEach(function (s, i) {
      var ok = s[3]() || now - t0 > 10000;
      if (ok) n++;
      var li = rows[i];
      if (ok && !li.classList.contains('ok')) { li.classList.add('ok'); li.firstChild.textContent = '[ OK ]'; }
    });
    var target = n / STEPS.length;
    shown = Math.min(target, shown + 0.03, (now - t0) / 1600);
    bar.style.transform = 'scaleX(' + shown.toFixed(4) + ')';
    pct.textContent = String(Math.floor(shown * 100)).padStart(3, '0');
    var cur = rows.filter(function (r) { return !r.classList.contains('ok'); })[0];
    rows.forEach(function (r) { r.classList.toggle('now', r === cur); });
    stat.textContent = shown >= 1 ? 'BUILD OK · 0 ERRORS · 0 WARNINGS' : cur ? 'LOADING ' + cur.children[1].textContent.toUpperCase() + ' …' : 'LINKING …';
    if (!reduce) draw(now);
    if (shown >= 1) { out = true; setTimeout(leave, reduce ? 0 : 420); return; }
    requestAnimationFrame(frame);
  }
  var flyFrom = 0;
  // Dec 23 2026: with the glass hero ready, the wireframe rushes at the viewer and the first glass shot cuts in on its
  // flash; without it (album address, old browser) the screen dissolves into the hall as before.
  function cutToGlass() {
    L.classList.add('cut'); flyFrom = performance.now();
    requestAnimationFrame(function rush(now) {
      var p = Math.min(1, (now - flyFrom) / 620);
      zoom = 1 + 9 * p * p * p; mid = p * p * (3 - 2 * p); draw(now);
      if (p < 1) return requestAnimationFrame(rush);
      window.ArchiveHero.start(); L.remove(); window.Loader3D = { step: function () {} };
    });
  }
  function leave() {
    if (window.ArchiveHero) { if (window.ArchiveHero.ready()) { if (!reduce) return cutToGlass(); window.ArchiveHero.start(); L.remove(); return; } window.ArchiveHero.none(); }
    if (window.ArchiveHall) window.ArchiveHall().intro();
    document.body.classList.add('intro');
    L.classList.add('out');
    flyFrom = performance.now();
    if (!reduce) requestAnimationFrame(fly);
    setTimeout(function () { document.body.classList.remove('intro'); }, reduce ? 0 : 1300);
    setTimeout(function () { L.remove(); window.Loader3D = { step: function () {} }; }, reduce ? 0 : 1250);
  }
  function fly(now) {               // the wireframe keeps turning and rushes towards the viewer as the screen clears
    var p = Math.min(1, (now - flyFrom) / 1100);
    zoom = 1 + 2.6 * p * p;
    draw(now);
    if (p < 1) requestAnimationFrame(fly);
  }
  requestAnimationFrame(frame);
})();
