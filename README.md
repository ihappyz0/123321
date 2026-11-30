<div align="center">

<img src="docs/banner.svg" alt="GymMind — ИИ-тренер и дневник зала" width="100%" />

# ⚡ GymMind

**Тренировки, питание, восстановление и прогресс — в одном приложении.**
Работает офлайн, ставится на телефон как PWA, собирается в нативное приложение для Android и iOS через Capacitor.

<p>
  <a href="https://ihappyz0.github.io/123321/"><img src="https://img.shields.io/badge/Открыть_приложение-0284c7?style=for-the-badge&logo=safari&logoColor=white" alt="Открыть приложение" /></a>
  <a href="https://github.com/ihappyz0/123321/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/Скачать_ZIP-10b981?style=for-the-badge&logo=github&logoColor=white" alt="Скачать ZIP" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/PWA-offline--first-0284c7?style=flat-square" alt="PWA" />
  <img src="https://img.shields.io/badge/Android-Capacitor-3ddc84?style=flat-square&logo=android&logoColor=white" alt="Android" />
  <img src="https://img.shields.io/badge/iOS-Capacitor-000000?style=flat-square&logo=apple&logoColor=white" alt="iOS" />
  <img src="https://img.shields.io/badge/JavaScript-ES2020-f7df1e?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="MIT" />
</p>

</div>

---

## 🎯 О проекте

**GymMind** — прогрессивное веб-приложение (PWA) для комплексного контроля фитнес-активности. Оно объединяет тренировки, питание и восстановление в едином интерфейсе, работающем офлайн.

- 🔒 **Без регистрации** — все данные хранятся локально на устройстве
- 📴 **Офлайн-режим** — полноценная работа без интернета благодаря Service Worker
- 📱 **Кроссплатформенность** — браузер, Android и iOS (через Capacitor)
- 🎨 **Дизайн** — Clean Health & Fitness: светлый бирюзовый фон `#f0f9ff`, акценты `#0284c7` и `#10b981`

---

## ✨ Возможности

| | Возможность | Описание |
|---|---|---|
| 🏋️ | **Тренировки** | Создание программ, отслеживание подходов и весов, авто-подстановка прошлых результатов |
| ⏱ | **Таймер отдыха** | Пилюля-таймер + полноэкранный режим, настраиваемая длительность |
| 🍎 | **Питание** | Дневник приёмов пищи с расчётом калорий и БЖУ, режимы питания |
| 💪 | **Восстановление** | Интерактивная карта мышц с цветовой индикацией готовности (React + `react-body-highlighter`) |
| 📊 | **Аналитика** | Графики прогресса, статистика по упражнениям и объёму нагрузки |
| 🎬 | **Видео-библиотека** | Уроки техники, доступные офлайн |
| 🌓 | **Темы оформления** | Светлая, тёмная, системная и OLED — без вспышки при загрузке |
| 🧭 | **Нижняя навигация** | 4 таба + «Ещё» + центральная FAB-кнопка с быстрыми действиями |
| 📱 | **Safe-area** | Корректная работа на iPhone с «вырезом» и жестами |
| ♿ | **Доступность** | ARIA-атрибуты, `prefers-reduced-motion`, haptic-отклик |

---

## 🧱 Технологии

| Слой | Технологии |
|---|---|
| **UI** | Vanilla JS (ES-модули), CSS (`design-system.css`, `mobile-ui.css`), SVG |
| **PWA** | `manifest.webmanifest`, `sw.js` (Service Worker) |
| **Мобильные обёртки** | Capacitor 6 (Android / iOS) |
| **Карта восстановления** | React 18 + `react-body-highlighter` (собирается в IIFE через esbuild) |
| **Сборка** | Node.js 18+, esbuild (`scripts/build-web.mjs`) |
| **CI/CD** | GitHub Actions — автоборка debug APK при пуше в `main` |

---

## 🚀 Быстрый старт

### Веб-версия (PWA)

