#!/usr/bin/env python3
"""Аудит: находит обращения к DOM без проверки на null.

Ищет паттерны вида `X.getElementById('id').prop` и `X.querySelector('sel').prop`,
где результат сразу разыменовывается. Это главный источник TypeError
в рантайме, когда узел отсутствует.
"""
import glob
import io
import re

# getElementById(...).prop  или  querySelector(...).prop
pat = re.compile(
    r"""(?:getElementById\(\s*["'][^"']+["']\s*\)|querySelector\(\s*["'][^"']+["']\s*\))"""
    r"""\s*\.\s*([A-Za-z_$][\w$]*)"""
)

for f in sorted(glob.glob('*.js')):
    src = io.open(f, encoding='utf-8').read()
    lines = src.split('\n')
    hits = []
    for i, line in enumerate(lines, 1):
        for m in pat.finditer(line):
            hits.append((i, m.group(1), line.strip()[:120]))
    if hits:
        print('=== %s (%d)' % (f, len(hits)))
        for ln, prop, txt in hits:
            print('  %4d  .%s   %s' % (ln, prop, txt))
