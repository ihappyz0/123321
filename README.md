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

**GymMind** — это единое веб-приложение для тренировок и питания, которое работает в браузере, на Android и на iOS. Весь интерфейс и логика собраны в `index.html`, а нативные оболочки создаются через **Capacitor**. Приложение поддерживает PWA-установку, офлайн-режим и автоматическую сборку APK через GitHub Actions.

## Возможности

- 🏋️ **Программы тренировок** — готовые планы и гибкая настройка под себя
- ⏱️ **Таймеры** — интервалы, отдых и подходы с точным контролем
- 📊 **Аналитика** — графики прогресса, объёмов и результатов
- 🍽️ **Режимы питания** — диет-режимы с синхронизацией рациона
- 🗺️ **Карта восстановления** — отслеживание восстановления мышц
- 📱 **Мобильные сборки** — Capacitor для iOS и Android, готовый CI для APK
- 🌐 **PWA** — установка на домашний экран и офлайн-режим
- 🎨 **Адаптивный UI** — отдельные стили для мобильных устройств

## Как установить и пользоваться

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   git clone <repo-url>
   cd 123321
   npm install
   ```

2. **Запустите в браузере:**
   ```bash
   npm run web
   ```
   Откройте `index.html` или локальный сервер — приложение готово к работе.

3. **Установите как PWA:**
   - Android / Chrome: меню ⋮ → «Установить приложение»
   - iOS / Safari: «Поделиться» → «На экран Домой»

4. **Соберите мобильное приложение:**
   ```bash
   npm run add:android   # или add:ios
   npm run sync
   npm run android       # или npm run ios
   ```
   Подробности — в файле `MOBILE.md`.

5. **Соберите APK автоматически:**
   Запушьте изменения в `main` — GitHub Actions соберёт debug APK и положит его в артефакты.

6. **Начните тренироваться:**
   Выберите программу, настройте таймеры и следите за прогрессом в аналитике.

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
- `tmp_audit_ids.py`
- `tmp_css_check.py`
- `tmp_dm_grep.txt`
- `tmp_gen_icons.py`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
