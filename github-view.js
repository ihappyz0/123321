/* ==========================================================================
   GymMind · github-view.js
   Раздел «О проекте»: репозиторий, обратная связь, версии, приватность.

   • Данные статичные (проект локальный, без бэкенда) — но экран честно
     проходит все состояния: загрузка (скелетон) → успех / пусто / ошибка.
   • Ссылки открываются через @capacitor/browser, если он доступен
     (нативная шторка Safari/Chrome Custom Tabs), иначе window.open(...,
     'noopener,noreferrer') с fallback на location.href.
   • Никаких сетевых запросов к сторонним API: приватность и офлайн.
   • Все цвета — из CSS-переменных (design-system.css), обе темы.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  /* Версия вынесена в отдельную константу: внутри литерала REPO обращение
     к REPO.version невозможно — переменная ещё не инициализирована. */
  var VERSION = '1.0.0';
  var REPO_URL = 'https://github.com/gymmind-app/gymmind';

  var REPO = {
    name: 'GymMind',
    tagline: 'Трекер тренировок, питания и восстановления. Работает офлайн, данные остаются на устройстве.',
    version: VERSION,
    links: [
      {
        id: 'repo',
        icon: '📦',
        title: 'Исходный код',
        desc: 'Репозиторий проекта и история изменений',
        status: 'Открытый код',
        url: REPO_URL
      },
      {
        id: 'issues',
        icon: '🐞',
        title: 'Сообщить о проблеме',
        desc: 'Нашли баг или есть идея — напишите нам',
        status: 'Обратная связь',
        url: REPO_URL + '/issues/new'
      },
      {
        id: 'releases',
        icon: '🚀',
        title: 'Версии и обновления',
        desc: 'Что нового в последних сборках',
        status: 'v' + VERSION,
        url: REPO_URL + '/releases'
      },
      {
        id: 'privacy',
        icon: '🔒',
        title: 'Конфиденциальность',
        desc: 'Какие данные хранятся и где — коротко и по делу',
        status: 'Политика',
        url: REPO_URL + '/blob/main/PRIVACY.md'
      }
    ]
  };

  var mount = null;
  var state = 'idle'; /* idle | loading | ready | error | empty */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Открытие внешней ссылки: Capacitor Browser → window.open → location.href.
     Только https — http в проде запрещён политикой магазинов. */
  function openLink(url) {
    var safe = String(url || '');
    if (!/^https:\/\//i.test(safe)) return;

    var cap = global.Capacitor;
    if (cap && cap.Plugins && cap.Plugins.Browser && typeof cap.Plugins.Browser.open === 'function') {
      try {
        cap.Plugins.Browser.open({ url: safe });
        return;
      } catch (e) { /* падаем в web-fallback */ }
    }

    try {
      var w = global.open(safe, '_blank', 'noopener,noreferrer');
      if (!w) global.location.href = safe;
    } catch (e2) {
      global.location.href = safe;
    }
  }

  /* ---------- Состояния ---------- */
  function skeleton() {
    var rows = '';
    for (var i = 0; i < 4; i++) {
      rows += '<div class="gh-card gh-skel" aria-hidden="true">' +
        '<div class="gh-skel-ico"></div>' +
        '<div class="gh-skel-lines"><span></span><span></span></div>' +
        '</div>';
    }
    return '<div class="gh-grid" role="status" aria-label="Загрузка раздела">' + rows + '</div>';
  }

  function emptyState() {
    return '<div class="gh-empty">' +
      '<div class="gh-empty-ico" aria-hidden="true">🗂</div>' +
      '<b>Пока нет материалов</b>' +
      '<p>Ссылки на репозиторий появятся здесь, как только проект будет опубликован.</p>' +
      '<button type="button" class="btn ghost" data-gh-retry>Обновить</button>' +
      '</div>';
  }

  function errorState(msg) {
    return '<div class="gh-empty gh-error" role="alert">' +
      '<div class="gh-empty-ico" aria-hidden="true">⚠️</div>' +
      '<b>Не удалось загрузить</b>' +
      '<p>' + esc(msg || 'Проверьте подключение и попробуйте снова.') + '</p>' +
      '<button type="button" class="btn" data-gh-retry>Повторить</button>' +
      '</div>';
  }

  function cards() {
    return '<div class="gh-grid">' + REPO.links.map(function (l) {
      return '<button type="button" class="gh-card" data-gh-link="' + esc(l.url) + '" ' +
        'aria-label="' + esc(l.title + '. ' + l.desc) + '">' +
        '<span class="gh-ico" aria-hidden="true">' + l.icon + '</span>' +
        '<span class="gh-body">' +
          '<b>' + esc(l.title) + '</b>' +
          '<small>' + esc(l.desc) + '</small>' +
        '</span>' +
        '<span class="gh-status">' + esc(l.status) + '</span>' +
        '</button>';
    }).join('') + '</div>';
  }

  function render() {
    if (!mount) return;
    var head =
      '<div class="gh-head">' +
        '<div class="gh-title-row">' +
          '<h3>' + esc(REPO.name) + '</h3>' +
          '<span class="gh-ver">v' + esc(REPO.version) + '</span>' +
        '</div>' +
        '<p class="gh-tagline">' + esc(REPO.tagline) + '</p>' +
      '</div>';

    var body;
    if (state === 'loading') body = skeleton();
    else if (state === 'error') body = errorState();
    else if (state === 'empty') body = emptyState();
    else body = cards();

    mount.innerHTML = head + body;
  }

  function load() {
    state = 'loading';
    render();
    /* Имитация асинхронной загрузки: данные локальные, но UX должен быть
       предсказуемым и одинаковым при любом источнике. */
    global.setTimeout(function () {
      try {
        state = REPO.links && REPO.links.length ? 'ready' : 'empty';
      } catch (e) {
        state = 'error';
      }
      render();
    }, 380);
  }

  function init() {
    mount = document.getElementById('githubMount');
    if (!mount) return;

    mount.addEventListener('click', function (e) {
      var retry = e.target.closest('[data-gh-retry]');
      if (retry) { load(); return; }
      var link = e.target.closest('[data-gh-link]');
      if (link) openLink(link.getAttribute('data-gh-link'));
    });

    load();
  }

  GM.github = { init: init, reload: load, data: REPO, openLink: openLink };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
