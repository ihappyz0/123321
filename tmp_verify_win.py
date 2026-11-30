import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

js_files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
            'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
js = {f: rd(f) for f in js_files}
html = rd('index.html')
allsrc = "\n".join(js.values()) + "\n" + html

# --- что доступно в window ---
win = set()
for m in re.finditer(r'window\.([A-Za-z0-9_$]+)\s*=', allsrc):
    win.add(m.group(1))
for m in re.finditer(r'(?:^|\n)\s*(?:var|let|const)\s+([A-Za-z0-9_$]+)\s*=', allsrc):
    win.add(m.group(1))
# function declarations на верхнем уровне index.html (вне IIFE) — грубо
for m in re.finditer(r'(?:^|\n)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(', html):
    win.add(m.group(1))
for m in re.finditer(r'(?:^|\n)(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(', "\n".join(js.values())):
    win.add(m.group(1))

print("=" * 70)
print("1. ИНЛАЙН on* ОБРАБОТЧИКИ -> функция доступна?")
print("=" * 70)
bad = []
for m in re.finditer(r'on(?:click|change|input|submit|keydown|keyup)\s*=\s*["\']([^"\']+)["\']', html):
    expr = m.group(1)
    for c in re.finditer(r'\b([A-Za-z_$][A-Za-z0-9_$]*)\s*\(', expr):
        name = c.group(1)
        if name in ('if','for','while','switch','return','typeof','function','catch','new','void','delete','in','of','do','else'):
            continue
        if name not in win:
            bad.append((name, expr[:70]))
seen = set()
for n, e in bad:
    if n in seen: continue
    seen.add(n)
    print(f"  {n}()  <- {e}")
if not bad:
    print("  все доступны")

print()
print("=" * 70)
print("2. window.X() ВЫЗОВЫ -> объявлены?")
print("=" * 70)
bad2 = set()
for f, s in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'\bwindow\.([A-Za-z0-9_$]+)\s*\(', s):
        if m.group(1) not in win:
            bad2.add((m.group(1), f))
if bad2:
    for n, f in sorted(bad2):
        print(f"  window.{n}() <- {f}")
else:
    print("  все объявлены")

print()
print("=" * 70)
print("3. global.X() ВЫЗОВЫ (в модулях) -> объявлены?")
print("=" * 70)
bad3 = set()
for f, s in js.items():
    for m in re.finditer(r'\bglobal\.([A-Za-z0-9_$]+)\s*\(', s):
        if m.group(1) not in win:
            bad3.add((m.group(1), f))
if bad3:
    for n, f in sorted(bad3):
        print(f"  global.{n}() <- {f}")
else:
    print("  все объявлены")
