import io, re

h = io.open('index.html', encoding='utf-8').read()
styles = re.findall(r'<style[^>]*>(.*?)</style>', h, re.S)
s = styles[2]
# найти позицию дисбаланса
bal = 0
lines = s.split('\n')
for n, line in enumerate(lines, 1):
    before = bal
    bal += line.count('{') - line.count('}')
    if before == 0 and bal != 0:
        pass
print('final', bal)
# печатаем последние 40 строк блока
for n, line in enumerate(lines[-45:], len(lines) - 44):
    print(n, line[:160])
