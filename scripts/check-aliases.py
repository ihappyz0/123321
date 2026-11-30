#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Проверка ленивых алиасов в index.html на самовызов.

Причина бага: часть функций объявлена в IIFE как function declaration и
затем опубликована строкой `window.X = X`. Обёртка lazyAlias('X') читает
window.X, получает саму себя и уходит в бесконечную рекурсию
(RangeError: Maximum call stack size exceeded).
"""
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')

src = open('index.html', encoding='utf-8').read()

decl = set(re.findall(r'^function ([A-Za-z_$][\w$]*)\s*\(', src, re.M))
pairs = re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*;', src)
selfpub = {a for a, b in pairs if a == b}
wrapped = set(re.findall(r'var ([A-Za-z_$][\w$]*)\s*=\s*lazyAlias\(', src))

# Эти пять переведены на прямые обёртки над *Impl — они безопасны.
fixed = {'openWaterSheet', 'togglePlanDetails', 'openFoodQuickAdd',
         'addWater', 'resetWater'}

danger = sorted((wrapped & selfpub) - fixed)

print('function declarations :', len(decl))
print('window.X = X (self)   :', len(selfpub))
print('lazyAlias wrappers    :', len(wrapped))
print('переведены на *Impl   :', len(fixed & wrapped))
print('ОПАСНЫЕ обёртки       :', ', '.join(danger) if danger else 'нет')

# Проверяем, что каждая *Impl реально объявлена
impls = sorted(re.findall(r'function ([A-Za-z_$][\w$]*Impl)\s*\(', src))
missing = [i for i in impls if i not in decl]
print('реализаций *Impl      :', len(impls), '->', ', '.join(impls))
if missing:
    print('НЕ НАЙДЕНЫ            :', ', '.join(missing))

sys.exit(1 if (danger or missing) else 0)
