/* Album stages (Dec 29 2026): what stands behind each album on the home page.
   Every album has a full-screen scene drawn from its place (window.AlbumScenes), by page style ("theme"):
     paris a rose window · beijing the palace on its axis · huizhou horse-head walls and the fish lantern · dian faceted
     snow peaks · xinjiang dunes and an ikat sun · fuji Fuji and seigaiha waves · alps star trails · lingyin lattice, bamboo,
     incense · london the Thames at night (the clock shows London time) · downs chalk cliffs and the moon · suzhou an arched
     bridge and its reflection · astra a turning star chart and the dishes. Any other style: quiet ridges in the album's 星云 colour.
   One fixed stage for all of them, three things on it, from back to front:
     1. light   a tiny canvas (stretched) with a ground colour and five soft lights. Between two albums the lights themselves
                travel and change colour (OKLab), so the background flows from one place to the next without a seam.
     2. picture the scene as a few flat SVG layers. Each is painted once and only moved (transform/opacity), at its own depth.
     3. air     one canvas: snow, embers, petals, sand, rain, stars, smoke, motes.
   Everything follows place(): called once per frame by rest() in home-gallery.js. A new scene = an entry in SCENES. */
window.AlbumScenes = (() => {
  const TAU = Math.PI * 2, r1 = v => Math.round(v * 10) / 10, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k;
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- drawing helpers ----------
  const pt = p => r1(p[0]) + ' ' + r1(p[1]);
  const poly = (p, open) => 'M' + p.map(pt).join('L') + (open ? '' : 'Z');
  const curve = p => { let d = 'M' + pt(p[0]); for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c; d += `C${pt([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${pt([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${pt(c)}`; } return d; };
  const F = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
  const S = (d, c, w = 1, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${r1(w)}" ${x}/>`;
  const C = (x, y, r, c, e = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${c}" ${e}/>`;
  const R = (x, y, w, h, c, e = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${c}" ${e}/>`;
  const G = (id, stops, v = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
  const RG = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</radialGradient>`;
  // a layer: depth z (share of the screen height it travels per album), its box in screen pixels, what is in it
  const L = (z, box, inner, cls = '', style = '') => ({ z, box, inner, cls, style });

  // a mountain cut into planes: a lit side, a shaded side, spurs, a cap of snow with a torn edge. c = [lit, shade, snow lit, snow shade]
  function mount(r, cx, base, w, h, c, o = {}) {
    const n = o.n || 10, ax = cx + (o.lean || 0) * w, ay = base - h, A = [], B = [], M = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, j = k && k < n ? (r() - .5) / n : 0, j2 = k && k < n ? (r() - .5) / n : 0;
      A.push([ax + (cx - w / 2 - ax) * Math.pow(t, o.steep || 1.12) + j * w * .28, ay + h * (t + j * .5)]);
      B.push([ax + (cx + w / 2 - ax) * Math.pow(t, o.steep || 1.12) + j2 * w * .28, ay + h * (t + j2 * .5)]);
      M.push([ax + (k ? (k % 2 ? 1 : -1) * w * .022 * (.4 + t) + (r() - .4) * w * .05 * t : 0) + t * w * (o.spine || .06), ay + h * t]);
    }
    let s = F(poly([...A, ...M.slice().reverse()]), c[0]) + F(poly([...M, ...B.slice().reverse()]), c[1]);
    for (let k = 1; k < n - 1; k++) {
      const a = M[k], b = M[k + 1], e = A[Math.min(n, k + 2)], g = B[Math.min(n, k + 2)], u = .3 + r() * .45, v = .3 + r() * .45;
      s += F(poly([a, b, [mix(b[0], e[0], u), e[1]]]), c[1], `opacity="${r1(.35 + r() * .35)}"`);
      if (k % 2) s += F(poly([a, [mix(a[0], g[0], v), mix(a[1], g[1], .8)], b]), c[0], 'opacity=".28"');
    }
    if (c[2]) {
      const m = o.snow || 4, tear = (p, q, k) => { const z = []; for (let i = 1; i < k; i++) z.push([mix(p[0], q[0], i / k), mix(p[1], q[1], i / k) + (i % 2 ? -1 : 1) * h * (.006 + r() * .026)]); return z; };
      s += F(poly([...A.slice(0, m + 1), ...tear(A[m], M[m], 7), ...M.slice(0, m + 1).reverse()]), c[2]) + F(poly([...M.slice(0, m + 1), ...tear(M[m], B[m], 7), ...B.slice(0, m + 1).reverse()]), c[3]);
      for (let k = 1; k < m; k++) s += F(poly([M[k], M[k + 1], [mix(M[k + 1][0], A[k + 1][0], .35 + r() * .4), A[k + 1][1]]]), c[3], 'opacity=".55"');
    }
    return s;
  }
  // a rolling line of hills across the screen, filled down to y1
  function ridge(r, x0, x1, y, amp, n, y1) { const p = []; for (let i = 0; i <= n; i++) p.push([mix(x0, x1, i / n), y + (r() - .5) * 2 * amp]); return { p, d: curve(p) + `L${r1(x1)} ${r1(y1)}L${r1(x0)} ${r1(y1)}Z` }; }
  const cloud = (x, y, w, h, c, o = 1) => { let d = ''; const n = 3; for (let i = 0; i < n; i++) { const ww = w * [1, .62, .36][i], xx = x + w * [0, .16, .4][i], yy = y - h * i * .92; d += `M${r1(xx + h / 2)} ${r1(yy)}h${r1(Math.max(1, ww - h))}a${r1(h / 2)} ${r1(h / 2)} 0 0 0 0 ${r1(-h)}h${r1(-Math.max(1, ww - h))}a${r1(h / 2)} ${r1(h / 2)} 0 0 0 0 ${r1(h)}Z`; } return F(d, c, `opacity="${o}"`); };

  // a fin of silk: rays between two curves a and b (4 points each) that leave the body; the hem waves
  function fin(id, a, b, n, wave, c, lift = 0) {
    const cut = (p, t) => { const l = (u, v) => [mix(u[0], v[0], t), mix(u[1], v[1], t)], q0 = l(p[0], p[1]), q1 = l(p[1], p[2]), q2 = l(p[2], p[3]), r0 = l(q0, q1), r2 = l(q1, q2); return [p[0], q0, r0, l(r0, r2)]; };
    const rays = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.map((e, k) => [mix(e[0], b[k][0], t), mix(e[1], b[k][1], t)]); p[2][1] -= Math.sin(t * Math.PI) * lift; return cut(p, 1 - wave * (.5 + .5 * Math.sin(t * Math.PI * 5 + .8)) - wave * 2.2 * Math.sin(t * Math.PI)); });
    const cub = p => `C${pt(p[1])} ${pt(p[2])} ${pt(p[3])}`, hem = curve(rays.map(e => e[3])).replace(/^M[^C]*/, ''), z = rays[n];
    return F(`M${pt(a[0])}${cub(rays[0])}${hem}C${pt(z[2])} ${pt(z[1])} ${pt(z[0])}Z`, `url(#${id})`) + S(rays.map(e => `M${pt(e[0])}${cub(e)}`).join(''), c, .8, 'opacity=".5"') + S(`M${pt(rays[0][3])}${hem}`, '#ffe9c4', 1.1, 'opacity=".7"');
  }
  // 徽州鱼灯: painted silk over a bamboo frame, lit from inside. Drawn like a gongbi carp (small eye, plain mouth), three pieces so tail and fin can move
  function lantern(k) {
    const body = 'M-150 10C-146 -4 -126 -26 -98 -42C-56 -66 10 -74 66 -58C112 -45 146 -24 180 -12C187 -5 187 6 180 13C150 20 116 36 72 48C14 64 -54 62 -98 44C-126 33 -147 22 -150 10Z', gill = 'M-74 -53C-50 -30 -48 20 -76 51';
    const defs = `<defs>${RG('hz-e', [[0, '#6d1512', .75], [.6, '#6d1512', .4], [1, '#6d1512', 0]])}<clipPath id="hz-bc"><path d="${body}"/></clipPath><clipPath id="hz-hc"><path d="M-160 -80H-74V-53C-50 -30 -48 20 -76 51V80H-160Z"/></clipPath><clipPath id="hz-sc"><path d="M-74 -53C-50 -30 -48 20 -76 51V90H200V-90H-74Z"/></clipPath>
      ${G('hz-b', [[0, '#7d1717'], [.26, '#c2301f'], [.55, '#ec6a34'], [.8, '#f9b765'], [1, '#d9772f']])}${G('hz-h', [[0, '#8d1b18'], [.36, '#cf4526'], [.66, '#f3a25a'], [1, '#e9b77a']])}
      ${RG('hz-in', [[0, '#fff0bd', .85], [.45, '#ffcf7a', .4], [1, '#ffb050', 0]])}${RG('hz-f', [[0, '#ffab58', .42], [.5, '#ff9a4a', .16], [1, '#ff9a4a', 0]])}
      ${G('hz-t', [[0, '#cf3a22', .96], [.4, '#ea6a35', .84], [1, '#ffdca2', .34]], 0)}${G('hz-d', [[0, '#ffc98a', .55], [.6, '#d84a28', .9], [1, '#a92119', .96]])}${G('hz-p', [[0, '#c9361f', .92], [1, '#ffd595', .5]])}</defs>`;
    let sc = ''; for (let i = 0, x = -60; x < 186; i++) { const t = (x + 60) / 246, w = mix(17, 9.5, t), h = w * .82; for (let j = -7; j <= 7; j++) { const X = x + (j % 2 ? w * .5 : 0), y = j * h * .98 - 3 * (1 - t); sc += `M${r1(X)} ${r1(y - h)}C${r1(X + w * .86)} ${r1(y - h * .8)} ${r1(X + w * .86)} ${r1(y + h * .8)} ${r1(X)} ${r1(y + h)}`; } x += w; }
    const ribs = [-104, -40, 6, 54, 102, 146].map((x, i) => `M${x} -80C${x + 16 - i * 2} -30 ${x + 16 - i * 2} 30 ${x} 80`).join('');
    // the eye of a real carp: a thin gold iris round a wide dark pupil, set in a soft hollow; no brow, no expression
    const eye = C(-112, -12, 11, 'url(#hz-e)') + C(-112, -12, 6.9, '#4a100d') + C(-112, -12, 6.2, '#dca24a') + C(-112, -12, 6.2, 'none', 'stroke="#7a2c12" stroke-width=".7"') + C(-111.6, -12, 4.5, '#1b0907') + C(-113.4, -14, 1.05, '#fff3d8', 'opacity=".9"') + S('M-122 -14C-118 -21 -108 -22.5 -101 -17', '#ffe0a0', .9, 'opacity=".6" stroke-linecap="round"');
    // painted clouds on the cheek and brow, the way the village paints its lanterns
    const paint = S('M-82 22C-92 30 -106 26 -105 16C-104 9 -94 8 -93 15C-93 19 -97 20 -99 18M-88 4C-80 8 -78 16 -82 22', '#fff0c8', 1.5, 'opacity=".85" stroke-linecap="round"') + S('M-116 -30C-104 -42 -90 -48 -76 -51M-108 -32C-98 -40 -88 -44 -74 -46', '#ffd58c', 1.1, 'opacity=".75"');
    const main = `<path d="${body}" fill="url(#hz-b)"/><g clip-path="url(#hz-bc)"><g clip-path="url(#hz-sc)">${S(sc, '#6d1210', 1.5, 'opacity=".42" transform="translate(1.2 1)"')}${S(sc, '#ffd998', .95, 'opacity=".9"')}</g>
      <path d="${body}" fill="url(#hz-h)" clip-path="url(#hz-hc)"/><ellipse cx="10" cy="14" rx="150" ry="54" fill="url(#hz-in)"/>${S(ribs, '#5a1210', 1, 'opacity=".22"')}</g>` +
      S(gill, '#5a1210', 3, 'opacity=".55" transform="translate(2 0)"') + S(gill, '#ffe0a0', 1.8) + S('M-83 -50C-61 -28 -59 19 -84 47', '#ffe0a0', .9, 'opacity=".6"') + paint + eye + C(-133, -7, 1.3, '#5a1210') +
      S('M-151 10C-146 10.5 -141 11 -136 10.4', '#5a1210', 1.3, 'stroke-linecap="round"') + S('M-147 3C-152 5 -154.5 9 -151 11C-151 14 -148 16 -144 16', '#ffd9a0', 1.2, 'stroke-linecap="round"') + S('M-134 4C-130 9 -131 15 -136 19', '#7d2114', .8, 'opacity=".55" stroke-linecap="round"') + S(body, '#ffdf9f', 1.3, 'opacity=".8"') +
      S('M-138 18C-152 26 -160 40 -176 42M-128 24C-134 38 -132 52 -144 64', '#ffd998', 1.3, 'opacity=".9" stroke-linecap="round"');
    const dorsal = fin('hz-d', [[-52, -62], [-46, -96], [-14, -122], [34, -128]], [[104, -45], [122, -58], [142, -66], [168, -64]], 15, .05, '#ffe2ae', 10);
    const under = fin('hz-p', [[14, 58], [26, 78], [44, 94], [70, 104]], [[52, 52], [74, 64], [96, 72], [120, 74]], 8, .06, '#ffe2ae') + fin('hz-p', [[112, 35], [124, 50], [140, 62], [160, 68]], [[142, 24], [158, 34], [174, 40], [192, 42]], 6, .06, '#ffe2ae');
    const tail = fin('hz-t', [[174, -9], [214, -30], [246, -92], [330, -112]], [[176, 1], [222, -4], [262, -22], [316, -12]], 13, .06, '#ffe6b8', 8) + fin('hz-t', [[176, -1], [222, 4], [262, 24], [318, 18]], [[174, 10], [208, 34], [236, 104], [312, 128]], 13, .06, '#ffe6b8', -8);
    const pec = fin('hz-p', [[-58, 34], [-40, 52], [-26, 82], [6, 100]], [[-36, 26], [-8, 36], [22, 56], [46, 62]], 10, .06, '#ffe6b8');
    const svg = (cls, inner) => `<svg class="${cls}" viewBox="-240 -180 640 360" width="${r1(640 * k)}" height="${r1(360 * k)}" style="left:${r1(-320 * k)}px;top:${r1(-180 * k)}px">${inner}</svg>`;
    return `<div class="fish">${svg('glow', defs + '<ellipse cx="40" cy="0" rx="270" ry="170" fill="url(#hz-f)"/>')}${svg('tail', tail)}${svg('', dorsal + under + main)}${svg('pec', pec)}</div>`;
  }

  // ---------- the scenes ----------
  // each: { ink 'light' | 'dark' (colour of the type on it), base, lights [x, y, r, colour, strength] × 5, air, draw(g) → layers }
  // g = { W, H, f (+1: photograph and words left, the drawing's subject right; −1 the other way round), ph (upright screen: subject above the photograph),
  //       hx, hy, hr (middle and half size of the room the page leaves free: the subject belongs there, never behind the photograph),
  //       u0 (where that room begins, 0–1 across the screen, counted from the photograph's side), r (random) }
  const SCENES = {

    // 巴黎 — a rose window turning behind the cover; its colours fall on the floor
    paris: { ink: 'light', under: 1, base: '#0a0911', air: { k: 'motes', n: 46, c: ['150,170,255', '255,205,140', '230,120,150'] },
      lights: [[.08, .62, .42, '#1b2f8c', .95], [.55, .98, .4, '#45226a', .9], [.96, .86, .34, '#7a1a38', .85], [.62, .3, .3, '#54431f', .5], [.3, .1, .34, '#141f5c', .8]],
      draw(g) {
        const { r, H, W, ph } = g, rad = g.hr * (ph ? 1.04 : 1.1), ox = g.hx, P = (q, a) => `${r1(Math.cos(a) * q * rad / 100)},${r1(Math.sin(a) * q * rad / 100)}`, k = rad / 100;
        const BLUE = ['#1d3a96', '#2549b0', '#2f5cc8', '#18307c', '#3a6bd6'], RUBY = ['#9e1b36', '#b8263f', '#86152d', '#c93a4a'], ACC = ['#d9a238', '#2b7d57', '#5b3594', '#e0b45a', '#6f45ad'];
        const pick = b => r() < .17 ? ACC[(r() * ACC.length) | 0] : b[(r() * b.length) | 0];
        const sec = (a, b, p, q) => `M${P(a, p)}L${P(b, p)}A${r1(b * k)} ${r1(b * k)} 0 0 1 ${P(b, q)}L${P(a, q)}A${r1(a * k)} ${r1(a * k)} 0 0 0 ${P(a, p)}Z`;
        const pie = (q, a, rr, cols, n) => { let o = ''; const x = Math.cos(a) * q * k, y = Math.sin(a) * q * k, z = rr * k; for (let i = 0; i < n; i++) { const p = a + i / n * TAU, e = a + (i + 1) / n * TAU; o += F(`M${r1(x)} ${r1(y)}L${r1(x + Math.cos(p) * z)} ${r1(y + Math.sin(p) * z)}A${r1(z)} ${r1(z)} 0 0 1 ${r1(x + Math.cos(e) * z)} ${r1(y + Math.sin(e) * z)}Z`, pick(cols)); } return o + C(x, y, rr * k * .34, pick(cols === BLUE ? RUBY : BLUE)); };
        let gl = C(0, 0, 97 * k, '#0c1238'), tr = '';
        const N = 12;
        for (let i = 0; i < 24; i++) gl += F(sec(10, 24, i / 24 * TAU, (i + 1) / 24 * TAU), pick(i % 2 ? BLUE : RUBY));
        for (let i = 0; i < N; i++) {
          const a = i / N * TAU - TAU / 4, da = TAU / N * .4, b = i % 2 ? RUBY : BLUE, rs = [28, 34, 40, 46, 52, 57, 61];
          for (let u = 0; u < rs.length - 1; u++) for (let v = 0; v < 4; v++) gl += F(sec(rs[u], rs[u + 1], a - da + v * da / 2, a - da + (v + 1) * da / 2), pick(b));
          gl += pie(68.5, a, 6.4, i % 2 ? BLUE : RUBY, 6);
          for (const s of [-1, 1]) gl += pie(82, a + s * TAU / N / 4, 7.6, (i + (s > 0 ? 1 : 0)) % 2 ? RUBY : BLUE, 8);
          gl += pie(92.6, a, 3, BLUE, 4) + pie(92.6, a + TAU / N / 2, 3, RUBY, 4) + pie(70, a + TAU / N / 2, 4, ['#2f5cc8', '#d9a238'], 4);
          tr += `M${P(26, a + TAU / N / 2)}L${P(64, a + TAU / N / 2)}M${P(74, a)}L${P(97, a)}`;
          const c = (q, an, rr) => { const x = Math.cos(an) * q * k, y = Math.sin(an) * q * k; tr += `M${r1(x + rr * k)} ${r1(y)}a${r1(rr * k)} ${r1(rr * k)} 0 1 0 ${r1(-2 * rr * k)} 0a${r1(rr * k)} ${r1(rr * k)} 0 1 0 ${r1(2 * rr * k)} 0`; };
          c(68.5, a, 7); c(82, a - TAU / N / 4, 8.3); c(82, a + TAU / N / 4, 8.3); c(92.6, a, 3.4); c(92.6, a + TAU / N / 2, 3.4); c(70, a + TAU / N / 2, 4.5);
          const e1 = P(28, a - da), e2 = P(58, a - da), e3 = P(58, a + da), e4 = P(28, a + da);
          tr += `M${e1}L${e2}Q${P(66, a - da * .5)} ${P(63, a)}Q${P(66, a + da * .5)} ${e3}L${e4}`;
        }
        for (const q of [9.5, 25, 27, 98, 101]) tr += `M${r1(q * k)} 0A${r1(q * k)} ${r1(q * k)} 0 1 0 ${r1(-q * k)} 0A${r1(q * k)} ${r1(q * k)} 0 1 0 ${r1(q * k)} 0`;
        const box = [-rad * 1.04, -rad * 1.04, rad * 2.08, rad * 2.08];
        const rose = `<g stroke="#07060c" stroke-width="${r1(.55 * k)}">${gl}</g>` + S(tr, '#5d5446', 1.7 * k) + S(tr, '#a99b82', .8 * k) + C(0, 0, 9 * k, '#d9a238') + C(0, 0, 5.4 * k, '#9e1b36');
        // tall lancets, dim, on the side of the words
        let la = ''; const lw = H * .115, lx = g.f > 0 ? W * .06 : W * .66;
        if (!ph) for (let i = 0; i < 3; i++) { const x = lx + i * lw * 1.22, y = H * (.14 - (i === 1 ? .07 : 0)); la += `M${r1(x)} ${r1(H * 1.3)}V${r1(y + lw)}Q${r1(x)} ${r1(y + lw * .35)} ${r1(x + lw / 2)} ${r1(y)}Q${r1(x + lw)} ${r1(y + lw * .35)} ${r1(x + lw)} ${r1(y + lw)}V${r1(H * 1.3)}`; for (let j = 0; j < 8; j++) la += `M${r1(x)} ${r1(y + lw * (1.1 + j * .95))}L${r1(x + lw / 2)} ${r1(y + lw * (.62 + j * .95))}L${r1(x + lw)} ${r1(y + lw * (1.1 + j * .95))}`; }
        return [
          L(.05, [0, -H * .1, W, H * 1.4], S(la, '#8d86b0', 1, 'opacity=".2"')),
          { z: .1, box, inner: rose, cls: 'spin', style: '--t:260s', at: [ox, g.hy] },
          { z: .1, box, html: '<i class="sweep"></i>', cls: 'spin', style: '--t:34s', at: [ox, g.hy] },
          { z: .3, pool: rose, box, at: [g.hx, H * (ph ? .92 : 1.0)], size: rad * 1.25 },
        ];
      } },

    // 北京 — palace roofs one behind the other on the central axis, a low red sun, snow
    beijing: { ink: 'light', base: '#230708', air: { k: 'snow', n: 120, c: ['255,240,232'] },
      lights: [[.7, .42, .4, '#8c1f1a', .95], [.1, .8, .4, '#5c1012', .9], [.95, .1, .32, '#3c0b0e', .9], [.5, .95, .44, '#a03a1e', .6], [.25, .15, .36, '#4a0d10', .8]],
      draw(g) {
        const { W, H, ph } = g, cx = g.hx, u = ph ? W * 1.05 : Math.min(W, H * 1.75) * .84, lift = ph ? H * .52 : 0;
        const roof = (x, y, wb, wt, h, up, c1, c2, id) => { const a = wb / 2, b = wt / 2; let d = `M${r1(x - a)} ${r1(y - up)}Q${r1(x - a * .84)} ${r1(y)} ${r1(x - a * .66)} ${r1(y)}L${r1(x + a * .66)} ${r1(y)}Q${r1(x + a * .84)} ${r1(y)} ${r1(x + a)} ${r1(y - up)}Q${r1(x + b + (a - b) * .2)} ${r1(y - h * .5)} ${r1(x + b)} ${r1(y - h)}L${r1(x - b)} ${r1(y - h)}Q${r1(x - b - (a - b) * .2)} ${r1(y - h * .5)} ${r1(x - a)} ${r1(y - up)}Z`, t = ''; const n = Math.round(wb / 13);
          for (let i = 1; i < n; i++) { const k = i / n * 2 - 1, e = Math.max(0, Math.abs(k) - .66) / .34; t += `M${r1(x + b * k)} ${r1(y - h)}Q${r1(x + (b + (a - b) * .32) * k)} ${r1(y - h * .5)} ${r1(x + a * k)} ${r1(y - up * e * e)}`; }
          return `<defs>${G(id, [[0, c1], [1, c2]])}</defs>` + F(d, `url(#${id})`) + S(t, '#000', 1, 'opacity=".2"') + S(`M${r1(x - a)} ${r1(y - up)}Q${r1(x - a * .84)} ${r1(y)} ${r1(x - a * .66)} ${r1(y)}L${r1(x + a * .66)} ${r1(y)}Q${r1(x + a * .84)} ${r1(y)} ${r1(x + a)} ${r1(y - up)}`, '#f2cf85', 2, 'opacity=".75"'); };
        const hall = (x, y, w, id, o) => { const c = o.c, bh = w * .115; let s = '';
          s += R(x - w * .56, y, w * 1.12, w * .022, c.m) + R(x - w * .6, y + w * .022, w * 1.2, w * .022, c.m, 'opacity=".75"') + R(x - w * .64, y + w * .044, w * 1.28, w * .022, c.m, 'opacity=".55"');
          s += R(x - w * .4, y - bh, w * .8, bh, c.w); for (let i = 0; i <= 11; i++) s += R(x - w * .4 + i * w * .8 / 11 - w * .006, y - bh, w * .012, bh, c.p); for (let i = 0; i < 11; i++) { const X = x - w * .4 + (i + .18) * w * .8 / 11; s += R(X, y - bh * .78, w * .8 / 11 * .64, bh * .78, c.d); }
          s += R(x - w * .42, y - bh - w * .018, w * .84, w * .02, c.t); for (let i = 0; i < 40; i++) s += R(x - w * .415 + i * w * .83 / 40, y - bh - w * .014, w * .008, w * .01, c.g);
          s += roof(x, y - bh - w * .016, w, w * .74, w * .09, w * .03, c.a, c.b, id + 'a');
          s += R(x - w * .34, y - bh - w * .136, w * .68, w * .034, c.t); for (let i = 0; i < 34; i++) s += R(x - w * .335 + i * w * .67 / 34, y - bh - w * .13, w * .008, w * .016, c.g);
          s += roof(x, y - bh - w * .132, w * .82, w * .5, w * .135, w * .032, c.a, c.b, id + 'b');
          const t = y - bh - w * .267; s += R(x - w * .26, t - w * .012, w * .52, w * .016, c.g) + F(`M${r1(x - w * .262)} ${r1(t + w * .004)}q${r1(-w * .012)} ${r1(-w * .03)} ${r1(w * .008)} ${r1(-w * .04)}q${r1(w * .02)} 0 ${r1(w * .016)} ${r1(w * .02)}l${r1(w * .008)} ${r1(w * .02)}Z M${r1(x + w * .262)} ${r1(t + w * .004)}q${r1(w * .012)} ${r1(-w * .03)} ${r1(-w * .008)} ${r1(-w * .04)}q${r1(-w * .02)} 0 ${r1(-w * .016)} ${r1(w * .02)}l${r1(-w * .008)} ${r1(w * .02)}Z`, c.g);
          return s; };
        const near = { a: '#d99a3c', b: '#8f4a1b', m: '#d9b9a0', w: '#8e1f1a', p: '#5a0f10', d: '#6b1614', t: '#1f4f52', g: '#e8bd6a' }, mid = { a: '#a8602a', b: '#6e2c17', m: '#93594a', w: '#6b1716', p: '#480c0e', d: '#520f10', t: '#33393c', g: '#b9803f' }, far = { a: '#7c3420', b: '#561a14', m: '#6d2f2a', w: '#4f1012', p: '#3a0a0c', d: '#3f0b0d', t: '#3d2023', g: '#84452b' };
        const wall = (y, h, c, o) => R(-W * .1, y, W * 1.2, h, c) + F(poly([[-W * .1, y - h * .12], [W * 1.1, y - h * .12], [W * 1.12, y], [-W * .12, y]]), o) + S(`M${-W * .1} ${r1(y)}H${r1(W * 1.1)}`, '#f2cf85', 1.5, 'opacity=".5"');
        // door studs, nine by nine, on the side of the words
        let st = ''; const dx = g.f > 0 ? W * .035 : W * .66, sg = Math.min(W * .031, H * .056);
        if (!ph) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = dx + i * sg * 1.18, y = H * .15 + j * sg * 1.18; st += C(x, y, sg * .3, '#c98a3a') + C(x - sg * .07, y - sg * .08, sg * .14, '#f0c878'); }
        let sw = ''; for (const [x, y, s] of [[-.95, -.42, 1], [-.62, -.2, .7], [.66, -.6, .8], [1, -.36, .5], [-.3, -.72, .55]].map(([a, b, c]) => [cx + a * g.hr, g.hy + b * g.hr, c * (ph ? .5 : 1)])) sw += F(`M${r1(x)} ${r1(y)}q${r1(-26 * s)} ${r1(-20 * s)} ${r1(-52 * s)} ${r1(-8 * s)}q${r1(26 * s)} ${r1(-2 * s)} ${r1(48 * s)} ${r1(18 * s)}l${r1(-8 * s)} ${r1(20 * s)}l${r1(12 * s)} ${r1(-14 * s)}l${r1(12 * s)} ${r1(14 * s)}l${r1(-8 * s)} ${r1(-20 * s)}q${r1(22 * s)} ${r1(-20 * s)} ${r1(48 * s)} ${r1(-18 * s)}q${r1(-26 * s)} ${r1(-12 * s)} ${r1(-52 * s)} ${r1(8 * s)}Z`, '#16050a');
        const sr = g.hr * (ph ? .98 : 1.02);
        return [
          L(.03, [cx - sr * 1.1, g.hy - sr * 1.1, sr * 2.2, sr * 2.2], `<defs>${G('bj-s', [[0, '#e2653a'], [.55, '#b8322a'], [1, '#7d1a1c']])}</defs>` + C(cx, g.hy, sr, 'url(#bj-s)'), 'breath'),
          L(.05, [0, 0, W, H], `<g opacity=".15">${st}</g>`),
          L(.12, [-W * .1, H * .4, W * 1.2, H * .95], wall(H * .84 - lift, H * .5, '#4a0f11', '#7c3420') + hall(cx, H * .84 - lift, u * .46, 'f1', { c: far }) + hall(cx - u * .52, H * .87 - lift, u * .3, 'f2', { c: far }) + hall(cx + u * .52, H * .87 - lift, u * .3, 'f3', { c: far })),
          L(.2, [-W * .1, H * .5, W * 1.2, H * .85], wall(H * .92 - lift, H * .42, '#6b1716', '#a8602a') + hall(cx, H * .93 - lift, u * .72, 'm1', { c: mid }) + hall(cx - u * .78, H * .96 - lift, u * .4, 'm2', { c: mid }) + hall(cx + u * .78, H * .96 - lift, u * .4, 'm3', { c: mid })),
          L(.32, [-W * .1, H * .82, W * 1.2, H * .6], wall(H * .985 - lift, H * .42, '#8e1f1a', '#d99a3c')),
          L(.08, [0, 0, W, H * .4], sw, 'glide'),
        ];
      } },

    // 徽州 — horse-head walls at dusk, the fish lantern swimming past, sparks
    huizhou: { ink: 'light', base: '#0c2b33', air: { k: 'embers', n: 70, c: ['255,150,70', '255,200,120'] },
      lights: [[.3, .3, .42, '#2b6f7c', .8], [.8, .1, .4, '#164852', .9], [.55, .78, .34, '#8f4a45', .55], [.05, .9, .36, '#0d3a40', .9], [.95, .7, .34, '#1d5a60', .8]],
      draw(g) {
        const { W, H, r, ph } = g, k = ph ? .62 : 1, B = H * 1.3;
        const hill = (y, a, c, s) => { const q = rng(s); return F(ridge(q, -W * .1, W * 1.1, y, a, 9, B).d, c); };
        // one gable: white wall, stepped tops, black tile caps with lifted ends
        const house = (x, y, w, h, st, c, id) => { const s = []; let caps = '', d = `M${r1(x)} ${r1(B)}`; const n = st * 2 + 1, sw = w / n; let py = 0;
          for (let i = 0; i < n; i++) { const lv = Math.min(i, n - 1 - i), Y = y - lv * h * .17; d += `L${r1(x + i * sw)} ${r1(Y)}L${r1(x + (i + 1) * sw)} ${r1(Y)}`; s.push([x + i * sw, Y, sw]); }
          d += `L${r1(x + w)} ${r1(B)}Z`;
          for (const [X, Y, q] of s) { const e = sw * .12, t = h * .035; caps += F(`M${r1(X - e)} ${r1(Y - t * 2.4)}Q${r1(X - e * .2)} ${r1(Y - t)} ${r1(X + q * .2)} ${r1(Y - t)}H${r1(X + q * .8)}Q${r1(X + q + e * .2)} ${r1(Y - t)} ${r1(X + q + e)} ${r1(Y - t * 2.4)}L${r1(X + q + e * .4)} ${r1(Y + t * .6)}H${r1(X - e * .4)}Z`, c[1]); for (let j = 0; j < q / 9; j++) caps += R(X + j * 9, Y + t * .6, 4, t * .8, c[1]); }
          const win = []; const wy = y + h * .16; for (let i = 0; i < Math.max(1, Math.round(w / 90)); i++) { const X = x + w * (.2 + r() * .55), Y = wy + r() * h * .3, lit = r() < .5; win.push(R(X, Y, 13 * k, 17 * k, lit ? '#ffbe6a' : c[2]) + R(X - 3, Y - 5, 19 * k, 3, c[1])); if (lit) win.push(C(X + 6, Y + 8, 26 * k, 'url(#hz-g)')); }
          return F(d, c[0]) + F(`M${r1(x)} ${r1(y + h * .5)}q${r1(w * .3)} ${r1(-h * .12)} ${r1(w * .5)} ${r1(h * .1)}T${r1(x + w)} ${r1(y + h * .4)}V${r1(B)}H${r1(x)}Z`, c[3], 'opacity=".5"') + win.join('') + caps; };
        const row = (y, w, h, c, s) => { const q = rng(s); let x = -W * .12, o = ''; while (x < W * 1.1) { const ww = w * (.7 + q() * .7), hh = h * (.8 + q() * .5); o += house(x, y - hh * (.2 + q() * .35), ww, hh, 1 + (q() * 2 | 0), c); x += ww * (.86 + q() * .2); } return o; };
        const df = `<defs>${RG('hz-g', [[0, '#ffb45c', .55], [1, '#ffb45c', 0]])}</defs>`;
        // lanterns on a line
        let ln = ''; const lo = H * (ph ? .09 : .2), a = [W * -.02, H * (ph ? .03 : .06)], b = [W * 1.02, H * (ph ? 0 : .02)], nL = ph ? 5 : 11; ln += S(`M${pt(a)}Q${r1(W * .5)} ${r1(lo)} ${pt(b)}`, '#061a1f', 1.6);
        for (let i = 1; i < nL; i++) { const t = i / nL, x = (1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * W * .5 + t * t * b[0], y = (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * lo + t * t * b[1], z = (ph ? 11 : 15) * k + (i % 3) * 3; ln += C(x, y + z * 1.9, z * 3.6, 'url(#hz-l)') + S(`M${r1(x)} ${r1(y)}v${r1(z * .7)}`, '#061a1f', 1.4) + `<ellipse cx="${r1(x)}" cy="${r1(y + z * 1.9)}" rx="${r1(z)}" ry="${r1(z * 1.2)}" fill="#c4322a"/><ellipse cx="${r1(x)}" cy="${r1(y + z * 1.9)}" rx="${r1(z * .45)}" ry="${r1(z * 1.2)}" fill="#ff7a45"/>` + R(x - z * .45, y + z * .62, z * .9, z * .22, '#f0b45a') + R(x - z * .45, y + z * 2.95, z * .9, z * .22, '#f0b45a') + S(`M${r1(x)} ${r1(y + z * 3.2)}v${r1(z * 1.1)}`, '#f0b45a', 1.6); }
        const fish = lantern(ph ? Math.min(W, H * .6) * .0014 : Math.min(1.5, g.hr / 278));
        return [
          L(.06, [-W * .1, H * .3, W * 1.2, H], hill(H * .56, H * .07, '#1b525c', 5) + hill(H * .66, H * .05, '#174650', 9)),
          L(.14, [-W * .1, H * .4, W * 1.2, H * .95], df + row(H * .84, 150 * k, 170 * k, ['#5f8a90', '#0b2a31', '#1d4a52', '#3e6b72'], 21)),
{ z: .2, box: [0, 0, 10, 10], html: fish, at: [g.hx, g.hy + (ph ? H * .03 : H * .04)], cls: 'float' },
          L(.3, [-W * .1, H * .68, W * 1.2, H * .72], df + row(H * 1.02, 250 * k, 210 * k, ['#a9c0c0', '#07181c', '#23525a', '#6f9698'], 40)),
          L(.1, [-W * .05, -H * .05, W * 1.1, H * .4], `<defs>${RG('hz-l', [[0, '#ff7a45', .5], [1, '#ff7a45', 0]])}</defs>` + ln, 'hang'),
        ];
      } },

    // 云南 — faceted snow peaks catching the first gold, bands of cloud
    dian: { ink: 'light', base: '#0f1c45', air: { k: 'motes', n: 40, c: ['255,214,150', '200,215,255'] },
      lights: [[.3, .28, .4, '#3d5fb4', .9], [.62, .5, .3, '#b9784a', .5], [.95, .12, .4, '#1c2f74', .9], [.05, .95, .4, '#15245a', .9], [.75, .92, .4, '#33489a', .8]],
      draw(g) {
        const { W, H, r, ph } = g, B = H * 1.3, cx = g.hx, sr = ph ? W * .26 : H * .18, sx = cx + g.f * g.hr * (ph ? .74 : .7), sy = H * (ph ? .15 : .24);
        const back = [], mid = []; for (let i = 0; i < 7; i++) back.push(mount(rng(30 + i), W * (-.04 + i * .18), H * 1.06, W * (ph ? .7 : .34), H * (.38 + r() * .16), ['#4d69b6', '#33498f', '#8fa4dc', '#6d85c9'], { n: 7, snow: 2 }));
        for (const [x, w, h, s] of ph ? [[.02, .9, .4, 5], [1.0, .9, .44, 6]] : [[-.02, .5, .5, 5], [.86, .56, .5, 6], [1.12, .4, .42, 8]]) mid.push(mount(rng(s), (g.f > 0 ? x : 1 - x) * W, H * 1.12, W * w, H * h, ['#c98a55', '#2a3b80', '#f4cf98', '#6277bd'], { snow: 4, lean: -.03 }));
        const front = []; for (let i = 0; i < 6; i++) front.push(mount(rng(60 + i), W * (i * .21 - .02), H * 1.24, W * (ph ? .62 : .36), H * (.32 + r() * .1), ['#24357a', '#141f52'], { n: 6 }));
        let cl = '', c2 = ''; const cr = rng(8); for (let i = 0; i < 7; i++) cl += cloud(W * (i * .24 - .3), H * (.6 + cr() * .16), W * (.2 + cr() * .14) * (ph ? 1.7 : 1), H * .024, i % 2 ? '#e9c9a0' : '#a9b9e6', .5); for (let i = 0; i < 6; i++) c2 += cloud(W * (i * .3 - .3), H * (.84 + cr() * .1), W * (.26 + cr() * .14) * (ph ? 1.7 : 1), H * .03, '#8ea2da', .42);
        return [
          L(.02, [sx - sr * 2.4, sy - sr * 2.4, sr * 4.8, sr * 4.8], `<defs>${RG('dn-h', [[0, '#ffd9a0', .55], [1, '#ffd9a0', 0]])}</defs>` + C(sx, sy, sr * 2.3, 'url(#dn-h)') + C(sx, sy, sr * .62, '#ffe0ae'), 'breath'),
          L(.06, [-W * .1, H * .3, W * 1.2, H], back.join('')),
          L(.13, [-W * .1, H * .02, W * 1.2, H * 1.28], mount(rng(12), cx, H * 1.12, (ph ? 1.9 : .84) * W, H * (ph ? 1.02 : 1.0), ['#e0a062', '#2c3f8a', '#ffe3b4', '#7c92d6'], { n: 14, snow: 7, lean: g.f * -.03, spine: .05, steep: .84 }) + mid.join('')),
          L(.2, [-W * .4, H * .5, W * 1.9, H * .36], cl, 'drift', '--t:90s'),
          L(.27, [-W * .1, H * .74, W * 1.2, H * .66], front.join('')),
          L(.34, [-W * .4, H * .76, W * 1.9, H * .3], c2, 'drift back', '--t:120s'),
        ];
      } },

    // 新疆 — dunes folding into each other, a sun woven like Atlas silk, a string of camels
    xinjiang: { ink: 'light', base: '#3a1a0c', air: { k: 'sand', n: 110, c: ['255,214,160'] },
      lights: [[.3, .3, .4, '#b5642a', .85], [.8, .12, .42, '#7c3719', .9], [.6, .62, .36, '#d08a42', .6], [.05, .95, .4, '#5a2610', .9], [.98, .8, .36, '#8a451f', .8]],
      draw(g) {
        const { W, H, ph } = g, B = H * 1.32, sr = g.hr * (ph ? .98 : 1.0), dy = ph ? [.36, .55, .78, .352] : [.7, .8, .915, .862];
        // ikat sun: rows of feathered diamonds, clipped to a disc
        const cols = ['#f0b04e', '#c4432a', '#fbe3b0', '#1f6a6a', '#e07a34', '#8c2432']; let ik = ''; const q = rng(5), n = 9, cw = sr * 2 / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const x = -sr + (i + .5) * cw, y = -sr + (j + .5) * sr * .4 + (i % 2 ? sr * .2 : 0); for (let e = 4; e > 0; e--) { const w = cw * .62 * e / 4, h = sr * .24 * e / 4, c = cols[(i * 2 + j + e) % cols.length], p = [], m = 9; for (let t = 0; t <= m; t++) p.push([x + w * t / m, y - h * (1 - t / m) - (t % 2 ? h * .16 : 0)]); for (let t = 0; t <= m; t++) p.push([x + w * (1 - t / m), y + h * t / m + (t % 2 ? h * .16 : 0)]); for (let t = 0; t <= m; t++) p.push([x - w * t / m, y + h * (1 - t / m) + (t % 2 ? h * .16 : 0)]); for (let t = 0; t <= m; t++) p.push([x - w * (1 - t / m), y - h * t / m - (t % 2 ? h * .16 : 0)]); ik += F(poly(p), c); } }
        const sun = `<defs><clipPath id="xj-c"><circle r="${r1(sr)}"/></clipPath>${RG('xj-h', [[0, '#ffc870', .5], [.62, '#ffb050', .34], [1, '#ffb050', 0]])}</defs>` + C(0, 0, sr * 1.5, 'url(#xj-h)') + `<g clip-path="url(#xj-c)">` + R(-sr, -sr, sr * 2, sr * 2, '#d9702f') + ik + '</g>' + C(0, 0, sr, 'none', 'stroke="#ffd58c" stroke-width="2"');
        // a dune: a long crest; one side in light, the other in shade, wind ripples along it
        const dune = (y, a, s, lit, dark, rip) => { const p = []; for (let i = 0; i <= 8; i++) p.push([W * (-.1 + i * .15), y + Math.sin(i * 1.15 + s) * a + Math.sin(i * .5 + s * 2) * a * .6]); let o = F(curve(p) + `L${r1(W * 1.1)} ${r1(B)}L${r1(-W * .1)} ${r1(B)}Z`, lit);
          const id = 'xd' + Math.round(y) + (ph ? 'p' : ''), body = curve(p) + `L${r1(W * 1.1)} ${r1(B)}L${r1(-W * .1)} ${r1(B)}Z`, w = W * .15; let sh = '';
          for (let i = 1; i < 8; i++) if (p[i][1] < p[i - 1][1] && p[i][1] <= p[i + 1][1]) { const x = p[i][0], Y = p[i][1]; sh += `M${r1(x)} ${r1(Y - 9)}C${r1(x + w * .12)} ${r1(Y + a * .9)} ${r1(x - w * .55)} ${r1(Y + a * 1.7)} ${r1(x + w * .1)} ${r1(Y + a * 3)}S${r1(x - w * .1)} ${r1(Y + a * 6)} ${r1(x + w * .8)} ${r1(B)}H${r1(x + w * 4.6)}C${r1(x + w * 2.6)} ${r1(Y + a * 6)} ${r1(x + w * 3.1)} ${r1(Y + a * 3.4)} ${r1(x + w * 2.5)} ${r1(Y - a * 1.2)}L${r1(x + w)} ${r1(Y - a * 1.5)}Z`; }
          o += `<clipPath id="${id}"><path d="${body}"/></clipPath>` + F(sh, dark, `opacity=".62" clip-path="url(#${id})"`);
          let l = ''; for (let k = 1; k < rip; k++) l += curve(p.map((e, i) => [e[0], e[1] + a * .55 * k + Math.sin(i * 2.1 + k * .7) * a * .16])); return o + S(l, '#ffdca4', 1, 'opacity=".13"') + S(curve(p), '#ffe2ae', 1.6, 'opacity=".55"'); };
        const camel = 'M6 54L8 30Q8 22 16 20Q20 4 26 5Q31 7 32 17Q36 19 39 17Q42 4 48 5Q54 8 54 20Q60 24 62 22Q68 20 70 8Q70 1 77 1Q84 3 86 7L83 10L77 10Q77 26 66 32L60 34L61 54H57L55 36L50 35L49 54H45L45 35L22 35L20 54H16L16 36L12 38L10 54Z';
        let cam = ''; const kc = ph ? .5 : .72; for (let i = 0; i < 6; i++) cam += `<g transform="translate(${r1(i * 104 * kc)} ${i % 2 ? 2 : 0}) scale(${kc})">${F(camel, '#2a0f06')}${i % 3 === 1 ? F('M20 18Q30 8 40 16L42 28H18Z', '#b83a2a') : ''}</g>`; cam += S(`M${r1(50 * kc)} ${r1(8 * kc)}` + Array.from({ length: 5 }, (_, i) => `M${r1((82 + i * 104) * kc)} ${r1(6 * kc)}Q${r1((96 + i * 104) * kc)} ${r1(24 * kc)} ${r1((112 + i * 104) * kc)} ${r1(26 * kc)}`).join(''), '#2a0f06', 1);
        return [
          { z: .03, box: [-sr * 1.55, -sr * 1.55, sr * 3.1, sr * 3.1], inner: sun, at: [g.hx, g.hy - (ph ? 0 : H * .02)], cls: 'breath' },
          L(.08, [-W * .1, H * .3, W * 1.2, H * 1.05], dune(H * dy[0], H * .035, 1.1, '#a35a2a', '#6b3115', 7)),
          L(.15, [-W * .1, H * .45, W * 1.2, H * .95], dune(H * dy[1], H * .042, 3.4, '#bd7238', '#74371a', 8)),
          { z: .15, box: [0, -4, 640 * kc, 62 * kc], inner: cam, at: [0, H * dy[3] - 40 * kc], cls: 'walk', style: '--t:150s' },
          L(.24, [-W * .1, H * .74, W * 1.2, H * .66], dune(H * dy[2], H * .05, 5.2, '#d48b47', '#7c3c1c', 8)),
        ];
      } },

    // 富士 — daylight: Fuji in flat colour, a red sun, combed cloud, seigaiha waves, petals
    fuji: { ink: 'dark', base: '#c3d8ea', air: { k: 'petals', n: 46, c: ['238,150,170', '250,190,200', '255,225,228'] },
      lights: [[.3, .2, .46, '#e6eef4', .9], [.85, .1, .4, '#a8c8e4', .9], [.55, .66, .4, '#f2d9d6', .85], [.05, .9, .4, '#8fb6da', .8], [.95, .8, .36, '#b9d2e8', .8]],
      draw(g) {
        const { W, H, ph } = g, B = H * 1.3, cx = g.hx, w = ph ? W * 2.7 : W * 1.24, base = H * .92, top = H * (ph ? .1 : .13), sr = ph ? W * .19 : H * .12, sx = cx + g.f * (ph ? W * .3 : g.hr * .74), sy = H * (ph ? .15 : .2);
        const side = (s, n) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([cx + s * (w * .02 + w * .434 * Math.pow(t, 1.5) + w * .05 * t), top + (base - top) * Math.pow(t, .93)]); } return p; };
        const a = side(-1, 16), b = side(1, 16), m = ph ? 4 : 6; let z = []; const q = rng(4), nz = 19; for (let i = 0; i <= nz; i++) { const t = i / nz; z.push([mix(b[m][0], a[m][0], t), mix(b[m][1], a[m][1], t) + (i % nz ? (i % 2 ? -1 : 1) * H * (.012 + q() * .045) * (ph ? .4 : 1) : 0)]); }
        const fuji = `<defs>${G('fj-m', [[0, '#5d86b4'], [.6, '#7fa6cc'], [1, '#b4cde2']])}</defs>` + F(poly([...a, ...b.slice().reverse()]), 'url(#fj-m)') + F(poly([...a.slice(0, m + 1), ...z.slice().reverse(), ...b.slice(0, m + 1).reverse()]), '#fbfaf6') + F(poly([[cx + w * .004, top + 2], ...b.slice(0, m + 1), ...z.slice(1, 7), [cx + w * .012, top + (base - top) * .2]]), '#d5e0ec', 'opacity=".75"') + S(Array.from({ length: 13 }, (_, i) => { const t = (i + .5) / 13 * 2 - 1; return `M${r1(cx + t * w * .11)} ${r1(top + (base - top) * .4)}Q${r1(cx + t * w * .2)} ${r1(top + (base - top) * .62)} ${r1(cx + t * w * .38)} ${r1(base)}`; }).join(''), '#3f6a9a', 1, 'opacity=".22"');
        // combed clouds, long bands with round ends
        const band = (list, c, o) => list.map(([x, y, l, h]) => `<rect x="${r1(W * x)}" y="${r1(H * y)}" width="${r1(W * l)}" height="${r1(H * h)}" rx="${r1(H * h / 2)}" fill="${c}" opacity="${o}"/>`).join('');
        const sg = (y0, R0, rows, cs, ln) => { let o = ''; for (let j = 0; j < rows; j++) for (let x = -W * .2 + (j % 2 ? R0 : 0); x < W * 1.3; x += R0 * 2) { const y = y0 + j * R0 * .5; o += C(x, y + R0, R0, cs[0], `stroke="${ln}" stroke-width="1.4"`) + C(x, y + R0, R0 * .76, cs[1], `stroke="${ln}" stroke-width="1.2"`) + C(x, y + R0, R0 * .52, cs[0], `stroke="${ln}" stroke-width="1.2"`) + C(x, y + R0, R0 * .28, cs[2], `stroke="${ln}" stroke-width="1.2"`); } return o; };
        const T = ph ? .62 : 1, th = H * .2 * T, tw = th * 1.12, X = ph ? W * .84 : W * (.5 + g.f * .425), Y = H * .925;
        const torii = `<g fill="#c8442f">` + F(`M${r1(X - tw * .62)} ${r1(Y - th * 1.02)}Q${r1(X)} ${r1(Y - th * .93)} ${r1(X + tw * .62)} ${r1(Y - th * 1.02)}L${r1(X + tw * .57)} ${r1(Y - th * .9)}Q${r1(X)} ${r1(Y - th * .83)} ${r1(X - tw * .57)} ${r1(Y - th * .9)}Z`, '#c8442f') + F(`M${r1(X - tw * .64)} ${r1(Y - th * 1.07)}Q${r1(X)} ${r1(Y - th * .97)} ${r1(X + tw * .64)} ${r1(Y - th * 1.07)}L${r1(X + tw * .62)} ${r1(Y - th * 1.01)}Q${r1(X)} ${r1(Y - th * .92)} ${r1(X - tw * .62)} ${r1(Y - th * 1.01)}Z`, '#26303c') + R(X - tw * .46, Y - th * .68, tw * .92, th * .06, '#c8442f') + R(X - tw * .035, Y - th * .86, tw * .07, th * .2, '#c8442f') + F(poly([[X - tw * .36, Y - th * .88], [X - tw * .29, Y - th * .88], [X - tw * .33, Y + th * .3], [X - tw * .42, Y + th * .3]]), '#c8442f') + F(poly([[X + tw * .36, Y - th * .88], [X + tw * .29, Y - th * .88], [X + tw * .33, Y + th * .3], [X + tw * .42, Y + th * .3]]), '#c8442f') + '</g>';
        return [
          L(.02, [sx - sr * 1.2, sy - sr * 1.2, sr * 2.4, sr * 2.4], C(sx, sy, sr * .8, '#d8503c'), 'breath'),
          L(.05, [-W * .5, H * .1, W * 2, H * .3], band([[-.2, .16, .4, .02], [-.1, .19, .5, .02], [.5, .13, .34, .018], [.6, .16, .5, .018], [1.1, .2, .3, .02], [.2, .3, .28, .016]], '#fff', .7), 'drift', '--t:110s'),
          L(.1, [cx - w * .56, top - 6, w * 1.12, B - top], fuji),
          L(.17, [-W * .5, H * .5, W * 2, H * .4], band([[-.3, .7, .5, .026], [-.16, .735, .6, .026], [.4, .67, .5, .022], [.5, .7, .62, .024], [.72, .735, .5, .026], [1.1, .76, .4, .022], [.05, .775, .56, .024]], '#f3f1ee', .88), 'drift back', '--t:140s'),
          L(.24, [-W * .2, H * .8, W * 1.4, H * .6], sg(H * .85, H * .05, 10, ['#7ba4cd', '#e9eff4', '#3e6ea6'], '#f4f7fa'), 'bob'),
          ...(W < 520 ? [] : [L(.26, [X - tw, Y - th * 1.2, tw * 2, th * 1.6], torii)]),   // on a phone the words stand there
          L(.32, [-W * .2, H * .88, W * 1.4, H * .56], sg(H * .935, H * .066, 8, ['#36659f', '#dfe8f0', '#24497c'], '#eef3f8'), 'bob b2'),
        ];
      } },

    // 阿尔卑斯 — star trails wheeling round the pole over moonlit rock, one lit window
    alps: { ink: 'light', base: '#0d0b24', air: { k: 'stars', n: 150, c: ['255,255,255', '200,205,255', '255,225,190'], fall: 1 },
      lights: [[.3, .25, .44, '#39308c', .9], [.85, .12, .4, '#1c1a56', .9], [.6, .62, .34, '#6a4a9c', .6], [.05, .95, .4, '#17153f', .9], [.95, .85, .34, '#2f2a6e', .8]],
      draw(g) {
        const { W, H, r, ph } = g, B = H * 1.3, px = g.hx - g.f * g.hr * .35, py = H * (ph ? .1 : .16), RR = Math.hypot(W, H) * .78;
        let arcs = ''; const q = rng(17), cols = ['#ffffff', '#cfd4ff', '#ffe2bd', '#a9b4ff']; for (let i = 0; i < 230; i++) { const rr = 14 + Math.pow(q(), .72) * RR, a = q() * TAU, l = .28 + q() * .5, p = [Math.cos(a) * rr, Math.sin(a) * rr], e = [Math.cos(a + l) * rr, Math.sin(a + l) * rr]; arcs += S(`M${pt(p)}A${r1(rr)} ${r1(rr)} 0 0 1 ${pt(e)}`, cols[(q() * 4) | 0], .6 + q() * 1.2, `opacity="${r1(.15 + q() * .6)}" stroke-linecap="round"`); }
        const M = ['#8b82c9', '#2a2560', '#e6e3fb', '#5c54a4'], back = []; for (let i = 0; i < 7; i++) back.push(mount(rng(80 + i), W * (i * .18 - .04), H * 1.04, W * (ph ? .7 : .34), H * (.34 + r() * .16), ['#4d4691', '#2a2560', '#8f88cd', '#5a529f'], { n: 7, snow: 3 }));
        const pine = (x, y, h, c) => { let d = ''; for (let i = 0; i < 5; i++) { const w = h * (.1 + i * .055), Y = y - h + i * h * .17; d += `M${r1(x)} ${r1(Y)}L${r1(x + w)} ${r1(Y + h * .27)}L${r1(x - w)} ${r1(Y + h * .27)}Z`; } return F(d + `M${r1(x - h * .02)} ${r1(y - h * .1)}h${r1(h * .04)}v${r1(h * .2)}h${r1(-h * .04)}Z`, c); };
        const hill = ridge(rng(3), -W * .1, W * 1.1, H * .93, H * .025, 7, B); let pines = ''; const n = ph ? 26 : 64; for (let i = 0; i < n; i++) { const x = W * (-.08 + i / n * 1.16) + r() * 14, j = clamp(Math.round((x / W + .1) / 1.2 * 7), 0, 7); pines += pine(x, hill.p[j][1] + H * .035, H * (.05 + r() * .075), '#0a0920'); }
        const hx = ph ? W * .74 : g.hx - g.f * g.hr * .3, hy = H * .945, s = H * .085; const chalet = C(hx, hy - s * .3, s * 2.4, 'url(#al-w)') + R(hx - s * .5, hy - s * .55, s, s * .75, '#241a35') + F(poly([[hx - s * .78, hy - s * .5], [hx, hy - s * 1.06], [hx + s * .78, hy - s * .5], [hx + s * .7, hy - s * .4], [hx, hy - s * .9], [hx - s * .7, hy - s * .4]]), '#d9d6f2') + R(hx - s * .26, hy - s * .32, s * .2, s * .24, '#ffc36e') + R(hx + s * .06, hy - s * .32, s * .2, s * .24, '#ffc36e') + R(hx + s * .28, hy - s * 1.0, s * .13, s * .3, '#1a1330');
        return [
          { z: .02, box: [-RR, -RR, RR * 2, RR * 2], inner: arcs + C(0, 0, 3, '#fff'), at: [px, py], cls: 'spin', style: '--t:420s' },
          L(.07, [-W * .1, H * .4, W * 1.2, H * .95], back.join('')),
          L(.14, [-W * .1, H * .04, W * 1.2, H * 1.28], mount(rng(23), g.hx, H * 1.1, W * (ph ? 1.9 : .86), H * (ph ? 1.0 : 1.0), M, { n: 14, snow: 8, lean: g.f * .04, spine: -.03 * g.f, steep: .92 }) + mount(rng(31), ph ? W * 1.1 : W * (.5 - g.f * .3), H * 1.12, W * .6, H * .42, M, { snow: 5, steep: 1.1 }) + mount(rng(37), ph ? -W * .1 : g.hx + g.f * W * .27, H * 1.12, W * .5, H * .5, M, { snow: 4, steep: 1.2 })),
          L(.28, [-W * .1, H * .74, W * 1.2, H * .66], `<defs>${RG('al-w', [[0, '#ffc36e', .5], [1, '#ffc36e', 0]])}</defs>` + F(hill.d, '#100e2c') + chalet + pines),
        ];
      } },

    // 灵隐寺 — a lattice screen with gold light behind it, bamboo, incense
    lingyin: { ink: 'light', under: 1, veil: .86, base: '#1b1607', air: { k: 'smoke', n: 5, c: ['240,226,190'] },
      lights: [[.7, .4, .38, '#a8791f', .8], [.15, .15, .4, '#3f3a12', .9], [.95, .9, .36, '#6b4a12', .8], [.1, .9, .4, '#2f3413', .9], [.5, .75, .36, '#7a5a1a', .55]],
      draw(g) {
        const { W, H, r, ph } = g, B = H * 1.2;
        // 步步锦: nested stepped frames, four windows side by side across the whole wall
        const cell = H * (ph ? .2 : .335), nx = Math.ceil(W * 1.3 / cell) + 1, ny = 5, x0 = -W * .15, y0 = -H * .16; let d = '', gl = '';
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = x0 + i * cell, y = y0 + j * cell, c = cell, q = v => r1(v * c);
          d += `M${r1(x)} ${r1(y)}h${r1(c)}v${r1(c)}h${r1(-c)}Z M${r1(x + c * .14)} ${r1(y + c * .14)}h${q(.72)}v${q(.72)}h${q(-.72)}Z M${r1(x + c * .3)} ${r1(y + c * .3)}h${q(.4)}v${q(.4)}h${q(-.4)}Z`;
          d += `M${r1(x + c * .5)} ${r1(y)}v${q(.14)}M${r1(x + c * .5)} ${r1(y + c * .86)}v${q(.14)}M${r1(x)} ${r1(y + c * .5)}h${q(.14)}M${r1(x + c * .86)} ${r1(y + c * .5)}h${q(.14)}M${r1(x + c * .3)} ${r1(y + c * .14)}v${q(.16)}M${r1(x + c * .7)} ${r1(y + c * .14)}v${q(.16)}M${r1(x + c * .3)} ${r1(y + c * .7)}v${q(.16)}M${r1(x + c * .7)} ${r1(y + c * .7)}v${q(.16)}M${r1(x + c * .14)} ${r1(y + c * .3)}h${q(.16)}M${r1(x + c * .14)} ${r1(y + c * .7)}h${q(.16)}M${r1(x + c * .7)} ${r1(y + c * .3)}h${q(.16)}M${r1(x + c * .7)} ${r1(y + c * .7)}h${q(.16)}M${r1(x)} ${r1(y + c * .14)}h${q(.14)}M${r1(x + c * .14)} ${r1(y)}v${q(.14)}M${r1(x + c * .86)} ${r1(y)}v${q(.14)}M${r1(x + c * .86)} ${r1(y + c * .14)}h${q(.14)}M${r1(x)} ${r1(y + c * .86)}h${q(.14)}M${r1(x + c * .14)} ${r1(y + c * .86)}v${q(.14)}M${r1(x + c * .86)} ${r1(y + c * .86)}v${q(.14)}h${q(.14)}`;
          const mx = x + c / 2, my = y + c / 2, z = c * .115; for (let p = 0; p < 8; p++) { const a = p / 8 * TAU; gl += `M${r1(mx)} ${r1(my)}Q${r1(mx + Math.cos(a - .5) * z)} ${r1(my + Math.sin(a - .5) * z)} ${r1(mx + Math.cos(a) * z * 1.35)} ${r1(my + Math.sin(a) * z * 1.35)}Q${r1(mx + Math.cos(a + .5) * z)} ${r1(my + Math.sin(a + .5) * z)} ${r1(mx)} ${r1(my)}`; } }
        const gx = g.hx, gy = ph ? H * .24 : H * .46, gr = ph ? W * .98 : H * .84;
        const lat = `<defs>${RG('ly-g', [[0, '#ffd98a', .95], [.35, '#e0a63c', .72], [.7, '#8a6118', .3], [1, '#3a2a0a', 0]])}</defs>` + C(gx, gy, gr, 'url(#ly-g)') + S(d, '#1a1205', H * .0125) + S(d, '#6b4a1a', H * .0042) + F(gl, '#7a5219') + S(gl, '#1a1205', 1);
        const leaf = (x, y, l, a, c) => { const e = [x + Math.cos(a) * l, y + Math.sin(a) * l], n = [Math.cos(a + 1.57) * l * .085, Math.sin(a + 1.57) * l * .085], m = [mix(x, e[0], .35), mix(y, e[1], .35)]; return `M${r1(x)} ${r1(y)}Q${r1(m[0] + n[0])} ${r1(m[1] + n[1])} ${pt(e)}Q${r1(m[0] - n[0])} ${r1(m[1] - n[1])} ${r1(x)} ${r1(y)}Z`; };
        const bamboo = (x, w, lean, c, s) => { const q = rng(s); let st = '', lv = '', y = B, X = x, i = 0; while (y > -H * .2) { const h = H * (.11 + q() * .04), nx2 = X + lean * h; st += F(`M${r1(X - w / 2)} ${r1(y)}Q${r1((X + nx2) / 2 - w * .4)} ${r1(y - h / 2)} ${r1(nx2 - w / 2)} ${r1(y - h + 3)}h${r1(w)}Q${r1((X + nx2) / 2 + w * .4)} ${r1(y - h / 2)} ${r1(X + w / 2)} ${r1(y)}Z`, c); if (i > 1 && q() < .8) { const sd = q() < .5 ? -1 : 1, bl = H * (.05 + q() * .09), a0 = sd > 0 ? -.5 : Math.PI + .5, e = [nx2 + Math.cos(a0) * bl, y - h + Math.sin(a0) * bl]; st += S(`M${r1(nx2)} ${r1(y - h)}L${pt(e)}`, c, w * .16); for (let k = 0; k < 6; k++) lv += leaf(e[0], e[1], H * (.07 + q() * .06), (sd > 0 ? .5 : Math.PI - .5) + (q() - .5) * 1.5, c); } X = nx2; y -= h; i++; } return st + F(lv, c); };
        const side = g.f > 0 ? 1 : 0, xa = v => W * (side ? v : 1 - v), sgn = side ? 1 : -1;
        return [
          L(.05, [-W * .05, -H * .1, W * 1.1, H * 1.3], lat),
          { z: .09, box: [0, 0, W, H], html: '<i class="beams"></i>', at: [0, 0] },
          L(.18, [-W * .1, -H * .15, W * 1.2, H * 1.3], (ph ? [bamboo(W * .93, 13, .02, '#3e4a1c', 5)] : [bamboo(xa(.965), 20, -.05 * sgn, '#4a5722', 5), bamboo(xa(.9), 14, .04 * sgn, '#3a461a', 9), bamboo(xa(.03), 15, .05 * sgn, '#333e17', 14)]).join(''), 'sway', '--o:' + (side ? '100% 110%' : '0% 110%')),
          L(.32, [-W * .1, -H * .15, W * 1.2, H * 1.3], (ph ? [bamboo(W * .02, 20, .03, '#141a08', 23)] : [bamboo(xa(1.0), 34, -.03 * sgn, '#12170a', 23), bamboo(xa(.0), 30, .02 * sgn, '#12170a', 31)]).join(''), 'sway s2', '--o:' + (side ? '100% 110%' : '0% 110%')),
        ];
      } },

    // 伦敦 — blue hour on the Thames: the wheel turns, the clock keeps London time, lights lie in the water, rain
    london: { ink: 'light', base: '#0b1430', air: { k: 'rain', n: 110, c: ['190,210,255'] },
      lights: [[.3, .35, .44, '#2f4f96', .85], [.85, .1, .42, '#13235a', .9], [.55, .7, .32, '#8a5a52', .45], [.05, .95, .4, '#0f1d48', .9], [.95, .85, .34, '#1f3a78', .8]],
      draw(g) {
        const { W, H, ph } = g, wl = H * (ph ? .355 : .86), q = rng(6), warm = ['#ffd28a', '#ffb860', '#ffe6b8', '#bcd2ff'], X = v => W * (g.f > 0 ? v : 1 - v);
        const tower = (x, w, h, c, lit, base = wl) => { let s = R(x, base - h, w, h + 4, c); const cw = 7, ch = 10; for (let a = 4; a < w - 6; a += cw) for (let b = 8; b < h - 6; b += ch) if (q() < lit) s += R(x + a, base - h + b, 3.4, 5, warm[(q() * 4) | 0], `opacity="${r1(.35 + q() * .6)}"`); return s; };
        let far = '', near = ''; for (let x = -W * .1; x < W * 1.1;) { const w = 26 + q() * 60; far += tower(x, w, H * (.09 + q() * .16) * (ph ? .5 : 1), '#1f356f', .16); x += w * .94; }
        // the Shard, the Gherkin, a curved tower
        const sh = X(ph ? .5 : .782), shH = H * (ph ? .2 : .42); far += F(poly([[sh - 34, wl], [sh - 6, wl - shH], [sh - 2, wl - shH * .95], [sh + 3, wl - shH * 1.02], [sh + 34, wl]]), '#29437f') + S(Array.from({ length: 22 }, (_, i) => `M${r1(sh - 34 + 28 * i / 22)} ${r1(wl - shH * i / 22)}H${r1(sh + 34 - 31 * i / 22)}`).join(''), '#5d7cc2', .8, 'opacity=".5"') + F(poly([[sh - 34, wl], [sh - 6, wl - shH], [sh - 2, wl - shH * .95], [sh - 6, wl]]), '#4b69ad', 'opacity=".5"');
        if (!ph) { const gx = X(.5), gh = H * .25; far += F(`M${r1(gx - 26)} ${r1(wl)}C${r1(gx - 44)} ${r1(wl - gh * .5)} ${r1(gx - 24)} ${r1(wl - gh * .92)} ${r1(gx)} ${r1(wl - gh)}C${r1(gx + 24)} ${r1(wl - gh * .92)} ${r1(gx + 44)} ${r1(wl - gh * .5)} ${r1(gx + 26)} ${r1(wl)}Z`, '#2c4785') + S(Array.from({ length: 6 }, (_, i) => `M${r1(gx - 34 + i * 6)} ${r1(wl)}Q${r1(gx + 10 + i * 8)} ${r1(wl - gh * .5)} ${r1(gx - 6 + i * 3)} ${r1(wl - gh * .95)}M${r1(gx + 34 - i * 6)} ${r1(wl)}Q${r1(gx - 10 - i * 8)} ${r1(wl - gh * .5)} ${r1(gx + 6 - i * 3)} ${r1(wl - gh * .95)}`).join(''), '#7f9bd6', .8, 'opacity=".5"'); }
        // St Paul's
        const px = X(ph ? .64 : .73), ps = H * (ph ? .075 : .17), pc = '#33508f'; near += R(px - ps * .8, wl - ps * .42, ps * 1.6, ps * .42, pc) + R(px - ps * .32, wl - ps * .72, ps * .64, ps * .34, pc) + S(Array.from({ length: 9 }, (_, i) => `M${r1(px - ps * .28 + i * ps * .07)} ${r1(wl - ps * .7)}v${r1(ps * .26)}`).join(''), '#ffd9a0', 1.4, 'opacity=".55"') + F(`M${r1(px - ps * .3)} ${r1(wl - ps * .72)}C${r1(px - ps * .3)} ${r1(wl - ps * 1.12)} ${r1(px - ps * .1)} ${r1(wl - ps * 1.2)} ${r1(px)} ${r1(wl - ps * 1.22)}C${r1(px + ps * .1)} ${r1(wl - ps * 1.2)} ${r1(px + ps * .3)} ${r1(wl - ps * 1.12)} ${r1(px + ps * .3)} ${r1(wl - ps * .72)}Z`, '#4a68aa') + R(px - ps * .05, wl - ps * 1.36, ps * .1, ps * .16, pc) + S(`M${r1(px)} ${r1(wl - ps * 1.36)}v${r1(-ps * .16)}M${r1(px - ps * .03)} ${r1(wl - ps * 1.46)}h${r1(ps * .06)}`, '#ffd9a0', 1.6); for (const s of [-1, 1]) near += R(px + s * ps * .7 - ps * .08, wl - ps * .74, ps * .16, ps * .4, pc) + F(poly([[px + s * ps * .7 - ps * .08, wl - ps * .74], [px + s * ps * .7, wl - ps * .92], [px + s * ps * .7 + ps * .08, wl - ps * .74]]), pc);
        for (let i = 0; i < 9; i++) near += R(px - ps * .7 + i * ps * .165, wl - ps * .3, 3, ps * .16, '#ffcf8a', 'opacity=".8"');
        // Big Ben, with the hour it is in London now
        const bx = X(ph ? .84 : .9), bh = H * (ph ? .265 : .66), bw = bh * .115, bc = '#5a4a4c', bl = '#c99a5e'; let bb = R(bx - bw * 3.4, wl - bh * .3, bw * 6.8, bh * .3, '#3b3a5a'); for (let i = 0; i < 14; i++) bb += R(bx - bw * 3.2 + i * bw * .48, wl - bh * .24, bw * .2, bh * .15, '#ffc87e', 'opacity=".55"') + F(poly([[bx - bw * 3.3 + i * bw * .48, wl - bh * .3], [bx - bw * 3.2 + i * bw * .48, wl - bh * .345], [bx - bw * 3.1 + i * bw * .48, wl - bh * .3]]), '#3b3a5a');
        bb += R(bx - bw / 2, wl - bh * .66, bw, bh * .66, bc) + S(Array.from({ length: 5 }, (_, i) => `M${r1(bx - bw * .36 + i * bw * .18)} ${r1(wl - bh * .62)}V${r1(wl)}`).join(''), bl, 1.5, 'opacity=".5"') + R(bx - bw * .6, wl - bh * .82, bw * 1.2, bh * .17, bc) + R(bx - bw * .66, wl - bh * .83, bw * 1.32, bh * .012, bl) + R(bx - bw * .62, wl - bh * .655, bw * 1.24, bh * .01, bl) + R(bx - bw * .46, wl - bh * .885, bw * .92, bh * .06, '#ffcf8a', 'opacity=".85"') + S(Array.from({ length: 5 }, (_, i) => `M${r1(bx - bw * .46 + i * bw * .23)} ${r1(wl - bh * .885)}v${r1(bh * .06)}`).join(''), bc, 3) + F(poly([[bx - bw * .62, wl - bh * .885], [bx - bw * .28, wl - bh * .945], [bx + bw * .28, wl - bh * .945], [bx + bw * .62, wl - bh * .885]]), '#4a4152') + F(poly([[bx - bw * .24, wl - bh * .945], [bx, wl - bh * 1.05], [bx + bw * .24, wl - bh * .945]]), '#4a4152') + S(`M${r1(bx)} ${r1(wl - bh * 1.05)}v${r1(-bh * .03)}`, bl, 2);
        const cy = wl - bh * .735, cr = bw * .46; let hm = [10, 10]; try { hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', hour12: false }).format(new Date()).split(':').map(Number); } catch (e) { /* no time zones: ten past ten */ }
        const hand = (a, l, w) => `<line x1="${r1(bx)}" y1="${r1(cy)}" x2="${r1(bx + Math.sin(a) * l)}" y2="${r1(cy - Math.cos(a) * l)}" stroke="#1d1a2c" stroke-width="${r1(w)}" stroke-linecap="round"/>`;
        bb += C(bx, cy, cr * 2.6, 'url(#ln-c)') + C(bx, cy, cr * 1.08, bl) + C(bx, cy, cr, '#fff0cc') + S(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return `M${r1(bx + Math.sin(a) * cr * .8)} ${r1(cy - Math.cos(a) * cr * .8)}L${r1(bx + Math.sin(a) * cr * .93)} ${r1(cy - Math.cos(a) * cr * .93)}`; }).join(''), '#1d1a2c', 1.6) + hand((hm[0] % 12 + hm[1] / 60) / 12 * TAU, cr * .5, cr * .1) + hand(hm[1] / 60 * TAU, cr * .76, cr * .06);
        // the wheel
        const er = ph ? W * .21 : H * .2, ex = X(ph ? .24 : Math.max(.605, g.u0 + er / W + .01)); let wh = C(0, 0, er, 'none', 'stroke="#9db4ec" stroke-width="3"') + C(0, 0, er * .93, 'none', 'stroke="#6f8bcf" stroke-width="1"'); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; wh += S(`M0 0L${r1(Math.cos(a) * er)} ${r1(Math.sin(a) * er)}`, '#8aa3df', .8, 'opacity=".5"') + `<ellipse cx="${r1(Math.cos(a) * er * 1.045)}" cy="${r1(Math.sin(a) * er * 1.045)}" rx="${r1(er * .034)}" ry="${r1(er * .034)}" fill="${i % 4 ? '#dfe8ff' : '#ff8fa0'}"/>`; }
        // the bridge with a red bus, lamps
        const by = wl + H * .012; let br = R(-W * .1, by - H * .03, W * 1.2, H * .02, '#0d1734') + S(`M${r1(-W * .1)} ${r1(by - H * .034)}H${r1(W * 1.1)}`, '#5f78b8', 1.4); const nA = ph ? 4 : 8; for (let i = 0; i <= nA; i++) { const x = W * (-.1 + i * 1.2 / nA), w = W * 1.2 / nA; br += F(`M${r1(x)} ${r1(by - H * .012)}h${r1(w)}v${r1(H * .05)}h${r1(-w * .06)}Q${r1(x + w / 2)} ${r1(by - H * .012)} ${r1(x + w * .06)} ${r1(by + H * .038)}h${r1(-w * .06)}Z`, '#0d1734') + C(x + w / 2, by - H * .066, 15, 'url(#ln-l)') + S(`M${r1(x + w / 2)} ${r1(by - H * .034)}v${r1(-H * .03)}`, '#5f78b8', 1.6) + C(x + w / 2, by - H * .066, 3, '#ffe3b0'); }
        const bus = R(0, -34, 74, 30, '#c42e2a', 'rx="4"') + R(0, -20, 74, 2, '#7d1716') + Array.from({ length: 6 }, (_, i) => R(5 + i * 11.4, -31, 9, 8, '#ffe2a8') + R(5 + i * 11.4, -16, 9, 7, '#ffd08a')).join('') + C(15, -3, 5, '#0a0d1c') + C(59, -3, 5, '#0a0d1c');
        // lights in the water
        let wt = R(-W * .1, wl, W * 1.2, H * .5, 'url(#ln-w)'), rf = ''; for (let i = 0; i < (ph ? 34 : 90); i++) { const x = W * (-.05 + q() * 1.1), y = wl + 6 + q() * H * .1, l = H * (.02 + q() * .1), c = warm[(q() * 4) | 0]; for (let k = 0; k < 5; k++) rf += R(x - (4 + q() * 10) / 2 + (q() - .5) * 6, y + k * l / 5, 4 + q() * 13, 2, c, `opacity="${r1((.55 - k * .09) * (.4 + q() * .6))}"`); }
        for (let k = 0; k < 13; k++) rf += R(bx - bw * .5 + (q() - .5) * 12, wl + 10 + k * H * .012, bw * (.7 + q() * .6), 2.6, '#ffdca0', `opacity="${r1(.7 - k * .045)}"`);
        const df = `<defs>${RG('ln-c', [[0, '#ffe6b0', .6], [1, '#ffe6b0', 0]])}${RG('ln-l', [[0, '#ffdf9e', .7], [1, '#ffdf9e', 0]])}${G('ln-w', [[0, '#1b2f68'], [.3, '#101d47'], [1, '#0a1230']])}</defs>`;
        return [
          L(.07, [-W * .1, H * .3, W * 1.2, H * .6], far),
          { z: .12, box: [-er * 1.12, -er * 1.12, er * 2.24, er * 2.24], inner: wh, at: [ex, wl - er * 1.02], cls: 'spin', style: '--t:180s' },
          L(.12, [-W * .1, H * .15, W * 1.2, H * .74], df + S(`M${r1(ex)} ${r1(wl - er * 1.02)}L${r1(ex - er * .42)} ${r1(wl)}M${r1(ex)} ${r1(wl - er * 1.02)}L${r1(ex + er * .42)} ${r1(wl)}`, '#8aa3df', 3) + near + bb),
          L(.16, [-W * .1, wl - 2, W * 1.2, H * .5], df + wt),
          L(.16, [-W * .1, wl - 2, W * 1.2, H * .3], rf, 'shimmer'),
          { z: .22, box: [-2, -38, 80, 42], inner: bus, at: [0, by - H * .034], cls: 'ride', style: '--t:26s' },
          L(.22, [-W * .1, by - H * .1, W * 1.2, H * .16], df + br),
        ];
      } },

    // South Downs — white cliffs over a pale sea, the moon rising in steps, gulls, grass
    downs: { ink: 'dark', veil: .72, base: '#cdd8c4', air: { k: 'motes', n: 34, c: ['255,255,255', '250,240,190'] },
      lights: [[.3, .2, .46, '#eef0e2', .9], [.88, .15, .4, '#b9d0c4', .9], [.6, .6, .36, '#f2ead0', .8], [.05, .95, .4, '#a5bf8c', .8], [.95, .8, .36, '#9dc0b8', .8]],
      draw(g) {
        const { W, H, ph } = g, B = H * 1.3, q = rng(12), hz = ph ? g.hy + g.hr * .6 : H * .66, X = v => W * (g.f > 0 ? v : 1 - v);
        // the moon's month across the top of the sky, new to full to new
        let mo = ''; const n = ph ? 7 : 11; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = W * mix(ph ? .08 : .06, ph ? .92 : .94, t), y = H * (ph ? .12 : .135) - Math.sin(t * Math.PI) * H * .055, z = H * (ph ? .011 : .021), k = Math.cos(t * TAU), lit = t <= .5 ? 1 : 0; mo += C(x, y, z, '#a9bcae', 'opacity=".45"') + F(`M${r1(x)} ${r1(y - z)}A${r1(z)} ${r1(z)} 0 0 ${lit} ${r1(x)} ${r1(y + z)}A${r1(Math.abs(k) * z)} ${r1(z)} 0 0 ${k > 0 ? 1 - lit : lit} ${r1(x)} ${r1(y - z)}Z`, '#fffdf2'); }
        let sea = R(-W * .1, hz, W * 1.2, H * .7, 'url(#sd-s)'), sl = ''; for (let j = 0; j < 26; j++) { const y = hz + 5 + Math.pow(j / 26, 1.5) * H * .36, l = 20 + j * 7; for (let x = -W * .1 + q() * l * 3; x < W * 1.1; x += l * (2.2 + q() * 3)) sl += `M${r1(x)} ${r1(y)}q${r1(l * .25)} ${r1(-2 - j * .16)} ${r1(l * .5)} 0t${r1(l * .5)} 0`; }
        // seven sisters: a row of white faces, green on top, the shadow in every fold
        const cliffs = (y, h, w, s, dir, tone) => { const r2 = rng(s), p = [], N = 5; for (let i = 0; i <= N * 2; i++) { const t = i / (N * 2); p.push([dir > 0 ? W * 1.12 - t * w : -W * .12 + t * w, y - h * (1 - Math.pow(t, 1.5) * .985) * (i % 2 ? .8 : 1) + r2() * h * .03]); }
          const end = p[p.length - 1], foot = p.map((e, i) => [e[0], Math.max(e[1] + 1, y + H * .07 * (1 - i / (N * 2)))]); let o = F(curve(p) + 'L' + foot.slice().reverse().map(pt).join('L') + 'Z', tone[0]);
          for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (i % 2 === 0) o += F(poly([a, b, [b[0], foot[i + 1][1]], [mix(a[0], b[0], .55), foot[i][1]]]), tone[1], 'opacity=".55"'); for (let k = 0; k < 5; k++) { const x = mix(a[0], b[0], r2()), yy = mix(a[1], b[1], .5) + h * .1; o += S(`M${r1(x)} ${r1(yy)}l${r1((r2() - .5) * 6)} ${r1(h * (.12 + r2() * .3))}`, tone[2], 1, 'opacity=".4"'); } }
          const top = p.map((e, i) => [e[0], e[1] + h * (.07 + (i % 2 ? .035 : 0))]); return o + F(curve(p) + 'L' + top.slice().reverse().map(pt).join('L') + 'Z', tone[3]); };
        const side = g.f > 0 ? 1 : -1;
        // the lighthouse stands in the sea before the cliffs
        const lx = X(ph ? .42 : .6), ly = hz + H * (ph ? .035 : .14), lh = H * (ph ? .12 : .17), lw = lh * .13; let lt = F(poly([[lx - lw * .62, ly], [lx - lw * .4, ly - lh * .78], [lx + lw * .4, ly - lh * .78], [lx + lw * .62, ly]]), '#f7f5ec'); for (const [a, b] of [[.08, .24], [.4, .56]]) lt += F(poly([[lx - lw * (.62 - .22 * a / .78), ly - lh * a], [lx - lw * (.62 - .22 * b / .78), ly - lh * b], [lx + lw * (.62 - .22 * b / .78), ly - lh * b], [lx + lw * (.62 - .22 * a / .78), ly - lh * a]]), '#c4503c'); lt += R(lx - lw * .55, ly - lh * .8, lw * 1.1, lh * .03, '#3c4a44') + R(lx - lw * .3, ly - lh * .9, lw * .6, lh * .1, '#ffe9a8') + F(poly([[lx - lw * .4, ly - lh * .9], [lx, ly - lh], [lx + lw * .4, ly - lh * .9]]), '#c4503c') + F(`M${r1(lx - lw * 1.6)} ${r1(ly + 6)}q${r1(lw * 1.6)} ${r1(-lh * .12)} ${r1(lw * 3.2)} 0Z`, '#8fa79c');
        let gu = ''; for (const [x, y, s] of (ph ? [[.52, .15, .7], [.6, .135, .5], [.45, .17, .4]] : [[.78, .42, 1], [.82, .36, .7], [.74, .34, .55], [.86, .45, .6], [.7, .4, .45]])) gu += S(`M${r1(X(x) - 24 * s)} ${r1(H * y - 4 * s)}q${r1(12 * s)} ${r1(-13 * s)} ${r1(24 * s)} ${r1(2 * s)}q${r1(12 * s)} ${r1(-15 * s)} ${r1(24 * s)} ${r1(-2 * s)}`, '#4d5a4e', 2.4 * s, 'stroke-linecap="round"');
        const hill = ridge(rng(9), -W * .1, W * 1.1, H * .95, H * .025, 6, B); let gs = ''; for (let i = 0; i < (ph ? 160 : 420); i++) { const x = W * (-.08 + q() * 1.16), y = H * (.955 + q() * .06), l = H * (.03 + q() * .06), b = (q() - .4) * l * .8; gs += `M${r1(x)} ${r1(y + l * .4)}q${r1(b * .2)} ${r1(-l * .8)} ${r1(b)} ${r1(-l * 1.2)}`; }
        return [
          L(.02, [0, 0, W, H * .6], mo),
          L(.05, [-W * .1, hz - 2, W * 1.2, H * .74], `<defs>${G('sd-s', [[0, '#b7d3c9'], [.4, '#86b3a9'], [1, '#6d9f98']])}</defs>` + sea),
          L(.05, [-W * .1, hz - 6, W * 1.2, H * .44], S(sl, '#f3f7ee', 1.3, 'opacity=".6"'), 'shimmer'),
          L(.11, [-W * .15, hz - H * .26, W * 1.3, H * .5], cliffs(hz + H * (ph ? .04 : .075), H * (ph ? .11 : .23), W * (ph ? 1.15 : .74), 5, -side, ['#f6f4ea', '#c9cfc0', '#9aa79a', '#8dab63'])),
          L(.14, [lx - lw * 3, ly - lh * 1.1, lw * 6, lh * 1.2], lt),
          L(.2, [-W * .15, hz - H * .26, W * 1.3, H * .8], cliffs(hz + H * (ph ? .1 : .2), H * (ph ? .14 : .3), W * (ph ? .7 : .5), 8, side, ['#fbfaf2', '#ccd1c1', '#9aa79a', '#7d9f4f'])),
          L(.06, [0, 0, W, H * .6], gu, 'glide'),
          L(.32, [-W * .1, H * .84, W * 1.2, H * .56], F(hill.d, '#7f9f52') + S(gs, '#5f8238', 1.6, 'opacity=".8" stroke-linecap="round"') + S(gs, '#b9cc7c', .8, 'opacity=".5" transform="translate(5 3)"'), 'sway s3', '--o:50% 130%'),
        ];
      } },

    // 苏州 — ink on paper: an arched bridge closed into a full moon by its reflection, willow, a covered boat
    suzhou: { ink: 'dark', veil: .72, base: '#d3d9d3', air: { k: 'drizzle', n: 60, c: ['70,90,90'] },
      lights: [[.3, .25, .46, '#eef0ea', .95], [.88, .1, .4, '#bcc9c4', .9], [.6, .62, .36, '#e4e6de', .8], [.05, .95, .4, '#a9bab4', .8], [.95, .85, .36, '#93aaa4', .8]],
      draw(g) {
        const { W, H, ph } = g, B = H * 1.3, wl = ph ? g.hy + g.hr * .62 : H * .64, q = rng(4), X = v => W * (g.f > 0 ? v : 1 - v);
        const K = ['#2c3838', '#53625f', '#879691', '#eef0ea'];
        // houses along the water: white walls, dark roofs; the same once more, upside down
        const row = (h0, c, s, op) => { const r2 = rng(s); let x = -W * .12, o = ''; while (x < W * 1.12) { const w = W * (ph ? .24 : .1) * (.7 + r2() * .8), h = H * h0 * (.8 + r2() * .5); o += R(x, wl - h, w * .97, h, c[3]) + F(`M${r1(x - w * .05)} ${r1(wl - h + 3)}Q${r1(x + w * .1)} ${r1(wl - h - H * .012)} ${r1(x + w * .16)} ${r1(wl - h - H * .045)}H${r1(x + w * .82)}Q${r1(x + w * .88)} ${r1(wl - h - H * .012)} ${r1(x + w * 1.03)} ${r1(wl - h + 3)}Z`, c[0]) + S(Array.from({ length: Math.round(w / 9) }, (_, i) => `M${r1(x + w * .17 + i * w * .64 / (w / 9))} ${r1(wl - h - H * .043)}L${r1(x + w * .02 + i * w * .95 / (w / 9))} ${r1(wl - h + 1)}`).join(''), '#fff', .7, 'opacity=".18"');
            const n = 1 + (r2() * 3 | 0); for (let i = 0; i < n; i++) { const ww = w * .15, wx = x + w * (.14 + i * .27), wy = wl - h * .62; o += R(wx, wy, ww, ww * 1.15, c[1]) + S(`M${r1(wx + ww / 3)} ${r1(wy)}v${r1(ww * 1.15)}M${r1(wx + ww * 2 / 3)} ${r1(wy)}v${r1(ww * 1.15)}M${r1(wx)} ${r1(wy + ww * .4)}h${r1(ww)}M${r1(wx)} ${r1(wy + ww * .8)}h${r1(ww)}`, c[3], 1); } o += R(x, wl - h * .1, w * .97, h * .1, c[2]); x += w * (.98 + r2() * .2); } return `<g opacity="${op}">${o}</g>`; };
        const flip = s => `<g transform="translate(0 ${r1(wl * 2)}) scale(1 -1)" opacity=".34">${s}</g>`;
        const h1 = row(.2, ['#75857f', '#93a09b', '#9aa7a2', '#e6eae4'], 7, .8);
        // the bridge
        const bx = g.hx, br = g.hr * (ph ? .98 : .86), bw = br * 1.55, bt = br * 1.17;
        const span = `M${r1(bx - bw)} ${r1(wl + 2)}C${r1(bx - bw * .62)} ${r1(wl - bt * .3)} ${r1(bx - bw * .36)} ${r1(wl - bt)} ${r1(bx)} ${r1(wl - bt)}C${r1(bx + bw * .36)} ${r1(wl - bt)} ${r1(bx + bw * .62)} ${r1(wl - bt * .3)} ${r1(bx + bw)} ${r1(wl + 2)}H${r1(bx + br)}A${r1(br)} ${r1(br)} 0 0 0 ${r1(bx - br)} ${r1(wl + 2)}Z`;
        let st = ''; for (let i = 0; i <= 22; i++) { const a = Math.PI * i / 22; st += `M${r1(bx + Math.cos(a) * br)} ${r1(wl - Math.sin(a) * br)}L${r1(bx + Math.cos(a) * br * 1.09)} ${r1(wl - Math.sin(a) * br * 1.09)}`; } const c0 = 'bs' + (ph ? 1 : 0); let cs = ''; for (let j = 1; j < 9; j++) { const y = wl - j * bt / 9; cs += `M${r1(bx - bw)} ${r1(y)}H${r1(bx + bw)}`; for (let x = bx - bw + (j % 2 ? 20 : 0); x < bx + bw; x += 44) cs += `M${r1(x)} ${r1(y)}v${r1(bt / 9)}`; }
        let ra = ''; for (let i = -7; i <= 7; i++) { const t = Math.abs(i) / 7, x = bx + i / 7 * bw * .84, u = Math.abs(x - bx) / bw, y = wl - bt * (1 - 3 * u * u + 2 * u * u * u) * .985; ra += `M${r1(x)} ${r1(y + 3)}v${r1(-br * .1)}`; }
        const bridge = `<defs><clipPath id="${c0}"><path d="${span}"/></clipPath></defs>` + F(span, '#a3b0a9') + `<g clip-path="url(#${c0})">${S(cs, '#6f7f79', 1, 'opacity=".5"')}</g>` + C(bx, wl, br * 1.09, 'none', `stroke="#5f6f69" stroke-width="1.4" clip-path="url(#${c0})"`) + `<g clip-path="url(#${c0})">${S(st, '#5f6f69', 1.4)}</g>` + S(span, '#4a5955', 1.6) + S(ra, '#4a5955', 3.4) + `<g transform="translate(0 ${r1(-br * .1)})">${S(`M${r1(bx - bw * .84)} ${r1(wl - bt * .09)}C${r1(bx - bw * .52)} ${r1(wl - bt * .42)} ${r1(bx - bw * .33)} ${r1(wl - bt * .985)} ${r1(bx)} ${r1(wl - bt * .985)}C${r1(bx + bw * .33)} ${r1(wl - bt * .985)} ${r1(bx + bw * .52)} ${r1(wl - bt * .42)} ${r1(bx + bw * .84)} ${r1(wl - bt * .09)}`, '#4a5955', 3)}</g>`;
        let rp = ''; for (let j = 0; j < 22; j++) { const y = wl + 6 + Math.pow(j / 22, 1.4) * H * .36, l = 30 + j * 9; for (let x = -W * .1 + q() * l * 4; x < W * 1.1; x += l * (2.6 + q() * 4)) rp += `M${r1(x)} ${r1(y)}h${r1(l)}`; }
        // willow strands
        let wi = '', wl2 = ''; const wx = X(ph ? .92 : .98); for (let i = 0; i < (ph ? 12 : 26); i++) { const x = wx + (q() - .62) * W * (ph ? .4 : .3) * (g.f > 0 ? 1 : -1), l = H * (.2 + q() * .42), b = (q() - .5) * 60; wi += `M${r1(x)} ${r1(-H * .06)}q${r1(b * .3)} ${r1(l * .5)} ${r1(b)} ${r1(l)}`; for (let k = 2; k < l / 13; k++) { const t = k * 13 / l, xx = x + 2 * t * (1 - t) * b * .3 + t * t * b, yy = -H * .06 + 2 * t * (1 - t) * l * .5 + t * t * l, s = k % 2 ? 1 : -1; wl2 += `M${r1(xx)} ${r1(yy)}q${r1(s * 7)} 3 ${r1(s * 10)} 15q${r1(-s * 8)} -4 ${r1(-s * 10)} -15`; } }
        const zb = ph ? .7 : 1.15, boat = `<g transform="scale(${zb})">` + F('M-10 0Q10 26 40 28H196Q232 26 252 -6L238 4H8Z', '#26302f') + F('M62 4Q62 -40 100 -40H142Q178 -40 178 4Z', '#3a4745') + S('M76 4Q76 -32 102 -38M100 4V-40M124 4V-40M146 4V-39M164 4Q166 -26 150 -36', '#6f7f79', 1.4) + F('M206 4L208 -30Q210 -42 218 -42Q226 -42 227 -30L230 4Z', '#26302f') + F('M202 -44Q218 -60 234 -44Z', '#53625f') + C(218, -46, 5, '#26302f') + S('M224 -26L262 24M262 24L268 44', '#26302f', 2.6) + '</g>' + S(`M${-20 * zb} ${34 * zb}H${250 * zb}M${10 * zb} ${41 * zb}H${210 * zb}`, '#eef0ea', 1.4, 'opacity=".7"');
        return [
          L(.05, [-W * .15, H * .36, W * 1.3, H * .9], h1 + flip(h1)),
          L(.1, [-W * .1, wl, W * 1.2, H * .7], `<defs>${G('sz-w', [[0, '#c4cfca', .35], [1, '#7f9691', .85]])}</defs>` + R(-W * .1, wl, W * 1.2, H * .7, 'url(#sz-w)')),
          L(.12, [-W * .1, H * .05, W * 1.2, H * 1.25], bridge + flip(bridge)),
          L(.14, [-W * .1, wl, W * 1.2, H * .44], S(rp, '#f4f6f1', 1.5, 'opacity=".6"'), 'shimmer'),
          { z: .2, box: [-20 * zb, -66 * zb, 300 * zb, 116 * zb], inner: boat, at: [0, H * (ph ? .8 : .9)], cls: 'row', style: '--t:96s' },
          L(.3, [-W * .05, -H * .1, W * 1.1, H * .8], S(wi, '#5f6f5a', 1.4, 'opacity=".9"') + F(wl2, '#6d8064', 'opacity=".85"'), 'sway s2', `--o:${g.f > 0 ? '90%' : '10%'} 0%`),
        ];
      } },

    // Astra — an old star chart turning over the dishes of Miyun
    astra: { ink: 'light', base: '#090819', air: { k: 'stars', n: 170, c: ['255,255,255', '190,190,255', '255,214,170'], fall: 1 },
      lights: [[.7, .4, .42, '#3a2f86', .85], [.12, .12, .4, '#17164a', .9], [.45, .8, .34, '#5b3a8c', .5], [.05, .95, .4, '#12103a', .9], [.98, .85, .34, '#241d62', .8]],
      draw(g) {
        const { W, H, ph } = g, rr = ph ? Math.max(g.hr * 1.2, Math.min(W * .38, H * .2)) : g.hr * 1.24, q = rng(9), A = (a, r) => [Math.cos(a) * r, Math.sin(a) * r], ln = '#b9b4ff', zs = clamp(rr / 420, .5, 1.2);
        let o1 = '', o2 = ''; for (const k of [1, .965, .86, .845]) o1 += C(0, 0, rr * k, 'none', `stroke="${ln}" stroke-width="${k === 1 ? 1.8 : .9}" opacity=".7"`);
        o1 += S(Array.from({ length: 360 }, (_, i) => { const a = i / 360 * TAU; return `M${pt(A(a, rr * .965))}L${pt(A(a, rr * (i % 10 ? i % 5 ? .952 : .94 : .925)))}`; }).join(''), ln, .9, 'opacity=".6"');
        const xiu = Array.from('角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸'); o1 += xiu.map((c, i) => { const a = i / 28 * TAU, p = A(a, rr * .892); return `<text x="${r1(p[0])}" y="${r1(p[1])}" transform="rotate(${r1(a / TAU * 360 + 90)} ${pt(p)})" text-anchor="middle" dominant-baseline="central" font-family="Songti SC,STSong,serif" font-size="${r1(rr * .034)}" fill="#e9dcb8" opacity=".85">${c}</text>`; }).join('');
        for (const k of [.72, .52, .3]) o2 += C(0, 0, rr * k, 'none', `stroke="${ln}" stroke-width="1" opacity=".5"${k === .52 ? ' stroke-dasharray="2 7"' : ''}`); o2 += S(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return `M${pt(A(a, rr * .3))}L${pt(A(a, rr * .84))}`; }).join(''), ln, .7, 'opacity=".28"') + C(rr * .16, 0, rr * .56, 'none', `stroke="#e8c98a" stroke-width="1.2" opacity=".6"`);
        // constellations: strings of stars, and the Plough in the middle
        const st = (x, y, z) => `<path d="M${r1(x)} ${r1(y - z * 2.4)}Q${r1(x)} ${r1(y)} ${r1(x + z * 2.4)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y + z * 2.4)}Q${r1(x)} ${r1(y)} ${r1(x - z * 2.4)} ${r1(y)}Q${r1(x)} ${r1(y)} ${r1(x)} ${r1(y - z * 2.4)}Z" fill="#fff"/>`;
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + q() * .1; let p = A(a, rr * (.36 + q() * .4)); const n = 3 + (q() * 4 | 0), L2 = [p]; let dir = q() * TAU; for (let k = 1; k < n; k++) { dir += (q() - .5) * 1.7; p = [p[0] + Math.cos(dir) * rr * .05 * (.6 + q()), p[1] + Math.sin(dir) * rr * .05 * (.6 + q())]; if (Math.hypot(p[0], p[1]) < rr * .82) L2.push(p); } o2 += S(poly(L2, 1), '#d6d2ff', 1, 'opacity=".55"') + L2.map((e, k) => k % 3 ? C(e[0], e[1], 1.6 + q() * 1.6, '#fff') : st(e[0], e[1], (2 + q() * 2) * zs)).join(''); }
        const pl = [[-.2, -.07], [-.12, -.1], [-.05, -.07], [.01, -.03], [.02, .06], [.12, .07], [.14, -.04], [.01, -.03]].map(e => [e[0] * rr, e[1] * rr]); o2 += S(poly(pl, 1), '#ffe2ac', 1.6, 'opacity=".9"') + pl.map(e => st(e[0], e[1], 4 * zs)).join('');
        // the dishes
        const hill = ridge(rng(2), -W * .1, W * 1.1, H * .93, H * .03, 6, H * 1.35), X = v => W * (g.f > 0 ? v : 1 - v);
        const dish = (x, y, s, a, c) => { const [m, d, l] = c; return F(poly([[x - s * .16, y + s * .5], [x - s * .05, y - s * .1], [x + s * .05, y - s * .1], [x + s * .16, y + s * .5]]), d) + S(`M${r1(x - s * .13)} ${r1(y + s * .4)}L${r1(x + s * .08)} ${r1(y + s * .12)}M${r1(x + s * .13)} ${r1(y + s * .4)}L${r1(x - s * .08)} ${r1(y + s * .12)}`, m, 1.4) + `<g transform="translate(${r1(x)} ${r1(y - s * .12)}) rotate(${a})">` + F(`M${r1(-s * .62)} ${r1(-s * .2)}Q0 ${r1(s * .3)} ${r1(s * .62)} ${r1(-s * .2)}Q0 ${r1(-s * .02)} ${r1(-s * .62)} ${r1(-s * .2)}Z`, m) + `<ellipse cx="0" cy="${r1(-s * .2)}" rx="${r1(s * .62)}" ry="${r1(s * .13)}" fill="${l}"/><ellipse cx="0" cy="${r1(-s * .19)}" rx="${r1(s * .5)}" ry="${r1(s * .095)}" fill="${m}"/>` + S(`M${r1(-s * .5)} ${r1(-s * .2)}L0 ${r1(-s * .62)}L${r1(s * .5)} ${r1(-s * .2)}M${r1(-s * .1)} ${r1(-s * .1)}L0 ${r1(-s * .62)}L${r1(s * .12)} ${r1(-s * .1)}`, l, 1.6) + C(0, -s * .63, s * .045, '#ff8a6a') + S(Array.from({ length: 7 }, (_, i) => `M0 ${r1(-s * .1)}L${r1(-s * .6 + i * s * .2)} ${r1(-s * .2)}`).join(''), l, .7, 'opacity=".6"') + '</g>'; };
        const at = v => hill.p[clamp(Math.round((v + .1) / 1.2 * 6), 0, 6)][1], ds = ph ? .1 : .15; let far = '', nr = ''; for (const [v, s] of ph ? [[.2, .5], [.5, .42], [.8, .5]] : [[.3, .42], [.37, .36], [.45, .42], [.52, .36], [.585, .4]]) far += dish(X(v), H * .895, H * ds * s * 1.5, -24 * g.f, ['#5a5298', '#3a3470', '#8d86cc']);
        nr += dish(X(ph ? .82 : .9), H * .86, H * ds * 1.75, -26 * g.f, ['#c9c4ee', '#57508f', '#f3f1ff']) + (ph ? '' : dish(X(.775), H * .915, H * ds * .92, -26 * g.f, ['#a9a3dc', '#4a4482', '#dedaff']) + dish(X(.03), H * .9, H * ds * .9, -26 * g.f, ['#8a83c4', '#423c78', '#c3bdf0']));
        const back = ridge(rng(6), -W * .1, W * 1.1, H * .93, H * .02, 8, H * 1.35), box = [-rr * 1.02, -rr * 1.02, rr * 2.04, rr * 2.04];
        const sx = X(ph ? .82 : .9) + (-g.f) * H * .05, sy = H * .74;
        return [
          { z: .03, box, inner: o1, at: [g.hx, g.hy], cls: 'spin', style: '--t:300s' },
          { z: .05, box, inner: o2, at: [g.hx, g.hy], cls: 'spin rev', style: '--t:420s' },
          { z: .16, box: [0, 0, 10, 10], html: `<b class="ping"></b><b class="ping"></b><b class="ping"></b>`, at: [sx, sy] },
          L(.12, [-W * .1, H * .7, W * 1.2, H * .66], F(back.d, '#1b1844') + far),
          L(.24, [-W * .1, H * .5, W * 1.2, H * .86], nr + F(hill.d, '#0c0a22')),
        ];
      } },
  };
  Object.assign(SCENES, { caiyun: SCENES.dian, yunnan: SCENES.dian, indigo: SCENES.dian });

  // any other style: ranges of hills in the album's own 星云 colour
  const hsl = (h, s, l) => { h = (h % 360 + 360) % 360 / 60; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2; return '#' + [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); };
  function plain([h, s]) {
    s = clamp(s, .2, .6);
    return { ink: 'light', base: hsl(h, s, .09), air: { k: 'motes', n: 40, c: ['255,255,255'] },
      lights: [[.3, .3, .44, hsl(h, s, .34), .85], [.85, .12, .4, hsl(h - 16, s, .2), .9], [.6, .65, .34, hsl(h + 18, s * .9, .4), .5], [.05, .95, .4, hsl(h - 10, s, .14), .9], [.95, .85, .34, hsl(h + 10, s, .24), .8]],
      draw(g) { const { W, H } = g; return [0, 1, 2, 3].map(i => L(.06 + i * .08, [-W * .1, H * (.4 + i * .1), W * 1.2, H], F(ridge(rng(i * 7 + 3), -W * .1, W * 1.1, H * (.6 + i * .115), H * (.09 - i * .013), 8 + i, H * 1.35).d, hsl(h + i * 5 - 8, s, .32 - i * .07)))); } };
  }

  // ---------- 1. light: OKLab, so the way from one colour to the next stays clean ----------
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lab = hex => { const n = parseInt(hex.slice(1), 16), r = lin(n >> 16), g = lin(n >> 8 & 255), b = lin(n & 255), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const GAM = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const v = i / 4096; GAM[i] = Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); }
  const gam = v => GAM[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096) | 0];
  const LW = 80, LH = 50;
  function light(ctx, im, a, b, k, t, asp) {   // a, b: scenes ready to paint ({ base, lights }); k: how far from a to b
    const B = [0, 1, 2].map(i => mix(a.base[i], b.base[i], k)), D = im.data, q = [];
    for (let i = 0; i < 5; i++) { const x = a.lights[i], y = b.lights[i], p = i * 1.7; q.push([mix(x[0], y[0], k) + Math.sin(t * .00011 * (1 + i * .23) + p) * .05, mix(x[1], y[1], k) + Math.cos(t * .00013 * (1 + i * .17) + p * 2) * .05, 1 / Math.pow(mix(x[2], y[2], k) * (1 + .08 * Math.sin(t * .0002 + p)), 2), mix(x[3][0], y[3][0], k), mix(x[3][1], y[3][1], k), mix(x[3][2], y[3][2], k), mix(x[4], y[4], k)]); }
    for (let j = 0, o = 0; j < LH; j++) for (let i = 0; i < LW; i++, o += 4) {
      const x = (i + .5) / LW, y = (j + .5) / LH; let L0 = B[0], A0 = B[1], B0 = B[2];
      for (const g of q) { const dx = (x - g[0]) * asp[0], dy = (y - g[1]) * asp[1], w = g[6] * Math.exp(-(dx * dx + dy * dy) * g[2]); L0 += (g[3] - L0) * w; A0 += (g[4] - A0) * w; B0 += (g[5] - B0) * w; }
      let l = L0 + .3963377774 * A0 + .2158037573 * B0, m = L0 - .1055613458 * A0 - .0638541728 * B0, s = L0 - .0894841775 * A0 - 1.291485548 * B0; l = l * l * l; m = m * m * m; s = s * s * s;
      D[o] = gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s); D[o + 1] = gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s); D[o + 2] = gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s); D[o + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  // ---------- 3. air ----------
  function airSet(a, W, H, seed) { const r = rng(seed), n = Math.round(a.n * (W < 760 ? .55 : 1)); return Array.from({ length: n }, () => ({ x: r() * W, y: r() * H, z: .3 + r() * .7, p: r() * TAU, s: r(), c: a.c[(r() * a.c.length) | 0] })); }
  const sprites = new Map();
  function dot(c) { let s = sprites.get(c); if (s) return s; s = document.createElement('canvas'); s.width = s.height = 32; const x = s.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(.25, `rgba(${c},.55)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 32, 32); sprites.set(c, s); return s; }
  const wrap = (v, n) => ((v % n) + n) % n;
  function air(c, st, W, H, t, sh, al, mx) {
    const a = st.def.air, T = t / 1000; if (!st.parts) { st.parts = airSet(a, W, H, 7); st.born = T; }
    const P = st.parts, k = a.k; c.globalAlpha = al;
    if (k === 'motes') for (const p of P) { const x = wrap(p.x + Math.sin(T * .2 + p.p) * 40 + T * 6 * p.z - mx * 60 * p.z, W), y = wrap(p.y - T * 9 * p.z - sh * p.z * .5, H), z = 3 + p.s * 9 * p.z; c.globalAlpha = al * (.25 + .5 * (.5 + .5 * Math.sin(T * .8 + p.p))); c.drawImage(dot(p.c), x - z, y - z, z * 2, z * 2); }
    else if (k === 'snow') for (const p of P) { const x = wrap(p.x + Math.sin(T * .5 + p.p) * 26 * p.z + T * 10 - mx * 90 * p.z, W), y = wrap(p.y + T * 46 * p.z - sh * p.z * .6, H + 20) - 10, z = 1.4 + p.s * p.z * 4.4; c.globalAlpha = al * (.35 + p.z * .55); c.drawImage(dot(p.c), x - z, y - z, z * 2, z * 2); }
    else if (k === 'embers') { c.globalCompositeOperation = 'lighter'; for (const p of P) { const life = wrap(T * (.05 + p.z * .07) + p.s, 1), x = p.x + Math.sin(T * 1.1 + p.p + life * 6) * 34 - mx * 60 * p.z, y = H * 1.02 - life * H * (.5 + p.z * .5), z = (2 + p.s * 5) * (1 - life * .6); c.globalAlpha = al * Math.sin(life * Math.PI) * (.6 + .4 * Math.sin(T * 7 + p.p)); c.drawImage(dot(p.c), x - z, y - z, z * 2, z * 2); } c.globalCompositeOperation = 'source-over'; }
    else if (k === 'sand') { c.lineCap = 'round'; for (const p of P) { const x = wrap(p.x + T * (90 + 190 * p.z), W + 200) - 100, y = H * (.52 + .5 * p.s) + Math.sin(T * .9 + p.p) * 12 - sh * p.z * .3, l = 14 + 46 * p.z; c.strokeStyle = `rgba(${p.c},${(.1 + .28 * p.z).toFixed(2)})`; c.lineWidth = .6 + p.z; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 4, x + l, y - 2); c.stroke(); } }
    else if (k === 'petals') for (const p of P) { const x = wrap(p.x + T * 26 * p.z + Math.sin(T * .7 + p.p) * 44 - mx * 80 * p.z, W + 40) - 20, y = wrap(p.y + T * 32 * p.z - sh * p.z * .6, H + 40) - 20, z = 4 + 6 * p.z, w = Math.cos(T * 1.3 + p.p); c.save(); c.translate(x, y); c.rotate(p.p + T * .5 * (p.s - .5)); c.scale(1, .35 + .65 * Math.abs(w)); c.fillStyle = `rgba(${p.c},.9)`; c.beginPath(); c.moveTo(-z, 0); c.quadraticCurveTo(-z * .2, -z, z, -z * .25); c.lineTo(z * .76, 0); c.lineTo(z, z * .25); c.quadraticCurveTo(-z * .2, z, -z, 0); c.fill(); c.restore(); }
    else if (k === 'rain' || k === 'drizzle') { const q = k === 'rain' ? 1 : .55; c.lineWidth = 1; for (let g = 0; g < 3; g++) { c.strokeStyle = `rgba(${a.c[0]},${[.12, .2, .3][g]})`; c.beginPath(); for (let i = g; i < P.length; i += 3) { const p = P[i], v = (520 + 340 * g) * q, l = (18 + 14 * g) * q, x = wrap(p.x - T * v * .1, W + 40) - 20, y = wrap(p.y + T * v - sh * .3, H + 60) - 30; c.moveTo(x, y); c.lineTo(x - l * .1, y + l); } c.stroke(); } }
    else if (k === 'stars') {
      for (const p of P) { const y = p.y * .72 - sh * .05, z = .8 + p.s * p.s * 3.6; c.globalAlpha = al * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(T * (.6 + p.z * 1.6) + p.p), 2)); c.drawImage(dot(p.c), p.x - z, y - z, z * 2, z * 2); }
      const e = 6.5, n = Math.floor(T / e), f = (T / e - n) * e / 1.1; if (f < 1) { const r = rng(n * 31 + 5), x0 = W * (.15 + r() * .8), y0 = H * r() * .3, L2 = 190 + r() * 160, x = x0 - f * W * .32, y = y0 + f * W * .13; const gr = c.createLinearGradient(x, y, x + L2 * .93, y - L2 * .38); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = al * Math.sin(f * Math.PI); c.strokeStyle = gr; c.lineWidth = 1.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + L2 * .93, y - L2 * .38); c.stroke(); } }
    else if (k === 'smoke') { c.lineWidth = 1.1; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], bx = W * (i + .5) / n + (p.s - .5) * W * .1, top = H * (.05 + .3 * p.z); for (let j = 0; j < 13; j++) { const g = c.createLinearGradient(0, H, 0, top); g.addColorStop(0, `rgba(${p.c},0)`); g.addColorStop(.18, `rgba(${p.c},.13)`); g.addColorStop(1, `rgba(${p.c},0)`); c.strokeStyle = g; c.beginPath(); for (let u = 0; u <= 26; u++) { const h = u / 26, y = H - (H - top) * h, w = h * h * 150, x = bx + Math.sin(h * 5.2 - T * .5 + p.p) * w * .75 + Math.sin(h * 11 - T * .8 + p.p * 2 + j * .12) * w * .3 + (j - 6) * (1 + h * 15 * Math.sin(h * 4 - T * .33 + p.p)) + mx * -90 * h; u ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } } }
    c.globalAlpha = 1;
  }

  // ---------- the stage ----------
  let root = null, lc = null, lx = null, li = null, pic = null, ac = null, ax = null, list = [], W = 0, H = 0, still = false, shown = -1, lightNow = null, live = false, mxs = 0, lastL = 0, clean = true, fr = 0;
  function html() { return '<div class="sc" aria-hidden="true"><canvas class="sc-light"></canvas><div class="sc-pic"></div><canvas class="sc-air"></canvas><i class="sc-grain"></i></div>'; }
  function setup(view, items, o) {   // items: [{ theme, colour: [h, s] }] in page order
    root = view.querySelector('.sc'); lightNow = null; shown = -1; live = false; list = []; if (!root) return;
    still = !!o.still; lc = root.querySelector('.sc-light'); pic = root.querySelector('.sc-pic'); ac = root.querySelector('.sc-air'); root.classList.toggle('still', still);
    lc.width = LW; lc.height = LH; lx = lc.getContext('2d'); li = lx.createImageData(LW, LH); ax = ac.getContext('2d'); root.style.opacity = 0; root.style.visibility = 'hidden';
    list = items.map((it, i) => { const def = SCENES[it.theme] || plain(it.colour), f = i % 2 ? -1 : 1; return { def, f, i, box: it.el, el: null, a: 0, paint: { base: lab(def.base), lights: def.lights.map(l => [f > 0 ? l[0] : 1 - l[0], l[1], l[2], lab(l[3]), l[4]]) } }; });
    // scenes drawn with the cover on the right are given for that side already
    list.forEach(s => { const own = { beijing: -1, lingyin: -1, astra: -1 }; const th = Object.keys(own).find(k => SCENES[k] === s.def); if (th) s.paint.lights = s.def.lights.map(l => [s.f < 0 ? l[0] : 1 - l[0], l[1], l[2], lab(l[3]), l[4]]); });
    size();
  }
  function size() {
    if (!root || !root.isConnected) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; if (w === W && Math.abs(h - H) < 120 && list.some(s => s.el)) return;   // a phone's address bar coming and going is no new size
    W = w; H = h; const d = Math.min(1.5, devicePixelRatio || 1); ac.width = Math.round(W * d); ac.height = Math.round(H * d); ax.setTransform(d, 0, 0, d, 0, 0); list.forEach(s => { if (s.el) s.el.remove(); s.el = null; s.parts = null; });
  }
  // photograph and words are laid out by the page (home-scenes.css); what they leave free is the room for the scene's subject
  const spot = e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight });
  function room(s) {
    const c = spot(s.box.querySelector('.rm-ph')), t = spot(s.box.querySelector('.rm-tx')), up = W < 760 || W < H; s.tx = t;
    if (up) { const y0 = Math.min(64, H * .08); return { hx: W / 2, hy: (y0 + c.y) / 2, hr: Math.min(W * .43, Math.max(70, (c.y - y0) / 2)) }; }
    const pad = W * .015, a = s.f > 0 ? Math.max(c.x + c.w, t.x + t.w) + pad : 0, z = s.f > 0 ? W : Math.min(c.x, t.x) - pad;
    return { u0: 1 - (z - a) / W, hx: (a + z) / 2, hy: H * .475, hr: Math.min(H * .405, (z - a) / 2) };
  }
  function build(s) {
    const ph = W < 760 || W < H, b = room(s), g = { W, H, f: s.f, ph, r: rng(77 + s.i), hx: b.hx, hy: b.hy, hr: b.hr, u0: b.u0 || 0 };
    const e = document.createElement('div'); e.className = 'sc-a'; s.layers = [];
    for (const l of s.def.draw(g)) {
      const [x, y, w, h] = l.box, at = l.at || [0, 0], d = document.createElement('div'); d.className = 'sc-l';
      if (l.pool) { d.style.cssText = `left:${r1(at[0] - l.size)}px;top:${r1(at[1] - l.size)}px;width:${r1(l.size * 2)}px;height:${r1(l.size * 2)}px`; d.innerHTML = '<div class="floor"><canvas class="sc-c spin" width="180" height="180" style="--t:260s"></canvas></div>'; pool(d.querySelector('canvas'), l.pool, l.box); }
      else {
        d.style.cssText = `left:${r1(at[0] + x)}px;top:${r1(at[1] + y)}px;width:${r1(w)}px;height:${r1(h)}px`;
        d.innerHTML = `<div class="sc-c ${l.cls || ''}" style="${l.style || ''}">${l.html || `<svg viewBox="${[x, y, w, h].map(r1).join(' ')}" width="${r1(w)}" height="${r1(h)}">${l.inner}</svg>`}</div>`;
      }
      e.appendChild(d); s.layers.push({ el: d, z: l.z, k: '' });
    }
    // behind the words the scene steps back: a breath of its own ground colour
    const v = document.createElement('i'), n = parseInt(s.def.base.slice(1), 16), c = `${n >> 16},${n >> 8 & 255},${n & 255}`, q = Math.max(s.def.veil || .62, ph ? .8 : 0); v.className = 'veil';
    v.style.background = `radial-gradient(${ph ? '95% 34% at 40% 84%' : `${r1(s.tx.w * .82)}px ${r1(s.tx.h * .95)}px at ${r1(s.tx.x + s.tx.w / 2)}px ${r1(s.tx.y + s.tx.h / 2)}px`}, rgba(${c},${q}) 0, rgba(${c},${r1(q * 9) / 10}) 45%, rgba(${c},${r1(q * 4) / 10}) 74%, rgba(${c},0) 100%)`; e.appendChild(v);
    pic.appendChild(e); s.el = e; s.a = -1;
  }
  // the window's colours on the floor: the glass drawn very small, then stretched, which makes it soft for nothing
  function pool(cv, inner, b) { const im = new Image(); im.onload = () => { const c = cv.getContext('2d'); c.drawImage(im, 0, 0, 180, 180); soften(c, 180, 180, 4); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.map(r1).join(' ')}" width="180" height="180">${inner}</svg>`); }

  // ---------- soft edges: a cover whose rim dissolves into the scene ----------
  // Owner, Dec 29 2026: a ring of Gaussian blur round the album covers of the home page (only there; photographs elsewhere
  // keep their hard edges). The sharp photograph fades over its last few per cent into a blurred copy of itself that
  // reaches past the frame and thins out; the blur grows with the distance, so there is no line anywhere.
  function box(src, dst, w, h, r) { const n = r * 2 + 1; for (let y = 0; y < h; y++) for (let c = 0; c < 4; c++) { let s = 0; const o = y * w * 4 + c; for (let i = -r; i <= r; i++) if (i >= 0 && i < w) s += src[o + i * 4]; for (let x = 0; x < w; x++) { dst[(x * h + y) * 4 + c] = s / n; const a = x + r + 1, b = x - r; if (a < w) s += src[o + a * 4]; if (b >= 0) s -= src[o + b * 4]; } } }
  function gauss(f, w, h, r) { let a = f, b = new Float32Array(f.length); for (let i = 0; i < 3; i++) { box(a, b, w, h, r); const c = i ? a : new Float32Array(f.length); box(b, c, h, w, r); a = c; } return a; }
  const pre = d => { const f = new Float32Array(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; f[i] = d[i] * a; f[i + 1] = d[i + 1] * a; f[i + 2] = d[i + 2] * a; f[i + 3] = d[i + 3]; } return f; };
  function soften(c, w, h, r) { const im = c.getImageData(0, 0, w, h), f = gauss(pre(im.data), w, h, r); for (let i = 0; i < f.length; i += 4) { const a = f[i + 3] || 1; for (let k = 0; k < 3; k++) im.data[i + k] = f[i + k] * 255 / a; im.data[i + 3] = f[i + 3]; } c.putImageData(im, 0, 0); }
  const PAD = .16;   // how far the haze reaches past the photograph (share of its longer side); the same number is in the css
  function halo(cv, src, ar, done) {
    const im = new Image(); im.onload = () => {
      const long = 300, w = Math.round(ar >= 1 ? long : long * ar), h = Math.round(ar >= 1 ? long / ar : long), p = Math.round(long * PAD), ww = w + p * 2, hh = h + p * 2;
      cv.width = ww; cv.height = hh; const c = cv.getContext('2d', { willReadFrequently: true });
      const ia = im.naturalWidth / im.naturalHeight, sw = ia > ar ? im.naturalHeight * ar : im.naturalWidth, sh = ia > ar ? im.naturalHeight : im.naturalWidth / ar;
      c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, p, p, w, h);
      let d; try { d = c.getImageData(0, 0, ww, hh); } catch (e) { return; }
      const f = pre(d.data), a = gauss(f, ww, hh, 4), b = gauss(f, ww, hh, 12), out = d.data;
      for (let y = 0, o = 0; y < hh; y++) for (let x = 0; x < ww; x++, o += 4) { const s = Math.max(p - x, x - (p + w - 1), p - y, y - (p + h - 1)), k = sm(clamp((s + long * .045) / (long * .09))), A = mix(a[o + 3], b[o + 3], k) || 0; if (A < .4) { out[o + 3] = 0; continue; } for (let i = 0; i < 3; i++) out[o + i] = mix(a[o + i], b[o + i], k) * 255 / A; out[o + 3] = A; }
      c.putImageData(d, 0, 0); if (done) done();
    }; im.src = src;
  }

  // once per frame. at = [{ top, h }] of the album sections (screen pixels), in page order; mx = the mouse, −½ … ½
  function place(at, vh, t, dt, mx) {
    if (!root || !root.isConnected || !at.length) return;
    const n = at.length, first = at[0], last = at[n - 1]; let q = 0;
    const seen = Math.min(clamp((vh * 1.02 - first.top) / (vh * .7)), clamp((last.top + last.h - vh * .12) / (vh * .7)));
    if (seen <= 0) { if (live) { live = false; root.style.visibility = 'hidden'; lightNow = null; list.forEach(s => { if (s.el) { s.el.remove(); s.el = null; } }); } return; }
    if (!live) { live = true; root.style.visibility = ''; }
    const o = Math.round(sm(seen) * 250) / 250; if (o !== shown) { shown = o; root.style.opacity = o; }
    for (let i = 0; i < n; i++) { const b = at[i].top + at[i].h; if (b > vh || i === n - 1) { q = i; break; } if (b > 0) { q = i + 1 - b / vh; break; } }
    const i0 = Math.floor(q), i1 = Math.min(n - 1, i0 + 1), k = q - i0;
    mxs += ((still ? 0 : mx) - mxs) * Math.min(1, dt * 2.6);
    fr++; if (t - lastL > 30 || k > 0) { lastL = t; light(lx, li, list[i0].paint, list[i1].paint, sm(k), still ? 0 : t, W > H ? [1, H / W] : [.62, .62 * H / W * .8]); }
    let flying = 0; ax.clearRect(0, 0, W, H);
    for (const s of list) {
      const d = Math.abs(q - s.i), a = d < .74 ? Math.round(sm(1 - d / .74) * 200) / 200 : 0;
      if (d > 1.02) { if (s.el) { s.el.remove(); s.el = null; } continue; }
      if (!s.el) { if (a || !s.wait) { if (!a && fr % 9) continue; build(s); } else continue; }
      if (a !== s.a) { s.a = a; s.el.style.opacity = a; s.el.style.visibility = a ? '' : 'hidden'; s.el.classList.toggle('on', a > 0); }
      if (!a) continue;
      const D = still ? 0 : (at[s.i].top + at[s.i].h / 2 - vh / 2) / vh;
      for (const l of s.layers) { const v = `translate3d(${(-mxs * l.z * W * .11).toFixed(1)}px,${(D * l.z * H * .9).toFixed(1)}px,0)`; if (v !== l.k) { l.k = v; l.el.style.transform = v; } }
      if (!still) { air(ax, s, W, H, t, D * -H, a, mxs); flying = 1; }
    }
    const lt = list[k > .5 ? i1 : i0].def.ink === 'dark' && seen > .6; if (lt !== lightNow) { lightNow = seen > .6 ? lt : null; dispatchEvent(new Event('roomchange')); }
  }
  addEventListener('resize', () => size());
  // scenes kept in files of their own (js/scenes-qianziwen.js) draw with the same tools
  const kit = { TAU, r1, clamp, sm, mix, rng, pt, poly, curve, F, S, C, R, G, RG, L, mount, ridge, cloud };
  return { kit, add: o => Object.assign(SCENES, o), html, setup, place, halo, size, ink: th => (SCENES[th] || {}).ink || 'light', under: th => !!(SCENES[th] || {}).under, light: () => live && shown > .6 ? lightNow : null, covers: () => live && shown >= 1, list: () => list, PAD };
})();
