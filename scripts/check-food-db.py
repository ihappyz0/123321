# -*- coding: utf-8 -*-
"""Проверка базы продуктов food-db.js: количество, распределение по приёмам
пищи, корректность КБЖУ и покрытие типовых поисковых запросов."""
import io
import re
import collections
import sys

# Консоль Windows по умолчанию cp1251 — принудительно UTF-8, иначе кириллица
# и стрелки в выводе роняют скрипт с UnicodeEncodeError.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

src = io.open('food-db.js', encoding='utf-8').read()

# Разбор вызовов D('название', 'эмодзи', 'приём', [режимы], ккал, б, ж, у, [синонимы], вес)
pat = re.compile(
    r"D\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([a-z])'\s*,\s*\[([^\]]*)\]\s*,\s*"
    r"([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)"
)
rows = pat.findall(src)
print('Записей в food-db.js:', len(rows))
print('По приёмам пищи:', dict(collections.Counter(r[2] for r in rows)))

names = [r[0] for r in rows]
dups = [n for n, c in collections.Counter(names).items() if c > 1]
print('Дубли названий:', dups if dups else 'нет')

bad = []
for n, e, m, md, k, p, f, c in rows:
    k, p, f, c = float(k), float(p), float(f), float(c)
    if k > 900:
        bad.append((n, 'ккал > 900'))
    # Калорийность должна примерно совпадать с Б*4 + Ж*9 + У*4
    calc = p * 4 + f * 9 + c * 4
    if k > 40 and abs(calc - k) > max(60, k * 0.35):
        bad.append((n, 'КБЖУ не сходится: %d vs %d' % (k, calc)))
print('Подозрительные записи:', bad if bad else 'нет')

# Эмуляция поиска из diet-modes.js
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
           'стейк', 'омлет', 'рис', 'салат', 'торт', 'сок', 'сыр', 'хлеб']
print('\nПоиск:')
for q in queries:
    res = find(q)
    print('  %-16s → %s' % (q, ' | '.join(res) if res else 'ПУСТО'))

empty = [q for q in queries if not find(q)]
print('\nПустых запросов:', empty if empty else 'нет')
sys.exit(1 if (bad or dups or empty) else 0)
