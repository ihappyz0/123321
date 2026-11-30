import re, sys, json, io

HTML = 'index.html'
src = io.open(HTML, encoding='utf-8').read()

# --- 1. Баланс тегов style/script ---
for tag in ('style', 'script'):
    o = len(re.findall(r'<%s\b' % tag, src, re.I))
    c = len(re.findall(r'</%s>' % tag, src, re.I))
    print('%-8s open=%d close=%d %s' % (tag, o, c, 'OK' if o == c else 'MISMATCH'))

# --- 2. Баланс div ---
o = len(re.findall(r'<div\b', src, re.I))
c = len(re.findall(r'</div>', src, re.I))
print('%-8s open=%d close=%d %s' % ('div', o, c, 'OK' if o == c else 'MISMATCH'))

# --- 3. Дубликаты id ---
ids = re.findall(r'\bid="([^"]+)"', src)
seen, dups = {}, []
for i in ids:
    seen[i] = seen.get(i, 0) + 1
for k, v in seen.items():
    if v > 1:
        dups.append((k, v))
print('ids total=%d unique=%d dups=%d' % (len(ids), len(seen), len(dups)))
for k, v in dups:
    print('  DUP id:', k, 'x', v)

# --- 4. Ссылки на id из JS ---
refs = set(re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", src))
refs |= set(re.findall(r"\$\(['\"]#([A-Za-z0-9_-]+)['\"]\)", src))
missing = sorted(r for r in refs if r not in seen)
print('JS id refs=%d missing=%d' % (len(refs), len(missing)))
for m in missing:
    print('  MISSING id:', m)

# --- 5. onclick -> window функции ---
calls = set(re.findall(r'on(?:click|input|change)="([A-Za-z_$][\w$]*)\s*\(', src))
defined = set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))
defined |= set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', src))
undef = sorted(c for c in calls if c not in defined and not c.startswith('GM'))
print('onclick handlers=%d undefined=%d' % (len(calls), len(undef)))
for u in undef:
    print('  UNDEFINED handler:', u)
