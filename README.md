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

**GymMind** — это веб-приложение для тренировок и питания, которое упаковывается в нативные оболочки iOS и Android через **Capacitor**. Один и тот же код работает в браузере, на Android и на iOS, а также устанавливается как PWA с офлайн-режимом.

## Возможности

- 🏋️ Учёт тренировок: упражнения, подходы, веса и повторения
- 📊 Аналитика прогресса в зале и наглядные графики
- 🍎 Режимы питания и синхронизация диет с дневником
- 📚 Обширная база продуктов для подсчёта калорий
- 📱 Нативные сборки для iOS и Android через Capacitor
- 🌐 Установка как PWA с офлайн-кэшем
- 🤖 Автоматическая сборка debug APK через GitHub Actions

## Как установить и пользоваться

1. Установите зависимости:
   ```bash
   npm install
   npm run web
   ```
2. Для Android создайте и запустите нативную оболочку:
   ```bash
   npm run add:android
   npm run sync
   npm run android
   ```
3. Для iOS (только macOS):
   ```bash
   npm run add:ios
   npm run sync
   cd ios/App && pod install && cd ../..
   npm run ios
   ```
4. Соберите иконки и сплэш-экраны командой `npm run assets`.
5. Чтобы установить приложение без сторов, откройте его в браузере: в Chrome выберите «Установить приложение», в Safari — «На экран Домой».
6. Готовый debug APK можно скачать из артефактов GitHub Actions после пуша в `main`.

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
