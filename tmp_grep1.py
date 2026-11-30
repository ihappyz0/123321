import re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
s = open('index.html', encoding='utf-8').read()
lines = s.split('\n')
for i, l in enumerate(lines):
    if 'GM.ui.showSubtab' in l or 'GM.ui.showProgressTab' in l or 'GM.timers.' in l:
        print(i+1, '|', l.strip()[:200])
