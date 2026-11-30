import io, re
s = io.open('food-db.js', encoding='utf-8').read()
i = s.find('var FOOD')
line = s[i:i+400].split(chr(10))[2]
for pat in [r"'([a-z])',\s*\[", r"'([a-z])',\s*ALL", r"'([a-z])',\s*ALL,", r"'([a-z])',\s*ALL,\s*320"]:
    print(bool(re.search(pat, line)), pat)
print(repr(line[44:70]))
