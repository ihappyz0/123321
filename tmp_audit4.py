import re
from collections import Counter

s = open('index.html', encoding='utf-8').read()

# 1) onclick / oninput / onchange handlers -> function names
handlers = set()
for m in re.finditer(r'on(?:click|input|change|submit|focus|blur)="([^"]+)"', s):
    code = m.group(1)
    for fn in re.findall(r'([A-Za-z_$][\w$]*)\s*\(', code):
        handlers.add(fn)

# collect defined functions in inline scripts + external js
defined = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', s))
defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', s))
defined |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*function', s))
for f in ['collections.js', 'diet-modes.js', 'diet-mode-sync.js', 'video-library.js']:
    t = open(f, encoding='utf-8').read()
    defined |= set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', t))
    defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', t))
    defined |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*function', t))

builtins = {'if','for','while','switch','return','typeof','Number','String','Math','JSON','Date','parseInt','parseFloat','alert','confirm','console','Array','Object','Boolean','setTimeout','encodeURIComponent','decodeURIComponent','isNaN','event','this','void','new','function','catch','try','document','window'}
missing = sorted(h for h in handlers if h not in defined and h not in builtins)
print('handlers used:', len(handlers))
print('MISSING HANDLERS:', missing if missing else 'none')

# 2) tag balance for key containers
print()
for tag in ['div','section','style','script','ul','li','table','form','main','nav','header','footer','button','span','p','h3','h4']:
    o = len(re.findall(r'<%s\b' % tag, s))
    c = len(re.findall(r'</%s>' % tag, s))
    flag = '' if o == c else '   <<< MISMATCH'
    print('%-9s open=%-4d close=%-4d%s' % (tag, o, c, flag))

# 3) duplicate ids
ids = re.findall(r'\sid="([^"]+)"', s)
dups = {k: v for k, v in Counter(ids).items() if v > 1}
print()
print('DUPLICATE IDS:', dups if dups else 'none')

# 4) http:// links
print()
bad = [m.group(0) for m in re.finditer(r'http://[^\s"\'<>]+', s)]
print('INSECURE http:// refs:', bad if bad else 'none')

# 5) external media (giphy/tenor)
print()
ext = [m.group(0) for m in re.finditer(r'https?://[^\s"\'<>]*(?:giphy|tenor)[^\s"\'<>]*', s)]
print('EXTERNAL GIF refs:', ext if ext else 'none')
