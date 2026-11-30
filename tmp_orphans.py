import re, glob

html = open('index.html', encoding='utf-8').read()
ids = re.findall(r"""id\s*=\s*["']([^"']+)["']""", html)

alljs = ''
for f in glob.glob('*.js'):
    alljs += open(f, encoding='utf-8').read()
for m in re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S):
    alljs += m.group(1)

css = ''
for f in glob.glob('*.css'):
    css += open(f, encoding='utf-8').read()

orphans = []
for i in ids:
    # грубая, но надёжная проверка: имя встречается где-то в JS или CSS
    if i in alljs or ('#' + i) in css or i in css:
        continue
    orphans.append(i)

print('HTML ids:', len(ids))
print('Orphan ids:', len(orphans))
for o in orphans:
    print('  ', o)
