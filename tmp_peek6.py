import sys
sys.stdout.reconfigure(encoding='utf-8')
src = open('gym-settings.js', encoding='utf-8').read()
i = src.find('return /[')
print('found at', i)
print('RAW:', repr(src[i:i+120]))
