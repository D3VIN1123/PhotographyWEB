/* dewentao.com/3d — the crystal hall (Dec 23 2026): the archive in glass and code. Every work is the owner's
   3.5" drive cast in clear crystal: same size, same screens in the same places, the same orange flex and silver parts
   (drive.js draws them) — but floating inside a block of glass. The blocks stand on a black floor of glowing code.
   Two views of the same room: the start page (frames.start) and the hall (frames.field); API.view moves between them. Plain WebGL2, no libraries; lamps, code, bloom and film curve come from optics.js.
   How a frame is made:
   1. hall   one ray per pixel walks the rack cell by cell; in a block it bends, may bounce, and picks up what floats inside
   2. lens   depth of field, so the picked drive is the sharp thing
   3. drive  the picked drive (and the one just put back, and the dock) at full resolution: 4 rays × 3 wavelengths per pixel
   4. finish optics.js
   Same calls as the older hall (scene.js, window.ArchiveScene), which stays as the fallback. window.CrystalScene. */
(function () {
  'use strict';
  var O = window.Optics, DM = window.DriveModel; if (!O || !DM) return;
  var add = O.add, sub = O.sub, scl = O.scl, cross = O.cross, norm = O.norm, mix3 = O.mix3, mix = O.mix, sat = O.sat;
  var HX = DM.HX, HY = DM.HY, HZ = DM.HZ, FULL = HY * 2;
  var PX = 0.56, PZ = 1.96, TOP = FULL + 0.06;                 // pitch along a row (away from us) and from row to row
  var FOV = 30 * Math.PI / 180, YAW = 57 * Math.PI / 180, PITCH = 17 * Math.PI / 180;
  var DOCK = [0.32, 0.15, 0.74], INS = 0.3, PLUG_YAW = -0.34, PLUG_PITCH = 0.2;           // the dock, as in the older hall
  var GW = 48, G0 = 4, GR = 8, SPARE = 9;                      // the rack as a small texture: files 0…, G0 empty places before them
  var LW = 480, LH = 252, CW = 1280, CH = 672;                 // a cover on the shelf / on the picked drive (the screen's own shape)

  /* ---------- shaders ---------- */
  function f(x) { return x.toFixed(5); }
  var WORLD = O.HEAD + [
    '#define HB vec3(' + f(HX) + ',' + f(HY) + ',' + f(HZ) + ')',
    '#define PX ' + f(PX), '#define PZ ' + f(PZ), '#define TOPY ' + f(TOP), '#define BV .030',
    'uniform sampler2D uAtlas, uBoard; uniform usampler2D uText; uniform sampler2DArray uShelf;',
    'uniform vec4 uCam[4];',         // eye + tan(fov/2) · forward + aspect · right · up
    'uniform vec4 uGlow;',           // the picked file's colour (linear), strength
    'uniform vec4 uSlot;',           // its place on the floor x, z · a ring of light running out over the floor: radius, strength
    'uniform vec4 uS;',              // time, glyph count, columns, light on
    'const vec3 EMBER = vec3(1., .33, .10);', O.NOISE, O.STUDIO,
    'float fres(float c){ return .042 + .958 * pow(1. - sat(c), 5.); }',
    // a block with soft edges: flat to hit, but its normal turns over the last BV, which is where all the light plays
    'vec3 nbox(vec3 p, vec3 h){ vec3 a = max(abs(p) - h + BV, 0.); return normalize(sign(p) * a + vec3(1e-6, 0, 0)); }',
    'float soft(vec3 n){ vec3 a = abs(n); return 1. - smoothstep(.72, .995, max(a.x, max(a.y, a.z))); }',
    'bool slab(vec3 o, vec3 d, vec3 h, out float t0, out float t1){ vec3 i = 1. / mix(d, vec3(1e-6), lessThan(abs(d), vec3(1e-6))), a = (-h - o) * i, b = (h - o) * i, lo = min(a, b), hi = max(a, b);',
    ' t0 = max(max(lo.x, lo.y), lo.z); t1 = min(min(hi.x, hi.y), hi.z); return t1 > max(t0, 0.); }',
    // the floor. p = x, z; w = how much floor one pixel covers
    'vec3 ground(vec2 p, float w){ vec2 s = p - uSlot.xy; float r = length(s * vec2(.92, 1.)), pool = exp(-r * r / 2.6) * uGlow.w;',
    ' vec2 cs = vec2(.07, .14), q = vec2(-p.y, -p.x); float row = floor(q.y / cs.y); q.x += uS.x * (.02 + .10 * h11(row + 91.)) * (h11(row + 7.) < .5 ? -1. : 1.);',
    ' vec2 c = floor(q / cs), g = (q - c * cs) / .1167; float a = 0., ww = w / .1167;',
    ' uint ch = texelFetch(uText, ivec2(int(mod(c.x + 57. - c.y * 220. + 900000., uS.y)) & 1023, int(mod(c.x + 57. - c.y * 220. + 900000., uS.y)) >> 10), 0).r;',
    ' if (ch != 0u) { vec2 x = vec2(g.x * .97 + .205, g.y * .97 - .012); if (x.x > 0. && x.x < 1. && x.y > 0. && x.y < 1.) { float m = clamp(3.2 * ww, .07, .5), v = textureLod(uAtlas, (vec2(float(ch & 15u), float(ch >> 4u)) + vec2(x.x, 1. - x.y)) / vec2(16., 8.), 0.).r; a = smoothstep(.48 - m, .48 + m, v); } }',
    ' a = mix(a, .20, smoothstep(.10, .45, ww)); float n = vn(vec2(c.y * .37, c.y)), l = .22 + 1.7 * n * n * n, rd = length(s) - uSlot.z, ring = uSlot.w * exp(-rd * rd * 14.);',
    ' vec3 ink = mix(vec3(.05, .10, .16), EMBER, .55 + .45 * h11(row + 512.)); ink = mix(ink, uGlow.rgb, sat(pool * 1.7 + ring * .8));',
    ' vec3 col = ink * a * (l * (.30 + pool * .8) + ring * 1.1) + uGlow.rgb * uGlow.w * (exp(-r * r / .30) * .035 + pool * .008);',
    ' vec2 b = abs(s) - vec2(HB.x + .04, HB.z + .04); float sd = abs(length(max(b, 0.)) + min(max(b.x, b.y), 0.));',
    ' return (col + uGlow.rgb * uGlow.w * (exp(-sd * 110.) * 1.8 + exp(-sd * 15.) * .22)) * uS.w; }',
    // what floats in the glass. uv = the drive's face, as drawn in drive.js. rgb = light, a = how much it covers
    'float inr(vec2 p, vec4 r, float e){ vec2 s = smoothstep(r.xy - e, r.xy + e, p) * (1. - smoothstep(r.zw - e, r.zw + e, p)); return s.x * s.y; }',
    'vec4 board(vec2 uv, float lod, vec3 below, float live){ vec4 t = textureLod(uBoard, uv, lod); vec3 c = t.rgb * t.rgb; float org = sat((t.r - t.b) * 2.2 - .35);',
    ' float up = exp(-(1. - uv.y) * 2.1), run = .35 + .65 * smoothstep(.55, 1., fract(uv.y * 1.6 + uv.x * .4 + uS.x * .22));',
    ' return vec4(c * (vec3(.05, .06, .075) + below * up * 1.1 + live * vec3(.20, .23, .28)) + EMBER * org * (.08 + .85 * live) * run, 1.) * t.a; }'].join('\n');

  var FS_HALL = WORLD + '\n' + [
    'uniform sampler2D uRack; uniform vec4 uRes; out vec4 outc;',
    'vec4 place(ivec2 c){ if (c.x < -' + G0 + ' || c.x >= ' + (GW - G0) + ' || c.y < 0 || c.y >= int(uS.z)) return vec4(0); return texelFetch(uRack, ivec2(c.x + ' + G0 + ', c.y), 0); }',   // top, shelf layer, light, bend
    'void main(){',
    ' vec2 p = (gl_FragCoord.xy + uRes.zw) / uRes.xy * 2. - 1.; float asp = uCam[1].w; p.x *= asp;',
    ' vec3 o = uCam[0].xyz, d = normalize(uCam[1].xyz + (p.x * uCam[2].xyz + p.y * uCam[3].xyz) * uCam[0].w), col = vec3(0), T = vec3(1); float px = 2. * uCam[0].w / uRes.y, len = 0., first = -1.; bool bent = false;',
    ' if (o.y > TOPY) { if (d.y > -1e-4) { outc = vec4(0, 0, 0, 40); return; } len = (TOPY - o.y) / d.y; o += d * len; }',
    ' ivec2 c = ivec2(floor(vec2(-o.x / PX, -o.z / PZ) + .5));',
    ' for (int k = 0; k < 34; k++) {',
    '  vec3 cc = vec3(-float(c.x) * PX, 0, -float(c.y) * PZ), q = o - cc; vec4 s = place(c);',
    '  float tx = ((d.x > 0. ? .5 : -.5) * PX - q.x) / (abs(d.x) < 1e-5 ? 1e-5 : d.x), tz = ((d.z > 0. ? .5 : -.5) * PZ - q.z) / (abs(d.z) < 1e-5 ? 1e-5 : d.z), tc = max(min(tx, tz), 0.), tf = d.y < 0. ? -o.y / d.y : 1e9, t0, t1;',
    '  if (s.x > .012) { vec3 h = vec3(HB.x, s.x * .5, HB.z), b = q - vec3(0, h.y, 0);',
    '   if (slab(b, d, h, t0, t1) && t0 > -1e-4 && t0 < min(tc, tf) + 1e-4) {',
    '    vec3 x = b + d * t0, n = nbox(x, h); len += t0; if (first < 0.) first = len; float F = fres(-dot(d, n)), fog = exp(-max(len - 5., 0.) * .17);',
    '    float hgt = x.y + h.y, near = exp(-dot((cc.xz - uSlot.xy) * vec2(1., .8), (cc.xz - uSlot.xy) * vec2(1., .8)) / 3.5); vec3 below = mix(EMBER * .10, uGlow.rgb * uGlow.w * 1.1, sat(near * 1.2)) * uS.w;',
    '    vec3 rf = reflect(d, n); float e = soft(n); col += T * F * fog * studio(rf) * (.16 + .84 * e) * s.z; T *= 1. - F; col += T * fog * e * below * exp(-hgt * 1.5) * .55;',
    '    vec3 v = refract(d, n, 1. / 1.47); bool gone = true;',
    '    for (int b2 = 0; b2 < 4; b2++) { float a0, te; x -= n * 2e-4; slab(x, v, h, a0, te); te = max(te, 1e-4);',
    '     for (int L = 0; L < 2; L++) { bool scr = (L == 0) == (v.x < 0.); float pl = scr ? .055 : -.035, tp = (pl - x.x) / (abs(v.x) < 1e-5 ? 1e-5 : v.x); if (tp <= 0. || tp >= te) continue;',
    '      vec3 y = x + v * tp; vec2 uv = vec2((HB.z - y.z) / (2. * HB.z), (s.x - (y.y + h.y)) / (2. * HB.y)); if (s.y < -.5) continue; vec4 m = vec4(0);',
    '      if (scr) { vec4 r = vec4(.0886, .0612, .9114, .3878); float cv = inr(uv, r, .002); m = vec4(vec3(.004), .9) * cv; vec2 z = (uv - r.xy) / (r.zw - r.xy);',
    '       z = (uv - vec2(.1063, .0735)) / vec2(.7874, .2857); if (z.x > 0. && z.x < 1. && z.y > 0. && z.y < 1.) { vec3 g = textureLod(uShelf, vec3(z, s.y), 1.2).rgb; m = vec4(v.x < 0. ? g * s.z * .85 : vec3(.004), 1); } }',
    '      else m = board(uv, 2., below, .25 * s.z);',
    '      col += T * fog * m.rgb; T *= 1. - m.a; }',
    '     x += v * te; T *= exp(-te * vec3(1.15, .52, .40)); if (x.y < -h.y + 2e-3 && v.y < 0.) { col += T * fog * ground(cc.xz + x.xz, .02) * .8; T = vec3(0); break; }',
    '     n = nbox(x, h); vec3 w = refract(v, -n, 1.47); e = soft(n); hgt = x.y + h.y; col += T * fog * e * below * exp(-hgt * 1.5) * .8;',
    '     if (dot(w, w) < .01) { v = reflect(v, n); continue; }',
    '     T *= 1. - fres(-dot(v, -n) < 0. ? 1. : dot(v, n)); col += T * fog * studio(w) * .30 * s.z; o = cc + vec3(0, h.y, 0) + x + n * 3e-4; d = w; len += te; bent = true; gone = false; break; }',
    '    if (gone || max(T.r, max(T.g, T.b)) < .02) break; if (o.y > TOPY && d.y > 0.) break; continue; } }',
    '  if (tf <= tc) { len += tf; if (first < 0.) first = len; vec3 g = o + d * tf; col += T * ground(g.xz, len * px / max(-d.y, .08)) * exp(-max(len - 5., 0.) * .19); break; }',
    '  o += d * tc; len += tc; if (len > 26. || (d.y > 0. && o.y > TOPY)) break; if (tx < tz) c.x += d.x > 0. ? -1 : 1; else c.y += d.z > 0. ? -1 : 1; }',
    ' if (!(col.r + col.g + col.b < 300.)) col = vec3(0); outc = vec4(min(col, vec3(24.)), first < 0. ? 30. : first); }'].join('\n');

  // every frame's rays land a little beside the last ones; carried along and averaged they make the edges smooth
  var FS_AVG = O.HEAD + ['uniform sampler2D uS, uH; uniform vec4 uC[4], uP[4], uPx; out vec4 o;',         // now, last camera · uPx: 1/w, 1/h, share of the new frame
    'void main(){ ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(uS, 0) - 1; vec4 c = texelFetch(uS, q, 0); vec3 lo = c.rgb, hi = c.rgb, m = vec3(0), m2 = vec3(0); float near = c.a;',
    ' for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 t = texelFetch(uS, clamp(q + ivec2(x, y), ivec2(0), top), 0); t.rgb = t.rgb / (1. + max(t.r, max(t.g, t.b))); m += t.rgb; m2 += t.rgb * t.rgb; near = min(near, t.a); }',
    ' m /= 9.; vec3 sd = sqrt(max(m2 / 9. - m * m, 0.)) * 1.6 + .004; vec2 p = gl_FragCoord.xy * uPx.xy * 2. - 1.; vec3 d = normalize(uC[1].xyz + (p.x * uC[1].w * uC[2].xyz + p.y * uC[3].xyz) * uC[0].w), e = uC[0].xyz + d * near - uP[0].xyz;',
    ' float z = dot(e, uP[1].xyz), k = uPx.z; vec2 h = vec2(dot(e, uP[2].xyz) / uP[1].w, dot(e, uP[3].xyz)) / z / uP[0].w * .5 + .5; vec3 n = c.rgb / (1. + max(c.r, max(c.g, c.b)));',
    ' if (z > 0. && h.x > 0. && h.x < 1. && h.y > 0. && h.y < 1.) { vec3 b = textureLod(uH, h, 0.).rgb; b /= 1. + max(b.r, max(b.g, b.b)); n = mix(clamp(b, m - sd, m + sd), n, k); }',
    ' o = vec4(n / max(1. - max(n.r, max(n.g, n.b)), .02), c.a); }'].join('\n');

  // depth of field: things away from the picked drive go soft; e = how far the drive has been taken out (the hall steps back)
  var FS_LENS = O.HEAD + ['uniform sampler2D uS; uniform vec4 uF, uPx; out vec4 o;',        // uF: focus, strength, most, dim · uPx: 1/w, 1/h, aspect, frame
    'float coc(float z){ return clamp(abs(z - uF.x) / max(z, .5) * uF.y, 0., uF.z); }',
    'void main(){ vec2 uv = gl_FragCoord.xy * uPx.xy; vec4 c = textureLod(uS, uv, 0.); float r = coc(c.a), w = 1., a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832; vec3 s = c.rgb;',
    ' float R = max(r, uF.z * .35), lod = max(log2(R * float(textureSize(uS, 0).y) * .32), 0.);',
    ' for (int i = 0; i < 18; i++) { float k = sqrt((float(i) + .5) / 18.) * R, b = a + float(i) * 2.39996; vec2 q = uv + vec2(cos(b) / uPx.z, sin(b)) * k; vec4 t = textureLod(uS, q, min(lod, 4.)); float rr = min(coc(t.a), max(r, coc(t.a) * step(t.a, c.a))), g = smoothstep(k * .7, k * 1.05 + 1e-5, max(rr, 1e-5)); s += t.rgb * g; w += g; }',
    ' o = vec4(s / w * uF.w, 0); }'].join('\n');

  // the picked drive: up to two blocks and the dock, each with its own turn
  var FS_DRIVE = WORLD + '\n' + [
    'uniform sampler2D uHall, uCover, uDot, uLabel; uniform mat3 uQ[2], uDQ; uniform vec3 uP[2], uDP; uniform vec4 uI[2], uD;',   // uI: shelf layer, big cover there (+2: the picked one, its dot screen is on), light, edges · uD: dock there, dock lit, blocks, blur of the hall
    'uniform vec4 uRes; out vec4 outc;',
    'vec3 room(vec3 o, vec3 d){ float t = min(d.y < -.004 && o.y > 0. ? -o.y / d.y : 40., 40.); vec3 w = o + d * t - uCam[0].xyz; float z = dot(w, uCam[1].xyz); if (z < .1) return vec3(0);',
    ' vec2 h = vec2(dot(w, uCam[2].xyz) / uCam[1].w, dot(w, uCam[3].xyz)) / z / uCam[0].w, a = max(abs(h) - 1., 0.); return textureLod(uHall, clamp(h, -1., 1.) * .5 + .5, uD.w).rgb * exp(-dot(a, a) * 4.) * uRes.w; }',
    'vec4 face(int k, vec2 uv, bool scr, bool front, vec3 below){ vec4 I = uI[k]; float own = step(1.5, I.y); I.y -= 2. * own; if (!scr) return board(uv, .4, below, .35 + .65 * I.z);',
    ' vec4 m = vec4(vec3(.0035, .004, .005), .93) * max(inr(uv, vec4(.0886, .0612, .9114, .3878), .0015), inr(uv, vec4(.4331, .4150, .9114, .4993), .0015)); if (!front) return m;',
    ' vec2 z = (uv - vec2(.1063, .0735)) / vec2(.7874, .2857); if (z.x > 0. && z.x < 1. && z.y > 0. && z.y < 1.) { vec3 g = textureLod(uShelf, vec3(z, I.x), 0.).rgb; if (I.y > 0.) g = mix(g, texture(uCover, z).rgb, I.y); return vec4(g * (.25 + 1.15 * I.z), 1); }',
    ' z = (uv - vec2(.4449, .4231)) / vec2(.4547, .0680); if (own > 0. && z.x > 0. && z.x < 1. && z.y > 0. && z.y < 1.) return vec4(texture(uDot, z).rgb * vec3(.95, 1., 1.), 1); return m; }',
    'vec3 inkOf(int k, float hgt){ return uGlow.rgb * uI[k].w * exp(-hgt * 1.35); }',
    // a block seen in or behind something else: straight through, no bounces
    'vec3 plain(int k, vec3 o, vec3 d, float t0, float t1){ vec3 lo = (o - uP[k]) * uQ[k], ld = d * uQ[k], x = lo + ld * t0, n = nbox(x, HB), T = vec3(1.), c = studio(uQ[k] * reflect(ld, n)) * fres(-dot(ld, n)) * uI[k].z; vec3 below = inkOf(k, x.y + HB.y); c += below * soft(n) * .8;',
    ' for (int L = 0; L < 2; L++) { bool scr = (L == 0) == (ld.x < 0.); float tp = ((scr ? .055 : -.035) - lo.x) / ld.x; if (tp < t0 || tp > t1) continue; vec3 y = lo + ld * tp; vec4 m = face(k, vec2(HB.z - y.z, HB.y - y.y) / (2. * HB.zy), scr, ld.x < 0., below); c += T * m.rgb; T *= 1. - m.a; }',
    ' return c + T * vec3(.72, .84, .87) * room(o + d * t1, d); }',
    // the dock: black glass, two light strips in the top, a line of type in front
    'const vec3 DB = vec3(' + DOCK.map(f).join(',') + ');',
    'vec3 dock(vec3 lo, vec3 ld, float t){ vec3 x = lo + ld * t, n = nbox(x, DB), rf = reflect(ld, n), wr = uDQ * rf; float F = fres(-dot(ld, n)) * 1.6; vec3 G = uGlow.rgb, c = vec3(.003, .004, .006) + studio(wr) * F * (.10 + .5 * soft(n));',
    ' vec3 at = uDQ * x + uDP; if (wr.y < -.01) { vec2 g = at.xz - wr.xz * at.y / wr.y; c += ground(g, .02) * F * 1.6 * uRes.w; }      // black glass: the code of the floor is in it',
    ' if (n.y > .7) { vec2 q = x.xz; float flow = .35 + .65 * smoothstep(.45, 1., fract(q.y * 2.2 - uS.x * 1.3)), ln = exp(-abs(abs(q.x) - .21) * 260.) * step(abs(q.y), DB.z - .16); c += G * ln * flow * (1. + 7. * uD.y);',
    '  vec2 b = abs(q) - HB.xz - .008; float sd = length(max(b, 0.)) + min(max(b.x, b.y), 0.); c += G * exp(-max(sd, 0.) * 26.) * (.10 + 1.5 * uD.y) + G * exp(-max(sd, 0.) * 5.) * .10 * uD.y;',
    '  vec3 wo = at; float a, b1; for (int k = 0; k < int(uD.z); k++) if (slab((wo - uP[k]) * uQ[k], wr * uQ[k], HB, a, b1) && a > 0.) { c += plain(k, wo, wr, a, b1) * min(F * 3., .5); break; } }',
    ' else if (n.x > .7) { vec2 q = vec2(DB.z - .14 - x.z, .04 - x.y) / vec2(.52, .052); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) c += vec3(.75) * texture(uLabel, q).r; float ln = exp(-abs(x.y + .105) * 420.) * step(abs(x.z), DB.z - .14); c += G * ln * (.5 + 3. * uD.y); }',
    ' return c + G * soft(n) * .05 * (1. + 4. * uD.y); }',
    'vec3 past(int k, vec3 o, vec3 d){ float a, b; if (uD.x > 0. && slab((o - uDP) * uDQ, d * uDQ, DB, a, b) && a > 0.) return dock((o - uDP) * uDQ, d * uDQ, a);',
    ' for (int j = 0; j < int(uD.z); j++) if (j != k && slab((o - uP[j]) * uQ[j], d * uQ[j], HB, a, b) && a > 0.) return plain(j, o, d, a, b); return room(o, d); }',
    'vec3 spectrum(float x){ vec3 c = clamp(vec3(1. - abs(x - .18) * 3.2, 1. - abs(x - .48) * 3.4, 1. - abs(x - .80) * 3.4), 0., 1.); c = c * c * (3. - 2. * c); c.r += .22 * sat(1. - abs(x - .98) * 6.); return c; }',
    'vec3 crystal(int k, vec3 wo, vec3 wd, float t0, float sh){ vec3 o = (wo - uP[k]) * uQ[k], d = wd * uQ[k], q = o + d * t0, n = nbox(q, HB); float F = fres(-dot(d, n)), e = soft(n);',
    ' vec3 c = studio(uQ[k] * reflect(d, n)) * F * 1.3 * (.22 + .78 * e) * uI[k].z + inkOf(k, q.y + HB.y) * e * .9, acc = vec3(0), sum = vec3(0);',
    ' for (int j = 0; j < 3; j++) { float lam = (float(j) + sh) / 3., ior = 1.45 + .085 * lam; vec3 sp = spectrum(lam), got = vec3(0), T = vec3(1. - F), v = refract(d, n, 1. / ior), x = q, m = n; sum += sp;',
    '  for (int b = 0; b < 6; b++) { float a0, te; x -= m * 2e-4; slab(x, v, HB, a0, te); te = max(te, 1e-4);',
    '   for (int L = 0; L < 2; L++) { bool scr = (L == 0) == (v.x < 0.); float tp = ((scr ? .055 : -.035) - x.x) / (abs(v.x) < 1e-5 ? 1e-5 : v.x); if (tp <= 0. || tp >= te) continue; vec3 y = x + v * tp;',
    '    vec4 w = face(k, vec2(HB.z - y.z, HB.y - y.y) / (2. * HB.zy), scr, v.x < 0., inkOf(k, y.y + HB.y)); got += T * w.rgb; T *= 1. - w.a; }',
    '   x += v * te; T *= exp(-te * vec3(.62, .30, .22)); if (max(T.r, max(T.g, T.b)) < .015) break; m = nbox(x, HB); got += T * inkOf(k, x.y + HB.y) * soft(m) * 1.1; vec3 w = refract(v, -m, ior);',
    '   if (dot(w, w) < .01) { v = reflect(v, m); continue; }',
    '   float Fi = fres(dot(v, m)); vec3 ww = uQ[k] * w, wx = uQ[k] * x + uP[k] + ww * 1e-3; got += T * (1. - Fi) * (studio(ww) * uI[k].z + past(k, wx, ww)); T *= Fi; if (max(T.r, max(T.g, T.b)) < .02) break; v = reflect(v, m); }',
    '  acc += got * sp; }',
    ' return c + acc / max(sum, vec3(1e-3)); }',
    'void main(){ vec4 sum = vec4(0); int N = int(uRes.z);',
    ' for (int s = 0; s < N; s++) { vec2 j = N == 1 ? vec2(0) : (vec2(float((s * 2 + (s >> 1)) & 3), float(s)) + .5) / 4. - .5; vec2 p = (gl_FragCoord.xy + j) / uRes.xy * 2. - 1.; p.x *= uCam[1].w;',
    '  vec3 o = uCam[0].xyz, d = normalize(uCam[1].xyz + (p.x * uCam[2].xyz + p.y * uCam[3].xyz) * uCam[0].w); float best = 1e9, a, b, a2 = 0.; int hit = -1;',
    '  for (int k = 0; k < int(uD.z); k++) if (slab((o - uP[k]) * uQ[k], d * uQ[k], HB, a, b) && a > 0. && a < best) { best = a; hit = k; }',
    '  if (uD.x > 0. && slab((o - uDP) * uDQ, d * uDQ, DB, a, b) && a > 0. && a < best) { best = a; hit = 9; }',
    '  if (hit < 0) continue; vec3 c = hit == 9 ? dock((o - uDP) * uDQ, d * uDQ, best) : crystal(hit, o, d, best, (float(s) + .5) / float(N)); if (!(c.r + c.g + c.b < 300.)) c = vec3(0); sum += vec4(min(c, vec3(24.)), 1); }',
    ' outc = sum / float(N); }'].join('\n');

  /* ---------- state ---------- */
  var gl, cvs, kit, P, tex = {}, ready = false, running = false, paused = false, reduce = false, time = 0, last = 0, busyAt = 0, restT = 0, frameNo = 0, onfail = null;
  var W = 0, H = 0, RW = 0, RH = 0, tg = null, was = null, budget = 1.6e6, spp = 4, slow = 0, slowN = 0, glyphs = 1;
  var counts = [8], rack = [], rackData = new Float32Array(GW * GR * 4), sel = { col: 0, file: 0 }, loose = [];
  var frames = { field: { x: -0.4, y: 0.02, h: 0.56 }, detail: { x: -0.44, y: -0.02, h: 0.7 }, plug: { y: -0.36, h: 0.4 }, start: { x: 0.4, y: 0, h: 0.4, yaw: 1.2, pitch: 0.2 } }, calm = null;
  var cam = { pos: null, b: null }, intro = { on: 0, t: 0, from: null }, view = { k: 0, t: 1, from: 0, to: 0, cb: null }, ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  var card = { t: 0, mode: 'field', yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0, spin: 0, cb: null, back: 0, p: 0, c: 0 };
  var glow = { c: [0.2, 0.4, 1], to: [0.2, 0.4, 1], k: 0 }, ring = { r: 9, a: 0 }, slotAt = null, sharp = 0, dockOn = 0, dockPose = null;
  var cover = { el: null, video: false }, logState = { lines: ['', ''], t0: 0, last: -1 }, shelf = [], layerOf = {}, coverCv, dotCv;

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function damp(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function hash(i, r) { var s = Math.sin(i * 127.1 + r * 311.7) * 43758.5453; return s - Math.floor(s); }
  function lin(hex) { var n = parseInt(String(hex || '').replace('#', ''), 16) || 0x3b7fe0, c = [16, 8, 0].map(function (b) { return Math.pow((n >> b & 255) / 255, 2.2); }), m = Math.max(c[0], c[1], c[2], 0.02); return scl(c, 1 / m); }
  // quaternions: turns of the drive in the hand and on the dock
  function qAxis(a, w) { var s = Math.sin(w / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(w / 2)]; }
  function qMul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
  function qRot(q, v) { var t = scl(cross(q, v), 2); return add(add(v, scl(t, q[3])), cross(q, t)); }
  function qSlerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, w = Math.acos(Math.min(1, Math.abs(d))), k = Math.sin(w), x = k < 1e-4 ? 1 - t : Math.sin((1 - t) * w) / k, y = (k < 1e-4 ? t : Math.sin(t * w) / k) * s;
    var q = [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y, a[3] * x + b[3] * y], l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(function (v) { return v / l; });
  }
  function qBasis(X, Y, Z) {
    var t = X[0] + Y[1] + Z[2], s;
    if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; }
    if (X[0] > Y[1] && X[0] > Z[2]) { s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; return [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
    if (Y[1] > Z[2]) { s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; return [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; }
    s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; return [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s];
  }
  function mat(q) { var a = qRot(q, [1, 0, 0]), b = qRot(q, [0, 1, 0]), c = qRot(q, [0, 0, 1]); return [a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]]; }

  /* ---------- the rack ---------- */
  // files of a column stand one behind the other, away from us: the next ones wait behind the picked one, those already
  // passed have sunk into the floor, and a few empty blocks after the last file run out into the dark
  function build() {
    var old = rack; rack = [];
    counts.forEach(function (n, r) { for (var i = -2; i < n + SPARE; i++) { var o = old.filter(function (s) { return s.r === r && s.i === i; })[0]; rack.push(o || { r: r, i: i, top: 0, to: 0, delay: 0, lit: 0, litTo: 0, up: 0, real: i >= 0 && i < n }); } });
    rack.forEach(function (s) { s.real = s.i >= 0 && s.i < counts[s.r]; });
  }
  function find(r, i) { for (var k = 0; k < rack.length; k++) if (rack[k].r === r && rack[k].i === i) return rack[k]; return null; }
  function retarget() {
    rack.forEach(function (s) {
      var n = counts[s.r], mine = s.r === sel.col, d = s.i - (mine ? sel.file : 0), to, lit;
      if (view.to && s.real) { to = FULL - 0.02 - 0.05 * hash(s.i, 7 + s.r); lit = mine ? Math.max(0.4, 1 - s.i * 0.07) : 0.42; }      // the start page: the whole archive stands
      else
      if (s.i < 0) { to = 0.05 + 0.05 * hash(s.i, s.r); lit = 0.4; }
      else if (s.i >= n) { var q = (s.i - n + 1) / (SPARE + 1); to = 0.75 * (1 - q) * (0.55 + 0.45 * hash(s.i, s.r)); lit = 0.7 * (1 - q); }
      else if (mine) { to = d < 0 ? 0.09 + 0.03 * hash(s.i, 3) : FULL - 0.02 - 0.05 * hash(s.i, 7) * Math.min(d, 1); lit = d < 0 ? 0.5 : d === 0 ? 1 : Math.max(0.35, 0.95 - d * 0.09); }
      else { to = 0.20 + 0.07 * hash(s.i, s.r); lit = 0.45; }                 // the other columns lie low in the floor until they are chosen
      if (Math.abs(to - s.to) > 1e-4) { s.to = to; s.delay = reduce ? 0 : Math.min(0.5, Math.abs(d) * 0.022); }
      s.litTo = lit;
    });
  }
  function slotPos(s) { return [-s.i * PX, 0, -s.r * PZ]; }

  /* ---------- camera ---------- */
  function basis(yaw, pitch) { var F = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], R = norm(cross(F, [0, 1, 0])); return { f: F, r: R, u: cross(R, F) }; }
  function eyeFor(at, b, asp, fr) { var t = Math.tan(FOV / 2), D = HY / (fr.h * t); return add(sub(at, scl(b.f, D)), add(scl(b.r, -fr.x * asp * t * D), scl(b.u, -fr.y * t * D))); }
  function screenPose(fr, asp, yaw, pitch) {   // a drive held in front of the camera, its face to us
    var b = cam.b, t = Math.tan(FOV / 2), D = HY / (fr.h * t), z = scl(b.f, -1);
    var p = add(add(cam.pos, scl(b.f, D)), add(scl(b.r, (fr.x || 0) * t * asp * D), scl(b.u, (fr.y || 0) * t * D)));
    return { p: p, q: qMul(qAxis(b.r, pitch), qMul(qAxis(b.u, yaw), qBasis(z, b.u, scl(b.r, -1)))), D: D };
  }
  function toScreen(v) { var w = sub(v, cam.pos), t = Math.tan(FOV / 2), z = dot(w, cam.b.f); return [(dot(w, cam.b.r) / z / t / (W / H) * 0.5 + 0.5) * cvs.clientWidth, (0.5 - dot(w, cam.b.u) / z / t * 0.5) * cvs.clientHeight, z]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  /* ---------- pictures inside the glass ---------- */
  function srgb(w, h, src, mip) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    smooth(gl.TEXTURE_2D, mip); return t;
  }
  function smooth(kind, mip) {
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip) { gl.generateMipmap(kind); var e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(kind, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  }
  // the owner's drawing, laser-engraved: outlines and conductors as fine lines, the parts' own colours as a thin film
  // between them. The black board and the silver shell are gone: that is the crystal itself now
  function trace(u, v) {     // is this point (mm on the face) on one of the flex's conductors? They run down from the screens and turn right, nested, into the controllers
    var a = (u - 13.2) / 19.1, b = (95 - v) / 17, s = v < 78 ? (u < 34 ? a * 15 : (u - 35) / 5.5 * 5) : u > 32.3 ? b * 15 : Math.min(a, b) * 15, d = Math.abs(s - Math.floor(s) - 0.5);
    return 1 - clamp((d - 0.17) / 0.12, 0, 1);
  }
  function steps(list) { return list.reduce(function (p, f) { return p.then(function () { return new Promise(function (r) { setTimeout(r, 0); }); }).then(f); }, Promise.resolve()); }      // one after the other, with room for the loading screen to move in between
  function boardCanvas() {
    var c = DM.lodCanvas(), x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), a = im.data, w = c.width, h = c.height, L = new Float32Array(w * h);
    function grey() { for (var i = 0, q = 0; q < L.length; q++, i += 4) L[q] = a[i] * 0.35 + a[i + 1] * 0.45 + a[i + 2] * 0.2; }
    function part(n) { return function () { cut(Math.floor(h * n / 4) * w, Math.floor(h * (n + 1) / 4) * w); }; }
    function cut(from, to) { for (var i, q = from; q < to; q++) {
      i = q * 4; var X = q % w, Y = (q - X) / w, u = X / w * 101.6, v = Y / h * 147, hi = Math.max(a[i], a[i + 1], a[i + 2]), lo = Math.min(a[i], a[i + 1], a[i + 2]), k = 0;
      if (X > 2 && Y > 2 && X < w - 3 && Y < h - 3 && u > 5.5 && u < 96 && v > 5.5 && v < 141.5 && !(u > 8.4 && u < 93.2 && v > 8.4 && v < 57.6) && !(u > 43.4 && u < 93.2 && v > 60.4 && v < 74)) {   // not the rim, not behind the two screens
        var gx = L[q + 2] - L[q - 2], gy = L[q + 2 * w] - L[q - 2 * w], line = clamp((Math.sqrt(gx * gx + gy * gy) - 9) / 46, 0, 1), vivid = clamp((hi - lo - 40) / 60, 0, 1), film = clamp((hi - 50) / 60, 0, 1) * mix(0.13, 0.42, vivid);
        k = Math.max(film, line); var b = line * (vivid > 0.3 ? 0.25 : 0.7), tr = a[i] > 200 && a[i + 2] < 110 ? trace(u, v) : -1;
        if (tr >= 0) { k = 0.10 + 0.90 * tr; b = 0.12 * tr; }                                                     // orange flex: every conductor for itself
        a[i] += (255 - a[i]) * b; a[i + 1] += (255 - a[i + 1]) * b * (vivid > 0.3 ? 0.6 : 1); a[i + 2] += (255 - a[i + 2]) * b * (vivid > 0.3 ? 0.4 : 1);
      }
      a[i + 3] = 255 * k;
    } }
    return steps([grey, part(0), part(1), part(2), part(3), function () { x.putImageData(im, 0, 0); return c; }]);
  }
  function noSignal(w, h, code, hex) {          // a file without a cover yet: its number, in dots
    var c = document.createElement('canvas'), x, rgb = hex || '#3b7fe0'; c.width = w; c.height = h; x = c.getContext('2d');
    var g = x.createRadialGradient(w * 0.5, h * 1.15, 0, w * 0.5, h * 1.15, w * 0.8); g.addColorStop(0, rgb); g.addColorStop(1, '#020203'); x.fillStyle = '#020203'; x.fillRect(0, 0, w, h); x.globalAlpha = 0.55; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
    if (window.DotFont) { var p = w / 46, s = String(code || ''), tw = DotFont.width(s, p); DotFont.draw(x, s, (w - tw) / 2, h * 0.30, { pitch: p, r: p * 0.40, on: '#f1f0ea' }); var p2 = w / 130; DotFont.draw(x, 'NO SIGNAL', (w - DotFont.width('NO SIGNAL', p2)) / 2, h * 0.76, { pitch: p2, r: p2 * 0.42, on: 'rgba(241,240,234,.65)' }); }
    return c;
  }
  function fit(cv, el, w, h) {                  // fill the screen's shape, as object-fit: cover
    var iw = el.videoWidth || el.naturalWidth || el.width, ih = el.videoHeight || el.naturalHeight || el.height, s = Math.max(w / iw, h / ih), x = cv.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(el, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s);
  }
  function toLayer(k, src) {
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.shelf); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, LW, LH, 1, gl.RGBA, gl.UNSIGNED_BYTE, src); tex.shelfOld = true;
  }
  function fillShelf() {
    var n = Math.max(1, shelf.length); if (tex.shelf) gl.deleteTexture(tex.shelf);
    tex.shelf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.shelf);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.SRGB8_ALPHA8, LW, LH, n); smooth(gl.TEXTURE_2D_ARRAY, true);
    var list = shelf, slices = []; for (var a = 0; a < list.length; a += 4) slices.push(a);
    return steps(slices.map(function (a) { return function () { if (shelf === list) list.slice(a, a + 4).forEach(function (s, k) { fillOne(s, a + k); }); }; }));
  }
  function fillOne(s, k) {
      toLayer(k, noSignal(LW, LH, s.code, s.hex)); if (!s.src) return;
      var im = new Image(); im.decoding = 'async'; im.onload = function () { if (shelf[k] !== s) return; var c = document.createElement('canvas'); c.width = LW; c.height = LH; fit(c, im, LW, LH); toLayer(k, c); }; im.src = s.src;
  }
  function uploadCover() { gl.bindTexture(gl.TEXTURE_2D, tex.cover); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, coverCv); gl.generateMipmap(gl.TEXTURE_2D); }
  var dots = {};                                // the ticker's pieces, painted once: the unlit matrix, the two lines, the cursor
  function strip(key, text, color) {
    var d = dots[key]; if (d && d.text === text) return d.cv;
    var c = d ? d.cv : document.createElement('canvas'), p = 6; c.width = Math.max(2, Math.ceil(window.DotFont.width(text, p)) + p); c.height = p * 8;
    window.DotFont.draw(c.getContext('2d'), text, 0, 0, { pitch: p, r: 2.4, on: color }); dots[key] = { text: text, cv: c }; return c;
  }
  function drawDots(now) {                      // the dot-matrix screen: what is mounted, as a ticker
    var x = dotCv.getContext('2d'), w = dotCv.width, h = dotCv.height, p = 6, cols = Math.floor(w / p), rows = Math.floor(h / p), D = window.DotFont;
    if (!dots.bg) {
      dots.bg = document.createElement('canvas'); dots.bg.width = w; dots.bg.height = h; var q = dots.bg.getContext('2d');
      q.fillStyle = '#030303'; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,255,255,.05)'; for (var b = 0; b < rows; b++) for (var a = 0; a < cols; a++) q.fillRect(a * p + 2, b * p + 2, 2, 2);
    }
    x.drawImage(dots.bg, 0, 0);
    var l1 = logState.lines[0] || '', l2 = logState.lines[1] || '', span = D.width(l1, p), room = cols * p, one = strip('one', l1, '#f4f4ef'), blink = Math.floor(now / 500) % 2;
    if (span > room - p * 2) { var cyc = span + room * 0.4, off = -(((now - logState.t0) / 1000 * 40) % cyc) + p; x.drawImage(one, off, p * 1.5); x.drawImage(one, off + cyc, p * 1.5); }
    else x.drawImage(one, p, p * 1.5);
    x.drawImage(blink ? strip('two_', l2 + '_', '#ff7a38') : strip('two', l2 + ' ', '#ff7a38'), p, p * 10.5);
    gl.bindTexture(gl.TEXTURE_2D, tex.dot); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, dotCv); gl.generateMipmap(gl.TEXTURE_2D);
  }

  /* ---------- sizes ---------- */
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(2, Math.round(cvs.clientWidth * dpr)), h = Math.max(2, Math.round(cvs.clientHeight * dpr)), cap = Math.min(1, Math.sqrt(Math.max(budget * 3.2, 1.1e6) / (w * h)));
    w = Math.round(w * cap); h = Math.round(h * cap); var s = Math.min(0.8, Math.sqrt(budget / (w * h))), rw = Math.max(64, Math.round(w * s)), rh = Math.max(64, Math.round(h * s));
    if (tg && w === W && h === H && rw === RW && rh === RH) return;
    W = w; H = h; RW = rw; RH = rh; if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; }
    if (tg) [tg.raw, tg.a, tg.b, tg.mid].forEach(kit.drop);
    tg = { raw: kit.target(RW, RH), a: kit.target(RW, RH), b: kit.target(RW, RH), mid: kit.target(W, H) }; tg.hall = tg.a; was = null;
    [tg.a, tg.b].forEach(function (t) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); });
  }

  /* ---------- time ---------- */
  function fire() { if (card.cb) { var cb = card.cb; card.cb = null; cb(); } }
  function step(dt, now) {
    var asp = W / H, spd = reduce ? 6 : 1, me = find(sel.col, sel.file), k;
    time += dt; ptr.x = damp(ptr.x, ptr.tx, 3, dt); ptr.y = damp(ptr.y, ptr.ty, 3, dt);
    rack.forEach(function (s) {
      s.lit = damp(s.lit, s.litTo, 4, dt); if (s !== me) s.up = damp(s.up, 0, reduce ? 40 : 7, dt);
      if (s.delay > 0) { s.delay -= dt; return; } s.top = damp(s.top, s.to, reduce ? 30 : intro.on ? 3.0 : 6, dt);
    });
    if (me.delay <= 0) me.up = damp(me.up, me.top > FULL * 0.72 ? 1 : 0, reduce ? 40 : 3.6, dt);

    // camera: the start page's view (frames.start) and the hall's (frames.field) are two ends of one move
    if (view.t < 1) { view.t = reduce ? 1 : Math.min(1, view.t + dt / 1.9); view.k = mix(view.from, view.to, ease(view.t)); if (view.t >= 1 && view.cb) { var vc = view.cb; view.cb = null; vc(); } }
    var at = add(mix3(slotPos(me), [0, 0, 0], view.k), [0, HY + 0.10, 0]), sway = reduce ? 0 : 1, ck = reduce ? 40 : view.t < 1 ? 12 : 4.2, A = frames.field, B = frames.start, vk = view.k;
    cam.b = basis(mix(YAW, B.yaw, vk) + (ptr.x * 0.035 + 0.010 * Math.sin(time * 0.23)) * sway, mix(PITCH, B.pitch, vk) + (ptr.y * 0.022 + 0.006 * Math.sin(time * 0.31)) * sway);
    var want = eyeFor(at, cam.b, asp, vk ? { x: mix(A.x, B.x, vk), y: mix(A.y, B.y, vk), h: Math.exp(mix(Math.log(A.h), Math.log(B.h), vk)) } : A); want = add(want, scl(cam.b.f, -0.35 * ease(card.t)));
    if (!cam.pos) cam.pos = want.slice();
    if (intro.on === 1) { intro.on = 2; intro.t = 0; intro.from = add(want, add(scl(cam.b.f, view.to ? -2.4 : -6), [0, view.to ? 0.5 : 1.6, 0])); }
    if (intro.on === 2) { intro.t += dt / (view.to ? 2.0 : 2.6); var ip = clamp(intro.t, 0, 1), ie = 1 - Math.pow(1 - ip, 3) * (1 - ip * 0.35); cam.pos = mix3(intro.from, want, ie); if (ip >= 1) intro.on = 0; }
    else cam.pos = [damp(cam.pos[0], want[0], ck, dt), damp(cam.pos[1], want[1], ck, dt), damp(cam.pos[2], want[2], ck, dt)];

    // the drive in the hand: out of the rack → (detail) → onto the dock. Same clock as in the older hall
    if (card.mode === 'opening') { card.t += dt / 1.15 * spd; if (card.t >= 1) { card.t = 1; card.mode = 'detail'; } }
    if (card.mode === 'closing') {
      if (card.back < 1) { card.back += dt / 0.38 * spd; card.yaw = damp(card.yaw, 0, 12, dt); card.pitch = damp(card.pitch, 0, 12, dt); card.spin = 0; if (card.back >= 1) { card.yaw = 0; card.pitch = 0; } }
      else { card.t -= dt * spd; if (card.t <= 0) { card.t = 0; card.mode = 'field'; fire(); } }
    }
    if (card.mode === 'plugging') {
      card.c += dt * spd / 0.75; if (card.t < 1) card.t = Math.max(card.t, Math.min(1, card.c / 1.3));
      card.yaw = damp(card.yaw, 0, 10, dt); card.pitch = damp(card.pitch, 0, 10, dt); card.yawTo = card.pitchTo = 0;
      card.p = clamp((card.c - (card.fromDetail ? 0 : 0.35)) / 3.8, 0, 1); if (card.p >= 1) { card.mode = 'plugged'; fire(); }
    }
    if (card.mode === 'unplugging') {
      card.p -= dt / 0.9 * spd; if (card.home) card.t = Math.max(0, card.t - dt / 1.1 * spd);
      if (card.p <= 0) { card.p = 0; if (card.home) { card.home = false; card.mode = 'closing'; card.back = 1; } else { card.mode = 'detail'; fire(); } }
    }
    if (card.mode === 'detail') { if (card.spin > 0) { var st = Math.min(card.spin, dt * 2.6); card.spin -= st; card.yawTo += st; } card.yaw = damp(card.yaw, card.yawTo, 9, dt); card.pitch = damp(card.pitch, card.pitchTo, 9, dt); }

    // light
    for (k = 0; k < 3; k++) glow.c[k] = damp(glow.c[k], glow.to[k], 4, dt);
    var sp = slotPos(me); if (!slotAt) slotAt = [sp[0], sp[2]]; slotAt[0] = damp(slotAt[0], sp[0], 9, dt); slotAt[1] = damp(slotAt[1], sp[2], 9, dt);
    glow.k = damp(glow.k, 1 - 0.55 * ease(card.t), 2.5, dt); ring.r += dt * 4.2; ring.a *= Math.exp(-1.7 * dt); sharp = damp(sharp, cover.on ? 1 : 0, 6, dt);
    var seated = clamp((card.p - 0.9) / 0.1, 0, 1); dockOn = damp(dockOn, seated, 5, dt);
    if (cover.video && cover.el && cover.el.readyState >= 2 && frameNo % 2 === 0) { fit(coverCv, cover.el, CW, CH); uploadCover(); }
    if (window.DotFont && now - logState.last > 60) { logState.last = now; drawDots(now); }
    if (tex.shelfOld && frameNo % 6 === 0) { tex.shelfOld = false; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.shelf); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }

    // the blocks that are not simply standing in the rack: the picked one and the one going back
    loose = rack.filter(function (s) { return s.up > 0.012 || s === me; }).sort(function (a, b) { return (b === me) - (a === me) || b.up - a.up; }); loose.slice(2).forEach(function (s) { s.up = 0; }); loose = loose.slice(0, 2);
    loose.forEach(function (s) {
      var u = ease(s.up), p = slotPos(s), sw = reduce ? 0 : 1;
      s.p = [p[0], s.top - HY + u * (0.13 + 0.018 * Math.sin(time * 0.9 + s.i) * sw), p[2]];
      s.q = qMul(qAxis([0, 1, 0], -u * (0.20 + (ptr.x * 0.13 + 0.045 * Math.sin(time * 0.42)) * sw)), qAxis([0, 0, 1], u * (ptr.y * 0.05 + 0.012 * Math.sin(time * 0.57)) * sw));
    });
    var t = card.t, pl = card.p;
    if (t > 0 || pl > 0) {
      var dp = screenPose(frames.detail, asp, 0.2 + card.yaw, card.pitch), seat = screenPose({ x: 0, y: frames.plug.y, h: frames.plug.h }, asp, PLUG_YAW, PLUG_PITCH), up = qRot(seat.q, [0, 1, 0]);
      var p0 = mix3(me.p, add(me.p, [0, 1.1, 0]), ease(clamp(t / 0.45, 0, 1))), cp = mix3(p0, dp.p, ease(clamp((t - 0.25) / 0.75, 0, 1))), cq = qSlerp(me.q, dp.q, ease(clamp((t - 0.15) / 0.85, 0, 1))), sock = 1;
      if (pl > 0) {
        var a1 = ease(clamp(pl / 0.6, 0, 1)), a2 = easeOut(clamp((pl - 0.62) / 0.38, 0, 1));
        cp = mix3(mix3(cp, add(seat.p, scl(up, INS + 0.08)), a1), seat.p, a2); cq = qSlerp(cq, seat.q, a1); sock = 1 - easeOut(clamp((pl - 0.12) / 0.5, 0, 1));
      }
      me.p = cp; me.q = cq; dockPose = { p: sub(seat.p, scl(up, HY - INS + sock * 1.6)), q: seat.q };
    }
  }

  /* ---------- one frame ---------- */
  function eye() { var b = cam.b; return [cam.pos[0], cam.pos[1], cam.pos[2], Math.tan(FOV / 2), b.f[0], b.f[1], b.f[2], W / H, b.r[0], b.r[1], b.r[2], 0, b.u[0], b.u[1], b.u[2], 0]; }
  function halton(i, b) { var f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r - 0.5; }
  function common(p) {
    var b = cam.b;
    kit.bind(0, tex.atlas, p.uAtlas); kit.bind(1, tex.text, p.uText); kit.bind(2, tex.board, p.uBoard); kit.bind(3, tex.shelf, p.uShelf, gl.TEXTURE_2D_ARRAY);
    gl.uniform4fv(p.uCam, eye());
    gl.uniform4f(p.uGlow, glow.c[0], glow.c[1], glow.c[2], glow.k); gl.uniform4f(p.uSlot, slotAt[0], slotAt[1], ring.r, ring.a); gl.uniform4f(p.uS, time, glyphs, counts.length, 1);
    gl.uniform4fv(p.uL, O.lamps(4.6 + Math.sin(time * 0.16) * 0.7, mix3(O.EMBER, glow.c, 0.25), [b.r, b.u, scl(b.f, -1)]));
  }
  function draw() {
    size(); frameNo++;
    var e = ease(card.t), k, me = loose[0];
    rackData.fill(0);
    rack.forEach(function (s) { if (s.i < -G0 || s.i >= GW - G0 || s.r >= GR || loose.indexOf(s) >= 0) return; var o = (s.r * GW + s.i + G0) * 4, l = layerOf[s.r + ':' + s.i]; rackData[o] = Math.max(0, s.top); rackData[o + 1] = s.real && l !== undefined ? l : -1; rackData[o + 2] = s.lit * (1 - 0.45 * e); });
    gl.bindTexture(gl.TEXTURE_2D, tex.rack); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GR, gl.RGBA, gl.FLOAT, rackData);
    gl.disable(gl.BLEND);
    var p = P.hall, n = frameNo % 16 + 1, now = eye(); kit.pass(p, tg.raw.f, RW, RH); common(p); kit.bind(4, tex.rack, p.uRack); gl.uniform4f(p.uRes, RW, RH, halton(n, 2), halton(n, 3)); kit.quad();
    p = P.avg; var to = tg.hall === tg.a ? tg.b : tg.a; kit.pass(p, to.f, RW, RH); kit.bind(0, tg.raw.t, p.uS); kit.bind(1, tg.hall.t, p.uH); gl.uniform4fv(p.uC, now); gl.uniform4fv(p.uP, was || now); gl.uniform4f(p.uPx, 1 / RW, 1 / RH, was ? 0.10 : 1, 0); kit.quad(); tg.hall = to; was = now;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tg.hall.t); gl.generateMipmap(gl.TEXTURE_2D);
    var focus = Math.hypot.apply(null, sub(me.p, cam.pos)), dim = (1 - 0.62 * e) * (1 - 0.35 * card.p);
    p = P.lens; kit.pass(p, tg.mid.f, W, H); kit.bind(0, tg.hall.t, p.uS); gl.uniform4f(p.uF, focus, 0.020 + 0.05 * e, 0.0085 + 0.024 * e, dim); gl.uniform4f(p.uPx, 1 / W, 1 / H, W / H, frameNo); kit.quad();
    // the picked drive, only inside its box on the screen
    var withDock = card.p > 0 && dockPose, box = [1e9, 1e9, -1e9, -1e9], cw = cvs.clientWidth, chh = cvs.clientHeight;
    function reach(q, c, h) { for (var n = 0; n < 8; n++) { var v = toScreen(add(c, qRot(q, [n & 1 ? h[0] : -h[0], n & 2 ? h[1] : -h[1], n & 4 ? h[2] : -h[2]]))); if (v[2] < 0.05) { box = [0, 0, cw, chh]; return; } box = [Math.min(box[0], v[0]), Math.min(box[1], v[1]), Math.max(box[2], v[0]), Math.max(box[3], v[1])]; } }
    loose.forEach(function (s) { reach(s.q, s.p, [HX, HY, HZ]); }); var dc = null; if (withDock) { dc = add(dockPose.p, qRot(dockPose.q, [0, -0.03 - DOCK[1], 0])); reach(dockPose.q, dc, DOCK); }
    var x0 = Math.max(0, Math.floor(box[0] / cw * W) - 2), x1 = Math.min(W, Math.ceil(box[2] / cw * W) + 2), y0 = Math.max(0, Math.floor((1 - box[3] / chh) * H) - 2), y1 = Math.min(H, Math.ceil((1 - box[1] / chh) * H) + 2);
    if (x1 > x0 && y1 > y0) {
      p = P.drive; kit.pass(p, tg.mid.f, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      common(p); kit.bind(4, tg.hall.t, p.uHall); kit.bind(5, tex.cover, p.uCover); kit.bind(6, tex.dot, p.uDot); kit.bind(7, tex.label, p.uLabel);
      // behind the glass bars, moving fast: half the rays are plenty
      var N = API.onframe ? Math.min(spp, 2) : spp, Q = [], C = [], I = []; for (k = 0; k < 2; k++) { var s = loose[k] || me, l = layerOf[s.r + ':' + s.i] || 0; Q = Q.concat(mat(s.q)); C = C.concat(s.p); I.push(l, s === me ? 2 + sharp : 0, Math.max(s.lit, s === me ? 1 : 0), s === me ? 0.35 + 0.4 * glow.k + 1.7 * dockOn : 0.25 * s.up); }
      gl.uniformMatrix3fv(p.uQ, false, Q); gl.uniform3fv(p.uP, C); gl.uniform4fv(p.uI, I);
      if (withDock) { gl.uniformMatrix3fv(p.uDQ, false, mat(dockPose.q)); gl.uniform3fv(p.uDP, dc); }
      gl.uniform4f(p.uD, withDock ? 1 : 0, dockOn, loose.length, 1 + 2.5 * e); gl.uniform4f(p.uRes, W, H, N, dim); kit.quad(); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    }
    kit.post(tg.mid, W, H, W, H, { frame: frameNo, shade: 0.8 * (1 - e), calm: calm ? [calm[0], calm[1], calm[2] * (1 - e) * (1 - view.k)] : null });
    if (API.onframe) API.onframe(cvs);          // the glass bars (passage.js) bend this picture
  }
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    if (paused || !ready) { last = now; return; }
    if (last && now - last < 11) return;                                        // a 120 Hz screen: an even 60 looks calmer than 120 with gaps, at half the work
    // half the frames while the glass rods climb in front of it, and once nobody has moved for a while
    var half = API.half || (card.mode === 'field' && !intro.on && now - busyAt > 12000); if (half && last && now - last < 26) return;
    var raw = (now - (last || now)) / 1000, dt = Math.min(0.05, raw); last = now;
    if (raw > 0 && raw < 0.2 && !intro.on && !half) { slow += raw; if (++slowN === 30) { var a = slow / 30; if (a > 0.0225) { if (budget > 2.4e5) budget *= Math.max(0.5, 0.0165 / a); else if (spp > 2) spp = 2; } slow = slowN = 0; } }     // too slow for this computer? fewer rays, same picture
    size(); step(dt, now); draw();
  }
  // how fast is this computer? a few frames under the loading screen decide how many rays it gets
  function probe() {
    var px = new Uint8Array(4), i, ms, phone = Math.min(innerWidth, innerHeight) < 600;
    function one() { var t = performance.now(); step(0.016, 0); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; }
    function run(b) { return [function () { budget = b; size(); one(); ms = 1e9; }, some, some]; }
    function some() { for (i = 0; i < 2; i++) ms = Math.min(ms, one()); }          // the quickest of a few: something else may be using the graphics just now
    return steps(run(2.4e5)).then(function () { if (ms < 14) return steps(run(9e5)); }).then(function () {
    if (ms > 60 && budget < 3e5) return false;

    var b = Math.max(2.4e5, Math.min(phone ? 7e5 : 2.4e6, budget * 9.5 / Math.max(ms, 0.3))); API.info = { ms: ms, at: budget, budget: b, spp: ms > 14 ? 2 : 4 }; budget = b; spp = API.info.spp; cam.pos = null; return true; });
  }

  function fail(err) { if (!cvs || API.dead) return; API.dead = true; ready = running = false; if (err) console.warn('crystal hall off:', err.message || err); if (onfail) onfail(); }
  var API = {
    info: null, dead: false,
    // done(ok): the hall can be shown · ok = false: use the older hall instead
    init: function (canvas, done) {
      cvs = canvas; gl = cvs.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl || (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))) return false;
      reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      onfail = function () { if (done) { var d = done; done = null; d(false); } };
      cvs.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!done) done = API.onlost; fail('context lost'); });
      kit = O.kit(gl); P = kit.prog; build(); retarget(); rack.forEach(function (s) { s.top = s.to; s.lit = s.litTo; });
      coverCv = document.createElement('canvas'); coverCv.width = CW; coverCv.height = CH; dotCv = document.createElement('canvas'); dotCv.width = 528; dotCv.height = 114;
      Promise.all([kit.build([['hall', FS_HALL], ['avg', FS_AVG], ['lens', FS_LENS], ['drive', FS_DRIVE]].concat(kit.finish)), O.code(), O.atlas()]).then(function (r) {
        if (API.dead) return;
        glyphs = r[1].n; tex.text = kit.texture(r[1].w, r[1].h, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE, r[1].data, gl.NEAREST);
        tex.atlas = kit.texture(r[2].w, r[2].h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, r[2].data, gl.LINEAR);
        tex.rack = kit.texture(GW, GR, gl.RGBA32F, gl.RGBA, gl.FLOAT, null, gl.NEAREST);
        tex.board = kit.texture(4, 4, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR);
        tex.cover = srgb(CW, CH, coverCv, true); tex.dot = srgb(0, 0, dotCv, true);
        var lb = document.createElement('canvas'); lb.width = 640; lb.height = 64; var x = lb.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 640, 64); if (window.DotFont) DotFont.draw(x, 'DATA DOCK', 4, 8, { pitch: 7, r: 2.9, on: '#fff' }); tex.label = srgb(0, 0, lb, true);
        return steps([boardCanvas]).then(function (c) { gl.bindTexture(gl.TEXTURE_2D, tex.board); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); smooth(gl.TEXTURE_2D, true); return fillShelf(); }).then(probe);
      }).then(function (ok) {
        if (API.dead) return; if (!ok) return fail(new Error('too slow here'));
        ready = running = true; requestAnimationFrame(frame); if (done) { var d = done; done = null; d(true); }
      }).catch(fail);
      document.addEventListener('visibilitychange', function () { if (API.dead) return; if (document.hidden) running = false; else if (!running && ready) { running = true; last = 0; requestAnimationFrame(frame); } });
      ['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach(function (n) { addEventListener(n, function () { busyAt = performance.now(); }, { passive: true }); });
      addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
      return true;
    },
    // [{ col, file, code, hex, src }]: every crystal wears its own cover
    setShelf: function (list) { shelf = list; layerOf = {}; list.forEach(function (s, k) { layerOf[s.col + ':' + s.file] = k; }); if (ready) fillShelf(); },
    setColumns: function (c) { counts = c.slice(0, GR); build(); retarget(); rack.forEach(function (s) { s.top = s.to; s.lit = s.litTo; s.delay = 0; }); },
    select: function (col, file, instant) {
      var was = sel.col + ':' + sel.file; sel.col = Math.min(col, counts.length - 1); sel.file = file; retarget(); if (was !== col + ':' + file) { ring.r = 0; ring.a = 1; }
      if (instant) { rack.forEach(function (s) { s.top = s.to; s.lit = s.litTo; s.delay = 0; s.up = 0; }); cam.pos = null; slotAt = null; var m = find(sel.col, sel.file); if (m) m.up = 1; }
    },
    setCover: function (el, hex) {
      if (cover.video && cover.el && cover.el !== el) { try { cover.el.pause(); } catch (e) { /* */ } }
      cover.el = null; cover.video = false; cover.on = false;
      if (!el) { sharp = 0; return; }           // the shelf's own small picture (or its number) shows until the big one is here
      cover.el = el; cover.video = el.tagName === 'VIDEO'; if (!tex.cover) { cover.wait = el; }
      var go = function () { if (cover.el !== el) return; if (!tex.cover) { setTimeout(go, 60); return; } if (cover.video) { cover.on = el.readyState >= 2; if (!cover.on) el.addEventListener('loadeddata', go, { once: true }); return; } fit(coverCv, el, CW, CH); uploadCover(); cover.on = true; }; go();
    },
    setLog: function (lines) { logState.lines = lines; logState.t0 = performance.now(); },
    setGlow: function (hex) { glow.to = lin(hex); },
    setCalm: function (x, over, k) { calm = [x, over, k]; },       // the info's side of the picture stays quiet
    open: function () { if (card.mode === 'field' || card.mode === 'closing') { card.mode = 'opening'; card.back = 1; card.cb = null; } },
    close: function (cb) { if (card.mode === 'field') { if (cb) cb(); return; } card.mode = 'closing'; card.back = 0; card.cb = cb || null; card.yawTo = card.pitchTo = card.spin = card.p = 0; },
    plug: function (cb) { card.fromDetail = card.mode === 'detail'; card.mode = 'plugging'; card.c = 0; card.cb = cb || null; card.spin = 0; },
    home: function () { card.mode = 'field'; card.t = card.p = card.yaw = card.pitch = card.yawTo = card.pitchTo = card.spin = 0; card.home = false; card.cb = null; dockOn = 0; },
    unplug: function (cb, home) { card.t = 1; if (card.p <= 0) card.p = 1; card.mode = 'unplugging'; card.cb = cb || null; card.home = !!home; card.yaw = card.pitch = card.yawTo = card.pitchTo = 0; },
    skipPlug: function () { card.t = 1; card.p = 1; card.mode = 'plugged'; card.cb = null; },
    drag: function (dx, dy) { if (card.mode !== 'detail') return; card.yawTo += dx * 0.006; card.pitchTo = clamp(card.pitchTo + dy * 0.005, -0.5, 0.5); },
    release: function () { card.pitchTo = 0; },
    spin: function () { if (card.mode === 'detail') card.spin = Math.PI * 2; },
    setFrames: function (g) { for (var k in g) frames[k] = g[k]; if (!frames.field.h) frames.field.h = 0.56; },
    // where the seated dock is on screen (CSS px): the data trails start from its bottom edge
    socketRect: function () {
      if (!dockPose || !cam.pos) return null; var D = { hx: DOCK[0], hz: DOCK[2], top: -0.03, bottom: -0.03 - 2 * DOCK[1] }, q = dockPose.q, o = dockPose.p;
      function scr(v) { return toScreen(add(o, qRot(q, v))); }
      var b1 = scr([D.hx, D.bottom, D.hz]), b2 = scr([D.hx, D.bottom, -D.hz]), t1 = scr([D.hx, D.top, D.hz]), t2 = scr([D.hx, D.top, -D.hz]);
      return { x0: Math.min(b1[0], b2[0]), x1: Math.max(b1[0], b2[0]), y: Math.max(b1[1], b2[1]), top: Math.min(t1[1], t2[1]) };
    },
    // which drive is under a screen point (CSS px)? the nearest block the line of sight meets. { col, file } or null
    pick: function (px, py) {
      if (!ready || card.t > 0.02 || card.p > 0 || !cam.pos) return null;
      var t = Math.tan(FOV / 2), b = cam.b, d = norm(add(b.f, add(scl(b.r, (px / cvs.clientWidth * 2 - 1) * t * W / H), scl(b.u, (1 - py / cvs.clientHeight * 2) * t)))), best = null, bd = 1e9;
      rack.forEach(function (s) {
        var free = loose.indexOf(s) >= 0, h = free ? [HX, HY, HZ] : [HX, Math.max(0.05, s.top) / 2, HZ], c = free ? s.p : add(slotPos(s), [0, h[1], 0]), o = sub(cam.pos, c), v = d;
        if (free) { var iq = [-s.q[0], -s.q[1], -s.q[2], s.q[3]]; o = qRot(iq, o); v = qRot(iq, d); }
        var lo = -1e9, hi = 1e9; for (var k = 0; k < 3; k++) { var i = 1 / (Math.abs(v[k]) < 1e-6 ? 1e-6 : v[k]), a = (-h[k] - o[k]) * i, e = (h[k] - o[k]) * i; lo = Math.max(lo, Math.min(a, e)); hi = Math.min(hi, Math.max(a, e)); }
        if (hi > Math.max(lo, 0) && lo < bd) { bd = lo; best = s; }
      });
      return best && best.real ? { col: best.r, file: best.i } : null;
    },
    // the way in: the camera glides in, the blocks rise out of the code in a wave from the picked one
    intro: function () {
      if (reduce || !rack.length) return; intro.on = 1; ring.r = 0; ring.a = 1.6;
      rack.forEach(function (s) { var d = Math.hypot(s.i - sel.file, (s.r - sel.col) * 2.4); s.top = Math.min(s.to, 0.02); s.up = 0; s.delay = view.to ? 0.08 + d * 0.045 : 0.25 + d * 0.055; });
    },
    // the start page (true: the whole archive from further off) ↔ the hall (false). now: without the move
    view: function (on, now, cb) {
      view.from = view.k; view.to = on ? 1 : 0; view.t = now ? 1 : 0; view.cb = now ? null : cb || null; if (now) { view.k = view.to; cam.pos = null; }
      retarget(); if (now) rack.forEach(function (s) { s.top = s.to; s.lit = s.litTo; s.delay = 0; }); if (now && cb) cb();
    },
    pause: function (on) { paused = !!on; clearTimeout(restT); if (!on) { last = 0; busyAt = performance.now(); } },
    // out of sight for longer (an album is open): stand still and give the big pictures' memory back
    rest: function () { API.pause(true); API.half = false; restT = setTimeout(function () { if (paused && tg) { [tg.raw, tg.a, tg.b, tg.mid].forEach(kit.drop); tg = null; kit.freePost(); } }, 1200); },
    onframe: null, onlost: null, half: false,
    state: function () { return card.mode; },
    peek: function () { return { cam: cam, card: card, loose: loose, size: [W, H, RW, RH], budget: budget, spp: spp }; }
  };
  window.CrystalScene = API;
})();
