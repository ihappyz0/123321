import sys, re
sys.stdout.reconfigure(encoding='utf-8')
exec(open('tmp_audit_b.py', encoding='utf-8').read().split('files = [')[0])

src = open('gym-settings.js', encoding='utf-8').read()
code = strip_js(src)
stack = []
pairs = {')': '(', ']': '[', '}': '{'}
line = 1
for ch in code:
    if ch == '\n':
        line += 1
    elif ch in '([{':
        stack.append((ch, line))
    elif ch in ')]}':
        if stack:
            op, ol = stack.pop()
            if op != pairs[ch]:
                print('MISMATCH', op, ol, ch, line)
        else:
            print('EXTRA', ch, line)
print('remaining stack:', stack[:10])
print('total remaining:', len(stack))
