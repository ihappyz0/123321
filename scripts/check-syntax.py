#!/usr/bin/env python3
"""Лёгкая проверка сбалансированности скобок в JS-файлах проекта.

Полноценный парсер JS здесь не нужен: задача — поймать грубые поломки
после точечных правок (незакрытая скобка, лишняя `}`), которые ломают
весь файл при загрузке. Строки, шаблонные литералы, регулярки и
комментарии пропускаются, чтобы `{` внутри строк не считались кодом.
"""
import glob
import io
import os
import sys

PAIRS = {'(': ')', '[': ']', '{': '}'}


def last_significant(src, idx):
    """Предыдущий непробельный символ до позиции idx ('' если его нет)."""
    j = idx - 1
    while j >= 0 and src[j] in ' \t\r\n':
        j -= 1
    return src[j] if j >= 0 else ''


def scan(path):
    src = io.open(path, encoding='utf-8').read()
    # HTML-файлы содержат инлайн-скрипты, а не JS целиком: прогонять их
    # через сканер бессмысленно (разметка даёт ложные «лишние скобки»).
    # Для них проверяем только содержимое тегов <script>.
    if path.lower().endswith(('.html', '.htm')):
        return scan_html_scripts(path, src)
    return scan_js(path, src)


def scan_html_scripts(path, src):
    """Проверяет каждый инлайн-<script> в HTML отдельно от разметки."""
    import re
    bad = None
    for m in re.finditer(r'<script\b([^>]*)>(.*?)</script\s*>', src, re.S | re.I):
        attrs, body = m.group(1), m.group(2)
        if re.search(r'\bsrc\s*=', attrs, re.I):
            continue  # внешний файл — проверяется отдельно
        if not body.strip():
            continue
        line0 = src.count('\n', 0, m.start(2)) + 1
        err = scan_js(path, body, line_offset=line0 - 1)
        if err and not bad:
            bad = err
    return bad


def scan_js(path, src, line_offset=0):
    stack = []
    i = 0
    n = len(src)
    line = 1 + line_offset
    state = 'code'  # code | line_comment | block_comment | sq | dq | tpl | regex
    while i < n:
        ch = src[i]
        nxt = src[i + 1] if i + 1 < n else ''
        if ch == '\n':
            line += 1
            if state == 'line_comment':
                state = 'code'
            i += 1
            continue
        if state == 'code':
            if ch == '/' and nxt == '/':
                state = 'line_comment'
                i += 2
                continue
            if ch == '/' and nxt == '*':
                state = 'block_comment'
                i += 2
                continue
            if ch == '/':
                # Регулярный литерал: /.../flags. Отличаем от деления по
                # предыдущему значимому символу.
                prev = last_significant(src, i)
                if prev == '' or prev in '(,=:[!&|?{};+-*%~^<>' or prev == 'n':
                    j = i + 1
                    in_class = False
                    ok = False
                    while j < n:
                        c = src[j]
                        if c == '\\':
                            j += 2
                            continue
                        if c == '\n':
                            break
                        if c == '[':
                            in_class = True
                        elif c == ']':
                            in_class = False
                        elif c == '/' and not in_class:
                            ok = True
                            break
                        j += 1
                    # Незакрытый до конца строки «регэксп» — это деление,
                    # а не литерал: откатываемся и обрабатываем «/» как код.
                    if not ok:
                        # «/» оказался делением. Если слева стояла открывающая
                        # скобка, значит это был не регэксп — откатываем и её,
                        # иначе стек разъедется на единицу.
                        if stack and stack[-1][1] == line and stack[-1][0] == '(':
                            stack.pop()
                        i += 1
                        continue
                    if ok:
                        j += 1
                        while j < n and (src[j].isalpha()):
                            j += 1
                        i = j
                        continue
            if ch == "'":
                state = 'sq'
                i += 1
                continue
            if ch == '"':
                state = 'dq'
                i += 1
                continue
            if ch == '`':
                state = 'tpl'
                i += 1
                continue
            if ch in PAIRS:
                stack.append((ch, line))
            elif ch in (')', ']', '}'):
                if not stack:
                    return '%s:%d лишняя закрывающая %s' % (path, line, ch)
                op, oline = stack.pop()
                if PAIRS[op] != ch:
                    return '%s:%d ожидалась %s для %s со строки %d, найдена %s' % (
                        path, line, PAIRS[op], op, oline, ch)
            i += 1
            continue
        if state == 'line_comment':
            i += 1
            continue
        if state == 'block_comment':
            if ch == '*' and nxt == '/':
                state = 'code'
                i += 2
                continue
            i += 1
            continue
        if state in ('sq', 'dq'):
            if ch == '\\':
                i += 2
                continue
            if (state == 'sq' and ch == "'") or (state == 'dq' and ch == '"'):
                state = 'code'
            i += 1
            continue
        if state == 'tpl':
            if ch == '\\':
                i += 2
                continue
            if ch == '`':
                state = 'code'
            i += 1
            continue
    if stack:
        op, oline = stack[-1]
        return '%s: незакрытая %s со строки %d' % (path, op, oline)
    return None


def expand(args):
    """Раскрывает маски (`*.js`) в список файлов.

    На Windows shell не раскрывает glob-маски — они приходят в argv как
    есть, и `io.open('*.js')` падал с OSError: Invalid argument. Здесь
    маски раскрываем сами; обычные пути оставляем как есть.
    """
    out = []
    for a in args:
        if any(c in a for c in '*?['):
            hits = sorted(glob.glob(a))
            if not hits:
                print('WARN нет файлов по маске ' + a)
            out.extend(hits)
        else:
            out.append(a)
    return out


def main(argv):
    files = expand(argv[1:])
    if not files:
        # Без аргументов проверяем весь проект: это самый частый сценарий
        # после точечных правок, и заставлять вспоминать маску незачем.
        files = sorted(glob.glob('*.js')) + sorted(glob.glob('*.html'))
        if not files:
            print('Нечего проверять: в текущей папке нет .js/.html')
            return 1
        print('Аргументы не переданы — проверяю все .js и .html в папке')
    bad = 0
    for path in files:
        if not os.path.isfile(path):
            bad += 1
            print('FAIL нет такого файла: ' + path)
            continue
        err = scan(path)
        if err:
            bad += 1
            print('FAIL ' + err)
        else:
            print('OK   ' + path)
    print('---')
    print('Проверено файлов: %d, с ошибками: %d' % (len(files), bad))
    return 1 if bad else 0


if __name__ == '__main__':
    # На Windows консоль по умолчанию cp1251/cp866 и кириллица в отчёте
    # превращается в кракозябры. Переключаем поток на UTF-8, если он это
    # поддерживает; при неудаче молча работаем как раньше.
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except (AttributeError, ValueError):
        pass
    sys.exit(main(sys.argv))
