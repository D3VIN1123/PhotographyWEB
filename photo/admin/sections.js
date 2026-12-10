/* Backstage sections — one tab per subpage of dewentao.com. The photography editor (admin.js) is always loaded;
   other sections load their own editor script into #app-<key> the first time their tab is opened.
   To add a subpage later (/art, /design …): add it here, add a matching entry to SECTIONS in server.py
   (content file + uploads folder), and write its editor (an object with mount(el) on window.BackstageEditors[key]). */
(function () {
  'use strict';
  var SECTIONS = [
    { key: 'photo', name: '摄影 Photography', site: '/photo' },
    { key: '3d', name: '3D 作品 3D Works', site: '/3d', script: 'admin3d.js' }
  ];
  window.BackstageEditors = window.BackstageEditors || {};

  var bar = document.getElementById('secbar'), loaded = {}, current = '';
  bar.innerHTML = '<span class="sb-brand">DEWENTAO.COM</span><div class="sb-tabs">' + SECTIONS.map(function (s) {
    return '<button type="button" data-sec="' + s.key + '">' + s.name + '</button>';
  }).join('') + '</div><a class="sb-view" id="sbView" target="_blank" href="/photo">查看 View ↗</a>';

  function pane(key) {
    if (key === 'photo') return document.getElementById('app');
    var el = document.getElementById('app-' + key);
    if (!el) { el = document.createElement('div'); el.id = 'app-' + key; el.className = 'sec-app'; document.getElementById('app').after(el); }
    return el;
  }
  function show(key) {
    var s = SECTIONS.filter(function (x) { return x.key === key; })[0] || SECTIONS[0];
    current = s.key;
    SECTIONS.forEach(function (x) { pane(x.key).hidden = x.key !== s.key; });
    [].forEach.call(bar.querySelectorAll('[data-sec]'), function (b) { b.classList.toggle('on', b.dataset.sec === s.key); });
    document.getElementById('sbView').href = s.site;
    try { localStorage.setItem('backstage-section', s.key); } catch (e) { /* */ }
    if (location.hash.slice(1) !== s.key) history.replaceState(null, '', s.key === 'photo' ? location.pathname : '#' + s.key);
    if (!s.script) return;
    var mount = function () { var ed = window.BackstageEditors[s.key]; if (ed && !ed.mounted) { ed.mounted = true; ed.mount(pane(s.key)); } else if (ed && ed.refresh) ed.refresh(); };
    if (loaded[s.key]) return mount();
    loaded[s.key] = true;
    var sc = document.createElement('script'); sc.src = s.script; sc.onload = mount;
    document.body.appendChild(sc);
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('[data-sec]'); if (b) show(b.dataset.sec); });
  window.Backstage = { show: show, current: function () { return current; } };
  var start = location.hash.slice(1);
  try { start = start || localStorage.getItem('backstage-section') || 'photo'; } catch (e) { start = start || 'photo'; }
  show(start);
})();
