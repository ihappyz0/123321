# -*- coding: utf-8 -*-
"""Считает количество записей D('...') во всех файлах базы food-db*.js."""
import io
import glob
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

total = 0
for path in sorted(glob.glob('food-db*.js')):
    src = io.open(path, encoding='utf-8').read()
    cnt = src.count("D('")
    total += cnt
    print('%-16s %5d' % (path, cnt))
print('-' * 24)
print('ИТОГО           %5d' % total)
