/* ============================================================
   Photography site — front-end (no build step, no dependencies)
   Reads data/content.json and renders:
     /photo        home  = pinned top page + one full-screen panel per project
     /photo/<slug> project gallery (was #/p/<slug>; old links are rewritten on load), ending in the "keep scrolling" charge
   Sections: utils · data · templates · router · scroll loop (parallax, HUD,
             charge) · next-project hand-off · liquid glass refraction · boot
   ============================================================ */
(() => {
  'use strict';

  // ---------- utils ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const text = s => esc(s).replace(/\n/g, '<br>');
  const pad2 = n => String(n).padStart(2, '0');
  // wrap each word (or each CJK character) in a span so it can light up as the reader scrolls
  const CJK = '\\u2e80-\\u9fff\\uff00-\\uffef';
  const WORD = new RegExp(`\\s+|[${CJK}]|[^\\s${CJK}]+`, 'g');
  const words = s => (esc(s).match(WORD) || []).map(w => /^\s+$/.test(w) ? (w.includes('\n') ? '<br>' : ' ') : `<span class="w">${w}</span>`).join('');
  const plural = n => `${n} photograph${n === 1 ? '' : 's'}`;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const safeUrl = u => { u = String(u || '').trim(); return /^(https?:|mailto:|#|\/|\.)/i.test(u) ? u : (u ? 'https://' + u.replace(/^[a-z]+:/i, '') : ''); };
  const ARROW = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';

  const view = $('#view'), hud = $('#hud'), hudCount = $('#hud-count'), hudCap = $('#hud-cap');
  const where = $('#where'), menu = $('#menu'), menuBtn = $('#menu-btn'), langBtn = $('#lang-btn');

  // ---------- data ----------
  let content = { site: {}, hero: {}, projects: [] };
  let projects = [];
  // a project's "photos" are modules: image (default), stack (time layers), video (uploaded file), youtube
  const kindOf = ph => (ph && ph.type) || 'image';
  const visual = ph => ph && (kindOf(ph) === 'image' || kindOf(ph) === 'stack') && ph.src;
  // photos / videos / stacks count as pictures; subtitle blocks ("text") do not
  const countOf = p => (p.photos || []).reduce((n, x) => n + (kindOf(x) === 'text' ? 0 : kindOf(x) === 'stack' ? Math.max(1, (x.layers || []).length) : 1), 0);
  const coverOf = p => p && ((p.photos || []).find(x => x.id === p.cover && visual(x)) || (p.photos || []).find(visual)) || null;
  const isPortrait = ph => ph.w && ph.h && ph.h > ph.w * 1.05;
  const pos = ph => { const f = (ph && ph.focus) || [50, 50]; return `object-position:${+f[0] || 50}% ${+f[1] || 50}%`; };
  const isCJK = s => /[\u2e80-\u9fff]/.test(s || '');
  const capLines = c => String(c || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  // ---------- language (Dec 29 2026) ----------
  // The site is bilingual; what changes is which language leads. A visitor whose system speaks Chinese gets the Chinese
  // name large and the English small, everyone else the other way round. The small 中 / EN switch in the nav overrules it
  // and is remembered. turnLines() puts every two-line text of the albums ("中文\nEnglish") in that order, once, so the
  // templates simply set the first line as the main one.
  const LANG_KEY = 'photo-lang';
  const systemLang = () => /^zh\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'zh' : 'en';
  let lang = (() => { try { const v = localStorage.getItem(LANG_KEY); if (v === 'zh' || v === 'en') return v; } catch (e) { /* private window */ } return systemLang(); })();
  const UI = { 'Keep scrolling for the sun': '向下滚动，等太阳出来', 'Keep scrolling for the next album': '继续向下滚动，进入下一集', 'Keep scrolling to return home': '继续向下滚动，回到首页', Album: '相册', Albums: '相册', 'Enter album': '进入相册', 'Open album': '打开相册', Index: '首页', 'The beginning': '回到开头', About: '关于作者', 'The photographer': '摄影师', 'About the photographer': '作者介绍', Afterword: '后记', 'Back to the top': '回到顶部', Frames: '张照片', Places: '个地方', Photographer: '摄影师', 'Notes on Passing Light': '流光记', Contents: '目录', 'Where and when': '时与地', 'See it in its place album': '在原来的地方相册里看这张', 'By theme': '流光记', 'By place': '按地方', 'The same photographs, one journey at a time.': '同样的照片，一次旅行一集。',
    'End of reel': '片尾', Rewind: '倒回片头', 'Rewind the film': '倒回片头', 'Swipe up': '向上滑动', 'Scroll to run the film': '滚动放映', 'Projector sound': '放映机的声音', 'Back to the table': '回到灯箱', 'Previous photograph': '上一张', 'Next photograph': '下一张', 'Click to look closer': '点击细看' };
  const ui = t => lang === 'zh' ? UI[t] || t : t;
  const frames = n => lang === 'zh' ? `${n} 张照片` : `${pad2(n)} frames`;
  const inOrder = c => { const L = capLines(c); if (L.length < 2) return L; const zh = L.filter(isCJK), en = L.filter(x => !isCJK(x)); return lang === 'zh' ? [...zh, ...en] : [...en, ...zh]; };
  const raw = new WeakMap();   // the texts as they were written
  function turnLines() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const keep = (o, keys) => { let r = raw.get(o); if (!r) { r = {}; keys.forEach(k => { r[k] = o[k]; }); raw.set(o, r); } return r; };
    for (const p of projects) {
      p.description = inOrder(keep(p, ['description']).description).join('\n');
      for (const x of p.photos) {
        const r = keep(x, ['caption', 'note', 'title', 'kicker']);
        if (r.caption) x.caption = inOrder(r.caption).join('\n');
        if (r.note) x.note = inOrder(r.note).join('\n');
        // chapter titles: 云下 / Beneath the Clouds change places, too (French ones on the Paris page stay)
        const turn = lang === 'en' && r.kicker && isCJK(r.title) && !isCJK(r.kicker);
        if (r.title || r.kicker) { x.title = turn ? r.kicker : r.title; x.kicker = turn ? r.title : r.kicker; x.zhTitle = isCJK(r.title) ? r.title : ''; }
      }
    }
  }
  function setLang(l) {
    if (l === lang) return; lang = l;
    try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* private window: for this visit only */ }
    // the same spot on the page again: the album in the projector's gate, or the same share of the way down
    const held = route.type === 'home' && window.HomeLanding && HomeLanding.hold && HomeLanding.hold();
    const k = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    turnLines(); buildNav();
    render(held ? undefined : () => k * (document.documentElement.scrollHeight - innerHeight));
  }

  // Captions: the first line leads, the other language follows, smaller.
  function capRich(c) {
    const L = capLines(c); if (!L.length) return '';
    const zh = L.filter(isCJK).join(' '), en = L.filter(x => !isCJK(x)).join(' '), e = en ? `<em class="cr-en">${esc(en)}</em>` : '', z = zh ? `<span class="cr-zh">${esc(zh)}</span>` : '';
    return lang === 'zh' && zh ? `<span class="cr zh1">${z}${e}</span>` : `<span class="cr">${e}${z}</span>`;
  }
  // an album's names. big / en = the leading and the second name (whatever the languages); zh / lat = by language;
  // where = what the English line adds (Kyoto, Hangzhou …). "nameZh" / "nameEn" overrule what is worked out from the title lines.
  const placeOf = p => {
    const segs = t => String(t || '').split('·').map(x => x.trim()).filter(Boolean), pe = segs(p.placeEn), title = String(p.title || '').trim(), place = String(p.place || '').trim();
    const zh = String(p.nameZh || '').trim() || [place, title, ...pe, ...segs(p.subtitle)].find(isCJK) || '';
    const latin = pe.filter(x => !isCJK(x)), own = String(p.nameEn || '').trim() || (isCJK(title) ? '' : title), lat = own || latin[0] || (isCJK(place) ? '' : place) || '';
    const more = pe.filter(x => isCJK(x) && x !== zh);
    const big = (lang === 'zh' ? zh || lat : lat || zh) || title, en = lang === 'zh' ? (big === lat ? '' : lat) : (big === zh ? '' : [zh, ...more].filter(Boolean).join(' · '));
    return { big, en, zh, lat: lat || title, where: latin.filter(x => x !== lat).join(' · '), coords: String(p.coords || '').trim() };
  };

  // what to show when a picture fails to load: full-size file, then the thumbnail, each once
  const FALL = `const d=this.dataset,n=d.full&&!d.f1?(d.f1=1,d.full):d.small&&!d.f2?(d.f2=1,d.small):'';if(n)this.src=n`;
  function img(ph, cls = '', eager = false) {
    if (!ph || !ph.src) return '';
    // the page shows the 2400px display copy (mid); the full-size original is only loaded in zoom mode
    return `<img class="${cls}" src="${esc(ph.mid || ph.src)}"${ph.mid ? ` data-full="${esc(ph.src)}"` : ''} alt="${esc(ph.caption || '')}" style="${pos(ph)}" ` +
      `${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" ` +
      // no display copy → the full-size file; a browser that can't show AVIF (Safari before 16.4) → the small JPEG
      `data-small="${esc(ph.thumb || '')}" onload="this.classList.add('loaded')" onerror="${FALL};this.classList.add('loaded')">`;
  }

  // ---------- templates ----------
  // The title plate laid over a full-bleed photo (album covers, home panels, the opened threshold):
  // a mono line along the top (album number, coordinates); bottom-left a big title — Chinese in heavy Song
  // in one plain colour, Latin in italic serif; beside it the English name, the cover photo's caption and a
  // mono line with the frame count; an outlined button bottom-right.
  function plate(p, o) {
    const pl = placeOf(p), cov = coverOf(p), group = projects.filter(q => !q.set === !p.set), H = o.h || 'h2';
    return `
      <div class="plate-top reveal"><span>${p.set ? esc(QZ.vol(p.theme, lang)) : `${ui('Album')} ${pad2(group.indexOf(p) + 1)} / ${pad2(group.length)}`}</span>${pl.coords ? `<span>${esc(pl.coords)}</span>` : ''}</div>
      <div class="plate">
        <${H} class="plate-big${isCJK(pl.big) ? ' cjk' : ''} t-${/^[a-z]+$/.test(p.theme || '') ? p.theme : 'plain'} reveal" style="--d:1">${esc(pl.big)}</${H}>
        <div class="plate-side">
          ${pl.en ? `<div class="plate-en${isCJK(pl.en) ? ' cjk' : ''} reveal" style="--d:2">${esc(pl.en)}</div>` : ''}
          ${cov && cov.caption ? `<div class="plate-cap reveal" style="--d:3">${capRich(cov.caption)}</div>` : ''}
          <div class="plate-meta reveal" style="--d:4"><span>${frames(countOf(p))}</span>${pl.where ? `<span>${esc(pl.where)}</span>` : ''}</div>
        </div>
      </div>
      ${o.btn ? `<span class="plate-btn reveal" style="--d:5"${o.zoom ? ' role="button" tabindex="0" data-zoom' : ''}>${esc(o.btn)} <b>↗</b></span>` : ''}`;
  }

  // ---------- home: the threshold (入口) ----------
  // The first screen is a sheet of paper with a round opening in it, ringed by a brush-drawn ensō. Through the
  // opening the albums' covers come and go, slowly; the opening breathes, drifts a little with the mouse, and
  // closes and reopens on every change. Hovering an album name on the left holds its photograph. Scrolling
  // down opens the circle until the photograph fills the screen and its title plate appears.
  function thSlides() {
    const h = content.hero || {};
    const list = projects.filter(p => coverOf(p)).map(p => ({ p, url: '/photo/' + p.slug }));
    const first = list.findIndex(s => s.p.id === h.projectId);
    if (first > 0) list.unshift(list.splice(first, 1)[0]);
    return list;
  }
  let slides = [];
  let ensoCache = '';
  // A dry-brush ensō: dozens of thin bristle lines follow the circle, each with its own offset, start and end,
  // so the stroke is heavy where the brush lands and breaks into streaks as the ink runs out. Baked to an image.
  function ensoURL() {
    if (ensoCache) return ensoCache;
    const rnd = seeded(23), C = 500, R = 440, a0 = -2.2, sweep = Math.PI * 2 * 0.93;
    let out = '';
    for (let b = 0; b < 64; b++) {
      const off = rnd() * 2 - 1, t0 = rnd() * rnd() * 0.06, t1 = 0.62 + rnd() * 0.38 - Math.abs(off) * 0.18;
      const ph = rnd() * 6, sw = 1.4 + rnd() * 3.6, op = 0.35 + rnd() * 0.6;
      let d = '';
      for (let k = 0; k <= 140; k++) {
        const t = t0 + (t1 - t0) * k / 140;
        const w = 46 * (1 - 0.62 * t) * (t < 0.04 ? 0.7 + t * 7.5 : 1);   // the press at the start, then thinner
        const r = R + off * w / 2 + 5 * Math.sin(t * 9 + ph) * (0.3 + t) + 4 * Math.sin(t * 2.3);
        const a = a0 + sweep * t;
        d += (k ? 'L' : 'M') + (C + Math.cos(a) * r).toFixed(1) + ' ' + (C + Math.sin(a) * r).toFixed(1);
      }
      out += `<path d="${d}" stroke-width="${sw.toFixed(2)}" opacity="${op.toFixed(2)}"/>`;
    }
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1400" height="1400"><g fill="none" stroke="#1d1c19" stroke-linecap="round" stroke-linejoin="round">${out}</g></svg>`;
    return (ensoCache = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(doc));
  }
  function thresholdHTML() {
    slides = thSlides(); if (!slides.length) return '';
    const site = content.site || {};
    return `
    <section class="threshold" id="threshold">
      <div class="th-stick">
        <a class="th-ap" href="${esc(slides[0].url)}" aria-label="Open album">
          ${slides.map((s, i) => `<div class="th-img${i ? '' : ' on'}">${img(coverOf(s.p), '', i === 0)}</div>`).join('')}
          <div class="th-shade"></div>
          <div class="th-plate"></div>
        </a>
        <img class="th-enso" src="${ensoURL()}" alt="" aria-hidden="true" draggable="false">
        <div class="th-paper">
          <div class="th-top"><span>A photographic record</span><span>${esc(site.title || '')}</span></div>
          <nav class="th-list" aria-label="Albums">${slides.map((s, i) => { const pl = placeOf(s.p); return `<a href="${esc(s.url)}" data-th="${i}"${i ? '' : ' class="on"'}><b>${pad2(projects.indexOf(s.p) + 1)}</b><span class="${isCJK(pl.big) ? 'cjk' : ''}">${esc(pl.big)}</span><em>${esc(pl.en)}</em></a>`; }).join('')}</nav>
          <div class="th-word"></div>
          <div class="th-edge"><span class="th-count"></span><i></i><span class="th-coords"></span></div>
          <div class="th-hint"><span>Scroll to enter</span><i></i><span>入</span></div>
        </div>
      </div>
    </section>`;
  }
  const Threshold = (() => {
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let el = null, ap, imgs, enso, paper, links, word, count, coords, plateEl, shade, cur = -1, timer = 0, swapT = 0;
    let p = 0, px = 0, py = 0, tx = 0, ty = 0, breath = 1, key = '', hold = false, base = 0;
    function setup() {
      clearInterval(timer); clearTimeout(swapT); cur = -1; key = ''; p = 0;
      el = $('#threshold', view); if (!el) return;
      ap = $('.th-ap', el); imgs = $$('.th-img', el); enso = $('.th-enso', el); paper = $('.th-paper', el); shade = $('.th-shade', el);
      links = $$('[data-th]', el); word = $('.th-word', el); count = $('.th-count', el); coords = $('.th-coords', el); plateEl = $('.th-plate', el);
      show(0, true);
      if (!reduceMotion) timer = setInterval(() => { if (!hold && p < 0.02 && !document.hidden && !zoomed) show((cur + 1) % imgs.length); }, 5600);
      links.forEach(a => {
        a.addEventListener('pointerenter', () => { hold = true; show(+a.dataset.th); });
        a.addEventListener('pointerleave', () => { hold = false; });
        a.addEventListener('focus', () => show(+a.dataset.th));
      });
      requestAnimationFrame(() => el && el.classList.add('ready'));
    }
    function show(i, first) {
      if (i === cur || !slides[i]) return; cur = i;
      const s = slides[i], pl = placeOf(s.p), cov = coverOf(s.p);
      imgs.forEach((d, j) => d.classList.toggle('on', j === i));
      links.forEach((a, j) => a.classList.toggle('on', j === i));
      ap.href = s.url;
      if (!first && !reduceMotion) breath = 0.82;   // closes a little and opens again: a breath
      const fill = () => {
        word.innerHTML = `<div class="th-big${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</div>${pl.en ? `<div class="th-en">${esc(pl.en)}</div>` : ''}${cov && cov.caption ? `<div class="th-cap">${capRich(cov.caption)}</div>` : ''}`;
        word.classList.remove('swap');
      };
      clearTimeout(swapT);
      if (first) fill(); else { word.classList.add('swap'); swapT = setTimeout(fill, 380); }
      count.textContent = `${pad2(projects.indexOf(s.p) + 1)} / ${pad2(projects.length)}`;
      coords.textContent = pl.coords;
      plateEl.innerHTML = plate(s.p, {});
    }
    // scroll position → how far the circle has opened (0 … 1); the nav reads dark ink while it is paper
    function scroll(vh) {
      if (!el) return false;
      const r = rect(el);
      p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh * 1.35)));
      return r.bottom > 42 && p < 0.5;
    }
    function tick(t) {
      if (!el || !el.isConnected) return;
      const vw = window.innerWidth, vh = window.innerHeight, narrow = vw <= 760;
      px += (tx - px) * 0.05; py += (ty - py) * 0.05; breath += (1 - breath) * 0.035;
      const k = Math.min(1, p / 0.62), e = k * k * (3 - 2 * k);
      base = narrow ? Math.min(vh * 0.27, vw * 0.38) : Math.min(vh * 0.31, vw * 0.23);
      const r0 = base * breath * (reduceMotion ? 1 : 1 + 0.018 * Math.sin(t / 1900));
      const R = Math.hypot(vw, vh) / 2 + 4, r = r0 + (R - r0) * e;
      const ox = px * (1 - e), oy = py * (1 - e);
      const cx = vw / 2 + ox, cy = (narrow ? vh * 0.4 : vh / 2) * (1 - e) + (vh / 2) * e + oy;
      const nk = [r, cx, cy].map(v => v.toFixed(1)).join() + (p >= 1 ? 'end' : '');
      if (nk === key) return; key = nk;
      ap.style.clipPath = `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
      const sc = (1.1 - 0.1 * e).toFixed(4);
      for (const d of imgs) d.style.transform = `translate3d(${(-ox * 0.7).toFixed(1)}px,${(-oy * 0.7).toFixed(1)}px,0) scale(${sc})`;
      const ew = base * 2.5;
      enso.style.width = enso.style.height = ew.toFixed(0) + 'px';
      enso.style.transform = `translate3d(${(cx - ew / 2).toFixed(1)}px,${(cy - ew / 2).toFixed(1)}px,0) scale(${(r / base).toFixed(4)})`;
      enso.style.opacity = Math.max(0, 1 - e * 1.7).toFixed(3);
      paper.style.opacity = Math.max(0, 1 - p / 0.28).toFixed(3);
      paper.style.visibility = p > 0.3 ? 'hidden' : '';
      const q = Math.min(1, Math.max(0, (p - 0.6) / 0.28)).toFixed(3);
      plateEl.style.opacity = q; shade.style.opacity = q;
      plateEl.style.visibility = +q ? 'visible' : 'hidden';
    }
    addEventListener('pointermove', e => {
      if (!fine || !el) return;
      tx = (e.clientX / window.innerWidth - 0.5) * 70; ty = (e.clientY / window.innerHeight - 0.5) * 50;
    }, { passive: true });
    return { setup, scroll, tick };
  })();

  // A small seal (印章) for a print: a square cut from the album's own textile strip (时空集 albums), carved in white on
  // cinnabar; albums without a strip get their place name carved instead (two characters stacked, 白文).
  function sealHTML(p, n) {
    const S = SPATIAL[p.theme];
    if (S && S.strip && !QZ.themes[p.theme]) {
      // a tall window on the strip (1 : 5), like a long 闲章, so whole motifs show
      const svg = S.strip((n % 5) + 1), w = +((/viewBox="0 0 ([\d.]+)/.exec(svg) || [])[1] || 36), off = (n % 4) * 36;
      return `<span class="seal pat ${p.theme}" aria-hidden="true">${svg.replace(/viewBox="0 0 [\d.]+ [\d.]+"/, `viewBox="0 ${off} ${w} ${w * 5}"`).replace('xj-strip', 'seal-pat')}</span>`;
    }
    const pl = placeOf(p), zh = [p.title, pl.big, pl.en, p.subtitle].map(x => String(x || '').replace(/[^\u4e00-\u9fff]/g, '')).find(x => x.length >= 1) || '';
    const t = zh ? [...zh].slice(0, 2) : [String(pl.big || p.title || '·').trim()[0].toUpperCase()];
    return `<span class="seal char${t.length > 1 ? ' two' : ''}${zh ? ' cjk' : ''}" aria-hidden="true">${t.map(c => `<i>${esc(c)}</i>`).join('')}</span>`;
  }

  // what a landing page script gets to work with
  function landingAPI() {
    return { content, projects, pool: QZ.pool(projects), at: x => atHTML(x, true), whereOf, setLine: p => p.set ? chaptersOf(p).map(x => esc(x.title).replace(/ /g, '\u00a0') + '\u00a0·').join(' ').slice(0, -2) : '', coverOf, placeOf, capRich, capLines, isCJK, esc, pad2, countOf, kindOf, visual, isPortrait, reduceMotion, words, text, ui, frames, lang: () => lang, seal: sealHTML,
      go: url => navigate(url) };
  }

  function homeHTML() {
    const site = content.site || {};
    // a landing page script (js/home-*.js, loaded before this file) may replace the threshold
    const L = window.HomeLanding;
    let html = L ? L.html(landingAPI()) : thresholdHTML();
    if (L && L.after) return html + L.after(landingAPI());   // the landing script draws the whole home page
    const intro = site.intro || site.tagline || '';
    if (projects.length) {
      html += `
    <section class="paper intro">
      <div class="label reveal"><span>Index</span><b>${pad2(projects.length)} albums</b></div>
      ${intro ? `<p class="statement words">${words(intro)}</p>` : ''}
      <div class="index">
        ${projects.map((p, i) => { const pl = placeOf(p); return `<a class="reveal" style="--d:${i}" href="/photo/${esc(p.slug)}"><b>${pad2(i + 1)}</b><span class="t${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</span><em class="s">${esc(pl.en)}</em><span class="c">${esc(pl.coords)}</span><span class="n">${pad2(countOf(p))} fr <i>↗</i></span></a>`; }).join('')}
      </div>
    </section>`;
    }
    projects.forEach(p => {
      html += `
    <a class="panel proj grow" id="proj-${esc(p.slug)}" href="/photo/${esc(p.slug)}" data-plx="8">
      <div class="bg">${img(coverOf(p))}</div><div class="shade"></div>
      ${plate(p, {})}
    </a>`;
    });
    const links = [];
    if (site.email) links.push(`<a href="mailto:${esc(site.email)}">${esc(site.email)}</a>`);
    if (site.instagram) {
      const ig = String(site.instagram).replace(/^@/, '');
      links.push(`<a href="${esc(/^https?:/.test(ig) ? ig : 'https://instagram.com/' + ig)}" target="_blank" rel="noopener">Instagram</a>`);
    }
    html += `
    <footer class="paper foot">
      <div class="label reveal"><span>Afterword</span></div>
      <div class="foot-title reveal" style="--d:1">${esc(site.title || '')}</div>
      <p class="foot-text reveal" style="--d:2">${text(site.footer || site.tagline || '')}</p>
      <div class="foot-row reveal" style="--d:3"><nav>${links.join('')}</nav><a class="up" href="/photo">Back to the beginning ↑</a></div>
    </footer>`;
    return html;
  }

  // Rhythm of a project page: full-bleed photos alternate with "spreads" — one or two
  // framed photos on paper with white space around them.
  //   layout "fill" → always full-bleed · "fit" → always framed on paper
  //   "auto" → landscapes alternate full-bleed / framed pair; portraits are always framed
  function layoutShots(photos, opt) {
    const out = []; let alt = 0, chap = null;
    const auto = p => p && kindOf(p) === 'image' && (p.layout || 'auto') === 'auto';
    // 屏风 folding screen (Dec 2026): three or more portraits in a row, or photos marked layout "screen", stand side by
    // side on one strip that slides sideways as you scroll (screenHTML). Only the main album page asks for it.
    const scrOK = p => p && kindOf(p) === 'image' && p.src && isPortrait(p) && ['auto', 'pair', 'fit'].includes(p.layout || 'auto') && !p.note && !p.fx;
    const isImg = p => p && kindOf(p) === 'image' && p.src;
    // "from" is the picture's number on the page (subtitle blocks are not numbered)
    const num = []; photos.reduce((c, p, k) => { num[k] = c; return kindOf(p) === 'text' ? c : c + 1; }, 0);
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i], lay = p.layout || 'auto';
      if (kindOf(p) !== 'image') { if (p.style === 'chapter') chap = p; out.push({ type: kindOf(p), items: [p], from: num[i] }); alt = 0; continue; }
      if (opt && opt.screens) {
        let j = i;
        if (lay === 'screen') { while (isImg(photos[j]) && photos[j].layout === 'screen') j++; }
        else if (scrOK(p)) {
          while (scrOK(photos[j])) j++;
          // a portrait meant to pair with a landscape after the run stays with it (no orphaned landscape)
          if (j > i && (photos[j - 1].layout === 'pair') && isImg(photos[j]) && !isPortrait(photos[j])) j--;
          if (j - i < 3) j = i;
        }
        if (j - i >= 2) { out.push({ type: 'screen', items: photos.slice(i, j), from: num[i], chap }); i = j - 1; alt = 0; continue; }
      }
      if (isPano(p)) { out.push({ type: 'pano', items: [p], from: num[i] }); alt = 1; continue; }
      if (p.fx === 'dawn' || p.fx === 'sunlight') { out.push({ type: 'dawn', items: [p], from: num[i], chap }); alt = 0; continue; }
      if (lay === 'wide') { out.push({ type: 'wide', items: [p], from: num[i] }); alt = 1; continue; }
      if (lay === 'pair' && photos[i + 1] && kindOf(photos[i + 1]) === 'image' && photos[i + 1].src) {   // "pair with the next photo"
        out.push({ type: 'pair', items: [p, photos[i + 1]], from: num[i] }); i++; alt = 0; continue;
      }
      if (lay === 'fill' || (lay === 'auto' && !isPortrait(p) && alt === 0)) {
        out.push({ type: 'full', items: [p], from: num[i] }); if (lay === 'auto') alt = 1; continue;
      }
      if (lay === 'auto' && auto(photos[i + 1])) { out.push({ type: 'pair', items: [p, photos[i + 1]], from: num[i] }); i++; }
      else out.push({ type: 'single', items: [p], from: num[i] });
      alt = 0;
    }
    return out;
  }

  // Captions may have two lines ("中文\nEnglish"): the first is set as the main line, the second smaller.
  function capHTML(c) {
    const L = String(c || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
    return L.length > 1 ? `<span class="cap two"><span class="c1">${esc(L[0])}</span><span class="c2">${esc(L.slice(1).join(' '))}</span></span>` : esc(L[0] || '');
  }
  const capLine = c => String(c || '').split(/\n+/).map(x => x.trim()).filter(Boolean).join('  ·  ');
  // per-photo effects: "mist" = slow drifting cloud over the photo
  const fxIn = ph => ph && ph.fx === 'mist' ? '<div class="mist" aria-hidden="true"></div>' : ph && ph.fx === 'sparkle' ? sparkleHTML(ph) :
    ph && ph.fx === 'embers' ? emberHTML(ph) : ph && ph.fx === 'fireworks' ? '<canvas class="fw" aria-hidden="true"></canvas>' + emberHTML(ph) : '';

  // Framed photo with film-edge text: the way numbers and words run along the rebate of a negative — frame
  // number with a small triangle, the half-frame "A" mark, the album's name spaced out, the next number, and a
  // vertical line of text up one side. Three arrangements take turns (fe-a / fe-b / fe-c); see "Film-edge text"
  // in site.css. No sprocket holes or film is drawn: only the type.
  let edge = { code: '', coords: '' };
  const frame1 = (ph, i) => {
    const n = i + 1, v = 'fe-' + 'abc'[i % 3];
    return `<figure class="frame ${v}${isPortrait(ph) ? ' tall' : ''}" style="--ar:${((+ph.w || 3) / (+ph.h || 2)).toFixed(3)}">` +
      `<div class="fe-wrap"><div class="clip" style="aspect-ratio:${+ph.w || 3}/${+ph.h || 2}">${img(ph)}${fxIn(ph)}</div>` +
      `<div class="fe-col" aria-hidden="true"><span>${pad2(n)}</span><i></i><span>${esc(edge.code)}</span><i></i><span>${esc((ph.when && whenOf(ph).filter(t => /\d/.test(t)).join(' ')) || edge.coords || 'Dewen Tao')}</span></div></div>` +
      `<div class="fe-row" aria-hidden="true"><span>${n}</span><span class="tri">▸</span><span>${n}A</span><span class="fe-mid">${esc(ph.where ? String(ph.where).split('\n').pop() : edge.code)}</span><span>${n + 1}</span><span class="tri">▸</span></div>` +
      `<figcaption><b>${pad2(n)}</b>${capRich(ph.caption)}${atHTML(ph)}</figcaption></figure>`;
  };

  // Side note: a few lines beside a single framed photo ("note": "中文\nEnglish"), lit word by word as it scrolls in
  function sideNote(x) {
    const L = String((x && x.note) || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
    if (!L.length) return '';
    const zh = L.filter(isCJK), en = L.filter(t => !isCJK(t));
    if (lang === 'en' && en.length) return `<div class="snote en1"><p class="sn-en words">${words(en.join(' '))}</p>${zh.length ? `<p class="sn-zh reveal">${esc(zh.join(' '))}</p>` : ''}</div>`;
    return `<div class="snote">${zh.length ? `<p class="sn-zh words">${words(zh.join(' '))}</p>` : ''}${en.length ? `<p class="sn-en reveal">${esc(en.join(' '))}</p>` : ''}</div>`;
  }

  // Handscroll (长卷): a stack whose layout is "scroll". The photos sit side by side on one long
  // strip that slides sideways as you scroll down, like unrolling a Chinese handscroll.
  function rollHTML(x, i) {
    const L = (x.layers || []).filter(l => l && l.src); if (!L.length) return '';
    const C = String(x.caption || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
    return `
    <section class="paper roll">
      <div class="stick">
        ${C.length ? `<div class="roll-head"><b>№${pad2(i + 1)}</b><span class="c1">${esc(C[0])}</span>${C[1] ? `<span class="c2">${esc(C.slice(1).join(' '))}</span>` : ''}${atHTML(x)}</div>` : ''}
        <div class="roll-track">${L.map((l, j) => `
          <figure class="frame roll-item" style="--ar:${((+l.w || 3) / (+l.h || 2)).toFixed(3)}">
            <div class="clip">${img({ src: l.src, mid: l.mid, caption: l.label, focus: x.focus })}</div>
            <figcaption><b>${pad2(j + 1)}</b>${esc(l.label || '')}</figcaption></figure>`).join('')}
        </div>
        <div class="roll-line"><i></i></div>
      </div>
    </section>`;
  }

  // 屏风 folding screen (Dec 2026, after a friend's site): a row of photographs standing side by side like the panels of
  // a screen. The section is pinned and scrolling down slides the row sideways (it rides on the handscroll machinery:
  // class "roll", sizeRolls, the roll loop in frame). Added on top of the idea: the panels fold in a gentle zigzag,
  // like a real 屏风, and straighten as they reach the middle of the screen. The chapter it belongs to names it on the left.
  // Under the row stand the words of one photograph at a time (Dec 31 2026, owner: no progress bar, words that change with
  // the photographs): scrolling hands the turn from the first photograph to the last, and its words write themselves over
  // the ones before, in a colour taken from the photograph (sayHTML, Say). Phones swipe the row and keep the captions below each one.
  let hues = null;   // photograph (file) → its average colour, from the contact sheet (content.json "sheet")
  function hueOf(x) {
    if (!hues) {
      const at = new Map(((content.sheet || {}).items || []).map(t => { const a = t.split(' '); return [a[0], a[4]]; }));
      hues = new Map(); (content.projects || []).forEach(p => p.photos.forEach(q => { const c = at.get(p.id + '/' + q.id); if (c && q.src) hues.set(q.src, c); }));
    }
    const c = hues.get(x.src); if (!/^[0-9a-f]{6}$/i.test(c || '')) return '';
    const v = [0, 2, 4].map(k => parseInt(c.substr(k, 2), 16) / 255), hi = Math.max(...v), lo = Math.min(...v), d = hi - lo; if (d < .02) return '';
    const h = hi === v[0] ? (v[1] - v[2]) / d + 6 : hi === v[1] ? (v[2] - v[0]) / d + 2 : (v[0] - v[1]) / d + 4;
    return `hsl(${Math.round(h * 60) % 360} ${Math.round(Math.min(.8, d / (1 - Math.abs(hi + lo - 1)) * 2.2) * 100)}% 58%)`;   // an average is dull: same hue, purer
  }
  function sayHTML(x, n, chap) {   // no caption yet: the chapter's name stands in
    const own = capLines(x.caption), C = own.length ? own : chap.filter(Boolean), one = C[0] || '', rest = C.slice(1).join(' '), c = hueOf(x), at = atHTML(x);
    return `
          <div class="ss"${c ? ` style="--c:${c}"` : ''}><p class="ss-1${isCJK(one) ? ' cjk' : ''}">${esc(one)}</p>
            <div class="ss-2"><b>${pad2(n)}</b>${rest ? `<span>${esc(rest)}</span>` : ''}${at}</div></div>`;
  }
  // The change itself runs in time, not with the scroll, so it never stops half written. One soft front crosses the line:
  // new words on one side, old ones on the other; left to right going on, right to left going back.
  const Say = {
    soft: 190,
    show(ro, i) { ro.says.forEach((el, k) => { el.className = k === i ? 'ss on' : 'ss'; }); ro.said = i; ro.wave = null; },
    tick(dt) {
      for (const ro of rolls) {
        if (!ro.says || ro.native || ro.turn == null) continue;
        if (ro.said == null) this.show(ro, ro.turn);
        if (!ro.wave) {
          if (ro.turn === ro.said) continue;
          const a = ro.said, b = ro.turn, on = b > a, W = Math.max(ro.wide[a] || 0, ro.wide[b] || 0) + this.soft;
          ro.wave = { b, on, W, k: 0, T: .55 + W / 1500 };
          ro.says[on ? b : a].className = 'ss on left'; ro.says[on ? a : b].className = 'ss on right';
        }
        const w = ro.wave; w.k = Math.min(1, w.k + dt / w.T * (ro.turn === w.b ? 1 : 2.4));   // already past this one: hurry
        if (w.k >= 1) { this.show(ro, w.b); continue; }
        const e = w.k * w.k * (3 - 2 * w.k);
        ro.say.style.setProperty('--w', ((w.on ? e : 1 - e) * w.W).toFixed(1) + 'px');
      }
    },
  };
  function screenHTML(s, pl) {
    const L = s.items, ch = s.chap;
    const big = ch && ch.title ? String(ch.title).split(/\n+/)[0].trim() : pl.big;
    const en = ch && ch.kicker ? ch.kicker : pl.en;
    const place = [pl.big, pl.en].filter(Boolean).join(' · ');
    const thumb = x => esc(x.thumb || x.mid || x.src);
    return `
    <section class="paper roll screen">
      <div class="stick">
        <div class="roll-track">
          <div class="scr-head reveal">
            <div class="scr-big${isCJK(big) ? ' cjk' : ''}">${esc(big)}</div>
            ${en ? `<div class="scr-en">${esc(en)}</div>` : ''}
            <div class="scr-n">${frames(L.length)} <i>→</i></div>
          </div>
          ${L.map((x, k) => `
          <figure class="frame roll-item scr-item" style="--ar:${((+x.w || 2) / (+x.h || 3)).toFixed(3)}">
            <div class="scr-num">${pad2(s.from + k + 1)}</div>
            <div class="clip">${img(x)}</div>
            <figcaption><b>${pad2(s.from + k + 1)}</b>${capRich(x.caption)}${x.where || x.when ? atHTML(x) : place ? `<span class="scr-pl">${esc(place)}</span>` : ''}</figcaption>
          </figure>`).join('')}
        </div>
        <div class="scr-say">${L.map((x, k) => sayHTML(x, s.from + k + 1, [big, en])).join('')}</div>
      </div>
    </section>`;
  }

  // "Dawn" effect (日照金山): the frame is pinned and scrolling brings the sun up — the photo goes
  // from cold pre-dawn blue to its full colour, with a warm glow where the light lands (focus point).
  // Dec 2026: the title is set like a poster once the sun is up — the Chinese line huge, vertical, in heavy Song with
  // the gold fade, each character arriving with the light; the English line large in italic beside the frame number
  // and the chapter (bottom left), a mono line of English up the side of the big characters.
  function dawnHTML(x, i, total, chap) {
    const f = x.focus || [50, 40], cap = capRich(x.caption), at = atHTML(x);
    return `
    <section class="dawn${x.fx === 'sunlight' ? ' play' : ''}" data-count="${pad2(i + 1)}" data-total="${pad2(total)}">
      <div class="stick">
        <div class="bg">${img(x)}</div>
        <div class="dawn-cold"></div><div class="dawn-glow" style="--gx:${+f[0] || 50}%;--gy:${+f[1] || 40}%"></div>
        <div class="dawn-hint">${ui('Keep scrolling for the sun')}</div>
        ${cap || at ? `<div class="dawn-cap"><span class="hud-count">${pad2(i + 1)} <em>/ ${pad2(total)}</em></span><div class="hud-cap">${cap}${at}</div></div>` : ''}
      </div>
    </section>`;
  }

  // Panorama (Dec 2026, after a reference video from the owner): a very wide photograph (2.2 : 1 or wider) grows from a
  // strip into a pinned band as tall as most of the screen, then scrolling pans along it from left to right; at the
  // end it settles back to the whole photograph, screen-wide. Under it a mono bar: caption, place, a small map of the
  // whole photo with the visible part boxed, and the ratio. Driven by `panos` in frame (sizePanos for the heights).
  const PANO_AR = 2.5;
  const isPano = p => p && kindOf(p) === 'image' && p.src && p.pano !== false && !p.fx && ['auto', 'fill', 'wide'].includes(p.layout || 'auto') && (+p.w || 3) / (+p.h || 2) >= PANO_AR;
  function panoHTML(x, i, total, pl) {
    const ar = (+x.w || 3) / (+x.h || 1), C = String(x.caption || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
    const zh = C.find(isCJK) || '', en = C.filter(t => !isCJK(t)).join(' ');
    const place = x.where ? [whereOf(x), whenOf(x).join(' ')].filter(Boolean).join(' · ') : [pl.big, pl.en].filter(Boolean).join(' · ');
    return `
    <section class="paper pano" style="--ar:${ar.toFixed(3)}">
      <div class="stick"><div class="pano-dark" aria-hidden="true"></div>
        <div class="pano-img">${img(x)}</div>
        <div class="pano-bar">
          <span class="pb-n">${pad2(i + 1)} / ${pad2(total)}</span>
          ${zh ? `<b class="pb-zh">${esc(zh)}</b>` : ''}${en ? `<span class="pb-en">${esc(en)}</span>` : ''}
          <span class="pb-gap"></span>
          ${place ? `<span class="pb-pl">${esc(place)}</span>` : ''}
          <span class="pb-map" aria-hidden="true"><img src="${esc(x.thumb || x.mid || x.src)}" alt="" loading="lazy" decoding="async"><i></i></span>
          <span class="pb-ar">${ar.toFixed(2)} : 1 · Panorama</span>
        </div>
      </div>
    </section>`;
  }

  // Time stack: the frame stays pinned while scrolling cross-fades layer to layer.
  // Halfway through a fade both photos show at 50 % — an average, like a slow double exposure.
  function stackHTML(x, i) {
    if (x.layout === 'scroll') return rollHTML(x, i);
    const L = (x.layers || []).filter(l => l && l.src); if (!L.length) return '';
    const full = x.layout === 'fill', w = +L[0].w || 3, h = +L[0].h || 2;
    const layers = L.map((l, j) => `<img class="layer" src="${esc(l.mid || l.src)}"${l.mid ? ` data-full="${esc(l.src)}" data-small="${esc(l.thumb || '')}" onerror="${FALL}"` : ''} alt="${esc(l.label || x.caption || '')}" data-label="${esc(l.label || '')}" style="opacity:${j ? 0 : 1};${pos(x)}" loading="lazy" decoding="async" draggable="false">`).join('');
    return `
    <section class="stack${full ? ' full' : ' paper'}" style="--n:${L.length};--ar:${(w / h).toFixed(3)}">
      <div class="stick">
        <figure class="frame stackframe">
          <div class="clip layers"${full ? '' : ` style="aspect-ratio:${w}/${h}"`}>${layers}</div>
          <figcaption><b>№${pad2(i + 1)}</b><span class="cap">${esc(x.where ? inOrder(x.caption)[0] || '' : x.caption || '')}</span>${atHTML(x)}
            <span class="when">${esc(L[0].label || '')}</span><span class="ticks">${L.map((l, j) => `<i${j ? '' : ' class="on"'}></i>`).join('')}</span></figcaption>
        </figure>
      </div>
    </section>`;
  }

  // Subtitle block: a heading and a paragraph on paper, between the pictures.
  // Alignment, block height (px), sizes (px), font and colour are all set in the backstage.
  const FONTS = {
    serif: 'var(--serif)', sans: 'var(--font)', mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    song: '"Songti SC", "STSong", "Noto Serif SC", "SimSun", serif', kai: '"Kaiti SC", "STKaiti", "KaiTi", "Kaiti TC", serif',
  };
  // Page colours for dark (indigo) albums. A text block with a "tone" dyes the whole page into that colour
  // as it scrolls in (blended in the scroll loop, so it rewinds on the way back up).
  // bg = cloth colour, hi / lo = the uneven dye (light and dark patches), ink = text, ac = accent, pat = tie-dye
  // dot pattern strength in the cloth.
  const TONES = {
    indigo: { bg: [17, 26, 44], hi: [40, 62, 110, .55], lo: [22, 36, 70, .7], ink: [236, 227, 210], ac: [212, 162, 76], pat: 0 },
    dye:    { bg: [21, 39, 80], hi: [54, 88, 156, .5], lo: [9, 20, 50, .75], ink: [238, 240, 243], ac: [232, 170, 96], pat: 1 },
    jade:   { bg: [11, 35, 37], hi: [32, 96, 90, .45], lo: [5, 20, 24, .72], ink: [228, 236, 226], ac: [203, 166, 92], pat: 0 },
    maroon: { bg: [45, 16, 21], hi: [116, 38, 42, .45], lo: [22, 6, 10, .72], ink: [243, 229, 213], ac: [228, 180, 82], pat: 0 },
    dusk:   { bg: [31, 27, 50], hi: [88, 74, 138, .42], lo: [13, 11, 30, .72], ink: [237, 231, 226], ac: [236, 182, 96], pat: 0 },
    night:  { bg: [8, 11, 22], hi: [28, 38, 80, .4], lo: [0, 0, 6, .6], ink: [228, 226, 220], ac: [204, 198, 180], pat: 0 },
    // Paris: limestone by day, zinc roofs, a lilac dusk, the dark inside a cathedral (night = indigo / night)
    stone:   { bg: [240, 234, 223], hi: [255, 252, 245, .7], lo: [221, 209, 189, .55], ink: [33, 37, 51], ac: [150, 110, 58], pat: 0 },
    zinc:    { bg: [225, 228, 229], hi: [246, 248, 249, .7], lo: [186, 195, 202, .5], ink: [32, 40, 54], ac: [88, 104, 122], pat: 0 },
    lilac:   { bg: [222, 213, 227], hi: [244, 228, 232, .65], lo: [186, 176, 210, .5], ink: [42, 36, 64], ac: [146, 92, 116], pat: 0 },
    gilt:    { bg: [30, 22, 14], hi: [140, 96, 40, .35], lo: [12, 8, 4, .7], ink: [244, 232, 206], ac: [226, 184, 98], pat: 0 },
    seine:   { bg: [216, 212, 203], hi: [238, 234, 226, .6], lo: [178, 171, 156, .45], ink: [36, 38, 44], ac: [166, 108, 54], pat: 0 },
    vitrail: { bg: [17, 15, 27], hi: [38, 50, 118, .45], lo: [78, 16, 34, .38], ink: [236, 230, 220], ac: [216, 172, 86], pat: 0 },
  };
  Object.assign(TONES, {
    // 徽州: white walls, a misty green day, lantern night — 北京: grey hutong brick, palace red, winter apricot
    // (zen remaster, Nov 2026: quieter, greyer versions of the same journey)
    whitewall:    { bg: [239, 238, 234], hi: [250, 250, 248, .6], lo: [218, 217, 211, .4], ink: [34, 35, 36], ac: [160, 58, 44], pat: 0 },
    misty:        { bg: [226, 229, 226], hi: [242, 244, 241, .6], lo: [198, 204, 199, .4], ink: [33, 38, 36], ac: [140, 70, 56], pat: 0 },
    lanternnight: { bg: [17, 16, 16], hi: [96, 30, 22, .22], lo: [0, 0, 0, .5], ink: [232, 224, 212], ac: [214, 104, 72], pat: 0 },
    palace:       { bg: [74, 33, 29], hi: [112, 50, 42, .3], lo: [36, 14, 12, .55], ink: [238, 228, 210], ac: [214, 178, 112], pat: 0 },
    hutong:       { bg: [232, 230, 225], hi: [244, 243, 240, .6], lo: [208, 205, 198, .4], ink: [34, 33, 32], ac: [166, 58, 40], pat: 0 },
    // 彩云之南 (zen): the clouds change colour through the day — silver cloud, an indigo night in the old town,
    // jade river, plateau ochre, snow at first light, the starry night (night)
    cloud:        { bg: [236, 238, 240], hi: [248, 249, 250, .6], lo: [214, 218, 226, .4], ink: [30, 34, 44], ac: [112, 122, 168], pat: 0 },
    indigodusk:   { bg: [24, 30, 48], hi: [44, 58, 96, .3], lo: [10, 14, 26, .55], ink: [232, 230, 224], ac: [214, 170, 110], pat: 0 },
    jadewater:    { bg: [226, 233, 230], hi: [242, 246, 244, .6], lo: [196, 210, 205, .4], ink: [28, 40, 38], ac: [62, 124, 114], pat: 0 },
    ochre:        { bg: [236, 228, 214], hi: [248, 242, 232, .6], lo: [214, 198, 176, .4], ink: [44, 34, 28], ac: [160, 70, 48], pat: 0 },
    snowlight:    { bg: [238, 236, 234], hi: [252, 250, 248, .6], lo: [220, 214, 210, .4], ink: [36, 32, 34], ac: [196, 128, 80], pat: 0 },
    snow:         { bg: [240, 241, 242], hi: [252, 252, 253, .6], lo: [222, 224, 228, .4], ink: [32, 34, 38], ac: [160, 52, 40], pat: 0 },
    apricot:      { bg: [236, 228, 216], hi: [248, 240, 228, .6], lo: [220, 204, 184, .4], ink: [48, 36, 28], ac: [178, 96, 52], pat: 0 },
  });
  Object.assign(TONES, {
    // 新疆 (spatial): the storm road, white sand, glacier-blue water, red willow, apricot blossom
    xjroad:    { bg: [24, 29, 34], hi: [58, 70, 82, .3], lo: [8, 10, 14, .5], ink: [228, 231, 234], ac: [150, 206, 210], pat: 0 },
    xjsand:    { bg: [231, 230, 226], hi: [247, 246, 243, .6], lo: [206, 204, 197, .4], ink: [34, 38, 42], ac: [38, 140, 150], pat: 0 },
    xjlake:    { bg: [9, 38, 44], hi: [22, 88, 96, .35], lo: [2, 16, 20, .6], ink: [226, 238, 236], ac: [218, 164, 98], pat: 0 },
    xjwillow:  { bg: [40, 19, 17], hi: [118, 40, 34, .3], lo: [18, 7, 6, .6], ink: [242, 230, 216], ac: [222, 82, 62], pat: 0 },
    xjblossom: { bg: [239, 232, 230], hi: [251, 246, 244, .6], lo: [224, 208, 206, .4], ink: [46, 36, 38], ac: [192, 98, 116], pat: 0 },
    // 富士 (spatial): summer sky, lakeside dusk, torii vermilion on washi, moss garden, lantern night
    fjsky:     { bg: [236, 240, 244], hi: [250, 252, 253, .6], lo: [214, 222, 232, .4], ink: [28, 36, 52], ac: [200, 72, 48], pat: 0 },
    fjdusk:    { bg: [14, 22, 40], hi: [36, 54, 92, .35], lo: [4, 8, 18, .6], ink: [228, 232, 240], ac: [236, 170, 96], pat: 0 },
    fjshu:     { bg: [241, 234, 224], hi: [252, 248, 242, .6], lo: [226, 214, 198, .4], ink: [40, 30, 26], ac: [214, 72, 38], pat: 0 },
    fjmoss:    { bg: [16, 28, 22], hi: [44, 76, 52, .3], lo: [4, 12, 8, .6], ink: [226, 236, 224], ac: [176, 206, 120], pat: 0 },
    fjlantern: { bg: [32, 18, 12], hi: [110, 60, 26, .3], lo: [12, 6, 4, .6], ink: [244, 232, 214], ac: [240, 176, 84], pat: 0 },
    // 阿尔卑斯 (spatial): spring town, meadow valley, alpenglow, star night, village lights
    alspring:  { bg: [238, 236, 240], hi: [250, 249, 252, .6], lo: [220, 214, 226, .4], ink: [34, 34, 44], ac: [206, 40, 48], pat: 0 },
    almeadow:  { bg: [234, 234, 226], hi: [248, 248, 242, .6], lo: [212, 212, 196, .4], ink: [32, 38, 34], ac: [196, 44, 44], pat: 0 },
    alglow:    { bg: [38, 24, 40], hi: [120, 60, 80, .3], lo: [14, 8, 18, .6], ink: [244, 230, 232], ac: [246, 150, 120], pat: 0 },
    alnight:   { bg: [10, 14, 32], hi: [30, 44, 96, .35], lo: [2, 4, 12, .6], ink: [226, 230, 244], ac: [210, 214, 240], pat: 0 },
    alvillage: { bg: [22, 16, 26], hi: [90, 50, 40, .3], lo: [8, 6, 10, .6], ink: [244, 234, 220], ac: [240, 170, 80], pat: 0 },
    // 彩云之南 (spatial, theme dian 滇): silver cloud, the indigo old town in rain, jade river, monastery ochre, snow light, night
    dncloud:   { bg: [236, 238, 241], hi: [249, 250, 251, .6], lo: [214, 218, 228, .4], ink: [30, 34, 46], ac: [92, 108, 168], pat: 0 },
    dndusk:    { bg: [18, 24, 44], hi: [40, 54, 96, .32], lo: [6, 10, 22, .58], ink: [232, 232, 238], ac: [222, 174, 110], pat: 0 },
    dnjade:    { bg: [225, 234, 231], hi: [242, 247, 245, .6], lo: [194, 212, 206, .4], ink: [26, 40, 38], ac: [48, 126, 114], pat: 0 },
    dnochre:   { bg: [50, 24, 20], hi: [124, 54, 36, .3], lo: [20, 8, 6, .6], ink: [244, 230, 212], ac: [234, 172, 72], pat: 0 },
    dnsnow:    { bg: [240, 237, 234], hi: [253, 251, 249, .6], lo: [222, 214, 208, .4], ink: [36, 32, 34], ac: [204, 128, 70], pat: 0 },
    dnnight:   { bg: [8, 12, 28], hi: [28, 40, 90, .35], lo: [2, 4, 12, .6], ink: [226, 230, 244], ac: [196, 206, 240], pat: 0 },
    // 灵隐寺 (spatial, theme lingyin): incense haze, maroon lattice, yellow temple wall, bamboo shade, the lake at dusk
    lyxiang:   { bg: [237, 233, 225], hi: [250, 248, 243, .6], lo: [216, 208, 194, .4], ink: [42, 36, 30], ac: [196, 146, 44], pat: 0 },
    lychuang:  { bg: [44, 20, 18], hi: [116, 46, 36, .3], lo: [18, 7, 6, .6], ink: [242, 230, 216], ac: [226, 172, 98], pat: 0 },
    lyqiang:   { bg: [238, 228, 198], hi: [250, 244, 224, .6], lo: [220, 202, 158, .4], ink: [46, 36, 24], ac: [146, 58, 40], pat: 0 },
    lyzhu:     { bg: [16, 30, 22], hi: [42, 80, 54, .3], lo: [4, 12, 8, .6], ink: [226, 236, 226], ac: [168, 206, 128], pat: 0 },
    lyhu:      { bg: [12, 18, 38], hi: [40, 54, 100, .35], lo: [3, 6, 16, .6], ink: [228, 232, 244], ac: [238, 162, 120], pat: 0 },
    // London (spatial): the river at blue hour, glass towers, wet streets, Portland stone, the parks
    lnriver:   { bg: [12, 20, 36], hi: [34, 52, 90, .35], lo: [3, 6, 14, .6], ink: [226, 232, 242], ac: [236, 170, 96], pat: 0 },
    lnglass:   { bg: [232, 236, 240], hi: [248, 250, 252, .6], lo: [208, 216, 226, .4], ink: [26, 32, 42], ac: [52, 96, 150], pat: 0 },
    lnstreet:  { bg: [26, 15, 15], hi: [96, 34, 30, .3], lo: [10, 5, 5, .6], ink: [242, 230, 220], ac: [222, 52, 42], pat: 0 },
    lnstone:   { bg: [236, 232, 224], hi: [250, 248, 243, .6], lo: [216, 208, 194, .4], ink: [40, 36, 32], ac: [176, 42, 40], pat: 0 },
    lnpark:    { bg: [229, 235, 225], hi: [246, 249, 243, .6], lo: [206, 216, 198, .4], ink: [30, 40, 30], ac: [86, 130, 70], pat: 0 },
    // South Downs (spatial): chalk, the deep sea under the arch, sand in the cove, beech woods, an evening at the seaside, the moon
    dwchalk:   { bg: [240, 240, 236], hi: [252, 252, 250, .6], lo: [220, 222, 216, .4], ink: [34, 40, 44], ac: [62, 136, 148], pat: 0 },
    dwsea:     { bg: [8, 38, 46], hi: [20, 88, 98, .35], lo: [2, 14, 18, .6], ink: [224, 240, 240], ac: [240, 202, 92], pat: 0 },
    dwsand:    { bg: [238, 232, 220], hi: [250, 246, 238, .6], lo: [218, 206, 186, .4], ink: [44, 40, 34], ac: [36, 138, 158], pat: 0 },
    dwwood:    { bg: [16, 27, 18], hi: [44, 72, 46, .3], lo: [4, 10, 6, .6], ink: [228, 236, 222], ac: [200, 158, 86], pat: 0 },
    dwdusk:    { bg: [244, 230, 218], hi: [252, 244, 236, .6], lo: [226, 204, 186, .4], ink: [50, 34, 30], ac: [222, 108, 58], pat: 0 },
    dwmoon:    { bg: [8, 12, 26], hi: [28, 40, 84, .35], lo: [2, 4, 12, .6], ink: [226, 230, 244], ac: [240, 214, 140], pat: 0 },
    // 苏州 (spatial): black-and-white photographs, so the room stays ink and paper, with one red seal
    szwater:   { bg: [234, 234, 230], hi: [248, 248, 246, .6], lo: [212, 212, 206, .4], ink: [30, 30, 30], ac: [172, 50, 40], pat: 0 },
    szwindow:  { bg: [24, 24, 23], hi: [62, 62, 60, .3], lo: [8, 8, 8, .6], ink: [232, 232, 228], ac: [200, 70, 56], pat: 0 },
    szgarden:  { bg: [226, 228, 224], hi: [244, 245, 242, .6], lo: [204, 206, 200, .4], ink: [32, 34, 32], ac: [172, 50, 40], pat: 0 },
    szroom:    { bg: [34, 32, 30], hi: [72, 66, 60, .3], lo: [12, 11, 10, .6], ink: [236, 232, 226], ac: [204, 74, 58], pat: 0 },
    // Astra (spatial): the radio telescopes at dusk, then deep night
    asdusk:    { bg: [16, 24, 52], hi: [40, 56, 110, .35], lo: [4, 8, 20, .6], ink: [228, 232, 246], ac: [150, 180, 255], pat: 0 },
    asnight:   { bg: [4, 6, 16], hi: [20, 26, 60, .35], lo: [0, 0, 4, .6], ink: [224, 228, 244], ac: [240, 210, 150], pat: 0 },
  });
  const QZ = window.Liuguang;   // 流光记: the set of albums by content (js/liuguang.js)
  const chaptersOf = p => p.photos.filter(x => kindOf(x) === 'text' && x.style === 'chapter');
  Object.assign(TONES, QZ.tones);
  const BASE_TONE = { ...Object.fromEntries(Object.keys(QZ.themes).map(k => [k, k + '1'])), indigo: 'indigo', paris: 'stone', huizhou: 'whitewall', beijing: 'hutong', caiyun: 'cloud', xinjiang: 'xjroad', fuji: 'fjsky', alps: 'alspring', dian: 'dncloud', lingyin: 'lyxiang', london: 'lnriver', downs: 'dwchalk', suzhou: 'szwater', astra: 'asdusk' };   // the page colour before the first toned block
  const NUMERALS = ['壹','贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖', '拾', '拾壹', '拾贰'];
  // Five-colour prayer flags strung across a chapter opening (blue, white, red, green, yellow)
  function flagsHTML() {
    // flags hang on one sagging string (a quadratic curve); the svg draws the string, the flags sit on it.
    // viewBox units: 100 wide, 20 high = 12vw → one unit is 0.6vw vertically
    const n = 28, cols = ['#3d5f9b', '#e8e2d4', '#b0473c', '#3e7a58', '#d5a640'];
    const P0 = [2, 1.2], P1 = [50, 15], P2 = [98, 4.2];
    const at = t => [0, 1].map(k => (1 - t) * (1 - t) * P0[k] + 2 * (1 - t) * t * P1[k] + t * t * P2[k]);
    return `<div class="flags" aria-hidden="true"><svg viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M${P0} Q${P1} ${P2}"/></svg>${
      Array.from({ length: n }, (v, i) => {
        const [x, y] = at((i + 0.5) / n);
        return `<i style="--i:${i};left:${x.toFixed(2)}%;top:${(y * 0.6).toFixed(2)}vw;background:${cols[i % 5]}"></i>`;
      }).join('')}</div>`;
  }
  // Chapter opening: a numeral, a large vertical Chinese title, a small English line and a passage
  // that lights up word by word. Ornament: "contour" (drawn mountain contour lines) or "flags".
  const toneAttr = x => TONES[x.tone] ? ` data-tone="${x.tone}"` : '';
  let pageTheme = '', chTotal = 0;   // theme and chapter count of the project being built (set in projectHTML)

  // Paris chapter opening: a blue enamel street sign (top line = kicker, e.g. "18e Arrt"; name = title),
  // a Didot passage that lights up word by word, and an optional ornament: "roofs" (zinc rooftops and
  // chimney pots drawn in, the tower behind) or "rose" (a rose window whose glass lights up and throws
  // coloured light onto the page).
  // ---- Paris line drawings (简笔画), drawn in stroke by stroke when they scroll in ----
  // Doodles (200×200) sit above a verse: text block "ornament" on a Paris page.
  const DOODLES = {
    lamp: ['M70 194H130', 'M84 194V180H116V194', 'M88 180C90 166 94 158 96 150M112 180C110 166 106 158 104 150', 'M96 150V64M104 150V64',
      'M93 132H107M93 100H107M93 66H107', 'M100 64V56', 'M86 56H114L109 22H91Z', 'M100 56V22M95 56L93 22M105 56L107 22', 'M89 22Q100 8 111 22', 'M100 8V2',
      'M78 36l-9-2M122 36l9-2M80 50l-8 4M120 50l8 4'],
    chandelier: ['M100 4V30', 'M92 30H108M94 30Q90 44 100 50Q110 44 106 30', 'M100 50V84', 'M96 84Q100 98 104 84', 'M97 104a3 3 0 1 0 6 0a3 3 0 1 0-6 0M100 98V101',
      'M100 58C80 58 66 62 58 76M100 58C120 58 134 62 142 76', 'M100 70C76 72 46 80 36 98M100 70C124 72 154 80 164 98',
      'M53 76H63M137 76H147M31 98H41M159 98H169', 'M58 76V64M142 76V64M36 98V86M164 98V86',
      'M58 60q-3-4 0-9q3 5 0 9M142 60q-3-4 0-9q3 5 0 9M36 82q-3-4 0-9q3 5 0 9M164 82q-3-4 0-9q3 5 0 9',
      'M58 76V84M142 76V84M36 98V108M164 98V108', 'M56 86a2 2 0 1 0 4 0a2 2 0 1 0-4 0M140 86a2 2 0 1 0 4 0a2 2 0 1 0-4 0M34 110a2 2 0 1 0 4 0a2 2 0 1 0-4 0M162 110a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
    metro: ['M46 196C46 150 40 110 52 72C58 52 60 40 56 30', 'M154 196C154 150 160 110 148 72C142 52 140 40 144 30',
      'M56 30C48 28 46 16 56 8C66 16 64 28 56 30Z', 'M144 30C136 28 134 16 144 8C154 16 152 28 144 30Z',
      'M52 72C80 62 120 62 148 72', 'M62 46H138V60H62Z', 'M28 196V150H46M172 196V150H154',
      'M34 150C36 165 31 180 34 196M40 150C42 165 37 180 40 196M166 150C164 165 169 180 166 196M160 150C158 165 163 180 160 196',
      'M62 196H138M68 186H132M74 176H126'],
    cafe: ['M70 110a40 9 0 1 0 80 0a40 9 0 1 0-80 0', 'M110 119V184', 'M92 191Q110 180 128 191', 'M101 90H113L111 101H103Z', 'M113 93q6 0 4 4q-1 3-5 2', 'M97 103H117',
      'M105 86q-3-5 0-9q3-4 0-8M110 86q-3-5 0-9q3-4 0-8',
      'M40 70C30 70 28 90 32 108C34 120 36 128 38 132', 'M40 70C52 72 55 92 50 112', 'M30 132a14 4 0 1 0 28 0a14 4 0 1 0-28 0',
      'M33 134L28 190M55 134L60 190M40 137L38 190M50 137L52 190', 'M30 162Q44 168 58 162'],
    eiffel: ['M100 4V20', 'M100 6l7 2-7 2', 'M95 20H105', 'M98 20C96 60 84 110 56 194', 'M102 20C104 60 116 110 144 194', 'M88 92H112', 'M76 136H124',
      'M68 194Q100 148 132 194', 'M92 64L108 90M108 64L92 90', 'M86 98L114 134M114 98L86 134', 'M76 142L94 190M124 142L106 190',
      'M60 58h8M64 54v8M134 46h8M138 42v8'],
  };
  const doodleSVG = name => `<svg class="pa-doodle" viewBox="0 0 200 200" aria-hidden="true">${DOODLES[name].map((d, k) => `<path d="${d}" pathLength="1" style="--k:${k}"/>`).join('')}${name === 'metro' ? '<text x="100" y="56">MÉTROPOLITAIN</text>' : ''}</svg>`;
  // Scenes (1000×300) run along the bottom of a chapter opening: chapter "ornament" opera / seine / versailles.
  const SCENES = {
    opera() {   // Palais Garnier: arcade, paired columns, attic with garlands, gilded groups, the dome and Apollo's lyre
      const P = [['M60 296H940'], ['M180 296H820M190 288H810M200 280H800'], ['M200 280V200H800V280']];
      let a = ''; for (let i = 0; i < 7; i++) { const x = 230 + i * 80; a += `M${x} 280V236A26 26 0 0 1 ${x + 52} 236V280`; } P.push([a]);
      P.push(['M190 200H810']);
      let c = ''; for (let i = 0; i < 8; i++) { const x = 216 + i * 80; c += `M${x} 200V130M${x + 10} 200V130`; } P.push([c]);
      let w = ''; for (let i = 0; i < 7; i++) { const x = 240 + i * 80; w += `M${x} 192V152Q${x + 21} 138 ${x + 42} 152V192`; } P.push([w]);
      P.push(['M190 130H810M196 122H804'], ['M200 122V96H800V122']);
      let g = ''; for (let i = 0; i < 7; i++) { const x = 230 + i * 80; g += `M${x} 108Q${x + 26} 120 ${x + 52} 108`; } P.push([g]);
      P.push(['M380 96Q500 18 620 96', 'tower'], ['M440 96Q468 54 500 42M560 96Q532 54 500 42', 'tower'], ['M494 42V30H506V42', 'tower']);
      P.push(['M190 96H262M738 96H810'], ['M208 96L226 66L244 96M756 96L774 66L792 96', 'gold'], ['M226 66l-7-14M226 66l7-14M222 50a4 4 0 1 0 8 0a4 4 0 1 0-8 0M774 66l-7-14M774 66l7-14M770 50a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'gold']);
      P.push(['M640 96L700 52L760 96', 'tower'], ['M700 52v-12M692 32q8-16 16 0M692 32q-1 10 8 12M708 32q1 10-8 12', 'gold']);
      return P;
    },
    seine() {   // a stone bridge with its arches and lamps, the quay skyline and a spire behind, a tour boat
      const P = [['M0 168V120H80L92 104H168L180 120V168M200 168V112L212 98H300L312 112V168M640 168V116H720L732 102H820L832 116V168M850 168V122H1000', 'tower'],
        ['M470 168V100L476 58L482 100V168', 'tower'], ['M60 182H940M60 168H940M60 160H940']];
      let a = ''; for (let i = 0; i < 5; i++) { const x = 80 + i * 168; a += `M${x + 10} 272V236A74 54 0 0 1 ${x + 158} 236V272`; } P.push([a]);
      let b = ''; for (let i = 1; i < 5; i++) { const x = 80 + i * 168; b += `M${x - 16} 182Q${x} 196 ${x + 16} 182`; } P.push([b]);
      let l = ''; for (let i = 1; i < 5; i++) { const x = 80 + i * 168; l += `M${x} 160V128M${x - 7} 128H${x + 7}L${x + 4} 110H${x - 4}ZM${x} 110v-6`; } P.push([l, 'gold']);
      P.push(['M0 272H1000'], ['M40 286h60M160 294h90M330 284h70M600 292h110M760 284h60M860 294h100'], ['M380 262H530L514 276H394ZM398 262V252H508V262M412 252V246H480V252M410 258h10M430 258h10M450 258h10M470 258h10M490 258h10']);
      return P;
    },
    versailles() {   // the gilded gate: stone piers with urns, railings rising to a crown, fleur-de-lis and the Sun King's rays
      const P = [['M80 296H920'], ['M110 296V156H150V296M850 296V156H890V296'], ['M104 156H156M844 156H896'], ['M118 156Q130 128 142 156M858 156Q870 128 882 156M126 132h8M866 132h8']];
      let bars = '', tips = '';
      for (let x = 170; x <= 830; x += 20) {
        const top = 196 - 66 * Math.sin(Math.PI * (x - 170) / 660);
        bars += `M${x} 290V${top.toFixed(1)}`; tips += `M${x - 4} ${(top + 2).toFixed(1)}L${x} ${(top - 9).toFixed(1)}L${x + 4} ${(top + 2).toFixed(1)}`;
      }
      P.push([bars], [tips, 'gold'], ['M150 282H850M150 214H850M150 204H850']);
      let sc = ''; for (let x = 180; x < 820; x += 40) sc += `M${x} 262q10-12 20 0q10 12 20 0`; P.push([sc, 'gold']);
      P.push(['M470 168a30 34 0 1 0 60 0a30 34 0 1 0-60 0', 'gold'], ['M500 192C492 180 493 164 500 154C507 164 508 180 500 192M500 186C488 186 482 178 486 168C490 174 495 176 498 182M500 186C512 186 518 178 514 168C510 174 505 176 502 182M490 190H510', 'gold'],
        ['M466 122L476 102L488 116L500 96L512 116L524 102L534 122Z', 'gold'], ['M500 86V70M478 92L468 78M522 92L532 78M462 108L446 102M538 108L554 102', 'gold']);
      return P;
    },
  };
  const sceneSVG = name => `<svg class="pa-scene" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${SCENES[name]().map(([d, cls], k) => `<path d="${d}"${cls ? ` class="${cls}"` : ''} pathLength="1" style="--k:${k}"/>`).join('')}</svg>`;

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const signLine = t => esc(t).replace(/\b(\d+)(er|e)\b/g, '$1<sup>$2</sup>').replace(/\bArrt\b/g, 'Arr<sup>t</sup>');
  function parisChapterHTML(x, n, st) {
    const orn = ['roofs', 'rose'].includes(x.ornament) || SCENES[x.ornament] ? x.ornament : '';
    return `
    <section class="paper chapter pa-ch${orn ? ' orn-' + orn : ''}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}"${toneAttr(x)}>
      ${orn === 'rose' ? '<div class="pa-pools" aria-hidden="true"><i></i><i></i><i></i></div><div class="pa-rose-wrap" aria-hidden="true"><svg class="pa-rose" viewBox="-100 -100 200 200"></svg></div>' : ''}
      ${orn === 'roofs' ? '<svg class="pa-roofs" aria-hidden="true"></svg>' : ''}
      ${SCENES[orn] ? sceneSVG(orn) : ''}
      <div class="pa-in">
        <div class="pa-no reveal">Chapitre ${ROMAN[n - 1] || n}</div>
        <div class="pa-sign reveal" style="--d:1">${x.kicker ? `<small>${signLine(x.kicker)}</small>` : ''}<b>${esc(x.title || '')}</b></div>
        ${x.caption ? `<p class="pa-text words">${words(x.caption)}</p>` : ''}
      </div>
    </section>`;
  }
  const seeded = n => { let v = n * 9301 + 49297; return () => (v = (v * 9301 + 49297) % 233280) / 233280; };
  // Haussmann rooftops: mansards with dormers, cornices, balconies, chimney stacks and pots; the tower behind.
  function drawRoofs(svg) {
    const rnd = seeded(+svg.closest('.chapter').dataset.seed || 1), b = svg.getBoundingClientRect(), W = 1000;
    const H = Math.round(W * Math.min(0.9, Math.max(0.2, (b.height || 300) / (b.width || 1000))));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const f = v => v.toFixed(1);
    // the tower, far off on the right
    const cx = W * 0.74, top = H * 0.04, base = H;
    let tw = `M${f(cx - H * 0.2)},${base} Q${f(cx - H * 0.05)},${f(H * 0.55)} ${f(cx - 4)},${f(H * 0.16)} L${f(cx)},${f(top)} L${f(cx + 4)},${f(H * 0.16)} Q${f(cx + H * 0.05)},${f(H * 0.55)} ${f(cx + H * 0.2)},${base}`;
    tw += ` M${f(cx - H * 0.13)},${base} Q${f(cx)},${f(base - H * 0.2)} ${f(cx + H * 0.13)},${base}`;
    for (const [y, half] of [[0.66, 0.1], [0.42, 0.045], [0.2, 0.012]]) tw += ` M${f(cx - H * half - 6)},${f(H * y)} L${f(cx + H * half + 6)},${f(H * y)}`;
    for (let k = 0; k < 6; k++) { const y1 = H * (0.66 + k * 0.055), y2 = y1 + H * 0.055, hw = H * (0.1 + k * 0.016); tw += ` M${f(cx - hw)},${f(y1)} L${f(cx + hw)},${f(y2)} M${f(cx + hw)},${f(y1)} L${f(cx - hw)},${f(y2)}`; }
    let out = `<path class="tower" d="${tw}" pathLength="1" style="--k:0"/>`, x = -30, k = 1;
    while (x < W + 30) {
      const w = 80 + rnd() * 120, wallH = H * (0.26 + rnd() * 0.2), mans = H * (0.1 + rnd() * 0.06), inset = 10 + rnd() * 8;
      const yW = H - wallH, yR = yW - mans;
      let d = `M${f(x)},${H} L${f(x)},${f(yW)} L${f(x + inset)},${f(yR)} L${f(x + w - inset)},${f(yR)} L${f(x + w)},${f(yW)} L${f(x + w)},${H}`;
      d += ` M${f(x - 4)},${f(yW)} L${f(x + w + 4)},${f(yW)}`;                                   // cornice
      for (const fy of [0.3, 0.72]) d += ` M${f(x + 5)},${f(yW + wallH * fy)} L${f(x + w - 5)},${f(yW + wallH * fy)}`;   // balconies
      const nd = Math.max(1, Math.floor((w - 2 * inset) / 30));
      for (let j = 0; j < nd; j++) {                                                              // dormers
        const dx = x + inset + (w - 2 * inset) * (j + 0.5) / nd - 5, h = mans * 0.62;
        d += ` M${f(dx)},${f(yW - 2)} L${f(dx)},${f(yW - h)} Q${f(dx + 5)},${f(yW - h - 7)} ${f(dx + 10)},${f(yW - h)} L${f(dx + 10)},${f(yW - 2)}`;
      }
      for (let c = 0, nc = rnd() < 0.4 ? 2 : 1; c < nc; c++) {                                     // chimney stacks + pots
        const cw = 16 + rnd() * 16, cxs = x + inset + rnd() * (w - 2 * inset - cw), ch = 14 + rnd() * 16;
        d += ` M${f(cxs)},${f(yR)} L${f(cxs)},${f(yR - ch)} L${f(cxs + cw)},${f(yR - ch)} L${f(cxs + cw)},${f(yR)}`;
        for (let q = 0, nq = Math.max(2, Math.round(cw / 6)); q < nq; q++) { const px = cxs + 2 + q * (cw - 4) / nq; d += ` M${f(px)},${f(yR - ch)} L${f(px)},${f(yR - ch - 6)} L${f(px + 3)},${f(yR - ch - 6)} L${f(px + 3)},${f(yR - ch)}`; }
      }
      // a filled silhouette first, so the tower behind doesn't show through the houses
      out += `<path class="occ" d="M${f(x)},${H} L${f(x)},${f(yW)} L${f(x + inset)},${f(yR)} L${f(x + w - inset)},${f(yR)} L${f(x + w)},${f(yW)} L${f(x + w)},${H}Z"/><path d="${d}" pathLength="1" style="--k:${k++}"/>`;
      x += w;
    }
    svg.innerHTML = out;
  }
  // Rose window: stone tracery holding leaded glass — each lancet is cut into small panes, mostly blue and
  // ruby with a few gold / green / violet ones, dark lead between them. The glass lights up lancet by
  // lancet, sweeping round, when the chapter scrolls in.
  function drawRose(svg) {
    const rnd = seeded(+svg.closest('.chapter').dataset.seed || 4), TAU = Math.PI * 2;
    const P = (r, a) => `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
    const BLUE = ['#1d3a96', '#2549b0', '#2f5cc8', '#18307c'], RUBY = ['#9e1b36', '#b8263f', '#86152d'];
    const ACC = ['#d9a238', '#2b7d57', '#5b3594', '#c98a2e'];
    const pick = base => rnd() < 0.16 ? ACC[(rnd() * ACC.length) | 0] : base[(rnd() * base.length) | 0];
    const sector = (r1, r2, a1, a2) => `M${P(r1, a1)} L${P(r2, a1)} A${r2} ${r2} 0 0 1 ${P(r2, a2)} L${P(r1, a2)} A${r1} ${r1} 0 0 0 ${P(r1, a1)}Z`;
    let out = '';
    const cell = (d, fill, k) => { out += `<path class="g" d="${d}" fill="${fill}" style="--k:${k}"/>`; };
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU - TAU / 4, da = TAU / 12 * 0.38, base = i % 2 ? RUBY : BLUE;
      const rs = [30, 38, 46, 54, 61, 67], as = [a - da, a - da / 3, a + da / 3, a + da];
      for (let u = 0; u < rs.length - 1; u++) for (let v = 0; v < 3; v++) cell(sector(rs[u], rs[u + 1], as[v], as[v + 1]), pick(base), i);
      const c = P(75, a);                                                   // outer roundel: four quarters
      for (let q = 0; q < 4; q++) { const [cx, cy] = c.split(',').map(Number), q1 = q / 4 * TAU, q2 = (q + 1) / 4 * TAU;
        cell(`M${cx},${cy} L${(cx + Math.cos(q1) * 7).toFixed(2)},${(cy + Math.sin(q1) * 7).toFixed(2)} A7 7 0 0 1 ${(cx + Math.cos(q2) * 7).toFixed(2)},${(cy + Math.sin(q2) * 7).toFixed(2)}Z`, pick(i % 2 ? BLUE : RUBY), i); }
      const a3 = (i + 0.5) / 12 * TAU - TAU / 4, c3 = P(84, a3).split(',').map(Number);   // small roundels between
      cell(`M${c3[0] - 4.5},${c3[1]} a4.5,4.5 0 1,0 9,0 a4.5,4.5 0 1,0 -9,0`, pick(BLUE), i);
    }
    for (let i = 0; i < 16; i++) cell(sector(9, 22, i / 16 * TAU, (i + 1) / 16 * TAU), pick(i % 2 ? BLUE : RUBY), 12);   // centre
    let tr = 'M96,0 A96 96 0 1,0 -96,0 A96 96 0 1,0 96,0 M90,0 A90 90 0 1,0 -90,0 A90 90 0 1,0 90,0 M30,0 A30 30 0 1,0 -30,0 A30 30 0 1,0 30,0 M22,0 A22 22 0 1,0 -22,0 A22 22 0 1,0 22,0 M9,0 A9 9 0 1,0 -9,0 A9 9 0 1,0 9,0';
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU - TAU / 4; tr += ` M${P(30, a)} L${P(90, a)}`; }
    svg.innerHTML = `<defs><radialGradient id="rose-glow-${svg.closest('.chapter').dataset.seed}"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".55" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
      `<g class="glass-in">${out}</g><circle class="shine" r="90" fill="url(#rose-glow-${svg.closest('.chapter').dataset.seed})"/><path class="tracery" d="${tr}"/>`;
  }
  // Sparkling lights (the Eiffel Tower's hourly glitter): small flashes scattered over the photo; once the
  // photo has loaded, flashes that landed on dark sky are dropped so they sit on the lit structure.
  function sparkleHTML(ph) {
    const rnd = seeded([...String(ph.id || 'x')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 233280, 7));
    let s = '';
    for (let i = 0; i < 140; i++) s += `<i style="left:${(rnd() * 100).toFixed(2)}%;top:${(rnd() * 100).toFixed(2)}%;--s:${(0.45 + rnd() * 0.9).toFixed(2)};animation-duration:${(1.6 + rnd() * 2.6).toFixed(2)}s;animation-delay:${(-rnd() * 5).toFixed(2)}s"></i>`;
    return `<div class="sparkle" aria-hidden="true" data-thumb="${esc(ph.thumb || '')}">${s}</div>`;
  }
  function placeSparkles(el) {
    const src = el.dataset.thumb, im = $('img', el.parentNode); if (!src || !im) return;
    const t = new Image(); t.src = src;
    t.onload = () => {
      const cv = document.createElement('canvas'), w = 96, h = Math.max(8, Math.round(96 * t.naturalHeight / t.naturalWidth));
      cv.width = w; cv.height = h; const ctx = cv.getContext('2d'); ctx.drawImage(t, 0, 0, w, h);
      let d; try { d = ctx.getImageData(0, 0, w, h).data; } catch (e) { return; }
      const r = el.getBoundingClientRect(), s = Math.max(r.width / w, r.height / h), fp = (im.style.objectPosition || '50% 50%').split(' ').map(parseFloat);
      const ox = (r.width - w * s) * (fp[0] || 50) / 100, oy = (r.height - h * s) * (fp[1] || 50) / 100;
      // keep the brighter ~60 % of the spots (relative to this photo), never ones on near-black
      const lum = $$('i', el).map(i => {
        const u = Math.floor((parseFloat(i.style.left) / 100 * r.width - ox) / s), v = Math.floor((parseFloat(i.style.top) / 100 * r.height - oy) / s);
        const k = (Math.min(h - 1, Math.max(0, v)) * w + Math.min(w - 1, Math.max(0, u))) * 4;
        return [i, d[k] * 0.3 + d[k + 1] * 0.55 + d[k + 2] * 0.15];
      });
      const sorted = lum.map(x => x[1]).sort((a, b) => a - b), cut = Math.max(45, sorted[Math.floor(sorted.length * 0.4)] || 0);
      lum.forEach(([i, l]) => { if (l < cut) i.remove(); });
    };
  }
  // ---- Chinese page styles: 徽州 (huizhou) and 北京 (beijing) ----
  // Same building blocks as Paris (tones, line-drawn scenes, doodles); each has its own chapter opening.
  const DRAW_THEMES = new Set(['paris', 'huizhou', 'beijing']);   // pages where doodles / scenes are drawn
  Object.assign(DOODLES, {
    // a fish lantern on its pole
    fish: ['M100 196V128', 'M40 96C64 64 128 60 158 92C128 122 64 124 40 96Z', 'M40 96L18 74M40 96L16 120M18 74Q30 96 16 120',
      'M150 86a5 5 0 1 0 0.1 0', 'M70 78q8 8 0 16q8 8 0 16M88 74q8 10 0 20q8 10 0 20M106 74q8 10 0 20q8 10 0 20M124 78q8 8 0 16q8 8 0 16',
      'M96 68Q104 50 118 52Q110 62 112 70', 'M100 124L100 128M92 128H108', 'M60 150q4-6 0-12M140 146q4-6 0-12M76 160q4-6 0-12'],
    // a round red lantern with tassel
    lantern: ['M100 6V26', 'M86 26H114V34H86Z', 'M100 34C60 34 50 70 52 92C54 116 70 140 100 140C130 140 146 116 148 92C150 70 140 34 100 34Z',
      'M100 34C82 50 78 116 100 140M100 34C118 50 122 116 100 140M100 34C70 44 62 120 100 140M100 34C130 44 138 120 100 140',
      'M86 140H114V148H86Z', 'M92 148V186M100 148V192M108 148V186'],
    // auspicious cloud scroll (祥云)
    cloud: ['M30 120C30 96 56 88 70 102C72 74 112 70 120 96C134 80 164 90 160 112C176 114 178 136 160 140H44C32 140 26 130 30 120Z',
      'M70 102C76 112 72 122 62 122C54 122 52 112 60 110', 'M120 96C118 110 128 118 138 112', 'M60 140q20 18 40 0q20 18 40 0'],
  });
  Object.assign(SCENES, {
    huiwalls() {   // 马头墙: white walls stepping down in tiers, each tier capped with dark tiles; a door and small windows; hills behind
      const P = [['M0 120Q120 60 240 100T480 84T720 96T1000 70', 'tower'], ['M0 150Q160 110 320 136T640 124T1000 112', 'tower'], ['M40 296H960']];
      const house = (x, w, h, steps) => {
        let d = `M${x} 296V${296 - h}`, tile = '';
        const sw = w / (steps * 2 + 1);
        let cx = x, cy = 296 - h;
        for (let i = 0; i < steps; i++) { tile += `M${cx - 6} ${cy}H${cx + sw + 6}M${cx - 4} ${cy - 6}H${cx + sw + 4}M${cx + sw / 2} ${cy - 6}l0 -8`; d += `H${cx + sw}V${cy - 26}`; cx += sw; cy -= 26; }
        tile += `M${cx - 6} ${cy}H${cx + sw + 6}M${cx - 4} ${cy - 6}H${cx + sw + 4}`; d += `H${cx + sw}`; cx += sw;
        for (let i = 0; i < steps; i++) { d += `V${cy + 26}`; cy += 26; tile += `M${cx - 6} ${cy}H${cx + sw + 6}M${cx - 4} ${cy - 6}H${cx + sw + 4}M${cx + sw / 2} ${cy - 6}l0 -8`; d += `H${cx + sw}`; cx += sw; }
        d += `V296`;
        return [d, tile];
      };
      const hs = [[90, 230, 120, 2], [300, 300, 150, 3], [620, 260, 130, 2]];
      for (const [x, w, h, s] of hs) { const [d, t] = house(x, w, h, s); P.push([d + 'Z', 'occ'], [d], [t]); }
      P.push(['M410 296V236A40 40 0 0 1 490 236V296M402 236H498M398 228H502', 'gold'], ['M330 220h18v22h-18zM560 214h18v22h-18zM690 230h16v20h-16zM160 236h16v20h-16z']);
      return P;
    },
    fishdance() {   // a fish lantern (鱼灯) carried at night, drawn from the photographs: a plump red carp with rows of
                    // round scales, spiky scalloped dorsal fins, a big ringed eye, curled tail lobes, held up on poles by
                    // bearers in loose robes; horse-head walls and hills behind, fireworks overhead
      const P = [['M0 112Q140 50 280 94T560 74T820 94T1000 64', 'tower'], ['M0 146Q180 108 360 132T720 120T1000 108', 'tower']];
      // horse-head walls (stepped gables), left and right
      const gable = (x0, w) => { const s = w / 6; return `M${x0} 252V206H${x0 + s}V194H${x0 + 2 * s}V182H${x0 + 4 * s}V194H${x0 + 5 * s}V206H${x0 + w}V252` +
        `M${x0 - 4} 206h${s + 8}M${x0 + s - 4} 194h${s + 8}M${x0 + 2 * s - 4} 182h${2 * s + 8}M${x0 + 4 * s - 4} 194h${s + 8}M${x0 + 5 * s - 4} 206h${s + 8}`; };
      P.push([gable(30, 150) + gable(200, 96) + gable(800, 120) + gable(930, 64), 'tower']);
      P.push(['M64 252V228h18v24M236 252V230h14v22M846 252V226h20v26', 'tower']);
      // fireworks: two bursts of short rays
      let fw = '';
      for (const [cx, cy, r] of [[190, 58, 30], [860, 46, 24], [700, 30, 14]]) {
        for (let k = 0; k < 14; k++) { const t = k / 14 * Math.PI * 2, c = Math.cos(t), si = Math.sin(t); fw += `M${(cx + c * r * 0.4).toFixed(1)} ${(cy + si * r * 0.4).toFixed(1)}L${(cx + c * r).toFixed(1)} ${(cy + si * r).toFixed(1)}`; }
      }
      P.push([fw, 'gold']);
      // the fish body (filled with the page colour first, so the hills don't show through it)
      const body = 'M330 142C390 100 450 80 520 82C600 84 670 98 706 122Q726 132 732 141Q724 153 706 164C650 192 580 202 510 198C440 194 380 180 330 160Z';
      P.push(['M262 94Q300 120 330 142L330 160Q296 180 258 210Q280 150 262 94Z', 'occ'], [body, 'occ'], [body, 'gold']);
      // scales: rows of round scales overlapping toward the tail
      const top = [[330, 142], [380, 112], [440, 92], [520, 82], [600, 86], [660, 98]], bot = [[330, 160], [400, 182], [470, 195], [520, 198], [600, 192], [660, 180]];
      const at = (pts, x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };
      let sc = '';
      for (let x = 366, col = 0; x <= 640; x += 17, col++) {
        const t = at(top, x) + 9, bt = at(bot, x) - 7, r = 9;
        for (let y = t + (col % 2 ? 7.5 : 0); y <= bt - r; y += 15) sc += `M${x} ${(y - r).toFixed(1)}a${r} ${r} 0 0 0 0 ${2 * r}`;
      }
      P.push([sc, 'gold']);
      // head: gill line, ringed eye, open mouth with curled lips, a barbel
      P.push(['M654 102Q638 140 656 184', 'gold'], ['M690 122a12 12 0 1 0 0.1 0M690 128a6 6 0 1 0 0.1 0', 'gold'],
        ['M732 141q-12 4-22 1M731 139q9-5 5-13q-5-3-8 2M714 152q12 12 26 8q7-3 4-10', 'gold']);
      // dorsal fins: two crests of spikes, the tips swept back, joined by a scalloped edge
      const fin = (x0, x1, h) => { let d = `M${x0} ${at(top, x0).toFixed(1)}`; const n = 5, w = (x1 - x0) / n;
        for (let i = 0; i < n; i++) { const xa = x0 + i * w, xb = xa + w; d += `L${(xa + w * 0.15).toFixed(1)} ${(at(top, xa) - h).toFixed(1)}Q${(xa + w * 0.7).toFixed(1)} ${(at(top, xa) - h * 0.35).toFixed(1)} ${xb.toFixed(1)} ${at(top, xb).toFixed(1)}`; }
        return d; };
      P.push([fin(410, 500, 40) + fin(530, 620, 34), 'gold']);
      // tail: upper and lower lobes ending in curls, with rays; small belly fins
      P.push(['M330 142C314 126 292 106 264 94Q252 90 256 102Q264 108 268 100M264 94Q280 124 292 150Q276 180 258 210Q252 222 264 220Q270 212 262 208M258 210C284 196 308 178 330 160', 'gold'],
        ['M330 150L276 108M330 150L290 150M330 150L274 194', 'gold'], ['M600 182q-12 22-34 28q8-14 6-30M430 190q-8 18-26 24q6-10 4-22', 'gold']);
      // bearers walking right, each holding a pole up to the belly
      let men = '';
      for (const x of [396, 512, 618]) {
        const px = x + 10, py = at(bot, px);
        men += `M${px} ${py.toFixed(1)}V236`;                                   // pole
        men += `M${x - 7} 244a7 7 0 1 0 14 0a7 7 0 1 0-14 0`;                   // head
        men += `M${x - 4} 252L${x - 15} 288H${x + 13}L${x + 5} 252Z`;            // robe
        men += `M${x + 2} 256L${px} 238M${x - 2} 258L${x - 12} 272`;             // arms: one up to the pole
        men += `M${x - 7} 288l-7 9M${x + 6} 288l9 8`;                            // feet mid-stride
      }
      P.push([men]);
      P.push(['M20 297H980'], ['M300 293h40M420 293h60M560 293h30M680 293h50', 'tower']);
      return P;
    },
    eaves() {   // a palace hall, front view: hip roof with upturned eaves, ridge ornaments, roof beasts on the corners,
                // bracket sets, columns, lattice doors and a stone terrace with steps
      const P = [];
      P.push(['M330 70H670', 'gold'], ['M330 70q-6-26-22-30q10 14 2 30M670 70q6-26 22-30q-10 14-2 30', 'gold']);
      P.push(['M330 70Q262 118 172 146Q152 150 140 136M670 70Q738 118 828 146Q848 150 860 136']);
      P.push(['M148 146Q500 176 852 146M166 156Q500 184 834 156']);
      let t = ''; for (let x = 346; x <= 654; x += 14) { const xb = 500 + (x - 500) * 2.05, yb = 166 + 8 * (1 - Math.abs(x - 500) / 160); t += `M${x} 74L${xb.toFixed(1)} ${yb.toFixed(1)}`; }
      P.push([t, 'tower']);
      let bs = '';
      for (let i = 0; i < 5; i++) {
        const u = 0.55 + i * 0.075;
        const lx = 330 - (330 - 172) * u, ly = 70 + (146 - 70) * Math.pow(u, 0.8) - 6, rx = 670 + (828 - 670) * u;
        bs += `M${lx.toFixed(1)} ${ly.toFixed(1)}q-4-9 2-12q4 0 4 5M${rx.toFixed(1)} ${ly.toFixed(1)}q4-9-2-12q-4 0-4 5`;
      }
      P.push([bs, 'gold']);
      let br = 'M196 186H804M196 194H804'; for (let x = 206; x <= 794; x += 28) br += `M${x} 186v8M${x - 6} 186h12`; P.push([br]);
      P.push(['M214 204H786M214 212H786', 'gold']);
      let c = ''; const cols = [230, 310, 400, 455, 545, 600, 690, 770]; for (const x of cols) c += `M${x} 212V276M${x + 8} 212V276`; P.push([c]);
      let dr = ''; for (const [x0, x1] of [[408, 455], [463, 545], [553, 600]]) { dr += `M${x0} 220H${x1}V270H${x0}Z`; for (let y = 226; y < 266; y += 8) dr += `M${x0 + 4} ${y}H${x1 - 4}`; for (let x = x0 + 8; x < x1; x += 10) dr += `M${x} 222V244`; }
      P.push([dr, 'tower']);
      P.push(['M184 276H816M172 284H828M160 292H840'], ['M444 292L456 276M556 292L544 276M462 292V278M538 292V278', 'tower']);
      return P;
    },
  });
  // ink-wash mountains: three soft ridges, darker in front, fading into mist
  function inkHills(seed) {
    const rnd = seeded(seed * 3 + 11);
    const ridge = (base, amp, k) => {
      let d = `M0 300L0 ${base}`;
      for (let x = 0; x <= 1000; x += 25) {
        const y = base - amp * (0.5 + 0.5 * Math.sin(x / (90 + k * 30) + rnd() * 0.6 + k)) - amp * 0.35 * Math.sin(x / 37 + k * 2);
        d += ` L${x} ${y.toFixed(1)}`;
      }
      return d + ' L1000 300Z';
    };
    return `<svg class="hz-hills" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"><defs>${[0, 1, 2].map(k => `<linearGradient id="hzg${seed}-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity="${[0.16, 0.24, 0.36][k]}"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`).join('')}</defs>${
      [[150, 70], [190, 60], [230, 50]].map(([b, a], k) => `<path class="l${k}" d="${ridge(b, a, k)}" fill="url(#hzg${seed}-${k})"/>`).join('')}</svg>`;
  }
  // 徽州 (zen): a nearly empty wall. The chapter's characters stand huge and almost invisible on the right,
  // like a name worn into whitewash; one ink line is drawn across (a roof ridge, a horizon); a drop of ink
  // blooms slowly behind the title; a tiny red seal carries the number. A film-edge line runs along the top.
  function brushLine(n) {
    const rnd = seeded(n * 5 + 3); let d = 'M0 30';
    for (let x = 50; x <= 1000; x += 50) d += ` L${x} ${(30 + (rnd() - 0.5) * 5 + Math.sin(x / 160 + n) * 3).toFixed(1)}`;
    return d;
  }
  function huizhouChapterHTML(x, n, st) {
    const orn = SCENES[x.ornament] ? x.ornament : '', t = String(x.title || '');
    return `
    <section class="paper chapter hz-ch${orn ? ' orn-' + orn : ''}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}"${toneAttr(x)}>
      <div class="hz-ghost" aria-hidden="true">${esc(x.zhTitle || t)}</div>
      <i class="hz-drop" aria-hidden="true"></i>
      <svg class="hz-ridge" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="${brushLine(n)}" pathLength="1"/></svg>
      ${orn ? sceneSVG(orn) : ''}
      <div class="hz-meta reveal"><span>Ch. ${pad2(n)} / ${pad2(chTotal)}</span><i></i><span>${esc(x.zhTitle || t)}</span><i></i><span>${esc(x.zhTitle && x.zhTitle !== t ? t : x.kicker || '')}</span></div>
      <div class="hz-in${isCJK(t) ? '' : ' latin'}">
        <div class="hz-seal reveal"><span>${NUMERALS[n - 1] || n}</span></div>
        ${t ? `<h2 class="hz-title${isCJK(t) ? '' : ' latin'} reveal" style="--d:1">${esc(t)}</h2>` : ''}
        <div class="hz-side">
          ${x.kicker ? `<div class="hz-kicker reveal" style="--d:2">${esc(x.kicker)}</div>` : ''}
          ${x.caption ? `<p class="hz-text words">${words(x.caption)}</p>` : ''}
        </div>
      </div>
    </section>`;
  }
  // 北京 (zen): everything hangs on the central axis — a hairline down the middle of the page. A chapter
  // title is split across it (紫 | 禁), the halves sliding in from either side to meet; a small vermilion seal
  // sits on the line; the passage is centred beneath. Ornaments: "studs" (the gate's 9 × 9, as fine dots) or a scene.
  function beijingChapterHTML(x, n, st) {
    const orn = x.ornament === 'studs' || SCENES[x.ornament] ? x.ornament : '';
    const cjk = isCJK(x.title), ch = [...String(x.title || '')], h = cjk && ch.length > 1 ? Math.floor(ch.length / 2) : 0;
    return `
    <section class="paper chapter bj-ch${orn ? ' orn-' + orn : ''}${h ? '' : ' one'}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}"${toneAttr(x)}>
      ${SCENES[orn] ? sceneSVG(orn) : ''}
      <div class="bj-meta reveal"><span>第${NUMERALS[n - 1] || n}</span><span>Ch. ${pad2(n)} / ${pad2(chTotal)}</span></div>
      <i class="bj-ax grow"></i>
      ${orn === 'studs' ? `<div class="bj-studs" aria-hidden="true">${Array.from({ length: 81 }, (v, i) => `<i style="--i:${(i % 9) + Math.floor(i / 9)}"></i>`).join('')}</div><i class="bj-ax"></i>` : ''}
      <h2 class="bj-gate${cjk ? '' : ' latin'}">${h ? `<span class="l">${esc(ch.slice(0, h).join(''))}</span><span class="r">${esc(ch.slice(h).join(''))}</span>` : `<span class="c">${esc(ch.join(''))}</span>`}</h2>
      <i class="bj-ax"></i>
      <div class="bj-seal reveal"><span>${NUMERALS[n - 1] || n}</span></div>
      <div class="bj-side">
        ${x.kicker ? `<div class="bj-kicker reveal">${esc(x.kicker)}</div>` : ''}
        ${x.caption ? `<p class="bj-text words">${words(x.caption)}</p>` : ''}
      </div>
      <i class="bj-ax grow"></i>
    </section>`;
  }
  // Photo effects for night festivals: "embers" (warm sparks drifting up, CSS only) and "fireworks"
  // (bursts drawn on a canvas, only while the photo is on screen)
  function emberHTML(ph) {
    const rnd = seeded([...String(ph.id || 'e')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 233280, 3));
    let s = '';
    for (let i = 0; i < 26; i++) s += `<i style="left:${(rnd() * 100).toFixed(1)}%;--s:${(0.5 + rnd()).toFixed(2)};--x:${((rnd() - 0.5) * 60).toFixed(0)}px;animation-duration:${(7 + rnd() * 8).toFixed(1)}s;animation-delay:${(-rnd() * 14).toFixed(1)}s"></i>`;
    return `<div class="embers" aria-hidden="true">${s}</div>`;
  }
  const fireIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    const fw = e.target._fw; if (!fw) return; fw.on = e.isIntersecting; if (fw.on && !fw.raf) fw.raf = requestAnimationFrame(fw.step);
  }), { threshold: 0.2 }) : null;
  function startFireworks(cv) {
    if (reduceMotion || !fireIO) return;
    const ctx = cv.getContext('2d'), dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const parts = [], cols = [[255, 214, 140], [255, 160, 96], [255, 244, 220], [255, 110, 80]];
    let last = 0, next = 0;
    const fw = { on: false, raf: 0 };
    fw.step = t => {
      fw.raf = 0; if (!fw.on || !cv.isConnected) { ctx.clearRect(0, 0, cv.width, cv.height); parts.length = 0; return; }
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const dt = Math.min(50, t - last || 16) / 1000; last = t;
      if (t > next) {   // a new burst somewhere in the sky
        const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.1 + Math.random() * 0.35), c = cols[(Math.random() * cols.length) | 0], n = 70;
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, v = 60 + Math.random() * 110; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c }); }
        next = t + 900 + Math.random() * 1600;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += 60 * dt; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.55;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${(p.life * 0.9).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.1 + p.life * 1.4, 0, Math.PI * 2); ctx.fill();
      }
      fw.raf = requestAnimationFrame(fw.step);
    };
    cv._fw = fw; fireIO.observe(cv);
  }
  // 彩云之南 (zen): one soft cloud of colour drifts behind each chapter — the cloud of that hour, in the chapter's
  // accent colour — and a single 祥云 wisp is drawn across in one stroke. A small coloured dot carries the
  // number; the title stands vertically; the ornaments (contour lines, prayer flags, tie-dye rings) are kept faint.
  function cyRings(n) {
    const rnd = seeded(n * 7 + 5); let d = '';
    for (let k = 1; k <= 8; k++) {
      const r = k * 34; let p = '';
      for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, rr = r * (1 + 0.015 * Math.sin(t * 5 + k + rnd())); p += (a ? 'L' : 'M') + (300 + Math.cos(t) * rr).toFixed(1) + ' ' + (300 + Math.sin(t) * rr).toFixed(1); }
      d += `<path d="${p}Z" stroke-dasharray="${k % 3 ? '3 6' : '0 7'}" stroke-width="${k % 3 ? 1.4 : 2.6}"/>`;
    }
    return `<svg class="cy-rings" viewBox="0 0 600 600" aria-hidden="true"><circle cx="300" cy="300" r="5"/>${d}</svg>`;
  }
  function caiyunChapterHTML(x, n, st) {
    const orn = ['flags', 'shibori'].includes(x.ornament) ? x.ornament : x.ornament === 'none' ? '' : 'contour', t = String(x.title || '');
    return `
    <section class="paper chapter cy-ch${orn ? ' orn-' + orn : ''}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}"${toneAttr(x)}>
      <i class="cy-cloud" aria-hidden="true"></i><i class="cy-cloud b" aria-hidden="true"></i>
      ${orn === 'contour' ? '<svg class="contour" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>' : ''}
      ${orn === 'flags' ? flagsHTML() : ''}${orn === 'shibori' ? cyRings(n) : ''}
      <svg class="cy-wisp" viewBox="0 0 1000 160" aria-hidden="true"><path pathLength="1" d="M40 112C180 112 260 72 400 84S640 122 760 94C840 76 884 42 852 24C828 10 798 28 810 50C820 66 844 60 842 46"/><path pathLength="1" d="M140 132C300 128 420 108 560 116S760 134 870 116"/></svg>
      <div class="cy-meta reveal"><span>Ch. ${pad2(n)} / ${pad2(chTotal)}</span><i></i><span>${esc(x.kicker || '')}</span></div>
      <div class="cy-in">
        <div class="cy-dot reveal"><span>${NUMERALS[n - 1] || n}</span></div>
        ${t ? `<h2 class="cy-title reveal" style="--d:1">${esc(t)}</h2>` : ''}
        <div class="cy-side">
          ${x.kicker ? `<div class="cy-kicker reveal" style="--d:2">${esc(x.kicker)}</div>` : ''}
          ${x.caption ? `<p class="cy-text words">${words(x.caption)}</p>` : ''}
        </div>
      </div>
    </section>`;
  }
  // ---------- 时空集 "Spatial Album" (themes in SPATIAL): the 时空画廊 room inside an album ----------
  // First made for 新疆. A page style of this family = a colour journey of tones, a textile strip from the place beside
  // each chapter title (ikat / seigaiha / cross-stitch), photographs hung in the room that turn towards you, and the
  // air of each chapter on a canvas behind the page (Xj). Add a place: tones, a strip function, an entry in SPATIAL,
  // a var block + title colour in spatial.css, the backstage option.
  // Each chapter opening is a short flight: the chapter's photographs hang in depth around its title and scrolling
  // flies you through them (a pinned section; site.js → Xj). Then the photographs settle into the page, framed,
  // turning towards you as they pass. Along the title runs a strip of 艾德莱斯 (atlas) ikat — the silk of
  // Xinjiang, woven from threads dyed in bands so every motif has stepped, feathered edges. The air changes per
  // chapter (data-air): snow on the road, blown sand, glints on the lakes, warm motes in the willows, petals.
  let xjFlights = new Map();   // chapter text block → the photographs that follow it (set in projectHTML)
  function ikatSVG(seed) {
    const rnd = seeded(seed * 7 + 3), H = 640, W = 36;
    let out = '', y = 8, k = 0;
    while (y < H - 40) {
      const h = 46 + rnd() * 40, cls = k++ % 3 === 1 ? 'b' : 'a';
      // one motif: a stepped diamond drawn as woven rows; each row is shifted a little, as the dyed warp drifts
      for (let r = 0; r < h; r += 3) {
        const t = r / h, half = (t < .5 ? t : 1 - t) * 2 * (W / 2 - 2) * (0.82 + rnd() * 0.3);
        const off = (rnd() - 0.5) * 3.2;
        if (half > 0.8) out += `<rect class="${cls}" x="${(W / 2 - half + off).toFixed(1)}" y="${(y + r).toFixed(1)}" width="${(half * 2).toFixed(1)}" height="2.2"/>`;
        if (half > 6 && rnd() < 0.85) out += `<rect class="c" x="${(W / 2 - half * 0.38 + off).toFixed(1)}" y="${(y + r).toFixed(1)}" width="${(half * 0.76).toFixed(1)}" height="2.2"/>`;
      }
      y += h + 10 + rnd() * 10;
      if (rnd() < 0.5) { out += `<rect class="a" x="2" y="${y.toFixed(1)}" width="${W - 4}" height="1.4"/>`; y += 8; }
    }
    return `<svg class="xj-strip ikat" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // 青海波 seigaiha: rows of overlapping fans of concentric arcs (Japanese waves); now and then one in vermilion
  function seigaihaSVG(seed) {
    const rnd = seeded(seed * 11 + 7), W = 36, H = 640, R = 12;
    let out = '';
    for (let r = 0; r * 7 < H + R; r++) {
      const y = r * 7 + R;
      for (let c = -1; c < 3; c++) {
        const cx = c * 24 + (r % 2 ? 12 : 0), red = rnd() < 0.08 ? ' sa' : ' sb';
        out += `<circle class="c" cx="${cx}" cy="${y}" r="${R}"/>`;
        for (const k of [12, 8.4, 4.8]) out += `<circle class="ring${red}" cx="${cx}" cy="${y}" r="${k - 0.7}"/>`;
      }
    }
    return `<svg class="xj-strip seigaiha" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // Swiss cross-stitch: edelweiss stars and hearts stitched cell by cell between two dashed borders
  function stitchSVG(seed) {
    const S = 2.4, W = 15 * S, H = 640;
    const EDEL = ['....#....', '...###...', '.#..#..#.', '.##.#.##.', '#########', '.##.#.##.', '.#..#..#.', '...###...', '....#....'];
    const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
    let out = '', y = 2, k = seed;
    for (let r = 0; r * S < H; r += 2) out += `<rect class="b" x="0" y="${r * S}" width="${S - .4}" height="${S - .4}"/><rect class="b" x="${14 * S}" y="${r * S}" width="${S - .4}" height="${S - .4}"/>`;
    while (y * S < H - 30) {
      const m = k++ % 2 ? HEART : EDEL, cls = m === HEART ? 'a' : 'b';
      m.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '#') out += `<rect class="${m === EDEL && i === 4 && j === 4 ? 'a' : cls}" x="${(3 + i) * S}" y="${(y + j) * S}" width="${S - .4}" height="${S - .4}"/>`;
      }));
      y += m.length + 5;
    }
    return `<svg class="xj-strip stitch" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // 扎染 Bai tie-dye (大理周城): indigo cloth, white flowers of stitched dots where the thread kept the dye out — each
  // dot a little soft-edged, the rings never quite round
  function zharanSVG(seed) {
    const rnd = seeded(seed * 13 + 5), W = 36, H = 640;
    let out = `<rect class="a" x="0" y="0" width="${W}" height="${H}"/>`, y = 22;
    while (y < H - 20) {
      const cx = W / 2 + (rnd() - 0.5) * 3, big = rnd() < 0.55, R = big ? 11 : 7, n = big ? 12 : 8;
      for (let i = 0; i < n; i++) {   // the ring of stitched dots
        const a = i / n * 6.283 + rnd() * 0.2, rr = R + (rnd() - 0.5) * 1.6;
        out += `<circle class="c" cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(y + Math.sin(a) * rr).toFixed(1)}" r="${(1 + rnd() * 0.7).toFixed(1)}"/>`;
      }
      if (big) for (let i = 0; i < 5; i++) {   // petals inside
        const a = i / 5 * 6.283 + seed;
        out += `<ellipse class="c" cx="${(cx + Math.cos(a) * 4.4).toFixed(1)}" cy="${(y + Math.sin(a) * 4.4).toFixed(1)}" rx="2.6" ry="1.2" transform="rotate(${(a * 57.3).toFixed(0)} ${(cx + Math.cos(a) * 4.4).toFixed(1)} ${(y + Math.sin(a) * 4.4).toFixed(1)})"/>`;
      }
      out += `<circle class="c" cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 1.6 : 2.2}"/>`;
      y += R * 2 + 10 + rnd() * 10;
      if (rnd() < 0.4) { for (let x = 4; x < W - 2; x += 4.5) out += `<circle class="c" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="0.8"/>`; y += 12; }
    }
    return `<svg class="xj-strip zharan" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }

  // London: glen check (Prince of Wales check) — fine lines in groups of four, a solid band, a thin coloured overcheck
  function checkSVG(seed) {
    const W = 36, H = 640, P = 24;
    let out = '';
    for (let y = 0; y < H; y += 2) { const m = y % P; if (m < 8 && m % 4 === 0) out += `<rect class="b" x="0" y="${y}" width="${W}" height="1"/>`; else if (m >= 12 && m < 18) out += `<rect class="b" x="0" y="${y}" width="${W}" height="2" opacity=".5"/>`; }
    for (let x = 0; x < W; x += 2) { const m = (x + seed * 6) % P; if (m < 8 && m % 4 === 0) out += `<rect class="b" x="${x}" y="0" width="1" height="${H}"/>`; else if (m >= 12 && m < 18) out += `<rect class="b" x="${x}" y="0" width="2" height="${H}" opacity=".5"/>`; }
    for (let y = 20; y < H; y += 48) out += `<rect class="a" x="0" y="${y}" width="${W}" height=".9"/>`;
    out += `<rect class="a" x="${(seed * 13) % 30 + 3}" y="0" width=".9" height="${H}"/>`;
    return `<svg class="xj-strip check" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // South Downs: a fisherman's gansey — knitted diamonds with seed stitch inside, cables twisting between them
  function ganseySVG(seed) {
    const rnd = seeded(seed * 19 + 3), W = 36, H = 640;
    let out = '', y = 4, k = seed;
    for (let t = 0; t < H; t += 6) out += `<rect class="b" x="1" y="${t}" width="3" height="1.2"/><rect class="b" x="${W - 4}" y="${t}" width="3" height="1.2"/>`;
    while (y < H - 40) {
      if (k++ % 2) {   // a diamond, seed stitch inside
        out += `<path class="ring sb" d="M18 ${y}L31 ${y + 22}L18 ${y + 44}L5 ${y + 22}Z"/>`;
        for (let r = 6; r < 40; r += 5) { const half = (r < 22 ? r : 44 - r) * 0.55; for (let x = 18 - half + 2; x < 18 + half - 1; x += 4) if (rnd() < 0.9) out += `<rect class="b" x="${x.toFixed(1)}" y="${y + r}" width="1.4" height="1.4"/>`; }
        y += 50;
      } else {         // a cable: two strands crossing
        for (let c = 0; c < 2; c++) { const yy = y + c * 22; out += `<path class="ring sa" d="M11 ${yy}C11 ${yy + 11} 25 ${yy + 11} 25 ${yy + 22}M25 ${yy}C25 ${yy + 8} 21 ${yy + 9} 19.5 ${yy + 10}M16.5 ${yy + 12}C15 ${yy + 13} 11 ${yy + 14} 11 ${yy + 22}"/>`; }
        y += 50;
      }
    }
    return `<svg class="xj-strip gansey" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // 苏州: 宋锦 Song brocade (八达晕) — octagons with a round flower inside, small squares turned on the corner between them
  function songjinSVG(seed) {
    const W = 36, H = 640, S = 36;
    let out = '';
    for (let r = 0; r * S < H; r++) {
      const y = r * S;
      out += `<path class="ring sb" d="M11 ${y + 1}H25L35 ${y + 11}V${y + 25}L25 ${y + 35}H11L1 ${y + 25}V${y + 11}Z"/>`;
      out += (r + seed) % 3 === 0 ? `<path class="a" d="${flower(18, y + 18, .62)}"/>` : `<circle class="ring sa" cx="18" cy="${y + 18}" r="6"/><circle class="b" cx="18" cy="${y + 18}" r="1.6"/>`;
      out += `<path class="b" d="M0 ${y + 32}L4 ${y + 36}L0 ${y + 40}ZM36 ${y + 32}L32 ${y + 36}L36 ${y + 40}Z"/>`;
    }
    return `<svg class="xj-strip songjin" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // Astra: a strip of star chart — stars by brightness, a few joined into figures, and rings of radio waves now and then
  function starmapSVG(seed) {
    const rnd = seeded(seed * 23 + 11), W = 36, H = 640;
    let out = '', prev = null;
    for (let i = 0; i < 70; i++) {
      const x = 3 + rnd() * 30, y = rnd() * H, r = rnd() < 0.15 ? 1.6 : 0.5 + rnd() * 0.7;
      out += `<circle class="${r > 1.2 ? 'a' : 'b'}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
      if (r > 1.2 && prev && Math.abs(prev[1] - y) < 90) out += `<path class="ring sb" d="M${prev[0].toFixed(1)} ${prev[1].toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}"/>`;
      if (r > 1.2) prev = [x, y];
    }
    for (let y = 60 + seed * 30; y < H; y += 190) for (const k of [5, 10, 15]) out += `<path class="ring sa" d="M${18 - k} ${y}A${k} ${k} 0 0 1 ${18 + k} ${y}"/>`;
    return `<svg class="xj-strip starmap" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }
  // 灵隐寺 窗棂: the temple's wooden lattice windows — 步步锦 frets cell after cell, now and then a lotus in a round panel
  function latticeSVG(seed) {
    const rnd = seeded(seed * 17 + 9), W = 36, H = 640, S = 36;
    let out = '';
    const line = (x1, y1, x2, y2, cls) => `<line class="ring ${cls || 'sb'}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    out += line(1, 0, 1, H) + line(W - 1, 0, W - 1, H);
    for (let r = 0; r * S < H; r++) {
      const y = r * S;
      out += line(1, y, W - 1, y);
      if (r % 4 === 2) {   // a round panel with a lotus
        out += `<circle class="ring sb" cx="18" cy="${y + 18}" r="13"/>`;
        for (const [a, l] of [[-90, 8], [-140, 6.5], [-40, 6.5]]) {
          const t = a / 57.3, cx = 18 + Math.cos(t) * l * 0.5, cy = y + 21 + Math.sin(t) * l * 0.5;
          out += `<ellipse class="a" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(l * 0.32).toFixed(1)}" ry="${(l * 0.62).toFixed(1)}" transform="rotate(${a + 90} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`;
        }
        out += `<rect class="a" x="11" y="${y + 24}" width="14" height="1.6"/>`;
        continue;
      }
      // 步步锦: short bars stepping in from the frame, rotated a quarter turn cell by cell
      const flip = (r + seed) % 2, k = 5 + Math.round(rnd() * 2);
      if (flip) {
        out += line(1, y + 12, 24, y + 12) + line(12, y + 24, W - 1, y + 24) + line(12, y + 12, 12, y + 24) + line(24, y + 12, 24, y + 24);
        out += line(k + 1, y, k + 1, y + 12) + line(W - k - 1, y + 24, W - k - 1, y + S);
      } else {
        out += line(12, y + 1, 12, y + S) + line(24, y, 24, y + S - 1) + line(12, y + 12, 24, y + 12) + line(12, y + 24, 24, y + 24);
        out += line(1, y + k + 6, 12, y + k + 6) + line(24, y + S - k - 6, W - 1, y + S - k - 6);
      }
      if (rnd() < 0.18) out += `<rect class="a" x="${flip ? 16 : 16}" y="${y + 16}" width="4" height="4"/>`;
    }
    return `<svg class="xj-strip lattice" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }

  // 西行: 邦典, the striped woven apron, with the crosses of 氆氇 cloth, the round beam-ends of the red eaves and now and then
  // the endless knot that is sewn on the black curtains of the palace in Lhasa
  function pangdenSVG(seed) {
    const rnd = seeded(seed * 19 + 5), W = 36, H = 640;
    let out = '', y = 4, k = seed;
    while (y < H) {
      for (let n = 5 + Math.floor(rnd() * 4); n--;) {   // stripes of uneven width
        const h = 1.6 + rnd() * 4.6; out += `<rect class="${rnd() < .42 ? 'a' : 'b'}" x="1" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}"/>`; y += h + 1.6 + rnd() * 1.4;
      }
      y += 3;
      if (k % 3 === 0) {   // the endless knot
        const cy = y + 17, at = (u, v) => `${(18 + (u + v) * .707).toFixed(1)} ${(cy + (u - v) * .707).toFixed(1)}`; let d = '';
        for (const o of [-6, 0, 6]) d += `M${at(-9, o)}L${at(9, o)}M${at(o, -9)}L${at(o, 9)}`;
        for (const e of [-9, 9]) d += `M${at(e, e < 0 ? 0 : -6)}Q${at(e * 1.45, e < 0 ? 3 : -3)} ${at(e, e < 0 ? 6 : 0)}M${at(e < 0 ? 0 : -6, e)}Q${at(e < 0 ? 3 : -3, e * 1.45)} ${at(e < 0 ? 6 : 0, e)}`;
        out += `<path class="ring sa" d="${d}"/>`; y += 38;
      } else if (k % 3 === 1) {   // crosses
        for (const [x, c] of [[9, 'a'], [27, 'b']]) out += `<path class="${c}" d="M${x - 1.6} ${y + 1}h3.2v4.4h4.4v3.2h-4.4v4.4h-3.2v-4.4h-4.4v-3.2h4.4Z"/>`;
        y += 17;
      } else { for (const x of [6, 18, 30]) out += `<circle class="b" cx="${x}" cy="${y + 5}" r="3.4"/>`; y += 14; }   // beam-ends
      k++;
    }
    return `<svg class="xj-strip pangden" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${out}</svg>`;
  }

  // 时空集 line drawings (chapter "sketch"): one small single-line drawing per chapter, of something in its photographs,
  // drawn in beside the title as the chapter scrolls in. 200×200; [path, 'a'] = drawn in the chapter's accent colour.
  const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const flower = (x, y, s = 1) => [0, 1, 2, 3, 4].map(i => { const a = i * 1.2566 - 1.57; return ring(+(x + Math.cos(a) * 5 * s).toFixed(1), +(y + Math.sin(a) * 5 * s).toFixed(1), 3.6 * s); }).join('');
  const star = (x, y, s = 6) => `M${x} ${y - s}L${x} ${y + s}M${x - s} ${y}L${x + s} ${y}`;
  const SKETCHES = {
    // 新疆
    road: ['M10 92L50 62L72 78L104 48L140 84L162 70L190 92', 'M70 196L98 96', 'M150 196L104 96', 'M126 190L122 172M118 156L115 142M112 130L110 120M108 112L107 104',
      'M40 182V120M32 126H48', 'M62 152V112M56 116H68', 'M78 128V104', ['M40 124Q51 121 62 114Q70 109 78 106', 'a']],
    dunes: [[ring(158, 48, 11), 'a'], 'M10 122Q50 82 90 112Q120 136 150 104Q170 86 190 100', 'M30 132Q60 114 82 128', 'M20 150Q60 140 100 150Q140 160 180 148',
      'M30 166Q70 158 110 166Q150 174 186 164', 'M60 188H170M92 196H150'],
    lake: ['M10 110L44 70L64 88L92 52L124 96L150 74L190 110', 'M10 110Q100 124 190 110', 'M112 46Q116 34 128 38Q134 26 148 32Q160 28 162 40Q172 42 168 50H116Q108 50 112 46',
      ['M30 134H90M110 134H170', 'a'], 'M50 150H120M136 150H160', 'M70 166H130'],
    willow: ['M100 196Q96 140 70 90Q60 70 44 56', 'M100 196Q104 130 128 80Q138 60 156 44', 'M100 196V40', 'M98 150Q80 132 60 128', 'M102 132Q124 116 146 116',
      ['M70 90L60 84M78 106L66 102M128 80L140 76M120 96L132 94M100 70L90 64M100 90L110 84M100 56L108 50M60 128L52 132M146 116L154 112', 'a'], 'M60 196H140'],
    blossom: ['M16 172Q70 142 100 110Q130 80 184 60', 'M100 110Q110 130 132 142', 'M70 136Q60 112 64 90', 'M150 74Q156 56 170 46',
      [flower(64, 86) + flower(134, 144) + flower(150, 72) + flower(100, 106, .8) + flower(170, 44, .8), 'a']],
    // 富士
    fuji: ['M10 150L70 70Q80 58 90 64L100 70L110 62Q120 56 130 70L190 150', 'M56 88L68 96L78 86L90 98L100 88L112 98L124 86L134 92L144 88',
      'M84 56Q86 40 100 42Q108 30 120 40Q132 40 128 54', 'M20 166H180M50 178H150', ['M92 190H108M96 166V196', 'a']],
    lakelamp: ['M70 190V70', 'M58 70H82L78 52H62Z', 'M70 52V44', ['M48 64A24 24 0 0 1 92 64', 'a'], 'M100 122L140 96L170 112L190 104', 'M20 170H120M100 184H180',
      ['M70 176V180M70 186V190', 'a']],
    torii: [['M20 50Q100 62 180 50L176 60Q100 70 24 60Z', 'a'], 'M40 84H160M40 92H160', 'M58 64L52 196M142 64L148 196', 'M100 66V84',
      'M70 122H130M78 128L76 170M122 128L124 170', 'M84 140H116'],
    toro: ['M70 196H130L124 184H76Z', 'M90 184V140M110 184V140', 'M78 140H122L118 132H82Z', 'M84 132V104H116V132', ['M94 112H106V124H94Z', 'a'],
      'M64 104Q100 78 136 104Z', 'M100 86V76M95 76H105', 'M20 196Q50 188 70 194M130 194Q160 186 184 196'],
    chochin: ['M100 50C140 50 150 90 150 110C150 130 140 170 100 170C60 170 50 130 50 110C50 90 60 50 100 50Z', 'M76 50H124L120 40H80Z', 'M76 170H124L120 180H80Z',
      'M54 80Q100 92 146 80', 'M51 110Q100 120 149 110', 'M54 140Q100 150 146 140', 'M100 40V12', ['M100 180V196M96 196H104', 'a']],
    // 阿尔卑斯
    chalet: ['M28 100L100 48L172 100', 'M40 92V180H160V92', 'M50 130H150M50 140H150', 'M62 130V140M76 130V140M90 130V140M104 130V140M118 130V140M132 130V140',
      ['M64 104H84V120H64ZM116 104H136V120H116Z', 'a'], 'M92 180V154H108V180', 'M8 186H192', 'M100 70V80'],
    peaks: ['M10 150L50 90L66 108L100 50L128 96L146 80L190 150', 'M86 74L94 80L100 72L108 80L116 76', 'M100 50L92 150',
      ['M100 42V26M88 46L76 32M112 46L124 32', 'a'], 'M30 170H170M60 182H140'],
    starhut: [[star(40, 40) + star(150, 30, 8) + star(170, 80, 5) + star(90, 24, 4) + star(120, 70, 4), 'a'], 'M60 170L100 136L140 170', 'M68 164V196M132 164V196',
      ['M92 172H108V186H92Z', 'a'], 'M10 196H190', ring(64, 92, 1.5) + ring(30, 120, 1.5) + ring(176, 130, 1.5)],
    matterhorn: ['M30 168L80 110L100 40L112 52L130 100L170 168', 'M100 40L96 100L80 110', 'M104 60L100 80M112 70L108 92', 'M150 168V150L156 136L162 150V168',
      ['M40 182H60M70 186H100M110 182H140M150 186H166', 'a']],
    // 彩云之南
    clouds: ['M20 90Q24 70 44 74Q52 54 74 62Q90 50 104 66Q124 64 124 84Q140 88 134 100H28Q14 98 20 90', 'M90 140Q96 124 112 128Q122 112 140 120Q160 116 164 132Q180 136 174 148H96Q84 146 90 140',
      'M10 192L60 152L90 170L130 132L190 192', ['M150 40L160 30M164 52L178 48M140 30L142 16', 'a']],
    umbrella: ['M30 100Q100 20 170 100', 'M30 100Q47 88 65 100Q82 88 100 100Q117 88 135 100Q152 88 170 100', 'M100 40L65 100M100 40L135 100M100 40V100',
      'M100 30V40M100 100V176Q100 188 90 188Q82 188 82 180', ['M40 130L36 142M60 152L56 164M150 128L146 140M170 154L166 166M130 172L126 184', 'a'], [flower(124, 70, .7), 'a']],
    river: ['M30 120Q40 96 70 100Q92 104 90 124Z', 'M120 152Q130 132 160 138Q176 144 170 160Z', ['M10 80Q60 90 100 120Q130 140 190 130', 'a'],
      'M10 96Q60 104 96 132Q126 154 190 150', 'M10 172Q80 162 110 172Q150 186 190 178'],
    stupa: ['M50 196H150M58 186H142M66 176H134', 'M70 176Q70 130 100 128Q130 130 130 176', 'M90 128V118H110V128', 'M94 118L100 70L106 118',
      'M95 108H105M96 98H104M97 88H103', ['M92 62Q100 70 108 62M100 58V52', 'a'], 'M104 74Q140 92 190 84',
      ['M120 81h6v8h-6ZM140 86h6v8h-6ZM160 87h6v8h-6ZM178 85h6v8h-6Z', 'a']],
    milkyway: [['M10 150Q100 10 190 60', 'a'], 'M20 162Q100 32 190 82', 'M10 172L50 142L80 158L120 128L190 170',
      ['M60 196Q90 188 80 178Q66 168 100 162Q130 156 112 148Q100 142 120 138', 'a'], ring(60, 40, 1.4) + ring(150, 30, 1.4) + ring(130, 100, 1.4) + ring(30, 110, 1.4) + ring(176, 120, 1.4)],
    // 灵隐寺
    incense: ['M50 130Q50 170 100 170Q150 170 150 130Z', 'M44 130H156', 'M70 168L64 190M130 168L136 190M100 170V190', 'M56 130Q48 116 62 114M144 130Q152 116 138 114',
      'M92 130L88 90M100 130V86M108 130L112 90', ['M88 90Q80 70 92 56Q104 42 94 24', 'a'], ['M100 86Q110 66 100 52Q90 38 104 20', 'a'], 'M112 90Q124 72 116 58'],
    lattice: ['M40 30H160V180H40Z', 'M40 80H160M40 130H160M80 30V180M120 30V180', 'M60 30V55H80M100 80V105H120M140 130V155H160M60 130V155H80M100 30V55M140 80V105',
      [ring(100, 105, 8), 'a'], 'M30 190H170'],
    eave: ['M10 90Q90 100 150 70Q172 58 186 40', 'M10 70Q90 80 150 50Q166 40 176 24', 'M30 74V92M50 77V95M70 79V96M90 79V96M110 76V92M130 68V84M148 56L150 72',
      'M60 96V120M120 88V116', 'M40 120H190', ['M180 44V60M174 60H186L180 70Z', 'a']],
    bamboo: ['M60 196L70 10', 'M110 196L104 20', 'M150 196L160 30', 'M58 160H66M62 120H70M64 80H72M66 40H74', 'M108 160H116M106 110H114M104 60H112',
      'M148 150H158M152 100H162M155 60H165', 'M70 80Q90 70 112 76Q90 82 70 80Z', 'M104 60Q86 46 66 50Q86 56 104 60Z', ['M160 100Q176 88 194 92Q178 100 160 100Z', 'a'],
      'M150 150Q132 140 116 144Q132 152 150 150Z', 'M20 196Q100 186 180 196'],
    // London
    thames: ['M10 120V96H24V84H34V100H46V70H56V100H66V60L72 52L78 60V100H92V88H104V100H118V76H128V100H140V92H152V100H190', 'M10 132H190',
      ['M150 92V40H186M150 48L180 40M176 40V56', 'a'], 'M30 144H60M80 150H120M140 144H170', 'M50 160H90M120 166H150'],
    towers: ['M30 196V60H70V196', 'M80 196V30H120V196', 'M130 196V80H170V196', 'M30 80H70M30 100H70M30 120H70M30 140H70M30 160H70',
      'M80 50H120M80 70H120M80 90H120M80 110H120M80 130H120M80 150H120M80 170H120', 'M100 30V196M150 80V196', ['M88 92h8v8h-8ZM138 120h8v8h-8ZM44 132h8v8h-8Z', 'a']],
    bus: ['M30 60H170Q178 60 178 70V170H22V70Q22 60 30 60Z', ['M22 114H178', 'a'], 'M32 72H62V104H32ZM70 72H100V104H70ZM108 72H138V104H108ZM146 72H168V104H146Z',
      'M32 124H62V150H32ZM70 124H100V150H70Z', 'M120 124H150V170', ring(56, 172, 12) + ring(146, 172, 12), ['M34 66H90', 'a']],
    bigben: ['M80 42H120V74H80Z', 'M80 42L100 8L120 42', 'M100 8V2', 'M84 196V74H116V196', 'M92 76V196M108 76V196', 'M84 100H116M84 130H116M84 160H116',
      [ring(100, 58, 11), 'a'], 'M100 58V50M100 58L106 61', 'M40 196H160'],
    parktree: ['M100 196V120', 'M100 140L80 120M100 130L124 110', 'M100 120C60 124 40 100 52 80C46 56 74 40 92 50C104 30 140 38 142 62C166 70 160 110 130 116C122 124 110 124 100 120Z',
      'M30 196H170', ['M40 40q6 -6 12 0q6 -6 12 0M140 30q5 -5 10 0q5 -5 10 0', 'a']],
    // South Downs
    chalk: ['M10 86Q40 80 70 86', 'M10 90H70L84 94L96 120L110 196', 'M76 100L82 140M88 110L92 160', 'M110 120H150L158 126L166 196',
      'M10 196Q60 186 110 196M120 170Q150 164 190 170M140 184H190', ['M20 90V70M36 90V70M52 90V70M20 76H52', 'a']],
    archrock: ['M20 150Q20 90 60 80Q110 70 150 100L180 150', 'M70 150Q76 116 100 112Q124 116 128 150', 'M40 110L90 96M50 100L120 90', 'M10 150H190',
      'M30 166H80M110 172H170M60 186H130', [ring(160, 40, 9), 'a']],
    cove: ['M10 60Q20 150 100 160Q170 160 190 90', 'M24 70Q36 140 100 148Q160 148 178 96', 'M10 60L30 40L60 50', 'M190 90L170 70L150 74',
      ['M60 110Q80 104 100 110Q120 116 140 110', 'a'], 'M70 126Q90 120 110 126'],
    oak: ['M96 196V110M104 196V110', 'M98 130L70 104M102 120L132 94M100 112V80',
      'M100 112C70 120 30 104 40 74C30 50 60 30 84 40C96 16 132 22 138 46C168 52 170 92 140 104C128 116 112 116 100 112Z',
      ['M40 196Q50 172 70 166M50 186L44 180M56 178L52 170M140 196Q150 174 170 168M150 186L146 178M158 178L154 170', 'a']],
    pier: [[ring(100, 88, 24), 'a'], 'M10 110H190', 'M40 110V160M62 110V156M84 110V162M116 110V158M138 110V164M160 110V156', 'M30 176H70M90 182H130M140 176H180'],
    moontree: [[ring(140, 40, 14), 'a'], 'M80 150C40 150 40 100 70 96C66 70 104 64 110 86C140 86 140 150 100 150Z', 'M90 150V180', 'M10 180Q100 170 190 180',
      ring(40, 30, 1.4) + ring(176, 80, 1.4) + ring(30, 90, 1.4) + ring(100, 24, 1.4)],
    // 苏州
    canal: ['M10 100L30 84L50 100V140H10Z', 'M50 92L76 72L102 92V140H50Z', 'M20 112H32V124H20ZM64 104H78V118H64Z', 'M110 140Q140 96 170 140', 'M104 140H190', 'M10 140H104',
      'M20 156H60M70 164H110M120 156H170M40 176H90', ['M180 20Q176 60 186 100M172 30Q168 70 174 104', 'a']],
    hexwin: ['M70 40H130L160 100L130 160H70L40 100Z', 'M70 40L130 160M130 40L70 160M40 100H160', ['M85 70H115L130 100L115 130H85L70 100Z', 'a'],
      'M50 190H150M70 190V170M130 190V170M60 170H140'],
    taihu: ['M80 190Q60 160 76 130Q60 100 84 80Q76 50 104 44Q130 40 128 70Q150 90 132 116Q150 150 124 190Z', ring(102, 70, 6) + ring(110, 120, 8) + ring(94, 150, 5),
      'M50 190H160', 'M10 30H190', ['M150 190Q150 170 160 160M150 180L142 172', 'a']],
    vase: ['M90 40H110V52Q130 70 128 110Q126 150 100 160Q74 150 72 110Q70 70 90 52Z', 'M40 170H160M50 170V196M150 170V196',
      ['M100 40Q96 20 80 12M98 26Q110 14 124 12', 'a'], [flower(80, 12, .7), 'a']],
    // Astra
    dish: ['M50 50C70 120 150 140 170 90C150 60 80 30 50 50Z', 'M110 84L140 40', ring(140, 40, 3), 'M110 100L90 160M110 100L130 160M80 160H140',
      'M60 196H160M90 160V196M130 160V196', [star(40, 30, 5) + star(170, 30, 4) + star(20, 110, 3), 'a']],
    dishstars: [['M20 70A90 90 0 0 1 180 50', 'a'], ['M40 50A70 70 0 0 1 160 30', 'a'], 'M30 130Q100 50 170 130', 'M30 130H170',
      'M100 70V130M62 96L72 130M138 96L128 130M48 114H152', 'M90 130L80 180M110 130L120 180M60 180H140', 'M10 196H190'],
    lotus: ['M30 150Q30 110 90 110Q150 110 150 150Q150 170 90 170Q30 170 30 150Z', 'M90 140V110', 'M90 140L60 122M90 140L120 122M90 140L48 150M90 140L132 150', 'M90 170V196',
      ['M140 62Q128 32 140 14Q152 32 140 62Z', 'a'], 'M140 62Q146 120 136 196', 'M10 188H190'],
  };
  // 市井: a stand of candied hawthorn
  SKETCHES.tanghulu = ['M100 196V96', 'M84 96Q76 60 92 40H108Q124 60 116 96Z', 'M84 82H116M86 60H114', ['M90 52L52 22M88 68L40 54M112 52L150 20M114 68L162 56M100 40V6', 'a'],
    [[[52, 22], [61, 29], [70, 36], [40, 54], [52, 57.5], [64, 61], [150, 20], [140, 28], [130.5, 36], [162, 56], [150, 59], [138, 62], [100, 6], [100, 17], [100, 28]].map(([x, y]) => ring(x, y, 5)).join(''), 'a'], 'M70 196H130'];
  // 西行
  SKETCHES.gatetower = ['M28 196V134H172V196', 'M82 196V172Q82 154 100 154Q118 154 118 172V196', 'M22 134H178M30 126H170', 'M44 126V112M64 126V112M84 126V112M116 126V112M136 126V112M156 126V112',
    'M14 104Q38 108 52 94H148Q162 108 186 104L176 112H24Z', 'M60 94V82M80 94V82M120 94V82M140 94V82', 'M30 74Q52 78 64 64H136Q148 78 170 74L160 82H40Z', 'M72 64V54M100 64V54M128 64V54',
    'M46 46Q66 50 78 34H122Q134 50 154 46L144 54H56Z', 'M100 34V26M96 22a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', ['M50 119H150M66 88H134M78 59H122', 'a'], ['M24 20L20 34M50 8L46 22M150 10L146 24M178 30L174 44M190 70L186 84M12 60L8 74', 'a']];
  SKETCHES.horse = ['M44 100Q46 82 66 82Q92 88 112 81Q130 76 141 92Q152 108 161 128L170 140Q170 149 161 148L151 140Q141 126 127 121', 'M127 121Q122 128 114 128Q90 133 68 125', 'M118 128L121 154L116 180H123L128 154L127 122',
    'M106 129L104 154L97 178H104L111 155L114 128', 'M44 100Q43 116 52 124L45 148L49 180H56L54 150L68 125', 'M62 126L66 150L61 178H68L74 150L76 128', 'M44 96Q30 106 32 142Q38 128 42 112', 'M143 95L146 84L151 101',
    ['M112 81Q122 68 134 76Q146 84 152 100', 'a'], 'M196 14Q164 22 138 34Q112 46 80 40M162 23Q150 36 152 52M120 41Q104 52 92 60M138 34Q126 22 112 20',
    [flower(80, 40, .8) + flower(100, 45, .7) + flower(92, 60, .8) + flower(152, 52, .8) + flower(112, 20, .8) + flower(132, 32, .7) + flower(176, 20, .8) + flower(40, 72, .5) + flower(24, 184, .6) + flower(146, 184, .6), 'a'], 'M12 194H188'];
  SKETCHES.banner = [['M100 32V22M96 18a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 'a'], 'M84 50Q86 34 100 32Q114 34 116 50', 'M78 52Q100 44 122 52V92Q100 100 78 92Z', 'M78 62Q100 54 122 62M78 82Q100 90 122 82', 'M72 94Q100 108 128 94L132 104Q100 120 68 104Z',
    'M88 108V122M112 108V122', 'M6 122H194M6 132H194', [[22, 48, 74, 100, 126, 152, 178].map(x => ring(x, 145, 6)).join(''), 'a'], 'M6 158H194M14 158V196M186 158V196', 'M40 196V174H78V196M122 196V174H160V196', 'M34 174H84M116 174H166'];
  SKETCHES.flagcone = (() => {   // strings of prayer flags run down from one pole
    let s = '', a = '', b = '';
    [[14, 158, 76], [46, 168, 84], [80, 174, 92], [120, 174, 108], [154, 168, 116], [186, 158, 124]].forEach(([x, y, qx], i) => {
      s += `M100 34Q${qx} 112 ${x} ${y}`;
      for (let k = 2; k < 9; k++) {
        const t = k / 9.4, X = (1 - t) ** 2 * 100 + 2 * t * (1 - t) * qx + t * t * x, Y = (1 - t) ** 2 * 34 + 2 * t * (1 - t) * 112 + t * t * y, d = `M${X.toFixed(1)} ${Y.toFixed(1)}l6 2.4l-1 7l-6 -2.4Z`;
        if ((k + i) % 2) a += d; else b += d;
      }
    });
    return ['M100 178V22', ring(100, 16, 5), s, [a, 'a'], b, 'M4 100L26 78L44 92L62 74M138 76L156 92L174 70L196 98', 'M6 186Q100 172 194 186'];
  })();
  SKETCHES.drum = ['M56 122Q50 50 100 24Q150 50 144 122Q100 136 56 122Z', 'M64 116Q60 58 100 34Q140 58 136 116Q100 127 64 116Z', ring(100, 78, 12) + ring(85, 100, 12) + ring(115, 100, 12),
    ['M80 80Q74 64 84 56Q85 65 91 61Q92 50 100 42Q108 50 109 61Q115 65 116 56Q126 64 120 80', 'a'], 'M95 129V164M105 129V164', ring(100, 174, 10), ['M92 182Q86 190 88 198M100 184V198M108 182Q114 190 112 198', 'a'], 'M158 96L186 46M184 48a4 4 0 1 0 6 -5a4 4 0 1 0 -6 5',
    ['M20 40l9 3l-3 9l-9 -3ZM34 92l8 -2l2 8l-8 2ZM14 140l9 2l-2 9l-9 -2ZM168 126l8 3l-3 8l-8 -3ZM150 14l8 -2l2 8l-8 2ZM172 172l9 -1l1 9l-9 1Z', 'a']];
  SKETCHES.camel = ['M16 72Q16 62 28 58Q40 52 47 63Q49 80 54 91Q61 102 70 88Q78 62 89 60Q99 64 103 84Q108 86 112 83Q119 58 129 58Q140 64 143 84Q156 88 158 106', 'M16 72Q18 80 28 78L37 76Q38 100 49 115Q58 128 72 128Q104 135 138 126', 'M41 56L44 48L48 60',
    'M66 127L62 154L57 188H66L71 156L78 129', 'M84 131L91 156L86 188H95L100 156L96 132', 'M130 128L124 154L131 188H140L135 156L148 123', 'M158 106Q158 118 148 123L160 152L155 188H164L170 150L160 114', 'M158 98Q168 110 165 128', ['M80 78Q104 98 134 76M88 86V104Q104 112 126 104V84', 'a'],
    'M4 192Q100 184 196 193', ['M10 34Q50 22 90 32M110 28Q150 18 190 30', 'a']];
  SKETCHES.lookout = ['M4 94L26 70L42 84L66 54L90 86L112 66L122 80M160 76L174 62L196 86', 'M66 54L60 78M26 70L22 86M174 62L176 80', 'M125 104Q119 92 123 80L119 78L126 74Q128 66 138 67L140 60L145 66Q157 66 159 78L164 82L159 86Q162 96 157 104L153 99L149 107L144 100L139 107L134 100L129 107Z', 'M133 106V116M149 106V116',
    'M122 114Q102 122 97 148L90 196M160 114Q182 122 187 148L194 196', 'M121 118Q141 128 161 118Q168 136 141 146Q114 136 121 118Z', 'M112 196L116 160M170 196L167 160', ['M4 128Q40 118 66 130Q82 138 96 136M4 142Q38 132 62 144Q78 152 94 150', 'a'], 'M4 166Q40 158 88 172'];
  SKETCHES.shore = ['M4 96L28 74L44 84L70 52L86 62L108 40L130 66L148 58L172 82L196 90', 'M70 52L58 84M86 62L76 90M108 40L98 82M130 66L122 90M148 58L142 86M44 84L36 96', 'M4 102Q100 110 196 102', ['M18 118H82M96 116H178M38 128H122M140 130H190M60 138H100', 'a'], 'M4 152Q100 144 196 154',
    ring(134, 154, 4) + 'M134 158V172L130 188M134 172L138 188M134 162L127 171M134 162L141 171', ['M56 172q7 -8 12 0q6 -8 12 0M86 186q5 -6 9 0q5 -6 9 0M30 158q5 -6 9 0q5 -6 9 0', 'a']];
  SKETCHES.potala = ['M70 112L73 54H129L132 112', 'M67 54H135M75 47H127', ['M84 47L90 37H112L118 47M101 37V28M78 47V40M124 47V40', 'a'], 'M18 134L25 88H71M131 80H176L184 134', 'M21 88H71M131 80H180', 'M18 134L10 172M184 134L192 172',
    ['M82 66V74M94 66V74M108 66V74M120 66V74M82 84V92M94 84V92M108 84V92M120 84V92', 'a'], 'M34 98V106M46 98V106M58 98V106M34 114V122M46 114V122M58 114V122M144 92V100M156 92V100M168 92V100M144 108V116M156 108V116M168 108V116', 'M56 172L112 146L70 132L104 112', 'M66 172L124 146L84 131',
    'M4 194Q36 172 100 174Q164 172 196 194'];
  SKETCHES.cloudsea = ['M44 100L66 74L78 84L102 42L124 76L136 66L160 100', 'M102 42L96 74L104 92M66 74L64 90M136 66L138 88', ['M6 108Q16 94 32 102Q44 88 60 100Q74 88 88 102Q102 90 116 102Q130 88 146 100Q160 90 172 102Q184 96 194 108', 'a'], 'M4 130Q18 116 34 126Q50 112 68 126Q82 116 96 128',
    'M108 134Q122 120 138 130Q154 118 170 130Q184 124 196 136', ['M20 156Q36 142 54 152Q70 140 88 154Q102 146 116 156', 'a'], 'M124 166Q140 152 158 162Q174 154 190 166', 'M10 182Q30 170 50 180Q70 168 94 182', ring(166, 34, 9)];
  const SKETCH_NAMES = {
    tanghulu: '糖葫芦 Candied hawthorn',
    gatetower: '雨夜城楼 Gate tower in rain', horse: '草甸上的马 Horse in a meadow', banner: '金幢与白点檐 Golden banner on the eaves', flagcone: '经幡 Prayer flags', drum: '神鼓与纸片 Festival drum',
    camel: '骆驼 Camel', lookout: '望山的人 Looking at the mountains', shore: '湖岸与水鸟 Lake shore', potala: '布达拉宫 The Potala', cloudsea: '云海 Sea of clouds',
    road: '公路电线杆 Road & poles', dunes: '沙丘 Dunes', lake: '湖与山 Lake & mountains', willow: '红柳 Red willow', blossom: '花枝 Blossom branch',
    fuji: '富士山 Mount Fuji', lakelamp: '湖边路灯 Lakeside lamp', torii: '鸟居 Torii', toro: '石灯笼 Stone lantern', chochin: '灯笼 Paper lantern',
    chalet: '木屋 Chalet', peaks: '山光 Peaks in glow', starhut: '星下木屋 Hut under stars', matterhorn: '马特洪峰 Matterhorn',
    clouds: '云 Clouds', umbrella: '雨伞 Umbrella in rain', river: '江水与石 River & stones', stupa: '白塔经幡 Stupa & flags', milkyway: '银河与山路 Milky Way & road',
    incense: '香炉 Incense burner', lattice: '木格窗 Lattice window', eave: '飞檐 Flying eave', bamboo: '竹 Bamboo', lotus: '荷 Lotus',
    thames: '泰晤士河 Thames skyline', towers: '玻璃楼 Glass towers', bus: '双层巴士 Double-decker', bigben: '钟楼 Clock tower', parktree: '公园的树 Park tree',
    chalk: '白崖 Chalk cliffs', archrock: '石拱 Rock arch', cove: '海湾 Cove', oak: '林中树 Woodland tree', pier: '海上木桩 Posts at sunset', moontree: '月下树 Moon and tree',
    canal: '水巷 Canal', hexwin: '六角窗 Hexagonal window', taihu: '太湖石 Lake rock', vase: '花瓶 Vase', dish: '射电望远镜 Radio dish', dishstars: '星轨下的天线 Dish under star trails',
  };
  const sketchSVG = name => !SKETCHES[name] ? '' : `<svg class="xj-sketch" viewBox="0 0 200 200" aria-hidden="true">${SKETCHES[name].map((p, k) => {
    const [d, cls] = Array.isArray(p) ? p : [p, ''];
    return `<path d="${d}"${cls ? ` class="${cls}"` : ''} pathLength="1" style="--k:${k}"/>`;
  }).join('')}</svg>`;
  const XJ_AIR = ['snow', 'sand', 'glint', 'motes', 'petals', 'bokeh', 'fireflies', 'stars', 'leaves', 'rain', 'lungta', 'flagbits', 'ripple', 'cloud'];
  const SPATIAL = {
    xinjiang: { strip: n => ikatSVG(n), airs: ['snow', 'sand', 'glint', 'motes', 'petals'], sketches: ['road', 'dunes', 'lake', 'willow', 'blossom'] },
    fuji:     { strip: n => seigaihaSVG(n), airs: ['glint', 'fireflies', 'motes', 'leaves', 'bokeh'], sketches: ['fuji', 'lakelamp', 'torii', 'toro', 'chochin'] },
    alps:     { strip: n => stitchSVG(n), airs: ['petals', 'motes', 'motes', 'stars', 'snow'], sketches: ['blossom', 'chalet', 'peaks', 'starhut', 'matterhorn'] },
    dian:     { strip: n => zharanSVG(n), airs: ['motes', 'rain', 'glint', 'sand', 'snow', 'stars'], sketches: ['clouds', 'umbrella', 'river', 'stupa', 'peaks', 'milkyway'] },
    lingyin:  { strip: n => latticeSVG(n), airs: ['motes', 'bokeh', 'glint', 'leaves', 'fireflies'], sketches: ['incense', 'lattice', 'eave', 'bamboo', 'lotus'] },
    london:   { strip: n => checkSVG(n), airs: ['glint', 'bokeh', 'rain', 'motes', 'leaves'], sketches: ['thames', 'towers', 'bus', 'bigben', 'parktree'] },
    downs:    { strip: n => ganseySVG(n), airs: ['motes', 'glint', 'sand', 'leaves', 'glint', 'stars'], sketches: ['chalk', 'archrock', 'cove', 'oak', 'pier', 'moontree'] },
    suzhou:   { strip: n => songjinSVG(n), airs: ['rain', 'motes', 'leaves', 'bokeh'], sketches: ['canal', 'hexwin', 'taihu', 'vase'] },
    astra:    { strip: n => starmapSVG(n), airs: ['stars', 'stars'], sketches: ['dish', 'dishstars'] },
    // albums by content: the lattice strip with the lotus, in each chapter's own colour (owner, Dec 30 2026: no copybook squares, no Kaiti)
    ...Object.fromEntries(Object.entries(QZ.themes).map(([k, t]) => [k, { ...t, strip: k === 'lgxi' ? pangdenSVG : latticeSVG }])),
  };
  function spatialChapterHTML(x, n, st) {
    const flight = xjFlights.get(x) || [], t = String(x.title || ''), S = SPATIAL[pageTheme];
    const air = XJ_AIR.includes(x.ornament) ? x.ornament : S.airs[(n - 1) % S.airs.length];
    const sk = x.sketch === 'none' ? '' : SKETCHES[x.sketch] ? x.sketch : (S.sketches || [])[n - 1] || '';
    return `
    <section class="paper chapter xj-ch" data-air="${air}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}" data-ch="${n}"${toneAttr(x)}>
      <div class="xj-meta reveal"><span>Ch. ${pad2(n)} / ${pad2(chTotal)}</span><i></i><span>${esc(edge.coords || '')}</span><i></i><span>${pad2(flight.length)} fr</span></div>
      <div class="xj-in${isCJK(t) ? '' : ' latin'}">
        ${S.strip(n)}
        <div class="xj-num reveal"><span>${NUMERALS[n - 1] || n}</span></div>
        ${t ? `<h2 class="xj-title${isCJK(t) ? '' : ' latin'} reveal" style="--d:1;--n:${Math.max(1, [...t].length)}">${esc(t)}</h2>` : ''}
        <div class="xj-side">
          ${x.kicker ? `<div class="xj-kicker reveal" style="--d:2">${esc(x.kicker)}</div>` : ''}
          ${x.caption ? `<p class="xj-text words">${words(x.caption)}</p>` : ''}
        </div>
      </div>
      ${sketchSVG(sk)}
    </section>`;
  }
  // the books of the set, each a way into its album
  function setHTML(cur) {
    const L = projects.filter(p => p.set && QZ.themes[p.theme]); if (L.length < 2) return '';
    return `<nav class="lg-set" aria-label="${ui('Notes on Passing Light')}">${L.map(p => { const pl = placeOf(p), t = QZ.themes[p.theme]; return `<a href="/photo/${esc(p.slug)}"${p === cur ? ' class="on" aria-current="page"' : ''} title="${esc([pl.zh, pl.lat].join(' · '))}"><i>${esc(t.no[lang === 'zh' ? 0 : 1])}</i><b>${esc(pl.big)}</b><small>${esc(pl.en)}</small></a>`; }).join('')}</nav>`;
  }
  // a book's contents: its chapters, a click goes there. The same list again as a narrow bookmark at the right edge while you read (.lg-mark)
  function contentsHTML(p) {
    const C = chaptersOf(p); if (C.length < 2) return '';
    const at = C.map(x => p.photos.indexOf(x)), n = C.map((x, i) => p.photos.slice(at[i], at[i + 1]).filter(visual).length);
    return `<nav class="lg-toc${C.length > 6 ? ' many' : ''}" aria-label="${ui('Contents')}" style="--n:${C.length}">${C.map((x, i) => `<button type="button" class="reveal" style="--d:${i}" data-to-ch="${i + 1}"><i>${pad2(i + 1)}</i><b class="${isCJK(x.title) ? 'cjk' : ''}">${esc(x.title)}</b><small>${esc(x.kicker || '')}</small><span>${frames(n[i])}</span></button>`).join('')}</nav>`;
  }
  const markHTML = p => { const C = chaptersOf(p); return C.length < 2 ? '' : `<nav class="lg-mark is-hidden" aria-label="${ui('Contents')}">${C.map((x, i) => `<button type="button" data-to-ch="${i + 1}"><span>${esc(x.title)}</span><i></i></button>`).join('')}</nav>`; };

  // ---------- place and time of one photograph ("where": "中文\nEnglish", "when") ----------
  // when = a date (2025-04-11, 2023-01) and a clock time or a word from WHEN; both are printed under the photograph.
  const WHEN = { dawn: '黎明', 'early-morning': '清晨', morning: '上午', noon: '正午', afternoon: '下午', evening: '黄昏', dusk: '傍晚', night: '夜', spring: '春', summer: '夏', autumn: '秋', winter: '冬', film: '胶片' };
  const whenOf = x => String(x.when || '').trim().split(/\s+/).filter(Boolean).map(t => /^\d{4}(-\d\d){0,2}$/.test(t) ? t.replace(/-/g, '.') : lang === 'zh' ? WHEN[t] || t : t.replace(/-/g, ' '));
  const whereOf = x => inOrder(x.where)[0] || '';
  let homes = new Map();   // photograph (file) → the place album it also hangs in
  const homeOf = x => homes.get(x.src);
  function atHTML(x, tag) {
    const wh = whereOf(x), t = whenOf(x); if (!wh && !t.length) return '';
    const h = homeOf(x), inner = `${wh ? `<span class="pa-w">${esc(wh)}</span>` : ''}${t.length ? `<time>${t.map(esc).join('<i></i>')}</time>` : ''}`;
    return h && !tag ? `<a class="ph-at" href="/photo/${esc(h.slug)}" data-find="${esc(x.src)}" title="${esc(ui('See it in its place album'))} · ${esc(placeOf(h).big)}">${inner}<em aria-hidden="true">↗</em></a>` : `<span class="ph-at">${inner}</span>`;
  }
  const atAttr = x => x.where || x.when ? ` data-at="${esc(atHTML(x))}"` : '';   // full-screen photographs: shown by the caption line (updateHud)
  // the end of a book of 流光记: the hours at which its photographs were taken on one line of a day, and the places they come from
  function whereaboutsHTML(p) {
    const shots = p.photos.filter(x => x.where || x.when); if (shots.length < 3) return '';
    const by = new Map(), zhNames = new Set();
    shots.forEach(x => { const [a] = whereOf(x).split(' · '); if (!a) return; if (!by.has(a)) by.set(a, []); by.get(a).push(x); });
    const hours = shots.map(x => { const m = /\b(\d\d):(\d\d)\b/.exec(x.when || ''); return m && { x, h: +m[1] + m[2] / 60, t: m[0] }; }).filter(Boolean).sort((a, b) => a.h - b.h);
    const years = shots.map(x => /^\d{4}/.exec(x.when || '')).filter(Boolean).map(m => +m[0]), y0 = Math.min(...years), y1 = Math.max(...years);
    return `
    <section class="paper lg-end">
      <div class="label reveal"><span>${ui('Where and when')}</span><b>${years.length ? (y0 === y1 ? y0 : y0 + '–' + y1) : ''}</b></div>
      ${hours.length > 2 ? `<div class="lg-day reveal" role="img" aria-label="${hours.map(h => h.t).join(', ')}"><i class="ln"></i>${[0, 6, 12, 18, 24].map(h => `<span class="h" style="--x:${h / 24}">${pad2(h)}:00</span>`).join('')}${hours.map((h, i) => `<button type="button" tabindex="-1" class="tk" style="--x:${(h.h / 24).toFixed(4)};--i:${i}" data-shot="${esc(h.x.src)}" title="${h.t} · ${esc(whereOf(h.x))}"></button>`).join('')}</div>` : ''}
      <ul class="lg-places">${[...by].sort((a, b) => b[1].length - a[1].length).map(([a, L]) => { const h = homeOf(L[0]), all = [...new Set(L.map(x => whenOf(x)[0]).filter(t => /^\d{4}/.test(t || '')).map(t => t.slice(0, 7)))].sort(); const sub = [...new Set(L.map(x => whereOf(x).split(' · ').slice(1).join(' · ')).filter(Boolean))];
        const inner = `<b>${esc(a)}</b><span class="s">${esc(sub.join(lang === 'zh' ? '、' : ', '))}</span><time>${all.join(' · ')}</time><span class="n">${pad2(L.length)}</span>`;
        return `<li class="reveal">${h ? `<a href="/photo/${esc(h.slug)}">${inner}</a>` : `<span>${inner}</span>`}</li>`; }).join('')}</ul>
      ${setHTML(p)}
    </section>`;
  }
  function chapterHTML(x, n, st) {
    if (SPATIAL[pageTheme]) return spatialChapterHTML(x, n, st);
    if (pageTheme === 'caiyun') return caiyunChapterHTML(x, n, st);
    if (pageTheme === 'paris') return parisChapterHTML(x, n, st);
    if (pageTheme === 'huizhou') return huizhouChapterHTML(x, n, st);
    if (pageTheme === 'beijing') return beijingChapterHTML(x, n, st);
    const orn = ['flags', 'shibori'].includes(x.ornament) ? x.ornament : x.ornament === 'none' ? '' : 'contour';
    return `
    <section class="paper chapter${orn ? ' orn-' + orn : ''}"${st.length ? ` style='${st.join(';')}'` : ''} data-seed="${n}"${toneAttr(x)}>
      <i class="cloud a"></i><i class="cloud b"></i><i class="cloud c"></i>
      ${orn === 'contour' ? '<svg class="contour" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>' : ''}
      ${orn === 'shibori' ? '<svg class="shibori" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>' : ''}
      ${orn === 'flags' ? flagsHTML() : ''}
      <div class="ch-in">
        <div class="ch-num reveal">${NUMERALS[n - 1] || n}</div>
        ${x.title ? `<h2 class="ch-title reveal" style="--d:1">${esc(x.title)}</h2>` : ''}
        <div class="ch-side">
          ${x.kicker ? `<div class="ch-kicker reveal" style="--d:2">${esc(x.kicker)}</div>` : ''}
          ${x.caption ? `<p class="ch-text words">${words(x.caption)}</p>` : ''}
        </div>
      </div>
    </section>`;
  }
  function textHTML(x, chapterNo) {
    if (!x.title && !x.caption) return '';
    const align = ['left', 'center', 'right'].includes(x.align) ? x.align : 'left';
    const st = [];
    const h = Math.round(+x.height); if (h > 0) st.push(`min-height:${Math.min(h, 4000)}px`, 'padding-top:0', 'padding-bottom:0');
    const ts = +x.size, cs = +x.csize;
    if (ts > 0) st.push(`--ts:${Math.min(ts, 400)}px`);
    if (cs > 0) st.push(`--cs:${Math.min(cs, 200)}px`);
    if (FONTS[x.font]) st.push(`--tf:${FONTS[x.font]}`);
    if (/^#[0-9a-f]{6}$/i.test(x.color || '')) st.push(`--tc:${x.color}`);
    if (chapterNo) return chapterHTML(x, chapterNo, st);
    // 流光记: a blank page with one line on it, in the leading language, the other small underneath
    if (!x.title && QZ.themes[pageTheme]) return `
    <section class="paper textblock center lg-line"${XJ_AIR.includes(x.ornament) ? ` data-air="${x.ornament}"` : ''}${toneAttr(x)}><div class="lg-verse reveal">${capRich(x.caption)}</div></section>`;
    return `
    <section class="paper textblock ${align}${DRAW_THEMES.has(pageTheme) && DOODLES[x.ornament] ? ' has-doodle' : ''}"${st.length ? ` style='${st.join(';')}'` : ''}${toneAttr(x)}>
      <div class="tb-in">
        ${DRAW_THEMES.has(pageTheme) && DOODLES[x.ornament] ? doodleSVG(x.ornament) : ''}
        ${x.kicker ? `<div class="tb-kicker reveal">${esc(x.kicker)}</div>` : ''}
        ${x.title ? `<h2 class="tb-title reveal">${text(x.title)}</h2>` : ''}
        ${x.caption ? `<p class="tb-cap reveal" style="--d:1">${text(x.caption)}</p>` : ''}
      </div>
    </section>`;
  }

  const SOUND = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z"/><path class="on" d="M10.6 5.6a3.4 3.4 0 0 1 0 4.8M12.4 3.8a6 6 0 0 1 0 8.4"/><path class="off" d="M10.5 6l4 4M14.5 6l-4 4"/></svg>';
  // Uploaded video or YouTube link. Both start muted when they come on screen and pause when they leave.
  function mediaHTML(x, i, total, side) {
    const w = +x.w || 16, h = +x.h || 9, cap = esc(x.caption || '');
    if (kindOf(x) === 'youtube') {
      const id = String(x.yt || '').match(/^[\w-]{11}$/) ? x.yt : ''; if (!id) return '';
      // full width: plays silently with no YouTube controls; a click opens it full screen with sound
      if (x.layout === 'fill') return `
    <section class="ytfull" style="--ar:${(w / h).toFixed(4)}" role="button" tabindex="0" data-yt-open="${id}" aria-label="Play the film full screen">
      <div class="clip yt bleed" data-yt="${id}" style="background-image:url('https://i.ytimg.com/vi/${id}/maxresdefault.jpg')"></div>
      <div class="yt-over"><span class="yt-play">Play film <b>▸</b></span>${x.caption ? `<span class="yt-cap">${capRich(x.caption)}</span>` : ''}</div>
    </section>`;
      return `
    <section class="paper spread single media ${side}"><figure class="frame media" style="--ar:${(w / h).toFixed(3)}">
      <div class="clip yt" style="aspect-ratio:${w}/${h}" data-yt="${id}"></div>
      <figcaption><b>№${pad2(i + 1)}</b>${cap}</figcaption></figure></section>`;
    }
    if (!x.src) return '';
    const vid = cls => `<video class="${cls}" src="${esc(x.src)}"${x.thumb ? ` poster="${esc(x.thumb)}"` : ''} muted loop playsinline preload="metadata" style="${pos(x)}"></video>` +
      `<button class="snd" type="button" aria-label="Sound">${SOUND}<span>Sound</span></button>`;
    if (x.layout === 'fill') {
      return `<section class="panel shot grow media" data-count="${pad2(i + 1)}" data-total="${pad2(total)}" data-cap="${esc(x.caption || '')}"><div class="bg">${vid('cover')}</div></section>`;
    }
    return `
    <section class="paper spread single media ${side}"><figure class="frame media" style="--ar:${(w / h).toFixed(3)}">
      <div class="clip" style="aspect-ratio:${w}/${h}">${vid('')}</div>
      <figcaption><b>№${pad2(i + 1)}</b>${cap}</figcaption></figure></section>`;
  }

  // Yunnan is an editorial journal, built entirely from the same backstage modules.
  // Chapter text, photo order, captions, crops and handscroll layers remain editable there.
  const ynID = x => 'yn-' + String(x.id || '').replace(/[^a-z0-9_-]/gi, '');
  function ynTextStyle(x) {
    const st = [];
    if (+x.size > 0) st.push(`--yn-ts:${Math.min(+x.size, 400)}px`);
    if (+x.csize > 0) st.push(`--yn-cs:${Math.min(+x.csize, 200)}px`);
    if (FONTS[x.font]) st.push(`--yn-tf:${FONTS[x.font]}`);
    if (/^#[0-9a-f]{6}$/i.test(x.color || '')) st.push(`--yn-tc:${x.color}`);
    if (+x.height > 0) st.push(`min-height:${Math.min(Math.round(+x.height), 4000)}px`);
    if (['center', 'right'].includes(x.align)) st.push(`text-align:${x.align}`);
    return st.length ? ` style='${st.join(';')}'` : '';
  }
  function ynMark(n) {
    const paths = [
      '<path d="M10 80 Q70 20 140 80 T280 80 T420 80 M10 100 Q70 40 140 100 T280 100 T420 100 M10 120 Q70 60 140 120 T280 120 T420 120"/>',
      '<path d="M90 10v160 M10 90h160 M34 34l112 112 M34 146L146 34 M270 10v160 M190 90h160 M214 34l112 112 M214 146L326 34"/><circle cx="90" cy="90" r="48"/><circle cx="270" cy="90" r="48"/>',
      '<path d="M10 145h400 M40 118h340 M75 118V85h270v33 M100 85V55h220v30 M155 55V30h110v25 M15 110q80 20 100-35 M405 110q-80 20-100-35 M60 47q80 25 110-20 M360 47q-80 25-110-20"/>',
      '<path d="M0 160l62-36 38 18 71-94 20 21 34-55 72 117 22-25 101 54 M171 48l5 38 15-17 18 18 16-73 16 92 15-20 M35 175l71-19 60 13 88-27 134 33"/>',
      '<path d="M30 140l60-74 75 33 70-66 88 44 62-40"/><circle cx="30" cy="140" r="3"/><circle cx="90" cy="66" r="3"/><circle cx="165" cy="99" r="3"/><circle cx="235" cy="33" r="3"/><circle cx="323" cy="77" r="3"/><circle cx="385" cy="37" r="3"/>'
    ];
    return `<svg class="yn-mark" viewBox="0 0 420 180" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true">${paths[(n - 1) % paths.length]}</svg>`;
  }
  // Resist-dye marks: slightly uneven stitched rings, petal knots and four-dot flowers.
  // Two ink weights soften the edges like dye spreading through cloth. No bitmap asset is needed.
  function ynDyeHTML() {
    let out = '';
    const ring = (cx, cy, r, phase) => {
      let d = '';
      for (let i = 0; i <= 100; i++) {
        const a = i / 100 * Math.PI * 2;
        const rr = r * (1 + .018 * Math.sin(a * 5 + phase) + .011 * Math.sin(a * 9 - phase));
        d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
      }
      return d + 'Z';
    };
    for (const [cx, cy, radius] of [[-8, 655, 245], [1005, 8, 245], [590, 56, 64]]) {
      const scale = radius / 245;
      out += `<circle cx="${cx}" cy="${cy}" r="${5 * scale}" fill="currentColor" stroke="none"/>`;
      [22, 36, 51, 69, 88, 115, 139, 160, 186, 208, 231].forEach((r, k) => {
        out += `<path d="${ring(cx, cy, r * scale, k * .7)}" stroke-width="${(k % 3 === 0 ? 3 : 1.9) * scale}" stroke-dasharray="${k % 3 === 0 ? `0 ${7 * scale}` : `${3.5 * scale} ${4.5 * scale}`}"/>`;
      });
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2;
        out += `<path d="${ring(cx + Math.cos(a) * 102 * scale, cy + Math.sin(a) * 102 * scale, 8 * scale, a)}" stroke-width="${2 * scale}" stroke-dasharray="0 ${5 * scale}"/>`;
      }
    }
    for (const [x, y] of [[34, 90], [314, 486], [487, 570], [780, 557], [966, 328], [701, 58]]) {
      out += `<g fill="currentColor" stroke="none"><circle cx="${x - 5}" cy="${y}" r="1.7"/><circle cx="${x + 5}" cy="${y}" r="1.7"/><circle cx="${x}" cy="${y - 5}" r="1.7"/><circle cx="${x}" cy="${y + 5}" r="1.7"/></g>`;
    }
    return `<svg class="yn-dye" viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><g class="yn-dye-bleed">${out}</g><g>${out}</g></svg>`;
  }
  function ynFigure(ph, n) {
    return `<figure class="frame yn-frame${isPortrait(ph) ? ' tall' : ''}" style="--ar:${(+ph.w || 3) / (+ph.h || 2)}">
      <button class="clip" type="button" aria-label="View photograph: ${esc(capLine(ph.caption))}" style="aspect-ratio:${+ph.w || 3}/${+ph.h || 2}">${img(ph)}</button>
      <figcaption><b>${pad2(n)}</b><span>${capHTML(ph.caption)}</span><i aria-hidden="true">↗</i></figcaption></figure>`;
  }
  function yunnanHTML(p) {
    const photos = p.photos || [], total = countOf(p), chapters = photos.filter(x => kindOf(x) === 'text' && x.style === 'chapter');
    const labels = chapters.map(x => x.kicker || x.title || 'Chapter');
    const index = chapters.map((x, i) => `<button type="button" data-yn-jump="${ynID(x)}"><b>${pad2(i + 1)}</b><span>${esc(String(x.title).replace(/\n/g, ' '))}</span>${ARROW}</button>`).join('');
    let html = `<article class="yn-journal">
      <section class="panel cover yn-cover" data-plx="5" aria-label="Yunnan, a photographic journal">
        <button type="button" class="bg" aria-label="View cover photograph">${img(coverOf(p), '', true)}</button><div class="shade"></div>
        <div class="yn-cover-top"><span>A photographic journal</span><span>${esc(p.subtitle || 'Yunnan, China')}</span></div>
        <div class="yn-cover-type"><div class="yn-eyebrow reveal">Dewen Tao · Selected photographs</div>
          <h1 class="reveal" style="--d:1">${esc(p.title)}</h1>
          <div class="yn-cover-foot reveal" style="--d:2"><p>A little closer<br><em>to the clouds.</em></p>
            <button type="button" data-yn-jump="yn-contents">Enter the journal <span>↓</span></button></div>
        </div><div class="yn-cover-side" aria-hidden="true">Water · Earth · Light</div>
      </section>
      <section class="paper yn-intro" id="yn-contents">
        <div class="yn-intro-heading"><div class="yn-eyebrow reveal">Field notes / Yunnan</div>
          <h2 class="reveal">Follow the water.<br>Stay for <em>the light.</em></h2>
          <div class="yn-edition reveal"><span>${pad2(chapters.length)} chapters</span><span>${pad2(total)} photographs</span><span>By Dewen Tao</span></div>
          <p class="yn-intro-note reveal">A passage through the southwest of China,<br>told in water, weather and the hours between.</p></div>
        <div class="yn-intro-right"><p class="yn-intro-copy reveal">${text(p.description)}</p><nav class="yn-contents" aria-label="Journal contents">${index}</nav></div>
      </section>`;
    let ch = 0, single = 0, pair = 0, num = 1;
    const numbers = new Map();
    photos.forEach(x => { numbers.set(x, num); num += kindOf(x) === 'text' ? 0 : kindOf(x) === 'stack' ? Math.max(1, (x.layers || []).length) : 1; });
    for (const s of layoutShots(photos)) {
      const x = s.items[0], n = numbers.get(x);
      if (s.type === 'text' && x.style === 'chapter') {
        if (ch) html += '</div>';
        ch++;
        html += `<div class="yn-part yn-part-${ch}${ch === 2 || ch === 5 ? ' yn-dark' : ''}"><section class="paper yn-chapter yn-chapter-${ch}${ch === 3 ? ' yn-dark' : ''}" id="${ynID(x)}" data-yn-chapter data-yn-label="${esc(x.kicker || x.title)}"${ynTextStyle(x)}>
          <div class="yn-chapter-meta reveal"><span>Chapter ${pad2(ch)}</span><span>${esc(x.kicker || '')}</span><b>${pad2(ch)} / ${pad2(chapters.length)}</b></div>
          <div class="yn-chapter-body"><h2 class="reveal">${text(x.title)}</h2><p class="reveal" style="--d:1">${text(x.caption)}</p></div>${ch === 2 ? ynDyeHTML() : ynMark(ch)}
          <div class="yn-chapter-rule" aria-hidden="true"><i></i></div></section>`;
      } else if (s.type === 'text') {
        html += `<section class="paper yn-verse"${ynTextStyle(x)}>${ch === 2 ? ynDyeHTML() : ''}<div class="yn-eyebrow reveal">${esc(x.kicker || 'A note along the way')}</div><h2 class="reveal">${text(x.title)}</h2>${x.caption ? `<p class="reveal">${text(x.caption)}</p>` : ''}</section>`;
      } else if (s.type === 'stack' && x.layout === 'scroll') {
        html += `<section class="paper roll yn-river yn-dark" aria-label="${esc(x.caption)}"><div class="stick">
          <div class="yn-river-head"><div><div class="yn-eyebrow">A study in movement</div><h3>${esc(x.caption)}</h3></div><p>Follow the current<br><span>Scroll to unfold →</span></p></div>
          <div class="roll-track">${(x.layers || []).map((l, j) => `<figure class="frame roll-item yn-frame" style="--ar:${(+l.w || 3) / (+l.h || 2)}"><button class="clip" type="button" aria-label="View photograph: ${esc(l.label)}">${img({ ...l, caption: l.label })}</button><figcaption><b>${pad2(n + j)}</b><span>${esc(l.label)}</span></figcaption></figure>`).join('')}</div>
          <div class="yn-river-controls"><button type="button" data-yn-river="-1" aria-label="Previous river photograph">←</button><span>One river. Many ways of seeing.</span><button type="button" data-yn-river="1" aria-label="Next river photograph">→</button></div><div class="roll-line"><i></i></div></div></section>`;
      } else if (s.type === 'stack') {
        html += stackHTML(x, n - 1);
      } else if (s.type === 'dawn') {
        html += `<section class="dawn yn-wait" aria-label="Mountain light, a scroll study"><div class="stick"><button class="bg" type="button" aria-label="View photograph: ${esc(x.caption)}">${img(x)}</button><div class="dawn-cold"></div>
          <div class="yn-wait-type"><div class="yn-eyebrow">An exercise in waiting</div><h2>A few minutes.<br><em>An entire mountain.</em></h2></div>
          <div class="yn-wait-note"><span>${pad2(n)} &nbsp; ${esc(x.caption)}</span><span>Keep scrolling. Let the light arrive.</span><i></i></div></div></section>`;
      } else if (s.type === 'pair') {
        const [a, b] = s.items, shape = isPortrait(a) && isPortrait(b) ? 'portraits' : isPortrait(a) || isPortrait(b) ? 'mixed' : '';
        html += `<section class="paper yn-spread yn-pair ${shape} ${pair++ % 2 ? 'reverse' : ''}">${ynFigure(a, n)}${ynFigure(b, numbers.get(b))}</section>`;
      } else if (s.type === 'full' || s.type === 'wide') {
        html += `<section class="paper yn-photo-page"><div class="panel shot ${s.type === 'wide' ? 'wide' : 'yn-bleed'}" ${s.type === 'wide' ? `style="aspect-ratio:${+x.w || 3}/${+x.h || 2}"` : 'data-plx="3"'}>
          <button class="bg" type="button" aria-label="View photograph: ${esc(capLine(x.caption))}">${img(x)}</button></div>
          <div class="yn-photo-caption"><b>${pad2(n)}</b><span>${esc(capLine(x.caption))}</span><span>Yunnan / Field notes</span></div></section>`;
      } else if (s.type === 'video' || s.type === 'youtube') {
        html += mediaHTML(x, n - 1, total, 'l');
      } else {
        html += `<section class="paper yn-spread yn-single ${single++ % 2 ? 'right' : ''}"><div class="yn-margin-note"><span>Yunnan</span><i></i><span>Field note ${pad2(n)}</span></div>${ynFigure(x, n)}</section>`;
      }
    }
    if (ch) html += '</div>';
    const next = projects.length > 1 ? projects[(projects.indexOf(p) + 1) % projects.length] : null;
    html += `<footer class="paper yn-colophon"><div class="yn-eyebrow reveal">End of the journal</div><h2 class="reveal">The journey ends.<br><em>The light stays.</em></h2><p class="reveal">${pad2(total)} photographs from Yunnan. Thank you for wandering.</p>
      <div class="yn-colophon-row"><a href="/photo">Explore all projects ${ARROW}</a><span>Photographs © Dewen Tao</span><button type="button" data-yn-top>Back to the beginning ↑</button></div></footer>`;
    if (next) html += `<section class="next yn-next" id="next" data-href="/photo/${esc(next.slug)}"><div class="bg">${img(coverOf(next))}</div><div class="next-inner"><div class="yn-eyebrow">Another place, another story</div><a class="yn-next-link" href="/photo/${esc(next.slug)}"><span>${esc(next.title)}</span>${ARROW}</a><div class="next-line">Keep scrolling to continue</div><div class="ring"><svg class="arc" viewBox="0 0 72 72"><circle class="track" cx="36" cy="36" r="34"/><circle class="fill" cx="36" cy="36" r="34" pathLength="100"/></svg><span>↓</span></div></div></section>`;
    html += `</article><nav class="yn-guide is-hidden" aria-label="Yunnan chapters"><button class="yn-guide-title" type="button" data-yn-top>Yunnan <em>Field journal</em></button><div class="yn-guide-chapters">${chapters.map((x, i) => `<button type="button" data-yn-jump="${ynID(x)}" aria-label="Chapter ${i + 1}: ${esc(x.title.replace(/\n/g, ' '))}"><b>${pad2(i + 1)}</b><span>${esc(labels[i])}</span></button>`).join('')}</div><div class="yn-guide-progress" aria-hidden="true"><i></i></div></nav>`;
    return html;
  }

  function projectHTML(p) {
    if (p.theme === 'yunnan') return yunnanHTML(p);
    pageTheme = p.theme || '';
    const photos = p.photos || [], total = countOf(p), idx = projects.indexOf(p);
    const next = projects.length > 1 ? projects[(idx + 1) % projects.length] : null;
    const pl = placeOf(p);
    edge = { code: [pl.lat, pl.zh].filter(Boolean).join(' ') || p.title, coords: pl.coords || (p.set ? QZ.vol(p.theme, lang) : '') };
    chTotal = photos.filter(x => kindOf(x) === 'text' && x.style === 'chapter').length;
    xjFlights = new Map();
    if (SPATIAL[pageTheme]) {
      let cur = null;
      for (const x of photos) {
        if (kindOf(x) === 'text' && x.style === 'chapter') { cur = []; xjFlights.set(x, cur); }
        else if (cur && visual(x)) cur.push(kindOf(x) === 'stack' ? Object.assign({}, x, { src: x.src, mid: x.mid }) : x);
      }
    }
    let html = `
    <section class="panel cover grow" data-plx="8">
      <div class="bg">${img(coverOf(p), '', true)}</div><div class="shade"></div>
      ${plate(p, { h: 'h1' })}
      ${total ? '<div class="scroll-hint"><i></i></div>' : ''}
    </section>`;
    if (pageTheme === 'beijing') html += `<div class="bj-ruler is-hidden" aria-hidden="true"><span class="bj-r-top">永定门<em>Yongdingmen</em></span><span class="bj-r-bar"><i></i></span><span class="bj-r-km">0.0 km</span><span class="bj-r-bot">钟鼓楼<em>Bell &amp; Drum Towers</em></span></div>`;
    if (p.description) {
      html += `
    <section class="paper preface">
      <div class="label reveal"><span>${p.set ? esc(QZ.vol(p.theme, lang)) : `Album ${pad2(projects.filter(q => !q.set).indexOf(p) + 1)}`}</span><b>${esc(p.set ? frames(total) : p.subtitle || plural(total))}</b></div>
      <p class="statement words">${words(p.description)}</p>
      ${p.set ? contentsHTML(p) : ''}
    </section>`;
    }
    if (p.set) html += markHTML(p);
    let pairs = 0, singles = 0, chapters = 0, pps = 0;
    for (const s of layoutShots(photos, { screens: true })) {
      const x0 = s.items[0];
      if (s.type === 'pano') {
        html += panoHTML(x0, s.from, total, pl);
      } else if (s.type === 'wide') {   // whole photo, as wide as the screen; its height follows the photo
        const x = s.items[0];
        html += `<section class="panel shot wide" style="aspect-ratio:${+x.w || 3}/${+x.h || 2}" data-count="${pad2(s.from + 1)}" data-total="${pad2(total)}" data-cap="${esc(x.caption || '')}"${atAttr(x)}><div class="bg">${img(x)}${fxIn(x)}</div></section>`;
      } else if (s.type === 'full') {
        const x = s.items[0];
        html += `<section class="panel shot grow" style="--ar:${+x.w || 3}/${+x.h || 2}" data-count="${pad2(s.from + 1)}" data-total="${pad2(total)}" data-cap="${esc(x.caption || '')}"${atAttr(x)}><div class="bg">${img(x)}${fxIn(x)}</div></section>`;
      } else if (s.type === 'dawn') {
        html += dawnHTML(s.items[0], s.from, total, s.chap);
      } else if (s.type === 'pair') {
        const [a, b] = s.items, kind = isPortrait(a) && isPortrait(b) ? 'pp' : isPortrait(a) ? 'pl' : isPortrait(b) ? 'lp' : (pairs % 2 ? 'sl' : 'ls');
        pairs++;
        if (kind === 'ls' || kind === 'sl') {   // two landscapes: pinned while they trade sizes
          const ar = Math.max((+a.w || 3) / (+a.h || 2), (+b.w || 3) / (+b.h || 2)).toFixed(3);
          html += `<section class="paper spread pair swap ${kind}" style="--ar:${ar}"><div class="stick">${frame1(a, s.from)}${frame1(b, s.from + 1)}</div></section>`;
        } else {
          // photos of different shapes side by side share one height: top and bottom edges line up (columns in
          // proportion to their aspect ratios). Two portraits: every other pair on the page lines up the same way, the
          // rest keep their stagger (owner, Dec 2026).
          const even = kind !== 'pp' || pps++ % 2 === 1;
          const cols = even ? ` style="grid-template-columns:${((+a.w || 3) / (+a.h || 2)).toFixed(3)}fr ${((+b.w || 3) / (+b.h || 2)).toFixed(3)}fr"` : '';
          html += `<section class="paper spread pair ${kind}${even ? ' even' : ''}"${cols}>${frame1(a, s.from)}${frame1(b, s.from + 1)}</section>`;
        }
      } else if (s.type === 'screen') {
        html += screenHTML(s, pl);
      } else if (s.type === 'text') {
        html += textHTML(s.items[0], s.items[0].style === 'chapter' ? ++chapters : 0);
      } else if (s.type === 'stack') {
        html += stackHTML(s.items[0], s.from);
      } else if (s.type === 'video' || s.type === 'youtube') {
        html += mediaHTML(s.items[0], s.from, total, singles++ % 2 ? 'r' : 'l');
      } else {
        const side = singles++ % 2 ? 'r' : 'l', x = s.items[0], nt = sideNote(x);
        // a single photo never sits alone on one side of an empty page: its "note" goes in the free half
        html += nt ? `<section class="paper spread single note ${side}">${side === 'r' ? nt + frame1(x, s.from) : frame1(x, s.from) + nt}</section>`
          : `<section class="paper spread single ${side}">${frame1(x, s.from)}</section>`;
      }
    }
    if (p.set) html += whereaboutsHTML(p);
    const m = next && placeOf(next), target = next ? { href: '/photo/' + next.slug, title: m.big || next.title, sub: m.en || next.subtitle || '', image: coverOf(next), line: ui('Keep scrolling for the next album') }
                        : { href: '/photo', title: content.site.title || 'Home', sub: '', image: coverOf(projects[0]), line: ui('Keep scrolling to return home') };
    html += `
    <section class="next" id="next" data-href="${esc(target.href)}">
      <div class="bg">${img(target.image)}</div>
      <div class="next-blur" aria-hidden="true">${img(target.image)}</div>
      <div class="next-inner">
        <div class="next-line">${target.line}</div>
        <div class="ring">
          <svg class="arc" viewBox="0 0 72 72"><circle class="track" cx="36" cy="36" r="34"/><circle class="fill" cx="36" cy="36" r="34" pathLength="100"/></svg>
          <svg class="arrow" width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v10M4 9l4 4 4-4"/></svg>
        </div>
        <div class="next-title">${esc(target.title)}</div>
        ${target.sub ? `<div class="next-sub">${esc(target.sub)}</div>` : ''}
      </div>
    </section>`;
    return html;
  }

  // ---------- nav + albums menu ----------
  // The nav is plain type: the name on the left, where you are in the middle, "Albums" on the right, which
  // opens a full-screen index (a photograph of the album you point at shows beside the list).
  function buildNav() {
    const site = content.site || {};
    // the name alone; the word "Photography" is the left half of the section switch beside it (public/shared/)
    const full = site.title || 'Photography', b = $('#brand');
    menuBtn.firstElementChild.textContent = ui('Albums'); menuBtn.setAttribute('aria-label', ui('Albums')); langBtn.dataset.on = lang;
    langBtn.setAttribute('aria-label', lang === 'zh' ? '切换到英文优先 Switch to English first' : 'Switch to Chinese first 切换到中文优先');
    b.textContent = full.replace(/\s*Photography\s*$/i, '') || full; b.dataset.title = full; b.setAttribute('aria-label', full);
    menu.innerHTML = `<div class="menu-in">
      <div class="menu-head"><span>${ui('Albums')}</span><span>${pad2(projects.length)}</span></div>
      ${setHTML(null)}
      <nav class="menu-list">${projects.map((p, i) => { if (p.set && QZ.themes[p.theme]) return ''; const pl = placeOf(p); return `<a href="/photo/${esc(p.slug)}" data-i="${i}"><b>${pad2(i + 1)}</b><span class="t${isCJK(pl.big) ? ' cjk' : ''}">${esc(pl.big)}</span><em${isCJK(pl.en) ? ' class="cjk"' : ''}>${esc(pl.en)}</em><span class="c">${esc(pl.coords)}</span></a>`; }).join('')}
        <a href="/photo" class="home"><b>00</b><span class="t${lang === 'zh' ? ' cjk' : ''}">${ui('Index')}</span><em>${ui('The beginning')}</em></a>
        ${String(site.about || '').trim() ? `<a href="/photo#about" class="home" data-about><b>◦</b><span class="t${lang === 'zh' ? ' cjk' : ''}">${ui('About')}</span><em>${esc(authorName())}</em></a>` : ''}</nav>
      <div class="menu-peek" aria-hidden="true">${projects.map((p, i) => `<div data-i="${i}">${img(coverOf(p))}</div>`).join('')}</div>
    </div>`;
    $$('.menu-list a[data-i]', menu).forEach(a => a.addEventListener('pointerenter', () => peek(+a.dataset.i)));
    $$('.lg-set a', menu).forEach(a => a.addEventListener('pointerenter', () => peek(projects.findIndex(p => '/photo/' + p.slug === a.getAttribute('href')))));
    homes = new Map(); projects.filter(p => !p.set).forEach(p => p.photos.forEach(x => (kindOf(x) === 'stack' ? [x, ...(x.layers || [])] : [x]).forEach(l => { if (l.src && !homes.has(l.src)) homes.set(l.src, p); })));
  }
  const authorName = () => { const w = content.site || {}, full = String(w.title || ''); return w.author || full.replace(/\s*photograph(y|s)\s*$/i, '').trim() || full; };
  langBtn.addEventListener('click', () => setLang(lang === 'zh' ? 'en' : 'zh'));
  // "About" in the menu: the author's words at the foot of the home page, from any page
  const aboutTop = () => { const e = document.getElementById('about'); return e ? e.getBoundingClientRect().top + scrollY + Math.min(innerHeight * .16, 150) : 0; };
  function toAbout() {
    if (location.pathname !== PHOTO) history.pushState(null, '', PHOTO);
    return render(aboutTop);
  }
  function peek(i) { $$('.menu-peek > div', menu).forEach(d => d.classList.toggle('on', +d.dataset.i === i)); }
  function setMenu(open) {
    if (open === document.body.classList.contains('menu-open')) return;
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) { menu.hidden = false; void menu.offsetWidth; menu.classList.add('open'); Smooth.stop(); peek(route.type === 'project' ? projects.indexOf(route.project) : 0); }
    else { menu.classList.remove('open'); setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, 700); }
  }
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  function markWhere(r) {
    if (r.type === 'project') {
      const p = r.project, pl = placeOf(p), i = projects.filter(q => !q.set === !p.set).indexOf(p);
      where.innerHTML = `<b>${pad2(i + 1)}</b>${[pl.big, pl.en].filter(Boolean).map(x => isCJK(x) ? `<span>${esc(x)}</span>` : esc(x)).join(' ')}`;
    } else where.innerHTML = `<b>00</b>${ui('Index')}`;
    $$('.menu-list a, .lg-set a', menu).forEach(a => a.classList.toggle('on', a.getAttribute('href') === r.hash));
  }

  // ---------- router ----------
  let route = { type: 'home' }, prevRoute = null;
  let instant = false, homeTop = false, rendering = false;
  let stacks = [], mediaIO = null, dawns = [], rolls = [], panos = [];
  let panels = [], papers = [], wordSets = [], swaps = [], onLight = false, nextEl = null, revealIO = null;
  let toneMarks = [], toneKey = '', toneDark = false;
  let ynChapters = [], ynGuide = null, ynActive = -1, bjRuler = null, lgMark = null, lgCh = [];
  const TONE_VARS = ['--cloth', '--cloth-hi', '--cloth-lo', '--pink', '--pink-2', '--pink-3', '--accent', '--pat'];
  const mixTone = (a, b, k) => {
    const m = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
    return { bg: m(a.bg, b.bg), hi: m(a.hi, b.hi), lo: m(a.lo, b.lo), ink: m(a.ink, b.ink), ac: m(a.ac, b.ac), pat: a.pat + (b.pat - a.pat) * k };
  };
  // each tone mark starts dyeing the page when its top enters the bottom of the screen and is done
  // by the time it reaches the top fifth; marks are in page order, so later ones blend over earlier ones
  function applyTones(vh) {
    let c = TONES[BASE_TONE[document.body.dataset.theme]] || TONES.indigo;
    for (const m of toneMarks) {
      const k = Math.min(1, Math.max(0, (vh * 0.9 - rect(m.el).top) / (vh * 0.7)));
      if (k <= 0) break;
      c = mixTone(c, m.t, k * k * (3 - 2 * k));
    }
    const rgb = v => `rgb(${v.slice(0, 3).map(Math.round)})`, rgba = (v, a) => `rgba(${v.slice(0, 3).map(Math.round)},${(a == null ? v[3] : a).toFixed(3)})`;
    const vals = [rgb(c.bg), rgba(c.hi), rgba(c.lo), rgb(c.ink), rgba(c.ink, .7), rgba(c.ink, .42), rgb(c.ac), c.pat.toFixed(3)];
    const key = vals.join('|');
    toneDark = c.bg[0] + c.bg[1] + c.bg[2] < 330;   // dark page: the nav keeps light ink even over paper
    if (key === toneKey) return;
    toneKey = key;
    const s = document.body.style;
    TONE_VARS.forEach((k, i) => s.setProperty(k, vals[i]));
  }

  // Addresses: /photo = the photography home, /photo/<slug> = an album. (Before Dec 2026 they were #/ and #/p/<slug>;
  // fixAddress() turns those, and the bare domain, into the new form.) Later /art and /design can sit beside /photo.
  const PHOTO = '/photo';
  function parse() {
    const m = location.pathname.match(/^\/photo\/([^/]+)\/?$/);
    if (m) { const p = projects.find(x => x.slug === decodeURIComponent(m[1])); if (p) return { type: 'project', project: p, hash: PHOTO + '/' + p.slug }; }
    return { type: 'home', hash: PHOTO };
  }
  // albums renamed when the site moved to /photo (Dec 2026): old links keep working
  const OLD_SLUGS = { 'project-uve5': 'beijing', 'project-05a5': 'huizhou', 'project-vpo0': 'caiyun', 'project-aj04': 'xinjiang',
    'project-znhz': 'lingyin', 'project-rgmj': 'suzhou', ber: 'beijing',
    // the twelve albums of 千字文 (Dec 29–30 2026) → the book of 流光记 that holds most of their photographs
    sky: 'shanshui', earth: 'shanshui', ink: 'loutai', gold: 'loutai', eaves: 'loutai', time: 'shijing', water: 'shanshui', wild: 'shanshui', sun: 'zhaomu', moon: 'zhaomu', full: 'shijing', dusk: 'zhaomu' };
  function fixAddress() {
    const old = location.hash.match(/^#\/p\/(.+)$/) || location.pathname.match(/^\/photo\/([^/]+)\/?$/);
    const slug = old && decodeURIComponent(old[1]);
    let want = old && (location.hash || OLD_SLUGS[slug]) ? PHOTO + '/' + (OLD_SLUGS[slug] || slug) : null;
    if (!want) { const r = parse(); if (location.pathname !== r.hash || location.hash) want = r.hash; }   // "/", "/index.html", unknown album → home
    if (want) history.replaceState(null, '', want);
  }
  function navigate(url) {
    if (location.pathname !== url) history.pushState(null, '', url);
    return render();
  }

  // spot: where on the new page to start (a function, asked once the page stands); left out = the top, or the album just left
  let findSrc = '';
  function findShot(src, smooth) {
    const im = $$('img', view).find(x => x.dataset.full === src || x.getAttribute('src') === src); if (!im) return;
    const el = im.closest('.stick') ? im.closest('section') : im; cancelSnap(); Smooth.stop();
    el.scrollIntoView({ block: el === im ? 'center' : 'start', behavior: smooth && !reduceMotion ? 'smooth' : 'instant' });
  }
  async function render(spot) {
    if (rendering) return; rendering = true;
    const r = parse(), skip = instant; instant = false;
    cancelSnap(); closeZoom(true); Smooth.stop();
    hud.classList.remove('show'); hudKey = null;
    if (!skip && view.childElementCount) { view.classList.add('out'); await wait(300); }

    prevRoute = route; route = r;
    view.innerHTML = r.type === 'project' ? projectHTML(r.project) : (projects.length || content.hero ? homeHTML() : '<div class="empty">No content yet.</div>');
    document.title = r.type === 'project' ? `${r.project.title} — ${content.site.title || ''}` : (content.site.title || 'Photography');
    // per-album page style ("theme"), set in the backstage; "indigo" is a dark theme
    const theme = r.type === 'project' && /^[a-z]+$/.test(r.project.theme || '') ? r.project.theme : '';
    document.body.dataset.theme = theme;
    document.body.classList.toggle('spatial', !!SPATIAL[theme]);
    document.body.classList.toggle('lg', !!QZ.themes[theme]);
    document.body.classList.toggle('theme-dark', theme === 'indigo');
    document.body.classList.toggle('home', r.type === 'home');

    // returning home with the Back button lands on the project you just left
    let top = 0;
    if (r.type === 'home' && prevRoute && prevRoute.type === 'project' && !homeTop) {
      const el = document.getElementById('proj-' + prevRoute.project.slug);
      if (el) top = el.getBoundingClientRect().top + window.scrollY;   // (offsetTop is relative to a positioned parent)
    }
    homeTop = false;
    if (typeof spot === 'function') top = Math.max(0, spot());
    window.scrollTo({ top, behavior: 'instant' });

    setupView();
    if (typeof spot === 'function') { const y = Math.max(0, spot()); if (Math.abs(y - window.scrollY) > 2) window.scrollTo({ top: y, behavior: 'instant' }); }   // the landing has only now got its full length
    if (findSrc) { const f = findSrc; findSrc = ''; requestAnimationFrame(() => findShot(f)); }
    markWhere(r); setMenu(false);
    if (!skip) { view.classList.add('pre'); view.classList.remove('out'); void view.offsetWidth; view.classList.remove('pre'); }
    rendering = false; scrollRef = window.scrollY;
    if (!skip) poke();   // after the keep-scrolling hand-off the reader is still scrolling down: leave the chrome as it was
    if (parse().hash !== r.hash) render();
  }

  function setupView() {
    if (revealIO) revealIO.disconnect();
    revealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { threshold: 0.25 });
    panels = $$('.panel, .next', view).map(el => ({
      el, plx: reduceMotion ? 0 : (+el.dataset.plx || 0) / 100, imgs: $$('.bg img, .bg .sparkle', el), all: $$('img', el), shot: el.classList.contains('shot'),
      grow: !reduceMotion && el.classList.contains('grow'), f: -1,
    }));
    panels.forEach(p => revealIO.observe(p.el));
    $$('.frame, .paper .reveal, .chapter, .pa-doodle', view).forEach(el => revealIO.observe(el));
    papers = document.body.classList.contains('theme-dark') ? [] : $$('.paper, .sg, .rm', view).filter(el => !el.closest('.yn-dark') && !el.classList.contains('yn-photo-page'));   // dark sections and photographs keep the light nav
    dawns = $$('.dawn', view).map(el => ({ el, sun: -1 }));
    if (window.DawnLight && !reduceMotion) for (const o of dawns) if (o.el.classList.contains('play')) DawnLight.play(o.el, { tip: lang === 'zh' ? (matchMedia('(pointer: coarse)').matches ? '用手指带着光走' : '移动鼠标，带着光走') : (matchMedia('(pointer: coarse)').matches ? 'Carry the light with a finger' : 'Move the mouse to carry the light'), hdr: lang === 'zh' ? '开关 HDR' : 'HDR on or off' });
    rolls = $$('.roll', view).map(el => ({ el, track: $('.roll-track', el), items: $$('.roll-item', el), w: 0, p: -1, screen: el.classList.contains('screen'), say: $('.scr-say', el), says: $('.scr-say', el) && $$('.ss', el) }));
    panos = $$('.pano', view).map(el => ({ el, dark: $('.pano-dark', el), dk: -1, im: $('.pano-img', el), bar: $('.pano-bar', el), win: $('.pb-map i', el), ar: +getComputedStyle(el).getPropertyValue('--ar') || 3, key: '' }));
    sizeRolls();
    $$('.chapter svg.contour', view).forEach(drawContour);
    $$('.chapter svg.shibori', view).forEach(drawShibori);
    $$('.chapter svg.pa-roofs', view).forEach(drawRoofs);
    $$('.chapter svg.pa-rose', view).forEach(drawRose);
    $$('.sparkle', view).forEach(placeSparkles);
    $$('canvas.fw', view).forEach(startFireworks);
    TONE_VARS.forEach(k => document.body.style.removeProperty(k)); toneKey = ''; toneDark = false;
    toneMarks = document.body.classList.contains('theme-dark') || !!BASE_TONE[document.body.dataset.theme]
      ? $$('[data-tone]', view).map(el => ({ el, t: TONES[el.dataset.tone] })).filter(m => m.t) : [];
    swaps = $$('.spread.swap', view).map(el => ({ el, stick: $('.stick', el), sl: el.classList.contains('sl'), s: -1 }));
    stacks = $$('.stack', view).map(el => ({ el, imgs: $$('img.layer', el), when: $('.when', el), ticks: $$('.ticks i', el), ops: [], cur: 0 }));
    if (mediaIO) mediaIO.disconnect();
    mediaIO = new IntersectionObserver(es => es.forEach(e => playMedia(e.target, e.isIntersecting)), { threshold: 0.35 });
    $$('video, .clip.yt', view).forEach(el => mediaIO.observe(el));
    wordSets = $$('.words', view).map(el => ({ el, ws: $$('.w', el), n: -1 }));
    ynGuide = $('.yn-guide', view); ynActive = -1;
    ynChapters = $$('[data-yn-chapter]', view);
    nextEl = $('#next', view);
    charge.v = 0; charge.done = false; charge.arrived = 0;
    Threshold.setup();
    Xj.setup();
    if (window.HomeLanding) window.HomeLanding.setup(view, landingAPI());
    bjRuler = $('.bj-ruler', view);
    lgMark = $('.lg-mark', view); lgCh = lgMark ? $$('.xj-ch', view) : [];
    lastY = -1;
  }

  // ---------- 时空集: turning frames, the air ----------
  const Xj = (() => {
    let on = false, frames = [], chs = [], cv = null, ctx = null, W = 0, H = 0, dpr = 1, parts = [], air = '', lastY = 0, ink = [255, 255, 255];
    function setup() {
      on = document.body.classList.contains('spatial');
      if (cv) { cv.remove(); cv = null; }
      frames = []; chs = []; parts = []; air = '';
      if (!on) return;
      chs = $$('.xj-ch, .lg-line[data-air]', view);
      frames = $$('.frame', view).filter(f => !f.closest('.roll')).map(el => ({ el, p: 9 }));
      cv = document.createElement('canvas'); cv.className = 'xj-air'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv); ctx = cv.getContext('2d'); air = chs[0] ? chs[0].dataset.air : 'snow'; size();
      lastY = window.scrollY;
    }
    function size() {
      if (!cv) return;
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const n = W <= 760 ? 70 : 150;
      parts = Array.from({ length: n }, () => spawn(true));
    }
    addEventListener('resize', () => { if (on) size(); });
    let puffC = null;
    const puff = () => { if (puffC) return puffC; puffC = document.createElement('canvas'); puffC.width = puffC.height = 128; const g = puffC.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.45, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return puffC; };
    const FLAGS = [[62, 112, 176], [238, 236, 228], [200, 62, 50], [62, 140, 96], [226, 172, 60]];   // blue, white, red, green, yellow
    // one particle of the current air; "fresh" scatters it over the whole screen instead of an edge
    function spawn(fresh, p) {
      p = p || {};
      const k = air || 'snow', z = 0.35 + Math.random() * 0.65;
      p.k = k; p.z = z; p.life = 8 + Math.random() * 10; p.age = fresh ? Math.random() * p.life : 0; p.ph = Math.random() * 6.28; p.rot = Math.random() * 6.28;
      p.x = Math.random() * W; p.y = Math.random() * H;
      if (!fresh) {   // enter from the side they travel from, spread out so they don't arrive in a line
        if (k === 'snow' || k === 'petals' || k === 'leaves' || k === 'rain' || k === 'lungta') p.y = -10 - Math.random() * H * 0.12;
        else if (k === 'sand' || k === 'flagbits') p.x = -10 - Math.random() * W * 0.12;
        else if (k === 'glint' || k === 'motes' || k === 'bokeh') p.y = H + 10 + Math.random() * H * 0.12;
        // fireflies and stars simply appear where they are
      }
      p.c = Math.floor(Math.random() * 5); p.v = 0.7 + Math.random() * 1.1;
      p.few = Math.random() > .1;
      p.r = k === 'cloud' ? 130 + Math.random() * 190 : k === 'ripple' ? 7 + Math.random() * 20 : k === 'lungta' ? 3.5 + Math.random() * 5 : k === 'flagbits' ? 2.4 + Math.random() * 2.6 : k === 'rain' ? 8 + Math.random() * 10 : k === 'bokeh' ? 6 + Math.random() * 12 : k === 'leaves' ? 3 + Math.random() * 3 : k === 'fireflies' ? 1 + Math.random() * 1.2 : k === 'stars' ? 0.4 + Math.random() * 0.8 : k === 'petals' ? 2.6 + Math.random() * 3 : k === 'sand' ? 0.6 + Math.random() * 0.9 : k === 'snow' ? 0.9 + Math.random() * 1.8 : k === 'glint' ? 0.5 + Math.random() * 0.8 : 0.7 + Math.random() * 1.6;
      return p;
    }
    function scroll(vh) {
      if (!on) return;
      // the chapter whose opening has come up past the middle of the screen decides the air
      let active = null;
      for (const el of chs) if (rect(el).top < vh * 0.6) active = el;
      const a = active ? active.dataset.air : (chs[0] ? chs[0].dataset.air : 'snow');
      if (a !== air) { air = a; for (const p of parts) { p.life = Math.min(p.life, p.age + 0.4 + Math.random() * 2.2); p.swap = true; } }   // the old air fades out over a moment
      // framed photographs turn towards you as they reach the middle of the screen
      for (const fr of frames) {
        const r = rect(fr.el); if (r.bottom < -100 || r.top > vh + 100) continue;
        const p = reduceMotion ? 0 : +Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / (vh * 0.85))).toFixed(3);
        if (p !== fr.p) { fr.p = p; fr.el.style.setProperty('--p', p); fr.el.style.setProperty('--a', Math.abs(p)); }
      }
    }
    function tick(t, dt) {
      if (!on || !cv || document.hidden || reduceMotion) return;
      const y = window.scrollY, dy = y - lastY; lastY = y;
      const st = getComputedStyle(document.body).getPropertyValue('--pink');
      const m = st.match(/\d+/g); if (m) ink = m.slice(0, 3).map(Number);
      const dark = (ink[0] + ink[1] + ink[2]) / 3 > 140;   // light ink = a dark page
      const C = {
        snow: dark ? [255, 255, 255] : [120, 132, 142], sand: dark ? [214, 196, 160] : [150, 132, 104],
        glint: dark ? [200, 244, 244] : [40, 150, 160], motes: dark ? [238, 150, 104] : [196, 120, 70], petals: [232, 164, 178],
        bokeh: dark ? [246, 190, 110] : [210, 140, 80], fireflies: [214, 240, 120], stars: dark ? [240, 244, 255] : [90, 100, 130],
        leaves: dark ? [150, 196, 98] : [104, 150, 70], rain: dark ? [196, 210, 236] : [96, 110, 136],
        ripple: dark ? [214, 236, 246] : [44, 116, 172], cloud: [255, 255, 255],
        lungta: dark ? [250, 240, 224] : [150, 112, 84], flagbits: [0, 0, 0],
      };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const s = t / 1000, lgxi = document.body.dataset.theme === 'lgxi';
      for (const p of parts) {
        p.age += dt;
        if (p.age > p.life) { const sw = p.swap && p.age > p.life; spawn(sw, p); if (sw) { p.age = 0; p.swap = false; } }
        const z = p.z;
        if (p.k === 'snow') { p.y += (14 + 26 * z) * dt; p.x += Math.sin(s * 0.7 + p.ph) * 10 * dt + 4 * dt; }
        else if (p.k === 'sand') { p.x += (70 + 150 * z) * dt; p.y += (Math.sin(s * 2 + p.ph) * 8 + 4) * dt; }
        else if (p.k === 'glint') { p.y -= (4 + 8 * z) * dt; p.x += Math.sin(s * 0.5 + p.ph) * 4 * dt; }
        else if (p.k === 'motes') { p.y -= (6 + 12 * z) * dt; p.x += Math.sin(s * 0.6 + p.ph) * 9 * dt; }
        else if (p.k === 'bokeh') { p.y -= (3 + 6 * z) * dt; p.x += Math.sin(s * 0.3 + p.ph) * 5 * dt; }
        else if (p.k === 'fireflies') { p.x += Math.sin(s * 0.9 + p.ph) * 16 * dt; p.y += Math.cos(s * 0.7 + p.ph * 1.3) * 12 * dt; }
        else if (p.k === 'stars') { /* still: they only move with the scroll */ }
        else if (p.k === 'rain') { p.y += (380 + 420 * z) * dt; p.x += (40 + 30 * z) * dt; }
        else if (p.k === 'cloud') { p.x += (7 + 12 * z) * dt; }
        else if (p.k === 'ripple') { p.x += Math.sin(s * 0.5 + p.ph) * 7 * dt; }
        else if (p.k === 'lungta') { p.y += (16 + 30 * z) * dt; p.x += (Math.sin(s * 0.9 + p.ph) * 34 + Math.sin(s * 0.23) * 22) * dt; p.rot += dt * p.v * 0.7; }   // printed papers: tumbling, all caught by the same slow gusts
        else if (p.k === 'flagbits') { p.x += (46 + 70 * z + Math.sin(s * 0.4) * 26) * dt; p.y += Math.sin(s * 1.6 + p.ph) * 16 * dt; p.rot += dt * p.v; }   // scraps of prayer flag on a steady wind
        else if (p.k === 'leaves') { p.y += (12 + 18 * z) * dt; p.x += (Math.sin(s * 0.8 + p.ph) * 30 + 6) * dt; p.rot += dt * (0.6 + z); }
        else { p.y += (18 + 26 * z) * dt; p.x += (Math.sin(s * 1.1 + p.ph) * 26 + 10) * dt; p.rot += dt * (0.8 + z); }
        p.y -= dy * (p.k === 'stars' ? 0.08 * z : 0.25 + z * 0.5);   // nearer particles slide further when you scroll: depth (stars are far)
        // the air wraps around the screen (so a fast scroll never empties it or bunches it at one edge)
        if (p.y < -H * 0.1) p.y += H * 1.2; else if (p.y > H * 1.1) p.y -= H * 1.2;
        if (p.x < -W * 0.1) p.x += W * 1.2; else if (p.x > W * 1.1) p.x -= W * 1.2;
        const life = Math.min(1, p.age / 0.8, (p.life - p.age) / 0.8);
        let a = Math.max(0, life) * (0.35 + z * 0.55);
        if (p.k === 'glint' || p.k === 'stars') a *= 0.35 + 0.65 * Math.max(0, Math.sin(s * (p.k === 'stars' ? 0.8 + z : 2 + z * 3) + p.ph));
        else if (p.k === 'fireflies') a *= Math.max(0, Math.sin(s * 0.9 + p.ph * 2)) ** 2;
        else if (p.k === 'bokeh') a *= 0.22;
        else if (p.k === 'rain') a *= 0.4;
        const c = p.k === 'flagbits' ? FLAGS[p.c] : p.k === 'sand' && lgxi ? [176, 126, 78] : C[p.k];
        if (p.k === 'cloud') {   // a few large soft white clouds, wider than high
          if (p.few) continue;
          const r = p.r * (W <= 760 ? .55 : 1) * (0.6 + z * 0.7); ctx.globalAlpha = a * (dark ? .1 : .8); ctx.drawImage(puff(), p.x - r * 1.5, p.y - r * .62, r * 3, r * 1.24); ctx.globalAlpha = 1; continue;
        }
        if (p.k === 'ripple') {   // light lying on water: short level strokes that come and go
          a *= .75 * Math.max(0, Math.sin(s * (.8 + z) + p.ph)); if (a < .01) continue;
          const w = p.r * (0.6 + z * 0.7); ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(p.x, p.y, w, .55 + z * .5, 0, 0, 6.283); ctx.fill(); continue;
        }
        if (p.k === 'lungta' || p.k === 'flagbits') {   // a small square of paper or cloth, seen turning over
          const r = p.r * (0.6 + z * 0.7), turn = Math.cos(s * p.v * 1.7 + p.ph), w = r * (p.k === 'lungta' ? 1 : 1.35);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * 0.5 + p.ph); ctx.scale(1, Math.abs(turn) < 0.12 ? 0.12 : turn);
          ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(a * (p.k === 'lungta' ? .72 : 1) * (0.62 + 0.38 * Math.abs(turn))).toFixed(3)})`; ctx.fillRect(-w, -r, w * 2, r * 2);
          if (p.k === 'lungta' && r > 4 && turn > 0) {   // the printed side: a frame and a few lines
            ctx.strokeStyle = `rgba(${dark ? '120,52,40' : '250,240,226'},${(a * 0.7).toFixed(3)})`; ctx.lineWidth = 0.7;
            ctx.strokeRect(-w * .68, -r * .68, w * 1.36, r * 1.36); ctx.strokeRect(-w * .3, -r * .3, w * .6, r * .6);
          }
          ctx.restore(); continue;
        }
        if (p.k === 'rain') {   // a thin slanted streak
          const r = p.r * (0.6 + z * 0.7);
          ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`; ctx.lineWidth = 0.5 + z * 0.6;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - r * 0.1, p.y - r); ctx.stroke();
          continue;
        } ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
        const r = p.r * (0.6 + z * 0.7);
        ctx.beginPath();
        if (p.k === 'sand' && lgxi) ctx.ellipse(p.x, p.y, r * 7, r * 0.8, 0.06, 0, 6.283);   // 沙上: long streaks
        else if (p.k === 'sand') ctx.ellipse(p.x, p.y, r * 2.6, r * 0.7, 0.08, 0, 6.283);
        else if (p.k === 'petals') ctx.ellipse(p.x, p.y, r, r * 0.55, p.rot, 0, 6.283);
        else if (p.k === 'leaves') ctx.ellipse(p.x, p.y, r, r * 0.42, p.rot, 0, 6.283);
        else ctx.arc(p.x, p.y, r, 0, 6.283);
        ctx.fill();
        if (p.k === 'fireflies' || p.k === 'bokeh') {   // a soft halo
          ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(a * 0.25).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, r * (p.k === 'bokeh' ? 1.5 : 4), 0, 6.283); ctx.fill();
        }
      }
    }
    return { setup, scroll, tick };
  })();

  // ---------- scroll loop: parallax, HUD, charge decay ----------
  let lastY = -1, lastT = 0, hudKey = null, hudTimer = 0;
  addEventListener('roomchange', () => { lastY = -1; });   // the home page changed colour: look again at what the nav lies on
  const charge = { v: 0, last: 0, arrived: 0, done: false, shown: -1 };
  const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

  // One getBoundingClientRect per element per frame, all taken before any style is written, so the
  // writes don't force the browser to lay the page out again halfway through the frame.
  let rc = new Map();
  const rect = el => { let r = rc.get(el); if (!r) { r = el.getBoundingClientRect(); rc.set(el, r); } return r; };

  function frame(t) {
    const dt = Math.min(64, t - lastT) / 1000; lastT = t;
    const y = window.scrollY, vh = window.innerHeight;
    const moved = y !== lastY;
    if (moved) {
      lastY = y;
      rc = new Map();
      for (const list of [panels, wordSets, swaps, dawns, rolls, panos, stacks, toneMarks]) for (const o of list) rect(o.el);
      papers.forEach(rect); (ynChapters || []).forEach(rect); if (nextEl) rect(nextEl);
      let current = null;
      for (const p of panels) {
        const r = rect(p.el);
        if (r.bottom < -50 || r.top > vh + 50) continue;
        if (r.top <= vh / 2 && r.bottom > vh / 2) current = p;
        if (p.plx) {
          const shift = -(r.top / vh) * p.plx * r.height;
          for (const im of p.imgs) im.style.transform = `translate3d(0,${shift.toFixed(1)}px,0)`;
        }
        // far → near: a full-screen photograph comes up small and whole and flies closer until it fills the screen; never cropped, and it stays full on the way out (owner)
        if (p.grow) {
          const k = Math.min(1, Math.max(0, r.top / vh / 0.92)), f = +(k * k * (3 - 2 * k)).toFixed(3);
          if (f !== p.f) { p.f = f; p.el.style.setProperty('--f', f); }
        }
      }
      updateHud(current);
      Xj.scroll(vh);
      if (ynGuide) {
        const hidden = y < vh * .75 || (nextEl && rect(nextEl).top < vh * .7);
        ynGuide.classList.toggle('is-hidden', hidden); ynGuide.inert = hidden;
        ynGuide.setAttribute('aria-hidden', String(hidden));
        let active = -1;
        ynChapters.forEach((el, i) => { if (rect(el).top <= vh * .5) active = i; });
        if (active !== ynActive) {
          ynActive = active;
          $$('[data-yn-jump]', ynGuide).forEach((b, i) => {
            if (i === active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
          });
        }
        const progress = Math.max(0, Math.min(1, (y - vh) / Math.max(1, document.documentElement.scrollHeight - vh * 2)));
        ynGuide.style.setProperty('--yn-progress', progress.toFixed(4));
      }
      if (toneMarks.length) applyTones(vh);
      // 北京: the central-axis ruler on the right reads how far along the page you are (0 → 7.8 km)
      if (lgMark) {
        const tops = lgCh.map(el => rect(el).top), at = tops.filter(t => t < vh * .5).length;
        const off = !at || !!(nextEl && rect(nextEl).top < vh * .7); lgMark.classList.toggle('is-hidden', off); lgMark.inert = off;
        [...lgMark.children].forEach((b, i) => { if (b.classList.contains('on') !== (i === at - 1)) b.classList.toggle('on', i === at - 1); });
      }
      if (bjRuler) {
        const max = Math.max(1, document.documentElement.scrollHeight - vh * 2), k = Math.max(0, Math.min(1, (y - vh) / max));
        bjRuler.classList.toggle('is-hidden', y < vh * 0.75 || !!(nextEl && rect(nextEl).top < vh * 0.7));
        bjRuler.style.setProperty('--p', k.toFixed(4));
        bjRuler.lastChild.previousSibling.textContent = (k * 7.8).toFixed(1) + ' km';
      }
      // is the nav sitting on paper? then it switches to dark ink
      let light = Threshold.scroll(vh); const stage = window.HomeLanding && HomeLanding.ink ? HomeLanding.ink() : null;
      for (const el of papers) { if (!el.classList.contains('paper') && !el.hasAttribute('data-onlight')) continue;   // the home page's rooms change colour while you are there
        const r = rect(el); if (r.top <= 42 && r.bottom > 42) { light = !el._dark; break; } }
      if (stage != null) light = stage;   // the projection room is dark, whatever the landing before it
      if (toneDark) light = false;
      document.body.classList.toggle('tone-dark', toneDark);
      if (light !== onLight) { onLight = light; document.body.classList.toggle('on-light', light); }
      // statements light up word by word
      for (const s of wordSets) {
        const r = rect(s.el); if (r.bottom < -200 || r.top > vh + 200) continue;
        const k = reduceMotion ? 1 : (vh * 0.88 - r.top) / (r.height + vh * 0.38);
        const n = Math.max(0, Math.min(s.ws.length, Math.round(k * s.ws.length)));
        if (n !== s.n) { s.n = n; s.ws.forEach((w, i) => w.classList.toggle('on', i < n)); }
      }
      // paired landscapes: hold, trade sizes, hold (rewinds when scrolling back up)
      const canSwap = !reduceMotion && window.innerWidth > 760;
      for (const w of swaps) {
        const r = rect(w.el); if (r.bottom < -100 || r.top > vh + 100) continue;
        let s = w.sl ? 1 : 0;
        if (canSwap) {
          const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
          const k = Math.min(1, Math.max(0, (p - 0.2) / 0.6)), t = k * k * (3 - 2 * k);
          s = +(w.sl ? 1 - t : t).toFixed(4);
        }
        if (s !== w.s) {
          w.s = s; w.el.style.setProperty('--s', s);
          w.stick.style.gridTemplateColumns = canSwap ? `${(7 - 3 * s).toFixed(4)}fr ${(4 + 3 * s).toFixed(4)}fr` : '';
        }
      }
      // dawn: scroll progress through the pinned section raises the sun (--sun 0 → 1)
      for (const d of dawns) {
        const r = rect(d.el); if (r.bottom < -100 || r.top > vh + 100) continue;
        const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
        const k = reduceMotion ? 1 : Math.min(1, Math.max(0, (p - 0.08) / 0.7)), sun = +(k * k * (3 - 2 * k)).toFixed(3);
        if (sun !== d.sun) { d.sun = sun; d.el.style.setProperty('--sun', sun); }
      }
      // panorama: grow into the band → pan left to right → settle back to the whole photograph
      for (const pa of panos) {
        const r = rect(pa.el); if (r.bottom < -100 || r.top > vh + 100 || !pa.W) continue;
        const y = Math.min(pa.total, Math.max(0, -r.top)), sm = v => v * v * (3 - 2 * v);
        let sc, tx, dk;
        if (pa.still || y >= pa.g1 + pa.pan + pa.s1) { sc = pa.scF; tx = pa.gut; dk = 0; }
        else if (y < pa.g1) { const k = sm(y / pa.g1); sc = pa.sc0 + (1 - pa.sc0) * k; tx = pa.gut * (1 - k); dk = k; }
        else if (y < pa.g1 + pa.pan) { sc = 1; tx = -pa.T * sm((y - pa.g1) / Math.max(1, pa.pan)); dk = 1; }
        else { const k = sm((y - pa.g1 - pa.pan) / pa.s1); sc = 1 + (pa.scF - 1) * k; tx = -pa.T + (pa.T + pa.gut) * k; dk = 1 - k; }
        dk = +dk.toFixed(3);
        if (dk !== pa.dk) { pa.dk = dk; pa.dark.style.opacity = dk; pa.el.classList.toggle('dark', dk > 0.5); pa.el._dark = dk > 0.5; }
        const h = pa.H * sc, ty = pa.still ? pa.top : Math.max(pa.top, (vh - h - pa.barH) / 2);
        const key = sc.toFixed(4) + '|' + tx.toFixed(1) + '|' + ty.toFixed(1);
        if (key === pa.key) continue; pa.key = key;
        pa.im.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
        pa.bar.style.transform = `translate3d(0,${(ty + h).toFixed(1)}px,0)`;
        const ww = pa.W * sc, vw = window.innerWidth, a = Math.max(0, -tx) / ww, b = Math.min(1, (vw - tx) / ww);
        if (pa.win) { pa.win.style.left = (a * 100).toFixed(2) + '%'; pa.win.style.width = (Math.max(0, b - a) * 100).toFixed(2) + '%'; }
      }
      // handscroll: vertical scroll → sideways travel of the strip
      for (const ro of rolls) {
        if (ro.native) continue;
        const r = rect(ro.el); if (r.bottom < -100 || r.top > vh + 100) continue;
        const p = +Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh - (ro.hold || 0)))).toFixed(4);
        if (p === ro.p) continue; ro.p = p;
        const shift = p * ro.w;
        ro.track.style.transform = `translate3d(${(-shift).toFixed(1)}px,0,0)`;
        ro.el.style.setProperty('--p', p);
        if (!reduceMotion) {   // each photo drifts a little inside its frame — depth, like looking through a window
          const vw = window.innerWidth;
          for (const it of ro.items) {
            if (it._cx == null) it._cx = it.offsetLeft + it.offsetWidth / 2;   // cached: reading offsets here would force a layout
            const c = it._cx - shift - vw / 2;
            if (ro.screen) continue;   // 屏风: the row only slides (owner, Dec 31 2026)
            const im = it._im || (it._im = $('img', it)); if (im) im.style.transform = `translate3d(${(-c * 0.06).toFixed(1)}px,0,0)`;
          }
          if (ro.says) {   // whose turn it is to speak: from the first photograph to the last over the whole run
            const I = ro.items, x = I[0]._cx + (I[I.length - 1]._cx - I[0]._cx) * p;
            let n = 0; I.forEach((it, k) => { if (Math.abs(it._cx - x) < Math.abs(I[n]._cx - x)) n = k; });
            if (n !== ro.turn) { I.forEach((it, k) => it.classList.toggle('now', k === n)); ro.turn = n; }
          }
        }
      }
      // time stacks: hold, cross-fade, hold … across the pinned scroll distance
      for (const st of stacks) {
        const r = rect(st.el), n = st.imgs.length; if (r.bottom < -100 || r.top > vh + 100 || n < 2) continue;
        const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
        const t = Math.min(1, Math.max(0, (p - 0.06) / 0.86)) * (n - 1);
        const i = Math.min(n - 2, Math.floor(t)), k = Math.min(1, Math.max(0, (t - i - 0.18) / 0.64)), e = k * k * (3 - 2 * k);
        st.imgs.forEach((im, j) => {
          const o = j <= i ? 1 : j === i + 1 ? +e.toFixed(3) : 0;
          if (st.ops[j] !== o) { st.ops[j] = o; im.style.opacity = o; }
        });
        const cur = e >= 0.5 ? i + 1 : i;
        if (cur !== st.cur) {
          st.cur = cur; st.ticks.forEach((tk, j) => tk.classList.toggle('on', j <= cur));
          if (st.when) st.when.textContent = st.imgs[cur].dataset.label || '';
        }
      }
    }
    Threshold.tick(t);
    Say.tick(dt);
    Xj.tick(t, dt);
    // charge bookkeeping
    if (nextEl && !charge.done) {
      if (atBottom()) { if (!charge.arrived) charge.arrived = t; }
      else { charge.arrived = 0; charge.v = 0; }
      if (charge.v > 0 && t - charge.last > 140) charge.v = Math.max(0, charge.v - dt * 0.9);
      if (charge.v !== charge.shown) { charge.shown = charge.v; nextEl.style.setProperty('--charge', charge.v.toFixed(3)); }
      const nr = rect(nextEl), nb = Math.min(1, Math.max(0, (vh - nr.top) / (vh * .9))).toFixed(3);
      if (nb !== charge.nb) { charge.nb = nb; nextEl.style.setProperty('--nb', nb); }
    }
    requestAnimationFrame(frame);
  }

  function updateHud(p) {
    const key = p && p.shot ? p.el : null;
    if (key === hudKey) return;
    hudKey = key;
    clearTimeout(hudTimer);
    if (!key) { hud.classList.remove('show'); return; }
    const apply = () => {
      hudCount.innerHTML = `${key.dataset.count} <em>/ ${key.dataset.total}</em>`;
      hudCap.innerHTML = capRich(key.dataset.cap) + (key.dataset.at || '');
      hud.classList.remove('swap');
    };
    if (hud.classList.contains('show')) { hud.classList.add('swap'); hudTimer = setTimeout(apply, 200); }
    else { apply(); hud.classList.add('show'); }
  }

  // ---------- "keep scrolling" charge ----------
  // Once the reader has rested at the very bottom, further scrolling fills the ring.
  // Stop scrolling and it drains; fill it and we hand off to the next project.
  function feed(amount) {
    if (!nextEl || charge.done || rendering) return;
    const now = performance.now();
    if (!atBottom() || !charge.arrived || now - charge.arrived < 380) return;
    charge.v = Math.min(1, charge.v + amount); charge.last = now;
    if (charge.v >= 1) fire();
  }

  async function fire() {
    charge.done = true;
    const href = nextEl.dataset.href, src = $('.bg img', nextEl);
    nextEl.style.setProperty('--charge', '1');
    nextEl.classList.add('go');
    const warp = document.createElement('div');
    warp.className = 'warp';
    warp.style.setProperty('--t', Math.max(0, nextEl.getBoundingClientRect().top) + 'px');
    if (src) { const im = new Image(); im.src = src.currentSrc || src.src; im.style.objectPosition = src.style.objectPosition; warp.appendChild(im); }
    document.body.appendChild(warp);
    void warp.offsetWidth;
    warp.classList.add('grow');
    await wait(reduceMotion ? 50 : 800);
    instant = true; homeTop = true;
    if (location.pathname === href) await render(); else { await navigate(href); await wait(60); }
    await wait(120);
    warp.classList.add('fade');
    setTimeout(() => warp.remove(), 560);
  }

  addEventListener('wheel', e => {
    if (e.deltaY <= 0 || zoomed) return;
    const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    feed(Math.min(d, 90) / 900);
  }, { passive: true });
  // ---------- eased wheel scrolling ("non-linear" scrolling) ----------
  // Each wheel / trackpad step moves a target; the page glides towards it, covering a fixed share of
  // the remaining distance per frame (fast at first, then settling), instead of jumping in steps.
  // The real scroll position is used throughout, so sticky sections, the keep-scrolling charge and
  // everything scroll-driven work as before. Keys, the scrollbar and touch stay native.
  // SMOOTH = share of the distance covered per 60 fps frame: higher = snappier, lower = floatier, 0 = off.
  const SMOOTH = 0.13;
  const Smooth = (() => {
    const enabled = SMOOTH > 0 && !reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches;
    let target = 0, cur = 0, raf = 0, last = 0;
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function step(t) {
      const dt = Math.min(50, t - last || 16.7); last = t;
      cur += (target - cur) * (1 - Math.pow(1 - SMOOTH, dt / 16.7));   // same feel at 60 or 120 Hz
      if (Math.abs(target - cur) < 0.4) cur = target;
      window.scrollTo(0, cur);
      raf = cur === target ? 0 : requestAnimationFrame(step);
    }
    addEventListener('wheel', e => {
      if (!enabled || e.defaultPrevented || e.ctrlKey || zoomed || rendering) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // sideways swipes stay native
      for (let el = e.target; el && el !== document.body; el = el.parentElement) {   // let inner scrollers scroll
        if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (!raf) { cur = target = window.scrollY; last = performance.now(); }
      const d = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      target = Math.max(0, Math.min(max, target + d));
      e.preventDefault();
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: false });
    // something else moved the page (keys, scrollbar, a link, the snap) — let it
    addEventListener('scroll', () => { if (raf && Math.abs(window.scrollY - Math.round(cur)) > 3) stop(); }, { passive: true });
    addEventListener('keydown', stop);
    addEventListener('pointerdown', stop);
    return { stop, busy: () => !!raf };
  })();

  let touchY = null;
  addEventListener('touchstart', e => { touchY = e.touches[0].clientY; touching = true; cancelSnap(); }, { passive: true });
  addEventListener('touchend', () => { touching = false; queueSnap(); }, { passive: true });
  addEventListener('touchmove', e => {
    const y = e.touches[0].clientY; if (touchY !== null && y < touchY) feed((touchY - y) / 420); touchY = y;
  }, { passive: true });
  addEventListener('keydown', e => {
    if (['ArrowDown', 'PageDown', ' ', 'Spacebar'].includes(e.key) && !e.target.closest('input,textarea')) feed(0.16);
  });

  // ---------- link handling ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-yn-jump], button[data-yn-top], button[data-yn-river]');
    if (!b) return;
    if (b.hasAttribute('data-yn-river')) {
      const ro = rolls.find(r => r.el === b.closest('.roll')); if (!ro) return;
      if (ro.native) { ro.track.scrollBy({ left: +b.dataset.ynRiver * (ro.items[0].offsetWidth + 32), behavior: reduceMotion ? 'auto' : 'smooth' }); return; }
      const current = Math.round(Math.max(0, ro.p) * (ro.items.length - 1));
      const target = Math.max(0, Math.min(ro.items.length - 1, current + +b.dataset.ynRiver));
      window.scrollTo({ top: ro.el.getBoundingClientRect().top + window.scrollY + ro.w * target / Math.max(1, ro.items.length - 1), behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    const el = b.dataset.ynJump ? document.getElementById(b.dataset.ynJump) : view.firstElementChild;
    if (el) { cancelSnap(); el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/photo"]'); if (!a || e.defaultPrevented) return;
    if (a.hasAttribute('data-about') && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) { e.preventDefault(); toAbout(); return; }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || a.target) return;   // new tab / window: let the browser do it
    e.preventDefault();
    const href = a.getAttribute('href').replace(/\/$/, '');
    if (href === PHOTO) homeTop = true;
    if (href === location.pathname || (href === PHOTO && route.type === 'home')) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    findSrc = a.dataset.find || '';   // from a photograph's place label: the same photograph in its place album
    navigate(href);
  });
  document.addEventListener('click', e => { const b = e.target.closest('[data-to-ch]'), c = b && $(`.xj-ch[data-ch="${b.dataset.toCh}"]`, view); if (c) { cancelSnap(); Smooth.stop(); window.scrollTo({ top: c.getBoundingClientRect().top + scrollY, behavior: 'instant' }); } });
  document.addEventListener('click', e => { const b = e.target.closest('.lg-day [data-shot]'); if (b) findShot(b.dataset.shot, true); });
  addEventListener('popstate', () => render());
  addEventListener('resize', () => { lastY = -1; sizeRolls(); });
  // a handscroll section is as tall as its strip is wide, so scrolling down unrolls it exactly
  function sizeRolls() {
    // panoramas: H = the band's height while panning, T = how far it pans; scroll distance = grow + pan + settle
    const vw = window.innerWidth, vh = window.innerHeight, narrow = vw <= 760;
    for (const pa of panos) {
      pa.barH = narrow ? 56 : 64; pa.top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || (narrow ? 62 : 76);
      pa.gut = narrow ? 18 : Math.max(24, Math.min(vw * 0.04, 72));
      pa.H = Math.round(vh - pa.top - pa.barH);   // the band fills everything between the nav and the bottom bar
      pa.W = pa.H * pa.ar; pa.T = Math.max(0, pa.W - vw);
      pa.sc0 = Math.min(1, (vw - pa.gut) / pa.W, 0.86); pa.scF = Math.min(1, (vw - 2 * pa.gut) / pa.W);
      pa.still = reduceMotion || pa.T < 24;
      pa.g1 = vh * 0.95; pa.pan = Math.max(vh * 0.8, pa.T * 1.1); pa.s1 = vh * 0.85;
      pa.total = pa.still ? 0 : pa.g1 + pa.pan + pa.s1 + vh * 0.25;
      pa.el.classList.toggle('still', pa.still);
      pa.im.style.width = pa.W.toFixed(1) + 'px'; pa.im.style.height = pa.H + 'px';
      pa.el.style.height = pa.still ? (pa.H * pa.scF + pa.barH + pa.top * 2) + 'px' : (vh + pa.total) + 'px';
      pa.key = '';
    }
    for (const ro of rolls) {
      ro.native = (ro.screen || ro.el.classList.contains('yn-river')) && (reduceMotion || window.innerWidth <= 760);
      if (ro.screen) ro.el.classList.toggle('native', ro.native);   // phones / reduced motion: swipe the row by hand
      if (ro.native) { ro.w = 0; ro.el.style.height = ''; ro.track.style.transform = ''; continue; }
      ro.w = Math.max(0, ro.track.scrollWidth - window.innerWidth);
      ro.hold = ro.screen ? Math.round(window.innerHeight * .5) : 0;   // 屏风: the row rests on its last photograph for half a screen before the page moves on (owner)
      ro.el.style.height = (window.innerHeight + ro.w + ro.hold) + 'px'; ro.p = -1;
      if (ro.says) ro.wide = ro.says.map(el => el.offsetWidth);
      ro.items.forEach(it => { it._cx = null; });
    }
  }
  // mountain contour lines for chapter openings: wobbly rings around a summit, drawn in on reveal.
  // Seeded per chapter so they look the same on every visit.
  function drawContour(svg) {
    let seed = (+svg.closest('.chapter').dataset.seed || 1) * 9301 + 49297;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const cx = 560 + rnd() * 260, cy = 380 + rnd() * 260, rings = 15, ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    let out = '';
    for (let k = 1; k <= rings; k++) {
      const base = k * 44, pts = [];
      for (let a = 0; a <= 72; a++) {
        const t = a / 72 * Math.PI * 2;
        const r = base * (1 + 0.16 * Math.sin(3 * t + ph[0] + k * 0.18) + 0.08 * Math.sin(5 * t + ph[1] - k * 0.11) + 0.05 * Math.sin(2 * t + ph[2]));
        pts.push(`${(cx + Math.cos(t) * r * 1.25).toFixed(1)},${(cy + Math.sin(t) * r).toFixed(1)}`);
      }
      out += `<path d="M${pts.join('L')}Z" pathLength="1" style="--k:${k}"${k % 5 === 0 ? ' class="index"' : ''}/>`;
    }
    svg.innerHTML = out;
  }

  // Tie-dye (扎染) ornament: Bai-style medallions as the white "resist" left on indigo cloth — rings of
  // stitch dots and dashes around a tied centre, a ring of petals, short rays — plus scattered four-dot
  // flowers and a zigzag border. Every line is drawn twice: a blurred wide copy (the dye wicking into the
  // cloth) under a crisp one. Rings appear from the centre outwards when the chapter scrolls in.
  function drawShibori(svg) {
    const n = +svg.closest('.chapter').dataset.seed || 1;
    let seed = n * 7919 + 1013;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const b = svg.getBoundingClientRect(), W = 1000;
    const H = Math.round(W * Math.min(1.6, Math.max(0.45, (b.height || 620) / (b.width || 1000))));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const TAU = Math.PI * 2, f = v => v.toFixed(1);
    // a slightly wobbly closed loop: hand-tied, not compass-drawn
    const loop = (cx, cy, r, wob) => {
      const p1 = rnd() * TAU, p2 = rnd() * TAU; let d = '';
      for (let a = 0; a <= 90; a++) {
        const t = a / 90 * TAU, rr = r * (1 + wob * Math.sin(3 * t + p1) + wob * 0.6 * Math.sin(7 * t + p2));
        d += (a ? 'L' : 'M') + f(cx + Math.cos(t) * rr) + ',' + f(cy + Math.sin(t) * rr);
      }
      return d + 'Z';
    };
    const stitch = (d, r, kind, s) => {
      const N = Math.max(7, Math.round(TAU * r / ((kind === 'dot' ? 11 : 13) * s))), p = 1000 / N;
      return kind === 'dot'
        ? `<path d="${d}" pathLength="1000" class="dot" stroke-dasharray="0 ${p.toFixed(2)}"/>`
        : `<path d="${d}" pathLength="1000" class="dash" stroke-dasharray="${(p * 0.55).toFixed(2)} ${(p * 0.45).toFixed(2)}"/>`;
    };
    let out = '', m = 0;
    const discs = [];
    function medal(cx, cy, R) {
      discs.push([cx, cy, R]);
      const s = Math.max(0.4, R / 300), cyc = ['dot', 'dash', 'dot', 'petal', 'dot', 'dash', 'ray'];
      let g = `<g class="rg" style="--r:0"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(8 * s)}" class="core"/></g>`, r = 24 * s, i = 0;
      while (r < R) {
        const kind = cyc[i % cyc.length]; let inner = '';
        if (kind === 'petal') {
          const N = Math.max(6, Math.round(TAU * r / (36 * s))), pr = 11 * s;
          for (let j = 0; j < N; j++) { const t = j / N * TAU; inner += stitch(loop(cx + Math.cos(t) * r, cy + Math.sin(t) * r, pr, 0.06), pr, 'dot', s); }
          r += 30 * s;
        } else if (kind === 'ray') {
          const N = Math.round(TAU * r / (15 * s)); let d = '';
          for (let j = 0; j < N; j++) { const t = j / N * TAU, c = Math.cos(t), si = Math.sin(t); d += `M${f(cx + c * (r - 7 * s))},${f(cy + si * (r - 7 * s))}L${f(cx + c * (r + 7 * s))},${f(cy + si * (r + 7 * s))}`; }
          inner = `<path d="${d}" class="ray"/>`;
          r += 24 * s;
        } else {
          inner = stitch(loop(cx, cy, r, 0.012), r, kind, s);
          r += 15 * s;
        }
        g += `<g class="rg" style="--r:${++i}">${inner}</g>`;
      }
      out += `<g style="--m:${m++}">${g}</g>`;
    }
    const free = (x, y, pad) => discs.every(([cx, cy, R]) => Math.hypot(x - cx, y - cy) > R + pad);
    // keep the pattern out from under the chapter's text (boxes in viewBox units)
    const sc = W / (b.width || 1000);
    const boxes = $$('.ch-num, .ch-title, .ch-side', svg.parentNode).map(e => {
      const r = e.getBoundingClientRect();
      return [(r.left - b.left) * sc - 24, (r.top - b.top) * sc - 24, (r.right - b.left) * sc + 24, (r.bottom - b.top) * sc + 24];
    });
    const clear = (x, y, R) => boxes.every(([l, t, r, bm]) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - bm)) >= R);
    // one large medallion rising out of a corner or edge, then a few small ones where there is room
    const spots = [[0.07, 0.98], [0.97, 1.02], [1.03, 0.5], [0.95, -0.02], [0.05, 0.02]];
    let big = null;
    for (let R = Math.min(W, H) * 0.56; R > 110 && !big; R *= 0.88) {
      for (const [sx, sy] of spots) if (clear(W * sx, H * sy, R)) { big = [W * sx, H * sy, R]; break; }
    }
    medal(...(big || [W * 0.07, H * 0.98, 140]));
    for (let tries = 0, made = 0; tries < 160 && made < 5; tries++) {
      const R = 42 + rnd() * 60, x = R * 0.4 + rnd() * (W - R * 0.8), y = R + rnd() * (H - 2 * R);
      if (free(x, y, R + 30) && clear(x, y, R + 16)) { medal(x, y, R); made++; }
    }
    // four-dot flowers (撮花) scattered over the rest of the cloth
    let dots = '';
    for (let tries = 0, made = 0; tries < 500 && made < 52; tries++) {
      const x = 16 + rnd() * (W - 32), y = 20 + rnd() * (H - 90);
      if (!free(x, y, 22) || !clear(x, y, 14)) continue;
      const a = rnd() * TAU, e = 6;
      for (let j = 0; j < 4; j++) dots += `<circle cx="${f(x + Math.cos(a + j * TAU / 4) * e)}" cy="${f(y + Math.sin(a + j * TAU / 4) * e)}" r="2.4" class="core"/>`;
      made++;
    }
    // zigzag stitched border along the bottom
    let zz = '';
    for (let x = 0, k = 0; x <= W + 30; x += 30, k++) zz += (k ? 'L' : 'M') + x + ',' + (H - 46 + (k % 2 ? -14 : 14));
    out += `<g style="--m:${m + 1}"><g class="rg" style="--r:0">${dots}</g><g class="rg" style="--r:3"><path d="${zz}" pathLength="1000" class="dash" stroke-dasharray="4 4"/></g></g>`;
    // Baked into a static image: a live SVG with a full-screen blur re-renders on every frame while anything
    // moves over it (that made this chapter stutter). As an <img> it is rasterised once and only fades in.
    const ink = 'rgb(238,240,243)';
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}">
      <style>path{fill:none;stroke:${ink};stroke-linecap:round}.core{fill:${ink};stroke:none}.dot{stroke-width:3.4}.dash{stroke-width:2.3}.ray{stroke-width:1.8}.halo path{stroke-width:8}</style>
      <defs><filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <g class="halo" opacity=".16" filter="url(#b)">${out}</g><g opacity=".3">${out}</g></svg>`;
    const im = new Image();
    im.className = 'shibori-img'; im.alt = ''; im.decoding = 'async'; im.setAttribute('aria-hidden', 'true');
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(doc.replace(/style="--[^"]*"/g, ''));
    svg.replaceWith(im);
  }

  // ---------- 徽州 lantern ----------
  // On 徽州's night pages (a dark tone) the mouse carries a faint lantern glow across the paper. It hides
  // over photographs, so they are never tinted.
  const Lantern = (() => {
    if (reduceMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return null;
    const el = document.createElement('div'); el.className = 'lantern'; el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    let x = -999, y = -999, cx = -999, cy = -999, raf = 0, over = false;
    const step = () => {
      cx += (x - cx) * 0.12; cy += (y - cy) * 0.12;
      el.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY; if (cx < -900) { cx = x; cy = y; }
      const o = !!(e.target.closest && e.target.closest('.clip, .panel, .stack, .dawn, .roll, .next'));
      if (o !== over) { over = o; el.classList.toggle('off', o); }
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: true });
    return el;
  })();

  // ---------- auto-hiding chrome ----------
  // Scrolling down half a screen, or 5 s without input, hides the nav / caption HUD / project title card
  // (CSS: body.ui-off). Both scroll directions need half a screen of travel: down to hide, up to show.
  // Once hidden, only three things bring them back: a click / tap, scrolling up half a screen,
  // or moving the mouse into the top TOP_ZONE of the screen (where the nav lives).
  const IDLE_MS = 5000;
  const SHOW_UP = 0.5;   // fraction of the screen height to scroll up before the UI returns
  const HIDE_DOWN = 0.5; // … and to scroll down before it hides
  const TOP_ZONE = 0.2;  // mouse moves only count inside this top fraction of the screen
  let uiOff = false, idleTimer = 0, onTimer = 0, scrollRef = 0, upFrom = 0, downFrom = 0, lastPX = -1, lastPY = -1;
  let zoomed = null, touching = false, snapT = 0, snapRAF = 0;
  function setUI(off) {
    if (off === uiOff) return; uiOff = off;
    upFrom = downFrom = window.scrollY;
    document.body.classList.toggle('ui-off', off);
    document.body.classList.toggle('ui-on', !off);
    clearTimeout(onTimer);
    if (!off) onTimer = setTimeout(() => document.body.classList.remove('ui-on'), 850);
  }
  function poke() {
    if (zoomed) return;
    setUI(false);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (document.querySelector('.nav:hover, .hud:hover') || document.body.classList.contains('menu-open')) poke(); else setUI(true); }, IDLE_MS);
  }
  addEventListener('scroll', () => {
    const y = window.scrollY, d = y - scrollRef;
    if (Math.abs(d) < 6) return;
    scrollRef = y;
    lastScrollT = performance.now();
    if (snapRAF) { scrollRef = y; return; }   // our own gentle snap is not the reader scrolling
    queueSnap();
    if (rendering) { upFrom = downFrom = y; return; }
    if (d > 0) {   // scrolling down: hide only after HIDE_DOWN screens of downward travel
      upFrom = y; if (y < downFrom) downFrom = y;
      if (uiOff) return;
      if (y - downFrom >= innerHeight * HIDE_DOWN) { clearTimeout(idleTimer); setUI(true); } else poke();
      return;
    }
    downFrom = y;
    // Scrolling up: while hidden, only come back after SHOW_UP screens of upward travel
    // (measured from the lowest point reached), or on arriving at the very top.
    if (y > upFrom) upFrom = y;
    if (!uiOff || upFrom - y >= innerHeight * SHOW_UP || y <= 2) poke();
  }, { passive: true });
  // Mouse movement only counts in the top of the screen — and not the synthetic moves browsers
  // fire when the page scrolls under a still pointer.
  let lastScrollT = 0;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    if (lastPX < 0 || performance.now() - lastScrollT < 700) { lastPX = e.clientX; lastPY = e.clientY; return; }
    if (Math.hypot(e.clientX - lastPX, e.clientY - lastPY) < 4) return;
    lastPX = e.clientX; lastPY = e.clientY;
    if (e.clientY <= window.innerHeight * TOP_ZONE) poke();
  }, { passive: true });
  addEventListener('pointerdown', poke, { passive: true });
  // keyboard users: Tab moves focus into the nav, so it has to be visible
  addEventListener('keydown', e => { if (e.key === 'Tab') poke(); });

  // ---------- rim colour ----------
  // ---------- video + YouTube ----------
  function playMedia(el, on) {
    if (el.tagName === 'VIDEO') { if (on) { const p = el.play(); if (p) p.catch(() => {}); } else el.pause(); return; }
    let f = el.querySelector('iframe');
    if (!f) {   // the YouTube player is only created the first time it comes on screen
      if (!on) return;
      const id = el.dataset.yt, origin = /^https?:/.test(location.origin) ? '&origin=' + encodeURIComponent(location.origin) : '';
      const quiet = el.classList.contains('bleed') ? '&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0' : '';
      f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&loop=1&playlist=${id}&rel=0&modestbranding=1&enablejsapi=1${quiet}${origin}`;
      if (quiet) { f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); }
      f.title = 'YouTube video'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
      el.appendChild(f); return;
    }
    if (f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: on ? 'playVideo' : 'pauseVideo', args: [] }), '*');
  }
  // full-width film: click (or Enter) opens a full-screen player with sound and controls; leaving full screen closes it
  function openFilm(sec) {
    const id = sec.dataset.ytOpen, quiet = $('.clip.yt', sec); if (!id || document.querySelector('.ytmodal')) return;
    playMedia(quiet, false);
    const box = document.createElement('div'); box.className = 'ytmodal';
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=0&rel=0&modestbranding=1" title="YouTube video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><button class="ytclose" type="button" aria-label="Close">Close ✕</button>`;
    document.body.appendChild(box); setUI(true);
    const close = () => { if (!box.isConnected) return; box.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); playMedia(quiet, true); poke(); };
    $('.ytclose', box).addEventListener('click', close);
    const fs = box.requestFullscreen || box.webkitRequestFullscreen;
    if (fs) { const r = fs.call(box); if (r && r.catch) r.catch(() => {}); }
    const onfs = () => { if (!document.fullscreenElement && !document.webkitFullscreenElement) { document.removeEventListener('fullscreenchange', onfs); document.removeEventListener('webkitfullscreenchange', onfs); close(); } };
    setTimeout(() => { document.addEventListener('fullscreenchange', onfs); document.addEventListener('webkitfullscreenchange', onfs); }, 400);
    box._close = close;
  }
  document.addEventListener('click', e => { const sec = e.target.closest && e.target.closest('[data-yt-open]'); if (sec) openFilm(sec); });
  addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-yt-open]')) { e.preventDefault(); openFilm(e.target); }
    if (e.key === 'Escape') { const m = document.querySelector('.ytmodal'); if (m && m._close) m._close(); }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.snd'); if (!b) return;
    const v = b.parentElement.querySelector('video'); if (!v) return;
    v.muted = !v.muted; b.classList.toggle('on', !v.muted);
    if (v.paused) v.play().catch(() => {});
  });

  // ---------- gentle snap ----------
  // No CSS scroll-snap. Once scrolling has come to rest within SNAP_NEAR of a full-screen panel's
  // exact fit, ease the last few pixels into place. Any new input cancels it.
  // Full-width photos (.wide) are not screen-high, so they snap by their middle to the middle of the screen.
  const SNAP_NEAR = 0.1;
  function cancelSnap() { clearTimeout(snapT); if (snapRAF) { cancelAnimationFrame(snapRAF); snapRAF = 0; } }
  function queueSnap() { clearTimeout(snapT); snapT = setTimeout(trySnap, 180); }
  function trySnap() {
    if (rendering || zoomed || touching || reduceMotion || snapRAF || Smooth.busy()) return;
    const vh = window.innerHeight; let best = null;
    for (const p of panels) {
      if (p.el === nextEl) continue;
      const r = p.el.getBoundingClientRect();
      const top = p.el.classList.contains('wide') ? r.top + r.height / 2 - vh / 2 : r.top, a = Math.abs(top);
      if (a >= 1 && a <= vh * SNAP_NEAR && (best === null || a < Math.abs(best))) best = top;
    }
    if (best === null) return;
    const from = window.scrollY, t0 = performance.now(), dur = 560;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo(0, from + best * e);
      snapRAF = k < 1 ? requestAnimationFrame(step) : 0;
    };
    snapRAF = requestAnimationFrame(step);
  }
  addEventListener('wheel', cancelSnap, { passive: true });
  addEventListener('keydown', cancelSnap);
  addEventListener('pointerdown', cancelSnap, { passive: true });

  // ---------- click any photo to view it full screen ("zoom mode") ----------
  // Framed photos, full-screen photos, the album cover and time stacks. (Home-page panels are links to
  // albums, and videos need their own clicks, so those are left out.)
  const ZOOMABLE = '.frame.in:not(.media) .clip, .panel.shot:not(.media) .bg, .panel.cover .bg, .dawn .bg, .pano .pano-img';
  // Where the photo sits on the page right now: the whole (uncropped) picture as a uniformly scaled
  // transform, plus a clip-path for the part that is actually visible — so cropped full-screen
  // photos grow out of exactly what you clicked, without stretching.
  const zoomFrom = (z) => {
    const im = z.im, r = im.getBoundingClientRect(), nw = im.naturalWidth || z.w, nh = im.naturalHeight || z.h;
    const sc = Math.max(r.width / nw, r.height / nh), dw = nw * sc, dh = nh * sc;
    const f = (im.style.objectPosition || '50% 50%').split(' ').map(parseFloat);
    const fx = isNaN(f[0]) ? 0.5 : f[0] / 100, fy = isNaN(f[1]) ? 0.5 : f[1] / 100;
    const L = r.left + (r.width - dw) * fx, T = r.top + (r.height - dh) * fy, k = dw / z.w;
    const c = z.src.getBoundingClientRect();
    const vl = Math.max(r.left, c.left, 0), vt = Math.max(r.top, c.top, 0);
    const vr = Math.min(r.right, c.right, window.innerWidth), vb = Math.min(r.bottom, c.bottom, window.innerHeight);
    const ins = [(vt - T) / k, (L + dw - vr) / k, (T + dh - vb) / k, (vl - L) / k].map(v => Math.max(0, v).toFixed(1) + 'px');
    return { t: `translate(${(L - z.x).toFixed(1)}px, ${(T - z.y).toFixed(1)}px) scale(${k.toFixed(5)})`, c: `inset(${ins.join(' ')})` };
  };
  const OPEN_CLIP = 'inset(0px 0px 0px 0px)';
  function openZoom(clip) {
    const imgs = $$('img', clip);
    const im = clip.classList.contains('layers') ? imgs.slice().reverse().find(x => +x.style.opacity >= 0.5) || imgs[0] : imgs[0];
    if (!im || zoomed) return;
    const vw = window.innerWidth, vh = window.innerHeight, r = clip.getBoundingClientRect();
    const ar = (im.naturalWidth / im.naturalHeight) || (r.width / r.height);
    let w = vw, h = vw / ar; if (h > vh) { h = vh; w = vh * ar; }
    const box = document.createElement('div'); box.className = 'zoom';
    const big = new Image(); big.src = im.currentSrc || im.src; big.alt = im.alt; big.draggable = false;
    const z = { box, big, src: clip, im, w, h, x: (vw - w) / 2, y: (vh - h) / 2 };
    const from = zoomFrom(z);
    Object.assign(big.style, { width: w + 'px', height: h + 'px', left: z.x + 'px', top: z.y + 'px', transform: from.t, clipPath: from.c });
    box.appendChild(big); document.body.appendChild(box);
    clip.style.visibility = 'hidden';
    void box.offsetWidth;
    box.classList.add('open'); big.style.transform = 'none'; big.style.clipPath = OPEN_CLIP;
    cancelSnap(); clearTimeout(idleTimer); setUI(true); zoomed = z;
    // zoom mode: the mouse becomes a glass magnifier once the photo has settled
    setTimeout(() => { if (zoomed === z) { z.ready = true; box.classList.add('lensing'); Lens.attach(big); if (z.mx !== undefined) Lens.move(z.mx, z.my); } }, 660);
    // it opens on the display copy (already loaded), then swaps in the full-size original for the magnifier
    if (im.dataset.full && im.dataset.full !== big.src) {
      const full = new Image(); full.src = im.dataset.full;
      (full.decode ? full.decode() : Promise.resolve()).then(() => {
        if (zoomed !== z) return;
        big.src = full.src;
        if (z.ready) { Lens.attach(big); if (z.mx !== undefined) Lens.move(z.mx, z.my); }
      }).catch(() => {});
    }
    box.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      z.mx = e.clientX; z.my = e.clientY;
      if (z.stage === 1 && z.h2 > innerHeight && performance.now() > (z.lock || 0)) { z.box.classList.add('pan'); zoomPlace(z, e.clientY); }
      if (z.ready) Lens.move(e.clientX, e.clientY);
    });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') Lens.hide(); });
    // Touch: hold a finger on the photo (~0.28 s) and the glass appears just above the fingertip, its lower edge where
    // the finger is, magnifying what is under the finger (like the iOS text loupe), so the finger never hides it.
    // Drag to move it, lift to put it away. The system long-press menu is switched off here (CSS + contextmenu).
    let hold = 0, sx = 0, sy = 0;
    // same glass as on desktop (it magnifies what is under its own centre), only lifted so the fingertip sits just
    // below its lower edge; it always stays above the finger and stays on while the finger is down, even off the photo
    const show = (fx, fy) => Lens.move(fx, fy - Lens.radius() - 10, 0, 0, true);
    box.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      sx = e.clientX; sy = e.clientY; clearTimeout(hold);
      hold = setTimeout(() => {
        if (zoomed !== z || !z.ready) return;
        z.lens = true; z.lensAt = Date.now(); box.classList.add('loupe');
        if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(8); } catch (er) {}
        show(sx, sy);
      }, 280);
    });
    box.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      if (z.lens) { show(e.clientX, e.clientY); return; }
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearTimeout(hold);
    });
    const lift = e => {
      if (e.pointerType === 'mouse') return;
      clearTimeout(hold);
      if (z.lens) { z.lens = false; z.lensAt = Date.now(); box.classList.remove('loupe'); Lens.hide(); }
    };
    box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
    box.addEventListener('contextmenu', e => e.preventDefault());
    if (matchMedia('(hover: none)').matches) {
      const hint = document.createElement('div'); hint.className = 'zoom-hint'; hint.textContent = '长按放大 · Hold to magnify';
      box.appendChild(hint); setTimeout(() => hint.classList.add('gone'), 2600);
    }
  }
  // quiet = closed by scrolling, so the chrome stays hidden
  function closeZoom(now, quiet) {
    const z = zoomed; if (!z) return; zoomed = null;
    Lens.detach();
    const done = () => { z.src.style.visibility = ''; z.box.remove(); };
    if (now === true || !z.src.isConnected) { done(); return; }
    const to = zoomFrom(z); z.big.style.transform = to.t; z.big.style.clipPath = to.c; z.box.classList.remove('open', 'lensing');
    setTimeout(done, 640); if (!quiet) poke();
  }
  document.addEventListener('click', e => {
    if (zoomed) { if (zoomed.lens || Date.now() - (zoomed.lensAt || 0) < 450) return; closeZoom(); return; }
    const zb = e.target.closest && e.target.closest('[data-zoom]');
    if (zb) { const bg = $('.bg', zb.closest('.panel')); if (bg) openZoom(bg); return; }
    const clip = e.target.closest && e.target.closest(ZOOMABLE); if (clip) openZoom(clip);
  });
  addEventListener('keydown', e => { if (zoomed && e.key === 'Escape') closeZoom(); });
  // Zoom mode and the wheel: a little scrolling (ZW1) grows the photo to the full screen width (or, if it is already
  // that wide, to fill the screen); in that state the mouse pans a photo taller than the screen. Scrolling on past
  // ZW2 leaves zoom mode. Scrolling back up returns to the whole photo. A pause lets the count run down.
  const ZW1 = 140, ZW2 = 360;
  function zoomStage(z, n) {
    if (z.stage === n) return;
    z.stage = n; z.acc = 0; z.lock = performance.now() + 650;
    Lens.hide(); z.box.classList.remove('lensing');
    const vw = innerWidth, vh = innerHeight;
    if (n === 1) {
      let w2 = vw, h2 = vw * z.h / z.w;
      if (h2 <= vh + 1) { h2 = vh; w2 = vh * z.w / z.h; }   // already as wide as the screen: fill it instead
      z.w2 = w2; z.h2 = h2;
    }
    zoomPlace(z, z.my === undefined ? vh / 2 : z.my);
    setTimeout(() => { if (zoomed === z && z.stage === n) { z.box.classList.add('lensing'); Lens.attach(z.big); if (z.mx !== undefined) Lens.move(z.mx, z.my); } }, 700);
  }
  function zoomPlace(z, my) {
    const vw = innerWidth, vh = innerHeight;
    if (z.stage !== 1) { z.big.style.transform = 'none'; return; }
    const k = z.w2 / z.w, left = (vw - z.w2) / 2, top = z.h2 > vh ? (vh - z.h2) * Math.max(0, Math.min(1, my / vh)) : (vh - z.h2) / 2;
    z.big.style.transform = `translate(${(left - z.x).toFixed(1)}px, ${(top - z.y).toFixed(1)}px) scale(${k.toFixed(5)})`;
  }
  addEventListener('wheel', e => {
    const z = zoomed; if (!z) return;
    e.preventDefault();
    const now = performance.now(); if (now < (z.lock || 0)) return;
    if (now - (z.wt || 0) > 500) z.acc = 0;   // a pause: start counting again
    z.wt = now;
    const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    z.acc = (z.acc || 0) + d;
    if (!z.stage && z.acc > ZW1) zoomStage(z, 1);
    else if (z.stage === 1 && z.acc < -ZW1) zoomStage(z, 0);
    else if (z.stage === 1 && z.acc > ZW2) closeZoom(false, true);
  }, { passive: false });
  let zTouch = null;
  addEventListener('touchstart', e => { zTouch = e.touches[0] ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!zoomed || zoomed.lens || !zTouch || !e.touches[0]) return;
    if (Math.hypot(e.touches[0].clientX - zTouch[0], e.touches[0].clientY - zTouch[1]) > 40) closeZoom(false, true);
  }, { passive: true });

  // ---------- zoom-mode magnifier ----------
  // A round piece of clear glass, nothing painted on top of it:
  //   centre — the photo at 2×
  //   rim    — refraction like the edge of a glass bead: the image is squeezed and pulled in from
  //            beyond the lens (it "sees round" the edge), and red / green / blue bend by different
  //            amounts, so the rim splits into rainbow fringes (dispersion).
  // The photo is read into memory once when zoom mode opens; after that each frame is only
  // a table lookup per pixel (the table is built once per screen density).
  const Lens = (() => {
    let R = 144;            // lens radius, css px (96 on phones, see canvas())
    let B = 33;             // width of the refracting rim
    const M = 2;            // magnification in the centre
    const EDGE = 1.5;       // at the very edge the rim samples the photo this many radii away
    const DISPERSION = 0.32; // how far red and blue separate, relative to how much the rim bends
    const LEVELS = 4;       // the photo is kept at full, ½, ¼ and ⅛ resolution; squeezed rim pixels read
                            // from a smaller (pre-averaged) copy so they shimmer instead of sparkling
    let cv = null, ctx, out, alpha, lvl, ofs = null, size = 0, dpr = 0, mq = 0;
    let im = null, mips = null, q = 1, x = 0, y = 0, ox = 0, oy = 0, raf = 0, on = false;

    function canvas() {
      const d = Math.min(2, window.devicePixelRatio || 1), r = window.innerWidth <= 760 ? 96 : 144;
      if (cv && d === dpr && r === R) return; dpr = d; mq = 0; R = r; B = Math.round(33 * r / 144);
      size = Math.round(2 * R * dpr);
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'lens'; ctx = cv.getContext('2d'); }
      cv.width = cv.height = size; cv.style.width = cv.style.height = 2 * R + 'px';
      out = ctx.createImageData(size, size);
    }
    // per output pixel and colour channel: where to read in the photo, as an offset from the pointer
    function table() {
      if (mq === q) return; mq = q;
      ofs = new Int32Array(size * size * 6); alpha = new Uint8Array(size * size); lvl = new Uint8Array(size * size);
      const c = size / 2, r0 = R - B, s0 = r0 / M, sMax = R * EDGE;
      const a = B / (M * (sMax - s0));   // keeps the rim's slope equal to the centre's where they meet
      for (let py = 0; py < size; py++) for (let pxl = 0; pxl < size; pxl++) {
        const i = py * size + pxl, dx = (pxl + 0.5 - c) / dpr, dy = (py + 0.5 - c) / dpr, d = Math.hypot(dx, dy);
        const al = Math.max(0, Math.min(1, R - d + 0.5)); alpha[i] = Math.round(al * 255);
        if (!al) continue;
        let s = d / M, split = 0, squeeze = 1 / M;
        if (d > r0) {
          const u = Math.min(0.9999, (d - r0) / B);
          s = s0 + (sMax - s0) * (a * u + (1 - a) * (1 - Math.sqrt(1 - u * u)));
          split = DISPERSION * (s - d) * u;   // dispersion grows with the bending
          squeeze = Math.max(s / d, (sMax - s0) / B * (a + (1 - a) * u / Math.sqrt(1 - u * u)));
        }
        // photo pixels covered by one lens pixel → which copy of the photo to read
        const L = Math.max(0, Math.min(LEVELS - 1, Math.floor(Math.log2(Math.max(1, squeeze * q / dpr)))));
        lvl[i] = L; const k = q / (1 << L);
        for (let ch = 0; ch < 3; ch++) {
          const f = d > 0 ? (s + (ch - 1) * split) / d : 0;
          ofs[i * 6 + ch * 2] = Math.round(dx * f * k);
          ofs[i * 6 + ch * 2 + 1] = Math.round(dy * f * k);
        }
      }
    }
    // read the photo once, at the resolution the 2× centre needs (capped to keep memory sane)
    function source() {
      const r = im.getBoundingClientRect();
      q = Math.min(M * dpr, im.naturalWidth / r.width);
      if (r.width * q * r.height * q > 14e6) q = Math.sqrt(14e6 / (r.width * r.height));
      mips = []; let prev = im;
      for (let L = 0; L < LEVELS; L++) {
        const w = Math.max(1, Math.round(r.width * q / (1 << L))), h = Math.max(1, Math.round(r.height * q / (1 << L)));
        const b = document.createElement('canvas'); b.width = w; b.height = h;
        const bx = b.getContext('2d', { willReadFrequently: true });
        bx.imageSmoothingQuality = 'high'; bx.drawImage(prev, 0, 0, w, h);
        try { mips.push({ d: bx.getImageData(0, 0, w, h).data, w, h }); } catch (e) { mips = null; return; }
        prev = b;
      }
    }
    function paint() {
      raf = 0; if (!on || !im || !im.naturalWidth) return;
      if (!mips) { source(); if (!mips) return; }
      table();
      const r = im.getBoundingClientRect();
      const cxs = mips.map((mp, L) => Math.round((x - r.left) * q / (1 << L))), cys = mips.map((mp, L) => Math.round((y - r.top) * q / (1 << L)));
      const o = out.data, n = size * size, BG = [8, 8, 10];   // beyond the photo: the zoom backdrop
      for (let i = 0, j = 0, m = 0; i < n; i++, j += 4, m += 6) {
        const al = alpha[i]; o[j + 3] = al; if (!al) continue;
        const L = lvl[i], mp = mips[L], pw = mp.w, ph = mp.h, px = mp.d, cx = cxs[L], cy = cys[L];
        for (let ch = 0; ch < 3; ch++) {
          const sx = cx + ofs[m + ch * 2], sy = cy + ofs[m + ch * 2 + 1];
          o[j + ch] = sx < 0 || sy < 0 || sx >= pw || sy >= ph ? BG[ch] : px[(sy * pw + sx) * 4 + ch];
        }
      }
      ctx.putImageData(out, 0, 0);
      cv.style.transform = `translate3d(${x + ox - R}px, ${y + oy - R}px, 0)`;
    }
    return {
      attach(img) { canvas(); im = img; mips = null; document.body.appendChild(cv); },
      detach() { on = false; im = null; mips = null; if (cv) { cv.classList.remove('on'); setTimeout(() => { if (!im && cv) cv.remove(); }, 260); } },
      hide() { on = false; if (cv) cv.classList.remove('on'); },
      radius() { return R; },
      // (mx, my) = the point magnified; (dx, dy) = where the glass sits relative to it (touch: above the finger)
      move(mx, my, dx, dy, keep) {
        if (!im || !cv) return;
        const r = im.getBoundingClientRect();
        if (!keep && (mx < r.left || mx > r.right || my < r.top || my > r.bottom)) { this.hide(); return; }
        x = mx; y = my; ox = dx || 0; oy = dy || 0; on = true; cv.classList.add('on');
        if (!raf) raf = requestAnimationFrame(paint);
      },
    };
  })();
  addEventListener('resize', () => closeZoom(true));

  // ---------- boot ----------
  async function boot() {
    document.body.classList.add('booting');
    try {
      // the film's edge print is painted once into a texture, so its typeface has to be here first
      const type = document.fonts ? Promise.race([Promise.all(['Italiana', 'Instrument Sans', 'DM Mono'].map(f => document.fonts.load(`16px "${f}"`))), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : 0;
      const res = await fetch('data/content.json?t=' + Date.now(), { cache: 'no-store' });
      await type;
      content = await res.json();
    } catch (err) {
      view.innerHTML = '<div class="empty">Could not load content.<br>Start the site with <b>python3 server.py</b> (or open the hosted URL).</div>';
      return;
    }
    content.site = content.site || {}; content.hero = content.hero || {};
    projects = (content.projects || []).filter(p => p && p.published !== false && p.slug);
    projects.forEach(p => { p.photos = (p.photos || []).filter(Boolean); });   // an empty slot in a photo list must never stop the site
    turnLines(); buildNav();
    const about = location.hash === '#about';
    fixAddress();
    await render(about ? aboutTop : null);
    // the loading screen holds the page at the top; go to the author's words the moment it lets go
    if (about) (function go() { if (document.documentElement.classList.contains('loading')) return requestAnimationFrame(go); scrollRef = aboutTop(); window.scrollTo({ top: scrollRef, behavior: 'instant' }); })();
    document.body.classList.remove('booting');
    requestAnimationFrame(frame);
  }
  boot();
})();
