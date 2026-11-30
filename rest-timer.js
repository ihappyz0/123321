/* ==========================================================================
   GymMind · rest-timer.js
   Единый глобальный таймер отдыха.

   Задача: убрать дублирование «отдых 90 секунд» из вкладок и дать один
   компактный плавающий индикатор (пилюля) над нижней панелью.

   • Источник истины — GM.timers (gym-timers.js). Этот модуль НЕ дублирует
     логику отсчёта, а только рисует пилюлю и управляет её видимостью.
   • Длительность по умолчанию берётся из настроек gym (settings.defaultRest),
     фолбэк — 90 секунд. Хардкода в вкладках больше нет.
   • Уважает prefers-reduced-motion, safe-area, aria-live.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  var DEFAULT_REST = 90;
  var pill = null;
  var timeEl = null;
  var labelEl = null;
  var barEl = null;
  var rafId = 0;
  var lastLeft = -1;
  var lastRunning = null;

  function state() {
    return (typeof GM.state === 'function' ? GM.state() : {}) || {};
  }

  function timers() {
    return (GM.timers && typeof GM.timers.startRest === 'function') ? GM.timers : null;
  }

  /* Длительность отдыха по умолчанию — из настроек, без хардкода во вкладках. */
  function defaultRest() {
    var S = state();
    var v = S && S.settings && Number(S.settings.defaultRest);
    if (!v || !isFinite(v) || v < 5) v = DEFAULT_REST;
    return Math.round(v);
  }

  function mmss(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function haptic(ms) {
    try {
      var S = state();
      if (S && S.settings && S.settings.haptics === false) return;
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(ms || 18);
      }
    } catch (e) { /* не критично */ }
  }

  /* ---------- Разметка пилюли (создаётся один раз) ---------- */
  function ensurePill() {
    if (pill && pill.isConnected) return pill;

    pill = document.createElement('div');
    pill.className = 'rest-pill';
    pill.id = 'restPill';
    pill.setAttribute('role', 'status');
    pill.setAttribute('aria-live', 'polite');
    pill.setAttribute('aria-label', 'Таймер отдыха');
    pill.hidden = true;

    pill.innerHTML =
      '<div class="rest-pill-ring" aria-hidden="true">' +
        '<svg viewBox="0 0 44 44"><circle class="rp-track" cx="22" cy="22" r="19"></circle>' +
        '<circle class="rp-fill" cx="22" cy="22" r="19"></circle></svg>' +
        '<span class="rest-pill-time" id="restPillTime">01:30</span>' +
      '</div>' +
      '<div class="rest-pill-body">' +
        '<span class="rest-pill-label" id="restPillLabel">Отдых</span>' +
        '<span class="rest-pill-sub" id="restPillSub">90 с</span>' +
      '</div>' +
      '<div class="rest-pill-actions">' +
        '<button type="button" class="rest-pill-btn" data-rest="-15" aria-label="Минус 15 секунд">−15</button>' +
        '<button type="button" class="rest-pill-btn" data-rest="+15" aria-label="Плюс 15 секунд">+15</button>' +
        '<button type="button" class="rest-pill-btn skip" data-rest="skip" aria-label="Пропустить отдых">✕</button>' +
      '</div>';

    document.body.appendChild(pill);

    timeEl = pill.querySelector('#restPillTime');
    labelEl = pill.querySelector('#restPillLabel');
    barEl = pill.querySelector('.rp-fill');

    pill.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-rest]');
      if (!btn) return;
      var T = timers();
      if (!T) return;
      var act = btn.getAttribute('data-rest');
      haptic(12);
      if (act === 'skip') { T.stopRest(); sync(); }
      else if (typeof T.adjustRest === 'function') { T.adjustRest(Number(act)); sync(); }
    });

    return pill;
  }

  /* ---------- Отрисовка ---------- */
  function paint() {
    var T = timers();
    if (!T || !T.restState) return;
    var st = T.restState;
    var running = !!st.running;
    var left = Number(st.left) || 0;
    var total = Number(st.total) || defaultRest();

    if (!running) {
      if (pill && !pill.hidden) {
        pill.classList.add('is-done');
        /* Даём короткую вспышку «Готово» и прячем. */
        if (labelEl) labelEl.textContent = 'Отдых завершён';
        if (timeEl) timeEl.textContent = '00:00';
        if (barEl) barEl.style.strokeDashoffset = '0';
        global.setTimeout(function () {
          if (pill) { pill.hidden = true; pill.classList.remove('is-done'); }
        }, 900);
      }
      return;
    }

    ensurePill();
    pill.hidden = false;
    pill.classList.remove('is-done');

    if (timeEl) timeEl.textContent = mmss(left);
    if (labelEl) labelEl.textContent = st.label || 'Отдых';
    var sub = pill.querySelector('#restPillSub');
    if (sub) sub.textContent = Math.round(total) + ' с';

    if (barEl) {
      var C = 2 * Math.PI * 19; /* r = 19 */
      var p = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
      barEl.style.strokeDasharray = C.toFixed(2);
      barEl.style.strokeDashoffset = (C * (1 - p)).toFixed(2);
    }

    /* Обратный отсчёт последних 3 секунд — тактильный отклик. */
    if (left !== lastLeft) {
      if (left > 0 && left <= 3) haptic(10);
      lastLeft = left;
    }
  }

  function sync() {
    var T = timers();
    if (!T || !T.restState) return;
    var running = !!T.restState.running;
    if (running !== lastRunning) {
      lastRunning = running;
      lastLeft = -1;
    }
    paint();
  }

  /* Лёгкий цикл обновления: только пока таймер идёт, иначе спим. */
  function loop() {
    var T = timers();
    var running = !!(T && T.restState && T.restState.running);
    if (running) paint();
    rafId = global.setTimeout(loop, running ? 250 : 1000);
  }

  /* ---------- Публичный API ---------- */
  function start(seconds, label) {
    var T = timers();
    if (!T) return false;
    var sec = Number(seconds);
    if (!sec || !isFinite(sec) || sec <= 0) sec = defaultRest();
    T.startRest(Math.round(sec), label || 'Отдых');
    lastRunning = null;
    sync();
    return true;
  }

  function stop() {
    var T = timers();
    if (T && typeof T.stopRest === 'function') T.stopRest();
    sync();
  }

  function adjust(delta) {
    var T = timers();
    if (T && typeof T.adjustRest === 'function') T.adjustRest(Number(delta) || 0);
    sync();
  }

  function isRunning() {
    var T = timers();
    return !!(T && T.restState && T.restState.running);
  }

  function init() {
    ensurePill();
    sync();
    if (!rafId) loop();
    /* Идемпотентность: gym-ui.js тоже зовёт GM.rest.init() при старте.
       Повторная подписка на события создала бы двойные обработчики. */
    if (init._done) return;
    init._done = true;
    /* Перерисовка при возврате из фона — таймер мог уйти вперёд. */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) sync();
    });
    /* Очистка таймера при выгрузке страницы: без утечек setInterval. */
    global.addEventListener('pagehide', function () {
      if (rafId) { global.clearTimeout(rafId); rafId = 0; }
    });
    global.addEventListener('pageshow', function () {
      if (!rafId) loop();
    });
  }

  GM.rest = {
    init: init,
    start: start,
    stop: stop,
    adjust: adjust,
    isRunning: isRunning,
    defaultRest: defaultRest,
    sync: sync
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
