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

**GymMind** — это прогрессивное веб-приложение (PWA) для фитнеса, которое работает полностью офлайн и не требует регистрации. Один и тот же код запускается в браузере, на Android и iOS благодаря упаковке через **Capacitor**. Все данные хранятся локально на устройстве пользователя — никаких серверов и внешних ИИ-сервисов.

## Возможности

- 🏋️ **Тренировки** — создание тренировок, добавление упражнений и отметка подходов
- ⏱️ **Таймер отдыха** — автоматический запуск и плавающая пилюля над нижней панелью
- 🍎 **Питание** — добавление приёмов пищи и локальный расчёт КБЖУ
- 💪 **Восстановление** — карта мышц с цветовой индикацией готовности
- 📊 **Аналитика** — графики прогресса и статистика по программам
- 🎨 **Темы** — светлая, тёмная, системная и OLED
- 📱 **PWA и нативные оболочки** — установка на домашний экран, сборка APK и iOS-приложения
- 🔒 **Приватность** — данные не покидают устройство, аккаунт не требуется
- ⚡ **Быстрые действия** — центральная кнопка «+» с action-sheet

## Как установить и пользоваться

1. **Клонируйте репозиторий и установите зависимости:**
   ```bash
   git clone <repo-url>
   cd 123321
   npm install
   ```

2. **Запустите веб-версию:**
   ```bash
   npm run web
   ```
   Откройте `index.html` в браузере или запустите локальный сервер.

3. **Установите как PWA:**
   - **Android / Chrome:** меню ⋮ → «Установить приложение».
   - **iOS / Safari:** «Поделиться» → «На экран Домой».

4. **Соберите нативное приложение (опционально):**
   ```bash
   npm run add:android   # или npm run add:ios
   npm run sync
   npm run android       # или npm run ios
   ```
   Подробности — в файле [MOBILE.md](MOBILE.md).

5. **Пользуйтесь:**
   - Откройте вкладку «Тренировка» → «Новая тренировка» → добавьте упражнение и отметьте подход.
   - Перейдите в «Питание» → «Добавить приём пищи».
   - Загляните в «Восстановление» через меню «Ещё».
   - Настройте тему в «Профиль и настройки».

6. **Сборка APK через CI:** пуш в `main` автоматически собирает debug APK — скачайте артефакт `gymmind-debug-apk` в разделе **Actions**.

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
