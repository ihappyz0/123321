
(function () {
  try {
    var pref = localStorage.getItem('gm.theme') || 'system';
    var dark = pref === 'dark' || pref === 'midnight' || pref === 'oled';
    if (pref === 'system') {
      dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    var actual = pref === 'system' ? (dark ? 'dark' : 'light') : pref;
    var root = document.documentElement;
    root.setAttribute('data-theme', actual);
    root.setAttribute('data-theme-pref', pref);
    root.style.colorScheme = (actual === 'light') ? 'light' : 'dark';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', actual === 'light' ? '#f0f9ff' : actual === 'oled' ? '#000000' : '#0b0d10');
  } catch (e) { /* приватный режим — остаёмся на дефолте из CSS */ }
})();
