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

**GymMind** — это локальное фитнес-приложение, которое объединяет тренировки, питание и восстановление в одном интерфейсе. Работает офлайн, не требует регистрации и хранит все данные на устройстве. Доступно как PWA и как нативное приложение для iOS и Android через Capacitor.

## Возможности

- 🏋️ **Тренировки** — программы, упражнения, подходы и автоматический таймер отдыха.
- ⏱️ **Таймеры** — плавающая пилюля отдыха и настройки длительности.
- 🍎 **Питание** — учёт приёмов пищи, КБЖУ и режимы диет с синхронизацией.
- 💪 **Восстановление** — карта мышц с цветовой индикацией готовности.
- 📊 **Аналитика** — графики прогресса и статистика тренировок.
- 🎨 **Темы** — светлая, тёмная, системная и OLED.
- 📱 **Мобильный UI** — нижняя навигация, быстрые действия и адаптивный дизайн.
- 🔒 **Приватность** — никаких серверов, все данные локально.

## Как установить и пользоваться

1. **Клонируйте репозиторий** и установите зависимости:
   ```bash
   git clone <repo-url>
   cd 123321
   npm install
   ```
2. **Запустите веб-версию** — откройте `index.html` в браузере или выполните `npm run web` для сборки в `www/`.
3. **Установите как PWA** — в Chrome выберите «Установить приложение», в Safari — «На экран Домой».
4. **Соберите нативное приложение** (по желанию):
   ```bash
   npm run add:android   # или npm run add:ios
   npm run sync
   npm run android       # или npm run ios
   ```
5. **Пользуйтесь** — начните новую тренировку, добавьте приём пищи и проверьте карту восстановления в разделе «Ещё».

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
