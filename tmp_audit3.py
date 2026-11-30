import re
s = open('index.html', encoding='utf-8').read()

def line_of(pos):
    return s[:pos].count('\n') + 1

print('--- CSS selectors of interest ---')
for sel in ['.food-ring', '.food-legend', '.water-chart', '.c-bar', '.lg', '.plan-split', '.score-ring', '.advice-list', '.chart', '.c i']:
    print('=== ' + sel)
    for m in re.finditer(re.escape(sel), s):
        ln = line_of(m.start())
        ctx = s[max(0, m.start()-80):m.start()+180].replace('\n', ' | ')
        print('  L%d: %s' % (ln, ctx))
    print()

print('--- foodHost / renderFood ---')
for fn in ['foodHost', 'renderFood', 'renderNutrition']:
    print('=== ' + fn)
    for m in re.finditer(re.escape(fn), s):
        ln = line_of(m.start())
        print('  L%d: %s' % (ln, s[max(0, m.start()-140):m.start()+120].replace('\n', ' | ')))
    print()
