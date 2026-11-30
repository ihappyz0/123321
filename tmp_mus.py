import re
s = open('index.html', encoding='utf-8').read()
i = s.find('id="view-muscles"')
if i < 0:
    print('NOT FOUND')
else:
    start = s.rfind('<section', 0, i)
    end = s.find('</section>', i)
    print(s[start:end + 10])
