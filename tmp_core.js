(function () {
'use strict';

/* ---------- утилиты ---------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
var iso = function (d) { var x = d ? new Date(d) : new Date(); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
var fmt = function (n) { return Math.round(n || 0).toLocaleString('ru-RU'); };
var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

/* ---------- состояние ---------- */
var LS = 'gymmind_v3';
var DEFAULT = {
  profile: { name: 'Атлет', goal: 'Масса', sex: 'm', age: 25, height: 178, weight: 75, plan: 4 },
  food: [], workouts: [], weights: [], planned: [], programs: [],
  water: {}, supps: {}, lessons: {}, links: {}, myVideos: []
};

var S = load();

function load() {
  try {
    var raw = localStorage.getItem(LS);
    if (!raw) return clone(DEFAULT);
    var p = JSON.parse(raw);
    var base = clone(DEFAULT);
    Object.keys(p).forEach(function (k) {
      if (k === 'profile') base.profile = Object.assign(base.profile, p.profile || {});
      else base[k] = p[k];
    });
    return base;
  } catch (e) { return clone(DEFAULT); }
}
function save() {
  try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {}
  saveWorkoutDraft();
}

function saveWorkoutDraft() {
  try {
    var rows = document.getElementById('exRows');
    if (!rows) return;
    var draft = {
      rows: $$('#exRows .exf').map(function (row) {
        return { name: row.querySelector('.e-name').value, sets: row.querySelector('.e-sets').value, reps: row.querySelector('.e-reps').value, weight: row.querySelector('.e-w').value };
      }),
      groups: typeof pickedGroups === 'undefined' ? [] : Object.keys(pickedGroups).filter(function (key) { return pickedGroups[key]; })
    };
    if (draft.rows.some(function (row) { return row.name.trim() || row.sets || row.reps || row.weight; }) || draft.groups.length) sessionStorage.setItem('gymmind_workout_draft', JSON.stringify(draft));
    else sessionStorage.removeItem('gymmind_workout_draft');
  } catch (e) {}
}

function loadWorkoutDraft() {
  try {
    var raw = sessionStorage.getItem('gymmind_workout_draft');
    if (!raw) return null;
    var draft = JSON.parse(raw);
    if (!draft || !Array.isArray(draft.rows) || !Array.isArray(draft.groups)) return null;
    return draft;
  } catch (e) { return null; }
}

/* ---------- Черновик запланированной тренировки ----------
   Парная пара к loadPlanDraft(): сохраняет недозаполненный план,
   чтобы пользователь не терял введённые упражнения при переключении вкладок. */
function savePlanDraft() {
  try {
    var rows = document.getElementById('planExRows');
    if (!rows) return;
    var dateEl = document.getElementById('planDate');
    var draft = {
      rows: $$('#planExRows .exf').map(function (row) {
        return {
          name: row.querySelector('.e-name').value,
          sets: row.querySelector('.e-sets').value,
          reps: row.querySelector('.e-reps').value,
          weight: row.querySelector('.e-w').value
        };
      }),
      groups: typeof planPickedGroups === 'undefined' ? [] : Object.keys(planPickedGroups).filter(function (key) { return planPickedGroups[key]; }),
      date: (dateEl && dateEl.value) || ''
    };
    var hasData = draft.rows.some(function (row) {
      return row.name.trim() || row.sets || row.reps || row.weight;
    }) || draft.groups.length;
    if (hasData) sessionStorage.setItem('gymmind_plan_draft', JSON.stringify(draft));
    else sessionStorage.removeItem('gymmind_plan_draft');
  } catch (e) {}
}

function loadPlanDraft() {
  try {
    var raw = sessionStorage.getItem('gymmind_plan_draft');
    if (!raw) return null;
    var draft = JSON.parse(raw);
    if (!draft || !Array.isArray(draft.rows) || !Array.isArray(draft.groups)) return null;
    return draft;
  } catch (e) { return null; }
}

/* ---------- расчёты ---------- */
/* Единый источник истины для режима питания — localStorage['gm_diet_mode'].
   Его пишет diet-modes.js (кнопки режима) и diet-mode-sync.js (смена цели в профиле).
   Все нормы (калории, БЖУ, вода) считаются по выбранному режиму, а не по profile.goal. */
var DIET_MODES = {
  bulk:     { adj: 1.15, prot: 1.8, fat: 1.0, base: 3000 },
  cut:      { adj: 0.80, prot: 2.0, fat: 0.9, base: 1900 },
  shred:    { adj: 0.75, prot: 2.2, fat: 0.8, base: 1700 },
  maintain: { adj: 1.00, prot: 1.6, fat: 1.0, base: 2300 }
};
var MODE_TO_GOAL = { bulk: 'Масса', cut: 'Похудение', shred: 'Сушка', maintain: 'Поддержание' };
var GOAL_TO_MODE = { 'Масса': 'bulk', 'Похудение': 'cut', 'Сушка': 'shred', 'Поддержание': 'maintain' };

function currentMode() {
  try {
    var v = localStorage.getItem('gm_diet_mode');
    if (v && DIET_MODES[v]) return v;
  } catch (e) {}
  return GOAL_TO_MODE[S.profile.goal] || 'maintain';
}
function modeGoal(mode) { return MODE_TO_GOAL[mode] || 'Поддержание'; }

function kcalGoal() {
  var p = S.profile;
  var m = DIET_MODES[currentMode()] || DIET_MODES.maintain;
  var bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  return Math.round(bmr * 1.5 * m.adj / 10) * 10;
}
function macroGoal() {
  var p = S.profile, k = kcalGoal();
  var m = DIET_MODES[currentMode()] || DIET_MODES.maintain;
  var prot = Math.round(p.weight * m.prot);
  var fat = Math.round(p.weight * m.fat);
  var carb = Math.max(30, Math.round((k - prot * 4 - fat * 9) / 4));
  return { p: prot, f: fat, c: carb, kcal: k };
}
function waterGoal() { return Math.round(S.profile.weight * 35); }

function externalFoodToday() {
  try {
    var o = JSON.parse(localStorage.getItem('gm_diet_v2') || '{}');
    var k = iso();
    var arr = (o && o.log && o.log[k]) || [];
    return arr.map(function (x) {
      return { id: 'ext' + x.ts, date: k, name: x.n || 'Приём пищи', kcal: +x.k || 0, p: +x.p || 0, f: +x.f || 0, c: +x.c || 0, meal: 'Перекус' };
    });
  } catch (e) { return []; }
}
function todayFood() { return S.food.filter(function (m) { return m.date === iso(); }).concat(externalFoodToday()); }
function sumFood(list) {
  return list.reduce(function (a, m) {
    a.kcal += +m.kcal || 0; a.p += +m.p || 0; a.f += +m.f || 0; a.c += +m.c || 0;
    return a;
  }, { kcal: 0, p: 0, f: 0, c: 0 });
}
function waterToday() { return S.water[iso()] || 0; }

function computeStreak() {
  var days = {};
  S.workouts.forEach(function (w) { days[w.date] = 1; });
  var d = new Date();
  if (!days[iso(d)]) d.setDate(d.getDate() - 1);
  var n = 0;
  while (days[iso(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function totalVolume() {
  var v = 0;
  S.workouts.forEach(function (w) {
    (w.exercises || []).forEach(function (e) { v += (e.sets || 0) * (e.reps || 0) * (e.weight || 0); });
  });
  return v;
}
function lastWeight() {
  if (!S.weights.length) return S.profile.weight;
  var sorted = S.weights.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  return sorted[sorted.length - 1].kg;
}
function lastTrained(key) {
  var ds = S.workouts.filter(function (w) { return (w.groups || []).indexOf(key) >= 0; }).map(function (w) { return w.date; }).sort();
  return ds.length ? ds[ds.length - 1] : null;
}
function daysAgo(d) {
  if (!d) return null;
  return Math.floor((new Date(iso()).getTime() - new Date(d).getTime()) / 86400000);
}
function muscleStatus(key) {
  var ago = daysAgo(lastTrained(key));
  if (ago === null) return 'new';
  if (ago <= 1) return 'trained';
  if (ago <= 3) return 'recovering';
  return 'ready';
}

/* ---------- интерфейс: навигация ---------- */
window.togglePlanCard = function () {
  var body = document.getElementById('planCardBody');
  var arrow = document.getElementById('planCardArrow');
  if (!body) return;
  var open = body.hasAttribute('hidden');
  if (open) body.removeAttribute('hidden'); else body.setAttribute('hidden', '');
  if (arrow) arrow.textContent = open ? '▲' : '▼';
};

window.toggleNav = function () {
  var menuButton = $('#menuBtn');
  if (!menuButton) return;
  var open = document.body.classList.toggle('nav-open');
  menuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
};
window.closeNav = function () {
  document.body.classList.remove('nav-open');
  var menuButton = $('#menuBtn');
  if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
};

window.toggleMobileMore = function () {
  var menu = $('#mobileMoreMenu');
  var button = $('#mobileMoreButton');
  if (!menu || !button) return;
  menu.hidden = !menu.hidden;
  button.setAttribute('aria-expanded', menu.hidden ? 'false' : 'true');
  /* подсветка активного пункта в меню «Ещё» */
  if (!menu.hidden) {
    var activeView = null;
    var activeSection = $('.view.active');
    if (activeSection) activeView = activeSection.id.replace('view-', '');
    $$('#mobileMoreMenu [data-view]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.view === activeView);
    });
  }
};

var toastTimer;
function toast(msg) {
  var t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2100);
}

window.switchView = function (name) {
  if (name === 'water') name = 'food';
  if (!document.getElementById('view-' + name)) return;
  $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
  $$('.tab, .tb-btn').forEach(function (b) {
    var selected = b.dataset.view === name;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-current', selected ? 'page' : 'false');
    if (b.getAttribute('role') === 'tab') b.setAttribute('aria-selected', selected ? 'true' : 'false');
  });
  var menu = $('#mobileMoreMenu');
  var moreButton = $('#mobileMoreButton');
  if (menu) menu.hidden = true;
  if (moreButton) moreButton.setAttribute('aria-expanded', 'false');
  closeNav();
  try { localStorage.setItem('gm_view', name); } catch (e) {}
  var main = $('main.wrap');
  if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'calendar') renderCalendar();
  if (name === 'programs') renderPrograms();
  if (name === 'exercises') renderExerciseLibrary();
  if (name === 'progress' && window.GM && GM.ui) {
    GM.ui.renderProgressPane();
    if (typeof renderProgress === 'function') renderProgress();
  }
  if (name === 'settings' && window.GM && GM.ui) GM.ui.renderSettingsPane();
  if (name === 'overview' && window.GM && GM.ui) {
    GM.ui.renderTodayCard();
    GM.ui.renderCheckin();
  }
  if (name === 'workout' && window.GM && GM.ui) GM.ui.renderActive();
}

function restoreView() {
  var v = null;
  try { v = localStorage.getItem('gm_view'); } catch (e) {}
  if (!v) return;
  if (v === 'water') v = 'food';
  var el = document.getElementById('view-' + v);
  if (!el) return;
  $$('.view').forEach(function (x) { x.classList.toggle('active', x.id === 'view-' + v); });
  $$('.tab, .tb-btn').forEach(function (b) {
    var selected = b.dataset.view === v;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-current', selected ? 'page' : 'false');
  });
  if (v === 'calendar') renderCalendar();
}

/* F5 / перезагрузка: остаёмся на текущей вкладке и позиции скролла */
function saveScroll() {
  try { sessionStorage.setItem('gm_scroll', String(window.pageYOffset || window.scrollY || 0)); } catch (e) {}
}
function restoreScroll() {
  var y = 0;
  try { y = parseInt(sessionStorage.getItem('gm_scroll') || '0', 10) || 0; } catch (e) {}
  if (y > 0) {
    setTimeout(function () { window.scrollTo(0, y); }, 60);
    setTimeout(function () { window.scrollTo(0, y); }, 260);
  }
}
window.addEventListener('beforeunload', saveScroll);
document.addEventListener('visibilitychange', function () { if (document.hidden) saveScroll(); });

/* ---------- модалка ---------- */
var objURL = null;
window.closeModal = function () {
  $('#modal').classList.remove('open');
  $('#modalBox').innerHTML = '';
  if (objURL) { URL.revokeObjectURL(objURL); objURL = null; }
};
function openModal(html) {
  $('#modalBox').innerHTML = html;
  $('#modal').classList.add('open');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* ---------- Вода ---------- */
window.addWater = function (ml) {
  S.water[iso()] = (S.water[iso()] || 0) + ml;
  save(); renderWater(); renderOverview(); renderAch(); renderPlanRing(); renderFoodProgress(); renderFoodHost();
};
window.resetWater = function () {
  S.water[iso()] = 0; save(); renderWater(); renderOverview(); renderPlanRing(); renderFoodProgress(); renderFoodHost();
};

function renderWater() {
  var g = waterGoal(), v = waterToday();
  var pct = Math.min(100, Math.round(v / g * 100));
  var hintText = v >= g
    ? 'Норма выполнена — отличная работа!'
    : 'Норма рассчитана по весу: 35 мл на кг. Осталось ' + fmt(g - v) + ' мл.';

  ['', 'Overview'].forEach(function (suffix) {
    var kpi = $('#waterKpi' + suffix);
    if (kpi) kpi.textContent = fmt(v);
    var unit = $('#waterUnit' + suffix);
    if (unit) unit.textContent = '/ ' + fmt(g) + ' мл';
    var bar = $('#waterBar' + suffix);
    if (bar) bar.style.width = pct + '%';
    var hint = $('#waterHint' + suffix);
    if (hint) hint.textContent = hintText;
  });
  /* обзорная карточка воды в Обзоре (отдельные id, чтобы не дублировать карточку Питания) */
  var ov = $('#overviewGrid');
  if (ov && !ov.querySelector('.water-card')) {
    var wc = document.createElement('div');
    wc.className = 'card water-card';
    wc.innerHTML = '<h3><span class="ico">💧</span> Вода</h3>' +
      '<div class="kpi-row"><span class="kpi" id="waterKpiOverview">' + fmt(v) + '</span><span class="unit" id="waterUnitOverview">/ ' + fmt(g) + ' мл</span></div>' +
      '<div class="bar teal"><i id="waterBarOverview" style="width:' + pct + '%"></i></div>' +
      '<p class="kpi-sub" id="waterHintOverview">' + hintText + '</p>' +
      '<div class="btn-row" style="margin-top:10px">' +
        '<button class="btn sm teal" onclick="addWater(250)">+250 мл</button>' +
        '<button class="btn sm ghost" onclick="switchView(\'food\')">Дневник</button>' +
      '</div>';
    ov.appendChild(wc);
  }

  var days = [];
  for (var i = 6; i >= 0; i--) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var k = iso(d);
    days.push({ k: k, v: S.water[k] || 0, lbl: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()] });
  }
  var max = Math.max(g, Math.max.apply(null, days.map(function (x) { return x.v; })));
  var chart = $('#waterChart');
  if (chart) chart.innerHTML = days.map(function (x) {
    return '<div class="c"><i style="height:' + Math.max(3, Math.round(x.v / max * 100)) + '%"></i><span>' + x.lbl + '</span></div>';
  }).join('');

  var tips = $('#waterTips');
  if (tips) tips.innerHTML = [
    'Стакан воды сразу после пробуждения — запускает метаболизм.',
    'Пейте 250–300 мл за 20 минут до тренировки.',
    'Во время силовой — 400–600 мл, добавьте щепотку соли при обильном потоотделении.',
    'Кофе и чай считаются, но не заменяют чистую воду.'
  ].map(function (s) { return '<li>' + s + '</li>'; }).join('');
}

/* ---------- План дня + % выполнения (в Обзоре) ---------- */
var planSig = '';

function planItems() {
  var g = macroGoal(), t = sumFood(todayFood());
  var wg = waterGoal(), ml = waterToday();
  return [
    { n: 'Калории', v: t.kcal, g: g.kcal, u: 'ккал', cls: '', color: 'var(--accent-alt)' },
    { n: 'Белки', v: t.p, g: g.p, u: 'г', cls: 'green', color: '#34d399' },
    { n: 'Жиры', v: t.f, g: g.f, u: 'г', cls: 'amber', color: '#fbbf24' },
    { n: 'Углеводы', v: t.c, g: g.c, u: 'г', cls: 'pink', color: '#f472b6' },
    { n: 'Вода', v: ml, g: wg, u: 'мл', cls: 'teal', color: 'var(--accent)' }
  ];
}

function planPct(items) {
  var sum = 0;
  items.forEach(function (i) { sum += i.g ? Math.min(100, i.v / i.g * 100) : 0; });
  return Math.round(sum / items.length);
}

function renderPlanRing(force) {
  var barsBox = $('#planBars');
  if (!barsBox) return;

  var items = planItems();
  var sig = items.map(function (i) { return Math.round(i.v) + '/' + Math.round(i.g); }).join('|');
  if (!force && sig === planSig) return;
  planSig = sig;

  var pct = planPct(items);

  barsBox.innerHTML = items.map(function (i) {
    var p = i.g ? Math.max(0, Math.min(100, Math.round(i.v / i.g * 100))) : 0;
    return '<div class="plan-row">' +
      '<div class="plan-row-top"><span>' + i.n + '</span><b>' + fmt(i.v) + ' / ' + fmt(i.g) + ' ' + i.u + ' · ' + p + '%</b></div>' +
      '<div class="bar ' + i.cls + '"><i style="width:' + p + '%"></i></div>' +
    '</div>';
  }).join('');

  var ring = $('#planRing');
  if (ring) ring.style.setProperty('--p', pct + '%');
  var rv = $('#planRingVal');
  if (rv) rv.textContent = pct + '%';

  var hint = $('#planRingHint');
  if (hint) {
    var g = macroGoal(), t = sumFood(todayFood());
    if (pct >= 100) hint.textContent = 'План дня закрыт полностью. Отдых и сон 7–9 часов.';
    else if (pct >= 60) hint.textContent = 'Хороший темп: осталось ' + fmt(Math.max(0, g.kcal - t.kcal)) + ' ккал.';
    else if (pct > 0) hint.textContent = 'Меньше половины плана. Следующий шаг — белок и вода.';
    else hint.textContent = 'Дневник пуст. Добавьте первый приём пищи.';
  }

  var rows = $('#planRingRows');
  if (rows) {
    rows.innerHTML = items.map(function (i) {
      return '<div class="row"><span class="muted small">' + i.n + '</span>' +
        '<b>' + fmt(i.v) + ' / ' + fmt(i.g) + ' ' + i.u + '</b></div>';
    }).join('');
  }

  var adviceHost = $('#coachAdviceHost');
  if (adviceHost) {
    var g2 = macroGoal(), t2 = sumFood(todayFood());
    var week2 = 0;
    for (var wi = 0; wi < 7; wi++) {
      var wd = new Date(); wd.setDate(wd.getDate() - wi);
      var wk = iso(wd);
      week2 += S.workouts.filter(function (w) { return w.date === wk; }).length;
    }
    adviceHost.innerHTML = coachAdvice(t2, g2, week2, S.profile.plan || 4);
    var inner = adviceHost.querySelector('.advice');
    if (inner) { inner.style.margin = '0'; inner.style.width = '100%'; }
  }
}
window.renderPlanRing = renderPlanRing;

/* ---------- Большая диаграмма прогресса питания ---------- */
function renderFoodProgress() {
  var items = planItems();
  var pct = planPct(items);
  var ring = $('#foodRing');
  if (ring) ring.style.setProperty('--p', (pct * 3.6) + 'deg');
  var pctEl = $('#foodRingPct');
  if (pctEl) pctEl.textContent = pct + '%';

  var legend = $('#foodLegend');
  if (legend) {
    legend.innerHTML = items.map(function (i) {
      var p = i.g ? Math.min(100, Math.round(i.v / i.g * 100)) : 0;
      return '<div class="lg"><i style="background:' + i.color + '"></i>' + i.n + '<b>' + p + '%</b></div>';
    }).join('');
  }
}
window.renderFoodProgress = renderFoodProgress;

/* ---------- Карточки макросов в разделе «Питание» ---------- */
function renderFoodHost() {
  var host = document.getElementById('foodHost');
  if (!host) return;

  var items = planItems();
  var t = sumFood(todayFood());
  var g = macroGoal();

  host.innerHTML = items.map(function (i) {
    var p = i.g ? Math.max(0, Math.min(100, Math.round(i.v / i.g * 100))) : 0;
    var left = Math.max(0, Math.round(i.g - i.v));
    return '<div class="card food-macro-card">' +
      '<h3><span class="ico">' + (i.n === 'Вода' ? '💧' : i.n === 'Калории' ? '🔥' : '🥗') + '</span> ' + i.n + '</h3>' +
      '<div class="kpi-row"><span class="kpi">' + fmt(Math.round(i.v)) + '</span>' +
      '<span class="unit">/ ' + fmt(Math.round(i.g)) + ' ' + i.u + '</span></div>' +
      '<div class="bar ' + i.cls + '"><i style="width:' + p + '%"></i></div>' +
      '<p class="kpi-sub">' + p + '% от цели' + (left > 0 ? ' · осталось ' + fmt(left) + ' ' + i.u : ' · цель достигнута') + '</p>' +
    '</div>';
  }).join('');

  var meals = todayFood();
  var kcalLeft = Math.max(0, g.kcal - t.kcal);
  host.insertAdjacentHTML('beforeend',
    '<div class="card food-macro-card">' +
      '<h3><span class="ico">🍽</span> Приёмы пищи</h3>' +
      '<div class="kpi-row"><span class="kpi">' + meals.length + '</span><span class="unit">записей сегодня</span></div>' +
      '<p class="kpi-sub">' + (kcalLeft > 0
        ? 'Осталось ' + fmt(kcalLeft) + ' ккал до цели.'
        : 'Дневная норма калорий набрана.') + '</p>' +
      '<div class="btn-row" style="margin-top:10px">' +
        '<button type="button" class="btn sm teal" onclick="if(window.GMD&&GMD.gotoQuick)GMD.gotoQuick();">＋ Что ты съел?</button>' +
      '</div>' +
    '</div>');
}
window.renderFoodHost = renderFoodHost;

/* ---------- Тренировки ---------- */
var GROUPS = [
  { k: 'chest', n: 'Грудь' }, { k: 'back', n: 'Спина' }, { k: 'shoulders', n: 'Плечи' },
  { k: 'biceps', n: 'Бицепс' }, { k: 'triceps', n: 'Трицепс' }, { k: 'abs', n: 'Пресс' },
  { k: 'quads', n: 'Квадрицепс' }, { k: 'hams', n: 'Бицепс бедра' }, { k: 'calves', n: 'Икры' }
];
var pickedGroups = {};
var planPickedGroups = {};

window.toggleGroup = function (k) {
  pickedGroups[k] = !pickedGroups[k];
  var el = $('.gchip[data-m="' + k + '"]');
  if (el) el.classList.toggle('on', !!pickedGroups[k]);
  saveWorkoutDraft();
};

window.addExRow = function (prefill) {
  var wrap = $('#exRows');
  if (!wrap) return null;
  var row = document.createElement('div');
  row.className = 'exf';
  row.innerHTML =
    '<input class="e-name" placeholder="Жим лёжа" />' +
    '<input class="e-sets" type="number" inputmode="numeric" placeholder="4" />' +
    '<input class="e-reps" type="number" inputmode="numeric" placeholder="8" />' +
    '<input class="e-w" type="number" inputmode="decimal" placeholder="кг" />' +
    '<button class="del" type="button">×</button>';
  row.querySelector('.del').addEventListener('click', function () { row.remove(); saveWorkoutDraft(); });
  row.addEventListener('input', saveWorkoutDraft);
  if (prefill) {
    row.querySelector('.e-name').value = prefill.name || '';
    row.querySelector('.e-sets').value = prefill.sets || '';
    row.querySelector('.e-reps').value = prefill.reps || '';
    row.querySelector('.e-w').value = prefill.weight || '';
  }
  wrap.appendChild(row);
  saveWorkoutDraft();
  return row;
};

/* ---------- Запланированная тренировка ---------- */
window.togglePlanGroup = function (k) {
  planPickedGroups[k] = !planPickedGroups[k];
  var el = $('.gchip[data-pm="' + k + '"]');
  if (el) el.classList.toggle('on', !!planPickedGroups[k]);
  savePlanDraft();
};

window.addPlanExRow = function (prefill) {
  var wrap = $('#planExRows');
  if (!wrap) return;
  var row = document.createElement('div');
  row.className = 'exf';
  row.innerHTML =
    '<input class="e-name" placeholder="Жим лёжа" />' +
    '<input class="e-sets" type="number" inputmode="numeric" placeholder="4" />' +
    '<input class="e-reps" type="number" inputmode="numeric" placeholder="8" />' +
    '<input class="e-w" type="number" inputmode="decimal" placeholder="кг" />' +
    '<button class="del" type="button">×</button>';
  row.querySelector('.del').addEventListener('click', function () { row.remove(); savePlanDraft(); });
  row.addEventListener('input', savePlanDraft);
  if (prefill) {
    row.querySelector('.e-name').value = prefill.name || '';
    row.querySelector('.e-sets').value = prefill.sets || '';
    row.querySelector('.e-reps').value = prefill.reps || '';
    row.querySelector('.e-w').value = prefill.weight || '';
  }
  wrap.appendChild(row);
  return row;
};

window.planExSearchInput = function (q) {
  var box = $('#planExSuggest');
  if (!box) return;
  var list = exSuggestList(q);
  if (!q || !q.trim()) list = EX_LIB.slice(0, 20);
  if (!list.length) {
    box.innerHTML = '<div class="ex-s-empty">Ничего не нашлось — добавьте упражнение вручную кнопкой ниже.</div>';
    box.hidden = false;
    return;
  }
  box.innerHTML = list.map(function (ex) {
    var eff = exEffLabel(ex.eff);
    var groups = ex.g.map(function (g) { return GROUP_NAMES[g] || g; }).join(' · ');
    return '<div class="ex-s-item" onclick="planExPick(' + EX_LIB.indexOf(ex) + ')">' +
      '<span class="es-ico">' + ex.ico + '</span>' +
      '<div class="es-body"><b>' + esc(ex.n) + '</b>' +
        '<div class="es-meta"><span class="ex-tag">' + (groups || 'Кардио') + '</span></div>' +
      '</div>' +
      '<span class="ex-s-eff ' + eff.cls + '">' + eff.txt + '</span>' +
    '</div>';
  }).join('');
  box.hidden = false;
};

window.planExPick = function (idx) {
  var ex = EX_LIB[idx];
  if (!ex) return;
  var bw = lastWeight() || S.profile.weight || 75;
  addPlanExRow({
    name: ex.n,
    sets: ex.sets,
    reps: ex.reps,
    weight: ex.w ? Math.round(ex.w * bw / 2.5) * 2.5 : ''
  });
  ex.g.forEach(function (g) {
    if (!planPickedGroups[g]) {
      planPickedGroups[g] = true;
      var el = $('.gchip[data-pm="' + g + '"]');
      if (el) el.classList.add('on');
    }
  });
  var box = $('#planExSuggest');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  var inp = $('#planExSearch');
  if (inp) inp.value = '';
  toast(ex.n + ' добавлено в план');
};

window.savePlannedWorkout = function () {
  var groups = Object.keys(planPickedGroups).filter(function (k) { return planPickedGroups[k]; });
  var exs = $$('#planExRows .exf').map(function (r) {
    return {
      name: r.querySelector('.e-name').value.trim(),
      sets: +r.querySelector('.e-sets').value || 0,
      reps: +r.querySelector('.e-reps').value || 0,
      weight: +r.querySelector('.e-w').value || 0
    };
  }).filter(function (e) { return e.name; });

  if (!exs.length) { toast('Добавьте хотя бы одно упражнение'); return; }

  var dateEl = $('#planDate');
  var date = (dateEl && dateEl.value) || iso();
  var title = autoWorkoutTitle(exs, groups);

  if (!Array.isArray(S.planned)) S.planned = [];
  S.planned.push({ id: uid(), date: date, title: title, groups: groups, exercises: exs });
  save();

  $('#planExRows').innerHTML = '';
  planPickedGroups = {};
  try { sessionStorage.removeItem('gymmind_plan_draft'); } catch (e) {}
  $$('.gchip[data-pm]').forEach(function (el) { el.classList.remove('on'); });
  addPlanExRow();
  toast('Тренировка запланирована на ' + date);
  renderPlanned();
  renderCalendar();
  renderRecovery();
  renderPlannedMuscles();
};

window.removePlanned = function (id) {
  S.planned = S.planned.filter(function (p) { return p.id !== id; });
  save(); renderPlanned(); renderCalendar(); renderRecovery(); renderPlannedMuscles();
};

window.startPlanned = function (id) {
  var p = S.planned.filter(function (x) { return x.id === id; })[0];
  if (!p) return;
  $('#exRows').innerHTML = '';
  pickedGroups = {};
  $$('.gchip[data-m]').forEach(function (el) { el.classList.remove('on'); });
  (p.groups || []).forEach(function (g) {
    pickedGroups[g] = true;
    var el = $('.gchip[data-m="' + g + '"]');
    if (el) el.classList.add('on');
  });
  (p.exercises || []).forEach(function (e) { addExRow(e); });
  S.planned = S.planned.filter(function (x) { return x.id !== id; });
  save();
  renderPlanned();
  renderPlannedMuscles();
  toast('План перенесён в тренировку');
  var card = $('#exRows');
  if (card && card.scrollIntoView) { try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
};

function renderPlanned() {
  var chips = $('#planGroupChips');
  if (chips && !chips.dataset.built) {
    chips.innerHTML = GROUPS.map(function (g) {
      return '<button class="gchip" data-pm="' + g.k + '" onclick="togglePlanGroup(\'' + g.k + '\')">' + g.n + '</button>';
    }).join('');
    chips.dataset.built = '1';
  }
  if ($('#planExRows') && !$('#planExRows').children.length) {
    var draft = loadPlanDraft();
    if (draft && draft.rows && draft.rows.length) {
      draft.rows.forEach(function (r) { addPlanExRow(r); });
      (draft.groups || []).forEach(function (g) {
        planPickedGroups[g] = true;
        var el = $('.gchip[data-pm="' + g + '"]');
        if (el) el.classList.add('on');
      });
    } else {
      addPlanExRow();
    }
  }
  var dateEl = $('#planDate');
  if (dateEl && !dateEl.value) {
    var draft2 = loadPlanDraft();
    dateEl.value = (draft2 && draft2.date) || iso();
  }

  var host = $('#plannedList');
  if (!host) return;
  var list = S.planned.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!list.length) {
    host.innerHTML = '<div class="empty">Планов пока нет — добавьте первую запланированную тренировку.</div>';
    return;
  }
  host.innerHTML = list.map(function (p) {
    var vol = (p.exercises || []).reduce(function (s, e) { return s + (e.sets * e.reps * e.weight); }, 0);
    var groups = (p.groups || []).map(function (k) {
      var g = GROUPS.filter(function (x) { return x.k === k; })[0];
      return g ? g.n : k;
    });
    return '<div class="row"><div><b>' + esc(p.title) + '</b>' +
      '<div class="tiny muted">' + p.date + ' · ' + (p.exercises || []).length + ' упр. · ' + fmt(vol) + ' кг</div>' +
      (groups.length ? '<div class="tiny muted">' + groups.join(' · ') + '</div>' : '') +
      '</div>' +
      '<div style="display:flex;gap:6px">' +
      '<button class="btn sm teal" onclick="startPlanned(\'' + p.id + '\')">▶</button>' +
      '<button class="del" onclick="removePlanned(\'' + p.id + '\')">×</button></div></div>';
  }).join('');
  renderPlannedMuscles();
}

/* подсветка мышц, которые будут задействованы в запланированных тренировках */
function renderPlannedMuscles() {
  var body = document.getElementById('planMuscleBody');
  var listEl = document.getElementById('planMuscleList');
  if (!body || !listEl) return;

  var planned = Array.isArray(S.planned) ? S.planned : [];
  var muscleSets = {};

  planned.forEach(function (p) {
    (p.exercises || []).forEach(function (e) {
      var mg = exMuscles({ name: e.name, groups: p.groups || [] });
      mg.forEach(function (m) {
        muscleSets[m] = (muscleSets[m] || 0) + (+e.sets || 0);
      });
    });
  });

  $$('#planMuscleBody .body-part').forEach(function (el) {
    var k = el.dataset.m;
    el.classList.toggle('planned', !!muscleSets[k]);
  });

  var rows = REC_GROUPS.filter(function (g) { return muscleSets[g.k]; });
  if (!rows.length) {
    listEl.innerHTML = '<div class="empty" style="grid-column:1/-1">Нет запланированных тренировок — добавьте план выше, и здесь появятся задействованные мышцы.</div>';
    return;
  }
  listEl.innerHTML = rows.map(function (g) {
    var v = muscleSets[g.k];
    var pct = g.hi > 0 ? Math.min(100, Math.round(v / g.hi * 100)) : 100;
    return '<div class="rec-item st-ready">' +
      '<div class="rec-item-top"><span class="rn">' + g.n + '</span><span class="rv"><b>' + v + '</b>' + (g.hi > 0 ? ' / ' + g.lo + '–' + g.hi : '') + '</span></div>' +
      '<div class="rec-track"><span class="fill" style="width:' + pct + '%"></span></div>' +
    '</div>';
  }).join('');
}

/* ---------- Умный поиск упражнений ---------- */
/* Каталог: ключевые слова для поиска, группы мышц, эффективность 1–5,
   базовые подходы/повторения и типовой вес (доля от веса тела). */
var EX_LIB = [
  { n: 'Жим штанги лёжа', kw: 'жим лежа штанга грудь bench', g: ['chest', 'triceps', 'shoulders'], eff: 5, sets: 4, reps: 8, w: 0.75, ico: '🏋️' },
  { n: 'Жим гантелей лёжа', kw: 'жим гантели лежа грудь dumbbell', g: ['chest', 'triceps', 'shoulders'], eff: 4, sets: 4, reps: 10, w: 0.3, ico: '💪' },
  { n: 'Отжимания от пола', kw: 'отжимания push up грудь', g: ['chest', 'triceps', 'abs'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🤸' },
  { n: 'Разведения гантелей лёжа', kw: 'разведения гантели грудь fly', g: ['chest'], eff: 3, sets: 3, reps: 12, w: 0.12, ico: '🦋' },
  { n: 'Жим в тренажёре «Хаммер»', kw: 'жим тренажер хаммер грудь', g: ['chest', 'triceps'], eff: 3, sets: 3, reps: 10, w: 0.5, ico: '⚙️' },
  { n: 'Подтягивания', kw: 'подтягивания турник спина pull up', g: ['back', 'biceps'], eff: 5, sets: 4, reps: 8, w: 0, ico: '🧲' },
  { n: 'Тяга штанги в наклоне', kw: 'тяга штанга наклон спина row', g: ['back', 'biceps'], eff: 5, sets: 4, reps: 8, w: 0.6, ico: '🚣' },
  { n: 'Тяга гантели одной рукой', kw: 'тяга гантель рука спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 10, w: 0.25, ico: '🛶' },
  { n: 'Тяга верхнего блока', kw: 'тяга блок верхний спина lat', g: ['back', 'biceps'], eff: 4, sets: 4, reps: 10, w: 0.5, ico: '⬇️' },
  { n: 'Тяга нижнего блока', kw: 'тяга блок нижний спина row', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 12, w: 0.5, ico: '➡️' },
  { n: 'Становая тяга', kw: 'становая тяга deadlift спина ноги', g: ['back', 'hams', 'quads'], eff: 5, sets: 4, reps: 5, w: 1.0, ico: '🏋️' },
  { n: 'Гиперэкстензия', kw: 'гиперэкстензия поясница спина', g: ['back', 'hams'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🌉' },
  { n: 'Приседания со штангой', kw: 'приседания штанга ноги squat', g: ['quads', 'hams', 'abs'], eff: 5, sets: 4, reps: 8, w: 0.9, ico: '🦵' },
  { n: 'Приседания с гантелью (габлет)', kw: 'приседания гантель габлет ноги', g: ['quads', 'hams'], eff: 3, sets: 3, reps: 12, w: 0.3, ico: '🦵' },
  { n: 'Жим ногами', kw: 'жим ногами тренажер ноги leg press', g: ['quads', 'hams'], eff: 4, sets: 4, reps: 12, w: 1.5, ico: '⚙️' },
  { n: 'Румынская тяга', kw: 'румынская тяга бицепс бедра rdl', g: ['hams', 'back'], eff: 5, sets: 4, reps: 10, w: 0.7, ico: '🧗' },
  { n: 'Выпады с гантелями', kw: 'выпады гантели ноги lunge', g: ['quads', 'hams'], eff: 4, sets: 3, reps: 12, w: 0.2, ico: '🚶' },
  { n: 'Болгарский сплит-присед', kw: 'болгарский сплит присед ноги', g: ['quads', 'hams'], eff: 4, sets: 3, reps: 10, w: 0.2, ico: '🦵' },
  { n: 'Разгибание ног в тренажёре', kw: 'разгибание ног тренажер квадрицепс', g: ['quads'], eff: 3, sets: 3, reps: 15, w: 0.4, ico: '⚙️' },
  { n: 'Сгибание ног лёжа', kw: 'сгибание ног тренажер бицепс бедра', g: ['hams'], eff: 3, sets: 3, reps: 12, w: 0.35, ico: '⚙️' },
  { n: 'Подъём на носки', kw: 'подъем носки икры calves', g: ['calves'], eff: 3, sets: 4, reps: 15, w: 0.5, ico: '🦶' },
  { n: 'Жим стоя (армейский)', kw: 'жим стоя армейский плечи ohp', g: ['shoulders', 'triceps'], eff: 5, sets: 4, reps: 8, w: 0.45, ico: '🙌' },
  { n: 'Жим гантелей сидя', kw: 'жим гантели сидя плечи', g: ['shoulders', 'triceps'], eff: 4, sets: 3, reps: 10, w: 0.2, ico: '🙌' },
  { n: 'Махи гантелями в стороны', kw: 'махи гантели стороны плечи lateral', g: ['shoulders'], eff: 3, sets: 3, reps: 15, w: 0.08, ico: '🕊️' },
  { n: 'Тяга к подбородку', kw: 'тяга подбородок плечи трапеция', g: ['shoulders'], eff: 3, sets: 3, reps: 12, w: 0.4, ico: '⬆️' },
  { n: 'Подъём на бицепс штангой', kw: 'бицепс штанга curl', g: ['biceps'], eff: 4, sets: 3, reps: 10, w: 0.35, ico: '💪' },
  { n: 'Подъём гантелей на бицепс', kw: 'бицепс гантели curl', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.12, ico: '💪' },
  { n: 'Молотковые сгибания', kw: 'молоток бицепс гантели hammer', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.14, ico: '🔨' },
  { n: 'Французский жим', kw: 'французский жим трицепс', g: ['triceps'], eff: 4, sets: 3, reps: 10, w: 0.25, ico: '🇫🇷' },
  { n: 'Брусья на трицепс', kw: 'брусья трицепс dips', g: ['triceps', 'chest'], eff: 4, sets: 3, reps: 10, w: 0, ico: '🔽' },
  { n: 'Разгибание на блоке', kw: 'разгибание блок трицепс pushdown', g: ['triceps'], eff: 3, sets: 3, reps: 15, w: 0.3, ico: '⬇️' },
  { n: 'Планка', kw: 'планка пресс кор plank', g: ['abs'], eff: 4, sets: 3, reps: 60, w: 0, ico: '🧘' },
  { n: 'Скручивания на пресс', kw: 'скручивания пресс кор crunch', g: ['abs'], eff: 3, sets: 3, reps: 20, w: 0, ico: '🌀' },
  { n: 'Подъём ног в висе', kw: 'подъем ног вис пресс', g: ['abs'], eff: 4, sets: 3, reps: 12, w: 0, ico: '🦵' },
  { n: 'Dead Bug', kw: 'dead bug пресс кор', g: ['abs'], eff: 3, sets: 3, reps: 12, w: 0, ico: '🐞' },
  { n: 'Бег на дорожке', kw: 'бег дорожка кардио run', g: [], eff: 3, sets: 1, reps: 20, w: 0, ico: '🏃' },
  { n: 'HIIT на дорожке', kw: 'hiit интервалы кардио дорожка', g: [], eff: 4, sets: 8, reps: 1, w: 0, ico: '🔥' },
  { n: 'Гребной тренажёр', kw: 'гребля тренажер кардио rowing', g: ['back'], eff: 4, sets: 1, reps: 20, w: 0, ico: '🚣' },
  { n: 'Скакалка', kw: 'скакалка кардио jump rope', g: ['calves'], eff: 3, sets: 3, reps: 60, w: 0, ico: '🪢' },
  { n: 'Жим штанги на наклонной скамье', kw: 'жим штанга наклонная скамья грудь incline', g: ['chest', 'shoulders', 'triceps'], eff: 5, sets: 4, reps: 8, w: 0.6, ico: '🏋️' },
  { n: 'Жим гантелей на наклонной скамье', kw: 'жим гантели наклонная скамья грудь', g: ['chest', 'shoulders', 'triceps'], eff: 4, sets: 4, reps: 10, w: 0.25, ico: '💪' },
  { n: 'Кроссовер на блоке', kw: 'кроссовер блок грудь cable', g: ['chest'], eff: 4, sets: 3, reps: 12, w: 0.2, ico: '🦋' },
  { n: 'Отжимания на брусьях (грудь)', kw: 'брусья отжимания грудь dips', g: ['chest', 'triceps'], eff: 4, sets: 3, reps: 10, w: 0, ico: '🔽' },
  { n: 'Пуловер с гантелью', kw: 'пуловер гантель грудь pullover', g: ['chest', 'back'], eff: 3, sets: 3, reps: 12, w: 0.2, ico: '🛶' },
  { n: 'Тяга Т-грифа', kw: 'тяга т гриф спина row', g: ['back', 'biceps'], eff: 5, sets: 4, reps: 8, w: 0.6, ico: '🚣' },
  { n: 'Тяга штанги к поясу', kw: 'тяга штанга пояс спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 10, w: 0.5, ico: '🚣' },
  { n: 'Подтягивания обратным хватом', kw: 'подтягивания обратный хват бицепс спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 8, w: 0, ico: '🧲' },
  { n: 'Шраги со штангой', kw: 'шраги штанга трапеция shrug', g: ['shoulders', 'back'], eff: 3, sets: 3, reps: 12, w: 0.6, ico: '⬆️' },
  { n: 'Шраги с гантелями', kw: 'шраги гантели трапеция shrug', g: ['shoulders', 'back'], eff: 3, sets: 3, reps: 15, w: 0.2, ico: '⬆️' },
  { n: 'Тяга блока к лицу', kw: 'тяга блок лицо плечи face pull', g: ['shoulders', 'back'], eff: 4, sets: 3, reps: 15, w: 0.25, ico: '😤' },
  { n: 'Разведения гантелей в наклоне', kw: 'разведения гантели наклон задняя дельта плечи', g: ['shoulders', 'back'], eff: 4, sets: 3, reps: 15, w: 0.08, ico: '🕊️' },
  { n: 'Обратные разведения в тренажёре', kw: 'обратные разведения тренажер задняя дельта', g: ['shoulders'], eff: 3, sets: 3, reps: 15, w: 0.2, ico: '⚙️' },
  { n: 'Жим Арнольда', kw: 'жим арнольда плечи гантели', g: ['shoulders', 'triceps'], eff: 4, sets: 3, reps: 10, w: 0.18, ico: '🙌' },
  { n: 'Фронтальные подъёмы гантелей', kw: 'фронтальные подъемы гантели передняя дельта плечи', g: ['shoulders'], eff: 3, sets: 3, reps: 12, w: 0.08, ico: '⬆️' },
  { n: 'Концентрированные сгибания', kw: 'концентрированные сгибания бицепс гантель', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.12, ico: '💪' },
  { n: 'Сгибания на скамье Скотта', kw: 'скамья скотта бицепс preacher', g: ['biceps'], eff: 4, sets: 3, reps: 10, w: 0.25, ico: '💪' },
  { n: 'Подъём штанги обратным хватом', kw: 'обратный хват бицепс штанга предплечье', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.25, ico: '💪' },
  { n: 'Разгибание гантели из-за головы', kw: 'разгибание гантель из за головы трицепс', g: ['triceps'], eff: 4, sets: 3, reps: 12, w: 0.15, ico: '🔽' },
  { n: 'Обратные отжимания от скамьи', kw: 'обратные отжимания скамья трицепс', g: ['triceps'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🔽' },
  { n: 'Жим узким хватом', kw: 'жим узкий хват трицепс грудь', g: ['triceps', 'chest'], eff: 4, sets: 4, reps: 8, w: 0.55, ico: '🏋️' },
  { n: 'Подъём ног лёжа', kw: 'подъем ног лежа пресс', g: ['abs'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🦵' },
  { n: 'Боковая планка', kw: 'боковая планка пресс кор oblique', g: ['abs'], eff: 3, sets: 3, reps: 45, w: 0, ico: '🧘' },
  { n: 'Велосипед на пресс', kw: 'велосипед пресс кор bicycle', g: ['abs'], eff: 3, sets: 3, reps: 20, w: 0, ico: '🚴' },
  { n: 'Русский твист', kw: 'русский твист пресс кор oblique', g: ['abs'], eff: 3, sets: 3, reps: 20, w: 0, ico: '🌀' },
  { n: 'Ягодичный мост', kw: 'ягодичный мост ягодицы glute bridge', g: ['hams', 'quads'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🌉' },
  { n: 'Хип-траст со штангой', kw: 'хип траст штанга ягодицы hip thrust', g: ['hams', 'quads'], eff: 5, sets: 4, reps: 10, w: 0.8, ico: '🍑' },
  { n: 'Отведение ноги в кроссовере', kw: 'отведение ноги кроссовер ягодицы', g: ['hams'], eff: 3, sets: 3, reps: 15, w: 0.15, ico: '⚙️' },
  { n: 'Зашагивания на платформу', kw: 'зашагивания платформа ноги step up', g: ['quads', 'hams'], eff: 3, sets: 3, reps: 12, w: 0.2, ico: '🚶' },
  { n: 'Сумо-приседания с гантелью', kw: 'сумо приседания гантель ноги', g: ['quads', 'hams'], eff: 3, sets: 3, reps: 12, w: 0.35, ico: '🦵' },
  { n: 'Приседания в тренажёре Смита', kw: 'приседания смит тренажер ноги squat', g: ['quads', 'hams'], eff: 4, sets: 4, reps: 10, w: 0.7, ico: '⚙️' },
  { n: 'Подъём на носки сидя', kw: 'подъем носки сидя икры calves', g: ['calves'], eff: 3, sets: 4, reps: 15, w: 0.4, ico: '🦶' },
  { n: 'Подъём на носки в тренажёре', kw: 'подъем носки тренажер икры calves', g: ['calves'], eff: 3, sets: 4, reps: 15, w: 0.6, ico: '🦶' },
  { n: 'Ходьба на дорожке', kw: 'ходьба дорожка кардио walk', g: [], eff: 2, sets: 1, reps: 30, w: 0, ico: '🚶' },
  { n: 'Велотренажёр', kw: 'велотренажер велосипед кардио bike', g: [], eff: 3, sets: 1, reps: 30, w: 0, ico: '🚴' },
  { n: 'Эллиптический тренажёр', kw: 'эллипс эллиптический тренажер кардио', g: [], eff: 3, sets: 1, reps: 25, w: 0, ico: '🏃' },
  { n: 'Бёрпи', kw: 'берпи burpee кардио кроссфит', g: ['abs', 'quads'], eff: 4, sets: 4, reps: 10, w: 0, ico: '🔥' },
  { n: 'Махи гирей', kw: 'махи гиря kettlebell свинг', g: ['hams', 'back'], eff: 4, sets: 4, reps: 15, w: 0.3, ico: '🔔' },
  { n: 'Трастеры с гантелями', kw: 'трастеры гантели кроссфит thruster', g: ['quads', 'shoulders'], eff: 4, sets: 4, reps: 12, w: 0.15, ico: '🔥' },
  { n: 'Жим штанги лёжа узким хватом', kw: 'жим узкий хват трицепс грудь close grip', g: ['triceps', 'chest'], eff: 4, sets: 4, reps: 8, w: 0.55, ico: '🏋️' },
  { n: 'Жим гантелей лёжа нейтральным хватом', kw: 'жим гантели нейтральный хват грудь', g: ['chest', 'triceps'], eff: 4, sets: 4, reps: 10, w: 0.3, ico: '💪' },
  { n: 'Отжимания с широкой постановкой рук', kw: 'отжимания широкие руки грудь', g: ['chest'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🤸' },
  { n: 'Отжимания на наклонной скамье', kw: 'отжимания наклонная скамья грудь', g: ['chest', 'triceps'], eff: 3, sets: 3, reps: 12, w: 0, ico: '🤸' },
  { n: 'Жим Свенда', kw: 'жим свенда грудь гантель', g: ['chest'], eff: 3, sets: 3, reps: 12, w: 0.15, ico: '🦋' },
  { n: 'Пуловер на блоке', kw: 'пуловер блок грудь широчайшие', g: ['chest', 'back'], eff: 3, sets: 3, reps: 12, w: 0.3, ico: '🛶' },
  { n: 'Тяга штанги в наклоне обратным хватом', kw: 'тяга штанга наклон обратный хват спина', g: ['back', 'biceps'], eff: 4, sets: 4, reps: 10, w: 0.5, ico: '🚣' },
  { n: 'Тяга гантелей в наклоне двумя руками', kw: 'тяга гантели наклон две руки спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 10, w: 0.25, ico: '🛶' },
  { n: 'Тяга верхнего блока узким хватом', kw: 'тяга блок узкий хват спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 10, w: 0.5, ico: '⬇️' },
  { n: 'Тяга нижнего блока к поясу', kw: 'тяга нижний блок пояс спина', g: ['back', 'biceps'], eff: 4, sets: 3, reps: 12, w: 0.5, ico: '➡️' },
  { n: 'Подтягивания широким хватом', kw: 'подтягивания широкий хват спина', g: ['back'], eff: 5, sets: 4, reps: 8, w: 0, ico: '🧲' },
  { n: 'Австралийские подтягивания', kw: 'австралийские подтягивания низкая перекладина спина', g: ['back', 'biceps'], eff: 3, sets: 3, reps: 12, w: 0, ico: '🧲' },
  { n: 'Становая тяга сумо', kw: 'становая сумо ноги спина', g: ['quads', 'hams', 'back'], eff: 5, sets: 4, reps: 6, w: 0.9, ico: '🏋️' },
  { n: 'Румынская тяга на одной ноге', kw: 'румынская тяга одна нога бицепс бедра', g: ['hams'], eff: 4, sets: 3, reps: 10, w: 0.2, ico: '🧗' },
  { n: 'Гуд морнинг', kw: 'гуд морнинг наклон штанга спина', g: ['hams', 'back'], eff: 3, sets: 3, reps: 12, w: 0.4, ico: '🌉' },
  { n: 'Приседания фронтальные', kw: 'приседания фронтальные штанга ноги', g: ['quads', 'abs'], eff: 5, sets: 4, reps: 8, w: 0.7, ico: '🦵' },
  { n: 'Приседания пистолетиком', kw: 'приседания пистолетик одна нога', g: ['quads', 'hams'], eff: 4, sets: 3, reps: 8, w: 0, ico: '🦵' },
  { n: 'Выпады с шагом назад', kw: 'выпады шаг назад ноги', g: ['quads', 'hams'], eff: 4, sets: 3, reps: 12, w: 0.2, ico: '🚶' },
  { n: 'Выпады в ходьбе со штангой', kw: 'выпады ходьба штанга ноги', g: ['quads', 'hams'], eff: 4, sets: 3, reps: 12, w: 0.4, ico: '🚶' },
  { n: 'Разгибание ног одной ногой', kw: 'разгибание нога тренажер квадрицепс', g: ['quads'], eff: 3, sets: 3, reps: 12, w: 0.2, ico: '⚙️' },
  { n: 'Сгибание ног сидя', kw: 'сгибание ног сидя тренажер бицепс бедра', g: ['hams'], eff: 3, sets: 3, reps: 12, w: 0.35, ico: '⚙️' },
  { n: 'Отведение бедра в тренажёре', kw: 'отведение бедра тренажер ягодицы', g: ['hams'], eff: 3, sets: 3, reps: 15, w: 0.3, ico: '⚙️' },
  { n: 'Сведение ног в тренажёре', kw: 'сведение ног тренажер приводящие', g: ['quads'], eff: 2, sets: 3, reps: 15, w: 0.3, ico: '⚙️' },
  { n: 'Подъём на носки с гантелями', kw: 'подъем носки гантели икры', g: ['calves'], eff: 3, sets: 4, reps: 15, w: 0.2, ico: '🦶' },
  { n: 'Ослиные подъёмы на носки', kw: 'ослиные подъемы носки икры', g: ['calves'], eff: 3, sets: 4, reps: 15, w: 0, ico: '🦶' },
  { n: 'Жим гантелей сидя нейтральным хватом', kw: 'жим гантели сидя нейтральный плечи', g: ['shoulders', 'triceps'], eff: 4, sets: 3, reps: 10, w: 0.2, ico: '🙌' },
  { n: 'Жим штанги из-за головы', kw: 'жим штанга из за головы плечи', g: ['shoulders', 'triceps'], eff: 4, sets: 3, reps: 10, w: 0.4, ico: '🙌' },
  { n: 'Махи гантелями в наклоне', kw: 'махи гантели наклон задняя дельта плечи', g: ['shoulders'], eff: 4, sets: 3, reps: 15, w: 0.08, ico: '🕊️' },
  { n: 'Тяга каната к лицу', kw: 'тяга канат лицо плечи face pull', g: ['shoulders', 'back'], eff: 4, sets: 3, reps: 15, w: 0.25, ico: '😤' },
  { n: 'Подъём гантелей перед собой', kw: 'подъем гантели перед собой передняя дельта', g: ['shoulders'], eff: 3, sets: 3, reps: 12, w: 0.08, ico: '⬆️' },
  { n: 'Подъём штанги на бицепс обратным хватом', kw: 'подъем штанга бицепс обратный хват', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.25, ico: '💪' },
  { n: 'Сгибания на бицепс на блоке', kw: 'сгибания бицепс блок cable curl', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.3, ico: '💪' },
  { n: 'Сгибания на бицепс в наклоне', kw: 'сгибания бицепс наклон гантели', g: ['biceps'], eff: 3, sets: 3, reps: 12, w: 0.12, ico: '💪' },
  { n: 'Разгибание рук на блоке обратным хватом', kw: 'разгибание блок обратный хват трицепс', g: ['triceps'], eff: 3, sets: 3, reps: 15, w: 0.25, ico: '⬇️' },
  { n: 'Разгибание одной гантели из-за головы', kw: 'разгибание гантель из за головы трицепс', g: ['triceps'], eff: 4, sets: 3, reps: 12, w: 0.15, ico: '🔽' },
  { n: 'Отжимания от скамьи сзади', kw: 'отжимания скамья сзади трицепс', g: ['triceps'], eff: 3, sets: 3, reps: 15, w: 0, ico: '🔽' },
  { n: 'Скручивания на блоке', kw: 'скручивания блок пресс cable crunch', g: ['abs'], eff: 4, sets: 3, reps: 15, w: 0.3, ico: '🌀' },
  { n: 'Подъём ног в упоре на брусьях', kw: 'подъем ног упор брусья пресс', g: ['abs'], eff: 4, sets: 3, reps: 12, w: 0, ico: '🦵' },
  { n: 'Скручивания на наклонной скамье', kw: 'скручивания наклонная скамья пресс', g: ['abs'], eff: 3, sets: 3, reps: 20, w: 0, ico: '🌀' },
  { n: 'Ролик для пресса', kw: 'ролик пресс ab wheel', g: ['abs'], eff: 4, sets: 3, reps: 10, w: 0, ico: '🎡' },
  { n: 'Планка с подъёмом руки', kw: 'планка подъем руки кор', g: ['abs'], eff: 3, sets: 3, reps: 30, w: 0, ico: '🧘' },
  { n: 'Спринт на дорожке', kw: 'спринт дорожка кардио sprint', g: [], eff: 4, sets: 6, reps: 1, w: 0, ico: '🏃' },
  { n: 'Ходьба в горку', kw: 'ходьба горку наклон дорожка кардио', g: [], eff: 3, sets: 1, reps: 30, w: 0, ico: '🚶' },
  { n: 'Прыжки на скакалке двойные', kw: 'скакалка двойные прыжки кардио', g: ['calves'], eff: 4, sets: 3, reps: 30, w: 0, ico: '🪢' },
  { n: 'Бёрпи с отжиманием', kw: 'берпи отжимание кроссфит burpee', g: ['chest', 'quads', 'abs'], eff: 4, sets: 4, reps: 10, w: 0, ico: '🔥' },
  { n: 'Махи гирей одной рукой', kw: 'махи гиря одна рука свинг', g: ['hams', 'back'], eff: 4, sets: 4, reps: 12, w: 0.25, ico: '🔔' },
  { n: 'Фермерская прогулка', kw: 'фермерская прогулка гантели кор', g: ['abs', 'back'], eff: 4, sets: 3, reps: 30, w: 0.4, ico: '🚶' },
  { n: 'Тяга саней', kw: 'тяга саней sled кардио', g: ['quads', 'hams'], eff: 4, sets: 4, reps: 20, w: 0, ico: '🛷' }
];

var GROUP_NAMES = { chest: 'Грудь', back: 'Спина', shoulders: 'Плечи', biceps: 'Бицепс', triceps: 'Трицепс', abs: 'Пресс', quads: 'Квадрицепс', hams: 'Бицепс бедра', calves: 'Икры' };

/* ---------- Виды тренировок (сплиты) ---------- */
var SPLITS = [
  { id: 'fullbody', n: 'Фул-боди', ico: '🧍', freq: '2–3 раза в неделю',
    desc: 'Всё тело за одну тренировку: по одному базовому упражнению на каждую крупную группу. Лучший старт для новичков и тех, кто ходит в зал 2–3 раза в неделю.',
    groups: ['chest', 'back', 'quads', 'shoulders', 'abs'],
    ex: ['Приседания со штангой', 'Жим штанги лёжа', 'Тяга штанги в наклоне', 'Жим стоя (армейский)', 'Планка'] },
  { id: 'upper_lower', n: 'Верх / Низ', ico: '↕️', freq: '4 раза в неделю',
    desc: 'Две тренировки на верх тела и две на низ. Каждая группа получает 2 стимула в неделю — хороший баланс объёма и восстановления.',
    groups: ['chest', 'back', 'shoulders', 'quads', 'hams'],
    ex: ['Жим штанги лёжа', 'Тяга верхнего блока', 'Жим гантелей сидя', 'Приседания со штангой', 'Румынская тяга'] },
  { id: 'push_pull_legs', n: 'Push / Pull / Legs', ico: '🔀', freq: '3–6 раз в неделю',
    desc: 'Жимовые, тяговые и ножные дни по кругу. Классика для опытных: много объёма на группу и чёткое разделение нагрузки.',
    groups: ['chest', 'shoulders', 'triceps', 'back', 'biceps', 'quads', 'hams'],
    ex: ['Жим штанги лёжа', 'Жим стоя (армейский)', 'Разгибание на блоке', 'Подтягивания', 'Подъём на бицепс штангой', 'Приседания со штангой', 'Сгибание ног лёжа'] },
  { id: 'bro_split', n: 'Сплит по группам', ico: '🎯', freq: '5–6 раз в неделю',
    desc: 'Отдельный день на каждую группу: грудь, спина, плечи, руки, ноги. Максимальная концентрация на мышце, но требует высокой дисциплины.',
    groups: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads'],
    ex: ['Жим штанги лёжа', 'Разведения гантелей лёжа', 'Тяга штанги в наклоне', 'Тяга верхнего блока', 'Махи гантелями в стороны', 'Подъём на бицепс штангой', 'Французский жим', 'Жим ногами'] },
  { id: 'strength', n: 'Силовой (5×5)', ico: '🏋️', freq: '3 раза в неделю',
    desc: 'Тяжёлые базовые движения на 5 повторений с линейным ростом веса. Цель — сила и плотность мышц, а не «пампинг».',
    groups: ['quads', 'chest', 'back', 'shoulders'],
    ex: ['Приседания со штангой', 'Жим штанги лёжа', 'Становая тяга', 'Жим стоя (армейский)', 'Тяга штанги в наклоне'] },
  { id: 'hiit', n: 'HIIT / Жиросжигание', ico: '🔥', freq: '2–3 раза в неделю',
    desc: 'Короткие интервалы высокой интенсивности + круговая силовая. Тратит много калорий за 20–30 минут, сохраняет мышцы в дефиците.',
    groups: ['abs', 'quads', 'hams', 'calves'],
    ex: ['HIIT на дорожке', 'Бёрпи', 'Махи гирей', 'Скакалка', 'Трастеры с гантелями'] },
  { id: 'home', n: 'Домашняя', ico: '🏠', freq: '3–4 раза в неделю',
    desc: 'Только вес тела и минимум инвентаря. Подходит для тренировок в квартире и на улице без зала.',
    groups: ['chest', 'abs', 'quads', 'shoulders'],
    ex: ['Отжимания от пола', 'Приседания с гантелью (габлет)', 'Выпады с гантелями', 'Планка', 'Подъём ног лёжа'] }
];
var splitCurrent = 'fullbody';
var splitVariant = 0;

window.pickSplit = function (id) {
  splitCurrent = id;
  splitVariant = 0;
  renderSplit();
};
window.pickSplitVariant = function (i) {
  splitVariant = i;
  renderSplit();
};

function renderSplit() {
  var seg = $('#splitSeg');
  var info = $('#splitInfo');
  var listEl = $('#splitExercises');
  if (!seg || !info || !listEl) return;

  seg.innerHTML = SPLITS.map(function (s) {
    return '<button class="' + (s.id === splitCurrent ? 'on' : '') + '" onclick="pickSplit(\'' + s.id + '\')">' + s.ico + ' ' + s.n + '</button>';
  }).join('');

  var cur = SPLITS.filter(function (s) { return s.id === splitCurrent; })[0] || SPLITS[0];
  var groupNames = cur.groups.map(function (g) { return GROUP_NAMES[g] || g; });
  info.innerHTML =
    '<div style="background:var(--accent-soft);border:1px solid var(--border-strong);border-radius:14px;padding:13px 15px">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
        '<b style="font-size:14px">' + cur.ico + ' ' + cur.n + '</b>' +
        '<span class="tag teal">' + cur.freq + '</span>' +
      '</div>' +
      '<p style="font-size:12.5px;line-height:1.6;color:var(--text)">' + cur.desc + '</p>' +
      '<div class="chips-row" style="margin-top:10px">' +
        groupNames.map(function (g) { return '<span class="tag">' + g + '</span>'; }).join('') +
      '</div>' +
    '</div>';

  listEl.innerHTML = cur.ex.map(function (name) {
    var ex = EX_LIB.filter(function (x) { return exNorm(x.n) === exNorm(name); })[0];
    var eff = ex ? exEffLabel(ex.eff) : { cls: 'mid', txt: '★★★' };
    var groups = ex ? ex.g.map(function (g) { return GROUP_NAMES[g] || g; }).join(' · ') : '';
    var idx = ex ? EX_LIB.indexOf(ex) : -1;
    return '<div class="ex-row" style="cursor:pointer" onclick="' + (idx >= 0 ? 'exPick(' + idx + ')' : '') + '">' +
      '<div><div class="n">' + (ex ? ex.ico + ' ' : '') + esc(name) + '</div>' +
      '<div class="d">' + (groups || 'Базовое') + (ex ? ' · ' + ex.sets + '×' + ex.reps : '') + '</div></div>' +
      '<span class="ex-s-eff ' + eff.cls + '">' + eff.txt + '</span></div>';
  }).join('');
}
window.renderSplit = renderSplit;

/* ---------- Программы тренировок: карточки + своя программа ---------- */
var PROGRAM_PRESETS = [
  { id: 'ppl', n: 'Push / Pull / Legs', ico: '🔺', freq: '3–6 раз в неделю', split: 'push_pull_legs',
    desc: 'Классический сплит: жимовые, тяговые и ножные дни. Оптимален при 3+ тренировках в неделю.',
    days: ['Push', 'Pull', 'Legs'] },
  { id: 'upperlower', n: 'Верх / Низ', ico: '⚖️', freq: '4 раза в неделю', split: 'upper_lower',
    desc: 'Две тренировки на верх тела и две на низ. Хороший баланс объёма и восстановления.',
    days: ['Верх', 'Низ'] },
  { id: 'fullbody', n: 'Фул-боди', ico: '🧍', freq: '2–3 раза в неделю', split: 'fullbody',
    desc: 'Всё тело за одну тренировку. Лучший выбор для новичков и плотного графика.',
    days: ['Всё тело'] },
  { id: 'strong5x5', n: 'StrongLifts 5×5', ico: '🏋️', freq: '3 раза в неделю', split: 'fullbody',
    desc: 'Три базовых движения по 5 подходов на 5 повторов. Линейный рост веса каждую неделю.',
    days: ['A', 'B'] }
];

function programExercises(preset) {
  var split = SPLITS.filter(function (s) { return s.id === preset.split; })[0] || SPLITS[0];
  if (preset.id === 'strong5x5') {
    return [
      { day: 'A', ex: ['Приседания со штангой', 'Жим штанги лёжа', 'Тяга штанги в наклоне'] },
      { day: 'B', ex: ['Приседания со штангой', 'Жим штанги стоя', 'Становая тяга'] }
    ];
  }
  return preset.days.map(function (d, i) {
    var pool = split.ex.slice(i * 3, i * 3 + 5);
    if (!pool.length) pool = split.ex.slice(0, 5);
    return { day: d, ex: pool };
  });
}

function renderPrograms() {
  var grid = $('#programGrid');
  if (!grid) return;

  var custom = Array.isArray(S.programs) ? S.programs : [];

  grid.innerHTML = PROGRAM_PRESETS.map(function (p) {
    var plan = programExercises(p);
    var total = plan.reduce(function (a, d) { return a + d.ex.length; }, 0);
    return '<div class="template-card">' +
      '<div class="tc-head"><span class="tc-ico">' + p.ico + '</span>' +
        '<div><b>' + esc(p.n) + '</b><span class="tc-sub">' + esc(p.freq) + '</span></div></div>' +
      '<p class="tc-desc">' + esc(p.desc) + '</p>' +
      '<div class="chips-row" style="margin:8px 0">' +
        plan.map(function (d) { return '<span class="tag teal">' + esc(d.day) + ' · ' + d.ex.length + '</span>'; }).join('') +
      '</div>' +
      '<p class="kpi-sub" style="margin:0 0 10px">' + total + ' упражнений · ~' + (total * 8) + ' мин в неделю</p>' +
      '<div class="btn-row" style="margin:0">' +
        '<button class="btn sm primary" onclick="startProgram(\'' + p.id + '\')">▶ Запустить</button>' +
        '<button class="btn sm ghost" onclick="previewProgram(\'' + p.id + '\')">👁 Детали</button>' +
      '</div>' +
    '</div>';
  }).join('') + custom.map(function (c, i) {
    var total = (c.days || []).reduce(function (a, d) { return a + (d.ex || []).length; }, 0);
    return '<div class="template-card">' +
      '<div class="tc-head"><span class="tc-ico">⭐</span>' +
        '<div><b>' + esc(c.name) + '</b><span class="tc-sub">Своя программа</span></div></div>' +
      '<p class="tc-desc">' + (c.days || []).map(function (d) { return esc(d.day) + ': ' + (d.ex || []).length + ' упр.'; }).join(' · ') + '</p>' +
      '<p class="kpi-sub" style="margin:0 0 10px">' + total + ' упражнений</p>' +
      '<div class="btn-row" style="margin:0">' +
        '<button class="btn sm primary" onclick="startCustomProgram(' + i + ')">▶ Запустить</button>' +
        '<button class="btn sm ghost" onclick="removeCustomProgram(' + i + ')">🗑 Удалить</button>' +
      '</div>' +
    '</div>';
  }).join('');

  renderProgramWeek();
}

function renderProgramWeek() {
  var host = $('#programWeek');
  if (!host) return;
  var plan = S.planned || [];
  if (!plan.length) {
    host.innerHTML = '<div class="empty">Тренировок по программе пока нет. Запустите программу — дни появятся здесь.</div>';
    return;
  }
  var sorted = plan.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 8);
  host.innerHTML = sorted.map(function (p) {
    return '<div class="ex-row">' +
      '<div><div class="n">' + esc(p.title) + '</div>' +
      '<div class="d">' + esc(p.date) + ' · ' + (p.exercises || []).length + ' упр.</div></div>' +
      '<div style="display:flex;gap:6px">' +
        '<button class="btn sm teal" onclick="startPlanned(\'' + p.id + '\')">▶</button>' +
        '<button class="del" onclick="removePlanned(\'' + p.id + '\')">×</button>' +
      '</div></div>';
  }).join('');
}

function scheduleProgram(preset, days) {
  if (!Array.isArray(S.planned)) S.planned = [];
  var start = new Date();
  days.forEach(function (d, i) {
    var dt = new Date(start);
    dt.setDate(dt.getDate() + i * 2);
    S.planned.push({
      id: uid(),
      date: iso(dt),
      title: preset.n + ' · ' + d.day,
      groups: [],
      exercises: d.ex.map(function (name) {
        var ex = EX_LIB.filter(function (x) { return exNorm(x.n) === exNorm(name); })[0];
        return { name: name, sets: ex ? ex.sets : 3, reps: ex ? ex.reps : 10, weight: 0 };
      })
    });
  });
  save();
  renderPrograms();
  renderPlanned();
  renderCalendar();
  renderRecovery();
  renderPlannedMuscles();
  toast('Программа «' + preset.n + '» добавлена в план');
}

window.startProgram = function (id) {
  var preset = PROGRAM_PRESETS.filter(function (p) { return p.id === id; })[0];
  if (!preset) return;
  scheduleProgram(preset, programExercises(preset));
};

window.previewProgram = function (id) {
  var preset = PROGRAM_PRESETS.filter(function (p) { return p.id === id; })[0];
  if (!preset) return;
  var plan = programExercises(preset);
  openModal(
    '<h3>' + preset.ico + ' ' + esc(preset.n) + '</h3>' +
    '<p class="kpi-sub">' + esc(preset.desc) + '</p>' +
    plan.map(function (d) {
      return '<div class="divider"></div><h4 style="font-size:13px;color:var(--accent);margin-bottom:8px">' + esc(d.day) + '</h4>' +
        '<ul class="advice-list">' + d.ex.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
    }).join('') +
    '<div class="btn-row"><button class="btn primary" onclick="closeModal();startProgram(\'' + preset.id + '\')">▶ Запустить программу</button></div>'
  );
};

window.saveCustomProgram = function () {
  var nameEl = $('#customProgramName');
  var splitEl = $('#programSplit');
  var name = nameEl ? nameEl.value.trim() : '';
  if (!name) { toast('Впишите название программы'); if (nameEl) nameEl.focus(); return; }
  var splitId = splitEl ? splitEl.value : 'upper_lower';
  var split = SPLITS.filter(function (s) { return s.id === splitId; })[0] || SPLITS[0];

  var days = [];
  var perDay = Math.max(1, Math.ceil(split.ex.length / 2));
  for (var i = 0; i < split.ex.length; i += perDay) {
    days.push({ day: 'День ' + (days.length + 1), ex: split.ex.slice(i, i + perDay) });
  }
  if (!days.length) days.push({ day: 'День 1', ex: split.ex.slice(0, 5) });

  if (!Array.isArray(S.programs)) S.programs = [];
  S.programs.push({ id: uid(), name: name, split: splitId, days: days });
  save();
  if (nameEl) nameEl.value = '';
  renderPrograms();
  toast('Программа «' + name + '» сохранена');
};

window.startCustomProgram = function (i) {
  var c = (S.programs || [])[i];
  if (!c) return;
  scheduleProgram({ n: c.name }, c.days || []);
};

window.removeCustomProgram = function (i) {
  if (!Array.isArray(S.programs)) return;
  var c = S.programs[i];
  if (!c) return;
  if (!confirm('Удалить программу «' + c.name + '»?')) return;
  S.programs.splice(i, 1);
  save();
  renderPrograms();
  toast('Программа удалена');
};

/* ---------- Библиотека упражнений ---------- */
function renderExerciseLibrary(query) {
  var host = $('#exerciseLibraryResults');
  var countEl = $('#exerciseLibraryCount');
  var groupEl = $('#exerciseLibraryGroup');
  var searchEl = $('#exerciseLibrarySearch');
  if (!host) return;

  if (groupEl && !groupEl.dataset.built) {
    groupEl.innerHTML = '<option value="">Все группы мышц</option>' +
      GROUPS.map(function (g) { return '<option value="' + g.k + '">' + g.n + '</option>'; }).join('');
    groupEl.dataset.built = '1';
  }

  var q = typeof query === 'string' ? query : (searchEl ? searchEl.value : '');
  var grp = groupEl ? groupEl.value : '';

  var list = EX_LIB.filter(function (ex) {
    if (grp && ex.g.indexOf(grp) < 0) return false;
    if (!q) return true;
    return exScore(ex, q) > 0;
  });

  if (q) {
    list.sort(function (a, b) { return exScore(b, q) - exScore(a, q); });
  } else {
    list.sort(function (a, b) { return b.eff - a.eff; });
  }

  if (countEl) countEl.textContent = 'Найдено упражнений: ' + list.length;

  if (!list.length) {
    host.innerHTML = '<div class="empty">Ничего не найдено. Попробуйте другое название или сбросьте фильтр группы мышц.</div>';
    return;
  }

  host.innerHTML = list.map(function (ex) {
    var idx = EX_LIB.indexOf(ex);
    var eff = exEffLabel(ex.eff);
    var groups = ex.g.map(function (g) { return GROUP_NAMES[g] || g; }).join(' · ');
    return '<div class="ex-row" style="cursor:pointer" onclick="exPick(' + idx + ')">' +
      '<div><div class="n">' + ex.ico + ' ' + esc(ex.n) + '</div>' +
      '<div class="d">' + esc(groups) + ' · ' + ex.sets + '×' + ex.reps + '</div></div>' +
      '<span class="ex-s-eff ' + eff.cls + '">' + eff.txt + '</span></div>';
  }).join('');
}
window.renderExerciseLibrary = renderExerciseLibrary;

function exNorm(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function exScore(ex, q) {
  var nq = exNorm(q);
  if (!nq) return 0;
  var name = exNorm(ex.n);
  var kw = exNorm(ex.kw);
  var score = 0;
  if (name === nq) score += 100;
  if (name.indexOf(nq) === 0) score += 60;
  else if (name.indexOf(nq) >= 0) score += 40;
  var words = nq.split(' ').filter(function (w) { return w.length > 1; });
  words.forEach(function (w) {
    if (name.indexOf(w) >= 0) score += 18;
    else if (kw.indexOf(w) >= 0) score += 12;
  });
  if (!score && kw.indexOf(nq) >= 0) score += 10;
  return score;
}

function exEffLabel(eff) {
  if (eff >= 5) return { cls: 'hi', txt: '★★★★★ топ' };
  if (eff === 4) return { cls: 'hi', txt: '★★★★ очень эффективно' };
  if (eff === 3) return { cls: 'mid', txt: '★★★ средне' };
  return { cls: 'lo', txt: '★★ слабо' };
}

function exLastUsed(ex) {
  var best = null;
  S.workouts.forEach(function (w) {
    (w.exercises || []).forEach(function (e) {
      if (exNorm(e.name) === exNorm(ex.n)) {
        if (!best || w.date > best.date) best = { date: w.date, sets: e.sets, reps: e.reps, weight: e.weight };
      }
    });
  });
  return best;
}

function exSuggestList(q) {
  var scored = EX_LIB.map(function (ex) { return { ex: ex, s: exScore(ex, q) }; })
    .filter(function (x) { return x.s > 0; })
    .sort(function (a, b) { return b.s - a.s; });
  if (!scored.length) return [];
  return scored.slice(0, 20).map(function (x) { return x.ex; });
}

window.exSearchInput = function (q) {
  var box = $('#exSuggest');
  if (!box) return;
  var list = exSuggestList(q);
  if (!q || !q.trim()) {
    list = EX_LIB.slice(0, 20);
  }
  if (!list.length) {
    box.innerHTML = '<div class="ex-s-empty">Ничего не нашлось — добавьте упражнение вручную кнопкой ниже.</div>';
    box.hidden = false;
    return;
  }
  box.innerHTML = list.map(function (ex, i) {
    var eff = exEffLabel(ex.eff);
    var last = exLastUsed(ex);
    var lastTxt = last ? ('в прошлый раз: ' + last.sets + '×' + last.reps + (last.weight ? ' · ' + last.weight + ' кг' : '')) : 'ещё не делали';
    var groups = ex.g.map(function (g) { return GROUP_NAMES[g] || g; }).join(' · ');
    return '<div class="ex-s-item" data-idx="' + EX_LIB.indexOf(ex) + '" onclick="exPick(' + EX_LIB.indexOf(ex) + ')">' +
      '<span class="es-ico">' + ex.ico + '</span>' +
      '<div class="es-body"><b>' + esc(ex.n) + '</b>' +
        '<div class="es-meta"><span class="ex-tag">' + (groups || 'Кардио') + '</span><span>' + lastTxt + '</span></div>' +
      '</div>' +
      '<span class="ex-s-eff ' + eff.cls + '">' + eff.txt + '</span>' +
    '</div>';
  }).join('');
  box.hidden = false;
};

window.exPick = function (idx) {
  var ex = EX_LIB[idx];
  if (!ex) return;
  var last = exLastUsed(ex);
  var bw = lastWeight() || S.profile.weight || 75;
  var prefill = {
    name: ex.n,
    sets: last ? last.sets : ex.sets,
    reps: last ? last.reps : ex.reps,
    weight: last ? last.weight : (ex.w ? Math.round(ex.w * bw / 2.5) * 2.5 : '')
  };
  addExRow(prefill);
  /* авто-выбор целевых групп */
  ex.g.forEach(function (g) {
    if (!pickedGroups[g]) { pickedGroups[g] = true; var el = $('.gchip[data-m="' + g + '"]'); if (el) el.classList.add('on'); }
  });
  saveWorkoutDraft();
  var box = $('#exSuggest');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  var inp = $('#exSearch');
  if (inp) inp.value = '';
  toast(ex.n + ' добавлено · ' + exEffLabel(ex.eff).txt);
};

  document.addEventListener('click', function (e) {
  var box = $('#exSuggest');
  if (box && !box.hidden) {
    if (!(e.target.closest('#exSuggest') || e.target.id === 'exSearch')) box.hidden = true;
  }
  var pbox = $('#planExSuggest');
  if (pbox && !pbox.hidden) {
    if (!(e.target.closest('#planExSuggest') || e.target.id === 'planExSearch')) pbox.hidden = true;
  }
});

function autoWorkoutTitle(exs, groups) {
  if (groups && groups.length) {
    var names = groups.map(function (k) {
      var g = GROUPS.filter(function (x) { return x.k === k; })[0];
      return g ? g.n : k;
    });
    return 'Тренировка: ' + names.slice(0, 2).join(' + ');
  }
  if (exs && exs.length) return exs[0].name + (exs.length > 1 ? ' +' + (exs.length - 1) : '');
  return 'Тренировка';
}

window.finishWorkout = function () { return window.saveWorkout(); };

window.startWorkout = function () {
  pickedGroups = {};
  var rows = $('#exRows');
  if (rows) rows.innerHTML = '';
  $$('.gchip[data-m]').forEach(function (el) { el.classList.remove('on'); });
  try { sessionStorage.removeItem('gymmind_workout_draft'); } catch (e) {}
  addExRow();
  switchView('workout');
  var field = $('#exSearch');
  if (field) field.focus({ preventScroll: true });
};

window.cancelWorkout = function () {
  var rows = $('#exRows');
  if (rows) rows.innerHTML = '';
  pickedGroups = {};
  $$('.gchip[data-m]').forEach(function (el) { el.classList.remove('on'); });
  try { sessionStorage.removeItem('gymmind_workout_draft'); } catch (e) {}
  addExRow();
  toast('Тренировка отменена');
};

window.saveWorkout = function () {
  var titleEl = $('#wTitle');
  var durEl = $('#wDur');
  var dur = durEl ? (+durEl.value || 60) : 60;
  var groups = Object.keys(pickedGroups).filter(function (k) { return pickedGroups[k]; });
  var exs = $$('#exRows .exf').map(function (r) {
    return {
      name: r.querySelector('.e-name').value.trim(),
      sets: +r.querySelector('.e-sets').value || 0,
      reps: +r.querySelector('.e-reps').value || 0,
      weight: +r.querySelector('.e-w').value || 0
    };
  }).filter(function (e) { return e.name; });

  if (!exs.length) { toast('Добавьте хотя бы одно упражнение'); return; }

  var title = (titleEl && titleEl.value.trim()) || autoWorkoutTitle(exs, groups);

  S.workouts.push({ id: uid(), date: iso(), title: title, duration: dur, groups: groups, exercises: exs });
  try { sessionStorage.removeItem('gymmind_workout_draft'); } catch (e) {}
  save();

  $('#exRows').innerHTML = '';
  pickedGroups = {};
  $$('.gchip[data-m]').forEach(function (el) { el.classList.remove('on'); });
  addExRow();
  toast('Тренировка сохранена');
  renderAll();
};

window.removeWorkout = function (id) {
  S.workouts = S.workouts.filter(function (w) { return w.id !== id; });
  save(); renderAll();
};

/* Мост для модулей GM.*: function declaration внутри IIFE не видна в window,
   поэтому явно публикуем ядро рендера в GM.core */
window.GM = window.GM || {};
window.GM.core = window.GM.core || {};
/* Состояние: S объявлен через var внутри IIFE и в window не попадает.
   GM.state() в gym-ui.js читает именно global.S, поэтому публикуем ссылку
   на живой объект (не копию) — модули GM.* увидят все мутации ядра. */
window.S = S;
window.GM.core.state = function () { return S; };
window.GM.core.renderWorkout = renderWorkout;
window.GM.core.renderAll = renderAll;
window.GM.core.renderRecovery = renderRecovery;
window.GM.core.renderCalendar = renderCalendar;
window.GM.core.toast = toast;
window.GM.core.save = save;
window.GM.core.switchView = window.switchView;
/* Модалки: gym-ui.js вызывает GM.openModal/GM.closeModal (14 мест),
   но эти функции объявлены в IIFE и в window их не было */
window.GM.core.openModal = openModal;
window.GM.core.closeModal = window.closeModal;
window.GM.openModal = openModal;
window.GM.closeModal = window.closeModal;
/* Рендереры, которые модули зовут через global.renderXxx */
window.GM.core.renderAch = renderAch;
window.GM.core.renderOverview = renderOverview;

function renderWorkout() {
  renderSplit();
  var chips = $('#groupChips');
  if (!chips.dataset.built) {
    chips.innerHTML = GROUPS.map(function (g) {
      return '<button class="gchip" data-m="' + g.k + '" onclick="toggleGroup(\'' + g.k + '\')">' + g.n + '</button>';
    }).join('');
    chips.dataset.built = '1';
  }
  var rows = $('#exRows');
  if (rows && !rows.children.length) {
    var draft = loadWorkoutDraft();
    if (draft && draft.rows.length) draft.rows.forEach(function (r) { addExRow(r); });
    else addExRow();
    if (draft) {
      pickedGroups = {};
      draft.groups.forEach(function (key) {
        pickedGroups[key] = true;
        var chip = $('.gchip[data-m="' + key + '"]');
        if (chip) chip.classList.add('on');
      });
    }
  }

  var week = 0;
  for (var i = 0; i < 7; i++) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var k = iso(d);
    week += S.workouts.filter(function (w) { return w.date === k; }).length;
  }
  $('#workoutStats').innerHTML =
    '<div class="kpi-row"><span class="kpi">' + week + '</span><span class="unit">за 7 дней</span></div>' +
    '<div class="bar"><i style="width:' + Math.min(100, Math.round(week / (S.profile.plan || 4) * 100)) + '%"></i></div>' +
    '';

  var hist = S.workouts.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 20);
  $('#workoutList').innerHTML = hist.length ? hist.map(function (w) {
    var vol = (w.exercises || []).reduce(function (s, e) { return s + (e.sets * e.reps * e.weight); }, 0);
    return '<div class="row" style="cursor:pointer" onclick="openWorkoutDetails(\'' + w.id + '\')"><div><b>' + esc(w.title) + '</b>' +
      '<div class="tiny muted">' + w.date + ' · ' + w.duration + ' мин · ' + (w.exercises || []).length + ' упр. · ' + fmt(vol) + ' кг</div></div>' +
      '<button class="del" onclick="event.stopPropagation();removeWorkout(\'' + w.id + '\')">×</button></div>';
  }).join('') : '<div class="empty">Ещё нет тренировок — запишите первую.</div>';
}

window.openWorkoutDetails = function (id) {
  var w = S.workouts.filter(function (x) { return x.id === id; })[0];
  if (!w) return;
  var vol = (w.exercises || []).reduce(function (s, e) { return s + (e.sets * e.reps * e.weight); }, 0);
  var totalSets = (w.exercises || []).reduce(function (s, e) { return s + (+e.sets || 0); }, 0);
  var totalReps = (w.exercises || []).reduce(function (s, e) { return s + (+e.sets || 0) * (+e.reps || 0); }, 0);
  var groups = (w.groups || []).map(function (k) {
    var g = GROUPS.filter(function (x) { return x.k === k; })[0];
    return g ? g.n : k;
  });
  var exHtml = (w.exercises || []).length ? w.exercises.map(function (e) {
    var ev = (+e.sets || 0) * (+e.reps || 0) * (+e.weight || 0);
    return '<div class="ex-row"><div><div class="n">' + esc(e.name) + '</div>' +
      '<div class="d">' + (e.sets || 0) + ' × ' + (e.reps || 0) + (e.weight ? ' · ' + e.weight + ' кг' : '') + '</div></div>' +
      '<span class="w">' + fmt(ev) + ' кг</span></div>';
  }).join('') : '<div class="empty">Упражнения не записаны</div>';

  openModal(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">' +
      '<div><h3 style="font-size:16px;margin-bottom:4px">🏋️ ' + esc(w.title) + '</h3>' +
      '<p class="kpi-sub" style="margin:0">' + w.date + ' · ' + (w.duration || 0) + ' мин</p></div>' +
      '<button class="btn sm ghost" onclick="closeModal()">✕</button>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:8px">' +
      '<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:7px 9px"><div style="font-size:10px;color:var(--muted)">Объём</div><div style="font-size:12px;font-weight:800;margin-top:2px">' + fmt(vol) + ' кг</div></div>' +
      '<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:7px 9px"><div style="font-size:10px;color:var(--muted)">Подходы</div><div style="font-size:12px;font-weight:800;margin-top:2px">' + totalSets + '</div></div>' +
      '<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:7px 9px"><div style="font-size:10px;color:var(--muted)">Повторы</div><div style="font-size:12px;font-weight:800;margin-top:2px">' + totalReps + '</div></div>' +
    '</div>' +
    (groups.length ? '<div class="chips-row" style="margin-bottom:6px">' + groups.map(function (g) { return '<span class="tag teal" style="font-size:10px;padding:2px 7px">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
    '<h4 style="font-size:12px;color:var(--accent);margin:0 0 4px">Упражнения</h4>' +
    '<div>' + exHtml + '</div>' +
    '<div class="btn-row" style="margin-top:10px">' +
      '<button class="btn ghost full sm" onclick="removeWorkout(\'' + w.id + '\');closeModal();">🗑 Удалить тренировку</button>' +
    '</div>'
  );
};

/* ---------- Календарь ---------- */
var calOffset = 0;
window.shiftMonth = function (n) { calOffset += n; renderCalendar(); };
window.openDay = function (k) {
  var ws = S.workouts.filter(function (w) { return w.date === k; });
  var meals = sumFood(S.food.filter(function (m) { return m.date === k; }));
  var ml = S.water[k] || 0;
  $('#dayInfo').className = '';
  $('#dayInfo').innerHTML =
    '<div class="row"><span class="muted small">Дата</span><b>' + k + '</b></div>' +
    '<div class="row"><span class="muted small">Вода</span><b>' + fmt(ml) + ' мл</b></div>' +
    '<div class="row"><span class="muted small">Калории</span><b>' + fmt(meals.kcal) + ' ккал</b></div>' +
    (ws.length
      ? ws.map(function (w) { return '<div class="row"><div><b>' + esc(w.title) + '</b><div class="tiny muted">' + w.duration + ' мин</div></div><span class="tag green">done</span></div>'; }).join('')
      : '<div class="empty">Тренировок в этот день нет</div>');
};

function renderCalendar() {
  var base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + calOffset);
  var y = base.getFullYear(), m = base.getMonth();
  var monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  $('#calTitle').textContent = monthNames[m] + ' ' + y;

  var first = new Date(y, m, 1);
  var startShift = (first.getDay() + 6) % 7;
  var daysInMonth = new Date(y, m + 1, 0).getDate();
  var cells = [];
  for (var i = 0; i < startShift; i++) cells.push('<div class="cal-cell empty"></div>');
  for (var d = 1; d <= daysInMonth; d++) {
    var date = new Date(y, m, d);
    var k = iso(date);
    var has = S.workouts.some(function (w) { return w.date === k; });
    var planned = [1, 3, 5].indexOf(date.getDay()) >= 0 && !has;
    var cls = 'cal-cell' + (k === iso() ? ' today' : '') + (has ? ' done' : (planned ? ' planned' : ''));
    cells.push('<div class="' + cls + '" onclick="openDay(\'' + k + '\')"><span class="cal-num">' + d + '</span>' +
      '<span class="cal-dots">' + (has ? '<i class="dot green"></i>' : (planned ? '<i class="dot purple"></i>' : '<i class="dot gray"></i>')) + '</span></div>');
  }
  $('#calGrid').innerHTML = cells.join('');
}

/* ---------- Карта восстановления (скриншот-стиль) ---------- */
var REC_GROUPS = [
  { k: 'chest', n: 'Грудь', lo: 10, hi: 20 },
  { k: 'lats', n: 'Широчайшие', lo: 10, hi: 20 },
  { k: 'upperback', n: 'Ромбовидные', lo: 6, hi: 16 },
  { k: 'traps', n: 'Трапеции', lo: 6, hi: 16 },
  { k: 'lowerback', n: 'Разгибатели спины', lo: 4, hi: 12 },
  { k: 'quads', n: 'Квадрицепс', lo: 8, hi: 18 },
  { k: 'middelt', n: 'Плечи', lo: 8, hi: 20 },
  { k: 'biceps', n: 'Бицепс', lo: 8, hi: 18 },
  { k: 'triceps', n: 'Трицепс', lo: 6, hi: 16 },
  { k: 'abs', n: 'Пресс', lo: 6, hi: 16 },
  { k: 'glutes', n: 'Ягодицы', lo: 4, hi: 16 },
  { k: 'hams', n: 'Бицепс бедра', lo: 6, hi: 16 },
  { k: 'calves', n: 'Икры', lo: 8, hi: 16 },
  { k: 'frontdelt', n: 'Передние дельты', lo: 4, hi: 12 },
  { k: 'reardelt', n: 'Задние дельты', lo: 6, hi: 16 },
  { k: 'adductors', n: 'Приводящие', lo: 0, hi: 0 },
  { k: 'forearms', n: 'Предплечья', lo: 0, hi: 0 },
  { k: 'obliques', n: 'Косые мышцы', lo: 0, hi: 0 }
];
var recReady = false;
var recWeekOffset = 0;
var recTab = 'sets';
var recTab2 = 'done';

function recWeekRange() {
  var now = new Date();
  var day = (now.getDay() + 6) % 7;
  var mon = new Date(now); mon.setDate(now.getDate() - day + recWeekOffset * 7);
  var sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return { from: iso(mon), to: iso(sun), mon: mon };
}

/* синонимы: какие группы упражнения реально нагружают конкретную мышцу */
var REC_ALIASES = {
  lats: ['back'], upperback: ['back'], traps: ['back', 'shoulders'], lowerback: ['back'],
  glutes: ['hams', 'quads'], frontdelt: ['shoulders'], middelt: ['shoulders'], reardelt: ['shoulders'],
  adductors: ['quads'], forearms: ['biceps', 'triceps'], obliques: ['abs'], serratus: ['chest', 'abs']
};

/* какие конкретные мышцы спины грузит упражнение — по названию */
var BACK_KEYWORDS = [
  { re: /подтягивани|тяга\s*(верхн|блок)|пуловер|австралийск/i, g: ['lats'] },
  { re: /тяга\s*(штанги|гантел|т-?гриф|нижн|пояс|наклон)/i, g: ['lats', 'upperback'] },
  { re: /шраг|трапец/i, g: ['traps'] },
  { re: /гиперэкстензи|гуд\s*морнинг|становая|наклон/i, g: ['lowerback'] },
  { re: /тяга\s*к\s*лицу|face\s*pull|обратн.*разведени/i, g: ['upperback', 'reardelt'] }
];

/* ключевые слова в названии упражнения → какие мышцы оно грузит */
var EX_KEYWORDS = [
  { re: /жим.*(лежа|лёжа)|брусь|отжимани|разведени|кроссовер|пуловер|сведени/i, g: ['chest', 'triceps', 'shoulders'] },
  { re: /тяга|подтягивани|шраг|гиперэкстензи|гуд\s*морнинг|австралийск/i, g: ['back', 'biceps'] },
  { re: /присед|выпад|жим\s*ног|разгибани\s*ног|зашагивани|пистолет|сумо/i, g: ['quads', 'hams', 'glutes'] },
  { re: /румынск|сгибани\s*ног|ягодичн|хип|отведени|мост/i, g: ['hams', 'glutes'] },
  { re: /бицепс|сгибани|молот|скотта|концентрир/i, g: ['biceps'] },
  { re: /трицепс|французск|разгибани.*(блок|голов)|узк/i, g: ['triceps'] },
  { re: /жим\s*(стоя|сидя|арнольда)|махи|подъ[её]м.*(сторон|перед)|дельт|тяга.*подбородк|к\s*лицу/i, g: ['shoulders'] },
  { re: /планк|скручивани|пресс|твист|велосипед|dead\s*bug|ролик|подъ[её]м\s*ног/i, g: ['abs', 'obliques'] },
  { re: /носок|икр|скакалк/i, g: ['calves'] },
  { re: /трапец|шраг/i, g: ['traps', 'upperback'] },
  { re: /предплеч|кист/i, g: ['forearms'] },
  { re: /поясниц|становая|наклон/i, g: ['lowerback', 'hams'] }
];

function exMuscles(e) {
  var out = {};
  var name = String(e.name || '');
  (e.groups || []).forEach(function (g) { out[g] = 1; });
  EX_KEYWORDS.forEach(function (k) {
    if (k.re.test(name)) k.g.forEach(function (g) { out[g] = 1; });
  });
  /* уточняем спинные мышцы: если упражнение грузит спину — раскладываем на конкретные */
  if (out.back) {
    var matched = false;
    BACK_KEYWORDS.forEach(function (k) {
      if (k.re.test(name)) { k.g.forEach(function (g) { out[g] = 1; }); matched = true; }
    });
    if (!matched) { out.lats = 1; out.upperback = 1; }
  }
  return Object.keys(out);
}

function recSetsFor(key) {
  var r = recWeekRange(), total = 0;
  var keys = [key].concat(REC_ALIASES[key] || []);
  S.workouts.forEach(function (w) {
    if (w.date < r.from || w.date > r.to) return;
    (w.exercises || []).forEach(function (e) {
      var mg = exMuscles({ name: e.name, groups: w.groups || [] });
      var hit = mg.some(function (m) { return keys.indexOf(m) >= 0; });
      if (hit) total += +e.sets || 0;
    });
  });
  return total;
}

/* последняя тренировка мышцы (в днях) — для статуса «утомлена/восстанавливается/готова» */
function recDaysAgo(key) {
  var keys = [key].concat(REC_ALIASES[key] || []);
  var best = null;
  S.workouts.forEach(function (w) {
    (w.exercises || []).forEach(function (e) {
      var mg = exMuscles({ name: e.name, groups: w.groups || [] });
      var hit = mg.some(function (m) { return keys.indexOf(m) >= 0; });
      if (hit && (!best || w.date > best)) best = w.date;
    });
  });
  if (!best) return null;
  return Math.floor((new Date(iso()).getTime() - new Date(best).getTime()) / 86400000);
}

function recStatus(key) {
  var ago = recDaysAgo(key);
  if (ago === null) return { cls: 'st-new', txt: 'не тренировалась', pct: 0 };
  if (ago <= 1) return { cls: 'st-trained', txt: 'утомлена', pct: 100 };
  if (ago <= 3) return { cls: 'st-recovering', txt: 'восстанавливается', pct: 55 };
  return { cls: 'st-ready', txt: 'готова', pct: 20 };
}

window.shiftRecWeek = function (n) { recWeekOffset += n; renderRecovery(); };

function renderRecovery() {
  var list = document.getElementById('recoveryRecList');
  if (!list) return;

  var r = recWeekRange();
  var months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var lbl = document.getElementById('recWeekLabel');
  if (lbl) lbl.textContent = r.mon.getDate() + ' ' + months[r.mon.getMonth()] + '.';

  var rows = REC_GROUPS;
  list.innerHTML = rows.map(function (g) {
    var v = recSetsFor(g.k);
    var st = recStatus(g.k);
    var hasRange = g.hi > 0;
    var valTxt = hasRange ? (v + ' / ' + g.lo + '–' + g.hi) : String(v);
    var pct = 0;
    if (hasRange) pct = Math.min(100, Math.round(v / (g.hi || 1) * 100));
    else if (v > 0) pct = 100;
    return '<div class="rec-item ' + st.cls + '" data-m="' + g.k + '">' +
      '<div class="rec-item-top"><span class="rn">' + g.n + '</span><span class="rv"><b>' + v + '</b>' + (hasRange ? ' / ' + g.lo + '–' + g.hi : '') + '</span></div>' +
      '<div class="rec-track"><span class="fill" style="width:' + pct + '%"></span></div>' +
    '</div>';
  }).join('');





  /* сводка по неделе */
  var sumHost = document.getElementById('recoveryRecSummary');
  if (sumHost) {
    var trained = 0, recovering = 0, ready = 0, empty = 0;
    REC_GROUPS.forEach(function (g) {
      var c = recStatus(g.k).cls;
      if (c === 'st-trained') trained++;
      else if (c === 'st-recovering') recovering++;
      else if (c === 'st-ready') ready++;
      else empty++;
    });
    sumHost.innerHTML =
      '<span class="rec-chip st-trained"><b>' + trained + '</b> утомлены</span>' +
      '<span class="rec-chip st-recovering"><b>' + recovering + '</b> восстанавливаются</span>' +
      '<span class="rec-chip st-ready"><b>' + ready + '</b> готовы</span>' +
      '<span class="rec-chip st-new"><b>' + empty + '</b> без данных</span>';
  }

  /* карточка «Готовность к тренировке» */
  var readyHost = document.getElementById('recoverySummary');
  if (readyHost) {
    var readyList = REC_GROUPS.filter(function (g) { return recStatus(g.k).cls === 'st-ready'; });
    var tiredList = REC_GROUPS.filter(function (g) { return recStatus(g.k).cls === 'st-trained'; });
    var score = Math.round(readyList.length / (REC_GROUPS.length || 1) * 100);
    var tone = score >= 70 ? '#10b981' : score >= 40 ? '#f59e0b' : '#ef4444';
    var verdict = score >= 70 ? 'Можно тренироваться в полную силу'
      : score >= 40 ? 'Умеренная нагрузка — половина мышц ещё восстанавливается'
      : 'Лучше день отдыха или лёгкая сессия';
    readyHost.innerHTML =
      '<div class="rec-ready">' +
        '<div class="rec-ready-ring" style="--p:' + score + '%;--c:' + tone + '"><span>' + score + '%</span></div>' +
        '<div class="rec-ready-txt"><b>' + verdict + '</b>' +
        '<p class="kpi-sub" style="margin:6px 0 0">Готовы: ' + (readyList.length ? readyList.map(function (g) { return g.n; }).join(', ') : 'нет') + '</p>' +
        (tiredList.length ? '<p class="kpi-sub" style="margin:4px 0 0">Утомлены: ' + tiredList.map(function (g) { return g.n; }).join(', ') + '</p>' : '') +
        '</div>' +
      '</div>';
  }

  /* карточка «Следующие шаги» */
  var recHost = document.getElementById('recoveryRecommendations');
  if (recHost) {
    var steps = [];
    var readyNow = REC_GROUPS.filter(function (g) { return recStatus(g.k).cls === 'st-ready'; });
    var tiredNow = REC_GROUPS.filter(function (g) { return recStatus(g.k).cls === 'st-trained'; });
    if (readyNow.length) steps.push('Сегодня можно нагрузить: ' + readyNow.slice(0, 4).map(function (g) { return g.n; }).join(', ') + '.');
    if (tiredNow.length) steps.push('Дайте отдых: ' + tiredNow.slice(0, 4).map(function (g) { return g.n; }).join(', ') + ' — минимум 24–48 часов.');
    var under = REC_GROUPS.filter(function (g) { return g.hi > 0 && recSetsFor(g.k) < g.lo; });
    if (under.length) steps.push('Недобор объёма: ' + under.slice(0, 3).map(function (g) { return g.n + ' (' + recSetsFor(g.k) + ' из ' + g.lo + ')'; }).join(', ') + '.');
    if (!steps.length) steps.push('Отметьте тренировку — рекомендации появятся автоматически.');
    recHost.innerHTML = steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
  }

  /* карточка «Объём за неделю» */
  var volHost = document.getElementById('recoveryVolume');
  if (volHost) {
    var totalSets = 0, totalTonnage = 0;
    S.workouts.forEach(function (w) {
      if (w.date < r.from || w.date > r.to) return;
      (w.exercises || []).forEach(function (e) {
        var sets = +e.sets || 0;
        totalSets += sets;
        totalTonnage += sets * (+e.reps || 0) * (+e.weight || 0);
      });
    });
    var inRange = REC_GROUPS.filter(function (g) { return g.hi > 0 && recSetsFor(g.k) >= g.lo && recSetsFor(g.k) <= g.hi; }).length;
    var withRange = REC_GROUPS.filter(function (g) { return g.hi > 0; }).length;
    volHost.innerHTML =
      '<div class="rec-vol-grid">' +
        '<div class="rec-vol-cell"><span class="rec-vol-num">' + totalSets + '</span><span class="rec-vol-lbl">подходов</span></div>' +
        '<div class="rec-vol-cell"><span class="rec-vol-num">' + Math.round(totalTonnage).toLocaleString('ru-RU') + '</span><span class="rec-vol-lbl">кг тоннаж</span></div>' +
        '<div class="rec-vol-cell"><span class="rec-vol-num">' + inRange + '/' + withRange + '</span><span class="rec-vol-lbl">мышц в норме</span></div>' +
      '</div>' +
      '<p class="kpi-sub" style="margin:10px 0 0">Период: ' + r.from + ' — ' + r.to + '</p>';
  }

  /* раскраска SVG-карты */
  $$('#recoveryRecBody .body-part').forEach(function (el) {
    var k = el.dataset.m;
    el.classList.remove('st-trained', 'st-recovering', 'st-ready', 'st-new');
    el.classList.add(recStatus(k).cls);
  });
  bindMuscleHover();
}

/* подсветка мышцы при наведении/нажатии + подпись названия */
var recActiveMuscle = null;
function recMuscleName(k) {
  var g = REC_GROUPS.filter(function (x) { return x.k === k; })[0];
  return g ? g.n : k;
}
function recShowTip(k, evt) {
  var tip = document.getElementById('recoveryRecTooltip');
  var body = document.getElementById('recoveryRecBody');
  if (!tip || !body) return;
  var st = recStatus(k);
  var sets = recSetsFor(k);
  var ago = recDaysAgo(k);
  var agoTxt = ago === null ? 'нет данных' : (ago === 0 ? 'сегодня' : ago + ' дн. назад');
  tip.innerHTML = '<b>' + recMuscleName(k) + '</b><span class="tt-num">' + sets + ' подх. · ' + st.txt + ' · ' + agoTxt + '</span>';
  tip.classList.add('show');
  if (evt) {
    var r = body.getBoundingClientRect();
    var x = evt.clientX - r.left;
    var y = evt.clientY - r.top;
    tip.style.left = Math.max(6, Math.min(r.width - 150, x - 60)) + 'px';
    tip.style.top = Math.max(4, y - 46) + 'px';
    tip.style.transform = '';
  } else {
    tip.style.left = '50%';
    tip.style.top = '8px';
    tip.style.transform = 'translateX(-50%)';
  }
}
function recHideTip() {
  var tip = document.getElementById('recoveryRecTooltip');
  if (tip) { tip.classList.remove('show'); tip.style.transform = ''; }
}
function recSetActive(k) {
  recActiveMuscle = k;
  $$('#recoveryRecBody .body-part').forEach(function (el) {
    el.classList.toggle('active', el.dataset.m === k);
  });
  $$('#recoveryRecList .rec-item').forEach(function (el) {
    el.style.borderColor = el.dataset.m === k ? 'rgba(244,114,182,.6)' : '';
  });
}
function bindMuscleHover() {
  var body = document.getElementById('recoveryRecBody');
  if (!body) return;
  /* обработчики вешаем один раз на контейнер (делегирование),
     иначе после каждого renderRecovery() на 121 фигуру навешивался новый слой слушателей */
  if (!body.dataset.hoverBound) {
    body.dataset.hoverBound = '1';
    body.addEventListener('mouseover', function (e) {
      var el = e.target.closest('.body-part');
      if (!el) return;
      var k = el.dataset.m;
      recSetActive(k); recShowTip(k, e);
    });
    body.addEventListener('mousemove', function (e) {
      var el = e.target.closest('.body-part');
      if (!el) return;
      recShowTip(el.dataset.m, e);
    });
    body.addEventListener('mouseout', function (e) {
      if (!e.target.closest('.body-part')) return;
      recSetActive(null); recHideTip();
    });
    body.addEventListener('click', function (e) {
      var el = e.target.closest('.body-part');
      if (!el) return;
      e.stopPropagation();
      recSetActive(el.dataset.m);
    });
    body.addEventListener('touchstart', function (e) {
      var el = e.target.closest('.body-part');
      if (!el) return;
      var t = e.touches[0];
      recSetActive(el.dataset.m);
      recShowTip(el.dataset.m, { clientX: t.clientX, clientY: t.clientY });
    }, { passive: true });
  }
  /* список мышц перерисовывается целиком — делегируем и там */
  var listEl = document.getElementById('recoveryRecList');
  if (listEl && !listEl.dataset.hoverBound) {
    listEl.dataset.hoverBound = '1';
    listEl.addEventListener('mouseover', function (e) {
      var el = e.target.closest('.rec-item');
      if (el) recSetActive(el.dataset.m);
    });
    listEl.addEventListener('mouseout', function (e) {
      if (e.target.closest('.rec-item')) recSetActive(null);
    });
    listEl.addEventListener('click', function (e) {
      var el = e.target.closest('.rec-item');
      if (!el) return;
      e.stopPropagation();
      openMuscleExercises(el.dataset.m);
    });
  }
}



/* ---------- Модалка: упражнения на мышцу ---------- */
window.openMuscleExercises = function (key) {
  var name = recMuscleName(key);
  var keys = [key].concat(REC_ALIASES[key] || []);
  var exMap = {};
  S.workouts.forEach(function (w) {
    (w.exercises || []).forEach(function (e) {
      var mg = exMuscles({ name: e.name, groups: w.groups || [] });
      if (!mg.some(function (m) { return keys.indexOf(m) >= 0; })) return;
      var nm = e.name || 'Упражнение';
      if (!exMap[nm]) exMap[nm] = { name: nm, sets: 0, reps: 0, weight: 0, last: '' };
      exMap[nm].sets += +e.sets || 0;
      exMap[nm].reps += +e.reps || 0;
      if (+e.weight > exMap[nm].weight) exMap[nm].weight = +e.weight || 0;
      if (!exMap[nm].last || w.date > exMap[nm].last) exMap[nm].last = w.date;
    });
  });
  var hist = Object.keys(exMap).map(function (k) { return exMap[k]; })
    .sort(function (a, b) { return a.last < b.last ? 1 : -1; });

  var lib = EX_LIB.filter(function (ex) {
    return ex.g.some(function (g) { return keys.indexOf(g) >= 0; });
  }).sort(function (a, b) { return b.eff - a.eff; }).slice(0, 12);

  var histHtml = hist.length ? hist.map(function (e) {
    return '<div class="ex-row"><div><div class="n">' + esc(e.name) + '</div>' +
      '<div class="d">' + e.last + ' · ' + e.sets + ' подх. · ' + e.reps + ' повт.' + (e.weight ? ' · до ' + e.weight + ' кг' : '') + '</div></div>' +
      '<span class="w">' + e.sets + '×</span></div>';
  }).join('') : '<div class="empty">Вы ещё не тренировали эту мышцу — начните с базовых упражнений ниже.</div>';

  var libHtml = lib.length ? lib.map(function (ex) {
    var eff = exEffLabel(ex.eff);
    var groups = ex.g.map(function (g) { return GROUP_NAMES[g] || g; }).join(' · ');
    return '<div class="ex-row" style="cursor:pointer" onclick="closeModal();exPick(' + EX_LIB.indexOf(ex) + ')">' +
      '<div><div class="n">' + ex.ico + ' ' + esc(ex.n) + '</div>' +
      '<div class="d">' + (groups || 'Кардио') + ' · ' + ex.sets + '×' + ex.reps + '</div></div>' +
      '<span class="ex-s-eff ' + eff.cls + '">' + eff.txt + '</span></div>';
  }).join('') : '<div class="empty">Нет подходящих упражнений в каталоге.</div>';

  var st = recStatus(key);
  var sets = recSetsFor(key);
  var ago = recDaysAgo(key);
  var agoTxt = ago === null ? 'нет данных' : (ago === 0 ? 'сегодня' : ago + ' дн. назад');

  openModal(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">' +
      '<div><h3 style="font-size:16px;margin-bottom:6px">💪 ' + esc(name) + '</h3>' +
      '<div class="chips-row">' +
        '<span class="tag ' + (st.cls === 'st-trained' ? 'red' : st.cls === 'st-recovering' ? 'amber' : st.cls === 'st-ready' ? 'green' : '') + '">' + st.txt + '</span>' +
        '<span class="tag teal">' + sets + ' подх. за неделю</span>' +
        '<span class="tag">' + agoTxt + '</span>' +
      '</div></div>' +
      '<button class="btn sm ghost" onclick="closeModal()">✕</button>' +
    '</div>' +
    '<h4 style="font-size:13px;color:var(--accent);margin-bottom:8px">📋 Уже делали на эту мышцу</h4>' +
    '<div class="list" style="max-height:220px">' + histHtml + '</div>' +
    '<div class="divider"></div>' +
    '<h4 style="font-size:13px;color:#fcd34d;margin-bottom:8px">🏋️ Рекомендуемые упражнения</h4>' +
    '<p class="kpi-sub" style="margin:0 0 8px">Нажмите на упражнение — оно добавится в тренировку.</p>' +
    '<div class="list" style="max-height:280px">' + libHtml + '</div>'
  );
};

/* ---------- Мышцы ---------- */
function renderMuscles() {
  $$('.muscle').forEach(function (el) {
    var k = el.dataset.m;
    el.classList.remove('st-trained', 'st-recovering', 'st-ready', 'st-new');
    el.classList.add('st-' + muscleStatus(k));
  });
  var ready = GROUPS.filter(function (g) { return muscleStatus(g.k) === 'ready'; }).map(function (g) { return g.n; });
  var tired = GROUPS.filter(function (g) { return muscleStatus(g.k) === 'trained'; }).map(function (g) { return g.n; });
  var tips = [];
  if (tired.length) tips.push('Восстанавливаются: ' + tired.join(', ') + '. Дайте им 24–48 часов.');
  if (ready.length) tips.push('Готовы к нагрузке: ' + ready.join(', ') + '.');
  if (!tips.length) tips.push('Отметьте тренировку — карта восстановления заполнится автоматически.');
  ['muscleTipsMain', 'recoveryMuscleTips'].forEach(function (id) {
    var mt = document.getElementById(id);
    if (mt) mt.innerHTML = tips.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  });
}

/* ---------- Добавки ---------- */
var SUPPS = [
  { id: 'creatine', n: 'Креатин 5 г', ico: '⚗️' },
  { id: 'protein', n: 'Протеин', ico: '🥛' },
  { id: 'omega', n: 'Омега-3', ico: '🐟' },
  { id: 'd3', n: 'Витамин D3', ico: '☀️' },
  { id: 'mag', n: 'Магний', ico: '🌙' },
  { id: 'c', n: 'Витамин C', ico: '🍊' }
];
window.toggleSupp = function (id) {
  var d = iso();
  var arr = S.supps[d] || [];
  var i = arr.indexOf(id);
  if (i < 0) arr.push(id); else arr.splice(i, 1);
  S.supps[d] = arr;
  save(); renderSupps(); renderAch();
};

var SUPP_INFO = {
  creatine: {
    n: 'Креатин', ico: '⚗️', dose: '3–5 г в день',
    why: 'Повышает запас фосфокреатина в мышцах — это «быстрое топливо» для коротких мощных усилий. Даёт +5–15% силы и объёма в подходах на 3–8 повторений, ускоряет набор массы. Один из самых изученных и безопасных спортивных препаратов.',
    when: 'В любое время дня, главное — каждый день без пропусков. Фаза загрузки не обязательна: 5 г в день насыщают мышцы за 3–4 недели.',
    tip: 'Пейте с водой или соком (углеводы улучшают усвоение). При приёме 5 г в день запивать 300–400 мл воды.'
  },
  caffeine: {
    n: 'Кофеин', ico: '☕', dose: '100–200 мг за 30 мин до тренировки',
    why: 'Блокирует аденозиновые рецепторы — снижает ощущение усталости, повышает концентрацию и выносливость. Улучшает нейромышечную связь, помогает дожать последние повторения.',
    when: 'За 30–45 минут до тренировки. Не позже 6 часов до сна — иначе испортит восстановление.',
    tip: 'Начинайте со 100 мг (чашка кофе). Привыкание развивается за 2–3 недели — делайте перерывы.'
  },
  bcaa: {
    n: 'BCAA', ico: '🧬', dose: '5–10 г',
    why: 'Три незаменимые аминокислоты (лейцин, изолейцин, валин) — «кирпичи» для мышц. Лейцин запускает синтез белка. Помогают сохранять мышцы в дефиците калорий и на тренировках натощак.',
    when: 'За 15–20 минут до тренировки или во время неё, если тренируетесь натощак. При полноценном питании BCAA не обязательны — хватает белка из еды.',
    tip: 'Порошок растворяйте в 300–400 мл воды. Если едите достаточно белка (1,6–2 г/кг), BCAA можно не покупать.'
  },
  beta: {
    n: 'Бета-аланин', ico: '⚡', dose: '3–5 г в день',
    why: 'Повышает карнозин в мышцах — буфер молочной кислоты. Отсрочивает жжение и позволяет сделать больше повторений в подходах на 8–15 повторов.',
    when: 'Курсом 4–6 недель, ежедневно. Разово перед тренировкой не работает — нужна накопительная концентрация.',
    tip: 'Может вызывать покалывание кожи (парестезия) — это нормально. Делите дозу на 2 приёма по 2–3 г, чтобы уменьшить эффект.'
  },
  protein: {
    n: 'Протеин', ico: '🥛', dose: '25–40 г (1–2 мерные ложки)',
    why: 'Быстрый белок для восстановления и роста мышц. После тренировки мышцы особенно чувствительны к аминокислотам — протеин закрывает «белковое окно» и запускает синтез мышечного белка.',
    when: 'В течение 30–60 минут после тренировки. Также удобно как перекус, если не добираете белок из еды.',
    tip: 'Сывороточный (whey) — быстрый, для после тренировки. Казеин — медленный, на ночь. Норма белка в сутки: 1,6–2,2 г на кг веса.'
  },
  carbs: {
    n: 'Углеводы', ico: '🍚', dose: '40–60 г быстрых углеводов',
    why: 'После тренировки гликоген в мышцах истощён. Углеводы восполняют его запасы — это топливо для следующей тренировки и предотвращение катаболизма.',
    when: 'В течение 30–60 минут после тренировки, вместе с протеином.',
    tip: 'Быстрые источники: банан, мёд, белый рис, сок. Если цель — похудение, ограничьтесь 20–30 г.'
  },
  electrolytes: {
    n: 'Электролиты', ico: '💧', dose: '500–700 мл воды + соль/изотоник',
    why: 'С потом теряются натрий, калий, магний. Дисбаланс даёт судороги, слабость, головную боль. Электролиты восстанавливают баланс и удерживают воду в организме.',
    when: 'При обильном потоотделении — во время и после тренировки. В жару или при длинных сессиях (>60 мин).',
    tip: 'Простой рецепт: 500 мл воды + щепотка соли + 1 ч. л. мёда + сок лимона. Или готовый изотоник.'
  },
  omega: {
    n: 'Омега-3', ico: '🐟', dose: '1000–2000 мг EPA+DHA',
    why: 'Противовоспалительный эффект, поддержка сердца и суставов, улучшение чувствительности к инсулину. Помогает восстановлению после тяжёлых тренировок и снижает крепатуру.',
    when: 'С едой, содержащей жиры (лучше с обедом или ужином) — так усвоение выше.',
    tip: 'Смотрите на упаковке сумму EPA+DHA, а не общий вес капсул. Храните в холодильнике.'
  },
  d3: {
    n: 'Витамин D3', ico: '☀️', dose: '1000–2000 МЕ',
    why: 'Регулирует усвоение кальция, работу иммунитета и синтез тестостерона. Дефицит D3 снижает силу и повышает риск травм. Большинство людей в северных широтах имеют дефицит.',
    when: 'Утром или днём с едой, содержащей жиры. Не вечером — может мешать сну.',
    tip: 'Лучше сдать анализ 25(OH)D и подобрать дозу по результату. При дефиците — 4000–5000 МЕ курсом.'
  },
  mag: {
    n: 'Магний', ico: '🌙', dose: '200–400 мг',
    why: 'Участвует в 300+ реакциях организма: работа мышц, нервов, синтез белка. Снимает судороги, улучшает качество сна и восстановление после тренировок.',
    when: 'Вечером, за 1–2 часа до сна — расслабляет и улучшает сон.',
    tip: 'Формы с высокой биодоступностью: цитрат, глицинат, малат. Оксид усваивается плохо и слабит.'
  },
  c: {
    n: 'Витамин C', ico: '🍊', dose: '500 мг',
    why: 'Мощный антиоксидант, участвует в синтезе коллагена (связки, сухожилия), поддерживает иммунитет. Помогает усвоению железа из растительной пищи.',
    when: 'Утром с завтраком. Не принимайте сразу после тренировки — антиоксидант может притупить адаптацию мышц к нагрузке.',
    tip: 'Не превышайте 1000 мг в день — избыток выводится с мочой и может раздражать ЖКТ.'
  }
};

window.openSuppInfo = function (id) {
  var info = SUPP_INFO[id];
  if (!info) return;
  var taken = (S.supps[iso()] || []).indexOf(id) >= 0;
  var inList = SUPPS.some(function (s) { return s.id === id; });
  openModal(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">' +
      '<div><div style="font-size:34px;margin-bottom:6px">' + info.ico + '</div>' +
      '<h3 style="font-size:17px;margin-bottom:4px">' + esc(info.n) + '</h3>' +
      '<span class="tag teal">' + esc(info.dose) + '</span></div>' +
      '<button class="btn sm ghost" onclick="closeModal()">✕</button>' +
    '</div>' +
    '<h4 style="font-size:13px;color:var(--accent);margin-bottom:8px">Зачем нужна</h4>' +
    '<p style="font-size:12.5px;line-height:1.65;color:var(--text);margin-bottom:14px">' + esc(info.why) + '</p>' +
    '<h4 style="font-size:13px;color:#fcd34d;margin-bottom:8px">Когда принимать</h4>' +
    '<p style="font-size:12.5px;line-height:1.65;color:var(--text);margin-bottom:14px">' + esc(info.when) + '</p>' +
    '<div class="report-good"><p><b style="color:var(--success-strong)">Совет:</b> ' + esc(info.tip) + '</p></div>' +
    (inList
      ? '<div class="btn-row"><button class="btn ' + (taken ? 'ghost' : 'primary') + ' full" onclick="toggleSupp(\'' + id + '\');closeModal();">' + (taken ? '✓ Уже принято — снять отметку' : '✓ Отметить приём сегодня') + '</button></div>'
      : '<p class="kpi-sub" style="margin-top:12px">Эту добавку можно принимать по расписанию, но она не входит в дневник приёма.</p>')
  );
};

function renderSupps() {
  var arr = S.supps[iso()] || [];
  var chips = $('#suppChips');
  if (chips) chips.innerHTML = SUPPS.map(function (s) {
    return '<button class="gchip' + (arr.indexOf(s.id) >= 0 ? ' on' : '') + '" onclick="toggleSupp(\'' + s.id + '\')">' + s.ico + ' ' + s.n + '</button>';
  }).join('');
  var hint = $('#suppHint');
  if (hint) hint.textContent = 'Принято сегодня: ' + arr.length + ' из ' + SUPPS.length + '.';

  var days = [];
  for (var i = 6; i >= 0; i--) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var k = iso(d);
    days.push({ v: (S.supps[k] || []).length, lbl: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()] });
  }
  var max = Math.max(1, SUPPS.length);
  var chart = $('#suppChart');
  if (chart) chart.innerHTML = days.map(function (x) {
    return '<div class="c"><i style="height:' + Math.max(3, Math.round(x.v / max * 100)) + '%"></i><span>' + x.lbl + '</span></div>';
  }).join('');

  if (typeof renderSuppPersonal === 'function') renderSuppPersonal();
  if (typeof renderSuppTiming === 'function') renderSuppTiming();
}

/* персональные дозы по весу/росту/возрасту и текущему режиму питания */
function suppDoses() {
  var p = S.profile;
  var w = +p.weight || 75, h = +p.height || 178, a = +p.age || 25;
  var mode = currentMode();
  var bmr = 10 * w + 6.25 * h - 5 * a + (p.sex === 'm' ? 5 : -161);
  var tdee = Math.round(bmr * 1.5);
  var prot = Math.round(w * (DIET_MODES[mode] || DIET_MODES.maintain).prot);
  var creatine = Math.round(Math.min(10, Math.max(3, w * 0.05)) * 10) / 10;
  var proteinShake = Math.max(20, Math.min(50, Math.round((prot - 90) / 2 / 5) * 5));
  var omega = Math.round(Math.min(3000, Math.max(1000, w * 20)) / 100) * 100;
  var d3 = a >= 50 ? 2000 : 1500;
  var mag = Math.round(Math.min(400, Math.max(200, w * 4)) / 50) * 50;
  var vitC = Math.round(Math.min(1000, Math.max(200, w * 6)) / 50) * 50;
  var waterMl = Math.round(w * 35);
  return {
    mode: mode, modeName: (DIET_MODES[mode] ? modeGoal(mode) : 'Поддержание'),
    tdee: tdee, prot: prot, water: waterMl,
    creatine: creatine, protein: proteinShake, omega: omega, d3: d3, mag: mag, c: vitC
  };
}

function renderSuppPersonal() {
  var host = $('#suppPersonal');
  if (!host) return;
  var d = suppDoses();
  var rows = [
    { ico: '⚗️', n: 'Креатин', v: d.creatine + ' г / день', why: '≈ 0,05 г на кг веса (' + S.profile.weight + ' кг)' },
    { ico: '🥛', n: 'Протеин', v: d.protein + ' г / порция', why: 'добор до ' + d.prot + ' г белка в день (режим «' + d.modeName + '»)' },
    { ico: '🐟', n: 'Омега-3', v: d.omega + ' мг EPA+DHA', why: '≈ 20 мг на кг веса' },
    { ico: '☀️', n: 'Витамин D3', v: d.d3 + ' МЕ', why: 'возраст ' + S.profile.age + ' лет' },
    { ico: '🌙', n: 'Магний', v: d.mag + ' мг', why: '≈ 4 мг на кг веса' },
    { ico: '🍊', n: 'Витамин C', v: d.c + ' мг', why: '≈ 6 мг на кг веса' }
  ];
  host.innerHTML = rows.map(function (r) {
    return '<div class="row"><div><b>' + r.ico + ' ' + r.n + '</b><div class="tiny muted">' + r.why + '</div></div>' +
      '<span class="tag teal">' + r.v + '</span></div>';
  }).join('');
}

function renderSuppTiming() {
  var host = $('#suppTiming');
  if (!host) return;
  var d = suppDoses();
  var blocks = [
    { t: '🌅 Утро (натощак / завтрак)', items: [
      'Витамин C — <b>' + d.c + ' мг</b> с завтраком',
      'Витамин D3 — <b>' + d.d3 + ' МЕ</b> с едой, содержащей жиры',
      'Омега-3 — <b>' + d.omega + ' мг</b> с завтраком или обедом'
    ] },
    { t: '🏋️ До / после тренировки', items: [
      'Креатин — <b>' + d.creatine + ' г</b> в любое время, главное каждый день',
      'Протеин — <b>' + d.protein + ' г</b> в течение 30–60 мин после тренировки'
    ] },
    { t: '🌙 Вечер (за 1–2 ч до сна)', items: [
      'Магний — <b>' + d.mag + ' мг</b> — расслабляет и улучшает сон',
      'Омега-3 (вторая порция) — <b>' + Math.round(d.omega / 2) + ' мг</b> с ужином'
    ] },
    { t: '💧 Вода в течение дня', items: [
      'Всего <b>' + fmt(d.water) + ' мл</b> — норма по весу',
      'За 20 мин до тренировки — 250–300 мл',
      'Во время тренировки — по 150 мл каждые 15 минут'
    ] }
  ];
  host.innerHTML = blocks.map(function (b) {
    return '<div class="supp-block"><b>' + b.t + '</b><ul>' +
      b.items.map(function (i) { return '<li>' + i + '</li>'; }).join('') +
      '</ul></div>';
  }).join('');
}

/* ---------- Видео-уроки ---------- */
var LESSONS = [
  { id: 'bench', title: 'Жим лёжа', cat: 'Грудь', level: 'Средний', dur: '7 мин', ico: '🏋️',
    steps: ['Лопатки сведены, стопы плотно в полу.', 'Гриф опускается к линии сосков.', 'Локти под углом ~45–60°.', 'Жим по дуге, без отрыва таза.'],
    mistakes: ['Отрыв таза от скамьи.', 'Локти разведены в стороны под 90°.', 'Гриф пружинит по грудной клетке.'] },
  { id: 'pushup', title: 'Отжимания от пола', cat: 'Грудь', level: 'Новичок', dur: '5 мин', ico: '💪',
    steps: ['Корпус — одна линия от пят до головы.', 'Ладони чуть шире плеч.', 'Опускание до касания грудью.', 'Выдох на подъёме.'],
    mistakes: ['Провисший таз.', 'Локти уходят назад.', 'Неполная амплитуда.'] },
  { id: 'pullup', title: 'Подтягивания', cat: 'Спина', level: 'Продвинутый', dur: '9 мин', ico: '🧲',
    steps: ['Хват чуть шире плеч.', 'Тяните локти к рёбрам.', 'Подбородок выше перекладины.', 'Опускание подконтрольное, 2 сек.'],
    mistakes: ['Раскачивание корпусом.', 'Рывок из нижней точки.', 'Плечи подняты к ушам.'] },
  { id: 'row', title: 'Тяга штанги в наклоне', cat: 'Спина', level: 'Средний', dur: '6 мин', ico: '🚣',
    steps: ['Наклон 45°, спина прямая.', 'Тяга к низу живота.', 'Лопатки сводятся в конце.', 'Без инерции корпуса.'],
    mistakes: ['Округлённая поясница.', 'Тяга к груди.', 'Рывковый темп.'] },
  { id: 'squat', title: 'Приседания со штангой', cat: 'Ноги', level: 'Средний', dur: '10 мин', ico: '🦵',
    steps: ['Стопы на ширине плеч, носки слегка наружу.', 'Колени идут по линии стоп.', 'Таз ниже параллели при мобильности.', 'Корпус жёсткий, дыхание в живот.'],
    mistakes: ['Колени заваливаются внутрь.', 'Отрыв пяток.', 'Округление поясницы в глубине.'] },
  { id: 'rdl', title: 'Румынская тяга', cat: 'Ноги', level: 'Средний', dur: '7 мин', ico: '🧗',
    steps: ['Гриф скользит по бёдрам.', 'Таз уходит назад, колени мягкие.', 'Растяжение в бицепсе бедра.', 'Разгибание за счёт ягодиц.'],
    mistakes: ['Приседание вместо наклона.', 'Гриф далеко от ног.', 'Переразгибание в верхней точке.'] },
  { id: 'ohp', title: 'Жим стоя', cat: 'Плечи', level: 'Средний', dur: '6 мин', ico: '🙌',
    steps: ['Пресс и ягодицы в напряжении.', 'Гриф проходит близко к лицу.', 'Голова уходит назад на подъёме.', 'В верхней точке — уши в уровень рук.'],
    mistakes: ['Прогиб в пояснице.', 'Жим за счёт ног.', 'Разведённые локти.'] },
  { id: 'curl', title: 'Подъём на бицепс', cat: 'Руки', level: 'Новичок', dur: '5 мин', ico: '💪',
    steps: ['Локти прижаты к корпусу.', 'Полная амплитуда вниз.', 'Подъём 1 сек, опускание 2–3 сек.', 'Без раскачивания.'],
    mistakes: ['Работа корпусом.', 'Локти уходят вперёд.', 'Половинная амплитуда.'] },
  { id: 'dips', title: 'Брусья на трицепс', cat: 'Руки', level: 'Средний', dur: '6 мин', ico: '🔽',
    steps: ['Корпус вертикально.', 'Локти назад, не в стороны.', 'Опускание до параллели плеча.', 'Полное разгибание вверх.'],
    mistakes: ['Разведённые локти.', 'Слишком глубоко для новичка.', 'Раскачивание.'] },
  { id: 'plank', title: 'Планка', cat: 'Кор', level: 'Новичок', dur: '4 мин', ico: '🧘',
    steps: ['Локти под плечами.', 'Таз чуть подкручен.', 'Дыхание ровное.', 'Держите до 60 сек чисто.'],
    mistakes: ['Провисший живот.', 'Задержка дыхания.', 'Поднятый таз домиком.'] },
  { id: 'deadbug', title: 'Dead Bug', cat: 'Кор', level: 'Новичок', dur: '5 мин', ico: '🐞',
    steps: ['Поясница прижата к полу.', 'Рука и нога уходят одновременно.', 'Медленный темп.', 'Выдох на вытяжении.'],
    mistakes: ['Отрыв поясницы.', 'Слишком быстрый темп.', 'Задержка дыхания.'] },
  { id: 'hiit', title: 'HIIT на дорожке', cat: 'Кардио', level: 'Средний', dur: '12 мин', ico: '🔥',
    steps: ['5 минут разминки.', '30 сек спринт / 90 сек шаг × 8.', 'Пульс 80–90% на пике.', 'Заминка 5 минут.'],
    mistakes: ['Без разминки.', 'Спринт с наклоном 12%.', 'Резкий стоп без заминки.'] }
];

var videoCat = 'Все';
window.setVideoCat = function (c) { videoCat = c; renderVideo(); };

function lessonUrl(id) { return S.links[id] || ''; }

window.openLesson = function (id) {
  var l = LESSONS.filter(function (x) { return x.id === id; })[0];
  if (!l) return;
  var url = lessonUrl(id);
  var media = url
    ? '<div class="vframe"><iframe src="' + embed(url) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>'
    : '<div class="vframe" style="aspect-ratio:16/9">' +
        '<div><div style="font-size:34px;margin-bottom:6px">' + l.ico + '</div><b style="font-size:13px">Видео не прикреплено</b><br>' +
        'Вставьте ссылку (YouTube / Vimeo) или загрузите своё видео в разделе «Мои видео».</div></div>';
  var done = !!S.lessons[id];

  openModal(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">' +
      '<div><h3 style="font-size:16px;margin-bottom:6px">' + l.ico + ' ' + l.title + '</h3>' +
      '<div class="chips-row"><span class="tag">' + l.cat + '</span><span class="tag teal">' + l.level + '</span><span class="tag amber">' + l.dur + '</span></div></div>' +
      '<button class="btn sm ghost" onclick="closeModal()">✕</button>' +
    '</div>' + media +
    '<div class="divider"></div>' +
    '<h4 style="font-size:13px;color:var(--accent);margin-bottom:8px">Техника</h4>' +
    '<ol class="steps">' + l.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' +
    '<div class="divider"></div>' +
    '<h4 style="font-size:13px;color:#fca5a5;margin-bottom:8px">Частые ошибки</h4>' +
    '<div class="report-issue"><b>Избегайте</b><p>' + l.mistakes.join(' · ') + '</p>' +
    '<div class="fix">Контролируйте темп: 2 секунды на негативной фазе.</div></div>' +
    '<div class="divider"></div>' +
    '<div class="field"><label>Ссылка на видеоурок</label>' +
    '<div style="display:flex;gap:8px"><input id="lessonLink" placeholder="https://youtu.be/..." value="' + esc(url) + '" />' +
    '<button class="btn sm" onclick="saveLessonLink(\'' + id + '\')">OK</button></div></div>' +
    '<div class="btn-row">' +
      '<button class="btn ' + (done ? 'ghost' : 'primary') + '" onclick="toggleLessonDone(\'' + id + '\')">' + (done ? 'Снять отметку' : 'Просмотрено') + '</button>' +
    '</div>'
  );
};

function embed(url) {
  var m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (m) return 'https://www.youtube.com/embed/' + m[1];
  var v = String(url).match(/vimeo\.com\/(\d+)/);
  if (v) return 'https://player.vimeo.com/video/' + v[1];
  return url;
}

window.saveLessonLink = function (id) {
  var v = ($('#lessonLink').value || '').trim();
  if (v) S.links[id] = v; else delete S.links[id];
  save(); closeModal(); renderVideo(); toast(v ? 'Ссылка сохранена' : 'Ссылка удалена');
};

window.toggleLessonDone = function (id) {
  if (S.lessons[id]) delete S.lessons[id]; else S.lessons[id] = iso();
  save(); closeModal(); renderVideo(); renderAch();
  toast(S.lessons[id] ? 'Урок отмечен' : 'Отметка снята');
};

function renderVideo() {
  var cats = ['Все', 'Грудь', 'Спина', 'Ноги', 'Плечи', 'Руки', 'Кор', 'Кардио'];
  $('#videoCats').innerHTML = cats.map(function (c) {
    return '<button class="' + (c === videoCat ? 'on' : '') + '" onclick="setVideoCat(\'' + c + '\')">' + c + '</button>';
  }).join('');

  var list = LESSONS.filter(function (l) { return videoCat === 'Все' || l.cat === videoCat; });
  $('#lessonGrid').innerHTML = list.map(function (l) {
    var done = !!S.lessons[l.id];
    var has = !!lessonUrl(l.id);
    return '<div class="vcard" onclick="openLesson(\'' + l.id + '\')">' +
      '<div class="vcover">' + (done ? '<span class="done-mark">✓</span>' : '') +
        '<span class="play">▶</span><span class="dur">' + l.dur + '</span></div>' +
      '<div class="vbody"><b>' + l.title + '</b>' +
        '<div class="meta"><span class="tag">' + l.cat + '</span><span class="tag ' + (has ? 'teal' : 'amber') + '">' + (has ? 'видео' : 'чек-лист') + '</span></div>' +
      '</div></div>';
  }).join('');

  $('#lessonCount').textContent = LESSONS.length;
  var doneCount = Object.keys(S.lessons).length;
  $('#lessonKpi').textContent = doneCount;
  $('#lessonUnit').textContent = '/ ' + LESSONS.length + ' уроков';
  $('#lessonBar').style.width = Math.min(100, Math.round(doneCount / LESSONS.length * 100)) + '%';

  renderMyVideos();
}

function renderMyVideos() {
  var el = $('#myVideoList');
  if (!S.myVideos.length) {
    el.innerHTML = '<div class="empty">Своих видео пока нет.</div>';
    return;
  }
  el.innerHTML = S.myVideos.slice().reverse().map(function (v) {
    return '<div class="row"><div><b>' + esc(v.name) + '</b>' +
      '<div class="tiny muted">' + v.date + ' · ' + (v.size / 1048576).toFixed(1) + ' МБ</div></div>' +
      '<div style="display:flex;gap:7px">' +
      '<button class="btn sm" onclick="playMyVideo(\'' + v.id + '\')">▶</button>' +
      '<button class="del" onclick="removeMyVideo(\'' + v.id + '\')">×</button></div></div>';
  }).join('');
}

var idb = (function () {
  var dbp = null;
  function open() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('gymmind-video', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('videos'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  return {
    put: function (id, blob) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('videos', 'readwrite');
          tx.objectStore('videos').put(blob, id);
          tx.oncomplete = function () { res(); };
          tx.onerror = function () { rej(tx.error); };
        });
      });
    },
    get: function (id) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('videos', 'readonly');
          var rq = tx.objectStore('videos').get(id);
          rq.onsuccess = function () { res(rq.result); };
          rq.onerror = function () { rej(rq.error); };
        });
      });
    },
    del: function (id) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var tx = db.transaction('videos', 'readwrite');
          tx.objectStore('videos').delete(id);
          tx.oncomplete = function () { res(); };
          tx.onerror = function () { rej(tx.error); };
        });
      });
    }
  };
})();

window.handleVideoUpload = function (ev) {
  var file = ev.target.files && ev.target.files[0];
  if (!file) return;
  if (file.size > 300 * 1048576) { toast('Файл больше 300 МБ'); return; }
  var id = uid();
  idb.put(id, file).then(function () {
    S.myVideos.push({ id: id, name: file.name, size: file.size, date: iso() });
    save(); renderMyVideos(); toast('Видео сохранено на устройстве');
  }).catch(function () { toast('Не удалось сохранить видео'); });
  ev.target.value = '';
};

window.playMyVideo = function (id) {
  idb.get(id).then(function (blob) {
    if (!blob) { toast('Файл не найден'); return; }
    if (objURL) URL.revokeObjectURL(objURL);
    objURL = URL.createObjectURL(blob);
    openModal('<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
      '<h3 style="font-size:15px">🎥 Запись</h3><button class="btn sm ghost" onclick="closeModal()">✕</button></div>' +
      '<div class="vframe"><video controls autoplay playsinline src="' + objURL + '"></video></div>' +
      '<p class="kpi-sub">Офлайн-просмотр: файл хранится в IndexedDB устройства.</p>');
  });
};

window.removeMyVideo = function (id) {
  idb.del(id).catch(function () {});
  S.myVideos = S.myVideos.filter(function (v) { return v.id !== id; });
  save(); renderMyVideos(); toast('Видео удалено');
};

/* ---------- Прогресс ---------- */
window.addWeight = function () {
  var kg = +$('#pWeight').value;
  if (!kg || kg < 25 || kg > 300) { toast('Введите корректный вес'); return; }
  S.weights.push({ id: uid(), date: iso(), kg: kg });
  S.profile.weight = kg;
  save(); $('#pWeight').value = '';
  toast('Вес записан'); renderAll();
};

window.openWeightModal = function () {
  var cur = lastWeight();
  var first = S.weights.length ? S.weights.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0].kg : cur;
  var delta = cur - first;
  var hist = S.weights.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-8).reverse();
  var histHtml = hist.length
    ? hist.map(function (w) {
        return '<div class="row"><span class="muted small">' + w.date + '</span><b>' + w.kg.toFixed(1) + ' кг</b></div>';
      }).join('')
    : '<div class="empty">Записей пока нет</div>';

  openModal(
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px">' +
      '<div><h3 style="font-size:16px;margin-bottom:4px">⚖️ Прогресс веса</h3>' +
      '<p class="kpi-sub" style="margin:0">Текущий: ' + cur.toFixed(1) + ' кг · ' + (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' кг от первой записи</p></div>' +
      '<button class="btn sm ghost" onclick="closeModal()">✕</button>' +
    '</div>' +
    '<div class="field"><label>Новый вес, кг</label>' +
      '<input id="mWeight" type="number" inputmode="decimal" step="0.1" placeholder="' + cur.toFixed(1) + '" />' +
    '</div>' +
    '<button class="btn primary full" onclick="modalAddWeight()">Записать вес</button>' +
    '<div class="divider"></div>' +
    '<h4 style="font-size:13px;color:var(--accent);margin-bottom:8px">Последние записи</h4>' +
    '<div class="list" style="max-height:220px">' + histHtml + '</div>'
  );
  setTimeout(function () { var el = $('#mWeight'); if (el) el.focus(); }, 150);
};

window.modalAddWeight = function () {
  var kg = +$('#mWeight').value;
  if (!kg || kg < 25 || kg > 300) { toast('Введите корректный вес'); return; }
  S.weights.push({ id: uid(), date: iso(), kg: kg });
  S.profile.weight = kg;
  save();
  toast('Вес записан');
  closeModal();
  renderAll();
};
window.saveProfile = function () {
  S.profile.name = $('#pName').value.trim() || 'Атлет';
  S.profile.height = +$('#pHeight').value || 178;
  S.profile.age = +$('#pAge').value || 25;
  S.profile.sex = $('#pSex').value;
  S.profile.goal = $('#pGoal').value;
  S.profile.plan = +$('#pPlan').value || 4;
  save();
  /* цель профиля = режим питания: пишем в единый ключ и рассылаем событие */
  var m = GOAL_TO_MODE[S.profile.goal];
  if (m && window.GymMindMode) window.GymMindMode.set(m);
  else { try { localStorage.setItem('gm_diet_mode', m || 'maintain'); } catch (e) {} }
  toast('Профиль сохранён'); renderAll();
};

function renderProgress() {
  $('#pName').value = S.profile.name;
  $('#pHeight').value = S.profile.height;
  $('#pAge').value = S.profile.age;
  $('#pSex').value = S.profile.sex;
  $('#pGoal').value = S.profile.goal;
  $('#pPlan').value = S.profile.plan;

  var cur = lastWeight();
  var first = S.weights.length ? S.weights.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0].kg : cur;
  var delta = cur - first;
  $('#weightHint').textContent = S.weights.length
    ? 'Изменение: ' + (delta >= 0 ? '+' : '') + delta.toFixed(1) + ' кг от первой записи.'
    : 'Записей нет — добавьте первый вес.';

  var last10 = S.weights.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(-10);
  if (!last10.length) {
    $('#weightChart').innerHTML = '<div class="empty" style="width:100%">Нет данных для графика</div>';
  } else {
    var vals = last10.map(function (w) { return w.kg; });
    var min = Math.min.apply(null, vals) - 1, max = Math.max.apply(null, vals) + 1;
    $('#weightChart').innerHTML = last10.map(function (w) {
      var h = Math.round((w.kg - min) / (max - min || 1) * 88) + 8;
      return '<div class="c"><i style="height:' + h + '%"></i><span>' + w.date.slice(5) + '</span></div>';
    }).join('');
  }

  $('#volumeStats').innerHTML =
    '<div class="kpi-row"><span class="kpi amber">' + fmt(totalVolume()) + '</span><span class="unit">кг объёма</span></div>' +
    '<div class="divider"></div>' +
    '<div class="row"><span class="muted small">Тренировок</span><b>' + S.workouts.length + '</b></div>' +
    '<div class="row"><span class="muted small">Цель по калориям</span><b>' + fmt(kcalGoal()) + ' ккал</b></div>' +
    '<div class="row"><span class="muted small">Норма воды</span><b>' + fmt(waterGoal()) + ' мл</b></div>';
}

/* ---------- Достижения ---------- */
function achievements() {
  var g = waterGoal();
  return [
    { ico: '🎯', n: 'Первый шаг', d: 'Завершить первую тренировку', t: 1, v: S.workouts.length },
    { ico: '🏋️', n: 'Десятка', d: '10 тренировок', t: 10, v: S.workouts.length },
    { ico: '🔥', n: 'Железная воля', d: '30 тренировок', t: 30, v: S.workouts.length },
    { ico: '⚡', n: 'Без пропусков', d: 'Серия 7 дней подряд', t: 7, v: computeStreak() },
    { ico: '💧', n: 'Гидратация', d: 'Норма воды 5 дней', t: 5, v: Object.keys(S.water).filter(function (k) { return S.water[k] >= g; }).length },
    { ico: '🎬', n: 'Техника прежде всего', d: 'Разобрать 3 видео-урока', t: 3, v: Object.keys(S.lessons).length },
    { ico: '📈', n: 'Тоннаж', d: 'Суммарный объём 10 000 кг', t: 10000, v: totalVolume() },
    { ico: '🍽', n: 'Дневник питания', d: '20 записей о еде', t: 20, v: S.food.length }
  ];
}

function renderAch() {
  var list = achievements();
  var unlocked = list.filter(function (a) { return a.v >= a.t; }).length;
  var html = '<div class="card col-2"><h3><span class="ico">🏆</span> Достижения</h3>' +
    '<div class="kpi-row"><span class="kpi pink">' + unlocked + '</span><span class="unit">/ ' + list.length + ' открыто</span></div>' +
    '<div class="bar pink"><i style="width:' + Math.round(unlocked / list.length * 100) + '%"></i></div>' +
    '<p class="kpi-sub">Прогресс считается автоматически по вашим записям.</p></div>';
  html += list.map(function (a) {
    var pct = Math.min(100, Math.round(a.v / a.t * 100));
    var open = a.v >= a.t;
    return '<div class="ach ' + (open ? 'unlocked' : 'locked') + '">' +
      '<div class="a-ico">' + a.ico + '</div>' +
      '<div style="flex:1"><b>' + a.n + '</b><p>' + a.d + '</p>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="tiny muted" style="margin-top:6px">' + fmt(Math.min(a.v, a.t)) + ' / ' + fmt(a.t) + '</div></div></div>';
  }).join('');
  $('#achGrid').innerHTML = html;
}

/* ---------- Обзор ---------- */
function renderOverview() {
  var g = macroGoal();
  var t = sumFood(todayFood());
  var ml = waterToday(), wg = waterGoal();
  var week = 0;
  for (var i = 0; i < 7; i++) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var k = iso(d);
    week += S.workouts.filter(function (w) { return w.date === k; }).length;
  }
  var plan = S.profile.plan || 4;
  var cur = lastWeight();

  $('#streakChip').textContent = '🔥 ' + computeStreak();
  $('#goalChip').textContent = S.profile.goal;
  $('#greeting').textContent = (S.profile.name || 'Атлет') + ' · ' + S.profile.goal;

  var weekPct = Math.min(100, Math.round(week / plan * 100));
  var overviewGrid = $('#overviewGrid');
  var waterCard = overviewGrid && overviewGrid.querySelector('.water-card');

  overviewGrid.innerHTML =
    '<div class="card">' +
      '<h3><span class="ico">🏋️</span> Тренировки</h3>' +
      '<div class="kpi-row"><span class="kpi">' + week + '</span><span class="unit">/ ' + plan + ' за неделю</span></div>' +
      '<div class="bar green"><i style="width:' + weekPct + '%"></i></div>' +
      '<p class="kpi-sub">Серия: ' + computeStreak() + ' дн. подряд</p>' +
    '</div>' +
    '<div class="card">' +
      '<h3><span class="ico">⚖️</span> Вес</h3>' +
      '<div class="kpi-row"><span class="kpi pink">' + cur.toFixed(1) + '</span><span class="unit">кг</span></div>' +
      '<p class="kpi-sub">Цель: ' + S.profile.goal + ' · норма воды ' + fmt(wg) + ' мл</p>' +
      '<div class="btn-row"><button class="btn sm primary" onclick="openWeightModal()">📈 Прогресс</button></div>' +
    '</div>' +
    '<div class="card">' +
      '<h3><span class="ico">📅</span> Калории за 7 дней</h3>' + weekFoodChart() +
    '</div>' +
    '';
  if (waterCard) overviewGrid.appendChild(waterCard);

  var b = $('#bannerTitle'), bt = $('#bannerText');
  if (!S.workouts.length) { b.textContent = 'Стартуем!'; bt.textContent = 'Запишите первую тренировку и заполните питание — дальше приложение подстроится.'; }
  else if (week < plan) { b.textContent = 'Осталось ' + (plan - week) + ' тренировок до плана'; bt.textContent = 'Держите темп: серия ' + computeStreak() + ' дн. Восстановление — часть прогресса.'; }
  else { b.textContent = 'План недели выполнен 🎉'; bt.textContent = 'Неделя закрыта. Следите за водой и белком.'; }
}

function weekFoodChart() {
  var days = [], max = 1;
  for (var i = 6; i >= 0; i--) {
    var d = new Date(); d.setDate(d.getDate() - i);
    var k = iso(d);
    var kcal = sumFood(S.food.filter(function (m) { return m.date === k; })).kcal;
    max = Math.max(max, kcal);
    days.push({ v: kcal, lbl: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()] });
  }
  return '<div class="chart">' + days.map(function (x) {
    return '<div class="c"><i style="height:' + Math.max(3, Math.round(x.v / max * 100)) + '%"></i><span>' + x.lbl + '</span></div>';
  }).join('') + '</div>';
}

