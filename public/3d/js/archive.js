/* dewentao.com/3d — the archive interface: choosing a drive, opening it, plugging it in (data trails) and the album page.
   Content: data/works.json (columns → files; edited in the backstage, /admin → 3D). The 3D field is js/scene.js
   (window.ArchiveScene); the dot-matrix type is js/dotfont.js. Addresses: /3d (archive), /3d#X-0nn (a drive open),
   /3d/<slug> (its album). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, S = window.ArchiveScene, hasGL = false;
  var site = {}, cols = [], all = [];
  var st = { col: 0, file: 0, mode: 'field', tab: 0 };
  var saved = loadSaved();
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function fileOf(c, f) { return cols[c].files[f]; }
  function cur() { return fileOf(st.col, st.file); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function loadSaved() { try { return JSON.parse(localStorage.getItem('arch-saved') || '[]'); } catch (e) { return []; } }
  function storeSaved() { try { localStorage.setItem('arch-saved', JSON.stringify(saved)); } catch (e) { /* private mode */ } }
  function glowOf(f) { return f.nebula || cols[f.col].nebula || '#5577ee'; }
  function coverOf(f) {
    var m = (f.media || []).filter(function (x) { return x.type === 'image' || x.type === 'video'; });
    return m.filter(function (x) { return x.id === f.cover; })[0] || m[0] || null;
  }
  function imgSrc(m) { return m.mid || m.src; }

  /* ---------- text scramble (file number) ---------- */
  var scrTimer = null;
  function scramble(el, text) {
    clearInterval(scrTimer);
    var n = 0, steps = 9, chars = '0123456789';
    scrTimer = setInterval(function () {
      n++;
      el.textContent = text.split('').map(function (ch, i) {
        if (!/[0-9]/.test(ch) || n >= steps - (text.length - i)) return ch;
        return chars[Math.floor(Math.random() * 10)];
      }).join('');
      if (n >= steps) { clearInterval(scrTimer); el.textContent = text; }
    }, 34);
  }

  /* ---------- what the selected drive shows: cover on the colour screen, a log line on the dot screen ---------- */
  var coverEls = {}, coverTimer = null;
  function logLines(f, state) {
    var t = (f.title || '').toUpperCase();
    return ['[NO.' + f.no + '] ' + t + '  ·  ' + (cols[f.col].en || '').toUpperCase() + '  ·  ' + (f.year || ''), f.code + ' ' + (state || 'READY')];
  }
  function showOnDrive(f) {
    if (!hasGL) return;
    S.setGlow(glowOf(f));
    S.setLog(logLines(f));
    clearTimeout(coverTimer);
    var m = coverOf(f);
    if (!m) { S.setCover(null, glowOf(f)); return; }
    S.setCover(null, glowOf(f));
    coverTimer = setTimeout(function () {       // let fast flipping pass before loading anything
      var key = m.id, el = coverEls[key];
      if (el) { if (el.tagName === 'VIDEO') el.play().catch(function () {}); if (cur() === f) S.setCover(el, glowOf(f)); return; }
      if (m.type === 'video') {
        el = document.createElement('video');
        el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto'; el.src = m.src;
        el.play().catch(function () {});
        coverEls[key] = el;
        if (cur() === f) S.setCover(el, glowOf(f));
      } else {
        el = new Image(); el.decoding = 'async';
        el.onload = function () { coverEls[key] = el; if (cur() === f) S.setCover(el, glowOf(f)); };
        el.src = m.thumb && innerWidth < 760 ? m.thumb : imgSrc(m);
      }
    }, 160);
  }

  /* ---------- field ---------- */
  function renderField(dir) {
    var c = cols[st.col], f = cur();
    $('crumbCol').textContent = c.zh;
    scramble($('fileNo'), f.code);
    $('fileZh').textContent = f.zh || f.title;
    var b = $('fileIdx');
    b.textContent = pad(st.file + 1);
    b.classList.remove('in-up', 'in-down'); void b.offsetWidth;
    if (dir) b.classList.add(dir > 0 ? 'in-up' : 'in-down');
    $('fileTotal').textContent = pad(c.files.length);
    $('colIdx').textContent = pad(st.col + 1);
    $('colTotal').textContent = pad(cols.length);
    $('colName').textContent = c.zh;
    buildTicks();
    if (hasGL) S.select(st.col, st.file);
    showOnDrive(f);
  }
  function buildTicks() {
    var t = $('ticks'), n = cols[st.col].files.length;
    if (t.children.length !== n) {
      t.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var e = document.createElement('i'); e.dataset.i = i;
        e.addEventListener('click', function () { goFile(+this.dataset.i); });
        t.appendChild(e);
      }
    }
    for (var k = 0; k < t.children.length; k++) t.children[k].classList.toggle('on', k === st.file);
  }

  // fast flipping: the title collapses into a bar until the scrolling stops
  var stepTimes = [], fastTimer = null;
  function noteStep() {
    var now = performance.now();
    stepTimes.push(now); stepTimes = stepTimes.filter(function (t) { return now - t < 520; });
    var info = $('fileinfo');
    if (stepTimes.length >= 3) info.classList.add('fast');
    clearTimeout(fastTimer);
    fastTimer = setTimeout(function () { info.classList.remove('fast'); }, 380);
  }

  function goFile(i, wrapCols) {
    if (st.mode !== 'field') return;
    var dir = i > st.file ? 1 : -1;
    if (wrapCols) {
      if (i >= cols[st.col].files.length) { if (st.col >= cols.length - 1) return; st.col++; i = 0; }
      else if (i < 0) { if (st.col <= 0) return; st.col--; i = cols[st.col].files.length - 1; }
    }
    i = Math.max(0, Math.min(cols[st.col].files.length - 1, i));
    if (i === st.file && !wrapCols) return;
    st.file = i; noteStep(); renderField(dir);
  }
  function goCol(c) {
    if (st.mode !== 'field') return;
    c = (c + cols.length) % cols.length;
    if (c === st.col) return;
    st.col = c; st.file = Math.min(st.file, cols[c].files.length - 1);
    renderField(0);
  }

  /* ---------- detail ---------- */
  function tabHTML(f, k) {
    if (k === 0) return '<h4>ABSTRACT / 摘要</h4><p>' + esc(f.abstract) + '</p>';
    var list = k === 1 ? (f.notes || []) : (f.log || []);
    return '<h4>' + (k === 1 ? 'PROCESS NOTES / 制作记录' : 'VERSION LOG / 版本日志') + '</h4><ul>' +
      list.map(function (x, i) { return '<li data-n="' + pad(i + 1) + '">' + esc(x) + '</li>'; }).join('') + '</ul>';
  }
  function setTab(k, anim) {
    st.tab = k;
    [].forEach.call(document.querySelectorAll('.tabs button'), function (b) { b.classList.toggle('on', +b.dataset.tab === k); });
    var tb = $('tabbody'); tb.innerHTML = tabHTML(cur(), k);
    if (anim) { tb.classList.remove('swap'); void tb.offsetWidth; tb.classList.add('swap'); }
  }
  function renderSave() {
    var on = saved.indexOf(cur().code) >= 0;
    $('save').classList.toggle('on', on);
    $('saveLabel').textContent = on ? '− REMOVE FROM SAVED' : '+ SAVE ARCHIVE';
    $('saveZh').textContent = on ? '已收藏' : '收藏档案';
    $('savedN').textContent = saved.length ? pad(saved.length) : '';
  }
  function renderDetail() {
    var f = cur(), c = cols[st.col];
    $('dNo').textContent = 'NO.' + f.no;
    $('dFile').textContent = 'FILE ' + f.code;
    $('dTitle').textContent = f.title;
    $('dZh').textContent = f.zh;
    $('dTag').textContent = f.tag || '';
    $('dCat').textContent = c.zh.replace('档案', '') + ' · ' + c.en;
    $('dSeries').textContent = f.series || '—';
    $('dTools').textContent = f.tools || '—';
    $('dStatus').textContent = f.status || '—';
    $('dCount').textContent = f.no + ' / ' + pad(all.length, 3);
    setTab(0);
    renderSave();
  }
  function setMode(m) {
    st.mode = m;
    body.classList.remove('mode-field', 'mode-detail', 'mode-plug', 'mode-album');
    body.classList.add('mode-' + (m === 'plug' ? 'detail' : m));
    if (m === 'plug') body.classList.add('mode-plug');
    document.querySelector('.detail').setAttribute('aria-hidden', m === 'detail' ? 'false' : 'true');
  }
  function open() {
    if (st.mode !== 'field') return;
    renderDetail();
    setMode('detail');
    if (hasGL) S.open();
    if (location.hash !== '#' + cur().code) history.replaceState(null, '', '/3d#' + cur().code);
  }
  function close() {
    if (st.mode !== 'detail') return;
    setMode('field');
    if (hasGL) S.close();
    history.replaceState(null, '', '/3d');
    renderField(0);
  }
  function find(test) {
    for (var c = 0; c < cols.length; c++) for (var f = 0; f < cols[c].files.length; f++) if (test(cols[c].files[f])) return [c, f];
    return null;
  }
  function openId(code) {
    var at = find(function (f) { return f.code === code || f.slug === code; });
    if (!at) return false;
    if (st.mode === 'detail') {      // turn back, put it away, then take the other one out
      close();
      setTimeout(function () { st.col = at[0]; st.file = at[1]; renderField(0); setTimeout(open, hasGL ? 1450 : 0); }, 0);
      return true;
    }
    st.col = at[0]; st.file = at[1]; renderField(0);
    setTimeout(open, hasGL ? 450 : 0);
    return true;
  }

  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }

  /* ===================== album page ===================== */
  function dotTitle(text, maxW) {
    var p = maxW < 600 ? 4 : maxW < 900 ? 6 : 8;
    var words = String(text || '').toUpperCase().split(/\s+/).filter(Boolean), lines = [], line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (line && DotFont.width(t, p) > maxW) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    var box = document.createElement('div');
    lines.forEach(function (l) { box.appendChild(DotFont.el(l, { pitch: p, on: '#ecebe7' })); });
    return box;
  }
  function mediaHTML(m, n) {
    var cap = m.caption ? '<figcaption><span>' + pad(n) + '</span>' + esc(m.caption).replace(/\n/g, '<br>') + '</figcaption>'
                        : '<figcaption><span>' + pad(n) + '</span></figcaption>';
    var cls = 'm ' + (m.layout === 'full' ? 'full' : m.layout === 'pair' ? 'pair' : (m.layout === 'fit' ? 'fit' : 'auto'));
    if (m.type === 'text') {
      return '<div class="m m-txt">' + (m.kicker ? '<span class="k">' + esc(m.kicker) + '</span>' : '') +
        (m.title ? '<h3>' + esc(m.title) + '</h3>' : '') + '<p>' + esc(m.caption) + '</p></div>';
    }
    if (m.type === 'video') {
      return '<figure class="' + cls + ' m-vid"><video src="' + esc(m.src) + '"' + (m.thumb ? ' poster="' + esc(m.thumb) + '"' : '') +
        ' muted loop playsinline preload="metadata" width="' + (m.w || 16) + '" height="' + (m.h || 9) + '"></video>' + cap + '</figure>';
    }
    if (m.type === 'youtube') {
      return '<figure class="' + cls + '"><div class="m-yt" data-yt="' + esc(m.yt) + '" style="background-image:url(\'' + esc(m.thumb) + '\')"></div>' + cap + '</figure>';
    }
    return '<figure class="' + cls + '"><img src="' + esc(imgSrc(m)) + '" data-full="' + esc(m.src) + '" alt="' + esc((m.caption || '').split('\n')[0]) +
      '" width="' + (m.w || 16) + '" height="' + (m.h || 9) + '" loading="' + (n <= 3 ? 'eager' : 'lazy') + '" decoding="async"' +
      ' onerror="if(this.src.indexOf(this.dataset.full)<0)this.src=this.dataset.full"></figure>'.replace('></figure>', '>' + cap + '</figure>');
  }
  function mediaListHTML(list) {
    var out = [], n = 0, i = 0;
    while (i < list.length) {
      var m = list[i];
      if (m.type !== 'text') n++;
      if (m.layout === 'pair' && list[i + 1] && list[i + 1].type !== 'text') {
        var a = m, b = list[i + 1];
        var ra = (a.w || 16) / (a.h || 9), rb = (b.w || 16) / (b.h || 9);
        out.push('<div class="m-row" style="grid-template-columns:' + ra.toFixed(3) + 'fr ' + rb.toFixed(3) + 'fr">' +
          mediaHTML(a, n) + mediaHTML(b, ++n) + '</div>');
        i += 2; continue;
      }
      out.push(mediaHTML(m, n));
      i++;
    }
    return out.join('');
  }
  function nextOf(f) {
    var k = all.indexOf(f);
    return all[(k + 1) % all.length];
  }
  function buildAlbum(f) {
    var c = cols[f.col], el = $('album'), cv = coverOf(f);
    var media = (f.media || []).filter(function (m) { return m !== cv; });   // the cover already stands at the top
    var nx = nextOf(f);
    var coverHTML = !cv ? '<div class="none" id="alNone"></div>'
      : cv.type === 'video' ? '<video src="' + esc(cv.src) + '" muted loop playsinline autoplay' + (cv.thumb ? ' poster="' + esc(cv.thumb) + '"' : '') + '></video>'
      : '<img src="' + esc(imgSrc(cv)) + '" data-full="' + esc(cv.src) + '" alt="" decoding="async" onerror="if(this.src.indexOf(this.dataset.full)<0)this.src=this.dataset.full">';
    var specs = [['SERIES / 系列', f.series], ['TOOLS / 工具', f.tools], ['YEAR / 年份', f.year], ['STATUS / 状态', f.status]]
      .filter(function (x) { return x[1]; })
      .map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('');
    var logs = function (title, list) {
      return list && list.length ? '<div><h4>' + title + '</h4><ol>' + list.map(function (x, i) { return '<li><span>' + pad(i + 1) + '</span>' + esc(x) + '</li>'; }).join('') + '</ol></div>' : '';
    };
    el.innerHTML =
      '<div class="al-bar"><button type="button" class="al-back" id="alBack">← <span>ARCHIVE</span></button>' +
        '<span class="hide-s">' + esc(site.title || 'DEWEN TAO') + ' / ' + esc((c.en || '').toUpperCase()) + '</span><span class="grow"></span>' +
        '<span class="hide-s">' + f.code + '</span><span class="live">MOUNTED</span></div>' +
      '<div class="al-wrap">' +
        '<div class="al-meta"><span>FILE <b>' + f.code + '</b></span><span>NO.<b>' + f.no + '</b></span><span>' + esc(c.zh) + ' · ' + esc((c.en || '').toUpperCase()) +
          '</span>' + (f.tag ? '<span>' + esc(f.tag) + '</span>' : '') + '</div>' +
        '<h1 class="al-title"><span class="sr">' + esc(f.title) + '</span></h1>' +
        '<p class="al-zh">' + esc(f.zh) + '</p>' +
        '<div class="al-head"><div class="al-cover" data-k="COVER · ' + f.code + '">' + coverHTML + '</div>' +
          '<dl class="al-specs">' + specs + (f.abstract ? '<div class="abs">' + esc(f.abstract) + '</div>' : '') + '</dl></div>' +
        (media.length ? '<section class="al-media">' + mediaListHTML(media) + '</section>'
                      : '<div class="al-empty" id="alEmpty"><p>此档案尚未存入作品<br>NO MEDIA ON THIS DRIVE YET</p></div>') +
        ((f.notes && f.notes.length) || (f.log && f.log.length) ? '<div class="al-logs">' + logs('PROCESS NOTES / 制作记录', f.notes) + logs('VERSION LOG / 版本日志', f.log) + '</div>' : '') +
        '<div class="al-next"><span>END OF FILE · ' + f.code + '</span>' +
          (nx && nx !== f ? '<a href="/3d/' + esc(nx.slug) + '" data-slug="' + esc(nx.slug) + '"><span>NEXT ' + nx.code + '</span><b>' + esc(nx.title) + '</b><span>→</span></a>' : '') + '</div>' +
      '</div>';
    el.scrollTop = 0;
    var t = el.querySelector('.al-title');
    t.insertBefore(dotTitle(f.title, Math.min(1180, innerWidth - 84)), t.firstChild);
    var nn = $('alNone'); if (nn) nn.appendChild(DotFont.el('NO SIGNAL', { pitch: 5, on: '#4f4d49' }));
    var em = $('alEmpty'); if (em) em.insertBefore(DotFont.el('NO MEDIA', { pitch: 5, on: '#4f4d49' }), em.firstChild);
    $('alBack').onclick = function () { leaveAlbum(true); };
    var nl = el.querySelector('.al-next a');
    if (nl) nl.onclick = function (e) { e.preventDefault(); switchAlbum(nl.dataset.slug); };
    [].forEach.call(el.querySelectorAll('.m-yt'), function (y) {
      y.onclick = function () {
        y.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(y.dataset.yt) +
          '?autoplay=1&rel=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
        y.onclick = null;
      };
    });
    watchVideos(el);
    document.title = f.title + ' — ' + (site.title || 'Dewen Tao') + ' 3D';
  }
  var vidObs = null;
  function watchVideos(root) {
    if (vidObs) vidObs.disconnect();
    if (!('IntersectionObserver' in window)) return;
    vidObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) e.target.play().catch(function () {}); else e.target.pause(); });
    }, { root: root, threshold: 0.35 });
    [].forEach.call(root.querySelectorAll('.m video'), function (v) { vidObs.observe(v); });
  }
  // fetch the first pictures of the album while the drive plugs in; resolves when they're decoded (or after 4 s)
  function preload(f) {
    var urls = [], cv = coverOf(f);
    if (cv && cv.type === 'image') urls.push(imgSrc(cv));
    (f.media || []).forEach(function (m) { if (m.type === 'image' && urls.length < 5) urls.push(imgSrc(m)); });
    var jobs = urls.map(function (u) {
      return new Promise(function (ok) {
        var im = new Image(); im.onload = im.onerror = function () { (im.decode ? im.decode() : Promise.resolve()).then(ok, ok); }; im.src = u;
      });
    });
    return Promise.race([Promise.all(jobs), new Promise(function (ok) { setTimeout(ok, 4000); })]);
  }
  function albumSlug() {
    var m = location.pathname.match(/^\/3d\/([^\/]+)\/?$/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  /* ---------- the data trails: from the socket to the bottom edge, then straight up, solid above 75 % ---------- */
  var Trails = (function () {
    var cv = $('trails'), x = cv.getContext('2d'), W, H, dpr, raf = 0;
    // a glow round the trails and a digital glitch: tried as a visual test (Dec 10 2026), turned off by the owner. Kept here.
    var FX = { glow: false, glitch: false };
    var BOOST = 1.15;   // once a trail has climbed past 75 % of the screen, it (and the rest of the hand-off) runs 15 % faster
    var gA = document.createElement('canvas'), gB = document.createElement('canvas'), xa = gA.getContext('2d'), xb = gB.getContext('2d');
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      gA.width = Math.max(1, Math.round(W / 4)); gA.height = Math.max(1, Math.round(H / 4));
      gB.width = Math.max(1, Math.round(W / 14)); gB.height = Math.max(1, Math.round(H / 14));
    }
    function glowPass() {      // the trails, shrunk and stretched back (= blurred), laid behind them: a halo that keeps their colour
      xa.clearRect(0, 0, gA.width, gA.height); xa.drawImage(cv, 0, 0, gA.width, gA.height);
      xb.clearRect(0, 0, gB.width, gB.height); xb.drawImage(gA, 0, 0, gB.width, gB.height);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = 'destination-over';
      x.globalAlpha = 1; x.drawImage(gA, 0, 0, cv.width, cv.height);
      x.globalAlpha = 0.9; x.drawImage(gB, 0, 0, cv.width, cv.height);
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    var gs = { next: 0, until: 0, cuts: [] };
    function glitchPass(now, hot, c) {   // now and then: a few horizontal slices jump sideways, with a red / cyan split
      if (now > gs.next) {
        gs.cuts = []; var n = 1 + Math.floor(Math.random() * 4);
        for (var i = 0; i < n; i++) {
          gs.cuts.push({ y: Math.random() * H, h: 2 + Math.random() * (Math.random() < 0.3 ? 40 : 12), dx: (Math.random() - 0.5) * 70 });
        }
        gs.until = now + 50 + Math.random() * 110; gs.next = now + 140 + Math.random() * 520;
      }
      if (now > gs.until) return;
      x.setTransform(1, 0, 0, 1, 0, 0);
      gs.cuts.forEach(function (g) {
        var sy = Math.round(g.y * dpr), sh = Math.max(1, Math.round(g.h * dpr)), dx = Math.round(g.dx * dpr);
        if (sy + sh > cv.height) sh = cv.height - sy;
        if (sh <= 0) return;
        x.drawImage(cv, 0, sy, cv.width, sh, dx, sy, cv.width, sh);
        x.globalCompositeOperation = 'lighter';
        x.fillStyle = 'rgba(255,40,60,.35)'; x.fillRect(dx - 4 * dpr, sy, cv.width, Math.max(1, dpr));
        x.fillStyle = 'rgba(40,230,255,.35)'; x.fillRect(dx + 4 * dpr, sy + sh - Math.max(1, dpr), cv.width, Math.max(1, dpr));
        x.globalCompositeOperation = 'source-over';
      });
    }
    function sm(a, b, v) { var t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
    function eio(t) { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function rgb(hex) { var n = parseInt(String(hex).replace('#', ''), 16) || 0x5577ee; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    // o: { color, rect(), ready: Promise, onReveal(clipPolygon), onDone() }
    function run(o) {
      size();
      cv.classList.add('on');
      var r = o.rect() || { x0: W * 0.4, x1: W * 0.6, y: H * 0.9 };
      var N = Math.max(36, Math.round(W / (W < 760 ? 9 : 12))), colW = W / N;
      var c = rgb(o.color), hot = [Math.min(255, c[0] + 140), Math.min(255, c[1] + 140), Math.min(255, c[2] + 140)];
      var T = [];
      for (var i = 0; i < N; i++) {
        var f = (i + 0.5) / N, sx = r.x0 + (r.x1 - r.x0) * f, cx = (i + 0.5) * colW;
        var yb = H - 1.5 - Math.random() * 5;
        var a = Math.max(0, yb - r.y), b = Math.abs(cx - sx), cc = H + 40;
        T.push({ sx: sx, cx: cx, yb: yb, a: a, b: b, L: a + b + cc, d: Math.abs(f - 0.5) * 2 * 260 + Math.random() * 160, w0: 1.1 + Math.random() * 0.8 });
      }
      var t0 = performance.now(), ready = false, rel = 0, topAt = 0, HEAD = reduce ? 250 : 1250, TAIL = (reduce ? 250 : 1050) / BOOST;
      var prev = t0, fx = !reduce;
      T.forEach(function (p) { p.vt = -p.d; });
      o.ready.then(function () { ready = true; });
      function at(p, s) {       // point at arc length s along a trail's path
        if (s <= p.a) return [p.sx, p.yb - p.a + s];
        if (s <= p.a + p.b) return [p.sx + (p.cx - p.sx) * ((s - p.a) / (p.b || 1)), p.yb];
        return [p.cx, p.yb - (s - p.a - p.b)];
      }
      function draw(now) {
        var dt = now - prev, maxHead = 0; prev = now;
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.clearRect(0, 0, W, H);
        var allTop = true, clip = [];
        for (var i = 0; i < T.length; i++) {
          var p = T[i];
          var hs = p.L * eio(p.vt / HEAD);
          p.vt += dt * (p.yb - (hs - p.a - p.b) < H * 0.25 ? BOOST : 1);   // faster once the head is past 75 % of the screen
          if (hs < p.L - 1) allTop = false;
          var ts = Math.max(0, hs - 180);
          ts = Math.min(ts, p.a + p.b);                         // the body waits at the corner until the album is ready
          if (rel) ts = p.a + p.b + (p.L - p.a - p.b) * eio((now - rel - p.d * 0.5) / TAIL);
          if (hs <= 0) { clip.push(H); continue; }
          // lead-in (socket → bottom edge → column): thin lines
          x.lineWidth = p.w0; x.lineCap = 'round'; x.lineJoin = 'round';
          var lead = Math.min(hs, p.a + p.b);
          if (lead > ts) {
            x.strokeStyle = 'rgba(' + hot + ',.95)';
            x.beginPath();
            var q = at(p, ts); x.moveTo(q[0], q[1]);
            if (ts < p.a && lead > p.a) x.lineTo(p.sx, p.yb);
            q = at(p, lead); x.lineTo(q[0], q[1]);
            x.stroke();
          }
          // the climb: widens with height, solid (full column width) above 75 % of the screen
          if (hs > p.a + p.b) {
            var yTop = p.yb - (hs - p.a - p.b), yLow = p.yb - Math.max(0, ts - p.a - p.b);
            yTop = Math.max(-40, yTop);
            var steps = 18, half = [], k;
            x.beginPath();
            for (k = 0; k <= steps; k++) {
              var y = yLow + (yTop - yLow) * (k / steps), u = (H - y) / H;
              var s = Math.pow(sm(0.04, 0.75, u), 1.5), w = p.w0 + (colW + 0.8 - p.w0) * s;
              half.push([y, w / 2]);
              if (k) x.lineTo(p.cx - w / 2, y); else x.moveTo(p.cx - w / 2, y);
            }
            for (k = steps; k >= 0; k--) x.lineTo(p.cx + half[k][1], half[k][0]);
            x.closePath();
            var g = x.createLinearGradient(0, yLow, 0, yTop);
            g.addColorStop(0, 'rgba(' + c + ',.55)'); g.addColorStop(Math.min(1, Math.max(0, (yLow - H * 0.25) / Math.max(1, yLow - yTop))), 'rgba(' + c + ',1)'); g.addColorStop(1, 'rgba(' + c + ',1)');
            x.fillStyle = g; x.fill();
            if (yTop > 0) { x.fillStyle = 'rgba(' + hot + ',1)'; x.fillRect(p.cx - half[steps][1], yTop, half[steps][1] * 2, 3); }
          }
          clip.push(rel ? Math.min(H, yLowOf(p, ts)) : H);
          maxHead = Math.max(maxHead, hs);
        }
        if (allTop && !topAt) topAt = now;
        if (topAt && ready && !rel && now - topAt > (reduce ? 0 : 380 / BOOST)) rel = now;   // hold the solid wall a moment
        if (fx && FX.glow) glowPass();
        if (fx && FX.glitch) glitchPass(now, hot, c);
        o.onReveal(clip, colW, H);
        var done = rel && clip.every(function (y) { return y <= -30; });
        if (done) { cv.classList.remove('on'); x.clearRect(0, 0, W, H); o.onDone(); return; }
        raf = requestAnimationFrame(draw);
      }
      function yLowOf(p, ts) { return p.yb - Math.max(0, ts - p.a - p.b); }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }
    return { run: run };
  })();

  function clipPoly(ys, colW, H) {
    var pts = [];
    for (var i = 0; i < ys.length; i++) {
      var y = Math.max(-40, ys[i]), x0 = i * colW, x1 = (i + 1) * colW + 0.5;
      pts.push(x0.toFixed(1) + 'px ' + y.toFixed(1) + 'px', x1.toFixed(1) + 'px ' + y.toFixed(1) + 'px');
    }
    pts.push((ys.length * colW + 1) + 'px ' + (H + 2) + 'px', '0px ' + (H + 2) + 'px');
    return 'polygon(' + pts.join(',') + ')';
  }

  function enterAlbum() {
    if (st.mode !== 'detail') return;
    var f = cur(), al = $('album');
    setMode('plug');
    buildAlbum(f);
    al.style.clipPath = 'polygon(0 0,0 0,0 0)';
    al.classList.add('on'); al.setAttribute('aria-hidden', 'false');
    var ready = preload(f);
    history.pushState({ album: f.slug }, '', '/3d/' + encodeURIComponent(f.slug));
    var go = function () {
      if (hasGL) S.setLog(logLines(f, 'MOUNTED · STREAMING'));
      Trails.run({
        color: glowOf(f), rect: function () { return hasGL && S.socketRect(); }, ready: ready,
        onReveal: function (ys, w, h) { al.style.clipPath = clipPoly(ys, w, h); },
        onDone: function () { al.style.clipPath = ''; setMode('album'); if (hasGL) S.pause(true); }
      });
    };
    if (hasGL) { S.setLog(logLines(f, 'MOUNTING')); S.plug(go); } else go();
  }
  function showAlbumNow(f) {           // opened by address: no transition
    var al = $('album');
    buildAlbum(f);
    al.style.clipPath = ''; al.classList.remove('leaving');
    al.classList.add('on'); al.setAttribute('aria-hidden', 'false');
    setMode('album');
    if (hasGL) S.pause(true);
  }
  function switchAlbum(slug) {
    var at = find(function (f) { return f.slug === slug; });
    if (!at) return;
    st.col = at[0]; st.file = at[1];
    history.pushState({ album: slug }, '', '/3d/' + encodeURIComponent(slug));
    var al = $('album');
    al.classList.add('leaving');
    setTimeout(function () {
      if (hasGL) S.select(st.col, st.file, true);
      showOnDrive(cur());
      showAlbumNow(cur());
      requestAnimationFrame(function () { al.classList.remove('leaving'); });
    }, 480);
  }
  function leaveAlbum(push) {
    if (st.mode !== 'album') return;
    var al = $('album'), f = cur();
    if (push) history.pushState(null, '', '/3d#' + f.code);
    else history.replaceState(null, '', '/3d#' + f.code);
    document.title = '3D Archive — Dewen Tao';
    al.classList.add('leaving');
    if (vidObs) vidObs.disconnect();
    [].forEach.call(al.querySelectorAll('video'), function (v) { v.pause(); });
    if (hasGL) S.pause(false);
    setTimeout(function () {
      al.classList.remove('on', 'leaving'); al.setAttribute('aria-hidden', 'true'); al.innerHTML = '';
      renderDetail();
      if (hasGL && S.state() === 'plugged') {
        setMode('plug');
        S.setLog(logLines(f, 'EJECT'));
        S.unplug(function () { setMode('detail'); S.setLog(logLines(f)); });
      } else {
        setMode('field'); open();
      }
    }, 500);
  }

  /* ---------- index ---------- */
  var ixFilter = 'all';
  function buildChips() {
    var list = [['all', '全部档案']].concat(cols.map(function (c, i) { return [String(i), c.zh]; })).concat([['saved', '已收藏']]);
    $('chips').innerHTML = list.map(function (x) { return '<button type="button" data-f="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('');
    [].forEach.call($('chips').children, function (b) {
      b.addEventListener('click', function () { ixFilter = b.dataset.f; renderIndex(); });
    });
  }
  function renderIndex() {
    var q = $('q').value.trim().toLowerCase();
    $('q').parentNode.classList.toggle('has', !!q);
    [].forEach.call($('chips').children, function (b) { b.classList.toggle('on', b.dataset.f === ixFilter); });
    var rows = all.filter(function (f) {
      if (ixFilter === 'saved' && saved.indexOf(f.code) < 0) return false;
      if (ixFilter !== 'all' && ixFilter !== 'saved' && String(f.col) !== ixFilter) return false;
      if (!q) return true;
      return (f.code + ' ' + f.no + ' ' + f.title + ' ' + f.zh + ' ' + cols[f.col].zh + ' ' + cols[f.col].en).toLowerCase().indexOf(q) >= 0;
    });
    $('rows').innerHTML = rows.length ? rows.map(function (f) {
      return '<li data-id="' + f.code + '" class="' + (saved.indexOf(f.code) >= 0 ? 'saved' : '') + '"><span><span class="id">' + f.code + '</span>' +
        '<span class="nm"><b>' + esc(f.zh) + '</b><small>' + esc(f.title) + '</small></span></span>' +
        '<span class="cat">' + esc(cols[f.col].zh) + '</span><span class="acc">AUTHORIZED</span><span class="go">↗</span></li>';
    }).join('') : '<li class="empty">没有找到档案 · NO RECORDS</li>';
    $('found').textContent = rows.length + ' RECORDS FOUND';
  }
  function openIndex(filter) {
    ixFilter = filter || 'all';
    renderIndex();
    $('index').classList.add('open'); $('index').setAttribute('aria-hidden', 'false');
    setTimeout(function () { $('q').focus(); }, 60);
  }
  function closeIndex() {
    $('index').classList.remove('open'); $('index').setAttribute('aria-hidden', 'true');
    $('q').blur();
  }
  function indexOpen() { return $('index').classList.contains('open'); }
  function goFromIndex(code) {
    closeIndex();
    if (st.mode === 'album') {
      var at = find(function (f) { return f.code === code; });
      if (at) switchAlbum(cols[at[0]].files[at[1]].slug);
      return;
    }
    openId(code);
  }

  /* ---------- layout → where the scene puts things ---------- */
  function frames() {
    if (!hasGL) return;
    var phone = innerWidth <= 760;
    S.setFrames(phone
      ? { field: { x: -0.1, y: 0.34 }, detail: { x: 0, y: 0.5, h: 0.24 }, plug: { y: -0.33, h: 0.28 } }
      : { field: { x: -0.5, y: 0.2 }, detail: { x: -0.44, y: -0.03, h: 0.66 }, plug: { y: -0.36, h: 0.4 } });
  }

  /* ---------- input ---------- */
  function wire() {
    $('prevFile').onclick = function () { goFile(st.file - 1); };
    $('nextFile').onclick = function () { goFile(st.file + 1); };
    $('prevCol').onclick = function () { goCol(st.col - 1); };
    $('nextCol').onclick = function () { goCol(st.col + 1); };
    $('access').onclick = open;
    $('back').onclick = close;
    $('enter').onclick = enterAlbum;
    $('spin').onclick = function () { if (hasGL) S.spin(); };
    $('openIndex').onclick = function () { openIndex(); };
    $('openSaved').onclick = function () { openIndex('saved'); };
    $('closeIndex').onclick = closeIndex;
    $('index').addEventListener('click', function (e) { if (e.target === this) closeIndex(); });
    $('q').addEventListener('input', renderIndex);
    $('qClear').onclick = function () { $('q').value = ''; renderIndex(); $('q').focus(); };
    $('rows').addEventListener('click', function (e) {
      var li = e.target.closest('li[data-id]'); if (!li) return;
      goFromIndex(li.dataset.id);
    });
    [].forEach.call(document.querySelectorAll('.tabs button'), function (b) {
      b.addEventListener('click', function () { setTab(+b.dataset.tab, true); });
    });
    $('save').onclick = function () {
      var id = cur().code, k = saved.indexOf(id);
      if (k >= 0) { saved.splice(k, 1); toast('已移出收藏'); } else { saved.push(id); toast('档案已加入收藏'); }
      storeSaved(); renderSave();
    };
    $('export').onclick = function () {
      var url = location.origin + '/3d/' + cur().slug;
      var done = function () { toast('链接已复制 · LINK COPIED'); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { toast(url); });
      else toast(url);
    };
    addEventListener('popstate', function () {
      var slug = albumSlug();
      if (slug && st.mode !== 'album') {
        var at = find(function (f) { return f.slug === slug; });
        if (at) { st.col = at[0]; st.file = at[1]; if (hasGL) S.select(st.col, st.file, true); showOnDrive(cur()); showAlbumNow(cur()); }
      } else if (slug && st.mode === 'album' && slug !== cur().slug) {
        var at2 = find(function (f) { return f.slug === slug; });
        if (at2) { st.col = at2[0]; st.file = at2[1]; showAlbumNow(cur()); }
      } else if (!slug && st.mode === 'album') leaveAlbum(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (indexOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); closeIndex(); }
        if (e.key === 'Enter') { var li = $('rows').querySelector('li[data-id]'); if (li) goFromIndex(li.dataset.id); }
        return;
      }
      if (e.key === '/') { e.preventDefault(); openIndex(); return; }
      if (st.mode === 'album') { if (e.key === 'Escape') { e.preventDefault(); leaveAlbum(true); } return; }
      if (st.mode === 'plug') return;
      if (st.mode === 'detail') {
        if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); close(); }
        if (e.key === 'Enter') { e.preventDefault(); enterAlbum(); }
        if (e.key === 'ArrowLeft' && hasGL) S.drag(-40, 0);
        if (e.key === 'ArrowRight' && hasGL) S.drag(40, 0);
        return;
      }
      if (e.key === 'ArrowUp') { e.preventDefault(); goFile(st.file - 1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); goFile(st.file + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goCol(st.col - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goCol(st.col + 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });

    // wheel: flip through the files (across columns); fast flipping collapses the title
    var acc = 0, lastWheel = 0;
    addEventListener('wheel', function (e) {
      if (indexOpen() || st.mode !== 'field') return;
      e.preventDefault();
      var now = performance.now();
      if (now - lastWheel > 260) acc = 0;
      lastWheel = now;
      acc += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      while (Math.abs(acc) >= 70) {
        var d = acc > 0 ? 1 : -1; acc -= d * 70;
        goFile(st.file + d, true);
      }
    }, { passive: false });

    // pointer: drag the open drive to look at it; swipe the field on touch screens
    var cvs = $('gl'), down = null;
    cvs.addEventListener('pointerdown', function (e) {
      down = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
      if (st.mode === 'detail') { body.classList.add('dragging'); cvs.setPointerCapture(e.pointerId); }
    });
    cvs.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (st.mode === 'detail' && hasGL) S.drag(e.clientX - down.x, e.clientY - down.y);
      down.x = e.clientX; down.y = e.clientY;
    });
    function up(e) {
      if (!down) return;
      body.classList.remove('dragging');
      if (st.mode === 'detail') { if (hasGL) S.release(); down = null; return; }
      var dx = e.clientX - down.sx, dy = e.clientY - down.sy;
      if (st.mode === 'field' && e.pointerType !== 'mouse' && Math.max(Math.abs(dx), Math.abs(dy)) > 36) {
        if (Math.abs(dy) > Math.abs(dx)) goFile(st.file + (dy < 0 ? 1 : -1), true);
        else goCol(st.col + (dx < 0 ? 1 : -1));
      }
      down = null;
    }
    cvs.addEventListener('pointerup', up);
    cvs.addEventListener('pointercancel', up);
    addEventListener('resize', frames);
  }

  function tick() {
    var d = new Date();
    $('clock').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  /* ---------- start ---------- */
  fetch('/3d/data/works.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
    var n = 0;
    site = data.site || {};
    var br = document.querySelector('.brand a');
    if (site.title) br.querySelector('b').textContent = site.title;
    if (site.subtitle) br.querySelector('span').textContent = site.subtitle;
    cols = (data.columns || []).map(function (c) {
      return Object.assign({}, c, { files: (c.files || []).filter(function (f) { return f.published !== false; }) });
    }).filter(function (c) { return c.files.length; });
    cols.forEach(function (c, ci) {
      c.files.forEach(function (f, fi) {
        n++; f.no = pad(n, 3); f.code = 'X-' + f.no; f.col = ci; f.idx = fi;
        if (!f.slug) f.slug = f.code.toLowerCase();
        all.push(f);
      });
    });
    if (!cols.length) return;
    hasGL = !!(S && S.init($('gl')));
    if (!hasGL) body.classList.add('no-gl');
    if (hasGL) S.setColumns(cols.map(function (c) { return c.files.length; }));
    frames();
    buildChips(); wire();
    var slug = albumSlug(), at = slug && find(function (f) { return f.slug === slug; });
    if (at) { st.col = at[0]; st.file = at[1]; }
    renderField(0); renderSave();
    tick(); setInterval(tick, 1000);
    if (at) { showAlbumNow(cur()); return; }
    if (slug) history.replaceState(null, '', '/3d');
    var h = decodeURIComponent(location.hash.slice(1));
    if (h) setTimeout(function () { openId(h); }, 700);
  }).catch(function (err) { console.error('works.json', err); });
})();
