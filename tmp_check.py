import io

for f in ['index.html', 'gym-ui.js', 'sw.js', 'style.css']:
    s = io.open(f, encoding='utf-8').read()
    print(f,
          'braces', s.count('{') - s.count('}'),
          'parens', s.count('(') - s.count(')'),
          'divs', s.count('<div') - s.count('</div>'))

# проверка новых элементов
h = io.open('index.html', encoding='utf-8').read()
for needle in ['gmPrivacyModal', 'gmPrivacyClose', 'gmOfflineBadge',
               'gmOpenPrivacy', 'gmClosePrivacy', 'data-gm-privacy',
               'safe-area-inset-left', 'safe-area-inset-right']:
    print(needle, h.count(needle))

g = io.open('gym-ui.js', encoding='utf-8').read()
print('gym-ui data-gm-privacy', g.count('data-gm-privacy'))

w = io.open('sw.js', encoding='utf-8').read()
print('sw version', 'gymmind-v13' in w, 'allSettled', 'allSettled' in w)
for a in ['gym-ui.js', 'gym-settings.js', 'collections.js', 'video-library.js',
          'diet-modes.js', 'diet-mode-sync.js', 'gym-programs.js',
          'gym-timers.js', 'gym-analytics.js']:
    print('precache', a, a in w)
