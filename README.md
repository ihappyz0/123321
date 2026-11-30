<p align="center"><img src="docs/banner.svg" alt="123321" width="100%" /></p>

# 123321

Современное приложение 123321

**Технологии:** `HTML5` · `CSS3` · `JavaScript` · `React` · `Python`

---

## Скачать проект

- **Прямое скачивание ZIP:** [Скачать последнюю версию (.zip)](https://github.com/ihappyz0/123321/archive/refs/heads/main.zip)
- **Клонирование через Git:**
  ```bash
  git clone https://github.com/ihappyz0/123321.git
  cd 123321
  ```

## Как запустить

### Веб-версия (PWA)

1. Откройте файл `index.html` в любом современном браузере — приложение работает без сборки и без сервера.
2. Для установки как PWA раздайте папку по HTTPS (например, `npx serve .`) и выберите «Добавить на экран Домой».

### Нативная сборка (Capacitor)

```bash
npm install        # зависимости Capacitor и esbuild
npm run sync       # сборка www/ + синхронизация с нативными проектами
npm run android    # открыть Android Studio
npm run ios        # открыть Xcode
```

Подробности по мобильной упаковке — в `MOBILE.md`.

## Структура проекта

- `.app-review-readiness.json`
- `.gitignore`
- `LICENSE`
- `MOBILE.md`
- `README.md`
- `REVIEW_NOTES.md`
- `capacitor.config.json`
- `collections.js`
- `diet-mode-sync.js`
- `diet-modes.js`
- `gym-analytics.js`
- `gym-programs.js`
- `gym-settings.js`
- `gym-timers.js`
- `gym-ui.js`
- `index.html`
- `manifest.webmanifest`
- `mobile-ui.css`
- `package.json`
- `recovery-map.css`
- `style.css`
- `sw.js`
- `video-library.js`
- `scripts/build-web.mjs`
- `src/recovery-map.jsx`
- `icons/` — иконки PWA (192, 512, maskable, svg)
- `resources/` — исходники иконки и сплэша для Capacitor
- `docs/` — SVG-иллюстрации для README

## Лицензия

Проект распространяется под лицензией MIT — подробнее в файле `LICENSE`.

<p align="center"><img src="docs/features.svg" alt="Возможности" width="100%" /></p>
