import re

p = 'gym-ui.js'
s = open(p, encoding='utf-8').read()

s = re.sub(
    r"if \(typeof global\.renderAll === 'function'\) global\.renderAll\(\);",
    "var _ra = coreFn('renderAll'); if (_ra) _ra();",
    s)
s = re.sub(
    r"if \(typeof global\.renderRecovery === 'function'\) \{ try \{ global\.renderRecovery\(\); \} catch \(e\) \{\} \}",
    "var _rr = coreFn('renderRecovery'); if (_rr) { try { _rr(); } catch (e) {} }",
    s)
s = re.sub(
    r"\(typeof global\.renderWorkout === 'function' \? global\.renderWorkout : null\)",
    "coreFn('renderWorkout')",
    s)

open(p, 'w', encoding='utf-8').write(s)

print('renderAll left:', len(re.findall(r'global\.renderAll', s)))
print('renderRecovery left:', len(re.findall(r'global\.renderRecovery', s)))
print('renderWorkout left:', len(re.findall(r'global\.renderWorkout', s)))
print('coreFn uses:', len(re.findall(r'coreFn\(', s)))
