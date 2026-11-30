import sys, re
sys.stdout.reconfigure(encoding='utf-8')

def strip_js(src):
    """Remove comments, strings, template literals, regex literals -> code skeleton."""
    out = []
    i, n = 0, len(src)
    prev_sig = ''  # last significant char
    while i < n:
        ch = src[i]
        nxt = src[i+1] if i+1 < n else ''
        if ch == '/' and nxt == '/':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if ch == '/' and nxt == '*':
            j = src.find('*/', i+2)
            i = n if j < 0 else j+2
            continue
        if ch in '"\'`':
            q = ch
            i += 1
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                if q == '`' and src[i] == '$' and i+1 < n and src[i+1] == '{':
                    # template expr: keep braces balanced
                    depth = 1
                    i += 2
                    while i < n and depth:
                        if src[i] == '{': depth += 1
                        elif src[i] == '}': depth -= 1
                        i += 1
                    continue
                i += 1
            out.append('""')
            prev_sig = '"'
            continue
        if ch == '/':
            # regex literal if previous significant token allows it
            if prev_sig in ('', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^'):
                i += 1
                in_class = False
                while i < n:
                    c = src[i]
                    if c == '\\':
                        i += 2
                        continue
                    if c == '[':
                        in_class = True
                    elif c == ']':
                        in_class = False
                    elif c == '/' and not in_class:
                        i += 1
                        break
                    elif c == '\n':
                        break
                    i += 1
                while i < n and src[i].isalpha():
                    i += 1
                out.append('RE')
                prev_sig = 'a'
                continue
        out.append(ch)
        if not ch.isspace():
            prev_sig = ch
        i += 1
    return ''.join(out)

def check(path):
    src = open(path, encoding='utf-8').read()
    code = strip_js(src)
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}
    line = 1
    for idx, ch in enumerate(code):
        if ch == '\n':
            line += 1
        elif ch in '([{':
            stack.append((ch, line))
        elif ch in ')]}':
            if not stack:
                return f'{path}: лишняя закрывающая {ch!r} на строке {line}'
            op, ol = stack.pop()
            if op != pairs[ch]:
                return f'{path}: несовпадение {op!r}(стр.{ol}) и {ch!r}(стр.{line})'
    if stack:
        op, ol = stack[-1]
        return f'{path}: незакрытая {op!r} со строки {ol}'
    return None

files = ['gym-ui.js','gym-programs.js','gym-timers.js','gym-analytics.js','gym-settings.js',
         'diet-modes.js','diet-mode-sync.js','video-library.js','collections.js','sw.js']
bad = 0
for f in files:
    r = check(f)
    if r:
        print('FAIL', r); bad += 1
    else:
        print('OK  ', f)
print('\nproblems:', bad)
