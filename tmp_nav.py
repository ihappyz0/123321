import re
s = open('index.html', encoding='utf-8').read()

views = re.findall(r'<section class="view[^"]*" id="view-([\w-]+)"', s)
print('VIEWS:', views)

# nav buttons with data-view
navviews = re.findall(r'data-view="([\w-]+)"', s)
print('NAV data-view:', sorted(set(navviews)))

missing = [v for v in views if v not in navviews]
print()
print('VIEWS WITHOUT NAV BUTTON:', missing if missing else 'none')

# switchView targets
sw = set(re.findall(r"switchView\('([\w-]+)'\)", s))
print()
print('switchView targets not in views:', sorted(sw - set(views)) or 'none')
