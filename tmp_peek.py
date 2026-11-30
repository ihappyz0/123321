import io, sys, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
s = open('index.html', encoding='utf-8').read()
for k in ['recoverySummary', 'recoveryRecommendations', 'recoveryVolume', 'recSummary', 'recList', 'recBody', 'recTooltip']:
    print('=====', k, 'JS refs:')
    for m in re.finditer(k, s):
        line = s[:m.start()].count('\n') + 1
        if line > 1240:
            print('  line', line, '::', s[max(0, m.start() - 70):m.start() + 70].replace('\n', ' | '))
