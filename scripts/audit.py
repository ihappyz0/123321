#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Глубокий аудит проекта: битые id, несуществующие функции, дубли.

Проверяет:
  1. getElementById('X') / querySelector('#X') -> есть ли id="X" в HTML или он
     создаётся динамически (строка id="X" встречается в JS).
  2. Вызовы foo() внутри index.html -> объявлена ли функция foo.
  3. Дубли id= в HTML.
  4. data-view="X" -> есть ли section id="view-X".
  5. onclick="foo(" в HTML -> объявлена ли foo.
"""
import io
import os
import re
import sys
from collections import Counter

sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

html = io.open('index.html', encoding='utf-8').read()

js_files = [f for f in os.listdir('.') if f.endswith('.js')]
js_all = ''
for f in js_files:
    js_all += io.open(f, encoding='utf-8').read() + '\n'

# --- 1. id, объявленные статически в HTML -------------------------------
html_ids = set(re.findall(r'<[a-zA-Z][^>]*?\sid="([^"]+)"', html))
# id, которые создаются динамически из JS-строк
dyn_ids = set(re.findall(r'id=\\?["\']([A-Za-z][\w-]*)', js_all))
dyn_ids |= set(re.findall(r'\.id\s*=\s*[\'"]([A-Za-z][\w-]*)[\'"]', js_all))
all_ids = html_ids | dyn_ids

# --- 2. обращения к id из JS -------------------------------------------
refs = []
for m in re.finditer(r'getElementById\(\s*[\'"]([^\'"]+)[\'"]\s*\)', html):
    refs.append((m.group(1), html[:m.start()].count('\n') + 1, 'index.html'))
for f in js_files:
    src = io.open(f, encoding='utf-8').read()
    for m in re.finditer(r'getElementById\(\s*[\'"]([^\'"]+)[\'"]\s*\)', src):
        refs.append((m.group(1), src[:m.start()].count('\n') + 1, f))
for m in re.finditer(r'querySelector\(\s*[\'"]#([\w-]+)[\'"]\s*\)', html):
    refs.append((m.group(1), html[:m.start()].count('\n') + 1, 'index.html'))

missing_ids = sorted({(i, f) for i, ln, f in refs if i not in all_ids})

# --- 3. дубли id -------------------------------------------------------
dups = [k for k, v in Counter(re.findall(r'<[a-zA-Z][^>]*?\sid="([^"]+)"', html)).items() if v > 1]

# --- 4. data-view ------------------------------------------------------
views = {i[5:] for i in html_ids if i.startswith('view-')}
targets = set(re.findall(r'data-view="([^"]+)"', html))
bad_views = sorted(targets - views)

# --- 5. объявленные функции -------------------------------------------
declared = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', html))
declared |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*function', html))
declared |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', html))
declared |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\(?[\w\s,]*\)?\s*=>', html))
for f in js_files:
    src = io.open(f, encoding='utf-8').read()
    declared |= set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', src))
    declared |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))

# --- 6. onclick-обработчики -------------------------------------------
onclicks = set()
for m in re.finditer(r'on(?:click|change|input|submit)="([^"]+)"', html):
    for fn in re.findall(r'([A-Za-z_$][\w$]*)\s*\(', m.group(1)):
        onclicks.add(fn)
builtin = {'if', 'return', 'this', 'event', 'window', 'document', 'alert',
           'parseInt', 'parseFloat', 'Number', 'String', 'Boolean', 'Math',
           'JSON', 'Array', 'Object', 'console', 'setTimeout', 'encodeURIComponent',
           'decodeURIComponent', 'confirm', 'prompt', 'isNaN', 'Date'}
bad_onclick = sorted(onclicks - declared - builtin)

print('=== АУДИТ ===')
print('id в HTML          :', len(html_ids))
print('id динамических    :', len(dyn_ids))
print('дубли id           :', dups or 'нет')
print('data-view без секции:', bad_views or 'нет')
print()
print('БИТЫЕ id (нет в DOM):', len(missing_ids))
for i, f in missing_ids:
    print('   ', i, ' <- ', f)
print()
print('onclick без функции:', bad_onclick or 'нет')
