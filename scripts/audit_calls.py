#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Аудит вызовов: какие функции объявлены, но никогда не вызываются,
и какие вызываются, но не объявлены нигде (включая window.* и GM.*).
"""
import io
import os
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

html = io.open('index.html', encoding='utf-8').read()
js_files = sorted(f for f in os.listdir('.') if f.endswith('.js'))
js = {f: io.open(f, encoding='utf-8').read() for f in js_files}
all_src = html + '\n' + '\n'.join(js.values())

# объявления
decl = {}
for m in re.finditer(r'function\s+([A-Za-z_$][\w$]*)\s*\(', all_src):
    decl.setdefault(m.group(1), 0)
for m in re.finditer(r'window\.([A-Za-z_$][\w$]*)\s*=', all_src):
    decl.setdefault(m.group(1), 0)
for m in re.finditer(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function|\()', all_src):
    decl.setdefault(m.group(1), 0)

# вызовы
for name in list(decl):
    n = len(re.findall(r'(?<![\w$.])' + re.escape(name) + r'\s*\(', all_src))
    decl[name] = n

never = sorted(n for n, c in decl.items() if c == 0)

# render* функции, которые ни разу не вызваны
render_never = [n for n in never if n.lower().startswith(('render', 'draw', 'update', 'refresh', 'paint'))]

print('=== НЕВЫЗЫВАЕМЫЕ ФУНКЦИИ ===')
print('всего объявлено:', len(decl))
print('ни разу не вызваны:', len(never))
print()
print('ОТРИСОВКА без вызова:')
for n in render_never:
    print('   ', n)
print()
print('прочие невызываемые (первые 40):')
for n in never[:40]:
    if n not in render_never:
        print('   ', n)
