# -*- coding: utf-8 -*-
"""Проверка правок: баланс скобок, отсутствие break-all вне исключений,
наличие раздела 33, отсутствие repeat(N,1fr) без minmax."""
import io, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
ok = True

def read(p):
    with io.open(os.path.join(ROOT, p), 'r', encoding='utf-8', errors='replace') as f:
        return f.read()

# 1. Баланс фигурных скобок в CSS
for css in ('style.css', 'mobile-ui.css', 'recovery-map.css'):
    s = read(css)
    # убираем комментарии и строковые литералы грубо
    s2 = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    o, c = s2.count('{'), s2.count('}')
    status = 'OK' if o == c else 'FAIL'
    if o != c:
        ok = False
    print('%-20s { } = %d / %d  %s' % (css, o, c, status))

# 2. Раздел 33 присутствует
st = read('style.css')
print('%-20s %s' % ('раздел 33', 'OK' if '33. ГЛОБАЛЬНАЯ ЗАЩИТА' in st else 'FAIL'))
if '33. ГЛОБАЛЬНАЯ ЗАЩИТА' not in st:
    ok = False

# 3. Нет overflow-wrap:anywhere вне исключений
bad = []
for i, line in enumerate(st.splitlines(), 1):
    if 'overflow-wrap: anywhere' in line or 'word-break: break-all' in line:
        bad.append((i, line.strip()))
print('overflow-wrap:anywhere / break-all в style.css: %d' % len(bad))
for i, l in bad:
    print('   %d: %s' % (i, l))

# 4. Нет repeat(N,1fr) без minmax во всех css/js
pat = re.compile(r'repeat\(\s*\d+\s*,\s*1fr\s*\)')
hits = []
for f in os.listdir(ROOT):
    if f.endswith(('.css', '.js')):
        for i, line in enumerate(read(f).splitlines(), 1):
            if pat.search(line):
                hits.append((f, i, line.strip()[:110]))
print('repeat(N,1fr) без minmax: %d' % len(hits))
for h in hits:
    print('   %s:%d %s' % h)
    ok = False

# 5. Нет "1fr 1fr" в grid-template-columns
pat2 = re.compile(r'grid-template-columns\s*:\s*1fr\s+1fr')
hits2 = []
for f in os.listdir(ROOT):
    if f.endswith(('.css', '.js')):
        for i, line in enumerate(read(f).splitlines(), 1):
            if pat2.search(line):
                hits2.append((f, i, line.strip()[:110]))
print('grid-template-columns:1fr 1fr: %d' % len(hits2))
for h in hits2:
    print('   %s:%d %s' % h)
    ok = False

# 6. sw.js версия
sw = read('sw.js')
m = re.search(r"gymmind-v(\d+)", sw)
print('sw.js CACHE: %s' % (m.group(0) if m else 'НЕ НАЙДЕНО'))
if not m or m.group(1) != '9':
    ok = False

# 7. gmd-qrow правила
dm = read('diet-modes.js')
for needle in ('.gmd-qrow>div{flex:1 1 auto', '.gmd-qrow input.gmd-g{flex:0 0 62px'):
    print('diet-modes.js %-40s %s' % (needle[:40], 'OK' if needle in dm else 'FAIL'))
    if needle not in dm:
        ok = False

print()
print('ИТОГ:', 'ВСЁ ЧИСТО' if ok else 'ЕСТЬ ПРОБЛЕМЫ')
sys.exit(0 if ok else 1)
