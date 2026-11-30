
(function () {
  /* Офлайн-индикатор: показываем плашку, когда сеть пропала. */
  function offlineBadge(on) {
    var b = document.getElementById('gmOfflineBadge');
    if (!b) {
      b = document.createElement('div');
      b.id = 'gmOfflineBadge';
      b.setAttribute('role', 'status');
      b.setAttribute('aria-live', 'polite');
      b.textContent = '📴 Офлайн-режим — данные сохраняются на устройстве';
      document.body.appendChild(b);
    }
    b.classList.toggle('on', !!on);
  }
  window.addEventListener('offline', function () { offlineBadge(true); });
  window.addEventListener('online', function () { offlineBadge(false); });
  if (!navigator.onLine) {
    window.addEventListener('DOMContentLoaded', function () { offlineBadge(true); });
  }

  /* Политика конфиденциальности: открытие/закрытие модалки. */
  window.gmOpenPrivacy = function () {
    var m = document.getElementById('gmPrivacyModal');
    if (!m) return;
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var c = document.getElementById('gmPrivacyClose');
    if (c) c.focus();
  };
  window.gmClosePrivacy = function () {
    var m = document.getElementById('gmPrivacyModal');
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-gm-privacy]')) { e.preventDefault(); window.gmOpenPrivacy(); return; }
    if (t.closest('#gmPrivacyClose')) { e.preventDefault(); window.gmClosePrivacy(); return; }
    var modal = document.getElementById('gmPrivacyModal');
    if (modal && modal.classList.contains('open') && t === modal) window.gmClosePrivacy();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') window.gmClosePrivacy();
  });

  if (!('serviceWorker' in navigator)) return;
  var scheme = location.protocol;
  var isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (scheme !== 'https:' && !isLocal) return;

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      /* Новая версия найдена — активируем сразу, чтобы офлайн-кэш был свежим. */
      reg.addEventListener('updatefound', function () {
        var sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', function () {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            sw.postMessage('SKIP_WAITING');
          }
        });
      });
    }).catch(function (error) {
      console.error('GymMind: не удалось зарегистрировать service worker', error);
    });
  });
})();
