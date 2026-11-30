import sys
sys.stdout.reconfigure(encoding='utf-8')
exec(open('tmp_audit_b.py', encoding='utf-8').read().split('files = [')[0])
src = open('gym-settings.js', encoding='utf-8').read()
code = strip_js(src)
lines = code.split('\n')
for i in range(140, 160):
    print(i+1, repr(lines[i]))
