#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""皮肤检查和出图工具。只需要 Python 3、numpy、Pillow。

  python skin_tool.py check 皮肤.json              只检查，把要改的地方一条一条列出来
  python skin_tool.py draw  皮肤.json 预览.png      检查，再画一张图：左右两面、第一人称、开镜、上面、后面，还有换弹时拔弹匣、拉枪栓
  python skin_tool.py draw  白模/r301.json 白模.png  白模也能画

坐标单位是英寸：x 往右，y 往上，z 往枪口。零件的画法和游戏里一样。
"""
import json, math, os, re, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SHAPES = ['side', 'top', 'front', 'tube', 'ball', 'box', 'blade', 'pixels']
KILLS = ['none', 'feather', 'void', 'bomb', 'water', 'pixel', 'gold', 'ember']
GUNS = ('r301', 'flatline', 'nemesis', 'hemlok', 'havoc', 'r99', 'car', 'volt', 'alternator', 'prowler', 'wingman', 're45', 'pk', 'mastiff', 'eva', 'mozam', 'g7', 'r3030', 'spitfire', 'longbow', 'sentinel', 'kraber', 'charge')
MAX = dict(parts=260, tris=16000, z=(-17, 40), y=(-11, 7), x=5)
TAU = 2 * math.pi
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')
lerp = lambda a, b, t: a + (b - a) * t
clamp = lambda v, a, b: max(a, min(b, v))


def pairs(f):
    return [list(map(float, p)) for p in f] if isinstance(f[0], (list, tuple)) else [[float(f[i]), float(f[i + 1])] for i in range(0, len(f) - 1, 2)]


def spread(v, d):
    if v is None: return d, d
    return (float(v[0]), float(v[-1])) if isinstance(v, (list, tuple)) else (float(v), float(v))


def alongs(L, u):
    if not isinstance(L, (list, tuple)): return float(L)
    if len(L) == 1: return float(L[0])
    x = clamp(u, 0, 1) * (len(L) - 1); i = min(len(L) - 2, int(x)); return lerp(L[i], L[i + 1], x - i)


# ── 每种零件变成三角形。里面用的是画图的坐标：z 朝自己，所以枪口方向是负的 ──
class Forge:
    def __init__(self): self.t = []
    def tri(self, a, b, c): self.t.append((tuple(a), tuple(b), tuple(c)))
    def quad(self, a, b, c, d): self.tri(a, b, c); self.tri(a, c, d)

    def block(self, pts, half, bev, fn):
        P = [list(p) for p in pts]; n = len(P)
        if sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) < 0: P.reverse()
        I = []
        for i in range(n):
            p, a, b = P[i], P[i - 1], P[(i + 1) % n]; u = (p[0] - a[0], p[1] - a[1]); v = (b[0] - p[0], b[1] - p[1]); lu = math.hypot(*u) or 1e-6; lv = math.hypot(*v) or 1e-6
            nx = -u[1] / lu - v[1] / lv; ny = u[0] / lu + v[0] / lv; l = math.hypot(nx, ny) or 1; k = min(1.6, 2 / l) * min(bev, lu * .3, lv * .3); I.append([p[0] + nx / l * k, p[1] + ny / l * k])
        h = half; g = h - min(bev, h * .4); at = lambda p, w: fn(p[0], p[1], w)
        for i in range(n):
            j = (i + 1) % n; self.quad(at(P[i], -g), at(P[j], -g), at(P[j], g), at(P[i], g))
            if bev > 0: self.quad(at(P[i], g), at(P[j], g), at(I[j], h), at(I[i], h)); self.quad(at(P[j], -g), at(P[i], -g), at(I[i], -h), at(I[j], -h))
        ix = list(range(n)); cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        for _ in range(400):
            if len(ix) <= 2: break
            cut = False
            for i in range(len(ix)):
                ia, ib, ic = ix[i - 1], ix[i], ix[(i + 1) % len(ix)]; a, b, c = I[ia], I[ib], I[ic]
                if len(ix) > 3 and (cr(a, b, c) <= 1e-9 or any(k not in (ia, ib, ic) and cr(a, b, I[k]) >= 0 and cr(b, c, I[k]) >= 0 and cr(c, a, I[k]) >= 0 for k in ix)): continue
                self.tri(at(a, h), at(b, h), at(c, h)); self.tri(at(a, -h), at(c, -h), at(b, -h)); ix.pop(i); cut = True; break
            if not cut: break

    def pipe(self, x, y, z0, z1, r0, r1, hole, seg):
        for i in range(seg):
            a, b = i / seg * TAU, (i + 1) / seg * TAU; c, d = (math.cos(a), math.sin(a)), (math.cos(b), math.sin(b)); P = lambda q, r, z: (x + q[0] * r, y + q[1] * r, -z)
            self.tri(P(c, r0, z0), P(d, r0, z0), P(d, r1, z1)); self.tri(P(c, r0, z0), P(d, r1, z1), P(c, r1, z1))
            if hole:
                self.tri(P(d, hole, z0), P(c, hole, z0), P(c, hole, z1)); self.tri(P(d, hole, z0), P(c, hole, z1), P(d, hole, z1)); self.quad(P(c, hole, z0), P(d, hole, z0), P(d, r0, z0), P(c, r0, z0)); self.quad(P(d, hole, z1), P(c, hole, z1), P(c, r1, z1), P(d, r1, z1))
            else:
                self.tri((x, y, -z0), P(c, r0, z0), P(d, r0, z0))
                if r1 > 1e-3: self.tri((x, y, -z1), P(d, r1, z1), P(c, r1, z1))

    def sweep(self, p):
        Q = [(q[0], q[1], -q[2]) for q in p['path']]; n = len(Q); S = max(1, int(p.get('steps') or (5 if n > 2 else 1))); C = []
        cat = lambda a, b, c, d, t: .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
        for i in range(n - 1):
            for s in range(S): C.append([cat(Q[max(0, i - 1)][k], Q[i][k], Q[i + 1][k], Q[min(n - 1, i + 2)][k], s / S) for k in range(3)])
        C.append(list(Q[-1])); N = len(C); rnd = bool(p.get('round')); seg = 8 if rnd else 4; face = p.get('face'); up = [0, 1, 0] if face == 'top' else face if isinstance(face, list) else [1, 0, 0]; ring = []
        for i, c in enumerate(C):
            a, b = C[max(0, i - 1)], C[min(N - 1, i + 1)]; t = [b[k] - a[k] for k in range(3)]; l = math.sqrt(sum(v * v for v in t)) or 1; t = [v / l for v in t]; d = sum(up[k] * t[k] for k in range(3)); e = [up[k] - t[k] * d for k in range(3)]; l = math.sqrt(sum(v * v for v in e))
            if l < .05: e = [0, 1, 0] if abs(t[1]) < .9 else [0, 0, 1]; d = sum(e[k] * t[k] for k in range(3)); e = [e[k] - t[k] * d for k in range(3)]; l = math.sqrt(sum(v * v for v in e))
            e = [v / l for v in e]; f = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]]; w = max(.001, alongs(p.get('width', .5), i / (N - 1))) / 2; h = max(.001, alongs(p.get('thick', .1), i / (N - 1))) / 2
            ring.append([[c[k] + f[k] * math.cos(j / seg * TAU) * w + e[k] * math.sin(j / seg * TAU) * h for k in range(3)] for j in range(seg)])
        for i in range(N - 1):
            for j in range(seg):
                k = (j + 1) % seg; a, b, c, d = ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j]; self.quad(a, d, c, b)
        for i, s in ((0, 1), (N - 1, -1)):
            for j in range(1, seg - 1): R = ring[i]; self.tri(R[0], R[j], R[j + 1]) if s > 0 else self.tri(R[0], R[j + 1], R[j])

    def box(self, a, b, turn):
        c = [(a[i] + b[i]) / 2 for i in range(3)]; h = [abs(b[i] - a[i]) / 2 for i in range(3)]; o = (c[0], c[1], -c[2]); V = {}
        R = np.eye(3)
        if turn:
            x, y, z = [math.radians(v) for v in turn]
            R = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]]) @ np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]]) @ np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
        for i in (-1, 1):
            for j in (-1, 1):
                for k in (-1, 1): V[i, j, k] = tuple(np.array(o) + R @ np.array([i * h[0], j * h[1], k * h[2]]))
        for f in [((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)), ((1, -1, -1), (-1, -1, -1), (-1, 1, -1), (1, 1, -1)), ((1, -1, 1), (1, -1, -1), (1, 1, -1), (1, 1, 1)), ((-1, -1, -1), (-1, -1, 1), (-1, 1, 1), (-1, 1, -1)), ((-1, 1, 1), (1, 1, 1), (1, 1, -1), (-1, 1, -1)), ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1))]: self.quad(*[V[q] for q in f])

    def part(self, p):
        k = p['type']; bev = p.get('bevel', .12)
        if k == 'side':
            P = pairs(p['points']); w0, w1 = spread(p.get('width'), 1); z = [q[0] for q in P]; a, b = min(z), max(z); W = max(w0, w1) or 1e-6; x0 = p.get('x') or 0; self.block(P, W / 2, bev, lambda u, v, w: (x0 + w * lerp(w0, w1, (u - a) / ((b - a) or 1)) / W, v, -u))
        elif k == 'top':
            P = pairs(p['points']); h0, h1 = spread(p.get('height'), .3); z = [q[0] for q in P]; a, b = min(z), max(z); H = max(h0, h1) or 1e-6; y0 = p.get('y') or 0; r = p.get('rise') or 0; self.block(P, H / 2, min(bev, H * .4), lambda u, v, w: (v, y0 + r * (u - a) / ((b - a) or 1) - w * lerp(h0, h1, (u - a) / ((b - a) or 1)) / H, -u))
        elif k == 'front':
            z0, z1 = sorted(p['z']); s = p.get('scale', 1); kx, ky = s if isinstance(s, list) else (s, s); cx, cy = p.get('pivot') or (0, 0); h = (z1 - z0) / 2 or 1e-6; zc = (z0 + z1) / 2
            def fn(u, v, w): f = (h - w) / (2 * h); return (cx + (u - cx) * lerp(1, kx, f), cy + (v - cy) * lerp(1, ky, f), -zc + w)
            self.block(pairs(p['points']), h, min(bev, h * .4), fn)
        elif k == 'tube': r0, r1 = spread(p.get('r'), .4); z0, z1 = sorted(p['z']) if p['z'][0] > p['z'][1] else p['z']; self.pipe(p.get('x') or 0, p.get('y') or 0, z0, z1, r0, r1, p.get('hole') or 0, int(p.get('sides') or 14))
        elif k == 'ball':
            r = p['r'] if isinstance(p['r'], list) else [p['r']] * 3; N, L, o = 12, 8, p['at']
            V = lambda i, j: (o[0] + math.cos(i / N * TAU) * math.sin(j / L * math.pi) * r[0], o[1] + math.cos(j / L * math.pi) * r[1], -o[2] + math.sin(i / N * TAU) * math.sin(j / L * math.pi) * r[2])
            for i in range(N):
                for j in range(L):
                    a, b, c, d = V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)
                    if j: self.tri(a, b, c)
                    if j < L - 1: self.tri(a, c, d)
        elif k == 'box': self.box(p['from'], p['to'], p.get('turn'))
        elif k == 'blade': self.sweep(p)
        elif k == 'pixels':
            s = p.get('size') or .12; e = .03; z0, y0 = p['at']; x = abs(p.get('x', 1)); sd = p.get('side') or 'left'
            for side in (['left', 'right'] if sd == 'both' else [sd]):
                for j, r in enumerate(p['rows']):
                    n = len(r); y1 = y0 - j * s; y2 = y1 - s
                    for m in re.finditer('#+', r):
                        a, b = m.start() * s, m.end() * s
                        if side == 'left': self.quad((-x - e, y2, -(z0 - a)), (-x - e, y2, -(z0 - b)), (-x - e, y1, -(z0 - b)), (-x - e, y1, -(z0 - a)))
                        elif side == 'right': self.quad((x + e, y2, -(z0 - n * s + a)), (x + e, y2, -(z0 - n * s + b)), (x + e, y1, -(z0 - n * s + b)), (x + e, y1, -(z0 - n * s + a)))
                        else: self.quad((-n * s / 2 + a, y2, -z0 + e), (-n * s / 2 + b, y2, -z0 + e), (-n * s / 2 + b, y1, -z0 + e), (-n * s / 2 + a, y1, -z0 + e))


def tris(p):
    f = Forge(); f.part(p); t = np.array(f.t, float).reshape(-1, 3, 3)
    if p.get('mirror') and len(t): m = t[:, [0, 2, 1]].copy(); m[:, :, 0] *= -1; t = np.concatenate([t, m])
    return t


def reach(p):
    k = p['type']
    if k in ('side', 'top'): return max(q[0] for q in pairs(p['points']))
    if k in ('front', 'tube'): return max(p['z'])
    if k == 'ball': return p['at'][2] + (p['r'][2] if isinstance(p['r'], list) else p['r'])
    if k == 'box': return max(p['from'][2], p['to'][2])
    return max(q[2] for q in p['path']) if k == 'blade' else p['at'][0]


group = lambda p: p.get('group') or ('stock' if reach(p) < -2.4 else 'body')


# ── 检查 ──
def white(gun):
    for d in (os.path.join(HERE, '白模'), os.path.join(HERE, 'white'), HERE):
        f = os.path.join(d, gun + '.json')
        if os.path.exists(f): return json.load(open(f, encoding='utf-8'))
    raise SystemExit('找不到 ' + gun + ' 的白模文件，要和 skin_tool.py 放在一起')


def vet(o):
    bad, note, parts = [], [], []; num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v); nums = lambda a, n=None: isinstance(a, list) and (n is None or len(a) == n) and all(num(v) for v in a); some = lambda v: v is None or num(v) or (isinstance(v, list) and len(v) > 0 and all(num(x) for x in v))
    if not isinstance(o, dict): return None, ['最外面要是一个对象 { … }'], note
    if o.get('format') != 'apex-skin-1': note.append('format 要写成 "apex-skin-1"')
    if o.get('gun') not in GUNS: return None, ['gun 写的是 %r，只能是 %s' % (o.get('gun'), '、'.join(GUNS))], note
    W = white(o['gun']); colors = {}
    for k, v in (o.get('colors') or {}).items():
        if isinstance(v, str) and HEX.match(v): colors[k] = v
        else: bad.append('颜色 %s 要写成 #rrggbb，现在是 %r' % (k, v))
    for k in ('grip', 'dark'):
        if k not in colors: note.append('colors 里没有 %s，握把和护木会用白模的颜色' % k)
    L = o.get('parts') if isinstance(o.get('parts'), list) else []
    if len(L) > MAX['parts']: bad.append('零件太多：%d 个，最多 %d 个' % (len(L), MAX['parts']))
    for i, p in enumerate(L[:MAX['parts']]):
        n = '第 %d 个零件（%s）：' % (i + 1, p.get('type') if isinstance(p, dict) else '?'); e = None
        if not isinstance(p, dict) or p.get('type') not in SHAPES: bad.append(n + 'type 只能是 ' + '、'.join(SHAPES)); continue
        k = p['type']
        if k in ('side', 'top', 'front'):
            q = p.get('points'); ok = isinstance(q, list) and len(q) > 0 and (all(nums(c, 2) for c in q) and len(q) >= 3 if isinstance(q[0], list) else nums(q) and len(q) >= 6 and len(q) % 2 == 0)
            if not ok: e = 'points 至少要三个点，每个点两个数'
            elif k == 'side' and not some(p.get('width')): e = 'width 要是数字或者两个数字'
            elif k == 'top' and not some(p.get('height')): e = 'height 要是数字或者两个数字'
            elif k == 'front' and not nums(p.get('z'), 2): e = 'z 要是 [后, 前]'
        elif k == 'tube': e = None if nums(p.get('z'), 2) and some(p.get('r')) else 'z 要是 [后, 前]，r 要是数字或者两个数字'
        elif k == 'ball': e = None if nums(p.get('at'), 3) and (num(p.get('r')) or nums(p.get('r'), 3)) else 'at 要是 [x, y, z]，r 要是一个数字或者三个数字'
        elif k == 'box': e = None if nums(p.get('from'), 3) and nums(p.get('to'), 3) and (p.get('turn') is None or nums(p.get('turn'), 3)) else 'from、to 要是 [x, y, z]，turn 要是三个角度'
        elif k == 'blade': e = None if isinstance(p.get('path'), list) and len(p['path']) >= 2 and all(nums(c, 3) for c in p['path']) and some(p.get('width')) and some(p.get('thick')) else 'path 至少要两个点，每个点是 [x, y, z]；width、thick 要是数字或者一串数字'
        else: e = None if isinstance(p.get('rows'), list) and p['rows'] and all(isinstance(r, str) for r in p['rows']) and nums(p.get('at'), 2) else 'rows 要是一行一行的字符串，at 要是 [z, y]'
        if e: bad.append(n + e); continue
        c = p.get('color')
        if c not in colors and c not in W['colors'] and not (isinstance(c, str) and HEX.match(c)): bad.append('第 %d 个零件：colors 里没有 %r 这个颜色' % (i + 1, c)); p = dict(p, color='dark')
        parts.append((i, p))
    if not parts: bad.append('parts 里没有能用的零件')
    for v in o.get('variants') or []:
        for k, c in ((v or {}).get('colors') or {}).items():
            if not (isinstance(c, str) and HEX.match(c)): bad.append('配色“%s”的 %s 要写成 #rrggbb' % (v.get('name'), k))
    for k, v in (o.get('motion') or {}).items():
        if (v or {}).get('type') not in ('float', 'spin'): bad.append('motion 的 %s：type 只能是 float 或者 spin' % k)
        elif not any(p.get('group') == k for _, p in parts): note.append('motion 里的 %s 没有零件用它当 group' % k)
    if (o.get('effects') or {}).get('kill', 'none') not in KILLS: note.append('effects.kill 只能是 ' + '、'.join(KILLS))
    return dict(o, colors=colors, W=W, list=parts), bad, note


def moves(gun):
    for d in (os.path.join(HERE, 'white', 'reload'), os.path.join(HERE, '白模', 'reload')):
        f = os.path.join(d, gun + '.json')
        if os.path.exists(f): return json.load(open(f, encoding='utf-8'))
    return None


def span(parts, g):
    P = [t for t in (tris(p) for p in parts if group(p) == g) if len(t)]
    if not P: return None
    v = np.concatenate(P).reshape(-1, 3) * np.array([1, 1, -1]); return v.min(0), v.max(0)


# 换弹：弹匣、枪栓有没有，位置对不对，左手一路过来会不会从别的零件中间穿过去
def reload(s):
    W, bad, R = s['W'], [], moves(s['W']['gun']); mine = [p for _, p in s['list']]
    a, b = span(W['parts'], 'mag'), span(mine, 'mag')
    if a and not b: bad.append('没有弹匣零件（group 写 mag），换弹时左手会抓空')
    elif a and b:
        d = float(np.linalg.norm(((a[0] + a[1]) / 2 - (b[0] + b[1]) / 2)[1:]))
        if d > 1.5: bad.append('弹匣和白模的位置差了 %.1f 英寸，换弹时左手抓不准' % d)
    if not R: return bad
    if R['pull'] and not span(mine, 'bolt'): bad.append('没有枪栓零件（group 写 bolt），打空以后左手会拉空气')
    C = np.array([c for _, L in R['hands'] for c in L]).reshape(-1, 7) if R['hands'] else np.zeros((0, 7))
    for i, p in s['list']:
        t = tris(p)
        if group(p) in ('mag', 'bolt', 'lever', 'cyl', 'sight') or not len(t) or not len(C): continue
        P = dense(t) * np.array([1, 1, -1]); lo, hi = P.min(0), P.max(0); r = C[:, 6:7] - .5; A, B = np.minimum(C[:, :3], C[:, 3:6]) - r, np.maximum(C[:, :3], C[:, 3:6]) + r; near = C[(A < hi).all(1) & (B > lo).all(1)]; deep = 0
        for c in near: q, u = c[:3], c[3:6] - c[:3]; k = np.clip(((P - q) @ u) / (u @ u or 1), 0, 1)[:, None]; deep = min(deep, (np.linalg.norm(P - q - u * k, axis=1) - c[6]).min())
        if deep < -.8: bad.append('第 %d 个零件（%s，%s）：换弹时左手会从它中间穿过去 %.1f 英寸。往里收一点；要是弹匣上的装饰，group 写 mag 让它跟着弹匣走' % (i + 1, p['type'], p.get('color'), -deep))
    return bad


def dense(t, step=.45):
    out = []
    for q in t:
        n = min(24, max(1, math.ceil(max(np.linalg.norm(q[0] - q[1]), np.linalg.norm(q[1] - q[2]), np.linalg.norm(q[2] - q[0])) / step))); a, b = np.meshgrid(range(n + 1), range(n + 1)); m = a + b <= n; a, b = a[m][:, None], b[m][:, None]; out.append((q[0] * a + q[1] * b + q[2] * (n - a - b)) / n)
    return np.concatenate(out)


def fit(s):
    W, bad, total = s['W'], [], 0; hands = [W['hands']['hip'], W['hands']['ads']]; sh = W['sight'] - .22
    for i, p in s['list']:
        n = '第 %d 个零件（%s，%s）：' % (i + 1, p['type'], p.get('color')); t = tris(p); total += len(t)
        if not len(t): bad.append(n + '没有画出东西，检查一下点的顺序和尺寸'); continue
        P = dense(t); P[:, 2] *= -1; lo, hi = P.min(0), P.max(0)
        if lo[2] < MAX['z'][0] or hi[2] > MAX['z'][1] or lo[1] < MAX['y'][0] or hi[1] > MAX['y'][1] or max(-lo[0], hi[0]) > MAX['x']: bad.append(n + '太大或者太远了，x 要在 ±%d，y 在 %d 到 %d，z 在 %d 到 %d 以内' % (MAX['x'], *MAX['y'], *MAX['z']))
        g = group(p)
        if g not in ('sight', 'stock'):
            m = P[(abs(P[:, 0]) < .5) & (P[:, 1] > sh) & (P[:, 2] > -3)]
            if len(m): bad.append(n + '高到 %.2f，会挡住瞄准线（中间 1 英寸宽的地方，y 不要超过 %.2f）' % (m[:, 1].max(), sh))
        if g == 'sight': continue
        worst = {}
        for z, L in enumerate(hands):
            if z and g == 'stock': continue
            for c in L:
                a, b, r = np.array(c[1:4]), np.array(c[4:7]), c[7]; u = b - a; k = np.clip(((P - a) @ u) / (u @ u or 1), 0, 1)[:, None]; d = (np.linalg.norm(P - a - u * k, axis=1) - r).min()
                # 大拇指会自己照着皮肤的外形重新搭，陷得很深才算
                if d < (-.6 if c[0].endswith('拇指') else -.22) and d < worst.get(c[0], 0): worst[c[0]] = d
        if worst: bad.append(n + '伸进了' + '、'.join('%s %.1f 英寸' % (k, -d) for k, d in sorted(worst.items(), key=lambda q: q[1])[:3]))
    bad += reload(s)
    if total > MAX['tris']: bad.append('三角形太多：%d 个，最多 %d 个' % (total, MAX['tris']))
    return bad, total


# ── 画图：自己写的软件渲染，不需要显卡 ──
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]) ** 2.2


def shoot(meshes, M, size, persp, frame=None):
    w, h = size; img = np.tile(np.array([.045, .052, .062]), (h, w, 1)); zb = np.full((h, w), np.inf); L = np.array([-.45, .75, .5]); L = L / np.linalg.norm(L); allv = []
    for t, col, glow in meshes: v = t @ M[:3, :3].T + M[:3, 3]; allv.append((v, col, glow))
    if persp: f = h / 2 / math.tan(math.radians(25))
    else:
        q = np.concatenate([v.reshape(-1, 3) for v, _, _ in allv]) if frame is None else frame @ M[:3, :3].T + M[:3, 3]; lo, hi = q.min(0), q.max(0); f = min(w / (hi[0] - lo[0] + .8), h / (hi[1] - lo[1] + .8)); mid = (lo + hi) / 2
    for v, col, glow in allv:
        n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]); l = np.linalg.norm(n, axis=1); ok = l > 1e-9; v, n = v[ok], n[ok] / l[ok][:, None]
        for q, m in zip(v, n):
            if persp:
                if q[:, 2].max() > -.6: continue
                X, Y, Z = w / 2 + q[:, 0] / -q[:, 2] * f, h / 2 - q[:, 1] / -q[:, 2] * f, 1 / q[:, 2]
            else: X, Y, Z = w / 2 + (q[:, 0] - mid[0]) * f, h / 2 - (q[:, 1] - mid[1]) * f, -q[:, 2]
            x0, x1, y0, y1 = max(0, int(X.min())), min(w - 1, int(X.max()) + 1), max(0, int(Y.min())), min(h - 1, int(Y.max()) + 1)
            if x0 > x1 or y0 > y1: continue
            d = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
            if abs(d) < 1e-9: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); a = ((X[1] - gx) * (Y[2] - gy) - (X[2] - gx) * (Y[1] - gy)) / d; b = ((X[2] - gx) * (Y[0] - gy) - (X[0] - gx) * (Y[2] - gy)) / d; c = 1 - a - b; z = a * Z[0] + b * Z[1] + c * Z[2]; s = zb[y0:y1 + 1, x0:x1 + 1]; k = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6) & (z < s)
            if not k.any(): continue
            s[k] = z[k]; e = m if (m[2] > 0) else m; lit = max(0, float(e @ L)); sky = .5 + .5 * e[1]; img[y0:y1 + 1, x0:x1 + 1][k] = np.minimum(1, col * 1.15 + .25) if glow else col * (.16 + .34 * sky + .95 * lit) + .02 * sky
    return (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def capsule(c):
    p = dict(type='blade', path=[c[1:4], c[4:7]], width=c[7] * 2, thick=c[7] * 2, round=True, steps=1); return tris(p)


def draw(s, out):
    from PIL import Image, ImageDraw
    W = s['W']; cols = {**W['colors'], **s['colors']}; get = lambda c: rgb(cols.get(c, c if HEX.match(str(c)) else '#888888')); P = [(p, tris(p)) for p in W['fixed']] + [(p, tris(p)) for _, p in s['list']]
    def mesh(ads=False, sights=True):
        L = []
        for p, t in P:
            if not len(t): continue
            g = group(p) if p not in W['fixed'] else 'body'
            if g == 'sight' and not sights: continue
            if ads and g == 'stock': t = t + np.array([0, -1.6, 5.5])
            L.append((t, get(p.get('color')), bool(p.get('glow'))))
        return L
    def rot(yaw, pitch):
        a, b = math.radians(yaw), math.radians(pitch); M = np.eye(4); M[:3, :3] = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]]) @ np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); return M
    arm = lambda k: [(capsule(c), np.array([.03, .035, .045]) if '袖子' not in c[0] else np.array([.10, .13, .13]), False) for c in W['hands'][k]]; V = lambda k: np.array(W['view'][k], float).reshape(4, 4).T
    A = mesh(); B = mesh(True); shots = [('left side', shoot(A, rot(90, 0), (900, 400), False)), ('right side', shoot(A, rot(-90, 0), (900, 400), False)), ('first person (hip)', shoot(A + arm('hip'), V('hip'), (900, 520), True)), ('aiming (iron sight)', shoot(B + arm('ads'), V('ads'), (900, 520), True)), ('from above', shoot(A, rot(90, 80), (900, 260), False)), ('from behind, left', shoot(A, rot(28, 16), (900, 260), False))]
    # 换弹的那一刻：弹匣跟着左手，枪栓往后
    for name, m in (moves(W['gun']) or {}).get('shots', []):
        L = []
        for p, t in P:
            g = group(p) if p not in W['fixed'] else 'body'
            if not len(t) or g == 'sight': continue
            if m.get(g): X = np.array(m[g]).reshape(4, 4).T; t = t @ X[:3, :3].T + X[:3, 3]
            L.append((t, get(p.get('color')), bool(p.get('glow'))))
        L += [(capsule(c), np.array([.03, .035, .045]) if '袖' not in c[0] else np.array([.10, .13, .13]), False) for c in m['hands']]; shots.append((name, shoot(L, np.array(m['view']).reshape(4, 4).T, (900, 520), True)))
    rows = [shots[i:i + 2] for i in range(0, len(shots), 2)]; img = Image.new('RGB', (1810, sum(r[0][1].shape[0] + 10 for r in rows)), (17, 19, 22)); d = ImageDraw.Draw(img); y = 0
    for row in rows:
        for j, (t, a) in enumerate(row):
            img.paste(Image.fromarray(a), (j * 910, y)); d.text((j * 910 + 8, y + 6), t, fill=(255, 225, 120))
            if t.startswith('aiming'): cx, cy = j * 910 + 450, y + 260; d.line((cx - 14, cy, cx + 14, cy), fill=(255, 60, 60)); d.line((cx, cy - 14, cx, cy + 14), fill=(255, 60, 60))          # 准星在这里，下面的东西不能高过它
        y += row[0][1].shape[0] + 10
    img.save(out)


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ('check', 'draw'): raise SystemExit(__doc__)
    try: o = json.load(open(sys.argv[2], encoding='utf-8-sig'))
    except ValueError as e: raise SystemExit('不是正确的 JSON：%s' % e)
    s, bad, note = vet(o)
    if s:
        b, n = fit(s); bad += b; print('%s：%d 个零件，%d 个三角形' % (o.get('name') or o.get('gun'), len(s['list']), n))
        if sys.argv[1] == 'draw': f = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(sys.argv[2])[0] + '.png'; draw(s, f); print('图片存在', f)
    print('要改的地方：' if bad else '检查全部通过')
    for i, t in enumerate(bad): print('  %d. %s' % (i + 1, t))
    for t in note: print('  提醒：' + t)


if __name__ == '__main__': main()