function lessonOfDayCard() {
  var idx = new Date().getDate() % LESSONS.length;
  var l = LESSONS[idx];
  var url = lessonUrl(l.id);
  var media = url
    ? '<div class="vframe" style="margin-bottom:10px"><iframe src="' + embed(url) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>'
    : '<div class="vframe" style="aspect-ratio:16/9;margin-bottom:10px">' +
        '<div><div style="font-size:30px;margin-bottom:6px">' + l.ico + '</div><b style="font-size:12.5px">Видео не прикреплено</b><br>' +
        'Прикрепите ссылку в разделе «Видео-уроки».</div></div>';
  return '<b style="font-size:13.5px;display:block;margin-bottom:6px">' + l.ico + ' ' + l.title + '</b>' +
    '<p class="kpi-sub" style="margin-top:0;margin-bottom:10px">' + l.cat + ' · ' + l.level + ' · ' + l.dur + '</p>' +
    media +
    '<div class="btn-row"><button class="btn sm primary" onclick="openLesson(\'' + l.id + '\')">Смотреть</button>' +
    '<button class="btn sm ghost" onclick="switchView(\'video\')">Все уроки</button></div>';
}

function coachAdvice(t, g, week, plan) {
  var tips = [];
  var ml = waterToday(), wg = waterGoal();
  var kcalLeft = Math.max(0, g.kcal - t.kcal);

  if (t.p < g.p * 0.6) tips.push('Белка маловато: цель ' + g.p + ' г, сейчас ' + fmt(t.p) + ' г. Добавьте порцию творога, курицы или протеина.');
  else tips.push('Белок в норме — ' + fmt(t.p) + ' из ' + g.p + ' г. Мышцам есть из чего строиться.');

  if (ml < wg * 0.5) tips.push('Выпейте стакан воды — выпито ' + fmt(ml) + ' из ' + fmt(wg) + ' мл, норма ещё не близко.');
  else if (ml < wg) tips.push('Воды ' + fmt(ml) + ' из ' + fmt(wg) + ' мл. Осталось ' + fmt(wg - ml) + ' мл до нормы.');
  else tips.push('Водный баланс закрыт — ' + fmt(ml) + ' мл. Отличная гидратация.');

  if (week < plan) tips.push('До плана недели ' + (plan - week) + ' тренировки. Лучше не переносить на выходные.');
  else tips.push('План недели выполнен: ' + week + ' из ' + plan + ' тренировок. Можно дать организму отдых.');

  if (kcalLeft > 0) tips.push('Осталось ' + fmt(kcalLeft) + ' ккал до цели. Доберите их лёгким перекусом, а не сладким.');
  else tips.push('Калории закрыты. Дальше — только вода и зелень, чтобы не уйти в профицит.');

  if (!Object.keys(S.lessons).length) tips.push('Разберите технику в видео-уроках перед тяжёлым подходом — это снижает риск травмы.');
  else tips.push('Разобрано ' + Object.keys(S.lessons).length + ' видео-уроков. Продолжайте — техника важнее веса.');

  var streak = computeStreak();
  if (streak >= 3) tips.push('Серия ' + streak + ' дн. подряд — не разрывайте её, даже лёгкой тренировкой.');
  else tips.push('Серия пока ' + streak + ' дн. Начните с короткой тренировки сегодня, чтобы запустить цепочку.');

  if (t.f > g.f * 1.2) tips.push('Жиров многовато: ' + fmt(t.f) + ' из ' + g.f + ' г. Уберите жареное и масло в блюдах.');
  else tips.push('Жиры под контролем: ' + fmt(t.f) + ' из ' + g.f + ' г. Норма для гормонального фона.');

  return '<div class="advice"><h4>Рекомендации</h4><ul>' + tips.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul></div>';
}

