#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""传家宝外观的检查和出图工具。只需要 Python 3、numpy、Pillow，skin_tool.py 要放在同一个文件夹。

  python heir_tool.py check 外观.json              只检查，把要改的地方一条一条列出来
  python heir_tool.py draw  外观.json 预览.png      检查，再画一张图：左右两面、上面、正前方，还有第一人称拿着和挥出去的样子
  python heir_tool.py draw  white/claw.json 白模.png  白模也能画

坐标单位是英寸：x 往右，y 往上，z 往刀尖。零件的画法和游戏里一样。
"""
import json, math, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin_tool as K

HERE = os.path.dirname(os.path.abspath(__file__)); BASES = ('bat', 'claw', 'twin', 'kunai'); MUST = ('grip', 'metal', 'glow'); HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def white(base):
    for d in (HERE + '/white', HERE):
        if os.path.exists('%s/%s.json' % (d, base)): return json.load(open('%s/%s.json' % (d, base), encoding='utf-8'))
    raise SystemExit('找不到白模 white/%s.json，要和工具放在同一个文件夹' % base)


def dense(t, step=.5):
    P = []
    for a, b, c in t:
        n = min(12, max(1, int(math.ceil(max(np.linalg.norm(a - b), np.linalg.norm(b - c), np.linalg.norm(c - a)) / step))))
        P += [(a * i + b * j + c * (n - i - j)) / n for i in range(n + 1) for j in range(n + 1 - i)]
    return np.array(P)


def far(P, c):
    a, b, r = np.array(c[1:4]), np.array(c[4:7]), c[7]; u = b - a; l = float(u @ u) or 1; t = np.clip((P - a) @ u / l, 0, 1); return np.linalg.norm(P - a - t[:, None] * u, axis=1) - r


def vet(o):
    bad = []
    if not isinstance(o, dict): raise SystemExit('最外面要是一个对象，用大括号包起来')
    if o.get('format') != 'aimpex-heir-1': bad.append('format 要写成 "aimpex-heir-1"')
    if o.get('base') not in BASES: raise SystemExit('base 写的是 %r，只能是 %s' % (o.get('base'), ', '.join(BASES)))
    W = white(o['base']); cols = dict(W['colors'])
    for k, v in (o.get('colors') or {}).items():
        if HEX.match(str(v)): cols[k] = v
        else: bad.append('颜色 %s 要写成 #rrggbb，现在是 %r' % (k, v))
    bad += ['colors 里没有 %s' % k for k in MUST if k not in (o.get('colors') or {})]
    L, total, B = [], 0, W['box']; parts = o.get('parts') if isinstance(o.get('parts'), list) else []
    if not parts: bad.append('parts 里没有零件')
    if len(parts) > W['limit']['parts']: bad.append('零件太多：%d 个，最多 %d 个' % (len(parts), W['limit']['parts']))
    for i, p in enumerate(parts):
        say = lambda t: bad.append('第 %d 个零件（%s, %s）：%s' % (i + 1, p.get('type') if isinstance(p, dict) else '?', p.get('color') if isinstance(p, dict) else '?', t))
        if not isinstance(p, dict) or p.get('type') not in K.SHAPES: say('type 只能是 ' + ', '.join(K.SHAPES)); continue
        if p.get('color') not in cols and not HEX.match(str(p.get('color'))): say('colors 里没有这个颜色'); continue
        try: t = np.array(K.tris(p), float).reshape(-1, 3, 3)
        except Exception as e: say('写得不对，画不出来：%s' % e); continue
        if not len(t): say('没有画出东西，检查一下点的顺序和尺寸'); continue
        q = t * np.array([1, 1, -1]); P = dense(q); lo, hi = P.min(0), P.max(0); total += len(t); L.append((p, t))
        if lo[0] < -B['x'] or hi[0] > B['x'] or lo[1] < B['y'][0] or hi[1] > B['y'][1] or lo[2] < B['z'][0] or hi[2] > B['z'][1]: say('画出范围了。x 要在 ±%s 以内，y 在 %s ~ %s，z 在 %s ~ %s' % (B['x'], *B['y'], *B['z']))
        d = min(float(far(P, c).min()) for c in W['hands'])
        if d < -.2: say('伸进手里了，深 %.1f 英寸' % -d)
    if total > W['limit']['tris']: bad.append('三角形太多：%d 个，最多 %d 个' % (total, W['limit']['tris']))
    if L and min(float(-t[:, :, 2].max()) for _, t in L) > B['z'][0] + .8: bad.append('和握把脱开了：最靠后的零件离握把前端还有一截，从 z = %s 开始接' % B['z'][0])
    return W, cols, L, bad, total


def draw(W, cols, L, out):
    from PIL import Image, ImageDraw
    rgb = K.rgb; get = lambda c: rgb(cols.get(c, c if HEX.match(str(c)) else '#888888')); A = [(t, get(p['color']), bool(p.get('glow'))) for p, t in L]; H = {}
    for f in W['handle']: H.setdefault((f[0], f[1]), []).append(np.array(f[2:], float).reshape(3, 3) * np.array([1, 1, -1]))
    A += [(np.array(v), get(k) * s, k == 'glow') for (k, s), v in H.items()]; hand = [(np.array(K.capsule(c), float).reshape(-1, 3, 3), np.array([.03, .035, .045]), False) for c in W['hands']]

    def rot(yaw, pitch):
        a, b = math.radians(yaw), math.radians(pitch); M = np.eye(4); M[:3, :3] = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]]) @ np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); return M
    V = lambda k: np.array(W['view'][k], float).reshape(4, 4).T
    S = [('left side', K.shoot(A, rot(90, 0), (900, 380), False)), ('right side', K.shoot(A, rot(-90, 0), (900, 380), False)), ('top', K.shoot(A, rot(90, 90), (900, 380), False)), ('front, a bit from the side', K.shoot(A, rot(150, 18), (900, 380), False)), ('first person', K.shoot(A + hand, V('hold'), (900, 520), True)), ('swinging', K.shoot(A + hand, V('swing'), (900, 520), True))]
    im = Image.new('RGB', (1810, 1310), (17, 19, 22)); d = ImageDraw.Draw(im); y = 0
    for r in range(0, 6, 2):
        for j, (t, a) in enumerate(S[r:r + 2]): im.paste(Image.fromarray(a), (j * 910, y)); d.text((j * 910 + 8, y + 6), t, fill=(255, 225, 120))
        y += S[r][1].shape[0] + 10
    im.save(out)


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ('check', 'draw'): raise SystemExit(__doc__)
    try: o = json.load(open(sys.argv[2], encoding='utf-8-sig'))
    except ValueError as e: raise SystemExit('不是正确的 JSON：%s' % e)
    W, cols, L, bad, n = vet(o); print('%s：%d 个零件，%d 个三角形' % (o.get('name') or o['base'], len(L), n))
    if sys.argv[1] == 'draw' and L: f = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(sys.argv[2])[0] + '.png'; draw(W, cols, L, f); print('图片存在', f)
    print('要改的地方：' if bad else '检查全部通过')
    for i, t in enumerate(bad): print('  %d. %s' % (i + 1, t))
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
