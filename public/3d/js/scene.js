/* dewentao.com/3d — the archive field: a sea of white file slabs (WebGL2, no libraries).
   One rounded-box mesh drawn instanced; soft shadow map; depth-of-field post pass.
   The selected file is the last instance (the "card"): it stands in its slot, or flies out to the detail pose.
   API (window.ArchiveScene): init(canvas) → bool, select(col, file, n), setLabel(lines), open(), close(cb),
   drag(dx, dy), spin(), setFrames({field:{x,y}, detail:{x,y,h}}). */
(function () {
  'use strict';

  var HX = 0.085, HY = 0.5, HZ = 0.66, RAD = 0.024;      // slab half sizes (thin X, tall Y, long Z)
  var PX = 0.215, PZ = HZ * 2 + 0.075;                     // pitch along X (side by side) and Z (rows)
  var I0 = -36, NI = 84, R0 = -6, NR = 19;                 // slab grid: i along X, r = row (row 0..4 = columns)
  var FOV = 30 * Math.PI / 180, NEAR = 0.3, FAR = 60;
  var BG = [0.936, 0.92, 0.894];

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
  // quaternions [x, y, z, w]
  function qAxis(ax, ang) { var s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; }
  function qMul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function qBasis(X, Y, Z) {      // rotation whose columns are the world directions of local X, Y, Z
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
  function writeModel(dst, o, q, p) {   // rotation q + translation p, column-major, into dst at offset o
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
    'uniform vec3 uL; uniform vec3 uCam; uniform vec3 uBg; uniform vec2 uFog;',
    'uniform sampler2DShadow uShadow; uniform sampler2D uLabel; uniform float uTexel;',
    'out vec4 o;',
    'float shadowAt(){',
    '  vec3 p = vLight.xyz / vLight.w * 0.5 + 0.5;',
    '  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;',
    '  float s = 0.0;',
    '  for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++)',
    '    s += texture(uShadow, vec3(p.xy + vec2(x, y) * uTexel * 1.25, p.z - 0.0012));',
    '  return s / 25.0;',
    '}',
    'float box(vec2 p, vec2 a, vec2 b, float e){',
    '  vec2 s = smoothstep(a - e, a + e, p) * (1.0 - smoothstep(b - e, b + e, p)); return s.x * s.y; }',
    // ring: returns (mask, slope gradient z, slope gradient y)
    'vec3 ring(vec2 f, vec2 c, float R, float w, float amp){',
    '  vec2 d = f - c; float l = length(d) + 1e-5; float t = (l - R) / w;',
    '  if (abs(t) >= 1.0) return vec3(0.0);',
    '  float m = 0.5 + 0.5 * cos(3.14159 * t);',
    '  float s = -0.5 * 3.14159 * sin(3.14159 * t) / w * amp * 0.0055;',
    '  return vec3(m, d / l * s);',
    '}',
    'void main(){',
    '  vec3 ln = normalize(vLN);',
    '  float ground = step(vParam.x, -0.5);',
    '  float frost = vParam.z, decal = vParam.y;',
    '  vec3 base = vec3(0.94, 0.912, 0.862) * (0.982 + 0.03 * fract(vParam.w * 17.13));',
    '  vec3 bump = vec3(0.0); float metal = 0.0; float hz = vHalf.z, hy = vHalf.y;',
    '  base = mix(base, vec3(0.965, 0.962, 0.956), 0.7 * frost);',
    // screw on the near (+Z) end face, every slab
    '  if (ground < 0.5 && ln.z > 0.75) {',
    '    vec2 q = vec2(vLocal.x, vLocal.y - (hy - 0.075));',
    '    float m = 1.0 - smoothstep(0.012, 0.017, length(q));',
    '    float hi = 1.0 - smoothstep(0.0, 0.009, length(q - vec2(-0.004, 0.005)));',
    '    base = mix(base, vec3(0.5, 0.485, 0.46) + 0.38 * hi, m);',
    '  }',
    // the card's face (+X): gold strip, tab, label, rings, hatch, corner screws
    '  if (decal > 0.5 && ln.x > 0.55) {',
    '    vec2 f = vec2(vLocal.z, vLocal.y);',
    '    float gold = box(f, vec2(hz - 0.082, -hy + 0.035), vec2(hz - 0.048, hy - 0.035), 0.002);',
    '    float tab = box(f, vec2(hz - 0.13, hy - 0.1), vec2(hz - 0.06, hy - 0.035), 0.002);',
    '    base = mix(base, vec3(0.82, 0.73, 0.58), tab);',
    '    base = mix(base, vec3(0.93, 0.84, 0.6), gold); metal = max(gold, tab * 0.4);',
    '    vec3 r1 = ring(f, vec2(0.105, 0.03), 0.215, 0.038, 1.0);',
    '    vec3 r1b = ring(f, vec2(0.105, 0.03), 0.17, 0.02, -0.6);',
    '    float inner = 1.0 - smoothstep(0.17, 0.2, length(f - vec2(0.105, 0.03)));',
    '    base *= 1.0 - 0.025 * inner * frost;',
    '    vec2 c2 = vec2(-0.31, 0.19);',
    '    vec3 r2 = ring(f, c2, 0.128, 0.022, 0.9);',
    '    vec3 r3 = ring(f, c2, 0.083, 0.017, 1.4);',
    '    float disk = 1.0 - smoothstep(0.125, 0.135, length(f - c2));',
    '    base = mix(base, base * 1.025, disk * frost);',
    '    base = mix(base, vec3(0.86, 0.73, 0.45), smoothstep(0.25, 0.7, r3.x) * frost); metal = max(metal, r3.x * frost);',
    '    bump.zy += (r1.yz + r1b.yz + r2.yz + r3.yz) * frost;',
    '    float hatch = box(f, vec2(-0.43, -0.335), vec2(-0.2, -0.3), 0.001) * step(0.55, fract((f.x * 0.9 + f.y) * 52.0));',
    '    base *= 1.0 - 0.22 * hatch * frost;',
    '    for (int k = 0; k < 4; k++) {',
    '      vec2 c = vec2(k < 2 ? hz - 0.05 : -hz + 0.05, (k == 0 || k == 3) ? hy - 0.05 : -hy + 0.05);',
    '      float d = length(f - c);',
    '      base = mix(base, vec3(0.52, 0.5, 0.47) + 0.35 * (1.0 - smoothstep(0.0, 0.009, length(f - c - vec2(0.004, 0.005)))),',
    '                 (1.0 - smoothstep(0.012, 0.016, d)) * frost);',
    '    }',
    '    vec2 luv = vec2((0.475 - f.x) / 0.28, (0.37 - f.y) / 0.13);',
    '    if (luv.x > 0.0 && luv.x < 1.0 && luv.y > 0.0 && luv.y < 1.0) {',
    '      vec4 lab = texture(uLabel, luv); base = mix(base, lab.rgb, lab.a);',
    '    }',
    '  }',
    '  if (ground > 0.5) base = vec3(0.83, 0.81, 0.775);',
    '  vec3 nl = normalize(ln + bump);',
    '  vec3 N = normalize(vAx * nl.x + vAy * nl.y + vAz * nl.z);',
    '  vec3 V = normalize(uCam - vWorld);',
    '  float diff = max(dot(N, uL), 0.0);',
    '  float sh = shadowAt();',
    '  float hemi = 0.6 + 0.4 * N.y;',
    '  float ao = mix(0.5, 1.0, smoothstep(-0.05, 0.42, vWorld.y));',
    '  ao = mix(ao, 1.0, frost);',
    '  vec3 col = base * (0.46 * hemi + 0.2 + 0.42 * diff * sh) * ao;',
    '  vec3 H = normalize(uL + V);',
    '  col += (0.05 + metal * 0.35) * pow(max(dot(N, H), 0.0), 24.0 + metal * 40.0) * sh;',
    '  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
    '  col += frost * fr * 0.12;',
    '  float dist = length(vWorld - uCam);',
    '  col = mix(col, uBg, smoothstep(uFog.x, uFog.y, dist) * (1.0 - frost));',
    '  o = vec4(col, mix(1.0, 0.8, frost));',
    '}'].join('\n');

  var SVS = VS;   // shadow pass reuses the vertex shader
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
    'uniform float uFocus; uniform float uRange; uniform float uMax; uniform float uNear; uniform float uFar; uniform vec3 uBg; uniform float uWash;',
    'out vec4 o;',
    'float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }',
    'void main(){',
    '  float d = lin(texture(uDepth, vUv).r);',
    '  float c = clamp(abs(d - uFocus) / uRange, 0.0, 1.0); c = c * c * (3.0 - 2.0 * c) * uMax;',
    '  vec3 col = mix(texture(uColor, vUv).rgb, texture(uBlur, vUv).rgb, c);',
    '  col = mix(col, uBg * 1.025, uWash * c);',
    '  col = mix(col, uBg * 1.02, smoothstep(0.6, 1.0, vUv.y) * 0.3);',   // the haze at the top of the screen
    '  vec2 q = vUv - 0.5; col *= 1.0 - 0.06 * dot(q, q);',
    '  o = vec4(col, 1.0);',
    '}'].join('\n');

  /* ---------- state ---------- */
  var gl, cvs, progs = {}, vao, qvao, instBuf, inst, count, nIdx;
  var fb = {}, W = 0, H = 0, SHW = 2048;
  var slabs = [];                   // field slabs: {i, r, top, to, delay}
  var sel = { col: 0, file: 0 }, selSlab = -1;
  var cam = { pos: [0, 5, 8], tgt: [0, 0, 0] }, camWant = { pos: null, tgt: null };
  var frames = { field: { x: -0.42, y: 0.22 }, detail: { x: -0.44, y: -0.02, h: 0.62 } };
  var card = { t: 0, mode: 'field', phase: 0, yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0, spin: 0, cb: null, back: 0 };
  var labelTex, labelCanvas, focus = { d: 7, range: 3.2, max: 0.9 };
  var last = 0, running = false, reduce = false;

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
    // multisampled scene target → resolved colour + depth textures
    ['msColor', 'msDepth'].forEach(function (k) { if (fb[k]) gl.deleteRenderbuffer(fb[k]); });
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
    var hw = Math.max(1, W >> 2), hh = Math.max(1, H >> 2);
    fb.bw = hw; fb.bh = hh;
    fb.b1 = makeTex(hw, hh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fb.f1 = makeFb(fb.b1);
    fb.b2 = makeTex(hw, hh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fb.f2 = makeFb(fb.b2);
  }

  /* ---------- field ---------- */
  function fieldTop(i, r) {
    var n = vnoise(i * 0.11 + 3.1, r * 0.55 + 1.7), m = vnoise(i * 0.033 + 9, r * 0.21);
    return 0.2 + 0.26 * n + 0.18 * m + 0.05 * hash(i, r);
  }
  function retarget() {
    for (var k = 0; k < slabs.length; k++) {
      var s = slabs[k], to = s.base;
      if (s.r === sel.col) {
        var d = Math.abs(s.i - 3.5);
        var ridge = 1 - clamp((d - 9) / 14, 0, 1);
        ridge = ridge * ridge * (3 - 2 * ridge);
        to = s.base + (0.96 + 0.07 * hash(s.i * 3, s.r) - s.base) * ridge;
        if (s.i >= 0 && s.i < 8) to = 0.98 + 0.04 * hash(s.i, 7);
        if (s.i === sel.file) to = 1.24;
      } else if (s.r === sel.col + 1 || s.r === sel.col - 1) {
        to = s.base * 0.9;
      }
      if (Math.abs(to - s.to) > 1e-4) {
        s.to = to;
        s.delay = reduce ? 0 : Math.abs(s.i - sel.file) * 0.012 + Math.abs(s.r - sel.col) * 0.03;
      }
    }
  }
  function slabPos(s) { return [s.i * PX, s.top - HY, -s.r * PZ]; }

  /* ---------- camera ---------- */
  var YAW = 40 * Math.PI / 180, PITCH = 35 * Math.PI / 180, DIST = 4.6;
  function camBasis() {
    var f = norm([-Math.sin(YAW) * Math.cos(PITCH), -Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH)]);
    var r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
    return { f: f, r: r, u: u };
  }
  function fieldCamera(anchor, aspect) {
    var b = camBasis(), t = Math.tan(FOV / 2);
    var fr = frames.field, dist = DIST * (aspect < 1 ? 1.25 : 1);
    var a = -fr.x * dist * t * aspect, bb = -fr.y * dist * t;
    var pos = add(sub(anchor, scl(b.f, dist)), add(scl(b.r, a), scl(b.u, bb)));
    return { pos: pos, tgt: add(pos, b.f) };
  }

  function cardFieldPose() {
    var s = slabs[selSlab];
    return { p: slabPos(s), q: [0, 0, 0, 1] };
  }
  function cardDetailPose(aspect) {
    var cz = norm(sub(cam.pos, cam.tgt));       // camera back
    var cx = norm(cross([0, 1, 0], cz)), cy = cross(cz, cx);
    var fr = frames.detail, t = Math.tan(FOV / 2);
    var D = (HY * 2) / (fr.h * 2 * t);
    var off = add(scl(cx, fr.x * t * aspect * D), scl(cy, fr.y * t * D));
    var p = add(sub(cam.pos, scl(cz, D)), off);
    var q = qBasis(cz, cy, scl(cx, -1));          // local X → toward camera, local Z → screen left
    q = qMul(qAxis(cy, 0.17 + card.yaw), q);
    q = qMul(qAxis(cx, card.pitch), q);
    return { p: p, q: q, D: D };
  }

  /* ---------- label (the sticker on the card) ---------- */
  function drawLabel(lines) {
    var c = labelCanvas, x = c.getContext('2d'), w = c.width, h = c.height;
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, h - 3, w, 3);
    x.fillStyle = '#1b1a18';
    x.font = '600 30px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    x.textBaseline = 'alphabetic';
    x.fillText(lines[0] || '', 18, 52);
    x.fillRect(w - 118, 18, 100, 12);
    x.font = '600 26px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    x.fillText('INFO', w - 92, 62);
    x.font = '700 54px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    x.fillText(lines[1] || '', 18, 140);
    x.lineWidth = 5; x.strokeStyle = '#1b1a18';
    var cx = w - 66, cy = 118;
    x.beginPath(); x.ellipse(cx - 16, cy, 16, 11, 0, 0, 7); x.stroke();
    x.beginPath(); x.ellipse(cx + 16, cy, 16, 11, 0, 0, 7); x.stroke();
    x.font = '500 20px "Avenir Next", "Helvetica Neue", Arial, sans-serif';
    x.fillStyle = '#77736c';
    x.fillText(lines[2] || '', 18, 196);
    gl.bindTexture(gl.TEXTURE_2D, labelTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /* ---------- frame ---------- */
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    resize();
    var aspect = W / H;

    // slab heights (a wave that spreads from the selection)
    for (var k = 0; k < slabs.length; k++) {
      var s = slabs[k];
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.top = damp(s.top, s.to, reduce ? 30 : 7, dt);
    }

    // camera follows the selected slab (and dollies a little closer in detail)
    var anchor = add(slabPos(slabs[selSlab]), [0, HY, HZ]);
    var want = fieldCamera(anchor, aspect);
    var b = camBasis(), dz = ease(card.t);
    want.pos = add(want.pos, add(scl(b.f, dz * 0.35), [0, dz * 0.35, 0]));
    want.tgt = add(want.pos, b.f);
    var ck = reduce ? 40 : 4.2;
    cam.pos = [damp(cam.pos[0], want.pos[0], ck, dt), damp(cam.pos[1], want.pos[1], ck, dt), damp(cam.pos[2], want.pos[2], ck, dt)];
    cam.tgt = add(cam.pos, b.f);

    // card: field slot ↔ detail pose
    var spd = reduce ? 6 : 1;
    if (card.mode === 'opening') { card.t += dt / 1.15 * spd; if (card.t >= 1) { card.t = 1; card.mode = 'detail'; } }
    if (card.mode === 'closing') {
      if (card.back < 1) {                  // first turn it back square to the screen…
        card.back += dt / 0.38 * spd;
        card.yaw = damp(card.yaw, 0, 12, dt); card.pitch = damp(card.pitch, 0, 12, dt); card.spin = 0;
        if (card.back >= 1) { card.yaw = 0; card.pitch = 0; }
      } else {                              // …then put it back in its slot
        card.t -= dt / 1.0 * spd;
        if (card.t <= 0) { card.t = 0; card.mode = 'field'; if (card.cb) { var cb = card.cb; card.cb = null; cb(); } }
      }
    }
    if (card.mode === 'detail') {
      if (card.spin > 0) { var st = Math.min(card.spin, dt * 2.6); card.spin -= st; card.yawTo += st; }
      card.yaw = damp(card.yaw, card.yawTo, 9, dt);
      card.pitch = damp(card.pitch, card.pitchTo, 9, dt);
    }
    var fp = cardFieldPose(), dpose = cardDetailPose(aspect);
    var t = card.t, e = ease(t);
    var lift = add(fp.p, [0, 1.25, 0]);
    var p0 = mix3(fp.p, lift, ease(clamp(t / 0.45, 0, 1)));
    var cp = mix3(p0, dpose.p, ease(clamp((t - 0.25) / 0.75, 0, 1)));
    var cq = qSlerp(fp.q, dpose.q, ease(clamp((t - 0.15) / 0.85, 0, 1)));

    // instance data
    for (k = 0; k < slabs.length; k++) {
      s = slabs[k];
      var o = k * 24, pp = slabPos(s);
      if (k === selSlab) pp = [pp[0], -5, pp[2]];   // the card takes its place
      writeModel(inst, o, [0, 0, 0, 1], pp);
      inst[o + 16] = HX; inst[o + 17] = HY; inst[o + 18] = HZ;
      inst[o + 19] = 0; inst[o + 20] = 0; inst[o + 21] = 0; inst[o + 22] = s.seed;
    }
    var g = slabs.length * 24;                       // ground
    writeModel(inst, g, [0, 0, 0, 1], [cam.tgt[0], -0.02, cam.tgt[2]]);
    inst[g + 16] = 60; inst[g + 17] = 0.02; inst[g + 18] = 60; inst[g + 19] = -1; inst[g + 20] = 0; inst[g + 21] = 0; inst[g + 22] = 0;
    var c = (slabs.length + 1) * 24;                 // card
    writeModel(inst, c, cq, cp);
    inst[c + 16] = HX * (1 - 0.35 * e); inst[c + 17] = HY; inst[c + 18] = HZ;
    inst[c + 19] = 0; inst[c + 20] = 1; inst[c + 21] = ease(clamp((t - 0.35) / 0.5, 0, 1)); inst[c + 22] = 0.5;
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);

    // matrices
    var proj = persp(FOV, aspect, NEAR, FAR), view = lookAt(cam.pos, cam.tgt, [0, 1, 0]), vp = mul(proj, view);
    var L = norm(add(add(scl(b.r, -0.55), scl(b.f, -0.45)), [0, 1.05, 0]));
    var lc = add(anchor, scl(b.f, 3));
    var lview = lookAt(add(lc, scl(L, 20)), lc, Math.abs(L[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0]);
    var lvp = mul(ortho(-11, 11, -11, 11, 1, 45), lview);

    gl.bindVertexArray(vao);
    // shadow pass (card left out once it lifts off)
    var shadowN = card.t > 0.02 ? slabs.length + 1 : slabs.length + 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.shadow);
    gl.viewport(0, 0, SHW, SHW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.colorMask(false, false, false, false);
    gl.useProgram(progs.shadow.p);
    gl.uniformMatrix4fv(progs.shadow.u.uVP, false, lvp);
    gl.uniformMatrix4fv(progs.shadow.u.uLVP, false, lvp);
    gl.uniform1f(progs.shadow.u.uR, RAD);
    gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, shadowN);
    gl.colorMask(true, true, true, true);

    // scene pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb.ms);
    gl.viewport(0, 0, W, H);
    gl.clearColor(BG[0], BG[1], BG[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var P = progs.main, U = P.u;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniformMatrix4fv(U.uLVP, false, lvp);
    gl.uniform1f(U.uR, RAD);
    gl.uniform3fv(U.uL, L);
    gl.uniform3fv(U.uCam, cam.pos);
    gl.uniform3fv(U.uBg, BG);
    gl.uniform2f(U.uFog, DIST * 1.5, DIST * 4.4);
    gl.uniform1f(U.uTexel, 1 / SHW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.shadowTex); gl.uniform1i(U.uShadow, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, labelTex); gl.uniform1i(U.uLabel, 1);
    gl.drawElementsInstanced(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0, slabs.length + 1);
    // the card: in the scene while it sits in its slot; once it lifts out it is drawn over the blurred picture (frosted)
    var cardOut = card.t > 0.02;
    if (!cardOut) drawOne(slabs.length + 1);

    // resolve, blur, composite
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
    // focus: the selected slab, or the card once it is out
    var fieldD = Math.hypot.apply(null, sub(anchor, cam.pos));
    focus.d = fieldD + (dpose.D - fieldD) * e;
    focus.range = 2.3 - 1.2 * e;
    focus.max = 0.85 + 0.15 * e;
    var C = progs.comp;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.useProgram(C.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.color); gl.uniform1i(C.u.uColor, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fb.b2); gl.uniform1i(C.u.uBlur, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fb.depth); gl.uniform1i(C.u.uDepth, 2);
    gl.uniform1f(C.u.uFocus, focus.d); gl.uniform1f(C.u.uRange, focus.range); gl.uniform1f(C.u.uMax, focus.max);
    gl.uniform1f(C.u.uNear, NEAR); gl.uniform1f(C.u.uFar, FAR);
    gl.uniform3fv(C.u.uBg, BG);
    gl.uniform1f(C.u.uWash, 0.62 * e);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (cardOut) {
      gl.bindVertexArray(vao);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fb.shadowTex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, labelTex);
      drawOne(slabs.length + 1);
      gl.disable(gl.BLEND);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function drawOne(index) {
    // draw a single instance: rebind instance attributes at an offset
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

  /* ---------- public ---------- */
  var API = {
    init: function (canvas) {
      cvs = canvas;
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        progs.main = compile(VS, FS);
        progs.shadow = compile(SVS, SFS);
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
        var b = fieldTop(i, r);
        slabs.push({ i: i, r: r, base: b, top: b, to: b, delay: 0, seed: hash(i + 0.3, r + 0.7) });
      }
      count = slabs.length + 2;
      inst = new Float32Array(count * 24);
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

      labelCanvas = document.createElement('canvas'); labelCanvas.width = 560; labelCanvas.height = 260;
      labelTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, labelTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      drawLabel(['', '', '']);

      API.select(0, 0, true);
      resize();
      var a = cvs.width / cvs.height, start = fieldCamera(add(slabPos(slabs[selSlab]), [0, HY, HZ]), a);
      cam.pos = add(start.pos, [2.5, 3.2, 3]); cam.tgt = start.tgt;
      running = true;
      requestAnimationFrame(frame);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) running = false;
        else if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
      });
      return true;
    },
    select: function (col, file, instant) {
      sel.col = col; sel.file = file;
      for (var k = 0; k < slabs.length; k++) if (slabs[k].r === col && slabs[k].i === file) selSlab = k;
      retarget();
      if (instant) slabs.forEach(function (s) { s.top = s.to; s.delay = 0; });
    },
    setLabel: function (lines) { if (gl) drawLabel(lines); },
    open: function () { if (card.mode === 'field' || card.mode === 'closing') { card.mode = 'opening'; card.back = 1; card.cb = null; } },
    close: function (cb) {
      if (card.mode === 'field') { if (cb) cb(); return; }
      card.mode = 'closing'; card.back = 0; card.cb = cb || null; card.yawTo = 0; card.pitchTo = 0; card.spin = 0;
    },
    drag: function (dx, dy) {
      if (card.mode !== 'detail') return;
      card.yawTo += dx * 0.006; card.pitchTo = clamp(card.pitchTo + dy * 0.006, -0.6, 0.6);
    },
    release: function () { card.pitchTo = 0; },
    spin: function () { if (card.mode === 'detail') card.spin = Math.PI * 2; },
    setFrames: function (f) { if (f.field) frames.field = f.field; if (f.detail) frames.detail = f.detail; },
    state: function () { return card.mode; }
  };
  window.ArchiveScene = API;
})();