/* ---------- общий рендер ---------- */
function renderAll() {
  renderOverview();
  renderPlanRing(true);
  renderFoodProgress();
  renderFoodHost();
  renderWater();
  renderWorkout();
  renderRecovery();
  renderMuscles();
  renderSupps();
  renderVideo();
  renderProgress();
  renderAch();
  renderCalendar();
  renderPrograms();
  renderExerciseLibrary();
  if (window.GM && GM.ui) {
    GM.ui.renderTodayCard();
    GM.ui.renderCheckin();
    GM.ui.renderActive();
    GM.ui.renderProgramsPane();
    GM.ui.renderTimersPane();
    GM.ui.renderProgressPane();
    GM.ui.renderSettingsPane();
    GM.ui.decorateCalendar();
  }
}

/* Делегирование кликов по навигации: и верхние .tab, и нижний .tab-bar (.tb-btn).
   Раньше обрабатывались только .tab — кнопки нижней панели были «мёртвыми». */
var lastNavTs = 0;
document.addEventListener('click', function (e) {
  var tab = e.target.closest('.tab, .tb-btn');
  if (!tab) return;
  /* кнопка «Ещё» управляется своим onclick — не переключаем вид */
  if (tab.id === 'mobileMoreButton') return;
  var view = tab.dataset.view;
  if (!view) return;
  e.preventDefault();
  /* защита от двойного тапа: не чаще одного переключения в 250 мс */
  var now = Date.now();
  if (now - lastNavTs < 250) return;
  lastNavTs = now;
  /* тактильная отдача (только там, где поддерживается) */
  if (navigator.vibrate) { try { navigator.vibrate(10); } catch (err) {} }
  switchView(view);
});
/* Пункты выпадающего меню «Ещё» */
document.addEventListener('click', function (e) {
  var item = e.target.closest('#mobileMoreMenu [data-view]');
  if (!item) return;
  e.preventDefault();
  switchView(item.dataset.view);
});
/* Закрытие меню «Ещё» по тапу вне его */
document.addEventListener('click', function (e) {
  var menu = $('#mobileMoreMenu');
  if (!menu || menu.hidden) return;
  if (e.target.closest('#mobileMoreWrap')) return;
  menu.hidden = true;
  var b = $('#mobileMoreButton');
  if (b) b.setAttribute('aria-expanded', 'false');
});
/* Закрытие меню «Ещё» по Escape и при скролле контента */
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  var menu = $('#mobileMoreMenu');
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  var b = $('#mobileMoreButton');
  if (b) b.setAttribute('aria-expanded', 'false');
});
(function () {
  var main = $('main.wrap');
  if (!main) return;
  main.addEventListener('scroll', function () {
    var menu = $('#mobileMoreMenu');
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    var b = $('#mobileMoreButton');
    if (b) b.setAttribute('aria-expanded', 'false');
  }, { passive: true });
})();
$('#navOverlay').addEventListener('click', closeNav);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

