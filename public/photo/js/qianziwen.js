/* 千字文 — the set of albums made from the first twelve characters of the Thousand Character Classic (Dec 29 2026):
   天地玄黄 宇宙洪荒 日月盈昃 = sky earth ink gold · eaves time water wild · sun moon full dusk.
   The photographs of every place, put together by what is in them instead of where they were taken; so each carries its own
   place and time ("where" / "when" in content.json). A project belongs to the set by its field "set"; its page style is one of
   the themes below (family 时空集: site.js merges them into SPATIAL and TONES; css/qianziwen.css; home scenes in
   js/scenes-qianziwen.js).
   tones: one per chapter, named <theme>1, <theme>2 … = [page colour, ink, accent]; sketches / airs: one per chapter. */
window.Qianziwen = (() => {
  const themes = {
    qsky:   { ch: '天', tones: [['#dfe8ee', '#1d2a38', '#2f6f9e'], ['#e9ecec', '#24303a', '#4b7f86'], ['#1a2440', '#eae6e2', '#f0a65e']], sketches: ['clouds', 'chalet', 'peaks'], airs: ['motes', 'motes', 'snow'] },
    qearth: { ch: '地', tones: [['#e9e2d2', '#33291d', '#a35f2c'], ['#dfe3df', '#26302f', '#3b7f86'], ['#e8e6cf', '#2f321c', '#b48a12']], sketches: ['parktree', 'archrock', 'chalk'], airs: ['leaves', 'glint', 'petals'] },
    qink:   { ch: '玄', tones: [['#e6e5e1', '#1c1c1c', '#a83226'], ['#d3d2cd', '#1c1c1c', '#a83226'], ['#121111', '#dedbd4', '#c8402f']], sketches: ['hexwin', 'vase', 'eave'], airs: ['motes', 'rain', 'motes'] },
    qgold:  { ch: '黄', tones: [['#efe2bd', '#3a2a12', '#a4541c'], ['#4a2d10', '#f6e7c4', '#f0b84a'], ['#23140a', '#f4e4c2', '#eeb047']], sketches: ['stupa', 'lattice', 'chochin'], airs: ['motes', 'bokeh', 'fireflies'] },
    qeaves: { ch: '宇', tones: [['#e9e4dc', '#2e2624', '#b23a26'], ['#4d1613', '#f2e4d0', '#e8b154'], ['#dfe1e1', '#2a2f34', '#99442e']], sketches: ['eave', 'torii', 'towers'], airs: ['snow', 'motes', 'motes'] },
    qtime:  { ch: '宙', tones: [['#1a2a33', '#dfe7ea', '#7fc4cf'], ['#e6e3dc', '#2b2a28', '#a9612c'], ['#1f1517', '#efe5de', '#e8553c']], sketches: ['river', 'peaks', 'bigben'], airs: ['glint', 'leaves', 'rain'] },
    qflood: { ch: '洪', tones: [['#dcebea', '#17363a', '#16808a'], ['#0d2b30', '#dcebe8', '#e0b26c'], ['#0c3b46', '#e0eff0', '#e39a5a']], sketches: ['cove', 'canal', 'lake'], airs: ['glint', 'rain', 'glint'] },
    qwild:  { ch: '荒', tones: [['#e3d9c8', '#352b20', '#2a8590'], ['#4a1f18', '#f0e2d2', '#e86a4c'], ['#1a2418', '#e2e6d6', '#c99a4e']], sketches: ['road', 'willow', 'oak'], airs: ['sand', 'sand', 'leaves'] },
    qsun:   { ch: '日', tones: [['#f2e6d2', '#3c2718', '#c94f1e'], ['#1b1836', '#ece6ee', '#e4a94e'], ['#e4e9d6', '#2b3622', '#7c9a2a'], ['#5a230f', '#fbe8d0', '#ffb347']], sketches: ['lattice', 'hexwin', 'parktree', 'pier'], airs: ['motes', 'bokeh', 'leaves', 'glint'] },
    qmoon:  { ch: '月', tones: [['#0f1830', '#e4e8f2', '#ecd9a2'], ['#0a0f24', '#e2e6f6', '#8fb0ff'], ['#150f30', '#e9e4f4', '#f0b46c']], sketches: ['moontree', 'dish', 'starhut'], airs: ['fireflies', 'stars', 'stars'] },
    qfull:  { ch: '盈', tones: [['#f1e4e2', '#3f2a2e', '#c0567a'], ['#dfe7dc', '#1f3026', '#b8517a'], ['#2b0f12', '#f6e4d2', '#f0573a']], sketches: ['blossom', 'lotus', 'chochin'], airs: ['petals', 'glint', 'bokeh'] },
    qdusk:  { ch: '昃', tones: [['#18203c', '#e4e6f0', '#f0a261'], ['#2a1c3c', '#efe5ee', '#f3a76a'], ['#2a130e', '#f8e5d0', '#f2a24a']], sketches: ['thames', 'towers', 'umbrella'], airs: ['glint', 'bokeh', 'rain'] },
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tones = {};
  for (const [k, t] of Object.entries(themes)) t.tones.forEach(([bg, ink, ac], i) => {
    const b = rgb(bg), dark = b[0] + b[1] + b[2] < 330, to = (v, q) => b.map(x => Math.round(x + (v - x) * q));
    tones[k + (i + 1)] = { bg: b, hi: [...(dark ? to(150, .32) : to(255, .55)), dark ? .32 : .6], lo: [...to(0, dark ? .6 : .1), dark ? .58 : .4], ink: rgb(ink), ac: rgb(ac), pat: 0 };
  });
  const FULL = '天地玄黄宇宙洪荒日月盈昃';
  // photographs live in a place album and in the set: where every photograph should count once, the place albums speak
  const pool = projects => { const own = projects.filter(p => !p.set); return own.length ? own : projects; };
  return { themes, tones, FULL, pool };
})();
