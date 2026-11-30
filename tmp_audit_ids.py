import re, os, glob, json

BASE = os.path.dirname(os.path.abspath(__file__))

def read(p):
    with open(os.path.join(BASE, p), 'r', encoding='utf-8', errors='replace') as f:
        return f.read()

html = read('index.html')
js_files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
            'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js']
all_js = {f: read(f) for f in js_files}
all_js['index.html'] = html

# --- 1. duplicate ids in index.html
ids = re.findall(r'\bid="([^"]+)"', html)
from collections import Counter
cnt = Counter(ids)
dups = {k:v for k,v in cnt.items() if v > 1}
print("=== DUPLICATE IDS (index.html) ===")
print(json.dumps(dups, ensure_ascii=False, indent=1) if dups else "none")

# --- 2. getElementById refs missing
idset = set(ids)
print("\n=== getElementById refs NOT in index.html ===")
missing = {}
for f, src in all_js.items():
    refs = set(re.findall(r'getElementById\(\s*[\'"]([^\'"]+)[\'"]\s*\)', src))
    miss = sorted(r for r in refs if r not in idset)
    if miss:
        missing[f] = miss
for f, m in missing.items():
    print(f"{f}: {m}")
if not missing:
    print("none")

# --- 3. querySelector('#id') refs missing
print("\n=== querySelector('#id') refs NOT in index.html ===")
miss2 = {}
for f, src in all_js.items():
    refs = set(re.findall(r'querySelector(?:All)?\(\s*[\'"]#([A-Za-z0-9_\-]+)[\'"]', src))
    miss = sorted(r for r in refs if r not in idset)
    if miss:
        miss2[f] = miss
for f, m in miss2.items():
    print(f"{f}: {m}")
if not miss2:
    print("none")

# --- 4. data-view targets
print("\n=== data-view targets ===")
views = set(re.findall(r'data-view="([^"]+)"', html))
print("views:", sorted(views))
for v in sorted(views):
    if f'id="view-{v}"' not in html:
        print("  MISSING CONTAINER: view-" + v)

# --- 5. onclick handlers referencing undefined functions
print("\n=== inline on* handlers -> function defined? ===")
handlers = set(re.findall(r'on(?:click|change|input|submit|keydown|keyup|focus|blur)="([A-Za-z0-9_$.]+)\s*\(', html))
defined = set()
for f, src in all_js.items():
    defined |= set(re.findall(r'function\s+([A-Za-z0-9_$]+)\s*\(', src))
    defined |= set(re.findall(r'(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:function|\()', src))
    defined |= set(re.findall(r'window\.([A-Za-z0-9_$]+)\s*=', src))
    defined |= set(re.findall(r'^\s*([A-Za-z0-9_$]+)\s*:\s*function', src, re.M))
undef = sorted(h for h in handlers if h not in defined and not h.startswith('GMD.') and not h.startswith('window.'))
print("handlers:", len(handlers))
print("undefined:", undef if undef else "none")

# --- 6. script src / link href existence
print("\n=== local asset refs ===")
for m in re.findall(r'(?:src|href)="([^"]+)"', html):
    if m.startswith(('http://','https://','data:','#','mailto:','tel:')):
        if m.startswith('http://'):
            print("  INSECURE:", m)
        continue
    p = m.split('?')[0].split('#')[0]
    if p.startswith('./'): p = p[2:]
    if not p: continue
    if not os.path.exists(os.path.join(BASE, p)):
        print("  MISSING FILE:", m)
