/* ============================================================
   明月 "Moon over the sea" (Dec 29 2026) — a home landing made of photographs: window.MoonHall, WebGL2, no libraries.
   海上生明月. The bluest part of each blue photograph makes the rows of waves, the palest skies and walls make the moon. Moon and
   tide follow the pointer, the pointer pushes the water, a chosen piece unfolds into its whole photograph.

   Everything small comes from one contact sheet (content.json "sheet", made by the backstage: photo/admin/sheet.js); what is
   shown larger gets its own thumbnail, the chosen one its display copy. No tint, no fade on any photograph.
   It was one of five such pictures (万重山, 扇面, 一日, 万象); the owner kept this one (Dec 30 2026).
   ============================================================ */
window.MoonHall = (() => {
  'use strict';
  let gl, cv, api, ok = false, prog, U, buf, sheet = null, sheetW = 1, sheetH = 1, N = 0, P = [], onPick = null;
  let W = 0, H = 0, dpr = 1, up = false, clock = 0, still = false, sc = 0, top = 0, foot = 0;
  let mouse = null, pick = null, told, drag = null, turn = 0, began = null, dwell = 0, cand = null;
  let boat = 0, sail = 0;
  let sea = null, moon = { x: 0, v: 0 }, swell = null, lastM = null;
  let leaving = null;
  let tex = new Map(), asking = 0, queue = [];
  const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  function supported() {
    if (supported.r != null) return supported.r;
    try { const g = document.createElement('canvas').getContext('webgl2'); supported.r = !!g; const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch (e) { supported.r = false; }
    return supported.r;
  }
  // one piece of paper: four corners in px (top left, top right, bottom left, bottom right) and how its picture lies on it: u v = M * (x y 1),
  // so the picture keeps its shape however the piece is cut. kind 0 = photograph; else M holds a colour r g b a: 1 = the plain piece, 2 = a disc, 3 = moonlight in the sky
  const VS = `#version 300 es
  layout(location=0) in vec2 p; layout(location=1) in vec4 P; layout(location=2) in vec4 Q; layout(location=3) in vec4 M; layout(location=4) in vec3 N; uniform vec2 res; out vec2 uv, q; flat out vec4 c; flat out float kind;
  void main() { vec2 a = mix(mix(P.xy, P.zw, p.x), mix(Q.xy, Q.zw, p.x), p.y); q = p; c = M; kind = N.z; uv = vec2(dot(M.xyz, vec3(a, 1.)), dot(vec3(M.w, N.xy), vec3(a, 1.))); gl_Position = vec4(a / res * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 uv, q; flat in vec4 c; flat in float kind; out vec4 o; uniform sampler2D S;
  void main() {
    if (kind < .5) { o = vec4(texture(S, uv).rgb, 1.); return; }
    float a = c.w, r = length(q - .5) * 2.;
    if (kind > 2.5) { a *= pow(max(0., 1. - r), 2.2); a += a > 0. ? (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200. : 0.; a = max(a, 0.); }
    else if (kind > 1.5) a *= clamp((1. - r) / fwidth(r) + .5, 0., 1.);
    o = vec4(c.rgb * a, a);
  }`;
  function build() {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); prog = p; U = { res: gl.getUniformLocation(p, 'res'), S: gl.getUniformLocation(p, 'S') };
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const i of [1, 2, 3, 4]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  function upload(src) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }

  function setup(canvas, a, pickCb) {
    api = a; onPick = pickCb; const s = api.content && api.content.sheet; if (!s || !s.items || s.items.length < 8) return false;
    if (cv === canvas && gl && !gl.isContextLost()) return true;
    const old = gl && gl.getExtension('WEBGL_lose_context'); if (old) old.loseContext();
    cv = canvas; ok = false; sheet = null; tex = new Map(); queue = []; asking = 0; pick = cand = mouse = drag = null; told = undefined; clock = 0; began = null;
    try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) return false; build(); } catch (e) { console.error(e); return false; }
    const by = new Map(); api.projects.forEach((p, pi) => (p.photos || []).forEach((x, i) => by.set(p.id + '/' + x.id, { p, pi, x })));
    P = []; sheetW = s.w; sheetH = s.h;
    for (const line of s.items) {
      const [key, x, y, w, col] = line.split(' '), e = by.get(key); if (!e) continue; const im = e.x.type === 'stack' ? (e.x.layers || [])[0] || e.x : e.x, c = [0, 2, 4].map(i => parseInt(col.slice(i, i + 2), 16) / 255);
      P.push({ d: { p: e.p, pi: e.pi, ph: { ...im, caption: e.x.caption || im.caption || '' } }, ar: +w / s.row, fo: (e.x.focus || im.focus || [50, 50])[0] / 100, s: [+x / s.w, +y / s.h, +w / s.w, s.row / s.h], c, L: c[0] * .3 + c[1] * .59 + c[2] * .11, warm: c[0] - c[2], o: 0, ov: 0, n: P.length });
    }
    N = P.length; if (N < 8) return false;
    const g = gl, im = new Image(); im.onload = () => { if (g !== gl || g.isContextLost()) return; sheet = upload(im); study(im); began = clock; size(); }; im.onerror = () => { began = clock; }; im.src = s.src;
    ok = true; size(); return true;
  }
  // ---------- choosing by colour ----------
  // a small table of colours for every photograph (GX × GY), so a scene can pick the part of a photograph that it needs: the glow of a sunset, the palest sky, the deepest blue
  const GX = 12, GY = 8;
  function study(im) {   // S × S samples for every entry, averaged here: scaled straight down, neighbours on the sheet would bleed into each other
    const c = document.createElement('canvas'), K = 20, S = 4, cw = GX * S, ch = GY * S; c.width = cw * K; c.height = ch * Math.ceil(N / K); const t = c.getContext('2d', { willReadFrequently: true });
    P.forEach((q, i) => t.drawImage(im, q.s[0] * sheetW + 2, q.s[1] * sheetH + 2, q.s[2] * sheetW - 4, q.s[3] * sheetH - 4, (i % K) * cw, Math.floor(i / K) * ch, cw, ch)); const d = t.getImageData(0, 0, c.width, c.height).data;
    P.forEach((q, i) => { q.g = []; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const s = [0, 0, 0]; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const o = ((Math.floor(i / K) * ch + y * S + b) * c.width + (i % K) * cw + x * S + a) * 4; for (let k = 0; k < 3; k++) s[k] += d[o + k]; } q.g.push(s.map(v => v / S / S / 255)); } });
  }
  // the best window of a photograph for a piece of this shape (width / height): [score, u, v, du, dv]
  function best(q, shape, score, heights) {
    let top1 = [-9];
    for (const dv of heights) {
      const du = Math.min(1, shape * dv / q.ar), nu = GX, nv = dv > 0.95 ? 1 : 4;
      for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
        const u = clamp((a + 0.5) / GX - du / 2, 0, 1 - du), v = nv > 1 ? (1 - dv) * b / (nv - 1) : 0; let sum = 0, low = 9; for (let k = 0; k < 6; k++) { const m = score(...q.g[Math.min(GY - 1, Math.floor((v + dv * (k + 0.5) / 6) * GY)) * GX + Math.min(GX - 1, Math.floor((u + du / 2) * GX))]); sum += m; low = Math.min(low, m); }
        const m = sum / 6 * 0.6 + low * 0.4; if (m > top1[0]) top1 = [m, u, v, du, dv];
      }
    }
    return top1;
  }
  // the n photographs that suit best, not too many from one album
  function choose(n, shape, score, heights, each, not) {
    const all = P.filter(q => !not || !not.has(q)).map(q => ({ q, w: best(q, shape, score, heights) })).sort((a, b) => b.w[0] - a.w[0]), out = [], from = new Map();
    for (const x of all) { const k = from.get(x.q.d.p.id) || 0; if (k >= each) continue; from.set(x.q.d.p.id, k + 1); out.push({ q: x.q, win: x.w.slice(1), s: x.w[0] }); if (out.length === n) break; } return out;
  }
  const lum = (r, g, b) => r * .3 + g * .59 + b * .11;
  // a round thing cut from slips: the brightest in the middle, deeper towards the sides
  const round = list => { const o = [...list].sort((a, b) => a.l - b.l), left = [], right = []; o.forEach((x, i) => (i % 2 ? right : left).push(x)); return left.concat(right.reverse()); };

  // larger copies: 1 = thumbnail, 2 = display copy at 1600 px; the ones unused for longest go
  function copy(q, lvl) {
    const have = tex.get(q); if (have && have.lvl >= lvl) { have.used = clock; return have.t; }
    if (!have || have.want < lvl) { const e = have || { t: null, lvl: 0 }; e.want = lvl; e.used = clock; tex.set(q, e); queue.push([q, lvl]); if (queue.length > 24) { const [z, l] = queue.shift(), x = tex.get(z); if (x && x.want === l) { if (x.t) x.want = x.lvl; else tex.delete(z); } } feed(); }
    if (have) have.used = clock; return have ? have.t : null;
  }
  function feed() {
    while (asking < 4 && queue.length) {
      const [q, lvl] = queue.pop(), g = gl, ph = q.d.ph, im = new Image(); asking++; im.decoding = 'async';
      const done = () => { asking--; feed(); };
      im.onload = async () => {
        let s = im; const w = Math.min(lvl > 1.5 ? 1600 : lvl > 1 ? 1000 : 640, im.naturalWidth); try { s = await createImageBitmap(im, { resizeWidth: w, resizeHeight: Math.round(w * im.naturalHeight / im.naturalWidth), resizeQuality: 'high' }); } catch (e) { /* older Safari: as it is */ }
        const e = tex.get(q); if (g === gl && !g.isContextLost() && e && e.lvl < lvl) { if (e.t) g.deleteTexture(e.t); e.t = upload(s); e.lvl = lvl; } if (s.close) s.close();
        if (tex.size > 74) [...tex].filter(x => x[1].t && x[1].used < clock - 1).sort((x, y) => x[1].used - y[1].used).slice(0, tex.size - 68).forEach(([k, x]) => { g.deleteTexture(x.t); tex.delete(k); });
        done();
      };
      im.onerror = done; im.src = lvl > 1 ? (ph.mid || ph.src) : (ph.thumb || ph.mid || ph.src);
    }
  }

  // ---------- where everything stands ----------
  function size() {
    if (!ok) return; W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight; up = W / H < 0.85; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); top = up ? 66 : 76; foot = up ? 176 : H < 500 ? 118 : clamp(H * 0.235, 196, 232);
    laySea();
  }
  // ---------- drawing list ----------
  const A = [], B = [];   // A: from the sheet, far to near · B: over them, with their own pictures
  // the part of a photograph that covers a piece of w × h
  const cover = (q, w, h) => { let du = 1, dv = 1, u = 0, v = 0; if (w / h < q.ar) { du = w / (h * q.ar); u = clamp(q.fo - du / 2, 0, 1 - du); } else { dv = h * q.ar / w; v = (1 - dv) / 2; } return [u, v, du, dv]; };
  // c: the corners · (cx cy) middle, (co si) turn, w × h: the rectangle on which the window [u v du dv] of the photograph lies; the corners cut out of it
  function pic(list, q, c, cx, cy, co, si, w, h, win, own) {
    const x0 = Math.min(c[0], c[2], c[4], c[6]), x1 = Math.max(c[0], c[2], c[4], c[6]), y0 = Math.min(c[1], c[3], c[5], c[7]), y1 = Math.max(c[1], c[3], c[5], c[7]); if (x0 > W + 2 || x1 < -2 || y0 > H + 2 || y1 < -2 || w <= 0.05 || h <= 0.05) return;
    let [u, v, du, dv] = win, t = null; if (own) t = copy(q, own > 1 && h / dv * dpr > 700 ? own : 1); if (!t) { u = q.s[0] + u * q.s[2]; v = q.s[1] + v * q.s[3]; du *= q.s[2]; dv *= q.s[3]; }
    list.push([...c, co * du / w, si * du / w, u + du / 2 - (cx * co + cy * si) * du / w, -si * dv / h, co * dv / h, v + dv / 2 - (cy * co - cx * si) * dv / h, 0, t]);
  }
  const box = (x, y, w, h, tl, tr) => [x, y + (tl || 0), x + w, y + (tr || 0), x, y + h, x + w, y + h];
  function put(list, q, x, y, w, h, tl, tr, own) { if (w > 0.05 && h > 0.05) pic(list, q, box(x, y, w, h, tl, tr), x + w / 2, y + h / 2, 1, 0, w, h, cover(q, w, h), own); }
  const flat = (list, c, col, a, kind) => list.push([...c, col[0], col[1], col[2], a == null ? 1 : a, 0, 0, kind || 1, null]);

  let spots = [];   // what can be hit: [photograph, x, y, w, h, tl, tr], the last one on top
  const inside = (c, x, y) => { let n = 0; for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) n += (c[b * 2] - c[a * 2]) * (y - c[a * 2 + 1]) - (c[b * 2 + 1] - c[a * 2 + 1]) * (x - c[a * 2]) >= 0 ? 1 : -1; return Math.abs(n) === 4; };
  const under = (x, y) => { for (let i = spots.length - 1; i >= 0; i--) { const s = spots[i]; if (s.length === 2 ? inside(s[1], x, y) : x >= s[1] && x < s[1] + s[3] && y < s[2] + s[4] && y >= s[2] + mix(s[5], s[6], (x - s[1]) / s[3])) return s[0]; } return null; };
  const spring = (q, to, dt) => { if (still) { q.o = to; q.ov = 0; return; } const o = to ? 8.5 : 7, e = Math.exp(-o * dt), a = q.o - to, b = q.ov + o * a; q.o = to + (a + b * dt) * e; q.ov = (q.ov - o * b * dt) * e; if (!to && q.o < 0.002) q.o = q.ov = 0; };

  // chosen pieces unfold into their whole photographs, upright, with a narrow margin of paper
  // each: [q, x, y, w, h, tl, tr, turn, window]
  function unfold(open, field, edge, limit) {
    open.sort((a, b) => a[0].o - b[0].o).forEach(([q, x, y, w, h, a, b, ang, win]) => {
      const Ho = up ? Math.min(field * 0.5, W * 0.86 / q.ar) : Math.min(field * (limit || 0.62), W * 0.44 / q.ar), Wo = Ho * q.ar, k = q.o, kh = smooth(k * 1.5), kw = k * k * (3 - 2 * k), e = 7 * Math.min(1, k * 3), m = up ? 10 : 24;
      const w1 = mix(w, Wo, kw), h1 = mix(h, Ho, kh), xo = clamp(x + w / 2 - Wo / 2, m, W - Wo - m), yo = clamp(y + h / 2 - Ho / 2, top + 6, H - foot - Ho + 14), xc = mix(x + w / 2, xo + Wo / 2, kw), yc = mix(y + h / 2, yo + Ho / 2, kh), t = ang * (1 - kh), co = Math.cos(t), si = Math.sin(t);
      let dv = mix(win[3], 1, kh), du = w1 / h1 * dv / q.ar; if (du > 1) { dv /= du; du = 1; } const u = clamp(mix(win[0] + win[2] / 2, 0.5, kw) - du / 2, 0, 1 - du), v = clamp(mix(win[1] + win[3] / 2, 0.5, kh) - dv / 2, 0, 1 - dv);
      const c = (s, f) => [[-w1 / 2 - s, -h1 / 2 - s + a * f], [w1 / 2 + s, -h1 / 2 - s + b * f], [-w1 / 2 - s, h1 / 2 + s], [w1 / 2 + s, h1 / 2 + s]].flatMap(([X, Y]) => [xc + X * co - Y * si, yc + X * si + Y * co]);
      flat(B, c(e, 1 - kh), edge); pic(B, q, c(0, 1 - kh), xc, yc, co, si, w1, h1, [u, v, du, dv], k > 0.02 ? 2 : 0); q.last = [xc - w1 / 2, yc - h1 / 2, w1, h1]; if (pick === q && k > 0.9) q.at = q.last;
    });
  }
  // sun or moon: upright slips side by side, cut round; the light inside keeps moving, very slowly
  function disc(list, cx, cy, r, dt, open) {
    const n = list.length; if (!n) return; const w = 2 * r / n;
    list.forEach(({ q, win }, i) => {
      const x = cx - r + i * w, half = X => Math.sqrt(Math.max(0, r * r - (X - cx) ** 2)), g = 0.6, m = 4, tall = Math.max(half(x), half(x + w)) || r * 0.2; spring(q, pick === q ? 1 : 0, dt);
      const v = clamp(win[1] + (still ? 0 : 0.05 * Math.sin(clock * 0.23 + i * 2.1)), 0, 1 - win[3]), now = [win[0], v, win[2], win[3]];
      for (let k = 0; k < m; k++) { const a = x + g + (w - 2 * g) * k / m, b = x + g + (w - 2 * g) * (k + 1) / m, ha = half(a), hb = half(b); pic(A, q, [a, cy - ha, b, cy - hb, a, cy + ha, b, cy + hb], x + w / 2, cy, 1, 0, w, 2 * r, now, 1.5); }
      const mid = half(x + w / 2); spots.push([q, x, cy - mid, w, 2 * mid, 0, 0]); if (q.o > 0) open.push([q, x + g, cy - tall, w - 2 * g, 2 * tall, 0, 0, 0, [win[0], clamp(v + win[3] * (0.5 - tall / r / 2), 0, 1), win[2], win[3] * tall / r]]);
    });
  }

  // ---------- 明月 ----------
  // only the blue and the quiet photographs make the sea, only the palest light makes the moon
  const NIGHT = [0.0706, 0.0941, 0.1529], FOAM = [0.87, 0.885, 0.875];
  function laySea() {
    if (!P[0].g) { sea = null; return; } const field = H - top - foot, m = up ? 9 : 13, sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);
    const disc = round(choose(m, 1 / m, (r, g, b) => -Math.abs(lum(r, g, b) - 0.8) * 2 - 1.8 * sat(r, g, b) - Math.max(0, 0.66 - lum(r, g, b)) * 4 - Math.max(0, r - b) * 2 - Math.max(0, b - r - 0.05) * 3, [0.3, 0.42], 7).map(x => ({ ...x, l: x.s }))), taken = new Set(disc.map(x => x.q));
    const cool = P.filter(q => !taken.has(q)).map(q => ({ q, w: best(q, 0.5, (r, g, b) => Math.min(0.3, b - r) * 2 - Math.max(0, 0.06 - b + r) * 5 - Math.max(0, lum(r, g, b) - 0.6) - Math.max(0, g - b) * 2, [1, 0.7, 0.42]) })).sort((a, b) => b.w[0] - a.w[0]).slice(0, Math.max(80, Math.round(N * 0.54)));
    const K = up ? 8 : 6, sw = Array.from({ length: K }, (_, k) => mix(0.5, 1, k / (K - 1))), sum = sw.reduce((a, w) => a + 1 / w, 0), n = cool.length, S = Math.max((up ? W * 1.7 : W * 1.08) * sum / n, up ? 34 : 40), Len = n * S / sum, hz = up ? 0.50 : 0.50, L = [];
    cool.forEach(x => { const [, u, v, du, dv] = x.w; let a = 0, n = 0; for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) if ((i + 0.5) / GX >= u - 0.05 && (i + 0.5) / GX <= u + du + 0.05 && (j + 0.5) / GY >= v && (j + 0.5) / GY <= v + dv) { a += lum(...x.q.g[j * GX + i]); n++; } x.l = n ? a / n : x.q.L; }); cool.sort((a, b) => b.l - a.l); let at = 0;
    for (let k = 0; k < K; k++) {
      const c = k === K - 1 ? n - at : Math.round(Len / (sw[k] * S)), kk = k / (K - 1), mine = cool.slice(at, at + c); at += c; mine.sort((a, b) => a.q.warm - b.q.warm); const ring = [...mine.filter((_, i) => i % 2 === 0), ...mine.filter((_, i) => i % 2).reverse()], r = Math.floor(c * (0.2 + k * 0.41)) % Math.max(1, c);
      L.push({ k, kk, w: Len / c, q: ring.slice(r).concat(ring.slice(0, r)), far: mix(0.3, 1, kk), y: mix(hz + 0.02, up ? 0.90 : 0.87, kk ** 1.35), amp: mix(0.012, up ? 0.06 : 0.108, kk ** 1.15), len: mix(0.16, 0.46, kk) * Math.max(W, 900) });
    }
    L.forEach((l, i) => { l.end = i < K - 1 ? L[i + 1].y + L[i + 1].amp * 1.5 : 1; l.tall = (l.end - l.y + l.amp * 1.4) * (up ? 1.5 : 1.35); });
    const g = Array.from({ length: up ? 80 : 150 }, (_, i) => { const a = Math.abs(Math.sin(i * 91.7 + 1.3)), b = Math.abs(Math.sin(i * 37.1 + 0.4)); return { a, b, t: ((i + 0.5) / (up ? 80 : 150)) ** 0.85, m: disc[i % disc.length] }; });
    sea = { L, Len, disc, n: n + disc.length, hz, glint: g }; swell = swell || { y: new Float32Array(200), v: new Float32Array(200) }; moon.x = moon.x || W * 0.66; moon.x = clamp(moon.x, 0, W);
  }
  function stir(x, y, hard) {   // the pointer pushes the water
    if (!swell) return; const t = performance.now(), n = swell.y.length, d = lastM && t - lastM.t < 160 ? Math.hypot(x - lastM.x, y - lastM.y) : 0; lastM = { x, y, t }; if (!sea || y < top + (H - top - foot) * (sea.hz - 0.12)) return;
    const a = hard ? 330 : Math.min(150, d * 5), at = x / W * (n - 1); if (a) for (let i = 0; i < n; i++) swell.v[i] += a * Math.exp(-(((i - at) / (up ? 20 : 9)) ** 2));
  }
  const cusp = a => { const s = 1 - Math.abs(Math.sin(a / 2)); return s * s * 1.55 - 0.42; };   // round troughs, pointed crests
  function crest(l, x, field) {
    const p = still ? 3 : clock, s = swell.y[clamp(Math.round(x / W * (swell.y.length - 1)), 0, swell.y.length - 1)], tide = Math.exp(-(((x - moon.x) / (W * (up ? 0.5 : 0.17))) ** 2)), a = x / l.len * 6.283;
    return l.amp * field * (0.74 * cusp(a - p * mix(0.5, 0.95, l.kk) + l.k * 2.3) + 0.34 * cusp(a * 2.27 - p * 1.25 + l.k * 4.1) + 0.10 * Math.sin(a * 5.3 - p * 2.1 + l.k)) + tide * l.amp * field * 0.75 + s * mix(0.25, 1, l.kk);
  }
  function drawSea(dt) {
    if (!sea) return; const field = H - top - foot, p = up ? 0 : sc, sink = smooth(p * 1.15), r = up ? W * 0.36 : field * 0.35, open = [], bottom = H - foot;
    if (!still) {
      sail += ((pick || drag ? 0 : 7) - sail) * (1 - Math.exp(-dt * (drag ? 9 : 2.2))); if (!drag) boat += sail * dt;
      const n = swell.y.length, { y, v } = swell; for (let k = 0; k < 2; k++) { const h = dt / 2; for (let i = 0; i < n; i++) v[i] += (((y[Math.max(0, i - 1)] + y[Math.min(n - 1, i + 1)] - 2 * y[i]) * (up ? 900 : 1500)) - y[i] * 5 - v[i] * 1.5) * h; for (let i = 0; i < n; i++) y[i] = clamp(y[i] + v[i] * h, -90, 110); }
      // the moon follows the pointer, slowly and heavily, and the tide follows the moon
      const to = clamp(pick ? moon.x : mouse && !up ? mouse.x : moon.to || W * (up ? 0.5 : 0.66), r * 0.9, W - r * 0.9), o = 1.25, e = Math.exp(-o * dt), a = moon.x - to, b = moon.v + o * a; moon.x = to + (a + b * dt) * e; moon.v = (moon.v - o * b * dt) * e;
    }
    const rise = still ? 1 : smooth(turn * 1.15 - 0.12), my = mix(top + field * (sea.hz + 0.05) + r, top + field * (up ? 0.29 : 0.285), rise) - sink * field * 1.1;
    flat(A, box(moon.x - r * 3.1, my - r * 3.1, r * 6.2, r * 6.2), [0.62, 0.70, 0.86], 0.34 * rise, 3); flat(A, box(moon.x - r + 0.5, my - r + 0.5, 2 * r - 1, 2 * r - 1), [0.69, 0.71, 0.75], 1, 2); disc(sea.disc, moon.x, my, r, dt, open);
    const off = boat, lift = l => (still ? 0 : (1 - smooth(turn * 1.7 - 0.12 - (1 - l.kk) * 0.35)) * field * (1.1 - l.y + 0.05)) + sink * field * (0.55 + 0.6 * l.kk);
    for (const l of sea.L) {
      const o = off * l.far, n = l.q.length, dy = lift(l), rest = top + l.y * field + dy, end = Math.min(bottom + dy, top + l.end * field + dy + 40 + field * 0.09), m = Math.max(2, Math.round(l.w / 8)), th = mix(0.9, 2.1, l.kk), tall = l.tall * field + 40;
      for (let i = 0; i < n; i++) {
        const { q, w: win } = l.q[i], x = mod(i * l.w - o + l.w, sea.Len) - l.w; if (x > W + 2) { spring(q, 0, dt); continue; }
        const ys = []; for (let k = 0; k <= m; k++) ys.push(Math.min(rest - crest(l, x + l.w * k / m, field), end)); const y0 = Math.min(...ys), ym = ys[m >> 1], w = l.w - 1; spring(q, pick === q ? 1 : 0, dt);
        // the picture hangs from the crest and rides up and down with it
        const h = Math.max(tall, end - y0), dv = win[4], du = Math.min(1, w * dv / (h * q.ar)), v = win[2], u = clamp(win[1] + win[3] / 2 - du / 2, 0, 1 - du), own = l.kk > 0.95 ? 1.5 : l.kk > (up ? 0.6 : 0.7) ? 1 : 0;
        for (let k = 0; k < m; k++) { const a = x + w * k / m, b = x + w * (k + 1) / m; pic(A, q, [a, ys[k], b, ys[k + 1], a, end, b, end], x + w / 2, ym + h / 2 - 4, 1, 0, w, h, [u, v, du, dv], own); }
        for (let k = 0; k < m; k++) { const a = x + l.w * k / m, b = x + l.w * (k + 1) / m; flat(A, [a, ys[k] - th, b, ys[k + 1] - th, a, ys[k], b, ys[k + 1]], FOAM, mix(0.55, 0.95, l.kk)); }
        spots.push([q, x, y0, l.w, end - y0, ys[0] - y0, ys[m] - y0]); if (q.o > 0) open.push([q, x, y0, w, end - y0, ys[0] - y0, ys[m] - y0, 0, [u, v, du, dv * Math.min(1, (end - y0) / h)]]);
      }
      // moonlight on this wave: slivers of the moon's own photographs, longer the nearer they float
      const from = l.k / sea.L.length, to = (l.k + 1) / sea.L.length;
      for (const g of sea.glint) if (g.t >= from && g.t < to && g.m) {
        const f = still ? 0.8 : 0.5 + 0.5 * Math.sin(clock * (0.9 + g.a) + g.b * 40), len = mix(20, up ? 36 : 58, l.kk) * (0.35 + g.b) * f * rise, x = moon.x + (g.a - 0.5) * Math.abs(g.a - 0.5) * 4 * r * mix(0.62, 0.95, l.kk) + (still ? 0 : 6 * Math.sin(clock * 0.7 + g.t * 90)), y = rest - crest(l, x, field) + mix(5, 0.62 * (l.end - l.y) * field, (g.t - from) / (to - from)), t = mix(1.1, 2.8, l.kk) * f; if (len < 3 || y > end - 3) continue;
        const slope = (crest(l, x - 12, field) - crest(l, x + 12, field)) / 24 * 0.12, wv = g.m.win; pic(A, g.m.q, [x - len / 2, y - slope * len / 2 - t / 2, x + len / 2, y + slope * len / 2 - t / 2, x - len / 2, y - slope * len / 2 + t / 2, x + len / 2, y + slope * len / 2 + t / 2], x, y, 1, 0, len, len * 0.5, [wv[0], wv[1], wv[2], Math.min(wv[3], 1 - wv[1])], 0);
      }
    }
    unfold(open, field, FOAM);
  }

  // into the album: the chosen photograph opens until it is the screen
  function enter(done) { const q = pick; if (!q || still || !q.last && !spots.some(s => s[0] === q)) { done(); return; } let r = q.o > 0 && q.last; if (!r) { const s = spots.find(z => z[0] === q); r = s.length === 2 ? [s[1][0], s[1][1], 60, 60 / q.ar] : [s[1], s[2], s[3], s[4]]; } leaving = { q, r: r.slice(), t: 0, done }; }
  function leave(dt) {
    const l = leaving; l.t += dt / 0.78; const k = smooth(l.t), e = k * k * (3 - 2 * k), w = mix(l.r[2], W, e), h = mix(l.r[3], H, e), x = mix(l.r[0], 0, e), y = mix(l.r[1], 0, e); put(B, l.q, x, y, w, h, 0, 0, 2); if (l.t >= 1 && l.done) { const f1 = l.done; l.done = null; f1(); }
  }
  // ---------- the page talks to it ----------
  function show() { P.forEach(q => { q.at = null; q.o = q.ov = 0; }); leaving = null; boat = sail = 0; pick = cand = drag = null; told = undefined; turn = 0; size(); }
  function over(x, y) { mouse = { x, y }; const q = under(x, y); if (drag) return !!q; stir(x, y); if (q !== cand) { cand = q; dwell = 0; } const a = pick && pick.at; return !!q || !!(a && x > a[0] && x < a[0] + a[2] && y > a[1] && y < a[1] + a[3]); }
  function out() { mouse = lastM = null; cand = null; if (!up) pick = null; }
  // a click, or a tap: touch chooses first and enters second. Gives back the album to open.
  function tap(x, y, touch) {
    if (leaving) return null; const q = under(x, y), a = pick && pick.at;
    if (a && x > a[0] && x < a[0] + a[2] && y > a[1] && y < a[1] + a[3]) return pick.d.p;
    if (!touch && q) return (pick = q).d.p; pick = q; if (q) { q.at = null; return null; }
    stir(x, y, 1); if (up) moon.to = x; return null;
  }
  function grab(x) { drag = { x, t: performance.now(), v: 0 }; pick = cand = null; }
  function pull(x) { if (!drag) return; const t = performance.now(), d = x - drag.x, v = -d / Math.max(0.008, (t - drag.t) / 1000); drag.v = mix(drag.v, v, 0.35); drag.x = x; drag.t = t; boat -= d * 1.15; stir(x, H - foot - 60); }
  function release() { if (!drag) return; const v = performance.now() - drag.t < 90 ? drag.v : 0; drag = null; sail = clamp(v, -1800, 1800); }
  function step(k) { sail += k * 900; }

  // p: how far the page has gone through the landing (0…1)
  function draw(dt, p, calm) {
    if (!ok || gl.isContextLost()) return; clock += dt; still = calm; sc = p;
    if (sheet && turn < 1) turn = still ? 1 : Math.min(1, turn + dt / 2.4);
    A.length = B.length = spots.length = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!sheet) return;
    if (cand !== pick && !up && !drag) { if ((dwell += dt) > (pick ? 0.09 : 0.05) && (cand || dwell > 0.2)) pick = cand; }
    if (leaving) pick = leaving.q; drawSea(dt); if (mouse && !drag && !up) { const q = under(mouse.x, mouse.y); if (q !== cand) { cand = q; dwell = 0; } }
    if (leaving) leave(dt);
    if (pick !== told) { told = pick; onPick(pick ? pick.d : null); }
    const all = A.concat(B), D = new Float32Array(all.length * 15); all.forEach((x, i) => { for (let j = 0; j < 15; j++) D[i * 15 + j] = x[j]; });
    gl.useProgram(prog); gl.uniform2f(U.res, W, H); gl.uniform1i(U.S, 0); gl.activeTexture(gl.TEXTURE0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW);
    for (let i = 0; i < all.length;) {   // neighbours with the same picture go in one call
      let j = i + 1; const T = all[i][15]; while (j < all.length && all[j][15] === T) j++;
      for (const [n, z, at] of [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 3, 48]]) gl.vertexAttribPointer(n, z, gl.FLOAT, false, 60, i * 60 + at);
      gl.bindTexture(gl.TEXTURE_2D, T || sheet); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j - i); i = j;
    }
  }
  return { supported, setup, show, size, draw, over, out, tap, grab, pull, release, step, enter, progress: () => sheet ? 1 : 0.3, upright: () => up, count: () => sea ? sea.n : N, start: () => { if (sheet) turn = 0; },
    info: () => ({ moon: moon.x, up, turn, pick: pick && pick.d.p.slug + '/' + pick.d.ph.id, boat, drawn: A.length + B.length, tex: tex.size }) };
})();
