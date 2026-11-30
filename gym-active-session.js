/* ==========================================================================
   gym-active-session.js
   Полноэкранный режим активной тренировки.

   При старте тренировки пользователя перекидывает в отдельное окно:
   - все упражнения и подходы на одном экране;
   - вес и повторы вводятся в реальном времени;
   - отметка подхода автоматически запускает таймер отдыха;
   - по завершении тренировка пишется в историю (S.workouts).

   Зависимости (все опциональны, есть фолбэки):
     GM.state() / GM.save()      — состояние приложения
     GM.toast(msg)               — всплывающее уведомление
     GM.rest.*                   — общий таймер отдыха (rest-timer.js)
     GM.ui.renderActive()        — перерисовка вкладки «Активная»
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};
  var ROOT_ID = 'gmActiveSession';
  var root = null;
  var tickId = null;
  var restId = null;
  var restLeft = 0;
  var restTotal = 0;

  /* ---------- утилиты ---------- */

  function state() {
    try { return (typeof GM.state === 'function') ? GM.state() : null; } catch (e) { return null; }
  }

  function save() {
    try { if (typeof GM.save === 'function') GM.save(); } catch (e) { /* ignore */ }
  }

  function toast(msg) {
    try {
      if (typeof GM.toast === 'function') { GM.toast(msg); return; }
      if (typeof global.toast === 'function') { global.toast(msg); return; }
    } catch (e) { /* ignore */ }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function mmss(sec) {
    sec = Math.max(0, Math.round(sec));
    return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60);
  }

  function elapsed(iso) {
    var t = Date.parse(iso);
    if (!t) return 0;
    return Math.max(0, Math.floor((Date.now() - t) / 1000));
  }

  function activeWorkout() {
    var S = state();
    return S && S.activeWorkout ? S.activeWorkout : null;
  }

  /* ---------- разметка ---------- */

  function ensureRoot() {
    if (root && document.body.contains(root)) return root;
    root = document.getElementById(ROOT_ID);
    if (root) return root;
    root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'gmas';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Активная тренировка');
    root.hidden = true;
    document.body.appendChild(root);
    return root;
  }

  function render() {
    var aw = activeWorkout();
    var el = ensureRoot();
    if (!aw) {
      el.innerHTML =
        '<div class="gmas-head">' +
          '<div class="gmas-head-main"><h2 class="gmas-title">Тренировка</h2></div>' +
          '<button type="button" class="gmas-x" aria-label="Закрыть" data-gmas="close">✕</button>' +
        '</div>' +
        '<div class="gmas-body"><div class="gmas-empty">Активной тренировки нет.<br>Начните новую из раздела «Тренировка».</div></div>';
      return;
    }

    var totalSets = 0, doneSets = 0, volume = 0;
    (aw.exercises || []).forEach(function (ex) {
      (ex.sets || []).forEach(function (st) {
        totalSets += 1;
        if (st.done) {
          doneSets += 1;
          volume += (Number(st.weight) || 0) * (Number(st.reps) || 0);
        }
      });
    });

    var html =
      '<div class="gmas-head">' +
        '<div class="gmas-head-main">' +
          '<h2 class="gmas-title">' + esc(aw.title || 'Тренировка') + '</h2>' +
          '<div class="gmas-clock" data-gmas="clock">' + mmss(elapsed(aw.startedAt)) +
            ' · ' + doneSets + '/' + totalSets + ' подходов · ' + Math.round(volume) + ' кг</div>' +
        '</div>' +
        '<button type="button" class="gmas-x" aria-label="Закрыть тренировку" data-gmas="close">✕</button>' +
      '</div>' +
      '<div class="gmas-body">' +
        '<div class="gmas-rest" data-gmas="rest" hidden>' +
          '<div class="gmas-rest-ring">' +
            '<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">' +
              '<circle class="track" cx="32" cy="32" r="28" fill="none" stroke-width="6"></circle>' +
              '<circle class="prog" cx="32" cy="32" r="28" fill="none" stroke-width="6" ' +
                'stroke-linecap="round" stroke-dasharray="175.93" stroke-dashoffset="0"></circle>' +
            '</svg>' +
            '<div class="gmas-rest-num" data-gmas="restnum">00:00</div>' +
          '</div>' +
          '<div class="gmas-rest-main">' +
            '<div class="gmas-rest-lbl">Отдых между подходами</div>' +
            '<div class="gmas-rest-btns">' +
              '<button type="button" data-gmas="rest-15">−15 с</button>' +
              '<button type="button" data-gmas="rest+15">+15 с</button>' +
              '<button type="button" class="skip" data-gmas="rest-skip">Пропустить</button>' +
            '</div>' +
          '</div>' +
        '</div>';

    if (!(aw.exercises || []).length) {
      html += '<div class="gmas-empty">В тренировке пока нет упражнений.<br>Добавьте первое, чтобы начать записывать подходы.</div>';
    }

    (aw.exercises || []).forEach(function (ex, ei) {
      html += '<div class="gmas-ex">' +
        '<div class="gmas-ex-head">' +
          '<div class="gmas-ex-name">' +
            '<b>' + esc(ex.name || 'Упражнение') + '</b>' +
            '<div class="gmas-ex-meta">' +
              (ex.reps ? 'Повторы: ' + esc(ex.reps) + ' · ' : '') +
              'Отдых ' + (Number(ex.rest) || 90) + ' с' +
            '</div>' +
          '</div>' +
          '<button type="button" class="gmas-ex-add" data-gmas="addset" data-ei="' + ei + '">+ подход</button>' +
        '</div>';

      (ex.sets || []).forEach(function (st, si) {
        html += '<div class="gmas-set' + (st.done ? ' done' : '') + '">' +
          '<button type="button" class="gmas-set-check" data-gmas="toggle" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Подход ' + (si + 1) + (st.done ? ', выполнен' : ', отметить') + '">' +
            (st.done ? '✓' : (si + 1)) +
          '</button>' +
          '<input class="gmas-inp" type="text" inputmode="decimal" placeholder="кг" ' +
            'value="' + esc(st.weight) + '" data-gmas="weight" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Вес, подход ' + (si + 1) + '">' +
          '<input class="gmas-inp" type="text" inputmode="numeric" placeholder="повт" ' +
            'value="' + esc(st.reps) + '" data-gmas="reps" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Повторы, подход ' + (si + 1) + '">' +
        '</div>';
      });

      html += '</div>';
    });

    html += '</div>' +
      '<div class="gmas-foot">' +
        '<button type="button" data-gmas="addex">+ Упражнение</button>' +
        '<button type="button" class="primary" data-gmas="finish"' + (doneSets ? '' : ' disabled') + '>Завершить</button>' +
      '</div>';

    el.innerHTML = html;
    if (restLeft > 0) paintRest();
  }

  /* ---------- таймер длительности ---------- */

  function startClock() {
    stopClock();
    tickId = setInterval(function () {
      var aw = activeWorkout();
      if (!aw || !root || root.hidden) return;
      var box = root.querySelector('[data-gmas="clock"]');
      if (!box) return;
      var totalSets = 0, doneSets = 0, volume = 0;
      (aw.exercises || []).forEach(function (ex) {
        (ex.sets || []).forEach(function (st) {
          totalSets += 1;
          if (st.done) { doneSets += 1; volume += (Number(st.weight) || 0) * (Number(st.reps) || 0); }
        });
      });
      box.textContent = mmss(elapsed(aw.startedAt)) + ' · ' + doneSets + '/' + totalSets +
        ' подходов · ' + Math.round(volume) + ' кг';
    }, 1000);
  }

  function stopClock() {
    if (tickId) { clearInterval(tickId); tickId = null; }
  }

  /* ---------- таймер отдыха ---------- */

  function paintRest() {
    if (!root) return;
    var box = root.querySelector('[data-gmas="rest"]');
    var num = root.querySelector('[data-gmas="restnum"]');
    var prog = root.querySelector('.gmas-rest-ring .prog');
    if (!box || !num) return;
    if (restLeft <= 0) { box.hidden = true; return; }
    box.hidden = false;
    num.textContent = mmss(restLeft);
    if (prog) {
      var C = 175.93;
      var ratio = restTotal > 0 ? Math.max(0, Math.min(1, restLeft / restTotal)) : 0;
      prog.setAttribute('stroke-dashoffset', String(C * (1 - ratio)));
    }
  }

  function startRest(seconds) {
    restTotal = Math.max(1, Number(seconds) || 90);
    restLeft = restTotal;
    paintRest();
    if (restId) clearInterval(restId);
    restId = setInterval(function () {
      restLeft -= 1;
      if (restLeft <= 0) {
        restLeft = 0;
        clearInterval(restId);
        restId = null;
        paintRest();
        beep();
        return;
      }
      paintRest();
    }, 1000);
  }

  function stopRest() {
    if (restId) { clearInterval(restId); restId = null; }
    restLeft = 0;
    paintRest();
  }

  function beep() {
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate([120, 60, 120]);
      }
    } catch (e) { /* ignore */ }
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
      osc.onended = function () { try { ctx.close(); } catch (e) { /* ignore */ } };
    } catch (e) { /* ignore */ }
  }

  /* ---------- действия ---------- */

  function findSet(ei, si) {
    var aw = activeWorkout();
    if (!aw || !aw.exercises || !aw.exercises[ei]) return null;
    var ex = aw.exercises[ei];
    if (!ex.sets || !ex.sets[si]) return null;
    return { ex: ex, set: ex.sets[si] };
  }

  function toggleSet(ei, si) {
    var found = findSet(ei, si);
    if (!found) return;
    found.set.done = !found.set.done;
    save();
    render();
    if (found.set.done) {
      startRest(Number(found.ex.rest) || 90);
    }
  }

  function setField(ei, si, field, value) {
    var found = findSet(ei, si);
    if (!found) return;
    found.set[field] = value;
    save();
    /* Пересчитываем шапку без полной перерисовки — чтобы не терять фокус. */
    var aw = activeWorkout();
    var box = root && root.querySelector('[data-gmas="clock"]');
    if (aw && box) {
      var totalSets = 0, doneSets = 0, volume = 0;
      (aw.exercises || []).forEach(function (ex) {
        (ex.sets || []).forEach(function (st) {
          totalSets += 1;
          if (st.done) { doneSets += 1; volume += (Number(st.weight) || 0) * (Number(st.reps) || 0); }
        });
      });
      box.textContent = mmss(elapsed(aw.startedAt)) + ' · ' + doneSets + '/' + totalSets +
        ' подходов · ' + Math.round(volume) + ' кг';
    }
  }

  function addSet(ei) {
    var aw = activeWorkout();
    if (!aw || !aw.exercises || !aw.exercises[ei]) return;
    var ex = aw.exercises[ei];
    var last = ex.sets && ex.sets.length ? ex.sets[ex.sets.length - 1] : null;
    ex.sets = ex.sets || [];
    ex.sets.push({
      weight: last ? last.weight : '',
      reps: last ? last.reps : '',
      type: 'work',
      done: false,
      rpe: '',
      note: ''
    });
    save();
    render();
  }

  function addExercise() {
    var aw = activeWorkout();
    if (!aw) return;
    var name = '';
    try { name = global.prompt('Название упражнения', '') || ''; } catch (e) { name = ''; }
    name = String(name).trim();
    if (!name) return;
    aw.exercises = aw.exercises || [];
    aw.exercises.push({
      exId: '',
      name: name,
      muscles: [],
      reps: '8-12',
      rest: 90,
      progression: 'double',
      sets: [
        { weight: '', reps: '', type: 'work', done: false, rpe: '', note: '' },
        { weight: '', reps: '', type: 'work', done: false, rpe: '', note: '' },
        { weight: '', reps: '', type: 'work', done: false, rpe: '', note: '' }
      ]
    });
    save();
    render();
  }

  function finish() {
    var aw = activeWorkout();
    if (!aw) { close(); return; }
    var totalSets = 0, doneSets = 0, volume = 0;
    (aw.exercises || []).forEach(function (ex) {
      (ex.sets || []).forEach(function (st) {
        totalSets += 1;
        if (st.done) { doneSets += 1; volume += (Number(st.weight) || 0) * (Number(st.reps) || 0); }
      });
    });
    if (!doneSets) { toast('Отметьте хотя бы один подход'); return; }

    var S = state();
    if (S) {
      S.workouts = S.workouts || [];
      S.workouts.push({
        id: aw.id || ('w_' + Date.now().toString(36)),
        title: aw.title || 'Тренировка',
        date: aw.date || new Date().toISOString().slice(0, 10),
        startedAt: aw.startedAt,
        finishedAt: new Date().toISOString(),
        durationSec: elapsed(aw.startedAt),
        sets: doneSets,
        totalSets: totalSets,
        volume: Math.round(volume),
        exercises: (aw.exercises || []).map(function (ex) {
          return {
            exId: ex.exId || '',
            name: ex.name || '',
            sets: (ex.sets || []).filter(function (s) { return s.done; }).map(function (s) {
              return { weight: Number(s.weight) || 0, reps: Number(s.reps) || 0, type: s.type || 'work' };
            })
          };
        })
      });
      S.activeWorkout = null;
      save();
    }

    stopRest();
    stopClock();
    close();
    toast('Тренировка сохранена: ' + doneSets + ' подходов, ' + Math.round(volume) + ' кг');
    try {
      if (GM.ui && typeof GM.ui.renderActive === 'function') GM.ui.renderActive();
      if (typeof GM.ui.renderHistoryPane === 'function') GM.ui.renderHistoryPane();
    } catch (e) { /* ignore */ }
  }

  function close() {
    stopRest();
    stopClock();
    if (root) root.hidden = true;
  }

  function open() {
    var el = ensureRoot();
    render();
    el.hidden = false;
    startClock();
    try { el.scrollTop = 0; } catch (e) { /* ignore */ }
  }

  /* ---------- события ---------- */

  function onClick(ev) {
    var t = ev.target;
    while (t && t !== root && !t.getAttribute) t = t.parentNode;
    if (!t || t === root) return;
    var act = t.getAttribute('data-gmas');
    if (!act) return;
    var ei = Number(t.getAttribute('data-ei'));
    var si = Number(t.getAttribute('data-si'));

    if (act === 'close') { close(); return; }
    if (act === 'toggle') { toggleSet(ei, si); return; }
    if (act === 'addset') { addSet(ei); return; }
    if (act === 'addex') { addExercise(); return; }
    if (act === 'finish') { finish(); return; }
    if (act === 'rest+15') { restLeft += 15; restTotal = Math.max(restTotal, restLeft); paintRest(); return; }
    if (act === 'rest-15') { restLeft = Math.max(0, restLeft - 15); paintRest(); return; }
    if (act === 'rest-skip') { stopRest(); return; }
  }

  function onInput(ev) {
    var t = ev.target;
    if (!t || !t.getAttribute) return;
    var act = t.getAttribute('data-gmas');
    if (act !== 'weight' && act !== 'reps') return;
    setField(Number(t.getAttribute('data-ei')), Number(t.getAttribute('data-si')), act, t.value);
  }

  function bind() {
    var el = ensureRoot();
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
  }

  /* ---------- публичный API ---------- */

  GM.activeSession = {
    open: open,
    close: close,
    render: render,
    toggleSet: toggleSet,
    addSet: addSet,
    finish: finish,
    startRest: startRest,
    stopRest: stopRest
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})(window);
