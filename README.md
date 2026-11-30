<p align="center">
  <img src="docs/banner.svg" alt="123321" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="HTML5" /> <img src="https://img.shields.io/badge/CSS3-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="CSS3" /> <img src="https://img.shields.io/badge/JavaScript-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="JavaScript" /> <img src="https://img.shields.io/badge/React-0f172a?style=for-the-badge&amp;logoColor=38bdf8" alt="React" />
  <a href="https://ihappyz0.github.io/123321/"><img src="https://img.shields.io/badge/Открыть_сайт-10b981?style=for-the-badge" alt="Открыть сайт"/></a>
  <a href="https://github.com/ihappyz0/123321/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/Скачать_ZIP-38bdf8?style=for-the-badge" alt="Скачать ZIP"/></a>
</p>

# 123321

## О проекте

**GymMind** — это прогрессивное веб-приложение (PWA) для комплексного контроля фитнес-активности. Оно объединяет тренировки, питание и восстановление в едином интерфейсе, работающем офлайн. Приложение не требует регистрации и хранит все данные локально на устройстве. Благодаря интеграции с Capacitor, GymMind можно собрать как нативное приложение для iOS и Android.

## Возможности

- 🏋️ **Тренировки** — создание программ, отслеживание подходов и весов, автоматический таймер отдыха.
- 🍎 **Питание** — дневник приёмов пищи с расчётом калорий и БЖУ.
- 💪 **Восстановление** — интерактивная карта мышц с цветовой индикацией готовности.
- 📊 **Аналитика** — графики прогресса, статистика по упражнениям и объёму нагрузки.
- 🌓 **Темы оформления** — светлая, тёмная, системная и OLED-тема.
- 📱 **Кроссплатформенность** — работает в браузере, на Android и iOS (через Capacitor).
- 🔒 **Приватность** — все данные хранятся локально, без серверов и трекеров.
- 🚀 **Офлайн-режим** — полноценная работа без интернета благодаря Service Worker.

## Как установить и пользоваться

1. **Веб-версия (PWA)**
   - Откройте приложение в браузере.
   - На Android/Chrome: меню ⋮ → «Установить приложение».
   - На iOS/Safari: «Поделиться» → «На экран Домой».

2. **Сборка для Android**
   - Установите Node.js 18+ и Android Studio.
   - Выполните `npm install` и `npm run web`.
   - Добавьте платформу: `npm run add:android`.
   - Синхронизируйте: `npm run sync`.
   - Откройте в Android Studio: `npm run android`.
   - Для сборки APK: `npm run android:apk`.

3. **Сборка для iOS** (только macOS)
   - Установите Xcode 15+ и CocoaPods.
   - Выполните `npm install` и `npm run web`.
   - Добавьте платформу: `npm run add:ios`.
   - Синхронизируйте: `npm run sync`.
   - Установите поды: `cd ios/App && pod install && cd ../..`.
   - Откройте в Xcode: `npm run ios`.

4. **Использование**
   - Запустите приложение — откроется главный экран «Обзор».
   - Переключайтесь между разделами через нижнюю панель: «Тренировка», «Питание», «Восстановление».
   - Добавляйте тренировки, приёмы пищи и отслеживайте прогресс.
   - Настройте тему и параметры в разделе «Профиль и настройки».

5. **Автоматическая сборка APK**
   - При пуше в `main` GitHub Actions собирает debug APK.
   - Скачайте артефакт `gymmind-debug-apk` из раздела Actions.

> 💡 Все данные хранятся только на вашем устройстве. Для переноса используйте экспорт/импорт в настройках.

<p align="center">
  <img src="docs/features.svg" alt="Ключевые возможности" width="100%" />
</p>

## 📦 Быстрое скачивание

- **Прямой архив:** [Скачать последнюю версию (.zip)](https://github.com/ihappyz0/123321/archive/refs/heads/main.zip)
- **Git:** `git clone https://github.com/ihappyz0/123321.git`

## 📁 Структура проекта

- `.app-review-readiness.json`
- `.gitignore`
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
- `github-view.js`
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
- `rest-timer.js`
- `style.css`
- `sw.js`
- `theme.js`
- `video-library.js`
- `.github/workflows/android.yml`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
