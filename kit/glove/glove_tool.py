#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""手套的检查和出图工具。只需要 Python 3 和 Pillow。

  python glove_tool.py check 手套.json              只检查，把要改的地方一条一条列出来
  python glove_tool.py draw  手套.json 预览.png      检查，再画一张图：左边是手背，右边是手心
  python glove_tool.py template 模板.png             画一张空的模板，标着每个部位和坐标

坐标：手摊平，大拇指在右边。x 从 -2.5 到 3.9，y 从 -4.8（袖口）到 6（指尖）。
"""
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); HEX = re.compile(r'^#[0-9a-fA-F]{6}$'); S = 110; AA = 2


def template():
    for d in (HERE + '/white', HERE):
        if os.path.exists(d + '/template.json'): return json.load(open(d + '/template.json', encoding='utf-8'))
    raise SystemExit('找不到 white/template.json，要和工具放在同一个文件夹')


T = template(); W, H = int((T['x'][1] - T['x'][0]) * S), int((T['y'][1] - T['y'][0]) * S); num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)
pair = lambda p: [list(q) for q in p] if p and isinstance(p[0], (list, tuple)) else [[p[i], p[i + 1]] for i in range(0, len(p) - 1, 2)]
inside = lambda c: len(c) == 2 and all(num(v) for v in c) and -3 <= c[0] <= 4.4 and -5.2 <= c[1] <= 6.4


def vet(o):
    if not isinstance(o, dict): raise SystemExit('最外面要是一个对象，用大括号包起来')
    bad, L = [], {}; C = {}
    if o.get('format') != 'aimpex-glove-1': bad.append('format 要写成 "aimpex-glove-1"')
    for k, v in (o.get('colors') or {}).items():
        if HEX.match(str(v)): C[k] = v
        else: bad.append('颜色 %s 要写成 #rrggbb，现在是 %r' % (k, v))
    for k in T['colors']:
        if k not in C: bad.append('colors 里没有 %s' % k); C[k] = '#444444'
    c = o.get('cloth') or {}
    if c.get('pattern') not in T['pattern']: bad.append('cloth.pattern 只能是 ' + ', '.join(T['pattern']))
    if c.get('side') not in T['side']: bad.append('cloth.side 只能是 ' + ', '.join(T['side']))
    total = 0
    for w in ('back', 'palm'):
        L[w] = []
        for i, p in enumerate(o.get(w) or []):
            total += 1; say = lambda t: bad.append('%s 的第 %d 个图形：%s' % (w, i + 1, t))
            if not isinstance(p, dict) or p.get('type') not in ('poly', 'line', 'dot', 'pixels'): say('type 只能是 poly, line, dot, pixels'); continue
            if p.get('color') not in C and not HEX.match(str(p.get('color'))): say('colors 里没有 %r 这个颜色' % p.get('color')); continue
            if p['type'] in ('poly', 'line'):
                try: P = pair(p.get('points') or [])
                except Exception: P = []
                if len(P) < (3 if p['type'] == 'poly' else 2) or not all(inside(q) for q in P): say('points 里的点要写成 [x, y]，x 在 -2.5 ~ 3.9，y 在 -4.8 ~ 6'); continue
                if len(P) > 80: say('点太多，最多 80 个')
                if p['type'] == 'line' and num(p.get('width')) and p['width'] < .02: say('线太细，离远了会糊成一片，至少 0.02')
                p = {**p, 'points': P[:80]}
            elif p['type'] == 'dot':
                if not inside(p.get('at') or []) or not num(p.get('r')): say('at 要写成 [x, y]，r 是半径'); continue
            elif not inside(p.get('at') or []) or not all(isinstance(r, str) for r in (p.get('rows') or [0])): say('pixels 要有 at 和 rows，rows 是一行一行的字符串'); continue
            L[w].append(p)
    if total > T['limit']: bad.append('图形太多：%d 个，最多 %d 个' % (total, T['limit']))
    if not total: bad.append('back 和 palm 里都没有图形')
    return C, L, bad, total


def smooth(P, closed):
    n = len(P); at = (lambda i: P[i % n]) if closed else (lambda i: P[max(0, min(n - 1, i))]); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for k in range(8): t = k / 8; out.append([.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)])
    return out if closed else out + [P[-1]]


def paint(C, L, side, guide):
    from PIL import Image, ImageDraw
    k = S * AA; px = lambda p: ((p[0] - T['x'][0]) * k, (T['y'][1] - p[1]) * k); im = Image.new('RGB', (W * AA, H * AA), (20, 22, 25)); d = ImageDraw.Draw(im); up = side == 'back'; main = C['main' if up else 'palm']
    d.polygon([px(p) for p in T['palm']], fill=main)
    for i, f in enumerate(T['fingers']): d.polygon([px(p) for p in f['outline']], fill=C['side'] if up and i in (0, 3, 4) else main)
    # 只在手的范围里画
    mask = Image.new('L', im.size, 0); m = ImageDraw.Draw(mask); m.polygon([px(p) for p in T['palm']], fill=255)
    for f in T['fingers']: m.polygon([px(p) for p in f['outline']], fill=255)
    for p in L[side]:
        c = C.get(p['color'], p['color']); lay = Image.new('L', im.size, 0); q = ImageDraw.Draw(lay)
        if p['type'] == 'dot': x, y = px(p['at']); r = p['r'] * k; q.ellipse((x - r, y - r, x + r, y + r), fill=255)
        elif p['type'] == 'pixels':
            z = p.get('size', .08)
            for j, row in enumerate(p['rows']):
                for i, ch in enumerate(row):
                    if ch == '#': a, b = px((p['at'][0] + i * z, p['at'][1] - j * z)); q.rectangle((a, b, a + z * k, b + z * k), fill=255)
        else:
            P = smooth(p['points'], p['type'] == 'poly' or p.get('closed')) if p.get('curve') and len(p['points']) > 2 else p['points']; Q = [px(a) for a in P]
            if p['type'] == 'poly': q.polygon(Q, fill=255)
            else:
                w = max(1, int(p.get('width', .06) * k)); Q = Q + [Q[0]] if p.get('closed') else Q; q.line(Q, fill=255, width=w, joint='curve')
                for x, y in Q: q.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=255)
        a = p.get('alpha', 1); lay = Image.composite(lay, Image.new('L', im.size, 0), mask)
        if a < 1: lay = lay.point(lambda v: int(v * a))
        im.paste(Image.new('RGB', im.size, c), (0, 0), lay)
    if guide:
        g = (120, 128, 138)
        for f in T['fingers']:
            d.line([px(p) for p in f['outline']], fill=g, width=2)
            for j in f['joints'] + [f['knuckle']]: x, y = px(j); d.ellipse((x - 5, y - 5, x + 5, y + 5), outline=(255, 210, 120), width=2)
        x0, y0, x1, y1 = T['best']; d.rectangle((*px((x0, y1)), *px((x1, y0))), outline=(120, 220, 170), width=2)
        for y in (T['wrist'], T['cuff']): d.line((*px((-1.3, y)), *px((1.4, y))), fill=(255, 130, 110), width=2)
    return im.resize((W, H), Image.LANCZOS)


def sheet(C, L, out, guide=False):
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (W * 2 + 20, H + 26), (12, 13, 15)); d = ImageDraw.Draw(im); px = lambda p, o: (o + (p[0] - T['x'][0]) * S, 26 + (T['y'][1] - p[1]) * S)
    for n, s in enumerate(('back', 'palm')):
        o = n * (W + 20); im.paste(paint(C, L, s, guide), (o, 26)); d.text((o + 8, 6), ('back of the hand' if s == 'back' else 'palm') + '   (thumb on the right)', fill=(255, 225, 120))
        if guide:
            for x in range(-2, 4): d.text(px((x, -4.62), o), str(x), fill=(150, 156, 164))
            for y in range(-4, 6): d.text(px((-2.48, y), o), str(y), fill=(150, 156, 164))
            for f in T['fingers']: d.text(px((f['joints'][0][0] - .2, f['joints'][0][1] + .3), o), f['en'], fill=(235, 238, 242))
            d.text(px((-1.1, 1.1), o), 'best place for the main picture', fill=(120, 220, 170)); d.text(px((-.9, T['wrist'] + .02), o), 'wrist', fill=(255, 130, 110)); d.text(px((-.9, T['cuff'] + .02), o), 'cuff', fill=(255, 130, 110))
    im.save(out)


def main():
    if len(sys.argv) < 3 or sys.argv[1] not in ('check', 'draw', 'template'): raise SystemExit(__doc__)
    if sys.argv[1] == 'template': sheet({k: '#33383f' if k in ('main', 'palm') else '#2a2e34' for k in T['colors']}, {'back': [], 'palm': []}, sys.argv[2], True); return print('图片存在', sys.argv[2])
    try: o = json.load(open(sys.argv[2], encoding='utf-8-sig'))
    except ValueError as e: raise SystemExit('不是正确的 JSON：%s' % e)
    C, L, bad, n = vet(o); print('%s：%d 个图形' % (o.get('name') or '没起名', n))
    if sys.argv[1] == 'draw': f = sys.argv[3] if len(sys.argv) > 3 else os.path.splitext(sys.argv[2])[0] + '.png'; sheet(C, L, f); print('图片存在', f)
    print('要改的地方：' if bad else '检查全部通过')
    for i, t in enumerate(bad): print('  %d. %s' % (i + 1, t))
    sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
