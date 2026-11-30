import sys
sys.stdout.reconfigure(encoding='utf-8')
src = open('gym-settings.js', encoding='utf-8').read().split('\n')
for i in range(94, 132):
    print(i+1, src[i])
