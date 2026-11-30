import re, os
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f:
        return f.read()

js_files = ['collections.js','diet-mode-sync.js','diet-modes.js','gym-analytics.js',
            'gym-programs.js','gym-settings.js','gym-timers.js','gym-ui.js','video-library.js','sw.js']
js = {f: rd(f) for f in js_files}
html = rd('index.html')
allsrc = "\n".join(js.values()) + "\n" + html

print("="*70)
print("1. GM.state / GM.save / GM.toast / GM.switchView / GM.openModal / GM.closeModal")
print("   / GM.replaceState / GM.waterGoal — где определяются?")
print("="*70)
for name in ['state','save','toast','switchView','openModal','closeModal','replaceState','waterGoal']:
    found = []
    for f, s in list(js.items()) + [('index.html', html)]:
        for m in re.finditer(r'GM\.'+name+r'\s*=', s):
            found.append(f)
        for m in re.finditer(r'GM\.core\.'+name+r'\s*=', s):
            found.append(f+' (core)')
    print(f"  GM.{name}: {found if found else 'НЕ ОПРЕДЕЛЁН'}")

print()
print("="*70)
print("2. GM.core.* — что публикует index.html")
print("="*70)
for m in re.finditer(r'GM\.core\.([A-Za-z0-9_$]+)\s*=\s*([A-Za-z0-9_$]+)', html):
    print(f"  GM.core.{m.group(1)} = {m.group(2)}")

print()
print("="*70)
print("3. GM.settings.* — что публикует gym-settings.js")
print("="*70)
src = js['gym-settings.js']
i = src.find('GM.settings = {')
if i>=0:
    j = src.find('{', i); start=j; depth=0
    while j < len(src):
        if src[j]=='{': depth+=1
        elif src[j]=='}':
            depth-=1
            if depth==0: break
        j+=1
    body = src[start:j+1]
    keys = re.findall(r'(?:^|[\s,{])([A-Za-z0-9_$]+)\s*[:(]', body)
    print("  Ключи:", sorted(set(keys)))

print()
print("="*70)
print("4. GM.timers.* — что публикует gym-timers.js")
print("="*70)
src = js['gym-timers.js']
i = src.find('GM.timers = {')
if i>=0:
    j = src.find('{', i); start=j; depth=0
    while j < len(src):
        if src[j]=='{': depth+=1
        elif src[j]=='}':
            depth-=1
            if depth==0: break
        j+=1
    body = src[start:j+1]
    keys = re.findall(r'(?:^|[\s,{])([A-Za-z0-9_$]+)\s*[:(]', body)
    print("  Ключи:", sorted(set(keys)))

print()
print("="*70)
print("5. GM.ui.init — вызывается ли?")
print("="*70)
for f, s in list(js.items()) + [('index.html', html)]:
    for m in re.finditer(r'GM\.ui\.init\s*\(', s):
        print(f"  вызов в {f}")
    for m in re.finditer(r'GM\.ui\.init\s*=', s):
        print(f"  определение в {f}")

print()
print("="*70)
print("6. GM.ui._selExercise / _checkinDraft — объявлены?")
print("="*70)
for name in ['_selExercise','_checkinDraft']:
    for f, s in list(js.items()) + [('index.html', html)]:
        for m in re.finditer(r'GM\.ui\.'+name+r'\s*=', s):
            print(f"  GM.ui.{name} = ... в {f}")
