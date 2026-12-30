/* ============================================================
   Home landings that show every photograph at once (Dec 29 2026) — window.ManyHall, WebGL2, no libraries.
   One set of photographs, three arrangements; changing from one to another lets every photograph travel to its new place.

     hills 万重山  each photograph is a narrow upright slip; the slips stand side by side as mountain ridges on rice paper, the
                   palest behind, the darkest in front. The boat drifts past them (drag = sail). A chosen slip unfolds into the
                   whole photograph.
     day   一日    all photographs in the order of their light, first light to deep night, as one band of slices. The chosen
                   one opens, the page takes the colour of its hour. Upright screens: scrolling is the passing of the day.
     all   万象    all photographs, whole, on one wall. Where the pointer is, the rows and the photographs in them grow and the
                   others make room: nothing is covered, nothing cropped. Upright: scroll moves the lens, a finger slides the row.

   Everything small comes from one contact sheet (content.json "sheet", made by the backstage: photo/admin/sheet.js); what is
   shown larger gets its own thumbnail, the chosen one its display copy. No tint, no fade on any photograph.
   ============================================================ */
window.ManyHall = (() => {
  'use strict';
  let gl, cv, api, ok = false, prog, U, buf, sheet = null, sheetW = 1, sheetH = 1, N = 0, P = [], look = 'hills', onPick = null, onHour = null, toneOf = null;
  let W = 0, H = 0, dpr = 1, up = false, clock = 0, still = false, idle = 0, sc = 0, run = 0, top = 0, foot = 0;
  let mouse = null, pick = null, told, drag = null, turn = 0, began = null, dwell = 0, cand = null;
  let hills = null, boat = 0, sail = 0;                       // 万重山
  let leanX = 0;
  let sea = null, moon = { x: 0, v: 0 }, swell = null, lastM = null;   // 明月
  let fans = [], fs = 0, fv = 0, fTarget = 0, fRot = 0, fRotV = 0, fNear = 0, fAt = 0, fHue = -1, fNext = 9;   // 扇面
  let leaving = null;
  let day = null, f = 0, vf = 0, fTo = 0, hour = null, nextHour = 3;   // 一日
  let wall = null, lens = { x: 0, y: 0, k: 0 }, slide = 0, slideV = 0; // 万象
  let tex = new Map(), asking = 0, queue = [];
  const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const PAPER = [0.9216, 0.9098, 0.8824], SEAL = [0.722, 0.196, 0.122];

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

  function setup(canvas, a, pickCb, hourCb, toneCb) {
    toneOf = toneCb; api = a; onPick = pickCb; onHour = hourCb; const s = api.content && api.content.sheet; if (!s || !s.items || s.items.length < 8) return false;
    if (cv === canvas && gl && !gl.isContextLost()) return true;
    const old = gl && gl.getExtension('WEBGL_lose_context'); if (old) old.loseContext();
    cv = canvas; ok = false; sheet = null; tex = new Map(); queue = []; asking = 0; pick = cand = mouse = drag = hour = null; told = undefined; clock = 0; began = null;
    try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) return false; build(); } catch (e) { console.error(e); return false; }
    const by = new Map(); api.projects.forEach((p, pi) => (p.photos || []).forEach((x, i) => by.set(p.id + '/' + x.id, { p, pi, x })));
    P = []; sheetW = s.w; sheetH = s.h;
    for (const line of s.items) {
      const [key, x, y, w, col] = line.split(' '), e = by.get(key); if (!e) continue; const im = e.x.type === 'stack' ? (e.x.layers || [])[0] || e.x : e.x, c = [0, 2, 4].map(i => parseInt(col.slice(i, i + 2), 16) / 255);
      P.push({ d: { p: e.p, pi: e.pi, ph: { ...im, caption: e.x.caption || im.caption || '' } }, ar: +w / s.row, fo: (e.x.focus || im.focus || [50, 50])[0] / 100, s: [+x / s.w, +y / s.h, +w / s.w, s.row / s.h], c, L: c[0] * .3 + c[1] * .59 + c[2] * .11, warm: c[0] - c[2], o: 0, ov: 0, n: P.length });
    }
    N = P.length; if (N < 8) return false;
    // the hour of a photograph, from its light alone: walk round (cool, bright): dark, cool, bright, warm, dark again
    const md = k => P.map(q => q[k]).sort((x, y) => x - y)[N >> 1], mL = md('L'), mw = md('warm'); P.forEach(q => { q.t = mod(Math.atan2((q.L - mL) * 1.25, mw - q.warm) / (2 * Math.PI) + 0.25 - 0.09, 1); });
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
  const warmth = (r, g, b) => Math.min(1, (r - b) * 1.25) + r * 0.7 - Math.max(0, 0.42 - lum(r, g, b)) * 2.2 - Math.max(0, g - r * 0.82) * 2 - Math.max(0, r * 0.42 - g) * 2.5 - Math.max(0, 0.14 - g + b) * 2;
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
    lens.x = lens.x || W * 0.62; lens.y = lens.y || H * 0.4; layHills(); layDay(); layWall(); laySea(); layFans();
  }
  const tri = x => { x = x - Math.floor(x); return x < 0.42 ? x / 0.42 : (1 - x) / 0.58; };
  const sunR = () => up ? W * 0.21 : clamp((H - top - foot) * 0.235, 40, 260);
  function layHills() {
    // the sun is made of the warmest light in the archive: sunsets, lamps, gilded halls
    const m = RINGS ? (up ? 9 : 10) : up ? 9 : 13, sun = P[0].g ? round(choose(m, 1 / m, warmth, [0.34, 0.5], RINGS ? 5 : 4).map(x => ({ ...x, l: x.s }))) : [], taken = new Set(sun.map(x => x.q)), N1 = N - sun.length;
    const K = up ? 7 : 5, order = P.filter(q => !taken.has(q)).sort((a, b) => b.L - a.L), sw = Array.from({ length: K }, (_, k) => mix(0.6, 1, k / (K - 1))), sum = sw.reduce((a, w) => a + 1 / w, 0);
    const need = up ? W * 1.9 : W * 1.16, S = Math.max(need * sum / N1, up ? 24 : 30), Len = N1 * S / sum, L = []; let at = 0;
    for (let k = 0; k < K; k++) {
      const n = k === K - 1 ? N1 - at : Math.round(Len / (sw[k] * S)), kk = k / (K - 1), mine = order.slice(at, at + n); at += n;
      // inside a ridge the colours run from cool to warm and back, so neighbours belong together and the ridge closes on itself
      mine.sort((a, b) => a.warm - b.warm); const ring = [...mine.filter((_, i) => i % 2 === 0), ...mine.filter((_, i) => i % 2).reverse()], r = Math.floor(n * (0.13 + k * 0.37)) % Math.max(1, n);
      const peak = u => { const a = k * 0.317 + 0.12; return 0.62 * tri(u * 2 + a) ** 1.25 + 0.25 * tri(u * 5 + a * 3.1) + 0.13 * tri(u * 11 + a * 7.7); };
      const base = mix(up ? 0.44 : 0.60, 1, kk ** 0.9), low = mix(up ? 0.30 : 0.46, up ? 0.86 : 0.83, kk), amp = mix(up ? 0.24 : 0.40, up ? 0.12 : 0.17, kk);
      L.push({ k, kk, n, w: Len / n, q: ring.slice(r).concat(ring.slice(0, r)), far: mix(0.32, 1, kk), base, tops: Array.from({ length: n + 1 }, (_, i) => low - amp * peak((i % n) / n)) });
    }
    hills = { L, Len, sun };
  }
  function layDay() { day = { q: [...P].sort((a, b) => a.t - b.t) }; day.q.forEach((q, i) => { q.di = i; }); if (hour == null) f = fTo = Math.round(N * (up ? 0 : 0.36)); }
  function layWall() {
    const G = up ? 3 : 5, Hc = H - top - foot, q = [...P].sort((a, b) => a.t - b.t), sum = q.reduce((a, x) => a + x.ar, 0), R = Math.max(4, Math.round(Math.sqrt(sum * Hc / W) * (up ? 0.92 : 1))), rows = []; let c = 0;
    for (let r = 0; r < R; r++) rows.push({ q: [], a: 0 });
    q.forEach(x => { const r = rows[Math.min(R - 1, Math.floor((c + x.ar / 2) / sum * R))]; c += x.ar; r.q.push(x); r.a += x.ar; });
    let H0 = 0; rows.forEach(r => { r.h = W / Math.max(1, r.a); let x = 0; r.x = r.q.map(p => { const v = x; x += p.ar * r.h; return v; }); r.y = H0; H0 += r.h; }); wall = { rows, H0, G, R };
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
  const plain = (list, x, y, w, h, c, disc, tl, tr) => flat(list, box(x, y, w, h, tl, tr), c, 1, disc ? 2 : 1);
  // on the way from the arrangement before (or from nothing): each photograph a little after its neighbour
  function place(list, q, x, y, w, h, tl, tr, own, late, bottom) {
    q.now = [x, y, w, h, tl || 0, tr || 0];
    if (turn < 1) {
      const k = smooth((turn * 1.9 - late * 0.9)), a = q.from; if (k < 1) {
        if (a) { x = mix(a[0], x, k); y = mix(a[1], y, k); w = mix(a[2], w, k); h = mix(a[3], h, k); tl = mix(a[4], tl || 0, k); tr = mix(a[5], tr || 0, k); }
        else { const h1 = h * k; y = bottom ? y + h - h1 : y + (h - h1) / 2; h = h1; tl = (tl || 0) * k; tr = (tr || 0) * k; }
      }
    }
    put(list, q, x, y, w, h, tl, tr, own);
  }

  let spots = [];   // what can be hit: [photograph, x, y, w, h, tl, tr], the last one on top
  const inside = (c, x, y) => { let n = 0; for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) n += (c[b * 2] - c[a * 2]) * (y - c[a * 2 + 1]) - (c[b * 2 + 1] - c[a * 2 + 1]) * (x - c[a * 2]) >= 0 ? 1 : -1; return Math.abs(n) === 4; };
  const under = (x, y) => { for (let i = spots.length - 1; i >= 0; i--) { const s = spots[i]; if (s.length === 2 ? inside(s[1], x, y) : x >= s[1] && x < s[1] + s[3] && y < s[2] + s[4] && y >= s[2] + mix(s[5], s[6], (x - s[1]) / s[3])) return s[0]; } return null; };
  const spring = (q, to, dt) => { if (still) { q.o = to; q.ov = 0; return; } const o = to ? 8.5 : 7, e = Math.exp(-o * dt), a = q.o - to, b = q.ov + o * a; q.o = to + (a + b * dt) * e; q.ov = (q.ov - o * b * dt) * e; if (!to && q.o < 0.002) q.o = q.ov = 0; };

  const RINGS = !/[?&]sun=strips/.test(location.search);
  // the other sun: rings of slips, each turning its own way
  function wheel(list, cx, cy, r, dt, open) {
    const n = list.length; if (!n) return; const by = list.slice().sort((a, b) => b.s - a.s), R = [0, 0.42, 1], cnt = [1, up ? 8 : 9]; let at = 0;
    for (let k = 0; k < cnt.length; k++) for (let i = 0; i < cnt[k]; i++) {
      const it = by[at++ % n], { q, win } = it, r0 = R[k] * r, r1 = R[k + 1] * r - 1, turnBy = still ? 0 : clock * [0, 0.035][k] + leanX * [0, 0.8][k], a0 = i / cnt[k] * 6.2832 + turnBy, a1 = (i + 1) / cnt[k] * 6.2832 + turnBy, m = Math.max(3, Math.round((a1 - a0) * r1 / 12)), gap = k ? 0.7 : 0, mid = (a0 + a1) / 2;
      const w = k ? 2 * r1 * Math.sin(Math.min(Math.PI, a1 - a0) / 2) : 2 * r1, h = k ? r1 - r0 * Math.cos((a1 - a0) / 2) : 2 * r1, cr = k ? (r1 + r0 * Math.cos((a1 - a0) / 2)) / 2 : 0, px = cx + cr * Math.sin(mid), py = cy - cr * Math.cos(mid), P1 = (rr, a) => [cx + rr * Math.sin(a), cy - rr * Math.cos(a)]; spring(q, pick === q ? 1 : 0, dt);
      const b0 = a0 + gap / r1, b1 = a1 - gap / r1, c0 = r0 ? a0 + gap / r0 : a0, c1 = r0 ? a1 - gap / r0 : a1, wn = best2(it, w / h); for (let j = 0; j < m; j++) { const f0 = j / m, f1 = (j + 1) / m; pic(A, q, [...P1(r1, mix(b0, b1, f0)), ...P1(r1, mix(b0, b1, f1)), ...P1(r0, mix(c0, c1, f0)), ...P1(r0, mix(c0, c1, f1))], px, py, k ? Math.cos(mid) : 1, k ? Math.sin(mid) : 0, w, h, wn, 1.5); }
      spots.push([q, k ? [...P1(r1, a0), ...P1(r1, a1), ...P1(r0, a0), ...P1(r0, a1)] : [cx - r1 * .7, cy - r1 * .7, cx + r1 * .7, cy - r1 * .7, cx - r1 * .7, cy + r1 * .7, cx + r1 * .7, cy + r1 * .7]]); if (q.o > 0) open.push([q, px - w / 2, py - h / 2, w, h, 0, 0, k ? mid : 0, wn]);
    }
  }
  function best2(it, shape) { return it.w2 || (it.w2 = best(it.q, shape, warmth, [0.35, 0.55]).slice(1)); }
  const paints = () => look === 'hills' || look === 'sea' || look === 'fan';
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

  // ---------- 扇面 ----------
  // one folding fan for each album, one stick for each photograph; two more fans wait behind. fs = which one is in front, in between = one closing while the next comes forward
  function layFans() {
    const by = new Map(); P.forEach(q => { const k = q.d.p.id; if (!by.has(k)) by.set(k, []); by.get(k).push(q); });
    fans = [...by.values()].filter(l => l.length > 4).map(l => { const st = Math.max(1, l.length / 34), q = []; for (let i = 0; Math.floor(i) < l.length && q.length < 34; i += st) q.push(l[Math.floor(i)]); return { q, d: { p: l[0].d.p, pi: l[0].d.pi, ph: { caption: '' } }, tone: toneOf ? toneOf(l[0].d.p) : [0.1, 0.09, 0.08] }; });
  }
  const rad = Math.PI / 180, fanSize = () => { const y = up ? H - foot + 6 : H - (H < 500 ? 34 : 92), gap = up ? 30 : clamp(H * 0.058, 16, 74), all = up ? y - top - 2 : Math.min(y - top, W * 0.485), R = all - 2 * gap; return { x: W / 2, y, gap, R, r: R * (up ? 0.44 : 0.42) }; };
  const spreadOf = f1 => up ? f1.q.length * clamp(150 / f1.q.length, 6.2, 13) * rad : Math.min(142, f1.q.length * 13.5) * rad;
  function goFan(k) { idle = 0; pick = cand = null; fTarget = Math.round(fTarget) + k; fRotV = 0; fNext = 9; }
  function turnFan(d) {
    const z = fanSize(); if (!up) { fs = drag.s = clamp(drag.s - d / (W * 0.62), Math.round(fTarget) - 0.98, Math.round(fTarget) + 0.98); fv = 0; return; }
    fRot += d / (z.R * 0.86); const lim = fanLim(); if (Math.abs(fRot) > lim + 0.16) { const k = fRot < 0 ? 1 : -1; fRot = k * lim; drag = null; goFan(k); }
  }
  const fanLim = () => fans.length ? Math.max(0, spreadOf(fans[mod(Math.round(fs), fans.length)]) / 2 - 15 * rad) : 0;
  function dropFan(v) { if (up) { fRotV = clamp(-v / (fanSize().R * 0.86), -5, 5); return; } const a = Math.round(fTarget), far = fs + v / W * 0.35 - a; if (Math.abs(far) > 0.16) goFan(Math.sign(far)); }
  function drawFan(dt) {
    if (!fans.length) return; const z = fanSize(), F = fans.length, field = H - top - foot, open = [], sink = up ? 0 : smooth(sc * 1.1);
    if (still) { fs = fTarget; fv = 0; } else if (!drag || up) { const o = 3.7, e = Math.exp(-o * dt), a = fs - fTarget, b = fv + o * a; fs = fTarget + (a + b * dt) * e; fv = (fv - o * b * dt) * e; if (Math.abs(fs - fTarget) < 0.0005) fs = fTarget; }
    if (!still && !drag && !pick && idle > 1.5 && sc < 0.05 && (fNext -= dt) < 0) { fNext = 9; goFan(1); }
    if (up) { const lim = fanLim(); if (!drag) { fRot += fRotV * dt; fRotV *= Math.exp(-dt * 2.6); const c = clamp(fRot, -lim, lim); fRot += (c - fRot) * (1 - Math.exp(-dt * 9)); if (!still && !pick && Math.abs(fRotV) < 0.05) fRot += Math.sin(clock * 0.21) * 0.012 * dt * 4; } }
    else { const to = mouse ? -(mouse.x / W - 0.5) * 5 * rad : Math.sin(clock * 0.31) * 0.9 * rad; fRot += ((still ? 0 : to) - fRot) * (1 - Math.exp(-dt * 2)); }
    // the page is dyed in the colour of the place
    const i0 = Math.floor(fs), k0 = fs - i0, ca = fans[mod(i0, F)].tone, cb = fans[mod(i0 + 1, F)].tone, kc = smooth(k0 * 1.25 - 0.1), col = ca.map((v, i) => mix(v, cb[i], kc)); if (fHue !== fs) { fHue = fs; onHour(col.map(v => v * 255), 0); }
    const IV = [0.93, 0.90, 0.83], intro = still ? 1 : smooth(turn * 1.25), front = mod(i0, F);
    let oy = 0; const pt = (r, a) => [z.x + r * Math.sin(a), z.y + oy - r * Math.cos(a)], stick = (list, a, r0, r1, w0, w1, c, al) => { const p = pt(r0, a), q = pt(r1, a), nx = Math.cos(a), ny = Math.sin(a); flat(list, [q[0] - nx * w1 / 2, q[1] - ny * w1 / 2, q[0] + nx * w1 / 2, q[1] + ny * w1 / 2, p[0] - nx * w0 / 2, p[1] - ny * w0 / 2, p[0] + nx * w0 / 2, p[1] + ny * w0 / 2], c, al); };
    const px = mouse && !up && !drag ? Math.atan2(mouse.x - z.x, z.y - mouse.y) : null, pr = mouse ? Math.hypot(mouse.x - z.x, mouse.y - z.y) : 0, near = px != null && pr > z.r * 0.8 && pr < z.R + 2 * z.gap && !pick ? 1 : pick ? fNear : 0; fNear += (near - fNear) * (still ? 1 : 1 - Math.exp(-dt * 6));
    for (let lv = 3; lv >= 0; lv--) {
      const L = lv - k0, F1 = fans[mod(i0 + lv, F)]; if (L > 2.98 || (lv && F < lv + 1)) continue; const isFront = lv === 0, Q = F1.q, n = Q.length, spread = spreadOf(F1) * (isFront || up ? 1 : 0.985);
      // how far it is open: the one in front folds towards the right and drops away, a new one opens at the back
      const shut = isFront ? k0 : 0, op = isFront ? 1 - smooth(shut * 1.35) : L > 2 ? smooth(3 - L) : 1, op1 = Math.min(op, smooth(intro * 1.5 - (isFront ? 0 : lv * 0.14))) * (1 - sink), R = z.R + z.gap * Math.max(0, L), r0 = z.r, fall = isFront ? clamp((shut - 0.52) / 0.34, 0, 1) ** 1.7 : 0, rot = fRot * (isFront ? 1 : up ? 0.92 ** lv : 1 + 0.35 * lv) + fall * 50 * rad + 0;
      oy = fall * (z.R + 260); if (op1 <= 0.002 && !isFront || fall >= 1) continue; const a0 = -spread / 2, g = [0];
      const base = spread / n, wide = Math.max(0, Math.max(base, 15 * rad) / base - 1) * (isFront ? fNear : 0); if (isFront && px != null && !pick) { const to = clamp((px - rot - a0) / spread * n - 0.5, -0.5, n - 0.5); fAt += (to - fAt) * (1 - Math.exp(-dt * 11)); }
      let sum = 0; for (let i = 0; i < n; i++) { sum += 1 + wide * Math.exp(-((i - fAt) ** 2) / 1.5); g.push(sum); }
      const edge = i => rot + a0 + Math.max(g[i] / sum, 1 - op1 * (isFront || turn < 1 ? 1 : 1)) * spread, zig = (up ? 5 : 8) * (1.5 - op1), leaf = [];
      for (let i = 0; i < n; i++) {
        const q = Q[i], a = edge(i), b = edge(i + 1); if (isFront) spring(q, pick === q ? 1 : 0, dt); if (b - a < 0.0008 && i < n - 1) continue;
        const Ra = R - (i % 2 ? zig : 0), Rb = R - (i % 2 ? 0 : zig), ra = r0 - (i % 2 ? zig * 0.6 : 0), rb = r0 - (i % 2 ? 0 : zig * 0.6), gap = Math.min(0.55, (b - a) * r0 * 0.2), cut = (r, a1, s) => pt(r, a1 + s * gap / r), c = [...cut(Ra, a, 1), ...cut(Rb, b, -1), ...cut(ra, a, 1), ...cut(rb, b, -1)];
        const m = (a + b) / 2, h = R - r0 + zig, w = Math.max(2, 2 * R * Math.sin((b - a) / 2) / Math.cos((b - a) / 2)), mid = pt((R + r0 - zig) / 2, m), win = cover(q, w, h); leaf.push([a, b, Ra, Rb]);
        if (!up || Math.abs(m) < 1.35) { const e = isFront ? 4 : 3; flat(A, [...pt(Ra + e, a), ...pt(Rb + e, b), ...pt(R * 0.8, a), ...pt(R * 0.8, b)], col); pic(A, q, c, mid[0], mid[1], Math.cos(m), Math.sin(m), w, h, win, isFront && h * dpr > 300 && w > 20 ? 1 : 0); }
        spots.push([q, c]); if (q.o > 0 && isFront) open.push([q, mid[0] - w / 2, mid[1] - h / 2, w, h, 0, 0, m, win]);
      }
      const grow = isFront ? 1 : lv === 1 ? smooth((k0 - 0.4) / 0.55) : 0; if (grow > 0.01) {
        const e0 = r0 * (1 - grow); for (let i = 0; i <= n; i++) stick(A, edge(i), e0, r0 + 3, up ? 1.2 : 1.6, up ? 1.6 : 2.6, IV, 0.85);
        for (const a of [edge(0), edge(n)]) stick(A, a, isFront ? -10 : e0 - 10 * grow, mix(r0, R + 3, grow), up ? 5 : 7, up ? 7 : 11, IV);
      }
      if (isFront || grow > 0.97) { const s = up ? 7 : 9, y = z.y + oy; flat(A, box(z.x - s, y - s, 2 * s, 2 * s), SEAL, 1, 2); flat(A, box(z.x - 2, y - 2, 4, 4), IV, 1, 2); }
    }
    if (up) { plain(A, 0, z.y, W, H - z.y, col); flat(A, box(z.x - 7, z.y - 7, 14, 14), SEAL, 1, 2); flat(A, box(z.x - 2, z.y - 2, 4, 4), IV, 1, 2); }   // the words below stand clear of the ribs
    unfold(open, field, IV, 0.7);
  }

  // into the album: the chosen photograph opens until it is the screen
  function enter(done) { const q = pick; if (!q || still || !q.last && !spots.some(s => s[0] === q)) { done(); return; } let r = q.o > 0 && q.last; if (!r) { const s = spots.find(z => z[0] === q); r = s.length === 2 ? [s[1][0], s[1][1], 60, 60 / q.ar] : [s[1], s[2], s[3], s[4]]; } leaving = { q, r: r.slice(), t: 0, done }; }
  function leave(dt) {
    const l = leaving; l.t += dt / 0.78; const k = smooth(l.t), e = k * k * (3 - 2 * k), w = mix(l.r[2], W, e), h = mix(l.r[3], H, e), x = mix(l.r[0], 0, e), y = mix(l.r[1], 0, e); put(B, l.q, x, y, w, h, 0, 0, 2); if (l.t >= 1 && l.done) { const f1 = l.done; l.done = null; f1(); }
  }


  function drawHills(dt) {
    const field = H - top - foot, p = up ? 0 : sc, sink = smooth(p * 1.15), calm = pick || drag ? 0 : 1;
    if (!still) { sail += ((calm * (up ? 9 : 14)) - sail) * (1 - Math.exp(-dt * (drag ? 9 : 2.2))); if (!drag) boat += sail * dt; }
    const off = boat + run * (up ? 0.5 : 0.7), r = sunR(), rise = still ? 1 : smooth(turn * 1.25 - 0.1), lean = mouse && !up ? (mouse.x / W - 0.5) : 0, open = []; leanX += (lean - leanX) * (still ? 1 : 1 - Math.exp(-dt * 1.6));
    (RINGS ? wheel : disc)(hills.sun, W * (up ? 0.66 : 0.70) + leanX * W * 0.03, mix(top + field * 0.75, top + field * (up ? 0.17 : 0.185), rise) + sink * field * 0.9, r, dt, open);
    for (const l of hills.L) {
      const o = off * l.far, n = l.n, drop = sink * field * (0.55 + 0.65 * (1 - l.kk)) * 1.2, by = top + l.base * field + drop;
      // a thin line of paper lies along every ridge, like mist, and keeps it apart from the one behind
      if (l.k) for (let i = 0; i < n; i++) {
        const x = mod(i * l.w - o + l.w, hills.Len) - l.w; if (x > W + l.w) continue; const k = turn < 1 ? smooth(turn * 1.9 - 0.9 * clamp((1 - l.kk) * 0.15 + l.kk * 0.55 + 0.4 * x / W, 0, 1)) : 1; if (k < 1 && l.q[i].from) continue;
        const a = by - (by - top - l.tops[i] * field - drop) * k - 4, b = by - (by - top - l.tops[i + 1] * field - drop) * k - 4, y = Math.min(a, b); plain(A, x - 1, y, l.w + 1, by - y, PAPER, false, a - y, b - y);
      }
      for (let i = 0; i < n; i++) {
        const q = l.q[i], x = mod(i * l.w - o + l.w, hills.Len) - l.w; if (x > W + l.w) { spring(q, 0, dt); continue; }
        const a = top + l.tops[i] * field + drop, b = top + l.tops[i + 1] * field + drop, y = Math.min(a, b), h = by - y;
        spring(q, pick === q ? 1 : 0, dt); spots.push([q, x, y, l.w, h, a - y, b - y]);
        place(A, q, x, y, l.w - 1, h, a - y, b - y, 0, clamp((1 - l.kk) * 0.15 + l.kk * 0.55 + 0.4 * x / W, 0, 1), true);
        if (q.o > 0) open.push([q, x, y, l.w - 1, h, a - y, b - y, 0, cover(q, l.w - 1, h)]);
      }
    }
    unfold(open, field, PAPER);
  }

  function drawDay(dt) {
    const Q = day.q, Hc = H - top - foot;
    if (up) { fTo = clamp(Math.round(sc * (N - 1)), 0, N - 1); }
    else if (mouse && !still) { if (mouse.y > top && mouse.y < H - foot * 0.9) { fTo = clamp(Math.floor(mouse.x / W * N), 0, N - 1); idle = 0; } }
    if (!up && !still && idle > 4 && (nextHour -= dt) < 0) { nextHour = 3.4; fTo = (fTo + 11) % N; }
    const o = up ? 7 : idle > 1 ? 2.4 : 8, e = Math.exp(-o * dt), a = f - fTo, b = vf + o * a; if (still) { f = fTo; vf = 0; } else { f = fTo + (a + b * dt) * e; vf = (vf - o * b * dt) * e; }
    // how far the chosen one is open: it closes while the day is being leafed through, and opens where it rests
    const rest = 1 / (1 + (Math.abs(vf) / 7) ** 2), L = up ? Hc : W, across = up ? W : Math.min(Hc * 0.80, L * 0.44 / 1.5), full = q => up ? Math.min(W / q.ar, Hc * 0.62) : Math.min(across * q.ar, L * 0.5), m = [], skirt = up ? 30 : 54;
    let used = 0; for (let i = 0; i < N; i++) { const d = Math.abs(i - f), k = smooth(1 - d), v = k * rest * full(Q[i]) + skirt * Math.exp(-d * d / 5) * (1.6 - 0.6 * rest); m.push(v); used += v; }
    const base = Math.max(0.4, (L - used) / N), y0 = up ? top : top + (Hc - across) * 0.62, late = i => Math.abs(i / N - 0.5) * 1.6; let at = up ? top : 0;
    for (let i = 0; i < N; i++) {
      const q = Q[i], v = base + m[i], k = clamp(m[i] / full(q), 0, 1), big = k > 0.4 ? 2 : v > 26 ? 1 : 0;
      if (up) { const w = mix(W, Math.min(W, v * q.ar), smooth((k - 0.5) * 2)); place(A, q, (W - w) / 2, at, w, v, 0, 0, big, late(i)); spots.push([q, 0, at, W, v, 0, 0]); }
      else { const h = across; place(A, q, at, y0, v, h, 0, 0, big, late(i)); spots.push([q, at, y0, v, h, 0, 0]); if (i === Math.round(f)) q.at = [at, y0, v, h]; }
      at += v;
    }
    pick = Q[clamp(Math.round(f), 0, N - 1)];
    // the sun of that hour, on its way over the band
    const t = f / (N - 1), c = sky(t);
    if (!up) { const r = clamp(H * 0.017, 11, 19), x = mix(W * 0.06, W * 0.94, t), room2 = y0 - top, y = y0 - room2 * (0.18 + 0.62 * Math.sin(Math.PI * t)) - r * 0.4; plain(A, x - r, y - r, 2 * r, 2 * r, t > 0.8 || t < 0.03 ? [0.93, 0.91, 0.85] : SEAL, true); }
    if (!hour || Math.abs(c[0] - hour[0]) + Math.abs(c[1] - hour[1]) + Math.abs(c[2] - hour[2]) > 1.2) { hour = c; onHour(c, t); }
  }
  // the page's colour through the day: one plain colour at a time
  const SKY = [[0, [52, 64, 80]], [0.10, [140, 156, 170]], [0.24, [205, 214, 216]], [0.42, [235, 232, 225]], [0.58, [236, 222, 200]], [0.72, [214, 170, 132]], [0.82, [122, 78, 70]], [0.90, [38, 34, 48]], [1, [13, 15, 20]]];
  function sky(t) { for (let i = 1; i < SKY.length; i++) if (t <= SKY[i][0]) { const a = SKY[i - 1], b = SKY[i], k = (t - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => mix(v, b[1][j], k)); } return SKY[SKY.length - 1][1]; }

  function drawWall(dt) {
    const Hc = H - top - foot, { rows, H0, G } = wall, inside = mouse && mouse.y > top - 10 && mouse.y < H - foot + 10; let tx, ty;
    if (up) { tx = W / 2; ty = top + Hc * clamp(sc * 1.04 + 0.02 + 0.10 * (1 - sc), 0.04, 0.98); if (!drag) { slideV *= Math.exp(-dt * 2.4); slide += (slideV + (still || pick && idle < 5 ? 0 : 8)) * dt; } }
    else if (inside) { tx = mouse.x; ty = mouse.y; } else { const s = still ? 0 : clock; tx = W * (0.5 + 0.34 * Math.sin(s * 0.11 + 0.7)); ty = top + Hc * (0.5 + 0.36 * Math.sin(s * 0.17 + 5.6)); }
    const e = still ? 1 : 1 - Math.exp(-dt * (up ? 9 : inside ? 7 : 1.4)); lens.x += (tx - lens.x) * e; lens.y += (ty - lens.y) * e; lens.k += (1 - lens.k) * (still ? 1 : 1 - Math.exp(-dt * 2.2));
    const h0 = H0 / rows.length, big = Math.min(up ? W * 0.62 : Hc * 0.40, Hc * 0.4), amp = Math.max(0, big / h0 - 0.55) * lens.k, fy = clamp(lens.y - top, 1, Hc - 1);
    const lay = y0 => { let s = 0; const k = rows.map(r => { const d = (r.y + r.h / 2 - y0) / h0, g = Math.exp(-d * d / 0.62); s += g * r.h; return g; }), a = (Hc - amp * s) / H0; let y = 0, at = 0; const hs = k.map((g, i) => { const h = rows[i].h * (a + amp * g); if (y0 >= rows[i].y) at = y + h * clamp((y0 - rows[i].y) / rows[i].h, 0, 1); y += h; return h; }); return [hs, at]; };
    let lo = 0, hi = H0; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (lay(m)[1] < fy) lo = m; else hi = m; } const hs = lay((lo + hi) / 2)[0];
    let y = top; const fx = lens.x;
    rows.forEach((r, i) => {
      const h = hs[i], s = h / r.h, g = Math.min(G, h * 0.1), own = h * dpr > 230 ? 1 : 0;
      r.q.forEach((q, j) => {
        const x0 = mod(r.x[j] - slide + q.ar * r.h, W) - q.ar * r.h, w = q.ar * h - g; let first = true;
        for (const c of [0, -1, 1, -2, 2]) { const x = fx + (x0 + c * W - fx) * s; if (x > W || x + w < 0) continue; const args = [q, x + g / 2, y + g / 2, w, h - g, 0, 0, own]; if (first) place(A, ...args, clamp(i / rows.length * 0.6 + 0.4 * x / W, 0, 1)); else if (turn >= 1) put(A, ...args); first = false; spots.push([q, x, y, w + g, h, 0, 0]); }
        if (first) q.now = null;
      });
      y += h;
    });
    const q = under(up ? W / 2 : lens.x, clamp(lens.y, top + 1, H - foot - 1)); if (q && q !== pick) { if (cand !== q) { cand = q; dwell = 0; } else if ((dwell += dt) > (inside ? 0.05 : 0.35)) pick = q; }
  }

  // ---------- the page talks to it ----------
  function setLook(l) {
    P.forEach(q => { q.from = look !== l && sheet && turn >= 1 ? q.now : null; q.now = null; q.at = null; q.o = q.ov = 0; }); look = l; leaving = null; fs = fTarget = Math.round(fs); fv = fRot = fRotV = 0; fHue = -1; sail = 0; boat = l === 'hills' && !up ? -0.86 * W : 0; pick = cand = drag = null; told = undefined; hour = null; turn = sheet ? 0 : turn; idle = 9; lens.k = 0; nextHour = 2.5; vf = 0; size();
  }
  function over(x, y) { mouse = { x, y }; idle = 0; const q = under(x, y); if (paints() && !drag) { if (look === 'sea') stir(x, y); if (q !== cand) { cand = q; dwell = 0; } const a = pick && pick.at; return !!q || !!(a && x > a[0] && x < a[0] + a[2] && y > a[1] && y < a[1] + a[3]); } return !!q; }
  function out() { mouse = lastM = null; cand = null; idle = 0; if (paints() && !up) pick = null; }
  // a click, or a tap: touch chooses first and enters second. Gives back the album to open.
  function tap(x, y, touch) {
    idle = 0; const q = under(x, y), a = pick && pick.at, on = look !== 'all' && a && pick.o !== undefined && x > a[0] && x < a[0] + a[2] && y > a[1] && y < a[1] + a[3];
    if (leaving) return null;
    if (paints()) {
      if (pick && on) return pick.d.p; if (!touch && q) return (pick = q).d.p; pick = q; if (q) { q.at = null; return null; }
      if (look === 'fan') goFan(1); else if (look === 'sea') { stir(x, y, 1); if (up) moon.to = x; } return null;
    }
    if (!q) return null; if (!touch) return q.d.p; if (q === pick) return q.d.p;
    if (look === 'all') { const s = spots.find(z => z[0] === q && x >= z[1] && x < z[1] + z[3]); if (s) { slideV = (s[1] + s[3] / 2 - W / 2) * 2.4 / Math.max(1, s[4] / (wall.H0 / wall.R)); } return { to: (s ? s[2] + s[4] / 2 - top : 0) / (H - top - foot) }; }
    return { to: q.di / (N - 1) };
  }
  function grab(x) { if (look === 'day' || (look === 'all' && !up)) return false; drag = { x, t: performance.now(), v: 0 }; drag.s = fs; drag.r = fRot; if (paints()) pick = cand = null; return true; }
  function pull(x) { if (!drag) return; const t = performance.now(), d = x - drag.x, v = -d / Math.max(0.008, (t - drag.t) / 1000); drag.v = mix(drag.v, v, 0.35); drag.x = x; drag.t = t; idle = 0; if (look === 'hills' || look === 'sea') { boat -= d * 1.15; if (look === 'sea') stir(x, H - foot - 60); } else if (look === 'fan') turnFan(d); else slide -= d / Math.max(1, wall ? 3.4 : 1); }
  function release() { if (!drag) return; const v = performance.now() - drag.t < 90 ? drag.v : 0; drag = null; if (look === 'hills' || look === 'sea') sail = clamp(v, -1800, 1800); else if (look === 'fan') dropFan(v); else slideV = clamp(v / 3.4, -500, 500); }
  function step(k) { idle = 0; if (look === 'day' && !up) { mouse = null; idle = 0.5; fTo = clamp(fTo + k, 0, N - 1); } else if (look === 'hills' || look === 'sea') sail += k * 900; else if (look === 'fan') goFan(k); else { slideV += k * 160; } }

  // sc: how far the page has gone through the landing (0…1); px: the same in pixels
  function draw(dt, t, p, px, calm) {
    if (!ok || gl.isContextLost()) return; clock += dt; still = calm; sc = p; run = px; idle += dt;
    if (sheet && turn < 1) turn = still ? 1 : Math.min(1, turn + dt / (P[0].from ? 1.5 : 2.4));
    A.length = B.length = spots.length = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (!sheet) return;
    if (paints()) { if (cand !== pick && !up && !drag) { if ((dwell += dt) > (pick ? 0.09 : 0.05) && (cand || dwell > 0.2)) pick = cand; } if (leaving) pick = leaving.q; if (look === 'hills') drawHills(dt); else if (look === 'sea') drawSea(dt); else drawFan(dt); if (mouse && !drag && !up) { const q = under(mouse.x, mouse.y); if (q !== cand) { cand = q; dwell = 0; } } }
    else if (look === 'day') drawDay(dt); else drawWall(dt);
    if (leaving) leave(dt);
    const now = look === 'day' && Math.abs(vf) > 5 ? told : pick || (look === 'fan' && fans.length ? fans[mod(Math.round(fs), fans.length)] : null); if (now !== told) { told = now; onPick(now ? now.d : null); }
    const all = (look === 'all' ? A.filter(x => !x[15]).concat(A.filter(x => x[15])) : A).concat(B), D = new Float32Array(all.length * 15); all.forEach((x, i) => { for (let j = 0; j < 15; j++) D[i * 15 + j] = x[j]; });
    gl.useProgram(prog); gl.uniform2f(U.res, W, H); gl.uniform1i(U.S, 0); gl.activeTexture(gl.TEXTURE0); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW);
    for (let i = 0; i < all.length;) {   // neighbours with the same picture go in one call
      let j = i + 1; const T = all[i][15]; while (j < all.length && all[j][15] === T) j++;
      for (const [n, z, at] of [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 3, 48]]) gl.vertexAttribPointer(n, z, gl.FLOAT, false, 60, i * 60 + at);
      gl.bindTexture(gl.TEXTURE_2D, T || sheet); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, j - i); i = j;
    }
  }
  return { supported, setup, setLook, size, draw, over, out, tap, grab, pull, release, step, progress: () => sheet ? 1 : 0.3, upright: () => up, count: () => look === 'sea' && sea ? sea.n : N, enter, goTo: id => { const i = fans.findIndex(x => x.d.p.id === id); if (i >= 0) { let d = mod(i - Math.round(fTarget), fans.length); if (d > fans.length / 2) d -= fans.length; if (d) goFan(d); } }, start: () => { if (sheet) { turn = 0; P.forEach(q => { q.from = null; }); } },
    info: () => ({ look, fs, fRot, moon: moon.x, sun: hills && hills.sun.map(x => x.q.d.p.slug), up, turn, pick: pick && pick.d.p.slug + '/' + pick.d.ph.id, f, boat, slide, drawn: A.length + B.length, tex: tex.size }) };
})();
