import re
s = open('gym-settings.js', encoding='utf-8').read()
L = s.split('\n')
# ищем строки, где есть regex-подобное и скобки
for i, l in enumerate(L):
    if re.search(r'/[^/*].*/[gimsuy]*', l) and ('{' in l or '}' in l or '(' in l):
        print(i+1, repr(l[:150]))
