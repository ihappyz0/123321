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

**GymMind** — это прогрессивное веб-приложение для планирования тренировок, отслеживания прогресса и контроля питания. Один код работает в браузере, на Android и на iOS благодаря упаковке через **Capacitor**.

Приложение включает готовые программы тренировок, таймеры, аналитику, режимы питания и адаптивный мобильный интерфейс.

## Возможности

- 🏋️ **Программы тренировок** — готовые планы и настройка под себя
- ⏱️ **Таймеры** — отдых и подходы с уведомлениями
- 📊 **Аналитика** — графики прогресса и статистика зала
- 🍎 **Режимы питания** — синхронизация диет-режимов и учёт калорий
- 📱 **Мобильный UI** — отдельная адаптивная тема для телефонов
- 🌐 **PWA** — установка на домашний экран и офлайн-режим
- 🤖 **Нативные сборки** — Android (APK/AAB) и iOS через Capacitor
- 🔁 **CI-сборка** — автоматический debug APK при пуше в `main`

## Как установить и пользоваться

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   npm install
   ```

2. **Запустите веб-версию:**
   ```bash
   npm run web
   ```
   Откройте `index.html` в браузере или запустите локальный сервер.

3. **Установите как PWA:**
   - Android / Chrome: меню ⋮ → «Установить приложение»
   - iOS / Safari: «Поделиться» → «На экран Домой»

4. **Соберите Android-приложение:**
   ```bash
   npm run add:android
   npm run sync
   npm run android
   ```
   Или соберите APK без Android Studio:
   ```bash
   npm run android:apk
   ```

5. **Соберите iOS-приложение (только macOS):**
   ```bash
   npm run add:ios
   npm run sync
   cd ios/App && pod install && cd ../..
   npm run ios
   ```

6. **Сгенерируйте иконки и сплэш:**
   ```bash
   npm run assets
   ```

Подробная инструкция по сборке — в файле [MOBILE.md](MOBILE.md).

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
