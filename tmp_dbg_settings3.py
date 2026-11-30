import re
s = open('gym-settings.js', encoding='utf-8').read()
s2 = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
s2 = re.sub(r'//[^\n]*', '', s2)
s2 = re.sub(r"'(?:\\.|[^'\\])*'", "''", s2)
s2 = re.sub(r'"(?:\\.|[^"\\])*"', '""', s2)
s2 = re.sub(r'`(?:\\.|[^`\\])*`', '``', s2)
s2 = re.sub(r'/(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+/[gimsuy]*', '//', s2)

depth = 0
for i, ch in enumerate(s2):
    if ch == '{': depth += 1
    elif ch == '}':
        depth -= 1
        if depth < 0:
            line = s2[:i].count('\n') + 1
            print('ЛИШНЯЯ } на строке', line)
            print(repr(s2[max(0,i-200):i+50]))
            break
print('итоговая глубина:', depth)
