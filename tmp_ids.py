import re, glob, sys

html = open('index.html', encoding='utf-8').read()
ids = set(re.findall(r"""id\s*=\s*["']([^"']+)["']""", html))
print('IDS in index.html:', len(ids))

# id, которые создаются динамически из JS (вставляются в innerHTML)
dyn = set()
for f in glob.glob('*.js'):
    src = open(f, encoding='utf-8').read()
    dyn.update(re.findall(r"""id\s*=\s*\\?["']([A-Za-z0-9_-]+)""", src))
print('Dynamic ids in JS:', len(dyn))

known = ids | dyn

missing = {}
for f in glob.glob('*.js'):
    src = open(f, encoding='utf-8').read()
    refs = set(re.findall(r"""getElementById\(\s*["']([^"']+)["']""", src))
    refs |= set(re.findall(r"""querySelector\(\s*["']#([A-Za-z0-9_-]+)["']""", src))
    bad = sorted(r for r in refs if r not in known)
    if bad:
        missing[f] = bad

total = 0
for f, v in sorted(missing.items()):
    print(f, v)
    total += len(v)
print('TOTAL MISSING:', total)
