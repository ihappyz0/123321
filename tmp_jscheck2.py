import re

s = open('index.html', encoding='utf-8').read()
blocks = re.findall(r'<script\b[^>]*>(.*?)</script>', s, flags=re.S)
big = max(blocks, key=len)

def strip_noise(src):
    out = []
    i = 0
    n = len(src)
    prev_significant = ''
    while i < n:
        c = src[i]
        if c == '/' and i + 1 < n and src[i+1] == '/':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if c == '/' and i + 1 < n and src[i+1] == '*':
            j = src.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in '"\'':
            q = c
            i += 1
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            out.append('""')
            prev_significant = '"'
            continue
        if c == '`':
            i += 1
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == '`':
                    i += 1
                    break
                i += 1
            out.append('``')
            prev_significant = '`'
            continue
        # regex literal: '/' after an operator/keyword/paren, not after identifier/number/close
        if c == '/' and (prev_significant in '' or prev_significant in '(,=:[!&|?{};+-*%<>~^'):
            i += 1
            in_class = False
            while i < n:
                ch = src[i]
                if ch == '\\':
                    i += 2
                    continue
                if ch == '[':
                    in_class = True
                elif ch == ']':
                    in_class = False
                elif ch == '/' and not in_class:
                    i += 1
                    break
                elif ch == '\n':
                    break
                i += 1
            # skip flags
            while i < n and src[i].isalpha():
                i += 1
            out.append('RE')
            prev_significant = 'RE'
            continue
        if not c.isspace():
            prev_significant = c
        out.append(c)
        i += 1
    return ''.join(out)

clean = strip_noise(big)

pairs = {'{': '}', '(': ')', '[': ']'}
stack = []
line = 1
errors = []
for ch in clean:
    if ch == '\n':
        line += 1
    elif ch in '{([':
        stack.append((ch, line))
    elif ch in '})]':
        if not stack:
            errors.append('unexpected %s at line %d' % (ch, line))
        else:
            op, ol = stack.pop()
            if pairs[op] != ch:
                errors.append('mismatch %s(line %d) vs %s(line %d)' % (op, ol, ch, line))
if stack:
    for op, ol in stack:
        errors.append('unclosed %s opened at line %d' % (op, ol))

print('BALANCE ERRORS:', errors[:20] if errors else 'none')
print('RESULT:', 'OK' if not errors else 'FAIL')
