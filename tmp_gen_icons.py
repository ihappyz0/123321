"""Генерация PNG-иконок PWA без внешних зависимостей (zlib + struct).
Рисует тот же мотив, что и resources/icon.svg: тёмный фон, скруглённый
квадрат, градиентная молния. Чистый растеризатор с суперсэмплингом.
"""
import zlib, struct, math, os

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'icons')
os.makedirs(OUT, exist_ok=True)

BG_TOP = (0x0b, 0x0f, 0x19)
BG_BOT = (0x14, 0x1b, 0x2d)
CARD = (0x14, 0x1b, 0x2d)
CARD_STROKE = (0x2b, 0x3a, 0x5c)
BOLT_A = (0xc4, 0xb5, 0xfd)
BOLT_B = (0x8b, 0x5c, 0xf6)
BOLT_C = (0x2d, 0xd4, 0xbf)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def bolt_color(t):
    """Градиент молнии: фиолетовый -> бирюзовый по диагонали."""
    if t < 0.5:
        return lerp(BOLT_A, BOLT_B, t / 0.5)
    return lerp(BOLT_B, BOLT_C, (t - 0.5) / 0.5)


# Молния в координатах viewBox 1024 (из resources/icon.svg)
BOLT = [(556, 236), (336, 560), (488, 560), (452, 788), (692, 448), (532, 448)]


def point_in_poly(x, y, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def rounded_rect_hit(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    dx = x - cx
    dy = y - cy
    return dx * dx + dy * dy <= r * r


def render(size, maskable=False):
    """Возвращает список строк RGB-пикселей."""
    SS = 3  # суперсэмплинг 3x3
    scale = 1024.0 / size
    # Для maskable-safe зоны уменьшаем содержимое до 80%
    inset = 0.10 if maskable else 0.0
    rows = []
    for py in range(size):
        row = bytearray()
        for px in range(size):
            acc = [0, 0, 0]
            for sy in range(SS):
                for sx in range(SS):
                    fx = (px + (sx + 0.5) / SS) * scale
                    fy = (py + (sy + 0.5) / SS) * scale
                    # нормализуем в 0..1024 с учётом maskable-полей
                    if maskable:
                        fx = (fx - 1024 * inset) / (1 - 2 * inset)
                        fy = (fy - 1024 * inset) / (1 - 2 * inset)
                    col = sample(fx, fy)
                    acc[0] += col[0]
                    acc[1] += col[1]
                    acc[2] += col[2]
            n = SS * SS
            row += bytes((acc[0] // n, acc[1] // n, acc[2] // n))
        rows.append(bytes(row))
    return rows


def sample(x, y):
    # фон: вертикальный градиент
    t = max(0.0, min(1.0, y / 1024.0))
    col = lerp(BG_TOP, BG_BOT, t)

    # мягкое свечение сверху
    gx = (x - 512) / 620.0
    gy = (y - 300) / 620.0
    d = math.sqrt(gx * gx + gy * gy)
    if d < 1.0:
        glow = (1.0 - d) ** 2 * 0.45
        col = lerp(col, (0x8b, 0x5c, 0xf6), glow)

    # скруглённая карточка
    if rounded_rect_hit(x, y, 148, 148, 876, 876, 188):
        # обводка
        inner = rounded_rect_hit(x, y, 156, 156, 868, 868, 180)
        col = CARD if inner else CARD_STROKE

    # молния
    if point_in_poly(x, y, BOLT):
        bt = max(0.0, min(1.0, ((x - 336) / (692 - 336) + (y - 236) / (788 - 236)) / 2))
        col = bolt_color(bt)

    return col


def write_png(path, size, rows):
    raw = b''.join(b'\x00' + r for r in rows)

    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)
    print('written', path, len(png), 'bytes')


for size in (192, 512):
    write_png(os.path.join(OUT, 'icon-%d.png' % size), size, render(size))

# maskable-версия с безопасной зоной
write_png(os.path.join(OUT, 'icon-512-maskable.png'), 512, render(512, maskable=True))
