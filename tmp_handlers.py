import io, re, glob, sys
sys.stdout.reconfigure(encoding='utf-8')

html = io.open('index.html', encoding='utf-8-sig').read()
js_files = sorted(glob.glob('*.js'))
sources = {f: io.open(f, encoding='utf-8-sig').read() for f in js_files}
blocks = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', html, re.S)
for i, b in enumerate(blocks):
    sources['index.html#inline%d' % i] = b
alljs = '\n'.join(sources.values())

# --- все inline-обработчики в HTML ---
handlers = re.findall(r'\bon(?:click|change|input|submit|keydown|keyup|load|error)\s*=\s*"([^"]*)"', html)
handlers += re.findall(r"\bon(?:click|change|input|submit|keydown|keyup)\s*=\s*'([^']*)'", html)

# вытаскиваем имена функций, вызываемых как голые идентификаторы
names = set()
for h in handlers:
    for m in re.finditer(r'(?<![\w$.\'"])([A-Za-z_$][\w$]*)\s*\(', h):
        names.add(m.group(1))

# также из шаблонных строк JS (onclick="foo()" внутри innerHTML)
for name, src in sources.items():
    for h in re.findall(r'onclick=\\?[\'"]([^\'"]{0,120})', src):
        for m in re.finditer(r'(?<![\w$.\'"])([A-Za-z_$][\w$]*)\s*\(', h):
            names.add(m.group(1))

builtin = {'if','for','while','switch','return','typeof','function','this','parseInt','parseFloat',
           'Number','String','Boolean','Array','Object','JSON','Math','Date','alert','confirm','prompt',
           'encodeURIComponent','decodeURIComponent','isNaN','setTimeout','setInterval','clearTimeout',
           'clearInterval','requestAnimationFrame','fetch','event','void','new','delete','in','of','do','else'}

# где определены глобальные функции
defined = set()
for name, src in sources.items():
    defined |= set(re.findall(r'^\s*function\s+([A-Za-z_$][\w$]*)\s*\(', src, re.M))
    defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))
    defined |= set(re.findall(r'^\s*(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*function', src, re.M))
    defined |= set(re.findall(r'GM\.ui\.([A-Za-z_$][\w$]*)\s*=', src))

missing = sorted(n for n in names if n not in defined and n not in builtin)
print('=== ГОЛЫЕ ВЫЗОВЫ ИЗ onclick БЕЗ ОПРЕДЕЛЕНИЯ ===')
for m in missing:
    locs = []
    for name, src in sources.items():
        for mm in re.finditer(r'(?<![\w$.])' + re.escape(m) + r'\s*\(', src):
            locs.append('%s:%d' % (name, src[:mm.start()].count('\n') + 1))
        if len(locs) > 6: break
    print('  %-26s <- %s' % (m, ', '.join(locs[:6])))
print('  итого:', len(missing))
print()
print('=== ВСЕ имена из onclick (для справки) ===')
print('  ', ', '.join(sorted(names)))
