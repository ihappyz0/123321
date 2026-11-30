/* ==========================================================================
   GymMind · github-view.js
   Раздел «О проекте» — карточки репозитория, релизов и обратной связи.

   • Данные статичные (проект локальный, без бэкенда) — но экран честно
     проходит все состояния: загрузка (скелетон) → успех / пусто / ошибка.
   • Ссылки открываются через window.open(..., 'noopener') с fallback на
     location.href, если всплывающее окно заблокировано.
   • Никаких сетевых запросов к сторонним API: приватность и офлайн.
   ========================================================================== */
(function (global) {
  'use strict';

  var GM = global.GM = global.GM || {};

  /* Версия вынесена в отдельную константу: внутри литерала REPO обращение
     к REPO.version невозможно — переменная ещё не инициализирована
     (var хойстится как undefined → TypeError при чтении .version). */
  var VERSION = '1.0.0';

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
        url: 'https://github.com/'
      },
      {
        id: 'issues',
        icon: '🐞',
        title: 'Сообщить о проблеме',
        desc: 'Нашли баг или есть идея — напишите нам',
        status: 'Обратная связь',
        url: 'https://github.com/issues'
      },
      {
        id: 'releases',
        icon: '🚀',
        title: 'Версии и обновления',
        desc: 'Что нового в последних сборках',
        status: 'v' + VERSION,
        url: 'https://github.com/releases'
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

  function openLink(url) {
    try {
      var w = global.open(url, '_blank', 'noopener,noreferrer');
      if (!w) global.location.href = url;
    } catch (e) {
      global.location.href = url;
    }
  }

  /* ---------- Состояния ---------- */
  function skeleton() {
    var rows = '';
    for (var i = 0; i < 3; i++) {
      rows += '<div class="gh-card gh-skel" aria-hidden="true">' +
        '<div class="gh-skel-ico"></div>' +
        '<div class="gh-skel-lines"><span></span><span></span></div>' +
        '</div>';
    }
    return '<div class="gh-grid">' + rows + '</div>';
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
    return '<div class="gh-empty gh-error">' +
      '<div class="gh-empty-ico" aria-hidden="true">⚠️</div>' +
      '<b>Не удалось загрузить</b>' +
      '<p>' + esc(msg || 'Проверьте подключение и попробуйте снова.') + '</p>' +
      '<button type="button" class="btn" data-gh-retry>Повторить</button>' +
      '</div>';
  }

  function cards() {
    return '<div class="gh-grid">' + REPO.links.map(function (l) {
      return '<button type="button" class="gh-card" data-gh-link="' + esc(l.url) + '">' +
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

  GM.github = { init: init, reload: load, data: REPO };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
