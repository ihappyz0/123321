import io, re, sys, os, glob
sys.stdout.reconfigure(encoding='utf-8')

html = io.open('index.html', encoding='utf-8-sig').read()
L = html.splitlines()

# --- 1. id в разметке ---
ids = set(re.findall(r'\bid\s*=\s*["\']([^"\']+)["\']', html))
# id, создаваемые динамически в JS
js_files = [f for f in glob.glob('*.js') if not f.startswith('tmp_')]
js_src = '\n'.join(io.open(f, encoding='utf-8-sig').read() for f in js_files)
dyn_ids = set(re.findall(r'\.id\s*=\s*["\']([^"\']+)["\']', js_src))
dyn_ids |= set(re.findall(r'id\s*=\s*["\']([A-Za-z][\w-]*)["\']', js_src))
all_ids = ids | dyn_ids

print('=== 1. getElementById на несуществующие id ===')
bad = 0
for f in ['index.html'] + js_files:
    src = io.open(f, encoding='utf-8-sig').read()
    for m in re.finditer(r'getElementById\(\s*["\']([^"\']+)["\']\s*\)', src):
        if m.group(1) not in all_ids:
            line = src[:m.start()].count('\n') + 1
            print('   %-20s:%d  #%s' % (f, line, m.group(1)))
            bad += 1
print('   итого:', bad)

print()
print('=== 2. querySelector("#id") на несуществующие id ===')
bad2 = 0
for f in ['index.html'] + js_files:
    src = io.open(f, encoding='utf-8-sig').read()
    for m in re.finditer(r'querySelector(?:All)?\(\s*["\']#([A-Za-z][\w-]*)["\']', src):
        if m.group(1) not in all_ids:
            line = src[:m.start()].count('\n') + 1
            print('   %-20s:%d  #%s' % (f, line, m.group(1)))
            bad2 += 1
print('   итого:', bad2)

print()
print('=== 3. href="#id" на несуществующие якоря ===')
bad3 = 0
for m in re.finditer(r'href\s*=\s*["\']#([A-Za-z][\w-]*)["\']', html):
    if m.group(1) not in all_ids:
        line = html[:m.start()].count('\n') + 1
        print('   index.html:%d  #%s' % (line, m.group(1)))
        bad3 += 1
print('   итого:', bad3)

