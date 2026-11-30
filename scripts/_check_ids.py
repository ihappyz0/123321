import io, re, collections

s = io.open('index.html', encoding='utf-8').read()
# только настоящие атрибуты id=, а не упоминания в комментариях/тексте
ids = re.findall(r'<[a-zA-Z][^>]*?\sid="([^"]+)"', s)
dups = [k for k, v in collections.Counter(ids).items() if v > 1]
print('дубли id:', dups if dups else 'нет')

# Список обязательных id. Ранее здесь висели foodRing/foodRingPct/foodLegend/
# waterKpi/waterUnit/waterBar/waterHint/waterChart/waterTips — эти элементы
# удалены вместе со старыми карточками макросов и воды, но скрипт продолжал
# печатать MISS, создавая ложное впечатление битых ссылок. Проверяем только
# то, что реально существует в разметке.
need = ['view-food', 'foodHost', 'suppCard', 'tabBar', 'appShell']
for n in need:
    print(('OK  ' if n in ids else 'MISS'), n)

views = set(i[5:] for i in ids if i.startswith('view-'))
targets = set(re.findall(r'data-view="([^"]+)"', s))
print('data-view без секции:', sorted(targets - views) or 'нет')
