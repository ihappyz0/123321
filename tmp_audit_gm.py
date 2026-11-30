import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

js_files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
            'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
js = {f: rd(f) for f in js_files}
html = rd('index.html')

print("="*70)
print("A. Как объявляется GM и его подобъекты")
print("="*70)
for f, src in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'.{0,60}\bGM\s*=\s*.{0,80}', src):
        print(f"  {f}: {m.group(0).strip()[:140]}")
    for m in re.finditer(r'.{0,40}GM\.(ui|timers|settings|programs|analytics)\s*=\s*.{0,60}', src):
        print(f"  {f}: {m.group(0).strip()[:140]}")

print()
print("="*70)
print("B. Как определяются методы GM.ui.* (Object.assign? литерал?)")
print("="*70)
for f, src in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.ui\.([A-Za-z0-9_$]+)\s*=', src):
        pass
    cnt = len(re.findall(r'GM\.ui\.([A-Za-z0-9_$]+)\s*=', src))
    cnt2 = len(re.findall(r'\bui\.([A-Za-z0-9_$]+)\s*=\s*function', src))
    cnt3 = len(re.findall(r'GM\.ui\s*=\s*\{', src))
    if cnt or cnt2 or cnt3:
        print(f"  {f}: GM.ui.X= {cnt}, ui.X=function {cnt2}, GM.ui={{ {cnt3}")

print()
print("="*70)
print("C. GM.closeModal / GM.openModal / GM.settings.* определения")
print("="*70)
for f, src in list(js.items()) + [('index.html', html)]:
    for pat in [r'GM\.closeModal\s*=', r'GM\.openModal\s*=', r'GM\.settings\.(closePass|exportCSV|exportJSON|openPass)\s*=']:
        for m in re.finditer(pat, src):
            print(f"  {f}: {m.group(0)}")

print()
print("="*70)
print("D. GM.timers.* определения")
print("="*70)
src = js['gym-timers.js']
for m in re.finditer(r'GM\.timers\s*=\s*\{', src):
    print("  gym-timers.js: GM.timers = { ... }")
for m in re.finditer(r'GM\.timers\.([A-Za-z0-9_$]+)\s*=', src):
    print("  gym-timers.js: GM.timers."+m.group(1))

print()
print("="*70)
print("E. Порядок подключения скриптов в index.html")
print("="*70)
for m in re.finditer(r'<script[^>]*src=["\']([^"\']+)["\'][^>]*>', html):
    print("  ", m.group(1))

print()
print("="*70)
print("F. Инлайн on* обработчики (полный список)")
print("="*70)
for m in re.finditer(r'on(?:click|change|input|submit|keydown|keyup)\s*=\s*["\']([^"\']+)["\']', html):
    print("  ", m.group(1)[:100])
