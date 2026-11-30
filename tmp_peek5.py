import sys
sys.stdout.reconfigure(encoding='utf-8')
exec(open('tmp_jscheck5.py', encoding='utf-8').read().split('def check')[0])
src = open('gym-settings.js', encoding='utf-8').read()
code = strip_js(src)
lines = code.split('\n')
for i in range(138, 152):
    print(i+1, repr(lines[i]))
