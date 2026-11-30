import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
for f in ['style.css', 'mobile-ui.css', 'recovery-map.css']:
    s = open(os.path.join(ROOT, f), encoding='utf-8').read()
    s2 = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    # убрать строки в кавычках (content:)
    s3 = re.sub(r'"[^"\n]*"|\'[^\'\n]*\'', '""', s2)
    print(f, '| braces', s3.count('{'), s3.count('}'),
          '| parens', s3.count('('), s3.count(')'),
          '| comments', s.count('/*'), s.count('*/'))
    # пустые правила
    empty = re.findall(r'\{\s*\}', s3)
    if empty:
        print('   empty rules:', len(empty))
    # дубли селекторов
    sels = re.findall(r'(?m)^([^{}/@\n][^{}]*)\{', s3)
    from collections import Counter
    c = Counter(x.strip() for x in sels if x.strip())
    dups = {k: v for k, v in c.items() if v > 1 and len(k) < 120}
    if dups:
        print('   duplicate selectors:', len(dups))
        for k, v in list(dups.items())[:6]:
            print('     ', v, 'x', k[:90])