print()
print('=== 4. inline-обработчики на несуществующие функции ===')
# собираем все объявленные функции: function X(, X = function, window.X =
declared = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)\s*\(', html + '\n' + js_src))
declared |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*function', html + '\n' + js_src))
declared |= set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', html + '\n' + js_src))
declared |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*:\s*function', html + '\n' + js_src))
declared |= set(re.findall(r'([A-Za-z_$][\w$]*)\s*=\s*\([^)]*\)\s*=>', html + '\n' + js_src))
declared |= set(re.findall(r'(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*\(?[^=;]*?\)?\s*=>', html + '\n' + js_src))
BUILTIN = {'alert','confirm','prompt','print','open','close','focus','blur','scrollTo','history','location','event','this','return','void','setTimeout','clearTimeout','stopPropagation','preventDefault','toggle','remove','add','classList','style','value','textContent','innerHTML','click','submit','reset','play','pause','load','reload','back','forward','go','postMessage','requestFullscreen','exitFullscreen','showModal','closeModal','navigator','console','JSON','Object','Array','Math','Date','Number','String','Boolean','parseInt','parseFloat','isNaN','encodeURIComponent','decodeURIComponent','fetch','localStorage','sessionStorage','document','window','self','top','parent','frames','name','status','length','item','namedItem','getItem','setItem','removeItem','clear','key','keys','values','entries','forEach','map','filter','reduce','find','findIndex','some','every','includes','indexOf','slice','splice','concat','join','split','trim','toLowerCase','toUpperCase','replace','match','test','exec','apply','call','bind','then','catch','finally','resolve','reject','all','race','assign','freeze','create','defineProperty','getOwnPropertyNames','stringify','parse','now','random','round','floor','ceil','abs','min','max','pow','sqrt','sign','trunc','hypot','log','exp','sin','cos','tan','atan2','PI','E','LN2','LN10','LOG2E','LOG10E','SQRT2','SQRT1_2','EPSILON','MAX_SAFE_INTEGER','MIN_SAFE_INTEGER','MAX_VALUE','MIN_VALUE','POSITIVE_INFINITY','NEGATIVE_INFINITY','NaN','isInteger','isFinite','isSafeInteger','fromCharCode','fromCodePoint','charCodeAt','codePointAt','padStart','padEnd','repeat','startsWith','endsWith','at','flat','flatMap','sort','reverse','fill','copyWithin','lastIndexOf','toFixed','toPrecision','toExponential','toString','valueOf','toLocaleString','toLocaleDateString','toLocaleTimeString','toISOString','getTime','getFullYear','getMonth','getDate','getDay','getHours','getMinutes','getSeconds','getMilliseconds','getTimezoneOffset','setTime','setFullYear','setMonth','setDate','setHours','setMinutes','setSeconds','setMilliseconds','toJSON','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','isArray','from','of','constructor','prototype','__proto__','has','delete','set','get','size','addEventListener','removeEventListener','dispatchEvent','querySelector','querySelectorAll','getElementById','getElementsByClassName','getElementsByTagName','createElement','createTextNode','createDocumentFragment','appendChild','insertBefore','removeChild','replaceChild','cloneNode','contains','matches','closest','getAttribute','setAttribute','removeAttribute','hasAttribute','toggleAttribute','dataset','children','childNodes','parentNode','parentElement','nextSibling','previousSibling','nextElementSibling','previousElementSibling','firstChild','firstElementChild','lastChild','lastElementChild','offsetWidth','offsetHeight','offsetTop','offsetLeft','clientWidth','clientHeight','scrollWidth','scrollHeight','scrollTop','scrollLeft','getBoundingClientRect','getClientRects','scrollIntoView','animate','getComputedStyle','requestAnimationFrame','cancelAnimationFrame','requestIdleCallback','cancelIdleCallback','matchMedia','addListener','removeListener','addEventListener','on','off','emit','trigger','once','off','onload','onerror','onclick','onsubmit','onchange','oninput','onkeydown','onkeyup','onfocus','onblur','onmouseover','onmouseout','onmousedown','onmouseup','onmousemove','ontouchstart','ontouchend','ontouchmove','onpointerdown','onpointerup','onpointermove','onscroll','onresize','onhashchange','onpopstate','onmessage','onopen','onclose','onstorage','ononline','onoffline','onbeforeinstallprompt','onappinstalled','onvisibilitychange','onreadystatechange','onDOMContentLoaded','onloadend','onprogress','onabort','ontimeout','onupgradeneeded','onsuccess','onblocked','oncomplete','onstatechange','onplaying','onpause','onended','oncanplay','onloadedmetadata','ondurationchange','onvolumechange','onseeking','onseeked','onwaiting','onstalled','onsuspend','onratechange','onencrypted','onwaitingforkey','onkeystatuseschange','onenterpictureinpicture','onleavepictureinpicture','onresize','onfullscreenchange','onfullscreenerror','onwebkitanimationend','onanimationend','onanimationstart','onanimationiteration','ontransitionend','ontransitionstart','ontransitionrun','ontransitioncancel','oncopy','oncut','onpaste','onselect','onselectionchange','oncontextmenu','ondblclick','ondrag','ondragend','ondragenter','ondragleave','ondragover','ondragstart','ondrop','onwheel','onauxclick','onpointercancel','onpointerenter','onpointerleave','onpointerover','onpointerout','ongotpointercapture','onlostpointercapture','onbeforeinput','oncompositionstart','oncompositionupdate','oncompositionend','oninvalid','onsearch','onreset','onformdata','onsubmit','onbeforetoggle','ontoggle','onbeforematch','onbeforexrselect','oncontentvisibilityautostatechange','onbeforeprint','onafterprint','onbeforeunload','onhashchange','onlanguagechange','onmessageerror','onrejectionhandled','onunhandledrejection','onpageshow','onpagehide','onfreeze','onresume','ondevicemotion','ondeviceorientation','ondeviceorientationabsolute','onabsolutedeviceorientation','oncompassneedscalibration','onuserproximity','onuseridle','onuseridlechange','onbeforeinput','onbeforetoggle','onbeforematch','onbeforexrselect','oncontentvisibilityautostatechange','onbeforeprint','onafterprint','onbeforeunload','onhashchange','onlanguagechange','onmessageerror','onrejectionhandled','onunhandledrejection','onpageshow','onpagehide','onfreeze','onresume','ondevicemotion','ondeviceorientation','ondeviceorientationabsolute','onabsolutedeviceorientation','oncompassneedscalibration','onuserproximity','onuseridle','onuseridlechange'}
bad4 = 0
seen = set()
for m in re.finditer(r'\bon(?:click|change|input|submit|keydown|keyup|blur|focus|mouseover|mouseout|touchstart|touchend|pointerdown|pointerup|load|error)\s*=\s*["\']([^"\']+)["\']', html):
    body = m.group(1)
    for fm in re.finditer(r'([A-Za-z_$][\w$]*)\s*\(', body):
        fn = fm.group(1)
        if fn in BUILTIN or fn in declared:
            continue
        key = (fn, m.start())
        if key in seen:
            continue
        seen.add(key)
        line = html[:m.start()].count('\n') + 1
        print('   index.html:%d  %s(...)  -> %s' % (line, fn, body[:70]))
        bad4 += 1
print('   итого:', bad4)
