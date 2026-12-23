/* dewentao.com/3d — the archive field: a dark rack of 3.5" hard drives (WebGL2, no libraries).
   One rounded-box mesh drawn instanced (each instance has its own size, corner radius, which edges are rounded, and a
   texture rectangle). The rack's drives are one box each wearing a picture of the drive (DriveModel.lodCanvas). The
   selected drive (the "card") is built from ~80 real parts (js/drive.js): metal body + rim + inner border, logic board,
   flex cables, controller, shield cans, glass panel, screens and aluminium plates standing on the glass; its colour
   screen shows the album cover (image or video), its dot-matrix screen a log line. Plugging in, it drops into a dock
   (also parts). A coloured "nebula" glow rises from under the rack around the selected drive. Depth-of-field + bloom.
   API (window.ArchiveScene): init(canvas) → bool · select(col, file, instant) · setColumns(counts) · setCover(img|video|null, hex)
   · setLog(lines) · setGlow(hex) · open() · close(cb) · plug(cb) · unplug(cb) · drag(dx, dy) · release() · spin()
   · setFrames({field, detail, plug}) · socketRect() → {x0, x1, y, top} (CSS px) · pause(bool) · state() */
(function () {
  'use strict';

  var DM = window.DriveModel;
  // a 3.5" drive: 101.6 × 147 × 26.1 mm → width 1.0 (local Z), height 1.447 (local Y), thickness 0.257 (local X)
  var HX = DM.HX, HY = DM.HY, HZ = DM.HZ, RAD = 0.03;
  var PX = HX * 2 + 0.055, PZ = HZ * 2 + 0.11;          // pitch side by side (X) and row to row (Z)
  var I0 = -26, NI = 62, R0 = -5, NR = 17;
  var FOV = 30 * Math.PI / 180, NEAR = 0.3, FAR = 80;
  var BG = [0.03, 0.03, 0.034];
  var INS = 0.3;                                         // how deep the drive sits in the dock
  var PLUG_YAW = -0.34, PLUG_PITCH = 0.2;                // the dock is seen turned a little and from a little above
  var STRIDE = 32;                                       // floats per instance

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
  function inHull(p, x, y) {          // point in the convex hull of a few points (monotone chain, then same-side test)
    p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], hi = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], p[i]) <= 0) hi.pop(); hi.push(p[i]); }
    var h = lo.slice(0, -1).concat(hi.slice(0, -1));
    for (i = 0; i < h.length; i++) if (cr(h[i], h[(i + 1) % h.length], [x, y]) < 0) return false;
    return h.length > 2;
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
  // instance: model (3–6) · half size (7) · kind, selected, out, seed (8) · radius + which axes are rounded (9)
  // · texture rectangle on the +x face, or a screen's active area (10) · extra (11: LED pattern)
  var VS = `#version 300 es
layout(location=0) in vec3 aCore; layout(location=1) in vec3 aDir; layout(location=2) in vec3 aFace;
layout(location=3) in mat4 iModel; layout(location=7) in vec3 iHalf; layout(location=8) in vec4 iParam;
layout(location=9) in vec4 iRM; layout(location=10) in vec4 iUV; layout(location=11) in float iW;
uniform mat4 uVP; uniform mat4 uLVP;
out vec3 vWorld; out vec3 vLocal; out vec3 vLN; out vec3 vHalf; out vec3 vAx; out vec3 vAy; out vec3 vAz;
flat out vec4 vParam; flat out vec4 vUV; flat out float vW; out vec4 vLight;
void main(){
  vec3 m = iRM.yzw;
  vec3 hm = mix(vec3(1e3), iHalf, m);
  float r = min(iRM.x, min(hm.x, min(hm.y, hm.z)));
  vec3 dm = aDir * m; float L = length(dm);
  vec3 p = aCore * (iHalf - r * m) + (L > 1e-4 ? dm / L * r : vec3(0.0));
  vec3 n = (dot(abs(aFace), m) > 0.5 && L > 1e-4) ? dm / L : aFace;
  vec4 w = iModel * vec4(p, 1.0);
  vWorld = w.xyz; vLocal = p; vLN = n; vHalf = iHalf; vParam = iParam; vUV = iUV; vW = iW;
  vAx = iModel[0].xyz; vAy = iModel[1].xyz; vAz = iModel[2].xyz;
  vLight = uLVP * w;
  gl_Position = uVP * w;
}`;

  var FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vWorld; in vec3 vLocal; in vec3 vLN; in vec3 vHalf; in vec3 vAx; in vec3 vAy; in vec3 vAz;
