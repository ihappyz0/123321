# -*- coding: utf-8 -*-
"""Проверка всей базы продуктов food-db*.js: количество, распределение по
приёмам пищи, корректность КБЖУ, дубли и покрытие типовых поисковых запросов."""
import io
import glob
import re
import collections
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

# Разбор вызовов D('название', 'эмодзи', 'приём', РЕЖИМ, ккал, б, ж, у, [синонимы], вес)
PAT = re.compile(
    r"D\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([a-z])'\s*,\s*"
    r"(\[?[A-Za-z,\s\[\]]*?\]?)\s*,\s*"
    r"([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)"
)

rows = []
for path in sorted(glob.glob('food-db*.js')):
    src = io.open(path, encoding='utf-8').read()
    found = PAT.findall(src)
    print('%-16s %5d' % (path, len(found)))
    rows.extend(found)

print('-' * 24)
print('ВСЕГО ЗАПИСЕЙ:', len(rows))
print('По приёмам пищи:', dict(collections.Counter(r[2] for r in rows)))

names = [r[0] for r in rows]
dups = [n for n, c in collections.Counter(names).items() if c > 1]
print('Дубли названий:', len(dups))
if dups:
    for d in dups[:10]:
        print('   ', d)

bad = []
for n, e, m, md, k, p, f, c in rows:
    k, p, f, c = float(k), float(p), float(f), float(c)
    # Суши-сеты и «сборные» блюда — это порция на несколько человек,
    # поэтому верхний порог калорийности для них не применяем.
    if k > 900 and 'сет' not in n.lower():
        bad.append((n, 'ккал > 900'))
        continue
    calc = p * 4 + f * 9 + c * 4
    if k > 40 and abs(calc - k) > max(60, k * 0.35):
        bad.append((n, 'КБЖУ: %d vs %d' % (k, calc)))
print('Подозрительные записи:', len(bad))
for b in bad[:10]:
    print('   ', b)


def norm(s):
    s = (s or '').lower().replace('ё', 'е')
    return re.sub(r'[^0-9a-zа-я]+', '', s)


def words(q):
    return [w for w in re.split(r'[^0-9a-zа-я]+', (q or '').lower().replace('ё', 'е')) if w]


def find(q, limit=5):
    ws = words(q)
    phrase = ''.join(ws)
    hits = []
    for n, e, m, md, k, p, f, c in rows:
        nn = norm(n)
        hay = nn + ' ' + norm(md) + ' ' + norm(e)
        if nn.startswith(phrase):
            sc = 0
        elif phrase in nn:
            sc = 1
        elif all(w in hay for w in ws):
            sc = 2 if all(w in nn for w in ws) else 3
        else:
            continue
        hits.append((sc, len(nn), n))
    hits.sort()
    return [h[2] for h in hits[:limit]]


queries = ['пирог', 'борщ', 'пицца', 'творог 5', 'куриная грудка', 'суп', 'каша',
           'картошка', 'шаурма', 'кофе', 'яблоко', 'печенье', 'ролл', 'блины',
           'стейк', 'омлет', 'рис', 'салат', 'торт', 'сок', 'сыр', 'хлеб',
           'пельмени', 'плов', 'гречка', 'овсянка', 'банан', 'курица', 'рыба',
           'молоко', 'кефир', 'йогурт', 'мороженое', 'шоколад', 'мёд', 'орехи',
           'смузи', 'протеин', 'батончик', 'хумус', 'паста', 'лазанья', 'суши',
           'бургер', 'хот-дог', 'карри', 'рамен', 'тако', 'фондю', 'круассан']
print('\nПоиск:')
empty = []
for q in queries:
    res = find(q)
    if not res:
        empty.append(q)
    print('  %-16s → %s' % (q, ' | '.join(res) if res else 'ПУСТО'))

print('\nПустых запросов:', empty if empty else 'нет')
sys.exit(1 if (bad or dups or empty) else 0)
