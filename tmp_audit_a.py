import re, sys, io, os
sys.stdout.reconfigure(encoding='utf-8')

s = open('index.html', encoding='utf-8').read()
print('=== TAG BALANCE ===')
print('style  open', len(re.findall(r'<style[\s>]', s)), 'close', s.count('</style>'))
print('script open', len(re.findall(r'<script[\s>]', s)), 'close', s.count('</script>'))
print('div    open', len(re.findall(r'<div[\s>]', s)), 'close', s.count('</div>'))
print('section', len(re.findall(r'<section[\s>]', s)), s.count('</section>'))

print()
print('=== DUPLICATE IDS ===')
ids = re.findall(r'\bid\s*=\s*"([^"]+)"', s)
from collections import Counter
c = Counter(ids)
dups = {k: v for k, v in c.items() if v > 1}
print('total ids:', len(ids), 'unique:', len(c))
for k, v in sorted(dups.items()):
    print(f'  DUP x{v}: {k}')

print()
print('=== SCRIPT SRC ===')
for m in re.finditer(r'<script([^>]*)>', s):
    print(' ', m.group(1).strip() or '(inline)')