flat in vec4 vParam; flat in vec4 vUV; flat in float vW; in vec4 vLight;
uniform vec3 uL; uniform vec3 uGP; uniform vec3 uCam; uniform vec3 uBg; uniform vec2 uFog; uniform float uTime;
uniform sampler2DShadow uShadow; uniform float uTexel;
uniform sampler2D uAtlas; uniform sampler2D uCover; uniform sampler2D uDot; uniform sampler2D uLod;
uniform float uCoverAR; uniform float uScreen; uniform float uDock; uniform vec4 uBack;
uniform vec3 uGlow; uniform vec3 uG0; uniform vec3 uG1; uniform vec3 uG2; uniform float uGK;
out vec4 o;
float shadowAt(){
  vec3 p = vLight.xyz / vLight.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float s = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
    s += texture(uShadow, vec3(p.xy + vec2(x, y) * uTexel * 1.5, p.z - 0.0012));
  return s / 9.0;
}
float h1(float n){ return fract(sin(n) * 43758.5453); }
float box(vec2 p, vec2 a, vec2 b, float e){ vec2 s = smoothstep(a - e, a + e, p) * (1.0 - smoothstep(b - e, b + e, p)); return s.x * s.y; }
vec3 envAt(vec3 R, vec3 Lg, vec3 tint){
  float t = smoothstep(-0.25, 0.9, R.y);
  return vec3(0.012) + vec3(0.12) * t + vec3(0.9) * pow(max(dot(R, Lg), 0.0), 24.0) + tint * smoothstep(0.3, -0.7, R.y);
}
float streaks(vec2 uv){ float dg = (1.0 - uv.x) * 0.8 + uv.y; return 0.07 * exp(-pow((dg - 0.3) / 0.09, 2.0)) + 0.05 * exp(-pow((dg - 0.47) / 0.025, 2.0)); }
void main(){
  vec3 ln = normalize(vLN);
  float kind = vParam.x, sel = vParam.y, out1 = vParam.z;
  vec3 N = normalize(vAx * ln.x + vAy * ln.y + vAz * ln.z);
  vec3 V = normalize(uCam - vWorld);
  vec3 Lg = normalize(uGP - vWorld);
  vec2 dd = (vWorld.xz - uGlow.xz) * vec2(0.85, 1.25);
  float fall = exp(-dot(dd, dd) / 2.4);
  float nz = 0.5 + 0.5 * sin(vWorld.x * 1.9 + uTime * 0.35) * sin(vWorld.z * 1.3 - uTime * 0.27);
  vec3 gc = mix(mix(uG1, uG2, nz), uG0, 0.5);
  if (kind < -0.5) {
    o = vec4(uBg * 0.6 + gc * fall * uGK * 2.1 + gc * exp(-dot(dd, dd) / 0.6) * uGK * 1.4, 1.0); return;
  }
  int K = int(kind + 0.5);
  if ((K == 1 || K == 11 || K == 12 || K == 22) && vW > 9.5) {   // chamfered plate: cut the corner (w = corner + 10 × size in 0.1 mm)
    float cn = mod(vW, 10.0), cc = floor(vW / 10.0) * 0.00098425;
    float sz = cn < 2.5 ? vLocal.z + vHalf.z : vHalf.z - vLocal.z;
    float sy = (cn > 1.5 && cn < 3.5) ? vHalf.y - vLocal.y : vLocal.y + vHalf.y;
    if (sz + sy < cc) discard;
  }
  bool front = ln.x > 0.7;
  bool hasUV = vUV.z > vUV.x;
  vec2 fuv = vec2((vHalf.z - vLocal.z) / (2.0 * vHalf.z), (vHalf.y - vLocal.y) / (2.0 * vHalf.y));
  vec2 auv = mix(vUV.xy, vUV.zw, fuv);
  vec3 R = reflect(-V, N);
  if (K == 3) {                                   // the glass panel (drawn last, blended, premultiplied)
    float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    float hl = pow(max(dot(N, normalize(Lg + V)), 0.0), 320.0) * 0.7 + pow(max(dot(N, normalize(uL + V)), 0.0), 220.0) * 0.25;
    float st = front ? streaks(fuv) * 1.3 * (0.4 + 0.6 * out1) * (0.35 + 0.65 * max(dot(N, Lg), 0.0)) : 0.0;
    float side = front ? 0.0 : 1.0;
    // edge catch-light: a hairline where the glass's bevel meets the light, brighter towards the top-right
    vec2 ed = min(fuv, 1.0 - fuv) * vec2(2.0 * vHalf.z, 2.0 * vHalf.y) / 0.0098425;   // distance to the edge in mm
    float edge = front ? (1.0 - smoothstep(0.15, 0.6, min(ed.x, ed.y))) * (0.25 + 0.75 * (1.0 - fuv.x) * (1.0 - fuv.y)) : 0.0;
    float sky = front ? 0.035 * smoothstep(1.0, 0.0, fuv.y) * (0.4 + 0.6 * (1.0 - fuv.x)) : 0.0;          // soft reflection of the room
    vec3 c = vec3(1.0) * (hl + st + edge * 0.55 + sky) + envAt(R, Lg, vec3(0.0)) * fr * 0.3 + vec3(0.2, 0.27, 0.25) * side * 0.3;
    o = vec4(c, clamp(0.1 + fr * 0.3 + side * 0.55 + st + edge * 0.4 + sky, 0.0, 0.95)); return;
  }
  float sh = shadowAt();
  float low = exp(-max(vWorld.y, 0.0) * 1.9);
  vec3 glow = gc * fall * uGK * (0.2 + 2.2 * low) * (1.0 - 0.9 * out1);
  float brush = 0.93 + 0.07 * h1(floor((vLocal.z + vLocal.y * 0.02) * 900.0));
  vec3 base = vec3(0.3); float met = 0.0, shin = 30.0, specK = 0.3;
  vec3 emit = vec3(0.0);
  if (K == 0) {                                   // a drive in the rack: one box with the drive's picture on its face
    base = vec3(0.30) * brush; met = 0.45; shin = 40.0;
    if (front) {
      base = texture(uLod, fuv).rgb; met = 0.1; shin = 90.0; specK = 0.45;
      if (sel > 0.0) {                            // the selected drive in the hall: cover + log on the same box's screens
        vec4 sr = vec4(10.8 / 101.6, 10.8 / 147.0, 90.8 / 101.6, 52.8 / 147.0);
        float scr = box(fuv, sr.xy, sr.zw, 0.0015);
        if (scr > 0.0) {
          vec2 q = (fuv - sr.xy) / (sr.zw - sr.xy), sz = (sr.zw - sr.xy) * vec2(101.6, 147.0);
          float sa = sz.x / sz.y;
          if (uCoverAR > sa) q.x = 0.5 + (q.x - 0.5) * sa / uCoverAR; else q.y = 0.5 + (q.y - 0.5) * uCoverAR / sa;
          base = mix(base, vec3(0.012), scr); emit += texture(uCover, q).rgb * scr * uScreen * 0.95;
        }
        vec4 dr = vec4(45.2 / 101.6, 62.2 / 147.0, 91.4 / 101.6, 72.2 / 147.0);
        float dts = box(fuv, dr.xy, dr.zw, 0.0015);
        if (dts > 0.0) { base = mix(base, vec3(0.01), dts); emit += texture(uDot, (fuv - dr.xy) / (dr.zw - dr.xy)).rgb * dts * uScreen * 1.3; }
      }
      float g = box(fuv, vec2(0.043, 0.03), vec2(0.957, 0.97), 0.002);
      emit += vec3(1.0) * g * streaks(fuv) * (0.35 + 0.65 * max(dot(N, Lg), 0.0)) * 0.8;
    }
  } else if (K == 1) {                            // aluminium (plates, lens rings, lid, rims)
    base = vec3(0.66, 0.665, 0.67) * brush; met = 0.85; shin = 70.0; specK = 0.45;
    if (front && hasUV) base = texture(uAtlas, auv).rgb;
  } else if (K == 2) {                            // logic board
    base = vec3(0.07, 0.072, 0.078); if (front) base = texture(uAtlas, auv).rgb; met = 0.05; shin = 60.0; specK = 0.35;
  } else if (K == 4) {                            // flex cable
    base = vec3(0.8, 0.79, 0.75); if (front && hasUV) base = texture(uAtlas, auv).rgb; shin = 24.0; specK = 0.22;
  } else if (K == 5) {                            // black plastic / chip substrate
    base = vec3(0.028); if (front && hasUV) base = texture(uAtlas, auv).rgb; shin = 36.0; specK = 0.3;
  } else if (K == 6) {                            // colour screen
    base = vec3(0.012); shin = 160.0; specK = 0.7;
    if (front) {
      float scr = box(fuv, vUV.xy, vUV.zw, 0.0015), on = sel * uScreen;
      if (scr > 0.0 && on > 0.0) {
        vec2 q = (fuv - vUV.xy) / (vUV.zw - vUV.xy);
        float sa = ((vUV.z - vUV.x) * 2.0 * vHalf.z) / ((vUV.w - vUV.y) * 2.0 * vHalf.y);
        if (uCoverAR > sa) q.x = 0.5 + (q.x - 0.5) * sa / uCoverAR; else q.y = 0.5 + (q.y - 0.5) * uCoverAR / sa;
        emit += texture(uCover, q).rgb * scr * on * 0.95;
      }
    }
  } else if (K == 7) {                            // dot-matrix screen
    base = vec3(0.01); shin = 140.0; specK = 0.6;
    if (front) {
      float dts = box(fuv, vUV.xy, vUV.zw, 0.0015), on = sel * uScreen;
      emit += texture(uDot, (fuv - vUV.xy) / (vUV.zw - vUV.xy)).rgb * dts * on * 1.3;
    }
  } else if (K == 8) {                            // shield can
    base = vec3(0.55) * brush; if (front && hasUV) base = texture(uAtlas, auv).rgb; met = 0.8; shin = 40.0; specK = 0.4;
  } else if (K == 9) {                            // gold
    base = vec3(0.83, 0.63, 0.32); met = 1.0; shin = 50.0; specK = 0.5;
  } else if (K == 10) {                           // LEDs: 0 steady · 1 breathing · 2 activity · 3 nebula colour
    vec3 lc = vec3(1.0, 0.17, 0.1); float I = 0.9;
    if (vW > 0.5 && vW < 1.5) I = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * 2.2));
    else if (vW > 1.5 && vW < 2.5) I = 0.15 + step(0.5, h1(floor(uTime * 9.0) + vLocal.z * 97.0));
    else if (vW > 2.5) { lc = mix(uG0, vec3(1.0), 0.3); I = 0.55 + 0.45 * sin(uTime * 1.6); }
    base = lc * 0.15; emit += lc * I; shin = 80.0;
  } else if (K == 22) {                           // flat colour, as drawn by the owner (shell, rim, capacitors, pads…)
    base = vUV.rgb; met = 0.0; shin = 40.0; specK = 0.25;
  } else if (K == 11) {                           // white cover plate (Nothing)
    base = vec3(0.86, 0.855, 0.84); if (front && hasUV) base = texture(uAtlas, auv).rgb; shin = 28.0; specK = 0.25;
  } else if (K == 20 || K == 21) {                // glyph lights: a white diffuser glowing; the coil carries a glyph ring
    float I = (0.62 + 0.18 * sin(uTime * 1.3)) * (0.7 + 0.6 * uDock) * sel;
    vec3 wc = vec3(1.0, 0.98, 0.94);
    if (K == 20) {
      float ac = abs(vLocal.y) / vHalf.y;
      base = vec3(0.9); emit += wc * I * (1.0 - 0.45 * ac * ac) * (front ? 1.0 : 0.55); shin = 40.0; specK = 0.2;
    } else {
      base = vec3(0.86); if (front && hasUV) base = texture(uAtlas, auv).rgb; shin = 30.0; specK = 0.25;
      if (front) {
        float rr = length(vLocal.zy) / vHalf.y;
        float ring = smoothstep(0.895, 0.912, rr) * (1.0 - smoothstep(0.963, 0.978, rr));
        float arc = 0.5 + 0.5 * cos(atan(vLocal.z, vLocal.y) - uTime * 1.1);
        emit += wc * ring * I * (0.55 + 0.45 * arc);
      }
    }
  } else if (K == 12) {                           // graphite anodised (inner border, dock)
    base = vec3(0.08, 0.082, 0.088) * brush; met = 0.55; shin = 50.0; specK = 0.35;
    if (front && hasUV) base = texture(uAtlas, auv).rgb;
  } else if (K == 13) {                           // the body: aluminium, stickers on the back
    base = vec3(0.34) * brush; met = 0.75; shin = 45.0; specK = 0.4;
    if (ln.x < -0.7) {
      vec2 buv = vec2((vLocal.z + vHalf.z) / (2.0 * vHalf.z), (vHalf.y - vLocal.y) / (2.0 * vHalf.y));
      base = texture(uAtlas, mix(uBack.xy, uBack.zw, buv)).rgb;
      vec2 mm = buv * vec2(101.6, 147.0);
      float stk = max(box(mm, vec2(12.0, 30.0), vec2(90.0, 62.0), 0.05), box(mm, vec2(58.0, 88.0), vec2(91.0, 129.0), 0.05));
      met = mix(0.7, 0.0, stk); shin = mix(45.0, 18.0, stk); specK = mix(0.4, 0.15, stk);
    }
    if (abs(ln.z) > 0.75) {
      for (int k = 0; k < 2; k++) {
        vec2 q = vec2(vLocal.x, vLocal.y - (k == 0 ? 0.42 : -0.42) * vHalf.y);
        float m = 1.0 - smoothstep(0.016, 0.021, length(q));
        base = mix(base, vec3(0.06), m);
        base = mix(base, vec3(0.32), m * (1.0 - smoothstep(0.0, 0.01, length(q - vec2(-0.005, 0.006)))));
      }
    }
  } else if (K == 14) {                           // red anodised
    base = vec3(0.72, 0.09, 0.07); met = 0.45; shin = 40.0; specK = 0.4;
  } else if (K == 16) {                           // screws
    base = vec3(0.42); met = 0.9; shin = 60.0; specK = 0.5;
    if (front) {
      vec2 q = vLocal.zy / vHalf.y;
      float cr = max(box(q, vec2(-0.55, -0.12), vec2(0.55, 0.12), 0.04), box(q, vec2(-0.12, -0.55), vec2(0.12, 0.55), 0.04));
      base *= 1.0 - 0.8 * cr;
    }
  } else if (K == 19) {                           // dock light strips: data running along them
    base = vec3(0.02); shin = 80.0;
    float flow = 0.45 + 0.55 * smoothstep(0.55, 1.0, fract(vLocal.z * 5.0 - uTime * 1.8));
    emit += mix(uG0, vec3(1.0), 0.2) * uDock * flow * 1.4;
  }
  float diff = max(dot(N, uL), 0.0), hemi = 0.5 + 0.5 * N.y;
  vec3 env = envAt(R, Lg, gc * fall * uGK * 0.6 * (1.0 - 0.7 * out1));
  vec3 dif = base * (1.0 - met * 0.75);
  vec3 col = dif * (0.05 + 0.07 * hemi + 0.33 * diff * sh) + dif * glow * 1.35 + dif * 0.5 * out1;
  col += base * met * env * (0.55 + 0.45 * out1);
  float sk = pow(max(dot(N, normalize(uL + V)), 0.0), shin) * specK * sh;
  float sg = pow(max(dot(N, normalize(Lg + V)), 0.0), shin * 2.5) * specK * 0.7;
  col += vec3(sk * 0.6 + sg) * mix(vec3(1.0), base * 1.4, met * 0.5);
  col += env * pow(1.0 - max(dot(N, V), 0.0), 5.0) * 0.25 * (1.0 - met);
  col += glow * 0.25 * pow(max(-N.y * 0.5 + 0.5, 0.0), 2.0);
  col += emit;
  if (K == 22 || K == 2 || K == 4) {              // keep the drawing's colours: mostly flat light, a little shape and gloss
    col = base * (0.78 + 0.32 * diff * sh - 0.08 * (1.0 - hemi)) * mix(1.0, 0.55, 1.0 - out1) + base * glow * 1.35
        + vec3(sk * 0.5 + sg * 0.8) + emit;
  }
  float dist = length(vWorld - uCam);
  col = mix(col, uBg, smoothstep(uFog.x, uFog.y, dist) * (1.0 - out1));
  o = vec4(col, 1.0);
}`;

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

  /* ---------- state ---------- */
  var gl, cvs, progs = {}, vao, qvao, instBuf, inst, nIdx, nIdxLow;
  var fb = {}, W = 0, H = 0, SHW = 2048;
  var slabs = [], counts = [8, 8, 8, 8, 8];
  var parts = null, dockParts = null, glassParts = null, iCard = 0, iDock = 0, iGlass = 0, nInst = 0;
  var sel = { col: 0, file: 0 }, selSlab = -1;
  var cam = { pos: [0, 5, 8], tgt: [0, 0, 0] };
  var intro = { on: 0, t: 0, from: null, mid: false };
  var frames = { field: { x: -0.42, y: 0.18 }, detail: { x: -0.44, y: -0.02, h: 0.7 }, plug: { y: -0.45, h: 0.42 } };
  var card = { t: 0, mode: 'field', yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0, spin: 0, cb: null, back: 0, p: 0, c: 0 };
  var tex = {}, cover = { el: null, ar: 16 / 9, video: false }, screenOn = 0, dockOn = 0;
  var glow = { pos: [0, 0, 0], c: [0.4, 0.5, 1], to: [0.4, 0.5, 1], k: 0 };
  var logState = { lines: ['', ''], t0: 0, last: -1 };
  var dockPose = null;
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
  function boxMesh(P) {   // per vertex: core corner, rounding direction, face normal
    var S = P.length, data = [], idx = [];
    for (var ax = 0; ax < 3; ax++) for (var s = -1; s <= 1; s += 2) {
      var u = (ax + 1) % 3, v = (ax + 2) % 3, base = data.length / 9;
      for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
        var c = [0, 0, 0], d = [0, 0, 0], f = [0, 0, 0];
        c[ax] = s; d[ax] = s; f[ax] = s; c[u] = P[i][0]; d[u] = P[i][1]; c[v] = P[j][0]; d[v] = P[j][1];
        data.push(c[0], c[1], c[2], d[0], d[1], d[2], f[0], f[1], f[2]);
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
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      var ext = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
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

  /* ---------- instances ---------- */
  function qRot(q, v) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    var tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  }
  var NOUV = [0, 0, 0, 0];
  function put(k, q, p, half, kind, selF, out, seed, r, m, uv, w) {
    var o = k * STRIDE;
    writeModel(inst, o, q, p);
    inst[o + 16] = half[0]; inst[o + 17] = half[1]; inst[o + 18] = half[2];
    inst[o + 19] = kind; inst[o + 20] = selF; inst[o + 21] = out; inst[o + 22] = seed;
    inst[o + 23] = r; inst[o + 24] = m[0]; inst[o + 25] = m[1]; inst[o + 26] = m[2];
    inst[o + 27] = uv[0]; inst[o + 28] = uv[1]; inst[o + 29] = uv[2]; inst[o + 30] = uv[3];
    inst[o + 31] = w || 0;
  }
  function putParts(first, list, q, p, out, selF) {
    for (var i = 0; i < list.length; i++) {
      var pt = list[i], pq = pt.a ? qMul(q, qAxis([1, 0, 0], pt.a)) : q;
      put(first + i, pq, add(p, qRot(q, pt.c)), pt.h, pt.k, selF, out, 0.5, pt.r, pt.m, pt.uv || NOUV, pt.w);
    }
  }
  var ONE = [1, 1, 1];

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
        if (s.i === sel.file) to = 1.92;                 // high enough to show the colour screen's bottom border (owner)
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
  function fieldCamera(anchor, aspect, frame) {
    var b = camBasis(), t = Math.tan(FOV / 2), fr = frame || frames.field, dist = DIST * 0.9 * (aspect < 1 ? 1.3 : 1);   // 0.9: the hall 10 % closer (owner, Dec 12)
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
      DotFont.draw(x, l1, off, p * 1.5, { pitch: p, r: 2.3, on: '#f4f4ef' });
      DotFont.draw(x, l1, off + cyc, p * 1.5, { pitch: p, r: 2.3, on: '#f4f4ef' });
    } else DotFont.draw(x, l1, p, p * 1.5, { pitch: p, r: 2.3, on: '#f4f4ef' });
    var blink = Math.floor(now / 500) % 2 ? '_' : ' ';
    DotFont.draw(x, l2 + blink, p, p * 10.5, { pitch: p, r: 2.3, on: '#ff3b30' });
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
      s.top = damp(s.top, s.to, reduce ? 30 : intro.on ? 3.2 : 7, dt);
    }

    var anchor = add(slabPos(slabs[selSlab]), [0, HY, HZ]);
    var want = fieldCamera(anchor, aspect), b = camBasis(), dz = ease(card.t);
    want.pos = add(want.pos, add(scl(b.f, dz * 0.4), [0, dz * 0.4, 0]));
    var ck = reduce ? 40 : 4.2;
    if (intro.on === 1) { intro.on = 2; intro.t = 0; intro.from = intro.mid ? add(fieldCamera(anchor, aspect, { x: 0, y: 0.06 }).pos, scl(b.f, -9)) : add(want.pos, add(scl(b.f, -7.5), [0, 3.2, 0])); }
    if (intro.on === 2) {            // fly-in after the loading screen: one long eased glide down into the hall
      intro.t += dt / 2.6;
      var ip = clamp(intro.t, 0, 1), ie = 1 - Math.pow(1 - ip, 3) * (1 - ip * 0.35);   // soft start, long settle
      cam.pos = mix3(intro.from, want.pos, ie);
      if (ip >= 1) intro.on = 0;
    } else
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
      // Dec 13 2026 — one clock (card.c, seconds): lift out of the rack (0–1.3) while it already glides over the dock,
      // then drops in (0.35–4.15) — the original move, only calmer. A full turn showing the back was tried the same day
      // and taken out by the owner (too much motion). card.c runs 1/0.75 fast: the whole hand-off is 25 % shorter.
      card.c += dt * spd / 0.75;
      if (card.t < 1) card.t = Math.max(card.t, Math.min(1, card.c / 1.3));
      card.yaw = damp(card.yaw, 0, 10, dt); card.pitch = damp(card.pitch, 0, 10, dt); card.yawTo = 0; card.pitchTo = 0;
      card.p = clamp((card.c - (card.fromDetail ? 0 : 0.35)) / 3.8, 0, 1);
      if (card.p >= 1) { card.p = 1; card.mode = 'plugged'; card.seat = time; fire(); }
    }
    if (card.mode === 'unplugging') {
      card.p -= dt / 0.9 * spd;
      if (card.home) card.t = Math.max(0, card.t - dt / 1.1 * spd);     // back to the rack in one move
      if (card.p <= 0) {
        card.p = 0;
        if (card.home) { card.home = false; card.mode = 'closing'; card.back = 1; } else { card.mode = 'detail'; fire(); }
      }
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
    // plugging: turn to the dock's angle, move over it (centre, bottom of the screen), then drop in
    var pl = card.p, sockY = 1, gapDrop = 0;
    var seat = screenPose({ x: 0, y: frames.plug.y, h: frames.plug.h }, aspect, PLUG_YAW, PLUG_PITCH);
    var up = qRot(seat.q, [0, 1, 0]);
    if (pl > 0) {
      var hover = { p: add(seat.p, scl(up, INS + 0.08)), q: seat.q };
      var a1 = ease(clamp(pl / 0.6, 0, 1)), a2 = easeOut(clamp((pl - 0.62) / 0.38, 0, 1));   // glide over the slot · drop in
      cp = mix3(mix3(cp, hover.p, a1), seat.p, a2);
      cq = qSlerp(cq, hover.q, a1);
      sockY = 1 - easeOut(clamp((pl - 0.12) / 0.5, 0, 1));
      gapDrop = a2;
    }
    dockPose = { p: sub(seat.p, scl(up, HY - INS + sockY * 1.6)), q: seat.q };

    screenOn = damp(screenOn, 1, 3, dt);
    dockOn = damp(dockOn, 0.25 + 0.75 * clamp((pl - 0.9) / 0.1, 0, 1), 4, dt);
    for (var c = 0; c < 3; c++) glow.c[c] = damp(glow.c[c], glow.to[c], 3, dt);
    glow.pos = mix3(glow.pos, [fp.p[0], 0, fp.p[2]], 1 - Math.exp(-6 * dt));
    glow.k = damp(glow.k, (1.0 - 0.35 * e) * (1 + 0.5 * gapDrop), 2.5, dt);
    if (cover.video && cover.el && cover.el.readyState >= 2) uploadCover(cover.el);
    if (window.DotFont && (now - logState.last > 60)) { logState.last = now; drawDots(now); }

    // efficiency: in the hall every drive, the selected one too, is one box wearing the drive's picture; the drive built
    // from parts (≈200 boxes + glass) is drawn only once it is lifted out (or plugged)
    var cardOut = card.t > 0.02 || card.p > 0;
    var Q0 = [0, 0, 0, 1], HALF = [HX, HY, HZ];
    for (k = 0; k < slabs.length; k++) {
      s = slabs[k];
      var pp = slabPos(s);
      if (k === selSlab && cardOut) pp = [pp[0], -5, pp[2]];
      put(k, Q0, pp, HALF, 0, k === selSlab ? 1 : 0, 0, s.seed, RAD, ONE, NOUV, 0);
    }
    put(slabs.length, Q0, [cam.tgt[0], -0.02, cam.tgt[2]], [80, 0.02, 80], -1, 0, 0, 0, 0, [0, 0, 0], NOUV, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    if (cardOut) {
      putParts(iCard, parts, cq, cp, e, 1);
      if (card.p > 0) putParts(iDock, dockParts, dockPose.q, dockPose.p, 1, 0);
      putParts(iGlass, glassParts, cq, cp, e, 1);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
    } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, (slabs.length + 1) * STRIDE);   // only the hall's boxes

    var proj = persp(FOV, aspect, NEAR, FAR), view = lookAt(cam.pos, cam.tgt, [0, 1, 0]), vp = mul(proj, view);
    lastVP = vp;
    var L = norm(add(add(scl(b.r, -0.5), scl(b.f, -0.35)), [0, 1.05, 0]));
    var ax = camAxes();
    // glare light at the top-right: placed from the camera in the field, from the drive once it is out (so a far camera
    // on a phone sees the same glare as a desktop one instead of one flat highlight over the whole face)
    var GP = mix3(add(cam.pos, add(add(scl(ax.cx, 4.5), scl(ax.cy, 3.6)), scl(ax.cz, -1.2))),
                  add(cp, add(add(scl(ax.cx, 4.5), scl(ax.cy, 3.6)), scl(ax.cz, 2.8))), e);
    var lc = add(anchor, scl(b.f, 3));
    var lview = lookAt(add(lc, scl(L, 22)), lc, [0, 1, 0]);
    var lvp = mul(ortho(-12, 12, -12, 12, 1, 50), lview);
    var g0 = glow.c, g1 = hueShift(g0, 17), g2 = hueShift(g0, -17);

    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.shadow);
    gl.viewport(0, 0, SHW, SHW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    gl.useProgram(progs.shadow.p);
    gl.uniformMatrix4fv(progs.shadow.u.uVP, false, lvp);
    drawRange(0, slabs.length + 1, true);
    gl.colorMask(true, true, true, true);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms);
    gl.viewport(0, 0, W, H);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var P = progs.main, U = P.u;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniformMatrix4fv(U.uLVP, false, lvp);
    gl.uniform3fv(U.uL, L); gl.uniform3fv(U.uGP, GP);
    gl.uniform3fv(U.uCam, cam.pos);
    gl.uniform3fv(U.uBg, BG);
    gl.uniform2f(U.uFog, DIST * 1.1, DIST * 3.2);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uTexel, 1 / SHW);
    gl.uniform1f(U.uCoverAR, cover.ar);
    gl.uniform1f(U.uScreen, screenOn);
    gl.uniform1f(U.uDock, dockOn);
    gl.uniform4fv(U.uBack, DM.backUV());
    gl.uniform3fv(U.uGlow, glow.pos);
    gl.uniform3fv(U.uG0, g0); gl.uniform3fv(U.uG1, g1); gl.uniform3fv(U.uG2, g2);
    gl.uniform1f(U.uGK, glow.k * (0.92 + 0.08 * Math.sin(time * 1.3)));
    bindTextures(U);
    drawRange(0, slabs.length + 1, true);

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
    if (cardOut) {           // the drive (and the dock) over the blurred picture, sharp
      gl.bindVertexArray(vao);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.useProgram(P.p);
      bindTextures(U);
      drawRange(iCard, parts.length + (card.p > 0 ? dockParts.length : 0));
      drawGlass();
    }
    gl.activeTexture(gl.TEXTURE0);
    if (API.onframe) API.onframe(cvs);        // the glass title bends this picture while the camera flies through it
  }
  function drawGlass() {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    drawRange(iGlass, glassParts.length);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function bindTextures(U) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.shadowTex); gl.uniform1i(U.uShadow, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.atlas); gl.uniform1i(U.uAtlas, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.cover); gl.uniform1i(U.uCover, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.dot); gl.uniform1i(U.uDot, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex.lod); gl.uniform1i(U.uLod, 4);
  }
  function pointInstances(first) {
    var B = STRIDE * 4, off = first * B;
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    for (var c = 0; c < 4; c++) gl.vertexAttribPointer(3 + c, 4, gl.FLOAT, false, B, off + c * 16);
    gl.vertexAttribPointer(7, 3, gl.FLOAT, false, B, off + 64);
    gl.vertexAttribPointer(8, 4, gl.FLOAT, false, B, off + 76);
    gl.vertexAttribPointer(9, 4, gl.FLOAT, false, B, off + 92);
    gl.vertexAttribPointer(10, 4, gl.FLOAT, false, B, off + 108);
    gl.vertexAttribPointer(11, 1, gl.FLOAT, false, B, off + 124);
  }
  function drawRange(first, count, low) {
    if (count <= 0) return;
    if (first) pointInstances(first);
    if (low) gl.drawElementsInstanced(gl.TRIANGLES, nIdxLow, gl.UNSIGNED_SHORT, nIdx * 2, count);
    else gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, count);
    if (first) pointInstances(0);
  }
  function fire() { if (card.cb) { var cb = card.cb; card.cb = null; cb(); } }

  /* ---------- public ---------- */
  var API = {
    init: function (canvas) {
      cvs = canvas;
      if (!DM) return false;
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        progs.main = compile(VS, FS);
        progs.shadow = compile(VS, SFS);
        progs.blur = compile(QVS, BLUR);
        progs.comp = compile(QVS, COMP);
      } catch (err) { console.error(err); return false; }

      // two meshes in one buffer: the rounded box (300 triangles) for the drive taken out, its parts and the dock; a
      // bevelled one (108 triangles) for the hall's ~1000 drives, where a 0.3 mm rounding is far below a pixel
      var m1 = boxMesh([[-1, -1], [-1, -0.414], [-1, 0], [1, 0], [1, 0.414], [1, 1]]), m2 = boxMesh([[-1, -1], [-1, 0], [1, 0], [1, 1]]);
      var nv1 = m1.data.length / 9, d = new Float32Array(m1.data.length + m2.data.length), ix = new Uint16Array(m1.idx.length + m2.idx.length);
      d.set(m1.data); d.set(m2.data, m1.data.length); ix.set(m1.idx);
      for (var q = 0; q < m2.idx.length; q++) ix[m1.idx.length + q] = m2.idx[q] + nv1;
      var mesh = { data: d, idx: ix }; nIdx = m1.idx.length; nIdxLow = m2.idx.length;
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
      for (var a = 0; a < 3; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 36, a * 12); }
      var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
      for (var r = R0; r < R0 + NR; r++) for (var i = I0; i < I0 + NI; i++) {
        var bt = fieldTop(i, r);
        slabs.push({ i: i, r: r, base: bt, top: bt, to: bt, delay: 0, seed: hash(i + 0.3, r + 0.7) });
      }
      var drv = DM.drive();
      parts = drv.opaque; glassParts = drv.glass; dockParts = DM.dock();
      iCard = slabs.length + 1; iDock = iCard + parts.length; iGlass = iDock + dockParts.length;
      nInst = iGlass + glassParts.length;
      inst = new Float32Array(nInst * STRIDE);
      instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
      [3, 4, 5, 6, 7, 8, 9, 10, 11].forEach(function (l) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); });
      pointInstances(0);
      qvao = gl.createVertexArray(); gl.bindVertexArray(qvao);
      var qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      fb.shadowTex = makeTex(SHW, SHW, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      fb.shadow = makeFb(null, fb.shadowTex);

      tex.atlas = imgTex(DM.atlas(), true);
      tex.lod = imgTex(DM.lodCanvas(), true);
      tex.cover = imgTex(placeholderCover([0.3, 0.4, 0.9]), false);
      dotCanvas = document.createElement('canvas'); dotCanvas.width = 528; dotCanvas.height = 114;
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
    plug: function (cb) { card.fromDetail = card.mode === 'detail'; card.mode = 'plugging'; card.c = 0; card.cb = cb || null; card.spin = 0; },
    // back to the hall at once (leaving an album): the drive is simply in its slot again, the camera settles back
    home: function () { card.mode = 'field'; card.t = 0; card.p = 0; card.home = false; card.cb = null; card.yaw = 0; card.pitch = 0; card.yawTo = 0; card.pitchTo = 0; card.spin = 0; },
    unplug: function (cb, home) {   // home: eject and go straight back into the rack (cb fires once it is in)
      card.t = 1; if (card.p <= 0) card.p = 1;
      card.mode = 'unplugging'; card.cb = cb || null; card.home = !!home; card.yaw = 0; card.pitch = 0; card.yawTo = 0; card.pitchTo = 0;
    },
    skipPlug: function () { card.t = 1; card.p = 1; card.mode = 'plugged'; card.cb = null; },   // the visitor skipped the hand-off
    drag: function (dx, dy) {
      if (card.mode !== 'detail') return;
      card.yawTo += dx * 0.006; card.pitchTo = clamp(card.pitchTo + dy * 0.005, -0.5, 0.5);
    },
    release: function () { card.pitchTo = 0; },
    spin: function () { if (card.mode === 'detail') card.spin = Math.PI * 2; },
    setFrames: function (f) { for (var k in f) frames[k] = f[k]; },
    // where the seated dock is on screen (CSS px) — the data trails start from its bottom edge
    socketRect: function () {
      if (!lastVP || !dockPose) return null;
      var D = DM.DOCK, q = dockPose.q, o = dockPose.p, cw = cvs.clientWidth, ch = cvs.clientHeight;
      function scr(v) { var s = xform(lastVP, add(o, qRot(q, v))); return [(s[0] * 0.5 + 0.5) * cw, (0.5 - s[1] * 0.5) * ch]; }
      var b1 = scr([D.hx, D.bottom, D.hz]), b2 = scr([D.hx, D.bottom, -D.hz]), t1 = scr([D.hx, D.top, D.hz]), t2 = scr([D.hx, D.top, -D.hz]);
      return { x0: Math.min(b1[0], b2[0]), x1: Math.max(b1[0], b2[0]), y: Math.max(b1[1], b2[1]), top: Math.min(t1[1], t2[1]) };
    },
    // which drive in the rack is under a screen point (CSS px)? Each box's outline on screen = the hull of its 8 projected
    // corners; of the boxes hit, the one nearest the camera wins. Returns { col, file } or null.
    pick: function (px, py) {
      if (!lastVP || card.t > 0.02 || card.p > 0) return null;
      var cw = cvs.clientWidth, ch = cvs.clientHeight, best = null, bd = 1e9;
      for (var k = 0; k < slabs.length; k++) {
        var s = slabs[k], c = slabPos(s), pts = [], m = lastVP, behind = false;
        for (var n = 0; n < 8; n++) {
          var v = [c[0] + (n & 1 ? HX : -HX), c[1] + (n & 2 ? HY : -HY), c[2] + (n & 4 ? HZ : -HZ)];
          if (m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15] < 0.05) { behind = true; break; }   // behind the camera: skip
          var q = xform(m, v);
          pts.push([(q[0] * 0.5 + 0.5) * cw, (0.5 - q[1] * 0.5) * ch]);
        }
        if (behind || !inHull(pts, px, py)) continue;
        var dv = sub(c, cam.pos), d = Math.hypot(dv[0], dv[1], dv[2]);
        if (d < bd) { bd = d; best = s; }
      }
      if (!best || best.r < 0 || best.r >= counts.length || best.i < 0 || best.i >= counts[best.r]) return null;   // the rest of the field is scenery
      return { col: best.r, file: best.i };
    },
    // Dec 13 2026: the hall's entrance after the loading screen — the camera glides in from further back and higher up,
    // and the drives rise out of the floor in a wave from the selected one
    // mid (Dec 23 2026, through the glass O): it starts dead ahead of the selected drive, which then slides to its place
    intro: function (mid) {
      if (reduce || !slabs.length) return;
      intro.on = 1; intro.mid = !!mid;
      var o = slabs[selSlab] || slabs[0];
      slabs.forEach(function (s) { s.top = s.to - 1.3; s.delay = 0.25 + Math.hypot(s.i - o.i, (s.r - o.r) * 1.6) * 0.03; });
    },
    pause: function (on) { paused = !!on; if (!on) last = 0; },
    onframe: null,      // called with the canvas right after a frame is drawn (js/glass.js bends the hall in the glass)
    state: function () { return card.mode; }
  };
  window.ArchiveScene = API;
})();
