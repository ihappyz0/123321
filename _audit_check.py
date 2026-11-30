import re

ds = open('design-system.css', encoding='utf-8').read()

# --- Тач-цели ---
print('=== --gm-tap / min-height 44 ===')
for m in re.finditer(r'--gm-tap:\s*([^;]+);', ds):
    print('  --gm-tap =', m.group(1).strip())
print('  min-height:44px count:', len(re.findall(r'min-height:\s*44px', ds)))
print('  min-height:48px count:', len(re.findall(r'min-height:\s*48px', ds)))

# --- Тёмная тема: значения переменных ---
print('\n=== Тёмная тема (data-theme) ===')
for m in re.finditer(r'\[data-theme="([^"]+)"\]\s*\{([^}]*)\}', ds):
    name, body = m.group(1), m.group(2)
    keys = re.findall(r'(--(?:bg|surface|surface-2|text|text-muted|border|accent)):\s*([^;]+);', body)
    if keys:
        print(' ', name, '->', ', '.join('%s=%s' % (k, v.strip()) for k, v in keys[:8]))

# --- Светлая тема ---
print('\n=== :root (светлая) ===')
m = re.search(r':root\s*\{([^}]*)\}', ds)
if m:
    keys = re.findall(r'(--(?:bg|surface|surface-2|text|text-muted|border|accent)):\s*([^;]+);', m.group(1))
    print(' ', ', '.join('%s=%s' % (k, v.strip()) for k, v in keys[:10]))

# --- Контраст: считаем для ключевых пар ---
def lum(hexc):
    hexc = hexc.strip().lstrip('#')
    if len(hexc) == 3:
        hexc = ''.join(c * 2 for c in hexc)
    r, g, b = (int(hexc[i:i+2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return round((hi + 0.05) / (lo + 0.05), 2)

print('\n=== Контраст (WCAG AA >= 4.5) ===')
pairs = [
    ('dark text/bg', '#e6e8eb', '#0b0d10'),
    ('dark muted/bg', '#9aa0a6', '#0b0d10'),
    ('dark text/surface', '#e6e8eb', '#181b20'),
    ('dark muted/surface', '#9aa0a6', '#181b20'),
    ('light text/bg', '#0f2942', '#f0f9ff'),
    ('light muted/bg', '#5b7391', '#f0f9ff'),
    ('accent/bg dark', '#38bdf8', '#0b0d10'),
    ('accent/bg light', '#0284c7', '#f0f9ff'),
]
for name, fg, bg in pairs:
    r = ratio(fg, bg)
    print('  %-22s %s on %s = %s  %s' % (name, fg, bg, r, 'OK' if r >= 4.5 else 'FAIL'))
