/* ============================================================
   灯箱 "Light table" (Dec 30 2026): the first thing a visitor sees, in front of 放映室 (home-projector.js).
   One photograph fills the screen; the camera draws back and it is one frame among some seventy, on strips of film on a
   glowing table, with the photographer's name between them. The mouse carries a loupe (the site's own glass: 2× in the middle,
   a refracting rim, nothing drawn on top). A click brings the frame up close, arrows walk along the strip. Scrolling
   slides every strip along its own axis, the large one towards the first album's cover; then the lamps go out one by one until a single frame is lit, and that frame *is* the first
   picture on the projector's wall.

   Plain WebGL2, one pass: every pixel asks "where on the table am I?" (H = the camera, a 3 × 3 matrix) and the film is
   worked out there. The type is DOM, laid on the same table with the same matrix.
   Table units: 1 = the height of the screen, x = 0 in the middle, y = 0 at the top.
   Photographs keep their own shapes, as roll film allows: 35 mm strips (small) and 120 strips (large).

   After changing PICKS run photo/scripts/make_table.py (small copies; without them it works, only heavier).
   PICKS = the selection, by photo id: small strip, large strip, small strip (upright screens cut the last one in two). An id that no longer exists is skipped; an album
   with nothing in the selection gets its cover added by itself. The first album's cover is put on the large strip, GO frames after the opening one.
   ============================================================ */
