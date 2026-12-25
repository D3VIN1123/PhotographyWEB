/* dewentao.com/3d — the passage (Dec 23 2026): from the drive in its dock to the album page, in the glass and code of the title.
   The owner's move stays (lines leave the dock, climb, close into a wall, lift away); the lines now light up rods of real glass.
   1  light runs out of the dock and along the bottom edge (trace)
   2  a square glass rod climbs from every line, turning like a screw, the hall bent inside it (FS_RODS)
   3  the rods lock into one wall. This site's own code glows behind it and spells how much of the album has arrived
   4  one move up, middle first: an ember edge burns the code into the album page (snap: a drawing of the real one) and each
      rod's foot follows right behind it. Below stands the real page: the canvas is see-through wherever there is no glass
   Plain WebGL2 on its own canvas (#passage); lamps, code and finish come from optics.js. archive.js decides when, and falls
   back to the flat lines (Trails) if this isn't ready. */
(function () {
  'use strict';
  var O = window.Optics; if (!O) return;
  var MAX = 72, DIST = 3.1, BACK = 0.30, TURN = Math.PI / 2;              // screen heights are 2 units; the front of the glass lies in the plane of the screen
  var RISE = 1.12, LIFT = 0.64, LEAD = 0.10;                      // seconds: a rod going up, going out, and how far the ember edge runs ahead of its foot

  /* ---------- shaders ---------- */
  var FS_RODS = O.HEAD + [
    '#define MAXN ' + MAX,
    'uniform sampler2D uAtlas, uHall, uPage, uPic; uniform usampler2D uText;',
    'uniform vec4 uRes;',            // w, h, aspect, frame
    'uniform vec4 uCam;',            // x, y, distance, depth of what stands behind the glass
    'uniform vec4 uRod[MAXN];',      // head, tail, turn, where the code has burnt into the page
    'uniform vec4 uN;',              // rods, width of one, number cut sharp (1, phones) or character by character (0)
    'uniform vec4 uS;',              // locked, the cover is there, page drawn, letting go
    'uniform vec4 uF, uW;',          // the cover's fit x, y, how much light it needs · the wall outside the glass: middle x, y, how far it has lit up, strength
    'uniform vec4 uC;',              // code: cell w, h, scroll, count
    'uniform vec4 uNum, uBox;',      // three digits + strength · middle x, foot y, advance, height
    'uniform vec4 uInk; uniform int uRays; out vec4 outc;',
    'const vec3 EMBER = vec3(1., .33, .10);',
    O.NOISE, O.STUDIO,
    'float glyph(int ch, vec2 q){ return textureLod(uAtlas, (vec2(float(ch & 15), float(ch >> 4)) + q) / vec2(16., 8.), 0.).r; }',
    'float digits(vec2 s){ vec2 q = (s - uBox.xy) / uBox.zw; q.x += 1.5; if (q.x < 0. || q.x >= 3. || q.y < 0. || q.y > 1.) return 0.;',
    ' int k = int(q.x); float n = k == 0 ? uNum.x : k == 1 ? uNum.y : uNum.z; return smoothstep(.44, .56, glyph(48 + int(n + .5), vec2(.5 + (fract(q.x) - .5) * .60, mix(.735, .055, q.y)))); }',
    'vec3 lin(vec3 c){ c *= c; return c * (.8 + c); }',
    // the wall of code. mid = the middle of the character at s, so a whole character is lit at once; m > 0: it belongs to the number and is never a blank
    'float code(vec2 s, float want, float sharp, out vec2 c, out vec2 mid){ vec2 q = vec2(s.x, s.y - uC.z); c = floor(q / uC.xy); vec2 f = (q - c * uC.xy) / (uC.y / 1.2); mid = (c + .5) * uC.xy + vec2(0, uC.z); if (sharp < .5) return .17;',
    ' int id = int(mod(c.x + 57. - c.y * 220. + 900000., uC.w)); int ch = int(texelFetch(uText, ivec2(id & 1023, id >> 10), 0).r); if (want > 0. && digits(mix(mid, s, uN.z)) > .3 && ch <= 32) ch = 35 + int(h21(c + 11.) * 88.);',
    ' vec2 g = vec2(f.x * .97 + .205, 1.012 - f.y * .97); return ch > 32 && g.x > 0. && g.x < 1. && g.y > 0. && g.y < 1. ? smoothstep(.40, .56, glyph(ch, g)) : 0.; }',
    'float rows(float y){ float n = vn(vec2(y * .37 + 9., y)); return .26 + 1.7 * n * n * n; }',
    'vec4 column(float x){ return uRod[clamp(int((x + uRes.z) / uN.y), 0, int(uN.x) - 1)]; }',
    // outside the glass it is the wall of the title: ember, unread, lit from the dock outwards
    'vec3 unread(vec2 s){ if (uW.w < .004) return vec3(0); vec2 c, mid; float a = code(s, 0., 1., c, mid), r = length((mid - uW.xy) * vec2(.80, 1.)), k = uW.z - r + (h21(c) - .5) * .22; if (k < 0.) return vec3(0);',
    ' return (mix(vec3(.10, .12, .16), EMBER, .55 + .45 * h11(c.y + 512.)) * rows(c.y) * .50 + EMBER * 1.8 * exp(-k * 9.)) * a * uW.w * mix(.12, 1., step(column(s.x).x, s.y)); }',
    // what stands behind the glass at a place on the screen: the hall, then lit code (the album's cover shines through it), then the page
    'vec3 ground(vec2 s, float sharp){ vec2 e = max(abs(s) - vec2(uRes.z, 1.), 0.), uv = clamp(s / vec2(uRes.z, 1.), -1., 1.) * .5 + .5; float far = exp(-dot(e, e) * 9.);',
    ' vec3 col = lin(textureLod(uHall, uv, 0.).rgb) * (1. - uS.x) * 1.1; vec2 c, mid; float a = code(s, uNum.w, sharp, c, mid), m = digits(mix(mid, s, uN.z)) * uNum.w;',
    ' float d = column(s.x).x - s.y, lit = step(0., d) * (.62 + 3.0 * exp(-d * 3.4)); vec3 ink = mix(uInk.rgb, uInk.rgb * .45 + .12, h11(c.y + 512.) * .7);',
    ' vec3 pic = lin(textureLod(uPic, mid / vec2(uRes.z, 1.) * uF.xy * .5 + .5, 0.).rgb) * uF.z; vec2 n = abs(mid - uBox.xy - vec2(0, uBox.w * .5)) / vec2(uBox.z * 1.62, uBox.w * .60); float calm = 1. - .72 * uNum.w * (1. - smoothstep(.92, 1.30, max(n.x, n.y)));',
    ' col += a * lit * calm * (ink * rows(c.y) * mix(1.05, .60, uS.y) + sqrt(pic) * pic * 9. + pic * 1.6) + ((uInk.rgb * 1.1 + .62) * a * 2.3 + uInk.rgb * .40 + .04) * m * step(0., d);',
    ' float k = (column(mid.x).w - mid.y) * .5 + (h21(c + 3.) - .5) * .11, flip = smoothstep(0., .05, k), hot = step(0., k) * exp(-max(k, 0.) * 24.);',
    ' if (uS.z > .5) col = mix(col, lin(textureLod(uPage, uv, 0.).rgb), flip) + EMBER * hot * (a * 4.5 + .10);',
    ' return col * far; }',
    'vec3 spectrum(float x){ vec3 c = clamp(vec3(1. - abs(x - .18) * 3.2, 1. - abs(x - .48) * 3.4, 1. - abs(x - .80) * 3.4), 0., 1.); c = c * c * (3. - 2. * c); c.r += .22 * sat(1. - abs(x - .98) * 6.); return c; }',
    'float turn(float up, float dn, float z){ return z * (exp(-up * 2.1) * (1. - uS.x) - exp(-dn * 2.1) * uS.w); }',
    'vec3 beyond(vec3 x, vec3 w, float sharp){ if (w.z > -.12) return vec3(0); float b = uCam.w + uN.y, t = (-b - x.z) / w.z; vec2 p = (x + w * t).xy; return ground(uCam.xy + (p - uCam.xy) * uCam.z / (uCam.z + b), sharp); }',
    'float gA, gT, gE, gL;',             // half width and twist of the rod in hand, how close its cut end is (0 … 1, + top, - foot)
    'vec3 nrm(vec3 p){ float r = (.09 + .15 * gL) * gA; vec2 e = max(abs(p.xz) - gA + r, 0.) * sign(p.xz); vec2 n = normalize(e + sign(p.xz) * 1e-6), k = p.xz / gA;',
    ' n = normalize(n + (.010 + .060 * gL) * vec2(k.x * abs(n.y), k.y * abs(n.x))); return normalize(vec3(n.x, -gT * (p.x * n.y - p.z * n.x) + gE * 1.6, n.y)); }',
    'bool rod(int i, float y, vec3 o, vec3 d, float ior, out vec3 got){ got = vec3(0); if (i < 0 || i >= int(uN.x)) return false; vec4 r = uRod[i]; float up = r.x - y, dn = y - r.y; if (up < 0. || dn < 0.) return false;',
    ' float th = turn(up, dn, r.z), W = uN.y, D = o.z + .5 * W, ph; gT = (turn(up - .01, dn + .01, r.z) - th) / .01;',
    ' gL = max(1. - uS.x, uS.w * exp(-dn * 3.2)); gA = .5 * W * mix(1., .90, gL) / (abs(cos(th)) + abs(sin(th))); gE = up < dn ? smoothstep(W * .16, 0., up) : -smoothstep(W * .16, 0., dn);',
    // turned towards the eye: one width from head to foot, in the middle of the screen as at its edges, and never outside its own column
    ' vec3 ce = vec3(o.x + ((float(i) + .5) * W - uRes.z - o.x) * D / o.z, 0, -.5 * W); ph = atan(ce.x - o.x, D); th -= ph; gA *= cos(ph) * D / o.z; float c = cos(th), s = sin(th); vec3 q = o - ce; q = vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z); vec3 v = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);',
    ' vec2 g = mix(v.xz, vec2(1e-5), lessThan(abs(v.xz), vec2(1e-5))), a = (-gA - q.xz) / g, b = (gA - q.xz) / g, lo = min(a, b), hi = max(a, b); float ta = max(lo.x, lo.y), tb = min(hi.x, hi.y); if (tb <= ta) return false;',
    ' vec3 x = q + v * ta, n = nrm(x), rf = reflect(v, n); float cs = max(-dot(v, n), 0.), F = .042 + .958 * pow(1. - cs, 5.);',
    ' #define OUT(p) vec3(c * (p).x + s * (p).z, (p).y, -s * (p).x + c * (p).z)',
    ' float fl = smoothstep(.90, .995, abs(dot(OUT(n).xz, vec2(-sin(ph), cos(ph))))); float calm = 1. - .80 * uS.w; got = min(studio(OUT(rf)), vec3(5.)) * F * mix(1.4, .10, fl) * calm; vec3 ab = vec3(1), ka = vec3(.9, .42, .22) / 1.; float T = 1. - F, way = 0.;',
    ' v = refract(v, n, 1. / ior);',
    ' for (int k = 0; k < 4; k++) { g = mix(v.xz, vec2(1e-5), lessThan(abs(v.xz), vec2(1e-5))); vec2 t = (sign(g) * gA - x.xz) / g; float m = max(min(t.x, t.y), 0.); x += v * m; way += m; ab *= exp(-m * ka); vec3 nn = -nrm(x), w = refract(v, nn, ior);',
    '  if (dot(w, w) < .01) { v = reflect(v, nn); continue; }',
    '  float Fi = .042 + .958 * pow(1. - sat(-dot(v, nn)), 5.); vec3 ww = OUT(w); got += ab * T * (1. - Fi) * (min(studio(ww), vec3(6.)) * mix(.75, .0, smoothstep(.55, .95, abs(ww.z))) * calm + beyond(OUT(x) + ce, ww, k == 0 ? 1. : 0.)); T *= Fi; if (T < .03) break; v = reflect(v, nn); }',
    // the light it carries: hottest at the tip on the way up, a last spark at the foot on the way out
    ' float e = way / W, tip = (1. - uS.x), foot = uS.w; got += e * tip * (mix(uInk.rgb, vec3(1), .55) * 2.7 * exp(-up * 34.) + uInk.rgb * (.8 * exp(-up * 6.) + .10 * exp(-up * 1.5) + .012)) + e * foot * (mix(uInk.rgb, vec3(1), .4) * 2.0 * exp(-dn * 46.) + uInk.rgb * (.42 * exp(-dn * 6.) + .06 * exp(-dn * 1.5)));',
    ' return true; }',
    'void main(){ float cover = 0.; vec3 acc = vec3(0), sum = vec3(0), got; vec3 o = vec3(uCam.xyz);',
    ' for (int j = 0; j < uRays; j++) { float lam = (float(j) + .5) / float(uRays), ior = 1.46 + .06 * lam; vec3 sp = spectrum(lam); sum += sp;',
    '  vec2 p = ((gl_FragCoord.xy - .5 + fract(vec2(.7548777, .5698403) * (float(j) + .5))) / uRes.xy * 2. - 1.) * vec2(uRes.z, 1.); vec3 d = normalize(vec3(p, 0) - o); int i = int(floor((p.x + uRes.z) / uN.y));',
    '  if (rod(i, p.y, o, d, ior, got)) { cover += 1.; acc += got * sp; } }',
    ' acc = min(acc / max(sum, vec3(1e-3)), vec3(30.)); if (!(acc.r + acc.g + acc.b < 200.)) acc = vec3(0); float open = 1. - cover / float(uRays);',
    ' if (open > 0.) acc += open * unread((gl_FragCoord.xy / uRes.xy * 2. - 1.) * vec2(uRes.z, 1.)); outc = vec4(acc, open * (1. - .55 * uW.w)); }'].join('\n');
  // the lines out of the dock: two texels per piece (from, to · arc length at both ends, start, brightness)
  var VS_LINE = O.HEAD + ['uniform sampler2D uPath; uniform vec4 uV; flat out vec2 vH; out vec2 vS;',             // uV: aspect, half width, time, speed
    'void main(){ int k = gl_VertexID / 6, c = gl_VertexID % 6; vec2 q = vec2(c == 1 || c == 2 || c == 4 ? 1. : 0., c == 2 || c == 4 || c == 5 ? 1. : -1.);',
    ' vec4 a = texelFetch(uPath, ivec2(k * 2 & 511, k * 2 >> 9), 0), b = texelFetch(uPath, ivec2((k * 2 + 1) & 511, (k * 2 + 1) >> 9), 0); vec2 e = a.zw - a.xy; float L = max(length(e), 1e-5); e /= L;',
    ' float over = (q.x * 2. - 1.) * uV.y * .15; vec2 p = mix(a.xy, a.zw, q.x) + e * over + vec2(-e.y, e.x) * q.y * uV.y; vS = vec2(mix(b.x, b.y, q.x) + over, q.y); vH = vec2((uV.z - b.z) * uV.w, b.w);',
    ' gl_Position = vec4(p.x / uV.x, p.y, 0, 1); }'].join('\n');
  var FS_LINE = O.HEAD + ['uniform vec4 uInk; uniform float uFade; flat in vec2 vH; in vec2 vS; out vec4 o;',
    'void main(){ float d = vH.x - vS.x; if (d < 0.) discard; float w = vS.y * vS.y, core = exp(-w * 60.) + .10 * exp(-w * 5.); vec3 hot = mix(uInk.rgb, vec3(1), .6);',
    ' o = vec4((hot * 6. * exp(-d * 16.) + uInk.rgb * (.9 * exp(-d * 2.2) + .16)) * core * vH.y * uFade, 0); }'].join('\n');

  /* ---------- state ---------- */
  var cv, gl, kit, prog, tex = {}, state = 'idle', glyphs = 1, tg = null, RW = 0, RH = 0, CW = 0, CH = 0, budget = 1.8e6, rays = 5, frameNo = 0;
  var raf = 0, last = 0, on = false, o = null, T = 0, rods = [], uni = new Float32Array(MAX * 4), ink = [0.2, 0.5, 1], lineN = 0, hallCv = null, hallNew = false, slow = 0, slowN = 0;
  var lock = 0, lockAt = 0, rel = 0, prog01 = 0, full = 0, ready = false, pageOn = false, stage = 0, shot = null, scroll = 0, hud = null, hudWas = '', hudY = 2, picAsp = 1.78, picGain = 1, wallY = -0.7;
  function sat(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(a, b, v) { var t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }
  function lin(hex) { var n = parseInt(String(hex).replace('#', ''), 16) || 0x5577ee, c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.pow(v / 255, 2.2); }), m = Math.max(c[0], c[1], c[2], 0.01); return c.map(function (v) { return v / m; }); }

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, full = w * h * dpr * dpr;
    var c = Math.min(1, Math.sqrt(Math.max(budget * 1.8, 1.2e6) / full)), s = Math.min(1, Math.sqrt(budget / full)), cw = Math.round(w * dpr * c), ch = Math.round(h * dpr * c), rw = Math.max(64, Math.round(w * dpr * s)), rh = Math.max(64, Math.round(h * dpr * s));
    if (tg && rw === RW && rh === RH && cw === CW && ch === CH) return;
    RW = rw; RH = rh; CW = cw; CH = ch; if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    kit.drop(tg); tg = kit.target(RW, RH);
  }

  /* ---------- the rods and the lines that feed them ---------- */
  function lay(r) {
    var W = innerWidth, H = innerHeight, asp = W / H, N = Math.max(9, Math.min(MAX, Math.round(W / (W < 760 ? 39 : 66)))), cw = W / N, i, L = [], R = [], seg = [];
    r = r || { x0: W * 0.42, x1: W * 0.58, y: H * 0.9, top: H * 0.78 }; wallY = 1 - (r.y + r.top) / H; var xm = (r.x0 + r.x1) / 2;
    rods = [];
    for (i = 0; i < N; i++) {
      var p = { x: (i + 0.5) * cw, turn: TURN * ((i + 0.5) * cw < xm ? 1 : -1), burn: -9, jit: Math.random() };
      p.off = Math.abs(p.x - xm) / Math.max(xm, W - xm);
      rods.push(p); if (p.x < r.x0) L.push(p); else if (p.x > r.x1) R.push(p); else p.pts = [[p.x, Math.min(r.y - 6, H - 8)], [p.x, H + 6]], p.d = Math.random() * 0.06;
    }
    L.reverse();                                                  // the one nearest the dock first: leaves at the dock's edge, turns highest, so no two lines cross
    [[L, -1], [R, 1]].forEach(function (g) {
      var list = g[0], dir = g[1], n = list.length, y0 = Math.min(H - 14, r.y + 10), y1 = H - 5;
      list.forEach(function (p, k) {
        var sx = dir < 0 ? r.x0 + (xm - r.x0) * (k + 0.5) / n : r.x1 - (r.x1 - xm) * (k + 0.5) / n, y = y0 + (n > 1 ? (y1 - y0) * k / (n - 1) : 0), e = Math.max(1, Math.min(8, (y - r.y) * 0.8, Math.abs(sx - p.x) / 2));
        p.pts = [[sx, r.y - 4], [sx, y - e], [sx + dir * e, y], [p.x - dir * e, y], [p.x, y + e], [p.x, H + 6]]; p.d = 0.02 + p.jit * 0.05;
      });
    });
    var speed = 3.9 * Math.max(1, asp / 1.6), end = 0;            // units per second
    rods.forEach(function (p) {
      var s = 0, q = p.pts.map(function (a) { return [(a[0] / W * 2 - 1) * asp, 1 - a[1] / H * 2]; });
      for (var j = 1; j < q.length; j++) { var l = Math.hypot(q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]); seg.push(q[j - 1][0], q[j - 1][1], q[j][0], q[j][1], s, s + l, p.d, 0.7 + 0.6 * p.jit); s += l; }
      p.at = p.d + s / speed; end = Math.max(end, p.at);
      p.up = p.off * p.off * 0.16 + p.off * 0.06 + p.jit * 0.035; p.out = p.off * 0.15 + p.jit * 0.025;
    });
    rods.forEach(function (p) { p.at = p.at * Math.min(1, 0.52 / end) + p.up; });
    var h = Math.ceil(seg.length / 4 / 512), buf = new Float32Array(512 * h * 4); buf.set(seg); lineN = seg.length / 8;
    if (tex.path) gl.deleteTexture(tex.path); tex.path = kit.texture(512, h, gl.RGBA32F, gl.RGBA, gl.FLOAT, buf, gl.NEAREST);
    lay.speed = speed * Math.max(1, end / 0.52);
  }

  /* ---------- a drawing of the album page as it stands, for the glass to bend ---------- */
  function snap(el) {
    var W = innerWidth, H = innerHeight, k = Math.min(window.devicePixelRatio || 1, 2, 2048 / Math.max(W, H)), c = document.createElement('canvas'), x, clear = /rgba\([^)]*, 0\)|transparent/;
    c.width = Math.round(W * k); c.height = Math.round(H * k); x = c.getContext('2d'); x.scale(k, k); x.fillStyle = getComputedStyle(el).backgroundColor; x.fillRect(0, 0, W, H);
    function words(node, st) {
      var s = node.nodeValue, r = document.createRange(), i, a = -1, top = 0, line = null, out = [];
      for (i = 0; i < s.length && out.length < 40; i++) {
        r.setStart(node, i); r.setEnd(node, i + 1); var b = r.getClientRects()[0]; if (!b || !b.width) continue; if (b.top > H) break;
        if (!line || Math.abs(b.top - top) > 2) { line = { x: b.left, y: b.top, h: b.height, t: '' }; out.push(line); top = b.top; }
        line.t += s[i];
      }
      if (!out.length) return;
      x.font = st.fontStyle + ' ' + st.fontWeight + ' ' + st.fontSize + ' ' + st.fontFamily; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
      x.fillStyle = st.color; x.textBaseline = 'alphabetic';
      out.forEach(function (l) { var t = st.textTransform === 'uppercase' ? l.t.toUpperCase() : l.t, m = x.measureText(t), as = m.fontBoundingBoxAscent || parseFloat(st.fontSize) * 0.9, de = m.fontBoundingBoxDescent || parseFloat(st.fontSize) * 0.25; x.fillText(t, l.x, l.y + (l.h - as - de) / 2 + as); });
    }
    (function walk(e) {
      if (e.classList && e.classList.contains('sr')) return; var b = e.getBoundingClientRect(); if (b.top > H || b.bottom < 0) return; var st = getComputedStyle(e), im = e.tagName, m;
      if (e !== el && !clear.test(st.backgroundColor)) { x.fillStyle = st.backgroundColor; x.fillRect(b.left, b.top, b.width, b.height); }
      if ((m = /^(rgba?\([^)]+\)) 0px 0px 0px 1px/.exec(st.boxShadow))) { x.strokeStyle = m[1]; x.lineWidth = 1; x.strokeRect(b.left - 0.5, b.top - 0.5, b.width + 1, b.height + 1); }
      if (parseFloat(st.borderTopWidth) && st.borderTopStyle !== 'none') { x.fillStyle = st.borderTopColor; x.fillRect(b.left, b.top, b.width, 1); }
      if (parseFloat(st.borderBottomWidth) && st.borderBottomStyle !== 'none') { x.fillStyle = st.borderBottomColor; x.fillRect(b.left, b.bottom - 1, b.width, 1); }
      try {
        if (im === 'CANVAS' || (im === 'VIDEO' && e.readyState > 1) || (im === 'IMG' && e.complete && e.naturalWidth && new URL(e.currentSrc || e.src, location.href).origin === location.origin)) x.drawImage(e, b.left, b.top, b.width, b.height);
      } catch (err) { /* a picture that can't be drawn stays black here; the real page has it */ }
      for (var n = e.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3) { if (n.nodeValue.trim()) words(n, st); } else if (n.nodeType === 1) walk(n); }
    })(el);
    return c;
  }
  function gain(c) {                                              // a dark picture gets more light, so it still shows as code
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, sum = 0, n = 0; for (var i = 0; i < d.length; i += 52, n++) { var v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; sum += v * v; }
    return Math.max(0.8, Math.min(3.2, 0.16 / Math.max(sum / n, 0.01)));
  }
  function picture(name, src, unit) {
    if (!tex[name]) tex[name] = kit.texture(4, 4, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[name]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  /* ---------- one frame ---------- */
  function draw() {
    size(); var asp = RW / RH, W = innerWidth, H = innerHeight, phone = W < 760 || H < 520, P = prog.rods, N = rods.length, i;
    if (hallNew) { picture('hall', hallCv, 1); hallNew = false; }
    for (i = 0; i < N; i++) { var p = rods[i]; uni[i * 4] = p.head; uni[i * 4 + 1] = p.tail; uni[i * 4 + 2] = p.turn; uni[i * 4 + 3] = p.burn; }
    kit.pass(P, tg.f, RW, RH);
    kit.bind(0, tex.atlas, P.uAtlas); kit.bind(1, tex.hall || tex.none, P.uHall); kit.bind(2, tex.page || tex.none, P.uPage); kit.bind(3, tex.text, P.uText); kit.bind(4, tex.pic || tex.none, P.uPic);
    var going = rel ? T - rel : 0, loose = Math.max(1 - lock, sm(0, 0.55, going)), row = Math.max(phone ? 13 : 17, H * 0.0205) / H * 2, adv = Math.min(0.50, asp * 2 * 0.88 / 3), n = Math.min(100, Math.floor(prog01 * 100 + 1e-6));
    gl.uniform4f(P.uRes, RW, RH, asp, frameNo % 4096); gl.uniform4f(P.uCam, 0.42 * Math.sin(T * 0.8 - 1.1) * Math.min(1, asp), 0.12, DIST + 7 * (1 - loose), BACK);      // shut, the wall is seen almost straight on, so it doesn't break the page up
    gl.uniform4fv(P.uRod, uni); gl.uniform4f(P.uN, N, 2 * asp / N, phone ? 1 : 0, 0);
    gl.uniform4f(P.uS, lock, tex.pic ? 1 : 0, pageOn ? 1 : 0, sm(0, 0.18, going));
    gl.uniform4f(P.uF, Math.min(1, asp / picAsp), Math.min(1, picAsp / asp), tex.pic ? picGain : 0, 0); gl.uniform4f(P.uW, 0, wallY, 0.15 + 3.4 * T, sm(0, 0.35, T) * (1 - lock)); gl.uniform4f(P.uC, row * 0.507, row, scroll, glyphs);
    gl.uniform4f(P.uNum, Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10, sm(0.45, 0.95, T)); gl.uniform4f(P.uBox, 0, 0.06 - adv * 0.6, adv, adv * 1.2);
    gl.uniform4f(P.uInk, ink[0], ink[1], ink[2], 0); gl.uniform1i(P.uRays, rays); gl.uniform4fv(P.uL, O.lamps(T * 1.5 + 2.2, ink)); kit.quad();
    var fade = 1 - sm(0.2, 0.9, lock);
    if (fade > 0 && lineN) {
      P = prog.line; gl.useProgram(P.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); kit.bind(0, tex.path, P.uPath);
      gl.uniform4f(P.uV, asp, (phone ? 9 : 11) / H * 2, T, lay.speed); gl.uniform4f(P.uInk, ink[0], ink[1], ink[2], 0); gl.uniform1f(P.uFade, fade);
      gl.bindVertexArray(tex.vao); gl.drawArrays(gl.TRIANGLES, 0, lineN * 6); gl.disable(gl.BLEND);
    }
    frameNo++; kit.post(tg, RW, RH, CW, CH, { frame: frameNo, flash: lockAt ? 0.22 * Math.exp(-(T - lockAt) / 0.14) : 0, shadeY: hudY, shade: 0.8 * sm(0.55, 1.0, T) * (1 - sm(0, 0.26, going)), fringe: 0.4 });
  }

  /* ---------- the clock ---------- */
  function rise(t) { t = sat(t); return t < 0.45 ? t * t / 0.45 * 0.62 : 0.279 + (t - 0.45) * 1.24 + (t - 0.45) * (t - 0.45) * 0.1289; }     // sets off gently, leaves the screen at speed
  function tick(now) {
    if (!on) return; raf = requestAnimationFrame(tick); if (last && now - last < 11) return;      // 120 Hz screens: an even 60
    var raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(0.045, raw), up = 0, all = true, gone = true, i, p; last = now; T += dt;
    if (raw < 0.2) { slow += raw; if (++slowN === 14) { if (slow / 14 > 0.0215) { if (rays > 3) rays = 3; else budget = Math.max(2.2e5, budget * Math.max(0.5, 0.0165 / (slow / 14))); } slow = slowN = 0; } }
    for (i = 0; i < rods.length; i++) {
      p = rods[i]; p.head = -1.1 + 2.85 * rise((T - p.at) / RISE); p.tail = rel ? -1.1 + 2.3 * rise((T - rel - p.out - LEAD) / LIFT) : -2.2; p.burn = rel ? -1.16 + 2.5 * rise((T - rel - p.out) / LIFT) : -9;
      up += sat((p.head + 1) / 2); if (p.head < 1.04) all = false; if (p.tail < 1.03) gone = false;
    }
    up /= rods.length; scroll += dt * (0.32 + 0.9 * (1 - lock)) * (1 - 0.85 * (rel ? sm(0, 0.2, T - rel) : 0));
    if (T > 0.4 && o.onClimb) { var c = o.onClimb; o.onClimb = null; c(); }
    if (all && !lockAt) lockAt = T;
    if (lockAt) lock = sm(0, 0.30, T - lockAt);
    var goal = Math.min(up, ready ? 1 : 0.92); prog01 += (goal - prog01) * Math.min(1, dt / 0.11); if (ready && all && prog01 > 0.985) prog01 = 1;
    if (prog01 >= 1 && !full) full = T;
    if (lock >= 1) {                                            // the wall is shut: one heavy job per frame, nobody sees the page being put up behind it
      if (stage === 0) { stage = 1; if (o.onWall) o.onWall(); }
      else if (stage === 1) { stage = 2; try { shot = snap(o.page()); } catch (e) { shot = null; } }
      else if (stage === 2) { stage = 3; if (shot) { picture('page', shot, 2); pageOn = true; } shot = null; if (o.onCovered) o.onCovered(); }
      else if (stage === 3 && full && T - full > 0.16) { stage = 4; rel = T; if (o.onRelease) o.onRelease(); }
    }
    say(); draw();
    if (rel && gone) { var f = o.onDone; stop(); f(); }
  }
  function say() {                                              // the line of type under the number
    if (!hud) return; var v = sm(0.55, 1.0, T) * (1 - (rel ? sm(0, 0.26, T - rel) : 0)), n = Math.round(prog01 * 4096) + ' / 4096 BLOCKS', k = v.toFixed(2) + n;
    if (k === hudWas) return; hudWas = k; hud.style.opacity = v.toFixed(3); hud.lastElementChild.textContent = n; hud.children[1].firstElementChild.style.transform = 'scaleX(' + prog01.toFixed(4) + ')';
  }
  function stop() {
    if (!on) return; on = false; cancelAnimationFrame(raf); cv.classList.remove('on'); if (hud) hud.classList.remove('on');
    kit.drop(tg); tg = null; kit.freePost(); ['page', 'hall', 'path', 'pic'].forEach(function (k) { if (tex[k]) { gl.deleteTexture(tex[k]); tex[k] = null; } }); hallCv = null;
  }
  function reset() { T = lock = lockAt = rel = prog01 = full = stage = scroll = slow = slowN = last = 0; ready = pageOn = false; shot = null; hudWas = ''; }

  var API = {
    ready: function () { return state === 'ready'; }, state: function () { return state; }, running: function () { return on; },
    load: function (canvas, line) {
      if (state !== 'idle') return; state = 'loading'; cv = canvas; hud = line;
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl || (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))) { state = 'failed'; return; }
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); state = 'failed'; if (!on) return; on = false; cancelAnimationFrame(raf); cv.classList.remove('on'); if (hud) hud.classList.remove('on'); if (o && o.onLost) o.onLost(); });
      kit = O.kit(gl); prog = kit.prog; tex.vao = gl.createVertexArray();
      Promise.all([kit.build([['rods', FS_RODS], ['line', FS_LINE, VS_LINE]].concat(kit.finish)), O.code(), O.atlas()]).then(function (r) {
        glyphs = r[1].n; tex.text = kit.texture(r[1].w, r[1].h, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, r[1].data, gl.NEAREST); tex.atlas = kit.texture(r[2].w, r[2].h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, r[2].data, gl.LINEAR);
        tex.none = kit.texture(1, 1, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]), gl.LINEAR);
        var b = budget; budget = 4e4; reset(); lay(); rods.forEach(function (p) { p.head = 0; p.tail = -2; }); draw(); budget = b; kit.drop(tg); tg = null; kit.freePost();      // the first frame of a program is the slow one: spend it now, small
        state = 'ready';
      }).catch(function (e) { state = 'failed'; console.warn('glass passage off:', e.message || e); });
    },
    // how many pixels it may trace, from what the hall measured on this computer
    setSpeed: function (i) { if (i && i.budget) { budget = Math.max(3.2e5, Math.min(3.6e6, i.budget * 2.6)); rays = i.spp > 2 ? 5 : 3; } },
    prepare: function () { if (state === 'ready' && !on) size(); },
    // o: color, rect, ready (promise), label, picture (a small canvas with the cover, or null), page() → the album element · onWall: put the page up behind the glass · onCovered · onRelease · onDone · onLost
    run: function (opt) {
      stop(); reset(); o = opt; ink = lin(o.color); on = true; lay(o.rect()); if (o.picture) { picAsp = o.picture.width / o.picture.height; picGain = gain(o.picture); picture('pic', o.picture, 4); } rods.forEach(function (p) { p.head = -1.1; p.tail = -2.2; });
      var me = opt; o.ready.then(function () { if (o === me) ready = true; });
      if (hud) { hud.innerHTML = '<span><b>READING</b>' + o.label + '</span><i><i></i></i><span></span>'; hud.style.opacity = 0; var y = 0.5 - (0.06 - Math.min(0.50, innerWidth / innerHeight * 2 * 0.88 / 3) * 0.6) / 2; hudY = y + (innerWidth < 760 ? 27 : 43) / innerHeight; hud.style.top = y * 100 + '%'; hud.classList.add('on'); }
      cv.classList.add('on'); size(); raf = requestAnimationFrame(tick);
    },
    stop: function () { stop(); o = null; },
    // the hall hands over every frame it draws
    hall: function (c) {
      if (!on || lock >= 1) return; if (!hallCv) hallCv = document.createElement('canvas'); var w = Math.min(1280, c.width), h = Math.max(2, Math.round(w * c.height / c.width));
      if (hallCv.width !== w || hallCv.height !== h) { hallCv.width = w; hallCv.height = h; } hallCv.getContext('2d').drawImage(c, 0, 0, w, h); hallNew = true;
    },
    info: function () { return { T: +T.toFixed(3), stage: stage, lock: lock, rel: rel, budget: budget, rays: rays, size: [RW, RH, CW, CH], rods: rods.length }; },
    hold: function (h) { if (h) cancelAnimationFrame(raf); else if (on) { last = 0; raf = requestAnimationFrame(tick); } }       // for checking single moments
  };
  window.GlassPassage = API;
})();