```bash
# Клонировать репозиторий
git clone https://github.com/ihappyz0/123321.git
cd 123321

# Запустить локальный сервер (любой из вариантов)
npx serve .
# или
python -m http.server 8080
```

Откройте `http://localhost:8080` в браузере.

**Установка на телефон:**
- **Android / Chrome:** меню ⋮ → «Установить приложение»
- **iOS / Safari:** «Поделиться» → «На экран Домой»

### Сборка для Android

```bash
npm install
npm run web          # собрать www/
npm run add:android  # добавить платформу (один раз)
npm run sync         # синхронизировать
npm run android      # открыть в Android Studio
npm run android:apk  # собрать debug APK
```

### Сборка для iOS (только macOS)

```bash
npm install
npm run web
npm run add:ios
npm run sync
npm run ios          # открыть в Xcode
```

> Требуется Xcode 15+ и CocoaPods.

### Автоматическая сборка APK

При пуше в `main` GitHub Actions собирает debug APK. Скачайте артефакт **`gymmind-debug-apk`** из раздела **Actions**.

---

## 📱 Использование

1. Запустите приложение — откроется главный экран **«Обзор»**.
2. Переключайтесь между разделами через нижнюю панель: **Тренировка**, **Питание**, **Восстановление**, **Ещё**.
3. Нажмите центральную **FAB-кнопку `+`** для быстрых действий: новая тренировка, приём пищи, замер тела, таймер отдыха, карта восстановления.
4. Настройте тему и параметры в разделе **«Профиль и настройки»**.

> 💡 Все данные хранятся только на вашем устройстве. Для переноса используйте экспорт/импорт в настройках.

---

## 📁 Структура проекта

```
123321/
├── index.html                  # Точка входа PWA
├── manifest.webmanifest        # Манифест PWA
├── sw.js                       # Service Worker (офлайн-кэш)
├── capacitor.config.json       # Конфигурация Capacitor
├── package.json                # Скрипты сборки и зависимости
│
├── design-system.css           # Дизайн-токены и компоненты
├── style.css                   # Базовые стили
├── mobile-ui.css               # Мобильная адаптация
├── recovery-map.css            # Стили карты восстановления
│
├── theme.js                    # Система тем (light/dark/system/oled)
├── bottom-nav.js               # Нижняя навигация + FAB
├── gym-ui.js                   # UI-логика тренировок
├── gym-programs.js             # Программы тренировок
├── gym-timers.js               # Таймеры
├── gym-analytics.js            # Аналитика и графики
├── gym-settings.js             # Настройки
├── rest-timer.js               # Таймер отдыха
├── diet-modes.js               # Режимы питания
├── diet-mode-sync.js           # Синхронизация режимов питания
├── collections.js              # Коллекции упражнений
├── video-library.js            # Видео-библиотека
├── github-view.js              # Просмотр GitHub-контента
│
├── src/
│   └── recovery-map.jsx        # React-компонент карты мышц
│
├── scripts/
│   └── build-web.mjs           # Сборка www/ через esbuild
│
├── icons/                      # Иконки PWA (192, 512, maskable, svg)
├── resources/                  # Исходники иконок и splash
├── docs/                       # Баннер и иллюстрации для README
│
└── .github/workflows/
    └── android.yml             # CI: сборка debug APK
```

---

## 🎨 Дизайн-система

| Токен | Значение | Назначение |
|---|---|---|
| Фон | `#f0f9ff` | Светлый бирюзовый фон |
| Акцент 1 | `#0284c7` | Основной синий |
| Акцент 2 | `#10b981` | Зелёный (успех, прогресс) |
| Тёмная тема | `#0b0d10` | Фон dark |
| OLED | `#000000` | Чистый чёрный |

---

## 📄 Лицензия

Проект распространяется под лицензией **MIT** — см. файл [`LICENSE`](LICENSE).

---

<div align="center">

**GymMind** — тренируйся умнее, а не больше 💪

</div>
