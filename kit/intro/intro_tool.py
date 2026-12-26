#!/usr/bin/env python3
"""开场动画的打包和检查。只用 Python 自带的东西。没有条件跑也没关系：没打包的 .html 能直接在游戏里试放。
    python3 intro_tool.py pack  example/intro.html  intro.html     把引用的 stage.js、白模都塞进一个文件，再检查一遍
    python3 intro_tool.py check intro.html                         只检查
"""
import os, re, sys
MAX = 3_000_000

def pack(src, out):
    base, s = os.path.dirname(os.path.abspath(src)), open(src, encoding='utf8').read()
    def put(m):
        for d in (base, os.path.dirname(base), os.getcwd()):
            p = os.path.join(d, m.group(1))
            if os.path.isfile(p): return '<script>' + open(p, encoding='utf8').read().replace('</script', '<\\/script') + '</script>'
        sys.exit('找不到引用的文件：' + m.group(1))
    s = re.sub(r'<script\s+src="([^"]+)"\s*>\s*</script>', put, s); open(out, 'w', encoding='utf8').write(s); print('打包好了：', out)

def check(p):
    s, bad, warn = open(p, encoding='utf8').read(), [], []; n = len(s.encode()); own = '\n'.join(x for x in re.findall(r'<script>(.*?)</script>', s, re.S) if 'window.AIMPEX ||=' not in x[:60] and 'Aimpex 开场动画用的小引擎' not in x[:200])
    if n > MAX: bad.append(f'太大了：{n/1e6:.1f} MB，要小于 {MAX/1e6:.0f} MB。没用到的白模别放进来')
    refs = [os.path.basename(x) for x in re.findall(r'<(?:script|link|img|iframe|video|audio)[^>]+(?:src|href)=["\'](?!data:)([^"\']+)', s, re.I)]; odd = [x for x in refs if not re.fullmatch(r'(stage|clips|(cast|gun|map)-[a-z0-9-]+)\.js', x)]
    if odd: bad.append('引用了包里没有的文件：' + '、'.join(odd))
    elif refs: warn.append('还没打包，引用着 ' + '、'.join(refs) + '。能直接在游戏里试放；想双击就能看，用 pack 打成一个')
    if re.search(r'https?://(?!www\.w3\.org)', own) or re.search(r'\b(fetch|XMLHttpRequest|WebSocket|importScripts|sendBeacon|EventSource)\b|\bimport\s*\(', own): bad.append('不能上网：去掉网址、fetch 这类东西')
    if re.search(r'\b(localStorage|sessionStorage|indexedDB|document\.cookie|parent\.(?!postMessage)|top\.)', own): bad.append('不能碰存储和外面的网页')
    if 'Show.run(' not in own and "aimpex: 'ready'" not in s: bad.append('没有用 Show.run，也没有自己说 ready 和 done')
    m = re.search(r'length:\s*([\d.]+)', own)
    if m and not 5 <= float(m.group(1)) <= 25: bad.append(f'长度是 {m.group(1)} 秒，要在 5 到 25 秒之间')
    for k in ('tw', 'en', 'ja'):
        if not re.search(r'\b' + k + r"\s*:\s*['\"`]", own): warn.append(f'没看到 {k} 的文字，画面上的字要有四种语言')
    if re.search(r'apex legends|respawn|\bEA\b|wraith|恶灵|传奇英雄', own, re.I): warn.append('出现了 Apex 的名字，要用 Aimpex 自己的')
    print(f'{p}：{n/1e6:.2f} MB'); [print('  不行：', x) for x in bad]; [print('  注意：', x) for x in warn]; print('可以交了' if not bad else '改好再交'); return not bad

if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) == 3 and a[0] == 'pack': pack(a[1], a[2]); sys.exit(0 if check(a[2]) else 1)
    if len(a) == 2 and a[0] == 'check': sys.exit(0 if check(a[1]) else 1)
    print(__doc__); sys.exit(2)
