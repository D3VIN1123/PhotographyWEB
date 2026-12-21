/* ============================================================
   Home landing — 胶片集 "Film" (the owner's name for it) (Dec 2026, from the owner's sketch) · WebGL2
   Single strips of black film hang in a dark hall at different distances, each carrying the photographs as frames
   with orange edge print (frame number ▸ letter, album name, coordinates). The strips are rigid straight bands in 3D
   (owner: no floppy strips); the nearest one always faces the screen square-on. Behind them drifts an aurora like the
   one behind the albums: soft coloured clouds in the albums' colours, in random order, wandering at random.
   Scrolling pushes the film (motion blur, the camera leaning in a little); it settles back quickly by itself.
   Only the three nearest strips can be chosen (hover / tap → album card); the others are a backdrop. Their frames
   come from one pre-rendered image (content.json "film", made by the backstage whenever the albums change), so the
   backdrop costs one download instead of dozens. A frame whose photograph has not arrived yet is unexposed film and
   develops in when it lands. Photographs are never tinted or faded in space.
   Used by home-gallery.js (window.FilmHall), which keeps the dust motes, the chrome, the album card and the switch.
   Earlier versions: .backups/film-2d/ (flat 2D, floppy 3D, 3D with the lantern).
   ============================================================ */
window.FilmHall = (() => {
  'use strict';
  const INK = '255,142,48';   // the orange of the edge print
  // The composition, after the owner's drawing, in fractions of an upright screen ([x, y]); a wide screen uses it
  // turned on its diagonal (x ↔ y). Single strips only (owner): depth comes from distance. d = nearness (1 ≈ the
  // focal plane; near ones grow extra wide, "bigger, bold"); tilt = how much one end leans away; dir = running direction.
  const STRIPS = [
    { a: [0.86, 0.0], b: [-0.14, 0.68], d: 1.15, dir: 1, sp: 1.0, tilt: 0 },       // the long diagonal, nearest: square to the screen (owner)
    { a: [0.0, 0.09], b: [1.0, 0.25], d: 0.9, dir: 1, sp: 1.1, tilt: -0.18 },      // across the top
    { a: [0.0, 0.5], b: [0.45, 0.98], d: 0.95, dir: -1, sp: 1.0, tilt: 0.28 },     // the steep one, bottom left
    { a: [0.95, 0.62], b: [0.58, 0.97], d: 0.72, dir: 1, sp: 0.9, tilt: -0.12 },   // bottom right
    { a: [1.0, 0.2], b: [0.15, 0.95], d: 0.5, dir: -1, sp: 1.0, tilt: 0.1 },       // far, behind the diagonal
    { a: [0.0, 0.33], b: [1.0, 0.4], d: 0.4, dir: -1, sp: 1.0, tilt: 0 },          // far, a thin line across the middle
    { a: [0.76, 0.0], b: [1.0, 0.46], d: 0.55, dir: 1, sp: 1.0, tilt: -0.1 },      // far, top right
    { a: [0.0, 0.88], b: [1.0, 0.79], d: 1.05, dir: 1, sp: 0.85, tilt: 0.16 },     // near, low across the bottom
  ];
  const NEAR = 3;                     // how many of the nearest strips can be chosen; the rest is backdrop
  const BASE = 26;                    // drift, screen px per second at the focal plane
  const SETTLE = 4;                   // how fast a push dies away (1/s): higher = shorter run-on after scrolling
  const FOV = 50 * Math.PI / 180;     // vertical field of view
  const ZL = 60;                      // depth of the hall, in focal lengths
  let cv, gl, api, poolFn, W = 0, H = 0, dpr = 1, wide = false, F = 1, M = 1, maxTex = 4096;
  let strips = [], boost = 0, hover = null, ok = false, P = {}, quad = null;
  let cam = [0, 0, 0], dolly = 0, VP = null, speedK = 0, tNow = 0, built = '', pre = null, open = 0;
  const imgs = new Map();   // src → { img, ok, waits: [[strip, frame]] }
  let queue = [], active = 0, firstWant = 0, firstGot = 0;

  // ---------- small matrix kit ----------
  function persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function mul(a, b) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---------- shaders ----------
  const VS_STRIP = `#version 300 es
  precision highp float;
  in vec2 aP;
  uniform mat4 uVP; uniform vec3 uA, uD, uN;
  uniform float uL, uW, uOff, uLt;
  out float vU; out float vV;
  void main() {
    float l = aP.x * uL;
    vec3 p = uA + uD * l + uN * (aP.y * uW * 0.5);
    vU = l / uLt + uOff; vV = aP.y * 0.5 + 0.5;
    gl_Position = uVP * vec4(p, 1.0);
  }`;
  const FS_STRIP = `#version 300 es
  precision highp float;
  in float vU; in float vV;
  uniform sampler2D uTex; uniform float uBlur; uniform int uNF;
  uniform vec2 uFr[16]; uniform float uDev[16];
  out vec4 o;
  void main() {
    vec2 gx = dFdx(vec2(vU, vV)), gy = dFdy(vec2(vU, vV));
    vec4 c;
    if (uBlur > 0.0004) { c = vec4(0.0); for (int i = 0; i < 9; i++) c += textureGrad(uTex, vec2(fract(vU + uBlur * (float(i) / 8.0 - 0.5)), vV), gx, gy); c /= 9.0; }
    else c = textureGrad(uTex, vec2(fract(vU), vV), gx, gy);
    if (c.a < 0.03) discard;
    float fu = fract(vU);
    vec3 col = c.rgb / c.a;
    if (vV > 0.22 && vV < 0.78) for (int i = 0; i < 16; i++) {
      if (i >= uNF) break;
      if (fu >= uFr[i].x && fu <= uFr[i].y) { col = mix(vec3(0.105, 0.072, 0.042), col, uDev[i]); break; }   // unexposed → developed, in time only
    }
    o = vec4(col * c.a, c.a);
  }`;
  const VS_QUAD = `#version 300 es
  in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
  // the aurora: soft clouds of colour, each a slowly breathing rounded shape, laid over one another like the
  // blurred blobs behind the albums (.rm-aura)
  const FS_AURA = `#version 300 es
  precision highp float;
  uniform vec4 uB[4]; uniform float uRot[4]; uniform vec3 uC[4]; uniform float uK, uT, uLight, uFade;
  out vec4 o;
  void main() {
    vec2 p = gl_FragCoord.xy; vec3 col = vec3(0.0); float ws = 0.0;
    float gr = (fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;   // half a step of grain, so slow gradients never show bands
    for (int i = 0; i < 4; i++) {
      vec2 d = p - uB[i].xy; float cs = cos(uRot[i]), sn = sin(uRot[i]);
      d = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / uB[i].zw;
      float an = atan(d.y, d.x), fi = float(i);
      float r = length(d) * (1.0 + 0.11 * sin(an * 2.0 + uT * 0.19 + fi * 1.7) + 0.06 * sin(an * 3.0 - uT * 0.13 + fi * 2.3));
      float w = exp(-r * r * 2.4);
      col += uC[i] * w; ws += w;          // on dark: light adds where clouds overlap, clear, never muddy
    }
    if (uLight > 0.5) {                   // on white paper: a clear wash of the family's colour, like ink in water
      float a = 1.0 - exp(-ws * 0.6);
      o = vec4(col / max(ws, 1e-4) * a, a) * uFade + gr; return;
    }
    col = 1.0 - exp(-col * uK);          // a soft shoulder, so overlaps glow instead of clipping
    o = vec4(col, max(col.r, max(col.g, col.b))) * uFade + gr;   // premultiplied over the ink hall
  }`;

  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, srcs] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, srcs); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
  }

  // ---------- the aurora: one colour family at a time (an album's 星云: main colour + its two neighbouring hues),
  // the whole sky changing to the next family together; families in random order; clouds wandering at random ----------
  let blobs = [], deck = [], families = [['#3a5fa8', '#3a4f9c', '#4f86c0']], fam = null, famNext = 0, onLight = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = x => x * x * (3 - 2 * x), mixRGB = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function hexRGB(c) {
    const t = document.createElement('canvas').getContext('2d'); t.fillStyle = '#000'; t.fillStyle = c;
    const m = /^#([0-9a-f]{6})$/i.exec(t.fillStyle); if (!m) return [0.3, 0.3, 0.5];
    const n = parseInt(m[1], 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function nextFamily() {
    if (!deck.length) {
      deck = families.map((f, i) => i);
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      if (deck.length > 1 && deck[deck.length - 1] === fam) deck.unshift(deck.pop());   // never the same family twice in a row
    }
    return deck.pop();
  }
  function setFamily(k, t, now) {
    fam = k; const f = families[k].map(hexRGB), cols = [f[0], f[1], f[2], f[0]];
    blobs.forEach((b, i) => { b.c0 = now ? cols[i] : mixRGB(b.c0, b.c1, ease(b.ct)); b.c1 = cols[i]; b.ct = now ? 1 : 0; });
    famNext = t + rnd(15000, 22000);
  }
  function colours(list) {   // [[main, neighbour, neighbour], …] per album, from home-gallery.js (their 星云 colours)
    const l = (list || []).filter(x => x && x.length >= 3); if (!l.length) return;
    families = l; deck = [];
    if (blobs.length) setFamily(nextFamily(), performance.now(), false);
  }
  function light(on) { onLight = !!on; }   // the hall on white paper (owner's switch): the aurora tints instead of glowing
  function blobAim(b, t) {
    b.tx = rnd(0.1, 0.9); b.ty = rnd(0.12, 0.88); b.trx = rnd(0.17, 0.32); b.try = rnd(0.2, 0.36); b.trot = b.rot + rnd(-1.2, 1.2);
    b.next = t + rnd(8000, 16000);
  }
  function blobsInit(t) {
    blobs = Array.from({ length: 4 }, () => {
      const b = { x: rnd(0.15, 0.85), y: rnd(0.15, 0.85), rx: rnd(0.2, 0.3), ry: rnd(0.22, 0.34), rot: rnd(0, 6.28), c0: [0, 0, 0], c1: [0, 0, 0], ct: 1 };
      blobAim(b, t); b.next = t + rnd(2000, 12000); return b;
    });
    deck = []; setFamily(nextFamily(), t, true);
  }
  function blobsStep(dt, t, still) {
    const k = still ? 0 : 1 - Math.exp(-dt / 6);
    if (!still && t > famNext && families.length > 1) setFamily(nextFamily(), t, false);
    for (const b of blobs) {
      if (!still && t > b.next) blobAim(b, t);
      b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k; b.rx += (b.trx - b.rx) * k; b.ry += (b.try - b.ry) * k; b.rot += (b.trot - b.rot) * k;
      b.ct = Math.min(1, b.ct + dt / 6);   // the change of family takes about six seconds
    }
  }
  function aura(t) {
    const u = P.aura.u; gl.useProgram(P.aura.p);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const B = new Float32Array(16), R = new Float32Array(4), C = new Float32Array(12), w = cv.width, h = cv.height;
    blobs.forEach((b, i) => {
      B.set([b.x * w, (1 - b.y) * h, b.rx * w, b.ry * h], i * 4); R[i] = b.rot;
      C.set(mixRGB(b.c0, b.c1, ease(b.ct)), i * 3);
    });
    gl.uniform4fv(u.uB, B); gl.uniform1fv(u.uRot, R); gl.uniform3fv(u.uC, C);
    gl.uniform1f(u.uK, 0.62); gl.uniform1f(u.uLight, onLight ? 1 : 0); gl.uniform1f(u.uT, t / 1000); gl.uniform1f(u.uFade, 1 - ease(Math.min(1, Math.max(0, (open - 0.35) / 0.65))));
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- start ----------
  function supported() {
    try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
  }
  // the backdrop's pre-rendered frames (content.json "film", written by the backstage): one image, one cell per photo
  function prerender() {
    const F = api.content && api.content.film;
    if (!F || !F.src || !Array.isArray(F.items) || !Array.isArray(F.cell)) return null;
    const by = new Map(api.projects.map((p, pi) => [p.id, { p, pi }])), list = [];
    F.items.forEach((k, cell) => {
      const [pid, phid] = String(k).split('/'), e = by.get(pid); if (!e) return;
      const vis = (e.p.photos || []).filter(x => api.kindOf(x) === 'image' && x.src), j = vis.findIndex(x => x.id === phid);
      if (j >= 0) list.push({ p: e.p, pi: e.pi, ph: vis[j], n: j + 1, cell });
    });
    return list.length >= 8 ? { src: F.src, cw: +F.cell[0], ch: +F.cell[1], list } : null;
  }
  function setup(canvas, a, pool) {
    cv = canvas; api = a; poolFn = pool;
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
    if (!gl) return false;
    try { P.strip = prog(VS_STRIP, FS_STRIP); P.aura = prog(VS_QUAD, FS_AURA); }
    catch (e) { console.warn('film hall:', e); return false; }
    maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; });
    blobsInit(performance.now());
    // near strips: their own photographs (thumbnails); far strips: cells of the pre-rendered image, if there is one
    pre = prerender();
    const list = (poolFn ? poolFn(pre ? 40 : 56) : []).filter(Boolean);
    const rank = STRIPS.map((G, i) => i).sort((x, y) => STRIPS[y].d - STRIPS[x].d);
    let fi = 0;
    strips = STRIPS.map((G, si) => {
      const near = rank.indexOf(si) < NEAR, cells = !near && !!pre, src = cells ? pre.list : list, own = [];
      for (let k = 0; k < 12; k++) own.push(src[((cells ? fi : si) * 7 + k * 5) % Math.max(1, src.length)]);
      if (cells) fi++;
      return { G, si, near, cells, items: own, off: Math.random(), vel: 0, slow: 1, frames: [], tex: null, can: null, vao: null, n: 0 };
    });
    strips.forEach(mesh);
    built = ''; size();
    // load the near strips first; the loading screen waits for those (and for the backdrop image)
    firstWant = 0; firstGot = 0; queue = []; active = 0;
    imgs.forEach(e => { e.waits = []; if (!e.done) e.queued = false; });   // a new visit to the home page: new canvas, new strips
    [...strips].sort((x, y) => y.G.d - x.G.d).forEach(s => s.frames.forEach(f => {
      if (!f.it) return;
      const first = s.near || s.cells;
      if (first) firstWant++;
      want(s, f, first);
    }));
    pump();
    ok = true; return true;
  }
  function mesh(s) {
    const a = new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]);   // rigid: one straight band
    s.vao = gl.createVertexArray(); gl.bindVertexArray(s.vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); s.n = 4;
  }

  // ---------- size: geometry in the world, and the tapes ----------
  function size() {
    if (!gl) return;
    dpr = Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
    W = innerWidth; H = innerHeight; wide = W > H; M = Math.min(W, H);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    F = (H / 2) / Math.tan(FOV / 2);
    const Wb = M * (W <= 760 ? 0.19 : 0.13);
    const S = p => wide ? [p[1] * W, p[0] * H] : [p[0] * W, p[1] * H];
    const back = (X, Y, z) => [(X - W / 2) * z / F, -(Y - H / 2) * z / F, -z];
    strips.forEach(s => {
      const G = s.G, wpx = Wb * (G.d < 0.8 ? G.d : G.d * (1 + (G.d - 0.8) * 3));
      const A = S(G.a), B = S(G.b), mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], z = F / G.d;
      const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy);
      s.D = norm([dx / l, -dy / l, G.tilt]); s.N = norm(cross(s.D, [0, 0, 1]));
      s.L = 10 * Math.hypot(W, H) * z / F; s.A = sub(back(mid[0], mid[1], z), scl(s.D, s.L / 2));
      s.Ww = wpx * z / F; s.z = z; s.wpx = wpx;
      // parting (see part): sideways, away from the middle of the screen, far enough to be out of sight
      const m = add(s.A, scl(s.D, s.L / 2)); s.out = m[0] * s.N[0] + m[1] * s.N[1] < 0 ? -1 : 1;
      s.away = Math.hypot(W, H) * 0.72 * z / F + s.Ww * 1.5; s.P = s.A;
    });
    const key = strips.map(s => Math.round(texH(s) / 24)).join(',');
    if (key !== built) { built = key; strips.forEach(tape); }
    else strips.forEach(s => { s.uLt = s.Ww * s.Lt / s.h; });
  }
  // texture height of a strip's tape: about its size on screen, but the whole loop must fit in one texture
  function texH(s) {
    const ratio = s.items.length * 1.06 + 1;
    return Math.max(96, Math.min(448, Math.round(s.wpx * dpr), Math.floor(maxTex / ratio)));
  }

  // ---------- one loop of film, painted once (in texels), then uploaded ----------
  function tape(s) {
    const h = texH(s), A = Math.round(h * 0.56), pitch = Math.round(h * 0.16), gap0 = Math.round(h * 0.09);
    const lens = s.items.map(it => {
      if (s.cells) return Math.round(A * pre.cw / pre.ch);
      const ph = it && it.ph, ar = ph && ph.w && ph.h ? ph.w / ph.h : 1.5;
      return Math.round(A * Math.min(1.8, Math.max(1.25, ar >= 1 ? ar : 1 / ar)));
    });
    const sum = lens.reduce((x, y) => x + y, 0), n = lens.length;
    // a whole number of sprocket holes, and the extra shared out evenly between the frames: the loop has no seam
    const Lt = Math.ceil((sum + gap0 * n) / pitch) * pitch, gap = (Lt - sum) / n;
    let x = gap / 2; s.frames = [];
    lens.forEach((len, k) => {
      const it = s.items[k];
      s.frames.push({ x0: x, x1: x + len, it, k, rot: !s.cells && !!(it && it.ph.w && it.ph.w < it.ph.h), dev: 0, t0: -1 }); x += len + gap;
    });
    s.h = h; s.Lt = Lt; s.uLt = s.Ww * Lt / h;   // world length of one loop
    const c = s.can || (s.can = document.createElement('canvas')); c.width = Lt; c.height = h;
    const t = c.getContext('2d');
    t.fillStyle = '#060606'; t.fillRect(0, 0, Lt, h);
    t.globalCompositeOperation = 'destination-out';
    const hl = Math.round(h * 0.085), hh = Math.round(h * 0.065), rr = h * 0.016;
    for (let hx = Math.round((pitch - hl) / 2); hx < Lt; hx += pitch) {
      for (const hy of [Math.round(h * 0.115), Math.round(h * 0.82)]) { t.beginPath(); rrect(t, hx, hy, hl, hh, rr); t.fill(); }
    }
    t.globalCompositeOperation = 'source-over';
    s.frames.forEach(f => {
      // unexposed until its photograph arrives: dark amber, with the edge print already there
      t.fillStyle = 'rgb(27,18,11)'; t.fillRect(Math.floor(f.x0), Math.round(h * 0.22), Math.ceil(f.x1 - f.x0), A);
      print(t, s, f);
    });
    if (!s.tex) s.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D); s.mipDirty = false;
    // photographs already here go straight in, without developing again
    s.frames.forEach(f => { const e = f.it && imgs.get(srcOf(s, f)); if (e && e.ok) { paint(s, f, e.img); f.dev = 1; } });
  }
  function rrect(t, x, y, w, h, r) {
    t.moveTo(x + r, y); t.arcTo(x + w, y, x + w, y + h, r); t.arcTo(x + w, y + h, x, y + h, r); t.arcTo(x, y + h, x, y, r); t.arcTo(x, y, x + w, y, r); t.closePath();
  }
  let monoFont = '';
  function print(t, s, f) {
    if (!f.it) return;
    if (!monoFont) monoFont = (getComputedStyle(document.documentElement).getPropertyValue('--mono') || '').trim() || 'ui-monospace, monospace';
    const { placeOf } = api, h = s.h, p = f.it.p, pl = placeOf(p), n = f.it.n, fs = Math.max(6, h * 0.05), Fw = f.x1 - f.x0;
    t.fillStyle = `rgba(${INK},.92)`; t.font = `${fs}px ${monoFont}`; t.textBaseline = 'middle';
    if ('letterSpacing' in t) t.letterSpacing = (fs * 0.16).toFixed(1) + 'px';
    // only what fits is printed, never cut short: the longest of the choices that has room, else nothing
    const put = (list, x, y, max, right) => {
      const str = list.find(q => q && t.measureText(q).width <= max); if (!str) return 0;
      t.textAlign = right ? 'right' : 'left'; t.fillText(str, x, y); return t.measureText(str).width;
    };
    const top = h * 0.055, bot = h * 0.945, name = (pl.en || p.title || '').toUpperCase(), co = String(pl.coords || '').split('·').map(q => q.trim());
    const lw = put([`${n} ▸ ${n}A`], f.x0, top, Fw);
    put([name, name.split('·')[0].trim(), String(p.title || '').toUpperCase()], f.x1, top, Fw - lw - fs * 1.6, true);
    const bw = put(['DWT 400'], f.x0, bot, Fw);
    put([co.join('  '), co[0]], f.x1, bot, Fw - bw - fs * 1.6, true);
  }

  // ---------- photographs: a small queue, the backdrop image and the near strips first ----------
  const srcOf = (s, f) => s.cells ? pre.src : (f.it.ph.thumb || f.it.ph.mid || f.it.ph.src);
  function want(s, f, first) {
    const k = srcOf(s, f); let e = imgs.get(k);
    if (!e) { e = { img: null, ok: false, waits: [], first: false, queued: false, done: false }; imgs.set(k, e); }
    e.waits.push([s, f]); if (first) e.first = true;
    if (e.done) { if (e.ok) { paint(s, f, e.img); f.t0 = tNow; } if (first) firstGot++; return; }
    if (!e.queued) { e.queued = true; if (s.cells) queue.unshift(k); else queue.push(k); }
  }
  function pump() {
    while (active < 6 && queue.length) {
      const k = queue.shift(), e = imgs.get(k), im = new Image(); active++;
      im.decoding = 'async'; if ('fetchPriority' in im) im.fetchPriority = e.first ? 'high' : 'low';
      const done = good => {
        active = Math.max(0, active - 1); e.img = im; e.ok = good; e.done = true;
        if (good) e.waits.forEach(([s, f]) => { paint(s, f, im); f.t0 = tNow; });
        firstGot += e.waits.filter(([s]) => s.near || s.cells).length;
        pump();
      };
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => done(true));
      im.onerror = () => done(false);
      im.src = k;
    }
  }
  // a photograph into its frame, cropped to fill like everywhere else on the site; upright shots lie sideways, as on
  // film. Backdrop frames copy their cell of the pre-rendered image (already cropped and turned).
  function paint(s, f, img) {
    if (!s.can || !gl || f.k >= s.frames.length || s.frames[f.k] !== f) return;   // a stale frame from before a resize
    const t = s.can.getContext('2d'), h = s.h, A = Math.round(h * 0.56), y0 = Math.round(h * 0.22), Fw = f.x1 - f.x0;
    t.save(); t.beginPath(); t.rect(f.x0, y0, Fw, A); t.clip();
    t.imageSmoothingQuality = 'high';
    if (s.cells) t.drawImage(img, f.it.cell * pre.cw, 0, pre.cw, pre.ch, f.x0, y0, Fw, A);
    else {
      const fo = f.it.ph.focus || [50, 50];
      t.translate(f.x0 + Fw / 2, y0 + A / 2);
      let bw = Fw, bh = A; if (f.rot) { t.rotate(-Math.PI / 2); bw = A; bh = Fw; }
      const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(bw / iw, bh / ih), sw = bw / k, sh = bh / k;
      t.drawImage(img, (iw - sw) * fo[0] / 100, (ih - sh) * fo[1] / 100, sw, sh, -bw / 2, -bh / 2, bw, bh);
    }
    t.restore();
    // upload just that frame
    const x0 = Math.max(0, Math.floor(f.x0)), w = Math.min(s.Lt - x0, Math.ceil(f.x1 - f.x0) + 2);
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, s.Lt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, A, gl.RGBA, gl.UNSIGNED_BYTE, s.can);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    s.mipDirty = true;
  }
  function progress() { return firstWant ? Math.min(1, firstGot / firstWant) : 1; }

  // ---------- the way out: near the end of the section the strips part like a curtain, near ones first, and leave
  // the aurora, then an empty hall, for the albums (0 = closed, 1 = gone; driven by scroll, so it runs both ways) ----------
  function part(q) { open = Math.min(1, Math.max(0, q)); }
  function partStrips() {
    const rank = [...strips].sort((x, y) => y.G.d - x.G.d), n = rank.length;
    rank.forEach((s, i) => {
      const k = Math.min(1, Math.max(0, open * 1.5 - i / n * 0.5)), e = k * k * (3 - 2 * k) * k;   // leaves slowly, then runs
      s.P = e ? add(s.A, scl(s.N, s.out * s.away * e)) : s.A; s.gone = k >= 1;
    });
  }

  // ---------- every frame ----------
  function draw(dt, t, push, mx, my, still) {
    if (!ok || !W) return 0;
    tNow = t;
    // the push from scrolling, dying away quickly by itself
    boost += push; boost = Math.max(-4000, Math.min(4000, boost)) * Math.exp(-dt * SETTLE);
    speedK += (Math.min(1, Math.abs(boost) / 1600) - speedK) * Math.min(1, dt * 6);
    blobsStep(dt, t, still);
    // the camera: a slow drift, the mouse, a lean into the hall while the film runs fast. It only moves, it never
    // turns, so the nearest strip stays square to the screen.
    dolly += ((still ? 0 : speedK * 0.12 * F) - dolly) * Math.min(1, dt * 4);
    const ex = still ? 0 : Math.sin(t / 9000) * 0.025 * F + mx * 0.07 * F, ey = still ? 0 : Math.cos(t / 11000) * 0.018 * F - my * 0.05 * F;
    cam = [ex, ey, -dolly];
    const proj = persp(FOV, W / H, F * 0.05, F * (ZL + 20));
    const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cam[0], -cam[1], -cam[2], 1];
    VP = mul(proj, view);

    // the film runs
    let fastest = 0;
    partStrips();
    for (const s of strips) {
      const G = s.G, hov = hover && hover.s === s;
      s.slow += ((hov ? 0.06 : 1) - s.slow) * Math.min(1, dt * 3);
      const scr = G.dir * G.sp * G.d * ((still ? 0 : BASE) * s.slow + boost * (hov ? 0.25 : 1));   // screen px / s
      s.vel = scr * s.z / F;                                                                         // world / s
      s.off -= s.vel * dt / s.uLt;
      s.off -= Math.floor(s.off);   // keep it small, so the loop stays exact however long the page is open
      fastest = Math.max(fastest, Math.abs(scr));
      for (const f of s.frames) if (f.t0 >= 0 && f.dev < 1) f.dev = Math.min(1, (t - f.t0) / 900);
      if (s.mipDirty && (!s.mipT || t - s.mipT > 160)) { gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.generateMipmap(gl.TEXTURE_2D); s.mipDirty = false; s.mipT = t; }
    }
    const order = [...strips].sort((x, y) => dist(y) - dist(x));   // far to near

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    aura(t);
    if (open < 1) stripsPass(order, still);
    return fastest;
  }
  const dist = s => Math.hypot(...sub(add(s.P, scl(s.D, s.L / 2)), cam));
  function stripsPass(order, still) {
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = P.strip.u; gl.useProgram(P.strip.p);
    gl.uniformMatrix4fv(u.uVP, false, VP); 
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    for (const s of order) {
      if (!s.tex || s.gone) continue;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform3fv(u.uA, s.P); gl.uniform3fv(u.uD, s.D); gl.uniform3fv(u.uN, s.N);
      gl.uniform1f(u.uL, s.L); gl.uniform1f(u.uW, s.Ww); gl.uniform1f(u.uOff, s.off); gl.uniform1f(u.uLt, s.uLt);
      // motion blur: the film averaged over a 1/30 s shutter (in loop units)
      gl.uniform1f(u.uBlur, still ? 0 : Math.abs(s.vel) / 30 / s.uLt);
      gl.uniform1i(u.uNF, s.frames.length);
      const fr = s.fr || (s.fr = new Float32Array(32)), dv = s.dv || (s.dv = new Float32Array(16));
      s.frames.forEach((f, i) => { fr[i * 2] = f.x0 / s.Lt; fr[i * 2 + 1] = f.x1 / s.Lt; dv[i] = f.dev; });
      gl.uniform2fv(u.uFr, fr); gl.uniform1fv(u.uDev, dv);
      gl.bindVertexArray(s.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, s.n);
    }
    gl.bindVertexArray(null);
  }

  // which frame of the three nearest strips is under a point of the screen: plain geometry (a ray from the camera
  // against each strip's plane), cheap enough to run on every frame, so the choice follows the film when it moves
  // under a still pointer. Reading a pixel back from the GPU, as before, made it wait and stutter. Also returns the
  // frame's box on the screen, for the print that hangs beside it. The backdrop strips cannot be chosen (owner).
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function hit(X, Y) {
    if (!ok || !VP || open > 0.3) return null;
    const ray = [X - W / 2, -(Y - H / 2), -F]; let best = null, bt = Infinity;
    for (const s of strips) {
      if (!s.near || !s.P) continue;
      const n = cross(s.D, s.N), a = sub(s.P, cam), k = dot(ray, n); if (Math.abs(k) < 1e-6) continue;
      const t = dot(a, n) / k; if (t <= 0 || t >= bt) continue;
      const p = sub(scl(ray, t), a), v = dot(p, s.N) / (s.Ww / 2); if (Math.abs(v) > 1) continue;
      bt = t; best = { s, l: dot(p, s.D) };
    }
    if (!best) return null;
    const { s, l } = best, u = l / s.uLt + s.off, tx = (u - Math.floor(u)) * s.Lt, f = s.frames.find(fr => tx >= fr.x0 && tx <= fr.x1);
    if (!f || !f.it) return null;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const e of [f.x0, f.x1]) for (const v of [-0.6, 0.6]) {
      const q = sub(add(add(s.P, scl(s.D, l + (e - tx) / s.Lt * s.uLt)), scl(s.N, v * s.Ww / 2)), cam), z = Math.max(1, -q[2]);
      const x = W / 2 + q[0] * F / z, y = H / 2 - q[1] * F / z;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    }
    return { s, f, it: f.it, key: s.si + ':' + f.k, box };
  }
  function setHover(h) { hover = h; }
  function kick(v) { boost = v; }

  return { supported, setup, size, draw, hit, setHover, kick, progress, colours, light, part };
})();
