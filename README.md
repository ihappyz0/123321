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

**GymMind** — это прогрессивное веб-приложение (PWA) для планирования тренировок, отслеживания прогресса и контроля питания. Один код работает в браузере, на Android и iOS благодаря упаковке через Capacitor. Приложение поддерживает офлайн-режим и устанавливается на домашний экран как нативное.

## Возможности

- 🏋️ Готовые программы тренировок и гибкая настройка под себя
- ⏱️ Таймеры отдыха и подходов прямо в интерфейсе
- 📊 Аналитика прогресса: объёмы, рекорды, динамика
- 🥗 Диет-режимы с синхронизацией целей питания
- 📱 Мобильные сборки для iOS и Android через Capacitor
- 🌐 Установка как PWA и полноценный офлайн-режим
- 🎨 Адаптивный мобильный интерфейс и тёмная тема

## Как установить и пользоваться

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   git clone <repo-url>
   cd 123321
   npm install
   ```
2. **Запустите веб-версию:** откройте `index.html` в браузере или выполните `npm run web` для подготовки файлов в `www/`.
3. **Установите как PWA:** в Chrome — меню ⋮ → «Установить приложение»; в Safari на iOS — «Поделиться» → «На экран Домой».
4. **Соберите мобильное приложение (по желанию):**
   ```bash
   npm run add:android   # или add:ios
   npm run sync
   npm run android       # или npm run ios
   ```
   Подробности — в файле [MOBILE.md](MOBILE.md).
5. **Начните тренироваться:** создайте программу, запустите таймер и отслеживайте прогресс в разделе аналитики.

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
- `tmp_css_check.py`
- `tmp_dm_grep.txt`
- `tmp_gen_icons.py`
- `tmp_js_syntax.py`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
