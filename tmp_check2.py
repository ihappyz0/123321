import io, re

# 1. Найти дисбаланс скобок в index.html по строкам (только внутри <style> и <script>)
h = io.open('index.html', encoding='utf-8').read()

# Проверим CSS-блоки отдельно
styles = re.findall(r'<style[^>]*>(.*?)</style>', h, re.S)
print('style blocks:', len(styles))
for i, s in enumerate(styles):
    b = s.count('{') - s.count('}')
    if b != 0:
        print('  style block', i, 'braces diff', b)

scripts = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', h, re.S)
print('inline script blocks:', len(scripts))
for i, s in enumerate(scripts):
    b = s.count('{') - s.count('}')
    p = s.count('(') - s.count(')')
    if b or p:
        print('  script block', i, 'braces', b, 'parens', p, 'len', len(s))

# 2. gym-ui.js — где дисбаланс
g = io.open('gym-ui.js', encoding='utf-8').read()
lines = g.split('\n')
bal = 0
for n, line in enumerate(lines, 1):
    bal += line.count('(') - line.count(')')
print('gym-ui parens running balance at end:', bal)
# найти строки с сильным дисбалансом
for n, line in enumerate(lines, 1):
    d = line.count('(') - line.count(')')
    if abs(d) >= 3:
        print('  line', n, 'diff', d, '|', line.strip()[:120])
