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

**GymMind** — это прогрессивное веб-приложение (PWA) для фитнеса, которое работает полностью офлайн. Все данные хранятся на устройстве пользователя (localStorage / IndexedDB), без сервера и регистрации. Приложение упаковывается в нативные оболочки для iOS и Android через Capacitor.

## Возможности

- 🏋️ **Тренировки** — создание тренировок, добавление упражнений и отметка подходов
- ⏱️ **Таймер отдыха** — автоматический запуск таймера отдыха после подхода
- 🍎 **Питание** — добавление приёмов пищи и расчёт КБЖУ
- 💪 **Восстановление** — карта мышц с цветовой индикацией готовности
- 🎨 **Темы оформления** — светлая, тёмная, системная и OLED
- 📱 **PWA и нативные сборки** — установка как приложение или сборка APK/IPA
- 🔒 **Приватность** — все данные локальны, без внешних ИИ-сервисов

## Как установить и пользоваться

1. **Клонируйте репозиторий** и установите зависимости:
   ```bash
   git clone https://github.com/gymmind-app/gymmind.git
   cd gymmind
   npm install
   ```
2. **Запустите веб-версию** для разработки:
   ```bash
   npm run web
   ```
3. **Соберите нативное приложение** (опционально):
   - Android: `npm run add:android && npm run sync && npm run android`
   - iOS (macOS): `npm run add:ios && npm run sync && npm run ios`
4. **Установите как PWA** — откройте приложение в браузере и выберите «Установить приложение» (Chrome) или «На экран Домой» (Safari).
5. **Пользуйтесь** — создавайте тренировки, добавляйте питание и следите за восстановлением прямо в приложении.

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
