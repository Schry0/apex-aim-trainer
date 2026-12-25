// ───────────────────────── 准星和分划：对局里和预览里画的是同一份 ─────────────────────────
// 形状。第 0 种和游戏里一样：四根线加中间一点，张开多少就是真实的扩散
const CROSS = ['和游戏一样', '十字', '十字加圆圈', 'T 形', 'X 形', '圆圈', '只有圆点'], RETICLE = ['跟着瞄具', '圆点', '圆圈加点', '十字', '尖角'];
// 一键套用的几套。没写的项用默认值
const CROSS0 = { csKind: 0, csLen: 8, csThick: 2, csGap: 0, csFollow: true, csDot: 2, csRing: 14, csAlpha: 95, csEdge: 50, csPel: false };
const CROSS_SETS = [['默认', {}], ['小十字', { csKind: 1, csLen: 5, csGap: -2, csFollow: false, csDot: 0 }], ['只留圆点', { csKind: 6, csDot: 3 }], ['圆圈加点', { csKind: 5, csThick: 2, csRing: 12, csFollow: false, csDot: 2 }], ['粗十字', { csKind: 1, csLen: 12, csThick: 4, csDot: 0 }]];
// 腰射准星是哪几笔。s 是扩散的半径，k 是界面缩放，都是像素：r 方块、l 线、o 圆圈、d 圆点。正中的点比线粗一半：和线一样粗的话，白芯比黑边还小，看起来是个黑点
function crossOf(S, s, k) {
  const q = S.csKind, L = [], bar = (dx, dy, g, l, w) => L.push(dx ? { t: 'r', x: dx > 0 ? g : -g - l, y: -w / 2, w: l, h: w } : { t: 'r', x: -w / 2, y: dy > 0 ? g : -g - l, w, h: l }); if (!q) { const w = Math.max(2, 2 * k), g = Math.max(4 * k, s), l = Math.max(6, 8 * k); for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) bar(x, y, g, l, w); L.push({ t: 'd', r: w * .75, sq: true }); return L; }
  const w = Math.max(Math.min(2, S.csThick), Math.round(S.csThick * k)), l = Math.max(1, Math.round(S.csLen * k)), g = Math.max(0, (S.csFollow ? Math.max(4 * k, s) : 6 * k) + S.csGap * k), ring = S.csFollow ? Math.max(S.csRing * k, s) : S.csRing * k;
  if (q <= 3) for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (q !== 3 || y !== -1) bar(x, y, g, l, w);
  if (q === 4) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.push({ t: 'l', x0: x * g * .71, y0: y * g * .71, x1: x * (g + l) * .71, y1: y * (g + l) * .71, w });
  if (q === 2 || q === 5) L.push({ t: 'o', r: ring, w }); if (S.csDot > 0 || q === 6) L.push({ t: 'd', r: Math.max(1, S.csDot || 2) * k }); return L;
}
// edge 是黑边有多重。横竖的线对齐到整像素，细线才不发虚。圆点很小的时候画成方的，也对齐，至少 3 个像素宽；它的黑边比线的细一点、淡一点。P 是画笔：对局里是显卡，预览里是画布
function drawCross(P, cx, cy, S, s, k, a, edge) {
  const L = crossOf(S, s, k), b = Math.max(1, k), c = rgb(S.cross), e = S.csKind ? S.csEdge / 100 : edge; if (S.csKind) a *= S.csAlpha / 95;
  for (const [o, col, A] of [[b, BLACK, a * e], [0, c, Math.min(1, a)]]) if (A > .01) for (const q of L) { if (q.t === 'r') P.rect(Math.round(cx + q.x) - o, Math.round(cy + q.y) - o, q.w + 2 * o, q.h + 2 * o, col, A); else if (q.t === 'l') P.line(cx + q.x0, cy + q.y0, cx + q.x1, cy + q.y1, q.w + 2 * o, col, A); else if (q.t === 'o') P.arc(cx, cy, q.r, 0, 360, q.w + 2 * o, col, A, 40); else { const e = o * .6, B = o ? A * .7 : A, n = Math.max(3, Math.round(q.r * 2)); if (q.sq || q.r < 2.4) P.rect(Math.round(cx - n / 2) - e, Math.round(cy - n / 2) - e, n + 2 * e, n + 2 * e, col, B); else P.pie(cx, cy, q.r + e, col, B); } }
}
// ── 命中反馈 ──
// 几档强弱。k 标记多大，w 多粗，t 停多久（秒）；glow 靶子闪多亮、多久；vol 声音几倍；buzz 手柄震多少；num 伤害数字几倍；ring 碎甲和击倒时有没有往外扩的一圈
const HITFX = [
  { n: '关', k: 0, w: 0, t: 0, glow: 0, last: .06, vol: 1, buzz: 0, num: 1, ring: false },
  { n: '弱', k: 1, w: 1, t: .17, glow: .26, last: .06, vol: 1, buzz: 0, num: 1, ring: false },
  { n: '标准', k: 1.35, w: 1.5, t: .23, glow: .46, last: .085, vol: 1.2, buzz: .5, num: 1.12, ring: true },
  { n: '强', k: 1.75, w: 2, t: .28, glow: .68, last: .11, vol: 1.45, buzz: .8, num: 1.28, ring: true },
  { n: '最强', k: 2.3, w: 2.6, t: .34, glow: .95, last: .14, vol: 1.7, buzz: 1, num: 1.45, ring: true },
];
// 准星周围的命中标记。h 是这一下：c 颜色、kill 击倒、head 爆头、broke 碎甲、t 过了多久（秒）；k 是界面缩放。
// 四条斜线都有；爆头换成金色，外面再加四个小尖；碎甲外面有一圈裂开的护甲；击倒是红的，更大、停得更久，再加一圈往外扩的光
function drawHit(P, cx, cy, h, Q, k) {
  if (!Q.k) return; const big = h.kill ? 1.35 : h.broke ? 1.15 : 1, life = Q.t * (h.kill ? 1.9 : h.broke ? 1.4 : 1); if (h.t >= life) return;
  const u = h.t / life, a = 1 - u * u, pop = 1 + .35 * Math.max(0, 1 - h.t / .05) * (Q.k > 1 ? 1 : 0), o = (7 * Q.k * big * pop + h.t * 26) * k, l = 8 * Q.k * big * k, w = 2.2 * Q.w * k * (h.kill ? 1.2 : 1), X = (x, y, r0, r1, W, c, A) => { P.line(cx + x * r0, cy + y * r0, cx + x * r1, cy + y * r1, W + 1.8 * k, BLACK, A * .4); P.line(cx + x * r0, cy + y * r0, cx + x * r1, cy + y * r1, W, c, A); };
  for (const x of [-1, 1]) for (const y of [-1, 1]) X(x, y, o, o + l, w, h.c, a);
  if (!Q.ring) return; const r = (o + l) * 1.42;
  if (h.head && !h.kill) for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) X(x, y, r + 1 * k, r + (4 + 3 * Q.k) * k, w * .9, h.c, a * .95);
  if (h.broke && !h.kill) for (let i = 0; i < 6; i++) P.arc(cx, cy, r * (1 + u * .55), i * 60 + 8, i * 60 + 52, w * 1.1, h.c, a * .9, 8);
  if (h.kill) P.arc(cx, cy, r * (.85 + u * 1.1), 0, 360, w * (1.3 - u * .8), h.c, a * .85, 40);
}
// 开镜的分划。id 是瞄具，U 是画面高度的 1/1080，drops 是下坠刻度 [往下多少, 半宽]。狙击镜的横线竖线拉得很长，快到镜圈才停
function drawReticle(P, id, cx, cy, S, k, U, a, drops) {
  const z = S.rtSize / 100, kind = S.rtKind; if (id === 'iron') return; k *= z; U *= z;
  const c = rgb(S.reticle), w = Math.max(1, 1.5 * k), dot = r => { P.disc(cx, cy, r * 4, BLACK, a * .45); P.disc(cx, cy, r * 3, c, a); P.disc(cx, cy, r * 1.9, c, a); P.disc(cx, cy, r * .9, WHITE3, a * .85); }, line = (x0, y0, x1, y1, o = .9, W = w) => { P.line(cx + x0, cy + y0, cx + x1, cy + y1, W + 1.6 * k, BLACK, a * o * .35); P.line(cx + x0, cy + y0, cx + x1, cy + y1, W, c, a * o); };
  const gem = (x, y, r) => { for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) line(x + (p === q ? 0 : p * r), y + (p === q ? -p * r : 0), x + (p === q ? p * r : 0), y + (p === q ? 0 : -q * r), .9, w * .9); }, arc = (r, m, h, W) => { P.arc(cx, cy, r, m - h, m + h, W + 1.6 * k, BLACK, a * .35, 24); P.arc(cx, cy, r, m - h, m + h, W, c, a * .95, 24); }, low = S.rtDrop ? Math.max(0, ...drops.map(([y]) => y + 10 * k)) : 0;
  // 每种瞄具有自己的分划，照着游戏里的画：1 倍是一个点和两边的短竖线；2 倍是点和往下的竖线；3 倍横线上串着菱形；4 倍是断开的圆圈
  if (kind === 1) dot(2.2 * k); else if (kind === 2) { dot(1.7 * k); arc(24 * U, 0, 180, w * 1.4); } else if (kind === 3) { for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) line(x * 9 * k, y * 9 * k, x * 24 * k, y * 24 * k, .95); dot(1.4 * k); } else if (kind === 4) { for (const s of [-1, 1]) line(0, 0, s * 11 * k, 13 * k, .98, w * 1.6); }
  else if (id === 'x1') { dot(2.3 * k); for (const s of [-1, 1]) line(s * 50 * U, -9 * U, s * 50 * U, 7 * U, .8, w * 1.2); }
  else if (id === 'x6' || id === 'x8' || id === 'x10') {
    const T = Math.max(1, 1.15 * k), peg = (x, y, r) => { P.disc(cx + x, cy + y, r * 1.9, BLACK, a * .4); P.disc(cx + x, cy + y, r * 1.35, c, a * .95); }, tip = (x, y, dx, dy, s) => P.tri(cx + x, cy + y, cx + x + dx * s - dy * s * .5, cy + y + dy * s - dx * s * .5, cx + x + dx * s + dy * s * .5, cy + y + dy * s + dx * s * .5, c, a * .95);
    if (id === 'x6') { dot(1.1 * k); for (const s of [-1, 1]) { line(s * 13 * k, 0, s * 210 * U, 0, .85, T); line(0, s * 13 * k, 0, s * 150 * U, .7, T); for (let i = 1; i < 6; i++) peg(s * (34 + i * 30) * U, 0, 1.7 * k); peg(0, s * 62 * U, 1.7 * k); peg(0, s * 104 * U, 1.7 * k); tip(s * 232 * U, 0, -s, 0, -13 * k); P.rect(cx + (s < 0 ? -556 : 446) * U, cy - 4 * U, 110 * U, 8 * U, BLACK, a * .85); } P.rect(cx - 4 * U, cy + 420 * U, 8 * U, 124 * U, BLACK, a * .85); }
    else if (id === 'x8') { dot(.95 * k); for (const s of [-1, 1]) { line(s * 11 * k, 0, s * 262 * U, 0, .85, T); line(0, s * 11 * k, 0, s * 178 * U, .7, T); for (let i = 1; i < 6; i++) { P.arc(cx + s * i * 42 * U, cy, 3.4 * k, 0, 360, T, c, a * .9, 12); } for (let i = 1; i < 4; i++) line(-(5 + i * 2) * k, s * i * 42 * U, (5 + i * 2) * k, s * i * 42 * U, .75, T); line(s * 262 * U, -8 * k, s * 262 * U, 8 * k, .9, T * 1.6); } }
    else { dot(1.1 * k); for (const s of [-1, 1]) { line(s * 20 * k, 0, s * 96 * U, 0, .9, T); line(0, 20 * k * s, 0, 70 * U * s, .7, T); line(s * 268 * U, -150 * U, s * 300 * U, -118 * U, .8, T * 1.5); line(s * 300 * U, -118 * U, s * 300 * U, 118 * U, .55, T); line(s * 268 * U, 150 * U, s * 300 * U, 118 * U, .8, T * 1.5); for (const y of [-1, 1]) line(s * 30 * U, y * 44 * U, s * 44 * U, y * 30 * U, .9, T * 1.4); } }
  }
  else { dot(1.7 * k); const end = Math.max(26 * k, low);
    if (id === 'x2') { line(0, 9 * k, 0, end, .8); for (const s of [-1, 1]) line(s * 11 * k, 0, s * 20 * k, 0, .85); }
    else if (id === 'x3') { line(0, 10 * k, 0, end, .8); for (const s of [-1, 1]) { line(s * 16 * k, 0, s * 128 * U, 0, .85); for (const x of [34, 52, 70, 88]) gem(s * x * U, 0, 3.4 * k); line(s * 128 * U, 0, s * 146 * U, 0, .95, w * 2.4); line(s * 150 * U, -40 * U, s * 128 * U, -72 * U, .6); } }
    else { const r = 33 * U; for (const m of [-90, 0, 90, 180]) arc(r, m, m === 90 ? 24 : 32, w * 1.9); line(0, r + 8 * k, 0, Math.max(low, r + 26 * k), .8); for (const [x, y] of [[-116, -50], [-128, -22]]) P.tri(cx + x * U, cy + (y - 6) * U, cx + (x + 11) * U, cy + y * U, cx + x * U, cy + (y + 6) * U, c, a * .7); } }
  if (S.rtDrop) for (const [y, l] of drops) line(-l, y, l, y, 1);
}
// 在普通画布上画的画笔，用法和显卡那边一样。圆点那边是一张边缘发虚的贴图，看起来比写的半径小
class Pen {
  constructor(x) { this.x = x; }
  ink(c, a) { this.x.fillStyle = this.x.strokeStyle = `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`; return this.x; }
  rect(x, y, w, h, c, a = 1) { this.ink(c, a).fillRect(x, y, w, h); }
  line(x0, y0, x1, y1, w, c, a = 1) { const x = this.ink(c, a); x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
  disc(x, y, r, c, a = 1) { const g = this.ink(c, a); g.beginPath(); g.arc(x, y, r * .74, 0, TAU); g.fill(); }
  arc(x, y, r, a0, a1, w, c, a = 1) { const g = this.ink(c, a); g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a0 * DEG, a1 * DEG); g.stroke(); }
  pie(x, y, r, c, a = 1) { const g = this.ink(c, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  tri(ax, ay, bx, by, cx, cy, c, a) { const g = this.ink(c, a); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.fill(); }
}
