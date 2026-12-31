/* ============================================================
   日照金山, the light one can play with (Dec 31 2026): photo effect "sunlight" (backstage: 特效).
   A full-screen photograph, pinned. Scrolling lets the sun come down the mountain, summit first. Once it is all in the light, the hand
   (mouse, or a finger) carries the sun: the faces of the snow turned towards it brighten, light runs over the ridges, the rest rests a little.
   Leave it alone and the photograph is itself again; only a slow drift of light stays, as when thin cloud passes.

   HDR: on a screen that can (a MacBook's own display, recent iPhones) the sunlit snow is drawn brighter than the page's white.
   This needs WebGPU (Chrome, Edge, Safari 26). Without it site.css's older sunrise (.dawn-cold / .dawn-glow) stays as it was.
   Nothing here is painted over the photograph: every value is the photograph's own colour, times a light.
   ============================================================ */
window.DawnLight = (() => {
  'use strict';
  const CODE = `
  struct U { size: vec2f, hand: vec2f, box: vec4f, sun: f32, t: f32, k: f32, head: f32, asp: f32, hdr: f32, vel: vec2f };
  @group(0) @binding(0) var<uniform> u: U;
  @group(0) @binding(1) var s: sampler;
  @group(0) @binding(2) var ph: texture_2d<f32>;
  @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return vec4f(q * 2. - 1., 0., 1.); }
  fn h(p: vec2f) -> f32 { var q = fract(p * vec2f(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
  fn vn(p: vec2f) -> f32 { let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2f(1., 0.)), f.x), mix(h(i + vec2f(0., 1.)), h(i + vec2f(1., 1.)), f.x), f.y); }
  fn fbm(p: vec2f) -> f32 { return vn(p) * .54 + vn(p * 2.1 + 7.) * .29 + vn(p * 4.3 + 19.) * .17; }
  fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
  fn at(p: vec2f) -> f32 { return lum(textureSampleLevel(ph, s, p, 0.).rgb); }
  fn enc(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(1e-6)), vec3f(1. / 2.4)) - .055, c * 12.92, c < vec3f(.0031308)); }
  @fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f {
    let p = (q.xy - u.box.xy) / u.box.zw;
    if (any(p < vec2f(0.)) || any(p > vec2f(1.))) { return vec4f(enc(vec3f(.0021, .003, .006)), 1.); }
    let c = textureSampleLevel(ph, s, p, 0.).rgb; let L = lum(c);
    let warm = (c.r - c.b) / (c.r + c.b + .03);
    let lit = smoothstep(.05, .42, warm) * smoothstep(.03, .22, L);   // where the sun is: warm and bright
    let a = vec2f(u.asp, 1.); let w = p * a;

    // the sun comes down: above the line it has arrived, along the line it is reddest
    let line = mix(-.06, 1.3, u.sun) + (fbm(w * 5.) - .5) * .16; let come = 1. - smoothstep(line - .07, line + .03, p.y);
    let night = vec3f(.27, .36, .56); let up = smoothstep(.0, .95, u.sun);
    let cold = L * vec3f(.16, .22, .36);
    var o = mix(mix(c * night * .7, c, up), mix(cold, c, come), lit);
    let red = (come * (1. - come) * 4.) * lit * (1. - up); o += c * vec3f(.5, .06, -.12) * red;

    // the hand carries the light
    let on = smoothstep(.86, 1., u.sun); let to = (u.hand - p) * a; let d = length(to);
    let e = vec2f(.0022 / u.asp, .0022); let g = vec2f(at(p - vec2f(e.x, 0.)) - at(p + vec2f(e.x, 0.)), at(p - vec2f(0., e.y)) - at(p + vec2f(0., e.y))) / (L + .08);
    let face = clamp(dot(g, to / max(d, .001)) * 2.4, -1., 1.);
    let near = exp(-d * d / .035); let wide = exp(-d * d / .22);
    let wp = vec2f(fbm(w * 2.3 + vec2f(0., u.t * .05)), fbm(w * 2.3 + vec2f(5.2, -u.t * .04)));
    let band = fbm(w * vec2f(2.2, 3.4) + wp * 1.3 - vec2f(u.t * .075, u.t * .02));                         // slow light, as through thin cloud
    let run = pow(1. - abs(2. * fbm(w * vec2f(6., 9.) + wp * 2.2 + u.vel * .8 - vec2f(u.t * .16, -u.t * .24)) - 1.), 7.);   // light running over the ridges
    var k = (band - .5) * .34 + u.k * (near * (.75 + 1.1 * face) + wide * (.35 * face + .95 * run) - .30 * (1. - wide));
    k = max(k, -.45) * lit * on;
    var x = o * (1. + k);
    if (u.hdr > .5) {
      let hl = smoothstep(.16, .72, L) * lit * on;
      x *= 1. + hl * (u.head - 1.) * (.42 + .58 * u.k * near + .25 * u.k * wide * run + (band - .5) * .5);
      x = min(x, vec3f(u.head * 1.15));
    } else { let r = max(1. - o, vec3f(.02)); x = select(x, o + r * (1. - exp(-(x - o) / r)), x > o); }   // no room above white: ease towards it
    return vec4f(enc(x), 1.);
  }`;
  let gpu = null;   // one device for the page
  const device = () => gpu || (gpu = (async () => {
    if (!navigator.gpu) return null; const a = await navigator.gpu.requestAdapter(); if (!a) return null;
    const d = await a.requestDevice(), m = d.createShaderModule({ code: CODE }), i = await m.getCompilationInfo(), bad = i.messages.find(q => q.type === 'error');
    if (bad) { console.warn('dawn light:', bad.message); return null; }
    d.lost.then(() => { gpu = null; }); return { d, m, pipes: new Map() };
  })().catch(() => null));
  const HEAD = 3.2;   // how much brighter than white the brightest snow may be (linear light); the screen takes what it can
  const wide = matchMedia('(dynamic-range: high)'), all = [];

  async function play(el, words) {
    const im = el.querySelector('.bg img'), stick = el.querySelector('.stick'); if (!im || el.dataset.light) return; el.dataset.light = '1';
    const G = await device(); if (!G || !el.isConnected) return; const { d } = G;
    await (im.complete && im.naturalWidth ? im.decode().catch(() => {}) : new Promise(r => { im.addEventListener('load', r, { once: true }); im.loading = 'eager'; }));
    if (!el.isConnected) return;
    const cv = document.createElement('canvas'), cx = cv.getContext('webgpu'); if (!cx) return; cv.className = 'dawn-cv'; cv.setAttribute('aria-hidden', 'true');
    const coarse = matchMedia('(pointer: coarse)').matches, want = coarse ? 1600 : 2560, W = Math.min(want, im.naturalWidth), H = Math.round(W * im.naturalHeight / im.naturalWidth);
    const bmp = await createImageBitmap(im, { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' }); if (!el.isConnected) { bmp.close(); return; }
    const tx = d.createTexture({ size: [W, H], format: 'rgba8unorm-srgb', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    d.queue.copyExternalImageToTexture({ source: bmp }, { texture: tx }, [W, H]); bmp.close();
    const ub = d.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }), smp = d.createSampler({ magFilter: 'linear', minFilter: 'linear' }), F = new Float32Array(16);
    const S = { el, cv, d, hdr: false, off: false, k: 0, sun: 0, x: .55, y: .3, tx: .55, ty: .3, vx: 0, vy: 0, touched: 0 }; let pipe, bind, seen = false, raf = 0, last = 0, t = 0, odd = false, box = null, touch = 0;

    // the tip and, where the screen can do it, a switch between HDR and the ordinary picture
    const bar = document.createElement('div'); bar.className = 'dawn-play'; bar.innerHTML = `<span>${words.tip}</span><button type="button" aria-pressed="true" title="${words.hdr}">HDR</button>`; stick.appendChild(bar); const sw = bar.querySelector('button');
    sw.addEventListener('click', e => { e.stopPropagation(); S.off = !S.off; sw.setAttribute('aria-pressed', !S.off); mode(); });
    function mode() {
      sw.hidden = !wide.matches; S.hdr = wide.matches && !S.off; const format = S.hdr ? 'rgba16float' : navigator.gpu.getPreferredCanvasFormat();
      cx.configure({ device: d, format, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC, toneMapping: { mode: S.hdr ? 'extended' : 'standard' } });
      pipe = G.pipes.get(format); if (!pipe) { pipe = d.createRenderPipeline({ layout: 'auto', vertex: { module: G.m, entryPoint: 'vs' }, fragment: { module: G.m, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } }); G.pipes.set(format, pipe); }
      bind = d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: smp }, { binding: 2, resource: tx.createView() }] });
    }
    function size() {   // the same crop as the <img> under it
      const w = stick.clientWidth, h = stick.clientHeight, q = Math.min(Math.min(2, devicePixelRatio || 1), Math.sqrt((coarse ? 2.4e6 : 5.4e6) / (w * h))), fit = getComputedStyle(im).objectFit === 'contain' ? Math.min : Math.max, s = fit(w / W, h / H), o = (im.style.objectPosition || '50% 50%').split(' ').map(v => (parseFloat(v) || 0) / 100);
      cv.width = Math.round(w * q); cv.height = Math.round(h * q); box = [(w - W * s) * o[0], (h - H * s) * (o[1] === undefined ? .5 : o[1]), W * s, H * s]; S.q = q;
    }
    function hand(e) { const r = stick.getBoundingClientRect(); S.tx = (e.clientX - r.left - box[0]) / box[2]; S.ty = (e.clientY - r.top - box[1]) / box[3]; S.touched = performance.now(); }
    stick.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hand(e); touch = 0; S.in = true; } }); stick.addEventListener('pointerleave', () => { S.in = false; });
    for (const n of ['touchstart', 'touchmove']) stick.addEventListener(n, e => { if (e.touches[0]) { hand(e.touches[0]); S.in = true; touch = 1; } }, { passive: true });
    for (const n of ['touchend', 'touchcancel']) stick.addEventListener(n, () => { S.in = false; }, { passive: true });
    function draw() {
      const vw = cv.width, vh = cv.height, q = S.q; F.set([vw, vh, S.x, S.y, box[0] * q, box[1] * q, box[2] * q, box[3] * q, S.sun, t, S.k, HEAD, W / H, S.hdr ? 1 : 0, S.vx, S.vy]); d.queue.writeBuffer(ub, 0, F);
      const en = d.createCommandEncoder(), ps = en.beginRenderPass({ colorAttachments: [{ view: cx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); ps.setPipeline(pipe); ps.setBindGroup(0, bind); ps.draw(3); ps.end(); d.queue.submit([en.finish()]);
    }
    function tick(now) {
      if (!el.isConnected) { stop(); return; } raf = requestAnimationFrame(tick); if (!seen || document.hidden) { last = now; return; }
      if (now - S.touched > 4000 && S.k < .01 && (odd = !odd)) return;   // nobody plays: half the frames
      const dt = Math.min(.05, last ? (now - last) / 1000 : 0); last = now; t += dt; S.sun = +el.style.getPropertyValue('--sun') || 0;
      // a mouse that rests keeps the light for a while, then the photograph is itself again
      const want = S.in && now - S.touched < (touch ? 1e9 : 3500) ? 1 : 0; S.k += (want - S.k) * (1 - Math.exp(-dt * (want ? 4 : 1.3)));
      const f = 1 - Math.exp(-dt * 5), ox = S.x, oy = S.y; if (S.k < .02 && want) { S.x = S.tx; S.y = S.ty; } S.x += (S.tx - S.x) * f; S.y += (S.ty - S.y) * f; S.vx += (ox - S.x) * .8; S.vy += (oy - S.y) * .8;   // light keeps the way the hand pushed it
      bar.classList.toggle('on', S.sun > .97); bar.classList.toggle('done', !!S.touched && S.sun > .97 && S.k > .6); draw();
    }
    const io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; }), ro = new ResizeObserver(() => { size(); }), sc = () => mode();
    function stop() { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); wide.removeEventListener('change', sc); tx.destroy(); ub.destroy(); all.splice(all.indexOf(S), 1); }
    d.lost.then(() => { stop(); cv.remove(); bar.remove(); el.classList.remove('lit'); });
    size(); mode(); S.sun = +el.style.getPropertyValue('--sun') || 0; draw(); im.after(cv); el.classList.add('lit'); all.push(S);
    wide.addEventListener('change', sc); io.observe(stick); ro.observe(stick); raf = requestAnimationFrame(tick);
  }
  return { play, all };
})();
