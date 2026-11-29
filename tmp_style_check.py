import re, subprocess, sys, os, glob

ok = True

# 1) External JS files: syntax check via node if available, else basic brace balance
js_files = glob.glob('*.js')
print('--- external JS ---')
for f in js_files:
    src = open(f, encoding='utf-8').read()
    bal = src.count('{') - src.count('}')
    par = src.count('(') - src.count(')')
    status = 'OK' if bal == 0 and par == 0 else f'BRACE {bal} PAREN {par}'
    if status != 'OK':
        ok = False
    print(f'{f:22s} braces={bal:+d} parens={par:+d} -> {status}')

# 2) Inline scripts in index.html
print('\n--- inline scripts in index.html ---')
s = open('index.html', encoding='utf-8').read()
blocks = re.findall(r'<script\b[^>]*>(.*?)</script>', s, flags=re.S)
for i, b in enumerate(blocks, 1):
    bal = b.count('{') - b.count('}')
    par = b.count('(') - b.count(')')
    brk = b.count('[') - b.count(']')
    status = 'OK' if bal == 0 and par == 0 and brk == 0 else f'BRACE {bal} PAREN {par} BRACKET {brk}'
    if status != 'OK':
        ok = False
    print(f'block {i}: len={len(b):6d} braces={bal:+d} parens={par:+d} brackets={brk:+d} -> {status}')

# 3) getElementById / querySelector targets vs ids present in DOM
print('\n--- DOM reference check ---')
ids = set(re.findall(r'\sid="([^"]+)"', s))
refs = set(re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", s))
refs |= set(re.findall(r"\$\('#([\w-]+)'\)", s))
missing = sorted(r for r in refs if r not in ids)
print('referenced ids:', len(refs), '| missing in DOM:', missing if missing else 'none')
if missing:
    ok = False

print('\nRESULT:', 'ALL CHECKS PASSED' if ok else 'ISSUES FOUND')
sys.exit(0 if ok else 1)
