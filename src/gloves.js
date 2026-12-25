// ───────────────────────── 手套：花纹全部用代码画（款式和配色参考 CS 的运动手套，不含游戏素材） ─────────────────────────
// 画在展开的平面上，左半张手背、右半张手心，1 英寸 GP 个像素。两张画布：一张颜色，一张高低（红，越亮越高）和光泽（绿）
const GP = 140, GLOVE_W = FLATBOX[2] * GP, GLOVE_H = FLATBOX[3] * GP;
const tone = (c, k, a = 1) => { const q = hex(c).map(v => Math.round(255 * (k < 0 ? v * (1 + k) : v + (1 - v) * k))); return `rgba(${q},${a})`; };
// 手指上的点：第 i 根，离指根 s 英寸，往大拇指那边偏 e 英寸
const onDigit = (i, s, e = 0) => { const D = DIGIT[i], t = i < 4 ? D.fan : .72, c = Math.cos(t), n = Math.sin(t); return [D.at[1] + e * c + s * n, -D.at[2] - e * n + s * c]; };
// 光滑地穿过一串点；手指上从 s0 到 s1 的一截，两头可以鼓一点
const flow = (p, shut) => { const q = new Path2D(), n = p.length, at = i => p[shut ? (i + n) % n : clamp(i, 0, n - 1)]; q.moveTo(...p[0]); for (let i = 0; i < (shut ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); q.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c); } if (shut) q.closePath(); return q; };
const trace = p => { const q = new Path2D(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); return q; };
const sock = (i, s0, s1, bow = 0, l = -.52, r = .52) => { const q = trace([onDigit(i, s0, l), onDigit(i, s0 + bow * .75, l * .5), onDigit(i, s0 + bow, 0), onDigit(i, s0 + bow * .75, r * .5), onDigit(i, s0, r), onDigit(i, s1, r), onDigit(i, s1, l)]); q.closePath(); return q; };
const crease = (i, s, bow = 0, w = .52) => flow([-1, -.5, 0, .5, 1].map(e => onDigit(i, s + bow * (1 - e * e), e * w)));

