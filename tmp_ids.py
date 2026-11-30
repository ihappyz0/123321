import io, re, glob, collections

html = io.open('index.html', encoding='utf-8-sig').read()

# --- 1. Все id в HTML ---
html_ids = set(re.findall(r'\bid="([^"]+)"', html))

# --- 2. Все JS-источники ---
js_files = sorted(glob.glob('*.js'))
sources = {}
for f in js_files:
    sources[f] = io.open(f, encoding='utf-8-sig').read()
# инлайн-скрипты как отдельный источник
blocks = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', html, re.S)
for i, b in enumerate(blocks):
    sources['index.html#inline%d' % i] = b

# --- 3. getElementById(...) / querySelector('#...') ---
refs = collections.defaultdict(list)
for name, src in sources.items():
    for m in re.finditer(r"getElementById\(\s*['\"]([^'\"]+)['\"]", src):
        refs[m.group(1)].append((name, src[:m.start()].count('\n') + 1))
    for m in re.finditer(r"querySelector(?:All)?\(\s*['\"]#([A-Za-z0-9_\-]+)", src):
        refs[m.group(1)].append((name, src[:m.start()].count('\n') + 1))

print('=== БИТЫЕ ССЫЛКИ НА id (нет в HTML) ===')
missing = 0
for rid in sorted(refs):
    if rid not in html_ids:
        missing += 1
        locs = ', '.join('%s:%d' % x for x in refs[rid][:4])
        print('  #%-28s <- %s' % (rid, locs))
print('  итого:', missing)

print()
print('=== id в HTML, которые никто не читает (кандидаты в мёртвую разметку) ===')
unused = [i for i in sorted(html_ids) if i not in refs]
print('  ', len(unused), 'из', len(html_ids))
for i in unused[:60]:
    print('   -', i)
