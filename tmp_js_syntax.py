"""Проверка сбалансированности JS-синтаксиса без Node.js.
Учитывает: строки, шаблонные литералы, комментарии, regex vs деление.
"""
import re, os, glob, sys

ROOT = os.path.dirname(os.path.abspath(__file__))

# после этих токенов '/' начинает regex, а не деление
REGEX_PREV = set('(,=:[!&|?{};+-*%<>~^')
REGEX_KEYWORDS = {'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete',
                  'void', 'throw', 'case', 'do', 'else', 'yield', 'await'}


def check_js(src, name):
    i, n = 0, len(src)
    stack = []
    errors = []
    line = 1
    pairs = {')': '(', ']': '[', '}': '{'}
    prev_sig = ''      # последний значимый символ
    prev_word = ''     # последнее слово

    while i < n:
        c = src[i]
        if c == '\n':
            line += 1
            i += 1
            continue
        if c in ' \t\r':
            i += 1
            continue

        # комментарии
        if c == '/' and i + 1 < n and src[i + 1] == '/':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if c == '/' and i + 1 < n and src[i + 1] == '*':
            j = src.find('*/', i + 2)
            if j < 0:
                errors.append((line, 'unterminated block comment'))
                break
            line += src.count('\n', i, j)
            i = j + 2
            continue

        # regex или деление
        if c == '/':
            is_regex = (prev_sig == '' or prev_sig in REGEX_PREV or prev_word in REGEX_KEYWORDS)
            if is_regex:
                j = i + 1
                in_class = False
                closed = False
                while j < n:
                    ch = src[j]
                    if ch == '\\':
                        j += 2
                        continue
                    if ch == '\n':
                        break
                    if ch == '[':
                        in_class = True
                    elif ch == ']':
                        in_class = False
                    elif ch == '/' and not in_class:
                        closed = True
                        break
                    j += 1
                if closed:
                    i = j + 1
                    while i < n and src[i].isalpha():
                        i += 1
                    prev_sig = '/'
                    prev_word = ''
                    continue
            i += 1
            prev_sig = '/'
            prev_word = ''
            continue

        # строки
        if c in '"\'':
            q = c
            j = i + 1
            closed = False
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == q:
                    closed = True
                    break
                if src[j] == '\n':
                    break
                j += 1
            if not closed:
                errors.append((line, 'unterminated string'))
            line += src.count('\n', i, j)
            i = j + 1
            prev_sig = 'a'
            prev_word = ''
            continue

        # шаблонные литералы
        if c == '`':
            j = i + 1
            depth = 0
            closed = False
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == '$' and j + 1 < n and src[j + 1] == '{':
                    depth += 1
                    j += 2
                    continue
                if src[j] == '}' and depth > 0:
                    depth -= 1
                    j += 1
                    continue
                if src[j] == '`' and depth == 0:
                    closed = True
                    break
                j += 1
            if not closed:
                errors.append((line, 'unterminated template'))
            line += src.count('\n', i, j)
            i = j + 1
            prev_sig = 'a'
            prev_word = ''
            continue

        if c in '([{':
            stack.append((c, line))
            prev_sig = c
            prev_word = ''
            i += 1
            continue
        if c in ')]}':
            if not stack:
                errors.append((line, 'unexpected ' + c))
            else:
                op, ol = stack.pop()
                if op != pairs[c]:
                    errors.append((line, 'mismatch %s (opened %s at line %d)' % (c, op, ol)))
            prev_sig = c
            prev_word = ''
            i += 1
            continue

        if c.isalnum() or c in '_$':
            j = i
            while j < n and (src[j].isalnum() or src[j] in '_$'):
                j += 1
            prev_word = src[i:j]
            prev_sig = 'a'
            i = j
            continue

        prev_sig = c
        prev_word = ''
        i += 1

    for op, ol in stack:
        errors.append((ol, 'unclosed ' + op))
    return errors


files = sorted(f for f in glob.glob(os.path.join(ROOT, '*.js')) if not os.path.basename(f).startswith('tmp_'))
html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
inline_blocks = re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S)

total = 0
for f in files:
    src = open(f, encoding='utf-8').read()
    errs = check_js(src, f)
    total += len(errs)
    print(('FAIL ' if errs else 'OK   ') + os.path.basename(f))
    for e in errs[:8]:
        print('      line %d: %s' % e)

for idx, blk in enumerate(inline_blocks, 1):
    errs = check_js(blk, 'inline#%d' % idx)
    total += len(errs)
    print(('FAIL ' if errs else 'OK   ') + 'index.html inline #%d (%d lines)' % (idx, blk.count('\n') + 1))
    for e in errs[:8]:
        print('      line %d: %s' % e)

print('=' * 60)
print('TOTAL ERRORS:', total)
sys.exit(1 if total else 0)
