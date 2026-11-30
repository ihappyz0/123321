/* GymMind — Service Worker
   Офлайн-режим: precache всего приложения при установке,
   мгновенная отдача из кэша, фоновая догрузка обновлений. */

const VERSION = 'gymmind-v56';
const CACHE = VERSION;

/* Ядро приложения — обязательный precache.
   Если хотя бы один файл не скачается, установка не провалится:
   используем allSettled-семантику через Promise.allSettled. */
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './style.css',
  './mobile-ui.css',
  './recovery-map.css',
  './design-system.css',
  './theme.js',
  './rest-timer.js',
  './bottom-nav.js',
  './github-view.js',
  './collections.js',
  './diet-mode-sync.js',
  './diet-modes.js',
  './video-library.js',
  './gym-programs.js',
  './gym-exercises-db.js',
  './gym-workout.js',
  './gym-timers.js',
  './gym-analytics.js',
  './gym-settings.js',
  './gym-ui.js',
  './gym-active-session.js',
  './workout-redesign.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  /* Публичные правовые страницы: должны открываться офлайн,
     иначе ссылка на политику внутри приложения «мертва» без сети. */
  './privacy.html',
  './delete-account.html'
];

/* Установка: кладём в кэш всё ядро. */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' })))
      ))
      .then(() => self.skipWaiting())
  );
});

/* Активация: удаляем все старые версии кэша. */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* Стратегии:
   - навигация  → network-first с фолбэком на кэш (офлайн открывается приложение)
   - ассеты     → cache-first + фоновая ревалидация (stale-while-revalidate)
   - прочее     → сеть, при ошибке — кэш */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match('./index.html')
          .then((c) => c || caches.match('./'))
          .then((c) => c || new Response(
            '<!doctype html><meta charset="utf-8"><title>GymMind</title>' +
            '<body style="font-family:system-ui;background:#0b0d10;color:#e6e8eb;padding:40px;text-align:center">' +
            '<h1>Нет подключения</h1><p>Откройте приложение при наличии сети — далее оно работает офлайн.</p>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

/* Позволяем странице попросить немедленную активацию новой версии. */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
