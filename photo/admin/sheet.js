/* The contact sheet of the home page (content.json "sheet"): every published photograph, small, in one image, so the landings
   that show them all (public/photo/js/home-moon.js) need one file instead of hundreds. Built by the backstage after each save
   that changes the selection (admin.js, sheetLater), and by hand with the same code: window.PhotoSheet.
   Meta: { sig, src, w, h, row, items: ["<projectId>/<photoId> x y width rrggbb", …] }  (rrggbb = the photograph's mean colour) */
window.PhotoSheet = (() => {
  const W = 4096, GAP = 6, FIRST = v => v.type === 'stack' ? (v.layers || [])[0] : v;
  // the published albums with their photographs, each photograph once: place albums whole and first, then what only the
  // 千字文 set (projects with a "set") still adds
  function once(projects) {
    const live = projects.filter(p => p.published !== false && p.slug), seen = new Set(), src = x => { const im = FIRST(x); return im && im.src; };
    live.filter(p => !p.set).forEach(p => (p.photos || []).forEach(x => (x.type === 'stack' ? x.layers || [] : [x]).forEach(l => l.src && seen.add(l.src))));
    return [...live.filter(p => !p.set).map(p => ({ p, photos: p.photos || [] })),
      ...live.filter(p => p.set).map(p => ({ p, photos: (p.photos || []).filter(x => src(x) && !seen.has(src(x))) })).filter(x => x.photos.length)];
  }
  function pick(projects) {
    const out = [];
    once(projects).forEach(({ p, photos }) => photos.forEach(x => {
      if ((x.type || 'image') !== 'image' && x.type !== 'stack') return; const im = FIRST(x); if (im && im.src) out.push({ key: p.id + '/' + x.id, src: im.thumb || im.src, ar: im.w && im.h ? im.w / im.h : 1.5 });
    }));
    return out;
  }
  function sig(list) { const s = 'v1|' + list.map(x => x.key + '/' + x.src).join('|'); let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, '0'); }
  function rows(list, row) {   // side by side, row after row; the height of a row is the same everywhere
    let x = 0, y = 0; const at = list.map(it => { const w = Math.max(8, Math.round(row * it.ar)); if (x + w + GAP > W) { x = 0; y += row + GAP; } const r = { x, y, w }; x += w + GAP; return r; });
    return { at, h: y + row + GAP };
  }
  async function build(list, url) {
    let row = 260, p; do { row -= 4; p = rows(list, row); } while (p.h > W && row > 40);
    const c = document.createElement('canvas'); c.width = W; c.height = p.h; const t = c.getContext('2d'); t.imageSmoothingQuality = 'high'; t.fillStyle = '#77736b'; t.fillRect(0, 0, W, p.h);
    const one = document.createElement('canvas'); one.width = one.height = 8; const o = one.getContext('2d', { willReadFrequently: true });
    const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url(src); }), items = new Array(list.length); let next = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (next < list.length) {
        const i = next++, im = await load(list[i].src), a = p.at[i]; if (!im) continue;
        t.drawImage(im, a.x, a.y, a.w + GAP / 2, row + GAP / 2); t.drawImage(im, a.x, a.y, a.w, row);   // its own colours run on a little, so neighbours don't bleed in when it is drawn small
        o.drawImage(im, 0, 0, 8, 8); const d = o.getImageData(0, 0, 8, 8).data, m = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) { m[0] += d[k]; m[1] += d[k + 1]; m[2] += d[k + 2]; }
        items[i] = `${list[i].key} ${a.x} ${a.y} ${a.w} ${m.map(v => Math.round(v / 64).toString(16).padStart(2, '0')).join('')}`;
      }
    }));
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.76));
    return { blob, meta: { w: W, h: p.h, row, items: items.filter(Boolean) } };
  }
  return { once, pick, sig, build };
})();
