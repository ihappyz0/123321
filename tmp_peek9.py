import sys
sys.stdout.reconfigure(encoding='utf-8')
exec(open('tmp_jscheck5.py', encoding='utf-8').read().split('def check')[0])
src = open('gym-settings.js', encoding='utf-8').read()
code = strip_js(src)
i = code.find('return /[')
print('CODE:', repr(code[i:i+60]))
