/* The section switch (see switch.css). A plain link, so it works without this script; the script places the sliding
   block and lets it arrive on the other side before the page changes. */
(() => {
  'use strict';
  const GO = 340, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.sect-switch').forEach(a => {
    const knob = a.querySelector('i'), words = [...a.querySelectorAll('span')], home = a.dataset.at === '3d' ? 1 : 0;
    let side = home, timer = 0;
    function place() {
      const w = words[side];
      knob.style.width = w.offsetWidth + 'px'; knob.style.transform = `translateX(${w.offsetLeft}px)`;
      words.forEach((x, i) => x.classList.toggle('on', i === side));
    }
    function reset() { clearTimeout(timer); timer = 0; side = home; place(); }
    place(); requestAnimationFrame(() => a.classList.add('set'));
    new ResizeObserver(place).observe(a);
    a.addEventListener('click', e => {
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || still) return;   // new tab, or no motion: a plain link
      e.preventDefault(); if (timer) return;
      side = 1 - home; place();
      timer = setTimeout(() => { location.href = a.href; }, GO);
    });
    a.addEventListener('keydown', e => { if (e.key === 'Enter') e.stopPropagation(); });   // /3d opens a file on Enter
    addEventListener('pageshow', e => { if (e.persisted) reset(); });   // came back with the browser's back button
  });
})();
