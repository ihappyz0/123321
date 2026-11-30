import re, os, glob

ROOT = os.path.dirname(os.path.abspath(__file__))
files = [f for f in glob.glob(os.path.join(ROOT,'*.js')) if not os.path.basename(f).startswith('tmp_')]
html = open(os.path.join(ROOT,'index.html'), encoding='utf-8').read()
inline = '\n'.join(re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S))

srcs = {}
for f in files:
    srcs[os.path.basename(f)] = open(f, encoding='utf-8').read()
srcs['index.html(inline)'] = inline

alltext = '\n'.join(srcs.values()) + '\n' + html

BUILTIN = set('''if for while switch return typeof function catch alert console Number String parseInt parseFloat
Math JSON Array Object document window setTimeout setInterval clearTimeout clearInterval encodeURIComponent
decodeURIComponent confirm prompt Boolean Date Promise localStorage sessionStorage fetch requestAnimationFrame
cancelAnimationFrame isNaN isFinite Error RegExp Map Set WeakMap Symbol Intl navigator location history
CustomEvent Event Image Audio Option Blob URL FileReader FormData XMLHttpRequest WebSocket IntersectionObserver
MutationObserver ResizeObserver AbortController structuredClone queueMicrotask btoa atob escape unescape
requestIdleCallback getComputedStyle matchMedia scrollTo scrollBy open close postMessage addEventListener
removeEventListener dispatchEvent querySelector querySelectorAll getElementById getElementsByClassName
getElementsByTagName createElement createTextNode createDocumentFragment appendChild insertBefore removeChild
replaceChild cloneNode setAttribute getAttribute removeAttribute hasAttribute classList style dataset
innerHTML textContent innerText outerHTML parentNode parentElement childNodes children nextSibling
previousSibling firstChild lastChild nodeType nodeName tagName value checked disabled selected
focus blur click submit reset scrollIntoView getBoundingClientRect offsetWidth offsetHeight clientWidth
clientHeight scrollTop scrollLeft scrollWidth scrollHeight add remove toggle contains replaceWith
insertAdjacentHTML closest matches forEach map filter reduce find findIndex some every includes indexOf
lastIndexOf join split slice splice concat push pop shift unshift sort reverse keys values entries
assign freeze parse stringify from of isArray is toFixed toPrecision toString valueOf trim toLowerCase
toUpperCase replace replaceAll padStart padEnd startsWith endsWith repeat charAt charCodeAt codePointAt
normalize localeCompare getTime getFullYear getMonth getDate getDay getHours getMinutes getSeconds
getMilliseconds setTime setDate toISOString toJSON toLocaleDateString toLocaleTimeString toLocaleString
now UTC abs ceil floor round min max pow sqrt random sign trunc log exp PI E LN2 LN10
then catch finally resolve reject all race allSettled any bind call apply test exec match matchAll
search has ownProperty isPrototypeOf propertyIsEnumerable defineProperty getOwnPropertyNames
createEntries fromEntries groupBy toSorted toReversed toSpliced with at flat flatMap fill copyWithin
findLast findLastIndex hasOwn getRandomValues vibrate canPlayType play pause load
'''.split())

# collect defined names
defined = set()
for name, src in srcs.items():
    defined |= set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', src))
    defined |= set(re.findall(r'(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=', src))
    defined |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*:\s*(?:function|\()', src))
    defined |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*:\s*async\s*function', src))
    defined |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', src))
    defined |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*=\s*function', src))
    defined |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*=\s*\([^)]*\)\s*=>', src))
    defined |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*=\s*async\s*\(', src))
    # destructuring / params
    defined |= set(re.findall(r'\(\s*([A-Za-z_$][\w$]*)\s*[,)]', src))
    defined |= set(re.findall(r'function\s*[\w$]*\s*\(([^)]*)\)', src) and [] or [])

# params of functions
for name, src in srcs.items():
    for m in re.finditer(r'function\s*[\w$]*\s*\(([^)]*)\)', src):
        for p in m.group(1).split(','):
            p = p.strip().split('=')[0].strip()
            if re.match(r'^[A-Za-z_$][\w$]*$', p): defined.add(p)
    for m in re.finditer(r'\(([^)]*)\)\s*=>', src):
        for p in m.group(1).split(','):
            p = p.strip().split('=')[0].strip()
            if re.match(r'^[A-Za-z_$][\w$]*$', p): defined.add(p)
    for m in re.finditer(r'([A-Za-z_$][\w$]*)\s*=>', src):
        defined.add(m.group(1))
    # var declarations anywhere
    defined |= set(re.findall(r'\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)', src))

print('defined names:', len(defined))

# find calls
problems = []
for name, src in srcs.items():
    for i, line in enumerate(src.split('\n'), 1):
        if re.match(r'\s*(//|\*)', line): continue
        for m in re.finditer(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(', line):
            fn = m.group(1)
            if fn in BUILTIN or fn in defined: continue
            problems.append((name, i, fn, line.strip()[:120]))

print('='*70)
print('POSSIBLY UNDEFINED CALLS:')
seen = set()
for p in problems:
    key = (p[0], p[2])
    if key in seen: continue
    seen.add(key)
    print(f'  {p[0]}:{p[1]}  {p[2]}()   | {p[3]}')
if not problems: print('  NONE')
