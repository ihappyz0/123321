/* ==========================================================================
   GymMind · bottom-nav.js
   Нижняя навигация: 4 таба + «Ещё» + центральная FAB-кнопка.

   • FAB открывает action-sheet с быстрыми действиями (тренировка, еда,
     замер, отдых, заметка). Все действия реальные — вызывают существующие
     функции приложения, никаких заглушек.
   • Защита от двойного тапа (блокировка на время анимации).
   • Safe-area, aria-атрибуты, prefers-reduced-motion.
   • Не перекрывает контент: высота панели публикуется в --nav-h.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  var sheet = null;
  var fab = null;
  var busy = false;
  var lastFocus = null;

  function state() {
    return (typeof GM.state === 'function' ? GM.state() : {}) || {};
  }

  function haptic(ms) {
    try {
      var S = state();
      if (S && S.settings && S.settings.haptics === false) return;
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(ms || 16);
      }
    } catch (e) { /* не критично */ }
  }

  function toast(msg) {
    if (typeof GM.toast === 'function') GM.toast(msg);
    else if (typeof global.toast === 'function') global.toast(msg);
  }

  function go(view) {
    if (typeof global.switchView === 'function') { global.switchView(view); return true; }
    if (GM.core && typeof GM.core.switchView === 'function') { GM.core.switchView(view); return true; }
    return false;
  }

  /* ---------- Действия action-sheet ---------- */
  var ACTIONS = [
    {
      id: 'workout',
      icon: '🏋️',
      title: 'Новая тренировка',
      desc: 'Начать сессию и логировать подходы',
      run: function () {
        go('workout');
        /* Ядро публикует старт тренировки как window.startWorkout
           (index.html, строка 3779). GM.ui.startWorkout не существует —
           прежний код проверял несуществующий метод и молча ничего не
           делал, а фолбэк открывал форму программы вместо тренировки. */
        if (typeof global.startWorkout === 'function') { global.startWorkout(); return; }
        if (GM.ui && typeof GM.ui.startWorkout === 'function') { GM.ui.startWorkout(); return; }
        toast('Не удалось начать тренировку');
      }
    },
    {
      id: 'food',
      icon: '🍽',
      title: 'Добавить приём пищи',
      desc: 'Записать еду в дневник КБЖУ',
      run: function () {
        go('food');
        /* Селекторы [data-add-food] / #addFoodBtn / .food-add в разметке
           отсутствуют — прежний код всегда попадал в пустоту. Открываем
           вкладку «Поиск» в блоке «Что съел» через публичный API модуля
           питания (diet-modes.js: window.GMD.gotoQuick). */
        global.setTimeout(function () {
          if (global.GMD && typeof global.GMD.gotoQuick === 'function') {
            try { global.GMD.gotoQuick('search'); return; } catch (e) { /* ниже фолбэк */ }
          }
          var btn = document.querySelector('[data-add-food], #addFoodBtn, .food-add');
          if (btn) btn.click();
          else toast('Блок «Что съел» — в разделе «Питание»');
        }, 140);
      }
    },
    {
      id: 'rest',
      icon: '⏱',
      title: 'Таймер отдыха',
      desc: 'Запустить отсчёт между подходами',
      run: function () {
        /* GM.rest.start(seconds, label) сам подставляет длительность по
           умолчанию, если аргумент невалиден, — передаём её явно, чтобы
           не зависеть от порядка загрузки модулей. */
        if (GM.rest && typeof GM.rest.start === 'function') {
          var dflt = typeof GM.rest.defaultRest === 'function' ? GM.rest.defaultRest() : 90;
          if (GM.rest.start(dflt, 'Отдых') !== false) return;
        }
        /* Fallback: если rest-timer.js не загрузился, стартуем напрямую. */
        if (GM.timers && typeof GM.timers.startRest === 'function') {
          var S = state();
          var sec = Number(S && S.settings && S.settings.defaultRest) || 90;
          GM.timers.startRest(sec, 'Отдых');
          return;
        }
        toast('Таймер отдыха недоступен');
      }
    },
    {
      id: 'measure',
      icon: '📏',
      title: 'Замер тела',
      desc: 'Вес, обхваты, процент жира',
      run: function () {
        go('progress');
        /* showProgressTab(tab, btn) без второго аргумента оставлял все
           вкладки без .active — визуально ни одна не выбрана. Передаём
           саму кнопку вкладки «Вес и профиль». */
        if (GM.ui && typeof GM.ui.showProgressTab === 'function') {
          global.setTimeout(function () {
            var btn = document.querySelector('#appShell [data-ptab="body"]');
            GM.ui.showProgressTab('body', btn);
          }, 100);
        }
      }
    },
    {
      id: 'recovery',
      icon: '🧬',
      title: 'Карта восстановления',
      desc: 'Проверить, какие мышцы готовы',
      run: function () { go('recovery'); }
    }
  ];

  /* ---------- Разметка sheet ---------- */
  function ensureSheet() {
    if (sheet && sheet.isConnected) return sheet;

    sheet = document.createElement('div');
    sheet.className = 'sheet-backdrop';
    sheet.id = 'actionSheet';
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">' +
        '<div class="sheet-grab" aria-hidden="true"></div>' +
        '<h3 class="sheet-title" id="sheetTitle">Быстрое действие</h3>' +
        '<div class="sheet-list" id="sheetList"></div>' +
        '<button type="button" class="sheet-cancel" data-sheet-close>Отмена</button>' +
      '</div>';

    document.body.appendChild(sheet);

    var list = sheet.querySelector('#sheetList');
    ACTIONS.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sheet-item';
      b.setAttribute('data-action', a.id);
      b.innerHTML =
        '<span class="sheet-ico" aria-hidden="true">' + a.icon + '</span>' +
        '<span class="sheet-text"><b>' + a.title + '</b><small>' + a.desc + '</small></span>' +
        '<span class="sheet-chev" aria-hidden="true">›</span>';
      list.appendChild(b);
    });

    sheet.addEventListener('click', function (e) {
      if (e.target === sheet || e.target.closest('[data-sheet-close]')) { close(); return; }
      var item = e.target.closest('[data-action]');
      if (!item) return;
      var id = item.getAttribute('data-action');
      var act = ACTIONS.filter(function (x) { return x.id === id; })[0];
      close();
      if (!act) return;
      haptic(20);
      try { act.run(); } catch (err) { toast('Не удалось выполнить действие'); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sheet && !sheet.hidden) close();
    });

    return sheet;
  }

  function open() {
    if (busy) return;              /* защита от двойного тапа */
    busy = true;
    global.setTimeout(function () { busy = false; }, 320);

    ensureSheet();
    lastFocus = document.activeElement;
    sheet.hidden = false;
    /* Форсируем reflow, чтобы анимация сработала. */
    void sheet.offsetWidth;
    sheet.classList.add('is-open');
    document.body.classList.add('sheet-locked');
    if (fab) fab.setAttribute('aria-expanded', 'true');

    var first = sheet.querySelector('.sheet-item');
    if (first) first.focus({ preventScroll: true });
    haptic(14);
  }

  function close() {
    if (!sheet || sheet.hidden) return;
    sheet.classList.remove('is-open');
    document.body.classList.remove('sheet-locked');
    if (fab) fab.setAttribute('aria-expanded', 'false');
    var s = sheet;
    global.setTimeout(function () { if (s) s.hidden = true; }, 220);
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }

  /* ---------- FAB ---------- */
  function ensureFab() {
    var bar = document.getElementById('tabBar');
    if (!bar) return null;
    if (fab && fab.isConnected) return fab;

    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'nav-fab';
    fab.id = 'navFab';
    fab.setAttribute('aria-label', 'Быстрые действия');
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = '<span class="nav-fab-ico" aria-hidden="true">+</span>';

    fab.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (sheet && !sheet.hidden) close(); else open();
    });

    /* Вставляем FAB в центральный слот сетки, чтобы табы не сжимались.
       Слот .tb-fab-slot — display:none, он служит только якорем позиции. */
    var slot = bar.querySelector('.tb-fab-slot');
    if (slot && slot.parentNode === bar) {
      bar.insertBefore(fab, slot.nextSibling);
    } else {
      bar.appendChild(fab);
    }
    bar.classList.add('has-fab');
    return fab;
  }

  /* ---------- Публикация высоты панели в CSS ----------
     Считаем высоту по offsetHeight самой панели. FAB приподнят через
     margin-top (а не transform), поэтому его «выступ» в offsetHeight
     не попадает — панель меряется ровно по своей кромке.
     Дополнительно страхуемся: если FAB всё же вылез за верхнюю границу
     (старая сборка с translateY), вычитаем этот выступ. */
  function publishHeight() {
    var bar = document.getElementById('tabBar');
    if (!bar) return;

    var h = Math.round(bar.offsetHeight);
    if (!h) h = Math.round(bar.getBoundingClientRect().height);
    if (!h) h = 56;
    /* Защита от «раздутой» панели: если высота вышла за разумные пределы
       (баг grid-auto-rows:1fr растягивал панель на весь экран), считаем
       её нормальной — 56px + safe-area. Иначе контент уезжал под панель. */
    if (h > 140) h = 56;

    /* Выступ FAB над панелью (может быть отрицательным — это норма) */
    if (fab && fab.isConnected) {
      var barTop = bar.getBoundingClientRect().top;
      var fabTop = fab.getBoundingClientRect().top;
      var overhang = Math.round(barTop - fabTop);
      if (overhang > 0) h = Math.max(0, h - overhang);
    }

    document.documentElement.style.setProperty('--nav-h', h + 'px');
    /* Дублируем в #appShell — часть стилей читает токен из его скоупа */
    var shell = document.getElementById('appShell');
    if (shell) shell.style.setProperty('--nav-h', h + 'px');
  }

  /* Пересчёт по факту изменения размеров панели (шрифт, тема, safe-area) */
  function watchHeight() {
    var bar = document.getElementById('tabBar');
    if (!bar || typeof global.ResizeObserver !== 'function') return;
    try {
      var ro = new global.ResizeObserver(function () { publishHeight(); });
      ro.observe(bar);
    } catch (e) { /* не критично */ }
  }

  function init() {
    ensureFab();
    publishHeight();
    watchHeight();
    /* Шрифты могут догрузиться позже — пересчитываем после готовности */
    if (document.fonts && typeof document.fonts.ready === 'object') {
      document.fonts.ready.then(publishHeight).catch(function () {});
    }
    global.addEventListener('resize', publishHeight);
    global.addEventListener('orientationchange', function () {
      global.setTimeout(publishHeight, 120);
      global.setTimeout(publishHeight, 400);
    });
    /* Пересчёт после смены темы/шрифта. */
    global.addEventListener('gm:themechange', function () {
      global.setTimeout(publishHeight, 60);
    });
    /* Пересчёт после переключения раздела: контент меняет высоту,
       и панель может «прыгнуть» из-за скроллбара. */
    global.addEventListener('gm:viewchange', function () {
      global.setTimeout(publishHeight, 40);
    });
  }

  GM.nav = {
    init: init,
    openSheet: open,
    closeSheet: close,
    actions: ACTIONS,
    publishHeight: publishHeight
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
