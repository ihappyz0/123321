/* ==========================================================================
   GymMind · gym-settings.js
   Профиль атлета, темы оформления, модульность вкладок, абонемент в зал,
   экспорт/импорт JSON и CSV (включая Strong / Hevy / FitNotes),
   конфиденциальность и безопасный сброс данных.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  function state() { return (typeof GM.state === 'function' ? GM.state() : {}) || {}; }
  function save() { if (typeof GM.save === 'function') GM.save(); }
  function toast(msg) { if (typeof GM.toast === 'function') GM.toast(msg); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function iso(d) {
    var x = d ? new Date(d) : new Date();
    return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  /* ---------- Темы ---------- */
  var THEMES = [
    { id: 'system', name: 'Системная', desc: 'Как в настройках телефона' },
    { id: 'light', name: 'Светлая', desc: 'Бирюзово-белая, дневная' },
    { id: 'dark', name: 'Тёмная', desc: 'Глубокий графит, для вечера' },
    { id: 'oled', name: 'OLED Black', desc: 'Чистый чёрный, экономит батарею' }
  ];

  function applyTheme(id) {
    var theme = id || 'system';
    /* Делегируем единой системе тем (theme.js): она умеет 'system'
       (по prefers-color-scheme), синхронизирует meta/color-scheme и
       сохраняет выбор в localStorage('gm.theme') — без вспышки при старте. */
    if (window.GMTheme && typeof GMTheme.set === 'function') {
      GMTheme.set(theme);
    } else if (window.GMTheme && typeof GMTheme.apply === 'function') {
      GMTheme.apply(theme);
    } else {
      if (document.documentElement) document.documentElement.setAttribute('data-theme', theme);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme === 'light' ? '#f0f9ff' : theme === 'oled' ? '#000000' : '#0b0d10');
    }
    var S = state();
    if (S.settings) { S.settings.theme = theme; save(); }
  }

  /* ---------- Модули (тумблеры) ---------- */
  var MODULES = [
    { key: 'food', label: 'Питание и вода', desc: 'Дневник КБЖУ, вода, добавки' },
    { key: 'supps', label: 'Добавки', desc: 'Блок добавок с дозировками' },
    { key: 'video', label: 'Видео-уроки', desc: 'Библиотека техники упражнений' },
    { key: 'ach', label: 'Достижения', desc: 'Значки и челленджи' },
    { key: 'checkin', label: 'Ежедневный чек-ин', desc: 'Сон, энергия, восстановление' }
  ];

  function applyModules() {
    var S = state();
    var hidden = (S.settings && S.settings.hiddenModules) || {};
    var root = document.documentElement;
    MODULES.forEach(function (m) {
      if (hidden[m.key]) root.setAttribute('data-hide-' + m.key, '1');
      else root.removeAttribute('data-hide-' + m.key);
    });
  }

  function toggleModule(key) {
    var S = state();
    S.settings = S.settings || {};
    S.settings.hiddenModules = S.settings.hiddenModules || {};
    S.settings.hiddenModules[key] = !S.settings.hiddenModules[key];
    save();
    applyModules();
    return !S.settings.hiddenModules[key];
  }

  /* ---------- Абонемент ---------- */
  function savePass(data) {
    var S = state();
    S.settings = S.settings || {};
    S.settings.gymPass = data || null;
    save();
  }

  function openPassFullscreen() {
    var S = state();
    var pass = S.settings && S.settings.gymPass;
    var box = document.getElementById('gmPassFull');
    if (!box) return;
    if (!pass || (!pass.code && !pass.image)) {
      toast('Сначала добавьте номер или фото карты в Настройках');
      return;
    }
    box.innerHTML = '<div class="pf-code">' + (pass.code ? esc(pass.code) : '') + '</div>' +
      (pass.image ? '<img src="' + esc(pass.image) + '" alt="Клубная карта">' : '') +
      (pass.club ? '<div style="font-size:14px;font-weight:700">' + esc(pass.club) + '</div>' : '') +
      '<button class="pf-close" onclick="GM.settings.closePass()">Закрыть</button>';
    box.classList.add('show');
    /* максимальная яркость через CSS-фильтр не даёт реального буста, но белый фон помогает сканеру */
    box.style.background = '#ffffff';
  }

  function closePass() {
    var box = document.getElementById('gmPassFull');
    if (box) { box.classList.remove('show'); box.innerHTML = ''; }
  }

  /* ---------- Экспорт / импорт ---------- */
  function download(filename, content, mime) {
    try {
      var blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
      return true;
    } catch (e) { return false; }
  }

  function exportJSON() {
    var S = state();
    var payload = {
      app: 'GymMind',
      version: 3,
      exportedAt: new Date().toISOString(),
      data: S
    };
    var ok = download('gymmind-backup-' + iso() + '.json', JSON.stringify(payload, null, 2));
    toast(ok ? 'Бэкап сохранён в загрузки' : 'Не удалось сохранить файл');
  }

  function exportCSV() {
    var S = state();
    var rows = [['Дата', 'Тренировка', 'Упражнение', 'Подход', 'Вес, кг', 'Повторы', 'Тип', 'Объём, кг']];
    (S.workouts || []).forEach(function (w) {
      (w.exercises || []).forEach(function (ex) {
        (ex.sets || []).forEach(function (st, i) {
          var wt = Number(st.weight) || 0, rp = Number(st.reps) || 0;
          rows.push([
            w.date || '',
            w.title || w.name || 'Тренировка',
            ex.name || ex.exId || '',
            i + 1,
            wt || '',
            rp || '',
            st.type || 'work',
            wt && rp ? wt * rp : ''
          ]);
        });
      });
    });
    var csv = rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c == null ? '' : c);
        return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(';');
    }).join('\r\n');
    var ok = download('gymmind-workouts-' + iso() + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
    toast(ok ? 'CSV сохранён — открывается в Excel' : 'Не удалось сохранить CSV');
  }

  /* Разбор CSV с автоопределением разделителя и кавычек */
  function parseCSV(text) {
    text = String(text || '').replace(/^\ufeff/, '');
    var firstLine = text.split(/\r?\n/)[0] || '';
    var delim = ',';
    if ((firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length) delim = ';';
    else if ((firstLine.match(/\t/g) || []).length > 0) delim = '\t';
    var rows = [], row = [], cur = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cur += '"'; i++; }
          else inQ = false;
        } else cur += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch === '\r') { /* skip */ }
      else cur += ch;
    }
    if (cur.length || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function normalizeDate(raw) {
    var s = String(raw || '').trim();
    if (!s) return iso();
    /* ISO */
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    /* DD.MM.YYYY или DD/MM/YYYY */
    m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
    if (m) {
      var y = m[3].length === 2 ? '20' + m[3] : m[3];
      return y + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
    }
    /* MM/DD/YYYY (Strong/Hevy US) */
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + '-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0');
    var d = new Date(s);
    return isNaN(d.getTime()) ? iso() : iso(d);
  }

  function num(raw) {
    var s = String(raw == null ? '' : raw).replace(',', '.').replace(/[^\d.\-]/g, '');
    var v = parseFloat(s);
    return isNaN(v) ? 0 : v;
  }

  /**
   * Импорт CSV из Strong / Hevy / FitNotes.
   * Ищет колонки по заголовкам (рус/англ), собирает тренировки по дате.
   */
  function importCSV(text) {
    var rows = parseCSV(text);
    if (rows.length < 2) return { ok: false, message: 'Файл пуст или не распознан.' };
    var header = rows[0].map(function (h) { return String(h).toLowerCase().trim(); });
    function find(names) {
      for (var i = 0; i < header.length; i++) {
        for (var j = 0; j < names.length; j++) {
          if (header[i].indexOf(names[j]) >= 0) return i;
        }
      }
      return -1;
    }
    var iDate = find(['date', 'дата', 'start_time', 'start time']);
    var iEx = find(['exercise', 'упражнение', 'exercise_title', 'name']);
    var iWeight = find(['weight', 'вес', 'kg']);
    var iReps = find(['reps', 'повтор', 'repetitions']);
    var iSet = find(['set', 'подход', 'set_index', 'set order']);
    var iNotes = find(['notes', 'заметк', 'comment']);

    if (iDate < 0 || iEx < 0) {
      return { ok: false, message: 'Не найдены колонки «Дата» и «Упражнение». Поддерживаются форматы Strong, Hevy и FitNotes.' };
    }

    var S = state();
    S.workouts = S.workouts || [];
    var byDate = {};
    var imported = 0;

    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      var date = normalizeDate(row[iDate]);
      var exName = String(row[iEx] || '').trim();
      if (!exName) continue;
      var weight = iWeight >= 0 ? num(row[iWeight]) : 0;
      var reps = iReps >= 0 ? num(row[iReps]) : 0;
      if (!weight && !reps) continue;

      if (!byDate[date]) byDate[date] = { id: 'w_' + date + '_' + Math.random().toString(36).slice(2, 6), date: date, title: 'Импорт', exercises: [], imported: true };
      var w = byDate[date];
      var ex = null;
      for (var k = 0; k < w.exercises.length; k++) if (w.exercises[k].name === exName) { ex = w.exercises[k]; break; }
      if (!ex) {
        ex = { name: exName, exId: '', sets: [] };
        /* пытаемся сопоставить с каталогом */
        if (GM.programs) {
          var found = GM.programs.EXERCISES.filter(function (e) {
            return e.name.toLowerCase() === exName.toLowerCase();
          })[0];
          if (found) { ex.exId = found.id; ex.name = found.name; }
        }
        w.exercises.push(ex);
      }
      ex.sets.push({ weight: weight, reps: reps, type: 'work', note: iNotes >= 0 ? String(row[iNotes] || '') : '' });
      imported += 1;
    }

    var dates = Object.keys(byDate);
    if (!dates.length) return { ok: false, message: 'Не удалось найти ни одного подхода с весом или повторами.' };

    /* не дублируем уже существующие даты */
    var existing = {};
    S.workouts.forEach(function (w) { existing[w.date] = true; });
    var added = 0;
    dates.forEach(function (d) {
      if (existing[d]) {
        /* дописываем упражнения в существующую тренировку того же дня */
        var target = S.workouts.filter(function (w) { return w.date === d; })[0];
        byDate[d].exercises.forEach(function (ex) { target.exercises.push(ex); });
      } else {
        S.workouts.push(byDate[d]);
        added += 1;
      }
    });
    save();
    return { ok: true, message: 'Импортировано подходов: ' + imported + ', новых тренировок: ' + added + '.', added: added, imported: imported };
  }

  function importJSON(text) {
    var parsed;
    try { parsed = JSON.parse(text); } catch (e) { return { ok: false, message: 'Файл повреждён: это не корректный JSON.' }; }
    var data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || typeof data !== 'object') return { ok: false, message: 'В файле нет данных GymMind.' };
    if (!data.workouts && !data.water && !data.profile) {
      return { ok: false, message: 'Структура файла не похожа на бэкап GymMind.' };
    }
    if (typeof GM.replaceState === 'function') GM.replaceState(data);
    else {
      var S = state();
      Object.keys(data).forEach(function (k) { S[k] = data[k]; });
      save();
    }
    return { ok: true, message: 'Данные восстановлены из бэкапа.' };
  }

  /* ---------- Сброс ---------- */
  function resetAll() {
    try {
      ['gymmind_v3', 'gm_diet_mode', 'gm_diet_v2', 'gm_view'].forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
    try {
      if (global.indexedDB) {
        var req = indexedDB.deleteDatabase('gymmind-video');
        req.onsuccess = function () { location.reload(); };
        req.onerror = function () { location.reload(); };
        setTimeout(function () { location.reload(); }, 900);
        return;
      }
    } catch (e) {}
    location.reload();
  }

  /* ---------- Экспорт ---------- */
  GM.settings = {
    THEMES: THEMES,
    MODULES: MODULES,
    applyTheme: applyTheme,
    applyModules: applyModules,
    toggleModule: toggleModule,
    savePass: savePass,
    openPass: openPassFullscreen,
    closePass: closePass,
    exportJSON: exportJSON,
    exportCSV: exportCSV,
    importCSV: importCSV,
    importJSON: importJSON,
    parseCSV: parseCSV,
    resetAll: resetAll,
    download: download
  };
})(typeof window !== 'undefined' ? window : this);
