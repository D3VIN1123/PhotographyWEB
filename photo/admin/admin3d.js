/* ============================================================
   Backstage — 3D section editor (/admin#3d). Edits public/3d/data/works.json through server.py (?section=3d).
   Columns = the rows of the archive; files = albums (one hard drive each). Each album has fields shown on the drive's
   sheet, a cover (shown on the drive's colour screen) and media (images / videos / YouTube / text) for its album page.
   Same habits as the photography editor: one in-memory doc, data-bind inputs, autosave, If-Match revisions.
   ============================================================ */
(() => {
  'use strict';
  const SEC = '3d';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(16).slice(2, 12).padEnd(10, '0');
  const url = src => !src ? '' : /^https?:/i.test(src) ? src : '/3d/' + String(src).replace(/^\//, '');
  const MAX_EDGE = 5120, THUMB_EDGE = 640, MID_EDGE = 2560, MAX_VIDEO_MB = 95;
  const LAYOUTS = [['auto', '自动 Auto'], ['fit', '居中 Framed'], ['full', '满屏 Full width'], ['pair', '与下一张并排 Pair']];
  const STATUS = ['完成 · Final', '进行中 · WIP', '待上传 · 占位', '概念 · Concept'];

  let root, doc = null, rev = '', sel = 'site', saveTimer = 0, saving = false, queued = false, stale = false, busy = false;
  const toastEl = document.getElementById('toast');
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('show'), 2600); }

  async function api(method, path, body, raw) {
    const opt = { method, headers: {}, credentials: 'same-origin' };
    if (raw) opt.body = body;
    else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    if (path.startsWith('/api/content') && method === 'PUT') opt.headers['If-Match'] = rev;
    const res = await fetch(path + (path.includes('?') ? '&' : '?') + 'section=' + SEC, opt);
    let data = {};
    try { data = await res.json(); } catch (e) { /* */ }
    if (res.status === 401) {          // the login form lives in the photography tab; come back here after it
      doc = null; root.innerHTML = '';
      window.BackstageAfterLogin = SEC; if (window.Backstage) window.Backstage.show('photo');
      throw new Error('login');
    }
    if (!res.ok) { const err = new Error(data.error || ('Request failed (' + res.status + ')')); err.conflict = res.status === 409; throw err; }
    if (path.startsWith('/api/content') && res.headers.get('X-Content-Rev')) rev = res.headers.get('X-Content-Rev');
    return data;
  }

  // ---------- saving ----------
  function setStatus(kind, label) { const el = root.querySelector('#status3d'); if (el) { el.className = 'status ' + kind; el.textContent = label; } }
  function dirty() { setStatus('dirty', '未保存 Unsaved…'); clearTimeout(saveTimer); saveTimer = setTimeout(save, 700); }
  const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  function fixSlugs() {
    const seen = new Set();
    doc.columns.forEach(c => c.files.forEach((f, i) => {
      let s = slugify(f.slug) || slugify(f.title) || (c.key || 'file') + '-' + (i + 1), base = s, n = 2;
      if (['css', 'js', 'data', 'uploads'].includes(s)) s = base = s + '-work';
      while (seen.has(s)) s = base + '-' + n++;
      seen.add(s); f.slug = s;
    }));
  }
  async function save() {
    if (stale) { setStatus('error', '请刷新页面 Reload this page'); return; }
    if (saving) { queued = true; return; }
    saving = true; fixSlugs();
    try { await api('PUT', '/api/content', doc); setStatus('', '已保存 Saved'); }
    catch (e) {
      setStatus('error', '保存失败 ' + e.message);
      if (e.conflict) {
        stale = true; queued = false;
        if (confirm('3D 内容在别处被修改过，刚才的修改没有保存。点「确定」重新载入。\nThe 3D content changed elsewhere; press OK to reload it.')) load();
      }
    }
    saving = false;
    if (queued) { queued = false; save(); }
  }

  // ---------- model helpers ----------
  const allFiles = () => doc.columns.flatMap(c => c.files.map(f => ({ c, f })));
  const findFile = id => allFiles().find(x => x.f.id === id);
  const findCol = id => doc.columns.find(c => c.id === id);
  const live = (c, f) => c.published !== false && f.published !== false;   // a file shows only if its column is not idle
  const number = id => { let n = 0; for (const c of doc.columns) for (const f of c.files) { if (live(c, f)) n++; if (f.id === id) return live(c, f) ? 'X-' + String(n).padStart(3, '0') : '—'; } return ''; };
  const visual = m => m && (m.type === 'image' || m.type === 'video');
  const coverOf = f => f.media.find(m => m.id === f.cover && visual(m)) || f.media.find(visual);
  function setPath(path, value) {
    const keys = path.split('.'); let o = doc;
    const target = keys[0] === 'file' ? findFile(sel).f : keys[0] === 'col' ? findCol(sel) : null;
    if (target) { o = target; keys.shift(); }
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }

  async function load() {
    stale = false;
    try { doc = await api('GET', '/api/content'); } catch (e) { return; }
    doc.site = doc.site || {}; doc.columns = doc.columns || [];
    doc.columns.forEach(c => { c.id = c.id || uid(); c.files = c.files || []; c.files.forEach(f => { f.id = f.id || uid(); f.media = f.media || []; f.notes = f.notes || []; f.log = f.log || []; }); });
    if (sel !== 'site' && !findFile(sel) && !findCol(sel)) sel = 'site';
    render();
  }

  // ---------- render ----------
  function render() {
    if (!doc) return;
    const y = window.scrollY;
    const f = findFile(sel), c = findCol(sel);
    root.innerHTML = `<div class="shell">${sideHTML()}<main class="main">${f ? fileHTML(f.c, f.f) : c ? colHTML(c) : siteHTML()}</main></div>`;
    window.scrollTo(0, y);
  }
  const top = (title, sub) => `<div class="top"><h1>${title}<small>${sub}</small></h1><span class="status" id="status3d">已保存 Saved</span></div>`;
  const field = (label, bind, value, o = {}) => `<label class="field ${o.full ? 'full' : ''}"><span>${label}</span>${
    o.area ? `<textarea data-bind3="${bind}" ${o.lines ? 'data-lines' : ''} placeholder="${esc(o.ph || '')}" rows="${o.rows || 3}">${esc(value || '')}</textarea>`
           : `<input type="text" data-bind3="${bind}" value="${esc(value || '')}" placeholder="${esc(o.ph || '')}">`}</label>`;

  function sideHTML() {
    return `<aside class="side">
      <div class="logo">${esc(doc.site.title || 'DEWEN TAO')}<small>3D 档案 Archive · ${allFiles().length} 个硬盘</small></div>
      <button class="item ${sel === 'site' ? 'on' : ''}" data-act3="go" data-id="site"><span class="ico">⚙</span><span class="name">3D 页面设置 Settings</span></button>
      ${doc.columns.map((c, ci) => `
        <div class="label col3"><button class="${sel === c.id ? 'on' : ''}" data-act3="go" data-id="${c.id}"><i style="background:${esc(c.nebula || '#888')}"></i>${pad(ci + 1)} ${esc(c.zh || c.en || '列')}${c.published === false ? ' · 闲置 idle' : ''}</button>
          <span>${c.files.length}</span></div>
        ${c.files.map((f, fi) => {
          const cv = coverOf(f);
          return `<button class="item ${sel === f.id ? 'on' : ''} ${f.published === false ? 'off' : ''}" data-act3="go" data-id="${f.id}">
            <span class="ico" style="${cv && cv.thumb ? `background-image:url('${esc(url(cv.thumb))}')` : ''}">${cv && cv.thumb ? '' : '▭'}</span>
            <span class="name">${esc(f.title || f.zh || 'Untitled')}</span><span class="tag">${number(f.id)}</span></button>`;
        }).join('')}
        <button class="item add" data-act3="add-file" data-col="${c.id}"><span class="ico">＋</span><span class="name">新硬盘 Add album</span></button>`).join('')}
      <button class="item add" data-act3="add-col"><span class="ico">＋</span><span class="name">新的一列 Add column</span></button>
      <div class="grow"></div>
      <a class="item" href="/3d" target="_blank"><span class="ico">↗</span><span class="name">查看 3D 页面 View /3d</span></a>
    </aside>`;
  }
  const pad = n => String(n).padStart(2, '0');

  function siteHTML() {
    const s = doc.site;
    return `${top('3D 页面设置 Settings', 'dewentao.com/3d 的标题文字。列与硬盘（相册）在左侧管理。')}
    <div class="cardbox"><div class="grid2">
      ${field('名字 Title', 'site.title', s.title, { ph: 'DEWEN TAO' })}
      ${field('副标题 Subtitle', 'site.subtitle', s.subtitle, { ph: 'THREE-DIMENSIONAL WORKS' })}
    </div></div>
    <div class="cardbox"><h2>怎么用 How it works</h2><p class="hint" style="margin:0">
      每一列 = 档案里的一排硬盘；每个硬盘 = 一个相册（网址 /3d/相册slug）。相册的封面显示在硬盘的彩色屏幕上，
      「星云颜色」是选中时硬盘下方发出的光。<br>Each column is one row of drives in the archive; each drive is an album at /3d/&lt;slug&gt;.
      The cover plays on the drive's colour screen; the nebula colour is the light under the selected drive.</p></div>`;
  }

  function colHTML(c) {
    const i = doc.columns.indexOf(c);
    return `${top(`第 ${pad(i + 1)} 列 Column`, '一列 = 档案里的一排硬盘。名字显示在页面下方的列切换器和索引里。')}
    <div class="cardbox">
      <label class="switch"><input type="checkbox" data-bind3="col.published" ${c.published !== false ? 'checked' : ''}> 显示这一列 Show this column <em>（关 = 闲置：整列和它的硬盘都不出现在页面上，内容保留）</em></label>
      <div class="grid2">
      ${field('中文名 Chinese name', 'col.zh', c.zh, { ph: '角色档案' })}
      ${field('英文名 English name', 'col.en', c.en, { ph: 'CHARACTERS' })}
      ${field('代号 Key <em>（英文小写，用于新相册网址）</em>', 'col.key', c.key, { ph: 'characters' })}
      <label class="field"><span>星云颜色 Nebula colour <em>（这一列的硬盘下方的光）</em></span>
        <div class="colorrow"><input type="color" data-bind3="col.nebula" value="${esc(c.nebula || '#5577ee')}"><span class="hint" style="margin:0">${esc(c.nebula || '')}</span></div></label>
    </div></div>
    <div class="rowend"><div>
      <button class="btn" data-act3="col-move" data-d="-1" ${i ? '' : 'disabled'}>↑ 上移 Up</button>
      <button class="btn" data-act3="col-move" data-d="1" ${i < doc.columns.length - 1 ? '' : 'disabled'}>↓ 下移 Down</button></div>
      <button class="btn danger" data-act3="col-delete">删除这一列 Delete column</button></div>`;
  }

  function fileHTML(c, f) {
    const fi = c.files.indexOf(f), lines = a => (a || []).join('\n');
    return `${top(esc(f.title || 'Untitled'), `${number(f.id)} · ${esc(c.zh)} · 网址 /3d/${esc(f.slug || '')}`)}
    <div class="cardbox">
      <div class="rowend" style="margin:0 0 18px">
        <label class="switch"><input type="checkbox" data-bind3="file.published" ${f.published !== false ? 'checked' : ''}> 已发布 Published</label>
        <div>
          <button class="btn small" data-act3="file-move" data-d="-1" ${fi ? '' : 'disabled'}>↑</button>
          <button class="btn small" data-act3="file-move" data-d="1" ${fi < c.files.length - 1 ? '' : 'disabled'}>↓</button>
          <select data-bind3="file._col" data-rerender style="width:auto;height:30px;padding:0 10px;border-radius:999px">${doc.columns.map(x => `<option value="${x.id}" ${x === c ? 'selected' : ''}>移到 ${esc(x.zh)}</option>`).join('')}</select>
        </div></div>
      <div class="grid2">
        ${field('英文标题 Title', 'file.title', f.title, { ph: 'CHARACTER STUDY 01' })}
        ${field('中文标题 Chinese title', 'file.zh', f.zh, { ph: '角色习作 01' })}
        ${field('网址 Slug <em>（/3d/…，留空 = 自动）</em>', 'file.slug', f.slug)}
        ${field('标签 Tag', 'file.tag', f.tag, { ph: '角色作品' })}
        ${field('系列 Series', 'file.series', f.series)}
        ${field('工具 Tools', 'file.tools', f.tools, { ph: 'Blender · Substance · UE5' })}
        ${field('年份 Year', 'file.year', f.year, { ph: '2026' })}
        <label class="field"><span>状态 Status</span><input type="text" list="st3" data-bind3="file.status" value="${esc(f.status || '')}">
          <datalist id="st3">${STATUS.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
        <label class="field"><span>星云颜色 Nebula <em>（留空 = 用列的颜色）</em></span><div class="colorrow">
          <input type="color" data-bind3="file.nebula" value="${esc(f.nebula || c.nebula || '#5577ee')}">
          ${f.nebula ? '<button class="btn small" data-act3="nebula-reset">用列的颜色 Use column colour</button>' : '<span class="hint" style="margin:0">用列的颜色</span>'}</div></label>
        ${field('摘要 Abstract <em>（硬盘详情页「概述」+ 相册页）</em>', 'file.abstract', f.abstract, { full: true, area: true, rows: 3 })}
        ${field('制作记录 Process notes <em>（一行一条）</em>', 'file.notes', lines(f.notes), { area: true, rows: 4, lines: true })}
        ${field('版本日志 Version log <em>（一行一条）</em>', 'file.log', lines(f.log), { area: true, rows: 4, lines: true })}
      </div>
    </div>
    <div class="cardbox">
      <h2>相册内容 Album media</h2>
      <p class="hint">封面会显示在硬盘的彩色屏幕上（图片或视频）。顺序 = 相册页的顺序。The cover plays on the drive's colour screen.</p>
      <div class="drop" id="drop3" data-act3="pick"><strong>＋ 添加图片 Add images</strong>拖拽到这里，或点击选择（JPG / PNG / WebP，可多选）</div>
      <div class="adders">
        <button class="btn" data-act3="add-video"><b>＋ 视频文件</b> Video<small>MP4 / MOV / WebM，最大 ${MAX_VIDEO_MB} MB；可做封面</small></button>
        <button class="btn" data-act3="add-youtube"><b>＋ YouTube</b> link<small>粘贴链接，点击播放</small></button>
        <button class="btn" data-act3="add-text"><b>＋ 文字</b> Text<small>小标题 + 段落，放在作品之间</small></button>
      </div>
      <div class="photos">${f.media.length ? f.media.map((m, k) => mediaCard(f, m, k)).join('') : '<div class="empty">还没有内容 No media yet</div>'}</div>
    </div>
    <div class="rowend"><span class="hint">相册页：/3d/${esc(f.slug || '')}</span><button class="btn danger" data-act3="file-delete">删除这个硬盘 Delete album</button></div>`;
  }
  function mediaCard(f, m, k) {
    const isCover = coverOf(f) === m, n = f.media.length;
    const moves = `<button class="btn small" data-act3="m-move" data-k="${k}" data-d="-1" ${k ? '' : 'disabled'}>↑</button>
      <button class="btn small" data-act3="m-move" data-k="${k}" data-d="1" ${k < n - 1 ? '' : 'disabled'}>↓</button>`;
    if (m.type === 'text') {
      return `<div class="photo text"><div class="body">
        <span class="mini">文字 Text</span>
        <input type="text" data-bind3="media.${k}.kicker" value="${esc(m.kicker || '')}" placeholder="小字 Kicker (optional)">
        <input type="text" data-bind3="media.${k}.title" value="${esc(m.title || '')}" placeholder="标题 Title">
        <textarea data-bind3="media.${k}.caption" rows="4" placeholder="正文 Text">${esc(m.caption || '')}</textarea>
        <div class="acts">${moves}<span style="flex:1"></span><button class="btn small danger" data-act3="m-delete" data-k="${k}">✕</button></div></div></div>`;
    }
    const kind = m.type === 'video' ? '视频 Video' : m.type === 'youtube' ? 'YouTube' : '';
    const ratio = (m.w || 16) + ' / ' + (m.h || 9);
    return `<div class="photo ${m.type}">
      <div class="thumb" style="aspect-ratio:${ratio}">${m.thumb ? `<img src="${esc(url(m.thumb))}" alt="">` : ''}
        ${kind ? `<span class="badge kind">${kind}</span>` : ''}${m.type !== 'image' ? '<span class="play">▶</span>' : ''}
        <span class="badge">${String(k + 1).padStart(2, '0')}</span>${isCover ? '<span class="badge cover">封面 Cover</span>' : ''}</div>
      <div class="body">
        <textarea data-bind3="media.${k}.caption" rows="2" placeholder="说明 Caption（中文 / English，可两行）">${esc(m.caption || '')}</textarea>
        <div class="acts"><select data-bind3="media.${k}.layout">${LAYOUTS.map(([v, l]) => `<option value="${v}" ${(m.layout || 'auto') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="acts">${moves}<span style="flex:1"></span>
          ${isCover || !visual(m) ? '' : `<button class="btn small" data-act3="m-cover" data-k="${k}">设为封面</button>`}
          <button class="btn small danger" data-act3="m-delete" data-k="${k}">✕</button></div>
      </div></div>`;
  }

  // ---------- uploads (resized in the browser like the photo backstage) ----------
  function draw(bmp, w, h, q) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(bmp, 0, 0, w, h);
    return new Promise(r => c.toBlob(r, 'image/jpeg', q));
  }
  async function processImage(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { throw new Error(`无法读取 ${file.name}（请用 JPG / PNG / WebP）`); }
    const w = bmp.width, h = bmp.height, long = Math.max(w, h);
    let blob = file, ext = file.type.includes('webp') ? 'webp' : 'jpg', W = w, H = h;
    if (!(/jpe?g|webp/.test(file.type) && long <= MAX_EDGE && file.size < 6e6)) {
      const s = Math.min(1, MAX_EDGE / long); W = Math.round(w * s); H = Math.round(h * s);
      blob = await draw(bmp, W, H, 0.9); ext = 'jpg';
    }
    const ts = Math.min(1, THUMB_EDGE / long);
    const thumb = await draw(bmp, Math.round(w * ts), Math.round(h * ts), 0.8);
    const r = await api('POST', '/api/upload?ext=' + ext, blob, true);
    const t = await api('POST', `/api/upload?ext=jpg&thumb=1&id=${r.id}`, thumb, true);
    let mid = r.mid || '';
    const ms = MID_EDGE / long;
    if (!mid && ms < 0.9) mid = (await api('POST', `/api/upload?ext=jpg&size=m&id=${r.id}`, await draw(bmp, Math.round(w * ms), Math.round(h * ms), 0.84), true)).src;
    bmp.close && bmp.close();
    return { id: r.id, type: 'image', src: r.src, mid, thumb: t.src, w: W, h: H, caption: '', layout: 'auto' };
  }
  function uploadRaw(path, blob, onProgress) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); x.open('POST', path + '&section=' + SEC); x.withCredentials = true;
      x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
      x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (e) { /* */ } x.status >= 400 ? reject(new Error(d.error || 'Upload failed')) : resolve(d); };
      x.onerror = () => reject(new Error('网络错误 Upload failed'));
      x.send(blob);
    });
  }
  async function processVideo(file, onProgress) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['mp4', 'm4v', 'mov', 'webm'].includes(ext)) throw new Error(`${file.name}：请用 MP4 / MOV / WebM`);
    if (file.size / 1048576 > MAX_VIDEO_MB) throw new Error(`${file.name} 超过 ${MAX_VIDEO_MB} MB，请先压缩。`);
    let poster = null, w = 16, h = 9;
    const v = document.createElement('video'), src = URL.createObjectURL(file);
    try {
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = src;
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(() => no(new Error('timeout')), 20000); });
      w = v.videoWidth || 16; h = v.videoHeight || 9;
      v.currentTime = Math.min(1, (v.duration || 4) / 4);
      await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 4000); });
      const s = Math.min(1, 1280 / Math.max(w, h)); poster = await draw(v, Math.round(w * s), Math.round(h * s), 0.82);
    } catch (e) { /* no poster */ }
    URL.revokeObjectURL(src);
    const r = await uploadRaw('/api/upload?ext=' + (ext === 'm4v' ? 'mp4' : ext), file, onProgress);
    let thumb = '';
    if (poster) thumb = (await api('POST', `/api/upload?ext=jpg&thumb=1&id=${r.id}`, poster, true)).src;
    return { id: r.id, type: 'video', src: r.src, thumb, w, h, caption: '', layout: 'auto' };
  }
  function filesOf(m) { return [m.src, m.mid, m.thumb].filter(s => s && /^uploads\//.test(s)); }
  async function addImages(fileList) {
    const f = findFile(sel).f, list = [...fileList].filter(x => /^image\//.test(x.type));
    if (!list.length) return;
    busy = true; const drop = root.querySelector('#drop3');
    for (let i = 0; i < list.length; i++) {
      if (drop) drop.innerHTML = `<strong>上传中 Uploading ${i + 1} / ${list.length}…</strong>${esc(list[i].name)}`;
      try { f.media.push(await processImage(list[i])); if (!f.cover) f.cover = f.media.find(visual).id; }
      catch (e) { toast(e.message); }
    }
    busy = false; render(); dirty();
  }
  function pick(accept, multiple) {
    return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => ok(i.files); i.click(); });
  }

  // ---------- events ----------
  function wire() {
    root.addEventListener('input', e => {
      const b = e.target.dataset.bind3; if (!b || !doc) return;
      let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (e.target.hasAttribute('data-lines')) v = v.split('\n').map(s => s.trim()).filter(Boolean);
      if (b === 'file._col') return;
      if (b.startsWith('media.')) { const [, k, key] = b.split('.'); findFile(sel).f.media[+k][key] = v; }
      else setPath(b, v);
      dirty();
      if (e.target.type === 'checkbox') render();
    });
    root.addEventListener('change', e => {
      const b = e.target.dataset.bind3; if (!b || !doc) return;
      if (b === 'file._col') {
        const { c, f } = findFile(sel), to = findCol(e.target.value);
        if (to && to !== c) { c.files.splice(c.files.indexOf(f), 1); to.files.push(f); dirty(); render(); }
      }
      if ((b.startsWith('media.') && b.endsWith('.layout')) || e.target.type === 'color') render();
    });
    root.addEventListener('click', async e => {
      const el = e.target.closest('[data-act3]'); if (!el || !doc) return;
      const act = el.dataset.act3, ff = findFile(sel), f = ff && ff.f, k = +el.dataset.k;
      if (act === 'go') { sel = el.dataset.id; render(); window.scrollTo(0, 0); return; }
      if (act === 'add-col') {
        const c = { id: uid(), key: 'column-' + (doc.columns.length + 1), zh: '新档案', en: 'NEW COLUMN', nebula: '#5577ee', files: [] };
        doc.columns.push(c); sel = c.id; render(); dirty(); return;
      }
      if (act === 'add-file') {
        const c = findCol(el.dataset.col);
        const nf = { id: uid(), slug: '', published: false, title: 'UNTITLED', zh: '未命名', tag: '', series: '', tools: '', year: String(new Date().getFullYear()),
                     status: '进行中 · WIP', abstract: '', notes: [], log: [], nebula: '', cover: '', media: [] };
        c.files.push(nf); sel = nf.id; fixSlugs(); render(); dirty(); toast('新硬盘还未发布 · New albums start unpublished'); return;
      }
      if (act === 'col-move' || act === 'file-move' || act === 'm-move') {
        const d = +el.dataset.d;
        const arr = act === 'col-move' ? doc.columns : act === 'file-move' ? ff.c.files : f.media;
        const i = act === 'col-move' ? doc.columns.indexOf(findCol(sel)) : act === 'file-move' ? ff.c.files.indexOf(f) : k;
        const j = i + d; if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]]; render(); dirty(); return;
      }
      if (act === 'col-delete') {
        const c = findCol(sel);
        if (c.files.length && !confirm(`这一列还有 ${c.files.length} 个硬盘，一起删除？\nDelete this column and its ${c.files.length} albums?`)) return;
        const files = c.files.flatMap(x => x.media.flatMap(filesOf));
        doc.columns.splice(doc.columns.indexOf(c), 1); sel = 'site'; render(); dirty();
        if (files.length) api('POST', '/api/delete-file', { files }).catch(() => {});
        return;
      }
      if (act === 'file-delete') {
        if (!confirm(`删除「${f.title}」和它的所有文件？\nDelete this album and its files?`)) return;
        const files = f.media.flatMap(filesOf);
        ff.c.files.splice(ff.c.files.indexOf(f), 1); sel = ff.c.id; render(); dirty();
        if (files.length) api('POST', '/api/delete-file', { files }).catch(() => {});
        return;
      }
      if (act === 'nebula-reset') { f.nebula = ''; render(); dirty(); return; }
      if (act === 'm-cover') { f.cover = f.media[k].id; render(); dirty(); return; }
      if (act === 'm-delete') {
        const m = f.media[k];
        if (!confirm('删除这一项？ Delete this item?')) return;
        f.media.splice(k, 1); if (f.cover === m.id) f.cover = ''; render(); dirty();
        const files = filesOf(m); if (files.length) api('POST', '/api/delete-file', { files }).catch(() => {});
        return;
      }
      if (act === 'pick') { addImages(await pick('image/*', true)); return; }
      if (act === 'add-text') { f.media.push({ id: uid(), type: 'text', kicker: '', title: '', caption: '' }); render(); dirty(); return; }
      if (act === 'add-youtube') {
        const u = prompt('粘贴 YouTube 链接 Paste a YouTube link'); if (!u) return;
        const m = String(u).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || String(u).trim().match(/^([\w-]{11})$/);
        if (!m) { toast('没认出这个链接 Not a YouTube link'); return; }
        f.media.push({ id: uid(), type: 'youtube', yt: m[1], url: u, thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, w: 16, h: 9, caption: '', layout: 'auto' });
        render(); dirty(); return;
      }
      if (act === 'add-video') {
        const files = await pick('video/mp4,video/quicktime,video/webm,.m4v', false); if (!files.length) return;
        busy = true; el.innerHTML = '<b>上传中 Uploading…</b>';
        try { f.media.push(await processVideo(files[0], p => { el.innerHTML = `<b>上传中 ${Math.round(p * 100)}%</b>`; })); if (!f.cover) f.cover = f.media.find(visual).id; }
        catch (err) { toast(err.message); }
        busy = false; render(); dirty(); return;
      }
    });
    root.addEventListener('dragover', e => { const d = e.target.closest('#drop3'); if (d) { e.preventDefault(); d.classList.add('over'); } });
    root.addEventListener('dragleave', e => { const d = e.target.closest('#drop3'); if (d) d.classList.remove('over'); });
    root.addEventListener('drop', e => { const d = e.target.closest('#drop3'); if (d) { e.preventDefault(); d.classList.remove('over'); addImages(e.dataTransfer.files); } });
    addEventListener('beforeunload', e => { if (root.querySelector('.status.dirty') || busy) { e.preventDefault(); e.returnValue = ''; } });
  }

  window.BackstageEditors = window.BackstageEditors || {};
  window.BackstageEditors[SEC] = {
    mount(el) { root = el; wire(); root.innerHTML = '<div class="empty" style="padding:80px">载入中 Loading…</div>'; load(); },
    refresh() { if (!doc) load(); }
  };
})();
