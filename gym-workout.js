/* ==========================================================================
   GymMind · gym-workout.js
   Логика переработанного раздела «Тренировка»: рекомендация «что делать
   сегодня», быстрый старт, пресеты, библиотека упражнений с фильтрами,
   запись прошедшей тренировки, прогресс-сводка.

   Зависимости: window.GM (создаёт index.html), GM.programs, GM.exdb,
   GM.ui, GM.timers. Все обращения защищены проверками.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  function P() { return GM.programs || null; }
  function X() { return GM.exdb || null; }
  function S() { return (typeof GM.state === 'function' ? GM.state() : (global.S || null)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(id) { return document.getElementById(id); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function daysAgoISO(n) {
    var d = new Date();
    d.setDate(d.getDate() - n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* ---------- История тренировок ---------- */
  function workouts() {
    var s = S();
    if (!s) return [];
    var list = s.workouts || s.history || [];
    if (!Array.isArray(list)) return [];
    return list.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
  }

  function lastWorkout() { return workouts()[0] || null; }

  /* ---------- Streak (дней подряд) ---------- */
  function streak() {
    var dates = {};
    workouts().forEach(function (w) { if (w.date) dates[w.date] = true; });
    var n = 0;
    for (var i = 0; i < 400; i++) {
      if (dates[daysAgoISO(i)]) n++;
      else if (i === 0) continue; /* сегодня может быть ещё не тренировался */
      else break;
    }
    return n;
  }

  /* ---------- Рекомендация «Что делать сегодня?» ---------- */
  function recommend() {
    var ws = workouts();
    var today = todayISO();
    var doneToday = ws.some(function (w) { return w.date === today; });
    if (doneToday) {
      return {
        title: 'Сегодня уже тренировались 💪',
        sub: 'Отличная работа! Можно сделать лёгкую растяжку или отдохнуть.',
        actions: [
          { label: 'Растяжка 10 мин', action: 'preset-stretch' },
          { label: 'Записать ещё одну', action: 'quick-log' }
        ]
      };
    }
    if (!ws.length) {
      return {
        title: 'Начнём с первого шага',
        sub: 'У вас пока нет тренировок. Предлагаю короткую тренировку дома — 20 минут, без инвентаря.',
        actions: [
          { label: 'Дом 20 мин', action: 'preset-home20' },
          { label: 'Выбрать программу', action: 'programs' }
        ]
      };
    }
    /* Простейшая эвристика: смотрим, что тренировали последние 3 дня */
    var recent = ws.filter(function (w) { return String(w.date || '') >= daysAgoISO(3); });
    var muscleHits = {};
    recent.forEach(function (w) {
      (w.exercises || []).forEach(function (ex) {
        var def = ex.exId && P() ? P().getExercise(ex.exId) : null;
        if (def && def.m) def.m.forEach(function (m) { muscleHits[m] = (muscleHits[m] || 0) + 1; });
      });
    });
    var upper = (muscleHits.chest || 0) + (muscleHits.lats || 0) + (muscleHits.upperback || 0) + (muscleHits.frontdelt || 0);
    var lower = (muscleHits.quads || 0) + (muscleHits.glutes || 0) + (muscleHits.hams || 0);

    if (upper > lower + 2) {
      return {
        title: 'Пора поработать над ногами',
        sub: 'Последние тренировки были в основном на верх тела. Предлагаю день ног.',
        actions: [
          { label: 'Зал — низ тела', action: 'preset-legs' },
          { label: 'Дом — ноги', action: 'preset-home20' }
        ]
      };
    }
    if (lower > upper + 2) {
      return {
        title: 'Пора поработать над верхом',
        sub: 'Ноги получали нагрузку чаще. Предлагаю тренировку на верх тела.',
        actions: [
          { label: 'Зал — верх тела', action: 'preset-upper' },
          { label: 'Дом — верх', action: 'preset-home20' }
        ]
      };
    }
    var daysSince = 99;
    if (ws[0] && ws[0].date) {
      var diff = Math.floor((new Date(today) - new Date(ws[0].date)) / 86400000);
      if (!isNaN(diff)) daysSince = diff;
    }
    if (daysSince >= 3) {
      return {
        title: 'Давно не тренировались',
        sub: 'Прошло ' + daysSince + ' дн. Начните с умеренной нагрузки, чтобы вернуться в ритм.',
        actions: [
          { label: 'Дом 20 мин', action: 'preset-home20' },
          { label: 'Растяжка 10 мин', action: 'preset-stretch' }
        ]
      };
    }
    return {
      title: 'Продолжайте в том же духе',
      sub: 'Баланс нагрузки в порядке. Можно повторить последнюю тренировку или взять программу.',
      actions: [
        { label: 'Повторить последнюю', action: 'continue-last' },
        { label: 'Из программы', action: 'programs' }
      ]
    };
  }

  function renderToday() {
    var host = el('gmTodayCard');
    if (!host) return;
    var r = recommend();
    var sub = el('gmTodaySub');
    var acts = el('gmTodayActions');
    var titleEl = host.querySelector('.gm-today-title');
    if (titleEl) titleEl.textContent = r.title;
    if (sub) sub.textContent = r.sub;
    bindTodayActions();
    if (acts) {
      /* БАГ (исправлено): действия рендерились как onclick="GM.workout.startPreset("stretch")"
         — двойные кавычки внутри атрибута рвали HTML, кнопка теряла обработчик
         и становилась не кликабельной. Теперь пишем действие в data-action
         (без кавычек) и ловим его делегированием ниже. */
      acts.innerHTML = r.actions.map(function (a) {
        return '<button type="button" class="gm-today-btn" data-action="' + esc(a.action) + '">' +
          esc(a.label) + '</button>';
      }).join('');
    }
  }

  /* Делегирование кликов по кнопкам карточки «Что делать сегодня?».
     Один обработчик на контейнер — работает и после перерисовки innerHTML. */
  var TODAY_ACTIONS = {
    'preset-home20': function () { startPreset('home20'); },
    'preset-legs': function () { startPreset('legs'); },
    'preset-upper': function () { startPreset('upper'); },
    'preset-stretch': function () { startPreset('stretch'); },
    'preset-outdoor': function () { startPreset('outdoor'); },
    'quick-log': function () { openQuickLog(); },
    'continue-last': function () { continueLast(); },
    'programs': function () { openPrograms(); },
    'blank': function () { startBlank(); }
  };

  function bindTodayActions() {
    var acts = el('gmTodayActions');
    if (!acts || acts.getAttribute('data-bound') === '1') return;
    acts.setAttribute('data-bound', '1');
    acts.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn) return;
      var key = btn.getAttribute('data-action');
      var fn = TODAY_ACTIONS[key];
      if (fn) { e.preventDefault(); fn(); }
    });
  }

  /* ---------- Пресеты ---------- */
  var PRESETS = [
    { id: 'home20', name: 'Дом 20 мин', ico: '🏠', desc: 'Без инвентаря', ex: ['h_squat_body', 'h_pushup_knee', 'h_glute_bridge', 'h_plank', 'h_crunch'] },
    { id: 'upper', name: 'Зал — верх', ico: '💪', desc: 'Грудь, спина, плечи', ex: ['g_bench_press', 'g_barbell_row', 'g_ohp', 'g_lat_pulldown_wide'] },
    { id: 'legs', name: 'Зал — низ', ico: '🦵', desc: 'Ноги и ягодицы', ex: ['g_squat', 'g_leg_press_45', 'g_leg_curl', 'g_calf_machine'] },
    { id: 'stretch', name: 'Растяжка 10 мин', ico: '🧘', desc: 'Мобильность', ex: ['m_cat_cow', 'm_hip_flexor', 'm_hamstring_stretch', 'm_shoulder_stretch', 'm_spinal_twist'] },
    { id: 'outdoor', name: 'Улица', ico: '🌳', desc: 'Турник и брусья', ex: ['o_pullup', 'o_dips', 'o_pushup', 'o_australian_pullup'] }
  ];

  function renderPresets() {
    var host = el('gmPresetRow');
    if (!host) return;
    host.innerHTML = PRESETS.map(function (p) {
      return '<button type="button" class="gm-preset" onclick="GM.workout.startPreset(\'' + p.id + '\')">' +
        '<span class="gm-preset-ico" aria-hidden="true">' + p.ico + '</span>' +
        '<span class="gm-preset-name">' + esc(p.name) + '</span>' +
        '<span class="gm-preset-desc">' + esc(p.desc) + '</span>' +
        '</button>';
    }).join('');
  }

  function startPreset(id) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) { p = PRESETS[i]; break; }
    if (!p) return;
    var exercises = p.ex.map(function (exId) {
      var def = P() && P().getExercise(exId);
      return {
        exId: exId,
        name: def ? def.name : exId,
        sets: (def && def.sets) || 3,
        reps: (def && def.reps) || '10-12',
        weight: 0,
        rest: (def && def.rest) || 60
      };
    });
    if (GM.ui && typeof GM.ui.startWorkoutFrom === 'function') {
      GM.ui.startWorkoutFrom({ title: p.name, exercises: exercises, source: 'preset' });
      if (typeof GM.ui.showSubtab === 'function') {
        var btn = document.querySelector('.gm-subtab[data-subtab="active"]');
        GM.ui.showSubtab('active', btn);
      }
      if (typeof GM.toast === 'function') GM.toast('Тренировка «' + p.name + '» начата');
    } else if (typeof global.startWorkout === 'function') {
      global.startWorkout();
    }
  }

  /* ---------- Быстрый старт ---------- */
  function startBlank() {
    if (GM.ui && typeof GM.ui.startWorkoutFrom === 'function') {
      GM.ui.startWorkoutFrom({ title: 'Тренировка', exercises: [], source: 'blank' });
      var btn = document.querySelector('.gm-subtab[data-subtab="active"]');
      if (btn && GM.ui.showSubtab) GM.ui.showSubtab('active', btn);
      if (typeof GM.toast === 'function') GM.toast('Тренировка начата — добавьте упражнения');
    } else if (typeof global.startWorkout === 'function') {
      global.startWorkout();
    }
  }

  function continueLast() {
    var last = lastWorkout();
    if (!last) {
      if (typeof GM.toast === 'function') GM.toast('Пока нет прошлых тренировок — начните с пустой');
      startBlank();
      return;
    }
    var exercises = (last.exercises || []).map(function (ex) {
      return {
        exId: ex.exId || ex.id || '',
        name: ex.name || (P() ? P().exName(ex.exId || ex.id) : 'Упражнение'),
        sets: ex.sets || 3,
        reps: ex.reps || '10-12',
        weight: ex.weight || 0,
        rest: ex.rest || 90
      };
    });
    if (!exercises.length) {
      if (typeof GM.toast === 'function') GM.toast('В прошлой тренировке не было упражнений');
      startBlank();
      return;
    }
    if (GM.ui && typeof GM.ui.startWorkoutFrom === 'function') {
      GM.ui.startWorkoutFrom({ title: (last.title || 'Тренировка') + ' (повтор)', exercises: exercises, source: 'repeat' });
      var btn = document.querySelector('.gm-subtab[data-subtab="active"]');
      if (btn && GM.ui.showSubtab) GM.ui.showSubtab('active', btn);
      if (typeof GM.toast === 'function') GM.toast('Повторяю прошлую тренировку');
    }
  }

  function openPrograms() {
    /* БАГ (исправлено): раньше здесь вызывался switchView('programs'), но
       раздела с таким id нет — «Программы» это ПОДТАБ внутри «Тренировки».
       switchView молча ничего не делал, и кнопка «Программы» в карточке
       рекомендации была не кликабельной. Теперь открываем подтаб.
       Второй баг: openWorkoutTab падал на GM.switchView (undefined) и
       обрывался ДО showSubtab — поэтому кнопка не работала и после первой
       правки. Оставляем запасные пути на случай, если мост недоступен. */
    if (GM.ui && typeof GM.ui.openWorkoutTab === 'function') {
      try {
        GM.ui.openWorkoutTab('programs');
        return;
      } catch (e) {
        if (global.console) console.warn('openPrograms:', e);
      }
    }
    if (typeof global.switchView === 'function') global.switchView('workout');
    if (GM.ui && typeof GM.ui.showSubtab === 'function') GM.ui.showSubtab('programs');
  }

  /* ---------- Запись прошедшей тренировки ---------- */
  function openQuickLog() {
    /* БАГ (исправлено): строки списка заполнялись ПОСЛЕ открытия модалки,
       поэтому первый рендер шёл по пустому массиву. Теперь данные
       готовятся заранее, а модалка открывается уже с готовым списком. */
    var recent = [];
    var seen = {};
    workouts().slice(0, 10).forEach(function (w) {
      (w.exercises || []).forEach(function (ex) {
        var id = ex.exId || ex.id;
        if (id && !seen[id]) { seen[id] = true; recent.push(id); }
      });
    });
    if (!recent.length) recent = ['h_squat_body', 'h_pushup_knee', 'h_plank'];

    _qlRows = recent.slice(0, 5).map(function (id) {
      var def = P() && P().getExercise(id);
      return { exId: id, name: def ? def.name : id, sets: 3, reps: '10-12', weight: 0 };
    });

    var html = '<div class="gm-modal-body">' +
      '<p class="kpi-sub" style="margin:0 0 12px">Выберите упражнения и укажите подходы. Тренировка сохранится в историю.</p>' +
      '<div class="field"><label for="gmQLTitle">Название</label><input id="gmQLTitle" placeholder="Например: Тренировка дома" autocomplete="off" /></div>' +
      '<div class="field"><label for="gmQLDate">Дата</label><input id="gmQLDate" type="date" value="' + todayISO() + '" /></div>' +
      '<div class="field"><label>Упражнения</label><div id="gmQLList" class="gm-ql-list"></div></div>' +
      '<button type="button" class="btn sm ghost" onclick="GM.workout.qlAdd()">+ Добавить упражнение</button>' +
      '</div>' +
      '<div class="gm-modal-foot">' +
      '<button type="button" class="btn ghost" onclick="GM.closeModal()">Отмена</button>' +
      '<button type="button" class="btn primary" onclick="GM.workout.qlSave()">Сохранить тренировку</button>' +
      '</div>';

    if (typeof GM.openModal === 'function') {
      GM.openModal('Записать прошедшую тренировку', html);
    }
    renderQL();
  }

  var _qlRows = [];

  function renderQL() {
    var host = el('gmQLList');
    if (!host) return;
    if (!_qlRows.length) {
      host.innerHTML = '<p class="kpi-sub" style="margin:0">Пока пусто — добавьте упражнение.</p>';
      return;
    }
    host.innerHTML = _qlRows.map(function (r, i) {
      return '<div class="gm-ql-row">' +
        '<div class="gm-ql-name">' + esc(r.name) + '</div>' +
        '<input type="number" inputmode="numeric" min="1" max="20" value="' + r.sets + '" aria-label="Подходы" onchange="GM.workout.qlSet(' + i + ',\'sets\',this.value)" />' +
        '<input type="text" value="' + esc(r.reps) + '" aria-label="Повторы" onchange="GM.workout.qlSet(' + i + ',\'reps\',this.value)" />' +
        '<input type="number" inputmode="decimal" min="0" step="0.5" value="' + r.weight + '" aria-label="Вес" onchange="GM.workout.qlSet(' + i + ',\'weight\',this.value)" />' +
        '<button type="button" class="gm-ql-del" aria-label="Удалить" onclick="GM.workout.qlDel(' + i + ')">✕</button>' +
        '</div>';
    }).join('');
  }

  function qlSet(i, key, val) {
    if (!_qlRows[i]) return;
    _qlRows[i][key] = key === 'reps' ? String(val) : (Number(val) || 0);
  }
  function qlDel(i) { _qlRows.splice(i, 1); renderQL(); }

  function qlAdd() {
    var all = (P() && P().EXERCISES) || [];
    var html = '<div class="field"><label for="gmQLPick">Упражнение</label><select id="gmQLPick">' +
      all.slice(0, 400).map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.name) + '</option>'; }).join('') +
      '</select></div><div class="gm-modal-foot">' +
      '<button type="button" class="btn ghost" onclick="GM.workout.qlAddCancel()">Отмена</button>' +
      '<button type="button" class="btn primary" onclick="GM.workout.qlAddConfirm()">Добавить</button></div>';
    /* Запоминаем, что поверх открыт выбор упражнения — чтобы «Отмена»
       вернула лист записи тренировки, а не закрыла всё. */
    _qlPicking = true;
    if (typeof GM.openModal === 'function') GM.openModal('Добавить упражнение', html);
  }

  var _qlPicking = false;

  function qlAddCancel() {
    _qlPicking = false;
    if (typeof GM.closeModal === 'function') GM.closeModal();
    setTimeout(function () { openQuickLogRestore(); }, 60);
  }

  function qlAddConfirm() {
    var sel = el('gmQLPick');
    if (!sel) return;
    var id = sel.value;
    var def = P() && P().getExercise(id);
    _qlRows.push({ exId: id, name: def ? def.name : id, sets: 3, reps: '10-12', weight: 0 });
    _qlPicking = false;
    if (typeof GM.closeModal === 'function') GM.closeModal();
    /* Возвращаемся в лист записи тренировки с обновлённым списком. */
    setTimeout(function () { openQuickLogRestore(); }, 60);
  }

  function openQuickLogRestore() {
    /* После закрытия вложенной модалки перерисовываем лист записи
       заново — с сохранением уже введённых строк и названия. */
    if (!_qlRows.length && !_qlPicking) return;
    _qlPicking = false;
    openQuickLog();
  }

  function qlSave() {
    if (!_qlRows.length) {
      if (typeof GM.toast === 'function') GM.toast('Добавьте хотя бы одно упражнение');
      return;
    }
    var s = S();
    if (!s) return;
    var titleEl = el('gmQLTitle');
    var dateEl = el('gmQLDate');
    var w = {
      id: 'w_' + Date.now().toString(36),
      date: (dateEl && dateEl.value) || todayISO(),
      title: (titleEl && titleEl.value.trim()) || 'Тренировка',
      duration: 45,
      exercises: _qlRows.map(function (r) {
        return { exId: r.exId, name: r.name, sets: r.sets, reps: r.reps, weight: r.weight };
      })
    };
    if (!Array.isArray(s.workouts)) s.workouts = [];
    s.workouts.push(w);
    if (typeof GM.save === 'function') GM.save();
    else if (typeof global.save === 'function') global.save();
    if (typeof GM.closeModal === 'function') GM.closeModal();
    if (typeof GM.toast === 'function') GM.toast('Тренировка сохранена');
    _qlRows = [];
    renderToday();
    renderProgress();
    if (typeof global.renderWorkoutList === 'function') global.renderWorkoutList();
  }

  /* ---------- Библиотека упражнений ---------- */
  var libState = { q: '', place: '', equip: '', muscle: '', level: '', kind: '', shown: 40 };

  function renderLibFilters() {
    var host = el('gmLibFilters');
    if (!host) return;
    var Xm = X();
    var facets = Xm ? Xm.facets() : { equip: [], muscles: [] };
    var P_ = P();
    var groups = [
      { key: 'place', label: 'Место', opts: [['home', 'Дом'], ['gym', 'Зал'], ['outdoor', 'Улица']] },
      { key: 'level', label: 'Уровень', opts: [['beginner', 'Новичок'], ['intermediate', 'Средний'], ['advanced', 'Продвинутый']] },
      { key: 'kind', label: 'Тип', opts: [['strength', 'Сила'], ['cardio', 'Кардио'], ['mobility', 'Мобильность'], ['warmup', 'Разминка']] },
      { key: 'equip', label: 'Инвентарь', opts: facets.equip.map(function (e) { return [e, e]; }) },
      { key: 'muscle', label: 'Мышцы', opts: (P_ ? P_.MUSCLES : []).map(function (m) { return [m.id, m.short]; }) }
    ];
    var html = '';
    groups.forEach(function (g) {
      html += '<div class="gm-chip-group"><span class="gm-chip-label">' + esc(g.label) + '</span>';
      g.opts.forEach(function (o) {
        var active = libState[g.key] === o[0] ? ' active' : '';
        html += '<button type="button" class="gm-chip' + active + '" data-k="' + g.key + '" data-v="' + esc(o[0]) + '" onclick="GM.workout.libFilter(\'' + g.key + '\',\'' + esc(o[0]) + '\')">' + esc(o[1]) + '</button>';
      });
      html += '</div>';
    });
    host.innerHTML = html;
  }

  function libFilter(key, val) {
    libState[key] = libState[key] === val ? '' : val;
    libState.shown = 40;
    renderLibFilters();
    renderLib();
  }

  function libSearch(q) {
    libState.q = String(q || '');
    libState.shown = 40;
    renderLib();
  }

  function libReset() {
    libState = { q: '', place: '', equip: '', muscle: '', level: '', kind: '', shown: 40 };
    var inp = el('gmLibSearch');
    if (inp) inp.value = '';
    renderLibFilters();
    renderLib();
  }

  function libMore() {
    libState.shown += 40;
    renderLib();
  }

  function renderLib() {
    var host = el('gmLibResults');
    var countEl = el('gmLibCount');
    var moreBtn = el('gmLibMore');
    if (!host) return;
    var Xm = X();
    if (!Xm) { host.innerHTML = '<p class="kpi-sub">Библиотека загружается…</p>'; return; }
    var list = Xm.filter(libState);
    if (countEl) countEl.textContent = 'Найдено: ' + list.length;
    if (!list.length) {
      host.innerHTML = '<div class="gm-empty"><div class="gm-empty-ico">🔍</div><p>Ничего не найдено — попробуйте сбросить фильтры.</p><button type="button" class="btn sm ghost" onclick="GM.workout.libReset()">Сбросить фильтры</button></div>';
      if (moreBtn) moreBtn.hidden = true;
      return;
    }
    var slice = list.slice(0, libState.shown);
    host.innerHTML = slice.map(function (e) {
      var placeLbl = (e.place || []).map(function (p) { return Xm.PLACE_LABEL[p] || p; }).join(' · ');
      var lvl = Xm.LEVEL_LABEL[e.level] || e.level || '';
      return '<div class="gm-ex-card">' +
        '<div class="gm-ex-main">' +
        '<div class="gm-ex-name">' + esc(e.name) + '</div>' +
        '<div class="gm-ex-badges">' +
        (placeLbl ? '<span class="gm-badge">' + esc(placeLbl) + '</span>' : '') +
        (e.eq ? '<span class="gm-badge">' + esc(e.eq) + '</span>' : '') +
        (lvl ? '<span class="gm-badge gm-badge-lvl">' + esc(lvl) + '</span>' : '') +
        '</div></div>' +
        '<div class="gm-ex-actions">' +
        '<button type="button" class="gm-ex-btn" onclick="GM.workout.libAdd(\'' + esc(e.id) + '\')">+ В тренировку</button>' +
        '<button type="button" class="gm-ex-btn gm-ex-btn-ghost" onclick="GM.workout.libDetail(\'' + esc(e.id) + '\')">Подробнее</button>' +
        '</div></div>';
    }).join('');
    if (moreBtn) moreBtn.hidden = list.length <= libState.shown;
  }

  function libAdd(id) {
    var def = P() && P().getExercise(id);
    if (!def) return;
    if (GM.ui && typeof GM.ui.startWorkoutFrom === 'function') {
      var s = S();
      var active = s && s.activeWorkout;
      if (active && active.exercises) {
        active.exercises.push({
          exId: id, name: def.name, sets: def.sets || 3, reps: def.reps || '10-12', weight: 0, rest: def.rest || 90
        });
        if (typeof GM.save === 'function') GM.save();
        if (typeof GM.ui.renderActivePane === 'function') GM.ui.renderActivePane();
        if (typeof GM.toast === 'function') GM.toast('«' + def.name + '» добавлено в тренировку');
      } else {
        startPresetFromExercise(def);
      }
    }
  }

  function startPresetFromExercise(def) {
    if (GM.ui && typeof GM.ui.startWorkoutFrom === 'function') {
      GM.ui.startWorkoutFrom({
        title: 'Тренировка',
        exercises: [{ exId: def.id, name: def.name, sets: def.sets || 3, reps: def.reps || '10-12', weight: 0, rest: def.rest || 90 }],
        source: 'library'
      });
      var btn = document.querySelector('.gm-subtab[data-subtab="active"]');
      if (btn && GM.ui.showSubtab) GM.ui.showSubtab('active', btn);
      if (typeof GM.toast === 'function') GM.toast('Тренировка начата с «' + def.name + '»');
    }
  }

  function libDetail(id) {
    var def = P() && P().getExercise(id);
    if (!def) return;
    var Xm = X();
    var html = '<div class="gm-modal-body">';
    if (def.desc) html += '<p class="gm-detail-desc">' + esc(def.desc) + '</p>';
    if (def.technique && def.technique.length) {
      html += '<h4 class="gm-detail-h">Техника</h4><ol class="gm-detail-list">' +
        def.technique.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>';
    }
    if (def.mistakes && def.mistakes.length) {
      html += '<h4 class="gm-detail-h">Частые ошибки</h4><ul class="gm-detail-list gm-detail-warn">' +
        def.mistakes.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    }
    var alts = (P() && P().alternatives) ? P().alternatives(id, 3) : [];
    if (alts.length) {
      html += '<h4 class="gm-detail-h">Чем заменить</h4><div class="gm-detail-alts">' +
        alts.map(function (a) { return '<span class="gm-badge">' + esc(P().exName(a)) + '</span>'; }).join('') + '</div>';
    }
    html += '</div><div class="gm-modal-foot">' +
      '<button type="button" class="btn ghost" onclick="GM.closeModal()">Закрыть</button>' +
      '<button type="button" class="btn primary" onclick="GM.closeModal();GM.workout.libAdd(\'' + esc(id) + '\')">+ В тренировку</button>' +
      '</div>';
    if (typeof GM.openModal === 'function') GM.openModal(def.name, html);
  }

  /* ---------- Прогресс-сводка ---------- */
  function renderProgress() {
    var host = el('gmProgressGrid');
    if (!host) return;
    var ws = workouts();
    var week = ws.filter(function (w) { return String(w.date || '') >= daysAgoISO(6); });
    var tonnage = 0;
    week.forEach(function (w) {
      (w.exercises || []).forEach(function (ex) {
        var sets = Number(ex.sets) || 0;
        var reps = parseInt(String(ex.reps || '').split('-')[0], 10) || 0;
        var weight = Number(ex.weight) || 0;
        tonnage += sets * reps * weight;
      });
    });
    var st = streak();
    var items = [
      { label: 'Тренировок за неделю', value: week.length, ico: '📅' },
      { label: 'Тоннаж за неделю', value: Math.round(tonnage) + ' кг', ico: '🏋️' },
      { label: 'Дней подряд', value: st, ico: '🔥' },
      { label: 'Всего тренировок', value: ws.length, ico: '📊' }
    ];
    host.innerHTML = items.map(function (i) {
      return '<div class="gm-progress-item"><span class="gm-progress-ico" aria-hidden="true">' + i.ico + '</span>' +
        '<span class="gm-progress-val">' + esc(i.value) + '</span>' +
        '<span class="gm-progress-lbl">' + esc(i.label) + '</span></div>';
    }).join('');
  }

  /* ---------- Публичный API ---------- */
  GM.workout = {
    recommend: recommend,
    renderToday: renderToday,
    renderPresets: renderPresets,
    renderProgress: renderProgress,
    startPreset: startPreset,
    startBlank: startBlank,
    continueLast: continueLast,
    openPrograms: openPrograms,
    openQuickLog: openQuickLog,
    qlSet: qlSet,
    qlDel: qlDel,
    qlAdd: qlAdd,
    qlAddConfirm: qlAddConfirm,
    qlAddCancel: qlAddCancel,
    qlSave: qlSave,
    libFilter: libFilter,
    libSearch: libSearch,
    libReset: libReset,
    libMore: libMore,
    libAdd: libAdd,
    libDetail: libDetail,
    renderLibFilters: renderLibFilters,
    renderLib: renderLib,
    PRESETS: PRESETS,
    streak: streak
  };

  /* Инициализация при загрузке */
  function boot() {
    if (X() && P() && X().mergeInto) X().mergeInto(P());
    renderToday();
    renderPresets();
    renderLibFilters();
    renderLib();
    renderProgress();
    var cont = el('gmContinueSub');
    if (cont) {
      var last = lastWorkout();
      cont.textContent = last ? (last.title || 'Прошлая тренировка') : 'Пока нет прошлых тренировок';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    setTimeout(boot, 0);
  }

  /* Перерисовка при переключении на раздел «Тренировка» */
  document.addEventListener('gm:view', function (e) {
    if (e && e.detail && e.detail.view === 'workout') boot();
  });

})(typeof window !== 'undefined' ? window : this);