// ── 面料：c 是底色，d 是花纹的颜色。画满整半张，外面先剪好形状 ──
const PX = [-2.5, 3.9], PY = [-4.8, 6], CLOTH = {
  // 混色的细线
  _heather(a, r, n, k = 1) { const L = new Path2D(), D = new Path2D(); for (let i = 0; i < n; i++) { const x = lerp(...PX, r()), y = lerp(...PY, r()), q = i % 2 ? L : D; q.moveTo(x, y); q.lineTo(x + (r() - .5) * .02, y + .05 + r() * .17); } a.lineWidth = .015; a.strokeStyle = `rgba(255,255,255,${.1 * k})`; a.stroke(L); a.strokeStyle = `rgba(0,0,0,${.22 * k})`; a.stroke(D); },
  _ribs(b, w = .05, k = 22) { const q = new Path2D(); for (let x = PX[0]; x < PX[1]; x += w) { q.moveTo(x, PY[0]); q.lineTo(x, PY[1]); } b.globalCompositeOperation = 'lighter'; b.lineWidth = w * .5; b.strokeStyle = `rgb(${k},0,0)`; b.stroke(q); b.globalCompositeOperation = 'source-over'; },
  // 三角格子的三组边，按深浅分成几堆
  _lattice(u, r, keep, tiers) { const T = Array.from({ length: tiers }, () => new Path2D()), h = u * .866, at = (i, j) => [PX[0] + (i + (j & 1) / 2) * u, PY[0] + j * h]; for (let j = 0; j * h < 10.9; j++) for (let i = -1; i * u < 6.6; i++) for (const [p, q] of [[1, 0], [j & 1, 1], [(j & 1) - 1, 1]]) if (r() < keep) { const t = T[r() * tiers | 0]; t.moveTo(...at(i, j)); t.lineTo(...at(i + p, j + q)); } return T; },
  knit(a, b, c, d, r) { this._heather(a, r, 5200, .8); this._ribs(b); a.strokeStyle = tone(d, 0, .1); a.lineWidth = .012; const q = new Path2D(); for (let y = PY[0]; y < PY[1]; y += .09) { q.moveTo(PX[0], y); q.lineTo(PX[1], y); } a.stroke(q); },
  // 几何线：炭黑底上断断续续的三角线，有几块亮一点
  grid(a, b, c, d, r) {
    this._heather(a, r, 5200); this._ribs(b, .05, 16); const u = .34, h = u * .866; for (let j = 0; j * h < 10.9; j++) for (let i = 0; i * u < 6.6; i++) if (r() < .3) { const x = PX[0] + (i + (j & 1) / 2) * u, y = PY[0] + j * h; a.fillStyle = tone(d, 0, .08 + r() * .2); a.beginPath(); a.moveTo(x, y); a.lineTo(x + u, y); a.lineTo(x + u / 2, y + (r() < .5 ? h : -h)); a.fill(); }
    this._lattice(u, r, .74, 3).forEach((q, i) => { a.lineWidth = .018; a.strokeStyle = tone(d, .2, [.3, .6, .95][i]); a.stroke(q); b.globalCompositeOperation = 'lighter'; b.lineWidth = .026; b.strokeStyle = `rgb(${[10, 18, 28][i]},0,0)`; b.stroke(q); b.globalCompositeOperation = 'source-over'; });
  },
  // 暗纹：黑底上一团一团的深棕、墨绿
  blot(a, b, c, d, r) { for (let i = 0; i < 420; i++) { const x = lerp(...PX, r()), y = lerp(...PY, r()), k = i % 3; a.fillStyle = [tone(d, 0, .55), tone(c, -.6, .6), 'rgba(43,48,38,.4)'][k]; a.beginPath(); for (let j = 0; j < 6; j++) { const u = x + (r() - .5) * .34, v = y + (r() - .5) * .42, w = .03 + r() * .11; a.moveTo(u + w, v); a.ellipse(u, v, w, .03 + r() * .09, 0, 0, TAU); } a.fill(); } this._heather(a, r, 3600, .6); this._ribs(b, .055, 20); },
  // 金属丝编织：一片一片亮度不一样
  weave(a, b, c, d, r) { a.fillStyle = tone(c, -.55); a.fillRect(PX[0], PY[0], 6.4, 10.8); for (let j = 0; j < 128; j++) for (let i = -1; i < 44; i++) { const k = r(), x = PX[0] + i * .15 + (j & 1) * .075, y = PY[0] + j * .085, w = .132 - r() * .02; a.fillStyle = k < .62 ? tone(c, k * .28) : tone(d, k * .5 - .62, .5 + k * .5); a.fillRect(x, y, w, .068); b.fillStyle = `rgb(${104 + k * 36 | 0},${70 + k * 150 | 0},0)`; b.fillRect(x, y, w, .068); } },
  // 鳞片：一排压一排
  scale(a, b, c, d, r) { const P = [tone(c, .04), tone(c, .16), tone(d, -.35), tone(d, -.1), '#24426b', tone(c, -.35)]; for (let j = 0; j < 112; j++) for (let i = -1; i < 41; i++) { const x = PX[0] + (i + (j & 1) / 2) * .165, y = PY[0] + j * .1, k = r(); a.fillStyle = 'rgba(8,8,16,.85)'; a.beginPath(); a.ellipse(x, y, .09, .125, 0, 0, TAU); a.fill(); a.fillStyle = P[k * 6 | 0]; a.beginPath(); a.ellipse(x, y + .012, .072, .1, 0, 0, TAU); a.fill(); a.fillStyle = tone(d, .55, .12 + k * .4); a.beginPath(); a.ellipse(x - .015, y - .045, .038, .022, 0, 0, TAU); a.fill(); b.fillStyle = 'rgb(84,90,0)'; b.beginPath(); b.ellipse(x, y, .09, .125, 0, 0, TAU); b.fill(); b.fillStyle = `rgb(${124 + k * 26 | 0},150,0)`; b.beginPath(); b.ellipse(x, y - .01, .066, .088, 0, 0, TAU); b.fill(); } },
  // 迷宫：每一格随便拆一面墙，剩下的墙描成亮线
  maze(a, b, c, d, r) { const u = .2, q = new Path2D(), n = 33, m = 56; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = PX[0] + i * u, y = PY[0] + j * u, k = r() < .5; if (r() < .25) { a.fillStyle = tone(d, -.45, .22); a.fillRect(x, y, u, u); } if (k) { q.moveTo(x, y + u); q.lineTo(x + u, y + u); } else { q.moveTo(x + u, y); q.lineTo(x + u, y + u); } } this._heather(a, r, 2600, .7); a.lineWidth = .1; a.strokeStyle = tone(c, -.5, .85); a.stroke(q); a.lineWidth = .042; a.strokeStyle = tone(d, 0, .85); a.stroke(q); a.lineWidth = .014; a.strokeStyle = tone(d, .5, .6); a.stroke(q); b.globalCompositeOperation = 'lighter'; for (const [w, k] of [[.085, 14], [.05, 18]]) { b.lineWidth = w; b.strokeStyle = `rgb(${k},0,0)`; b.stroke(q); } b.globalCompositeOperation = 'source-over'; },
  // 斑点：大大小小的圆斑，外面一圈白边
  cell(a, b, c, d, r) {
    this._heather(a, r, 2600, .7); const D = []; for (let i = 0; i < 3400; i++) { const s = i < 500 ? .17 + r() * .14 : i < 1500 ? .08 + r() * .08 : .025 + r() * .03, x = lerp(...PX, r()), y = lerp(...PY, r()); if (D.some(q => Math.hypot(q[0] - x, (q[1] - y) * .85) < q[2] + s + .035)) continue; D.push([x, y, s]); }
    for (const [x, y, s] of D) { const t = r() * 6, e = r() * .34, M = s > .1 ? [[0, 0, .86], [Math.cos(t) * .42, Math.sin(t) * .42, .62 + e], [Math.cos(t + 2.6) * .4, Math.sin(t + 2.6) * .4, .6]] : [[0, 0, 1]], go = (k, z) => { k.beginPath(); for (const [u, v, w] of M) { const q = s * (w + z - 1); k.moveTo(x + u * s + q, y + v * s); k.arc(x + u * s, y + v * s, q, 0, TAU); } }; go(a, 1.16); a.fillStyle = '#bfe0f6'; a.fill(); go(a, 1); a.fillStyle = s < .06 ? tone(c, .1) : tone(d, r() * .14); a.fill(); if (s > .12) { go(a, .66); a.fillStyle = tone(d, -.25, .7); a.fill(); } go(b, 1.16); b.fillStyle = 'rgb(140,90,0)'; b.fill(); go(b, .96); b.fillStyle = 'rgb(112,60,0)'; b.fill(); }
  },
  // 三角网：整齐的亮线，交点再亮一点
  tri(a, b, c, d, r) { this._heather(a, r, 2600, .7); const u = .25; this._lattice(u, r, .97, 3).forEach((q, i) => { a.lineWidth = .05; a.strokeStyle = tone(c, -.5, .6); a.stroke(q); a.lineWidth = .026; a.strokeStyle = tone(d, [-.32, -.16, .1][i], .82); a.stroke(q); b.globalCompositeOperation = 'lighter'; b.lineWidth = .034; b.strokeStyle = 'rgb(22,16,0)'; b.stroke(q); b.globalCompositeOperation = 'source-over'; }); a.fillStyle = tone(d, .5, .8); for (let j = 0; j * u * .866 < 10.9; j++) for (let i = 0; i < 27; i++) { a.beginPath(); a.arc(PX[0] + (i + (j & 1) / 2) * u, PY[0] + j * u * .866, .021, 0, TAU); a.fill(); } },
  // 千鸟格：四根深线、四根浅线，二上二下织出来的样子，边画成直的
  tooth(a, b, c, d, r) { const t = .068, q = new Path2D(); for (let y = PY[0]; y < PY[1]; y += t * 8) for (let x = PX[0]; x < PX[1]; x += t * 8) for (const p of [[0, 0, 4, 0, 4, 4, 0, 4], [0, 4, 2, 4, 0, 6], [0, 8, 4, 4, 4, 6, 2, 8], [6, 0, 8, 0, 4, 4, 4, 2], [8, 2, 8, 4, 6, 4]]) { for (let i = 0; i < p.length; i += 2) q[i ? 'lineTo' : 'moveTo'](x + p[i] * t, y + p[i + 1] * t); q.closePath(); } a.fillStyle = d; a.fill(q); this._heather(a, r, 4200, .8); this._ribs(b, t, 18); },
  // 侧面用的：小网眼、皮革、撒点、碎箔
  mesh(a, b, c) { const D = new Path2D(); for (let j = 0; j < 122; j++) for (let i = 0; i < 65; i++) { const x = PX[0] + (i + (j & 1) / 2) * .1, y = PY[0] + j * .09; D.moveTo(x + .025, y); D.arc(x, y, .025, 0, TAU); } a.fillStyle = tone(c, -.62, .8); a.fill(D); b.globalCompositeOperation = 'multiply'; b.fillStyle = 'rgb(170,255,255)'; b.fill(D); b.globalCompositeOperation = 'source-over'; },
  grain() {},
  speck(a, b, c, d, r) { for (let k = 0; k < 2; k++) { const q = new Path2D(); for (let i = 0; i < 3800; i++) { const x = lerp(...PX, r()), y = lerp(...PY, r()), s = .007 + r() ** 3 * .018; q.rect(x, y, s, s * (1.5 + r() * 4)); } a.fillStyle = k ? tone(c, .34, .5) : tone(c, -.75, .6); a.fill(q); } this._heather(a, r, 5200, 1.3); this._ribs(b, .06, 14); },
  foil(a, b, c, d, r) { for (let i = 0; i < 4200; i++) { const x = lerp(...PX, r()), y = lerp(...PY, r()), k = r(), s = .05 + r() * .09, t = r() * 6; a.fillStyle = tone(c, k * .8 - .42, .6); const go = q => { q.beginPath(); for (let j = 0; j < 3; j++) q[j ? 'lineTo' : 'moveTo'](x + Math.cos(t + j * 2.1) * s, y + Math.sin(t + j * 2.1) * s * .8); q.fill(); }; go(a); b.fillStyle = `rgb(${96 + k * 56 | 0},${70 + k * 120 | 0},0)`; go(b); } },
};
// 很细的颗粒：颜色的深浅和表面的高低都抖一点
const GRIT = {};
function grit(kind) {
  if (GRIT[kind]) return GRIT[kind]; const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), r = makeRng(31), N = Array.from({ length: n * n }, r), at = (i, j) => N[(i & 511) + (j & 511) * n], soft = (i, j, w) => { const u = i / w, v = j / w, p = u | 0, q = v | 0, f = smooth(0, 1, u - p), g = smooth(0, 1, v - q); return lerp(lerp(at(p * w, q * w), at(p * w + w, q * w), f), lerp(at(p * w, q * w + w), at(p * w + w, q * w + w), f), g); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (i + j * n) * 4, s = (at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1)) / 4; if (kind) im.data[o] = s * 44; else im.data[o] = im.data[o + 1] = im.data[o + 2] = 178 + s * 26 + soft(i, j, 16) * 20 + soft(i, j, 128) * 48; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); return GRIT[kind] = c;
}

