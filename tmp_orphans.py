"""Проверка «висячих» id: id есть в HTML, но нигде не используется в JS/CSS.
Учитывает: getElementById, querySelector('#id'), шаблонные строки, data-* таргеты,
а также id, которые создаются/удаляются динамически (gmPane-*, view-*)."""
import re, glob

html = open('index.html', encoding='utf-8').read()
ids = re.findall(r"""\bid\s*=\s*["']([^"']+)["']""", html)

alljs = ''
for f in glob.glob('*.js'):
    alljs += open(f, encoding='utf-8').read()
for m in re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S):
    alljs += m.group(1)

css = ''
for f in glob.glob('*.css'):
    css += open(f, encoding='utf-8').read()

# id, которые генерируются динамически по префиксу (gmPane-*, view-*)
DYNAMIC_PREFIXES = ('gmPane-', 'view-', 'gm-')

def used(i):
    # точное вхождение как строковый литерал / селектор
    patterns = [
        r"""['"]#?""" + re.escape(i) + r"""['"]""",   # '#id' | 'id'
        r"""#""" + re.escape(i) + r"""\b""",           # CSS-селектор #id
        r"""\b""" + re.escape(i) + r"""\b""",          # прямое упоминание
    ]
    for p in patterns:
        if re.search(p, alljs) or re.search(p, css):
            return True
    return False

orphans = []
for i in ids:
    if i.startswith(DYNAMIC_PREFIXES):
        continue
    if used(i):
        continue
    orphans.append(i)

print('HTML ids:', len(ids))
print('Orphan ids:', len(orphans))
for o in orphans:
    print('  ', o)
