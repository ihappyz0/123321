"""Аудит index.html: разделы (view-*), их заголовки и размеры."""
import re

html = open('index.html', encoding='utf-8').read()
lines = html.split('\n')

print('=== РАЗДЕЛЫ (section.view) ===')
for i, l in enumerate(lines):
    if re.search(r'<section[^>]*class="view"', l) or re.search(r'<section[^>]*id="view-', l):
        m = re.search(r'id="([^"]+)"', l)
        print('  %5d  %s' % (i + 1, m.group(1) if m else l.strip()[:80]))

print()
print('=== ДУБЛИ КАРТЫ МЫШЦ ===')
for i, l in enumerate(lines):
    if re.search(r'class="muscle-map"', l):
        print('  %5d  %s' % (i + 1, l.strip()[:100]))
