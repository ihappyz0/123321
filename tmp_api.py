import io, re, glob, sys
sys.stdout.reconfigure(encoding='utf-8')

html = io.open('index.html', encoding='utf-8-sig').read()
js_files = sorted(glob.glob('*.js'))
sources = {f: io.open(f, encoding='utf-8-sig').read() for f in js_files}
blocks = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', html, re.S)
for i, b in enumerate(blocks):
    sources['index.html#inline%d' % i] = b
alljs = '\n'.join(sources.values())

# --- Собираем все вызовы GM.ui.X / GM.X / window.X из onclick и из кода ---
calls = set(re.findall(r'\bGM\.ui\.([A-Za-z_$][\w$]*)', alljs))
calls |= set(re.findall(r'\bGM\.([A-Za-z_$][\w$]*)', alljs))
calls |= set(re.findall(r'\bwindow\.([A-Za-z_$][\w$]*)\s*\(', alljs))

# --- Собираем реально определённые методы ---
defined = set()
for name, src in sources.items():
    # GM.ui = { ... }  -> ключи объекта
    for m in re.finditer(r'GM\.ui\s*=\s*\{', src):
        start = m.end() - 1
        depth = 0
        for j in range(start, len(src)):
            if src[j] == '{': depth += 1
            elif src[j] == '}':
                depth -= 1
                if depth == 0:
                    body = src[start:j+1]
                    defined |= set(re.findall(r'^\s*([A-Za-z_$][\w$]*)\s*:', body, re.M))
                    break
    # GM.ui.X = ...
    defined |= set(re.findall(r'GM\.ui\.([A-Za-z_$][\w$]*)\s*=', src))
    # GM.X = ...
    defined |= set(re.findall(r'\bGM\.([A-Za-z_$][\w$]*)\s*=', src))
    # function X() в глобальной области (внутри IIFE -> window.X = X)
    defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))
    defined |= set(re.findall(r'^\s*function\s+([A-Za-z_$][\w$]*)\s*\(', src, re.M))

# встроенные/браузерные
builtin = {'state','save','ui','toast','open','close','log','warn','error','now','parse','stringify',
           'getElementById','querySelector','querySelectorAll','addEventListener','removeEventListener',
           'setTimeout','setInterval','clearTimeout','clearInterval','requestAnimationFrame','fetch',
           'alert','confirm','prompt','open','scrollTo','matchMedia','getItem','setItem','removeItem',
           'reload','assign','replace','focus','blur','click','submit','reset','preventDefault',
           'stopPropagation','closest','contains','appendChild','removeChild','createElement',
           'dispatchEvent','CustomEvent','Date','Math','JSON','Object','Array','String','Number',
           'Boolean','Promise','Map','Set','RegExp','Error','parseInt','parseFloat','isNaN','encodeURIComponent',
           'decodeURIComponent','btoa','atob','print','postMessage','history','location','navigator','localStorage'}

missing = sorted(c for c in calls if c not in defined and c not in builtin)
print('=== ВЫЗОВЫ GM.* / window.* БЕЗ ОПРЕДЕЛЕНИЯ ===')
for m in missing:
    # где вызывается
    locs = []
    for name, src in sources.items():
        for mm in re.finditer(r'\b(?:GM\.ui\.|GM\.|window\.)' + re.escape(m) + r'\b', src):
            locs.append('%s:%d' % (name, src[:mm.start()].count('\n') + 1))
    print('  %-28s <- %s' % (m, ', '.join(locs[:5])))
print('  итого:', len(missing))
