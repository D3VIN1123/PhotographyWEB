/* dewentao.com/3d — the archive interface: choosing files, opening one, the index, saved files.
   Content: data/works.json (5 columns × 8 files). The 3D field is js/scene.js (window.ArchiveScene). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var body = document.body, S = window.ArchiveScene, hasGL = false;
  var cols = [], all = [];
  var st = { col: 0, file: 0, mode: 'field', tab: 0 };
  var saved = loadSaved();

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }
  function fileOf(c, f) { return cols[c].files[f]; }
  function cur() { return fileOf(st.col, st.file); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function loadSaved() { try { return JSON.parse(localStorage.getItem('arch-saved') || '[]'); } catch (e) { return []; } }
  function storeSaved() { try { localStorage.setItem('arch-saved', JSON.stringify(saved)); } catch (e) { /* private mode */ } }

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

  /* ---------- field ---------- */
  var lastIdx = 0;
  function renderField(dir) {
    var c = cols[st.col], f = cur();
    $('crumbCol').textContent = c.zh;
    scramble($('fileNo'), f.id);
    $('fileZh').textContent = f.zh;
    var b = $('fileIdx');
    b.textContent = pad(st.file + 1);
    b.classList.remove('in-up', 'in-down'); void b.offsetWidth;
    if (dir) b.classList.add(dir > 0 ? 'in-up' : 'in-down');
    $('fileTotal').textContent = pad(c.files.length);
    $('colIdx').textContent = pad(st.col + 1);
    $('colTotal').textContent = pad(cols.length);
    $('colName').textContent = c.zh;
    var t = $('ticks').children;
    for (var i = 0; i < t.length; i++) t[i].classList.toggle('on', i === st.file);
    if (hasGL) {
      S.select(st.col, st.file);
      S.setLabel(['DEWEN TAO', 'NO.' + f.no, f.id + '  ·  ' + c.en]);
    }
  }
  function buildTicks() {
    var t = $('ticks'); t.innerHTML = '';
    for (var i = 0; i < 8; i++) {
      var e = document.createElement('i'); e.dataset.i = i;
      e.addEventListener('click', function () { goFile(+this.dataset.i); });
      t.appendChild(e);
    }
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
    var on = saved.indexOf(cur().id) >= 0;
    $('save').classList.toggle('on', on);
    $('saveLabel').textContent = on ? '− REMOVE FROM SAVED' : '+ SAVE ARCHIVE';
    $('saveZh').textContent = on ? '已收藏' : '收藏档案';
    $('savedN').textContent = saved.length ? pad(saved.length) : '';
  }
  function renderDetail() {
    var f = cur(), c = cols[st.col];
    $('dNo').textContent = 'NO.' + f.no;
    $('dFile').textContent = 'FILE ' + f.id;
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
  function open() {
    if (st.mode === 'detail') return;
    st.mode = 'detail';
    renderDetail();
    body.classList.remove('mode-field'); body.classList.add('mode-detail');
    document.querySelector('.detail').setAttribute('aria-hidden', 'false');
    if (hasGL) S.open();
    if (location.hash !== '#' + cur().id) history.replaceState(null, '', '#' + cur().id);
  }
  function close() {
    if (st.mode !== 'detail') return;
    st.mode = 'field';
    body.classList.remove('mode-detail'); body.classList.add('mode-field');
    document.querySelector('.detail').setAttribute('aria-hidden', 'true');
    if (hasGL) S.close();
    history.replaceState(null, '', location.pathname);
    renderField(0);
  }
  function openId(id) {
    for (var c = 0; c < cols.length; c++) for (var f = 0; f < cols[c].files.length; f++) {
      if (cols[c].files[f].id === id) {
        var wasDetail = st.mode === 'detail';
        if (wasDetail) {      // turn back, put it away, then take the other one out
          close();
          setTimeout(function () { st.col = c; st.file = f; renderField(0); setTimeout(open, hasGL ? 1450 : 0); }, 0);
          return true;
        }
        st.col = c; st.file = f; renderField(0);
        setTimeout(open, hasGL ? 450 : 0);
        return true;
      }
    }
    return false;
  }

  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 1800);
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
      if (ixFilter === 'saved' && saved.indexOf(f.id) < 0) return false;
      if (ixFilter !== 'all' && ixFilter !== 'saved' && String(f.col) !== ixFilter) return false;
      if (!q) return true;
      return (f.id + ' ' + f.no + ' ' + f.title + ' ' + f.zh + ' ' + cols[f.col].zh + ' ' + cols[f.col].en).toLowerCase().indexOf(q) >= 0;
    });
    $('rows').innerHTML = rows.length ? rows.map(function (f) {
      return '<li data-id="' + f.id + '" class="' + (saved.indexOf(f.id) >= 0 ? 'saved' : '') + '"><span><span class="id">' + f.id + '</span>' +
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

  /* ---------- layout → where the scene puts things ---------- */
  function frames() {
    if (!hasGL) return;
    var phone = innerWidth <= 760;
    S.setFrames(phone
      ? { field: { x: -0.1, y: 0.34 }, detail: { x: 0, y: 0.5, h: 0.22 } }
      : { field: { x: -0.5, y: 0.2 }, detail: { x: -0.44, y: -0.03, h: 0.6 } });
  }

  /* ---------- input ---------- */
  function wire() {
    $('prevFile').onclick = function () { goFile(st.file - 1); };
    $('nextFile').onclick = function () { goFile(st.file + 1); };
    $('prevCol').onclick = function () { goCol(st.col - 1); };
    $('nextCol').onclick = function () { goCol(st.col + 1); };
    $('access').onclick = open;
    $('back').onclick = close;
    $('spin').onclick = function () { if (hasGL) S.spin(); };
    $('openIndex').onclick = function () { openIndex(); };
    $('openSaved').onclick = function () { openIndex('saved'); };
    $('closeIndex').onclick = closeIndex;
    $('index').addEventListener('click', function (e) { if (e.target === this) closeIndex(); });
    $('q').addEventListener('input', renderIndex);
    $('qClear').onclick = function () { $('q').value = ''; renderIndex(); $('q').focus(); };
    $('rows').addEventListener('click', function (e) {
      var li = e.target.closest('li[data-id]'); if (!li) return;
      closeIndex(); openId(li.dataset.id);
    });
    [].forEach.call(document.querySelectorAll('.tabs button'), function (b) {
      b.addEventListener('click', function () { setTab(+b.dataset.tab, true); });
    });
    $('save').onclick = function () {
      var id = cur().id, k = saved.indexOf(id);
      if (k >= 0) { saved.splice(k, 1); toast('已移出收藏'); } else { saved.push(id); toast('档案已加入收藏'); }
      storeSaved(); renderSave();
    };
    $('export').onclick = function () {
      var url = location.origin + '/3d#' + cur().id;
      var done = function () { toast('链接已复制 · LINK COPIED'); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { toast(url); });
      else toast(url);
    };

    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (indexOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); closeIndex(); }
        if (e.key === 'Enter') { var li = $('rows').querySelector('li[data-id]'); if (li) { closeIndex(); openId(li.dataset.id); } }
        return;
      }
      if (e.key === '/') { e.preventDefault(); openIndex(); return; }
      if (st.mode === 'detail') {
        if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); close(); }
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

    // pointer: drag the open file to look at it; swipe the field on touch screens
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
      if (e.pointerType !== 'mouse' && Math.max(Math.abs(dx), Math.abs(dy)) > 36) {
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
  fetch('data/works.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
    var n = 0;
    cols = data.columns;
    cols.forEach(function (c, ci) {
      c.files.forEach(function (f, fi) {
        n++; f.no = pad(n, 3); f.id = 'X-' + f.no; f.col = ci; f.idx = fi; all.push(f);
      });
    });
    hasGL = !!(S && S.init($('gl')));
    if (!hasGL) body.classList.add('no-gl');
    frames();
    buildTicks(); buildChips(); wire();
    renderField(0); renderSave();
    tick(); setInterval(tick, 1000);
    var h = decodeURIComponent(location.hash.slice(1));
    if (h) setTimeout(function () { openId(h); }, 700);
  }).catch(function (err) { console.error('works.json', err); });
})();
