#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""对战地图的检查和出图工具。只需要 Python 3、numpy、Pillow。

  python map_tool.py check 地图.json            只检查，把要改的地方一条一条列出来
  python map_tool.py draw  地图.json 预览.png    检查，再画一张图：俯视、斜着看、出生点看出去、1v1 出生点看出去

单位是米：地图正中是 (0, 0)，x 往右，z 往前。A 队在后面（z 是负的）。检查的规则和游戏里一样。
"""
import json, math, re, sys
import numpy as np

W, L, BOXES, H, EDGE, FENCE = (20, 120), (20, 120), 90, (.2, 8), 1.2, 5.2
HUES = dict(crate='#c9863f', metal='#8b98a6', dark='#4d5662', light='#dfe3e6', wall='#cdbfa6', red='#c4473d', blue='#3f78c4', green='#5d9a5a', yellow='#d9b343', tree='#5b4332')
num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
clamp = lambda v, a, b: max(a, min(b, v))
pair = lambda p: isinstance(p, (list, tuple)) and len(p) > 1 and num(p[0]) and num(p[1])


def twin(m, x, z): return (-x, -z) if m['mirror'] == 'turn' else (x, -z)


def full(m):
    if m['mirror'] == 'none': return list(m['boxes'])
    out = list(m['boxes'])
    for b in m['boxes']:
        x, z = twin(m, b['x'], b['z'])
        if math.hypot(x - b['x'], z - b['z']) > .05: out.append({**b, 'x': x, 'z': z, 'c': {'red': 'blue', 'blue': 'red'}.get(b['c'], b['c'])})
    return out


def spawns(m):
    a = m['spawns']; b = m['spawns2'] if m['mirror'] == 'none' else [twin(m, *p) for p in a]
    d = [] if not m['duel'] else [m['duel'], (m['duel2'] if m['mirror'] == 'none' else twin(m, *m['duel']))]
    return a, b, d


def near(b, x, z, r): return abs(x - b['x']) < b['w'] / 2 + r and abs(z - b['z']) < b['d'] / 2 + r


def sees(all_, p, q, y=1.55):
    """站在 p 能不能看见站在 q 的人"""
    dx, dz = q[0] - p[0], q[1] - p[1]
    for b in all_:
        if b['h'] <= y: continue
        t0, t1 = 0., 1.
        for o, d, lo, hi in ((p[0], dx, b['x'] - b['w'] / 2, b['x'] + b['w'] / 2), (p[1], dz, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2)):
            if abs(d) < 1e-9:
                if o < lo or o > hi: t0 = 2
            else:
                a, c = sorted(((lo - o) / d, (hi - o) / d)); t0 = max(t0, a); t1 = min(t1, c)
        if t0 <= t1: return False
    return True


def vet(o):
    bad, note = [], []
    if not isinstance(o, dict): return None, ['最外面要是一个对象，用大括号包起来'], note
    if o.get('format') != 'apex-map-1': note.append('format 要写成 "apex-map-1"')
    s = o.get('size')
    if not pair(s): return None, ['size 要写成 [宽, 长]，单位是米'], note
    size = (clamp(s[0], *W), clamp(s[1], *L))
    if size != (s[0], s[1]): bad.append(f'size 太大或者太小：宽 {W[0]} ~ {W[1]}，长 {L[0]} ~ {L[1]}')
    X, Z = size[0] / 2, size[1] / 2
    mirror = o.get('mirror') if o.get('mirror') in ('turn', 'flip', 'none') else 'turn'
    if mirror != o.get('mirror'): note.append('mirror 只能是 turn、flip 或者 none，这里当成 turn')
    raw = o.get('boxes') if isinstance(o.get('boxes'), list) else []; boxes = []
    if len(raw) > BOXES: bad.append(f'箱子太多：{len(raw)} 个，最多 {BOXES} 个')
    for i, b in enumerate(raw[:BOXES], 1):
        if isinstance(b, list): b = dict(at=b[0:2], size=b[2:4], h=b[4] if len(b) > 4 else None, color=b[5] if len(b) > 5 else None)
        if not isinstance(b, dict) or not pair(b.get('at')) or not pair(b.get('size')) or not num(b.get('h')): bad.append(f'第 {i} 个箱子：要有 at [x, z]、size [宽, 深]、h 高，都是数字'); continue
        w, d, h = clamp(b['size'][0], .3, size[0]), clamp(b['size'][1], .3, size[1]), clamp(b['h'], *H); x, z = clamp(b['at'][0], -X, X), clamp(b['at'][1], -Z, Z); c = b.get('color')
        if (x, z) != (b['at'][0], b['at'][1]): bad.append(f'第 {i} 个箱子：放到围墙外面了。x 在 ±{X:g} 以内，z 在 ±{Z:g} 以内')
        if h != b['h']: bad.append(f'第 {i} 个箱子：高度要在 {H[0]} ~ {H[1]} 米之间')
        if not (isinstance(c, str) and (c in HUES or re.fullmatch('#[0-9a-fA-F]{6}', c))):
            if c: note.append(f'第 {i} 个箱子的颜色 {c!r} 不认识，用场景的颜色')
            c = 'wall'
        boxes.append(dict(x=round(x, 2), z=round(z, 2), w=round(w, 2), d=round(d, 2), h=round(h, 2), c=c, no=i))
    pts = lambda v: [(round(p[0], 2), round(p[1], 2)) for p in (v if isinstance(v, list) else []) if pair(p)][:8]
    one = lambda v: (pts([v]) or [None])[0]
    m = dict(name=str(o.get('name') or '没起名的地图')[:16], about=str(o.get('about') or '')[:80], size=size, mirror=mirror, boxes=boxes, spawns=pts(o.get('spawns')), duel=one(o.get('duel')), spawns2=pts(o.get('spawns2')), duel2=one(o.get('duel2')))
    if len(m['spawns']) < 5: bad.append(f'spawns 至少要五个点，现在能用的有 {len(m["spawns"])} 个')
    if not m['spawns']: m['spawns'] = [(0, -Z + 2)]
    if mirror == 'none':
        if len(m['spawns2']) < 5: bad.append('mirror 是 none 的时候，B 队的出生点 spawns2 也要写五个')
        if not m['spawns2']: m['spawns2'] = [(0, Z - 2)]
        if not m['duel2']: m['duel'] = None
    all_ = full(m); A, B, D = spawns(m)
    for n, P in (('A 队', A), ('B 队', B), ('1v1 的', D)):
        for i, (x, z) in enumerate(P, 1):
            if abs(x) > X - EDGE or abs(z) > Z - EDGE: bad.append(f'{n}第 {i} 个出生点离围墙太近，至少留 {EDGE} 米')
            hit = next((b for b in all_ if near(b, x, z, .6)), None)
            if hit: bad.append(f'{n}第 {i} 个出生点卡在箱子里（{hit["x"]:g}, {hit["z"]:g}）')
    seen = sum(sees(all_, p, q) for p in A for q in B)
    if seen: note.append(f'两队的出生点之间有 {seen} 条直线能互相看见，中间加一堵 2 米以上的墙')
    if len(D) == 2 and sees(all_, *D): note.append('1v1 的两个出生点能互相看见')
    # 走得通吗：半米一格往外找
    S = .5; nx, nz = math.ceil(size[0] / S), math.ceil(size[1] / S)
    ok = np.ones((nz, nx), bool); xs = (np.arange(nx) + .5) * S - X; zs = (np.arange(nz) + .5) * S - Z; gx, gz = np.meshgrid(xs, zs); ok &= (abs(gx) < X - .4) & (abs(gz) < Z - .4)
    for b in all_:
        if b['h'] > .45: ok &= ~((abs(gx - b['x']) < b['w'] / 2 + .42) & (abs(gz - b['z']) < b['d'] / 2 + .42))
    at = lambda p: (int(clamp((p[0] + X) // S, 0, nx - 1)), int(clamp((p[1] + Z) // S, 0, nz - 1))); went = np.zeros_like(ok); q = [at(A[0])]; went[q[0][1], q[0][0]] = True
    while q:
        i, j = q.pop()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            u, v = i + a, j + b
            if 0 <= u < nx and 0 <= v < nz and ok[v, u] and not went[v, u]: went[v, u] = True; q.append((u, v))
    if any(not went[at(p)[1], at(p)[0]] for p in [*A, *B, *D]): bad.append('有的出生点走不到，被箱子围住了。路至少留 1 米宽')
    hole = int((ok & ~went).sum())
    if hole > 12: note.append(f'有大约 {hole * S * S:.0f} 平方米的地方走不进去，看看是不是围死了')
    m['went'] = went
    return m, bad, note


# ── 出图 ──
rgb = lambda c: tuple(int(HUES.get(c, c)[i:i + 2], 16) for i in (1, 3, 5))


def scene(m, eye, yaw, pitch, fov, wide, high):
    """从 eye 看出去的画面。画家算法不可靠，这里一个点一个点比远近"""
    img = np.zeros((high, wide, 3), np.float32); img[:] = (150, 178, 205); zb = np.full((high, wide), 1e9, np.float32); f = wide / 2 / math.tan(math.radians(fov / 2)); cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    def cam(p):
        x, y, z = p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]; r = x * cy - z * sy; g = x * sy + z * cy; return (r, y * cp - g * sp, g * cp + y * sp)
    def poly(P, col):
        Q = [cam(p) for p in P]; out = []
        for a, b in zip(Q, Q[1:] + Q[:1]):
            if a[2] > .1: out.append(a)
            if (a[2] > .1) != (b[2] > .1): t = (.1 - a[2]) / (b[2] - a[2]); out.append(tuple(a[i] + (b[i] - a[i]) * t for i in range(3)))
        S = [(wide / 2 + f * x / z, high / 2 - f * y / z, 1 / z) for x, y, z in out]
        for i in range(1, len(S) - 1): tri(S[0], S[i], S[i + 1], col)
    def tri(a, b, c, col):
        x0, x1 = max(0, int(min(a[0], b[0], c[0]))), min(wide - 1, int(max(a[0], b[0], c[0])) + 1); y0, y1 = max(0, int(min(a[1], b[1], c[1]))), min(high - 1, int(max(a[1], b[1], c[1])) + 1); D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if x0 > x1 or y0 > y1 or abs(D) < 1e-9: return
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / D; v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / D; w = 1 - u - v; z = 1 / np.maximum(1e-9, u * a[2] + v * b[2] + w * c[2]); s = zb[y0:y1 + 1, x0:x1 + 1]; k = (u >= 0) & (v >= 0) & (w >= 0) & (z < s); s[k] = z[k]; img[y0:y1 + 1, x0:x1 + 1][k] = col
    X, Z = m['size'][0] / 2, m['size'][1] / 2; n = 6
    for i in range(n):
        for j in range(n): poly([(-X + 2 * X * a / n, 0, -Z + 2 * Z * b / n) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))], (190, 158, 116) if (i + j) % 2 else (182, 150, 108))
    walls = [] if eye[1] > 20 else [dict(x=0, z=s * (Z + .5), w=2 * X + 2, d=1, h=FENCE, c='red' if s > 0 else 'blue') for s in (-1, 1)] + [dict(x=s * (X + .5), z=0, w=1, d=2 * Z, h=FENCE, c='wall') for s in (-1, 1)]
    for b in full(m) + walls:
        c = np.array(rgb(b['c']), np.float32); x0, x1, z0, z1, h = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2, b['h']
        poly([(x0, h, z0), (x1, h, z0), (x1, h, z1), (x0, h, z1)], np.minimum(255, c * 1.18)); poly([(x0, 0, z0), (x1, 0, z0), (x1, h, z0), (x0, h, z0)], c * .92); poly([(x0, 0, z1), (x1, 0, z1), (x1, h, z1), (x0, h, z1)], c * .7); poly([(x0, 0, z0), (x0, 0, z1), (x0, h, z1), (x0, h, z0)], c * .8); poly([(x1, 0, z0), (x1, 0, z1), (x1, h, z1), (x1, h, z0)], c * .62)
    A, B, D = spawns(m)
    for P, c in ((A, (60, 140, 255)), (B, (255, 90, 75))):
        for x, z in P:
            if math.hypot(x - eye[0], z - eye[2]) > 1.5: poly([(x - .3, 0, z), (x + .3, 0, z), (x + .3, 1.8, z), (x - .3, 1.8, z)], c); poly([(x, 0, z - .3), (x, 0, z + .3), (x, 1.8, z + .3), (x, 1.8, z - .3)], c)
    return np.clip(img, 0, 255).astype(np.uint8)


def draw(m, out):
    from PIL import Image, ImageDraw
    s = min(26, 900 / max(m['size'])); X, Z = m['size'][0] / 2, m['size'][1] / 2; w, h = int(m['size'][0] * s) + 60, int(m['size'][1] * s) + 60; top = Image.new('RGB', (w, h), (32, 34, 38)); d = ImageDraw.Draw(top); P = lambda x, z: (w / 2 + x * s, h / 2 - z * s); d.rectangle([*P(-X, Z), *P(X, -Z)], fill=(74, 68, 58), outline=(220, 220, 220), width=2)
    for i in range(-40, 41):
        if abs(i * 5) <= X: d.line([P(i * 5, -Z), P(i * 5, Z)], fill=(88, 82, 72)); d.text((P(i * 5, -Z)[0] - 6, h - 22), str(i * 5), fill=(200, 200, 200))
        if abs(i * 5) <= Z: d.line([P(-X, i * 5), P(X, i * 5)], fill=(88, 82, 72)); d.text((4, P(0, i * 5)[1] - 6), str(i * 5), fill=(200, 200, 200))
    for b in sorted(full(m), key=lambda b: b['h']):
        a, c = P(b['x'] - b['w'] / 2, b['z'] + b['d'] / 2), P(b['x'] + b['w'] / 2, b['z'] - b['d'] / 2); d.rectangle([*a, *c], fill=rgb(b['c']), outline=(20, 20, 20)); t = f"{b['h']:g}"; x, y = P(b['x'], b['z']); d.text((x - 3 * len(t), y - 6), t, fill=(0, 0, 0), stroke_width=2, stroke_fill=(255, 255, 255))
    A, B, D = spawns(m)
    for Q, c, n in ((A, (70, 160, 255), 'A'), (B, (255, 90, 75), 'B')):
        for i, p in enumerate(Q, 1): x, y = P(*p); d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=c, outline=(0, 0, 0)); d.text((x + 8, y - 6), f'{n}{i}', fill=(255, 255, 255))
    for p, c in zip(D, ((70, 160, 255), (255, 90, 75))): x, y = P(*p); d.rectangle([x - 6, y - 6, x + 6, y + 6], outline=c, width=3); d.text((x + 8, y - 6), '1v1', fill=(255, 255, 255))
    R = 1.35 * max(m['size']); iso = Image.fromarray(scene(m, (R * .52, R * .62, -R * .62), -math.radians(40), -math.radians(38), 46, 760, 520)); a = A[0]; fp = Image.fromarray(scene(m, (a[0], 1.5, a[1]), 0, 0, 95, 760, 430)); e = D[0] if D else A[-1]; f2 = Image.fromarray(scene(m, (e[0], 1.5, e[1]), 0, 0, 95, 760, 430)); W2 = w + 770; H2 = max(h, 520 + 430 + 430 + 20); o = Image.new('RGB', (W2, H2), (20, 21, 24)); o.paste(top, (0, 0)); q = ImageDraw.Draw(o)
    for im, y, t in ((iso, 0, 'overview'), (fp, 530, 'from spawn A1'), (f2, 970, 'from the 1v1 spawn')): o.paste(im, (w + 10, y)); q.text((w + 18, y + 6), t, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    q.text((8, 6), 'top view: numbers are heights in metres. A = blue team, B = red team', fill=(255, 255, 255)); o.save(out)


def main(a):
    if len(a) < 2 or a[0] not in ('check', 'draw') or (a[0] == 'draw' and len(a) < 3): print(__doc__); return 2
    try: o = json.load(open(a[1], encoding='utf-8-sig'))
    except (OSError, ValueError) as e: print('打不开或者不是正确的 JSON：', e); return 1
    m, bad, note = vet(o)
    if m: print(f'{m["name"]}：{m["size"][0]:g} × {m["size"][1]:g} 米，写了 {len(m["boxes"])} 个箱子，一共 {len(full(m))} 个')
    if m and a[0] == 'draw': draw(m, a[2]); print('图片存在', a[2])
    for t in bad: print('要改：', t)
    for t in note: print('提醒：', t)
    print('检查全部通过' if not bad and not note else f'还有 {len(bad)} 处要改，{len(note)} 处提醒'); return 1 if bad else 0


if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
