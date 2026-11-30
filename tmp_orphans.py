import io, re, glob, collections

html = io.open('index.html', encoding='utf-8-sig').read()
js_files = sorted(glob.glob('*.js'))
sources = {}
for f in js_files:
    sources[f] = io.open(f, encoding='utf-8-sig').read()
blocks = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', html, re.S)
for i, b in enumerate(blocks):
    sources['index.html#inline%d' % i] = b

alljs = '\n'.join(sources.values())

# ---------- 1. data-action / data-* обработчики ----------
print('=== 1. КНОПКИ data-* без обработчика ===')
# все data-атрибуты, встречающиеся в HTML
html_attrs = collections.Counter(re.findall(r'\bdata-([a-z0-9\-]+)=', html))
# все data-атрибуты, которые где-то читаются в JS
js_reads = set(re.findall(r"data-([a-z0-9\-]+)", alljs))
js_reads |= set(re.findall(r"dataset\.([A-Za-z0-9]+)", alljs))
js_reads_norm = set(x.lower().replace('-', '') for x in js_reads)
orphan = []
for a, cnt in html_attrs.items():
    norm = a.lower().replace('-', '')
    if norm not in js_reads_norm:
        orphan.append((a, cnt))
for a, cnt in sorted(orphan):
    print('   data-%-26s x%d' % (a, cnt))
print('   итого атрибутов без JS-читателя:', len(orphan))

# ---------- 2. onclick= в HTML ----------
print()
print('=== 2. inline-обработчики onclick/onchange в HTML ===')
inline_handlers = re.findall(r'\bon(click|change|input|submit|keydown|keyup)=\"([^\"]{0,80})', html)
print('   найдено:', len(inline_handlers))
for ev, code in inline_handlers[:25]:
    print('   on%-8s %s' % (ev, code[:70]))

# ---------- 3. Функции объявлены, но нигде не вызываются ----------
print()
print('=== 3. НЕВЫЗЫВАЕМЫЕ функции (объявлены, но нет вызовов) ===')
for name, src in sources.items():
    if name.startswith('index.html#inline'):
        continue
    decls = re.findall(r'^\s*function\s+([A-Za-z_$][\w$]*)\s*\(', src, re.M)
    dead = []
    for d in decls:
        # считаем вызовы во ВСЕХ источниках
        calls = len(re.findall(r'(?<![\w$.])' + re.escape(d) + r'\s*\(', alljs))
        # вычитаем само объявление
        if calls <= 1:
            dead.append(d)
    if dead:
        print('  ', name, '->', ', '.join(dead))
