import io, re, sys

files = ['gym-programs.js', 'gym-timers.js', 'gym-analytics.js', 'gym-settings.js', 'gym-ui.js']

def strip_strings_and_comments(s):
    out = []
    i = 0
    n = len(s)
    while i < n:
        ch = s[i]
        # line comment
        if ch == '/' and i + 1 < n and s[i+1] == '/':
            while i < n and s[i] != '\n':
                i += 1
            continue
        # block comment
        if ch == '/' and i + 1 < n and s[i+1] == '*':
            i += 2
            while i + 1 < n and not (s[i] == '*' and s[i+1] == '/'):
                i += 1
            i += 2
            continue
        # strings
        if ch in '"\'`':
            q = ch
            i += 1
            while i < n:
                if s[i] == '\\':
                    i += 2
                    continue
                if s[i] == q:
                    i += 1
                    break
                i += 1
            out.append('""')
            continue
        out.append(ch)
        i += 1
    return ''.join(out)

for f in files:
    src = io.open(f, encoding='utf-8').read()
    clean = strip_strings_and_comments(src)
    pairs = {'(': ')', '{': '}', '[': ']'}
    stack = []
    ok = True
    line = 1
    for ch in clean:
        if ch == '\n':
            line += 1
        elif ch in pairs:
            stack.append((ch, line))
        elif ch in pairs.values():
            if not stack:
                print('%s: EXTRA closing %s at line %d' % (f, ch, line))
                ok = False
                break
            op, ln = stack.pop()
            if pairs[op] != ch:
                print('%s: MISMATCH %s(line %d) vs %s(line %d)' % (f, op, ln, ch, line))
                ok = False
                break
    if stack and ok:
        for op, ln in stack[-5:]:
            print('%s: UNCLOSED %s opened at line %d' % (f, op, ln))
        ok = False
    print('%-20s %s' % (f, 'BALANCED' if ok else 'ERRORS'))
