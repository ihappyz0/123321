import io, re

s = io.open('index.html', encoding='utf-8').read()
m = re.search(r'<style[^>]*>(.*?)</style>', s, re.S)
while m:
    body = m.group(1)
    if body.count('{') != body.count('}'):
        start = s[:m.start()].count('\n') + 1
        # идём по строкам блока и считаем накопленный баланс
        lines = body.split('\n')
        bal = 0
        for i, line in enumerate(lines):
            bal += line.count('{') - line.count('}')
            if bal < 0:
                print('negative at block line', start + i, ':', line[:120])
        print('final balance', bal, 'block starts at', start)
        # последние 300 символов блока
        print('TAIL:', repr(body[-300:]))
        break
    m = re.search(r'<style[^>]*>(.*?)</style>', s[m.end():], re.S)
