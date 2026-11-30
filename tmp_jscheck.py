import re, sys

s = open('index.html', encoding='utf-8').read()

# Extract the big inline script (block 6)
blocks = re.findall(r'<script\b[^>]*>(.*?)</script>', s, flags=re.S)
big = max(blocks, key=len)

# Tokenizer-lite: strip strings, template literals, comments, regex-ish
def strip_noise(src):
    out = []
    i = 0
    n = len(src)
    while i < n:
        c = src[i]
        if c == '/' and i + 1 < n and src[i+1] == '/':
            j = src.find('\n', i)
            i = n if j < 0 else j
            continue
        if c == '/' and i + 1 < n and src[i+1] == '*':
            j = src.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        if c in '"\'':
            q = c
            i += 1
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            out.append('""')
            continue
        if c == '`':
            i += 1
            depth = 0
            while i < n:
                if src[i] == '\\':
                    i += 2
                    continue
                if src[i] == '`' and depth == 0:
                    i += 1
                    break
                i += 1
            out.append('``')
            continue
        out.append(c)
        i += 1
    return ''.join(out)

clean = strip_noise(big)

# balance check
pairs = {'{': '}', '(': ')', '[': ']'}
stack = []
line = 1
errors = []
for ch in clean:
    if ch == '\n':
        line += 1
    elif ch in '{([':
        stack.append((ch, line))
    elif ch in '})]':
        if not stack:
            errors.append('unexpected %s at line %d' % (ch, line))
        else:
            op, ol = stack.pop()
            if pairs[op] != ch:
                errors.append('mismatch %s(line %d) vs %s(line %d)' % (op, ol, ch, line))
if stack:
    for op, ol in stack:
        errors.append('unclosed %s opened at line %d' % (op, ol))

print('BALANCE ERRORS:', errors[:20] if errors else 'none')

# Check each new function I added is present and balanced
new_fns = ['renderPrograms', 'renderProgramWeek', 'scheduleProgram', 'programExercises',
           'renderExerciseLibrary', 'startProgram', 'previewProgram', 'saveCustomProgram',
           'startCustomProgram', 'removeCustomProgram']
for fn in new_fns:
    present = re.search(r'(?:function\s+%s\b|window\.%s\s*=)' % (fn, fn), big)
    print('%-22s %s' % (fn, 'OK' if present else 'MISSING'))

# Verify no obvious 'undefined' identifier leaks in new code
print()
print('--- sanity: window exports count ---')
print(len(set(re.findall(r'window\.([A-Za-z_$][\w$]*)\s*=', big))))
