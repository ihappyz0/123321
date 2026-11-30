import re, collections, sys

src = open('index.html', encoding='utf-8').read()

# 1. duplicate ids
ids = re.findall(r'\bid="([^"]+)"', src)
dups = {k: v for k, v in collections.Counter(ids).items() if v > 1}
print("DUPLICATE IDS:", dups if dups else "none")
print("TOTAL IDS:", len(ids), "UNIQUE:", len(set(ids)))

# 2. style/script balance
print("style open:", len(re.findall(r'<style\b', src)), "close:", len(re.findall(r'</style>', src)))
print("script open:", len(re.findall(r'<script\b', src)), "close:", len(re.findall(r'</script>', src)))

# 3. div balance (rough, ignores strings)
print("div open:", len(re.findall(r'<div\b', src)), "close:", len(re.findall(r'</div>', src)))

# 4. section balance
print("section open:", len(re.findall(r'<section\b', src)), "close:", len(re.findall(r'</section>', src)))

# 5. views present
views = re.findall(r'<section class="view[^"]*" id="view-([a-z]+)"', src)
print("VIEWS:", views)

# 6. nav data-view values
navs = re.findall(r'data-view="([a-z]+)"', src)
print("NAV TARGETS:", sorted(set(navs)))
missing = [n for n in set(navs) if n not in views]
print("NAV TARGETS WITHOUT VIEW:", missing)

# 7. getElementById / $('#id') references
refs = set(re.findall(r"getElementById\('([^']+)'\)", src))
refs |= set(re.findall(r"\$\('#([^']+)'\)", src))
refs |= set(re.findall(r"\$\$\('#([^']+)'\)", src))
# strip compound selectors
clean = set()
for r in refs:
    clean.add(r.split(' ')[0].split('.')[0].split('[')[0])
missing_ids = sorted(x for x in clean if x and x not in set(ids))
print("REFERENCED BUT MISSING IDS:", missing_ids)

# 8. onclick function names
onclicks = re.findall(r'on(?:click|input|change|focus)="([^"]+)"', src)
fns = set()
for oc in onclicks:
    for m in re.findall(r'([A-Za-z_$][\w$]*)\s*\(', oc):
        fns.add(m)
defined = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', src))
defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))
builtin = {'if','for','while','return','event','this','typeof','Number','String','parseInt','parseFloat','confirm','alert','setTimeout','closeModal','event'}
undef = sorted(f for f in fns if f not in defined and f not in builtin)
print("ONCLICK FNS NOT DEFINED:", undef)
