#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""对战地图的检查和出图工具。只需要 Python 3、numpy、Pillow。

  python map_tool.py check 地图.json            只检查，把要改的地方一条一条列出来
  python map_tool.py draw  地图.json 预览.png    检查，再画一张图：俯视、斜着看、出生点看出去、1v1 出生点看出去

单位是米：地图正中是 (0, 0)，x 往右，z 往前。A 队在后面（z 是负的）。
支持悬空实心层（y: [底, 顶] 或 y0 + h）、斜坡（ramp: "+x"|"-x"|"+z"|"-z", h0）、围墙高度（fence）与 3D 出生点（[x, z, y]）。检查规则与游戏内一致。
"""
import json, math, re, sys
from collections import deque
import numpy as np

W, L, BOXES, DECO, MARKS, H, EDGE, FENCE = (20, 120), (20, 120), 400, 160, 12, (.2, 16), 1.2, 5.2
HUES = dict(crate='#c9863f', metal='#8b98a6', dark='#4d5662', light='#dfe3e6', wall='#cdbfa6', red='#c4473d', blue='#3f78c4', green='#5d9a5a', yellow='#d9b343', tree='#5b4332')
RAMPS = ('+x', '-x', '+z', '-z')
num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
clamp = lambda v, a, b: max(a, min(b, v))
pair = lambda p: isinstance(p, (list, tuple)) and len(p) > 1 and num(p[0]) and num(p[1])


def twin(m, x, z): return (-x, -z) if m['mirror'] == 'turn' else (x, -z)


def flip_ramp(r, mirror):
    if not r: return ''
    if mirror == 'turn': return {'+x': '-x', '-x': '+x', '+z': '-z', '-z': '+z'}[r]
    return {'+z': '-z', '-z': '+z'}.get(r, r)


def full(m):
    if m['mirror'] == 'none': return list(m['boxes'])
    out = list(m['boxes'])
    for b in m['boxes']:
        x, z = twin(m, b['x'], b['z'])
        if math.hypot(x - b['x'], z - b['z']) > .05:
            out.append({**b, 'x': x, 'z': z, 'r': flip_ramp(b['r'], m['mirror']), 'c': {'red': 'blue', 'blue': 'red'}.get(b['c'], b['c'])})
    return out


def full_deco(m):
    if m['mirror'] == 'none': return list(m.get('deco', []))
    out = []
    for b in m.get('deco', []):
        out.append(b)
        x, z = twin(m, b['x'], b['z'])
        if math.hypot(x - b['x'], z - b['z']) > .05: out.append({**b, 'x': x, 'z': z})
    return out


def spawns(m):
    a = m['spawns']
    if m['mirror'] == 'none':
        b = m['spawns2']
        d = [] if not m['duel'] else [m['duel'], m['duel2']]
    else:
        b = [(*twin(m, p[0], p[1]), p[2]) for p in a]
        d = [] if not m['duel'] else [m['duel'], (*twin(m, m['duel'][0], m['duel'][1]), m['duel'][2])]
    return a, b, d


def box_top(b, x, z):
    r = b['r']
    if not r: return b['h']
    x0, x1 = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2
    z0, z1 = b['z'] - b['d'] / 2, b['z'] + b['d'] / 2
    if r == '+x': t = (x - x0) / max(1e-6, x1 - x0)
    elif r == '-x': t = (x1 - x) / max(1e-6, x1 - x0)
    elif r == '+z': t = (z - z0) / max(1e-6, z1 - z0)
    else: t = (z1 - z) / max(1e-6, z1 - z0)
    return b['h0'] + (b['h'] - b['h0']) * clamp(t, 0., 1.)


def floor_m(all_, x, z, lim=1e6):
    f = 0.
    for b in all_:
        if abs(x - b['x']) > b['w'] / 2 + .15 or abs(z - b['z']) > b['d'] / 2 + .15: continue
        t = box_top(b, x, z)
        if t <= lim + .55 and t > f: f = t
    return f


def seg_box(ox, oy, oz, dx, dy, dz, b):
    t0, t1 = 0., 1.
    x0, x1 = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2
    y0, y1 = b['y0'], b['h']
    z0, z1 = b['z'] - b['d'] / 2, b['z'] + b['d'] / 2
    for o, d, lo, hi in ((ox, dx, x0, x1), (oy, dy, y0, y1), (oz, dz, z0, z1)):
        if abs(d) < 1e-9:
            if o < lo or o > hi: return 2.
        else:
            a, c = sorted(((lo - o) / d, (hi - o) / d))
            t0 = max(t0, a); t1 = min(t1, c)
            if t0 > t1: return 2.
    r = b['r']
    if not r: return t0
    is_x = r[1] == 'x'
    u0, du = (ox, dx) if is_x else (oz, dz)
    s0, s1 = (x0, x1) if is_x else (z0, z1)
    k = (y1 - b['h0']) / max(1e-6, s1 - s0)
    pos = r[0] == '+'
    f0 = oy - (b['h0'] + k * ((u0 - s0) if pos else (s1 - u0)))
    df = dy - (k * du if pos else -k * du)
    if abs(df) < 1e-9: return 2. if f0 > 0 else t0
    tp = -f0 / df
    if df > 0: t1 = min(t1, tp)
    else: t0 = max(t0, tp)
    return 2. if t0 > t1 else t0


def sees(all_, p, q):
    """站在 p 能不能看见站在 q 的人"""
    py = floor_m(all_, p[0], p[1], p[2] if p[2] is not None else 1e6) + 1.55
    qy = floor_m(all_, q[0], q[1], q[2] if q[2] is not None else 1e6) + 1.55
    dx, dy, dz = q[0] - p[0], qy - py, q[1] - p[1]
    return not any(seg_box(p[0], py, p[1], dx, dy, dz, b) <= 1. for b in all_)


def check_nav(all_, size, pts):
    """2.5D 多层连通性检查，与游戏内 Nav 一致（支持立交桥与斜坡）"""
    S, R, UP, HEAD = .5, .43, .53, 1.58
    X, Z = size[0] / 2, size[1] / 2
    nx, nz = math.ceil(size[0] / S), math.ceil(size[1] / S)
    n = nx * nz
    has_air = [False] * n
    by_cell = {}

    def over(b, r):
        i0 = max(0, math.ceil((b['x'] - b['w'] / 2 - r + X) / S - .5))
        i1 = min(nx - 1, math.floor((b['x'] + b['w'] / 2 + r + X) / S - .5))
        j0 = max(0, math.ceil((b['z'] - b['d'] / 2 - r + Z) / S - .5))
        j1 = min(nz - 1, math.floor((b['z'] + b['d'] / 2 + r + Z) / S - .5))
        return range(i0, i1 + 1), range(j0, j1 + 1)

    for b in all_:
        if b['y0'] > .03:
            ri, rj = over(b, R)
            for j in rj:
                row = j * nx
                for i in ri: has_air[row + i] = True
    # 快速单层数组 + 悬空格多层列表
    H0 = [0.] * n
    ok0 = [True] * n
    ceil0 = [1e9] * n
    for j in range(nz):
        cz = (j + .5) * S - Z
        if abs(cz) >= Z - .4:
            for i in range(nx): ok0[j * nx + i] = False
        else:
            for i in range(nx):
                if abs((i + .5) * S - X) >= X - .4: ok0[j * nx + i] = False
    for b in all_:
        ri, rj = over(b, R)
        if b['y0'] > .03:
            for j in rj:
                row = j * nx
                for i in ri: by_cell.setdefault(row + i, []).append(b)
        else:
            ri5, rj5 = over(b, .13)
            for j in rj5:
                cz = (j + .5) * S - Z; row = j * nx
                for i in ri5:
                    c = row + i
                    if has_air[c]: continue
                    h = box_top(b, (i + .5) * S - X, cz)
                    if h > H0[c]: H0[c] = h
            for j in rj:
                row = j * nx
                for i in ri:
                    c = row + i
                    if has_air[c]: by_cell.setdefault(c, []).append(b)
    for b in all_:
        if b['y0'] > .03: continue
        ri, rj = over(b, R)
        x0, x1, z0, z1 = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2
        for j in rj:
            cz = (j + .5) * S - Z; row = j * nx
            for i in ri:
                c = row + i
                if has_air[c] or not ok0[c]: continue
                cx = (i + .5) * S - X
                top = box_top(b, clamp(cx, x0, x1), clamp(cz, z0, z1)) if b['r'] else b['h']
                if top > H0[c] + UP: ok0[c] = False
    exH, exOk, exCeil, exAt, up = [], [], [], [], {}
    for c, L in by_cell.items():
        if not ok0[c]: continue
        i, j = c % nx, c // nx
        cx, cz = (i + .5) * S - X, (j + .5) * S - Z
        ys = [0.]
        for b in L:
            if abs(cx - b['x']) <= b['w'] / 2 + .13 and abs(cz - b['z']) <= b['d'] / 2 + .13:
                ys.append(box_top(b, cx, cz))
        ys.sort()
        valid = []
        for y in ys:
            if valid and y - valid[-1][0] < .15: continue
            blocked, cl = False, 1e9
            for b in L:
                x0, x1, z0, z1 = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2
                top = box_top(b, clamp(cx, x0, x1), clamp(cz, z0, z1)) if b['r'] else b['h']
                if top > y + UP and b['y0'] < y + HEAD: blocked = True; break
                if b['y0'] >= y + HEAD and b['y0'] < cl and abs(cx - b['x']) <= b['w'] / 2 + .25 and abs(cz - b['z']) <= b['d'] / 2 + .25:
                    cl = b['y0']
            if not blocked: valid.append((y, cl))
        if not valid: ok0[c] = False; continue
        H0[c], ceil0[c] = valid[0]
        if len(valid) > 1:
            ids = []
            for y, cl in valid[1:]:
                ids.append(n + len(exH)); exH.append(y); exOk.append(True); exCeil.append(cl); exAt.append(c)
            up[c] = ids
    H_all = H0 + exH; ok_all = ok0 + exOk; ceil_all = ceil0 + exCeil
    total = len(H_all)

    def step_ok(k, m):
        if not ok_all[m] or H_all[m] > H_all[k] + UP: return False
        if H_all[k] - H_all[m] > UP and H_all[k] >= ceil_all[m] - .25: return False
        if H_all[m] - H_all[k] > 0 and H_all[m] >= ceil_all[k] - .25: return False
        return True

    def cell_of(k): return k if k < n else exAt[k - n]

    def find_cell(px, pz, py):
        I = int(clamp((px + X) // S, 0, nx - 1)); J = int(clamp((pz + Z) // S, 0, nz - 1))
        best, bd = -1, 1e9
        for r in range(6):
            if best >= 0 and r * S > bd + S: break
            for j in range(max(0, J - r), min(nz, J + r + 1)):
                for i in range(max(0, I - r), min(nx, I + r + 1)):
                    if max(abs(i - I), abs(j - J)) != r: continue
                    c = j * nx + i
                    for k in ([c] + up.get(c, [])):
                        if not ok_all[k]: continue
                        d = math.hypot(i - I, j - J) * S + abs(H_all[k] - py) * 1.5
                        if d < bd: bd = d; best = k
        return best

    start = find_cell(*pts[0])
    if start < 0: return False, 0
    went = [False] * total; went[start] = True; q = deque([start])
    while q:
        k = q.popleft(); c = cell_of(k); i = c % nx
        for nc in (c - 1 if i > 0 else -1, c + 1 if i < nx - 1 else -1, c - nx, c + nx):
            if nc < 0 or nc >= n: continue
            if not went[nc] and step_ok(k, nc): went[nc] = True; q.append(nc)
            for m in up.get(nc, ()):
                if not went[m] and step_ok(k, m): went[m] = True; q.append(m)
    all_ok = all((k := find_cell(*p)) >= 0 and went[k] for p in pts)
    return all_ok, sum(1 for k in range(n) if ok_all[k] and not went[k] and H_all[k] <= UP)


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
        if isinstance(b, list):
            b = dict(at=b[0:2], size=b[2:4], h=b[4] if len(b) > 4 else None, color=b[5] if len(b) > 5 else None,
                     y0=b[6] if len(b) > 6 else 0, ramp=b[7] if len(b) > 7 else '', h0=b[8] if len(b) > 8 else None)
        has_y = isinstance(b, dict) and pair(b.get('y'))
        raw_y0 = b['y'][0] if has_y else (b.get('y0') if isinstance(b, dict) and num(b.get('y0')) else 0)
        raw_h = b['y'][1] if has_y else (b.get('h') if isinstance(b, dict) else None)
        if not isinstance(b, dict) or not pair(b.get('at')) or not pair(b.get('size')) or not num(raw_h):
            bad.append(f'第 {i} 个箱子：要有 at [x, z]、size [宽, 深]、h 高（或 y [底, 顶]），都是数字'); continue
        w, d = clamp(b['size'][0], .2, size[0]), clamp(b['size'][1], .2, size[1])
        y0 = clamp(raw_y0, 0., H[1] - .15)
        h = clamp(raw_h, max(H[0], y0 + .15), H[1])
        x, z = clamp(b['at'][0], -X, X), clamp(b['at'][1], -Z, Z)
        c = b.get('color')
        if (x, z) != (b['at'][0], b['at'][1]): bad.append(f'第 {i} 个箱子：放到围墙外面了。x 在 ±{X:g} 以内，z 在 ±{Z:g} 以内')
        if raw_h < H[0] or raw_h > H[1] or raw_y0 < 0 or raw_y0 >= raw_h: bad.append(f'第 {i} 个箱子：高度要在 {H[0]} ~ {H[1]} 米之间')
        r = b.get('ramp') if isinstance(b.get('ramp'), str) and b.get('ramp') in RAMPS else ''
        h0 = clamp(b['h0'] if num(b.get('h0')) else y0, y0, h - .05) if r else y0
        if not (isinstance(c, str) and (c in HUES or re.fullmatch('#[0-9a-fA-F]{6}', c))):
            if c: note.append(f'第 {i} 个箱子的颜色 {c!r} 不认识，用场景的颜色')
            c = 'wall'
        boxes.append(dict(x=round(x, 2), z=round(z, 2), w=round(w, 2), d=round(d, 2), y0=round(y0, 2), h=round(h, 2), r=r, h0=round(h0, 2), c=c, no=i))
    pts = lambda v: [(round(p[0], 2), round(p[1], 2), round(clamp(p[2], 0, H[1]), 2) if len(p) > 2 and num(p[2]) else None) for p in (v if isinstance(v, list) else []) if pair(p)][:8]
    one = lambda v: (pts([v]) or [None])[0]
    deco = []
    for i, q in enumerate((o.get('deco') if isinstance(o.get('deco'), list) else [])[:DECO], 1):
        if not isinstance(q, dict) or not (pair(q.get('at')) and pair(q.get('size')) and pair(q.get('y'))):
            note.append(f'第 {i} 个装饰写得不对，没有放进来'); continue
        y0 = clamp(q['y'][0], 2.8, 24); y1 = clamp(q['y'][1], y0 + .05, 28)
        c = q.get('color') if isinstance(q.get('color'), str) and (q.get('color') in HUES or re.fullmatch('#[0-9a-fA-F]{6}', q.get('color'))) else 'metal'
        deco.append(dict(x=round(clamp(q['at'][0], -X, X), 2), z=round(clamp(q['at'][1], -Z, Z), 2), w=round(clamp(q['size'][0], .1, size[0]), 2), d=round(clamp(q['size'][1], .1, size[1]), 2), y=(round(y0, 2), round(y1, 2)), c=c))
    marks = []
    for q in (o.get('marks') if isinstance(o.get('marks'), list) else [])[:MARKS]:
        if isinstance(q, list) and len(q) >= 3 and isinstance(q[0], str) and re.fullmatch('[AB0-9]{1,2}', q[0]) and num(q[1]) and num(q[2]):
            marks.append((q[0], round(clamp(q[1], -X, X), 2), round(clamp(q[2], -Z, Z), 2), clamp(q[3], 1, 8) if len(q) > 3 and num(q[3]) else 3.5, round(clamp(q[4], 0, H[1]), 2) if len(q) > 4 and num(q[4]) else None))
    fence = round(clamp(o['fence'], FENCE, H[1]), 2) if num(o.get('fence')) else FENCE
    m = dict(name=str(o.get('name') or '没起名的地图')[:16], about=str(o.get('about') or '')[:80], size=size, mirror=mirror, fence=fence, boxes=boxes, deco=deco, marks=marks, spawns=pts(o.get('spawns')), duel=one(o.get('duel')), spawns2=pts(o.get('spawns2')), duel2=one(o.get('duel2')))
    if len(m['spawns']) < 5: bad.append(f'spawns 至少要五个点，现在能用的有 {len(m["spawns"])} 个')
    if not m['spawns']: m['spawns'] = [(0, -Z + 2, None)]
    if mirror == 'none':
        if len(m['spawns2']) < 5: bad.append('mirror 是 none 的时候，B 队的出生点 spawns2 也要写五个')
        if not m['spawns2']: m['spawns2'] = [(0, Z - 2, None)]
        if not m['duel2']: m['duel'] = None
    all_ = full(m); A, B, D = spawns(m)
    for n, P in (('A 队', A), ('B 队', B), ('1v1 的', D)):
        for i, (x, z, py) in enumerate(P, 1):
            if abs(x) > X - EDGE or abs(z) > Z - EDGE: bad.append(f'{n}第 {i} 个出生点离围墙太近，至少留 {EDGE} 米')
            sy = floor_m(all_, x, z, py if py is not None else 0)
            hit = next((b for b in all_ if abs(x - b['x']) < b['w'] / 2 + .6 and abs(z - b['z']) < b['d'] / 2 + .6 and (box_top(b, clamp(x, b['x'] - b['w'] / 2, b['x'] + b['w'] / 2), clamp(z, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2)) if b['r'] else b['h']) > sy + .55 and b['y0'] < sy + 1.8), None)
            if hit: bad.append(f'{n}第 {i} 个出生点卡在箱子里（{hit["x"]:g}, {hit["z"]:g}）')
    seen = sum(sees(all_, p, q) for p in A for q in B)
    if seen: note.append(f'两队的出生点之间有 {seen} 条直线能互相看见，中间加一堵 2 米以上的墙')
    if len(D) == 2 and sees(all_, *D): note.append('1v1 的两个出生点能互相看见')
    nav_pts = [(p[0], p[1], floor_m(all_, p[0], p[1], p[2] if p[2] is not None else 0)) for p in [*A, *B, *D]]
    ok_nav, hole = check_nav(all_, size, nav_pts)
    if not ok_nav: bad.append('有的出生点走不到，被箱子围住了。路至少留 1 米宽')
    if hole > 12: note.append(f'有大约 {hole * .25:.0f} 平方米的地方走不进去，看看是不是围死了')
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
    X, Z = m['size'][0] / 2, m['size'][1] / 2; n = 6; fh = m.get('fence', FENCE)
    for i in range(n):
        for j in range(n): poly([(-X + 2 * X * a / n, 0, -Z + 2 * Z * b / n) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))], (190, 158, 116) if (i + j) % 2 else (182, 150, 108))
    walls = [] if eye[1] > 20 else [dict(x=0, z=s * (Z + .5), w=2 * X + 2, d=1, y0=0, h=fh, r='', h0=0, c='red' if s > 0 else 'blue') for s in (-1, 1)] + [dict(x=s * (X + .5), z=0, w=1, d=2 * Z, y0=0, h=fh, r='', h0=0, c='wall') for s in (-1, 1)]
    decos = [dict(x=d['x'], z=d['z'], w=d['w'], d=d['d'], y0=d['y'][0], h=d['y'][1], r='', h0=d['y'][0], c=d['c']) for d in full_deco(m)]
    all_ = full(m)
    for b in all_ + decos + walls:
        c = np.array(rgb(b['c']), np.float32)
        x0, x1, z0, z1, y0, h = b['x'] - b['w'] / 2, b['x'] + b['w'] / 2, b['z'] - b['d'] / 2, b['z'] + b['d'] / 2, b['y0'], b['h']
        r = b['r']
        if r:
            h0 = b['h0']
            y00 = h if r in ('-x', '-z') else h0; y10 = h if r in ('+x', '-z') else h0
            y11 = h if r in ('+x', '+z') else h0; y01 = h if r in ('-x', '+z') else h0
            poly([(x0, y00, z0), (x1, y10, z0), (x1, y11, z1), (x0, y01, z1)], np.minimum(255, c * 1.12))
            for P, shade in (([(x0, y0, z0), (x1, y0, z0), (x1, y10, z0), (x0, y00, z0)], .92),
                             ([(x0, y0, z1), (x1, y0, z1), (x1, y11, z1), (x0, y01, z1)], .70),
                             ([(x0, y0, z0), (x0, y0, z1), (x0, y01, z1), (x0, y00, z0)], .80),
                             ([(x1, y0, z0), (x1, y0, z1), (x1, y11, z1), (x1, y10, z0)], .62)):
                if max(P[2][1], P[3][1]) > y0 + 1e-4: poly(P, c * shade)
            if y0 > .05: poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], c * .48)
        else:
            poly([(x0, h, z0), (x1, h, z0), (x1, h, z1), (x0, h, z1)], np.minimum(255, c * 1.18))
            poly([(x0, y0, z0), (x1, y0, z0), (x1, h, z0), (x0, h, z0)], c * .92)
            poly([(x0, y0, z1), (x1, y0, z1), (x1, h, z1), (x0, h, z1)], c * .7)
            poly([(x0, y0, z0), (x0, y0, z1), (x0, h, z1), (x0, h, z0)], c * .8)
            poly([(x1, y0, z0), (x1, y0, z1), (x1, h, z1), (x1, h, z0)], c * .62)
            if y0 > .05: poly([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], c * .48)
    A, B, D = spawns(m)
    for P, c in ((A, (60, 140, 255)), (B, (255, 90, 75))):
        for x, z, py in P:
            if math.hypot(x - eye[0], z - eye[2]) > 1.5:
                y = floor_m(all_, x, z, py if py is not None else 1e6)
                poly([(x - .3, y, z), (x + .3, y, z), (x + .3, y + 1.8, z), (x - .3, y + 1.8, z)], c)
                poly([(x, y, z - .3), (x, y, z + .3), (x, y + 1.8, z + .3), (x, y + 1.8, z - .3)], c)
    return np.clip(img, 0, 255).astype(np.uint8)


def draw(m, out):
    from PIL import Image, ImageDraw
    s = min(26, 900 / max(m['size'])); X, Z = m['size'][0] / 2, m['size'][1] / 2; w, h = int(m['size'][0] * s) + 60, int(m['size'][1] * s) + 60; top = Image.new('RGB', (w, h), (32, 34, 38)); d = ImageDraw.Draw(top); P = lambda x, z: (w / 2 + x * s, h / 2 - z * s); d.rectangle([*P(-X, Z), *P(X, -Z)], fill=(74, 68, 58), outline=(220, 220, 220), width=2)
    for i in range(-40, 41):
        if abs(i * 5) <= X: d.line([P(i * 5, -Z), P(i * 5, Z)], fill=(88, 82, 72)); d.text((P(i * 5, -Z)[0] - 6, h - 22), str(i * 5), fill=(200, 200, 200))
        if abs(i * 5) <= Z: d.line([P(-X, i * 5), P(X, i * 5)], fill=(88, 82, 72)); d.text((4, P(0, i * 5)[1] - 6), str(i * 5), fill=(200, 200, 200))
    all_ = full(m)
    arr = {'+x': '>', '-x': '<', '+z': '^', '-z': 'v'}
    for b in sorted(all_, key=lambda b: (b['y0'] > .05, b['h'])):
        a, c = P(b['x'] - b['w'] / 2, b['z'] + b['d'] / 2), P(b['x'] + b['w'] / 2, b['z'] - b['d'] / 2)
        outline = (0, 230, 255) if b['y0'] > .05 else (20, 20, 20)
        d.rectangle([*a, *c], fill=rgb(b['c']), outline=outline, width=2 if b['y0'] > .05 else 1)
        t = f"{b['h0']:g}{arr[b['r']]}{b['h']:g}" if b['r'] else (f"{b['y0']:g}-{b['h']:g}" if b['y0'] > .05 else f"{b['h']:g}")
        x, y = P(b['x'], b['z'])
        if (c[0] - a[0]) > 14 and (c[1] - a[1]) > 10:
            d.text((x - 3 * len(t), y - 6), t, fill=(0, 0, 0), stroke_width=2, stroke_fill=(255, 255, 255))
    for mk in m.get('marks', []):
        x, y = P(mk[1], mk[2]); d.text((x - 6, y - 8), mk[0], fill=(255, 235, 90), stroke_width=2, stroke_fill=(0, 0, 0))
    A, B, D = spawns(m)
    for Q, c, n in ((A, (70, 160, 255), 'A'), (B, (255, 90, 75), 'B')):
        for i, p in enumerate(Q, 1): x, y = P(p[0], p[1]); d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=c, outline=(0, 0, 0)); d.text((x + 8, y - 6), f'{n}{i}', fill=(255, 255, 255))
    for p, c in zip(D, ((70, 160, 255), (255, 90, 75))): x, y = P(p[0], p[1]); d.rectangle([x - 6, y - 6, x + 6, y + 6], outline=c, width=3); d.text((x + 8, y - 6), '1v1', fill=(255, 255, 255))
    R = 1.35 * max(m['size']); iso = Image.fromarray(scene(m, (R * .52, R * .62, -R * .62), -math.radians(40), -math.radians(38), 46, 760, 520))
    a = A[0]; ay = floor_m(all_, a[0], a[1], a[2] if a[2] is not None else 1e6)
    fp = Image.fromarray(scene(m, (a[0], ay + 1.5, a[1]), 0, 0, 95, 760, 430))
    e = D[0] if D else A[-1]; ey = floor_m(all_, e[0], e[1], e[2] if e[2] is not None else 1e6)
    f2 = Image.fromarray(scene(m, (e[0], ey + 1.5, e[1]), 0, 0, 95, 760, 430))
    W2 = w + 770; H2 = max(h, 520 + 430 + 430 + 20); o = Image.new('RGB', (W2, H2), (20, 21, 24)); o.paste(top, (0, 0)); q = ImageDraw.Draw(o)
    for im, y, t in ((iso, 0, 'overview'), (fp, 530, 'from spawn A1'), (f2, 970, 'from the 1v1 spawn')): o.paste(im, (w + 10, y)); q.text((w + 18, y + 6), t, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    q.text((8, 6), 'top view: heights in m (cyan border = elevated slab/bridge, ^v<> = ramp). A = blue, B = red', fill=(255, 255, 255)); o.save(out)


def main(a):
    if len(a) < 2 or a[0] not in ('check', 'draw') or (a[0] == 'draw' and len(a) < 3): print(__doc__); return 2
    try: o = json.load(open(a[1], encoding='utf-8-sig'))
    except (OSError, ValueError) as e: print('打不开或者不是正确的 JSON：', e); return 1
    m, bad, note = vet(o)
    if m: print(f'{m["name"]}：{m["size"][0]:g} × {m["size"][1]:g} 米，写了 {len(m["boxes"])} 个箱子，一共 {len(full(m))} 个')
    if m and a[0] == 'draw': draw(m, a[2]); print('图片存到了', a[2])
    for t in bad: print('要改：', t)
    for t in note: print('提醒：', t)
    print('检查全部通过' if not bad and not note else f'还有 {len(bad)} 处要改，{len(note)} 处提醒'); return 1 if bad else 0


if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
