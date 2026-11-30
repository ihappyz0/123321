<p align="center">
  <img src="docs/banner.svg" alt="123321" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="HTML5" /> <img src="https://img.shields.io/badge/CSS3-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="CSS3" /> <img src="https://img.shields.io/badge/JavaScript-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="JavaScript" /> <img src="https://img.shields.io/badge/React-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="React" /> <img src="https://img.shields.io/badge/Python-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="Python" />
  <a href="https://ihappyz0.github.io/123321/"><img src="https://img.shields.io/badge/Открыть_сайт-10b981?style=for-the-badge" alt="Открыть сайт"/></a>
  <a href="https://github.com/ihappyz0/123321/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/Скачать_ZIP-38bdf8?style=for-the-badge" alt="Скачать ZIP"/></a>
</p>

# 123321

## О проекте

**GymMind** — это приложение для фитнеса, объединяющее тренировки в зале, программы, таймеры, аналитику прогресса и режимы питания в одном интерфейсе. Работает в браузере как PWA, а также собирается в нативные приложения для iOS и Android через Capacitor.

## Возможности

- 🏋️ Готовые программы тренировок и настройка под себя
- ⏱️ Таймеры подходов и отдыха
- 📊 Аналитика прогресса и статистика тренировок
- 🥗 Режимы питания с синхронизацией (diet-mode-sync)
- 🗺️ Карта восстановления (recovery-map)
- 📱 Установка как PWA и нативные сборки iOS/Android
- 🔌 Офлайн-режим через service worker
- 🎨 Адаптивный мобильный интерфейс

## Как установить и пользоваться

1. **Клонируйте репозиторий** и установите зависимости:
   ```bash
   npm install
   ```
2. **Запустите веб-версию** — откройте `index.html` в браузере или используйте локальный сервер.
3. **Установите как PWA**:
   - Android/Chrome: меню ⋮ → «Установить приложение»
   - iOS/Safari: «Поделиться» → «На экран Домой»
4. **Соберите мобильное приложение** (см. `MOBILE.md`):
   ```bash
   npm run web
   npm run add:android   # или add:ios
   npm run sync
   npm run android       # или npm run ios
   ```
5. **Пользуйтесь**: создайте программу тренировок, запустите таймер, отслеживайте прогресс и настройте режим питания.

<p align="center">
  <img src="docs/features.svg" alt="Ключевые возможности" width="100%" />
</p>

## 📦 Быстрое скачивание

- **Прямой архив:** [Скачать последнюю версию (.zip)](https://github.com/ihappyz0/123321/archive/refs/heads/main.zip)
- **Git:** `git clone https://github.com/ihappyz0/123321.git`

## 📁 Структура проекта

- `.app-review-readiness.json`
- `.gitignore`
- `1]`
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
- `tmp_audit.py`
- `tmp_audit_a.py`
- `tmp_audit_b.py`
- `tmp_audit_deep.py`
- `tmp_check.py`
- `tmp_check2.py`
- `tmp_check3.py`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
