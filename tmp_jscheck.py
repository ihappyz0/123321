import io, re, sys, os
sys.stdout.reconfigure(encoding='utf-8')

FILES = ['theme.js','video-library.js','diet-mode-sync.js','diet-modes.js','collections.js',
         'gym-programs.js','gym-timers.js','gym-analytics.js','gym-settings.js','gym-ui.js',
         'rest-timer.js','bottom-nav.js','github-view.js','sw.js','tmp_core.js']

PAIRS = {'(':')','[':']','{':'}'}

REGEX_PREV = set('(,=:[!&|?{};+-*%~^<>')

def is_regex_start(out):
    """Эвристика: '/' начинает regex-литерал, если перед ним оператор/начало блока."""
    j = len(out) - 1
    while j >= 0 and out[j] in ' \t\r\n':
        j -= 1
    if j < 0:
        return True
    prev = out[j]
    if prev in REGEX_PREV:
        return True
    # ключевые слова return / typeof / case / in / of / delete / void / new
    k = j
    while k >= 0 and (out[k].isalnum() or out[k] in '_$'):
        k -= 1
    word = ''.join(out[k+1:j+1])
    return word in ('return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'new', 'instanceof', 'do', 'else')

def strip_js(src):
    """Грубое удаление строк/комментариев/regex-литералов с сохранением позиций."""
    out = []
    i, n = 0, len(src)
    state = None
    while i < n:
        c = src[i]
        nxt = src[i+1] if i+1 < n else ''
        if state is None:
            if c == '/' and nxt == '/':
                state = 'line'; out.append('  '); i += 2; continue
            if c == '/' and nxt == '*':
                state = 'block'; out.append('  '); i += 2; continue
            if c in '\'"`':
                state = c; out.append(' '); i += 1; continue
            if c == '/' and is_regex_start(out):
                state = 'regex'; out.append(' '); i += 1; continue
            out.append(c); i += 1; continue
        if state == 'regex':
            if c == '\\':
                out.append('  '); i += 2; continue
            if c == '[':
                state = 'regexclass'; out.append(' '); i += 1; continue
            if c == '/':
                state = None; out.append(' '); i += 1; continue
            out.append('\n' if c == '\n' else ' '); i += 1; continue
        if state == 'regexclass':
            if c == '\\':
                out.append('  '); i += 2; continue
            if c == ']':
                state = 'regex'; out.append(' '); i += 1; continue
            out.append('\n' if c == '\n' else ' '); i += 1; continue
        if state == 'line':
            if c == '\n':
                state = None; out.append('\n')
            else:
                out.append(' ')
            i += 1; continue
        if state == 'block':
            if c == '*' and nxt == '/':
                state = None; out.append('  '); i += 2; continue
            out.append('\n' if c == '\n' else ' '); i += 1; continue
        # строковый литерал
        if c == '\\':
            out.append('  '); i += 2; continue
        if c == state:
            state = None; out.append(' '); i += 1; continue
        out.append('\n' if c == '\n' else ' '); i += 1
    return ''.join(out)

def check(path):
    src = io.open(path, encoding='utf-8-sig').read()
    clean = strip_js(src)
    stack = []
    line = 1
    for ch in clean:
        if ch == '\n':
            line += 1
        elif ch in '([{':
            stack.append((ch, line))
        elif ch in ')]}':
            if not stack:
                return '%s: лишняя закрывающая %r на строке %d' % (path, ch, line)
            op, ol = stack.pop()
            if PAIRS[op] != ch:
                return '%s: %r со строки %d закрыта %r на строке %d' % (path, op, ol, ch, line)
    if stack:
        op, ol = stack[-1]
        return '%s: не закрыта %r со строки %d' % (path, op, ol)
    return None

bad = 0
for f in FILES:
    if not os.path.exists(f):
        print('MISSING', f); bad += 1; continue
    err = check(f)
    if err:
        print('FAIL', err); bad += 1
    else:
        print('OK  ', f)
print('---')
print('проблем:', bad)
