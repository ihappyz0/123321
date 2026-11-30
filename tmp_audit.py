import re, sys

s = open('index.html', encoding='utf-8').read()
lines = s.split('\n')

def line_of(pos):
    return s[:pos].count('\n') + 1

targets = ['foodLegend','foodRing','foodRingPct','planRingRows','wDur','wTitle','waterChart','waterTips']
for t in targets:
    print('=== ' + t)
    for m in re.finditer(re.escape(t), s):
        ln = line_of(m.start())
        ctx = s[max(0, m.start()-100):m.start()+70].replace('\n', ' | ')
        print('  L%d: %s' % (ln, ctx))
    print()

# duplicate ids
ids = re.findall(r'\sid="([^"]+)"', s)
from collections import Counter
c = Counter(ids)
dups = {k: v for k, v in c.items() if v > 1}
print('DUPLICATE IDS:', dups if dups else 'none')
