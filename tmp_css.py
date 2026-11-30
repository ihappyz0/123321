import io, re, glob, collections, sys, os
sys.stdout.reconfigure(encoding='utf-8')

html = io.open('index.html', encoding='utf-8-sig').read()
css_files = sorted(glob.glob('*.css'))
css = {f: io.open(f, encoding='utf-8-sig').read() for f in css_files}
allcss = '\n'.join(css.values())

# ---------- 1. Дубликаты id в HTML ----------
print('=== 1. ДУБЛИКАТЫ id в index.html ===')
ids = re.findall(r'\bid="([^"]+)"', html)
dup = [k for k, v in collections.Counter(ids).items() if v > 1]
for d in dup:
    print('   #%s x%d' % (d, ids.count(d)))
print('   итого дубликатов:', len(dup))

# ---------- 2. Битые локальные ссылки ----------
print()
print('=== 2. БИТЫЕ ЛОКАЛЬНЫЕ ССЫЛКИ (href/src) ===')
refs = re.findall(r'(?:href|src)="([^"#][^"]*)"', html)
bad = []
for r in refs:
    if r.startswith(('http://', 'https://', 'data:', 'mailto:', 'tel:', 'javascript:', '#')):
        if r.startswith('http://'):
            bad.append(('НЕ-HTTPS', r))
        continue
    path = r.split('?')[0].split('#')[0]
    if path and not os.path.exists(path):
        bad.append(('НЕТ ФАЙЛА', r))
for kind, r in sorted(set(bad)):
    print('   [%s] %s' % (kind, r))
print('   итого:', len(set(bad)))

# ---------- 3. CSS-переменные: используются, но не объявлены ----------
print()
print('=== 3. CSS-ПЕРЕМЕННЫЕ без объявления ===')
declared = set(re.findall(r'(--[A-Za-z0-9\-_]+)\s*:', allcss))
used = set(re.findall(r'var\(\s*(--[A-Za-z0-9\-_]+)', allcss))
used |= set(re.findall(r'var\(\s*(--[A-Za-z0-9\-_]+)', html))
undef = sorted(used - declared)
for u in undef:
    print('   ', u)
print('   итого:', len(undef))

# ---------- 4. Классы из HTML, которых нет в CSS ----------
print()
print('=== 4. Классы в HTML без стилей в CSS ===')
html_classes = set()
for m in re.findall(r'class="([^"]+)"', html):
    html_classes |= set(m.split())
css_classes = set(re.findall(r'\.([A-Za-z_][\w\-]*)', allcss))
orphan = sorted(c for c in html_classes if c not in css_classes)
print('   ', len(orphan), 'из', len(html_classes))
for c in orphan[:40]:
    print('   -', c)
