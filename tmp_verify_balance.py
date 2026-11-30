import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

def strip_js(s):
    out = []; i = 0; n = len(s)
    while i < n:
        c = s[i]
        if c == '/' and i + 1 < n and s[i+1] == '/':
            while i < n and s[i] != '\n': i += 1
        elif c == '/' and i + 1 < n and s[i+1] == '*':
            i += 2
            while i + 1 < n and not (s[i] == '*' and s[i+1] == '/'): i += 1
            i += 2
        elif c in '"\'`':
            q = c; i += 1
            while i < n:
                if s[i] == '\\': i += 2; continue
                if s[i] == q: i += 1; break
                i += 1
        else:
            out.append(c); i += 1
    return ''.join(out)

files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
         'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
print("=" * 60)
print("БАЛАНС СКОБОК (JS)")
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
print("=" * 60)
print("БАЛАНС СКОБОК (CSS)")
print("=" * 60)
for f in ['style.css','mobile-ui.css','recovery-map.css']:
    s = rd(f)
    b = s.count('{') - s.count('}')
    print(f"  {'OK' if b==0 else 'FAIL':4} {f}: {{}}={b}")

print()
print("=" * 60)
print("index.html: <script> блоки")
print("=" * 60)
h = rd('index.html')
print("  <script> открыт:", len(re.findall(r'<script\b', h)), "| закрыт:", len(re.findall(r'</script>', h)))
print("  <style> открыт:", len(re.findall(r'<style\b', h)), "| закрыт:", len(re.findall(r'</style>', h)))
print("  <div> открыт:", len(re.findall(r'<div\b', h)), "| закрыт:", len(re.findall(r'</div>', h)))

print()
print("ИТОГ:", "ВСЁ СБАЛАНСИРОВАНО" if ok else "ЕСТЬ ПРОБЛЕМЫ")
