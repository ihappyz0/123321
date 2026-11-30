/* ==========================================================================
   gym-active-session.js
   Полноэкранный режим активной тренировки — «одно упражнение на экран».

   Структура экрана (сверху вниз):
     1. Шапка: название тренировки, живой таймер, счётчик подходов, объём,
        кнопка «свернуть».
     2. Полоса прогресса тренировки.
     3. Демо-блок: анимированная схема выполнения упражнения (SVG-анимация
        по типу движения) + название, целевые повторы, отдых, прошлый раз.
     4. Список подходов: номер, поле «кг», поле «повт», удалить.
     5. Подвал: «+ подход», «Завершить».

   Навигация между упражнениями — стрелки ‹ › в шапке демо-блока и
   горизонтальный свайп по демо-блоку. Один экран = одно упражнение,
   никакого длинного скролла из десятка карточек.

   ВАЖНО:
   • Все цвета — только токены design-system.css (--bg, --surface, --text,
     --accent...), поэтому работают light / dark / midnight / oled.
   • Таймеры считаются от абсолютных меток времени (startedAt, restEndsAt),
     а не инкрементом — не «замирают» при сворачивании вкладки.
   • Состояние сессии персистится в localStorage и восстанавливается
     при загрузке страницы.
   • Окно можно свернуть — тренировка продолжается, вернуться можно
     пилюлей «К тренировке» или карточкой в разделе «Тренировка».

   Зависимости (все опциональны, есть фолбэки):
     GM.state() / GM.save()      — состояние приложения
     GM.toast(msg)               — всплывающее уведомление
     GM.ui.renderActive()        — перерисовка вкладки «Активная»
     GM.exdb.get(id)             — карточка упражнения (мышцы, техника)
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};
  var ROOT_ID = 'gmActiveSession';
  var PILL_ID = 'gmActivePill';
  var LS_KEY = 'gm_active_session_v2';

  var root = null;
  var pill = null;
  var tickId = null;
  var restId = null;
  var restLeft = 0;
  var restTotal = 0;
  var restExName = '';
  var restEndsAt = 0;          /* абсолютная метка окончания отдыха (ms) */
  var collapsed = false;       /* окно свёрнуто, но тренировка идёт */
  var curEx = 0;               /* индекс открытого упражнения */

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

  function exercises() {
    var aw = activeWorkout();
    return (aw && aw.exercises) ? aw.exercises : [];
  }

  function clampEx() {
    var n = exercises().length;
    if (!n) { curEx = 0; return; }
    if (curEx < 0) curEx = 0;
    if (curEx > n - 1) curEx = n - 1;
  }

  /* ---------- персист состояния сессии ---------- */

  function persist() {
    try {
      var aw = activeWorkout();
      if (!aw) { global.localStorage.removeItem(LS_KEY); return; }
      global.localStorage.setItem(LS_KEY, JSON.stringify({
        v: 2,
        collapsed: collapsed,
        curEx: curEx,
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
      return (o && o.v === 2) ? o : null;
    } catch (e) { return null; }
  }

  function clearPersist() {
    try { global.localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
  }

  /* Остаток отдыха считаем от абсолютной метки, а не декрементом. */
  function restRemaining() {
    if (!restEndsAt) return 0;
    return Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000));
  }

  function totals() {
    var totalSets = 0, doneSets = 0, volume = 0;
    exercises().forEach(function (ex) {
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

  function exTotals(ex) {
    var done = 0, total = 0;
    (ex.sets || []).forEach(function (st) { total += 1; if (st.done) done += 1; });
    return { done: done, total: total };
  }

  /* ---------- демо-анимация упражнения ----------
     Библиотека упражнений не содержит GIF, поэтому рисуем реалистичную
     SVG-сцену: видно, на чём лежит/стоит человек (скамья, коврик, пол,
     стойка), что он держит (штанга, гантели, рукоять блока, турник)
     и как именно движется снаряд.

     Каждая сцена — это «поза A» и «поза B», между которыми CSS
     интерполирует через transform. Сцена собирается из частей:
       • опора  — скамья / коврик / пол / стойка / рама блока
       • тело   — голова, корпус, руки, ноги (поза зависит от движения)
       • снаряд — штанга с блинами, гантели, рукоять, перекладина

     Позы описаны в координатах viewBox 0 0 200 150, земля на y=132. */

  var DEMO_KIND = {
    bench:   { label: 'Жим лёжа',      hint: 'Лягте на скамью, лопатки сведены, гриф над грудью' },
    press:   { label: 'Жим',           hint: 'Выжимайте снаряд по дуге от груди вверх' },
    pull:    { label: 'Тяга',          hint: 'Тяните снаряд к корпусу, локти вдоль тела' },
    pulldown:{ label: 'Тяга сверху',   hint: 'Тяните перекладину к груди, не раскачивайтесь' },
    squat:   { label: 'Присед',        hint: 'Таз назад, колени по линии стоп' },
    hinge:   { label: 'Наклон',        hint: 'Таз назад, спина прямая' },
    curl:    { label: 'Сгибание',      hint: 'Сгибайте руку без раскачки корпуса' },
    core:    { label: 'Корпус',        hint: 'Держите поясницу прижатой' },
    cardio:  { label: 'Кардио',        hint: 'Ровный ритм, дыхание не задерживайте' }
  };

  /* Определяем тип движения по названию и мышцам упражнения. */
  function demoKind(ex) {
    var n = String(ex.name || '').toLowerCase();
    var m = (ex.muscles || []).join(' ').toLowerCase();
    if (/жим лёжа|жим лежа|bench|жим гантел.*лёж|разводк|разведен.*лёж|fly/.test(n)) return 'bench';
    if (/присед|приседа|выпад|гоблет|squat|lunge/.test(n)) return 'squat';
    if (/становая|румын|наклон|hinge|deadlift|good ?morning/.test(n)) return 'hinge';
    if (/подтягиван|верхн.*блок|тяга сверху|pulldown|pull-?up|chin-?up/.test(n)) return 'pulldown';
    if (/жим|отжиман|брусь|press|push|dip/.test(n)) return 'press';
    if (/тяга|блок|гребл|pull|row/.test(n)) return 'pull';
    if (/бицепс|сгибан|curl|трицепс|разгибан|extension/.test(n)) return 'curl';
    if (/планк|скручиван|пресс|корпус|plank|crunch|abs|подъ[её]м ног/.test(n)) return 'core';
    if (/бег|вело|скакалк|эллипс|кардио|run|bike|jump|cardio|ходьб/.test(n)) return 'cardio';
    if (/chest|груд/.test(m)) return 'press';
    if (/back|спин|lat/.test(m)) return 'pull';
    if (/quad|leg|ног/.test(m)) return 'squat';
    return 'press';
  }

  /* --- части сцены --- */

  /* Скамья: сиденье + стойки. Опора для жима лёжа. */
  function partBench() {
    return '<g class="gmas-demo-bench">' +
      '<rect x="46" y="86" width="108" height="9" rx="4"></rect>' +
      '<rect x="58" y="95" width="7" height="37" rx="3"></rect>' +
      '<rect x="134" y="95" width="7" height="37" rx="3"></rect>' +
      '<rect x="52" y="128" width="19" height="5" rx="2.5"></rect>' +
      '<rect x="128" y="128" width="19" height="5" rx="2.5"></rect>' +
      '</g>';
  }

  /* Стойки для штанги (присед). */
  function partRack() {
    return '<g class="gmas-demo-rack">' +
      '<rect x="26" y="52" width="6" height="80" rx="3"></rect>' +
      '<rect x="168" y="52" width="6" height="80" rx="3"></rect>' +
      '<rect x="26" y="52" width="148" height="5" rx="2.5" opacity=".45"></rect>' +
      '</g>';
  }

  /* Коврик на полу. */
  function partMat() {
    return '<g class="gmas-demo-mat">' +
      '<rect x="24" y="126" width="152" height="8" rx="4"></rect>' +
      '</g>';
  }

  /* Рама блока сверху (тяга верхнего блока). */
  function partFrame() {
    return '<g class="gmas-demo-frame">' +
      '<rect x="30" y="14" width="140" height="6" rx="3"></rect>' +
      '<rect x="30" y="14" width="6" height="118" rx="3"></rect>' +
      '<rect x="164" y="14" width="6" height="118" rx="3"></rect>' +
      '</g>';
  }

  /* Штанга: гриф + блины. cx, cy — центр грифа. */
  function partBarbell(cx, cy, half) {
    half = half || 52;
    return '<g class="gmas-demo-bar" data-cx="' + cx + '" data-cy="' + cy + '">' +
      '<rect x="' + (cx - half) + '" y="' + (cy - 3) + '" width="' + (half * 2) + '" height="6" rx="3"></rect>' +
      '<rect x="' + (cx - half) + '" y="' + (cy - 13) + '" width="9" height="26" rx="3"></rect>' +
      '<rect x="' + (cx + half - 9) + '" y="' + (cy - 13) + '" width="9" height="26" rx="3"></rect>' +
      '</g>';
  }

  /* Пара гантелей. */
  function partDumbbells(cx, cy, spread) {
    spread = spread || 26;
    return '<g class="gmas-demo-bar">' +
      '<rect x="' + (cx - spread - 9) + '" y="' + (cy - 3) + '" width="18" height="6" rx="3"></rect>' +
      '<rect x="' + (cx + spread - 9) + '" y="' + (cy - 3) + '" width="18" height="6" rx="3"></rect>' +
      '<rect x="' + (cx - spread - 13) + '" y="' + (cy - 8) + '" width="8" height="16" rx="3"></rect>' +
      '<rect x="' + (cx + spread + 5) + '" y="' + (cy - 8) + '" width="8" height="16" rx="3"></rect>' +
      '</g>';
  }

  /* Перекладина / рукоять блока. */
  function partHandle(cx, cy, half) {
    half = half || 34;
    return '<g class="gmas-demo-bar">' +
      '<rect x="' + (cx - half) + '" y="' + (cy - 3) + '" width="' + (half * 2) + '" height="6" rx="3"></rect>' +
      '</g>';
  }

  /* --- тело ---
     Каждая поза — набор линий. Классы .gmas-demo-limb для обводки. */
  function limb(d) { return '<path class="gmas-demo-limb" d="' + d + '"></path>'; }
  function head(cx, cy) { return '<circle class="gmas-demo-head" cx="' + cx + '" cy="' + cy + '" r="9"></circle>'; }

  /* Стоящая фигура: ноги, корпус, руки. */
  function bodyStanding(armD) {
    return '<g class="gmas-demo-body">' +
      head(100, 44) +
      limb('M100 53 L100 88') +                 /* корпус */
      limb('M100 88 L88 128') + limb('M100 88 L112 128') +  /* ноги */
      '<g class="gmas-demo-arms">' + armD + '</g>' +
      '</g>';
  }

  /* Лежащая на скамье фигура (вид сбоку). */
  function bodyBench(armD) {
    return '<g class="gmas-demo-body">' +
      head(56, 78) +
      limb('M65 80 L128 82') +                  /* корпус вдоль скамьи */
      limb('M128 82 L146 96 L150 128') +        /* бедро + голень */
      '<g class="gmas-demo-arms">' + armD + '</g>' +
      '</g>';
  }

  /* Фигура на коврике (планка / пресс). */
  function bodyFloor(armD) {
    return '<g class="gmas-demo-body">' +
      head(46, 104) +
      limb('M55 108 L120 112') +
      limb('M120 112 L146 122') +
      '<g class="gmas-demo-arms">' + armD + '</g>' +
      '</g>';
  }

  /* Собираем сцену по типу движения. */
  function demoScene(kind) {
    var svgOpen = '<svg class="gmas-demo-svg is-' + kind + '" viewBox="0 0 200 150" ' +
      'role="img" aria-label="Схема выполнения упражнения">';
    var floor = '<rect class="gmas-demo-floor" x="8" y="132" width="184" height="4" rx="2"></rect>';
    var out = '';

    if (kind === 'bench') {
      out = partBench() +
        bodyBench(limb('M70 82 L96 66') + limb('M96 66 L104 52')) +
        partBarbell(104, 52, 46);
    } else if (kind === 'press') {
      out = bodyStanding(limb('M100 60 L78 58') + limb('M100 60 L122 58')) +
        partBarbell(100, 58, 50);
    } else if (kind === 'pull') {
      out = bodyStanding(limb('M100 60 L84 74') + limb('M100 60 L116 74')) +
        partHandle(100, 74, 30);
    } else if (kind === 'pulldown') {
      out = partFrame() +
        bodyStanding(limb('M100 60 L84 40') + limb('M100 60 L116 40')) +
        partHandle(100, 40, 34);
    } else if (kind === 'squat') {
      out = partRack() +
        bodyStanding(limb('M100 60 L76 56') + limb('M100 60 L124 56')) +
        partBarbell(100, 56, 52);
    } else if (kind === 'hinge') {
      out = bodyStanding(limb('M100 62 L100 92')) +
        partBarbell(100, 92, 48);
    } else if (kind === 'curl') {
      out = bodyStanding(limb('M100 60 L86 84') + limb('M100 60 L114 84')) +
        partDumbbells(100, 84, 24);
    } else if (kind === 'core') {
      out = partMat() +
        bodyFloor(limb('M62 110 L62 126') + limb('M78 110 L78 126')) +
        '<rect class="gmas-demo-mat" x="24" y="126" width="152" height="8" rx="4"></rect>';
    } else { /* cardio */
      out = '<g class="gmas-demo-gear">' +
        '<circle class="gmas-demo-wheel" cx="100" cy="96" r="34"></circle>' +
        '<path class="gmas-demo-spoke" d="M100 96 L100 66"></path>' +
        '<path class="gmas-demo-spoke" d="M100 96 L126 110"></path>' +
        '<path class="gmas-demo-spoke" d="M100 96 L74 110"></path>' +
        '</g>' +
        bodyStanding(limb('M100 60 L78 78') + limb('M100 60 L122 78'));
    }

    return svgOpen + floor + out + '</svg>';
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

  function renderEmpty(el) {
    el.innerHTML =
      '<div class="gmas-head">' +
        '<div class="gmas-head-main">' +
          '<h2 class="gmas-title">Тренировка</h2>' +
          '<div class="gmas-sub">Активной тренировки нет</div>' +
        '</div>' +
        '<button type="button" class="gmas-min" aria-label="Закрыть" data-gmas="close">✕</button>' +
      '</div>' +
      '<div class="gmas-body">' +
        '<div class="gmas-empty">' +
          '<div class="gmas-empty-ico" aria-hidden="true">🏋️</div>' +
          '<p>Активной тренировки нет.<br>Начните новую из раздела «Тренировка».</p>' +
        '</div>' +
      '</div>';
  }

  function render() {
    var el = ensureRoot();
    var aw = activeWorkout();

    if (!aw) { renderEmpty(el); syncPill(); return; }

    var list = exercises();
    clampEx();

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

      '<div class="gmas-body">';

    if (!list.length) {
      html += '<div class="gmas-empty">' +
        '<div class="gmas-empty-ico" aria-hidden="true">➕</div>' +
        '<p>В тренировке пока нет упражнений.<br>Добавьте первое, чтобы записывать подходы.</p>' +
        '</div>';
    } else {
      html += renderExercise(list[curEx], curEx, list.length);
    }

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

  /* Карточка упражнения из библиотеки: техника, ошибки, описание. */
  function exInfo(ex) {
    var rec = null;
    try {
      if (GM.exdb && typeof GM.exdb.get === 'function') rec = GM.exdb.get(ex.id);
    } catch (e) { rec = null; }
    if (!rec) return null;
    return {
      desc: rec.desc || '',
      technique: (rec.technique || []).slice(0, 6),
      mistakes: (rec.mistakes || []).slice(0, 4),
      equip: rec.eq || ''
    };
  }

  /* Один экран = одно упражнение. */
  function renderExercise(ex, ei, count) {
    var et = exTotals(ex);
    var allDone = et.total > 0 && et.done === et.total;
    var kind = demoKind(ex);
    var meta = DEMO_KIND[kind] || DEMO_KIND.press;
    var info = exInfo(ex);

    var h = '<div class="gmas-exview' + (allDone ? ' complete' : '') + '">';

    /* --- Демо-блок --- */
    h += '<div class="gmas-demo" data-gmas="demo">' +
      '<div class="gmas-demo-stage">' + demoScene(kind) + '</div>' +
      '<div class="gmas-demo-nav">' +
        '<button type="button" class="gmas-demo-arrow" data-gmas="prev-ex" ' +
          (ei <= 0 ? 'disabled' : '') + ' aria-label="Предыдущее упражнение">‹</button>' +
        '<span class="gmas-demo-count">' + (ei + 1) + ' / ' + count + '</span>' +
        '<button type="button" class="gmas-demo-arrow" data-gmas="next-ex" ' +
          (ei >= count - 1 ? 'disabled' : '') + ' aria-label="Следующее упражнение">›</button>' +
      '</div>' +
    '</div>';

    /* --- Название и параметры --- */
    h += '<div class="gmas-ex-title">' +
      '<h3>' + esc(ex.name || 'Упражнение') + '</h3>' +
      '<div class="gmas-ex-meta">' +
        (ex.reps ? esc(ex.reps) + ' повт' : '') +
        (ex.reps ? ' · ' : '') +
        'отдых ' + (Number(ex.rest) || 90) + ' с' +
        ' · <span class="gmas-ex-count">' + et.done + '/' + et.total + '</span>' +
      '</div>' +
      '<div class="gmas-demo-hint">' + esc(meta.hint) + '</div>' +
      (ex.prevLabel ? '<div class="gmas-ex-prev">' + esc(ex.prevLabel) + '</div>' : '') +
    '</div>';

    /* --- Техника выполнения --- */
    if (info && (info.technique.length || info.desc)) {
      h += '<details class="gmas-tech"' + (info.technique.length ? ' open' : '') + '>' +
        '<summary class="gmas-tech-sum">' +
          '<span class="gmas-tech-ico" aria-hidden="true">📋</span>' +
          '<span>Техника выполнения</span>' +
          (info.equip ? '<span class="gmas-tech-eq">' + esc(info.equip) + '</span>' : '') +
        '</summary>' +
        '<div class="gmas-tech-body">' +
          (info.desc ? '<p class="gmas-tech-desc">' + esc(info.desc) + '</p>' : '') +
          (info.technique.length
            ? '<ol class="gmas-tech-list">' +
                info.technique.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
              '</ol>'
            : '') +
          (info.mistakes.length
            ? '<div class="gmas-tech-mist">' +
                '<div class="gmas-tech-mist-lbl">Частые ошибки</div>' +
                '<ul>' + info.mistakes.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
              '</div>'
            : '') +
        '</div>' +
      '</details>';
    }

    /* --- Таймер отдыха --- */
    h += '<div class="gmas-rest" data-gmas="rest" hidden>' +
      '<div class="gmas-rest-ring">' +
        '<svg width="64" height="64" viewBox="0 0 72 72" aria-hidden="true">' +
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

    /* --- Подходы --- */
    h += '<div class="gmas-sets-head">' +
      '<span class="gmas-sets-lbl">Подходы</span>' +
      '<button type="button" class="gmas-ex-add" data-gmas="addset" data-ei="' + ei + '">+ подход</button>' +
    '</div>';

    h += '<div class="gmas-set-head" aria-hidden="true">' +
      '<span></span><span>кг</span><span>повт</span><span></span>' +
    '</div>';

    (ex.sets || []).forEach(function (st, si) {
      h += '<div class="gmas-set' + (st.done ? ' done' : '') + '">' +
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

    h += '</div>';
    return h;
  }

  /* ---------- таймер длительности ---------- */

  function paintHead() {
    var aw = activeWorkout();
    if (!aw) { syncPill(); return; }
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

  function runRestInterval() {
    if (restId) { clearInterval(restId); restId = null; }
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

  function startRest(seconds, exName) {
    restTotal = Math.max(1, Number(seconds) || 90);
    restEndsAt = Date.now() + restTotal * 1000;
    restLeft = restTotal;
    restExName = exName || '';
    var lbl = root && root.querySelector('.gmas-rest-lbl');
    if (lbl) lbl.textContent = 'Отдых' + (restExName ? ' · ' + restExName : '');
    paintRest();
    persist();
    runRestInterval();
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
    var list = exercises();
    if (!list[ei]) return null;
    var ex = list[ei];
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
    var list = exercises();
    if (!list[ei]) return;
    var ex = list[ei];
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
    var list = exercises();
    if (!list[ei]) return;
    var ex = list[ei];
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
    curEx = aw.exercises.length - 1;
    save();
    render();
    persist();
  }

  function goEx(delta) {
    var n = exercises().length;
    if (!n) return;
    var next = curEx + delta;
    if (next < 0 || next > n - 1) return;
    curEx = next;
    render();
    persist();
    var body = root && root.querySelector('.gmas-body');
    if (body) { try { body.scrollTop = 0; } catch (e) { /* ignore */ } }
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
    curEx = 0;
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
    syncPill();
    persist();
    toast('Тренировка идёт — вернуться можно кнопкой «К тренировке»');
  }

  function close() {
    minimize();
  }

  function open() {
    var el = ensureRoot();
    collapsed = false;
    clampEx();
    render();
    el.hidden = false;
    startClock();
    var body = el.querySelector('.gmas-body');
    if (body) { try { body.scrollTop = 0; } catch (e) { /* ignore */ } }
    syncPill();
    persist();
  }

  function isOpen() {
    return !!(root && !root.hidden);
  }

  /* ---------- восстановление сессии ---------- */
  function restore() {
    var aw = activeWorkout();
    if (!aw) { clearPersist(); return false; }

    var saved = readPersist();
    if (saved) {
      collapsed = !!saved.collapsed;
      curEx = Number(saved.curEx) || 0;
      if (saved.restEndsAt && saved.restEndsAt > Date.now()) {
        restEndsAt = saved.restEndsAt;
        restTotal = Number(saved.restTotal) || 90;
        restExName = saved.restExName || '';
        restLeft = restRemaining();
        runRestInterval();
      } else {
        restEndsAt = 0; restLeft = 0;
      }
    }

    ensureRoot();
    ensurePill();
    clampEx();
    render();

    if (collapsed) {
      if (root) root.hidden = true;
      syncPill();
    } else {
      if (root) root.hidden = false;
    }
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
    if (act === 'prev-ex') { goEx(-1); return; }
    if (act === 'next-ex') { goEx(1); return; }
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

  /* Свайп по демо-блоку: влево — следующее упражнение, вправо — предыдущее. */
  function bindSwipe(el) {
    var sx = 0, sy = 0, tracking = false;
    el.addEventListener('touchstart', function (e) {
      var demo = e.target && e.target.closest ? e.target.closest('[data-gmas="demo"]') : null;
      if (!demo) { tracking = false; return; }
      var p = e.touches[0];
      sx = p.clientX; sy = p.clientY; tracking = true;
    }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var p = e.changedTouches[0];
      var dx = p.clientX - sx;
      var dy = p.clientY - sy;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      goEx(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function bind() {
    var el = ensureRoot();
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    bindSwipe(el);
    ensurePill();
    syncPill();
    global.addEventListener('gm:themechange', function () {
      if (isOpen()) render();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (!activeWorkout()) return;
      if (isOpen()) { paintHead(); paintRest(); }
      syncPill();
    });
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
    stopRest: stopRest,
    goEx: goEx,
    currentIndex: function () { return curEx; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})(window);
