import re, sys

for f in ['diet-modes.js', 'diet-mode-sync.js', 'video-library.js', 'collections.js']:
    s = open(f, encoding='utf-8').read()
    print('=' * 20, f, len(s))
    print('window.*:', sorted(set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', s))))
    print('getElementById:', sorted(set(re.findall(r"getElementById\('([^']+)'\)", s))))
    print('ids created:', sorted(set(re.findall(r'id="([a-zA-Z0-9_-]+)"', s)))[:40])
    print('localStorage keys:', sorted(set(re.findall(r"localStorage\.(?:getItem|setItem)\('([^']+)'", s))))
    print('indexedDB:', sorted(set(re.findall(r"indexedDB\.open\('([^']+)'", s))))
