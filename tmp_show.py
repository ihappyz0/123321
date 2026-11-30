import re
s = open('index.html', encoding='utf-8').read()
blocks = re.findall(r'<script\b[^>]*>(.*?)</script>', s, flags=re.S)
big = max(blocks, key=len)
L = big.split('\n')
for i in [0, 1, 2, 260, 261, 262, 263, 264, 265, 285, 286]:
    if i < len(L):
        print(i + 1, '|', L[i][:170])
