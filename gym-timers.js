/* ==========================================================================
   GymMind · gym-timers.js
   Таймер отдыха (плавающая панель) + полноэкранные режимы:
   Отдых, Круговая, AMRAP, EMOM, Tabata 20/10, Интервалы бег/ходьба.
   Звук — Web Audio API (без внешних файлов), вибрация — navigator.vibrate.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  /* ---------- Звук ---------- */
  var audioCtx = null;
  function ctx() {
    if (!audioCtx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) {} }
    return audioCtx;
  }

  function beep(freq, dur, vol, type) {
    var c = ctx();
    if (!c) return;
    try {
      var osc = c.createOscillator();
      var gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq || 880;
      gain.gain.setValueAtTime(0, c.currentTime);
      gain.gain.linearRampToValueAtTime(vol == null ? 0.22 : vol, c.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (dur || 0.16));
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + (dur || 0.16) + 0.02);
    } catch (e) {}
  }

  function vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function soundRestEnd() { beep(880, 0.14, 0.24); setTimeout(function () { beep(1180, 0.2, 0.24); }, 170); vibrate([120, 70, 120]); }
  function soundTick() { beep(660, 0.07, 0.12, 'triangle'); }
  function soundCountdown() { beep(520, 0.1, 0.18, 'square'); }
  function soundGo() { beep(1040, 0.22, 0.26); vibrate([80, 40, 80]); }
  function soundWork() { beep(760, 0.12, 0.2, 'triangle'); }
  function soundFinish() {
    [880, 1040, 1320].forEach(function (f, i) { setTimeout(function () { beep(f, 0.22, 0.26); }, i * 180); });
    vibrate([200, 90, 200, 90, 320]);
  }

  function speak(text) {
    try {
      if (!global.speechSynthesis) return;
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'ru-RU';
      u.rate = 1.05;
      u.volume = 0.9;
      global.speechSynthesis.cancel();
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- Таймер отдыха ---------- */
  var rest = {
    total: 90,
    left: 0,
    timer: null,
    running: false,
    label: '',
    onDone: null
  };

  function restEls() {
    return {
      bar: document.getElementById('gmRestBar'),
      time: document.getElementById('gmRestTime'),
      label: document.getElementById('gmRestLabel')
    };
  }

  function paintRest() {
    var e = restEls();
    if (!e.bar) return;
    if (e.time) e.time.textContent = mmss(rest.left);
    if (e.label) e.label.textContent = rest.label || 'Отдых';
    var visible = !!(rest.running || rest.left > 0);
    e.bar.classList.toggle('show', visible);
    /* резерв места под пилюлю, чтобы она не закрывала последнюю карточку */
    var shell = document.getElementById('appShell');
    if (shell) shell.classList.toggle('gm-rest-open', visible);
  }

  function mmss(sec) {
    var s = Math.max(0, Math.round(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function startRest(seconds, label, onDone) {
    stopRest(true);
    rest.total = Math.max(5, Math.round(seconds || 90));
    rest.left = rest.total;
    rest.label = label || 'Отдых';
    rest.onDone = onDone || null;
    rest.running = true;
    paintRest();
    soundTick();
    rest.timer = setInterval(function () {
      rest.left -= 1;
      if (rest.left === 3 || rest.left === 2 || rest.left === 1) soundCountdown();
      if (rest.left <= 0) {
        stopRest(true);
        soundRestEnd();
        if (typeof rest.onDone === 'function') { try { rest.onDone(); } catch (e) {} }
        return;
      }
      paintRest();
    }, 1000);
  }

  function stopRest(silent) {
    if (rest.timer) { clearInterval(rest.timer); rest.timer = null; }
    rest.running = false;
    rest.left = 0;
    var e = restEls();
    if (e.bar) e.bar.classList.remove('show');
    var shell = document.getElementById('appShell');
    if (shell) shell.classList.remove('gm-rest-open');
    if (!silent) paintRest();
  }

  function adjustRest(delta) {
    if (!rest.running) return;
    rest.left = Math.max(1, rest.left + delta);
    rest.total = Math.max(rest.total, rest.left);
    paintRest();
    soundTick();
  }

  /* ---------- Полноэкранный таймер ---------- */
  var full = {
    mode: 'rest',
    running: false,
    paused: false,
    timer: null,
    /* общие */
    total: 0,
    left: 0,
    round: 0,
    rounds: 0,
    phase: 'work',       /* work | rest | prepare */
    workSec: 20,
    restSec: 10,
    prepareSec: 3,
    label: '',
    onFinish: null
  };

  var MODES = {
    rest:    { name: 'Отдых',        desc: 'Простой обратный отсчёт' },
    circuit: { name: 'Круговая',     desc: 'Работа / отдых по кругам' },
    amrap:   { name: 'AMRAP',        desc: 'Максимум кругов за время' },
    emom:    { name: 'EMOM',         desc: 'Каждую минуту новый раунд' },
    tabata:  { name: 'Tabata 20/10', desc: '8 раундов: 20с работа / 10с отдых' },
    run:     { name: 'Бег / Ходьба', desc: 'Интервалы бег-ходьба' }
  };

  function fullEls() {
    return {
      root: document.getElementById('gmFullTimer'),
      mode: document.getElementById('gmFtMode'),
      clock: document.getElementById('gmFtClock'),
      sub: document.getElementById('gmFtSub'),
      prog: document.getElementById('gmFtProgress'),
      startBtn: document.getElementById('gmFtStart')
    };
  }

  function paintFull() {
    var e = fullEls();
    if (!e.root) return;
    if (e.mode) e.mode.textContent = (MODES[full.mode] || MODES.rest).name + (full.rounds ? ' · раунд ' + Math.max(1, full.round) + '/' + full.rounds : '');
    if (e.clock) {
      e.clock.textContent = mmss(full.left);
      e.clock.classList.toggle('warn', full.left <= 5 && full.left > 0 && full.running);
      e.clock.classList.toggle('done', full.left <= 0);
    }
    if (e.sub) {
      var sub = full.label || '';
      if (full.mode === 'tabata' || full.mode === 'circuit' || full.mode === 'run') {
        sub = (full.phase === 'work' ? 'РАБОТА' : full.phase === 'rest' ? 'ОТДЫХ' : 'ПРИГОТОВЬСЯ') + (sub ? ' · ' + sub : '');
      }
      e.sub.textContent = sub;
    }
    if (e.prog) {
      var pct = full.total > 0 ? Math.max(0, Math.min(100, (1 - full.left / full.total) * 100)) : 0;
      e.prog.style.width = pct + '%';
    }
    if (e.startBtn) e.startBtn.textContent = full.running ? (full.paused ? '▶ Продолжить' : '⏸ Пауза') : '▶ Старт';
  }

  function openFull(mode, opts) {
    opts = opts || {};
    full.mode = mode || 'rest';
    full.rounds = opts.rounds || 0;
    full.round = 0;
    full.workSec = opts.workSec || (full.mode === 'tabata' ? 20 : 40);
    full.restSec = opts.restSec || (full.mode === 'tabata' ? 10 : 20);
    full.prepareSec = opts.prepareSec == null ? 3 : opts.prepareSec;
    full.label = opts.label || '';
    full.onFinish = opts.onFinish || null;
    full.total = opts.total || (full.mode === 'rest' ? 90 : 0);
    full.left = full.total;
    full.phase = 'work';
    full.running = false;
    full.paused = false;
    if (full.timer) { clearInterval(full.timer); full.timer = null; }
    var e = fullEls();
    if (e.root) e.root.classList.add('show');
    paintFull();
    /* сразу запускаем отсчёт 3-2-1 */
    if (full.mode !== 'rest') countdownThenRun();
    else startFull();
  }

  function closeFull() {
    if (full.timer) { clearInterval(full.timer); full.timer = null; }
    full.running = false;
    full.paused = false;
    var e = fullEls();
    if (e.root) e.root.classList.remove('show');
  }

  function countdownThenRun() {
    var n = full.prepareSec;
    if (!n) { startFull(); return; }
    full.left = n;
    full.total = n;
    full.phase = 'prepare';
    paintFull();
    full.running = true;
    full.paused = false;
    full.timer = setInterval(function () {
      full.left -= 1;
      if (full.left > 0) { soundCountdown(); paintFull(); return; }
      clearInterval(full.timer);
      full.timer = null;
      soundGo();
      startFull();
    }, 1000);
  }

  function startFull() {
    if (full.timer) { clearInterval(full.timer); full.timer = null; }
    full.running = true;
    full.paused = false;

    if (full.mode === 'rest') {
      if (!full.left) full.left = full.total || 90;
      full.total = Math.max(full.total, full.left);
      paintFull();
      full.timer = setInterval(function () {
        full.left -= 1;
        if (full.left <= 3 && full.left > 0) soundCountdown();
        if (full.left <= 0) { finishFull(); return; }
        paintFull();
      }, 1000);
      return;
    }

    if (full.mode === 'amrap') {
      if (!full.total) full.total = 600;
      if (!full.left) full.left = full.total;
      full.round = 1;
      paintFull();
      full.timer = setInterval(function () {
        full.left -= 1;
        if (full.left <= 3 && full.left > 0) soundCountdown();
        if (full.left <= 0) { finishFull(); return; }
        paintFull();
      }, 1000);
      return;
    }

    if (full.mode === 'emom') {
      if (!full.rounds) full.rounds = 10;
      full.round = 1;
      full.phase = 'work';
      full.total = 60;
      full.left = 60;
      paintFull();
      soundWork();
      full.timer = setInterval(function () {
        full.left -= 1;
        if (full.left <= 3 && full.left > 0) soundCountdown();
        if (full.left <= 0) {
          full.round += 1;
          if (full.round > full.rounds) { finishFull(); return; }
          full.left = 60;
          soundWork();
          vibrate([90]);
        }
        paintFull();
      }, 1000);
      return;
    }

    /* circuit / tabata / run — фазы работа/отдых */
    if (!full.rounds) full.rounds = full.mode === 'tabata' ? 8 : 5;
    full.round = 1;
    full.phase = 'work';
    full.total = full.workSec;
    full.left = full.workSec;
    paintFull();
    soundWork();
    full.timer = setInterval(function () {
      full.left -= 1;
      if (full.left <= 3 && full.left > 0) soundCountdown();
      if (full.left <= 0) {
        if (full.phase === 'work') {
          full.phase = 'rest';
          full.total = full.restSec;
          full.left = full.restSec;
          soundRestEnd();
        } else {
          full.round += 1;
          if (full.round > full.rounds) { finishFull(); return; }
          full.phase = 'work';
          full.total = full.workSec;
          full.left = full.workSec;
          soundWork();
        }
      }
      paintFull();
    }, 1000);
  }

  function toggleFull() {
    if (!full.running) { startFull(); return; }
    if (full.paused) {
      full.paused = false;
      startFull();
      return;
    }
    full.paused = true;
    if (full.timer) { clearInterval(full.timer); full.timer = null; }
    paintFull();
  }

  function finishFull() {
    if (full.timer) { clearInterval(full.timer); full.timer = null; }
    full.running = false;
    full.left = 0;
    paintFull();
    soundFinish();
    if (typeof full.onFinish === 'function') { try { full.onFinish(); } catch (e) {} }
  }

  /* ---------- Экспорт ---------- */
  GM.timers = {
    MODES: MODES,
    beep: beep,
    vibrate: vibrate,
    speak: speak,
    soundTick: soundTick,
    soundGo: soundGo,
    soundRestEnd: soundRestEnd,
    soundFinish: soundFinish,
    mmss: mmss,
    /* отдых */
    startRest: startRest,
    stopRest: stopRest,
    adjustRest: adjustRest,
    restState: rest,
    /* полноэкранный */
    openFull: openFull,
    closeFull: closeFull,
    toggleFull: toggleFull,
    fullState: full,
    paintFull: paintFull
  };
})(typeof window !== 'undefined' ? window : this);
