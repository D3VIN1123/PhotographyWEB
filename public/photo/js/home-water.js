/* ============================================================
   Home landing on water (Dec 29 2026, two versions for the owner to compare) — window.WaterHall, WebGL2, no libraries
     lake    镜湖: the album covers stand on a still, dark lake, each one whole and square to the screen, mirrored in the
             water. The pointer leaves a wake, a click drops a stone, a drag travels to the next photograph.
     ripple  涟漪: one cover fills the screen as if seen through water. A click lets a drop fall: its ring runs out, and
             inside the ring is the next place.
   One small wave simulation (two half-float textures) feeds both. The photographs themselves are never tinted, masked or
   faded: only their reflection moves (lake), or the water in front of them for as long as a ring passes (ripple).
   home-gallery.js owns the words, the switch and the page; this file draws and answers "what is under the pointer".
   ============================================================ */
window.WaterHall = (() => {
  'use strict';
  const EYE = 0.42, DIST = 2.6, SLOTS = 5, SIM = [384, 256];
  const LAKE = [-4.6, 4.6, -4.4, 1.9];      // the piece of lake that is simulated: x0 x1 z0 z1
  let gl, cv, api, items = [], look = 'lake', prog = {}, sim = [], simI = 0, quad, W = 0, H = 0, dpr = 1, ok = false;
  let pos = 0, vel = 0, goal = 0, drag = null, view = {}, drops = [], acc = 0, last = null, idle = 0, nextDrip = 2, aniso = null, onChange = null, shown = -1;
  let from = 0, to = 0, ring = null, tone = [0.3, 0.32, 0.36], scroll = 0;
  const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function supported() {
    if (supported.r != null) return supported.r;
    try {
      const g = document.createElement('canvas').getContext('webgl2');
      supported.r = !!(g && (g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')));
      const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    } catch (e) { supported.r = false; }
    return supported.r;
  }

  const VS = `#version 300 es
  in vec2 p; out vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  // the wave equation: r = height, g = height one step ago
  const FS_SIM = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D S; uniform vec2 px, size; uniform vec4 D[8]; uniform vec2 E[8]; uniform int n;
  void main() {
    vec2 c = texture(S, uv).rg;
    float a = texture(S, uv + vec2(px.x, 0.)).r + texture(S, uv - vec2(px.x, 0.)).r + texture(S, uv + vec2(0., px.y)).r + texture(S, uv - vec2(0., px.y)).r;
    float h = (2. * c.r - c.g + .24 * (a - 4. * c.r)) * .9925;
    for (int i = 0; i < n; i++) {                       // D: from.xy to.xy, E: radius, push
      vec2 q = uv * size, A = D[i].xy, B = D[i].zw, ab = B - A;
      float k = clamp(dot(q - A, ab) / max(dot(ab, ab), 1e-6), 0., 1.), d = length(q - A - ab * k) / E[i].x;
      h += E[i].y * (1. - d * d) * exp(-d * d);
    }
    vec2 e = min(uv, 1. - uv); h *= smoothstep(0., .04, min(e.x, e.y));   // waves leave, they don't bounce off the edge
    o = vec4(h, c.r, 0., 1.);
  }`;
  const FS_LAKE = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform sampler2D S, T0, T1, T2, T3, T4; uniform vec4 Q[5]; uniform vec4 R[5]; uniform vec4 lake; uniform vec2 px;
  uniform float asp, f, shift, T, pixel, calm, end; uniform vec3 bg, tone;
  const float EYE = ${EYE}, DIST = ${DIST};
  vec3 tex(int i, vec2 p, float l) {
    if (i == 0) return textureLod(T0, p, l).rgb; if (i == 1) return textureLod(T1, p, l).rgb; if (i == 2) return textureLod(T2, p, l).rgb;
    if (i == 3) return textureLod(T3, p, l).rgb; return textureLod(T4, p, l).rgb;
  }
  vec3 air(vec3 d) { float h = abs(d.y); return bg + tone * (.15 * exp(-h * 9.) + .035 * exp(-h * 2.2)); }
  // Q: centre x, centre z, half width, height · R: sin, cos, light, texture width
  vec3 trace(vec3 ro, vec3 rd, float cone, float far, float soft) {
    vec3 c = air(rd);
    for (int i = 0; i < 5; i++) {                       // handed over far to near
      vec4 q = Q[i], r = R[i]; if (r.z <= 0.) continue;
      vec3 n = vec3(r.x, 0., r.y), e = ro - vec3(q.x, 0., q.y); float dn = dot(rd, n); if (abs(dn) < 1e-4) continue;
      float t = -dot(e, n) / dn; if (t < 0.) continue;
      vec3 h = e + rd * t; float x = h.x * r.y - h.z * r.x, y = h.y - .012, w = (t + far) * cone;
      vec2 a = vec2(q.z - abs(x), min(y, q.w - y)) / w + .5; float k = clamp(a.x, 0., 1.) * clamp(a.y, 0., 1.); if (k <= 0.) continue;
      vec2 p = vec2(x / q.z * .5 + .5, 1. - y / q.w);
      c = mix(c, mix(bg, tex(i, clamp(p, .001, .999), max(0., log2(r.w * w / (2. * q.z))) + soft), r.z), k);
    }
    return c;
  }
  void main() {
    vec2 s = uv * 2. - 1.; vec3 ro = vec3(0., EYE, DIST), rd = vec3(s.x * asp * f, s.y * f + shift, -1.);
    float L = length(rd), cone = pixel; rd /= L;
    vec3 c = trace(ro, rd, cone, 0., 0.);
    if (rd.y < 0.) {
      float t = -EYE / rd.y; vec3 P = ro + rd * t;
      // is a photograph in front of this piece of water?
      bool hid = false;
      for (int i = 0; i < 5; i++) { vec4 q = Q[i], r = R[i]; if (r.z <= 0.) continue; vec3 n = vec3(r.x, 0., r.y), e = ro - vec3(q.x, 0., q.y);
        float u = -dot(e, n) / dot(rd, n); vec3 h = e + rd * u; float x = h.x * r.y - h.z * r.x; if (u > 0. && u < t && abs(x) < q.z && h.y > .012 && h.y < q.w) hid = true; }
      if (!hid) {
        vec2 g = (P.xz - lake.xz) / (lake.yw - lake.xz), sl = vec2(0.);
        if (g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1.) sl = vec2(texture(S, g + vec2(px.x, 0.)).r - texture(S, g - vec2(px.x, 0.)).r, texture(S, g + vec2(0., px.y)).r - texture(S, g - vec2(0., px.y)).r) * 3.2;
        // a breath of wind: long, slow, almost nothing; it dies out with distance
        float near = 1. / (1. + t * t * .05), wind = calm * (.55 + .45 * sin(P.x * .7 + T * .13) * sin(P.z * .9 - T * .17));
        sl += wind * near * vec2(.006 * sin(P.x * 7. + P.z * 3. + T * .8) + .004 * sin(P.x * 15. - P.z * 6. - T * 1.1),
                                 .010 * sin(P.z * 17. + P.x * 2.3 + T * 1.0) + .007 * sin(P.z * 31. - P.x * 5. - T * 1.35) + .004 * sin(P.z * 53. + P.x * 11. + T * 1.9));
        vec3 n = normalize(vec3(-sl.x, 1., -sl.y)), r = reflect(rd, n); r.y = max(r.y, .004); r = normalize(r);
        float F = min(.8, .015 + 1.3 * pow(1. - clamp(dot(-rd, n), 0., 1.), 5.4));   // looking down into it, the water is dark
        vec3 deep = bg * mix(.62, 1., end) + tone * .012;
        c = mix(deep, trace(P, r, cone, t, .35 + length(sl) * 9.), F);
        c += tone * .10 * clamp(-sl.y * 5., 0., .5);
      }
    }
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;   // no bands in the dark
    o = vec4(c, 1.);
  }`;
  const FS_RIPPLE = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform sampler2D S, A, B; uniform vec2 px, ca, cb, fa, fb; uniform vec4 G; uniform float asp, T, wave;
  vec2 fit(vec2 p, vec2 c, vec2 f) { p = (p - .5) * c + f; return vec2(p.x, 1. - p.y); }
  void main() {
    float h = texture(S, uv).r;
    vec2 sl = vec2(texture(S, uv + vec2(px.x, 0.)).r - texture(S, uv - vec2(px.x, 0.)).r, texture(S, uv + vec2(0., px.y)).r - texture(S, uv - vec2(0., px.y)).r);
    // the ring of the drop: a few crests either side of the front, dying out as it grows
    vec2 d = (uv - G.xy) * vec2(asp, 1.); float r = length(d), e = r - G.z - h * .35; vec2 dir = d / max(r, 1e-4);
    float env = exp(-e * e * 90.) * G.w, crest = sin(e * 62.) * env;
    vec2 off = -sl * .55 * wave - dir * crest * .030 / vec2(asp, 1.);
    vec2 p = clamp(uv + off, 0., 1.);
    float w = fwidth(e) + 1e-5, k = G.z <= 0. ? 0. : clamp(.5 - e / w, 0., 1.);   // inside the ring: the next place, with a hard edge
    vec3 c = mix(texture(A, fit(p, ca, fa)).rgb, texture(B, fit(p, cb, fb)).rgb, k);
    c += (dot(sl, vec2(-.6, .8)) * 1.1 * wave + cos(e * 62.) * env * .055);
    o = vec4(c, 1.);
  }`;

  function make(fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x));
      gl.attachShader(p, x);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function target() {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, SIM[0], SIM[1], 0, gl.RG, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return good ? { t, f } : null;
  }

  function setup(canvas, a, list, change) {
    api = a; onChange = change; if (!list.length) return false;
    if (cv === canvas && gl && !gl.isContextLost()) return true;
    const old = gl && gl.getExtension('WEBGL_lose_context'); if (old) old.loseContext();
    cv = canvas; ok = false; shown = -1; ring = null; drag = null; last = null; drops = []; pos = goal = vel = from = to = 0;
    try {
      gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return false;
      if (!gl.getExtension('EXT_color_buffer_float')) gl.getExtension('EXT_color_buffer_half_float');
      aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      prog = { sim: make(FS_SIM), lake: make(FS_LAKE), ripple: make(FS_RIPPLE) };
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      sim = [target(), target()]; if (!sim[0] || !sim[1]) return false;
    } catch (e) { console.error(e); return false; }
    items = list.map(d => ({ d, ar: d.ph.w && d.ph.h ? d.ph.w / d.ph.h : 1.5, tex: null, tw: 2, lvl: 0, want: 0, tone: null, bright: 0 }));
    ok = true; size(); need(0); return true;
  }
  // ---------- pictures ----------
  // the thumbnail first, then the display copy for the photograph in front and its neighbours; far ones give theirs back
  function need(c) {
    items.forEach((it, i) => {
      const n = items.length, d = Math.min(mod(i - c, n), mod(c - i, n)), lvl = d <= 1 ? 2 : 1;
      if (d <= 3 && it.want < 1) load(it, 1);
      if (lvl === 2 && it.want < 2) load(it, 2);
      if (d > 2 && it.lvl === 2) { it.want = 0; it.lvl = 0; load(it, 1, true); }
    });
  }
  function load(it, lvl) {
    it.want = lvl; const ph = it.d.ph, im = new Image(); im.decoding = 'async';
    im.src = lvl === 2 ? (ph.mid || ph.src) : (ph.thumb || ph.mid || ph.src);
    const g = gl, done = async () => {
      if (g !== gl || g.isContextLost() || it.want > lvl && it.lvl >= lvl || it.want < lvl) return;
      const max = lvl === 2 ? (innerWidth <= 760 ? 1280 : 2048) : 640, w = Math.min(max, im.naturalWidth), h = Math.round(w * im.naturalHeight / im.naturalWidth);
      let src = null;
      try { src = await createImageBitmap(im, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); } catch (e) { /* older Safari */ }
      if (!src) { src = document.createElement('canvas'); src.width = w; src.height = h; src.getContext('2d').drawImage(im, 0, 0, w, h); }
      if (g !== gl || g.isContextLost() || it.want < lvl) { if (src.close) src.close(); return; }
      if (!it.tone) read(it, src);
      const t = it.tex || g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, src); g.generateMipmap(g.TEXTURE_2D);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      if (aniso) g.texParameterf(g.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      it.tex = t; it.tw = w; it.lvl = lvl; if (it.at == null) it.at = performance.now(); if (src.close) src.close();
    };
    im.onload = done;
    im.onerror = () => { if (lvl === 2 && ph.mid && !im.dataset.alt) { im.dataset.alt = 1; im.src = ph.src; } else it.dead = true; };
  }
  // the photograph's own light (for the air over the lake) and how bright it is where the words stand
  function read(it, src) {
    const c = document.createElement('canvas'); c.width = 24; c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, 24, 16);
    const p = x.getImageData(0, 0, 24, 16).data, s = [0, 0, 0]; let low = 0, n = 0;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255; s[0] += r; s[1] += g; s[2] += b;
      if ((i / 4 / 24 | 0) >= 10 && (i / 4) % 24 < 14) { low += r * .3 + g * .59 + b * .11; n++; }
    }
    const m = Math.max(...s) / 384 || 1; it.tone = s.map(v => v / 384 / m * (0.35 + 0.4 * m)); it.bright = low / n;
  }

  // ---------- where things stand ----------
  function size() {
    if (!ok) return;
    W = innerWidth; H = cv.clientHeight || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt((W <= 760 ? 1.5e6 : 3.2e6) / (W * H)));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    // the box a photograph has to fit in, as shares of the screen, and the line where the water begins
    const up = W / H < 0.85, bw = up ? 0.86 : 0.60, bh = up ? 0.43 : 0.565, unit = Math.min(bh, bw * W / H / 1.5);
    view = { unit, maxW: bw * W / H / unit, maxH: bh / unit, line: up ? 0.455 : 0.325, up };
    items.forEach(it => { it.h = Math.min(view.maxH, view.maxW / it.ar); it.w = it.h * it.ar; });
  }
  // the row: neighbours stand a little behind and turn towards you; only the middle one is square to the screen
  function place(i) {
    const u0 = Math.floor(pos), k = pos - u0, n = items.length, gap = view.up ? 0.34 : 0.62;
    const step = j => (items[mod(j, n)].w + items[mod(j + 1, n)].w) / 2 + gap;   // from j to j + 1
    let x = -k * step(u0);
    if (i > u0) for (let j = u0; j < i; j++) x += step(j); else for (let j = i; j < u0; j++) x -= step(j);
    const u = i - pos, a = Math.min(1, Math.abs(u)), it = items[mod(i, n)], ry = -Math.sign(u) * a * 0.34;
    return { it, u, x, z: -Math.pow(Math.abs(u), 1.15) * 0.62, s: Math.sin(ry), c: Math.cos(ry) };
  }
  const lens = () => { const f = 1 / (2 * view.unit * DIST) , ndc = view.line * 2 - 1; return { f, shift: -EYE / DIST - (ndc + scroll * 2.3) * f }; };
  function ray(x, y) { const l = lens(); return [(x / W * 2 - 1) * W / H * l.f, (1 - y / H * 2) * l.f + l.shift, -1]; }
  function water(x, y) { const d = ray(x, y); if (d[1] >= -0.02) return null; const t = -EYE / d[1]; return [d[0] * t, DIST - t]; }
  function hit(x, y) {   // the photograph under the pointer: its place in the row, or null
    if (!ok || look !== 'lake') return null;
    const d = ray(x, y), c = Math.round(pos);
    for (const i of [c, c - 1, c + 1]) {
      const q = place(i), n = [q.s, 0, q.c], e = [-q.x, EYE, DIST - q.z], dn = d[0] * n[0] + d[2] * n[2], t = -(e[0] * n[0] + e[2] * n[2]) / dn; if (!(t > 0)) continue;
      const hx = e[0] + d[0] * t, hy = e[1] + d[1] * t, hz = e[2] + d[2] * t, lx = hx * q.c - hz * q.s;
      if (Math.abs(lx) < q.it.w / 2 && hy > 0 && hy < q.it.h) return { i, d: q.it.d, off: i - c };
    }
    return null;
  }

  // ---------- touching the water ----------
  const toSim = (x, y) => {   // screen px -> the simulated piece, in its own units
    if (look === 'ripple') return [x / W * W / H, 1 - y / H];
    const p = water(x, y); return p && p[0] > LAKE[0] && p[0] < LAKE[1] && p[1] > LAKE[2] && p[1] < LAKE[3] ? [p[0] - LAKE[0], p[1] - LAKE[2]] : null;
  };
  const unit = () => look === 'ripple' ? 1 : 3.4;
  const push = (a, b, r, k) => { if (drops.length < 8) drops.push([a[0], a[1], b[0], b[1], r * unit(), k]); };
  function stroke(x, y) {   // the pointer's wake
    const p = toSim(x, y), t = performance.now();
    if (p && last && t - last.t < 120) { const d = Math.hypot(p[0] - last.p[0], p[1] - last.p[1]) / unit(); if (d > 0.0015) push(last.p, p, 0.013, -Math.min(0.02, 0.004 + d * 0.14)); }
    last = p ? { p, t } : null;
  }
  function stone(x, y, k = 1) { const p = toSim(x, y); if (p) push(p, p, 0.02, -0.16 * k); return !!p; }

  // ---------- going on ----------
  const index = () => mod(look === 'lake' ? Math.round(goal) : to, items.length);
  function go(i, x, y) {   // i: album number; the shorter way round. x, y: where the drop falls (ripple)
    const n = items.length, cur = index(); let d = mod(i - cur, n); if (d > n / 2) d -= n; if (!d) return;
    idle = 0;
    if (look === 'lake') goal = Math.round(goal) + d;
    else {
      if (ring) { from = to; ring = null; }
      to = mod(i, n); need(to); const px = x == null ? W * (0.35 + Math.random() * 0.3) : x, py = y == null ? H * (0.35 + Math.random() * 0.25) : y;
      ring = { x: px / W, y: 1 - py / H, t: 0, R: 0, wait: 0 }; stone(px, py, 0.7);
    }
    say();
  }
  const step = (k, x, y) => go(mod(index() + k, items.length), x, y);
  function say() { const i = index(); if (i !== shown) { shown = i; need(i); if (onChange) onChange(i, items[i]); } }
  function grab(x) { drag = { x, x0: x, p: pos, v: 0, t: performance.now() }; idle = 0; }
  function pull(x) {
    if (!drag || look !== 'lake') return;
    const t = performance.now(), per = (view.up ? 0.9 : 0.62) * W, d = (x - drag.x) / per; drag.v = 0.7 * drag.v + 0.3 * (-d / Math.max(0.008, (t - drag.t) / 1000)); drag.x = x; drag.t = t;
    pos -= d; goal = pos; vel = 0; idle = 0;
  }
  function release() {
    if (!drag) return; const v = performance.now() - drag.t < 90 ? drag.v : 0, d = drag; drag = null;
    if (look !== 'lake') return;
    const a = Math.round(d.p); const far = pos + v * 0.22 - a; goal = a + (Math.abs(far) > 0.16 ? Math.sign(far) : 0);   // a sixth of the way is enough to go on
     vel = clamp(v, -4, 4); say();
  }
  function setLook(l) { if (l !== look) { const i = index(); look = l; pos = goal = i; from = to = i; vel = 0; ring = null; last = null; } shown = -1; say(); if (ok) for (const s of sim) { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } }

  // ---------- one frame ----------
  function draw(dt, t, sc, still) {
    if (!ok || gl.isContextLost()) return;
    scroll = sc; idle += dt; const n = items.length, now = performance.now();
    if (!still && !drag && sc < 0.05) {
      if ((nextDrip -= dt) < 0) { nextDrip = 3.5 + Math.random() * 4; if (look === 'lake') stone(W * (0.12 + Math.random() * 0.76), H * (1 - view.line) + H * (0.05 + Math.random() * 0.2), 0.3); }
      if (idle > 9) step(1);
    }
    // the lake: a slow, critically damped glide to the next one
    if (look === 'lake' && !drag) {
      const o = 3.1, e = Math.exp(-o * dt), a = pos - goal, b = vel + o * a;
      if (still) { pos = goal; vel = 0; } else { pos = goal + (a + b * dt) * e; vel = (vel - o * b * dt) * e; }
    }
    if (ring) {
      const b = items[to]; if (!b.tex && ring.t === 0 && (ring.wait += dt) < 4) { /* the drop waits for its picture */ } else {
        ring.t = still ? 1 : Math.min(1, ring.t + dt / 2.6);
        const far = Math.hypot(Math.max(ring.x, 1 - ring.x) * W / H, Math.max(ring.y, 1 - ring.y)) + 0.25, k = ring.t;
        ring.R = far * (k * (0.45 + 0.55 * k)) + 0.0001; if (k >= 1) { from = to; ring = null; }
      }
    }
    gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    acc = Math.min(acc + dt, 0.05); const S = look === 'ripple' ? [W / H, 1] : [LAKE[1] - LAKE[0], LAKE[3] - LAKE[2]], p = prog.sim;
    gl.useProgram(p.p); gl.viewport(0, 0, SIM[0], SIM[1]); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(p.u.S, 0); gl.uniform2f(p.u.px, 1 / SIM[0], 1 / SIM[1]); gl.uniform2f(p.u.size, S[0], S[1]);
    while (acc >= 1 / 90) {   // a fixed step, so the waves run equally fast on every screen
      acc -= 1 / 90; const m = drops.length;
      if (m) { gl.uniform4fv(p.u.D, new Float32Array(drops.flatMap(d => d.slice(0, 4)))); gl.uniform2fv(p.u.E, new Float32Array(drops.flatMap(d => d.slice(4)))); }
      gl.uniform1i(p.u.n, m); drops.length = 0;
      gl.bindTexture(gl.TEXTURE_2D, sim[simI].t); simI ^= 1; gl.bindFramebuffer(gl.FRAMEBUFFER, sim[simI].f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    const q = prog[look]; gl.useProgram(q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sim[simI].t); gl.uniform1i(q.u.S, 0); gl.uniform2f(q.u.px, 1 / SIM[0], 1 / SIM[1]);
    gl.uniform1f(q.u.asp, W / H); if (q.u.T) gl.uniform1f(q.u.T, still ? 0 : t / 1000 % 6283);
    if (look === 'lake') {
      const L = lens(), Q = new Float32Array(20), R = new Float32Array(20), c = Math.round(pos), row = [];
      for (let i = c - 2; i <= c + 2; i++) row.push(place(i));
      row.sort((a, b) => Math.abs(b.u) - Math.abs(a.u)).forEach((r, k) => {
        Q.set([r.x, r.z, r.it.w / 2, r.it.h], k * 4);
        const born = r.it.at == null ? 0 : still ? 1 : clamp((now - r.it.at) / 900, 0, 1), light = n > 4 ? clamp(1 - Math.max(0, Math.abs(r.u) - 0.15) * 0.62, 0, 1) : 1;
        R.set([r.s, r.c, born * light, r.it.tw], k * 4);
        gl.activeTexture(gl.TEXTURE1 + k); gl.bindTexture(gl.TEXTURE_2D, r.it.tex); gl.uniform1i(q.u['T' + k], 1 + k);
      });
      const tn = items[mod(c, n)].tone; if (tn) for (let i = 0; i < 3; i++) tone[i] += (tn[i] - tone[i]) * Math.min(1, dt * 1.6);
      gl.uniform4fv(q.u.Q, Q); gl.uniform4fv(q.u.R, R); gl.uniform4f(q.u.lake, LAKE[0], LAKE[1], LAKE[2], LAKE[3]);
      gl.uniform1f(q.u.f, L.f); gl.uniform1f(q.u.shift, L.shift); gl.uniform1f(q.u.pixel, 2 * L.f / cv.height); gl.uniform1f(q.u.calm, 1);
      const out = clamp((sc - 0.45) / 0.4, 0, 1); gl.uniform1f(q.u.end, out); gl.uniform3f(q.u.bg, 11 / 255, 13 / 255, 15 / 255); gl.uniform3f(q.u.tone, tone[0] * (1 - out), tone[1] * (1 - out), tone[2] * (1 - out));
    } else {
      const set = (k, it, u) => {
        const s = W / H, c = it.ar > s ? [s / it.ar, 1] : [1, it.ar / s], fc = it.d.ph.focus || [50, 50];
        gl.uniform2f(q.u['c' + k], c[0], c[1]); gl.uniform2f(q.u['f' + k], c[0] / 2 + (1 - c[0]) * fc[0] / 100, c[1] / 2 + (1 - c[1]) * (1 - fc[1] / 100));
        gl.activeTexture(gl.TEXTURE1 + u); gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.uniform1i(q.u[k.toUpperCase()], 1 + u);
      };
      set('a', items[from], 0); set('b', items[ring ? to : from], 1);
      if (ring) gl.uniform4f(q.u.G, ring.x, ring.y, ring.R, Math.max(0, 1 - ring.t * 0.55)); else gl.uniform4f(q.u.G, 0.5, 0.5, 0, 0);
      gl.uniform1f(q.u.wave, 1);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const progress = () => { if (!ok) return 1; const i = items[index()]; return i.lvl === 2 || i.dead ? 1 : i.lvl ? 0.55 : 0.1; };
  const rain = () => { for (let i = 0; i < 5; i++) setTimeout(() => stone(W * (0.2 + Math.random() * 0.6), H * (0.74 + Math.random() * 0.2), 0.5), i * 260); };
  return { supported, setup, setLook, size, draw, hit, stroke, stone, go, step, grab, pull, release, index, progress, rain, count: () => items.length, touch: () => { idle = 0; }, lift: () => { last = null; }, busy: () => !!drag };
})();
