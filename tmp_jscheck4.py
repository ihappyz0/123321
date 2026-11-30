import io, re

files = ['gym-programs.js', 'gym-timers.js', 'gym-analytics.js', 'gym-settings.js', 'gym-ui.js']

def strip(s):
    out = []
    i, n = 0, len(s)
    prev_sig = ''   # последний значимый символ (для детекта regex)
    while i < n:
        ch = s[i]
        if ch == '/' and i + 1 < n and s[i+1] == '/':
            while i < n and s[i] != '\n':
                i += 1
            continue
        if ch == '/' and i + 1 < n and s[i+1] == '*':
            i += 2
            while i + 1 < n and not (s[i] == '*' and s[i+1] == '/'):
                i += 1
            i += 2
            continue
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
            out.append('S')
            prev_sig = 'S'
            continue
        # regex literal: / ... /flags  — только если предыдущий значимый символ не буква/цифра/) /]
        if ch == '/' and prev_sig not in ('a', 'S', ')', ']'):
            j = i + 1
            in_class = False
            ok = False
            while j < n:
                c = s[j]
                if c == '\\':
                    j += 2
                    continue
                if c == '[':
                    in_class = True
                elif c == ']':
                    in_class = False
                elif c == '/' and not in_class:
                    ok = True
                    break
                elif c == '\n':
                    break
                j += 1
            if ok:
                i = j + 1
                while i < n and s[i].isalpha():
                    i += 1
                out.append('R')
                prev_sig = 'R'
                continue
        out.append(ch)
        if not ch.isspace():
            prev_sig = 'a' if (ch.isalnum() or ch in '_$') else ch
        i += 1
    return ''.join(out)

for f in files:
    src = io.open(f, encoding='utf-8').read()
    clean = strip(src)
    pairs = {'(': ')', '{': '}', '[': ']'}
    stack, ok, line = [], True, 1
    for ch in clean:
        if ch == '\n':
            line += 1
        elif ch in pairs:
            stack.append((ch, line))
        elif ch in pairs.values():
            if not stack:
                print('%s: EXTRA %s at line %d' % (f, ch, line)); ok = False; break
            op, ln = stack.pop()
            if pairs[op] != ch:
                print('%s: MISMATCH %s(line %d) vs %s(line %d)' % (f, op, ln, ch, line)); ok = False; break
    if stack and ok:
        for op, ln in stack[-5:]:
            print('%s: UNCLOSED %s at line %d' % (f, op, ln))
        ok = False
    print('%-20s %s' % (f, 'BALANCED' if ok else 'ERRORS'))
