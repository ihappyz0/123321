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

**GymMind** — это веб-приложение для отслеживания тренировок и питания, которое упаковывается в нативные оболочки через **Capacitor**. Один и тот же код (`index.html`) работает в браузере, на Android и на iOS. Приложение поддерживает офлайн-режим как PWA, диет-режимы, коллекции упражнений и карту восстановления.

## Возможности

- 🏋️ Учёт тренировок и упражнений с коллекциями
- 🥗 Диет-режимы с синхронизацией состояния
- 🗺️ Карта восстановления мышц (`recovery-map.css`)
- 📱 PWA: установка на домашний экран и офлайн-кэш через `sw.js`
- 🤖 Нативная сборка Android (APK / AAB) через Capacitor
- 🍎 Нативная сборка iOS через Capacitor и Xcode
- ⚙️ CI-сборка debug APK в GitHub Actions
- 🔒 Готовность к ревью App Store (privacy, удаление аккаунта, безопасное хранение)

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
   Команда копирует `index.html`, `manifest.webmanifest` и `sw.js` в папку `www/`.

3. **Установите как PWA (без сторов):**
   - Android / Chrome: меню ⋮ → «Установить приложение».
   - iOS / Safari: «Поделиться» → «На экран Домой».

4. **Соберите Android-приложение:**
   ```bash
   npm run add:android
   npm run sync
   npm run android        # откроет Android Studio
   npm run android:apk    # debug APK
   ```

5. **Соберите iOS-приложение (только macOS):**
   ```bash
   npm run add:ios
   npm run sync
   cd ios/App && pod install && cd ../..
   npm run ios            # откроет Xcode
   ```

6. **Сгенерируйте иконки и сплэш:**
   ```bash
   npm run assets
   ```

7. **Автоматическая сборка APK:** при пуше в `main` GitHub Actions собирает debug APK — скачайте артефакт `gymmind-debug-apk` в разделе **Actions**.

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
- `capacitor.config.json`
- `collections.js`
- `diet-mode-sync.js`
- `diet-modes.js`
- `index.html`
- `manifest.webmanifest`
- `package.json`
- `recovery-map.css`
- `sw.js`
- `tmp_audit.py`
- `tmp_audit2.py`
- `tmp_audit3.py`
- `tmp_audit4.py`
- `tmp_bounds.py`
- `tmp_dm_grep.txt`
- `tmp_jscheck.py`
- `tmp_jscheck2.py`
- `tmp_mus.py`
- `tmp_nav.py`
- `tmp_nr_grep.txt`
- `tmp_show.py`
- `tmp_style_check.py`
- `video-library.js`
- `.github/workflows/android.yml`

## 📄 Лицензия

Проект распространяется под лицензией MIT (`LICENSE`).