/* режим питания сменился в «Питании» или в профиле — пересчитываем весь Обзор */
document.addEventListener('gm:mode', function () {
  planSig = '';
  renderAll();
});

restoreView();
renderAll();
restoreScroll();

/* ---------- Синхронизация иконки переключателя темы в шапке ---------- */
(function () {
  var ICONS = { light: '☀️', dark: '🌙', system: '🌗', midnight: '🌙', oled: '⚫' };
  var LABELS = { light: 'Светлая', dark: 'Тёмная', system: 'Системная', midnight: 'Тёмная', oled: 'OLED' };
  function syncThemeButton() {
    var btn = document.getElementById('themeToggle');
    var ico = document.getElementById('themeToggleIco');
    if (!btn || !window.GMTheme) return;
    var pref = GMTheme.current();
    var actual = GMTheme.actual();
    if (ico) ico.textContent = ICONS[pref] || ICONS[actual] || '🌗';
    btn.setAttribute('title', 'Тема: ' + (LABELS[pref] || pref));
    btn.setAttribute('aria-label', 'Тема: ' + (LABELS[pref] || pref) + '. Нажмите, чтобы переключить');
  }
  window.addEventListener('gm:themechange', syncThemeButton);
  document.addEventListener('DOMContentLoaded', syncThemeButton);
  syncThemeButton();
})();
})();