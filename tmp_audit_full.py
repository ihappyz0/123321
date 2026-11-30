import re, os, json, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

html = rd('index.html')
js_files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
            'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
js = {f: rd(f) for f in js_files}
css_files = ['style.css','mobile-ui.css','recovery-map.css']
css = {f: rd(f) for f in css_files}

print("="*70)
print("1. ДУБЛИ id в index.html")
print("="*70)
ids = re.findall(r'\bid\s*=\s*["\']([^"\']+)["\']', html)
from collections import Counter
dups = {k:v for k,v in Counter(ids).items() if v>1}
print("Всего id:", len(ids), "| уникальных:", len(set(ids)))
print("Дубли:", dups if dups else "нет")

print()
print("="*70)
print("2. getElementById / querySelector('#id') -> есть ли в HTML или создаётся в JS")
print("="*70)
idset = set(ids)
# id, создаваемые динамически в JS (innerHTML строки)
dyn = set()
for f, src in js.items():
    for m in re.finditer(r'id\s*=\s*\\?["\']([A-Za-z0-9_\-]+)\\?["\']', src):
        dyn.add(m.group(1))
for m in re.finditer(r'id\s*=\s*\\?["\']([A-Za-z0-9_\-]+)\\?["\']', html):
    dyn.add(m.group(1))

missing = {}
for f, src in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'getElementById\(\s*["\']([^"\']+)["\']\s*\)', src):
        i = m.group(1)
        if i not in idset and i not in dyn:
            missing.setdefault(f, set()).add(i)
    for m in re.finditer(r'querySelector(?:All)?\(\s*["\']#([A-Za-z0-9_\-]+)["\']\s*\)', src):
        i = m.group(1)
        if i not in idset and i not in dyn:
            missing.setdefault(f, set()).add(i)
if missing:
    for f, s in missing.items():
        print(f"  {f}: {sorted(s)}")
else:
    print("  Битых ссылок на id нет")

print()
print("="*70)
print("3. window.X / global.X вызовы -> объявлены ли")
print("="*70)
declared = set()
for f, src in js.items():
    for m in re.finditer(r'(?:^|\n)\s*(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(', src):
        declared.add(m.group(1))
    for m in re.finditer(r'(?:^|\n)\s*(?:var|let|const)\s+([A-Za-z0-9_$]+)\s*=', src):
        declared.add(m.group(1))
    for m in re.finditer(r'window\.([A-Za-z0-9_$]+)\s*=', src):
        declared.add(m.group(1))
    for m in re.finditer(r'global\.([A-Za-z0-9_$]+)\s*=', src):
        declared.add(m.group(1))
for m in re.finditer(r'(?:^|\n)\s*(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(', html):
    declared.add(m.group(1))
for m in re.finditer(r'window\.([A-Za-z0-9_$]+)\s*=', html):
    declared.add(m.group(1))

calls = {}
for f, src in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'\bwindow\.([A-Za-z0-9_$]+)\s*\(', src):
        calls.setdefault(m.group(1), set()).add(f)
    for m in re.finditer(r'\bglobal\.([A-Za-z0-9_$]+)\s*\(', src):
        calls.setdefault(m.group(1), set()).add(f)
bad = {k:v for k,v in calls.items() if k not in declared}
if bad:
    for k,v in sorted(bad.items()):
        print(f"  window.{k}() <- {sorted(v)}  [НЕ ОБЪЯВЛЕН]")
else:
    print("  Все window.* вызовы объявлены")

print()
print("="*70)
print("4. GM.* вызовы -> есть ли определение")
print("="*70)
gm_def = set()
allsrc = "\n".join(js.values()) + "\n" + html
for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*=', allsrc):
    gm_def.add(m.group(1))
for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*\.\s*([A-Za-z0-9_$]+)\s*=', allsrc):
    gm_def.add(m.group(1)+'.'+m.group(2))
gm_calls = {}
for f, src in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\.([A-Za-z0-9_$]+)\s*\(', src):
        gm_calls.setdefault(m.group(1)+'.'+m.group(2), set()).add(f)
    for m in re.finditer(r'GM\.([A-Za-z0-9_$]+)\s*\(', src):
        gm_calls.setdefault(m.group(1), set()).add(f)
badgm = {k:v for k,v in gm_calls.items() if k not in gm_def}
if badgm:
    for k,v in sorted(badgm.items()):
        print(f"  GM.{k}() <- {sorted(v)}  [НЕ НАЙДЕНО ОПРЕДЕЛЕНИЕ]")
else:
    print("  Все GM.* вызовы имеют определения")

print()
print("="*70)
print("5. Баланс скобок")
print("="*70)
def strip_js(s):
    out=[];i=0;n=len(s)
    while i<n:
        c=s[i]
        if c=='/' and i+1<n and s[i+1]=='/':
            while i<n and s[i]!='\n': i+=1
        elif c=='/' and i+1<n and s[i+1]=='*':
            i+=2
            while i+1<n and not (s[i]=='*' and s[i+1]=='/'): i+=1
            i+=2
        elif c in '"\'`':
            q=c;i+=1
            while i<n:
                if s[i]=='\\': i+=2; continue
                if s[i]==q: i+=1; break
                i+=1
        else:
            out.append(c);i+=1
    return ''.join(out)
for f in js_files:
    s = strip_js(js[f])
    print(f"  {f}: {{}}={s.count('{')-s.count('}')}  ()={s.count('(')-s.count(')')}  []={s.count('[')-s.count(']')}")
s = strip_js(html)
print(f"  index.html(JS-часть, грубо): {{}}={s.count('{')-s.count('}')}")

print()
print("="*70)
print("6. CSS баланс")
print("="*70)
for f in css_files:
    s = css[f]
    print(f"  {f}: {{}}={s.count('{')-s.count('}')}")

print()
print("="*70)
print("7. Локальные src/href -> существуют ли файлы")
print("="*70)
for m in re.finditer(r'(?:src|href)\s*=\s*["\']([^"\']+)["\']', html):
    u = m.group(1)
    if u.startswith(('http','#','data:','mailto:','tel:','javascript:')): continue
    p = u.split('?')[0].split('#')[0].lstrip('./')
    if not os.path.exists(os.path.join(ROOT, p)):
        print(f"  MISSING: {u}")

print()
print("="*70)
print("8. http:// (небезопасные)")
print("="*70)
for f in list(js.keys())+['index.html']+css_files:
    src = js.get(f) or css.get(f) or html
    for m in re.finditer(r'http://[^\s"\'<>)]+', src):
        print(f"  {f}: {m.group(0)[:80]}")

print()
print("="*70)
print("9. data-view -> есть ли view-*")
print("="*70)
views = set(re.findall(r'data-view\s*=\s*["\']([^"\']+)["\']', html))
print("  data-view:", sorted(views))
for v in sorted(views):
    if f'id="view-{v}"' not in html and f"id='view-{v}'" not in html:
        print(f"  MISSING контейнер: view-{v}")

print()
print("="*70)
print("10. on* инлайн-обработчики -> функции объявлены?")
print("="*70)
handlers = set(re.findall(r'on(?:click|change|input|submit|keydown|keyup)\s*=\s*["\']([A-Za-z0-9_$.]+)\s*\(', html))
for h in sorted(handlers):
    base = h.split('.')[0]
    if base not in declared and base not in ('GM','window','document','this','event'):
        print(f"  {h}() [НЕ НАЙДЕНО]")
print("  Всего инлайн-обработчиков:", len(handlers))
