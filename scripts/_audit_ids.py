#!/usr/bin/env python3
"""Аудит: сверяет id, к которым обращается JS, с id в index.html."""
import glob
import io
import re

html = io.open('index.html', encoding='utf-8').read()
ids = set(re.findall(r'''id\s*=\s*["']([^"']+)["']''', html))
print('id в index.html:', len(ids))

pat = re.compile(r'''getElementById\(\s*["']([^"']+)["']\s*\)''')
missing = {}
for f in sorted(glob.glob('*.js')):
    src = io.open(f, encoding='utf-8').read()
    for m in pat.findall(src):
        if m not in ids:
            missing.setdefault(f, set()).add(m)

if not missing:
    print('OK все getElementById ссылаются на существующие id')
else:
    for f, ms in missing.items():
        print('MISSING %s -> %s' % (f, ', '.join(sorted(ms))))
