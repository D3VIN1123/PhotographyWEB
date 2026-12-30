/* The photo library of the backstage: one photograph = one source file, albums only point to it.
   There is no second list to keep in step: the library is read from content.json (`doc`) itself. Every entry with the same
   "src" is the same photograph; caption, layout, focus … belong to each album's own entry.
   window.PhotoLibrary = { index, entry, others, twin, identical, ask, open } — used by admin.js. The server does its half in
   /api/upload?same=1 (an identical file is not stored twice) and /api/delete-file (a file still in use stays). */
window.PhotoLibrary = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const url = src => '/photo/' + String(src).replace(/^\//, '');
  const kind = x => x.type || 'image';
  // src → { src, thumb, mid, w, h, uses: [{ p, x }] }, in album order. Layers of a stack count as photographs of their own.
  function index(doc) {
    const m = new Map();
    for (const p of doc.projects || []) for (const x of p.photos || []) {
      const list = kind(x) === 'stack' ? x.layers || [] : kind(x) === 'image' ? [x] : [];
      for (const l of list) {
        if (!l.src || !String(l.src).startsWith('uploads/')) continue;
        if (!m.has(l.src)) m.set(l.src, { src: l.src, thumb: l.thumb, mid: l.mid, w: l.w, h: l.h, uses: [] });
        m.get(l.src).uses.push({ p, x });
      }
    }
    return m;
  }
  // a new album entry for a photograph the library already has: same files, and what is true of the photograph wherever it
  // hangs (caption to start from, place, time, focus)
  function entry(it, id) {
    const own = it.uses.map(u => u.x).filter(x => kind(x) === 'image'), first = k => (own.find(x => x[k]) || {})[k];
    const e = { id, src: it.src, mid: it.mid || '', thumb: it.thumb || '', w: it.w, h: it.h, caption: first('caption') || '', focus: [...(first('focus') || [50, 50])], layout: 'auto' };
    for (const k of ['where', 'when']) if (first(k)) e[k] = first(k);
    return e;
  }
  const others = (it, p) => it ? [...new Set(it.uses.map(u => u.p))].filter(q => q !== p) : [];

  // ---------- "this looks like one you already have": the same photograph exported a second time ----------
  const N = 24, sigs = new Map();
  function sigOf(img) {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, v = new Float32Array(N * N); let m = 0, s = 0;
    for (let i = 0; i < v.length; i++) m += v[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    m /= v.length; for (let i = 0; i < v.length; i++) { v[i] -= m; s += v[i] * v[i]; }
    s = Math.sqrt(s) || 1; for (let i = 0; i < v.length; i++) v[i] /= s;
    return v;
  }
  const alike = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  async function learn(items) {
    const todo = items.filter(it => it.thumb && !sigs.has(it.src));
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let it; (it = todo.pop());) {
        const im = new Image(); im.src = url(it.thumb);
        try { await im.decode(); sigs.set(it.src, sigOf(im)); } catch (e) { /* a missing thumb is simply not compared */ }
      }
    }));
  }
  const LIKE = .985;
  async function twin(doc, img, w, h) {   // → the most similar photograph of the library, or null
    const items = [...index(doc).values()]; await learn(items);
    const s = sigOf(img), ar = w / h; let best = null, top = LIKE;
    for (const it of items) {
      if (!sigs.has(it.src) || Math.abs(it.w / it.h / ar - 1) > .015) continue;
      const k = alike(s, sigs.get(it.src)); if (k > top) { top = k; best = it; }
    }
    return best;
  }

  async function identical(it, blob) {   // byte for byte
    try {
      const b = await (await fetch(url(it.src))).blob(); if (b.size !== blob.size) return false;
      const [x, y] = (await Promise.all([b.arrayBuffer(), blob.arrayBuffer()])).map(a => new Uint8Array(a));
      return x.every((v, i) => v === y[i]);
    } catch (e) { return false; }
  }

  // ---------- dialogs ----------
  function dialog(html, cls) {
    const d = document.createElement('dialog'); d.className = 'lib ' + cls; d.innerHTML = html; document.body.append(d); d.showModal();
    d.addEventListener('close', () => d.remove()); return d;
  }
  // resolves to { use: true | false, all }
  function ask(it, file) {
    const src = URL.createObjectURL(file), names = [...new Set(it.uses.map(u => u.p.title))].join('、');
    const d = dialog(`<h2>这张好像已经在照片库里 <small>Looks like one you already have</small></h2>
      <div class="lib-two"><figure><img src="${src}" alt=""><figcaption>正在上传 New · ${esc(file.name)}</figcaption></figure>
        <figure><img src="${esc(url(it.mid || it.thumb))}" alt=""><figcaption>已有 In the library · ${esc(names)}</figcaption></figure></div>
      <label class="lib-all"><input type="checkbox"> 这一批后面相似的都这样处理 Same for the rest of this batch</label>
      <div class="lib-foot"><button class="btn" data-v="0">是另一张，照常上传</button><button class="btn primary" data-v="1">用已有的那张</button></div>`, 'lib-ask');
    return new Promise(ok => {
      let use = true, all = false;   // Esc = the safe answer for space; nothing is lost, the file is still on the owner's disk
      d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { use = b.dataset.v === '1'; all = d.querySelector('input').checked; d.close(); } });
      d.addEventListener('close', () => { URL.revokeObjectURL(src); ok({ use, all }); });
    });
  }

  // the browser: every photograph once, search, filter by album, pick several
  function open(doc, p, add) {
    const items = [...index(doc).values()], picked = new Set();
    const text = new Map(items.map(it => [it, it.uses.map(u => [u.p.title, u.p.place, u.p.placeEn, u.x.caption, u.x.where, u.x.when].join(' ')).join(' ').toLowerCase()]));
    const d = dialog(`<header><h2>照片库 <small>Photo library · ${items.length}</small></h2>
        <input type="text" placeholder="搜索说明、地点、时间、相册 Search…" aria-label="Search">
        <select aria-label="Album"><option value="">全部相册 All albums</option>${doc.projects.map(q => `<option value="${esc(q.id)}">${esc(q.title)}</option>`).join('')}</select></header>
      <div class="lib-grid"></div>
      <div class="lib-foot"><span class="hint">同一张照片只存一份文件，加进来不占空间。说明、布局在每个相册里各自独立。</span>
        <button class="btn" data-close>取消</button><button class="btn primary" data-add disabled>选好后加入</button></div>`, 'lib-main');
    const grid = d.querySelector('.lib-grid'), q = d.querySelector('input'), sel = d.querySelector('select'), go = d.querySelector('[data-add]');
    const count = () => { go.disabled = !picked.size; go.textContent = picked.size ? `加入 ${picked.size} 张` : '选好后加入'; };
    function draw() {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      const list = items.filter(it => (!sel.value || it.uses.some(u => u.p.id === sel.value)) && words.every(w => text.get(it).includes(w)));
      grid.innerHTML = list.map(it => {
        const here = it.uses.some(u => u.p === p), names = [...new Set(it.uses.map(u => u.p.title))];
        const cap = String((it.uses.find(u => u.x.caption) || { x: {} }).x.caption || '').split('\n')[0];
        return `<button type="button" class="lib-it" data-src="${esc(it.src)}" aria-pressed="${picked.has(it.src)}" ${here ? 'disabled' : ''} title="${esc(names.join('、'))}">
          <span class="im"><img src="${esc(url(it.thumb || it.src))}" loading="lazy" alt=""></span><b>${esc(cap) || '—'}</b><small>${here ? '已在这个相册 · ' : ''}${esc(names.join('、'))}</small></button>`;
      }).join('') || '<div class="empty">没有找到 Nothing found</div>';
    }
    q.addEventListener('input', draw); sel.addEventListener('change', draw); draw(); q.focus();
    d.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) return d.close();
      if (e.target.closest('[data-add]')) { const all = index(doc); d.close(); return add([...picked].map(s => all.get(s)).filter(Boolean)); }
      const b = e.target.closest('.lib-it'); if (!b || b.disabled) return;
      const s = b.dataset.src; picked.has(s) ? picked.delete(s) : picked.add(s); b.setAttribute('aria-pressed', picked.has(s)); count();
    });
  }
  return { index, entry, others, twin, identical, ask, open, _: { learn, sigs, alike } };
})();
