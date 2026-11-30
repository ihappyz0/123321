import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'www');

/* Точка входа + PWA-манифест + service worker */
const files = [
  'index.html',
  'manifest.webmanifest',
  'sw.js'
];

/* Все CSS-модули (порядок подключения задаётся в index.html) */
const styles = [
  'style.css',
  'mobile-ui.css',
  'recovery-map.css',
  'design-system.css'
];

/* Все JS-модули (подключаются через <script defer> в index.html) */
const scripts = [
  'theme.js',
  'video-library.js',
  'diet-mode-sync.js',
  'diet-modes.js',
  'collections.js',
  'gym-programs.js',
  'gym-timers.js',
  'gym-analytics.js',
  'gym-settings.js',
  'gym-ui.js',
  'rest-timer.js',
  'bottom-nav.js',
  'github-view.js'
];

const assets = [
  ['resources/icon.svg', 'icons/icon.svg'],
  ['icons/icon-192.png', 'icons/icon-192.png'],
  ['icons/icon-512.png', 'icons/icon-512.png'],
  ['icons/icon-512-maskable.png', 'icons/icon-512-maskable.png']
];

if (existsSync(out)) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let copied = 0;
const copyList = (list, label) => {
  for (const rel of list) {
    const src = resolve(root, rel);
    if (!existsSync(src)) {
      console.warn('[build-web] пропуск (' + label + ', нет файла):', rel);
      continue;
    }
    const dest = resolve(out, rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(src, dest);
    copied++;
  }
};

copyList(files, 'core');
copyList(styles, 'css');
copyList(scripts, 'js');

for (const [from, to] of assets) {
  const src = resolve(root, from);
  if (!existsSync(src)) continue;
  const dest = resolve(out, to);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
}

// React-компонент карты восстановления (react-body-highlighter) → IIFE-бандл
const recEntry = resolve(root, 'src/recovery-map.jsx');
if (existsSync(recEntry)) {
  await build({
    entryPoints: [recEntry],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'GymMindRecovery',
    target: ['es2019'],
    outfile: resolve(out, 'recovery-map.js'),
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.js': 'jsx' },
    logLevel: 'info'
  });
  console.log('[build-web] recovery-map.js собран');
}

console.log('[build-web] готово: www/ (' + copied + ' файлов + иконки)');
