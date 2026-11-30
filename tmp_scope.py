import io, re, sys, glob
sys.stdout.reconfigure(encoding='utf-8')

html = io.open('index.html', encoding='utf-8-sig').read()
js_files = [f for f in glob.glob('*.js') if not f.startswith('tmp_')]
js_src = '\n'.join(io.open(f, encoding='utf-8-sig').read() for f in js_files)
all_src = html + '\n' + js_src

# 1) функции, объявленные ТОЛЬКО как window.X = ... (не видны как голая функция
#    в inline-обработчиках и в других inline-скриптах)
window_only = set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=\s*function', all_src))
plain = set(re.findall(r'(?<![\w$.])function\s+([A-Za-z_$][\w$]*)\s*\(', all_src))
plain |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function|\()', all_src))
risky = sorted(window_only - plain)

print('=== window.X = function, но нет локального объявления (%d) ===' % len(risky))
for name in risky:
    # ищем «голые» вызовы name( в inline-атрибутах и в строках HTML
    hits = []
    for m in re.finditer(r'(?<![\w$.])' + re.escape(name) + r'\s*\(', html):
        line = html[:m.start()].count('\n') + 1
        hits.append(line)
    if hits:
        print('   %-24s inline-вызовы в index.html: строки %s' % (name, hits[:12]))
print()

# 2) inline-обработчики: вызовы функций, которых нет нигде
declared = plain | window_only
declared |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*:\s*function', all_src))
declared |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*=\s*\([^)]*\)\s*=>', all_src))
declared |= set(re.findall(r'GM\.core\.([A-Za-z_$][\w$]*)', all_src))
declared |= set(re.findall(r'GM\.ui\.([A-Za-z_$][\w$]*)', all_src))
KEYWORDS = {'if','for','while','switch','catch','return','typeof','function','new','delete','void','do','else','try','with','await','yield','in','of','instanceof','case','throw'}

print('=== inline-обработчики: вызовы неизвестных функций ===')
bad = 0
for m in re.finditer(r'\bon(?:click|change|input|submit|keydown|keyup|blur|focus|mouseover|mouseout|touchstart|touchend|pointerdown|pointerup|load|error)\s*=\s*["\']([^"\']+)["\']', html):
    body = m.group(1)
    for fm in re.finditer(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(', body):
        fn = fm.group(1)
        if fn in KEYWORDS or fn in declared:
            continue
        line = html[:m.start()].count('\n') + 1
        print('   index.html:%d  %s()  в "%s"' % (line, fn, body[:60]))
        bad += 1
print('   итого:', bad)
print()

# 3) вызовы window.X() внутри строк HTML, где X объявлен только как window.X
print('=== вызовы window.X() — проверка существования X ===')
bad3 = 0
for m in re.finditer(r'window\.([A-Za-z_$][\w$]*)\s*\(', all_src):
    name = m.group(1)
    if name in declared or name in ('open','close','scrollTo','print','alert','confirm','prompt','focus','blur','postMessage','requestAnimationFrame','setTimeout','clearTimeout','getComputedStyle','matchMedia','fetch','btoa','atob','encodeURIComponent','decodeURIComponent','parseInt','parseFloat','isNaN','isFinite','structuredClone','queueMicrotask','requestIdleCallback','cancelIdleCallback','cancelAnimationFrame','getSelection','openDatabase','webkitRequestFileSystem','addEventListener','removeEventListener','dispatchEvent','getComputedStyle'):
        continue
    line = all_src[:m.start()].count('\n') + 1
    print('   %s()  (строка %d в объединённом тексте)' % (name, line))
    bad3 += 1
print('   итого:', bad3)
