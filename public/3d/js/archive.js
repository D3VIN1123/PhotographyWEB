/* dewentao.com/3d — the archive interface: choosing a drive, opening it, plugging it in (data trails) and the album page.
   Content: data/works.json (columns → files; edited in the backstage, /admin → 3D). The 3D field is js/crystal.js
   (window.CrystalScene); the flat wall of code is js/loader3d.js (window.CodeWall). Addresses: /3d (archive), /3d#X-0nn (a drive open),
   /3d/<slug> (its album). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function ld(k) { if (window.Loader3D) window.Loader3D.step(k); }   // tells the loading screen (js/loader3d.js) a step is done
  ld('ui');
  var body = document.body, S = window.CrystalScene, hasGL = false;      // S: the hall. js/crystal.js; js/scene.js (the older one, fetched only then) where that can't run, or with /3d?hall=drives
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
  // the colour of the file in hand, for the whole interface: --nb, and --nbl, light enough for type
  function tone(f) {
    var hex = glowOf(f), n = parseInt(hex.replace('#', ''), 16) || 0x3b7fe0, c = [n >> 16 & 255, n >> 8 & 255, n & 255], d = document.documentElement.style;
    d.setProperty('--nb', hex); d.setProperty('--nbl', 'rgb(' + c.map(function (v) { return Math.round(v + (255 - v) * 0.55); }) + ')');
    return c;
  }
  function count(f) { return (f.media || []).filter(function (m) { return m.type !== 'text'; }).length; }
  function items(n) { return n ? pad(n) + (n === 1 ? ' ITEM' : ' ITEMS') : 'EMPTY'; }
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
    if (!hasGL) { ld('cover'); return; }
    S.setGlow(glowOf(f));
    S.setLog(logLines(f));
    clearTimeout(coverTimer);
    var m = coverOf(f);
    if (!m) { S.setCover(null, glowOf(f)); ld('cover'); return; }
    S.setCover(null, glowOf(f));
    coverTimer = setTimeout(function () {       // let fast flipping pass before loading anything
      var key = m.id, el = coverEls[key];
      if (el) { if (el.tagName === 'VIDEO') el.play().catch(function () {}); if (cur() === f) S.setCover(el, glowOf(f)); return; }
      if (m.type === 'video') {
        el = document.createElement('video');
        el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto'; el.src = m.src;
        el.play().catch(function () {});
        el.addEventListener('loadeddata', function () { ld('cover'); }, { once: true });
        coverEls[key] = el;
        if (cur() === f) S.setCover(el, glowOf(f));
      } else {
        el = new Image(); el.decoding = 'async';
        el.onload = el.onerror = function () { ld('cover'); if (!el.naturalWidth) return; coverEls[key] = el; if (cur() === f) S.setCover(el, glowOf(f)); };
        el.src = m.thumb && innerWidth < 760 ? m.thumb : imgSrc(m);
      }
    }, 160);
  }

  /* ---------- field ---------- */
  function renderField(dir) {
    var c = cols[st.col], f = cur(); tone(f);
    $('crumbCol').textContent = c.zh;
    scramble($('fileNo'), f.code);
    $('fileTitle').textContent = f.title || '';
    $('fileZh').textContent = f.zh || '';
    $('fileMeta').innerHTML = [f.tag, f.tools, f.year, f.status].filter(Boolean).map(esc).join('<i>/</i>');
    $('fileAbs').textContent = f.abstract || '';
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
    renderDeck(f);
  }

  /* ---------- preview deck (Dec 13 2026): three more pieces of the album beside the drive, so a file can be judged
     before it is opened. Tiles are filled only once flipping settles; a tile opens the album at that piece. ---------- */
  var deckTimer = null, focusMedia = null;
  function deckList(f) {
    var cv = coverOf(f);
    return (f.media || []).filter(function (m) {
      return m !== cv && (m.type === 'image' || m.type === 'video' || (m.type === 'youtube' && m.thumb));
    });
  }
  function renderDeck(f) {
    var d = $('deck'); if (!d) return;
    var list = deckList(f), show = list.slice(0, 3);
    $('deckN').textContent = items(count(f));
    var html = '';
    for (var i = 0; i < 3; i++) {
      var m = show[i], k = pad(i + 1);
      if (!m) { html += '<span class="dk off"><span class="dk-m"></span><span class="dk-l"><b>' + k + '</b>NO SIGNAL</span></span>'; continue; }
      var kind = m.type === 'image' ? 'IMG' : m.type === 'video' ? 'VID ▸' : 'YT ▸';
      var more = i === 2 && list.length > 3 ? '<em>+' + (list.length - 3) + '</em>' : '';
      html += '<button type="button" class="dk" data-i="' + i + '" aria-label="Open the album at piece ' + k + '"><span class="dk-m"></span>' + more +
        '<span class="dk-l"><b>' + k + '</b>' + kind + '</span></button>';
    }
    d.innerHTML = html;
    d.classList.remove('in');
    clearTimeout(deckTimer);
    deckTimer = setTimeout(function () {          // let fast flipping pass before loading anything
      if (cur() !== f) return;
      [].forEach.call(d.querySelectorAll('button.dk'), function (b) {
        var m = show[+b.dataset.i], box = b.firstChild, el;
        if (m.type === 'video') {
          el = document.createElement('video');
          el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'metadata'; el.src = m.src;
          if (m.thumb) el.poster = m.thumb;
          b.onmouseenter = function () { el.play().catch(function () {}); };
          b.onmouseleave = function () { el.pause(); };
        } else {
          el = new Image(); el.decoding = 'async'; el.alt = '';
          el.src = m.type === 'youtube' ? m.thumb : (m.thumb || imgSrc(m));
        }
        box.appendChild(el);
        b.onclick = function () { focusMedia = m.id; enterAlbum(); };
      });
      d.classList.add('in');
    }, 220);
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
    st.file = i; noteStep(); renderField(dir); Hint.done();
  }
  function goCol(c) {
    if (st.mode !== 'field') return;
    c = (c + cols.length) % cols.length;
    if (c === st.col) return;
    st.col = c; st.file = Math.min(st.file, cols[c].files.length - 1); Hint.done();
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
    $('savedN').textContent = saved.length ? '★' + saved.length : '';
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
    body.classList.remove('mode-hero', 'mode-field', 'mode-detail', 'mode-plug', 'plug-out', 'mode-album');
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
    setTimeout(enterAlbum, hasGL ? 450 : 0);
    return true;
  }

  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }

  /* ===================== album page ===================== */
  function mediaHTML(m, n) {
    return mediaHTML0(m, n).replace(/^<(figure|div) class="/, '<$1 data-mid="' + esc(m.id || '') + '"' + (m.w && m.h ? ' style="--ar:' + (m.w / m.h).toFixed(3) + '"' : '') + ' class="');
  }
  function mediaHTML0(m, n) {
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
  // the code the visitor has just come through, standing still behind the title: painted once, in the file's colour
  function wall(cv, rgb, seed) {
    if (!window.CodeWall) return; var phone = innerWidth <= 760, w = $('album').clientWidth || innerWidth, head = cv.parentNode.querySelector('.al-head'), h = Math.round(Math.min(innerHeight, (head ? head.offsetTop : 500) + 24)), dpr = Math.min(devicePixelRatio || 1, 2);
    var k = Math.max(rgb[0], rgb[1], rgb[2]) / 255 || 1, s = CodeWall.sheet(w, h, dpr, { row: Math.max(phone ? 13 : 17, innerHeight * 0.0205), rgb: rgb.map(function (v) { return Math.round(v / k * 0.9 + 25); }), gain: 0.62, seed: seed }), x = s.cv.getContext('2d'), g;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
    g = x.createLinearGradient(0, 0, 0, s.cv.height); g.addColorStop(0, '#000'); g.addColorStop(0.45, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s.cv.width, s.cv.height);
    g = x.createLinearGradient(0, 0, s.cv.width, 0); g.addColorStop(0, 'rgba(0,0,0,.30)'); g.addColorStop(0.45, 'rgba(0,0,0,.42)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, s.cv.width, s.cv.height);
    cv.width = s.cv.width; cv.height = s.cv.height; cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.getContext('2d').drawImage(s.cv, 0, 0);
  }
  function buildAlbum(f) {
    var c = cols[f.col], el = $('album'), cv = coverOf(f);
    var media = (f.media || []).filter(function (m) { return m !== cv; });   // the cover already stands at the top
    var nx = nextOf(f);
    var size = cv && cv.w && cv.h ? ' width="' + cv.w + '" height="' + cv.h + '"' : '';
    var coverHTML = !cv ? '<div class="none"><b>NO SIGNAL</b><span>此档案尚未存入作品</span></div>'
      : cv.type === 'video' ? '<video src="' + esc(cv.src) + '"' + size + ' muted loop playsinline autoplay' + (cv.thumb ? ' poster="' + esc(cv.thumb) + '"' : '') + '></video>'
      : '<img src="' + esc(imgSrc(cv)) + '" data-full="' + esc(cv.src) + '"' + size + ' alt="" decoding="async" onerror="if(this.src.indexOf(this.dataset.full)<0)this.src=this.dataset.full">';
    var specs = [['SERIES / 系列', f.series], ['TOOLS / 工具', f.tools], ['YEAR / 年份', f.year], ['STATUS / 状态', f.status], ['MEDIA / 作品', items(count(f))]]
      .filter(function (x) { return x[1]; })
      .map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('');
    var logs = function (title, list) {
      return list && list.length ? '<div><h4>' + title + '</h4><ol>' + list.map(function (x, i) { return '<li><span>' + pad(i + 1) + '</span>' + esc(x) + '</li>'; }).join('') + '</ol></div>' : '';
    };
    var no = (nx && nx !== f ? '<a href="/3d/' + esc(nx.slug) + '" data-slug="' + esc(nx.slug) + '"><span>' + nx.code + '</span><b>' + esc(nx.title) + '</b><span>→</span></a>' : '');
    el.innerHTML =
      '<div class="al-bar"><button type="button" class="tbtn" id="alBack">← ARCHIVE<kbd>ESC</kbd></button>' +
        '<span class="hide-s">' + esc(site.title || 'DEWEN TAO') + ' / ' + esc((c.en || '').toUpperCase()) + '</span><span class="grow"></span>' +
        '<span class="live">' + f.code + '</span><button type="button" class="tbtn" id="alIndex">INDEX<kbd>/</kbd></button></div>' +
      '<div class="al-wrap"><canvas class="al-wall" aria-hidden="true"></canvas>' +
        '<div class="al-meta"><span>FILE <b>' + f.no + '</b> / ' + pad(all.length, 3) + '</span><i>/</i><span>' + esc(c.zh) + ' · ' + esc((c.en || '').toUpperCase()) +
          '</span>' + (f.tag ? '<i>/</i><span>' + esc(f.tag) + '</span>' : '') + '</div>' +
        '<h1 class="al-title">' + esc(f.title) + '</h1>' +
        '<p class="al-zh">' + esc(f.zh) + '</p>' +
        '<div class="al-head"><div class="al-cover">' + coverHTML + '</div>' +
          '<dl class="al-specs">' + specs + (f.abstract ? '<div class="abs">' + esc(f.abstract) + '</div>' : '') + '</dl></div>' +
        (media.length ? '<section class="al-media">' + mediaListHTML(media) + '</section>' : '') +
        ((f.notes && f.notes.length) || (f.log && f.log.length) ? '<div class="al-logs">' + logs('PROCESS NOTES / 制作记录', f.notes) + logs('VERSION LOG / 版本日志', f.log) + '</div>' : '') +
        '<div class="al-next"><span>' + (no ? 'NEXT FILE / 下一份档案' : 'END OF FILE · ' + f.code) + '</span>' + no + '</div>' +
      '</div>';
    el.scrollTop = 0;
    wall(el.querySelector('.al-wall'), tone(f), +f.no);
    $('alIndex').onclick = function () { openIndex(); };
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
    // o: { color, rect(), ready: Promise, label, onReveal(clipPolygon), onDone() }
    // V2 (Dec 12 2026): the same move — out of the socket, along the bottom edge, straight up, filling the screen — drawn
    // like a circuit: nested traces with 45° corners that never cross, the columns over the dock shooting straight up out
    // of it, data glyphs running up inside the columns, a scan line and a live READING readout on the solid wall (tied to
    // the album's real preload), a bright edge on each column as it climbs away and uncovers the album.
    function glyphStrip(cw, h, c, lum) {
      var g = document.createElement('canvas'), gw = Math.max(4, Math.round(cw * dpr)), gh = Math.round(h * 2 * dpr);
      g.width = gw; g.height = gh;
      var q = g.getContext('2d'), row = 10 * dpr, HEX = '0123456789ABCDEF';
      q.font = '600 ' + (8.5 * dpr) + 'px ' + getComputedStyle(document.body).getPropertyValue('--mono');
      q.textAlign = 'center'; q.textBaseline = 'middle';
      var dark = lum > 90 ? 'rgba(0,0,0,.34)' : 'rgba(255,255,255,.2)';
      for (var y = row / 2, k = 0; y < gh / 2; y += row, k++) {
        if (Math.random() < 0.18) continue;                       // gaps between bytes
        var hot = Math.random() < 0.1;
        q.fillStyle = hot ? 'rgba(255,255,255,.8)' : dark;
        var ch = HEX[Math.floor(Math.random() * 16)];
        q.fillText(ch, gw / 2, y); q.fillText(ch, gw / 2, y + gh / 2);   // the strip repeats once, so it can wrap
      }
      return g;
    }
    function run(o) {
      size();
      cv.classList.add('on');
      var r = o.rect() || { x0: W * 0.42, x1: W * 0.58, y: H * 0.9, top: H * 0.78 };
      var N = Math.max(36, Math.round(W / (W < 760 ? 9 : 12))), colW = W / N;
      var c = rgb(o.color), hot = [Math.min(255, c[0] + 140), Math.min(255, c[1] + 140), Math.min(255, c[2] + 140)];
      var lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], ink = lum > 140 ? '11,11,12' : '246,245,240';
      var strip = glyphStrip(colW, H, c, lum);
      var T = [], i, k;
      for (i = 0; i < N; i++) T.push({ cx: (i + 0.5) * colW, w0: 1 + Math.random() * 0.5, off: Math.random() * H, spd: 0.05 + Math.random() * 0.07 });
      // three groups: left of the socket, right of it, over it
      var xm = (r.x0 + r.x1) / 2, L = [], R = [];
      T.forEach(function (p) { if (p.cx < r.x0) L.push(p); else if (p.cx > r.x1) R.push(p); else p.mid = true; });
      L.reverse();                                                // innermost (nearest the socket) first
      [[L, -1], [R, 1]].forEach(function (gr) {
        var list = gr[0], dir = gr[1], n = list.length; if (!n) return;
        var yTop = Math.min(H - 12, r.y + 12), yBot = H - 3, pitch = n > 1 ? (yBot - yTop) / (n - 1) : 0;
        list.forEach(function (p, k) {
          // innermost: exits nearest the socket's edge, turns highest, climbs first; outermost: from the middle, lowest
          var sx = dir < 0 ? r.x0 + (xm - r.x0) * (k + 0.5) / n : r.x1 - (r.x1 - xm) * (k + 0.5) / n;
          var yl = yTop + pitch * k, e = Math.max(1, Math.min(7, (yl - r.y) * 0.8, Math.abs(sx - p.cx) / 2));
          p.pts = [[sx, r.y], [sx, yl - e], [sx + dir * e, yl], [p.cx - dir * e, yl], [p.cx, yl - e]];
          p.d = k * (W < 760 ? 9 : 5) + Math.random() * 60;
        });
      });
      T.forEach(function (p) {
        if (p.mid) { p.pts = [[p.cx, r.top + 2]]; p.d = 120 + Math.random() * 120; }
        p.seg = [0];
        for (var j = 1; j < p.pts.length; j++) p.seg.push(p.seg[j - 1] + Math.hypot(p.pts[j][0] - p.pts[j - 1][0], p.pts[j][1] - p.pts[j - 1][1]));
        p.lc = p.seg[p.seg.length - 1];                         // where the climb starts (arc length)
        p.yc = p.pts[p.pts.length - 1][1];                      // …and at what height
        p.L = p.lc + p.yc + 40;
        p.vt = -p.d;
      });
      var t0 = performance.now(), ready = false, rel = 0, topAt = 0, HEAD = reduce ? 250 : 2000 * PACE, TAIL = (reduce ? 250 : 1500 * PACE) / BOOST;   // Dec 13: slower, calmer (was 1250 / 1050)
      var prev = t0, fx = !reduce, prog = 0, hud = 0, lastClip = '';
      var mono = getComputedStyle(document.body).getPropertyValue('--mono');   // read once: a style read every frame cost a recalc
      o.ready.then(function () { ready = true; });
      function at(p, s) {       // point at arc length s along a trail's path
        if (s >= p.lc) return [p.cx, p.yc - (s - p.lc)];
        for (var j = 1; j < p.seg.length; j++) if (s <= p.seg[j]) {
          var f = (s - p.seg[j - 1]) / ((p.seg[j] - p.seg[j - 1]) || 1), a = p.pts[j - 1], b = p.pts[j];
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        }
        return p.pts[p.pts.length - 1];
      }
      function lead(p, s0, s1) {  // the trace between two arc lengths, corners included
        var q = at(p, s0); x.moveTo(q[0], q[1]);
        for (var j = 1; j < p.seg.length; j++) if (p.seg[j] > s0 && p.seg[j] < s1) x.lineTo(p.pts[j][0], p.pts[j][1]);
        q = at(p, s1); x.lineTo(q[0], q[1]);
      }
      function wid(p, y) { var u = (H - y) / H, s = Math.pow(sm(0.04, 0.75, u), 1.5); return p.w0 + (colW + 0.8 - p.w0) * s; }
      var u50 = 0.04; while (u50 < 1 && Math.pow(sm(0.04, 0.75, u50), 1.5) < 0.55) u50 += 0.01;
      var yGlyph = H * (1 - u50);                                // glyphs only where a column is at least half wide
      function draw(now) {
        var dt = now - prev; prev = now;
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.clearRect(0, 0, W, H);
        var allTop = true, clip = [], up = 0;
        for (var i = 0; i < T.length; i++) {
          var p = T[i];
          var hs = p.L * eio(p.vt / HEAD);
          p.vt += dt * (p.yc - (hs - p.lc) < H * 0.25 ? BOOST : 1);   // faster once the head is past 75 % of the screen
          if (hs < p.L - 1) allTop = false;
          up += Math.max(0, Math.min(1, (hs - p.lc) / (p.L - p.lc)));
          var ts = Math.max(0, hs - 160);
          ts = Math.min(ts, p.lc);                                // the body waits at the corner until the album is ready
          if (rel) ts = p.lc + (p.L - p.lc) * eio((now - rel - p.d * 0.5) / TAIL);
          if (hs <= 0) { clip.push(H); continue; }
          var hl = Math.min(hs, p.lc);
          if (hl > ts) {                                          // the trace: thin, bright, a packet at its head
            x.lineWidth = p.w0; x.lineCap = 'butt'; x.lineJoin = 'miter';
            x.strokeStyle = 'rgba(' + hot + ',.9)';
            x.beginPath(); lead(p, ts, hl); x.stroke();
            if (hs < p.lc) { var hq = at(p, hs); x.fillStyle = '#fff'; x.fillRect(hq[0] - 1.5, hq[1] - 1.5, 3, 3); }
          }
          if (hs > p.lc) {                                        // the climb: widens with height, solid above 75 %
            var yTop = Math.max(-40, p.yc - (hs - p.lc)), yLow = p.yc - Math.max(0, ts - p.lc);
            var steps = 16, half = [], k2;
            x.beginPath();
            for (k2 = 0; k2 <= steps; k2++) {
              var y = yLow + (yTop - yLow) * (k2 / steps), w = wid(p, y);
              half.push([y, w / 2]);
              if (k2) x.lineTo(p.cx - w / 2, y); else x.moveTo(p.cx - w / 2, y);
            }
            for (k2 = steps; k2 >= 0; k2--) x.lineTo(p.cx + half[k2][1], half[k2][0]);
            x.closePath();
            var g = x.createLinearGradient(0, yLow, 0, yTop);
            g.addColorStop(0, 'rgba(' + c + ',.5)'); g.addColorStop(Math.min(1, Math.max(0, (yLow - H * 0.25) / Math.max(1, yLow - yTop))), 'rgba(' + c + ',1)'); g.addColorStop(1, 'rgba(' + c + ',1)');
            x.fillStyle = g; x.fill();
            var ga = Math.max(yTop, 0), gb = Math.min(yLow, yGlyph);  // data running up inside the column
            if (fx && gb - ga > 2) {
              p.off = (p.off + dt * p.spd * (rel ? 2.2 : 1)) % H;
              var sy = (ga + p.off) % H;
              x.drawImage(strip, 0, sy * dpr, strip.width, (gb - ga) * dpr, p.cx - colW / 2, ga, colW, gb - ga);
            }
            if (yTop > 0) { x.fillStyle = 'rgba(' + hot + ',1)'; x.fillRect(p.cx - half[steps][1], yTop, half[steps][1] * 2, 2.5); }
            if (rel && yLow < H && yLow > -30) { x.fillStyle = 'rgba(' + hot + ',.95)'; x.fillRect(p.cx - half[0][1], yLow - 1.5, half[0][1] * 2, 1.5); }
          }
          clip.push(rel ? Math.min(H, p.yc - Math.max(0, ts - p.lc)) : H);
        }
        // the readout on the wall: how much of the file has come through (waits for the album's pictures at 92 %)
        var target = Math.min(up / T.length, ready ? 1 : 0.92);
        prog += (target - prog) * Math.min(1, dt / 140);
        if (ready && allTop && target >= 1 && prog > 0.985) prog = 1;
        hud += ((rel ? 0 : sm(0.55, 0.9, up / T.length)) - hud) * Math.min(1, dt / (rel ? 70 : 160));
        if (hud > 0.01) {
          var cxm = W / 2, cym = Math.max(84, H * 0.13), bw = Math.min(300, W * 0.62);
          x.globalAlpha = hud;
          x.fillStyle = 'rgba(' + ink + ',.86)'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
          x.font = '600 10px ' + mono; if ('letterSpacing' in x) x.letterSpacing = '3px';
          x.fillText('READING ' + (o.label || ''), cxm, cym - 46);
          x.font = '700 ' + (W < 760 ? 46 : 64) + 'px ' + mono; if ('letterSpacing' in x) x.letterSpacing = '0px';
          x.fillText(String(Math.floor(prog * 100)).padStart(3, '0') + '%', cxm, cym + 12);
          x.fillStyle = 'rgba(' + ink + ',.22)'; x.fillRect(cxm - bw / 2, cym + 32, bw, 2);
          x.fillStyle = 'rgba(' + ink + ',.9)'; x.fillRect(cxm - bw / 2, cym + 32, bw * prog, 2);
          x.font = '600 9px ' + mono; if ('letterSpacing' in x) x.letterSpacing = '2px';
          x.fillStyle = 'rgba(' + ink + ',.6)';
          x.fillText(prog >= 1 ? 'MOUNTED · OPENING' : 'STREAMING · ' + Math.round(prog * 4096) + ' / 4096 BLOCKS', cxm, cym + 56);
          if ('letterSpacing' in x) x.letterSpacing = '0px';
          x.globalAlpha = 1;
        }
        if (allTop && !topAt) { topAt = now; if (o.onWall) o.onWall(); }   // the wall is solid: build the album behind it
        if (topAt && fx) {                                        // one scan line down the finished wall
          var sp = (now - topAt) / (900 * PACE);
          if (sp < 1) { var sy2 = eio(sp) * H; x.fillStyle = 'rgba(255,255,255,' + (0.55 * (1 - sp)) + ')'; x.fillRect(0, sy2 - 1, W, 2); }
        }
        if (topAt && ready && !rel && prog >= 1 && now - topAt > (reduce ? 0 : 950 * PACE)) { rel = now; if (o.onRelease) o.onRelease(); }   // hold the solid wall a moment
        if (fx && FX.glow) glowPass();
        if (fx && FX.glitch) glitchPass(now, hot, c);
        if (rel) o.onReveal(clip, colW, H);                    // the album only needs its clip once the tails climb
        var done = rel && clip.every(function (y) { return y <= -30; });
        if (done) { cv.classList.remove('on'); x.clearRect(0, 0, W, H); o.onDone(); return; }
        raf = requestAnimationFrame(draw);
      }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }
    function stop() { cancelAnimationFrame(raf); cv.classList.remove('on'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); }
    return { run: run, stop: stop };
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

  // Dec 13 2026 (UX pass): OPEN FILE goes straight from the hall to the album — the drive lifts, plugs in, the data
  // trails fill the screen. The old middle stop (detail sheet + 360° view) repeated what the hall and album already show.
  // Any click / key / wheel during the hand-off skips to the album (skipPlay).
  /* ---------- mount sequence overlay (Dec 13 2026): a boot log bottom-left and a sector map bottom-right, typed out
     while the drive lifts, turns and seats; the data trails then rise over both ---------- */
  var PACE = 0.75;   // Dec 13 2026: the hand-off ~10 s felt slow again → every timing × 0.75 (≈ 7.5 s)
  var Boot = (function () {
    var el = $('boot'), log = $('bootLog'), map = $('bootMap'), clk = $('bootClk'), timers = [], tick = 0, t0 = 0, fill = 0, goal = 0;
    var CELLS = 24 * 6;
    function hex(str, n) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16).toUpperCase()).slice(-n); }
    function later(ms, fn) { timers.push(setTimeout(fn, reduce ? 0 : ms * PACE)); }
    function line(tag, text, ok, okDelay) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="k">' + tag + '</span><span class="v"></span><span class="ok"></span>';
      log.appendChild(li);
      while (log.children.length > 7) log.removeChild(log.firstChild);
      var v = li.children[1], i = 0;
      var typer = setInterval(function () { i += 2; v.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typer); }, reduce ? 1 : 11);
      timers.push(typer);
      if (ok) later(okDelay || 380, function () { li.children[2].textContent = ok; li.classList.add('done'); });
    }
    function build() {
      if (map.children.length) return;
      var h = '';
      for (var i = 0; i < CELLS; i++) h += '<i></i>';
      map.innerHTML = h;
    }
    function loop() {
      var c = map.children, want = Math.round(goal * CELLS);
      for (var n = 0; n < 4 && fill < want; n++) {           // light a few free sectors per tick
        var k = Math.floor(Math.random() * CELLS);
        if (!c[k].className) { c[k].className = 'on'; fill++; }
      }
      var hot = c[Math.floor(Math.random() * CELLS)]; if (hot.className === 'on') { hot.className = 'on hot'; setTimeout(function () { if (hot.className === 'on hot') hot.className = 'on'; }, 180); }
      clk.textContent = 'T+' + ((performance.now() - t0) / 1000).toFixed(2).padStart(5, '0') + 's';
    }
    function start(f) {
      stop();
      build();
      [].forEach.call(map.children, function (i) { i.className = ''; });
      fill = 0; goal = 0; t0 = performance.now(); log.innerHTML = '';
      el.style.setProperty('--nb', glowOf(f));
      $('bootId').textContent = f.code;
      el.classList.add('on');
      tick = setInterval(loop, 50);
      var c = cols[f.col], crc = hex(f.slug || f.code, 8);
      line('ACQUIRE', f.code + ' · RACK ' + pad(f.col + 1) + '/' + pad(cols[f.col].files.indexOf(f) + 1) + ' · ' + (c.en || '').toUpperCase(), 'OK', 300);
      later(150, function () { goal = 0.08; });
      later(750, function () { line('EXTRACT', '3.5" DRIVE · 101.6 × 147 × 26.1 MM', 'LIFTED', 500); goal = 0.16; });
      later(1450, function () { line('VERIFY', 'CRC32 ' + crc.slice(0, 4) + '·' + crc.slice(4) + ' · SMART 100 %', 'PASS', 650); goal = 0.3; });
      later(2250, function () { line('ALIGN', 'DOCK DD-01 · YAW −19.5° · PITCH 11.5°', 'LOCK', 700); goal = 0.42; });
      later(3200, function () { line('SEAT', 'SATA III 6.0 GB/S · 7 PIN + 15 PIN', 'LINK', 800); goal = 0.55; });
    }
    function mounted(f) {
      var n = (f.media || []).filter(function (m) { return m.type !== 'text'; }).length;
      line('MOUNT', '/ARCHIVE/' + String(f.slug || f.code).toUpperCase(), 'OK', 260);
      goal = 0.8;
      later(420, function () { line('STREAM', pad(n) + ' MEDIA · 4096 BLOCKS → DISPLAY', '▮▮▮', 300); goal = 1; });
    }
    function stop() {
      timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); timers = [];
      clearInterval(tick); el.classList.remove('on');
    }
    return { start: start, mounted: mounted, stop: stop };
  })();

  // Dec 13 2026 (UX pass): OPEN FILE goes straight from the hall to the album — the drive lifts, turns once, plugs in, the
  // data trails fill the screen. The old middle stop (detail sheet + 360° view) repeated what the hall and album show.
  // Any click / key / wheel during the hand-off skips to the album (skipPlay). The album page is built only once the
  // trails' wall is solid (no DOM work or picture decoding while things move), the 3D scene pauses as the wall lifts.
  /* ---------- one-time hint (Dec 13 2026): first visit only, gone after the first move ---------- */
  var Hint = (function () {
    var KEY = 'arch-hinted', el = null, t = 0;
    function seen() { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }
    function show() {
      if (seen()) return;
      el = document.querySelector('.hint1');
      t = setTimeout(function () { if (el && st.mode === 'field') el.classList.add('on'); }, 3000);   // after the loading screen
    }
    function done() {
      clearTimeout(t);
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* private mode */ }
      if (el) { el.classList.remove('on'); el = null; }
    }
    return { show: show, done: done };
  })();

  /* ---------- the glass hero (Dec 23 2026) ----------
     Loading screen → the wordmark in glass (js/glass.js) → through its O → the hall. Clicking the name in the hall's header
     flies back out. Only for /3d itself: album addresses and /3d#X-0nn links go where they point. In one browser session
     the two macro shots play once; after that it opens on the pull-back. */
  var Hero = (function () {
    var G = window.GlassHero, el = $('hero'), KEY = 'arch-hero', want = false, busy = false, coming = 0;
    function seen() { try { return !!sessionStorage.getItem(KEY); } catch (e) { return false; } }
    function lin(hex) { var n = parseInt(String(hex).replace('#', ''), 16) || 0x5577ee; return [16, 8, 0].map(function (b) { return Math.pow((n >> b & 255) / 255, 2.2); }); }
    function place() {                  // the type sits on the glass's own edges
      var b = G.box();
      el.style.setProperty('--gl', Math.max(18, b.l).toFixed(1) + 'px'); el.style.setProperty('--gr', Math.max(18, innerWidth - b.r).toFixed(1) + 'px'); el.style.setProperty('--gb', b.b.toFixed(1) + 'px');
      G.shade((b.b + (innerWidth <= 760 ? 26 : 40)) / innerHeight);
    }
    function shown() { busy = false; if (hasGL) S.pause(true); setTimeout(warm, 500); el.classList.remove('out'); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); }
    function landed() {
      busy = false; clearTimeout(coming); S.onframe = null; S.pause(false); G.off();
      el.classList.remove('on', 'out'); el.setAttribute('aria-hidden', 'true');
      if (st.mode === 'hero') setMode('field');
      Hint.show(); setTimeout(warm, 1500);
    }
    function start() {
      body.classList.add('cut'); setMode('hero'); void body.offsetWidth; body.classList.remove('cut');      // a hard cut: nothing of the hall may fade out over the first shot
      place(); S.pause(true); G.setGlow(lin(glowOf(cur())));
      G.play({ short: seen(), still: reduce, hero: shown, lost: landed });
      try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* private mode */ }
    }
    function enter() {
      if (st.mode !== 'hero' || busy) return;
      busy = true; el.classList.remove('on'); el.classList.add('out');
      if (reduce) { S.pause(false); $('glass').classList.add('fade'); setTimeout(function () { landed(); $('glass').classList.remove('fade'); }, 420); return; }
      G.setGlow(lin(glowOf(cur())));
      G.enter({ lost: landed, land: landed, reveal: function () { S.onframe = G.hall; S.pause(false); S.intro(true); } });
    }
    function back() {                   // out through the O again; false = let the link do its normal thing
      if (st.mode !== 'field' || busy || !G || G.state() !== 'ready') return false;
      if (reduce) { start(); return true; }
      busy = true; setMode('hero'); place(); G.setGlow(lin(glowOf(cur()))); S.onframe = G.hall;
      if (!G.back({ lost: landed, hero: shown })) { landed(); return false; }
      return true;
    }
    return {
      load: function () { if (G && !albumSlug() && !location.hash) { want = true; G.load($('glass')); } },
      ready: function () { return want && hasGL && st.mode === 'field' && G.state() === 'ready'; },
      wanted: function () { return want && hasGL; },
      none: function () { if (want && st.mode === 'field') Hint.show(); want = false; setTimeout(warm, 2500); },
      start: start, enter: enter, back: back, place: place, point: function (x, y) { G.point(x, y); }
    };
  })();
  // the way into an album: rods of glass (js/passage.js) in front of the crystal hall; the flat lines (Trails) with the older one
  var Pass = window.GlassPassage || null;
  function glassy() { return !!(Pass && Pass.ready() && hasGL && !reduce && S === window.CrystalScene); }
  // the rods' shaders are only needed once somebody opens a file: fetched ready when the hall has come to rest (or at the latest on the click)
  function warm() { if (Pass && Pass.state() === 'idle' && hasGL && !reduce && S === window.CrystalScene) Pass.load($('passage'), $('passLine')); }
  function rest() { if (!hasGL) return; if (S.rest) S.rest(); else S.pause(true); }
  window.ArchiveHall = function () { return hasGL ? S : null; };
  window.ArchiveHero = Hero;            // js/loader3d.js starts it
  Hero.load();

  // the cover, small: the glass passage lets it shine through the wall of code (one character = one point of the picture)
  function smallCover(f, got) {
    var m = coverOf(f), src = m && (m.thumb || (m.type === 'image' && imgSrc(m))); if (!src) return;
    var im = new Image(); im.decoding = 'async'; im.src = src;
    im.onload = function () { var c = document.createElement('canvas'); c.width = 320; c.height = Math.max(2, Math.round(320 * im.naturalHeight / im.naturalWidth)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); got(c); };
  }
  var playing = null, built = null;
  function showAlbumLayer(f) {
    var al = $('album');
    if (built !== f) { buildAlbum(f); built = f; }
    al.classList.add('on'); al.setAttribute('aria-hidden', 'false');
  }
  function enterAlbum() {
    if (st.mode !== 'detail' && st.mode !== 'field') return;
    var f = cur(), al = $('album');
    if (st.mode === 'field') renderDetail();
    setMode('plug'); Hint.done();
    playing = f; built = null;
    al.style.clipPath = 'polygon(0 0,0 0,0 0)';
    var ready = preload(f), glass = false, pic = null;
    warm(); smallCover(f, function (c) { pic = c; });
    history.pushState({ album: f.slug }, '', '/3d/' + encodeURIComponent(f.slug));
    document.title = f.title + ' — ' + (site.title || 'Dewen Tao') + ' 3D';
    var go = function () {
      if (playing !== f) return;
      if (hasGL) S.setLog(logLines(f, 'MOUNTED · STREAMING'));
      if ((glass = glassy())) { Pass.setSpeed(S.info); S.onframe = Pass.hall; S.half = true; }
      (glass ? Pass : Trails).run({
        page: function () { return al; }, onClimb: function () { Boot.stop(); }, onCovered: function () { al.style.clipPath = ''; }, onLost: function () { S.onframe = null; S.half = false; skipPlay(); },
        color: glowOf(f), rect: function () { return hasGL && S.socketRect(); }, ready: ready, label: f.code, picture: pic,
        onWall: function () { Boot.stop(); if (glass) { S.onframe = null; rest(); } showAlbumLayer(f); },      // the glass wall is shut: nobody sees the hall any more
        onRelease: function () { document.body.classList.add('plug-out'); rest(); },
        onReveal: function (ys, w, h) { al.style.clipPath = clipPoly(ys, w, h); },
        onDone: function () { playing = null; al.style.clipPath = ''; setMode('album'); rest(); jumpToFocus(); }
      });
    };
    Boot.start(f);
    var seated = function () { if (playing !== f) return; Boot.mounted(f); setTimeout(go, reduce ? 0 : 1100 * PACE); };   // let the mount lines land
    if (hasGL) { S.setLog(logLines(f, 'MOUNTING')); S.plug(seated); } else setTimeout(seated, reduce ? 0 : 1200 * PACE);
  }
  function jumpToFocus() {
    if (!focusMedia) return;
    var al = $('album'), el = al.querySelector('[data-mid="' + String(focusMedia).replace(/"/g, '') + '"]');
    focusMedia = null;
    if (el) al.scrollTo({ top: el.getBoundingClientRect().top + al.scrollTop - 90, behavior: reduce ? 'auto' : 'smooth' });
  }
  function skipPlay() {
    if (!playing || st.mode !== 'plug') return;
    var f = playing;
    playing = null;
    Trails.stop(); Boot.stop(); if (Pass) { Pass.stop(); if (S) { S.onframe = null; S.half = false; } }
    if (hasGL) { S.skipPlug(); S.setLog(logLines(f, 'MOUNTED')); }
    showAlbumLayer(f);
    var al = $('album'); al.style.clipPath = ''; setMode('album'); rest(); jumpToFocus();
  }
  function showAlbumNow(f) {           // opened by address: no transition
    var al = $('album');
    buildAlbum(f);
    al.style.clipPath = ''; al.classList.remove('leaving');
    al.classList.add('on'); al.setAttribute('aria-hidden', 'false');
    setMode('album'); rest();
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
    if (push) history.pushState(null, '', '/3d');
    else history.replaceState(null, '', '/3d');
    document.title = '3D Archive — Dewen Tao';
    al.classList.add('leaving');
    if (vidObs) vidObs.disconnect();
    [].forEach.call(al.querySelectorAll('video'), function (v) { v.pause(); });
    built = null; startHall();
    // Dec 13 2026: quitting an album lands straight in the hall — the drive is back in its slot, no eject sequence
    if (hasGL) { S.home(); S.pause(false); }
    setMode('field'); renderField(0);
    setTimeout(function () {
      al.classList.remove('on', 'leaving'); al.setAttribute('aria-hidden', 'true'); al.innerHTML = '';
    }, 500);
  }

  /* ---------- index ---------- */
  var ixFilter = 'all';
  function buildChips() {
    var list = [['all', '全部档案', all.length, '']].concat(cols.map(function (c, i) { return [String(i), c.zh, c.files.length, c.nebula || '']; }));
    if (saved.length) list.push(['saved', '已收藏', saved.length, '']);
    $('chips').innerHTML = list.map(function (x) { return '<button type="button" data-f="' + x[0] + '"' + (x[3] ? ' style="--c:' + esc(x[3]) + '"' : '') + '>' + esc(x[1]) + '<i>' + pad(x[2]) + '</i></button>'; }).join('');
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
      var n = count(f);
      return '<li data-id="' + f.code + '" class="' + (saved.indexOf(f.code) >= 0 ? 'saved' : '') + '"><span class="id">' + f.code + '</span>' +
        '<span class="nm"><b>' + esc(f.title) + '</b><small>' + esc(f.zh) + '</small></span>' +
        '<span class="cat">' + esc(cols[f.col].zh) + '</span><span class="acc' + (n ? ' has' : '') + '">' + items(n) + '</span></li>';
    }).join('') : '<li class="empty">没有找到档案 · NO RECORDS</li>';
    $('found').textContent = pad(rows.length) + (rows.length === 1 ? ' RECORD' : ' RECORDS');
  }
  function openIndex(filter) {
    ixFilter = filter || 'all';
    buildChips(); renderIndex();
    body.classList.add('ix'); $('index').classList.add('open'); $('index').setAttribute('aria-hidden', 'false');
    if (matchMedia('(hover: hover)').matches) setTimeout(function () { $('q').focus(); }, 60);        // on a phone the keyboard would cover the list
    if (hasGL && st.mode === 'field') S.pause(true);      // the hall stands still behind it
  }
  function closeIndex() {
    body.classList.remove('ix'); $('index').classList.remove('open'); $('index').setAttribute('aria-hidden', 'true');
    $('q').blur(); if (hasGL && st.mode === 'field') S.pause(false);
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

  /* ---------- the hall's furniture ---------- */
  function furnish() {
    S.setColumns(cols.map(function (c) { return c.files.length; }));
    if (S.setShelf) S.setShelf(all.map(function (f) { var m = coverOf(f); return { col: f.col, file: f.idx, code: f.code, hex: glowOf(f), src: m && (m.thumb || (m.type === 'image' && m.src)) || '' }; }));
  }
  var hallUp = false;
  function startHall() {                // an album's own address shows the album first; the hall is made ready behind it, or the moment it is asked for
    if (hallUp) return; hallUp = true;
    if (!S || /[?&]hall=drives/.test(location.search)) return olderHall();
    hasGL = !!S.init($('gl'), function (ok) { if (ok) ld('gl'); else olderHall(); });
    if (!hasGL) return olderHall();
    S.onlost = olderHall; furnish(); frames();
    if (st.mode === 'album') { S.select(st.col, st.file, true); showOnDrive(cur()); rest(); }
  }
  function script(src) { return new Promise(function (ok, no) { var e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); }); }
  // the hall of Dec 13 (js/scene.js), on a fresh canvas: where the crystal one can't run, is too slow, or lost the graphics. Fetched only then
  function olderHall() {
    hasGL = false;
    (window.ArchiveScene ? Promise.resolve() : script('js/scene.js')).then(function () {
      var a = $('gl'), b = a.cloneNode(false); a.parentNode.replaceChild(b, a); S = window.ArchiveScene; hasGL = !!(S && S.init(b)); touch(b);
    }).catch(function () { hasGL = false; }).then(function () {
      ld('gl'); if (!hasGL) { body.classList.add('no-gl'); ld('cover'); return; }
      furnish(); frames(); S.select(st.col, st.file, true); showOnDrive(cur()); if (st.mode === 'album' || st.mode === 'hero' || indexOpen()) S.pause(true);
    });
  }

  /* ---------- layout → where the scene puts things ---------- */
  function stageX() {   // the drive sits in the middle of grid columns 1–7 (the stage's left side; the info has 8–12), in -1…1
    var m = innerWidth <= 1180 ? 36 : 48, cw = (innerWidth - 2 * m + 24) / 12;
    return (m + 3.5 * cw) / innerWidth * 2 - 1 - 0.1;   // − 0.1: the camera aims at the drive's top corner; its face sits right of it
  }
  // the crystal drive's height (share of the screen) and the nudge to the left that go with it. A drive is about 0.755 × its
  // height wide on screen; on a tall, narrow screen (a tablet held upright) that is more than columns 1–7, so there it
  // shrinks to stand between the page margin and 32 px short of the info. Anywhere wider nothing changes
  function stageFit() {
    var m = innerWidth <= 1180 ? 36 : 48, room = 7 * (innerWidth - 2 * m + 24) / 12 - 32, k = 0.755 * innerHeight, over = 0.58 * k - room;
    return { h: Math.min(0.58, room / k), dx: Math.max(0, Math.min(11, over)) / innerWidth * 2 };
  }
  function frames() {
    if (!hasGL) return;
    var phone = innerWidth <= 760, fit = stageFit();
    if (S.setCalm) {                    // the crystal hall: where the picked drive stands, how tall, and the quiet side behind the info
      S.setFrames(phone ? { field: { x: 0, y: 0.40, h: 0.355 }, detail: { x: 0, y: 0.5, h: 0.24 }, plug: { y: 0.0, h: 0.27 } }
        : { field: { x: stageX() + 0.1 - fit.dx, y: 0.03, h: fit.h }, detail: { x: -0.44, y: -0.03, h: 0.66 }, plug: { y: -0.36, h: 0.4 } });
      if (phone) S.setCalm(2, 1, 0); else S.setCalm(0.48, 0.22, 0.72);
      return;
    }
    S.setFrames(phone
      ? { field: { x: -0.1, y: 0.42 }, detail: { x: 0, y: 0.5, h: 0.24 }, plug: { y: -0.33, h: 0.28 } }
      : { field: { x: stageX(), y: 0.16 }, detail: { x: -0.44, y: -0.03, h: 0.66 }, plug: { y: -0.36, h: 0.4 } });
  }

  /* ---------- input ---------- */
  function wire() {
    $('prevFile').onclick = function () { goFile(st.file - 1); };
    $('nextFile').onclick = function () { goFile(st.file + 1); };
    $('prevCol').onclick = function () { goCol(st.col - 1); };
    $('nextCol').onclick = function () { goCol(st.col + 1); };
    $('access').onclick = enterAlbum;
    $('back').onclick = close;
    $('enter').onclick = enterAlbum;
    $('spin').onclick = function () { if (hasGL) S.spin(); };
    $('openIndex').onclick = function () { openIndex(); };
    $('closeIndex').onclick = closeIndex;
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
    var hero = $('hero'), hx = 0, hy = 0;
    hero.addEventListener('pointerdown', function (e) { hx = e.clientX; hy = e.clientY; });
    hero.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - hx, e.clientY - hy) > 24) Hero.enter(); });    // a swipe is not a click
    hero.addEventListener('click', function () { Hero.enter(); });
    addEventListener('pointermove', function (e) { if (st.mode === 'hero' && e.pointerType === 'mouse') Hero.point(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
    document.querySelector('.brand a').addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      if (Hero.back()) e.preventDefault();
    });
    addEventListener('popstate', function () {
      var slug = albumSlug();
      if (slug && st.mode !== 'album') {
        var at = find(function (f) { return f.slug === slug; });
        if (at) { st.col = at[0]; st.file = at[1]; if (hasGL) S.select(st.col, st.file, true); showOnDrive(cur()); showAlbumNow(cur()); }
      } else if (slug && st.mode === 'album' && slug !== cur().slug) {
        var at2 = find(function (f) { return f.slug === slug; });
        if (at2) { st.col = at2[0]; st.file = at2[1]; showAlbumNow(cur()); }
      } else if (!slug && st.mode === 'plug' && playing) { skipPlay(); leaveAlbum(false); }   // back during the hand-off
      else if (!slug && st.mode === 'album') leaveAlbum(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (indexOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); closeIndex(); }
        if (e.key === 'Enter') { var li = $('rows').querySelector('li[data-id]'); if (li) goFromIndex(li.dataset.id); }
        return;
      }
      if (st.mode === 'hero') {
        if (e.key === 'Enter' && e.target.closest && e.target.closest('a')) return;      // the footer's link
        if (['Enter', ' ', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageDown'].indexOf(e.key) >= 0) { e.preventDefault(); Hero.enter(); }
        return;
      }
      if (e.key === '/') { e.preventDefault(); openIndex(); return; }
      if (st.mode === 'album') { if (e.key === 'Escape') { e.preventDefault(); leaveAlbum(true); } return; }
      if (st.mode === 'plug') { skipPlay(); return; }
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
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enterAlbum(); }
    });

    // wheel: one drive per step (Dec 13 2026, owner: 1:1 was too fast to be precise). A mouse-wheel notch = one drive;
    // a trackpad needs WHEEL_STEP px of travel per drive and at most one drive per WHEEL_GAP ms, so the swipe's own
    // momentum can't run through the rack.
    var WHEEL_STEP = 150, WHEEL_GAP = 230, acc = 0, lastWheel = 0, lastStep = 0, spent = false;
    addEventListener('wheel', function (e) {
      if (st.mode === 'plug') { skipPlay(); return; }
      if (st.mode === 'hero') { e.preventDefault(); spent = true; lastWheel = performance.now(); if (Math.abs(e.deltaY) > 3) Hero.enter(); return; }
      if (indexOpen() || st.mode !== 'field') return;
      e.preventDefault();
      var now = performance.now(), dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
      if (spent) { if (now - lastWheel < 200) { lastWheel = now; return; } spent = false; }      // the swipe that opened the hall must not flip drives as well
      if (now - lastWheel > 200) acc = 0;           // a new gesture
      lastWheel = now;
      var notch = e.deltaMode === 1 || (Math.abs(dy) >= 100 && Number.isInteger(dy));   // a mouse wheel's click-step
      acc += dy;
      if (now - lastStep < (notch ? 90 : WHEEL_GAP)) return;
      if (notch || Math.abs(acc) >= WHEEL_STEP) {
        var d = acc > 0 ? 1 : -1; acc = 0; lastStep = now;
        goFile(st.file + d, true);
      }
    }, { passive: false });
    addEventListener('pointerdown', function () { if (st.mode === 'plug') skipPlay(); });

    touch($('gl'));
    addEventListener('resize', function () { frames(); if (st.mode === 'hero') Hero.place(); if (st.mode === 'album') { clearTimeout(wallT); wallT = setTimeout(function () { var w = document.querySelector('.al-wall'); if (w) wall(w, tone(cur()), +cur().no); }, 200); } });
  }
  var wallT = 0;
  // pointer: drag the open drive to look at it; swipe the field on touch screens
  function touch(cvs) {
    var down = null;
    cvs.addEventListener('pointerdown', function (e) {
      down = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
      if (st.mode === 'detail') { body.classList.add('dragging'); cvs.setPointerCapture(e.pointerId); }
    });
    var hoverAt = 0;
    cvs.addEventListener('pointermove', function (e) {
      if (!down && st.mode === 'field' && hasGL && e.pointerType === 'mouse') {   // a hand over the drives (cheap: ≤ 16 boxes)
        var nowM = performance.now();
        if (nowM - hoverAt > 50) { hoverAt = nowM; cvs.style.cursor = S.pick(e.clientX, e.clientY) ? 'pointer' : ''; }
      }
      if (!down) return;
      if (st.mode === 'detail' && hasGL) S.drag(e.clientX - down.x, e.clientY - down.y);
      down.x = e.clientX; down.y = e.clientY;
    });
    function up(e) {
      if (!down) return;
      body.classList.remove('dragging');
      if (st.mode === 'detail') { if (hasGL) S.release(); down = null; return; }
      var dx = e.clientX - down.sx, dy = e.clientY - down.sy;
      // Dec 13 2026: click / tap a drive — the picked-out one opens, another one gets picked out
      if (st.mode === 'field' && hasGL && Math.max(Math.abs(dx), Math.abs(dy)) < 8 && performance.now() - down.t < 600) {
        var hit = S.pick(e.clientX, e.clientY);
        if (hit) {
          if (hit.col === st.col && hit.file === st.file) enterAlbum();
          else if (cols[hit.col] && cols[hit.col].files[hit.file]) { var dir = hit.col === st.col ? (hit.file > st.file ? 1 : -1) : 0; st.col = hit.col; st.file = hit.file; renderField(dir); Hint.done(); }
          down = null; return;
        }
      }
      if (st.mode === 'field' && e.pointerType !== 'mouse' && Math.max(Math.abs(dx), Math.abs(dy)) > 36) {
        if (Math.abs(dy) > Math.abs(dx)) goFile(st.file + (dy < 0 ? 1 : -1), true);
        else goCol(st.col + (dx < 0 ? 1 : -1));
      }
      down = null;
    }
    cvs.addEventListener('pointerup', up);
    cvs.addEventListener('pointercancel', up);
  }

  function tick() {
    var d = new Date();
    $('clock').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  /* ---------- start ---------- */
  fetch('/3d/data/works.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
    var n = 0;
    ld('works');
    site = data.site || {};
    var br = document.querySelector('.brand a');
    [br].concat([].slice.call(document.querySelectorAll('.ld3 .brand, .index .brand'))).forEach(function (e) {
      if (site.title) e.querySelector('b').textContent = site.title;
      if (site.subtitle) e.querySelector('span').textContent = site.subtitle;
    });
    // a column with published: false is idle (Dec 13 2026: only Environments + Game Design are shown for now)
    cols = (data.columns || []).filter(function (c) { return c.published !== false; }).map(function (c) {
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
    buildChips(); wire();
    var slug = albumSlug(), at = slug && find(function (f) { return f.slug === slug; });
    if (at) { st.col = at[0]; st.file = at[1]; } else startHall();
    renderField(0); renderSave();
    tick(); setInterval(tick, 1000);
    if (!slug && !Hero.wanted()) Hint.show();      // with the glass hero: once it has let the visitor in
    if (at) {
      showAlbumNow(cur());
      var first = document.querySelector('.al-cover img'), seen = function () { ld('cover'); }; setTimeout(seen, first ? 1500 : 0); if (first) { if (first.complete) seen(); else first.onload = first.onerror = seen; }
      setTimeout(startHall, 3000); return;
    }
    if (slug) history.replaceState(null, '', '/3d');
    // a reload (or a /3d#X-0nn link) always lands in the hall: the named drive is only picked out in the rack, not opened
    var h = decodeURIComponent(location.hash.slice(1)), hat = h && find(function (f) { return f.code === h || f.slug === h; });
    if (hat) { st.col = hat[0]; st.file = hat[1]; renderField(0); }
    if (location.hash) history.replaceState(null, '', '/3d');
  }).catch(function (err) { console.error('works.json', err); });
})();
