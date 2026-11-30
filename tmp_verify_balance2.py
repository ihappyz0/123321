import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

def strip_js(s):
    """Убирает комментарии, строки и regex-литералы."""
    out = []; i = 0; n = len(s)
    prev_sig = ''  # последний значимый символ
    while i < n:
        c = s[i]
        # комментарии
        if c == '/' and i + 1 < n and s[i+1] == '/':
            while i < n and s[i] != '\n': i += 1
            continue
        if c == '/' and i + 1 < n and s[i+1] == '*':
            i += 2
            while i + 1 < n and not (s[i] == '*' and s[i+1] == '/'): i += 1
            i += 2
            continue
        # строки
        if c in '"\'`':
            q = c; i += 1
            while i < n:
                if s[i] == '\\': i += 2; continue
                if s[i] == q: i += 1; break
                i += 1
            prev_sig = q
            continue
        # regex-литерал: '/' после оператора/начала
        if c == '/' and (prev_sig == '' or prev_sig in '=(,:[!&|?{};+-*%<>~^'):
            i += 1
            in_class = False
            while i < n:
                if s[i] == '\\': i += 2; continue
                if s[i] == '[': in_class = True
                elif s[i] == ']': in_class = False
                elif s[i] == '/' and not in_class: i += 1; break
                elif s[i] == '\n': break
                i += 1
            # флаги
            while i < n and s[i].isalpha(): i += 1
            prev_sig = '/'
            continue
        if not c.isspace():
            prev_sig = c
        out.append(c); i += 1
    return ''.join(out)

files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
         'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
print("=" * 60)
print("БАЛАНС СКОБОК (JS, с учётом regex)")
print("=" * 60)
ok = True
for f in files:
    s = strip_js(rd(f))
    b = s.count('{') - s.count('}')
    p = s.count('(') - s.count(')')
    br = s.count('[') - s.count(']')
    flag = 'OK' if (b == 0 and p == 0 and br == 0) else 'FAIL'
    if flag == 'FAIL': ok = False
    print(f"  {flag:4} {f}: {{}}={b} ()={p} []={br}")

print()
print("ИТОГ:", "ВСЁ СБАЛАНСИРОВАНО" if ok else "ЕСТЬ ПРОБЛЕМЫ")
