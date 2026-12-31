/* 流光记 "Notes on Passing Light" — the set of albums by content (Dec 30 2026; it took the place of 千字文).
   Five books, 山水 · 楼台 · 市井 · 朝暮 · 西行, and 拾遗, the loose leaves at the back. Name borrowed from a song by 银临 (owner).
   The photographs of every place, put together by what is in them; each carries its own place and time ("where" / "when" in
   content.json). A project belongs to the set by its field "set"; its page style is one of the themes below (family 时空集:
   site.js merges them into SPATIAL and TONES; css/liuguang.css).
   no = the volume; tones: one per chapter, named <theme>1, <theme>2 …; sketches / airs: one per chapter. */
window.Liuguang = (() => {
  const name = { zh: '流光记', en: 'Notes on Passing Light' };
  const themes = {
    lgshan: { ch: '山水', no: ['其一', 'I'], tones: [['#dfe8ee', '#1d2a38', '#2f6f9e'], ['#0f3640', '#dfeef0', '#e0a566'], ['#e6efec', '#17363a', '#16808a'], ['#e3e6d2', '#2b3420', '#6f8a2a']], sketches: ['peaks', 'river', 'chalk', 'blossom'], airs: ['snow', 'glint', 'glint', 'petals'] },
    lgtai:  { ch: '楼台', no: ['其二', 'II'], tones: [['#e8e5de', '#2b2a28', '#9a5b34'], ['#4a1613', '#f2e4d0', '#e8b154'], ['#1d1814', '#efe5d4', '#d9a24a']], sketches: ['towers', 'eave', 'hexwin'], airs: ['motes', 'motes', 'motes'] },
    lgshi:  { ch: '市井', no: ['其三', 'III'], tones: [['#ece0cd', '#35281c', '#b5502a'], ['#3a0f12', '#f8e6d3', '#f2593a'], ['#131a2c', '#e6e9f3', '#f08a4a']], sketches: ['tanghulu', 'chochin', 'bus'], airs: ['motes', 'bokeh', 'rain'] },
    lgzhao: { ch: '朝暮', no: ['其四', 'IV'], tones: [['#e9dfe0', '#33283a', '#c2654a'], ['#5a230f', '#fbe8d0', '#ffb347'], ['#131c38', '#e4e8f4', '#f0b46a'], ['#0a0f24', '#e2e6f6', '#8fb0ff']], sketches: ['clouds', 'pier', 'lakelamp', 'starhut'], airs: ['motes', 'glint', 'bokeh', 'stars'] },
    lgxi:   { ch: '西行', no: ['其五', 'V'], tones: [['#101c30', '#e6ebf5', '#f0914a'], ['#dfe8df', '#1f2e28', '#a84a5e'], ['#2b1a12', '#f3e6cf', '#e3ab45'], ['#d6e6e8', '#1c3138', '#b8402a'], ['#54130f', '#fbeadb', '#f7a13a'], ['#eadfca', '#3a2d1f', '#9a5526'],
      ['#0d2f3a', '#e0eff2', '#e0a060'], ['#dbe7f1', '#1a2b40', '#2266a6'], ['#10234f', '#f1efe6', '#f0b63a'], ['#d9e3ee', '#26303d', '#436390'], ['#070b1e', '#e2e6f6', '#9db8ff'], ['#1e0d10', '#f8e6d3', '#f5a03c']],
      sketches: ['gatetower', 'horse', 'banner', 'flagcone', 'drum', 'camel', 'lookout', 'shore', 'potala', 'cloudsea'], airs: ['rain', 'petals', 'motes', 'flagbits', 'lungta', 'sand', 'snow', 'ripple', 'motes', 'cloud'] },
    lgyi:   { ch: '拾遗', no: ['附', 'Appendix'], tones: [['#ebe7dd', '#2c2a26', '#7c5f8a'], ['#2a2530', '#ece6ea', '#c9a2d6']], sketches: [], airs: ['motes'] },
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tones = {};
  for (const [k, t] of Object.entries(themes)) t.tones.forEach(([bg, ink, ac], i) => {
    const b = rgb(bg), dark = b[0] + b[1] + b[2] < 330, to = (v, q) => b.map(x => Math.round(x + (v - x) * q));
    tones[k + (i + 1)] = { bg: b, hi: [...(dark ? to(150, .32) : to(255, .55)), dark ? .32 : .6], lo: [...to(0, dark ? .6 : .1), dark ? .58 : .4], ink: rgb(ink), ac: rgb(ac), pat: 0 };
  });
  // "流光记 · 其一" / "Notes on Passing Light · I"
  const vol = (theme, lang) => { const t = themes[theme], k = lang === 'zh' ? 0 : 1; return [k ? name.en : name.zh, t && t.no[k]].filter(Boolean).join(' · '); };
  // photographs live in a place album and in the set: where every photograph should count once, the place albums speak
  const pool = projects => { const own = projects.filter(p => !p.set); return own.length ? own : projects; };
  return { name, themes, tones, vol, pool };
})();
