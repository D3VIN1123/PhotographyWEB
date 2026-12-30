/* ============================================================
   Home landing — 胶片集 "Film" (the owner's name for it) (Dec 2026, from the owner's sketch) · WebGL2
   Single strips of black film hang in a dark room at different distances, each carrying the photographs as frames
   with orange edge print (frame number ▸ letter, album name, coordinates). The strips are rigid straight bands in 3D
   (owner: no floppy strips); the nearest one always faces the screen square-on.
   A warm edge leak gives way to a defocused projection of the hovered photograph.
   Five strips share four focus planes. The two nearest respond to hover and touch.
   Scrolling pushes the film (motion blur, the camera leaning in a little); it settles back quickly by itself.
   Only the `NEAR` nearest strips can be chosen (hover / tap → print); the far strips are a backdrop. Their frames
   come from one pre-rendered image (content.json "film", made by the backstage whenever the albums change), so the
   backdrop costs one download instead of dozens. A frame whose photograph has not arrived yet is unexposed film and
   develops in when it lands. Photographs are never tinted or faded in space.
   Used by home-gallery.js (window.FilmHall), which keeps the dust motes, the chrome, the album card and the switch.
   Earlier versions: .backups/film-2d/ (flat 2D, floppy 3D, 3D with the lantern).
   ============================================================ */
