import re, sys, os

# Токенизатор JS: корректно пропускает строки, шаблоны, комментарии и regex-литералы.
REGEX_PREV = set('(,=:[!&|?{};+-*%~^<>') | {'\n', ''}
KEYWORDS_BEFORE_REGEX = ('return', 'typeof', 'instanceof', 'in', 'of', 'new',
                         'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await')

def strip_js(src):
    out = []
    i, n = 0, len(src)
    prev_sig = ''      # последний значимый символ кода
    prev_word = ''     # последнее слово (для return / typeof)
    while i < n:
        c = src[i]

        # комментарии
        if c == '/' and i + 1 < n and src[i+1] == '/':
            while i < n and src[i] != '\n':
                i += 1
            continue
        if c == '/' and i + 1 < n and src[i+1] == '*':
            i += 2
            while i + 1 < n and not (src[i] == '*' and src[i+1] == '/'):
                i += 1
            i += 2
            continue

        # строки и шаблоны
        if c in ('"', "'", '`'):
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
            prev_sig = q
            prev_word = ''
            continue

        # regex-литерал
        if c == '/':
            is_regex = (prev_sig in REGEX_PREV) or (prev_word in KEYWORDS_BEFORE_REGEX)
            if is_regex:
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
                # флаги
                while i < n and src[i].isalpha():
                    i += 1
                prev_sig = '/'
                prev_word = ''
                continue

        if not c.isspace():
            prev_sig = c
            if c.isalnum() or c in '_$':
                j = i
                while j < n and (src[j].isalnum() or src[j] in '_$'):
                    j += 1
                prev_word = src[i:j]
                out.append(src[i:j])
                i = j
                continue
            prev_word = ''
        out.append(c)
        i += 1
    return ''.join(out)

def check(path, label=None):
    src = open(path, encoding='utf-8').read()
    code = strip_js(src)
    pairs = {'{': '}', '(': ')', '[': ']'}
    stack = []
    line = 1
    for ch in code:
        if ch == '\n':
            line += 1
        elif ch in pairs:
            stack.append((ch, line))
        elif ch in pairs.values():
            if not stack:
                return f'{label or path}: лишняя {ch} на строке {line}'
            op, ol = stack.pop()
            if pairs[op] != ch:
                return f'{label or path}: {op} (стр.{ol}) не закрыта, встретилась {ch} (стр.{line})'
    if stack:
        op, ol = stack[-1]
        return f'{label or path}: не закрыта {op} со строки {ol}'
    return None

files = ['theme.js', 'rest-timer.js', 'bottom-nav.js', 'github-view.js',
         'gym-ui.js', 'gym-timers.js', 'gym-settings.js', 'sw.js',
         'collections.js', 'diet-modes.js', 'diet-mode-sync.js',
         'gym-analytics.js', 'gym-programs.js', 'video-library.js']

ok = True
for f in files:
    if not os.path.exists(f):
        print(f'  ПРОПУСК: {f}')
        continue
    err = check(f)
    if err:
        print('  ОШИБКА:', err)
        ok = False
    else:
        print(f'  OK  {f}')

html = open('index.html', encoding='utf-8').read()
scripts = re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S)
for idx, s in enumerate(scripts, 1):
    code = strip_js(s)
    pairs = {'{': '}', '(': ')', '[': ']'}
    stack = []
    bad = None
    for ch in code:
        if ch in pairs:
            stack.append(ch)
        elif ch in pairs.values():
            if not stack or pairs[stack.pop()] != ch:
                bad = ch
                break
    if bad or stack:
        print(f'  ОШИБКА: index.html inline #{idx}')
        ok = False
    else:
        print(f'  OK  index.html inline #{idx}')

print('\nИТОГ:', 'все файлы сбалансированы' if ok else 'ЕСТЬ ОШИБКИ')
sys.exit(0 if ok else 1)
