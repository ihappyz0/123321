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

# --- собрать все определения GM.<ns>.<fn> и GM.<fn> ---
defined = set()
for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\.([A-Za-z0-9_$]+)\s*[=:]', allsrc):
    defined.add(m.group(1) + '.' + m.group(2))
for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*[=:]\s*(?:function|\()', allsrc):
    defined.add(m.group(1))

# ключи внутри литералов GM.x = { ... }
for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*=\s*\{', allsrc):
    ns = m.group(1)
    start = m.end() - 1
    depth = 0; j = start
    while j < len(allsrc):
        if allsrc[j] == '{': depth += 1
        elif allsrc[j] == '}':
            depth -= 1
            if depth == 0: break
        j += 1
    body = allsrc[start:j+1]
    for k in re.finditer(r'(?:^|[\s,{])([A-Za-z0-9_$]+)\s*:', body):
        defined.add(ns + '.' + k.group(1))

# --- собрать все вызовы ---
calls = {}
for f, s in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\.([A-Za-z0-9_$]+)\s*\(', s):
        calls.setdefault(m.group(1) + '.' + m.group(2), set()).add(f)
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*\(', s):
        calls.setdefault(m.group(1), set()).add(f)

print("=" * 70)
print("НЕОПРЕДЕЛЁННЫЕ GM.* ВЫЗОВЫ")
print("=" * 70)
bad = {k: v for k, v in calls.items() if k not in defined}
if bad:
    for k, v in sorted(bad.items()):
        print(f"  GM.{k}()  <- {sorted(v)}")
else:
    print("  нет")

print()
print("=" * 70)
print("Всего определено GM.*:", len(defined), "| вызвано:", len(calls))