window.FilmHall = (() => {
  'use strict';
  const INK = '255,142,48';   // the orange of the edge print
  // The composition, after the owner's drawing, in fractions of an upright screen ([x, y]); a wide screen uses it
  // turned on its diagonal (x ↔ y). Single strips only (owner): depth comes from distance. d = nearness (1 ≈ the
  // focal plane; near ones grow extra wide, "bigger, bold"); tilt = how much one end leans away; dir = running direction.
  // Blur radii are in CSS pixels at a 760px short edge.
  const STRIPS = [
    { a: [0.86, 0], b: [-0.14, 0.68], d: 1.15, dir: 1, sp: 1, tilt: 0, lit: 1, blur: 0 },
    { a: [0, 0.88], b: [1, 0.79], d: 1.05, dir: 1, sp: 0.7, tilt: 0.16, lit: 0.85, blur: 1.55 },
    { a: [0, 0.115], b: [1, 0.277], d: 0.79, dir: -1, sp: 0.51, tilt: -0.13, lit: 0.65, blur: 4.1 },
    { a: [0.16, 0], b: [1, 0.7], d: 0.52, dir: 1, sp: 0.29, tilt: 0.08, lit: 0.4, blur: 9 },
    { a: [0.94, 0.21], b: [0.24, 1], d: 0.46, dir: -1, sp: 0.31, tilt: -0.06, lit: 0.4, blur: 9 },
  ];
  const NEAR = 2;                     // how many of the nearest strips are in the light and can be chosen; the rest is backdrop
  const BASE = 26;                    // drift, screen px per second at the focal plane
  const SETTLE = 4;                   // how fast a push dies away (1/s): higher = shorter run-on after scrolling
  const RUSH = 6200;                  // speed the nearest strip reaches on its way out, screen px per second
  const FOV = 50 * Math.PI / 180;     // vertical field of view
  const ZL = 60;                      // depth of the hall, in focal lengths
  let cv, gl, api, poolFn, W = 0, H = 0, dpr = 1, wide = false, F = 1, M = 1, maxTex = 4096;
  let strips = [], boost = 0, hover = null, ok = false, P = {}, quad = null;
  let cam = [0, 0, 0], camK = 1, dolly = 0, VP = null, speedK = 0, tNow = 0, built = '', pre = null, open = 0, turn = 0, rush = 0, wipe = 0, grow = 0;
  const imgs = new Map();   // src → { img, ok, waits: [[strip, frame]] }
  let queue = [], active = 0, firstWant = 0, firstGot = 0;

  // ---------- small matrix kit ----------
  function persp(fy, a, n, f) { const t = 1 / Math.tan(fy / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function mul(a, b) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---------- shaders ----------
  const VS_STRIP = `#version 300 es
  precision highp float;
  in vec2 aP;
  uniform mat4 uVP; uniform vec3 uA, uD, uN;
  uniform float uL, uW, uOff, uLt; uniform float uRadius;
  out float vU; out float vV;
  void main() {
    float l = aP.x * uL;
    vec3 p = uA + uD * l + uN * (aP.y * uW * 0.5 * (1.0 + uRadius * 2.5));
    vU = l / uLt + uOff; vV = aP.y * 0.5 * (1.0 + uRadius * 2.5) + 0.5;
    gl_Position = uVP * vec4(p, 1.0);
  }`;
  const FS_STRIP = `#version 300 es
  precision highp float;
  in float vU; in float vV;
  uniform float uRadius; uniform sampler2D uTex; uniform float uBlur, uDim; uniform int uNF;
  uniform vec2 uFr[16]; uniform float uDev[16];
  out vec4 o;
  void main() {
    vec2 gx = dFdx(vec2(vU, vV)), gy = dFdy(vec2(vU, vV));
    // Sample a disc in texture space, including the transparent area past the film edge.
    vec4 c;
    if(uRadius>.00001){
      vec2 dim=vec2(textureSize(uTex,0));
      float lod=max(0.,log2(uRadius*dim.y*.60));
      vec2 ray=vec2(1.,0.);
      c=vec4(0.);
      for(int j=0;j<16;j++){
        float q=(float(j)+.5)/16.;
        vec2 uv=vec2(vU,vV)+sqrt(q)*ray*uRadius*vec2(dim.y/dim.x,1.)+vec2(uBlur*(q-.5),0.);
        if(uv.y>=0.&&uv.y<=1.) c+=textureLod(uTex,uv,lod);
        ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
      }
      c/=16.;
    } else if (uBlur > 0.0004) {
      // each pixel starts its samples at a slightly different place: a fine grain instead of repeated ghost edges
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      c = vec4(0.0); for (int i = 0; i < 17; i++) c += textureGrad(uTex, vec2(fract(vU + uBlur * ((float(i) + j) / 17.0 - 0.5)), vV), gx, gy); c /= 17.0;
    }
    else c = textureGrad(uTex, vec2(fract(vU), vV), gx, gy);
    if (c.a < 0.03) discard;
    float fu = fract(vU);
    vec3 col = c.rgb / c.a;
    if (vV > 0.22 && vV < 0.78) for (int i = 0; i < 16; i++) {
      if (i >= uNF) break;
      if (fu >= uFr[i].x && fu <= uFr[i].y) { col = mix(vec3(0.105, 0.072, 0.042), col, uDev[i]); break; }   // unexposed → developed, in time only
    }
    float a = c.a; col *= uDim;
    o = vec4(col * a, a);
  }`;
  const VS_QUAD = `#version 300 es
  in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
  // Light leak and memory projection are drawn behind the film in one pass.
  const FS_ROOM = `#version 300 es
  precision highp float;
  uniform vec2 uRes; uniform float uTime,uFade,uMix,uBlend; uniform sampler2D uMemory,uNext;
  out vec4 o;
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float bulb(vec2 p){return exp(-dot(p,p));}
  float pulse(float t,float span,float phase,float w){float d=(mod(t+phase,span)-span*.5)/w;return exp(-d*d);}
  void main(){
    vec2 p=gl_FragCoord.xy/uRes;
    float t=uTime, f=floor(t*17.);
    vec2 xy=gl_FragCoord.xy;
    float grain=(hash(xy+mod(f,235.)*vec2(29.,41.))-.5)*.040
       +(hash(floor(xy/1.75)+mod(f,187.)*13.)-.5)*.017+(hash(xy)-.5)*.019;
    vec3 col=vec3(0.0);
    if(uMix<1.0){
      float b=.49+.12*sin(.39*t)+.12*cos(t*.22)+.25*pulse(t,12.7,1.2,.45);
      float y=p.y-.38-.18*sin(t*.21);
      float x=1.-p.x+.085*y+.038*sin(9.*y+.2*t)+.013*sin(18.*y-t*.17);
      float r=exp(-max(x,0.)*(4.2+sin(t*.26))-y*y*4.);
      float line=bulb(vec2((x-.082-.018*sin(t*.35))*21.,y*3.4));
      float ember=bulb(vec2((x-.01)*8.,y*3.1));
      vec3 warm=vec3(.065,.047,.043)+b*(r*vec3(.56,.070,.028)+ember*vec3(.51,.36,.088)+line*vec3(.24,.129,.032));
      float a=p.y-.77+.1*cos(t*.15)+.08*sin(p.x*9.+.1*t);
      warm+=vec3(.65,.125,.032)*bulb(vec2(p.x*5.5,a*3.3))*(.38+.16*cos(t*.32));
      warm+=vec3(.8,.35,.065)*bulb(vec2((p.x-.014)*31.,a*6.))*.34;
      col=warm+grain*.51;
    }
    if(uMix>0.001){
      vec2 uv=vec2(p.x,1.-p.y);
      vec3 field=mix(texture(uMemory,uv).rgb,texture(uNext,uv).rgb,uBlend);
      float falloff=1.-.82*smoothstep(.13,.74,length((p-vec2(.54,.51))*vec2(1.,.91)));
      float l=dot(field,vec3(.2126,.7152,.0722));
      field=mix(vec3(l),field,1.42)*.72*falloff+vec3(.016)+grain*.46;
      col=mix(col,field,uMix);
    }
    o=vec4(col,1.)*uFade;
  }

`;

  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, srcs] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, srcs); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
  }

  const ease = x => x * x * (3 - 2 * x);
  // The projection is two small blurred plates on the GPU: what is shown now (uMemory) and the next photograph (uNext),
  // cross-faded in the shader. The plates are painted on CPU canvases (willReadFrequently), so handing them to WebGL
  // never waits on the GPU — the old GPU-canvas copy stalled the first hover frame by ~130 ms.
  const TINT = {
    xinjiang: 'grayscale(88%) sepia(96%) saturate(240%) brightness(73%)',
    beijing: 'grayscale(65%) sepia(91%) saturate(440%) hue-rotate(321deg) brightness(76%)',
    fujisan: 'saturate(95%) brightness(110%)',
  };
  function plate(w = 112, h = 72) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    return c.getContext('2d', { willReadFrequently: true });
  }
  const shown = plate(), next = plate();
  const coarse = 'filter' in next ? null : plate(9, 6);
  let texA, texB, photo = null, changed = 0, amount = 0, vel = 0, last = 0, blend = 1;

  function texOf(c) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas);
    return t;
  }
  function upload(t, c) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.canvas); }

  function project(u) {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const item = hover && hover.it;
    const entry = item && imgs.get(srcOf(hover.s, hover.f));
    const active = entry && entry.ok;
    if (!texA) { gl.activeTexture(gl.TEXTURE1); texA = texOf(shown); gl.activeTexture(gl.TEXTURE2); texB = texOf(next); }

    if (active && photo !== item) {
      // freeze what is on the wall now (mid-fade included) as the starting plate, so quick moves never flash
      if (blend > 0 && amount > 0.004) { shown.globalAlpha = ease(blend); shown.drawImage(next.canvas, 0, 0); shown.globalAlpha = 1; }
      const im = entry.img, iw = im.naturalWidth, ih = im.naturalHeight;
      const k = Math.max(W / iw, H / ih) * 1.55, w = 112 * iw * k / W, h = 72 * ih * k / H;
      // Downsample twice on browsers without canvas blur. The film itself never receives the tint.
      next.save();
      if (coarse) {
        coarse.drawImage(im, (112 - w) * 9 / 224, (72 - h) / 24, w * 9 / 112, h / 12);
        next.drawImage(coarse.canvas, 0, 0, 112, 72);
      } else {
        next.filter = 'blur(6px) ' + (TINT[item.p.slug] || 'brightness(100%)');
        next.drawImage(im, (112 - w) / 2, (72 - h) / 2, w, h);
      }
      next.restore();
      gl.activeTexture(gl.TEXTURE1); upload(texA, shown);
      gl.activeTexture(gl.TEXTURE2); upload(texB, next);
      changed = now; photo = item;
      // from the leak straight to the photograph; from one photograph to the next, a cross-fade
      blend = amount < 0.004 || api.reduceMotion ? 1 : 0;
    }
    if (blend < 1) blend = Math.min(1, (now - changed) / 700);
    // the leak ↔ projection change follows a critically damped spring: it answers at once, without a jolt, and a
    // reversal half-way keeps its momentum instead of snapping
    const goal = active ? 1 : 0;
    if (api.reduceMotion) { amount = goal; vel = 0; }
    else {
      const w0 = active ? 6.5 : 4.2;
      for (let n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, i = 0; i < n; i++) {
        vel += (w0 * w0 * (goal - amount) - 2 * w0 * vel) * h; amount += vel * h;
      }
      if (amount < 0) { amount = 0; vel = 0; } else if (amount > 1) { amount = 1; vel = 0; }
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(u.uMemory, 1); gl.uniform1i(u.uNext, 2);
    gl.uniform1f(u.uBlend, ease(blend)); gl.uniform1f(u.uMix, amount);
    gl.activeTexture(gl.TEXTURE0);
  }
  function backdrop(t) {
    const u = P.room.u; gl.useProgram(P.room.p);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(u.uRes, cv.width, cv.height);
    gl.uniform1f(u.uTime,api.reduceMotion ? 0 : t / 1000);
    project(u);
    gl.uniform1f(u.uFade, 1);
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- start ----------
  function supported() {
    try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
  }
  // the backdrop's pre-rendered frames (content.json "film", written by the backstage): one image, one cell per photo
  function prerender() {
    const F = api.content && api.content.film;
    if (!F || !F.src || !Array.isArray(F.items) || !Array.isArray(F.cell)) return null;
    const by = new Map(api.projects.map((p, pi) => [p.id, { p, pi }])), list = [];
    F.items.forEach((k, cell) => {
      const [pid, phid] = String(k).split('/'), e = by.get(pid); if (!e) return;
      const vis = (e.p.photos || []).filter(x => api.kindOf(x) === 'image' && x.src), j = vis.findIndex(x => x.id === phid);
      if (j >= 0) list.push({ p: e.p, pi: e.pi, ph: vis[j], n: j + 1, cell });
    });
    return list.length >= 8 ? { src: F.src, cw: +F.cell[0], ch: +F.cell[1], list } : null;
  }
  function setup(canvas, a, pool) {
    texA = texB = photo = hover = VP = null;
    amount = vel = last = open = boost = dolly = speedK = turn = rush = wipe = grow = 0; camK = 1; cam = [0, 0, 0];
    blend = 1;
    cv = canvas; api = a; poolFn = pool;
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
    if (!gl) return false;
    try { P.strip = prog(VS_STRIP, FS_STRIP); P.room = prog(VS_QUAD, FS_ROOM); }
    catch (e) { console.warn('film hall:', e); return false; }
    maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    cv.addEventListener('webglcontextlost', e => { if (cv === canvas) ok = false; });
    // near strips: their own photographs (thumbnails); far strips: cells of the pre-rendered image, if there is one
    pre = prerender();
    const list = (poolFn ? poolFn(pre ? 40 : 56) : []).filter(Boolean);
    const rank = STRIPS.map((G, i) => i).sort((x, y) => STRIPS[y].d - STRIPS[x].d);
    let fi = 0;
    strips = STRIPS.map((G, si) => {
      const near = rank.indexOf(si) < NEAR, cells = !near && !!pre, src = cells ? pre.list : list, own = [];
      for (let k = 0; k < 12; k++) own.push(src[((cells ? fi : si) * 12 + k + (!cells && si > 2 ? 7 : 0)) % Math.max(1, src.length)]);
      if (cells) fi++;
      return { G, si, near, cells, items: own, off: Math.random(), vel: 0, slow: 1, frames: [], tex: null, can: null, vao: null, n: 0 };
    });
    strips.forEach(mesh);
    built = ''; size();
    // load the near strips first; the loading screen waits for those (and for the backdrop image)
    firstWant = 0; firstGot = 0; queue = []; active = 0;
    imgs.forEach(e => { e.waits = []; if (!e.done) e.queued = false; });   // a new visit to the home page: new canvas, new strips
    [...strips].sort((x, y) => y.G.d - x.G.d).forEach(s => s.frames.forEach(f => {
      if (!f.it) return;
      const first = s.near || s.cells;
      if (first) firstWant++;
      want(s, f, first);
    }));
    pump();
    ok = true; return true;
  }
  function mesh(s) {
    const a = new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]);   // rigid: one straight band
    s.vao = gl.createVertexArray(); gl.bindVertexArray(s.vao);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); s.n = 4;
  }

  // ---------- size: geometry in the world, and the tapes ----------
  function size() {
    if (!gl) return;
    photo = null;
    dpr = Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
    W = innerWidth; H = innerHeight; wide = W > H; M = Math.min(W, H);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    F = (H / 2) / Math.tan(FOV / 2);
    const Wb = M * (W <= 760 ? 0.19 : 0.13);
    const S = p => wide ? [p[1] * W, p[0] * H] : [p[0] * W, p[1] * H];
    const back = (X, Y, z) => [(X - W / 2) * z / F, -(Y - H / 2) * z / F, -z];
    strips.forEach(s => {
      const G = s.G, wpx = Wb * (G.d < 0.8 ? G.d : G.d * (1 + (G.d - 0.8) * 3));
      // the nearest strip always reads left to right, so it ends its turn the right way up on every screen
      let A = S(G.a), B = S(G.b); s.dir = G.dir;
      if (G === STRIPS[0] && B[0] < A[0]) { [A, B] = [B, A]; s.dir = -G.dir; }
      const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], z = F / G.d;
      const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy);
      s.D = norm([dx / l, -dy / l, G.tilt]); s.N = norm(cross(s.D, [0, 0, 1]));
      s.L = 10 * Math.hypot(W, H) * z / F; s.A = sub(back(mid[0], mid[1], z), scl(s.D, s.L / 2));
      s.Ww = wpx * z / F; s.z = z; s.wpx = wpx;
      // parting (see part): sideways, away from the middle of the screen, far enough to be out of sight
      const m = add(s.A, scl(s.D, s.L / 2)); s.out = m[0] * s.N[0] + m[1] * s.N[1] < 0 ? -1 : 1;
      s.away = Math.hypot(W, H) * 0.72 * z / F + s.Ww * 1.5; s.P = s.A;
      s.D0 = s.D; s.N0 = s.N; s.ang = Math.atan2(s.D[1], s.D[0]);
      s.cw = ((s.ang % Math.PI) + Math.PI) % Math.PI;   // how far a clockwise turn is from level with the screen
    });
    const key = strips.map(s => Math.round(texH(s) / 24)).join(',');
    if (key !== built) { built = key; strips.forEach(tape); }
    else strips.forEach(s => { s.uLt = s.Ww * s.Lt / s.h; });
  }
  // texture height of a strip's tape: about its size on screen, but the whole loop must fit in one texture
  function texH(s) {
    const ratio = s.items.length * 1.06 + 1;
    return Math.max(96, Math.min(448, Math.round(s.wpx * dpr), Math.floor(maxTex / ratio)));
  }

  // ---------- one loop of film, painted once (in texels), then uploaded ----------
  function tape(s) {
    const h = texH(s), A = Math.round(h * 0.56), pitch = Math.round(h * 0.16), gap0 = Math.round(h * 0.09);
    const lens = s.items.map(it => {
      if (s.cells) return Math.round(A * pre.cw / pre.ch);
      const ph = it && it.ph, ar = ph && ph.w && ph.h ? ph.w / ph.h : 1.5;
      return Math.round(A * Math.min(1.8, Math.max(1.25, ar >= 1 ? ar : 1 / ar)));
    });
    const sum = lens.reduce((x, y) => x + y, 0), n = lens.length;
    // a whole number of sprocket holes, and the extra shared out evenly between the frames: the loop has no seam
    const Lt = Math.ceil((sum + gap0 * n) / pitch) * pitch, gap = (Lt - sum) / n;
    let x = gap / 2; s.frames = [];
    lens.forEach((len, k) => {
      const it = s.items[k];
      s.frames.push({ x0: x, x1: x + len, it, k, rot: !s.cells && !!(it && it.ph.w && it.ph.w < it.ph.h), dev: 0, t0: -1 }); x += len + gap;
    });
    s.h = h; s.Lt = Lt; s.uLt = s.Ww * Lt / h;   // world length of one loop
    const c = s.can || (s.can = document.createElement('canvas')); c.width = Lt; c.height = h;
    const t = c.getContext('2d');
    t.fillStyle = '#060606'; t.fillRect(0, 0, Lt, h);
    t.globalCompositeOperation = 'destination-out';
    const hl = Math.round(h * 0.085), hh = Math.round(h * 0.065), rr = h * 0.016;
    for (let hx = Math.round((pitch - hl) / 2); hx < Lt; hx += pitch) {
      for (const hy of [Math.round(h * 0.115), Math.round(h * 0.82)]) { t.beginPath(); rrect(t, hx, hy, hl, hh, rr); t.fill(); }
    }
    t.globalCompositeOperation = 'source-over';
    s.frames.forEach(f => {
      // unexposed until its photograph arrives: dark amber, with the edge print already there
      t.fillStyle = 'rgb(27,18,11)'; t.fillRect(Math.floor(f.x0), Math.round(h * 0.22), Math.ceil(f.x1 - f.x0), A);
      print(t, s, f);
    });
    if (!s.tex) s.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D); s.mipDirty = false;
    // photographs already here go straight in, without developing again
    s.frames.forEach(f => { const e = f.it && imgs.get(srcOf(s, f)); if (e && e.ok) { paint(s, f, e.img); f.dev = 1; } });
  }
  function rrect(t, x, y, w, h, r) {
    t.moveTo(x + r, y); t.arcTo(x + w, y, x + w, y + h, r); t.arcTo(x + w, y + h, x, y + h, r); t.arcTo(x, y + h, x, y, r); t.arcTo(x, y, x + w, y, r); t.closePath();
  }
  let monoFont = '';
  function print(t, s, f) {
    if (!f.it) return;
    if (!monoFont) monoFont = (getComputedStyle(document.documentElement).getPropertyValue('--mono') || '').trim() || 'ui-monospace, monospace';
    const { placeOf } = api, h = s.h, p = f.it.p, pl = placeOf(p), n = f.it.n, fs = Math.max(6, h * 0.05), Fw = f.x1 - f.x0;
    t.fillStyle = `rgba(${INK},.86)`; t.font = `${fs}px ${monoFont}`; t.textBaseline = 'middle';
    if ('letterSpacing' in t) t.letterSpacing = (fs * 0.16).toFixed(1) + 'px';
    // only what fits is printed, never cut short: the longest of the choices that has room, else nothing
    const put = (list, x, y, max, right) => {
      const str = list.find(q => q && t.measureText(q).width <= max); if (!str) return 0;
      t.textAlign = right ? 'right' : 'left'; t.fillText(str, x, y); return t.measureText(str).width;
    };
    const top = h * 0.055, bot = h * 0.945, name = (pl.where ? `${pl.lat} · ${pl.where}` : pl.lat).toUpperCase(), co = String(pl.coords || '').split('·').map(q => q.trim());
    const lw = put([`${n} ▸ ${n}A`], f.x0, top, Fw);
    put([name, name.split('·')[0].trim(), String(p.title || '').toUpperCase()], f.x1, top, Fw - lw - fs * 1.6, true);
    if (!s.near) return;   // the far strips stand back: only the frame's name, the lower line would be chatter
    // top line: the frame and the place. bottom line: quieter, the stock only once in every four frames, the
    // coordinates beside it — half the repeated print of before, so the photographs come forward.
    t.fillStyle = `rgba(${INK},.6)`;
    const stock = f.k % 4 === 0, bw = stock ? put(['DWT 400'], f.x0, bot, Fw) : 0;
    put([co.join('  '), co[0]], f.x1, bot, Fw - bw - (stock ? fs * 1.6 : 0), true);
  }

  // ---------- photographs: a small queue, the backdrop image and the near strips first ----------
  const srcOf = (s, f) => s.cells ? pre.src : (f.it.ph.thumb || f.it.ph.mid || f.it.ph.src);
  function want(s, f, first) {
    const k = srcOf(s, f); let e = imgs.get(k);
    if (!e) { e = { img: null, ok: false, waits: [], first: false, queued: false, done: false }; imgs.set(k, e); }
    e.waits.push([s, f]); if (first) e.first = true;
    if (e.done) { if (e.ok) { paint(s, f, e.img); f.t0 = tNow; } if (first) firstGot++; return; }
    if (!e.queued) { e.queued = true; if (s.cells) queue.unshift(k); else queue.push(k); }
  }
  function pump() {
    while (active < 6 && queue.length) {
      const k = queue.shift(), e = imgs.get(k), im = new Image(); active++;
      im.decoding = 'async'; if ('fetchPriority' in im) im.fetchPriority = e.first ? 'high' : 'low';
      const done = good => {
        active = Math.max(0, active - 1); e.img = im; e.ok = good; e.done = true;
        if (good) e.waits.forEach(([s, old]) => { const f = s.frames[old.k]; paint(s, f, im); f.t0 = tNow; });
        firstGot += e.waits.filter(([s]) => s.near || s.cells).length;
        pump();
      };
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => done(true));
      im.onerror = () => done(false);
      im.src = k;
    }
  }
  // a photograph into its frame, cropped to fill like everywhere else on the site; upright shots lie sideways, as on
  // film. Backdrop frames copy their cell of the pre-rendered image (already cropped and turned).
  function paint(s, f, img) {
    if (!s.can || !gl || f.k >= s.frames.length || s.frames[f.k] !== f) return;   // a stale frame from before a resize
    const t = s.can.getContext('2d'), h = s.h, A = Math.round(h * 0.56), y0 = Math.round(h * 0.22), Fw = f.x1 - f.x0;
    t.save(); t.beginPath(); t.rect(f.x0, y0, Fw, A); t.clip();
    t.imageSmoothingQuality = 'high';
    if (s.cells) t.drawImage(img, f.it.cell * pre.cw, 0, pre.cw, pre.ch, f.x0, y0, Fw, A);
    else {
      const fo = f.it.ph.focus || [50, 50];
      t.translate(f.x0 + Fw / 2, y0 + A / 2);
      let bw = Fw, bh = A; if (f.rot) { t.rotate(-Math.PI / 2); bw = A; bh = Fw; }
      const iw = img.naturalWidth, ih = img.naturalHeight, k = Math.max(bw / iw, bh / ih), sw = bw / k, sh = bh / k;
      t.drawImage(img, (iw - sw) * fo[0] / 100, (ih - sh) * fo[1] / 100, sw, sh, -bw / 2, -bh / 2, bw, bh);
    }
    t.restore();
    // upload just that frame
    const x0 = Math.max(0, Math.floor(f.x0)), w = Math.min(s.Lt - x0, Math.ceil(f.x1 - f.x0) + 2);
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, s.Lt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, w, A, gl.RGBA, gl.UNSIGNED_BYTE, s.can);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    s.mipDirty = true;
  }
  function progress() { return firstWant ? Math.min(1, firstGot / firstWant) : 1; }

  // ---------- the way out (0 → 1, driven by scroll, so it runs both ways) ----------
  // One movement without a stop. The other strips part like a curtain, near ones first; the nearest one turns clockwise
  // until it lies level, growing all the while until its photographs fill the screen (first half). The growing never
  // quite ends: it goes on, slower, while the film runs out, its tail crossing the screen from left to right and
  // uncovering the album list behind it. The film's own run dies down as the tail comes in, so photographs and tail
  // leave as one piece.
  const COVER = 0.5, GONE = 0.94, ON = 0.16;   // share of the passage: screen covered, film gone; how fast it still grows after
  function part(p) {
    grow = Math.max(0, p) / COVER; open = Math.min(1, grow); wipe = Math.min(1, Math.max(0, (p - COVER) / (GONE - COVER)));
    return { q: open, w: wipe };
  }
  function partStrips(dt) {
    const [hero, ...rank] = [...strips].sort((x, y) => y.G.d - x.G.d), n = rank.length;
    turn = ease(open);
    if (hero) {
      const a = hero.ang - hero.cw * turn, c = add(hero.A, scl(hero.D0, hero.L / 2));
      hero.D = turn ? [Math.cos(a), Math.sin(a), 0] : hero.D0; hero.N = turn ? [hero.D[1], -hero.D[0], 0] : hero.N0;
      // the picture band is 0.56 of the film's width: when it lies level it is a little taller than the screen
      const full = hero.Ww * 0.56 * F / (H * 1.04), e = grow < 1 ? turn + ON * (grow - 1) * grow * grow : 1 + ON * (grow - 1);
      const k = Math.pow(full / hero.z, e), x0 = -0.04 * W, was = hero.edge;   // even growth: the same factor in the same time
      hero.zNow = hero.z * k; hero.phase = 0; hero.gone = wipe >= 1; hero.edge = x0; hero.tail = 0;
      hero.P = sub([c[0] * (1 - turn) * k, c[1] * (1 - turn) * k, -hero.zNow], scl(hero.D, hero.L / 2));
      if (open >= 1) {   // level and covering the screen: from here the film has an end, just off the left edge
        hero.edge = x0 + W * 1.08 * wipe * (0.3 + 0.7 * wipe);
        hero.P = [(hero.edge - W / 2) * hero.zNow / F, 0, -hero.zNow];
        hero.phase = (hero.L / 2 - W * 0.54 * full / F) / hero.uLt;   // same photographs as before the film got its end
        if (dt && was !== undefined) hero.tail = (hero.edge - was) / dt * hero.zNow / F;   // for the motion blur
      }
    }
    rank.forEach((s, i) => {
      const k = Math.min(1, Math.max(0, open * 2 - i / n * 0.5)), e = k * k * (3 - 2 * k) * k;   // leaves slowly, then runs
      s.P = e ? add(s.A, scl(s.N, s.out * s.away * e)) : s.A; s.gone = k >= 1;
    });
  }

  // ---------- every frame ----------
  function draw(dt, t, push, mx, my, still) {
    if (!ok || !W) return 0;
    tNow = t;
    // the push from scrolling, dying away quickly by itself
    boost += push; boost = Math.max(-4000, Math.min(4000, boost)) * Math.exp(-dt * SETTLE);
    speedK += (Math.min(1, Math.abs(boost) / 1600) - speedK) * Math.min(1, dt * 6);
    // the camera: a slow drift, the mouse, a lean into the hall while the film runs fast. It only moves, it never
    // turns, so the nearest strip stays square to the screen.
    dolly += ((still ? 0 : speedK * 0.12 * F) - dolly) * Math.min(1, dt * 4);
    // while a frame is chosen the mouse moves the camera less (camK eases, never jumps), and the camera always glides
    // to where it should be, so it neither freezes on hover nor jumps when the pointer leaves
    camK += ((hover ? 0.3 : 1) - camK) * Math.min(1, dt * 2.5);
    const ex = still ? 0 : Math.sin(t / 9000) * 0.025 * F + mx * 0.07 * F * camK, ey = still ? 0 : Math.cos(t / 11000) * 0.018 * F - my * 0.05 * F * camK;
    const ck = still ? 1 : Math.min(1, dt * 5);
    cam = [cam[0] + (ex * (1 - turn) - cam[0]) * ck, cam[1] + (ey * (1 - turn) - cam[1]) * ck, -dolly * (1 - turn)];   // still once the strip is level
    const proj = persp(FOV, W / H, F * 0.05, F * (ZL + 20));
    const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cam[0], -cam[1], -cam[2], 1];
    VP = mul(proj, view);

    // the film runs
    let fastest = 0;
    partStrips(dt);
    const run = 1 - Math.min(1, wipe / 0.3);   // the film's own run, dying down as its tail comes in
    rush += ((still ? 0 : RUSH * open * open) - rush) * Math.min(1, dt * 3.5);   // its own speed: keeps running when the scroll rests
    for (const s of strips) {
      const G = s.G, hov = hover && hover.s === s;
      // a chosen strip winds down like a projector (to 15 % in about half a second) and picks up again in about a
      // second; it never stops dead, and scrolling still pushes it at full strength
      s.slow += ((hov ? 0.15 : 1) - s.slow) * Math.min(1, dt * (hov ? 6 : 2.6));
      const hero = G === STRIPS[0], dir = hero ? s.dir + (1 - s.dir) * turn : s.dir;   // the nearest one leaves to the right
      const scr = dir * (G.sp * G.d * ((still ? 0 : BASE) * s.slow + boost) + (hero ? rush : 0)) * (hero ? run : 1);   // screen px / s
      s.vel = scr * s.z / F * (hero ? Math.pow(s.zNow / s.z, 0.7) : 1);   // close up it would be far too fast: held back
                                                        // world / s
      s.off -= s.vel * dt / s.uLt;
      s.off -= Math.floor(s.off);   // keep it small, so the loop stays exact however long the page is open
      fastest = Math.max(fastest, Math.abs(scr));
      for (const f of s.frames) if (f.t0 >= 0 && f.dev < 1) f.dev = Math.min(1, (t - f.t0) / 900);
      if (s.mipDirty && (!s.mipT || t - s.mipT > 160)) { gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.generateMipmap(gl.TEXTURE_2D); s.mipDirty = false; s.mipT = t; }
    }
    const order = [...strips].sort((x, y) => dist(y) - dist(x));   // far to near

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (open < 1) backdrop(t);   // once the film covers the screen the hall is gone: the album list lies behind it
    stripsPass(order, still);
    return fastest;
  }
  const dist = s => Math.hypot(...sub(add(s.P, scl(s.D, s.L / 2)), cam));
  function stripsPass(order, still) {
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = P.strip.u; gl.useProgram(P.strip.p);
    gl.uniformMatrix4fv(u.uVP, false, VP); 
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    for (const s of order) {
      if (!s.tex || s.gone) continue;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform3fv(u.uA, s.P); gl.uniform3fv(u.uD, s.D); gl.uniform3fv(u.uN, s.N);
      gl.uniform1f(u.uL, s.L); gl.uniform1f(u.uW, s.Ww); gl.uniform1f(u.uOff, s.off + (s.phase || 0)); gl.uniform1f(u.uLt, s.uLt);
      // motion blur: the film averaged over a 1/30 s shutter (in loop units)
      gl.uniform1f(u.uBlur, still ? 0 : (Math.abs(s.vel) + Math.abs(s.tail || 0)) / 30 / s.uLt);
      gl.uniform1i(u.uNF, s.frames.length);
      gl.uniform1f(u.uDim, s.G.lit);
      gl.uniform1f(u.uRadius, s.G.blur * Math.min(1.55, M / 760) / s.wpx);
      const fr = s.fr || (s.fr = new Float32Array(32)), dv = s.dv || (s.dv = new Float32Array(16));
      s.frames.forEach((f, i) => { fr[i * 2] = f.x0 / s.Lt; fr[i * 2 + 1] = f.x1 / s.Lt; dv[i] = f.dev; });
      gl.uniform2fv(u.uFr, fr); gl.uniform1fv(u.uDev, dv);
      gl.bindVertexArray(s.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, s.n);
    }
    gl.bindVertexArray(null);
  }

  // which frame of the two nearest strips is under a point of the screen: plain geometry (a ray from the camera
  // against each strip's plane), cheap enough to run on every frame, so the choice follows the film when it moves
  // under a still pointer. Reading a pixel back from the GPU, as before, made it wait and stutter. Also returns the
  // frame's box on the screen, for the print that hangs beside it. The backdrop strips cannot be chosen (owner).
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function hit(X, Y) {
    if (!ok || !VP || open > 0.3) return null;
    const ray = [X - W / 2, -(Y - H / 2), -F]; let best = null, bt = Infinity;
    for (const s of strips) {
      if (!s.near || !s.P) continue;
      const n = cross(s.D, s.N), a = sub(s.P, cam), k = dot(ray, n); if (Math.abs(k) < 1e-6) continue;
      const t = dot(a, n) / k; if (t <= 0 || t >= bt) continue;
      const p = sub(scl(ray, t), a), v = dot(p, s.N) / (s.Ww / 2); if (Math.abs(v) > 1) continue;
      bt = t; best = { s, l: dot(p, s.D) };
    }
    if (!best) return null;
    const { s, l } = best, u = l / s.uLt + s.off, tx = (u - Math.floor(u)) * s.Lt, f = s.frames.find(fr => tx >= fr.x0 && tx <= fr.x1);
    if (!f || !f.it) return null;
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const e of [f.x0, f.x1]) for (const v of [-0.6, 0.6]) {
      const q = sub(add(add(s.P, scl(s.D, l + (e - tx) / s.Lt * s.uLt)), scl(s.N, v * s.Ww / 2)), cam), z = Math.max(1, -q[2]);
      const x = W / 2 + q[0] * F / z, y = H / 2 - q[1] * F / z;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    }
    return { s, f, it: f.it, key: s.si + ':' + f.k, box };
  }
  function setHover(h) { hover = h; }
  function kick(v) { boost = v; }

  return { supported, setup, size, draw, hit, setHover, kick, progress, part };
})();
