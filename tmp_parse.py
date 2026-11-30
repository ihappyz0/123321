import io, re, glob, sys
import esprima

def check(name, src):
    try:
        esprima.parseScript(src)
        return True, None
    except Exception as e:
        return False, e

files = sorted(glob.glob('*.js')) + sorted(glob.glob('tmp_inline_*.js'))
bad = 0
for f in files:
    src = io.open(f, encoding='utf-8-sig').read()
    ok, err = check(f, src)
    if not ok:
        bad += 1
        print('FAIL', f, '->', err)
    else:
        print('OK  ', f, len(src.splitlines()), 'строк')
print('---')
print('Всего файлов:', len(files), '| с ошибками:', bad)
