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

**GymMind** — это веб-приложение для фитнеса, которое объединяет дневник тренировок, учёт питания и аналитику прогресса. Один и тот же код работает в браузере, а благодаря **Capacitor** упаковывается в нативные приложения для Android и iOS. Приложение также готово к установке как PWA с офлайн-режимом.

## Возможности

- 🏋️ **Дневник тренировок** — планирование занятий, подходы, веса и повторения
- 📊 **Аналитика в зале** — модуль `gym-analytics.js` считает прогресс и объёмы
- 🍎 **База продуктов** — несколько модулей `food-db-*.js` с обширным каталогом
- 🥗 **Диет-режимы** — гибкие режимы питания с синхронизацией (`diet-modes.js`, `diet-mode-sync.js`)
- 📚 **Коллекции** — подборки упражнений и материалов (`collections.js`)
- 📱 **Мобильные оболочки** — сборка под Android и iOS через Capacitor
- 🌐 **PWA и офлайн** — манифест и service worker для установки и работы без сети
- 🎨 **Дизайн-система** — единые стили в `design-system.css`
- 🧭 **Нижняя навигация** — удобное меню для мобильных устройств (`bottom-nav.js`)
- ✅ **Готовность к App Store** — чек-лист соответствия в `.app-review-readiness.json`

## Как установить и пользоваться

1. **Клонируйте репозиторий** и установите зависимости:
   ```bash
   git clone <repo-url>
   cd 123321
   npm install
   ```
2. **Запустите веб-версию** — откройте `index.html` в браузере или выполните:
   ```bash
   npm run web
   ```
3. **Установите как PWA** — в Chrome выберите «Установить приложение», в Safari на iOS — «На экран Домой».
4. **Соберите Android-приложение**:
   ```bash
   npm run add:android
   npm run sync
   npm run android
   ```
   Для APK без Android Studio: `npm run android:apk`.
5. **Соберите iOS-приложение** (только macOS):
   ```bash
   npm run add:ios
   npm run sync
   cd ios/App && pod install && cd ../..
   npm run ios
   ```
6. **Сгенерируйте иконки и сплэши**: `npm run assets`.
7. **Автосборка APK** — при пуше в `main` GitHub Actions соберёт debug APK, артефакт доступен в разделе **Actions**.

Подробные инструкции по мобильной сборке — в файле [MOBILE.md](MOBILE.md).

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
- `bottom-nav.js`
- `capacitor.config.json`
- `collections.js`
- `design-system.css`
- `diet-mode-sync.js`
- `diet-modes.js`
- `food-db-10.js`
- `food-db-2.js`
- `food-db-3.js`
- `food-db-4.js`
- `food-db-5.js`
- `food-db-6.js`
- `food-db-7.js`
- `food-db-8.js`
- `food-db-9.js`
- `food-db.js`
- `github-view.js`
- `gym-analytics.js`
- `gym-programs.js`
- `gym-settings.js`
- `gym-timers.js`
- `gym-ui.js`
- `index.html`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
