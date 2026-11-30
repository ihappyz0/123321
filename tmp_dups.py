import io, re, collections, sys
sys.stdout.reconfigure(encoding='utf-8')

h = io.open('index.html', encoding='utf-8-sig').read()
lines = h.splitlines()

# только инлайн-ядро (последний <script>)
start = max(i for i, l in enumerate(lines) if l.strip() == '<script>')
core = '\n'.join(lines[start:])

print('=== ДУБЛИКАТЫ function-объявлений в ядре index.html ===')
decls = collections.Counter(re.findall(r'^\s*function\s+([A-Za-z_$][\w$]*)\s*\(', core, re.M))
dups = {k: v for k, v in decls.items() if v > 1}
for k, v in sorted(dups.items()):
    locs = [start + i + 1 for i, l in enumerate(lines[start:]) if re.match(r'\s*function\s+' + re.escape(k) + r'\s*\(', l)]
    print('   %-24s x%d  строки: %s' % (k, v, locs))
print('   итого дубликатов:', len(dups))

print()
print('=== ДУБЛИКАТЫ var-объявлений верхнего уровня ===')
vars_ = collections.Counter(re.findall(r'^\s*var\s+([A-Za-z_$][\w$]*)\s*=', core, re.M))
vd = {k: v for k, v in vars_.items() if v > 1}
for k, v in sorted(vd.items()):
    print('   %-24s x%d' % (k, v))
print('   итого:', len(vd))