// 照现成的一副接着改：花纹、中间、侧面，胶条取最鲜艳的那种
const ownOf = G => { const q = c => { const v = hex(c); return Math.max(...v) - Math.min(...v); }; return [G.pat, G.c[0], G.c[2], [G.c[3], G.c[4], G.c[5]].reduce((a, b) => (q(b) > q(a) + .02 ? b : a))]; };
// ── 自己配的那副：花纹和三种颜色，剩下的颜色从这三种里推出来 ──
const GLOVE9 = { L: [] }, gloveOf = (id, own) => { const G = GID[id] || GLOVE0.find(x => x.id === id) || GLOVE9.L.find(x => x.id === id) || GLOVES[0]; if (G.c) return G; const [p, a, s, r] = own, dim = (c, k) => '#' + hex(c).map(v => Math.round(255 * clamp(k < 0 ? v * (1 + k) : v + (1 - v) * k, 0, 1)).toString(16).padStart(2, '0')).join(''), dark = hex(a).reduce((q, v) => q + v, 0) < 1.5; return { pat: p, on: s === a ? 'same' : 'speck', c: [a, dim(a, dark ? .42 : -.45), s, r, dim(r, -.22), r, dim(s, .12), dim(a, -.4), dim(s, -.2)] }; };

// ── 一副手套。返回 [颜色, 高低和光泽] 两张画布 ──
function paintGlove(id, own) {
  const G = gloveOf(id, own), [cc, cd, cs, cr, ci, ch, ct, cp, cq] = G.c, r = makeRng(9), C = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = GLOVE_W * 2; c.height = GLOVE_H; return c; }), [a, b] = C.map(c => c.getContext('2d')), both = f => { f(a); f(b); };
  const fill = (p, c, h = 116, g = 60) => { a.fillStyle = c; a.fill(p); b.fillStyle = `rgb(${h},${g},0)`; b.fill(p); }, all = trace([[-2.5, -4.8], [3.9, -4.8], [3.9, 6], [-2.5, 6]]);
  const inside = (p, f) => { both(x => { x.save(); x.clip(p); }); f(); both(x => x.restore()); }, cloth = (k, c, d, h, g) => { fill(all, c, h, g); CLOTH[k](a, b, c, d, r); };
  const line = (x, p, w, c) => { x.lineWidth = w; x.strokeStyle = c; x.stroke(p); }, high = (p, w, k) => { b.globalCompositeOperation = k < 0 ? 'multiply' : 'lighter'; line(b, p, w, k < 0 ? `rgb(${255 + k},255,255)` : `rgb(${k},0,0)`); b.globalCompositeOperation = 'source-over'; };
  const shade = (p, w, k) => { for (const [q, o] of [[1, .12], [.62, .16], [.32, .26]]) line(a, p, w * q, `rgba(0,0,0,${o * k})`); };
  // 缝线：两边往下凹，线脚横着跨过去
  const seam = (p, w = 1, thread = cs) => { shade(p, .26 * w, 1.1); line(a, p, .026, 'rgba(0,0,0,.62)'); high(p, .15 * w, -26); high(p, .09 * w, -40); high(p, .04 * w, -62); a.lineCap = b.lineCap = 'butt'; both(x => x.setLineDash([.024, .056])); line(a, p, .1 * w, tone(thread, .25, .5)); high(p, .1 * w, 30); both(x => { x.setLineDash([]); x.lineCap = 'round'; }); };
  // 凸起来的胶条
  const bar = (p, q, w = .092) => { const l = trace([p, q]); line(a, l, w * 2, 'rgba(0,0,0,.3)'); line(a, l, w * 1.45, 'rgba(0,0,0,.42)'); line(a, l, w, cr); line(a, l, w * .38, tone(cr, .3, .75)); high(l, w * 1.6, -34); high(l, w, 36); high(l, w * .72, 32); high(l, w * .4, 16); b.globalCompositeOperation = 'lighten'; line(b, l, w, 'rgb(0,165,0)'); b.globalCompositeOperation = 'source-over'; };
  const hide = (p, c, g = 120) => fill(p, c, 120, g);
  const folds = (i, s, n, w = .5, k = 1) => { for (let j = 0; j < n; j++) { const p = crease(i, s + j * .11, .03 - j * .02, w); shade(p, .12, .8 * k); high(p, .09, -36); high(p, .04, -40); } };
  const half = (k, f) => { both(x => { x.save(); x.beginPath(); x.rect(k * GLOVE_W, 0, GLOVE_W, GLOVE_H); x.clip(); x.setTransform(GP, 0, 0, -GP, k * GLOVE_W - FLATBOX[0] * GP, GLOVE_H + FLATBOX[1] * GP); x.lineCap = x.lineJoin = 'round'; }); f(); both(x => x.restore()); };
  const L = DIGIT.map(d => [d.len[0], d.len[0] + d.len[1], d.len[0] + d.len[1] + d.len[2]]), hem = trace([[-2.5, -4.36], [3.9, -4.36], [3.9, -4.9], [-2.5, -4.9]]);
  // 两条弯月形的嵌条：贴着中间那块的两边，从手腕一直到指缝
  const inA = [[.81, 1.95], [.75, 1.15], [.66, .4], [.56, -.3], [.55, -.95], [.66, -1.5]], outA = [[.82, -1.78], [1.12, -1.3], [1.25, -.5], [1.15, .3], [1.03, 1.05], [.95, 1.95]], inB = [[-.84, 1.55], [-.76, .9], [-.7, .3], [-.64, -.3], [-.66, -.85], [-.78, -1.25]], outB = [[-.9, -1.5], [-1.16, -1], [-1.25, -.3], [-1.13, .4], [-1.01, 1], [-.93, 1.55]];
  half(0, () => {
    // 侧面和食指、小指、大拇指先铺满，再盖上中间那一大块
    cloth(G.on === 'same' ? G.pat : G.on, G.on === 'same' ? cc : cs, cd, 116, 60);
    const mid = trace([[-1, -4.9], [-.95, -3.4], [-.86, -2.4], ...inB.slice().reverse(), onDigit(2, .4, -.56), onDigit(2, 4.4, -.6), onDigit(1, 4.8, .6), onDigit(1, .4, .5), ...inA, [.58, -2.1], [.5, -2.7], [.54, -3.5], [.72, -4.9]]); mid.closePath();
    if (G.on !== 'same') inside(mid, () => cloth(G.pat, cc, cd, 116, 50)); for (const p of [flow([[-1, -4.9], [-.95, -3.4], [-.86, -2.4], [-.82, -1.4]]), flow([[.72, -4.9], [.54, -3.5], [.5, -2.7], [.58, -2.1], [.74, -1.66]])]) { shade(p, .7, .8); seam(p, .8); }
    const up = (i, e) => [onDigit(i, L[i][0] + .14, e), onDigit(i, .85, e)]; inA.unshift(...up(0, -.6), [.8, 2.05]); outA.push([.99, 2], ...up(0, -.3).reverse()); inB.unshift(...up(3, .6), [-.84, 1.7]); outB.push([-.99, 1.65], ...up(3, .3).reverse());
    for (const [q, w] of [[[...inA, ...outA], 1], [[...inB, ...outB], .9]]) { const p = flow(q, true); hide(p, ci, 90); inside(p, () => { shade(p, .34, 1.1); }); seam(p, w * .8); }
    // 指缝：中指和无名指之间
    shade(trace([[-.02, 1.35], onDigit(1, 1.2, -.5)]), .3, 1); shade(trace([[-.02, 1.35], onDigit(2, 1.2, .5)]), .3, 1);
    // 指尖的皮革：食指和小指从第二节开始整个包住，中指和无名指只包最前面
    for (const i of [0, 3]) { const s = L[i][0] + .16; hide(sock(i, s, 6, .05), G.tip || ct); seam(crease(i, s, .05)); shade(crease(i, L[i][1], .04), .3, .7); }
    for (const i of [1, 2]) { const s = L[i][1] + .4; hide(sock(i, s, 6, .1), ct, 150); seam(crease(i, s, .1), .8); for (const [u, v] of [[.3, -.14], [.3, .14], [.44, 0]]) { const [x, y] = onDigit(i, s + u, v); a.fillStyle = 'rgba(0,0,0,.5)'; a.beginPath(); a.arc(x, y, .028, 0, TAU); a.fill(); } for (const q of [-.07, .07]) seam(crease(i, L[i][0] + q, .03), .6); }
    // 指根的骨节鼓起来，绷紧的地方亮一点
    for (let i = 0; i < 4; i++) { const [x, y] = onDigit(i, -.12); for (const [q, o] of [[.4, .025], [.28, .035], [.16, .04]]) { a.fillStyle = `rgba(255,255,255,${o})`; a.beginPath(); a.ellipse(x, y, q * .8, q, 0, 0, TAU); a.fill(); } folds(i, i % 3 ? L[i][0] - .28 : L[i][0] - .06, i % 3 ? 0 : 2, .4, .7); }
    // 大拇指：外侧是侧面的料，关节那段是软皮，指尖包住
    const w = [[1.66, -.47], [1.4, -.38], [1.06, -.16], [.82, .12], [.72, .42], [.74, .78]].map(q => onDigit(4, ...q)), T = trace([...w, onDigit(4, 2.7, .75), onDigit(4, 2.7, -.54), onDigit(4, 2, -.52)]); T.closePath(); hide(T, cp, 100); seam(flow(w), .8); folds(4, 1.62, 6, .5); hide(sock(4, 2.42, 5, .1), G.tip || ct); seam(crease(4, 2.42, .1, .56));
    // 袖口：松紧带、包边
    for (const y of [-2.28, -2.12]) seam(flow([[-.86, y], [-.15, y - .06], [.58, y]]), .7); for (const y of [-3.44, -3.57]) seam(trace([[-.96, y], [.54, y]]), .6, cr);
    // 胶条：顺着筋腱，指节上也有
    for (const x of [-.7, -.35, 0, .33]) { bar([x * 1.06, -4.16], [x * 1.03, -3.78]); if (x < .3) bar([x + .06, -3.24], [x * .92 + .06, -2.6]); }
    for (const [x0, y0, x1, y1] of [[-.46, -1.46, -.48, -.76], [-.18, -1.62, -.19, -.56], [.1, -1.62, .13, -.56], [.36, -1.46, .4, -.76], [-.46, -.38, -.5, .3], [-.18, -.2, -.22, .5], [.15, -.2, .22, .5], [.41, -.38, .48, .3], [-.46, .74, -.47, 1.2], [.36, .84, .41, 1.3]]) bar([x0, y0], [x1, y1]);
    for (const i of [1, 2]) { bar(onDigit(i, .42), onDigit(i, 1.18)); bar(onDigit(i, L[i][0] + .34), onDigit(i, L[i][0] + .86)); }
    // 手腕两侧的小标记：几道斜杠
    for (const [x, k] of [[.98, 1], [-1.02, -1]]) for (let i = 0; i < 3; i++) { const p = trace([[x - .13 * k, -3.62 + i * .3], [x + .15 * k, -3.34 + i * .3]]); line(a, p, .15, 'rgba(0,0,0,.45)'); line(a, p, .085, ci); high(p, .1, 44); }
    hide(hem, ch, 90); seam(trace([[-2.5, -4.36], [3.9, -4.36]]), .7);
  });
  half(1, () => {
    hide(all, cp, 96);
    // 上半个手掌一块料，指根那边是波浪形的边
    const pad = [[-1.9, -.75], [-1.2, -.5], [-.4, -.55], [.3, -.3], [.85, .1], [1.9, .35], [1.9, 1.35], [1.3, 1.42], [.9, 1.2], [.42, 1.55], [-.02, 1.22], [-.46, 1.4], [-.86, 1.05], [-1.27, 1.05], [-1.9, .9]], P = flow(pad, true); hide(P, cq, 70); inside(P, () => CLOTH._ribs(b, .06, 16)); seam(P, .8);
    // 大拇指根那一圈，中间留一块椭圆
    const T = flow([[1.9, -2.6], [.75, -2.45], [.2, -1.9], [.12, -1.1], [.5, -.45], [1.15, -.1], onDigit(4, 1.35, -.6), onDigit(4, 1.35, .7), [2.4, -1.6]], true); hide(T, ct, 90); seam(T, .8); const E = flow([[.62, -1.75], [.5, -1.15], [.85, -.62], [1.35, -.45], [1.62, -.8], [1.4, -1.4], [1, -1.8]], true); hide(E, cp, 80); seam(E, .7);
    // 手指：两侧是嵌条的颜色，每个关节一道折
    for (let i = 0; i < 5; i++) { for (const q of [-1, 1]) { const e = i > 3 ? .4 : .33, s = i > 3 ? 1.35 : .35, k = [onDigit(i, s, q * .66), onDigit(i, s + .3, q * (e + .08)), onDigit(i, s + .75, q * e), onDigit(i, L[i][2] - .05, q * e * .92), onDigit(i, L[i][2] + .22, q * e * .5)], p = trace([...k, onDigit(i, 6, q * e * .5), onDigit(i, 6, q * .66)]); p.closePath(); fill(p, i > 3 ? ct : ci, 112, 80); seam(flow(k), .6); } const tip = flow([-1, -.6, 0, .6, 1].map(e => onDigit(i, L[i][2] + .26 - e * e * .24, e * (i > 3 ? .38 : .31)))); hide(sock(i, L[i][2] + .2, 6, .06), i > 3 ? ct : ci, 100); seam(tip, .6); folds(i, L[i][0] - .05, 2, .32); folds(i, L[i][1] - .05, 2, .3); if (i < 4) folds(i, L[i][0] * .55, 1, .32, .6); }
    // 袖口：搭扣带和一个方扣
    const S = trace([[-2.5, -3.86], [3.9, -3.86], [3.9, -3.1], [-2.5, -3.1]]); hide(S, G.on === 'same' ? cp : cs, 100); seam(trace([[-2.5, -3.86], [3.9, -3.86]]), .7); seam(trace([[-2.5, -3.1], [3.9, -3.1]]), .7); const K = trace([[-.3, -3.72], [.62, -3.72], [.62, -3.24], [-.3, -3.24]]); K.closePath(); fill(K, '#0c0d0f', 96, 40); line(a, K, .05, tone(ch, -.3)); high(K, .09, 50); hide(hem, ch, 90); seam(trace([[-2.5, -4.36], [3.9, -4.36]]), .7);
  });
  if (G.back?.length) half(0, () => drawMarks(a, b, G, G.back)); if (G.palm?.length) half(1, () => drawMarks(a, b, G, G.palm));          // 别人画的图案
  a.globalCompositeOperation = 'multiply'; a.fillStyle = a.createPattern(grit(0), 'repeat'); a.fillRect(0, 0, GLOVE_W * 2, GLOVE_H); b.globalCompositeOperation = 'lighter'; b.fillStyle = b.createPattern(grit(1), 'repeat'); b.fillRect(0, 0, GLOVE_W * 2, GLOVE_H); return C;
}
