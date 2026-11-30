import re
s = open('index.html', encoding='utf-8').read()

def line_of(pos):
    return s[:pos].count('\n') + 1

print('--- call sites ---')
for fn in ['renderFoodProgress', 'renderPlanRing', 'renderWater', 'renderWaterChart', 'saveWorkout']:
    print('=== ' + fn)
    for m in re.finditer(re.escape(fn), s):
        ln = line_of(m.start())
        ctx = s[max(0, m.start()-120):m.start()+80].replace('\n', ' | ')
        print('  L%d: %s' % (ln, ctx))
    print()

print('--- ids near water/plan/food markup ---')
for key in ['planBars', 'planRing', 'planRingVal', 'planRingHint', 'coachAdviceHost', 'waterKpi', 'waterBar', 'waterHint', 'view-overview', 'view-nutrition']:
    print('=== ' + key)
    for m in re.finditer(r'id="' + re.escape(key) + r'"', s):
        ln = line_of(m.start())
        print('  L%d: %s' % (ln, s[max(0, m.start()-160):m.start()+120].replace('\n', ' | ')))
    print()
