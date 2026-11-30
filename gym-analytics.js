/* ==========================================================================
   GymMind · gym-analytics.js
   Аналитика: графики 1RM и рабочего веса, PR, уровни силы, тоннаж по неделям,
   подходы по мышцам, вес тела, замеры, фото прогресса (IndexedDB),
   челленджи месяца и достижения.
   Работает поверх window.GM.state() — данные берутся из основного хранилища.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};
  var P = null; /* ленивая ссылка на GM.programs */

  function prog() { return P || (P = GM.programs); }
  function state() { return (typeof GM.state === 'function' ? GM.state() : {}) || {}; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function iso(d) {
    var x = d ? new Date(d) : new Date();
    return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ru-RU'); }
  function fmt1(n) { return (Math.round((Number(n) || 0) * 10) / 10).toLocaleString('ru-RU'); }
  function daysAgo(dateStr) {
    if (!dateStr) return null;
    var a = new Date(dateStr + 'T00:00:00');
    var b = new Date(); b.setHours(0, 0, 0, 0);
    return Math.round((b - a) / 86400000);
  }

  /* ---------- Сбор подходов из истории ---------- */
  /**
   * Возвращает плоский список выполненных подходов:
   * { date, exId, exName, weight, reps, sets, volume, oneRM, type }
   */
  function allSets() {
    var S = state();
    var out = [];
    (S.workouts || []).forEach(function (w) {
      var date = w.date || iso();
      (w.exercises || []).forEach(function (ex) {
        var exId = ex.exId || ex.id || '';
        var exName = ex.name || (exId ? prog().exName(exId) : 'Упражнение');
        (ex.sets || []).forEach(function (st) {
          var weight = Number(st.weight) || 0;
          var reps = Number(st.reps) || 0;
          if (!weight && !reps) return;
          out.push({
            date: date,
            workoutId: w.id,
            exId: exId,
            exName: exName,
            weight: weight,
            reps: reps,
            type: st.type || 'work',
            volume: weight * reps,
            oneRM: prog().epley(weight, reps)
          });
        });
      });
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }

  /** Список упражнений, по которым есть история */
  function trackedExercises() {
    var map = {};
    allSets().forEach(function (s) {
      var key = s.exId || s.exName;
      if (!map[key]) map[key] = { id: s.exId, key: key, name: s.exName, count: 0, last: s.date };
      map[key].count += 1;
      if (s.date > map[key].last) map[key].last = s.date;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  /** История одного упражнения по датам: [{date, bestWeight, bestReps, oneRM, volume}] */
  function exerciseHistory(exKey) {
    var byDate = {};
    allSets().forEach(function (s) {
      if ((s.exId || s.exName) !== exKey) return;
      if (s.type === 'warm') return;
      var d = byDate[s.date];
      if (!d) d = byDate[s.date] = { date: s.date, bestWeight: 0, bestReps: 0, oneRM: 0, volume: 0, sets: 0 };
      d.sets += 1;
      d.volume += s.volume;
      if (s.weight > d.bestWeight || (s.weight === d.bestWeight && s.reps > d.bestReps)) {
        d.bestWeight = s.weight;
        d.bestReps = s.reps;
      }
      if (s.oneRM > d.oneRM) d.oneRM = s.oneRM;
    });
    return Object.keys(byDate).map(function (k) { return byDate[k]; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }

  /** Личные рекорды по всем упражнениям */
  function personalRecords() {
    var best = {};
    allSets().forEach(function (s) {
      if (!s.weight || !s.reps) return;
      var key = s.exId || s.exName;
      if (!best[key]) best[key] = { key: key, name: s.exName, weight: 0, reps: 0, oneRM: 0, date: s.date, volume: 0 };
      var b = best[key];
      if (s.weight > b.weight) { b.weight = s.weight; b.reps = s.reps; b.date = s.date; }
      if (s.oneRM > b.oneRM) { b.oneRM = s.oneRM; b.oneRMDate = s.date; }
      if (s.volume > b.volume) b.volume = s.volume;
    });
    return Object.keys(best).map(function (k) { return best[k]; })
      .sort(function (a, b) { return b.oneRM - a.oneRM; });
  }

  /** Проверка нового PR для конкретного подхода */
  function checkPR(exKey, weight, reps) {
    var oneRM = prog().epley(weight, reps);
    var prev = 0, prevW = 0;
    allSets().forEach(function (s) {
      if ((s.exId || s.exName) !== exKey) return;
      if (s.oneRM > prev) prev = s.oneRM;
      if (s.weight > prevW) prevW = s.weight;
    });
    if (!prev && !prevW) return { isPR: true, first: true, oneRM: oneRM, prev: 0 };
    if (oneRM > prev + 0.05) return { isPR: true, first: false, oneRM: oneRM, prev: prev };
    return { isPR: false, oneRM: oneRM, prev: prev };
  }

  /* ---------- Объём ---------- */
  function weeklyVolume(weeks) {
    weeks = weeks || 8;
    var S = state();
    var buckets = [];
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var dow = (now.getDay() + 6) % 7;
    var monday = new Date(now); monday.setDate(now.getDate() - dow);
    for (var i = weeks - 1; i >= 0; i--) {
      var start = new Date(monday); start.setDate(monday.getDate() - i * 7);
      var end = new Date(start); end.setDate(start.getDate() + 6);
      buckets.push({ start: iso(start), end: iso(end), volume: 0, sets: 0, workouts: 0, label: shortDate(start) });
    }
    (S.workouts || []).forEach(function (w) {
      var d = w.date || iso();
      var vol = 0, sets = 0;
      (w.exercises || []).forEach(function (ex) {
        (ex.sets || []).forEach(function (st) {
          var wt = Number(st.weight) || 0, rp = Number(st.reps) || 0;
          if (wt && rp) { vol += wt * rp; sets += 1; }
        });
      });
      for (var i = 0; i < buckets.length; i++) {
        if (d >= buckets[i].start && d <= buckets[i].end) {
          buckets[i].volume += vol;
          buckets[i].sets += sets;
          buckets[i].workouts += 1;
          break;
        }
      }
    });
    return buckets;
  }

  function shortDate(d) {
    var x = new Date(d);
    return String(x.getDate()).padStart(2, '0') + '.' + String(x.getMonth() + 1).padStart(2, '0');
  }

  /** Подходы по мышцам за N дней */
  function muscleSets(days) {
    days = days || 7;
    var S = state();
    var res = {};
    prog().MUSCLES.forEach(function (m) { res[m.id] = 0; });
    var from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (days - 1));
    var fromIso = iso(from);
    (S.workouts || []).forEach(function (w) {
      var d = w.date || iso();
      if (d < fromIso) return;
      (w.exercises || []).forEach(function (ex) {
        var exId = ex.exId || ex.id;
        var def = exId ? prog().getExercise(exId) : null;
        var muscles = (def && def.m) || ex.muscles || ex.groups || [];
        var n = (ex.sets || []).length || 1;
        muscles.forEach(function (mid) {
          if (res[mid] == null) res[mid] = 0;
          res[mid] += n;
        });
      });
    });
    return res;
  }

  /* ---------- Вес тела ---------- */
  function weightSeries() {
    var S = state();
    var list = (S.weights || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    /* несколько взвешиваний в день — усредняем по дню */
    var byDate = {};
    list.forEach(function (w) {
      var v = Number(w.kg != null ? w.kg : w.weight) || 0;
      if (!v) return;
      if (!byDate[w.date]) byDate[w.date] = { date: w.date, sum: 0, n: 0 };
      byDate[w.date].sum += v;
      byDate[w.date].n += 1;
    });
    var days = Object.keys(byDate).sort().map(function (k) {
      return { date: k, kg: Math.round(byDate[k].sum / byDate[k].n * 10) / 10 };
    });
    /* скользящее среднее по 7 дням */
    return days.map(function (d, i) {
      var from = Math.max(0, i - 6);
      var slice = days.slice(from, i + 1);
      var avg = slice.reduce(function (s, x) { return s + x.kg; }, 0) / slice.length;
      return { date: d.date, kg: d.kg, avg: Math.round(avg * 10) / 10 };
    });
  }

  /* ---------- Графики (чистый SVG) ---------- */
  /**
   * Линейный график.
   * @param {Array} points [{label, value}]
   * @param {Object} opts { color, height, target, unit, fill }
   */
  function lineChart(points, opts) {
    opts = opts || {};
    if (!points || !points.length) {
      return '<div class="gm-empty">Пока нет данных для графика. Добавьте первую запись — и здесь появится динамика.</div>';
    }
    var W = 340, H = opts.height || 150, padL = 34, padR = 8, padT = 12, padB = 22;
    var vals = points.map(function (p) { return Number(p.value) || 0; });
    if (opts.target) vals.push(Number(opts.target));
    var min = Math.min.apply(null, vals);
    var max = Math.max.apply(null, vals);
    if (max === min) { max = min + 1; }
    var span = max - min;
    min = min - span * 0.12;
    max = max + span * 0.12;
    var iw = W - padL - padR, ih = H - padT - padB;
    function X(i) { return padL + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw); }
    function Y(v) { return padT + ih - ((v - min) / (max - min)) * ih; }

    var color = opts.color || '#2dd4bf';
    var path = '';
    points.forEach(function (p, i) {
      path += (i ? ' L' : 'M') + X(i).toFixed(1) + ',' + Y(Number(p.value) || 0).toFixed(1);
    });
    var area = path + ' L' + X(points.length - 1).toFixed(1) + ',' + (padT + ih) + ' L' + X(0).toFixed(1) + ',' + (padT + ih) + ' Z';

    var grid = '';
    for (var g = 0; g <= 3; g++) {
      var gy = padT + (ih / 3) * g;
      var gv = max - ((max - min) / 3) * g;
      grid += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(148,163,184,.16)" stroke-width="1"/>';
      grid += '<text x="' + (padL - 5) + '" y="' + (gy + 3.5).toFixed(1) + '" fill="#7d8ba3" font-size="8.5" text-anchor="end">' + fmt1(gv) + '</text>';
    }

    var targetLine = '';
    if (opts.target) {
      var ty = Y(Number(opts.target));
      targetLine = '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ty.toFixed(1) + '" stroke="#fbbf24" stroke-width="1.4" stroke-dasharray="4 3"/>' +
        '<text x="' + (W - padR) + '" y="' + (ty - 4).toFixed(1) + '" fill="#fbbf24" font-size="8.5" text-anchor="end">цель ' + fmt1(opts.target) + '</text>';
    }

    var dots = '';
    var step = Math.max(1, Math.ceil(points.length / 12));
    points.forEach(function (p, i) {
      if (i % step !== 0 && i !== points.length - 1) return;
      dots += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(Number(p.value) || 0).toFixed(1) + '" r="2.6" fill="' + color + '" stroke="#0b1220" stroke-width="1.2"/>';
      dots += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" fill="#7d8ba3" font-size="8" text-anchor="middle">' + esc(p.label || '') + '</text>';
    });

    var gid = 'g' + Math.random().toString(36).slice(2, 8);
    return '<div class="gm-chart"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(opts.aria || 'График') + '">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.34"/>' +
      '<stop offset="100%" stop-color="' + color + '" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      grid + targetLine +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots +
      '</svg></div>';
  }

  /** Столбчатый график */
  function barChart(items, opts) {
    opts = opts || {};
    if (!items || !items.length) return '<div class="gm-empty">Нет данных за период.</div>';
    var max = Math.max.apply(null, items.map(function (i) { return Number(i.value) || 0; })) || 1;
    var color = opts.color || '#8b5cf6';
    var html = '<div class="gm-chart"><svg viewBox="0 0 340 150" preserveAspectRatio="none" role="img" aria-label="' + esc(opts.aria || 'Столбчатый график') + '">';
    var n = items.length;
    var bw = Math.min(30, (300 / n) * 0.62);
    var gap = (300 - bw * n) / Math.max(1, n);
    items.forEach(function (it, i) {
      var v = Number(it.value) || 0;
      var h = (v / max) * 108;
      var x = 20 + i * (bw + gap) + gap / 2;
      var y = 122 - h;
      html += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, h).toFixed(1) + '" rx="3" fill="' + color + '" opacity="' + (0.55 + 0.45 * (v / max)).toFixed(2) + '"/>';
      html += '<text x="' + (x + bw / 2).toFixed(1) + '" y="136" fill="#7d8ba3" font-size="8" text-anchor="middle">' + esc(it.label || '') + '</text>';
      if (v > 0) html += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" fill="#cbd5e1" font-size="8" text-anchor="middle">' + esc(it.short || fmt(v)) + '</text>';
    });
    html += '</svg></div>';
    return html;
  }

  /* ---------- IndexedDB для фото прогресса ---------- */
  var DB_NAME = 'gymmind-video';   /* переиспользуем существующую БД */
  var PHOTO_STORE = 'progressPhotos';

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) { reject(new Error('IndexedDB недоступен')); return; }
      var req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function photoAdd(blob, date, note) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(PHOTO_STORE, 'readwrite');
        var rec = { id: 'ph_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date: date || iso(), note: note || '', blob: blob, created: Date.now() };
        tx.objectStore(PHOTO_STORE).put(rec);
        tx.oncomplete = function () { db.close(); resolve(rec); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function photoAll() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(PHOTO_STORE, 'readonly');
        var req = tx.objectStore(PHOTO_STORE).getAll();
        req.onsuccess = function () {
          db.close();
          var list = (req.result || []).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
          resolve(list);
        };
        req.onerror = function () { db.close(); reject(req.error); };
      });
    });
  }

  function photoDelete(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(PHOTO_STORE, 'readwrite');
        tx.objectStore(PHOTO_STORE).delete(id);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  /* ---------- Челленджи месяца ---------- */
  function monthKey(d) {
    var x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
  }

  function challenges() {
    var S = state();
    var mk = monthKey();
    var monthWorkouts = (S.workouts || []).filter(function (w) { return String(w.date || '').slice(0, 7) === mk; });
    var monthVolume = 0;
    monthWorkouts.forEach(function (w) {
      (w.exercises || []).forEach(function (ex) {
        (ex.sets || []).forEach(function (st) {
          monthVolume += (Number(st.weight) || 0) * (Number(st.reps) || 0);
        });
      });
    });
    /* серия дней нормы воды */
    var waterGoal = (typeof GM.waterGoal === 'function' ? GM.waterGoal() : 2500);
    var streak = 0;
    var d = new Date();
    for (var i = 0; i < 60; i++) {
      var k = iso(d);
      var v = (S.water || {})[k] || 0;
      if (v >= waterGoal) { streak += 1; d.setDate(d.getDate() - 1); }
      else if (i === 0) { d.setDate(d.getDate() - 1); }
      else break;
    }
    var checkinDays = Object.keys(S.checkins || {}).filter(function (k) { return k.slice(0, 7) === mk; }).length;

    return [
      { id: 'w12', name: '12 тренировок за месяц', desc: 'Стабильность важнее рекордов. Двенадцать занятий в этом месяце.', value: monthWorkouts.length, goal: 12, unit: 'трен.' },
      { id: 'vol100k', name: '100 000 кг тоннажа', desc: 'Суммарный объём всех подходов за месяц.', value: Math.round(monthVolume), goal: 100000, unit: 'кг' },
      { id: 'water14', name: '14 дней нормы воды', desc: 'Пить свою норму каждый день без пропусков.', value: streak, goal: 14, unit: 'дн.' },
      { id: 'checkin20', name: '20 чек-инов', desc: 'Ежедневный чек-ин сна, энергии и восстановления.', value: checkinDays, goal: 20, unit: 'дн.' }
    ];
  }

  /* ---------- Экспорт ---------- */
  GM.analytics = {
    allSets: allSets,
    trackedExercises: trackedExercises,
    exerciseHistory: exerciseHistory,
    personalRecords: personalRecords,
    checkPR: checkPR,
    weeklyVolume: weeklyVolume,
    muscleSets: muscleSets,
    weightSeries: weightSeries,
    lineChart: lineChart,
    barChart: barChart,
    challenges: challenges,
    monthKey: monthKey,
    photoAdd: photoAdd,
    photoAll: photoAll,
    photoDelete: photoDelete,
    fmt: fmt,
    fmt1: fmt1,
    esc: esc,
    iso: iso,
    daysAgo: daysAgo,
    shortDate: shortDate
  };
})(typeof window !== 'undefined' ? window : this);