window.LightTable = (() => {
  'use strict';
  const PICKS = [
    '2611176a6f0c0195 2611174fd7ed28e8 261118fb2f717336 2611297450e23549 2611176c91c55d3f 26112999d2cc1857 26112962ea0cb0db 261120d21494cfd5 2611297a26504bdc 261117b6d28b9f9c 261119cbfccfb34a 2611183656f3a749 261129af3baa6352 261117545d96e3c0 261118ddeb0744cf 261119ab670c9d85 261129d2bc43c16e 2611185b18db75d6 261117a36b770523 2611297ff118c12e 2611172dc15fcf42 2611185d1f577096 261129e5cf433179 261117fa10889513',
    '2611170caf252438 261119ee99837287 26111751d1337f0b 261121984f9cbada 26112042042ff863 261117216b5ecb28 2611294b17215fcd 26111877dee8a785 261129920a7347cd 2611297218aa05cf 261120dcdb85d55c 261117982ac6039f 26111867e476c898 26111937bcabcb95 2611173c9363bea3 261129ecad407dd2 26111924c6a8080d 26112934071fb55d 2611213d6f1995a4 261129c3565021a0',
    '2611296d27dcce8f 2611173c2bf836d3 26111742c532c003 261117103a560a74 261119044423be1a 26112920258f396d 26111763904fd487 261121688fa7faad 2611290e77ce21b8 26112969dcf7d45e 261120f8b4a62af8 261118b2064f560e 2611179d99d0a6f6 2611292c84d03b55 261117cbae5fb81b 2611202dea1e21fb 261118a4823904da 26112907cf215fef 26111726286c8b99 261129948adba88c 2611202653ce2fa6 2611295a63dcf8cb 261121bd8f174f6e',
  ].map(r => r.split(' '));
  const COPY = new Set(PICKS.flat());   // these have a copy cut to size (photo/scripts/make_table.py)
  const HERO = '2611170caf252438', LAND = 1, GO = 5, HALF = .6, BINS = 2048, ZD = 1.7;   // the opening photograph; the strip the projector takes over from; past HALF of the passage it plays to its end; eye distance
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * k * (k * (6 * k - 15) + 10); };
  const mod = (a, n) => ((a % n) + n) % n;

  // ---------- shader ----------
  const VS = `#version 300 es
  void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}`;
  const FS = `#version 300 es
  precision highp float;precision highp sampler2DArray;
  out vec4 o;
  uniform vec2 uRes;uniform mat3 uInv;uniform vec4 uRow[4],uRowB[4];   // y, height, kind (1 = 120), offset · loop, hole pitch, photo height, line of print
  uniform float uTube[5],uTubeY[5],uKeep,uSheen,uHotK;uniform int uKeepId,uHotId;uniform vec3 uWave;uniform vec4 uLoupe;   // developer: middle, radius · loupe: centre, radius, power
  uniform sampler2D tD,tInk,tHot;uniform sampler2DArray tS,tB;uniform float uInkRows;
  float lamps(float y){float a=0.,b=1e-5;for(int i=0;i<5;i++){float d=(y-uTubeY[i])/.15,g=exp(-d*d);a+=g*uTube[i];b+=g;}return a/b;}
  float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
  vec3 table(vec2 p,vec2 dx,vec2 dy,vec2 s){
    float px=max(1e-6,max(length(dx),length(dy))),l=lamps(p.y);
    vec3 paper=vec3(.965,.948,.915)*(1.-.10*dot(s,s))*(l+.012);vec3 c=paper;
    // the developer runs over the table from the opening photograph; the three colour layers of the film turn one after the other
    vec3 K=vec3(1.);if(uWave.z<50.){float q=uWave.z-length(p-uWave.xy)+.016*sin(p.x*19.+3.*sin(p.y*13.))+.010*sin(p.y*37.-p.x*11.);K=smoothstep(vec3(.0,.06,.12),vec3(.16,.23,.30),vec3(q));}
    for(int r=0;r<4;r++){vec4 R=uRow[r],Q=uRowB[r];float y=p.y-R.x;
      float e=max(-y,y-R.y);if(e>.02)continue;
      c*=1.-.10*exp(-max(e,0.)*190.);
      if(e>px)continue;float cover=clamp(.5-e/px,0.,1.),mm=R.y/(R.z>.5?63.:35.);
      float u=mod(p.x-R.w,Q.x);vec4 d=texelFetch(tD,ivec2(int(u/Q.x*${BINS}.),r),0);
      float m=(R.y-Q.z)*.5;vec2 q=vec2((u-d.x)/d.y,(y-m)/Q.z);int id=int(d.z+.5);
      // the rebate: dense black, a breath of reflected light, the maker's print
      float sh=p.x*.55+p.y-uSheen;vec3 f=vec3(.034,.030,.027)*(l+.12)+vec3(.030,.029,.028)*exp(-sh*sh*7.)*(.25+.75*l);f=mix(vec3(.80,.415,.165)*(l+.012),f,K);   // a negative's rebate is clear orange film, a slide's is black
      float a=Q.w;vec2 t=vec2((u-d.x)/(32.*a),0.);bool low=y>R.y*.5;float in0=R.z>.5?.55*mm:.22*mm;t.y=((low?R.y-y:y)-in0)/a;if(low)t.y=1.-t.y;
      if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float n=float(id)*2.+(low?1.:0.);vec2 g=vec2(1./(32.*a),1./(a*uInkRows));
        float k=textureGrad(tInk,vec2(t.x,(n+t.y)/uInkRows),vec2(dx.x*g.x,dx.y*g.y),vec2(dy.x*g.x,dy.y*g.y)).r;f=mix(f,mix(vec3(.30,.115,.03),vec3(1.,.60,.24),K)*(l*.92+.02),k);}
      if(R.z<.5){vec2 h=vec2((fract(u/Q.y)-.5)*Q.y,min(y,R.y-y)-3.4*mm);float b=box(h,vec2(.99,1.4)*mm,.5*mm);
        f+=vec3(1.,.93,.8)*.10*l*exp(-max(b,0.)/mm*2.4);f=mix(f,paper,clamp(.5-b/px,0.,1.));}
      // the photograph: untouched where the lamp is on
      vec2 w=vec2(px/d.y,px/Q.z),k=clamp(q/w+.5,0.,1.)*clamp((1.-q)/w+.5,0.,1.);float in1=k.x*k.y;
      if(in1>0.){vec2 z=clamp(q,vec2(.002),vec2(.998)),gx=dx/vec2(d.y,Q.z),gy=dy/vec2(d.y,Q.z);
        vec3 i=R.z>.5?textureGrad(tB,vec3(z,float(id)-uTubeOff(r)),gx,gy).rgb:textureGrad(tS,vec3(z,float(id)-uTubeOff(r)),gx,gy).rgb;
        if(id==uHotId&&uHotK>0.)i=mix(i,textureGrad(tHot,z,gx,gy).rgb,uHotK);
        if(K.b<1.){vec3 n=vec3(.96,.62,.36)*mix(vec3(1.),.05+.95*pow(1.-i,vec3(1.25)),d.w);i=mix(n,mix(vec3(.40,.175,.055),i,d.w),K);}else i=mix(vec3(.40,.175,.055),i,d.w);
        float li=id==uKeepId?max(l,uKeep):l;f=mix(f,i*(li+.006),in1);}
      c=mix(c,f,cover);}
    return c;}
  vec2 at(vec2 s){vec3 q=uInv*vec3(s,1.);return q.xy/q.z;}
  void main(){vec2 s=(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)-uRes*.5)/uRes.y;
    vec2 p=at(s);vec3 c=table(p,dFdx(p),dFdy(p),s);
    vec2 d=(s-uLoupe.xy)/max(uLoupe.z,1e-4);float r=length(d);
    float t=smoothstep(.76,1.,r),k=mix(1./uLoupe.w,1.32,t*t);
    vec2 a=at(uLoupe.xy+d*uLoupe.z*k),b=at(uLoupe.xy+d*uLoupe.z*k*(1.+.10*t)),e=at(uLoupe.xy+d*uLoupe.z*k*(1.-.10*t));
    vec2 ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b),ex=dFdx(e),ey=dFdy(e);
    if(uLoupe.z>.004&&r<1.02){vec3 g=table(a,ax,ay,s);if(t>0.){g.r=table(b,bx,by,s).r;g.b=table(e,ex,ey,s).b;}
      c=mix(c,g,clamp((1.-r)*uLoupe.z*uRes.y+.5,0.,1.));}
    o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}`;
  // which layer of its array a photograph sits on: ids run through all strips, small and large kept apart
  const layers = `uniform float uFirst[4];float uTubeOff(int r){return uFirst[r];}\n  `;

  let gl = null, cv, P, U = {}, tex = {}, api, el, band, view, lost = false;
  let rows = [], all = [], vw = 1, vh = 1, a = 1, W = 0, H = 0, big = [0, 0], M = null, dirty = { S: 0, B: 0, D: 0 };
  let scale = 1, seenAt = 0, started = -1, clock = 0, p = 0, pv = 0, jobs = [], active = 0, need = 0, got = 0, firstSet = null, heroOK = false;
  let mx = 0, my = 0, px = -1, py = -1, tilt = [0, 0], mouse = false, hot = null, hotK = 0, hotFor = null, loupe = { x: 0, y: 0, r: 0, on: null, since: 0 };
  let focus = null, fk = 0, fv = 0, fcam = null, skip = false, listening = null, shown = null, lastDirtyB = 0, grip = 3.6, turn = 0;

  function supported() { return !!(window.ProjectorScene && ProjectorScene.supported()); }
  const small = () => Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;

  // ---------- which photographs ----------
  function choose(list) {
    const byId = new Map(); let total = 0;
    api.pool.forEach((al, k) => al.photos.forEach(ph => { if (api.kindOf(ph) === 'image' && ph.src && ph.w && ph.h) { total++; byId.set(ph.id, { ph, al, k, n: total }); } }));
    const used = new Set(), out = PICKS.map(r => r.map(id => byId.get(id)).filter(q => q && !used.has(q.ph.id) && used.add(q.ph.id)));
    const seen = new Set(out.flat().map(q => q.al.id));
    const first = api.coverOf(list[0]), f = first && byId.get(first.id);
    if (!f) return null;
    out.forEach((r, i) => { out[i] = r.filter(q => q.ph.id !== first.id); }); out[LAND].splice(GO, 0, f);
    api.pool.forEach((al, k) => { if (!seen.has(al.id)) { const c = api.coverOf(al), q = c && byId.get(c.id); if (q) out[k % 2 ? 0 : 2].splice(3, 0, q); } });
    // strips must be long enough to go round behind the screen: top up from the albums when the selection has shrunk
    const spare = [...byId.values()].filter(q => !out.flat().includes(q));
    out.forEach((r, i) => { const min = i === LAND ? 10 : 20; while (r.length < min && spare.length) r.push(spare.splice(Math.floor(spare.length * .37), 1)[0]); });
    if (innerWidth / innerHeight < .95) { const c = out[2]; out.splice(2, 1, c.slice(0, c.length >> 1), c.slice(c.length >> 1)); }
    return { rows: out, total };
  }

  // ---------- where things lie ----------
  function place() {
    // wide: three whole strips and the name; upright: a fourth strip under them
    const up = a < .95, h1 = up ? .124 : .172, h2 = up ? .256 : .356;
    const y = up ? [.092, .227, .725, .860] : [.082, .267, .794, 1.02];
    const low = Math.max(0, 64 / vh - y[0]); if (low) y.forEach((v, i) => { y[i] = v + low; });   // low screens: the header keeps its bare strip of table
    const drift = [.0085, 0, .0105, -.007], run = [1.35, 0, 1.75, -1.2];   // per second by itself · over the whole slide
    rows.forEach((r, i) => {
      r.kind = i === LAND ? 1 : 0; r.y = y[i]; r.h = r.kind ? h2 : h1; r.mm = r.h / (r.kind ? 63 : 35); r.ph = r.mm * (r.kind ? 55 : 24); r.v = drift[i]; r.run = run[i];
      const gap = r.mm * (r.kind ? 3 : 2); let x = gap / 2; r.items.forEach(q => { q.x = x; q.w = r.ph * clamp(q.ph.w / q.ph.h, .4, 3.6); x += q.w + gap; }); r.L = x; r.gap = gap;
      r.hole = r.L / Math.max(1, Math.round(r.L / (4.75 * r.mm))); r.base = r.off0 * r.L; r.dr = r.dr || 0;
    });
    // the large strip opens on HERO and has the first album's cover in the middle when the slide is over
    const R = rows[LAND], mid = q => q.x + q.w / 2; R.hero = R.items.find(i => i.ph.id === HERO) || R.items[0]; R.base = (up ? 0 : -.30) - mid(R.hero);
    const lead = R.items.find(i => i.lead) || R.items[0]; let far = mod(mid(lead) + R.base, R.L); if (far < .5) far += R.L; R.run = -far;
    rows.forEach(r => { r.off = r.base + r.dr; });
    band.style.top = band.style.left = 0; const top = rows[1].y + rows[1].h, bot = rows[2].y;
    band.style.width = `${vw}px`; band.style.height = `${(bot - top) * vh}px`; band.dataset.y = top; band.parentNode.classList.toggle('up', up);
    fillData(); dirty.D = 1;
  }
  const data = new Float32Array(BINS * 4 * 4);
  function fillData() {
    rows.forEach((r, i) => { let j = 0; for (let b = 0; b < BINS; b++) { const u = (b + .5) / BINS * r.L; while (j < r.items.length - 1 && u > r.items[j].x + r.items[j].w + r.gap / 2) j++; const q = r.items[j], o = (i * BINS + b) * 4; data[o] = q.x; data[o + 1] = q.w; data[o + 2] = q.id; data[o + 3] = q.dev || 0; } });
  }
  const centre = (r, q, near = 0) => { const c = q.x + q.w / 2 + r.off; return c - Math.round((c - near) / r.L) * r.L; };

  // ---------- camera: a plane seen from in front, H maps the table to the screen (both in screen heights, screen from its middle) ----------
  function matrix(c) {
    const [sx, cx, sy, cy] = [Math.sin(c.rx), Math.cos(c.rx), Math.sin(c.ry), Math.cos(c.ry)], z = c.z;
    const X = [cy * z, 0], Y = [sy * sx * z, cx * z], Q = [sy * cx * z / ZD, -sx * z / ZD];
    const t = v => -(v[0] * c.x + v[1] * c.y);
    return [X[0], X[1], t(X), Y[0], Y[1], t(Y), Q[0], Q[1], 1 + t(Q)];
  }
  function invert(m) {
    const [A, B, C, D, E, F, G, I, J] = m, x = E * J - F * I, y = F * G - D * J, z = D * I - E * G, d = 1 / (A * x + B * y + C * z);
    return [x * d, (C * I - B * J) * d, (B * F - C * E) * d, y * d, (A * J - C * G) * d, (C * D - A * F) * d, z * d, (B * G - A * I) * d, (A * E - B * D) * d];
  }
  const apply = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
  function between(A, B, k) {   // zoom evenly to the eye, and let the middle follow so nothing swings sideways
    if (k <= 0) return A; if (k >= 1) return B;
    const z = Math.exp(mix(Math.log(A.z), Math.log(B.z), k)), d = 1 / B.z - 1 / A.z, w = Math.abs(d) < 1e-3 ? k : (1 / z - 1 / A.z) / d;
    return { x: mix(A.x, B.x, w), y: mix(A.y, B.y, w), z, rx: mix(A.rx, B.rx, k), ry: mix(A.ry, B.ry, k) };
  }

  // ---------- pictures ----------
  const load = (src, alt) => new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im)); im.onerror = () => { if (alt && alt !== src) load(alt).then(res, rej); else rej(new Error(src)); }; im.src = src; });
  function pump() {
    // what is on the screen comes at once; the rest waits its turn, slowly while the camera is moving
    while (active < (got < need ? 8 : started < 0 || clock - started < OPEN[0] + OPEN[1] ? 2 : 4) && jobs.length) {
      const j = jobs.shift(), mine = gl; active++;
      load(j.src, j.alt).then(im => shrink(im, j.w, j.h)).then(b => { if (gl === mine && gl && !lost) j.done(b); if (b.close) b.close(); }, () => { if (gl === mine) j.fail && j.fail(); }).then(() => { active--; pump(); });
    }
  }
  function shrink(im, w, h) {
    if (window.createImageBitmap) return createImageBitmap(im, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }).catch(() => byHand(im, w, h));
    return byHand(im, w, h);
  }
  function byHand(im, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); return c; }
  function put(q, b) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, q.row.kind ? tex.B : tex.S);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, q.layer, b.width, b.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); dirty[q.row.kind ? 'B' : 'S'] = 1; q.up = true;
  }
  function fetchAll() {
    const seen = q => { const c = centre(q.row, q); return Math.abs(c) - q.w / 2 < a / 2 + .1; };
    const order = [...rows[LAND].items, ...rows.filter(r => !r.kind).flatMap(r => r.items)];
    const now = order.filter(seen), later = order.filter(q => !now.includes(q));
    now.sort((x, y) => (y === rows[1].hero) - (x === rows[1].hero)); firstSet = new Set(now); need = now.length; got = 0;
    jobs = [...now, ...later].map(q => {
      const [w, h] = q.row.kind ? big : SMALL, c = q.ph, big1 = q.row.kind, copy = COPY.has(c.id) ? `data/table/${c.id}.avif` : '';
      const ok = () => { if (firstSet.has(q)) got++; };
      return { src: copy || (big1 ? c.mid : c.thumb) || c.src, alt: c.thumb || c.src, w, h, done: b => { put(q, b); ok(); }, fail: ok };
    });
    // the opening photograph fills the screen: it gets the full display copy
    const he = rows[1].hero.ph, mine = gl; load(he.mid || he.src, he.src).then(im => { if (gl === mine && !hotFor) { setHot(rows[1].hero, im); hotK = 1; } }, () => {}).then(() => { heroOK = true; });
    pump();
  }
  function setHot(q, im) {
    const m = Math.min(1, 2560 / Math.max(im.naturalWidth, im.naturalHeight)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.hot);
    const src = m < 1 ? byHand(im, Math.round(im.naturalWidth * m), Math.round(im.naturalHeight * m)) : im;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); hot = q; hotK = 0;
  }
  function wantHot(q) {
    if (!q || hotFor === q || hot === q) { if (q && hot === q) hotFor = q; return; }
    hotFor = q; const mine = gl; load(q.ph.mid || q.ph.src, q.ph.src).then(im => { if (gl === mine && hotFor === q) setHot(q, im); }, () => {});
  }

  function inkAtlas() {
    const c = document.createElement('canvas'), n = all.length * 2, lh = Math.min(32, Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE) / n)); c.width = lh * 32; c.height = n * lh; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = `${lh * .74}px "DM Mono", ui-monospace, Menlo, monospace`; g.textBaseline = 'middle';
    all.forEach((q, i) => { const pl = api.placeOf(q.al), en = String(pl.lat || q.al.title || '').toUpperCase(), no = i % 36 + 1;
      g.fillText(`${no}   ▸ ${no}A`, 0, (i * 2 + .54) * lh); g.fillText(en, 0, (i * 2 + 1.54) * lh); if (q.w0 > 1.2) { g.textAlign = 'left'; g.fillText('DWT 400', lh * (q.row.kind ? 15 : 13), (i * 2 + .54) * lh); } });
    return c;
  }

  // ---------- set up ----------
  let SMALL = [512, 344];
  function html(A, list) {
    api = A; const c = choose(list); if (!c) return ''; html.c = c; const { esc, content, ui, pool } = api, site = content.site || {}, n = c.rows.reduce((s, r) => s + r.length, 0), all1 = pool.reduce((s, q) => s + api.countOf(q), 0);
    const title = String(site.title || site.author || 'Photography').trim(), cut = title.lastIndexOf(' ');
    return `<div class="lt"><canvas class="lt-cv" aria-hidden="true"></canvas>
      <div class="lt-band"><h1 class="lt-name"><span>${esc(cut > 0 ? title.slice(0, cut) : title)}</span>${cut > 0 ? ` <span>${esc(title.slice(cut + 1))}</span>` : ''}</h1>
        <div class="lt-side"><div class="lt-say"><div class="lt-who"><span>${api.lang() === 'zh' ? `${pool.length} 个地方，${all1} 张照片中的 ${n} 张` : `${n} of ${all1} frames, ${pool.length} places`}</span></div><div class="lt-cap" aria-hidden="true"></div></div>
        <div class="lt-ways"><button type="button" data-albums><b>${ui('Albums')}</b><i aria-hidden="true">↓</i></button><button type="button" data-me><b>${ui('About')}</b></button></div></div></div>
      <div class="lt-view" inert><button type="button" class="lt-x" aria-label="${ui('Back to the table')}"><i></i></button><button type="button" class="lt-pv" data-d="-1" aria-label="${ui('Previous photograph')}">←</button><button type="button" class="lt-pv nx" data-d="1" aria-label="${ui('Next photograph')}">→</button>
        <div class="lt-txt" aria-live="polite"></div></div></div>`;
  }
  function setup(root, A, opt) {
    api = A; el = root.querySelector('.lt'); if (!el || !html.c) return false; cv = el.querySelector('.lt-cv'); band = el.querySelector('.lt-band'); view = el.querySelector('.lt-view');
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return false; lost = false;
    const mine = cv; cv.addEventListener('webglcontextlost', () => { if (cv === mine) lost = true; });
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('light table', gl.getShaderInfoLog(o)); return o; };
    P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS.replace('float lamps(', layers + 'float lamps('))); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return false; }
    U = {}; for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(P, i).name; U[n.replace('[0]', '')] = gl.getUniformLocation(P, n); }
    rows = html.c.rows.map((items, i) => ({ items: items.map(q => ({ ...q })), off0: [-.12, 0, -.31, -.2][i] })); all = []; const n = [0, 0];
    rows.forEach((r, i) => { const k = i === LAND ? 1 : 0; r.items.forEach((q, j) => { q.lead = !!k && q.ph.id === opt.lead; q.id = all.length; q.row = r; q.j = j; q.layer = n[k]++; q.w0 = q.ph.w / q.ph.h; all.push(q); }); r.first = r.items.length ? r.items[0].id - r.items[0].layer : 0; });
    scale = 1; started = opt.quiet ? -1e3 : -1; clock = 0; turn = opt.quiet ? 1 : 0; p = opt.p || 0; pv = 0; focus = null; fk = fv = 0; hot = hotFor = null; hotK = 0; loupe.r = 0; loupe.on = null; heroOK = false; skip = false; shown = null; jobs = [];
    size(); const d = Math.min(2, devicePixelRatio || 1), ph = rows[1].ph * vh * d, bh = clamp(Math.ceil(ph / 32) * 32, 320, small() ? 512 : 864); big = [bh * 2, bh];
    const arr = (w, h, k) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h, Math.max(1, k)); par(gl.TEXTURE_2D_ARRAY); return t; };
    const an = gl.getExtension('EXT_texture_filter_anisotropic'), par = k => { gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(k, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(k, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(k, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
    const flat = src => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); par(gl.TEXTURE_2D); return t; };
    tex = { S: arr(...SMALL, n[0]), B: arr(...big, n[1]), ink: flat(inkAtlas()), hot: flat(), D: gl.createTexture() };
    gl.bindTexture(gl.TEXTURE_2D, tex.D); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, BINS, 4); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    fetchAll(); listen(opt); return true;
  }
  function size() {
    vw = innerWidth; vh = el.offsetHeight || innerHeight; a = vw / vh; const d = Math.min(2, devicePixelRatio || 1), q = Math.min(1, Math.sqrt((small() ? 2.6e6 : 5.2e6) / (vw * vh * d * d))) * scale;
    W = cv.width = Math.round(vw * d * q); H = cv.height = Math.round(vh * d * q); place();
  }
  function dispose() { if (gl) { const x = gl.getExtension('WEBGL_lose_context'); gl = null; jobs = []; if (x && !lost) x.loseContext(); } el = null; document.body.classList.remove('lt-lit', 'lt-close'); }

  // ---------- hand ----------
  function under(X, Y) {   // the photograph at a point of the screen
    if (!M) return null; const [x, y] = apply(invert(M), (X - vw / 2) / vh, Y / vh - .5);
    for (const r of rows) if (y > r.y && y < r.y + r.h) { const u = mod(x - r.off, r.L); for (const q of r.items) if (u >= q.x && u <= q.x + q.w) return Math.abs(y - r.y - r.h / 2) < r.ph / 2 ? q : null; }
    return null;
  }
  function near(X, Y) {   // the same for the loupe: the whole strip counts, edges, perforations and the bars between frames too; so does the sliver of table between two strips
    if (!M) return null; const [x, y] = apply(invert(M), (X - vw / 2) / vh, Y / vh - .5), far = r => Math.max(r.y - y, y - r.y - r.h, 0);
    const r = rows.reduce((b, c) => far(c) < far(b) ? c : b); if (far(r) > .01) return null;
    const u = mod(x - r.off, r.L); return r.items.find(q => u < q.x + q.w + r.gap / 2) || r.items[r.items.length - 1];
  }
  const settled = () => (started >= 0 && clock - started > OPEN[0] + OPEN[1] * .8 || started < -1) && p < HALF - .06;
  function listen(opt) {
    listening = opt; const here = e => [e.clientX, e.clientY - el.getBoundingClientRect().top];
    cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mouse = true; [px, py] = here(e); });
    cv.addEventListener('pointerleave', () => { px = py = -1; });
    cv.addEventListener('click', e => { if (!settled()) { skip = true; return; } const q = (focus ? under : near)(...here(e)); if (focus) { if (q && q !== focus && q.row === focus.row) show(q); else if (!q) close(); return; } if (q) show(q); });
    band.addEventListener('click', e => { if (e.target.closest('[data-albums]')) opt.albums(); else if (e.target.closest('[data-me]')) opt.about(); });
    band.addEventListener('pointermove', () => { px = py = -1; });
    view.addEventListener('click', e => { const b = e.target.closest('button,a'); if (!b) return; if (b.matches('.lt-x')) close(); else if (b.dataset.d) walk(+b.dataset.d); else if (b.matches('[data-open]') && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) { e.preventDefault(); e.stopPropagation(); opt.open(b.dataset.open); } });
    let tx = 0, ty = 0; el.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => { if (!focus) return; const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) walk(dx < 0 ? 1 : -1); else if (Math.abs(dy) > 70) close(); }, { passive: true });
  }
  function words(q) {
    const { esc, placeOf } = api, pl = placeOf(q.al), t = String(q.ph.caption || '').split('\n').map(s => s.trim()).filter(Boolean);
    return { big: esc(pl.big), cjk: api.isCJK(pl.big), cap: t.slice(0, 2).map(q => `<span${api.isCJK(q) ? ' class="cjk"' : ''}>${esc(q)}</span>`) };   // the leading language comes first
  }
  function show(q) {
    if (!focus) seenAt = -1; focus = q; wantHot(q); el.classList.add('close'); document.body.classList.add('lt-close'); view.inert = false; const w = words(q), box = view.querySelector('.lt-txt');
    box.innerHTML = `<div class="lt-t"><b class="${w.cjk ? 'cjk' : ''}">${w.big}</b>${w.cap.join('')}</div><a class="lt-open" data-open="${api.esc(q.al.slug)}" href="/photo/${api.esc(q.al.slug)}">${api.ui('Open album')} <i aria-hidden="true">↗</i></a>`;
  }
  function walk(d) { if (!focus) return; const r = focus.row, n = r.items.length; show(r.items[mod(focus.j + d, n)]); const nx = r.items[mod(focus.j + d, n)]; new Image().src = nx.ph.mid || nx.ph.src; }
  function close() { if (!focus) return false; focus = null; el.classList.remove('close'); document.body.classList.remove('lt-close'); view.inert = true; return true; }
  function key(e) {
    if (!focus) return false; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) walk(d); else if (e.key === 'Escape' || e.key === 'ArrowUp' || e.key === 'ArrowDown') close(); else if (e.key === 'Enter') { if (e.target.closest && e.target.closest('button,a')) return false; listening.open(focus.al.slug); } else return false;
    e.preventDefault(); return true;
  }

  // ---------- one frame ----------
  const OPEN = [1.0, 3.1], DEV = [2.7, 1.84];   // seconds: the photograph alone, then the way back · when the negatives start to turn, how long until all are positives
  function tick(dt, S) {   // S: goal (0 … 1 of the passage), moving, wall [x, y, height] of the projector's picture on the screen
    if (!gl || lost || !el) return { p, over: 1 };
    clock += dt; const still = api.reduceMotion, w = grip += ((S.moving ? 7.5 : 3.6) - grip) * Math.min(1, dt * 7);
    if (still) { p = S.goal; pv = 0; } else { for (let i = 0; i < 3; i++) { const h = dt / 3; pv += (w * w * (S.goal - p) - 2 * w * pv) * h; p += pv * h; } if (Math.abs(S.goal - p) < 4e-4 && Math.abs(pv) < 2e-3) { p = S.goal; pv = 0; } }
    p = clamp(p); if (focus) { if (seenAt < 0) seenAt = S.goal; if (Math.abs(S.goal - seenAt) > .05) close(); }
    const over = still ? clamp((p - .6) / .3) : ease((p - .87) / .13); cv.style.opacity = 1 - over; el.style.visibility = p >= 1 ? 'hidden' : '';
    if (p >= 1) { document.body.classList.remove('lt-lit'); return { p, over }; }

    // which way to look
    if (skip && started >= 0 && clock - started < OPEN[0] + .1) started = clock - OPEN[0] - .1; if (S.goal > .02 && clock - started < OPEN[0]) skip = true;
    const t0 = started === -1 ? 0 : clock - started, back = still || started < -1 ? 1 : ease((t0 - OPEN[0]) / OPEN[1]);
    fv += (38 * ((focus ? 1 : 0) - fk) - 12.4 * fv) * dt; fk = still ? (focus ? 1 : 0) : clamp(fk + fv * dt, 0, 1); if (!focus && fk < .001) fk = 0;
    if (still || started < -1) turn = 1; else if (turn < 1 && (t0 > DEV[0] || skip)) turn = Math.min(1, turn + dt / DEV[1] * (skip || S.goal > .02 ? 2.4 : 1));
    const calm = (1 - .92 * clamp(fk * 3)) * back;
    const k0 = clamp(p / .72), slide = 1 - Math.pow(1 - k0, 1.5), land = ease((p - .56) / .38), rowL = rows[LAND], first = rowL.items.find(q => q.lead) || rowL.items[0];
    rows.forEach((r, i) => {
      if (r.slow === undefined) r.slow = 1; r.slow += ((loupe.on && loupe.on.row === r ? .12 : 1) - r.slow) * Math.min(1, dt * 5);
      if (i === LAND) { r.sway = (r.sway || 0) + (still ? 0 : dt * calm * r.slow); r.dr = -.16 * Math.sin(r.sway * .085); r.off = r.base + r.dr * (1 - slide) + r.run * slide; }   // it only sways, so the way to the first album stays the same
      else { if (!still) r.dr = mod(r.dr + r.v * r.slow * calm * (1 - land) * dt, r.L); r.off = r.base + r.dr + r.run * slide; }
    });
    mx += (((px >= 0 ? px / vw : .5) - .5) - mx) * Math.min(1, dt * 2.4); my += (((py >= 0 ? py / vh : .5) - .5) - my) * Math.min(1, dt * 2.4);
    const m = still ? 0 : 1 - fk;
    let cam = { x: mx * .03 * m, y: .5 + my * .02 * m, z: 1, rx: -my * .035 * m, ry: mx * .045 * m };
    const hero = rows[1].hero;
    if (back < 1) { const c = centre(rows[1], hero, rows[1].hx || 0); rows[1].hx = c; cam = between({ x: c, y: rows[1].y + rows[1].h / 2, z: Math.max(1 / rows[1].ph, a / hero.w) * mix(1.045, 1, ease(t0 / OPEN[0])), rx: 0, ry: 0 }, cam, back); }
    if (land > 0 && S.wall && !still) { const z = S.wall[2] / rowL.ph, c = centre(rowL, first, cam.x); cam = between(cam, { x: c - S.wall[0] / z, y: rowL.y + rowL.h / 2 - S.wall[1] / z, z, rx: 0, ry: 0 }, land); }
    if (fk > 0) {
      const q = focus || fcam.q, r = q.row, up = a < .95, z = Math.min((up ? .66 : .78) / r.ph, a * (up ? .94 : .80) / q.w), c = centre(r, q, fcam ? fcam.x : cam.x), to = { x: c, y: r.y + r.h / 2 + .028 / z, z };
      if (!fcam || fk < .02) fcam = { ...to }; const k = still ? 1 : Math.min(1, dt * 7); fcam.x += (to.x - fcam.x) * k; fcam.y += (to.y - fcam.y) * k; fcam.z *= Math.pow(to.z / fcam.z, k); fcam.q = q;
      cam = between(cam, { x: fcam.x, y: fcam.y, z: fcam.z, rx: 0, ry: 0 }, fk);
    } else fcam = null;
    M = matrix(cam);

    // the lamps under the table: on at the start, out one after another at the end, the last frame stays lit
    const by = rows[1].y + rows[1].h, bandY = (by + rows[2].y) / 2, lampsAt = [...rows.map(r => r.y + r.h / 2), bandY], outAt = [.62, .77, .67, .64];
    const tubes = lampsAt.map((_, i) => { const off = i === rows.length ? .70 : outAt[i]; if (still) return 1; const q = (p - off) / .045; return q <= 0 ? 1 : q >= 1 ? 0 : clamp(1 - q + .55 * Math.sin(q * 19) * (1 - q) * q * 2); }), bandLit = tubes[rows.length];
    const pad = (l, n, v) => { while (l.length < n) l.push(...v); return l; };
    // the loupe
    const can = mouse && settled() && !focus && fk < .05 && px >= 0 && p < .5, q = can ? near(px, py) : null, at = [(px - vw / 2) / vh, py / vh - .5];
    if (q !== loupe.on) { loupe.on = q; loupe.since = clock; } if (q && clock - loupe.since > .09) wantHot(q);
    const R = q ? clamp(128 / vh, .10, .17) : 0; if (q && loupe.r < .01) { loupe.x = at[0]; loupe.y = at[1]; }
    if (px >= 0) { const k = Math.min(1, dt * 16); loupe.x += (at[0] - loupe.x) * k; loupe.y += (at[1] - loupe.y) * k; } loupe.r += (R - loupe.r) * Math.min(1, dt * (q ? 9 : 13)); if (loupe.r < .002) loupe.r = 0;
    cv.style.cursor = q ? 'none' : focus ? (under(px, py) ? 'default' : 'zoom-out') : '';
    if (q !== shown && (q || clock - loupe.since > .25)) { shown = q; const c = band.querySelector('.lt-cap'); band.classList.toggle('told', !!q); if (q) { const t = words(q); c.innerHTML = `<b class="${t.cjk ? 'cjk' : ''}">${t.big}</b>${t.cap[0] || `<span>${api.ui('Click to look closer')}</span>`}`; } }

    // type on the table
    const on = cam.z < 1.9 && p < .86 && fk < .5; band.style.visibility = on ? '' : 'hidden';
    if (on) { const s = vh, y0 = +band.dataset.y, k = 1 / s, T = [M[0] * k, M[1] * k, M[0] * (-a / 2) + M[1] * y0 + M[2], M[3] * k, M[4] * k, M[3] * (-a / 2) + M[4] * y0 + M[5], M[6] * k, M[7] * k, M[6] * (-a / 2) + M[7] * y0 + M[8]];
      const X = [0, 1, 2].map(i => T[i] * s + T[6 + i] * vw / 2), Y = [3, 4, 5].map(i => T[i] * s + T[3 + i] * vh / 2);
      band.style.transform = `matrix3d(${[X[0], Y[0], 0, T[6], X[1], Y[1], 0, T[7], 0, 0, 1, 0, X[2], Y[2], 0, T[8]].map(v => v.toFixed(8)).join()})`;
      band.style.opacity = clamp((1.7 - cam.z) / .5) * bandLit; }
    // the site's header is dark ink on the bare table, light ink on film
    const yn = apply(invert(M), 0, 42 / vh - .5)[1], film = rows.some(r => yn > r.y - .012 && yn < r.y + r.h + .012); document.body.classList.toggle('lt-lit', cam.z < 1.35 && !film && tubes[0] > .5);

    // developing: a frame shows its photograph once it is there
    let moved = false; if ((dirty.B && clock - lastDirtyB > .2) || dirty.S) { for (const k of ['S', 'B']) if (dirty[k]) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex[k]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); dirty[k] = 0; } lastDirtyB = clock; all.forEach(i => { if (i.up) i.ready = true; }); }
    for (const i of all) if (i.ready && (i.dev || 0) < 1) { i.dev = started === -1 || still ? 1 : Math.min(1, (i.dev || 0) + dt / .8); moved = true; }
    if (moved) { fillData(); dirty.D = 1; }
    gl.activeTexture(gl.TEXTURE0); if (dirty.D) { gl.bindTexture(gl.TEXTURE_2D, tex.D); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 4, gl.RGBA, gl.FLOAT, data); dirty.D = 0; }
    if (hot) hotK = Math.min(1, hotK + dt / .25);
    gl.viewport(0, 0, W, H); gl.useProgram(P); gl.uniform2f(U.uRes, W, H); gl.uniformMatrix3fv(U.uInv, true, invert(M));
    gl.uniform4fv(U.uRow, pad(rows.flatMap(r => [r.y, r.h, r.kind, mod(r.off, r.L)]), 16, [50, .1, 0, 0])); gl.uniform4fv(U.uRowB, pad(rows.flatMap(r => [r.L, r.hole, r.ph, r.mm * (r.kind ? 2.7 : 1.55)]), 16, [1, 1, 1, 1])); gl.uniform1fv(U.uFirst, pad(rows.map(r => r.first), 4, [0]));
    gl.uniform1fv(U.uTube, pad(tubes, 5, [0])); gl.uniform1fv(U.uTubeY, pad(lampsAt, 5, [50])); gl.uniform1f(U.uKeep, clamp((p - .55) / .05) * mix(1, .955, ease((p - .6) / .27)));   // ends at the brightness of the picture on the wall
    gl.uniform1i(U.uKeepId, first.id); gl.uniform1f(U.uSheen, .3 + cam.y + mx * 1.6);
    { const h = rows[LAND].hero; gl.uniform3f(U.uWave, centre(rows[LAND], h, rows[LAND].hx || 0), rows[LAND].y + rows[LAND].h / 2, turn >= 1 ? 99 : mix(-.05, a / 2 + .95, turn * turn * (1.6 - .6 * turn))); }
    gl.uniform1i(U.uHotId, hot ? hot.id : -1); gl.uniform1f(U.uHotK, ease(hotK)); gl.uniform4f(U.uLoupe, loupe.x, loupe.y, loupe.r, mix(1, 2.1, clamp(loupe.r / .1))); gl.uniform1f(U.uInkRows, all.length * 2);
    [[tex.D, 'tD'], [tex.ink, 'tInk'], [tex.hot, 'tHot'], [tex.S, 'tS', 1], [tex.B, 'tB', 1]].forEach(([t, n, k], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(U[n], i); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return { p, over, calm: back >= 1 && !jobs.length };
  }

  return { HALF, supported, html, setup, tick, dispose, size: k => { scale = k || 1; if (el && gl) size(); }, jump: k => { p = k; pv = 0; close(); if (el) { el.style.visibility = k >= 1 ? 'hidden' : ''; cv.style.opacity = k >= 1 ? 0 : 1; } document.body.classList.remove('lt-lit'); }, start: () => { if (started === -1) started = clock; }, key, close, busy: () => !!focus,
    progress: () => need ? (got + (heroOK ? 1 : 0)) / (need + 1) : 0, lost: () => lost,
    state: () => ({ p, fk, turn, clock, started, got, need, focus: focus && focus.ph.id, loupe: { ...loupe, on: loupe.on && loupe.on.ph.id }, W, H, big, n: all.length, dev: all.filter(q => q.dev >= 1).length }) };
})();
