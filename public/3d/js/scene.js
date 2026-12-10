/* dewentao.com/3d — the archive field: a dark rack of 3.5" hard drives (WebGL2, no libraries).
   One rounded-box mesh drawn instanced. Each drive = anodised metal body + a glass face over a PCB (the owner's drawing,
   painted once into a canvas texture). The selected drive (the "card", always drawn last) has its screens lit: the
   colour screen shows the album cover (image or video), the dot-matrix screen a log line. A coloured "nebula" glow
   rises from under the rack around the selected drive. Depth-of-field + bloom post pass.
   API (window.ArchiveScene): init(canvas) → bool · select(col, file, instant) · setColumns(counts) · setCover(img|video|null, hex)
   · setLog(lines) · setGlow(hex) · open() · close(cb) · plug(cb) · unplug(cb) · drag(dx, dy) · release() · spin()
   · setFrames({field, detail, plug}) · socketRect() → {x0, x1, y, top} (CSS px) · pause(bool) · state() */
(function () {
  'use strict';

  // a 3.5" drive: 101.6 × 147 × 26.1 mm → width 1.0 (local Z), height 1.447 (local Y), thickness 0.257 (local X)
  var HX = 0.1285, HY = 0.7235, HZ = 0.5, RAD = 0.03;
  var PX = HX * 2 + 0.055, PZ = HZ * 2 + 0.11;          // pitch side by side (X) and row to row (Z)
  var I0 = -26, NI = 62, R0 = -5, NR = 17;
  var FOV = 30 * Math.PI / 180, NEAR = 0.3, FAR = 80;
  var BG = [0.03, 0.03, 0.034];
  // face texture rectangles (u from the drive's left edge, v from its top), from the owner's drawing
  var SCREEN = [0.104, 0.082, 0.910, 0.394], DOTS = [0.460, 0.420, 0.900, 0.490];
  var SOCK = { hx: 0.34, hy: 0.12, hz: 0.74 }, INS = 0.3;   // socket size; how deep the drive sits in it

  /* ---------- small math ---------- */
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function damp(cur, to, k, dt) { return cur + (to - cur) * (1 - Math.exp(-k * dt)); }
  function persp(fov, asp, n, f) {
    var t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f);
    return m;
  }
  function ortho(l, r, b, t, n, f) {
    var m = new Float32Array(16);
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1;
    return m;
  }
  function lookAt(e, c, up) {
    var z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x), m = new Float32Array(16);
    m[0] = x[0]; m[4] = x[1]; m[8] = x[2];
    m[1] = y[0]; m[5] = y[1]; m[9] = y[2];
    m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
    m[12] = -dot(x, e); m[13] = -dot(y, e); m[14] = -dot(z, e); m[15] = 1;
    return m;
  }
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function xform(m, p) {
    var x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    var w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [x / w, y / w];
  }
  function qAxis(ax, ang) { var s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; }
  function qMul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function qBasis(X, Y, Z) {
    var m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2];
    var tr = m00 + m11 + m22, s;
    if (tr > 0) { s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s]; }
    if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
    s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
  }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = [-b[0], -b[1], -b[2], -b[3]]; d = -d; }
    if (d > 0.9995) {
      var r = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
      var l = Math.hypot(r[0], r[1], r[2], r[3]); return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
    }
    var th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb, a[3] * wa + b[3] * wb];
  }
  function writeModel(dst, o, q, p) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    dst[o] = 1 - 2 * (y * y + z * z); dst[o + 1] = 2 * (x * y + z * w); dst[o + 2] = 2 * (x * z - y * w); dst[o + 3] = 0;
    dst[o + 4] = 2 * (x * y - z * w); dst[o + 5] = 1 - 2 * (x * x + z * z); dst[o + 6] = 2 * (y * z + x * w); dst[o + 7] = 0;
    dst[o + 8] = 2 * (x * z + y * w); dst[o + 9] = 2 * (y * z - x * w); dst[o + 10] = 1 - 2 * (x * x + y * y); dst[o + 11] = 0;
    dst[o + 12] = p[0]; dst[o + 13] = p[1]; dst[o + 14] = p[2]; dst[o + 15] = 1;
  }
  function hash(i, r) { var s = Math.sin(i * 127.1 + r * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function hexRGB(h) {
    h = String(h || '#5577ee').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0;
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function hueShift(c, deg) {   // rotate a colour's hue (nebula: only the neighbouring hues of the main colour)
    var a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = 1 / 3, sq = Math.sqrt(k);
    var m = [cs + (1 - cs) * k, k * (1 - cs) - sq * sn, k * (1 - cs) + sq * sn];
    return [clamp(c[0] * m[0] + c[1] * m[1] + c[2] * m[2], 0, 1), clamp(c[0] * m[2] + c[1] * m[0] + c[2] * m[1], 0, 1),
            clamp(c[0] * m[1] + c[1] * m[2] + c[2] * m[0], 0, 1)];
  }

  /* ---------- shaders ---------- */
  var VS = [
    '#version 300 es',
    'layout(location=0) in vec3 aCore; layout(location=1) in vec3 aDir;',
    'layout(location=2) in mat4 iModel; layout(location=6) in vec3 iHalf; layout(location=7) in vec4 iParam;',
    'uniform mat4 uVP; uniform mat4 uLVP; uniform float uR;',
    'out vec3 vWorld; out vec3 vLocal; out vec3 vLN; out vec3 vHalf; out vec3 vAx; out vec3 vAy; out vec3 vAz;',
    'out vec4 vParam; out vec4 vLight;',
    'void main(){',
    '  vec3 n = normalize(aDir);',
    '  float r = min(uR, min(iHalf.x, min(iHalf.y, iHalf.z)) * 0.6);',
    '  vec3 p = aCore * (iHalf - r) + n * r;',
    '  vec4 w = iModel * vec4(p, 1.0);',
    '  vWorld = w.xyz; vLocal = p; vLN = n; vHalf = iHalf; vParam = iParam;',
    '  vAx = iModel[0].xyz; vAy = iModel[1].xyz; vAz = iModel[2].xyz;',
    '  vLight = uLVP * w;',
    '  gl_Position = uVP * w;',
    '}'].join('\n');

  var FS = [
    '#version 300 es',
    'precision highp float; precision highp sampler2DShadow;',
    'in vec3 vWorld; in vec3 vLocal; in vec3 vLN; in vec3 vHalf; in vec3 vAx; in vec3 vAy; in vec3 vAz;',
    'in vec4 vParam; in vec4 vLight;',
    'uniform vec3 uL; uniform vec3 uGP; uniform vec3 uCam; uniform vec3 uBg; uniform vec2 uFog; uniform float uTime;',
    'uniform sampler2DShadow uShadow; uniform float uTexel;',
    'uniform sampler2D uFace; uniform sampler2D uCover; uniform sampler2D uDot; uniform float uCoverAR; uniform float uScreen;',
    'uniform vec3 uGlow; uniform vec3 uG0; uniform vec3 uG1; uniform vec3 uG2; uniform float uGK;',
    'uniform vec4 uScr; uniform vec4 uDots;',
    'out vec4 o;',
    'float shadowAt(){',
    '  vec3 p = vLight.xyz / vLight.w * 0.5 + 0.5;',
    '  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;',
    '  float s = 0.0;',
    '  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)',
    '    s += texture(uShadow, vec3(p.xy + vec2(x, y) * uTexel * 1.5, p.z - 0.0015));',
    '  return s / 9.0;',
    '}',
    'float h1(float n){ return fract(sin(n) * 43758.5453); }',
    'float box(vec2 p, vec2 a, vec2 b, float e){ vec2 s = smoothstep(a - e, a + e, p) * (1.0 - smoothstep(b - e, b + e, p)); return s.x * s.y; }',
    'void main(){',
    '  vec3 ln = normalize(vLN);',
    '  float kind = vParam.x, sel = vParam.y, out1 = vParam.z;',
    '  vec3 N = normalize(vAx * ln.x + vAy * ln.y + vAz * ln.z);',
    '  vec3 V = normalize(uCam - vWorld);',
    '  vec3 Lg = normalize(uGP - vWorld);',
    '  float sh = shadowAt();',
    '  vec2 dd = (vWorld.xz - uGlow.xz) * vec2(0.85, 1.25);',
    '  float fall = exp(-dot(dd, dd) / 2.4);',
    '  float nz = 0.5 + 0.5 * sin(vWorld.x * 1.9 + uTime * 0.35) * sin(vWorld.z * 1.3 - uTime * 0.27);',
    '  vec3 gc = mix(mix(uG1, uG2, nz), uG0, 0.5);',
    '  float low = exp(-max(vWorld.y, 0.0) * 1.9);',
    '  vec3 glow = gc * fall * uGK * (0.2 + 2.2 * low) * (1.0 - 0.9 * out1);',   // the rack glows; a drive taken out does not
    '  vec3 col;',
    '  if (kind < -0.5 && kind > -1.5) {',
    '    col = uBg * 0.6 + gc * fall * uGK * 2.1 + gc * exp(-dot(dd, dd) / 0.6) * uGK * 1.4;',
    '    o = vec4(col, 1.0); return;',
    '  }',
    '  vec3 metal = vec3(0.30, 0.30, 0.31);',
    '  float brush = 0.93 + 0.07 * h1(floor((vLocal.z + vLocal.y * 0.02) * 900.0));',
    '  float diff = max(dot(N, uL), 0.0);',
    '  vec3 Hk = normalize(uL + V), Hg = normalize(Lg + V);',
    '  float glass = 0.0; vec3 emit = vec3(0.0); vec3 base = metal * brush;',
    '  float specK = 0.35, shin = 26.0;',
    '  if (kind < -1.5) {',
    '    base = vec3(0.12, 0.12, 0.13) * brush;',
    '    if (ln.y > 0.7) {',
    '      float slot = box(vec2(vLocal.z, vLocal.x), vec2(-vHalf.z * 0.82, -0.07), vec2(vHalf.z * 0.82, 0.07), 0.004);',
    '      float rim = box(vec2(vLocal.z, vLocal.x), vec2(-vHalf.z * 0.84, -0.085), vec2(vHalf.z * 0.84, 0.085), 0.004) - slot;',
    '      base = mix(base, vec3(0.01), slot); emit += uG0 * rim * 1.6 * uScreen;',
    '    }',
    '    if (ln.x > 0.7) {',
    '      float line = 1.0 - smoothstep(0.004, 0.009, abs(vLocal.y - 0.02));',
    '      emit += mix(uG0, vec3(1.0), 0.35) * line * (0.4 + 1.2 * uScreen) * step(abs(vLocal.z), vHalf.z * 0.8);',
    '      float pins = step(0.5, fract(vLocal.z * 28.0)) * box(vec2(vLocal.z, vLocal.y), vec2(-0.3, -0.075), vec2(0.3, -0.04), 0.002);',
    '      base = mix(base, vec3(0.55, 0.52, 0.45), pins);',
    '    }',
    '  } else if (ln.x > 0.55) {',
    '    vec2 uv = vec2((vHalf.z - vLocal.z) / (2.0 * vHalf.z), (vHalf.y - vLocal.y) / (2.0 * vHalf.y));',
    '    vec3 pcb = texture(uFace, uv).rgb;',
    '    float frame = 1.0 - box(uv, vec2(0.022, 0.016), vec2(0.978, 0.984), 0.002);',
    '    glass = 1.0 - frame;',
    '    base = mix(pcb, metal * brush, frame);',
    '    float on = sel * uScreen;',
    '    float scr = box(uv, uScr.xy, uScr.zw, 0.0015);',
    '    if (scr > 0.0 && on > 0.0) {',
    '      vec2 q = (uv - uScr.xy) / (uScr.zw - uScr.xy);',
    '      float sa = ((uScr.z - uScr.x) * 2.0 * vHalf.z) / ((uScr.w - uScr.y) * 2.0 * vHalf.y);',
    '      if (uCoverAR > sa) q.x = 0.5 + (q.x - 0.5) * sa / uCoverAR; else q.y = 0.5 + (q.y - 0.5) * uCoverAR / sa;',
    '      emit += texture(uCover, q).rgb * scr * on * 0.95;',
    '      base = mix(base, vec3(0.0), scr * on);',
    '    }',
    '    float dts = box(uv, uDots.xy, uDots.zw, 0.0015);',
    '    if (dts > 0.0 && on > 0.0) {',
    '      vec2 q = (uv - uDots.xy) / (uDots.zw - uDots.xy);',
    '      emit += texture(uDot, q).rgb * dts * on * 1.3;',
    '    }',
    '    specK = 0.55; shin = 90.0;',
    // glass glare from the light at the top-right of the page: soft diagonal streaks near that corner
    '    float dg = (1.0 - uv.x) * 0.8 + uv.y;',
    '    float facing = 0.35 + 0.65 * max(dot(N, Lg), 0.0);',
    '    emit += vec3(1.0) * glass * facing * (0.07 * exp(-pow((dg - 0.3) / 0.09, 2.0)) + 0.05 * exp(-pow((dg - 0.47) / 0.025, 2.0))) * (0.3 + 0.7 * out1);',
    '  } else {',
    '    if (ln.z > 0.75) {',
    '      for (int k = 0; k < 2; k++) {',
    '        vec2 q = vec2(vLocal.x, vLocal.y - (k == 0 ? 0.42 : -0.42) * vHalf.y);',
    '        float m = 1.0 - smoothstep(0.016, 0.021, length(q));',
    '        base = mix(base, vec3(0.06), m);',
    '        base = mix(base, vec3(0.32), m * (1.0 - smoothstep(0.0, 0.01, length(q - vec2(-0.005, 0.006)))));',
    '      }',
    '    }',
    '  }',
    '  float hemi = 0.5 + 0.5 * N.y;',
    '  vec3 lit = base * (0.05 + 0.07 * hemi + 0.33 * diff * sh);',
    '  lit += base * glow * 1.35;',
    '  lit += base * 0.55 * out1;',
    '  float sk = pow(max(dot(N, Hk), 0.0), shin) * specK * sh;',
    '  float sg = pow(max(dot(N, Hg), 0.0), 240.0) * (0.12 + 0.3 * glass);',
    '  float sheen = pow(max(dot(N, Hg), 0.0), 6.0) * 0.05 * glass;',
    '  vec3 spec = vec3(sk * 0.7 + sg + sheen);',
    '  float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);',
    '  spec += glass * fr * (0.08 + gc * fall * uGK * 0.5);',
    '  spec += glow * 0.25 * pow(max(dot(N, vec3(0.0, -1.0, 0.0)) * 0.5 + 0.5, 0.0), 2.0);',
    '  col = lit + spec + emit;',
    '  float dist = length(vWorld - uCam);',
    '  col = mix(col, uBg, smoothstep(uFog.x, uFog.y, dist) * (1.0 - out1));',
    '  o = vec4(col, 1.0);',
    '}'].join('\n');

  var SFS = '#version 300 es\nprecision mediump float;\nout vec4 o;\nvoid main(){ o = vec4(1.0); }';
  var QVS = '#version 300 es\nlayout(location=0) in vec2 aP; out vec2 vUv;\nvoid main(){ vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }';
  var BLUR = [
    '#version 300 es', 'precision highp float;', 'in vec2 vUv; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;',
    'void main(){',
    '  float w[5] = float[](0.227, 0.1945, 0.1216, 0.054, 0.0162);',
    '  vec3 c = texture(uTex, vUv).rgb * w[0];',
    '  for (int i = 1; i < 5; i++) { c += texture(uTex, vUv + uDir * float(i)).rgb * w[i]; c += texture(uTex, vUv - uDir * float(i)).rgb * w[i]; }',
    '  o = vec4(c, 1.0);',
    '}'].join('\n');
  var COMP = [
    '#version 300 es', 'precision highp float;',
    'in vec2 vUv; uniform sampler2D uColor; uniform sampler2D uBlur; uniform sampler2D uDepth;',
    'uniform float uFocus; uniform float uRange; uniform float uMax; uniform float uNear; uniform float uFar; uniform vec3 uBg;',
    'uniform float uWash; uniform float uBloom;',
    'out vec4 o;',
    'float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }',
    'void main(){',
    '  float d = lin(texture(uDepth, vUv).r);',
    '  float c = clamp(abs(d - uFocus) / uRange, 0.0, 1.0); c = c * c * (3.0 - 2.0 * c) * uMax;',
    '  vec3 b = texture(uBlur, vUv).rgb;',
    '  vec3 col = mix(texture(uColor, vUv).rgb, b, c);',
    '  col += max(b - 0.05, 0.0) * uBloom;',
    '  col = mix(col, uBg, uWash * c);',
    '  vec2 q = vUv - 0.5; col *= 1.0 - 0.35 * dot(q, q);',
    '  o = vec4(col, 1.0);',
    '}'].join('\n');

  /* ---------- the drive's face: the owner's drawing, Nothing-style (white parts on a dark board) ---------- */
  function faceCanvas() {
    var W = 1024, H = 1482, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    function D(px, py) { return [(px - 147) / 750 * W, (py - 188) / 1000 * H]; }   // drawing coordinates → canvas
    function line(pts, w, col) {
      x.beginPath(); x.lineWidth = w; x.strokeStyle = col; x.lineJoin = 'round'; x.lineCap = 'round';
      pts.forEach(function (p, i) { var d = D(p[0], p[1]); if (i) x.lineTo(d[0], d[1]); else x.moveTo(d[0], d[1]); });
      x.stroke();
    }
    function rect(a, b, fill, stroke, w) {
      var p = D(a[0], a[1]), q = D(b[0], b[1]);
      if (fill) { x.fillStyle = fill; x.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); }
      if (stroke) { x.lineWidth = w || 3; x.strokeStyle = stroke; x.strokeRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); }
    }
    function ring(cx, cy, r, w, col, fill) {
      var p = D(cx, cy), R = r / 750 * W;
      x.beginPath(); x.arc(p[0], p[1], R, 0, 6.2832);
      if (fill) { x.fillStyle = fill; x.fill(); }
      x.lineWidth = w; x.strokeStyle = col; x.stroke();
    }
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#141416'); g.addColorStop(1, '#0d0d0f');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.lineCap = 'round';
    for (var i = 0; i < 90; i++) {
      var sx = rnd() * W, sy = rnd() * H, len = 40 + rnd() * 180, hor = rnd() > 0.5;
      x.strokeStyle = 'rgba(120,120,128,' + (0.08 + rnd() * 0.1) + ')'; x.lineWidth = 1.5 + rnd() * 1.5;
      x.beginPath(); x.moveTo(sx, sy);
      var mx = hor ? sx + len : sx, my = hor ? sy : sy + len; x.lineTo(mx, my);
      x.lineTo(mx + 20, my + 20); x.stroke();
      x.fillStyle = 'rgba(150,150,158,.22)'; x.beginPath(); x.arc(sx, sy, 3.5, 0, 6.3); x.fill();
    }
    line([[165, 915], [165, 245], [196, 208], [812, 205], [828, 218]], 4, 'rgba(225,225,220,.85)');
    line([[165, 915], [280, 930]], 4, 'rgba(225,225,220,.85)');
    ring(847, 228, 23, 5, 'rgba(235,235,230,.95)', '#0b0b0c');
    ring(847, 228, 9, 3, 'rgba(160,160,160,.8)');
    var led = D(812, 252); x.fillStyle = '#ff2a2a'; x.beginPath(); x.arc(led[0], led[1], 6, 0, 6.3); x.fill();
    rect([862, 292], [897, 332], '#d9d9d4');
    rect([225, 270], [830, 582], '#060607', 'rgba(200,200,200,.45)', 4);
    rect([278, 582], [433, 608], '#dcdcd7');
    for (i = 0; i < 9; i++) rect([286 + i * 16, 590], [292 + i * 16, 604], '#9a9a94');
    for (var k = 0; k < 6; k++) {
      var x0 = 298 + k * 17;
      line([[x0, 608], [x0, 755], [x0 + 18, 800], [x0 + 18, 913]], 3.4, 'rgba(232,232,226,.9)');
    }
    rect([492, 608], [822, 678], '#060607', 'rgba(200,200,200,.45)', 4);
    rect([735, 678], [808, 698], '#dcdcd7');
    for (k = 0; k < 4; k++) {
      var xk = 748 + k * 16, yk = 928 + k * 12;
      line([[xk, 698], [xk, 840], [xk - 92, yk], [432, yk]], 3.4, 'rgba(232,232,226,.9)');
    }
    ring(240, 677, 37, 5, 'rgba(235,235,230,.95)', '#0a0a0b');
    ring(240, 677, 20, 3, 'rgba(120,120,125,.9)');
    ring(245, 797, 41, 5, 'rgba(235,235,230,.95)', '#0a0a0b');
    ring(245, 797, 22, 3, 'rgba(120,120,125,.9)');
    rect([288, 913], [432, 995], '#e7e7e2');
    for (i = 0; i < 4; i++) rect([262, 930 + i * 14], [288, 934 + i * 14], '#bdbdb7');
    for (i = 0; i < 8; i++) rect([300 + i * 16, 995], [304 + i * 16, 1008], '#bdbdb7');
    var cp = D(300, 940); x.fillStyle = '#3a3a3a'; x.font = '600 22px ui-monospace, Menlo, monospace'; x.fillText('DWT-A1', cp[0], cp[1]);
    var cq = D(300, 975); x.font = '500 16px ui-monospace, Menlo, monospace'; x.fillText('ARCHIVE CTRL', cq[0], cq[1]);
    for (k = 0; k < 8; k++) {
      var xs = 332 + k * 11, yb = 1080 + k * 6, xe = 470 + k * 24;
      line([[xs, 1008], [xs, yb], [xs + 40, yb + 30], [xe - 20, yb + 30], [xe, yb + 52], [xe, 1165]], 3, 'rgba(232,232,226,.85)');
    }
    rect([445, 1163], [655, 1188], '#cfcfca');
    for (i = 0; i < 13; i++) rect([452 + i * 15.5, 1167], [459 + i * 15.5, 1186], '#b49a5c');
    var pl = [[740, 1188], [740, 975], [848, 838], [897, 830], [897, 1188]].map(function (p) { return D(p[0], p[1]); });
    x.beginPath(); pl.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath();
    x.fillStyle = '#1b1b1e'; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(200,200,200,.35)'; x.stroke();
    if (window.DotFont) {
      var a = D(760, 1040); DotFont.draw(x, 'ARCHIVE', a[0], a[1], { pitch: 4.2, on: 'rgba(230,230,225,.75)' });
      a = D(760, 1075); DotFont.draw(x, 'DRIVE 3.5', a[0], a[1], { pitch: 4.2, on: 'rgba(230,230,225,.75)' });
      a = D(760, 1140); DotFont.draw(x, 'DW-01', a[0], a[1], { pitch: 3.2, on: 'rgba(230,230,225,.45)' });
    }
    x.fillStyle = 'rgba(220,220,215,.55)'; x.font = '500 17px ui-monospace, Menlo, monospace';
    var t = D(200, 240); x.fillText('DEWEN TAO  ·  3D ARCHIVE', t[0], t[1]);
    t = D(330, 650); x.fillText('J1', t[0], t[1]);
    t = D(500, 720); x.fillText('DOT 5x7  LOG', t[0], t[1]);
    return c;
  }

  /* ---------- state ---------- */
  var gl, cvs, progs = {}, vao, qvao, instBuf, inst, nIdx;
  var fb = {}, W = 0, H = 0, SHW = 2048;
  var slabs = [], counts = [8, 8, 8, 8, 8];
  var sel = { col: 0, file: 0 }, selSlab = -1;
  var cam = { pos: [0, 5, 8], tgt: [0, 0, 0] };
  var frames = { field: { x: -0.42, y: 0.18 }, detail: { x: -0.44, y: -0.02, h: 0.7 }, plug: { y: -0.45, h: 0.42 } };
  var card = { t: 0, mode: 'field', yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0, spin: 0, cb: null, back: 0, p: 0 };
  var tex = {}, cover = { el: null, ar: 16 / 9, video: false }, screenOn = 0;
  var glow = { pos: [0, 0, 0], c: [0.4, 0.5, 1], to: [0.4, 0.5, 1], k: 0 };
  var logState = { lines: ['', ''], t0: 0, last: -1 };
  var last = 0, running = false, paused = false, reduce = false, time = 0, lastVP = null;

  function compile(vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p: p, u: u };
  }
  function boxMesh() {
    var P = [[-1, -1], [-1, -0.414], [-1, 0], [1, 0], [1, 0.414], [1, 1]], S = P.length;
    var data = [], idx = [];
    for (var ax = 0; ax < 3; ax++) for (var s = -1; s <= 1; s += 2) {
      var u = (ax + 1) % 3, v = (ax + 2) % 3, base = data.length / 6;
      for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
        var c = [0, 0, 0], d = [0, 0, 0];
        c[ax] = s; d[ax] = s; c[u] = P[i][0]; d[u] = P[i][1]; c[v] = P[j][0]; d[v] = P[j][1];
        data.push(c[0], c[1], c[2], d[0], d[1], d[2]);
      }
      for (j = 0; j < S - 1; j++) for (i = 0; i < S - 1; i++) {
        var a = base + j * S + i, b = a + 1, cc = a + S, dd = cc + 1;
        if (s > 0) idx.push(a, b, dd, a, dd, cc); else idx.push(a, dd, b, a, cc, dd);
      }
    }
    return { data: new Float32Array(data), idx: new Uint16Array(idx) };
  }
  function makeTex(w, h, internal, format, type, filter) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function imgTex(src, mip) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  function makeFb(color, depth) {
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    return f;
  }
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    var w = Math.round(cvs.clientWidth * dpr), h = Math.round(cvs.clientHeight * dpr);
    if (w === W && h === H) return;
    W = cvs.width = w; H = cvs.height = h;
    var samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    fb.msColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fb.msColor);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, W, H);
    fb.msDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fb.msDepth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, W, H);
    fb.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, fb.msColor);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fb.msDepth);
    fb.color = makeTex(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    fb.depth = makeTex(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    fb.resolve = makeFb(fb.color, fb.depth);
    fb.bw = Math.max(1, W >> 2); fb.bh = Math.max(1, H >> 2);
    fb.b1 = makeTex(fb.bw, fb.bh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fb.f1 = makeFb(fb.b1);
    fb.b2 = makeTex(fb.bw, fb.bh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fb.f2 = makeFb(fb.b2);
  }

  /* ---------- field ---------- */
  function fieldTop(i, r) {
    var n = vnoise(i * 0.13 + 3.1, r * 0.55 + 1.7), m = vnoise(i * 0.04 + 9, r * 0.21);
    return 0.32 + 0.36 * n + 0.22 * m + 0.06 * hash(i, r);
  }
  function retarget() {
    var n = counts[sel.col] || 8, mid = (n - 1) / 2;
    for (var k = 0; k < slabs.length; k++) {
      var s = slabs[k], to = s.base;
      if (s.r === sel.col) {
        var d = Math.abs(s.i - mid);
        var ridge = 1 - clamp((d - n / 2 - 3) / 10, 0, 1);
        ridge = ridge * ridge * (3 - 2 * ridge);
        to = s.base + (1.18 + 0.08 * hash(s.i * 3, s.r) - s.base) * ridge;
        if (s.i >= 0 && s.i < n) to = 1.22 + 0.05 * hash(s.i, 7);
        if (s.i === sel.file) to = 1.5;
      } else if (Math.abs(s.r - sel.col) === 1) {
        to = s.base * 0.85;
      }
      if (Math.abs(to - s.to) > 1e-4) {
        s.to = to;
        s.delay = reduce ? 0 : Math.abs(s.i - sel.file) * 0.012 + Math.abs(s.r - sel.col) * 0.03;
      }
    }
  }
  function slabPos(s) { return [s.i * PX, s.top - HY, -s.r * PZ]; }

  /* ---------- camera ---------- */
  var YAW = 40 * Math.PI / 180, PITCH = 33 * Math.PI / 180, DIST = 7.4;
  function camBasis() {
    var f = norm([-Math.sin(YAW) * Math.cos(PITCH), -Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH)]);
    var r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    return { f: f, r: r, u: u };
  }
  function fieldCamera(anchor, aspect) {
    var b = camBasis(), t = Math.tan(FOV / 2), fr = frames.field, dist = DIST * (aspect < 1 ? 1.3 : 1);
    var a = -fr.x * dist * t * aspect, bb = -fr.y * dist * t;
    var pos = add(sub(anchor, scl(b.f, dist)), add(scl(b.r, a), scl(b.u, bb)));
    return { pos: pos, tgt: add(pos, b.f) };
  }
  function camAxes() {
    var cz = norm(sub(cam.pos, cam.tgt)), cx = norm(cross([0, 1, 0], cz)), cy = cross(cz, cx);
    return { cx: cx, cy: cy, cz: cz };
  }
  function screenPose(fr, aspect, yaw, pitch) {   // a drive placed in front of the camera, its face to us
    var a = camAxes(), t = Math.tan(FOV / 2);
    var D = (HY * 2) / (fr.h * 2 * t);
    var p = add(sub(cam.pos, scl(a.cz, D)), add(scl(a.cx, (fr.x || 0) * t * aspect * D), scl(a.cy, (fr.y || 0) * t * D)));
    var q = qBasis(a.cz, a.cy, scl(a.cx, -1));
    q = qMul(qAxis(a.cy, yaw), q);
    q = qMul(qAxis(a.cx, pitch), q);
    return { p: p, q: q, D: D, a: a };
  }

  /* ---------- textures that change: the cover (image / video) and the log screen ---------- */
  function placeholderCover(rgb) {
    var c = document.createElement('canvas'); c.width = 640; c.height = 360;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 640, 360);
    var col = 'rgb(' + rgb.map(function (v) { return Math.round(v * 200); }).join(',') + ')';
    g.addColorStop(0, '#050506'); g.addColorStop(1, col);
    x.fillStyle = g; x.fillRect(0, 0, 640, 360);
    if (window.DotFont) DotFont.draw(x, 'NO SIGNAL', 40, 290, { pitch: 5, on: 'rgba(255,255,255,.8)' });
    return c;
  }
  function uploadCover(src) {
    gl.bindTexture(gl.TEXTURE_2D, tex.cover);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { /* not ready */ }
  }
  var dotCanvas = null;
  function drawDots(now) {
    var c = dotCanvas, x = c.getContext('2d'), w = c.width, h = c.height, p = 6;
    var cols = Math.floor(w / p), rows = Math.floor(h / p);
    x.fillStyle = '#030303'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.06)';
    for (var yy = 0; yy < rows; yy++) for (var xx = 0; xx < cols; xx++) { x.beginPath(); x.arc(xx * p + p / 2, yy * p + p / 2, 1.6, 0, 6.3); x.fill(); }
    var l1 = logState.lines[0] || '', l2 = logState.lines[1] || '';
    var span = DotFont.width(l1, p), room = cols * p;
    if (span > room - p * 2) {      // scroll the first line like a ticker
      var cyc = span + room * 0.4, sp = 40;
      var off = -(((now - logState.t0) / 1000 * sp) % cyc) + p;
      DotFont.draw(x, l1, off, p, { pitch: p, r: 2.3, on: '#f4f4ef' });
      DotFont.draw(x, l1, off + cyc, p, { pitch: p, r: 2.3, on: '#f4f4ef' });
    } else DotFont.draw(x, l1, p, p, { pitch: p, r: 2.3, on: '#f4f4ef' });
    var blink = Math.floor(now / 500) % 2 ? '_' : ' ';
    DotFont.draw(x, l2 + blink, p, p * 10, { pitch: p, r: 2.3, on: '#ff3b30' });
    gl.bindTexture(gl.TEXTURE_2D, tex.dot);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }

  /* ---------- frame ---------- */
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (paused) { last = now; return; }
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; time += dt;
    resize();
    var aspect = W / H;

    for (var k = 0; k < slabs.length; k++) {
      var s = slabs[k];
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.top = damp(s.top, s.to, reduce ? 30 : 7, dt);
    }

    var anchor = add(slabPos(slabs[selSlab]), [0, HY, HZ]);
    var want = fieldCamera(anchor, aspect), b = camBasis(), dz = ease(card.t);
    want.pos = add(want.pos, add(scl(b.f, dz * 0.4), [0, dz * 0.4, 0]));
    var ck = reduce ? 40 : 4.2;
    cam.pos = [damp(cam.pos[0], want.pos[0], ck, dt), damp(cam.pos[1], want.pos[1], ck, dt), damp(cam.pos[2], want.pos[2], ck, dt)];
    cam.tgt = add(cam.pos, b.f);

    var spd = reduce ? 6 : 1;
    if (card.mode === 'opening') { card.t += dt / 1.15 * spd; if (card.t >= 1) { card.t = 1; card.mode = 'detail'; } }
    if (card.mode === 'closing') {
      if (card.back < 1) {
        card.back += dt / 0.38 * spd;
        card.yaw = damp(card.yaw, 0, 12, dt); card.pitch = damp(card.pitch, 0, 12, dt); card.spin = 0;
        if (card.back >= 1) { card.yaw = 0; card.pitch = 0; }
      } else {
        card.t -= dt / 1.0 * spd;
        if (card.t <= 0) { card.t = 0; card.mode = 'field'; fire(); }
      }
    }
    if (card.mode === 'plugging') {
      card.p += dt / 1.25 * spd;
      card.yaw = damp(card.yaw, 0, 10, dt); card.pitch = damp(card.pitch, 0, 10, dt); card.yawTo = 0; card.pitchTo = 0;
      if (card.p >= 1) { card.p = 1; card.mode = 'plugged'; fire(); }
    }
    if (card.mode === 'unplugging') {
      card.p -= dt / 0.9 * spd;
      if (card.p <= 0) { card.p = 0; card.mode = 'detail'; fire(); }
    }
    if (card.mode === 'detail') {
      if (card.spin > 0) { var st = Math.min(card.spin, dt * 2.6); card.spin -= st; card.yawTo += st; }
      card.yaw = damp(card.yaw, card.yawTo, 9, dt);
      card.pitch = damp(card.pitch, card.pitchTo, 9, dt);
    }
    var t = card.t, e = ease(t);
    var fp = { p: slabPos(slabs[selSlab]), q: [0, 0, 0, 1] };
    var dpose = screenPose(frames.detail, aspect, 0.2 + card.yaw, card.pitch);
    var lift = add(fp.p, [0, 1.4, 0]);
    var p0 = mix3(fp.p, lift, ease(clamp(t / 0.45, 0, 1)));
    var cp = mix3(p0, dpose.p, ease(clamp((t - 0.25) / 0.75, 0, 1)));
    var cq = qSlerp(fp.q, dpose.q, ease(clamp((t - 0.15) / 0.85, 0, 1)));
    // plugging: square up, move over the socket (centre, bottom of the screen), then drop in — leaving a gap
    var pl = card.p, sockY = 1, gapDrop = 0;
    if (pl > 0) {
      var pf = frames.plug;
      var hover = screenPose({ x: 0, y: pf.y + 0.12, h: pf.h }, aspect, 0, 0);
      var seat = screenPose({ x: 0, y: pf.y, h: pf.h }, aspect, 0, 0);
      var a1 = ease(clamp(pl / 0.6, 0, 1)), a2 = easeOut(clamp((pl - 0.62) / 0.38, 0, 1));
      cp = mix3(mix3(cp, hover.p, a1), seat.p, a2);
      cq = qSlerp(cq, hover.q, a1);
      sockY = 1 - easeOut(clamp((pl - 0.12) / 0.5, 0, 1));
      gapDrop = a2;
    }
    var sp = screenPose({ x: 0, y: frames.plug.y, h: frames.plug.h }, aspect, 0, 0);
    var sockP = sub(sp.p, scl(sp.a.cy, HY - INS + SOCK.hy + sockY * 1.6));
    var sockQ = sp.q;

    screenOn = damp(screenOn, 1, 3, dt);
    for (var c = 0; c < 3; c++) glow.c[c] = damp(glow.c[c], glow.to[c], 3, dt);
    glow.pos = mix3(glow.pos, [fp.p[0], 0, fp.p[2]], 1 - Math.exp(-6 * dt));
    glow.k = damp(glow.k, (1.0 - 0.35 * e) * (1 + 0.5 * gapDrop), 2.5, dt);
    if (cover.video && cover.el && cover.el.readyState >= 2) uploadCover(cover.el);
    if (window.DotFont && (now - logState.last > 60)) { logState.last = now; drawDots(now); }

    for (k = 0; k < slabs.length; k++) {
      s = slabs[k];
      var o = k * 24, pp = slabPos(s);
      if (k === selSlab) pp = [pp[0], -5, pp[2]];
      writeModel(inst, o, [0, 0, 0, 1], pp);
      inst[o + 16] = HX; inst[o + 17] = HY; inst[o + 18] = HZ;
      inst[o + 19] = 0; inst[o + 20] = 0; inst[o + 21] = 0; inst[o + 22] = s.seed;
    }
    var g = slabs.length * 24;
    writeModel(inst, g, [0, 0, 0, 1], [cam.tgt[0], -0.02, cam.tgt[2]]);
    inst[g + 16] = 80; inst[g + 17] = 0.02; inst[g + 18] = 80; inst[g + 19] = -1; inst[g + 20] = 0; inst[g + 21] = 0; inst[g + 22] = 0;
    var ci = (slabs.length + 1) * 24;
    writeModel(inst, ci, cq, cp);
    inst[ci + 16] = HX; inst[ci + 17] = HY; inst[ci + 18] = HZ;
    inst[ci + 19] = 0; inst[ci + 20] = 1; inst[ci + 21] = e; inst[ci + 22] = 0.5;
    var si = (slabs.length + 2) * 24;
    writeModel(inst, si, sockQ, sockP);
    inst[si + 16] = SOCK.hx; inst[si + 17] = SOCK.hy; inst[si + 18] = SOCK.hz;
    inst[si + 19] = -2; inst[si + 20] = 0; inst[si + 21] = 1; inst[si + 22] = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);

    var proj = persp(FOV, aspect, NEAR, FAR), view = lookAt(cam.pos, cam.tgt, [0, 1, 0]), vp = mul(proj, view);
    lastVP = vp;
    var L = norm(add(add(scl(b.r, -0.5), scl(b.f, -0.35)), [0, 1.05, 0]));
    var ax = camAxes();
    var GP = add(cam.pos, add(add(scl(ax.cx, 4.5), scl(ax.cy, 3.6)), scl(ax.cz, -1.2)));   // glare light: top-right
    var lc = add(anchor, scl(b.f, 3));
    var lview = lookAt(add(lc, scl(L, 22)), lc, [0, 1, 0]);
    var lvp = mul(ortho(-12, 12, -12, 12, 1, 50), lview);
    var g0 = glow.c, g1 = hueShift(g0, 17), g2 = hueShift(g0, -17);

    gl.bindVertexArray(vao);
    var cardOut = card.t > 0.02 || card.p > 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.shadow);
    gl.viewport(0, 0, SHW, SHW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    gl.useProgram(progs.shadow.p);
    gl.uniformMatrix4fv(progs.shadow.u.uVP, false, lvp);
    gl.uniform1f(progs.shadow.u.uR, RAD);
    gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, cardOut ? slabs.length + 1 : slabs.length + 2);
    gl.colorMask(true, true, true, true);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms);
    gl.viewport(0, 0, W, H);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var P = progs.main, U = P.u;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniformMatrix4fv(U.uLVP, false, lvp);
    gl.uniform1f(U.uR, RAD);
    gl.uniform3fv(U.uL, L); gl.uniform3fv(U.uGP, GP);
    gl.uniform3fv(U.uCam, cam.pos);
    gl.uniform3fv(U.uBg, BG);
    gl.uniform2f(U.uFog, DIST * 1.1, DIST * 3.2);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uTexel, 1 / SHW);
    gl.uniform1f(U.uCoverAR, cover.ar);
    gl.uniform1f(U.uScreen, screenOn);
    gl.uniform3fv(U.uGlow, glow.pos);
    gl.uniform3fv(U.uG0, g0); gl.uniform3fv(U.uG1, g1); gl.uniform3fv(U.uG2, g2);
    gl.uniform1f(U.uGK, glow.k * (0.92 + 0.08 * Math.sin(time * 1.3)));
    gl.uniform4fv(U.uScr, SCREEN); gl.uniform4fv(U.uDots, DOTS);
    bindTextures(U);
    gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, slabs.length + 1);
    if (!cardOut) drawOne(slabs.length + 1);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb.resolve);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(qvao);
    var B = progs.blur;
    gl.useProgram(B.p);
    gl.uniform1i(B.u.uTex, 0);
    gl.viewport(0, 0, fb.bw, fb.bh);
    gl.activeTexture(gl.TEXTURE0);
    var srcTex = fb.color;
    for (var it = 0; it < 3; it++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f1); gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform2f(B.u.uDir, (1.0 + it * 0.9) / fb.bw, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f2); gl.bindTexture(gl.TEXTURE_2D, fb.b1);
      gl.uniform2f(B.u.uDir, 0, (1.0 + it * 0.9) / fb.bh); gl.drawArrays(gl.TRIANGLES, 0, 3);
      srcTex = fb.b2;
    }
    var fieldD = Math.hypot.apply(null, sub(anchor, cam.pos));
    var C = progs.comp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(C.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.color); gl.uniform1i(C.u.uColor, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb.b2); gl.uniform1i(C.u.uBlur, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fb.depth); gl.uniform1i(C.u.uDepth, 2);
    gl.uniform1f(C.u.uFocus, fieldD + (dpose.D - fieldD) * e);
    gl.uniform1f(C.u.uRange, 2.8 - 1.6 * e);
    gl.uniform1f(C.u.uMax, 0.8 + 0.2 * e);
    gl.uniform1f(C.u.uNear, NEAR); gl.uniform1f(C.u.uFar, FAR);
    gl.uniform3fv(C.u.uBg, BG);
    gl.uniform1f(C.u.uWash, Math.min(1, 0.55 * e + 0.35 * card.p));
    gl.uniform1f(C.u.uBloom, 0.55);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (cardOut) {           // the card (and the socket) over the blurred picture, sharp
      gl.bindVertexArray(vao);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.useProgram(P.p);
      bindTextures(U);
      drawOne(slabs.length + 1);
      if (card.p > 0) drawOne(slabs.length + 2);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function bindTextures(U) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.shadowTex); gl.uniform1i(U.uShadow, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.face); gl.uniform1i(U.uFace, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.cover); gl.uniform1i(U.uCover, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.dot); gl.uniform1i(U.uDot, 3);
  }
  function drawOne(index) {
    var stride = 96, off = index * stride;
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    for (var c = 0; c < 4; c++) gl.vertexAttribPointer(2 + c, 4, gl.FLOAT, false, stride, off + c * 16);
    gl.vertexAttribPointer(6, 3, gl.FLOAT, false, stride, off + 64);
    gl.vertexAttribPointer(7, 4, gl.FLOAT, false, stride, off + 76);
    gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, 1);
    for (c = 0; c < 4; c++) gl.vertexAttribPointer(2 + c, 4, gl.FLOAT, false, stride, c * 16);
    gl.vertexAttribPointer(6, 3, gl.FLOAT, false, stride, 64);
    gl.vertexAttribPointer(7, 4, gl.FLOAT, false, stride, 76);
  }
  function fire() { if (card.cb) { var cb = card.cb; card.cb = null; cb(); } }

  /* ---------- public ---------- */
  var API = {
    init: function (canvas) {
      cvs = canvas;
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        progs.main = compile(VS, FS);
        progs.shadow = compile(VS, SFS);
        progs.blur = compile(QVS, BLUR);
        progs.comp = compile(QVS, COMP);
      } catch (err) { console.error(err); return false; }

      var mesh = boxMesh(); nIdx = mesh.idx.length;
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
      for (var r = R0; r < R0 + NR; r++) for (var i = I0; i < I0 + NI; i++) {
        var bt = fieldTop(i, r);
        slabs.push({ i: i, r: r, base: bt, top: bt, to: bt, delay: 0, seed: hash(i + 0.3, r + 0.7) });
      }
      inst = new Float32Array((slabs.length + 3) * 24);
      instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
      for (var c = 0; c < 4; c++) {
        gl.enableVertexAttribArray(2 + c); gl.vertexAttribPointer(2 + c, 4, gl.FLOAT, false, 96, c * 16); gl.vertexAttribDivisor(2 + c, 1);
      }
      gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 3, gl.FLOAT, false, 96, 64); gl.vertexAttribDivisor(6, 1);
      gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 96, 76); gl.vertexAttribDivisor(7, 1);
      qvao = gl.createVertexArray(); gl.bindVertexArray(qvao);
      var qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      fb.shadowTex = makeTex(SHW, SHW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      fb.shadow = makeFb(null, fb.shadowTex);

      tex.face = imgTex(faceCanvas(), true);
      tex.cover = imgTex(placeholderCover([0.3, 0.4, 0.9]), false);
      dotCanvas = document.createElement('canvas'); dotCanvas.width = 528; dotCanvas.height = 126;
      tex.dot = imgTex(dotCanvas, false);

      API.select(0, 0, true);
      resize();
      var st = fieldCamera(add(slabPos(slabs[selSlab]), [0, HY, HZ]), cvs.width / cvs.height);
      cam.pos = add(st.pos, [3, 4.5, 4]); cam.tgt = st.tgt;
      glow.pos = slabPos(slabs[selSlab]);
      running = true;
      requestAnimationFrame(frame);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) running = false;
        else if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
      });
      return true;
    },
    setColumns: function (c) { counts = c.slice(); retarget(); },
    select: function (col, file, instant) {
      sel.col = col; sel.file = file;
      for (var k = 0; k < slabs.length; k++) if (slabs[k].r === col && slabs[k].i === file) selSlab = k;
      retarget();
      screenOn = 0;
      if (instant) slabs.forEach(function (s) { s.top = s.to; s.delay = 0; });
    },
    setCover: function (el, fallbackHex) {
      if (!gl) return;
      if (cover.video && cover.el && cover.el !== el) { try { cover.el.pause(); } catch (e) { /* */ } }
      cover.el = null; cover.video = false;
      if (!el) { cover.ar = 16 / 9; uploadCover(placeholderCover(hexRGB(fallbackHex))); return; }
      if (el.tagName === 'VIDEO') {
        cover.el = el; cover.video = true;
        cover.ar = (el.videoWidth || 16) / (el.videoHeight || 9);
        el.addEventListener('loadedmetadata', function () { cover.ar = el.videoWidth / el.videoHeight; }, { once: true });
        uploadCover(placeholderCover(hexRGB(fallbackHex)));
        return;
      }
      cover.ar = (el.naturalWidth || 16) / (el.naturalHeight || 9);
      uploadCover(el);
    },
    setLog: function (lines) { logState.lines = lines; logState.t0 = performance.now(); },
    setGlow: function (hex) { glow.to = hexRGB(hex); },
    open: function () { if (card.mode === 'field' || card.mode === 'closing') { card.mode = 'opening'; card.back = 1; card.cb = null; } },
    close: function (cb) {
      if (card.mode === 'field') { if (cb) cb(); return; }
      card.mode = 'closing'; card.back = 0; card.cb = cb || null; card.yawTo = 0; card.pitchTo = 0; card.spin = 0; card.p = 0;
    },
    plug: function (cb) { card.mode = 'plugging'; card.cb = cb || null; card.spin = 0; },
    unplug: function (cb) {
      card.t = 1; if (card.p <= 0) card.p = 1;
      card.mode = 'unplugging'; card.cb = cb || null;
    },
    drag: function (dx, dy) {
      if (card.mode !== 'detail') return;
      card.yawTo += dx * 0.006; card.pitchTo = clamp(card.pitchTo + dy * 0.005, -0.5, 0.5);
    },
    release: function () { card.pitchTo = 0; },
    spin: function () { if (card.mode === 'detail') card.spin = Math.PI * 2; },
    setFrames: function (f) { for (var k in f) frames[k] = f[k]; },
    // where the socket is on screen (CSS px) — the data trails start from its bottom edge
    socketRect: function () {
      if (!lastVP) return null;
      var aspect = W / H, sp = screenPose({ x: 0, y: frames.plug.y, h: frames.plug.h }, aspect, 0, 0);
      var c0 = add(sub(sp.p, scl(sp.a.cy, HY - INS + SOCK.hy)), scl(sp.a.cz, SOCK.hx));
      var bl = sub(add(c0, scl(sp.a.cx, -SOCK.hz)), scl(sp.a.cy, SOCK.hy));
      var br = sub(add(c0, scl(sp.a.cx, SOCK.hz)), scl(sp.a.cy, SOCK.hy));
      var tl = add(c0, scl(sp.a.cy, SOCK.hy));
      var a = xform(lastVP, bl), b2 = xform(lastVP, br), t2 = xform(lastVP, tl);
      var cw = cvs.clientWidth, ch = cvs.clientHeight;
      return { x0: (a[0] * 0.5 + 0.5) * cw, x1: (b2[0] * 0.5 + 0.5) * cw, y: (0.5 - a[1] * 0.5) * ch, top: (0.5 - t2[1] * 0.5) * ch };
    },
    pause: function (on) { paused = !!on; if (!on) last = 0; },
    state: function () { return card.mode; }
  };
  window.ArchiveScene = API;
})();
