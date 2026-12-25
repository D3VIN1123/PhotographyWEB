/* dewentao.com/3d — shared optics (Dec 23 2026): everything the crystal hall (crystal.js) and the glass passage (passage.js)
   have in common, so the two are lit, coloured and finished by the same lines of code: the seven studio lamps, the wall /
   floor of the page's own source, the soft glyph atlas, bloom, the thin blue streak, film curve and grain. No drawing here. */
(function () {
  'use strict';
  var EMBER = [1.0, 0.33, 0.10], CODE = ['js/crystal.js', 'js/drive.js', 'js/archive.js'];
  var VS = '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
  var HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DArray;\n';
  var NOISE = [
    'float sat(float x){ return clamp(x, 0., 1.); }',
    'float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }',
    'float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }'].join('\n');
  var STUDIO = [
    'uniform vec4 uL[28];',          // seven lamps
    // black studio, long softboxes, one ember lamp low behind
    'vec3 studio(vec3 d){ vec3 c = vec3(.006, .008, .012) * (1.2 + d.y);',
    ' for (int i = 0; i < 28; i += 4) { vec4 n = uL[i]; float w = dot(d, n.xyz); if (w < .02) continue; vec4 r = uL[i + 1], u = uL[i + 2];',
    '  vec2 q = abs(vec2(dot(d, r.xyz), dot(d, u.xyz)) / w) - vec2(r.w, u.w); c += uL[i + 3].rgb * ((1. - smoothstep(-1., 1., q.x)) * (1. - smoothstep(-1., 1., q.y))); }',
    ' return c; }'].join('\n');
  var FS_DOWN = HEAD + ['uniform sampler2D uS; uniform vec2 uPx; out vec4 o; void main(){ vec2 uv = gl_FragCoord.xy * uPx, k = .5 * uPx; vec3 c = textureLod(uS, uv, 0.).rgb * .125;',
    ' for (int i = 0; i < 4; i++) { vec2 s = vec2(i & 1, i >> 1) * 2. - 1.; c += textureLod(uS, uv + s * k, 0.).rgb * .125 + textureLod(uS, uv + s * 2. * k, 0.).rgb * .03125; c += textureLod(uS, uv + (i < 2 ? vec2(s.x * 2., 0) : vec2(0, s.x * 2.)) * k, 0.).rgb * .0625; } o = vec4(c, 1); }'].join('\n');
  var FS_UP = HEAD + ['uniform sampler2D uS, uB; uniform vec2 uPx, uSp; out vec4 o; void main(){ vec2 uv = gl_FragCoord.xy * uPx; vec3 c = vec3(0);',
    ' for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uS, uv + vec2(x, y) * uSp, 0.).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.; o = vec4(mix(textureLod(uB, uv, 0.).rgb, c, .62), 1); }'].join('\n');
  var FS_STREAK = HEAD + ['uniform sampler2D uS; uniform vec2 uPx, uA; out vec4 o; void main(){ vec2 uv = gl_FragCoord.xy * uPx; vec3 c = vec3(0); float w = 0.;',
    ' for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) * .11), x = uv.x + float(i) * uA.x * uPx.x; vec3 v = x < 0. || x > 1. ? vec3(0) : textureLod(uS, vec2(x, uv.y), 0.).rgb;',
    '  if (uA.y > .5) { float l = max(v.r, max(v.g, v.b)); v = min(v * clamp((l - 2.2) / 4., 0., 1.), 40.); } c += v * k; w += k; } o = vec4(c / w, 1); }'].join('\n');
  var FS_END = HEAD + ['uniform sampler2D uS, uB, uK; uniform vec4 uR, uA, uC; out vec4 o;',     // uR: size, aspect, frame · uA: flash, matte ratio, shade height, shade · uC: a calmer side for text (from x, over, how much) · colour fringe at the corners
    'uint pcg(uint v){ uint s = v * 747796405u + 2891336453u, w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }',
    'float rnd(uint v){ return float(pcg(v)) / 4294967296.; }',
    'vec3 aces(vec3 c){ c = vec3(dot(c, vec3(.59719, .35458, .04823)), dot(c, vec3(.07600, .90834, .01566)), dot(c, vec3(.02840, .13383, .83777))); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);',
    ' return clamp(vec3(dot(c, vec3(1.60475, -.53108, -.07367)), dot(c, vec3(-.10208, 1.10813, -.00605)), dot(c, vec3(-.00327, -.07276, 1.07602))), 0., 1.); }',
    'void main(){ vec2 uv = gl_FragCoord.xy / uR.xy, c = uv - .5; c.x *= uR.z; float r2 = dot(c, c); vec2 d = (uv - .5) * r2 * .010 * uC.w;',
    ' vec4 m = textureLod(uS, uv, 0.); vec3 x = vec3(textureLod(uS, uv + d, 0.).r, m.g, textureLod(uS, uv - d, 0.).b), b = textureLod(uB, uv, 0.).rgb, s = textureLod(uK, uv, 0.).rgb;',
    ' x = mix(x, b, .14) + b * vec3(.035, .010, .004) * .56 + s * vec3(.75, .92, 1.25) * .5; x *= mix(1., pow(1. / (1. + r2 * .55), 2.2), .7);',
    ' float q1 = (1. - uv.y - uA.z) / .040, q2 = uv.y / .125; x *= (1. - .86 * uA.w * exp(-q1 * q1 * q1 * q1)) * (1. - .80 * uA.w * exp(-q2 * q2 * q2 * q2));',        // calm ground under the type
    ' x *= 1. - uC.z * smoothstep(uC.x, uC.x + uC.y, uv.x);',
    ' x = x * (1. + 2.6 * uA.x) + vec3(1., .80, .62) * uA.x * .10; float l = dot(x, vec3(.2126, .7152, .0722)); x = max(mix(vec3(l), x, 1.05), 0.);',
    ' vec3 y = aces(x * 1.55), e = mix(1.055 * pow(max(y, 1e-6), vec3(1. / 2.4)) - .055, y * 12.92, lessThan(y, vec3(.0031308))); float yl = dot(e, vec3(.2126, .7152, .0722));',
    ' uint q = uint(gl_FragCoord.x) + 8192u * uint(gl_FragCoord.y) + 6356993u * uint(uR.w); e += (rnd(q) + rnd(q + 77u) + rnd(q + 177u) - 1.5) * .8 * .030 * (.35 + 1.3 * yl * (1. - yl)) * smoothstep(0., .02, yl);',
    ' float bar = uA.y > 0. ? step(abs(uv.y - .5), .5 * uR.z / uA.y) : 1.; o = vec4(clamp(e, 0., 1.) * bar, 1. - m.a * bar); }'].join('\n');


  /* ---------- small maths ---------- */
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function sat(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function quint(t) { t = sat(t); return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2; }
  function struck(t, t0, d) { return t < t0 ? 0 : Math.exp(-(t - t0) / d); }

  // seven lamps, given in the camera's frame of the title (x right, y up, z towards us); b = [right, up, back] turns them into another world
  function lamps(t, ink, b) {
    var s = t * 0.42, out = [];
    function lamp(col, g, dir, hw, hh, e, roll) {
      var n = norm(dir), M = b ? function (v) { return add(add(scl(b[0], v[0]), scl(b[1], v[1])), scl(b[2], v[2])); } : function (v) { return v; }, r = norm(cross(n, [0, 1, 0.001])), u = cross(r, n), c = Math.cos(roll), q = Math.sin(roll);
      var R = sub(scl(r, c), scl(u, q)), U = add(scl(r, q), scl(u, c));
      n = M(n); R = M(R); U = M(U);
      out.push(n[0], n[1], n[2], 0, R[0] / e, R[1] / e, R[2] / e, hw / e, U[0] / e, U[1] / e, U[2] / e, hh / e, col[0] * g, col[1] * g, col[2] * g, 0);
    }
    lamp([0.72, 0.86, 1], 9.5, [Math.sin(s - 1.15), 0.30, Math.cos(s - 1.15)], 0.07, 1.3, 0.03, 0.22);
    lamp([0.60, 0.78, 1], 3.6, [-0.9, 0.2, -0.55 + 0.2 * Math.sin(t * 0.6)], 0.10, 1.6, 0.06, -0.18);
    lamp([1, 0.94, 0.86], 5.2, [0.15, 1, 0.35], 1.9, 0.22, 0.05, 0.05);
    lamp([0.75, 0.86, 1], 1.15, [0, 0.05, 1], 2.2, 0.9, 0.7, 0);
    lamp([0.9, 0.95, 1], 6, [Math.sin(t * 0.9 - 5.2) * 1.2, 0.1, -1], 0.05, 2, 0.04, 0.3);
    lamp(ink, 24, [Math.sin(t * 0.5 + 0.3) * 1.1, -0.34, -0.75], 0.15, 0.10, 0.07, 0.4);
    lamp(ink, 1.6, [0.95, -0.25, -0.3], 0.30, 1, 0.25, 0);
    return new Float32Array(out);
  }

  /* ---------- the code: one copy of the text and of the glyphs, made once, used by both canvases ---------- */
  var codeP = null, atlasP = null;
  function code() {
    if (codeP) return codeP;
    return codeP = Promise.all(CODE.map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); }); })).then(function (src) {
      var s = src.join(' ').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;{}(,])\/\/[^\n]*/g, '$1 ').replace(/[^\x21-\x7e]+/g, ' ');
      var n = Math.max(1024, Math.min(s.length, 1024 * 160)), h = Math.ceil(n / 1024), a = new Uint8Array(1024 * h);
      for (var i = 0; i < n; i++) { var c = s.charCodeAt(i % s.length); a[i] = c === 32 ? 0 : c; }
      return { n: n, w: 1024, h: h, data: a };
    });
  }
  // 16 × 8 glyphs as soft distance fields: stays sharp when the wall is magnified by the glass
  function atlas() {
    if (atlasP) return atlasP;
    var S = 64, W = S * 16, H = S * 8, c = document.createElement('canvas'), x; c.width = W; c.height = H; x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
    x.font = '500 62px "SF Mono", ui-monospace, Menlo, Consolas, "Liberation Mono", monospace';
    for (var i = 33; i < 127; i++) x.fillText(String.fromCharCode(i), (i & 15) * S + S / 2, (i >> 4) * S + S * 0.74, S - 2);
    var d = x.getImageData(0, 0, W, H).data, a = new Float32Array(W * H), out = new Uint8Array(W * H), R = 5;
    for (i = 0; i < W * H; i++) a[i] = d[i * 4] / 255;
    function band(y0) { for (var y = y0; y < y0 + S; y++) for (var q = 0; q < W; q++) {            // signed distance up to R px, from the coverage
      var i = y * W + q, v = a[i], best = R;
      for (var dy = -R; dy <= R; dy++) { var yy = y + dy; if (yy < 0 || yy >= H) continue; for (var dx = -R; dx <= R; dx++) { var xx = q + dx; if (xx < 0 || xx >= W) continue;
        var o = a[yy * W + xx]; if ((o > 0.5) !== (v > 0.5)) { var e = Math.sqrt(dx * dx + dy * dy) - Math.abs(o - 0.5); if (e < best) best = e; } } }
      if (v > 0.02 && v < 0.98) best = Math.min(best, Math.abs(v - 0.5));
      out[i] = 128 + 127 * (v > 0.5 ? best : -best) / R;
    } }
    return atlasP = new Promise(function (ok) {                                    // one row of glyphs at a time, so the loading screen keeps moving
      var row = 2; (function next() { band(row * S); if (++row < 8) setTimeout(next, 4); else { ok({ w: W, h: H, data: out }); } })();
    });
  }

  /* ---------- WebGL helpers for one context ---------- */
  function kit(gl) {
    var prog = {}, vao = gl.createVertexArray();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    function texture(w, h, internal, format, type, data, filter) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    function target(w, h, two) {
      var t = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR), f = gl.createFramebuffer(), k = two ? texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR) : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (k) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, k, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
      return { t: t, k: k, f: f, w: w, h: h };
    }
    function drop(o) { if (o) { gl.deleteTexture(o.t); if (o.k) gl.deleteTexture(o.k); gl.deleteFramebuffer(o.f); } }
    function build(list) {                                                  // all at once, and without blocking where the browser can compile in parallel
      var par = gl.getExtension('KHR_parallel_shader_compile');
      list.forEach(function (d) {
        var p = gl.createProgram();
        var vs = d[2] || VS; d.length = 2; [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, d[1]]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); d.push(o); });
        gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); prog[d[0]] = { p: p };
      });
      return new Promise(function (ok, no) {
        (function poll() {
          if (par && list.some(function (d) { return !gl.getProgramParameter(prog[d[0]].p, par.COMPLETION_STATUS_KHR); })) return setTimeout(poll, 30);
          for (var i = 0; i < list.length; i++) {
            var P = prog[list[i][0]];
            if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) return no(new Error(list[i][0] + ': ' + (gl.getProgramInfoLog(P.p) || '') + (gl.getShaderInfoLog(list[i][3]) || '')));
            for (var k = 0, n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); k < n; k++) { var u = gl.getActiveUniform(P.p, k).name; P[u.replace('[0]', '')] = gl.getUniformLocation(P.p, u); }
          }
          ok();
        })();
      });
    }
    function bind(unit, t, loc, kind) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind || gl.TEXTURE_2D, t); if (loc) gl.uniform1i(loc, unit); }
    function quad() { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function pass(P, dst, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.viewport(0, 0, w, h); gl.useProgram(P.p); }
    // bloom, a thin horizontal streak on the hot spots, then the finish
    var T = null;
    function post(src, w, h, cw, ch, o) {
      var i, s = src, P = prog.down;
      if (!T || T.w !== w || T.h !== h) {
        freePost(); T = { w: w, h: h, down: [], up: [], st: [] };
        for (i = 1; i <= 6; i++) { var a = Math.max(2, w >> i), b = Math.max(2, h >> i); T.down.push(target(a, b)); if (i < 6) T.up.push(target(a, b)); }
        T.st = [target(Math.max(2, w >> 2), Math.max(2, h >> 2)), target(Math.max(2, w >> 2), Math.max(2, h >> 2))];
      }
      T.down.forEach(function (d) { pass(P, d.f, d.w, d.h); bind(0, s.t, P.uS); gl.uniform2f(P.uPx, 1 / d.w, 1 / d.h); quad(); s = d; });
      P = prog.up;
      for (i = T.up.length - 1; i >= 0; i--) { var u = T.up[i]; pass(P, u.f, u.w, u.h); bind(0, s.t, P.uS); bind(1, T.down[i].t, P.uB); gl.uniform2f(P.uPx, 1 / u.w, 1 / u.h); gl.uniform2f(P.uSp, 1 / s.w, 1 / s.h); quad(); s = u; }
      var k = T.down[1], z = T.st[0]; P = prog.streak;
      [1, 3, 8, 21, 52].forEach(function (g, j) { pass(P, z.f, z.w, z.h); bind(0, k.t, P.uS); gl.uniform2f(P.uPx, 1 / z.w, 1 / z.h); gl.uniform2f(P.uA, g * w / 3840, j ? 0 : 1); quad(); k = z; z = T.st[(j + 1) % 2]; });
      P = prog.end; pass(P, null, cw, ch); bind(0, src.t, P.uS); bind(1, s.t, P.uB); bind(2, k.t, P.uK);
      gl.uniform4f(P.uR, cw, ch, w / h, (o.frame || 0) % 4096); gl.uniform4f(P.uA, o.flash || 0, o.matte || 0, o.shadeY === undefined ? 2 : o.shadeY, o.shade || 0);
      gl.uniform4f(P.uC, o.calm ? o.calm[0] : 2, o.calm ? o.calm[1] : 1, o.calm ? o.calm[2] : 0, o.fringe === undefined ? 1 : o.fringe); quad();
    }
    function freePost() { if (T) { T.down.concat(T.up, T.st).forEach(drop); T = null; } }
    return { prog: prog, texture: texture, target: target, drop: drop, build: build, bind: bind, quad: quad, pass: pass, post: post, freePost: freePost,
             finish: [['down', FS_DOWN], ['up', FS_UP], ['streak', FS_STREAK], ['end', FS_END]] };
  }

  window.Optics = { EMBER: EMBER, HEAD: HEAD, NOISE: NOISE, STUDIO: STUDIO, kit: kit, code: code, atlas: atlas, lamps: lamps,
    add: add, sub: sub, scl: scl, cross: cross, norm: norm, mix3: mix3, mix: mix, sat: sat, quint: quint, struck: struck };
})();
