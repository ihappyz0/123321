import re, os, json, collections

ROOT = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()

js_files = ['gym-ui.js','gym-programs.js','gym-timers.js','gym-analytics.js','gym-settings.js',
            'diet-modes.js','diet-mode-sync.js','collections.js','video-library.js','sw.js']
js = {}
for f in js_files:
    p = os.path.join(ROOT, f)
    if os.path.exists(p):
        js[f] = open(p, encoding='utf-8').read()

# inline scripts in html
inline = '\n'.join(re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S))
alljs = inline + '\n' + '\n'.join(js.values())

print('='*70)
print('1. DUPLICATE IDs')
ids = re.findall(r'\bid="([^"]+)"', html)
dup = [k for k,v in collections.Counter(ids).items() if v>1]
print('total ids:', len(ids), 'unique:', len(set(ids)))
print('duplicates:', dup if dup else 'NONE')

print('='*70)
print('2. getElementById / querySelector(#id) references missing in HTML')
id_set = set(ids)
missing = collections.Counter()
for m in re.finditer(r"getElementById\(\s*['\"]([^'\"]+)['\"]\s*\)", alljs):
    if m.group(1) not in id_set:
        missing[m.group(1)] += 1
for m in re.finditer(r"querySelector(?:All)?\(\s*['\"]#([A-Za-z0-9_\-]+)['\"]", alljs):
    if m.group(1) not in id_set:
        missing[m.group(1)] += 1
for k,v in sorted(missing.items()):
    print(f'  MISSING #{k}  x{v}')
if not missing: print('  NONE')

print('='*70)
print('3. onclick / oninput / onchange handlers -> function defined?')
defined = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', alljs))
defined |= set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function|\()', alljs))
defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', alljs))
handlers = collections.Counter()
for attr in ('onclick','oninput','onchange','onsubmit','onkeydown','onkeyup','onblur','onfocus','onpointerdown','ontouchstart'):
    for m in re.finditer(attr + r'="([^"]*)"', html):
        code = m.group(1)
        for fn in re.findall(r'([A-Za-z_$][\w$]*)\s*\(', code):
            if fn in ('if','for','while','switch','return','typeof','function','catch','alert','console','Number','String','parseInt','parseFloat','Math','JSON','Array','Object','document','window','setTimeout','encodeURIComponent','decodeURIComponent','confirm','prompt','Boolean','Date','Promise','localStorage'):
                continue
            handlers[fn]+=1
undef = {k:v for k,v in handlers.items() if k not in defined}
print('handlers found:', len(handlers))
for k,v in sorted(undef.items()):
    print(f'  UNDEFINED {k}()  x{v}')
if not undef: print('  ALL DEFINED')

print('='*70)
print('4. data-view values vs view-* containers')
views = set(re.findall(r'data-view="([^"]+)"', html))
containers = set(re.findall(r'id="view-([^"]+)"', html))
print('data-view:', sorted(views))
print('containers:', sorted(containers))
print('missing containers:', sorted(views - containers) or 'NONE')
print('orphan containers:', sorted(containers - views) or 'NONE')

print('='*70)
print('5. script src / link href files exist?')
for m in re.finditer(r'<script[^>]*\bsrc="([^"]+)"', html):
    p = m.group(1).lstrip('./')
    print(('  OK  ' if os.path.exists(os.path.join(ROOT,p)) else '  MISS') + ' ' + p)
for m in re.finditer(r'<link[^>]*\bhref="([^"]+)"', html):
    p = m.group(1).lstrip('./')
    if p.startswith('http'): continue
    print(('  OK  ' if os.path.exists(os.path.join(ROOT,p)) else '  MISS') + ' ' + p)

print('='*70)
print('6. http:// insecure refs')
for m in re.finditer(r'http://[^\s"\'<>)]+', html + '\n' + '\n'.join(js.values())):
    s = m.group(0)
    if 'www.w3.org' in s: continue
    print('  ', s)
print('  (done)')

print('='*70)
print('7. console.error / throw / TODO / FIXME')
for f, src in list(js.items()) + [('index.html(inline)', inline)]:
    for i, line in enumerate(src.split('\n'), 1):
        if re.search(r'\bTODO\b|\bFIXME\b|alert\(', line):
            print(f'  {f}:{i}: {line.strip()[:110]}')
print('  (done)')

print('='*70)
print('8. functions defined but never called (top-level, heuristic)')
for f, src in list(js.items()) + [('index.html(inline)', inline)]:
    for m in re.finditer(r'^\s*function\s+([A-Za-z_$][\w$]*)\s*\(', src, re.M):
        name = m.group(1)
        # count usages across everything
        uses = len(re.findall(r'\b' + re.escape(name) + r'\b', alljs + html))
        if uses <= 1:
            print(f'  {f}: {name}()  uses={uses}')
print('  (done)')

print('='*70)
print('9. addEventListener on elements that may not exist')
for m in re.finditer(r"getElementById\(\s*['\"]([^'\"]+)['\"]\s*\)\s*\.addEventListener", alljs):
    print('  ', m.group(1))
print('  (done)')
