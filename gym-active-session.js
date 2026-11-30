/* ==========================================================================
   gym-active-session.js
   Полноэкранный режим активной тренировки.

   При старте тренировки пользователя перекидывает в отдельное окно:
   - все упражнения и подходы на одном экране;
   - вес и повторы вводятся в реальном времени;
   - отметка подхода автоматически запускает таймер отдыха;
   - по завершении тренировка пишется в историю (S.workouts).

   ВАЖНО (исправлено):
   • Все цвета — только через токены design-system.css (--bg, --surface,
     --text, --accent...). Раньше были хардкод-цвета #f0f9ff/#ffffff,
     из-за чего в тёмной теме окно выглядело «сброшенным» в светлую.
   • Окно можно свернуть кнопкой «Свернуть» — тренировка продолжает идти,
     а вернуться можно кнопкой «Вернуться к тренировке» (плавающая
     пилюля + карточка в разделе «Тренировка» → «Активная»).
   • Шапка/подвал больше не наезжают на контент: сетка flex-колонкой,
     body скроллится, foot — обычный flex-элемент, а не absolute.

   Зависимости (все опциональны, есть фолбэки):
     GM.state() / GM.save()      — состояние приложения
     GM.toast(msg)               — всплывающее уведомление
     GM.ui.renderActive()        — перерисовка вкладки «Активная»
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};
  var ROOT_ID = 'gmActiveSession';
  var PILL_ID = 'gmActivePill';
  var root = null;
  var pill = null;
  var tickId = null;
  var restId = null;
  var restLeft = 0;
  var restTotal = 0;
  var restExName = '';
  var restEndsAt = 0;          /* абсолютная метка окончания отдыха (ms) */
  var LS_KEY = 'gm_active_session_v1';
  var collapsed = false;       /* окно свёрнуто, но тренировка идёт */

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

  /* ---------- персист состояния сессии ----------
     Тренировка должна переживать закрытие окна, перезагрузку страницы
     и уход приложения в фон. Храним метки времени, а не счётчики. */

  function persist() {
    try {
      var aw = activeWorkout();
      if (!aw) { global.localStorage.removeItem(LS_KEY); return; }
      global.localStorage.setItem(LS_KEY, JSON.stringify({
        v: 1,
        collapsed: collapsed,
        restEndsAt: restEndsAt,
        restTotal: restTotal,
        restExName: restExName,
        savedAt: Date.now()
      }));
    } catch (e) { /* приватный режим / квота — молча */ }
  }

  function readPersist() {
    try {
      var raw = global.localStorage.getItem(LS_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      return (o && o.v === 1) ? o : null;
    } catch (e) { return null; }
  }

  function clearPersist() {
    try { global.localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
  }

  /* Остаток отдыха считаем от абсолютной метки, а не декрементом —
     поэтому таймер не «замирает» при сворачивании вкладки. */
  function restRemaining() {
    if (!restEndsAt) return 0;
    return Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000));
  }

  function totals() {
    var aw = activeWorkout();
    var totalSets = 0, doneSets = 0, volume = 0;
    if (!aw) return { totalSets: 0, doneSets: 0, volume: 0 };
    (aw.exercises || []).forEach(function (ex) {
      (ex.sets || []).forEach(function (st) {
        totalSets += 1;
        if (st.done) {
          doneSets += 1;
          volume += (Number(st.weight) || 0) * (Number(st.reps) || 0);
        }
      });
    });
    return { totalSets: totalSets, doneSets: doneSets, volume: volume };
  }

  /* ---------- корень оверлея ---------- */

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

  /* ---------- плавающая пилюля «вернуться к тренировке» ---------- */

  function ensurePill() {
    if (pill && document.body.contains(pill)) return pill;
    pill = document.getElementById(PILL_ID);
    if (pill) return pill;
    pill = document.createElement('button');
    pill.id = PILL_ID;
    pill.type = 'button';
    pill.className = 'gmas-pill';
    pill.hidden = true;
    pill.setAttribute('data-gmas', 'reopen');
    pill.innerHTML =
      '<span class="gmas-pill-dot" aria-hidden="true"></span>' +
      '<span class="gmas-pill-txt">К тренировке</span>' +
      '<span class="gmas-pill-time" data-gmas-pill="time">00:00</span>';
    document.body.appendChild(pill);
    pill.addEventListener('click', function () { open(); });
    return pill;
  }

  function syncPill() {
    var p = ensurePill();
    var aw = activeWorkout();
    var visible = !!aw && (!root || root.hidden);
    p.hidden = !visible;
    if (visible) {
      var t = p.querySelector('[data-gmas-pill="time"]');
      if (t) t.textContent = mmss(elapsed(aw.startedAt));
    }
  }

  /* ---------- разметка ---------- */

  function render() {
    var aw = activeWorkout();
    var el = ensureRoot();

    if (!aw) {
      el.innerHTML =
        '<div class="gmas-head">' +
          '<div class="gmas-head-main">' +
            '<h2 class="gmas-title">Тренировка</h2>' +
            '<div class="gmas-sub">Активной тренировки нет</div>' +
          '</div>' +
          '<button type="button" class="gmas-x" aria-label="Закрыть" data-gmas="close">✕</button>' +
        '</div>' +
        '<div class="gmas-body">' +
          '<div class="gmas-empty">' +
            '<div class="gmas-empty-ico" aria-hidden="true">🏋️</div>' +
            '<p>Активной тренировки нет.<br>Начните новую из раздела «Тренировка».</p>' +
          '</div>' +
        '</div>';
      syncPill();
      return;
    }

    var t = totals();
    var pct = t.totalSets ? Math.round(t.doneSets / t.totalSets * 100) : 0;

    var html =
      '<div class="gmas-head">' +
        '<div class="gmas-head-main">' +
          '<h2 class="gmas-title">' + esc(aw.title || 'Тренировка') + '</h2>' +
          '<div class="gmas-sub">' +
            '<span class="gmas-clock" data-gmas="clock">' + mmss(elapsed(aw.startedAt)) + '</span>' +
            '<span class="gmas-dot" aria-hidden="true">·</span>' +
            '<span data-gmas="sets">' + t.doneSets + '/' + t.totalSets + ' подходов</span>' +
            '<span class="gmas-dot" aria-hidden="true">·</span>' +
            '<span data-gmas="vol">' + Math.round(t.volume) + ' кг</span>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="gmas-min" aria-label="Свернуть тренировку" data-gmas="minimize">' +
          '<span class="gmas-min-ico" aria-hidden="true">⌄</span>' +
        '</button>' +
      '</div>' +

      '<div class="gmas-progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +

      '<div class="gmas-body">' +

        '<div class="gmas-rest" data-gmas="rest" hidden>' +
          '<div class="gmas-rest-ring">' +
            '<svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">' +
              '<circle class="track" cx="36" cy="36" r="31" fill="none" stroke-width="5"></circle>' +
              '<circle class="prog" cx="36" cy="36" r="31" fill="none" stroke-width="5" ' +
                'stroke-linecap="round" stroke-dasharray="194.78" stroke-dashoffset="0"></circle>' +
            '</svg>' +
            '<div class="gmas-rest-num" data-gmas="restnum">00:00</div>' +
          '</div>' +
          '<div class="gmas-rest-main">' +
            '<div class="gmas-rest-lbl">Отдых' + (restExName ? ' · ' + esc(restExName) : '') + '</div>' +
            '<div class="gmas-rest-btns">' +
              '<button type="button" data-gmas="rest-15">−15 с</button>' +
              '<button type="button" data-gmas="rest+15">+15 с</button>' +
              '<button type="button" class="skip" data-gmas="rest-skip">Пропустить</button>' +
            '</div>' +
          '</div>' +
        '</div>';

    if (!(aw.exercises || []).length) {
      html += '<div class="gmas-empty">' +
        '<div class="gmas-empty-ico" aria-hidden="true">➕</div>' +
        '<p>В тренировке пока нет упражнений.<br>Добавьте первое, чтобы записывать подходы.</p>' +
        '</div>';
    }

    (aw.exercises || []).forEach(function (ex, ei) {
      var exDone = 0, exTotal = 0;
      (ex.sets || []).forEach(function (st) { exTotal += 1; if (st.done) exDone += 1; });
      var allDone = exTotal > 0 && exDone === exTotal;

      html += '<section class="gmas-ex' + (allDone ? ' complete' : '') + '">' +
        '<header class="gmas-ex-head">' +
          '<div class="gmas-ex-name">' +
            '<b>' + esc(ex.name || 'Упражнение') + '</b>' +
            '<div class="gmas-ex-meta">' +
              (ex.reps ? esc(ex.reps) + ' повт' : '') +
              (ex.reps ? ' · ' : '') +
              'отдых ' + (Number(ex.rest) || 90) + ' с' +
              ' · <span class="gmas-ex-count">' + exDone + '/' + exTotal + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="gmas-ex-add" data-gmas="addset" data-ei="' + ei + '" ' +
            'aria-label="Добавить подход в ' + esc(ex.name || 'упражнение') + '">+ подход</button>' +
        '</header>' +

        '<div class="gmas-set-head" aria-hidden="true">' +
          '<span></span><span>кг</span><span>повт</span><span></span>' +
        '</div>';

      (ex.sets || []).forEach(function (st, si) {
        html += '<div class="gmas-set' + (st.done ? ' done' : '') + '">' +
          '<button type="button" class="gmas-set-check" data-gmas="toggle" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Подход ' + (si + 1) + (st.done ? ', выполнен' : ', отметить выполненным') + '">' +
            (st.done ? '✓' : (si + 1)) +
          '</button>' +
          '<input class="gmas-inp" type="text" inputmode="decimal" placeholder="—" ' +
            'value="' + esc(st.weight) + '" data-gmas="weight" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Вес, подход ' + (si + 1) + '">' +
          '<input class="gmas-inp" type="text" inputmode="numeric" placeholder="—" ' +
            'value="' + esc(st.reps) + '" data-gmas="reps" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Повторы, подход ' + (si + 1) + '">' +
          '<button type="button" class="gmas-set-del" data-gmas="delset" data-ei="' + ei + '" data-si="' + si + '" ' +
            'aria-label="Удалить подход ' + (si + 1) + '">✕</button>' +
        '</div>';
      });

      html += '</section>';
    });

    html += '</div>' +

      '<div class="gmas-foot">' +
        '<button type="button" class="gmas-foot-ghost" data-gmas="addex">+ Упражнение</button>' +
        '<button type="button" class="gmas-foot-primary" data-gmas="finish"' +
          (t.doneSets ? '' : ' disabled') + '>Завершить</button>' +
      '</div>';

    el.innerHTML = html;
    if (restLeft > 0) paintRest();
    syncPill();
  }

  /* ---------- таймер длительности ---------- */

  function paintHead() {
    var aw = activeWorkout();
    if (!aw) { syncPill(); return; }
    /* Пилюля должна тикать и при свёрнутом окне — обновляем её всегда. */
    syncPill();
    if (!root || root.hidden) return;
    var clock = root.querySelector('[data-gmas="clock"]');
    if (clock) clock.textContent = mmss(elapsed(aw.startedAt));
    var t = totals();
    var sets = root.querySelector('[data-gmas="sets"]');
    if (sets) sets.textContent = t.doneSets + '/' + t.totalSets + ' подходов';
    var vol = root.querySelector('[data-gmas="vol"]');
    if (vol) vol.textContent = Math.round(t.volume) + ' кг';
    var bar = root.querySelector('.gmas-progress i');
    if (bar) bar.style.width = (t.totalSets ? Math.round(t.doneSets / t.totalSets * 100) : 0) + '%';
  }

  function startClock() {
    stopClock();
    tickId = setInterval(paintHead, 1000);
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
    restLeft = restRemaining();
    if (restLeft <= 0) { box.hidden = true; return; }
    box.hidden = false;
    num.textContent = mmss(restLeft);
    if (prog) {
      var C = 194.78;
      var ratio = restTotal > 0 ? Math.max(0, Math.min(1, restLeft / restTotal)) : 0;
      prog.setAttribute('stroke-dashoffset', String(C * (1 - ratio)));
    }
  }

  function startRest(seconds, exName) {
    restTotal = Math.max(1, Number(seconds) || 90);
    restEndsAt = Date.now() + restTotal * 1000;
    restLeft = restTotal;
    restExName = exName || '';
    var lbl = root && root.querySelector('.gmas-rest-lbl');
    if (lbl) lbl.textContent = 'Отдых' + (restExName ? ' · ' + restExName : '');
    paintRest();
    persist();
    if (restId) clearInterval(restId);
    restId = setInterval(function () {
      var left = restRemaining();
      if (left <= 0) {
        restEndsAt = 0;
        restLeft = 0;
        clearInterval(restId);
        restId = null;
        paintRest();
        persist();
        beep();
        return;
      }
      restLeft = left;
      paintRest();
    }, 500);
  }

  function stopRest() {
    if (restId) { clearInterval(restId); restId = null; }
    restLeft = 0;
    restEndsAt = 0;
    restExName = '';
    persist();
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
      startRest(Number(found.ex.rest) || 90, found.ex.name);
    }
  }

  function setField(ei, si, field, value) {
    var found = findSet(ei, si);
    if (!found) return;
    found.set[field] = value;
    save();
    paintHead();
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

  function delSet(ei, si) {
    var aw = activeWorkout();
    if (!aw || !aw.exercises || !aw.exercises[ei]) return;
    var ex = aw.exercises[ei];
    if (!ex.sets || ex.sets.length <= 1) { toast('Должен остаться хотя бы один подход'); return; }
    ex.sets.splice(si, 1);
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
    var t = totals();
    if (!t.doneSets) { toast('Отметьте хотя бы один подход'); return; }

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
        sets: t.doneSets,
        totalSets: t.totalSets,
        volume: Math.round(t.volume),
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
    clearPersist();
    collapsed = false;
    close();
    toast('Тренировка сохранена: ' + t.doneSets + ' подходов, ' + Math.round(t.volume) + ' кг');
    try {
      if (GM.ui && typeof GM.ui.renderActive === 'function') GM.ui.renderActive();
      if (typeof GM.ui.renderHistoryPane === 'function') GM.ui.renderHistoryPane();
    } catch (e) { /* ignore */ }
  }

  /* Свернуть окно — тренировка продолжается, вернуться можно пилюлей. */
  function minimize() {
    collapsed = true;
    if (root) root.hidden = true;
    /* Тикер НЕ останавливаем: он продолжает обновлять пилюлю и таймер. */
    syncPill();
    persist();
    toast('Тренировка идёт — вернуться можно кнопкой «К тренировке»');
  }

  function close() {
    /* Закрытие окна = сворачивание. Тренировка не теряется. */
    minimize();
  }

  function open() {
    var el = ensureRoot();
    collapsed = false;
    render();
    el.hidden = false;
    startClock();
    try { el.scrollTop = 0; } catch (e) { /* ignore */ }
    var body = el.querySelector('.gmas-body');
    if (body) { try { body.scrollTop = 0; } catch (e) { /* ignore */ } }
    syncPill();
    persist();
  }

  function isOpen() {
    return !!(root && !root.hidden);
  }

  /* ---------- восстановление сессии ----------
     Вызывается при загрузке страницы. Если тренировка была активна —
     поднимаем окно (или пилюлю, если оно было свёрнуто) и продолжаем
     таймеры от сохранённых меток времени. */
  function restore() {
    var aw = activeWorkout();
    if (!aw) { clearPersist(); return false; }

    var saved = readPersist();
    if (saved) {
      collapsed = !!saved.collapsed;
      if (saved.restEndsAt && saved.restEndsAt > Date.now()) {
        restEndsAt = saved.restEndsAt;
        restTotal = Number(saved.restTotal) || 90;
        restExName = saved.restExName || '';
        restLeft = restRemaining();
        /* Перезапускаем интервал отдыха, чтобы он досчитал до нуля. */
        if (restId) { clearInterval(restId); restId = null; }
        restId = setInterval(function () {
          var left = restRemaining();
          if (left <= 0) {
            restEndsAt = 0; restLeft = 0;
            clearInterval(restId); restId = null;
            paintRest(); persist(); beep();
            return;
          }
          restLeft = left;
          paintRest();
        }, 500);
      } else {
        restEndsAt = 0; restLeft = 0;
      }
    }

    ensureRoot();
    ensurePill();
    render();

    if (collapsed) {
      if (root) root.hidden = true;
      syncPill();
    } else {
      if (root) root.hidden = false;
    }
    /* Тикер длительности работает всегда, пока есть активная тренировка. */
    startClock();
    syncPill();
    return true;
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
    if (act === 'minimize') { minimize(); return; }
    if (act === 'toggle') { toggleSet(ei, si); return; }
    if (act === 'addset') { addSet(ei); return; }
    if (act === 'delset') { delSet(ei, si); return; }
    if (act === 'addex') { addExercise(); return; }
    if (act === 'finish') { finish(); return; }
    if (act === 'rest+15') {
      if (restEndsAt) restEndsAt += 15000;
      restTotal = Math.max(restTotal, restRemaining());
      paintRest(); persist(); return;
    }
    if (act === 'rest-15') {
      if (restEndsAt) restEndsAt = Math.max(Date.now(), restEndsAt - 15000);
      paintRest(); persist(); return;
    }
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
    ensurePill();
    syncPill();
    /* Тема переключилась — перерисовываем, чтобы токены применились к SVG. */
    global.addEventListener('gm:themechange', function () {
      if (isOpen()) render();
    });
    /* Вернулись во вкладку из фона — пересчитываем таймеры от меток. */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (!activeWorkout()) return;
      if (isOpen()) { paintHead(); paintRest(); }
      syncPill();
    });
    /* Поднимаем сохранённую сессию, если тренировка была активна. */
    restore();
  }

  /* ---------- публичный API ---------- */

  GM.activeSession = {
    open: open,
    close: close,
    minimize: minimize,
    restore: restore,
    isOpen: isOpen,
    render: render,
    syncPill: syncPill,
    toggleSet: toggleSet,
    addSet: addSet,
    delSet: delSet,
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
