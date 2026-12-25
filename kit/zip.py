# 打成压缩包：python3 zip.py <文件夹> <输出.zip>。图片先压小；里面不记时间，内容没变，压出来就一个字节也不差
import os, sys, zipfile
from PIL import Image
src, out = sys.argv[1:3]
for r, _, F in os.walk(src):
    for f in F:
        if f.endswith('.png'):
            p = os.path.join(r, f); Image.open(p).convert('RGB').quantize(96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(p, optimize=True)
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
L = sorted(os.path.relpath(os.path.join(r, f), src) for r, _, F in os.walk(src) for f in F if '__pycache__' not in r)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for n in L:
        i = zipfile.ZipInfo(n.replace(os.sep, '/'), (2026, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
        z.writestr(i, open(os.path.join(src, n), 'rb').read())
print(out, len(L), '个文件', round(os.path.getsize(out) / 1e6, 2), 'MB')
