/* dewentao.com/3d — the loading screen, and the flat wall of code it shares with the album pages (Dec 25 2026).
   Plain script right after its markup (#ld3), before the other scripts.
   Look (owner, Dec 25: "a new loading page with the new glass and code textures"): the glass passage (js/passage.js) in small. The
   same header, margins and type as the hall; behind, the wall of ember code; in front, glass bars that climb with the files and
   light the code they stand on; the number in lit characters. At 100 the bars lock into one wall and lift off the start page.
   Its own small shader (nothing else is loaded yet); without WebGL2 the wall and the number are drawn plainly.
   Progress is real: one line of the manifest per step (scripts seen as their globals, works.json, shaders, first cover);
   archive.js reports through window.Loader3D.step(name). Never faster than ~1.2 s, gives up waiting after 10 s. An album's
   own address waits only for that album (~0.6 s), not for the hall behind it. */
(function codeWall() {
  'use strict';
  // the text on the wall is real: this very file, comments and line breaks taken out
  var SRC = codeWall.toString().replace(/(^|\s)\/\/[^\n]*/g, '$1').replace(/[^\x21-\x7e]+/g, ' ');
  var MONO = getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace';
  function h1(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }
  function rows(y) { var p = y * 0.37 + 9, i = Math.floor(p), f = p - i; f = f * f * (3 - 2 * f); var n = h1(i) * (1 - f) + h1(i + 1) * f; return 0.24 + 0.76 * n * n * n; }     // most lines dim, a few bright
  function line(r, n, seed) { var a = (r * 173 + seed * 611) % SRC.length, t = SRC.slice(a, a + n); while (t.length < n) t += SRC.slice(0, n - t.length); return t; }
  // a sheet of code, w × h css px. rgb: its ink · gain: how bright the brightest line is · flat: white on black, for a shader. → { cv, cw, ch, cols, rows }
  function sheet(w, h, dpr, o) {
    var c = document.createElement('canvas'), x, ch = o.row, cw, n, m, r;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); x = c.getContext('2d'); x.scale(dpr, dpr);
    x.font = '500 ' + (ch / 1.2).toFixed(2) + 'px ' + MONO; x.textBaseline = 'middle'; cw = x.measureText('0000000000').width / 10; n = Math.ceil(w / cw) + 1; m = Math.ceil(h / ch);
    if (o.flat) { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); }
    for (r = 0; r < m; r++) { x.fillStyle = o.flat ? '#fff' : 'rgba(' + o.rgb + ',' + (rows(r + (o.seed || 0)) * o.gain).toFixed(3) + ')'; x.fillText(line(r, n, o.seed || 0), 0, (r + 0.5) * ch); }
    return { cv: c, cw: cw, ch: ch, cols: n, rows: m, font: x.font };
  }
  window.CodeWall = { sheet: sheet, line: line };

  var L = document.getElementById('ld3'); if (!L) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, page = /^\/3d\/[^\/]+/.test(location.pathname);
  var cv = L.querySelector('canvas'), list = L.querySelector('.ld-list'), bar = L.querySelector('.ld-bar i'), num = L.querySelector('.ld-num'), stat = L.querySelector('.ld-stat');
  var done = {}, li = [], t0 = performance.now(), shown = 0, out = false, MIN = page ? 550 : 1200;
  var STEPS = [
    ['js/optics.js', 'LIGHT · LENS', function () { return !!(window.Optics || done.ui); }],
    ['js/crystal.js', 'RAY TRACER', function () { return !!(window.CrystalScene || window.ArchiveScene || done.ui); }],
    ['js/archive.js', 'ARCHIVE OS', function () { return done.ui; }],
    ['data/works.json', 'DATABASE', function () { return done.works; }]
  ].concat(page ? [['media/cover', 'FIRST PICTURE', function () { return done.cover; }]] : [
    ['shaders', 'COMPILE', function () { return done.gl; }],
    ['media/cover', 'FIRST PICTURE', function () { return done.cover; }]
  ]);
  STEPS.forEach(function (s) { var e = document.createElement('li'); e.innerHTML = '<b></b><span>' + s[0] + '</span><em>' + s[1] + '</em>'; list.appendChild(e); li.push(e); });
  window.Loader3D = { step: function (k) { done[k] = true; } };

  /* ---------- the picture ----------
     One shader, small enough to be there with the first frame. Behind: the wall of code, ember, dim. In front: glass bars, each
     one width from head to foot, that climb as the files arrive; code read through them is lit. The number stands in lit
     characters. A mask with one pixel per character says which ones belong to it. */
  var FS = [
    '#version 300 es', 'precision highp float; precision highp int;', '#define MAXN 72',
    'uniform sampler2D uS, uM; uniform vec4 uR, uC, uK, uB[MAXN]; out vec4 o;',      // uR: w, h (css px), pixels per px, seconds · uC: cell w, h, cells across, down · uK: bars, width of one, how far they have locked, letting go · uB: head, foot, turn (px from the bottom)
    'float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }',
    'const vec3 EMBER = vec3(1., .33, .10);',
    // the wall at p (css px from the top left). lit: seen through glass
    'vec3 wall(vec2 p, float lit, bool sharp){ vec2 uv = p / uR.xy; if (uv.x < -.02 || uv.x > 1.02 || uv.y < -.02 || uv.y > 1.02) return vec3(0); vec2 c = floor(p / uC.xy), m = (c + .5) / uC.zw; float a = sharp ? textureLod(uS, uv, 0.).r : .17, n = textureLod(uM, m, 0.).r, g = textureLod(uM, p / uC.xy / uC.zw, 2.6).r;',
    ' float r = h11(c.y + 3.); r = .20 + .80 * r * r * r; vec3 ink = mix(EMBER, vec3(1., .52, .24), h11(c.y + 40.) * .5);',
    ' vec3 col = ink * a * r * mix(.34, 1.7, lit); col += EMBER * g * mix(.05, .10, lit); return mix(col, vec3(1., .72, .46) * a * 3.4 + vec3(1., .235, .035) * .72, step(.5, n)); }',
    'vec3 film(vec3 c){ c = vec3(dot(c, vec3(.59719, .35458, .04823)), dot(c, vec3(.07600, .90834, .01566)), dot(c, vec3(.02840, .13383, .83777))); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);',
    ' return clamp(vec3(dot(c, vec3(1.60475, -.53108, -.07367)), dot(c, vec3(-.10208, 1.10813, -.00605)), dot(c, vec3(-.00327, -.07276, 1.07602))), 0., 1.); }',      // the same film as the hall (optics.js)
    // where the light comes from: a warm lamp low on the left, a cool strip on the right, a little sky
    'vec3 room(vec2 d, float y){ float a = d.x, w = smoothstep(.12, 0., abs(a + .74)) * 5. + smoothstep(.34, 0., abs(a + .55)) * .30, c = smoothstep(.07, 0., abs(a - .62)) * 7. + smoothstep(.34, 0., abs(a - .52)) * .30; return vec3(1., .55, .30) * w * (.45 + .55 * y) + vec3(.62, .80, 1.) * c * (.35 + .65 * y) + vec3(.012, .014, .018); }',
    'void main(){ vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / uR.z; float fy = uR.y - p.y; int i = int(p.x / uK.y); vec4 b = uB[clamp(i, 0, int(uK.x) - 1)]; float up = b.x - p.y, dn = p.y - b.y; vec3 col; float al = 1.;',
    ' if (dn < 0.) { col = vec3(0); al = 0.; }',
    ' else if (up < 0.) col = wall(vec2(p.x, fy), 0., true) * (1. + 2.2 * exp(up / 70.));',
    ' else { float W = uK.y, loose = max(1. - uK.z, uK.w), H = uR.y * .5, th = b.z * (exp(-up / H * 2.1) * (1. - uK.z) - exp(-dn / H * 2.1) * uK.w), c = cos(th), s = sin(th), A = .5 * W / (abs(c) + abs(s)), rr = (.10 + .16 * loose) * A;',
    '  vec2 q = vec2(p.x - (float(i) + .5) * W, W * 2.); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vec2 d = vec2(s, -c), g = mix(d, vec2(1e-5), lessThan(abs(d), vec2(1e-5))), t0 = (-A - q) / g, t1 = (A - q) / g, lo = min(t0, t1); vec2 x = q + d * max(lo.x, lo.y);',
    '  #define NRM(v) normalize(normalize(max(abs(v) - A + rr, 0.) * sign(v) + sign(v) * 1e-6) + .05 * loose * v / A)',
    '  #define OUT(v) vec2(c * (v).x + s * (v).y, -s * (v).x + c * (v).y)',
    '  vec2 n = NRM(x), rf = OUT(reflect(d, n)); float F = .042 + .958 * pow(1. - max(-dot(d, n), 0.), 5.), y = p.y / uR.y; col = room(rf, y) * F * mix(1.2, .5, uK.w); vec3 seen = vec3(0); float way = 0.;',
    '  for (int k = 0; k < 3; k++) { float ior = 1.45 + .045 * float(k); vec2 v = refract(d, n, 1. / ior), z = x; float T = 1. - F, sum = 0., len = 0.;',
    '   for (int j = 0; j < 3; j++) { g = mix(v, vec2(1e-5), lessThan(abs(v), vec2(1e-5))); vec2 t = (sign(g) * A - z) / g; float m = max(min(t.x, t.y), 0.); z += v * m; len += m; vec2 nn = -NRM(z), w = refract(v, nn, ior); if (dot(w, w) < .01) { v = reflect(v, nn); continue; }',
    '    float Fi = .042 + .958 * pow(1. - clamp(-dot(v, nn), 0., 1.), 5.); vec2 ww = OUT(w), zz = OUT(z); vec3 e = room(ww, y) * smoothstep(-.35, .3, ww.y); if (ww.y < -.10) e += wall(vec2((float(i) + .5) * W + zz.x + ww.x / -ww.y * (zz.y + W * 1.35), fy), 1., j == 0); sum += T * (1. - Fi) * e[k]; T *= Fi; if (T < .04) break; v = reflect(v, nn); }',
    '   seen[k] = sum * exp(-len / W * vec3(.10, .16, .13)[k]); way = len; }',
    // the light a bar carries: hottest at its head on the way up, at its foot on the way out
    '  float tip = 1. - uK.z, e = way / W; col += seen + e * tip * (vec3(1., .50, .22) * 2.2 * exp(-up / 9.) + vec3(1., .26, .05) * (.62 * exp(-up / 46.) + .045 * exp(-up / 260.))) + e * uK.w * (vec3(1., .50, .22) * 2.0 * exp(-dn / 8.) + vec3(1., .26, .05) * .55 * exp(-dn / 46.)); }',
    ' float cut = smoothstep(150., 40., fy) * .8; col *= 1. - cut * step(.001, al); col = film(col * 1.55); o = vec4(pow(col, vec3(1. / 2.2)) * al, al); }'].join('\n');
  var W, H, dpr, S, box, maskWas = '', digits = document.createElement('canvas'), mask = [], bars = [], barW = 66, uni = new Float32Array(72 * 4), lock = 0, rel = 0;
  function glass() {                         // the shader on its canvas; without it the wall and the number are drawn plainly
    var g = cv.getContext('webgl2', { antialias: false, alpha: true, depth: false, stencil: false }); if (!g) return null;
    var p = g.createProgram(); [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }'], [g.FRAGMENT_SHADER, FS]].forEach(function (d) { var s = g.createShader(d[0]); g.shaderSource(s, d[1]); g.compileShader(s); g.attachShader(p, s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) console.warn('loader:', g.getShaderInfoLog(s)); });
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null; g.useProgram(p); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    var u = {}; ['uS', 'uM', 'uR', 'uC', 'uK', 'uB'].forEach(function (n) { u[n] = g.getUniformLocation(p, n); }); g.uniform1i(u.uS, 0); g.uniform1i(u.uM, 1);
    var tex = [0, 1].map(function (k) { var t = g.createTexture(); g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, t); [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MAG_FILTER, k ? g.NEAREST : g.LINEAR], [g.TEXTURE_MIN_FILTER, k ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR]].forEach(function (q) { g.texParameteri(g.TEXTURE_2D, q[0], q[1]); }); return t; });
    return { g: g, u: u, put: function (k, c) { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, tex[k]); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, c); if (k) g.generateMipmap(g.TEXTURE_2D); } };
  }
  var K = null, x = null; try { K = glass(); } catch (e) { K = null; }
  if (!K && !(x = cv.getContext('2d'))) { var plain = cv.cloneNode(false); L.replaceChild(plain, cv); cv = plain; x = cv.getContext('2d'); }     // a canvas that has once been WebGL can't be drawn on
  function size() {
    W = innerWidth; H = innerHeight; var phone = W <= 760; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H)));
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    S = sheet(W, H, dpr, { row: Math.max(phone ? 13 : 15, H * 0.0185), rgb: K ? '255,255,255' : '255,122,56', gain: phone ? 0.34 : 0.46, flat: !!K });
    // the number: three digits in columns 8–12 of the hall's grid, where the picked drive will stand
    var m = phone ? 16 : W <= 1180 ? 36 : 48, cw = (W - 2 * m + 24) / 12, w = phone ? W - 2 * m : 5 * cw - 24, fs = Math.min(w / 1.84, H * (phone ? 0.2 : 0.42));
    box = { x: phone ? (W - fs * 1.84) / 2 : W - m - fs * 1.84, y: phone ? H * 0.31 : H * 0.49, fs: fs };
    var n = Math.max(9, Math.min(72, Math.round(W / (phone ? 39 : 66)))), mid = (box.x + fs * 0.92) / W * n, i, was = bars; barW = W / n; bars = [];
    for (i = 0; i < n; i++) { var off = Math.abs(i + 0.5 - mid) / Math.max(mid, n - mid), jit = h1(i * 3.7 + 1); bars.push({ off: off, late: off * 0.30 + jit * 0.10, out: off * 0.16 + jit * 0.03, turn: (i + 0.5 < mid ? 1 : -1) * Math.PI / 2, y: was[i] ? was[i].y : 0, foot: -1 }); }
    if (K) K.put(0, S.cv); maskWas = '';
  }
  function number(p) {                       // which characters belong to the number: it is drawn small, one pixel per character
    var s = String(Math.min(100, Math.floor(p * 100 + 1e-6))), t = ('00' + s).slice(-3); if (t === maskWas) return; maskWas = t; num.textContent = t;
    digits.width = S.cols; digits.height = S.rows; var q = digits.getContext('2d', { willReadFrequently: true }), d, r, c, run;
    q.fillStyle = '#000'; if (K) q.fillRect(0, 0, S.cols, S.rows);
    q.setTransform(1 / S.cw, 0, 0, 1 / S.ch, 0, 0); q.font = '700 ' + box.fs + 'px ' + MONO; q.textBaseline = 'middle'; q.fillStyle = '#fff'; q.fillText(t, box.x, box.y);
    if (K) { K.put(1, digits); return; }
    d = q.getImageData(0, 0, S.cols, S.rows).data; mask = [];
    for (r = 0; r < S.rows; r++) for (c = 0, run = null; c <= S.cols; c++) {
      if (c < S.cols && d[(r * S.cols + c) * 4 + 3] > 120) { if (!run) run = [r, c, 0]; run[2]++; } else if (run) { mask.push(run); run = null; }
    }
  }
  function draw(now, dt) {
    var i, m;
    if (!K) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(S.cv, 0, 0); x.scale(dpr, dpr); x.font = S.font; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(226,92,32,.72)'; for (i = 0; i < mask.length; i++) { m = mask[i]; x.fillRect(m[1] * S.cw, m[0] * S.ch, m[2] * S.cw + 0.4, S.ch + 0.4); }
      x.fillStyle = '#fff6ee'; for (i = 0; i < mask.length; i++) { m = mask[i]; x.fillText(line(m[0], m[1] + m[2], 0).slice(m[1]), m[1] * S.cw, (m[0] + 0.5) * S.ch); }
      return;
    }
    var g = K.g, u = K.u, go = rel ? (now - rel) / 1000 : 0, top = H + 40;
    bars.forEach(function (b, k) {
      var to = Math.max(0, Math.min(1, (shown * 1.4 - b.late) / 1)) * top; if (reduce) to = b.y = top;
      b.y += (to - b.y) * (1 - Math.exp(-dt * 9)); if (shown >= 1 && to >= top) b.y = Math.min(top, b.y + dt * H * 1.1);
      if (rel) { var q = Math.max(0, (go - b.out) / 0.62); b.foot = q ? q * q * (0.55 + 0.45 * q) * (H + 60) : -1; }
      uni[k * 4] = b.y; uni[k * 4 + 1] = b.foot; uni[k * 4 + 2] = b.turn;
    });
    if (shown >= 1) lock = Math.min(1, lock + dt / 0.34);
    g.viewport(0, 0, cv.width, cv.height); g.uniform4f(u.uR, W, H, dpr, (now - t0) / 1000); g.uniform4f(u.uC, S.cw, S.ch, S.cols, S.rows);
    g.uniform4f(u.uK, bars.length, barW, lock * lock * (3 - 2 * lock), Math.min(1, go / 0.16)); g.uniform4fv(u.uB, uni); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  size(); addEventListener('resize', size);

  var last = t0;
  function frame(now) {
    if (out) return;
    var n = 0, cur = -1, dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    STEPS.forEach(function (s, i) { var ok = s[2]() || now - t0 > 10000; if (ok) n++; else if (cur < 0) cur = i; li[i].className = ok ? 'ok' : i === cur ? 'now' : ''; });
    shown = Math.min(n / STEPS.length, shown + 0.035, (now - t0) / MIN);
    bar.style.transform = 'scaleX(' + shown.toFixed(4) + ')'; stat.textContent = n + ' / ' + STEPS.length + ' FILES';
    number(shown); draw(now, dt);
    if (shown >= 1 && (!K || reduce || lock >= 1 && bars.every(function (b) { return b.y > H; }))) { out = true; leave(); return; }
    requestAnimationFrame(frame);
  }

  /* ---------- the way out: the bars lift off the page that is already standing behind them ---------- */
  function gone() { removeEventListener('resize', size); L.remove(); window.Loader3D = { step: function () {} }; if (K) { var e = K.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); K = null; } }
  function leave() {
    var hall = !page && window.ArchiveHall && window.ArchiveHall(); if (hall) { hall.intro(); document.body.classList.add('intro'); }
    L.classList.add('out'); setTimeout(function () { document.body.classList.remove('intro'); }, reduce ? 0 : 520);
    if (reduce || !K) { L.classList.add('plain'); setTimeout(gone, 450); return; }
    rel = last = performance.now();
    requestAnimationFrame(function lift(now) { if (!K) return; draw(now, Math.min(0.05, (now - last) / 1000)); last = now; if (now - rel < 900) requestAnimationFrame(lift); else gone(); });
  }
  requestAnimationFrame(frame);
})();
