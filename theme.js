/* ==========================================================================
   GymMind · theme.js
   Единая система тем: light / dark / system (+ совместимость с midnight/oled).
   • Применяется ДО первой отрисовки (см. inline-скрипт в <head> index.html),
     поэтому вспышки светлой темы нет.
   • Хранится в localStorage под ключом 'gm.theme' — отдельно от основного
     состояния, чтобы работать даже если основное хранилище повреждено.
   • Совместимость: старые значения 'midnight' / 'oled' продолжают работать,
     'system' разрешается в 'light' | 'dark' по prefers-color-scheme.
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = 'gm.theme';
  var META = { light: '#f0f9ff', dark: '#0b0d10', midnight: '#0b0d10', oled: '#000000' };
  var VALID = { light: 1, dark: 1, system: 1, midnight: 1, oled: 1 };

  var mql = null;
  try {
    mql = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;
  } catch (e) { mql = null; }

  function read() {
    var v = null;
    try { v = global.localStorage.getItem(KEY); } catch (e) { v = null; }
    if (!v || !VALID[v]) v = 'system';
    return v;
  }

  function write(v) {
    if (!VALID[v]) v = 'system';
    try { global.localStorage.setItem(KEY, v); } catch (e) { /* приватный режим — молча */ }
    return v;
  }

  /* Разрешение 'system' в конкретную тему. */
  function resolve(pref) {
    var p = pref || read();
    if (p === 'system') return (mql && mql.matches) ? 'dark' : 'light';
    return p;
  }

  /* Применение темы к документу + синхронизация theme-color и color-scheme. */
  function apply(pref) {
    var p = pref || read();
    var actual = resolve(p);
    var root = global.document && global.document.documentElement;
    if (!root) return actual;

    root.setAttribute('data-theme', actual);
    root.setAttribute('data-theme-pref', p);
    root.style.colorScheme = (actual === 'light') ? 'light' : 'dark';

    var meta = global.document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', META[actual] || META.dark);

    /* Сообщаем остальным модулям (графики, SVG-карта) о смене темы. */
    try {
      global.dispatchEvent(new CustomEvent('gm:themechange', { detail: { pref: p, theme: actual } }));
    } catch (e) { /* старые движки — игнорируем */ }

    return actual;
  }

  /* Установка предпочтения пользователем (light | dark | system). */
  function set(pref) {
    var p = write(pref);
    apply(p);
    return p;
  }

  /* Циклическое переключение — для быстрой кнопки в шапке. */
  function toggle() {
    var order = ['light', 'dark', 'system'];
    var cur = read();
    var next = order[(order.indexOf(cur) + 1) % order.length];
    return set(next);
  }

  function current() { return read(); }
  function actual() { return resolve(read()); }

  /* Реакция на смену системной темы — только когда выбран 'system'. */
  if (mql) {
    var onChange = function () { if (read() === 'system') apply('system'); };
    if (typeof mql.addEventListener === 'function') mql.addEventListener('change', onChange);
    else if (typeof mql.addListener === 'function') mql.addListener(onChange);
  }

  /* Синхронизация между вкладками. */
  global.addEventListener('storage', function (e) {
    if (e && e.key === KEY) apply(read());
  });

  global.GMTheme = {
    KEY: KEY,
    apply: apply,
    set: set,
    toggle: toggle,
    current: current,
    actual: actual,
    resolve: resolve,
    LABELS: { light: 'Светлая', dark: 'Тёмная', system: 'Системная' }
  };

  /* Применяем сразу при загрузке модуля (на случай, если inline-скрипт
     не выполнился — например, при отключённом JS-инлайне в CSP). */
  apply(read());
})(window);
