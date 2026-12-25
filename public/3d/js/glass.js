/* dewentao.com/3d — the glass hero (Dec 23 2026): the wordmark as clear crystal in front of a wall of glowing code, then a
   dive through the O into the hall. Plain WebGL2, no libraries. A port of the owner's "glass-hero" film shot: distance
   field letters, real refraction (up to 5 bounces inside the glass), one wavelength per ray (= the rainbow edges).
   - The letters: data/glass-title.json (outlines; made by 3d/scripts/glass_outline.swift), drawn into a distance field.
   - The wall: this page's own source (crystal.js, drive.js, archive.js, comments removed), fetched from the browser's cache.
   - The way in: the wall opens on the hall. Rays that miss the glass leave the canvas transparent there, so the real hall
     (#gl underneath) shows; rays through the glass look the hall up in a small copy, so the letters bend the hall too.
   This file only draws. archive.js (Hero) decides when: load() → play() → enter() ⇄ back(). If the browser can't do it
   (or takes too long), state() is 'failed' and the page opens on the hall as before. */
(function () {
  'use strict';
  var O = window.Optics; if (!O) return;
  var TITLE = 'data/glass-title.json', EMBER = O.EMBER, HEAD = O.HEAD;
  var add = O.add, sub = O.sub, scl = O.scl, cross = O.cross, norm = O.norm, mix3 = O.mix3, mix = O.mix, sat = O.sat, quint = O.quint, struck = O.struck;
  var WIDTH = 4.35, BEVEL = 0.034, DEPTH = 0.17, FOV = 0.52, WALLZ = -3.4;     // world units; the hero frame is 5.4 × 3.06 at 16:9
  var DIVE = 2.05;                                                          // seconds from the click to the hall

  /* ---------- shaders ---------- */
  // exact distance to the outline, inside positive, in em
  var FS_SDF = HEAD + [
    'uniform sampler2D uSeg; uniform int uN; uniform vec4 uMap; out vec4 o;',
    'void main(){ vec2 p = gl_FragCoord.xy * uMap.xy + uMap.zw; float d = 1e9; int w = 0;',
    ' for (int i = 0; i < uN; i++) { vec4 s = texelFetch(uSeg, ivec2(i & 511, i >> 9), 0); vec2 a = s.xy, b = s.zw, e = b - a, q = p - a, r = q - e * clamp(dot(q, e) / dot(e, e), 0., 1.);',
    '  d = min(d, dot(r, r)); if (a.y <= p.y) { if (b.y > p.y && e.x * q.y - e.y * q.x > 0.) w++; } else if (b.y <= p.y && e.x * q.y - e.y * q.x < 0.) w--; }',
    ' d = sqrt(d); o = vec4(w != 0 ? d : -d); }'].join('\n');

  var FS_GLASS = HEAD + [
    '#define NL 3',
    'uniform sampler2D uSdf, uAtlas, uHist, uKind, uHall; uniform usampler2D uText;',
    'uniform vec4 uRes;',            // w, h, aspect, frame
    'uniform vec4 uT;',              // time, jitter x, jitter y, share of the new frame
    'uniform vec4 uC0[4], uC1[4], uP[4];',   // camera at shutter open / close and last frame: eye + tan(fov/2), forward, right, up
    'uniform vec4 uG;',              // world per em, half depth, bevel, normal step
    'uniform vec4 uH;',              // half width, half height, texture extent x, y (em)
    'uniform vec4 uW;',              // glyph count, wall scale, scroll, band position
    'uniform vec4 uO;',              // opening: centre x, y, radius, hall ready
    'uniform vec4 uInk; uniform float uGain, uScrollPrev;',
    'layout(location = 0) out vec4 outc; layout(location = 1) out vec4 outk;',     // light + opening · how much of this pixel is glass
    'const vec3 EMBER = vec3(1., .33, .10);',
    O.NOISE, O.STUDIO,
    'float d2(vec2 p){ vec2 q = p / uG.x, c = clamp(q, -uH.zw * .497, uH.zw * .497); return (textureLod(uSdf, c / uH.zw + .5, 0.).r - length(q - c)) * uG.x; }',
    'vec2 g2(vec2 p){ float e = uG.w; vec2 g = vec2(d2(p + vec2(e, 0)) - d2(p - vec2(e, 0)), d2(p + vec2(0, e)) - d2(p - vec2(0, e))); return g / max(length(g), 1e-7); }',
    'float sd(float s, float z){ vec2 q = vec2(uG.z - s, abs(z) - uG.y + uG.z); return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - uG.z; }',
    'vec3 nrm(vec3 p){ float a = max(uG.z - d2(p.xy), 0.), b = max(abs(p.z) - uG.y + uG.z, 0.); if (a <= 0.) return vec3(0, 0, sign(p.z)); return normalize(vec3(-g2(p.xy) * a, sign(p.z) * b)); }',
    // straight to the next place where something can happen: extruded letters allow far longer steps than plain sphere tracing
    'bool hitGlass(vec3 o, vec3 d, out float t){',
    ' vec3 h = vec3(uH.xy, uG.y) + .012, i = 1. / mix(d, vec3(1e-6), lessThan(abs(d), vec3(1e-6))), a = (-h - o) * i, b = (h - o) * i, lo = min(a, b), hi = max(a, b);',
    ' float t0 = max(max(lo.x, lo.y), lo.z), t1 = min(min(hi.x, hi.y), hi.z), vxy = max(length(d.xy), 1e-4), vz = max(abs(d.z), 1e-4); t = max(t0, 0.); if (t1 < t) return false;',
    ' for (int k = 0; k < 64; k++) { vec3 p = o + d * t; float s = d2(p.xy), e = sd(s, p.z); if (e < .0006) return true;',
    '  if (s < 0.) e = max(e, -s / vxy); float z = abs(p.z) - uG.y; if (z > 0.) e = max(e, d.z * p.z < 0. ? z / vz : 99.);',
    '  t += max(e, .0006); if (t > t1) return false; } return false; }',
    'float inside(vec3 x, vec3 v){ float m = 0., vxy = max(length(v.xy), 1e-4), vz = max(abs(v.z), 1e-4), sz = sign(v.z);',
    ' for (int k = 0; k < 34; k++) { vec3 p = x + v * m; float s = d2(p.xy), e = -sd(s, p.z); if (e < .0007) break;',
    '  float to = uG.y - p.z * sz; if (s > uG.z) e = max(e, min((s - uG.z) / vxy, to / vz)); if (abs(p.z) < uG.y - uG.z) e = max(e, min(s / vxy, (to - uG.z) / vz));',
    '  m += max(e, .0005); if (m > 7.) break; } return m; }',
    'vec3 hall(vec3 d){ float f = dot(d, uC1[1].xyz); if (f < .05) return vec3(0); vec2 q = vec2(dot(d, uC1[2].xyz) / uRes.z, dot(d, uC1[3].xyz)) / f / uC1[0].w; vec2 a = max(abs(q) - 1., 0.);',
    ' vec3 c = textureLod(uHall, clamp(q, -1., 1.) * .5 + .5, 0.).rgb; c *= c; return c * (.8 + c) * exp(-dot(a, a) * 1.5); }',
    // the wall. rgb = lit code, a = how far this spot has opened on the hall
    'vec4 wall(vec3 o, vec3 d){ if (d.z > -.05) return vec4(0); float t = (' + WALLZ.toFixed(1) + ' - o.z) / d.z; if (t < 0.) return vec4(0); vec2 q0 = (o + d * t).xy, q = q0 / uW.y;',
    ' vec2 cs = vec2(.076, .15); q.y += uW.z; vec2 c = floor(q / cs), f = (q - c * cs) / .125; float open = 0., edge = 0.;',
    ' if (uO.z > 0.) { open = smoothstep(0., 1., (uO.z - length(q0 - uO.xy) - h21(c + 7.) * 1.1) / .8); edge = open * (1. - open) * 4.; }',
    ' int n = int(uW.x), idx = int(mod(c.x + 57. - c.y * 220. + 900000., uW.x)); uint ch = texelFetch(uText, ivec2(idx & 1023, idx >> 10), 0).r; if (ch == 0u) return vec4(0, 0, 0, open);',
    ' vec2 px = vec2(f.x * .97 + .205, f.y * .97 - .012); if (px.x < 0. || px.x > 1. || px.y < 0. || px.y > 1.) return vec4(0, 0, 0, open);',
    ' float g = textureLod(uAtlas, (vec2(float(ch & 15u), float(ch >> 4u)) + vec2(px.x, 1. - px.y)) / vec2(16., 8.), 0.).r, a = smoothstep(.40, .56, g);',
    ' float l = .25 + 1.6 * pow(vn(vec2(c.y * .37, c.y)), 3.), b = (q.x * .5 + c.y * .13 - uW.w) / .55; l += 2.6 * exp(-b * b);',
    ' vec3 ink = mix(vec3(.05, .10, .16), uInk.rgb, .55 + .45 * h11(c.y + 512.));',
    ' return vec4(ink * a * (l * .15 * exp(-dot(q, q) * .018) * (1. - open) + edge * .55), open); }',
    'vec3 spectrum(float x){ vec3 c = clamp(vec3(1. - abs(x - .18) * 3.2, 1. - abs(x - .48) * 3.4, 1. - abs(x - .80) * 3.4), 0., 1.); c = c * c * (3. - 2. * c); c.r += .22 * sat(1. - abs(x - .98) * 6.); return c; }',
    'vec3 beyond(vec3 o, vec3 d){ vec4 w = wall(o, d); return w.rgb * 1.5 + (uO.w > 0. && w.a > 0. ? hall(d) * w.a : vec3(0)); }',
    'void main(){',
    ' float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), n1 = fract(ign + uRes.w * .6180340), tm = h21(gl_FragCoord.xy + fract(uRes.w * vec2(.7548777, .5698403)) * 917.);',
    ' vec2 p = (gl_FragCoord.xy + uT.yz) / uRes.xy * 2. - 1.; p.x *= uRes.z;',
    ' vec3 o = mix(uC0[0].xyz, uC1[0].xyz, tm), f = normalize(mix(uC0[1].xyz, uC1[1].xyz, tm)), r = mix(uC0[2].xyz, uC1[2].xyz, tm), u = mix(uC0[3].xyz, uC1[3].xyz, tm);',
    ' vec3 d = normalize(f + (p.x * r + p.y * u) * mix(uC0[0].w, uC1[0].w, tm)), col = vec3(0), world; float t, cover = 0., kind = 0., keep = uT.w;',
    ' if (!hitGlass(o, d, t)) { vec4 w = wall(o, d); cover = w.a; col = w.rgb + vec3(.010, .013, .020) * exp(-dot(p, p) * .7) * (1. - cover); world = o + d * ((' + WALLZ.toFixed(1) + ' - o.z) / min(d.z, -.05)); world.y += (uW.z - uScrollPrev) * uW.y; }',
    ' else { kind = 1.; keep = max(keep * .8, .24); vec3 q = o + d * t, n = nrm(q), rf = reflect(d, n); world = q; float cs = -dot(d, n), F = .042 + .958 * pow(1. - sat(cs), 5.);',
    '  float flat_ = smoothstep(.90, .995, abs(n.z)); col = (studio(rf) * (1. - .62 * flat_) + wall(q, rf).rgb) * F * 1.35; vec3 acc = vec3(0), sum = vec3(0), ka = vec3(.52, .30, .22) / uG.x;',
    '  for (int j = 0; j < NL; j++) { float lam = (float(j) + n1) / float(NL), ior = 1.45 + .085 * lam; vec3 sp = spectrum(lam), got = vec3(0), ab = vec3(1); sum += sp;',
    '   vec3 v = refract(d, n, 1. / ior), x = q - n * .003; float T = 1. - F;',
    '   for (int b = 0; b < 5; b++) { float m = inside(x, v); x += v * m; ab *= exp(-m * ka); vec3 nn = -nrm(x), w = refract(v, nn, ior);',
    '    if (dot(w, w) < .01) { v = reflect(v, nn); x += nn * .003; continue; }',
    '    float Fi = .042 + .958 * pow(1. - sat(-dot(v, nn)), 5.); got += ab * T * (1. - Fi) * (studio(w) * (1. - .55 * flat_ * step(.8, w.z)) + beyond(x, w)); T *= Fi; if (T < .02) break; v = reflect(v, nn); x += nn * .003; }',
    '   acc += got * sp; }',
    '  col += acc / max(sum, vec3(1e-3)) + vec3(.35, .5, .8) * pow(1. - sat(cs), 3.) * .05; }',
    ' col = min(col * uGain, vec3(36.)); if (!(col.r + col.g + col.b < 200.)) col = vec3(0);',
    // carry last frame's picture along with the surface it belongs to, and blend the new rays in. Where that place showed
    // something else a moment ago (glass then, wall now) the old picture is thrown away, or the letters would drag a ghost
    ' vec4 now = vec4(col, cover); if (keep < 1.) { vec3 e = world - uP[0].xyz; float z = dot(e, uP[1].xyz); vec2 h = vec2(dot(e, uP[2].xyz) / uRes.z, dot(e, uP[3].xyz)) / z / uP[0].w * .5 + .5;',
    '  if (z > 0. && h.x > 0. && h.x < 1. && h.y > 0. && h.y < 1.) { vec4 old = textureLod(uHist, h, 0.); float k = textureLod(uKind, h, 0.).r, a = max(max(keep, .5 * abs(old.a - cover)), smoothstep(.34, .72, abs(k - kind))); now = mix(old, now, a); kind = mix(k, kind, a); } }',
    ' outc = now; outk = vec4(kind, 0, 0, 1); }'].join('\n');

  /* ---------- small maths ---------- */

  /* ---------- state ---------- */
  var gl, cv, kit, texture, target, drop, bind, quad, pass, state = 'idle', prog = {}, tex = {}, title, glyphs = 0;
  var RW = 0, RH = 0, CW = 0, CH = 0, budget = 1.6e6, targets = null, cur = 0, frameNo = 0, reset = true;
  var phase = 'off', l = 0, dive = 0, last = 0, raf = 0, slow = 0, slowN = 0, idle = 0, prevCam = null, still = false, prevScroll = 0;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0 }, ink = EMBER.slice(), cool = EMBER.slice(), hallCv = null, hallNew = false, hallOn = false, cb = {};
  var K = 1, E = [0, 0], hx = 1, hy = 1, shadeY = 2;

  /* ---------- the shot ---------- */
  function dist(asp) {                   // the whole name fits, whatever the window, and leaves room for the type and the button under it
    var H = innerHeight, k = 2 * Math.tan(FOV / 2), room = H < 520 ? 92 : 186;
    return Math.max(5.75, WIDTH / (asp < 1 ? 0.88 : 0.80) / (k * asp), hy * H / k / Math.max(40, H / 2 - room + 0.14 * H / k / 5.75));
  }
  function shot(t, asp, tau) {
    var k = 0.708 * K / 0.72 * (asp < 1 ? 1.35 : 1), z = 0.17 * K, s;
    if (t < 1) return { o: [A[0] + k * (-0.30 + 0.30 * t), A[1] + k * 0.43, z + k * 0.88], t: [A[0] + k * 0.26 * t, A[1], z - 0.17 * k], roll: 0.5, fov: 0.52 };
    if (t < 2) { s = t - 1; return { o: [B[0] + k * (0.13 - 0.30 * s), B[1] - k * 0.62, z + k * 0.75], t: [B[0] - k * 0.22 * s, B[1], z - 0.17 * k], roll: -0.38, fov: 0.55 }; }
    var q = quint((t - 2) / 2.3), dr = t - 2, D = dist(asp), ang = 0.34 * Math.sin(0.31 * dr - 1.2) + ptr.x * 0.16;   // the hero never quite stands still, and leans towards the pointer
    var hero = [Math.sin(ang) * D, 0.16 + 0.16 * Math.cos(0.37 * dr) - ptr.y * 0.30, Math.cos(ang) * D], look = [0, -0.14 * D / 5.75, 0];
    var o = mix3([C[0] - 0.20 * k, C[1] + 0.16 * k, z + 0.73 * k], hero, q), a = mix3([C[0], C[1], 0], look, q), roll = 0, fov = FOV;
    if (tau > 0) {                       // the dive: slide in front of the O, then through it, rolling and going wide
      var p = Math.pow(sat(tau / DIVE), 2.7), sx = quint(tau / (DIVE * 0.72));
      o = [mix(o[0], E[0], sx), mix(o[1], E[1], sx), mix(o[2], -0.42, p)]; a = mix3(a, [E[0], E[1], -3], sx);
      a[2] = Math.min(a[2], o[2] - 1); roll = -0.42 * p * (1 - sat((tau / DIVE - 0.86) / 0.14)); fov = mix(FOV, 1.05, p);
    }
    return { o: o, t: a, roll: roll, fov: fov };
  }
  var A = [0, 0], B = [0, 0], C = [0, 0];
  function basis(s) {
    var f = norm(sub(s.t, s.o)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), c = Math.cos(s.roll), q = Math.sin(s.roll);
    var R = add(scl(r, c), scl(u, q)), U = sub(scl(u, c), scl(r, q));
    return [s.o[0], s.o[1], s.o[2], Math.tan(s.fov / 2), f[0], f[1], f[2], 0, R[0], R[1], R[2], 0, U[0], U[1], U[2], 0];
  }
  /* ---------- textures ---------- */
  function letters() {                                                    // outline → distance field, a few rows per frame so the loading screen keeps moving
    var c = title.curves, seg = [], M = 22, i, j;
    for (i = 0; i < c.length; i += 8) {
      var x = c[i] / 1000, y = c[i + 1] / 1000, dx = c[i + 6] - c[i], dy = c[i + 7] - c[i + 1];
      var flat = Math.abs((c[i + 2] - c[i]) * dy - (c[i + 3] - c[i + 1]) * dx) + Math.abs((c[i + 4] - c[i]) * dy - (c[i + 5] - c[i + 1]) * dx) < 60 ;
      for (j = 1; j <= (flat ? 1 : M); j++) {
        var t = flat ? 1 : j / M, m = 1 - t, w0 = m * m * m, w1 = 3 * m * m * t, w2 = 3 * m * t * t, w3 = t * t * t;
        var X = (w0 * c[i] + w1 * c[i + 2] + w2 * c[i + 4] + w3 * c[i + 6]) / 1000, Y = (w0 * c[i + 1] + w1 * c[i + 3] + w2 * c[i + 5] + w3 * c[i + 7]) / 1000;
        if (Math.hypot(X - x, Y - y) > 1e-5) seg.push(x, y, X, Y); x = X; y = Y;
      }
    }
    var n = seg.length / 4, h = Math.ceil(n / 512), buf = new Float32Array(512 * h * 4); buf.set(seg);
    var pad = 0.16, ew = title.w / 1000 + 2 * pad, eh = title.h / 1000 + 2 * pad, ppe = Math.min(360, Math.max(200, Math.min(2048, innerWidth * Math.min(devicePixelRatio || 1, 2)) / ew));
    var W = Math.round(ew * ppe), H = Math.round(eh * ppe), st = texture(512, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, buf, gl.NEAREST);
    tex.sdf = texture(W, H, gl.R16F, gl.RED, gl.HALF_FLOAT, null, gl.LINEAR); tex.ext = [ew, eh]; tex.texel = ew / W;
    var f = gl.createFramebuffer(), row = 0;
    return new Promise(function (ok, no) {
      (function band() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.sdf, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return no(new Error('no half-float target'));
        var P = prog.sdf; gl.useProgram(P.p); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, row, W, 96); bind(0, st, P.uSeg);
        gl.uniform1i(P.uN, n); gl.uniform4f(P.uMap, ew / W, eh / H, -ew / 2, -eh / 2); quad(); gl.disable(gl.SCISSOR_TEST); gl.flush();
        row += 96; if (row < H) setTimeout(band, 6); else { gl.deleteFramebuffer(f); gl.deleteTexture(st); ok(); }
      })();
    });
  }

  /* ---------- programs ---------- */

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, full = w * h * dpr * dpr;
    var s = Math.min(1, Math.sqrt(budget / full)), rw = Math.max(64, Math.round(w * dpr * s)), rh = Math.max(64, Math.round(h * dpr * s));
    var c = Math.min(1, Math.sqrt(Math.max(budget * 3, 1.2e6) / full)), cw = Math.round(w * dpr * c), ch = Math.round(h * dpr * c);
    if (targets && rw === RW && rh === RH && cw === CW && ch === CH) return;
    RW = rw; RH = rh; CW = cw; CH = ch; if (cv.width !== CW || cv.height !== CH) { cv.width = CW; cv.height = CH; }
    free(); targets = { a: [target(RW, RH, true), target(RW, RH, true)] };
    reset = true;
  }
  function free() { if (targets) { targets.a.forEach(drop); targets = null; kit.freePost(); } }

  /* ---------- one frame ---------- */
  function halton(i, b) { var f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
  function draw(dt) {
    size();
    var asp = RW / RH, now = basis(shot(l, asp, dive)), cut = reset || !prevCam || (Math.floor(l) !== Math.floor(l - dt) && l < 2.5 && l >= 1);
    var fast = phase === 'dive' || phase === 'back' || l < 3.6, open = basis(shot(cut ? l : Math.max(l - dt * 0.3, l < 1 ? 0 : l < 2 ? 1 : l < 4 ? 2 : 0), asp, Math.max(0, dive - (phase === 'back' ? -1 : 1) * dt * 0.35)));
    var scroll = l * 0.16, k = sat(dive / (DIVE * 0.45)), T = targets, dst = T.a[cur ^ 1], src = T.a[cur], P = prog.glass;
    for (var i = 0; i < 3; i++) ink[i] = mix(EMBER[i], cool[i], k);                                  // on the way in the ember cools to the colour of the drive that waits
    if (hallNew && hallCv) {
      if (!tex.hall) tex.hall = texture(4, 4, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.hall); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hallCv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); hallNew = false; hallOn = true;
    }
    pass(P, dst.f, RW, RH);
    bind(0, tex.sdf, P.uSdf); bind(1, tex.atlas, P.uAtlas); bind(2, src.t, P.uHist); bind(3, tex.hall || tex.atlas, P.uHall); bind(4, tex.text, P.uText); bind(5, src.k, P.uKind);
    gl.uniform4f(P.uRes, RW, RH, asp, frameNo % 4096);
    gl.uniform4f(P.uT, l, halton(frameNo % 32 + 1, 2) - 0.5, halton(frameNo % 32 + 1, 3) - 0.5, cut ? 1 : fast ? mix(0.46, 0.95, sat((dive / DIVE - 0.86) / 0.10)) : 0.34);      // nothing of the glass may linger once it is behind the camera
    gl.uniform4fv(P.uC0, open); gl.uniform4fv(P.uC1, now); gl.uniform4fv(P.uP, prevCam || now);
    gl.uniform4f(P.uG, K, DEPTH * K, BEVEL * K, Math.max(0.0022, tex.texel * 1.2) * K);
    gl.uniform4f(P.uH, hx, hy, tex.ext[0], tex.ext[1]);
    gl.uniform4fv(P.uL, O.lamps(l, ink));
    var ws = Math.max(1, Math.min(1.8, dist(asp) / 5.75));
    gl.uniform4f(P.uW, glyphs, ws, scroll, (l * 2.2) % 9 - 4.5);
    // the wall opens from the point the camera flies towards. 14 = everything, also at the corners of a wide window
    // The centre is the spot seen through the O, so the hall first shows inside the letter
    var o = sat((dive / DIVE - 0.34) / 0.50), far = (WALLZ - now[2]) / Math.min(-now[2], -0.05); far = now[2] > 0.6 ? far : (WALLZ - 0.6) / -0.6;
    gl.uniform4f(P.uO, now[0] + (E[0] - now[0]) * far, now[1] + (E[1] - now[1]) * far, o > 0 ? 0.05 + 14 * o * o * o + 1.6 * o : 0, hallOn ? 1 : 0);
    gl.uniform4f(P.uInk, ink[0], ink[1], ink[2], 0); gl.uniform1f(P.uScrollPrev, prevScroll);
    gl.uniform1f(P.uGain, still ? 1 : 1 + 2.2 * struck(l, 0, 0.22) + 0.9 * struck(l, 1, 0.16) + 0.8 * struck(l, 2, 0.2));
    quad(); cur ^= 1; prevCam = now; prevScroll = scroll; reset = false; frameNo++;

    var flash = still ? 0 : 1.2 * struck(l, 0, 0.09) + 0.5 * struck(l, 1, 0.08) + 0.6 * struck(l, 2, 0.1) + 0.25 * struck(l, 4, 0.16);
    var matte = still || asp < 1.5 || asp > 2.35 || l > 0.6 ? 0 : 2.39 + (asp - 2.39) * quint((l + 0.04) / 0.5);
    kit.post(dst, RW, RH, CW, CH, { frame: frameNo, flash: flash, matte: matte, shadeY: shadeY, shade: quint((l - 3.0) / 1.2) * (1 - sat(dive / 0.5)) });
  }

  function tick(t) {
    if (phase === 'off') return;
    raf = requestAnimationFrame(tick); if (last && t - last < 11) return;                              // 120 Hz screens: an even 60
    var raw = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.05, raw);
    idle += dt; if (phase === 'hold' && idle > 20 && frameNo % 2 && last) { frameNo++; return; }         // nobody is moving: half the frames, half the power
    last = t;
    if (phase !== 'dive' && phase !== 'back' && raw < 0.2) {                                            // too slow for this computer? fewer rays, same picture
      slow += raw; if (++slowN === 24) { if (slow / 24 > (idle > 20 ? 0.045 : 0.0225) && budget > 2.6e5) budget *= Math.max(0.45, 0.0165 / (slow / 24)); slow = slowN = 0; }
    }
    if (!still) l += dt; ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-3 * dt)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-3 * dt));
    if (phase === 'intro' && l >= 3.7) { phase = 'hold'; if (cb.hero) cb.hero(); }
    if (phase === 'dive') {
      dive += dt;
      if (cb.reveal && dive > DIVE * 0.40) { var f = cb.reveal; cb.reveal = null; f(); }
      if (dive >= DIVE) { var g = cb.land; stop(); if (g) g(); return; }
    }
    if (phase === 'back') { dive -= dt; if (dive <= 0) { dive = 0; phase = 'hold'; hallOn = false; if (cb.hero) cb.hero(); } }
    draw(dt);
  }
  function stop() { phase = 'off'; cancelAnimationFrame(raf); cv.classList.remove('on'); free(); prevCam = null; }
  function run(p) { cancelAnimationFrame(raf); phase = p; last = 0; reset = true; idle = slow = slowN = 0; cv.classList.add('on'); raf = requestAnimationFrame(tick); }

  // how fast is this computer? a few frames under the loading screen decide how many rays it gets
  function probe() {
    var px = new Uint8Array(4), phone = Math.min(innerWidth, innerHeight) < 600, ms = 0, mp = 0.3;
    function run(pixels, n) {
      budget = pixels; draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      var t0 = performance.now(); for (var i = 0; i < n; i++) draw(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      mp = RW * RH / 1e6; return (performance.now() - t0) / n;
    }
    l = 5; dive = 0; ms = run(3e5, 3); if (ms < 9) ms = run(1e6, 8);          // small frames mostly measure waiting, so a quick computer gets a bigger test
    budget = Math.max(2.6e5, Math.min(phone ? 9e5 : 3.4e6, mp * 1e6 * 9 / Math.max(ms, 0.2)));
    API.info = { ms: ms, mp: mp, budget: budget }; l = 0; free(); prevCam = null; frameNo = 0;
  }

  function fail(err) { if (state === 'failed') return; state = 'failed'; if (err) console.warn('glass hero off:', err.message || err); }
  var API = {
    info: null,
    state: function () { return state; },
    playing: function () { return phase; },
    load: function (canvas) {
      if (state !== 'idle') return; state = 'loading'; cv = canvas; setTimeout(API.giveUp, 7000);
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl) return fail('no WebGL2');
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return fail('no float targets');
      gl.getExtension('OES_texture_float_linear');
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); var g = cb.land, was = phase; phase = 'off'; targets = null; fail('context lost'); if (was !== 'off' && g) g(); else if (was !== 'off' && cb.lost) cb.lost(); });
      kit = O.kit(gl); prog = kit.prog; texture = kit.texture; target = kit.target; drop = kit.drop; bind = kit.bind; quad = kit.quad; pass = kit.pass;
      var words = fetch(TITLE, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(TITLE + ' ' + r.status); return r.json(); });
      Promise.all([kit.build([['sdf', FS_SDF], ['glass', FS_GLASS]].concat(kit.finish)), words, O.code(), O.atlas()]).then(function (r) {
        title = r[1]; K = WIDTH / (title.w / 1000); hx = WIDTH / 2; hy = title.h / 2000 * K; E = title.exit.length ? [title.exit[0] / 1000 * K, title.exit[1] / 1000 * K] : [0, 0];
        A = [-0.80 * hx, 0.42 * hy]; B = [0.33 * hx, -0.36 * hy]; C = [-0.10 * hx, 0.30 * hy];
        glyphs = r[2].n; tex.text = texture(r[2].w, r[2].h, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, r[2].data, gl.NEAREST);
        tex.atlas = texture(r[3].w, r[3].h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, r[3].data, gl.LINEAR); return letters();
      }).then(function () { if (state !== 'loading') return; probe(); state = 'ready'; }).catch(fail);
    },
    giveUp: function () { if (state !== 'loading') return; if (document.hidden) setTimeout(API.giveUp, 4000); else fail('took too long'); },      // a page in a background tab stands still: that is not slow
    // o.short: start at the pull-back · o.still: one quiet frame, no camera moves · o.hero(): the name is on screen
    play: function (o) { cb = o || {}; still = !!cb.still; l = still ? 6.2 : cb.short ? 2 : 0; dive = 0; hallOn = false; run(still ? 'hold' : 'intro'); if (still && cb.hero) cb.hero(); },
    // through the O. o.reveal(): the hall is about to show · o.land(): the glass is gone
    enter: function (o) { if (phase !== 'intro' && phase !== 'hold') return false; cb = o || {}; if (l < 3.4) { l = 4.3; reset = true; } phase = 'dive'; dive = 0.0001; idle = 0; return true; },
    back: function (o) { if (state !== 'ready' || phase !== 'off') return false; cb = o || {}; if (l < 4.3) l = 4.3; dive = DIVE; run('back'); return true; },
    off: function () { if (phase !== 'off') stop(); },
    setGlow: function (c) { var m = Math.max(c[0], c[1], c[2], 0.01); cool = [c[0] / m, c[1] / m, c[2] / m]; },     // linear rgb
    point: function (x, y) { ptr.tx = x; ptr.ty = y; idle = 0; },
    // called by scene.js right after it has drawn a frame of the hall
    hall: function (c) {
      if (phase !== 'dive' && phase !== 'back') return;
      if (!hallCv) hallCv = document.createElement('canvas'); var w = 640, h = Math.max(2, Math.round(640 * c.height / c.width)); if (hallCv.width !== w || hallCv.height !== h) { hallCv.width = w; hallCv.height = h; }
      hallCv.getContext('2d').drawImage(c, 0, 0, w, h); hallNew = true;
    },
    // the glass's box on screen in the hero, for the type around it (css px from the top left)
    box: function () { var asp = innerWidth / innerHeight, D = dist(asp), p = innerHeight / (2 * Math.tan(FOV / 2) * D), y = innerHeight / 2 - 0.14 * D / 5.75 * p; return { l: innerWidth / 2 - hx * p, r: innerWidth / 2 + hx * p, t: y - hy * p, b: y + hy * p }; },
    shade: function (y) { shadeY = y; },          // where the line of type sits, 0 top … 1 bottom
    rays: function (n) { budget = n; },            // for checking the slow-computer picture: GlassHero.rays(2.6e5)
    // for checking single moments: GlassHero.peek(1.4) or GlassHero.peek(6, 1.2)
    peek: function (t, tau, n) { cancelAnimationFrame(raf); phase = tau ? 'dive' : 'hold'; cv.classList.add('on'); l = t; dive = tau || 0; reset = true; for (var i = 0; i < (n || 12); i++) draw(0); }
  };
  window.GlassHero = API;
})();
