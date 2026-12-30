/* 千字文 on the home page: twelve stages, one for each character (see home-scenes.js for how a stage works).
   天 a gilded summit over a sea of clouds · 地 terraced fields from above · 玄 a black disc with red in it · 黄 a sun of gold leaf ·
   宇 a flying eave and its wind bell · 宙 the dial of the twelve double hours, standing at the hour it is now · 洪 waves drawn in
   fine lines, one small boat · 荒 striped hills and a line of poles · 日 the sun in the arches of the bridge ·
   月 tonight's real moon among the thirty nights of its month · 盈 leaves, blossom and lanterns filled to the brim ·
   昃 the sun sinking step by step over a city that lights up. */
(() => {
  const { TAU, r1, clamp, mix, rng, pt, poly, curve, F, S, C, R, G, RG, L, mount, ridge, cloud } = AlbumScenes.kit;
  const wide = (W, y, h) => [-W * .1, y, W * 1.2, h];
  // a closed line round a middle that wanders a little (contours, leaves)
  const blob = (x, y, r, w, n, o = .78) => { const p = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = r * w(a); return [x + Math.cos(a) * k, y + Math.sin(a) * k * o]; }); let d = 'M' + pt(p[0]); for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]; d += `C${pt([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${pt([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${pt(c)}`; } return d + 'Z'; };

  AlbumScenes.add({
    // 天
    qsky: { ink: 'light', base: '#1f4c7c', veil: .5, air: { k: 'motes', n: 46, c: ['255,240,214', '210,230,255'] },
      lights: [[.72, .3, .42, '#ff9e58', .8], [.95, .05, .45, '#2d74b4', .9], [.2, .15, .5, '#163a68', .95], [.1, .9, .45, '#5b7ea6', .7], [.85, .9, .4, '#8fa6c4', .7]],
      draw(g) {
        const { W, H, hx, hy, hr, ph } = g, q = rng(5), top = hy - hr * .74, bs = hy + hr * .95, w = hr * (ph ? 3 : 2.7), mk = ph ? 1.1 : 1.5;
        let rays = ''; for (let i = 0; i < 15; i++) { const a = -Math.PI * (.06 + i / 14 * .88), b = a + .035 + q() * .05, l = hr * (1.5 + q() * .9); rays += F(poly([[hx, top + hr * .5], [hx + Math.cos(a) * l, top + hr * .5 + Math.sin(a) * l], [hx + Math.cos(b) * l, top + hr * .5 + Math.sin(b) * l]]), 'url(#qa-r)'); }
        const sea = (y, n, c, s, o) => { let d = ''; for (let i = 0; i < n; i++) d += cloud(W * (-.08 + q() * 1.1), y + (q() - .5) * H * .07, W * (.2 + q() * .3) * (ph ? 2 : 1), H * .03 * (.7 + q()), c[(q() * c.length) | 0], r1(o * (.6 + q() * .4))); return s + d; };
        return [
          L(.03, [hx - hr * 2.4, hy - hr * 2.6, hr * 4.8, hr * 4.2], `<defs><radialGradient id="qa-r" gradientUnits="userSpaceOnUse" cx="${r1(hx)}" cy="${r1(top + hr * .5)}" r="${r1(hr * 2.1)}"><stop offset=".1" stop-color="#ffd9a0" stop-opacity=".3"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient></defs>` + rays, 'breath', `transform-origin:50% 60%`),
          L(.06, wide(W, H * .1, H * 1.1), mount(rng(81), hx - w * .5, bs + H * .1, w * .8, hr * 1.1, ['#3c6690', '#234a74', '#8fb0d0', '#5f86ae'], { n: 8, snow: 3 }) + mount(rng(84), hx + w * .52, bs + H * .1, w * .8, hr * .95, ['#3c6690', '#234a74', '#8fb0d0', '#5f86ae'], { n: 8, snow: 3 })),
          L(.09, wide(W, H * .3, H * .8), sea(hy + hr * .35, ph ? 5 : 8, ['#6f93b8', '#86a6c6', '#a9bfd6'], '', .6), 'drift', '--t:120s'),
          L(.12, wide(W, top - 20, H * 1.2), mount(rng(12), hx, top + (bs + H * .12 - top) * mk, w * mk, (bs + H * .12 - top) * mk, ['#f4a94e', '#8a4a2c', '#ffe2a2', '#e58a3c'], { n: 16, snow: 5, lean: -.03 * g.f, steep: 1.02, spine: .05 })),
          L(.2, wide(W, H * .3, H * .9), sea(hy + hr * .62, ph ? 7 : 12, ['#e9eef4', '#c9d7e6', '#f7d8b4', '#a9c0d8'], '', .85), 'drift back', '--t:96s'),
          L(.3, wide(W, H * .5, H * .8), sea(hy + hr * 1.0, ph ? 7 : 12, ['#f4f6f8', '#d6e0ea', '#b7cadd'], '', .92), 'drift', '--t:80s'),
        ];
      } },

    // 地
    qearth: { ink: 'dark', base: '#e3d8bd', veil: .7, air: { k: 'petals', n: 16, c: ['196,138,40', '122,138,70', '176,96,48'] },
      lights: [[.72, .45, .45, '#d9b46c', .7], [.95, .1, .4, '#efe6cf', .9], [.15, .2, .5, '#efe7d3', .9], [.2, .9, .4, '#d8caa2', .8], [.9, .95, .4, '#b9b77e', .7]],
      draw(g) {
        const { W, H, hx, hy, hr, ph } = g, q = rng(9), P = [q() * 6, q() * 6, q() * 6], w = k => a => 1 + .13 * Math.sin(a * 2 + P[0] + k * .16) + .08 * Math.sin(a * 3 + P[1] - k * .1) + .045 * Math.sin(a * 5 + P[2]);
        const cs = ['#8b9a56', '#a7ad62', '#c6b268', '#d9bf78', '#c99a4e', '#b47a3c', '#96994e', '#7f8f50', '#a8a65a', '#d2ae5e', '#e0c98e', '#c68f48', '#a9602f'], n = 13; let t = '';
        for (let i = 0; i < n; i++) { const k = 1 - i / n, r = hr * (.12 + k * 1.12), cx = hx + g.f * hr * .1 * (1 - k), cy = hy - hr * .16 * (1 - k); const d = blob(cx, cy, r, w(i), 26); t += F(blob(cx, cy + r * .035 + 3, r * 1.012, w(i), 26), '#5d4a26', 'opacity=".22"') + F(d, cs[i]) + S(d, '#fff6da', 1.3, 'opacity=".5"'); 
          // furrows: the plough follows the terrace
          for (let j = 1; j < 4; j++) t += S(blob(cx, cy, r * (1 - j * .018), w(i), 26), i % 3 ? '#5e5a2c' : '#fff3cc', .7, 'opacity=".28"'); }
        const ox = hx + g.f * hr * .1, oy = hy - hr * .15, tree = (x, y, s, c) => C(x + s * .5, y + s * .45, s, '#4d3f1e', 'opacity=".2"') + C(x, y, s, c) + C(x - s * .28, y - s * .28, s * .55, '#ffffff', 'opacity=".12"'); let tr = tree(ox, oy, hr * .055, '#54663a');
        for (let i = 0; i < 34; i++) { const a = q() * TAU, l = hr * (.35 + q() * .78); tr += tree(hx + Math.cos(a) * l, hy + Math.sin(a) * l * .74, hr * (.012 + q() * .02), ['#5c6f3c', '#6f7d42', '#8a7a36', '#9c5a30'][(q() * 4) | 0]); }
        // a path, and one person on it with a long shadow
        const path = curve([[hx - hr * 1.2, hy + hr * .75], [hx - hr * .7, hy + hr * .5], [hx - hr * .46, hy + hr * .16], [hx - hr * .12, hy + hr * .2], [ox - hr * .06, oy + hr * .1]]), mx = hx - hr * .46, my = hy + hr * .17;
        const man = F(poly([[mx, my], [mx + hr * .16, my + hr * .045], [mx + hr * .16, my + hr * .058], [mx, my + 4]]), '#40341a', 'opacity=".45"') + C(mx, my, 4.4, '#2b2415') + C(mx, my, 2.5, '#c0402a');
        const far = ridge(rng(4), -W * .1, W * 1.1, H * .9, H * .03, 7, H * 1.3);
        let ln = ''; for (let i = 0; i < (ph ? 7 : 11); i++) ln += S(blob(hx, hy, hr * (1.36 + i * .17), w(-i), 26), '#8c7440', .8, `opacity="${r1(.34 - i * .026)}"`);
        return [L(.03, wide(W, -H * .3, H * 1.7), ln), L(.12, [hx - hr * 1.7, hy - hr * 1.4, hr * 3.4, hr * 2.8], t + S(path, '#f3e6c2', hr * .016, 'stroke-linecap="round"') + tr + man, 'breath'), L(.3, wide(W, H * .8, H * .5), F(far.d, '#9a9658', 'opacity=".55"'))];
      } },

    // 玄
    qink: { ink: 'dark', base: '#dbd9d2', veil: .66, air: { k: 'smoke', n: 6, c: ['40,38,38'] },
      lights: [[.72, .46, .4, '#c4bfb6', .8], [.95, .1, .4, '#e6e4de', .9], [.15, .15, .5, '#e9e7e2', .9], [.15, .95, .4, '#c9c6be', .8], [.9, .95, .35, '#b8a8a0', .6]],
      draw(g) {
        const { W, H, hx, hy, hr } = g, q = rng(21), r = hr * .8;
        const arc = (R0, a, l, c, w, o) => S(`M${pt([hx + Math.cos(a) * R0, hy + Math.sin(a) * R0])}A${r1(R0)} ${r1(R0)} 0 ${l > Math.PI ? 1 : 0} 1 ${pt([hx + Math.cos(a + l) * R0, hy + Math.sin(a + l) * R0])}`, c, w, `opacity="${o}" stroke-linecap="round"`);
        // the brush going round: wet where it starts, dry where it ends
        let br = ''; for (let i = 0; i < 190; i++) { const k = (q() + q()) / 2, R0 = r * (.93 + k * .25), a = -2.3 + q() * .5, l = Math.max(.4, (5.6 - Math.abs(k - .5) * 5) * (.55 + q() * .5)); br += arc(R0, a, l, '#171515', .7 + q() * 2.6, r1(.25 + q() * .6)); }
        let red = ''; for (let i = 0; i < 26; i++) red += arc(r * (.9 + q() * .09), q() * TAU, .5 + q() * 1.6, '#a82a1e', .6 + q() * 1.5, r1(.3 + q() * .5));
        let sp = ''; for (let i = 0; i < 46; i++) { const a = -.6 + q() * 1.7, d = r * (1.16 + q() * q() * .6); sp += C(hx + Math.cos(a) * d, hy + Math.sin(a) * d, .8 + q() * q() * hr * .016, '#1b1918', `opacity="${r1(.4 + q() * .5)}"`); }
        const x = g.f, dr = [.2, .34, .52].map((v, i) => { const bx = hx + x * r * v, y0 = hy + Math.sqrt(1 - v * v) * r * .98, l = hr * [.3, .17, .1][i]; return S(`M${r1(bx)} ${r1(y0)}V${r1(y0 + l)}`, '#171515', [2.6, 1.8, 1.4][i], 'stroke-linecap="round"') + C(bx, y0 + l, [3.6, 2.6, 2][i], '#171515'); }).join('');
        const df = `<defs>${RG('qk-d', [[0, '#1c1513'], [.62, '#110f0f'], [.93, '#0c0b0b'], [1, '#2a100c']])}${RG('qk-w', [[.55, '#3a3533', .34], [.78, '#4a4442', .14], [1, '#4a4442', 0]])}${RG('qk-r', [[0, '#7c1d14', .5], [1, '#7c1d14', 0]])}</defs>`;
        return [
          L(.03, [hx - hr * 2, hy - hr * 2, hr * 4, hr * 4], df + `<ellipse cx="${r1(hx + x * hr * .16)}" cy="${r1(hy + hr * .1)}" rx="${r1(hr * 1.7)}" ry="${r1(hr * 1.45)}" fill="url(#qk-w)"/>`, 'glide'),
          L(.1, [hx - hr * 1.5, hy - hr * 1.5, hr * 3, hr * 3], df + C(hx, hy, r * .95, 'url(#qk-d)') + C(hx - x * r * .3, hy - r * .28, r * .6, 'url(#qk-r)') + red, 'breath'),
          { z: .1, box: [-hr * 1.4, -hr * 1.4, hr * 2.8, hr * 2.8], inner: `<g transform="translate(${r1(-hx)} ${r1(-hy)})">${br}</g>`, at: [hx, hy], cls: 'spin', style: '--t:360s' },
          L(.14, [hx - hr * 1.7, hy - hr * 1.4, hr * 3.4, hr * 3], sp + dr),
        ];
      } },

    // 黄
    qgold: { ink: 'light', base: '#2c1706', veil: .62, air: { k: 'embers', n: 80, c: ['255,206,104', '255,232,170', '232,160,60'] },
      lights: [[.72, .45, .42, '#c27a1c', .85], [.95, .1, .4, '#5a300c', .9], [.15, .15, .5, '#3a2008', .95], [.2, .95, .4, '#4a2a0c', .85], [.9, .9, .35, '#8a5212', .7]],
      draw(g) {
        const { W, H, hx, hy, hr, ph } = g, q = rng(33), s = hr * (ph ? .17 : .128), gold = ['#e9b444', '#f3c860', '#d99a2c', '#f8d98a', '#cf8c24', '#eebd52', '#e2a838'];
        let a = '', b = '', fly = ''; const n = Math.ceil(hr * 1.1 / s);
        for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = hx + i * s, y = hy + j * s, d = Math.hypot(i, j) * s / (hr * .92); if (d > 1.04 || (d > .86 && q() < (d - .84) * 3)) continue;
          const m = .8 + q() * 1.2, c = gold[(q() * gold.length) | 0], z = () => (q() - .5) * m * 1.6; const p = [[x - s / 2 + z(), y - s / 2 + z()], [x + s / 2 + z(), y - s / 2 + z()], [x + s / 2 + z(), y + s / 2 + z()], [x - s / 2 + z(), y + s / 2 + z()]];
          a += F(poly(p), c, `opacity="${r1(.86 + q() * .14)}"`); if (q() < .75) a += F(poly([p[0], p[1], [mix(p[2][0], p[3][0], q()), mix(p[1][1], p[2][1], .6)], p[3]]), 'url(#qg-s)', `opacity="${r1(q() * .8)}"`);
          // the creases of the leaf, and here and there the red ground showing
          if (q() < .5) b += S(`M${pt([mix(p[0][0], p[1][0], q()), p[0][1]])}L${pt([mix(p[3][0], p[2][0], q()), p[2][1]])}`, '#8a4f10', .6, 'opacity=".4"'); if (q() < .05) b += F(blob(x + (q() - .5) * s * .7, y + (q() - .5) * s * .7, s * (.05 + q() * .13), t => .7 + .5 * Math.abs(Math.sin(t * 2.3)), 8, .8), '#8c1f12', 'opacity=".7"'); }
        for (let i = 0; i < 26; i++) { const t = q() * TAU, d = hr * (1.02 + q() * .5), z = s * (.14 + q() * .3), x = hx + Math.cos(t) * d, y = hy + Math.sin(t) * d, r = q() * 3; fly += F(poly([[x + Math.cos(r) * z, y + Math.sin(r) * z], [x + Math.cos(r + 1.5) * z * .9, y + Math.sin(r + 1.5) * z * .7], [x + Math.cos(r + 3.1) * z, y + Math.sin(r + 3.1) * z], [x + Math.cos(r + 4.6) * z * .8, y + Math.sin(r + 4.6) * z]]), gold[(q() * 7) | 0], `opacity="${r1(.5 + q() * .5)}"`); }
        // roof tiles along the foot, glazed
        let tl = ''; const tw = ph ? 34 : 46; for (let r = 0; r < 3; r++) for (let x = -W * .1; x < W * 1.1; x += tw) { const X = x + (r % 2 ? tw / 2 : 0), Y = H * .9 + r * tw * .62; tl += F(`M${r1(X - tw / 2)} ${r1(Y)}A${r1(tw / 2)} ${r1(tw / 2)} 0 0 0 ${r1(X + tw / 2)} ${r1(Y)}Z`, ['#7a430e', '#8f5314', '#6b390b'][(q() * 3) | 0]) + S(`M${r1(X - tw / 2)} ${r1(Y)}A${r1(tw / 2)} ${r1(tw / 2)} 0 0 0 ${r1(X + tw / 2)} ${r1(Y)}`, '#e0a03c', 1.2, 'opacity=".6"'); }
        const df = `<defs>${G('qg-s', [[0, '#fff4c8', .75], [1, '#fff4c8', 0]])}${RG('qg-g', [[0, '#ffb84a', .55], [.6, '#ff9a2a', .16], [1, '#ff9a2a', 0]])}</defs>`;
        return [L(.03, [hx - hr * 2.2, hy - hr * 2.2, hr * 4.4, hr * 4.4], df + C(hx, hy, hr * 2.1, 'url(#qg-g)'), 'breath'), L(.1, [hx - hr * 1.3, hy - hr * 1.3, hr * 2.6, hr * 2.6], df + a + b, 'shimmer'), L(.18, [hx - hr * 1.8, hy - hr * 1.8, hr * 3.6, hr * 3.6], fly, 'float'), L(.28, wide(W, H * .88, H * .3), tl)];
      } },

    // 宇
    qeaves: { ink: 'light', base: '#16294c', veil: .6, air: { k: 'snow', n: 70, c: ['235,240,250'] },
      lights: [[.75, .6, .42, '#c8583a', .7], [.9, .1, .45, '#2c5594', .9], [.15, .15, .5, '#1a3868', .95], [.15, .95, .4, '#0f1d3a', .9], [.6, .9, .35, '#6a3f5a', .7]],
      draw(g) {
        const { W, H, hx, hy, hr, f, ph } = g, q = rng(8), E = W * (f > 0 ? 1.12 : -.12), D = Math.abs(E - hx) + hr * .8;   // the roof comes in from the outer edge; its corner points inwards and up
        const P = (u, v) => [E - f * D * u, v];   // u: 0 at the edge, 1 at the tip
        const eave = (y, sc, z, dim) => {
          const n = 46, low = u => y + hr * sc * (.34 - .1 * u - .62 * Math.pow(u, 5)), up = u => low(u) - hr * sc * (.6 * (1 - u) + .035), k = 1.0; let s = '';
          const A = Array.from({ length: n + 1 }, (_, i) => P(i / n * k, up(i / n))), B = Array.from({ length: n + 1 }, (_, i) => P(i / n * k, low(i / n)));
          s += F(poly([...A, ...B.slice().reverse()]), dim ? '#132544' : 'url(#qe-t)');
          // rows of tiles running down to the drip edge
          for (let i = 1; i < n; i++) { const u = i / n; s += S(`M${pt(P(u * .93, up(u * .93)))}L${pt(P(u, low(u)))}`, dim ? '#2a4372' : '#b56a3a', dim ? 1 : 2.2, 'opacity=".55"'); if (!dim) s += C(...P(u, low(u)), hr * .017 * sc, '#e7a35a') + C(...P(u, low(u)), hr * .009 * sc, '#8a3a20'); }
          s += S(curve(A), dim ? '#4a689c' : '#f0b878', dim ? 1.5 : 3.2, 'stroke-linecap="round"');
          // under the eave: rafter ends, two rows, lit from below
          if (!dim) { const C2 = B.map(([x, yy], i) => [x + f * hr * .02, yy + hr * sc * (.13 * (1 - i / n) + .02)]); s += F(poly([...B, ...C2.slice().reverse()]), '#7c2417'); for (let i = 1; i < n - 1; i++) { const u = i / n, [x, yy] = P(u, low(u)), t = hr * sc * .022; s += R(x - t, yy + hr * sc * .03, t * 1.5, t * 1.9, i % 2 ? '#2f7a74' : '#e8b65c') + R(x - t * .8, yy + hr * sc * (.03 + .062 * (1 - u)), t * 1.2, t * 1.5, '#d98a3c', 'opacity=".9"'); }
            // little beasts on the ridge, walking up to the corner
            for (let i = 0; i < 6; i++) { const u = .7 + i * .045, [x, yy] = P(u, up(u)), t = hr * .034 * sc; s += F(`M${r1(x - t)} ${r1(yy)}C${r1(x - t)} ${r1(yy - t * 1.6)} ${r1(x - f * t * .4)} ${r1(yy - t * 1.4)} ${r1(x - f * t * .5)} ${r1(yy - t * 2.5)}L${r1(x - f * t * 1.2)} ${r1(yy - t * 2.1)}L${r1(x - f * t * .9)} ${r1(yy)}Z`, '#f0b878'); } }
          return s;
        };
        const y1 = hy - hr * .02, tip = P(1, y1 + hr * (.34 - .1 - .62)), wallTop = y1 + hr * .42;
        // columns and a red wall under it
        let wall = F(poly([P(0, wallTop - hr * .2), P(.62, wallTop - hr * .02), P(.6, H * 1.25), P(0, H * 1.25)]), '#4c1512'); for (let i = 0; i < 6; i++) { const u = .03 + i * .11, [x] = P(u, 0); wall += R(x - hr * .035, wallTop - hr * .1, hr * .07, H, '#8a2a1c') + R(x - hr * .035, wallTop - hr * .1, hr * .018, H, '#c04a2c', 'opacity=".7"'); if (i < 5) wall += R(x - f * D * .055 - hr * .1, wallTop + hr * .2, hr * .2, H, '#ffb45c', 'opacity=".32"') + S(Array.from({ length: 5 }, (_, j) => `M${r1(x - f * D * .055 - hr * .1 + j * hr * .05)} ${r1(wallTop + hr * .2)}v${r1(H)}`).join(''), '#3a0f0c', 1.4); }
        const df = `<defs>${G('qe-t', [[0, '#c98044'], [.35, '#7d3f22'], [1, '#3d1d18']])}${RG('qe-g', [[0, '#ffb868', .5], [1, '#ffb868', 0]])}</defs>`, k = hr * .11;
        const bell = S(`M0 0v${r1(k * .9)}`, '#e7b26a', 1.4) + F(`M${r1(-k * .28)} ${r1(k * .9)}h${r1(k * .56)}C${r1(k * .42)} ${r1(k * 1.5)} ${r1(k * .44)} ${r1(k * 1.8)} ${r1(k * .62)} ${r1(k * 2.15)}H${r1(-k * .62)}C${r1(-k * .44)} ${r1(k * 1.8)} ${r1(-k * .42)} ${r1(k * 1.5)} ${r1(-k * .28)} ${r1(k * .9)}Z`, '#d59a4c') + S(`M${r1(-k * .5)} ${r1(k * 1.85)}H${r1(k * .5)}M0 ${r1(k * 2.1)}v${r1(k * .9)}`, '#6d3f1a', 1.2) + F(`M${r1(-k * .3)} ${r1(k * 3)}h${r1(k * .6)}l${r1(k * .12)} ${r1(k * .5)}l${r1(-k * .42)} ${r1(-k * .14)}l${r1(-k * .42)} ${r1(k * .14)}Z`, '#e7b26a');
        const box = [Math.min(E, tip[0]) - 60, -H * .3, Math.abs(E - tip[0]) + 120, H * 1.7];
        return [L(.03, box, eave(y1 - hr * .78, .72, 0, 1)), L(.06, wide(W, 0, H * 1.2), df + `<ellipse cx="${r1(hx + f * hr * .6)}" cy="${r1(wallTop + hr * .5)}" rx="${r1(hr * 1.6)}" ry="${r1(hr * .9)}" fill="url(#qe-g)"/>`, 'breath'), L(.13, box, df + wall), L(.15, box, df + eave(y1, 1, 1)), { z: .15, box: [-k, 0, k * 2, k * 4], inner: bell, at: [tip[0] + f * hr * .05, tip[1] + hr * .05], cls: 'hang' }];
      } },

    // 宙
    qtime: { ink: 'light', base: '#170d16', veil: .66, air: { k: 'motes', n: 34, c: ['255,190,120', '255,120,90', '180,190,255'] },
      lights: [[.72, .46, .4, '#7a2a20', .8], [.95, .1, .4, '#2a1a3c', .9], [.15, .15, .5, '#1e1424', .95], [.15, .95, .4, '#3a1a1a', .85], [.8, .95, .35, '#8a4a1c', .75]],
      draw(g) {
        const { W, H, hx, hy, hr } = g, q = rng(14), now = new Date(), h = now.getHours() + now.getMinutes() / 60, Z = '子丑寅卯辰巳午未申酉戌亥', cur = Math.floor((h + 1) / 2) % 12;
        const at = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
        let ring = C(0, 0, hr * .98, 'none', 'stroke="#f0c48a" stroke-width="1.2" opacity=".7"') + C(0, 0, hr * .74, 'none', 'stroke="#f0c48a" stroke-width=".9" opacity=".5"'), tick = '';
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, p = at(a, hr * .86), on = i === cur, s = hr * .13; const b0 = a - TAU / 24, b1 = a + TAU / 24; if (on) ring += F(`M${pt(at(b0, hr * .98))}A${r1(hr * .98)} ${r1(hr * .98)} 0 0 1 ${pt(at(b1, hr * .98))}L${pt(at(b1, hr * .74))}A${r1(hr * .74)} ${r1(hr * .74)} 0 0 0 ${pt(at(b0, hr * .74))}Z`, '#d8452c');
          ring += `<text x="${r1(p[0])}" y="${r1(p[1])}" font-family="Songti SC,STSong,Noto Serif SC,SimSun,serif" font-size="${r1(s)}" fill="${on ? '#fff3df' : '#f0c48a'}" opacity="${on ? 1 : .8}" text-anchor="middle" dominant-baseline="central" transform="rotate(${r1(a * 360 / TAU)} ${r1(p[0])} ${r1(p[1])})">${Z[i]}</text>` + S(`M${pt(at(b0, hr * .74))}L${pt(at(b0, hr * .98))}`, '#f0c48a', .8, 'opacity=".4"'); }
        for (let i = 0; i < 96; i++) { const a = i / 96 * TAU; tick += S(`M${pt(at(a, hr * 1.03))}L${pt(at(a, hr * (i % 8 ? 1.055 : 1.09)))}`, '#f0c48a', i % 8 ? .8 : 1.5, 'opacity=".6"'); }
        // the needle and its shadow, and the hours already gone as an arc of light
        const a = h / 24 * TAU, n = at(a, hr * .7), side = at(a + Math.PI / 2, hr * .028), bk = at(a + Math.PI, hr * .16); let arc = ''; for (let i = 0; i < 26; i++) { const r = hr * (.24 + q() * .44), l = Math.min(a, .5 + q() * 3.6); if (a < .1) break; arc += S(`M${pt(at(a - l, r))}A${r1(r)} ${r1(r)} 0 ${l > Math.PI ? 1 : 0} 1 ${pt(at(a, r))}`, ['#ff8a4a', '#ffcf8a', '#e0442c', '#ffe9c8'][(q() * 4) | 0], .7 + q() * 2.4, `opacity="${r1(.2 + q() * .5)}" stroke-linecap="round"`); }
        const nd = F(poly([n, side, bk, [-side[0], -side[1]]]), '#fff0d8') + F(poly([n, side, bk]), '#c98a52', 'opacity=".7"') + C(0, 0, hr * .035, '#d8452c') + C(0, 0, hr * .014, '#fff0d8');
        // lights drawn out by a slow shutter
        const tr = (y, k, m, z) => { let s = ''; for (let i = 0; i < m; i++) { const o = (q() - .5) * H * .13 * z, b = H * (.05 + q() * .05) * k; s += S(curve([[-W * .1, y + o + b], [W * .22, y + o * .9 + b * .3], [W * .5, y + o * .6 - b * .5], [W * .78, y + o * .8 + b * .1], [W * 1.1, y + o - b * .9]]), ['#ff5a34', '#ffb45c', '#ffe2b0', '#e0301e', '#ff8a3c'][(q() * 5) | 0], .8 + q() * q() * 7 * z, `opacity="${r1(.18 + q() * .6)}" stroke-linecap="round"`); } return s; };
        return [L(.05, wide(W, H * .6, H * .7), tr(H * .87, 1, 22, .8), 'shimmer'), { z: .1, box: [-hr * 1.1, -hr * 1.1, hr * 2.2, hr * 2.2], inner: tick, at: [hx, hy], cls: 'spin', style: '--t:240s' }, { z: .1, box: [-hr * 1.1, -hr * 1.1, hr * 2.2, hr * 2.2], inner: C(0, 0, hr * .98, '#170d16', 'opacity=".45"') + ring + arc + nd, at: [hx, hy] }, L(.26, wide(W, H * .65, H * .7), tr(H * .98, -1, 26, 1.5), 'drift', '--t:40s')];
      } },

    // 洪
    qflood: { ink: 'light', base: '#0c4450', veil: .6, air: { k: 'drizzle', n: 60, c: ['220,245,245'] },
      lights: [[.72, .3, .42, '#7fc4bc', .75], [.95, .08, .4, '#cfe0d4', .6], [.15, .15, .5, '#11606a', .9], [.15, .95, .4, '#07303a', .95], [.85, .95, .4, '#0a4a58', .9]],
      draw(g) {
        const { W, H, hx, hy, hr, ph } = g, n = ph ? 9 : 11, y0 = hy - hr * .5, lay = [];
        const cols = ['#8ec6bd', '#74b3ae', '#5b9f9f', '#458b90', '#33777f', '#266570', '#1b5562', '#134756', '#0d3b4a', '#09303f', '#072735'];
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1), y = mix(y0, H * 1.02, Math.pow(k, 1.25)), amp = mix(H * .006, H * .06, k), wl = W * mix(.1, .42, k) * (ph ? 1.7 : 1), ph0 = i * 2.1 + 1, c = cols[Math.round(k * 10)];
          // waves with a leaning crest: up slowly, over quickly; higher where the photograph leaves room
          const f = x => { const t = x / wl + ph0, s = t - Math.floor(t), e = Math.pow(s, 1.9), near = Math.exp(-Math.pow((x - hx) / (W * .34), 2)); return y - amp * (.45 + near) * (Math.sin(e * Math.PI) * 1.5 + .25 * Math.sin(t * 2.7)); };
          const P = []; for (let x = -W * .16; x <= W * 1.16; x += Math.max(7, wl / 22)) P.push([x, f(x)]);
          let s = F(poly([...P, [W * 1.16, H * 1.4], [-W * .16, H * 1.4]]), c); const m = Math.round(mix(3, 12, k));
          for (let j = 0; j < m; j++) { const d = (j + .3) * mix(4, 10, k), q = P.map(([x, v]) => [x + d * .35, v + d + (y - v) * j / m * .55]); s += S('M' + q.map(pt).join('L'), '#e9fbf6', j ? .75 : mix(1, 2.2, k), `opacity="${r1((j ? .42 : .85) * (1 - j / m * .8))}" stroke-linejoin="round"`); }
          lay.push(L(.04 + k * .3, [-W * .16, y - H * .2, W * 1.32, H * 1.1], s, i % 2 ? 'bob' : 'bob b2'));
        }
        const b = hr * .25, boat = F(`M${r1(-b)} 0C${r1(-b * .5)} ${r1(b * .3)} ${r1(b * .5)} ${r1(b * .3)} ${r1(b * 1.05)} ${r1(-b * .1)}L${r1(b * .8)} ${r1(b * .02)}L${r1(-b * .82)} ${r1(b * .06)}Z`, '#1a1512') + F(`M${r1(-b * .34)} ${r1(b * .06)}C${r1(-b * .3)} ${r1(-b * .36)} ${r1(b * .34)} ${r1(-b * .36)} ${r1(b * .38)} ${r1(b * .04)}Z`, '#4a3524') + S(`M${r1(b * .62)} 0V${r1(-b * .5)}M${r1(b * .62)} ${r1(-b * .3)}l${r1(b * .7)} ${r1(b * .5)}`, '#1a1512', 1.6) + C(b * .62, -b * .58, b * .075, '#1a1512') + F(poly([[b * .44, -b * .58], [b * .62, -b * .74], [b * .8, -b * .58]]), '#c9a15c') + C(-b * .5, -b * .1, b * .05, '#ff7a3c');
        lay.splice(4, 0, { z: .11, box: [-b * 1.2, -b, b * 2.8, b * 1.6], inner: boat, at: [hx - g.f * hr * .1, mix(y0, H * 1.02, Math.pow(3.55 / (n - 1), 1.25)) - H * .012], cls: 'bob' });
        lay.unshift(L(.02, [hx - hr * 1.6, hy - hr * 2, hr * 3.2, hr * 2.6], `<defs>${RG('qf-s', [[0, '#fff6d8', .95], [.25, '#fff0c4', .55], [1, '#fff0c4', 0]])}</defs>` + C(hx + g.f * hr * .25, hy - hr * .72, hr * .7, 'url(#qf-s)') + C(hx + g.f * hr * .25, hy - hr * .72, hr * .13, '#fffaf0'), 'breath'));
        return lay;
      } },

    // 荒
    qwild: { ink: 'dark', base: '#d9c7a6', veil: .72, air: { k: 'sand', n: 60, c: ['120,72,34', '250,236,206'] },
      lights: [[.72, .35, .42, '#e9b98a', .7], [.95, .08, .4, '#a9cdd0', .75], [.15, .15, .5, '#e4dcc6', .9], [.15, .95, .4, '#cdb084', .85], [.85, .95, .4, '#b87a4a', .75]],
      draw(g) {
        const { W, H, hx, hy, hr, f, ph } = g, band = ['#b4492c', '#d8854a', '#e9c08a', '#c46236', '#8f3a28', '#dba066', '#5f8a88', '#e6cda0', '#a9492e', '#cf7a44', '#74504a', '#e0b078'];
        const hill = (id, seed, y, amp, hgt, o) => { const r = rng(seed), pts = []; const n = ph ? 7 : 11; for (let i = 0; i <= n; i++) { const x = W * (-.12 + i / n * 1.24), k = Math.exp(-Math.pow((x - hx) / (W * (ph ? .5 : .3)), 2)); pts.push([x, y - hgt * k - (i % 2 ? amp : 0) - r() * amp * .7]); }
          const top = curve(pts); let s = `<clipPath id="${id}"><path d="${top}L${r1(W * 1.12)} ${r1(H * 1.3)}L${r1(-W * .12)} ${r1(H * 1.3)}Z"/></clipPath><g clip-path="url(#${id})">`; const m = 15, th = H * .052;
          for (let j = 0; j < m; j++) { const yy = y - hgt - amp * 1.6 + j * th, w = i => yy + Math.sin(i * .9 + seed + j * .15) * th * .7 - f * (i - 5) * th * .16, P = Array.from({ length: 12 }, (_, i) => [W * (-.14 + i / 11 * 1.28), w(i)]); s += F(curve(P) + `L${r1(W * 1.2)} ${r1(H * 1.4)}L${r1(-W * .2)} ${r1(H * 1.4)}Z`, band[(j + seed) % band.length], `opacity="${o}"`) + S(curve(P), '#4a2016', .8, 'opacity=".28"') + S(curve(P.map(([x, v]) => [x, v + th * .4])), '#fff0d0', .8, 'opacity=".22"'); }
          // gullies: rain has run down here
          for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 5; j++) { const x = mix(pts[i][0], pts[i + 1][0], r()), t = mix(pts[i][1], pts[i + 1][1], .5), l = hgt * (.4 + r() * .8) + 40; s += F(`M${r1(x)} ${r1(t - 6)}Q${r1(x + 6 * f)} ${r1(t + l * .5)} ${r1(x + 26 * (r() - .3))} ${r1(t + l)}L${r1(x + 10)} ${r1(t + l)}Q${r1(x + 12)} ${r1(t + l * .4)} ${r1(x)} ${r1(t - 6)}Z`, '#5a2416', 'opacity=".16"'); }
          return s + '</g>' + S(top, '#fff2da', 1.4, 'opacity=".5"'); };
        const snow = mount(rng(61), hx - f * hr * .5, hy + hr * .5, hr * 2.4, hr * 1.15, ['#b9b4ae', '#7f8790', '#fbfaf6', '#b4c2cc'], { n: 11, snow: 7 }) + mount(rng(66), hx + f * hr * .85, hy + hr * .5, hr * 2.2, hr * .85, ['#b9b4ae', '#7f8790', '#fbfaf6', '#b4c2cc'], { n: 10, snow: 7 });
        // poles walking off into the distance, their wires hanging between them
        let po = ''; const N = 8, P = []; for (let i = 0; i < N; i++) { const k = Math.pow(.66, i), x = ph ? W * .5 + f * (W * .52) * (2 * k - 1) * 1.0 : hx + f * (hr * 1.55 * (2 * k - .95)), y = hy + hr * (.5 + .62 * k); P.push([x, y, k * hr * .62]); }
        P.forEach(([x, y, h], i) => { po += S(`M${r1(x)} ${r1(y)}l${r1(h * .03)} ${r1(-h)}M${r1(x - h * .15)} ${r1(y - h * .88)}h${r1(h * .36)}M${r1(x - h * .11)} ${r1(y - h * .76)}h${r1(h * .28)}`, '#33211a', Math.max(.8, h * .022)); if (P[i + 1]) { const [a, b, c] = P[i + 1]; for (const [e, d] of [[-.14, .88], [.2, .88], [.15, .76]]) po += S(`M${r1(x + h * e)} ${r1(y - h * d)}Q${r1((x + a) / 2)} ${r1(mix(y - h * d, b - c * d, .5) + h * .16)} ${r1(a + c * e)} ${r1(b - c * d)}`, '#33211a', .9, 'opacity=".75"'); } });
        return [L(.04, wide(W, hy - hr * 1.2, H * 1.2), snow), L(.09, wide(W, hy - hr, H * 1.4), hill('qw-a', 3, hy + hr * .62, H * .035, hr * .42, .92)), L(.16, wide(W, hy - hr * .6, H * 1.4), hill('qw-b', 8, hy + hr * .98, H * .03, hr * .16, 1)), L(.16, wide(W, hy - hr, H * 1.4), po)];
      } },

    // 日
    qsun: { ink: 'light', base: '#7c2a0c', veil: .6, air: { k: 'motes', n: 40, c: ['255,226,160', '255,180,90'] },
      lights: [[.72, .4, .46, '#ffb04a', .95], [.95, .08, .45, '#e8762c', .9], [.15, .15, .5, '#a83e14', .9], [.15, .95, .4, '#4c1808', .95], [.8, .95, .4, '#b4521a', .85]],
      draw(g) {
        const { W, H, hx, hy, hr, f, ph } = g, q = rng(17), wl = hy + hr * .42, sr = hr * .46, sy = hy - hr * .2;
        // the bridge: seventeen arches, the middle one highest
        const span = hr * (ph ? 2.4 : 2.7), x0 = hx - span / 2, n = 17, deck = x => wl - hr * .13 - hr * .3 * Math.sin(clamp((x - x0) / span) * Math.PI), ws = Array.from({ length: n }, (_, i) => .55 + Math.sin((i + .5) / n * Math.PI)), sum = ws.reduce((a, b) => a + b, 0); let x = x0, holes = '', glow = ''; const mid = [];
        for (let i = 0; i < n; i++) { const w = ws[i] / sum * span, r = w * .38, cx = x + w / 2, top = Math.max(deck(cx) + hr * .045, wl - r * 2.4); holes += `M${r1(cx - r)} ${r1(wl + 2)}V${r1(top + r)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(cx + r)} ${r1(top + r)}V${r1(wl + 2)}Z`; mid.push([cx, r, top]); x += w; }
        const line = Array.from({ length: 41 }, (_, i) => [x0 + span * i / 40, deck(x0 + span * i / 40)]), body = curve(line) + `L${r1(x0 + span + hr * .2)} ${r1(wl + 2)}L${r1(x0 - hr * .2)} ${r1(wl + 2)}Z`;
        glow = mid.map(([cx, r, top], i) => F(`M${r1(cx - r)} ${r1(wl)}V${r1(top + r)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(cx + r)} ${r1(top + r)}V${r1(wl)}h${r1(-r * .5)}V${r1(top + r * 1.1)}A${r1(r * .72)} ${r1(r * .72)} 0 0 0 ${r1(cx - r)} ${r1(top + r * .9)}Z`, '#ffcf6a', `opacity="${r1(.55 + .45 * Math.sin((i + .5) / n * Math.PI))}"`)).join('');
        let rail = ''; for (let i = 0; i <= 40; i++) rail += S(`M${pt(line[i])}v${r1(-hr * .032)}`, '#2c0d06', 2) + C(line[i][0], line[i][1] - hr * .038, 2, '#2c0d06');
        const bridge = `<path d="${body}${holes}" fill="#3a1208" fill-rule="evenodd"/>` + glow + rail + S(curve(line.map(p => [p[0], p[1] - hr * .026])), '#2c0d06', 1.4);
        const hills = ridge(rng(6), -W * .1, W * 1.1, wl - hr * .16, hr * .09, ph ? 6 : 9, wl + 4).d, h2 = ridge(rng(16), -W * .1, W * 1.1, wl - hr * .07, hr * .05, ph ? 6 : 9, wl + 4).d;
        let wt = R(-W * .1, wl, W * 1.2, H * .8, 'url(#qs-w)'), rf = ''; for (let k = 0; k < 44; k++) { const t = k / 44, y = wl + 4 + t * (H * 1.08 - wl), w = sr * (.5 + t * 1.5) * (.35 + q() * .8); rf += R(hx - w + (q() - .5) * sr * (.2 + t), y, w * 2, 1.4 + t * 5, ['#ffe08a', '#ffc45a', '#fff0b8'][(q() * 3) | 0], `rx="2" opacity="${r1((.85 - t * .5) * (.5 + q() * .5))}"`); }
        for (const [cx, r] of mid) for (let k = 0; k < 6; k++) rf += R(cx - r * .7 + (q() - .5) * 5, wl + 5 + k * hr * .035, r * 1.3, 1.6, '#ffc45a', `opacity="${r1(.5 - k * .07)}"`);
        const df = `<defs>${RG('qs-g', [[0, '#fff2b8', .95], [.3, '#ffd06a', .6], [1, '#ff9a3a', 0]])}${G('qs-w', [[0, '#d8742a', .85], [.35, '#8a3410', .9], [1, '#3a1206', 1]])}</defs>`; let rings = ''; for (let i = 0; i < 6; i++) rings += C(hx, sy, sr * (1.35 + i * .36), 'none', `stroke="#fff0c0" stroke-width="1" opacity="${r1(.36 - i * .055)}"`);
        return [L(.02, [hx - hr * 2.4, sy - hr * 2.2, hr * 4.8, hr * 4.4], df + C(hx, sy, hr * 1.9, 'url(#qs-g)') + rings, 'breath'), L(.05, [hx - hr, sy - hr, hr * 2, hr * 2], C(hx, sy, sr, '#fff4cc')), L(.08, wide(W, wl - hr * .5, hr * .6), F(hills, '#a4461a', 'opacity=".75"') + F(h2, '#6e2810', 'opacity=".9"')), L(.12, wide(W, wl - 1, H * .9), df + wt), L(.12, wide(W, wl, H * .9), rf, 'shimmer'), L(.12, wide(W, wl - hr, hr * 1.05), bridge)];
      } },

    // 月
    qmoon: { ink: 'light', base: '#0a1228', veil: .6, air: { k: 'stars', n: 130, c: ['255,255,255', '210,222,255', '255,236,200'] },
      lights: [[.72, .42, .42, '#3a5490', .8], [.95, .08, .4, '#16244c', .9], [.15, .15, .5, '#101b3c', .95], [.15, .95, .4, '#070c1e', .95], [.8, .95, .4, '#1c2c54', .8]],
      draw(g) {
        const { W, H, hx, hy, hr, f, ph } = g, q = rng(40), syn = 29.530588853, age = (((Date.now() / 864e5 - 10962.76) % syn) + syn) % syn, k = age / syn, r = hr * .6;   // days since the new moon of 6 January 2000
        // the lit part: a half circle and the terminator, an ellipse that narrows, turns and widens again
        const lit = (x, y, r, k) => { const wax = k < .5, c = Math.cos(k * TAU), s1 = wax ? 1 : 0; return `M${r1(x)} ${r1(y - r)}A${r1(r)} ${r1(r)} 0 0 ${s1} ${r1(x)} ${r1(y + r)}A${r1(Math.abs(c) * r)} ${r1(r)} 0 0 ${(c > 0) === wax ? 0 : 1} ${r1(x)} ${r1(y - r)}Z`; };
        let sea = '<g filter="url(#qm-s)" fill="#8f8c76" opacity=".46">'; for (const [x, y, w, h, n] of [[-.36, -.36, .3, .25, 1], [-.04, -.42, .2, .15, 2], [.22, -.3, .17, .16, 3], [.38, -.08, .19, .2, 4], [.52, .1, .1, .15, 5], [-.56, .02, .2, .4, 6], [-.34, .2, .24, .18, 7], [.1, -.06, .2, .1, 8], [-.02, .1, .16, .1, 9], [-.3, .44, .14, .1, 10], [.62, -.34, .08, .11, 11]]) { const e = rng(n * 7), P = [e() * 6, e() * 6]; sea += `<path d="${blob(hx + x * r, hy + y * r, w * r, a => 1 + .2 * Math.sin(a * 2 + P[0]) + .16 * Math.sin(a * 3 + P[1]), 12, h / w)}"/>`; } sea += '</g>';
        for (let i = 0; i < 42; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * .93, z = r * (.008 + q() * q() * .04); sea += C(hx + Math.cos(a) * d, hy + Math.sin(a) * d, z, '#a8a48e', `opacity="${r1(.12 + q() * .3)}"`) + S(`M${r1(hx + Math.cos(a) * d - z)} ${r1(hy + Math.sin(a) * d)}a${r1(z)} ${r1(z)} 0 0 1 ${r1(z * 2)} 0`, '#ffffff', .7, 'opacity=".45"'); }
        sea += Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU + q(), l = r * (.12 + q() * .4); return S(`M${pt([hx + .06 * r, hy + .72 * r])}l${pt([Math.cos(a) * l, Math.sin(a) * l * .9])}`, '#fffdf0', 1, 'opacity=".25"'); }).join('') + C(hx + .06 * r, hy + .72 * r, r * .035, '#fffdf0', 'opacity=".8"');
        const df = `<defs>${RG('qm-g', [[0, '#dfe6ff', .5], [.4, '#a9bcf0', .2], [1, '#a9bcf0', 0]])}<radialGradient id="qm-b" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#fffdf2"/><stop offset=".7" stop-color="#ece6d0"/><stop offset="1" stop-color="#c9c3ae"/></radialGradient><filter id="qm-s" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="${r1(r * .03)}"/></filter><clipPath id="qm-l"><path d="${lit(hx, hy, r, k)}"/></clipPath><clipPath id="qm-d"><circle cx="${r1(hx)}" cy="${r1(hy)}" r="${r1(r)}"/></clipPath></defs>`;
        const moon = df + C(hx, hy, r, '#141f40') + `<g clip-path="url(#qm-d)" opacity=".16"><rect x="${r1(hx - r)}" y="${r1(hy - r)}" width="${r1(r * 2)}" height="${r1(r * 2)}" fill="#8ea4dc"/>${sea}</g><g clip-path="url(#qm-l)">${C(hx, hy, r, 'url(#qm-b)')}<g clip-path="url(#qm-d)">${sea}</g></g>` + C(hx, hy, r, 'none', 'stroke="#c8d4ff" stroke-width=".8" opacity=".35"');
        // the thirty nights round it; tonight's has a ring
        let month = ''; const tn = Math.round(age) % 30; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU - Math.PI / 2, R0 = hr * .9, x = hx + Math.cos(a) * R0, y = hy + Math.sin(a) * R0, z = hr * .038; month += C(x, y, z, '#1c2a52') + F(lit(x, y, z, clamp(i / 30, .004, .996)), '#f2ecd6') + (i === tn ? C(x, y, z * 1.75, 'none', 'stroke="#f0c878" stroke-width="1.4"') : ''); }
        // an osmanthus branch from the outer edge, in flower
        const bx = f > 0 ? W * 1.06 : -W * .06, by = ph ? hy + hr * 1.1 : H * .9; let br = '', fl = ''; const grow = (x, y, a, l, w, d) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; br += S(`M${r1(x)} ${r1(y)}Q${r1((x + X) / 2 + (q() - .5) * l * .3)} ${r1((y + Y) / 2 + (q() - .5) * l * .3)} ${r1(X)} ${r1(Y)}`, '#04070f', w, 'stroke-linecap="round"');
          if (d < 3) for (let i = 0; i < 4; i++) { const t = .3 + q() * .7, lx = mix(x, X, t), ly = mix(y, Y, t), la = a + (q() < .5 ? -1 : 1) * (.5 + q() * .7), s = hr * (.06 + q() * .05); const e = [lx + Math.cos(la) * s, ly + Math.sin(la) * s], n = [Math.cos(la + 1.57) * s * .24, Math.sin(la + 1.57) * s * .24]; br += F(`M${r1(lx)} ${r1(ly)}Q${r1((lx + e[0]) / 2 + n[0])} ${r1((ly + e[1]) / 2 + n[1])} ${pt(e)}Q${r1((lx + e[0]) / 2 - n[0])} ${r1((ly + e[1]) / 2 - n[1])} ${r1(lx)} ${r1(ly)}Z`, '#0a1226'); if (q() < .6) for (let j = 0; j < 5; j++) fl += C(lx + (q() - .5) * hr * .05, ly + (q() - .5) * hr * .05, 1.2 + q() * 1.6, ['#f2b84c', '#ffd98a'][(q() * 2) | 0]); }
          if (d) { const n = d > 2 ? 2 : 3; for (let i = 0; i < n; i++) grow(X, Y, a + (i - (n - 1) / 2) * .62 + (q() - .5) * .3, l * (.62 + q() * .2), w * .6, d - 1); } };
        grow(bx, by, f > 0 ? Math.PI * 1.12 : -Math.PI * .12, hr * .44, hr * .035, 4);
        return [L(.03, [hx - hr * 2, hy - hr * 2, hr * 4, hr * 4], df + C(hx, hy, hr * 1.8, 'url(#qm-g)'), 'breath'), { z: .08, box: [-hr * 1.1, -hr * 1.1, hr * 2.2, hr * 2.2], inner: `<g transform="translate(${r1(-hx)} ${r1(-hy)})">${month}</g>`, at: [hx, hy] }, L(.1, [hx - hr, hy - hr, hr * 2, hr * 2], moon), L(.24, wide(W, -H * .1, H * 1.4), br + fl, 'sway', `--o:${f > 0 ? '100%' : '0%'} 80%`)];
      } },

    // 盈
    qfull: { ink: 'light', base: '#33101a', veil: .62, air: { k: 'petals', n: 30, c: ['246,190,204', '255,224,228', '236,120,140'] },
      lights: [[.72, .45, .42, '#a83a3a', .8], [.95, .08, .4, '#5a1a2c', .9], [.15, .15, .5, '#3e1420', .95], [.15, .95, .4, '#220a12', .95], [.8, .95, .4, '#3a4a30', .75]],
      draw(g) {
        const { W, H, hx, hy, hr } = g, q = rng(52), B = hr * .96, pk = [];
        // round things packed until nothing more goes in
        for (const [lo, hi, m] of [[.17, .23, 60], [.1, .16, 260], [.055, .09, 900], [.028, .05, 2600], [.013, .024, 4200]]) for (let i = 0; i < m; i++) { const z = hr * (lo + q() * (hi - lo)), a = q() * TAU, d = Math.sqrt(q()) * (B - z), x = Math.cos(a) * d, y = Math.sin(a) * d; if (pk.every(p => { const e = p[0] - x, u = p[1] - y, s = p[2] + z + 1.5; return e * e + u * u > s * s; })) pk.push([x, y, z]); }
        const leaf = (x, y, z) => { const a0 = q() * TAU, c = ['#3f6b46', '#5a8450', '#2f5a44', '#77975a'][(q() * 4) | 0]; let s = F(`M${r1(x)} ${r1(y)}L${pt([x + Math.cos(a0 + .16) * z, y + Math.sin(a0 + .16) * z])}A${r1(z)} ${r1(z)} 0 1 1 ${pt([x + Math.cos(a0 - .16) * z, y + Math.sin(a0 - .16) * z])}Z`, c); for (let i = 1; i < 12; i++) { const a = a0 + i / 12 * TAU; s += `<path d="M${r1(x)} ${r1(y)}L${pt([x + Math.cos(a) * z * .9, y + Math.sin(a) * z * .9])}" stroke="#cfe0a8" stroke-width=".9" opacity=".4"/>`; } return s + C(x, y, z * .07, '#dfe9b8') + C(x + z * .3, y - z * .35, z * .06, '#f4ffff', 'opacity=".8"'); };
        const bloom = (x, y, z) => { const n = z > hr * .09 ? 8 : 5, a0 = q() * TAU, w = q() < .35, c = w ? ['#fff3ee', '#f4c9cc'] : [['#f3a9bb', '#d9657f'], ['#f7c3c8', '#e4849a'], ['#e88aa4', '#b9405f']][(q() * 3) | 0]; let s = ''; for (let l = 0; l < (z > hr * .09 ? 2 : 1); l++) for (let i = 0; i < n; i++) { const a = a0 + (i + l * .5) / n * TAU, k = z * (1 - l * .34), t = [x + Math.cos(a) * k, y + Math.sin(a) * k], u = 1.9 / n * 1.7; s += F(`M${r1(x)} ${r1(y)}C${pt([x + Math.cos(a - u) * k * .9, y + Math.sin(a - u) * k * .9])} ${pt([x + Math.cos(a - u * .35) * k * 1.05, y + Math.sin(a - u * .35) * k * 1.05])} ${pt([x + Math.cos(a) * k * .92, y + Math.sin(a) * k * .92])}C${pt([x + Math.cos(a + u * .35) * k * 1.05, y + Math.sin(a + u * .35) * k * 1.05])} ${pt([x + Math.cos(a + u) * k * .9, y + Math.sin(a + u) * k * .9])} ${r1(x)} ${r1(y)}Z`, c[l], `stroke="${c[1]}" stroke-width=".6"`) + (z > hr * .05 ? S(`M${r1(x)} ${r1(y)}L${pt([mix(x, t[0], .62), mix(y, t[1], .62)])}`, c[1], .8, 'opacity=".7"') : ''); } return s + C(x, y, z * .16, '#f6c34e') + C(x, y, z * .07, '#a8541c'); };
        const lamp = (x, y, z) => { let s = `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(z * .94)}" ry="${r1(z * .8)}" fill="url(#qy-l)"/>`; for (const k of [.3, .62, .86]) s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(z * .94 * k)}" ry="${r1(z * .8)}" fill="none" stroke="#7a130c" stroke-width="1" opacity=".55"/>`; return s + R(x - z * .34, y - z * .9, z * .68, z * .14, '#e7b04a') + R(x - z * .34, y + z * .74, z * .68, z * .14, '#e7b04a') + (z > hr * .09 ? S(`M${r1(x)} ${r1(y + z * .86)}v${r1(z * .2)}`, '#e7b04a', 2) : ''); };
        const fruit = (x, y, z) => C(x, y, z, ['#e8a33c', '#d8452c', '#f0c86a', '#8fae5c'][(q() * 4) | 0]) + C(x - z * .3, y - z * .3, z * .28, '#fff', 'opacity=".45"');
        let s = ''; pk.forEach(([x, y, z], i) => { const t = i % 7; s += z < hr * .026 ? fruit(x, y, z) : t === 0 || t === 3 ? leaf(x, y, z) : t === 1 && z > hr * .05 ? lamp(x, y, z) : bloom(x, y, z); });
        const df = `<defs>${RG('qy-l', [[0, '#ffd27a'], [.45, '#f2643a'], [1, '#b01e16']])}${RG('qy-g', [[0, '#ff9a6a', .42], [.6, '#ff7a5a', .12], [1, '#ff7a5a', 0]])}</defs>`;
        return [L(.03, [hx - hr * 2, hy - hr * 2, hr * 4, hr * 4], df + C(hx, hy, hr * 1.7, 'url(#qy-g)'), 'breath'), { z: .1, box: [-hr * 1.05, -hr * 1.05, hr * 2.1, hr * 2.1], inner: df + C(0, 0, hr * .99, '#2a0c15', 'opacity=".6"') + s + C(0, 0, hr * .985, 'none', 'stroke="#e7b04a" stroke-width="1.6" opacity=".8"') + C(0, 0, hr * 1.02, 'none', 'stroke="#e7b04a" stroke-width=".7" opacity=".5"'), at: [hx, hy], cls: 'spin', style: '--t:420s' }];
      } },

    // 昃
    qdusk: { ink: 'light', base: '#221c40', veil: .62, air: { k: 'motes', n: 44, c: ['255,206,130', '255,150,90', '190,200,255'] },
      lights: [[.75, .62, .42, '#ec7a4a', .85], [.9, .1, .45, '#4a4a8c', .9], [.15, .15, .5, '#2c2a5c', .95], [.15, .95, .4, '#141028', .95], [.55, .75, .35, '#a0507a', .7]],
      draw(g) {
        const { W, H, hx, hy, hr, f, ph } = g, q = rng(71), wl = hy + hr * .72, warm = ['#ffd28a', '#ffb860', '#ffe6b8', '#ff9a5a'];
        // from noon to the horizon: one sun every half hour
        let tr = ''; const n = 9, cx = hx - f * hr * .75, R0 = [hr * 1.5, hr * 1.42], cy = wl + hr * .12; for (let i = 0; i < n; i++) { const a = Math.PI / 2 * (1 - (i + .15) / (n - .4)), x = cx + f * Math.cos(a) * R0[0], y = cy - Math.sin(a) * R0[1], k = i / (n - 1), c = ['#fff6dc', '#ffeec0', '#ffe3a2', '#ffd484', '#ffc169', '#ffaa54', '#ff9145', '#fb7539', '#ee5a30'][i]; tr += C(x, y, hr * (.075 + k * .06), c, `opacity="${r1(.5 + k * .5)}"`); if (i === n - 2) tr += C(x, y, hr * .5, 'url(#qd-s)'); }
        tr += S(`M${r1(cx)} ${r1(cy - R0[1])}A${r1(R0[0])} ${r1(R0[1])} 0 0 ${f > 0 ? 1 : 0} ${r1(cx + f * R0[0])} ${r1(cy)}`, '#ffe3b0', 1, 'opacity=".35" stroke-dasharray="2 7"');
        const tower = (x, w, h, c, lit, cw = 7, ch = 10) => { let s = R(x, wl - h, w, h + 6, c); for (let a = 4; a < w - 5; a += cw) for (let b = 7; b < h - 6; b += ch) if (q() < lit) s += R(x + a, wl - h + b, cw * .5, ch * .5, warm[(q() * 4) | 0], `opacity="${r1(.4 + q() * .6)}"`); return s; };
        const near = x => Math.exp(-Math.pow((x - hx) / (W * (ph ? .5 : .28)), 2)); let far = '', mid = ''; for (let x = -W * .1; x < W * 1.1;) { const w = 24 + q() * 44; far += tower(x, w, hr * (.14 + q() * .18 + near(x) * .2), '#4a3a72', .12); x += w * .96; }
        for (let x = -W * .1; x < W * 1.1;) { const w = 34 + q() * 60, h = hr * (.08 + q() * .16 + near(x) * .16); mid += tower(x, w, h, ['#2a2350', '#30285a', '#241d46'][(q() * 3) | 0], .34, 8, 11); if (q() < .3) mid += S(`M${r1(x + w / 2)} ${r1(wl - h)}v${r1(-hr * .1)}`, '#30285a', 2) + C(x + w / 2, wl - h - hr * .1, 2.2, '#ff6a50'); x += w * .98; }
        // towers from the photographs: Beijing, London, Paris
        const T = (dx, h, d) => { const x = hx + dx * hr; return `<g transform="translate(${r1(x)} ${r1(wl)}) scale(${r1(h * hr) / 100})">${d}</g>`; }, tc = '#1b1538', lt = '#ffcf8a';
        const zun = F('M-9 0C-8 -40 -6 -60 -9 -100H9C6 -60 8 -40 9 0Z', tc) + S('M-5 -4C-4.500 -40 -3 -60 -5 -97M0 -4V-97M5 -4C4.500 -40 3 -60 5 -97', lt, .9, 'stroke-dasharray="1.500 2.500" opacity=".85"'), shard = F('M-11 0L-1.500 -100L-.5 -92L1 -98L11 0Z', tc) + S('M-6 -4L-1 -88M0 -4V-84M6 -4L1 -88', lt, .8, 'stroke-dasharray="1.200 3" opacity=".7"');
        const tour = F('M-19 0C-10 -16 -7 -34 -5 -50C-3 -70 -1.500 -84 -.7 -100H.7C1.500 -84 3 -70 5 -50C7 -34 10 -16 19 0H11C9 -9 4 -13 0 -13S-9 -9 -11 0Z', tc) + S('M-12 -15H12M-6.500 -36H6.500M-15 -2C-8 -18 -5 -40 -1 -84M15 -2C8 -18 5 -40 1 -84', lt, .9, 'opacity=".9"'), ben = F('M-6 0V-74H-7V-86H-5L0 -100L5 -86H7V-74H6V0Z', tc) + C(0, -80, 4.4, '#ffe6b0') + S('M0 -80V-83M0 -80H2.200', tc, .8) + S('M-3 -4V-70M0 -4V-70M3 -4V-70', lt, .6, 'opacity=".45"');
        mid += T(-.62, .78, ben) + T(-.24, 1.02, zun) + T(.2, .92, shard) + T(.66, 1.0, tour);
        // the river, every lamp twice
        let rf = R(-W * .1, wl, W * 1.2, H * .8, 'url(#qd-w)'), rl = ''; for (let i = 0; i < (ph ? 40 : 100); i++) { const x = W * (-.05 + q() * 1.1), l = H * (.03 + q() * .13), c = warm[(q() * 4) | 0], y = wl + 4 + q() * H * .02; for (let k = 0; k < 6; k++) rl += R(x + (q() - .5) * 7 - 5, y + k * l / 6, 5 + q() * 12, 2, c, `opacity="${r1((.6 - k * .085) * (.4 + q() * .6))}"`); }
        // lamps along the near bank
        let lm = R(-W * .1, H * .975, W * 1.2, H * .3, '#0e0a1e'); const m = ph ? 4 : 8, lh = H * .11; for (let i = 0; i <= m; i++) { const x = W * (.02 + i / m * .97), y = H * .975; lm += C(x, y - lh, lh * .42, 'url(#qd-l)') + S(`M${r1(x)} ${r1(y)}V${r1(y - lh * .9)}`, '#0e0a1e', 3) + R(x - 9, y - lh * .92, 18, 2.4, '#0e0a1e') + C(x, y - lh, 5.6, '#ffe6b0'); if (i < m) for (let j = 1; j < 9; j++) { const t = j / 9, X = x + W * .97 / m * t; lm += C(X, y - lh * (.9 - .5 * 4 * t * (1 - t) * .5), 1.7, '#ffd28a', 'opacity=".9"'); } }
        const df = `<defs>${RG('qd-s', [[0, '#ffb060', .6], [1, '#ffb060', 0]])}${RG('qd-l', [[0, '#ffdc94', .7], [1, '#ffdc94', 0]])}${G('qd-w', [[0, '#7a4668', .8], [.25, '#3a2a58', .95], [1, '#120d26', 1]])}</defs>`;
        return [L(.03, wide(W, hy - hr * 1.2, H * 1.3), df + tr), L(.07, wide(W, wl - hr * 1.1, hr * 1.2), far, 'drift', '--t:260s'), L(.11, wide(W, wl - hr, hr * 1.05), mid), L(.11, wide(W, wl, H * .9), df + rf), L(.11, wide(W, wl, H * .4), rl, 'shimmer'), L(.3, wide(W, H * .7, H * .7), df + lm)];
      } },
  });
})();
