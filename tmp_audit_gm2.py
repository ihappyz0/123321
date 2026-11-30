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
print("A. GM.ui = { ... } — какие ключи внутри литерала (gym-ui.js)")
print("="*70)
src = js['gym-ui.js']
i = src.find('GM.ui = {')
if i >= 0:
    # найти закрывающую скобку
    depth = 0; j = src.find('{', i)
    start = j
    while j < len(src):
        if src[j] == '{': depth += 1
        elif src[j] == '}':
            depth -= 1
            if depth == 0: break
        j += 1
    body = src[start:j+1]
    keys = re.findall(r'(?:^|[\s,{])([A-Za-z0-9_$]+)\s*[:(]', body)
    print("  Ключей в литерале:", len(set(keys)))
    print("  ", sorted(set(keys)))
    print("  Длина литерала:", len(body), "символов")

print()
print("="*70)
print("B. GM.ui.X = ... (вне литерала) в gym-ui.js")
print("="*70)
for m in re.finditer(r'GM\.ui\.([A-Za-z0-9_$]+)\s*=', src):
    print("  ", m.group(1))

print()
print("="*70)
print("C. Все GM.<ns>.<fn>( вызовы по namespace")
print("="*70)
ns_calls = {}
for f, s in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\.([A-Za-z0-9_$]+)\s*\(', s):
        ns_calls.setdefault((m.group(1), m.group(2)), set()).add(f)
for (ns, fn), files in sorted(ns_calls.items()):
    print(f"  GM.{ns}.{fn}  <- {sorted(files)}")

print()
print("="*70)
print("D. GM.<fn>( вызовы (без namespace)")
print("="*70)
for f, s in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*\(', s):
        print(f"  GM.{m.group(1)}() <- {f}")

print()
print("="*70)
print("E. window.GM = ... в index.html — контекст")
print("="*70)
for m in re.finditer(r'.{0,200}window\.GM\s*=\s*window\.GM\s*\|\|\s*\{\}.{0,300}', html, re.S):
    print(m.group(0))
    print("-"*40)
