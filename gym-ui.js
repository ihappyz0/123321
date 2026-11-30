/* ==========================================================================
   GymMind · gym-ui.js
   Мост между ядром index.html (S, save, toast, switchView) и модулями GM.*,
   плюс новые экраны: Обзор (тренировка дня + чек-ин), Активная тренировка
   (подходы, PR, отдых, замены, блины), Программы, Таймеры, Прогресс,
   Календарь, Профиль/Настройки.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  /* ---------- Мост к ядру ----------
     ВАЖНО: save/toast/renderAll/renderRecovery/renderCalendar/renderWorkout
     объявлены как function declaration внутри IIFE в index.html и в window
     НЕ попадают. Единственный надёжный путь — GM.core.*, который ядро
     публикует явно. global.* оставлен как фолбэк для обратной совместимости. */
  GM.core = GM.core || {};

  function coreFn(name) {
    var c = GM.core && GM.core[name];
    if (typeof c === 'function') return c;
    var g = global[name];
    if (typeof g === 'function') return g;
    return null;
  }
  GM._coreFn = coreFn;

  /* Единственный источник данных для всех GM.*-модулей.
     Порядок загрузки: gym-ui.js (defer) исполняется ДО инлайн-ядра
     index.html, поэтому на момент первого вызова global.S может быть ещё
     не опубликован. Читаем лениво и с фолбэком на GM.core.state(). */
  GM.state = function () {
    if (global.S) return global.S;
    var c = GM.core && GM.core.state;
    if (typeof c === 'function') {
      var s = c();
      if (s) { global.S = s; return s; }
    }
    return {};
  };
  GM.save = function () {
    var fn = coreFn('save');
    if (fn) fn();
  };
  GM.toast = function (m) {
    var fn = coreFn('toast');
    if (fn) fn(m);
  };
  GM.switchView = function (v) {
    /* БАГ (исправлено): coreFn('switchView') ищет функцию в GM.core и в
       global. Ядро публикует её как window.switchView и как
       GM.core.switchView — но GM.core.switchView присваивается в самом
       конце инлайн-скрипта (index.html:4006), а gym-ui.js исполняется
       раньше. Если мост не нашёл функцию, вызов молча проглатывался и
       раздел не переключался. Добавлен прямой фолбэк на window.switchView
       и предупреждение в консоль вместо тишины. */
    var fn = coreFn('switchView');
    if (!fn && typeof global.switchView === 'function') fn = global.switchView;
    if (!fn) {
      if (global.console) console.warn('GM.switchView: ядро ещё не опубликовало switchView');
      return;
    }
    fn(v);
  };
  /* БАГ (исправлено): gym-workout.js вызывает GM.openModal(title, html)
     с ДВУМЯ аргументами, а обёртка принимала один — второй отбрасывался,
     и в модалку уходил только заголовок. Листы «Записать прошедшую
     тренировку» / «Добавить упражнение» открывались пустыми.
     Теперь оба аргумента пробрасываются в ядро. */
  GM.openModal = function (html, maybeHtml) {
    var fn = coreFn('openModal');
    if (!fn && typeof global.openModal === 'function') fn = global.openModal;
    if (!fn) {
      if (global.console) console.warn('GM.openModal: ядро ещё не опубликовало openModal');
      return;
    }
    if (typeof maybeHtml === 'string') fn(html, maybeHtml);
    else fn(html);
  };
  GM.closeModal = function () {
    var fn = coreFn('closeModal');
    if (fn) fn();
  };
  GM.replaceState = function (data) {
    /* GM.state() лениво резолвит живой объект состояния (см. выше),
       поэтому импорт JSON работает независимо от порядка загрузки. */
    var S = GM.state();
    if (!S || !Object.keys(S).length) return;
    Object.keys(S).forEach(function (k) { delete S[k]; });
    Object.keys(data).forEach(function (k) { S[k] = data[k]; });
    GM.save();
    var ra = coreFn('renderAll');
    if (ra) ra();
  };
  GM.waterGoal = function () {
    var S = GM.state();
    return Number(S.profile && S.profile.waterGoal) || 2500;
  };

  var A = function () { return GM.analytics; };
  var P = function () { return GM.programs; };
  var T = function () { return GM.timers; };
  var ST = function () { return GM.settings; };

  function esc(s) { return A().esc(s); }
  function iso(d) { return A().iso(d); }
  function fmt(n) { return A().fmt(n); }
  function fmt1(n) { return A().fmt1(n); }
  /* Удалена неиспользуемая обёртка $(sel, root): в файле она объявлялась,
     но ни разу не вызывалась — весь код работает через el(id). */
  function el(id) { return document.getElementById(id); }

  /* ======================================================================
     1. ОБЗОР: тренировка дня + чек-ин
     ====================================================================== */

  /** Определяет тренировку на сегодня: план → программа → ротация */
  function todayWorkout() {
    var S = GM.state();
    var today = iso();
    var dow = (new Date().getDay() + 6) % 7;

    /* 1) запланированная тренировка на сегодня */
    var planned = (S.plans || []).filter(function (p) { return p.date === today; })[0];
    if (planned) {
      return {
        source: 'plan',
        title: planned.title || 'Тренировка по плану',
        day: planned,
        exercises: planned.exercises || [],
        minutes: planned.minutes || 60,
        focus: planned.focus || []
      };
    }

    /* 2) активная программа из настроек */
    var activeId = S.settings && S.settings.activeProgram;
    var prog = activeId ? P().getProgram(activeId) : null;
    if (prog) {
      var day = P().weekdayOfProgram(prog, new Date());
      if (day) {
        return {
          source: 'program',
          programId: prog.id,
          title: prog.name + ' · ' + day.name,
          day: day,
          exercises: day.exercises || [],
          minutes: day.minutes || 60,
          focus: day.focus || []
        };
      }
    }

    /* 3) ротация по умолчанию — PPL.
       weekdayOfProgram() может вернуть null (день отдыха в программе
       с фиксированными днями), поэтому подстраховываемся первым днём. */
    var fallback = P().getProgram('ppl');
    var fday = (fallback && P().weekdayOfProgram(fallback, new Date())) ||
      (fallback && fallback.days && fallback.days[0]) || null;
    if (!fallback || !fday) {
      return {
        source: 'rest',
        programId: null,
        title: 'День отдыха',
        day: null,
        exercises: [],
        minutes: 0,
        focus: []
      };
    }
    return {
      source: 'rotation',
      programId: fallback.id || 'ppl',
      title: fallback.name + ' · ' + fday.name,
      day: fday,
      exercises: fday.exercises || [],
      minutes: fday.minutes || 60,
      focus: fday.focus || []
    };
  }

  /* Человечек-схема убран: вместо него — читаемые названия групп мышц. */
  var FOCUS_LABELS = {
    chest: 'Грудь',
    lats: 'Спина',
    upperback: 'Верх спины',
    frontdelt: 'Плечи',
    biceps: 'Бицепс',
    triceps: 'Трицепс',
    abs: 'Пресс',
    glutes: 'Ягодицы',
    quads: 'Квадрицепс',
    hams: 'Бицепс бедра',
    calves: 'Икры',
    cardio: 'Кардио'
  };

  /* Чипы групп мышц. inline=true — без обёртки, чтобы вписать в строку метрик. */
  function focusChips(focus, inline) {
    focus = focus || [];
    if (!focus.length) return '';
    var h = '';
    focus.forEach(function (k) {
      var label = FOCUS_LABELS[k] || k;
      h += '<span class="gtc-focus-chip">' + esc(label) + '</span>';
    });
    return inline ? h : '<div class="gtc-focus">' + h + '</div>';
  }

  /* Кольцо недели: сколько тренировок закрыто из цели. */
  function weekRing(count, target) {
    target = Math.max(1, Number(target) || 4);
    var pct = Math.max(0, Math.min(1, count / target));
    var r = 15;
    var c = 2 * Math.PI * r;
    var off = c * (1 - pct);
    return '<div class="gtc-ring" role="img" aria-label="' + count + ' из ' + target + ' тренировок за неделю">' +
      '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="4"/>' +
      '<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 20 20)"/>' +
      '</svg>' +
      '<b>' + count + '<i>/' + target + '</i></b>' +
      '</div>';
  }

  function renderTodayCard() {
    var box = el('gmTodayCard');
    if (!box) return;
    var S = GM.state();
    var tw = todayWorkout();
    var active = S.activeWorkout;
    var weekCount = weekWorkouts();
    var target = Number(S.profile && S.profile.perWeek) || 4;

    /* 1. Тренировка уже идёт */
    if (active && active.startedAt) {
      var startedAt = String(active.startedAt).slice(11, 16);
      box.innerHTML =
        '<div class="gtc-head">' +
        '<span class="gtc-kicker is-live">● Идёт тренировка</span>' +
        weekRing(weekCount, target) +
        '</div>' +
        '<div class="gtc-title">' + esc(active.title || 'Активная тренировка') + '</div>' +
        '<div class="gtc-meta">' +
        '<span>🏋 ' + (active.exercises || []).length + ' упр.</span>' +
        (startedAt ? '<span>⏱ ' + esc(startedAt) + '</span>' : '') +
        '</div>' +
        '<div class="gtc-actions">' +
        '<button class="btn" onclick="GM.ui.openWorkoutTab(\'active\')">▶ Продолжить</button>' +
        '<button class="btn ghost" onclick="GM.ui.finishActive()">Завершить</button>' +
        '</div>';
      return;
    }

    var done = weekCount >= target;

    /* 2. День отдыха */
    var isRest = tw.source === 'rest' || !tw.exercises || !tw.exercises.length;
    if (isRest) {
      box.innerHTML =
        '<div class="gtc-head">' +
        '<span class="gtc-kicker is-rest">☾ День отдыха</span>' +
        weekRing(weekCount, target) +
        '</div>' +
        '<div class="gtc-title">' + esc(tw.title || 'Восстановление') + '</div>' +
        '<div class="gtc-meta">' +
        '<span>💤 Сон и лёгкая активность</span>' +
        '<span>🚶 Прогулка 20–30 мин</span>' +
        '</div>' +
        '<div class="gtc-actions">' +
        '<button class="btn ghost" type="button" onclick="GM.workout.openPrograms()">📋 Программы</button>' +
        '</div>';
      return;
    }

    /* 3. Обычный тренировочный день */
    box.innerHTML =
      '<div class="gtc-head">' +
      '<span class="gtc-kicker' + (done ? ' is-done' : '') + '">' +
      (done ? '✓ Неделя закрыта' : 'Сегодня по плану') +
      '</span>' +
      weekRing(weekCount, target) +
      '</div>' +
      '<div class="gtc-title">' + esc(tw.title) + '</div>' +
      '<div class="gtc-meta">' +
      '<span>⏱ ~' + tw.minutes + ' мин</span>' +
      '<span>🏋 ' + tw.exercises.length + ' упр.</span>' +
      focusChips(tw.focus, true) +
      '</div>' +
      '<div class="gtc-actions">' +
      '<button class="btn" type="button" onclick="GM.ui.startToday()">▶ Начать</button>' +
      '<button class="btn ghost" type="button" onclick="GM.workout.openPrograms()">Программы</button>' +
      '</div>';
  }

  function weekWorkouts() {
    var S = GM.state();
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var dow = (now.getDay() + 6) % 7;
    var monday = new Date(now); monday.setDate(now.getDate() - dow);
    var from = iso(monday);
    return (S.workouts || []).filter(function (w) { return (w.date || '') >= from; }).length;
  }

  /* ---------- Чек-ин ---------- */
  function renderCheckin() {
    var box = el('gmCheckin');
    if (!box) return;
    var S = GM.state();
    var today = iso();
    var c = (S.checkins || {})[today];

    // Обновляем сводку в свёрнутой карточке
    var summary = el('gmCheckinSummary');
    var openBtn = el('gmCheckinOpenBtn');
    if (summary) {
      var num = function (v) { return '<b class="num">' + esc(String(v == null || v === '' ? '—' : v)) + '</b>'; };
      if (c) {
        summary.innerHTML =
          'Сон ' + num(c.sleep) + ' ч · энергия ' + num(c.energy) + '/5 · восстановление ' + num(c.recovery) + '/5';
      } else {
        summary.innerHTML = 'Сон, энергия, восстановление — ' + num(10) + ' секунд';
      }
    }
    if (openBtn) openBtn.textContent = c ? 'Изменить' : 'Заполнить';

    if (c) {
      box.innerHTML =
        '<div class="gm-checkin-done">✓ Чек-ин за сегодня заполнен</div>' +
        '<div class="gm-checkin">' +
        /* `|| '—'` превращал честный 0 часов сна в прочерк — используем
           проверку на null/undefined. */
        '<div class="gm-checkin-row"><label>Сон</label><div style="font-size:13px;font-weight:700">' + (c.sleep == null ? '—' : c.sleep) + ' ч</div></div>' +
        '<div class="gm-checkin-row"><label>Энергия</label><div style="font-size:13px;font-weight:700">' + (c.energy == null ? '—' : c.energy) + ' / 5</div></div>' +
        '<div class="gm-checkin-row"><label>Восстановление</label><div style="font-size:13px;font-weight:700">' + (c.recovery == null ? '—' : c.recovery) + ' / 5</div></div>' +
        (c.note ? '<div class="gm-checkin-row"><label>Заметка</label><div style="font-size:12px;color:var(--muted)">' + esc(c.note) + '</div></div>' : '') +
        '<button class="btn ghost" onclick="GM.ui.editCheckin()">Изменить</button>' +
        '</div>';
      return;
    }

    var draft = GM.ui._checkinDraft || { sleep: 7, energy: 3, recovery: 3, note: '' };
    var scale = function (name, val) {
      var h = '<div class="gm-scale">';
      for (var i = 1; i <= 5; i++) {
        h += '<button type="button" class="' + (val === i ? 'on' : '') + '" onclick="GM.ui.setCheckin(\'' + name + '\',' + i + ')">' + i + '</button>';
      }
      return h + '</div>';
    };
    box.innerHTML =
      '<div class="gm-checkin">' +
      '<div class="gm-checkin-row"><label>Сон, часов</label>' +
      '<div class="gm-stepper"><button type="button" onclick="GM.ui.setCheckin(\'sleep\',' + (draft.sleep - 1) + ')">−</button>' +
      '<input type="text" inputmode="numeric" value="' + esc(draft.sleep) + '" onchange="GM.ui.setCheckin(\'sleep\', this.value)">' +
      '<button type="button" onclick="GM.ui.setCheckin(\'sleep\',' + (draft.sleep + 1) + ')">+</button></div></div>' +
      '<div class="gm-checkin-row"><label>Энергия</label>' + scale('energy', draft.energy) + '</div>' +
      '<div class="gm-checkin-row"><label>Восстановление / крепатура</label>' + scale('recovery', draft.recovery) + '</div>' +
      '<div class="gm-checkin-row"><label>Заметка дня</label>' +
      '<input type="text" value="' + esc(draft.note) + '" placeholder="Как самочувствие?" oninput="GM.ui.setCheckin(\'note\', this.value)"></div>' +
      '<button class="btn" onclick="GM.ui.saveCheckin()">Сохранить чек-ин</button>' +
      '</div>';
  }

  /* Открывает чек-ин в шторке (bottom sheet) */
  function openCheckinSheet() {
    if (typeof window.openSheet !== 'function') {
      // Fallback: раскрываем карточку на месте
      var box = el('gmCheckin');
      if (box) box.removeAttribute('hidden');
      return;
    }
    var S = GM.state();
    var today = iso();
    var c = (S.checkins || {})[today];
    var draft = c ? { sleep: c.sleep || 7, energy: c.energy || 3, recovery: c.recovery || 3, note: c.note || '' } : (GM.ui._checkinDraft || { sleep: 7, energy: 3, recovery: 3, note: '' });
    GM.ui._checkinDraft = draft;

    var scaleHtml = function (name, val) {
      var h = '<div class="gm-scale" role="radiogroup" aria-label="Оценка 1–5">';
      for (var i = 1; i <= 5; i++) {
        h += '<button type="button" role="radio" aria-checked="' + (val === i ? 'true' : 'false') +
          '" data-scale="' + name + '" data-val="' + i + '" class="' + (val === i ? 'on' : '') + '">' + i + '</button>';
      }
      return h + '</div>';
    };

    var body =
      /* draft.sleep приходит из localStorage и из GM.ui.setCheckin, где
         допускается любое число. Без esc() кавычка в значении рвала
         атрибут value и ломала всю шторку чек-ина. */
      '<div class="gm-sheet-field"><label for="ciSleep">Сон, часов</label>' +
      '<input id="ciSleep" type="number" inputmode="numeric" min="0" max="16" step="0.5" value="' + esc(draft.sleep) + '" /></div>' +
      '<div class="gm-sheet-field"><label>Энергия (1–5)</label>' + scaleHtml('energy', draft.energy) + '</div>' +
      '<div class="gm-sheet-field"><label>Восстановление (1–5)</label>' + scaleHtml('recovery', draft.recovery) + '</div>' +
      '<div class="gm-sheet-field"><label for="ciNote">Заметка дня</label>' +
      '<input id="ciNote" type="text" value="' + esc(draft.note || '') + '" placeholder="Как самочувствие?" /></div>' +
      '<div class="gm-sheet-actions">' +
      '<button type="button" class="btn ghost" data-act="cancel">Отмена</button>' +
      '<button type="button" class="btn primary" data-act="save">Сохранить</button>' +
      '</div>';

    window.openSheet({
      title: '🌙 Ежедневный чек-ин',
      body: body,
      onMount: function (panel) {
        panel.querySelectorAll('[data-scale]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var name = btn.getAttribute('data-scale');
            var val = parseInt(btn.getAttribute('data-val'), 10);
            draft[name] = val;
            panel.querySelectorAll('[data-scale="' + name + '"]').forEach(function (b) {
              var isOn = parseInt(b.getAttribute('data-val'), 10) === val;
              b.classList.toggle('on', isOn);
              b.setAttribute('aria-checked', isOn ? 'true' : 'false');
            });
          });
        });
        panel.querySelector('[data-act="cancel"]').addEventListener('click', window.closeSheet);
        panel.querySelector('[data-act="save"]').addEventListener('click', function () {
          var sleep = parseFloat(panel.querySelector('#ciSleep').value);
          if (!isFinite(sleep) || sleep < 0) sleep = 0;
          if (sleep > 16) sleep = 16;
          var note = panel.querySelector('#ciNote').value.trim();
          var S2 = GM.state();
          S2.checkins = S2.checkins || {};
          S2.checkins[today] = { sleep: sleep, energy: draft.energy, recovery: draft.recovery, note: note, at: new Date().toISOString() };
          if (typeof GM.save === 'function') GM.save();
          GM.ui._checkinDraft = null;
          window.closeSheet();
          renderCheckin();
          if (typeof window.toast === 'function') window.toast('Чек-ин сохранён');
        });
      }
    });
  }

  /* ======================================================================
     2. АКТИВНАЯ ТРЕНИРОВКА
     ====================================================================== */

  /* Возвращает активную тренировку, создавая её из сегодняшнего плана,
     если пользователь нажал «Начать» без явного выбора программы. */
  function ensureActiveOrStart() {
    var S = GM.state();
    if (S.activeWorkout) return S.activeWorkout;
    var tw = todayWorkout();
    if (!tw || !tw.exercises || !tw.exercises.length) return null;
    startWorkoutFrom(tw);
    return GM.state().activeWorkout;
  }

  function startWorkoutFrom(def) {
    var S = GM.state();
    if (!def || typeof def !== 'object') {
      GM.toast('Нет тренировки на сегодня — выберите программу');
      return null;
    }
    var now = new Date();
    var exercises = (def.exercises || []).map(function (ex) {
      var exId = ex.id || ex.exId || '';
      var meta = exId ? P().getExercise(exId) : null;
      var setsCount = Number(ex.sets) || 3;
      var sets = [];
      for (var i = 0; i < setsCount; i++) {
        sets.push({ weight: '', reps: '', type: ex.type === 'time' ? 'time' : 'work', done: false, rpe: '', note: '' });
      }
      return {
        exId: exId,
        name: ex.name || (meta ? meta.name : 'Упражнение'),
        muscles: meta ? meta.m : [],
        reps: ex.reps || '8-12',
        rest: Number(ex.rest) || 90,
        progression: ex.progression || 'double',
        sets: sets
      };
    });
    S.activeWorkout = {
      id: 'aw_' + Date.now().toString(36),
      title: def.title || 'Тренировка',
      startedAt: now.toISOString(),
      date: iso(now),
      exercises: exercises,
      source: def.source || 'manual'
    };
    GM.save();
    prefillsFromHistory(S.activeWorkout);
    GM.save();
    renderActive();
    renderTodayCard();
    /* Перекидываем в полноэкранный режим активной тренировки:
       подходы в реальном времени + таймер отдыха.
       Окно можно свернуть — тогда снизу появится пилюля «К тренировке». */
    if (GM.activeSession && typeof GM.activeSession.open === 'function') {
      GM.activeSession.open();
    } else {
      GM.toast('Тренировка начата — поехали!');
    }
    return S.activeWorkout;
  }

  /** Автозаполнение весов/повторов из прошлого раза */
  function prefillsFromHistory(aw) {
    var sets = A().allSets();
    (aw.exercises || []).forEach(function (ex) {
      var key = ex.exId || ex.name;
      var hist = sets.filter(function (s) { return (s.exId || s.exName) === key && s.type !== 'warm'; });
      if (!hist.length) return;
      var lastDate = hist[hist.length - 1].date;
      var lastSets = hist.filter(function (s) { return s.date === lastDate; });
      ex.prev = lastSets.map(function (s) { return { weight: s.weight, reps: s.reps }; });
      ex.prevLabel = 'Прошлый раз: ' + lastSets.map(function (s) { return s.weight + '×' + s.reps; }).join(', ');
      /* подставляем в пустые поля */
      var best = lastSets.reduce(function (a, b) { return (b.weight * b.reps > a.weight * a.reps) ? b : a; }, lastSets[0]);
      ex.sets.forEach(function (st, i) {
        if (st.weight === '' || st.weight == null) {
          var src = lastSets[i] || best;
          st.weight = src.weight || '';
          st.reps = src.reps || '';
        }
      });
      var target = P().nextTarget(best.weight, best.reps, ex.progression, ex.reps);
      ex.target = target;
    });
  }

  function renderActive() {
    var box = el('gmActivePane');
    if (!box) return;
    var S = GM.state();
    var aw = S.activeWorkout;
    if (!aw) {
      /* БАГ (исправлено): раньше пустое состояние отправляло пользователя
         «в Обзор» и предлагало две кнопки, дублирующие подтабы сверху
         («Тренировка дня» = пресеты, «Программы» = подтаб). Теперь текст
         объясняет ситуацию, а кнопки ведут на существующие обработчики
         быстрого старта — без перехода в другой раздел. */
      box.innerHTML =
        '<div class="gm-empty">' +
        '<div class="gm-empty-ico" aria-hidden="true">🏋️</div>' +
        '<p>Активной тренировки нет.<br>Начните новую или выберите готовую программу.</p>' +
        '<div class="gm-empty-actions">' +
        '<button type="button" class="btn" onclick="GM.workout.startBlank()">➕ Начать тренировку</button>' +
        '<button type="button" class="btn ghost" onclick="GM.workout.openPrograms()">📋 Выбрать программу</button>' +
        '</div></div>';
      return;
    }

    var totalSets = 0, doneSets = 0, volume = 0;
    aw.exercises.forEach(function (ex) {
      ex.sets.forEach(function (st) {
        totalSets += 1;
        if (st.done) {
          doneSets += 1;
          volume += (Number(st.weight) || 0) * (Number(st.reps) || 0);
        }
      });
    });

    var html = '<div class="card" style="margin-bottom:12px">' +
      '<h3><span class="ico">🔥</span> ' + esc(aw.title) + '</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 10px">Подходов: ' + doneSets + '/' + totalSets + ' · Объём: ' + fmt(volume) + ' кг</div>' +
      '<div class="bar" style="height:7px"><i style="width:' + (totalSets ? (doneSets / totalSets * 100) : 0) + '%"></i></div>' +
      '<div class="gm-active-actions">' +
      /* Возврат в полноэкранный режим: тренировка продолжает идти,
         даже если пользователь свернул окно или ушёл в другой раздел. */
      '<button class="btn" onclick="GM.activeSession.open()">▶ Вернуться к тренировке</button>' +
      '<button class="btn ghost" onclick="GM.ui.finishActive()">✓ Завершить тренировку</button>' +
      '<button class="btn ghost" onclick="GM.ui.addExerciseToActive()">+ Упражнение</button>' +
      '<button class="btn ghost btn-danger" onclick="GM.ui.cancelActive()">✕ Отменить</button>' +
      '</div></div>';

    aw.exercises.forEach(function (ex, ei) {
      var meta = ex.exId ? P().getExercise(ex.exId) : null;
      html += '<div class="gm-ex-card">' +
        '<header><div style="min-width:0">' +
        '<b>' + esc(ex.name) + '</b>' +
        '<div class="ec-meta">' + (ex.reps ? 'Повторы: ' + esc(ex.reps) + ' · ' : '') + 'Отдых ' + ex.rest + 'с' +
        (ex.target && ex.target.hint ? ' · ' + esc(ex.target.hint) : '') + '</div>' +
        '</div><div class="ec-actions">' +
        '<button class="btn ghost" onclick="GM.ui.swapExercise(' + ei + ')">🔄</button>' +
        '<button class="btn ghost" onclick="GM.ui.addSet(' + ei + ')">+ подход</button>' +
        '</div></header>';

      ex.sets.forEach(function (st, si) {
        var badge = setBadge(st.type);
        html += '<div class="gm-set-row' + (st.done ? ' done' : '') + '">' +
          '<button class="sr-check" onclick="GM.ui.toggleSet(' + ei + ',' + si + ')">' + (st.done ? '✓' : si + 1) + '</button>' +
          '<div class="sr-fields">' +
          (ex.prevLabel ? '<div class="sr-prev">' + esc(ex.prevLabel) + '</div>' : '') +
          '<div class="gm-stepper"><button type="button" onclick="GM.ui.stepSet(' + ei + ',' + si + ',\'weight\',-2.5)">−</button>' +
          '<input type="text" inputmode="decimal" value="' + esc(st.weight) + '" placeholder="кг" onchange="GM.ui.setSet(' + ei + ',' + si + ',\'weight\',this.value)">' +
          '<button type="button" onclick="GM.ui.stepSet(' + ei + ',' + si + ',\'weight\',2.5)">+</button></div>' +
          '<div class="gm-stepper"><button type="button" onclick="GM.ui.stepSet(' + ei + ',' + si + ',\'reps\',-1)">−</button>' +
          '<input type="text" inputmode="numeric" value="' + esc(st.reps) + '" placeholder="повт" onchange="GM.ui.setSet(' + ei + ',' + si + ',\'reps\',this.value)">' +
          '<button type="button" onclick="GM.ui.stepSet(' + ei + ',' + si + ',\'reps\',1)">+</button></div>' +
          '</div>' +
          '<div class="sr-tools">' +
          '<button class="sr-badge ' + badge.cls + '" onclick="GM.ui.cycleSetType(' + ei + ',' + si + ')">' + badge.label + '</button>' +
          '<button class="btn ghost" onclick="GM.ui.openPlates(' + ei + ',' + si + ')">⚖️</button>' +
          '<button class="btn ghost" onclick="GM.ui.setRPE(' + ei + ',' + si + ')">RPE' + (st.rpe ? ' ' + esc(st.rpe) : '') + '</button>' +
          '</div></div>';
      });
      html += '</div>';
    });

    box.innerHTML = html;
  }

  function setBadge(type) {
    var map = {
      warm: { label: 'W', cls: 'warm' },
      work: { label: 'Рабочий', cls: '' },
      drop: { label: 'D', cls: 'drop' },
      rp: { label: 'RP', cls: 'rp' },
      ss: { label: 'SS', cls: 'ss' },
      time: { label: '⏱', cls: 'time' },
      lr: { label: 'L/R', cls: 'lr' }
    };
    return map[type] || map.work;
  }

  var TYPE_CYCLE = ['work', 'warm', 'drop', 'rp', 'ss', 'time', 'lr'];

  /* ======================================================================
     3. ПРОГРАММЫ
     ====================================================================== */
  function renderProgramsPane() {
    var box = el('gmProgramsPane');
    if (!box) return;
    var S = GM.state();
    var activeId = S.settings && S.settings.activeProgram;
    var html = '';

    P().PROGRAMS.forEach(function (p) {
      var isActive = activeId === p.id;
      html += '<div class="card" style="margin-bottom:11px' + (isActive ? ';border-color:rgba(45,212,191,.45)' : '') + '">' +
        '<h3><span class="ico">📋</span> ' + esc(p.name) + (isActive ? ' <span style="color:#5eead4;font-size:10px">● активна</span>' : '') + '</h3>' +
        '<div class="kpi-sub" style="margin:4px 0 8px">' + esc(p.desc) + '</div>' +
        '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:9px">' +
        '<span class="chip">' + esc(p.level) + '</span>' +
        '<span class="chip">' + p.perWeek + '×/нед</span>' +
        '<span class="chip">' + (p.rotation ? 'Ротация A→B→C' : 'По дням недели') + '</span>' +
        '</div>';
      p.days.forEach(function (d) {
        html += '<div style="padding:7px 0;border-top:1px solid var(--line)">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<b style="font-size:12px">' + esc(d.name) + '</b>' +
          '<span style="color:var(--muted);font-size:10.5px">~' + d.minutes + ' мин</span></div>' +
          '<div style="color:var(--muted);font-size:10.5px;margin-top:2px">' + d.exercises.map(function (e) { return esc(P().exName(e.id)); }).join(' · ') + '</div>' +
          '</div>';
      });
      html += '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' +
        '<button class="btn" onclick="GM.ui.startProgram(\'' + p.id + '\')">▶ Запустить</button>' +
        '<button class="btn ghost" onclick="GM.ui.setActiveProgram(\'' + p.id + '\')">' + (isActive ? '✓ Активна' : 'Сделать активной') + '</button>' +
        '</div></div>';
    });

    /* свои программы */
    var custom = S.customPrograms || [];
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🧩</span> Мои программы</h3>';
    if (!custom.length) {
      html += '<div class="gm-empty">Своих программ пока нет. Соберите тренировку под свой зал и график.</div>';
    } else {
      custom.forEach(function (cp, i) {
        html += '<div style="padding:8px 0;border-bottom:1px solid var(--line)">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<b style="font-size:12.5px">' + esc(cp.name) + '</b>' +
          '<button class="btn ghost" style="min-height:30px;padding:4px 8px;font-size:10.5px" onclick="GM.ui.deleteCustomProgram(' + i + ')">Удалить</button></div>' +
          '<div style="color:var(--muted);font-size:10.5px;margin-top:2px">' + (cp.exercises || []).length + ' упражнений · ' + esc(cp.mode === 'rotation' ? 'Ротация' : 'По дням') + '</div>' +
          '<button class="btn" style="margin-top:7px" onclick="GM.ui.startCustomProgram(' + i + ')">▶ Запустить</button>' +
          '</div>';
      });
    }
    html += '<button class="btn ghost" style="margin-top:10px" onclick="GM.ui.openCustomProgramForm()">+ Создать программу</button></div>';

    box.innerHTML = html;
  }

  /* ======================================================================
     4. ТАЙМЕРЫ
     ====================================================================== */
  function renderTimersPane() {
    var box = el('gmTimersPane');
    if (!box) return;
    var modes = T().MODES;
    var html = '<div class="card" style="margin-bottom:11px"><h3><span class="ico">⏱</span> Спец-таймеры</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 10px">Полноэкранный режим с отсчётом 3-2-1, звуком и вибрацией.</div>' +
      '<div class="quick-grid">';
    Object.keys(modes).forEach(function (k) {
      html += '<button class="quick-action" onclick="GM.ui.openTimer(\'' + k + '\')">' +
        '<span class="qa-ico">' + (k === 'rest' ? '😮‍💨' : k === 'circuit' ? '🔁' : k === 'amrap' ? '🔥' : k === 'emom' ? '⏰' : k === 'tabata' ? '⚡' : '🏃') + '</span>' +
        '<span><b>' + esc(modes[k].name) + '</b><small>' + esc(modes[k].desc) + '</small></span></button>';
    });
    html += '</div></div>';

    /* Длительность отдыха настраивается в разделе «Профиль и настройки»,
       а сам отсчёт живёт в единой плавающей пилюле (rest-timer.js).
       Здесь оставляем только быстрый запуск — без дублирования настроек. */
    var restSec = (GM.rest && typeof GM.rest.defaultRest === 'function')
      ? GM.rest.defaultRest()
      : (Number(GM.state().settings && GM.state().settings.defaultRest) || 90);
    html += '<div class="card"><h3><span class="ico">😮‍💨</span> Отдых между подходами</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 10px">Сейчас по умолчанию <b>' + restSec + ' с</b>. ' +
      'Таймер запускается автоматически при отметке подхода и показывается плавающей пилюлей над нижней панелью. ' +
      'Изменить длительность можно в разделе «Профиль и настройки».</div>' +
      '<div class="btn-row">' +
        '<button class="btn" type="button" onclick="GM.ui.startRestNow()">▶ Запустить отдых сейчас</button>' +
        '<button class="btn ghost" type="button" onclick="GM.ui.setDefaultRest(-15)" aria-label="Уменьшить отдых на 15 секунд">−15 с</button>' +
        '<button class="btn ghost" type="button" onclick="GM.ui.setDefaultRest(15)" aria-label="Увеличить отдых на 15 секунд">+15 с</button>' +
      '</div>' +
      '</div>';

    box.innerHTML = html;
  }

  /* ======================================================================
     5. ПРОГРЕСС
     ====================================================================== */
  function renderProgressPane() {
    var box = el('gmProgressPane');
    if (!box) return;
    var S = GM.state();
    var bodyweight = Number(S.profile && S.profile.weight) || 0;
    var sex = (S.profile && S.profile.sex) || 'm';

    /* --- блок 1: сила --- */
    var tracked = A().trackedExercises();
    var selKey = GM.ui._selExercise || (tracked[0] && tracked[0].key) || '';
    var hist = selKey ? A().exerciseHistory(selKey) : [];
    var points = hist.map(function (h) { return { label: A().shortDate(h.date), value: h.oneRM }; });
    var prs = A().personalRecords();

    var html = '<div class="card" style="margin-bottom:11px"><h3><span class="ico">💪</span> Сила и рекорды</h3>';
    if (!tracked.length) {
      html += '<div class="gm-empty">Пока нет данных. Завершите первую тренировку — график 1RM появится автоматически.</div>';
    } else {
      html += '<div class="field" style="margin-bottom:10px"><label>Упражнение</label><select onchange="GM.ui.selectExercise(this.value)">';
      tracked.forEach(function (t) {
        html += '<option value="' + esc(t.key) + '"' + (t.key === selKey ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.count + ')</option>';
      });
      html += '</select></div>';
      html += '<div class="kpi-sub" style="margin-bottom:6px">Расчётный 1RM по формуле Эпли</div>';
      html += A().lineChart(points, { color: '#2dd4bf', aria: 'График 1RM' });

      /* уровни силы */
      var lv = P().strengthLevel(selKey, hist.length ? hist[hist.length - 1].oneRM : 0, bodyweight, sex);
      if (lv) {
        html += '<div style="margin-top:12px;padding:10px;border-radius:12px;background:rgba(45,212,191,.08);border:1px solid rgba(45,212,191,.22)">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
          '<b style="font-size:12.5px">Уровень силы</b>' +
          '<span class="lv-badge lv-' + (lv.level + 1) + '" style="padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800">' + esc(lv.name) + '</span></div>' +
          '<div class="kpi-sub" style="margin-top:5px">' + fmt1(lv.ratio) + '× веса тела' +
          (lv.next ? ' · до «' + esc(lv.nextName) + '» нужно ' + fmt1(lv.next) + ' кг' : ' · максимум достигнут') + '</div></div>';
      }
    }
    html += '</div>';

    /* PR таблица */
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🏆</span> Личные рекорды</h3>';
    if (!prs.length) {
      html += '<div class="gm-empty">Рекорды фиксируются автоматически при отметке подхода.</div>';
    } else {
      html += '<div class="gm-table-wrap"><table class="gm-table"><thead><tr><th>Упражнение</th><th>Вес</th><th>Повт</th><th>1RM</th><th>Дата</th></tr></thead><tbody>';
      prs.slice(0, 15).forEach(function (p) {
        html += '<tr><td>' + esc(p.name) + '</td><td class="num">' + fmt1(p.weight) + '</td><td class="num">' + p.reps + '</td><td class="num">' + fmt1(p.oneRM) + '</td><td>' + esc(p.date) + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    /* --- блок 2: объём --- */
    var weeks = A().weeklyVolume(8);
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">📊</span> Объём по неделям</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 8px">Тоннаж всех подходов, кг</div>' +
      A().barChart(weeks.map(function (w) { return { label: w.label, value: w.volume, short: w.volume > 999 ? Math.round(w.volume / 1000) + 'т' : w.volume }; }), { color: '#8b5cf6', aria: 'Тоннаж по неделям' });

    var ms = A().muscleSets(7);
    var mItems = P().MUSCLES.filter(function (m) { return m.id !== 'cardio'; }).map(function (m) {
      return { label: m.short.slice(0, 5), value: ms[m.id] || 0, short: String(ms[m.id] || 0) };
    }).filter(function (i) { return i.value > 0; });
    html += '<div class="kpi-sub" style="margin:12px 0 6px">Подходы по мышцам за 7 дней</div>';
    html += mItems.length ? A().barChart(mItems, { color: '#2dd4bf', aria: 'Подходы по мышцам' }) : '<div class="gm-empty">Нет подходов за последнюю неделю.</div>';
    html += '</div>';

    /* --- блок 3: тело --- */
    var ws = A().weightSeries();
    var targetW = Number(S.profile && S.profile.targetWeight) || 0;
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">⚖️</span> Вес тела</h3>';
    if (!ws.length) {
      html += '<div class="gm-empty">Добавьте первое взвешивание — покажу динамику и среднее за 7 дней.</div>';
    } else {
      var last = ws[ws.length - 1];
      var delta = ws.length > 1 ? last.kg - ws[0].kg : 0;
      html += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:8px">' +
        '<div><div class="kpi-sub">Сейчас</div><div style="font-size:20px;font-weight:850">' + fmt1(last.kg) + ' кг</div></div>' +
        '<div><div class="kpi-sub">Среднее 7д</div><div style="font-size:20px;font-weight:850">' + fmt1(last.avg) + ' кг</div></div>' +
        '<div><div class="kpi-sub">Δ за период</div><div style="font-size:20px;font-weight:850;color:' + (delta <= 0 ? '#34d399' : '#fbbf24') + '">' + (delta > 0 ? '+' : '') + fmt1(delta) + '</div></div>' +
        (targetW ? '<div><div class="kpi-sub">Цель</div><div style="font-size:20px;font-weight:850">' + fmt1(targetW) + '</div></div>' : '') +
        '</div>';
      html += A().lineChart(ws.map(function (w) { return { label: A().shortDate(w.date), value: w.avg }; }), { color: '#38bdf8', target: targetW || null, aria: 'График веса' });
    }
    html += '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' +
      '<button class="btn" onclick="GM.ui.addWeightPrompt()">+ Взвешивание</button>' +
      '<button class="btn ghost" onclick="GM.ui.openMeasureForm()">📏 Замеры</button>' +
      '</div></div>';

    /* замеры */
    var measures = S.measures || [];
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">📏</span> Замеры тела</h3>';
    if (!measures.length) {
      html += '<div class="gm-empty">Грудь, талия, бёдра, бицепс, бедро — сохраняйте раз в 2 недели.</div>';
    } else {
      var lastM = measures[measures.length - 1];
      var prevM = measures.length > 1 ? measures[measures.length - 2] : null;
      var fields = [['chest', 'Грудь'], ['waist', 'Талия'], ['hips', 'Бёдра'], ['biceps', 'Бицепс'], ['thigh', 'Бедро']];
      html += '<div class="gm-table-wrap"><table class="gm-table"><thead><tr><th>Зона</th><th>Сейчас</th><th>Δ</th></tr></thead><tbody>';
      fields.forEach(function (f) {
        var cur = Number(lastM[f[0]]) || 0;
        if (!cur) return;
        var d = prevM && Number(prevM[f[0]]) ? cur - Number(prevM[f[0]]) : 0;
        html += '<tr><td>' + f[1] + '</td><td class="num">' + fmt1(cur) + ' см</td><td class="num" style="color:' + (d < 0 ? '#34d399' : d > 0 ? '#fbbf24' : 'var(--muted)') + '">' + (d ? (d > 0 ? '+' : '') + fmt1(d) : '—') + '</td></tr>';
      });
      html += '</tbody></table></div><div class="kpi-sub" style="margin-top:6px">Последний замер: ' + esc(lastM.date) + '</div>';
    }
    html += '</div>';

    /* фото прогресса */
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">📸</span> Фото прогресса</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 9px">Хранятся только на устройстве, в IndexedDB.</div>' +
      '<div id="gmPhotoGrid" class="gm-photo-grid"><div class="gm-empty">Загрузка…</div></div>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' +
      '<label class="btn" style="cursor:pointer">+ Добавить фото<input type="file" accept="image/*" style="display:none" onchange="GM.ui.addPhoto(this)"></label>' +
      '<button class="btn ghost" onclick="GM.ui.openCompare()">⇄ Сравнить</button>' +
      '</div></div>';

    /* --- блок 4: челленджи --- */
    var ch = A().challenges();
    html += '<div class="card"><h3><span class="ico">🎯</span> Челленджи месяца</h3>';
    ch.forEach(function (c) {
      var pct = Math.min(100, Math.round(c.value / c.goal * 100));
      var done = c.value >= c.goal;
      html += '<div class="gm-challenge' + (done ? ' done' : '') + '">' +
        '<div class="ch-top"><b>' + esc(c.name) + '</b><span>' + (done ? '✓ Готово' : pct + '%') + '</span></div>' +
        '<div class="ch-desc">' + esc(c.desc) + '</div>' +
        '<div class="bar" style="height:6px"><i style="width:' + pct + '%"></i></div>' +
        '<div class="kpi-sub" style="margin-top:5px">' + fmt(c.value) + ' / ' + fmt(c.goal) + ' ' + c.unit + '</div>' +
        '</div>';
    });
    html += '</div>';

    box.innerHTML = html;
    loadPhotos();
  }

  function loadPhotos() {
    var grid = el('gmPhotoGrid');
    if (!grid) return;
    A().photoAll().then(function (list) {
      if (!list.length) {
        grid.innerHTML = '<div class="gm-empty" style="grid-column:1/-1">Фото пока нет. Сделайте первое фото «До».</div>';
        return;
      }
      grid.innerHTML = list.map(function (p) {
        var url = URL.createObjectURL(p.blob);
        return '<div class="gm-photo-item"><img src="' + url + '" alt="Фото ' + esc(p.date) + '" loading="lazy">' +
          '<button class="pi-del" onclick="GM.ui.deletePhoto(\'' + p.id + '\')">✕</button>' +
          '<div class="pi-date">' + esc(p.date) + '</div></div>';
      }).join('');
    }).catch(function () {
      grid.innerHTML = '<div class="gm-empty" style="grid-column:1/-1">Хранилище фото недоступно в этом браузере.</div>';
    });
  }

  /* ======================================================================
     6. КАЛЕНДАРЬ: отметки
     ====================================================================== */

  /** Переносит существующую карту восстановления в подвкладку «Восстановление» */
  function mountRecovery() {
    var host = el('gmRecoveryHost');
    if (!host) return;
    if (host.getAttribute('data-mounted') === '1') {
      var _rr = coreFn('renderRecovery'); if (_rr) { try { _rr(); } catch (e) {} }
      return;
    }
    var section = el('view-recovery');
    if (!section) return;
    /* клонируем разметку карты, чтобы не ломать оригинальную вкладку */
    var clone = section.querySelector('.bento');
    if (clone) {
      var copy = clone.cloneNode(true);
      /* у клона убираем дубли id, чтобы не было конфликтов */
      Array.prototype.forEach.call(copy.querySelectorAll('[id]'), function (n) {
        n.setAttribute('data-clone-id', n.id);
        n.removeAttribute('id');
      });
      host.appendChild(copy);
      host.setAttribute('data-mounted', '1');
    }
    var _rr = coreFn('renderRecovery'); if (_rr) { try { _rr(); } catch (e) {} }
  }

  function decorateCalendar() {
    var S = GM.state();
    var cells = document.querySelectorAll('#appShell .cal-cell');
    if (!cells.length) return;
    var workouts = {};
    (S.workouts || []).forEach(function (w) { workouts[w.date] = true; });
    var plans = {};
    (S.plans || []).forEach(function (p) { plans[p.date] = true; });
    var checks = S.checkins || {};
    var water = S.water || {};
    var goal = GM.waterGoal();

    Array.prototype.forEach.call(cells, function (cell) {
      var d = cell.getAttribute('data-date') || cell.dataset.date;
      if (!d) return;
      var old = cell.querySelector('.cc-dots');
      if (old) old.remove();
      var dots = '';
      if (workouts[d]) dots += '<i></i>';
      if (plans[d]) dots += '<i class="plan"></i>';
      if (checks[d]) dots += '<i class="check"></i>';
      if ((water[d] || 0) >= goal) dots += '<i class="food"></i>';
      if (dots) {
        var wrap = document.createElement('div');
        wrap.className = 'cc-dots';
        wrap.innerHTML = dots;
        cell.appendChild(wrap);
      }
    });
  }

  /* ======================================================================
     7. ПРОФИЛЬ И НАСТРОЙКИ
     ====================================================================== */
  function renderSettingsPane() {
    var box = el('gmSettingsPane');
    if (!box) return;
    var S = GM.state();
    var pr = S.profile || {};
    var settings = S.settings || {};
    var pass = settings.gymPass || {};

    var html = '';

    /* профиль */
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">👤</span> Профиль атлета</h3>' +
      '<div class="grid2" style="gap:9px">' +
      field('Имя', '<input id="gmPrName" type="text" value="' + esc(pr.name || '') + '" placeholder="Ваше имя">') +
      field('Пол', '<select id="gmPrSex"><option value="m"' + (pr.sex !== 'f' ? ' selected' : '') + '>Мужской</option><option value="f"' + (pr.sex === 'f' ? ' selected' : '') + '>Женский</option></select>') +
      field('Возраст', '<input id="gmPrAge" type="text" inputmode="numeric" value="' + esc(pr.age || '') + '">') +
      field('Рост, см', '<input id="gmPrHeight" type="text" inputmode="numeric" value="' + esc(pr.height || '') + '">') +
      field('Текущий вес, кг', '<input id="gmPrWeight" type="text" inputmode="decimal" value="' + esc(pr.weight || '') + '">') +
      field('Целевой вес, кг', '<input id="gmPrTarget" type="text" inputmode="decimal" value="' + esc(pr.targetWeight || '') + '">') +
      field('Цель', '<select id="gmPrGoal">' +
        ['Масса', 'Похудение', 'Сушка', 'Поддержание'].map(function (g) {
          return '<option value="' + g + '"' + (pr.goal === g ? ' selected' : '') + '>' + g + '</option>';
        }).join('') + '</select>') +
      field('Тренировок в неделю', '<input id="gmPrPerWeek" type="text" inputmode="numeric" value="' + esc(pr.perWeek || 4) + '">') +
      '</div>' +
      '<button class="btn" style="margin-top:10px" onclick="GM.ui.saveProfileForm()">Сохранить профиль</button></div>';

    /* залы и оборудование */
    var gym = settings.gym || 'commercial';
    var plates = settings.plates || [25, 20, 15, 10, 5, 2.5, 1.25];
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🏋️</span> Зал и оборудование</h3>' +
      '<div class="field"><label>Профиль зала</label><select id="gmGymType" onchange="GM.ui.setGymType(this.value)">' +
      '<option value="commercial"' + (gym === 'commercial' ? ' selected' : '') + '>Коммерческий зал</option>' +
      '<option value="home"' + (gym === 'home' ? ' selected' : '') + '>Дом</option>' +
      '<option value="street"' + (gym === 'street' ? ' selected' : '') + '>Турники / улица</option>' +
      '</select></div>' +
      '<div class="field" style="margin-top:9px"><label>Вес грифа для блинов</label>' +
      '<div class="gm-stepper" style="max-width:200px"><button type="button" onclick="GM.ui.setBarWeight(-5)">−</button>' +
      '<input type="text" inputmode="decimal" value="' + esc(settings.barWeight || 20) + '" onchange="GM.ui.setBarWeightTo(this.value)">' +
      '<button type="button" onclick="GM.ui.setBarWeight(5)">+</button></div></div>' +
      '<div class="kpi-sub" style="margin-top:8px">Доступные блины: ' + plates.join(' / ') + ' кг</div>' +
      '</div>';

    /* абонемент */
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🎫</span> Абонемент в зал</h3>' +
      '<div class="gm-pass-card">' +
      '<div class="field"><label>Название клуба</label><input id="gmPassClub" type="text" value="' + esc(pass.club || '') + '" placeholder="Например, Fitness One"></div>' +
      '<div class="field"><label>Номер / код карты</label><input id="gmPassCode" type="text" value="' + esc(pass.code || '') + '" placeholder="1234 5678 9012"></div>' +
      '<label class="btn ghost" style="cursor:pointer;text-align:center">📷 Загрузить фото карты<input type="file" accept="image/*" style="display:none" onchange="GM.ui.setPassImage(this)"></label>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
      '<button class="btn" onclick="GM.ui.savePassForm()">Сохранить</button>' +
      '<button class="btn ghost" onclick="GM.settings.openPass()">Показать на весь экран</button>' +
      '</div></div></div>';

    /* темы */
    var theme = (window.GMTheme && GMTheme.current()) || settings.theme || 'system';
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🎨</span> Тема оформления</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 8px">«Системная» следует настройкам телефона и переключается автоматически.</div>' +
      '<div class="gm-theme-row">';
    ST().THEMES.forEach(function (t) {
      html += '<button class="gm-theme-btn' + (theme === t.id ? ' on' : '') + '" onclick="GM.ui.setTheme(\'' + t.id + '\')">' +
        '<div style="font-size:12px;font-weight:800">' + esc(t.name) + '</div>' +
        '<div style="font-size:9.5px;opacity:.75;margin-top:2px">' + esc(t.desc) + '</div></button>';
    });
    html += '</div></div>';

    /* модули */
    var hidden = settings.hiddenModules || {};
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">🧩</span> Модули приложения</h3>' +
      '<div class="kpi-sub" style="margin:4px 0 8px">Скрытие не удаляет данные — всё вернётся при включении.</div>';
    ST().MODULES.forEach(function (m) {
      var on = !hidden[m.key];
      html += '<div class="gm-toggle-row"><div class="tr-text"><b>' + esc(m.label) + '</b><small>' + esc(m.desc) + '</small></div>' +
        '<button class="gm-switch' + (on ? ' on' : '') + '" onclick="GM.ui.toggleModule(\'' + m.key + '\', this)" aria-label="' + esc(m.label) + '"></button></div>';
    });
    html += '</div>';

    /* данные */
    html += '<div class="card" style="margin-bottom:11px"><h3><span class="ico">💾</span> Данные и бэкап</h3>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
      '<button class="btn" onclick="GM.settings.exportJSON()">⬇ Экспорт JSON</button>' +
      '<button class="btn ghost" onclick="GM.settings.exportCSV()">⬇ Экспорт CSV</button>' +
      '<label class="btn ghost" style="cursor:pointer">⬆ Импорт JSON<input type="file" accept=".json,application/json" style="display:none" onchange="GM.ui.importFile(this,\'json\')"></label>' +
      '<label class="btn ghost" style="cursor:pointer">⬆ Импорт CSV<input type="file" accept=".csv,text/csv" style="display:none" onchange="GM.ui.importFile(this,\'csv\')"></label>' +
      '</div>' +
      '<div class="kpi-sub" style="margin-top:9px">CSV поддерживает Strong, Hevy и FitNotes — колонки распознаются автоматически.</div></div>';

    /* приватность */
    html += '<div class="card"><h3><span class="ico">🔒</span> Конфиденциальность и данные</h3>' +
      '<div class="kpi-sub" style="line-height:1.6">Все данные — тренировки, питание, фото, абонемент — хранятся <b>только на этом устройстве</b> в localStorage и IndexedDB. Приложение не отправляет их на серверы, не использует трекеры и не требует аккаунта.</div>' +
      '<div style="margin-top:11px;display:flex;gap:7px;flex-wrap:wrap">' +
      '<button class="btn ghost" type="button" data-gm-privacy>🔒 Политика конфиденциальности</button>' +
      '<button class="btn ghost" type="button" data-gm-terms>📄 Условия использования</button>' +
      '<button class="btn ghost" style="color:#fca5a5;border-color:rgba(248,113,113,.35)" onclick="GM.ui.confirmReset()">Удалить все данные</button>' +
      '</div>' +
      /* Apple 5.1.1(v) / Google Play: удаление данных доступно внутри
         приложения И по публичной веб-ссылке. Аккаунтов нет, поэтому
         удаление = стирание всех локальных данных; веб-страница
         объясняет это и даёт инструкцию для всех платформ. */
      '<div class="kpi-sub" style="margin-top:10px;line-height:1.6">Удаление необратимо и происходит мгновенно на этом устройстве. ' +
      'Инструкция и публичная страница удаления: ' +
      '<a href="delete-account.html" target="_blank" rel="noopener noreferrer" style="color:var(--accent);font-weight:700">удаление данных</a>.</div>' +
      '</div>';

    box.innerHTML = html;
  }

  function field(label, input) {
    return '<div class="field"><label>' + esc(label) + '</label>' + input + '</div>';
  }

  /* ======================================================================
     Публичный API
     ====================================================================== */
  GM.ui = {
    /* обзор */
    renderTodayCard: renderTodayCard,
    renderCheckin: renderCheckin,
    todayWorkout: todayWorkout,
    weekWorkouts: weekWorkouts,
    startToday: function () {
      var aw = ensureActiveOrStart();
      if (!aw) {
        GM.toast('Нет тренировки на сегодня — выберите программу');
        return;
      }
      GM.ui.openWorkoutTab('active');
    },
    _checkinDraft: null,
    setCheckin: function (key, val) {
      var d = GM.ui._checkinDraft || { sleep: 7, energy: 3, recovery: 3, note: '' };
      if (key === 'sleep') d.sleep = Math.max(0, Math.min(16, Number(val) || 0));
      else if (key === 'note') d.note = String(val || '').slice(0, 200);
      else d[key] = Math.max(1, Math.min(5, Number(val) || 3));
      GM.ui._checkinDraft = d;
      renderCheckin();
    },
    saveCheckin: function () {
      var S = GM.state();
      S.checkins = S.checkins || {};
      var d = GM.ui._checkinDraft || { sleep: 7, energy: 3, recovery: 3, note: '' };
      S.checkins[iso()] = { sleep: d.sleep, energy: d.energy, recovery: d.recovery, note: d.note, at: new Date().toISOString() };
      GM.save();
      GM.ui._checkinDraft = null;
      renderCheckin();
      GM.toast('Чек-ин сохранён');
    },
    editCheckin: function () {
      var S = GM.state();
      var c = (S.checkins || {})[iso()];
      /* Раньше здесь стоял `delete S.checkins[iso()]` ДО открытия шторки.
         Если пользователь нажимал «Изменить» и закрывал шторку крестиком
         или тапом по фону, чек-ин за сегодня бесследно пропадал.
         Теперь запись остаётся в состоянии до явного «Сохранить»:
         черновик живёт отдельно в GM.ui._checkinDraft. */
      if (c) GM.ui._checkinDraft = { sleep: c.sleep, energy: c.energy, recovery: c.recovery, note: c.note };
      renderCheckin();
      openCheckinSheet();
    },
    openCheckinSheet: openCheckinSheet,
    /* Кнопка «Заполнить» в разметке (index.html:1418) вызывает
       GM.ui.openCheckinSheet() напрямую, минуя editCheckin(). Тот метод
       подготавливает черновик из сохранённого чек-ина и перерисовывает
       карточку — без этого шторка открывалась с пустыми значениями по
       умолчанию, даже если чек-ин уже был заполнен. */
    openCheckin: function () {
      /* openCheckinSheet сам подхватывает сохранённый чек-ин из состояния
         (строка ~350), поэтому здесь достаточно сбросить черновик, чтобы
         шторка не открывалась со старыми правками. */
      GM.ui._checkinDraft = null;
      openCheckinSheet();
    },

    /* Единая точка входа при смене основного раздела.
       Ядро (window.switchView в index.html) вызывает её после переключения
       .view.active, чтобы панели GM.* перерисовались, даже если пользователь
       пришёл в раздел не через GM.ui.openWorkoutTab, а по нижней навигации. */
    onViewChange: function (name) {
      try {
        if (name === 'workout') {
          renderActive();
          renderProgramsPane();
          renderTimersPane();
        } else if (name === 'progress') {
          renderProgressPane();
        } else if (name === 'settings') {
          renderSettingsPane();
        } else if (name === 'programs') {
          renderProgramsPane();
        } else if (name === 'recovery') {
          mountRecovery();
        } else if (name === 'overview' || name === 'food' || name === 'diet') {
          renderTodayCard();
          renderCheckin();
        }
      } catch (e) {
        if (global.console) console.warn('GM.ui.onViewChange(' + name + '):', e);
      }
    },

    /* тренировка */
    renderActive: renderActive,
    openWorkoutTab: function (tab) {
      /* БАГ (исправлено): здесь вызывался GM.switchView('workout'), но
         switchView публикуется ядром как window.switchView и в объект GM
         НЕ копируется. GM.switchView === undefined → TypeError на первой
         же строке → showSubtab не выполнялся, и все кнопки, ведущие в
         подтабы («Программы» в карточке рекомендации, «Из программы»,
         «Выбрать программу»), молча не работали.
         Теперь идём через window.switchView с запасным путём GM.core. */
      try { GM.switchView('workout'); } catch (e) { if (global.console) console.warn('openWorkoutTab:', e); }
      /* showSubtab сам находит нужную кнопку в пределах #view-workout
         и подсвечивает её — кликать по селектору не нужно. */
      GM.ui.showSubtab(tab);
    },
    showSubtab: function (tab, btn) {
      /* БАГ (исправлено): селектор '#appShell .gm-pane' захватывал панели
         ВСЕХ подвкладок сразу — включая панели вкладки «Прогресс», у которых
         тоже класс .gm-pane. При переключении подвкладки в «Тренировке»
         панель «Вес и профиль» (#gmPane-body) получала/теряла .active,
         из-за чего после возврата на «Прогресс» открывалась не та панель.
         Ограничиваем область вкладкой «Тренировка». */
      var root = document.getElementById('view-workout') || document;
      /* БАГ (исправлено): селектор '.gm-pane[data-pane]' захватывал ещё и
         панели вкладки «Прогресс» (#gmPane-analytics, #gmPane-body) — они
         тоже .gm-pane[data-pane]. При открытии «Программ» панель прогресса
         теряла .active, и после возврата на «Прогресс» открывалась пустая
         вкладка. Ограничиваем выборку прямыми потомками #view-workout. */
      var panes = root.querySelectorAll(':scope > .gm-pane[data-pane]');
      if (!panes.length) panes = root.querySelectorAll('.gm-pane[data-pane]');
      Array.prototype.forEach.call(panes, function (p) {
        p.classList.toggle('active', p.getAttribute('data-pane') === tab);
      });
      var tabs = root.querySelectorAll('.gm-subtab[data-subtab]');
      Array.prototype.forEach.call(tabs, function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      var target = btn || root.querySelector('.gm-subtab[data-subtab="' + tab + '"]');
      if (!target) {
        /* Кнопку могли не передать, а селектор не найти (например, панель
           пересобрана) — подсвечиваем по data-subtab в пределах раздела. */
        target = document.querySelector('#view-workout .gm-subtab[data-subtab="' + tab + '"]');
      }
      if (target) {
        target.classList.add('active');
        target.setAttribute('aria-selected', 'true');
      }
      /* Каждый рендер обёрнут в try/catch: раньше исключение в одном
         рендерере (например, из-за отсутствующего узла) обрывало showSubtab
         целиком — панель оставалась пустой, а пользователь видел «не
         работает» без единой ошибки в интерфейсе. */
      if (tab === 'active') { try { renderActive(); } catch (e1) { if (global.console) console.warn('renderActive:', e1); } }
      if (tab === 'programs') { try { renderProgramsPane(); } catch (e2) { if (global.console) console.warn('renderProgramsPane:', e2); } }
      if (tab === 'timers') { try { renderTimersPane(); } catch (e3) { if (global.console) console.warn('renderTimersPane:', e3); } }
      if (tab === 'recovery') { try { mountRecovery(); } catch (e4) { if (global.console) console.warn('mountRecovery:', e4); } }
      if (tab === 'history') {
        /* renderWorkout объявлена как function declaration внутри IIFE ядра index.html
           и НЕ попадает в window — вызываем через мост GM.core, иначе вкладка «История» пустая */
        var rw = (GM.core && typeof GM.core.renderWorkout === 'function')
          ? GM.core.renderWorkout
          : coreFn('renderWorkout');
        if (rw) { try { rw(); } catch (e) { if (global.console) console.warn('renderWorkout:', e); } }
      }
    },
    startProgram: function (id) {
      var p = P().getProgram(id);
      if (!p) return;
      var day = P().weekdayOfProgram(p, new Date()) || p.days[0];
      startWorkoutFrom({ title: p.name + ' · ' + day.name, exercises: day.exercises, source: 'program' });
      GM.ui.openWorkoutTab('active');
    },
    setActiveProgram: function (id) {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.activeProgram = S.settings.activeProgram === id ? null : id;
      GM.save();
      renderProgramsPane();
      renderTodayCard();
      GM.toast(S.settings.activeProgram ? 'Программа активна' : 'Программа снята');
    },
    startCustomProgram: function (i) {
      var S = GM.state();
      var cp = (S.customPrograms || [])[i];
      if (!cp) return;
      startWorkoutFrom({ title: cp.name, exercises: cp.exercises || [], source: 'custom' });
      GM.ui.openWorkoutTab('active');
    },
    deleteCustomProgram: function (i) {
      var S = GM.state();
      if (!S.customPrograms) return;
      S.customPrograms.splice(i, 1);
      GM.save();
      renderProgramsPane();
      GM.toast('Программа удалена');
    },
    openCustomProgramForm: function () {
      var html = '<h3 style="margin:0 0 12px">Новая программа</h3>' +
        '<div class="field"><label>Название</label><input id="gmCpName" type="text" placeholder="Например, Мой сплит"></div>' +
        '<div class="field" style="margin-top:9px"><label>Режим</label><select id="gmCpMode">' +
        '<option value="rotation">Ротация A→B→C (плавающий график)</option>' +
        '<option value="weekdays">По дням недели</option></select></div>' +
        '<div class="field" style="margin-top:9px"><label>Упражнения (по одному в строке)</label>' +
        '<textarea id="gmCpEx" rows="6" placeholder="Приседания со штангой&#10;Жим штанги лёжа&#10;Тяга штанги в наклоне"></textarea></div>' +
        '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" onclick="GM.ui.saveCustomProgram()">Сохранить</button>' +
        '<button class="btn ghost" onclick="GM.closeModal()">Отмена</button></div>';
      GM.openModal(html);
    },
    saveCustomProgram: function () {
      var name = (el('gmCpName') && el('gmCpName').value || '').trim();
      var mode = el('gmCpMode') ? el('gmCpMode').value : 'rotation';
      var raw = el('gmCpEx') ? el('gmCpEx').value : '';
      if (!name) { GM.toast('Введите название программы'); return; }
      var lines = raw.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!lines.length) { GM.toast('Добавьте хотя бы одно упражнение'); return; }
      var exercises = lines.map(function (line) {
        var found = P().EXERCISES.filter(function (e) { return e.name.toLowerCase() === line.toLowerCase(); })[0];
        return { id: found ? found.id : '', name: found ? found.name : line, sets: 3, reps: '8-12', rest: 90 };
      });
      var S = GM.state();
      S.customPrograms = S.customPrograms || [];
      S.customPrograms.push({ name: name, mode: mode, exercises: exercises, created: iso() });
      GM.save();
      GM.closeModal();
      renderProgramsPane();
      GM.toast('Программа создана');
    },

    /* подходы */
    toggleSet: function (ei, si) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei]) return;
      var ex = aw.exercises[ei];
      var st = ex.sets[si];
      if (!st) return;
      st.done = !st.done;

      if (st.done) {
        var key = ex.exId || ex.name;
        var pr = A().checkPR(key, st.weight, st.reps);
        if (pr.isPR && (Number(st.weight) || 0) > 0 && (Number(st.reps) || 0) > 0) {
          showPRToast(pr, ex.name);
          T().soundFinish();
        }
        var restSec = Number(ex.rest) || (S.settings && S.settings.defaultRest) || 90;
        T().startRest(restSec, ex.name + ' · подход ' + (si + 1));
      } else {
        T().stopRest();
      }
      GM.save();
      renderActive();
    },
    setSet: function (ei, si, field, val) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei] || !aw.exercises[ei].sets[si]) return;
      var v = String(val == null ? '' : val).replace(',', '.').replace(/[^\d.]/g, '');
      aw.exercises[ei].sets[si][field] = v;
      GM.save();
    },
    stepSet: function (ei, si, field, delta) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei] || !aw.exercises[ei].sets[si]) return;
      var st = aw.exercises[ei].sets[si];
      var cur = Number(st[field]) || 0;
      var next = Math.max(0, Math.round((cur + delta) * 100) / 100);
      st[field] = next === 0 ? '' : String(next);
      GM.save();
      renderActive();
    },
    cycleSetType: function (ei, si) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei] || !aw.exercises[ei].sets[si]) return;
      var st = aw.exercises[ei].sets[si];
      var idx = TYPE_CYCLE.indexOf(st.type || 'work');
      st.type = TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length];
      GM.save();
      renderActive();
    },
    setRPE: function (ei, si) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei] || !aw.exercises[ei].sets[si]) return;
      var st = aw.exercises[ei].sets[si];
      var val = prompt('RPE / RIR (например 8 или RIR 2):', st.rpe || '');
      if (val === null) return;
      st.rpe = String(val).slice(0, 12);
      GM.save();
      renderActive();
    },
    addSet: function (ei) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei]) return;
      var sets = aw.exercises[ei].sets;
      var last = sets[sets.length - 1] || { weight: '', reps: '', type: 'work' };
      sets.push({ weight: last.weight, reps: last.reps, type: last.type || 'work', done: false, rpe: '', note: '' });
      GM.save();
      renderActive();
    },
    swapExercise: function (ei) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei]) return;
      var ex = aw.exercises[ei];
      var alts = P().alternatives(ex.exId, 5);
      if (!alts.length) { GM.toast('Замен не найдено — упражнение уникально'); return; }
      var html = '<h3 style="margin:0 0 6px">🔄 Тренажёр занят?</h3>' +
        '<div class="kpi-sub" style="margin-bottom:12px">Равноценные замены на те же мышцы:</div>';
      alts.forEach(function (id) {
        var a = P().getExercise(id);
        html += '<button class="btn ghost" style="width:100%;justify-content:flex-start;margin-bottom:7px" onclick="GM.ui.applySwap(' + ei + ',\'' + id + '\')">' +
          esc(a.name) + ' <span style="color:var(--muted);font-size:10px;margin-left:auto">' + esc(a.eq) + '</span></button>';
      });
      html += '<button class="btn ghost" style="width:100%;margin-top:4px" onclick="GM.closeModal()">Отмена</button>';
      GM.openModal(html);
    },
    applySwap: function (ei, newId) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw || !aw.exercises[ei]) return;
      var meta = P().getExercise(newId);
      if (!meta) return;
      aw.exercises[ei].exId = newId;
      aw.exercises[ei].name = meta.name;
      aw.exercises[ei].muscles = meta.m;
      GM.save();
      GM.closeModal();
      renderActive();
      GM.toast('Заменено на «' + meta.name + '»');
    },
    addExerciseToActive: function () {
      var html = '<h3 style="margin:0 0 10px">Добавить упражнение</h3>' +
        '<div class="field"><label>Поиск</label><input id="gmAddExSearch" type="text" placeholder="Например, жим" oninput="GM.ui.filterAddEx(this.value)"></div>' +
        '<div id="gmAddExList" style="max-height:46vh;overflow:auto;margin-top:10px"></div>';
      GM.openModal(html);
      GM.ui.filterAddEx('');
    },
    filterAddEx: function (q) {
      var list = el('gmAddExList');
      if (!list) return;
      var query = String(q || '').toLowerCase().trim();
      var items = P().EXERCISES.filter(function (e) {
        return !query || e.name.toLowerCase().indexOf(query) >= 0 || e.eq.toLowerCase().indexOf(query) >= 0;
      }).slice(0, 40);
      if (!items.length) { list.innerHTML = '<div class="gm-empty">Ничего не найдено</div>'; return; }
      list.innerHTML = items.map(function (e) {
        return '<button class="btn ghost" style="width:100%;justify-content:flex-start;margin-bottom:6px" onclick="GM.ui.pickAddEx(\'' + e.id + '\')">' +
          esc(e.name) + '<span style="color:var(--muted);font-size:10px;margin-left:auto">' + esc(e.eq) + '</span></button>';
      }).join('');
    },
    pickAddEx: function (id) {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw) return;
      var meta = P().getExercise(id);
      if (!meta) return;
      aw.exercises.push({
        exId: id, name: meta.name, muscles: meta.m, reps: '8-12', rest: 90, progression: 'double',
        sets: [{ weight: '', reps: '', type: meta.time ? 'time' : 'work', done: false, rpe: '', note: '' },
               { weight: '', reps: '', type: meta.time ? 'time' : 'work', done: false, rpe: '', note: '' },
               { weight: '', reps: '', type: meta.time ? 'time' : 'work', done: false, rpe: '', note: '' }]
      });
      GM.save();
      GM.closeModal();
      renderActive();
    },
    finishActive: function () {
      var S = GM.state();
      var aw = S.activeWorkout;
      if (!aw) { GM.toast('Нет активной тренировки'); return; }
      var doneSets = 0;
      aw.exercises.forEach(function (ex) { ex.sets.forEach(function (st) { if (st.done) doneSets += 1; }); });
      if (!doneSets) { GM.toast('Отметьте хотя бы один подход'); return; }
      var w = {
        id: aw.id,
        date: aw.date || iso(),
        title: aw.title,
        startedAt: aw.startedAt,
        finishedAt: new Date().toISOString(),
        exercises: aw.exercises.map(function (ex) {
          return {
            exId: ex.exId, name: ex.name, muscles: ex.muscles,
            sets: ex.sets.filter(function (st) { return st.done; }).map(function (st) {
              return { weight: Number(st.weight) || 0, reps: Number(st.reps) || 0, type: st.type || 'work', rpe: st.rpe || '', note: st.note || '' };
            })
          };
        }).filter(function (ex) { return ex.sets.length; })
      };
      S.workouts = S.workouts || [];
      S.workouts.push(w);
      S.activeWorkout = null;
      GM.save();
      T().stopRest();
      renderActive();
      renderTodayCard();
      var _ra = coreFn('renderAll'); if (_ra) _ra();
      GM.toast('Тренировка сохранена: ' + w.exercises.length + ' упражнений');
    },
    cancelActive: function () {
      var S0 = GM.state();
      var aw0 = S0 && S0.activeWorkout;
      var done = 0;
      if (aw0 && Array.isArray(aw0.exercises)) {
        aw0.exercises.forEach(function (ex) {
          (ex.sets || []).forEach(function (st) { if (st && st.done) done += 1; });
        });
      }
      var msg = done > 0
        ? 'Отменить тренировку? Записанные подходы (' + done + ') не сохранятся и не попадут в историю.'
        : 'Отменить тренировку? Она не сохранится в истории.';
      if (!confirm(msg)) return;
      var S = GM.state();
      S.activeWorkout = null;
      GM.save();
      T().stopRest();
      renderActive();
      renderTodayCard();
      GM.toast('Тренировка отменена');
    },

    /* блины */
    openPlates: function (ei, si) {
      var S = GM.state();
      var aw = S.activeWorkout;
      var weight = 0;
      if (aw && aw.exercises[ei] && aw.exercises[ei].sets[si]) weight = Number(aw.exercises[ei].sets[si].weight) || 0;
      var bar = Number(S.settings && S.settings.barWeight) || 20;
      var plates = (S.settings && S.settings.plates) || [25, 20, 15, 10, 5, 2.5, 1.25];
      var perSide = Math.max(0, (weight - bar) / 2);
      var used = [];
      var left = perSide;
      plates.slice().sort(function (a, b) { return b - a; }).forEach(function (p) {
        while (left >= p - 0.001) { used.push(p); left -= p; }
      });
      var colors = { 25: '#ef4444', 20: '#3b82f6', 15: '#fbbf24', 10: '#22c55e', 5: '#e5e7eb', 2.5: '#a855f7', 1.25: '#94a3b8', 0.5: '#64748b' };
      var html = '<h3 style="margin:0 0 6px">⚖️ Блины на гриф</h3>' +
        '<div class="kpi-sub" style="margin-bottom:12px">Вес: ' + fmt1(weight) + ' кг · гриф ' + bar + ' кг · на сторону ' + fmt1(perSide) + ' кг</div>' +
        '<div class="gm-plates">' +
        '<div class="gm-plate-bar"></div>' +
        '<div class="gm-plate-side">' + (used.length ? used.map(function (p) {
          var cls = p >= 15 ? '' : p >= 5 ? ' sm' : ' xs';
          return '<div class="gm-plate' + cls + '" style="background:' + (colors[p] || '#94a3b8') + '">' + p + '</div>';
        }).join('') : '<span style="color:var(--muted);font-size:11px">только гриф</span>') + '</div>' +
        '<div class="gm-plate-bar"></div>' +
        '</div>' +
        (left > 0.01 ? '<div class="kpi-sub" style="margin-top:9px;color:#fbbf24">Остаток ' + fmt1(left) + ' кг на сторону — нет подходящих блинов</div>' : '') +
        '<div style="display:flex;gap:8px;margin-top:13px"><button class="btn" onclick="GM.closeModal()">Готово</button></div>';
      GM.openModal(html);
    },

    /* программы */
    renderProgramsPane: renderProgramsPane,
    renderTimersPane: renderTimersPane,
    renderProgressPane: renderProgressPane,
    renderSettingsPane: renderSettingsPane,
    decorateCalendar: decorateCalendar,

    /* таймеры */
    openTimer: function (mode) {
      var S = GM.state();
      var opts = {};
      if (mode === 'tabata') { opts.workSec = 20; opts.restSec = 10; opts.rounds = 8; }
      else if (mode === 'circuit') { opts.workSec = 40; opts.restSec = 20; opts.rounds = 5; }
      else if (mode === 'emom') { opts.rounds = 10; }
      else if (mode === 'amrap') { opts.total = 600; }
      else if (mode === 'run') { opts.workSec = 60; opts.restSec = 90; opts.rounds = 6; opts.label = 'Бег / ходьба'; }
      else { opts.total = Number(S.settings && S.settings.defaultRest) || 90; }
      T().openFull(mode, opts);
    },
    setDefaultRest: function (delta) {
      var S = GM.state();
      S.settings = S.settings || {};
      var base = (GM.rest && typeof GM.rest.defaultRest === 'function')
        ? GM.rest.defaultRest()
        : (Number(S.settings.defaultRest) || 90);
      S.settings.defaultRest = Math.max(15, Math.min(600, base + (Number(delta) || 0)));
      GM.save();
      renderTimersPane();
      if (typeof GM.toast === 'function') GM.toast('Отдых по умолчанию: ' + S.settings.defaultRest + ' с');
    },
    setDefaultRestTo: function (v) {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.defaultRest = Math.max(15, Math.min(600, Number(v) || 90));
      GM.save();
      renderTimersPane();
    },
    /* Ручной запуск глобального таймера отдыха (единая пилюля rest-timer.js) */
    startRestNow: function () {
      var S = GM.state();
      var sec = (GM.rest && typeof GM.rest.defaultRest === 'function')
        ? GM.rest.defaultRest()
        : (Number(S.settings && S.settings.defaultRest) || 90);
      if (GM.rest && typeof GM.rest.start === 'function') GM.rest.start(sec, 'Отдых');
      else T().startRest(sec, 'Отдых');
      GM.toast('Отдых ' + sec + ' с запущен');
    },

    /* прогресс */
    showProgressTab: function (tab, btn) {
      /* Панели вкладок «Прогресс» лежат в #view-progress, но селектор был
         привязан к #appShell — если разметку отрисуют вне оболочки (или
         оболочку пересоздадут), переключение молча не срабатывало.
         Ищем по data-pane в пределах вкладки, а не по жёсткому пути. */
      var root = document.getElementById('view-progress') || document;
      var panes = root.querySelectorAll('.gm-pane[data-pane]');
      Array.prototype.forEach.call(panes, function (p) {
        p.classList.toggle('active', p.getAttribute('data-pane') === tab);
      });
      var tabs = root.querySelectorAll('[data-ptab]');
      Array.prototype.forEach.call(tabs, function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      var active = btn || root.querySelector('[data-ptab="' + tab + '"]');
      /* Вызов без кнопки (bottom-nav.js:122) раньше оставлял все табы
         неактивными — подсвечиваем нужный вручную. */
      if (active) {
        active.classList.add('active');
        active.setAttribute('aria-selected', 'true');
      }
      if (tab === 'analytics') renderProgressPane();
    },
    selectExercise: function (key) {
      GM.ui._selExercise = key;
      renderProgressPane();
    },
    addWeightPrompt: function () {
      var S = GM.state();
      var cur = S.profile && S.profile.weight ? S.profile.weight : '';
      var val = prompt('Вес сегодня, кг:', cur);
      if (val === null) return;
      var kg = Number(String(val).replace(',', '.'));
      if (!kg || kg < 20 || kg > 400) { GM.toast('Введите корректный вес'); return; }
      S.weights = S.weights || [];
      S.weights.push({ date: iso(), kg: kg });
      S.profile = S.profile || {};
      S.profile.weight = kg;
      GM.save();
      renderProgressPane();
      GM.toast('Взвешивание добавлено');
    },
    openMeasureForm: function () {
      var html = '<h3 style="margin:0 0 10px">📏 Замеры тела</h3>' +
        '<div class="grid2" style="gap:9px">' +
        field('Грудь, см', '<input id="gmMChest" type="text" inputmode="decimal">') +
        field('Талия, см', '<input id="gmMWaist" type="text" inputmode="decimal">') +
        field('Бёдра, см', '<input id="gmMHips" type="text" inputmode="decimal">') +
        field('Бицепс, см', '<input id="gmMBiceps" type="text" inputmode="decimal">') +
        field('Бедро, см', '<input id="gmMThigh" type="text" inputmode="decimal">') +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" onclick="GM.ui.saveMeasure()">Сохранить</button>' +
        '<button class="btn ghost" onclick="GM.closeModal()">Отмена</button></div>';
      GM.openModal(html);
    },
    saveMeasure: function () {
      var S = GM.state();
      var g = function (id) { var e = el(id); return e ? Number(String(e.value).replace(',', '.')) || 0 : 0; };
      var rec = { date: iso(), chest: g('gmMChest'), waist: g('gmMWaist'), hips: g('gmMHips'), biceps: g('gmMBiceps'), thigh: g('gmMThigh') };
      if (!rec.chest && !rec.waist && !rec.hips && !rec.biceps && !rec.thigh) { GM.toast('Заполните хотя бы одно поле'); return; }
      S.measures = S.measures || [];
      S.measures.push(rec);
      GM.save();
      GM.closeModal();
      renderProgressPane();
      GM.toast('Замеры сохранены');
    },
    addPhoto: function (input) {
      var file = input && input.files && input.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { GM.toast('Нужен файл изображения'); return; }
      A().photoAdd(file, iso(), '').then(function () {
        GM.toast('Фото добавлено');
        loadPhotos();
      }).catch(function () { GM.toast('Не удалось сохранить фото'); });
      input.value = '';
    },
    deletePhoto: function (id) {
      if (!confirm('Удалить это фото?')) return;
      A().photoDelete(id).then(function () { loadPhotos(); GM.toast('Фото удалено'); })
        .catch(function () { GM.toast('Не удалось удалить'); });
    },
    openCompare: function () {
      A().photoAll().then(function (list) {
        if (list.length < 2) { GM.toast('Нужно минимум 2 фото для сравнения'); return; }
        var a = list[0], b = list[list.length - 1];
        var urlA = URL.createObjectURL(a.blob), urlB = URL.createObjectURL(b.blob);
        var html = '<h3 style="margin:0 0 10px">⇄ До / После</h3>' +
          '<div class="gm-compare" id="gmCompare">' +
          '<img src="' + urlA + '" alt="До">' +
          '<img class="cmp-after" id="gmCmpAfter" src="' + urlB + '" alt="После">' +
          '<div class="cmp-handle" id="gmCmpHandle"></div>' +
          '<input type="range" min="0" max="100" value="50" oninput="GM.ui.moveCompare(this.value)">' +
          '</div>' +
          '<div class="gm-compare-labels"><span>' + esc(a.date) + '</span><span>' + esc(b.date) + '</span></div>' +
          '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" onclick="GM.closeModal()">Закрыть</button></div>';
        GM.openModal(html);
      }).catch(function () { GM.toast('Фото недоступны'); });
    },
    moveCompare: function (v) {
      var after = el('gmCmpAfter'), handle = el('gmCmpHandle');
      var pct = Math.max(0, Math.min(100, Number(v) || 50));
      if (after) after.style.clipPath = 'inset(0 0 0 ' + pct + '%)';
      if (handle) handle.style.left = pct + '%';
    },

    /* настройки */
    saveProfileForm: function () {
      var S = GM.state();
      S.profile = S.profile || {};
      var g = function (id) { var e = el(id); return e ? e.value : ''; };
      S.profile.name = String(g('gmPrName') || '').trim();
      S.profile.sex = g('gmPrSex') || 'm';
      S.profile.age = Number(g('gmPrAge')) || 0;
      S.profile.height = Number(g('gmPrHeight')) || 0;
      S.profile.weight = Number(String(g('gmPrWeight')).replace(',', '.')) || 0;
      S.profile.targetWeight = Number(String(g('gmPrTarget')).replace(',', '.')) || 0;
      S.profile.goal = g('gmPrGoal') || 'Поддержание';
      S.profile.perWeek = Number(g('gmPrPerWeek')) || 4;
      GM.save();
      /* синхронизация цели с режимом питания */
      var modeMap = { 'Масса': 'bulk', 'Похудение': 'cut', 'Сушка': 'shred', 'Поддержание': 'maintain' };
      var mode = modeMap[S.profile.goal];
      if (mode) {
        try { localStorage.setItem('gm_diet_mode', mode); } catch (e) {}
        if (global.DietModeSync && typeof global.DietModeSync.apply === 'function') {
          try { global.DietModeSync.apply(mode); } catch (e) {}
        }
      }
      var _ra = coreFn('renderAll'); if (_ra) _ra();
      renderSettingsPane();
      renderTodayCard();
      GM.toast('Профиль сохранён');
    },
    setGymType: function (v) {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.gym = v;
      GM.save();
      GM.toast('Профиль зала: ' + (v === 'home' ? 'Дом' : v === 'street' ? 'Улица' : 'Коммерческий'));
    },
    setBarWeight: function (delta) {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.barWeight = Math.max(0, Math.min(50, (Number(S.settings.barWeight) || 20) + delta));
      GM.save();
      renderSettingsPane();
    },
    setBarWeightTo: function (v) {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.barWeight = Math.max(0, Math.min(50, Number(v) || 20));
      GM.save();
      renderSettingsPane();
    },
    setPassImage: function (input) {
      var file = input && input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var S = GM.state();
        S.settings = S.settings || {};
        S.settings.gymPass = S.settings.gymPass || {};
        S.settings.gymPass.image = reader.result;
        GM.save();
        GM.toast('Фото карты сохранено');
      };
      reader.readAsDataURL(file);
      input.value = '';
    },
    savePassForm: function () {
      var S = GM.state();
      S.settings = S.settings || {};
      S.settings.gymPass = S.settings.gymPass || {};
      S.settings.gymPass.club = (el('gmPassClub') && el('gmPassClub').value || '').trim();
      S.settings.gymPass.code = (el('gmPassCode') && el('gmPassCode').value || '').trim();
      GM.save();
      GM.toast('Абонемент сохранён');
    },
    setTheme: function (id) {
      ST().applyTheme(id);
      renderSettingsPane();
      GM.toast('Тема: ' + id);
    },
    toggleModule: function (key, btn) {
      var on = ST().toggleModule(key);
      if (btn) btn.classList.toggle('on', on);
      GM.toast(on ? 'Модуль включён' : 'Модуль скрыт (данные сохранены)');
    },
    importFile: function (input, kind) {
      var file = input && input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = kind === 'json' ? ST().importJSON(reader.result) : ST().importCSV(reader.result);
        GM.toast(res.message);
        if (res.ok) { var _ra2 = coreFn('renderAll'); if (_ra2) _ra2(); }
      };
      reader.readAsText(file);
      input.value = '';
    },
    confirmReset: function () {
      if (!confirm('Удалить ВСЕ данные: тренировки, питание, фото, настройки? Это необратимо.')) return;
      if (!confirm('Точно удалить? Резервной копии не будет.')) return;
      ST().resetAll();
    }
  };

  /* ---------- PR-тост ---------- */
  function showPRToast(pr, exName) {
    var box = el('gmPrToast');
    if (!box) return;
    box.innerHTML = '🏆 NEW PR! <span style="font-weight:600;font-size:11px;opacity:.85">' + esc(exName) + ' · 1RM ' + fmt1(pr.oneRM) + ' кг</span>';
    box.classList.add('show');
    clearTimeout(showPRToast._t);
    showPRToast._t = setTimeout(function () { box.classList.remove('show'); }, 3200);
  }

  /* ---------- Инициализация после загрузки ---------- */
  function init() {
    var S = GM.state();
    /* Тема: приоритет у GMTheme (light/dark/system), старые значения
       midnight/oled поддерживаются как совместимые. */
    var pref = (window.GMTheme && GMTheme.current()) || (S.settings && S.settings.theme) || 'system';
    if (window.GMTheme) GMTheme.apply(pref);
    else ST().applyTheme(pref);
    ST().applyModules();
    renderTodayCard();
    renderCheckin();
    renderActive();
    renderProgramsPane();
    renderTimersPane();
    renderProgressPane();
    renderSettingsPane();
    decorateCalendar();
    if (GM.rest && typeof GM.rest.init === 'function') GM.rest.init();
    if (GM.nav && typeof GM.nav.init === 'function') GM.nav.init();
  }

  GM.ui.init = init;
  GM.ui.showPRToast = showPRToast;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 60); });
  } else {
    setTimeout(init, 60);
  }
})(typeof window !== 'undefined' ? window : this);
