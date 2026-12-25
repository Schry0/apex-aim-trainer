// ───────────────────────── 换弹：左手离开护木，去拔弹匣、插新的、拉枪栓 ─────────────────────────
// 时间都写“做到几成”：0 是刚开始，1 是能开枪。每把枪的换弹速度怎么调，动作都对得上。弹药在 0.78 的时候装满，弹匣在那以前就插好了
// 枪上没有、只在换弹时才看得到的小东西：霰弹、步枪弹、快速装弹器、掉出来的空弹壳。画在它们装进去以后该在的位置
const PROPS = (() => {
  const T = (color, z0, z1, r, y = 0, x = 0) => ({ type: 'tube', color, x, y, z: [z0, z1], r }), RED = '#b23a2e', BRASS = '#c79a45', TIP = '#b06a3c', ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(r * Math.sin((i + .5) * TAU / n), r * Math.cos((i + .5) * TAU / n))).flat(), shell = (z, y = 0, x = 0) => [T(BRASS, z - 1.15, z - .8, .4, y, x), T(RED, z - .82, z + 1.05, .365, y, x)];
  return {
    mastiff: { prop: shell(4.8, -2.8) }, r3030: { prop: [T(BRASS, 1.9, 3.4, .2, -.3, -2.1), T(TIP, 3.4, 4.05, [.19, .07], -.3, -2.1)] }, pk: { prop: [-1.6, -.8, 0, .8, 1.6].flatMap(d => shell(3.4 + d * .92, -1.55 - Math.abs(d) * .05)).concat([{ type: 'box', color: '#2c2f33', from: [-.2, -2.1, 1.1], to: [.2, -1.86, 5.8] }]) },
    wingman: { prop: [...ring(6, .72, (y, x) => [T(BRASS, 1.6, 2.75, .2, y + .6, x), T(TIP, 2.75, 3.2, [.19, .08], y + .6, x)]), T('#2b2e33', 1.3, 1.62, .98, .6), T('#7b7f83', -.9, 1.32, .36, .6)], brass: ring(6, .72, (y, x) => [T(BRASS, 2.2, 3.5, .21, y + .6, x)]) }, mozam: { brass: [-.42, .42].flatMap(x => shell(2.6, .55, x)) },
  };
})();
// 手指勾着枪栓往后拉；捏着小东西
const HOOK = [3, 34, 72, 40, 0, 38, 76, 42, -4, 44, 78, 42, -9, 50, 76, 42, 30, 34, 112, 18, 12], AWAY6 = [3.2, -13.5, 5.5];
// 每把枪怎么换。way 是哪一种；at 是换弹时枪端在哪，加在平时的姿势上：[右, 上, 后, 右转, 抬头, 侧倾]；turn 是托着弹匣的手往哪边偏多少度；out 是弹匣往哪拔 [往左, 上, 后]；rock 是插进去时先斜着几度再扶正；
// throw 是空仓时一甩就把旧弹匣甩掉；far 是弹匣离枪栓远，插好以后不拍弹匣，直接过去；bolt 是空仓时左手去哪拉枪栓 [离中线多远, 上, 前]，拉多长；没有枪栓的在 pat 那里拍一下；hold 是打空以后枪栓停在后面，拍那一下才弹回去
const LOADS = {
  r301: { way: 'mag', at: [-0.4, 2.3, -5, -13, 4, 31], out: [.5, -6.2, -1.6], throw: 1, hold: 1, pat: [1.1, .7, 3.6] },
  flatline: { way: 'mag', far: 1, at: [-3.5, 2.6, -13.4, -27, 2, 34], out: [.8, -6.4, -2.4], rock: 26, pat: [1.2, .4, 2.6] },
  nemesis: { way: 'mag', at: [-0.6, 1, -4.5, -14, 4, 34], out: [1, -5.8, -1], pat: [1.3, .6, 6] },
  hemlok: { way: 'mag', at: [-0.4, 1.7, -4.6, -13, 4, 32], out: [.4, -6.2, .4], throw: 1, bolt: [1.45, 2.4, 3.9], pull: 1.7 },
  havoc: { way: 'cell', at: [-3.2, .6, -9.5, -28, 3, 22] },
  r99: { way: 'mag', at: [-0.4, 2.1, -5, -13, 5, 32], out: [.5, -6.2, -2.6], throw: 1, bolt: [.95, 2.35, -3.2], pull: 1.7 },
  car: { way: 'mag', at: [-0.4, 1.3, -4.4, -13, 4, 34], out: [.8, -5.8, .4], throw: 1, hold: 1, pat: [1.3, .9, 3.4] },
  volt: { way: 'mag', at: [-0.4, 1.7, -4.4, -13, 4, 34], out: [.8, -5.8, .4], bolt: [1.3, .6, .2], pull: 1.6 },
  alternator: { way: 'mag', far: 1, at: [-1.3, 4.9, -8, -13, 13, 30], out: [.8, -6.8, 1.6], throw: 1, bolt: [1.35, 2.7, 3.4], pull: 1.5 },
  prowler: { way: 'mag', far: 1, at: [-3.4, 2.3, -14.4, -28, 4, 33], out: [.8, -6, .4], rock: -14, bolt: [1.15, 1.65, 7.4], pull: 1.7 },
  re45: { way: 'mag', far: 1, at: [-0.1, 3.7, -7.6, -9, 14, 18], out: [.4, -6.6, 1.8], throw: 1, hold: 1, pat: [.7, .7, -.4] },
  wingman: { way: 'cyl', at: [-1.1, 1.7, -5.4, -18, 6, -12] },
  pk: { way: 'lever', at: [-1.8, 2.8, -5, -15, 6, 44] },
  mastiff: { way: 'tube', at: [-1.8, 3, -5, -15, 6, 46] },
  eva: { way: 'mag', at: [-0.5, 1.8, -4.8, -13, 4, 33], out: [.6, -6.4, 1.2], bolt: [1.25, .35, 8], pull: 1.6 },
  mozam: { way: 'dual', at: [-1, 2.6, -1.4, -8, 34, 16] },
  g7: { way: 'mag', at: [-0.6, 1.8, -4.8, -14, 4, 32], out: [.4, -6, .3], bolt: [1.15, 1.3, 1.6], pull: 1.6 },
  longbow: { way: 'mag', at: [-0.6, 1.8, -4.8, -14, 4, 32], out: [.4, -6, .3], bolt: [1.25, .8, 2.5], pull: 1.7 },
  sentinel: { way: 'mag', at: [-0.5, 1.7, -4.8, -14, 4, 32], out: [.4, -5.6, .3], pat: [1.1, .6, 4.6] },
  kraber: { way: 'mag', at: [-0.8, 2, -5.4, -15, 4, 34], out: [.6, -6.2, .4], pat: [1.25, .6, 5.6] },
  charge: { way: 'cell', at: [-3.2, .6, -9.5, -28, 3, 22], cx: 1.62 },
  r3030: { way: 'gate', at: [-2.2, 1.6, -5.4, -20, 3, 26] },
  spitfire: { way: 'mag', at: [-0.8, 2, -5, -15, 4, 34], out: [1.4, -5.6, .3], bolt: [1.6, 2.4, 3.7], pull: 1.7 },
};
const mid34 = (A, B, k) => { if (k <= 0) return A; if (k >= 1) return B; const o = A.map((v, i) => lerp(v, B[i], k)), n = (a, b, c) => { const l = Math.hypot(o[a], o[b], o[c]) || 1; o[a] /= l; o[b] /= l; o[c] /= l; }; n(2, 6, 10); const d = o[0] * o[2] + o[4] * o[6] + o[8] * o[10]; o[0] -= d * o[2]; o[4] -= d * o[6]; o[8] -= d * o[10]; n(0, 4, 8); o[1] = o[6] * o[8] - o[10] * o[4]; o[5] = o[10] * o[0] - o[2] * o[8]; o[9] = o[2] * o[4] - o[6] * o[0]; return o; };
// 左右对调一次：左手是照着镜子里的枪算的，零件要换回真的这一边
const unflip = m => m.map((v, i) => ((i % 4 === 0) !== (i < 4) ? -v : v)), mat44 = (o, m) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = m[r * 4 + c]; o[3] = o[7] = o[11] = 0; o[15] = 1; return o; };
// 一组零件占多大：高低、前后、左右，还有中间那一截的前后宽度、往前倾多少度
function sizeOf(G, k) {
  const [s, n] = G.part[k], V = G.v, a = [9, 9, 99], b = [-9, -9, -99]; for (let i = s; i < s + n; i++) for (let j = 0; j < 3; j++) { const v = V[i * 14 + j]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); }
  const cut = y => { let z0 = 99, z1 = -99, x = 0; for (let i = s; i < s + n; i += 3) for (let j = 0; j < 3; j++) { const p = (i + j) * 14, q = (i + (j + 1) % 3) * 14, h = V[p + 1], g = V[q + 1]; if ((h - y) * (g - y) > 0 || h === g) continue; const u = (y - h) / (g - h), z = lerp(V[p + 2], V[q + 2], u); z0 = Math.min(z0, z); z1 = Math.max(z1, z); x = Math.max(x, Math.abs(lerp(V[p], V[q], u))); } return z0 > z1 ? null : [z0, z1, x]; }, y = lerp(a[1], b[1], .4), h = (b[1] - a[1]) * .16, c = cut(y) || [a[2], b[2], b[0]], u = cut(y + h) || c, d = cut(y - h) || c, f = cut(lerp(a[1], b[1], .22)) || c;
  return { lo: a[1], hi: b[1], z0: -b[2], z1: -a[2], y, w: c[2], c: -(c[0] + c[1]) / 2, foot: -(f[0] + f[1]) / 2, d: (c[1] - c[0]) / 2, lean: clamp(Math.atan2((d[0] + d[1] - u[0] - u[1]) / 2, 2 * h) / DEG, -40, 40) };
}
// 皮肤的枪栓可以不在原来的地方：离得远就去它真正在的地方拉，不会拉空气
function boltOf(G, at) { const q = G.part.bolt; if (!q) return at; let x = 0, a = [99, 99], b = [-99, -99]; for (let i = q[0]; i < q[0] + q[1]; i++) { x = Math.max(x, -G.v[i * 14]); for (const [j, v] of [[0, G.v[i * 14 + 1]], [1, -G.v[i * 14 + 2]]]) { a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); } } const y = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; return x > .2 && Math.hypot(y - at[1], z - at[2]) > .8 ? [x + .15, y, z] : at; }
// 左手在这把枪上能去的几个地方，手指怎么握着。g 是握着的东西：竖着的弹匣、横着的弹
function spotsOf(w, G) {
  if (G.spots) return G.spots; const L = LOADS[w.id], hold = gripsOf(w), mk = g => ({ G: seat(g), pose: clasp(g) }), S = {}, slim = [48, 22, 146, 0, 0];
  if (L.way === 'mag' && G.part.mag) { const b = sizeOf(G, 'mag'); const h = Math.min(1.25, (b.hi - b.lo) / 2 + .1); S.mag = mk({ c: [0, b.lo + h * Math.cos(b.lean * DEG) + .02, -b.foot], tilt: -b.lean, under: true, lean: L.turn ?? 34, hx: h, hd: b.w + .02, rd: .2, cz: -.62, thumb: [34, 30, 120, 0, 0], tip: 16 }); S.size = b; }
  if (L.way === 'cell' && G.part.mag) { const b = S.size = sizeOf(G, 'mag'); S.mag = mk({ c: [L.cx ?? .75, (b.lo + b.hi) / 2, -(b.z0 + b.z1) / 2], turn: 52, lean: -38, hx: .9, hd: 1.1, rd: .8, cz: -1.3, thumb: slim, tip: 14 }); }
  // 横着的弹：手从下面、从左边过来
  if (L.way === 'tube') S.prop = mk({ c: [0, -2.8, -4.5], turn: 56, lean: -34, hx: .37, hd: .37, rd: .36, cz: -2.1, yaw: 12, thumb: slim, tip: 24 }); if (L.way === 'gate') S.prop = mk({ c: [2.1, -.3, -2.4], turn: 60, lean: -30, hx: .22, hd: .22, rd: .2, cz: -2.5, yaw: 24, thumb: slim, tip: 26 }); if (L.way === 'lever') S.prop = mk({ c: [0, -1.65, -3.3], turn: 50, lean: -40, hx: .42, hd: .6, rd: .3, cz: -1.7, yaw: 8, thumb: slim, tip: 18 }); if (L.way === 'cyl') S.prop = mk({ c: [0, .6, .5], turn: 40, lean: -50, hx: .37, hd: .37, rd: .36, cz: -2.6, yaw: 38, thumb: slim, tip: 26 });
  // 拉枪栓：手在枪的左边，手指朝里勾住，手心朝后。拍一下：手掌平着贴过去
  { const B = bonesOf(HOOK), p = on34(B[5], -.42, 0, -.5), at = L.bolt && boltOf(G, L.bolt); if (at) { const m = shift(unit34(), at[0] + .28, at[1] + .05, -at[2]); rotY(m, 74); rotX(m, 24); S.bolt = { G: shift(m, -p[0], -p[1], -p[2]), pose: HOOK }; } const q = L.pat; if (q) { const m = shift(unit34(), q[0], q[1], -q[2]); rotX(m, 28); S.bolt = { G: shift(m, .8, 0, .9), pose: FLAT }; } }
  // 手枪平时只用右手，左手从屏幕外面来
  const far = S.mag || S.prop; S.fore = hold.l || (far && { G: [...far.G].map((v, i) => v + [0, 0, 0, 6, 0, 0, 0, -12, 0, 0, 0, 6][i]), pose: far.pose }); return G.spots = S;
}
// ── 时间表。hand：[几成, 去哪, 往左, 上, 后, 手张开多少]，位置从那个地方的握姿算起；gun：枪跟着抖的一下；own：弹匣这时候跟着谁；cue：什么时候响什么 ──
const LOAD_PLAY = {
  // 拔出来，换一个，插进去，再往上拍一下
  mag(L, S) { const [x, y, z] = L.out, r = L.rock || 0; return {
    hand: [[0, 'fore', 0, 0, 0, 0], [.055, 'fore', .7, -1, .1, .85], [.12, 'mag', 1.6, -3, .1, 1], [.155, 'mag', .2, -1.7, .1, .9], [.19, 'mag', 0, 0, 0, 0], [.215, 'mag', 0, -.12, 0, 0], [.305, 'mag', x, y, z, 0], [.4, 'mag', ...AWAY6, 0], [.44, 'mag', 3, -12.5, 4.8, 0], [.52, 'mag', x * .9, y * .8, z * .9, 0], [.585, 'mag', x * .25, y * .27, z * .3, 0], [.62, 'mag', x * .05, y * .09, z * .1, 0], [.64, 'mag', 0, 0, 0, 0], [.672, 'mag', .05, -1.5, .1, .5], [.706, 'mag', 0, -.2, 0, .25], [.745, 'mag', .5, -2.4, .1, .8], [.82, 'fore', L.far ? 2.6 : 1.8, L.far ? -4 : -2.6, .3, .95], [.89, 'fore', .35, -1.2, .1, .7], [.955, 'fore', 0, 0, 0, 0], [1, 'fore', 0, 0, 0, 0]],
    gun: [[.17, null], [.235, [.05, -.4, .15, .4, -1.5, 1.8]], [.36, null], [.595, null], [.665, [-.05, .55, -.15, -.4, 2, -2.2]], [.8, null]],
    own: [[0, 'gun'], [.2, 'hand'], [.425, 'new'], [.64, 'gun']], rock: [r, .5, .64], up: [0, .16], down: [.76, .98], cue: [[.04, 'rustle', .4], [.2, 'magout', .7], [.64, 'magin', .8], [.706, 'grab', .45]] }; },
  // 打空了：旧弹匣甩掉或者拔掉，插新的，再拉一下枪栓（没有枪栓的拍一下机匣）
  empty(L, S) { const [x, y, z] = L.out, r = L.rock || 0, t = L.throw, p = L.pull || 0, a = [t ? [.045, 'fore', .8, -1.2, .4, .8] : [.045, 'fore', .7, -1, .1, .85], ...(t ? [[.17, 'mag', 4.4, -9, 4, .6], [.27, 'mag', ...AWAY6, 0]] : [[.095, 'mag', 1.6, -3, .1, 1], [.122, 'mag', .2, -1.7, .1, .9], [.15, 'mag', 0, 0, 0, 0], [.17, 'mag', 0, -.12, 0, 0], [.24, 'mag', x, y, z, 0], [.315, 'mag', ...AWAY6, 0]])]; return {
    hand: [[0, 'fore', 0, 0, 0, 0], ...a, [.345, 'mag', 3, -12.5, 4.8, 0], [.41, 'mag', x * .9, y * .8, z * .9, 0], [.465, 'mag', x * .25, y * .27, z * .3, 0], [.496, 'mag', x * .05, y * .09, z * .1, 0], [.515, 'mag', 0, 0, 0, 0], ...(L.far ? [[.55, 'mag', .5, -2, 0, .7]] : [[.54, 'mag', .05, -1.4, .1, .5], [.562, 'mag', 0, -.2, 0, .25], [.588, 'mag', 1, -2.8, -.2, .75]]), [.628, 'bolt', 4, -3.4, -.3, .85], [.654, 'bolt', 1.5, -.7, -.1, .5], [.676, 'bolt', 0, 0, 0, 0],
      ...(p ? [[.69, 'bolt', 0, 0, .1, 0], [.735, 'bolt', .05, .05, p, 0], [.757, 'bolt', 1.4, .1, p + .4, .6], [.8, 'bolt', 3.6, -3.2, p, .85]] : [[.697, 'bolt', 1, .1, .1, 0], [.72, 'bolt', 0, 0, 0, 0], [.752, 'bolt', 1.6, -.2, .2, .2], [.795, 'bolt', 3.4, -3.4, 0, .85]]), [.862, 'fore', 1.6, -3, .3, .95], [.912, 'fore', .3, -1.2, .1, .7], [.962, 'fore', 0, 0, 0, 0], [1, 'fore', 0, 0, 0, 0]],
    gun: [...(t ? [[0, null], [.06, [.1, .4, 0, 1.4, 2, -4]], [.13, [-.2, -.6, .1, -1.4, -2.6, 5]], [.25, null]] : [[.13, null], [.19, [.05, -.4, .15, .4, -1.5, 1.8]], [.3, null]]), [.475, null], [.535, [-.05, .55, -.15, -.4, 2, -2.2]], [.63, null], [.735, [.5, -.8, .4, 1.4, -1.6, 2.4]], [.86, null]],
    own: [[0, 'gun'], t ? [.085, 'drop'] : [.155, 'hand'], [.335, 'new'], [.515, 'gun']], rock: [r, .4, .515], bolt: p ? [.685, .735, .748, .768] : L.hold ? [-1, -.5, .722, .742] : null, up: [0, .13], down: [.785, .985], cue: [[.03, 'rustle', .4], t ? [.085, 'magout', .8] : [.155, 'magout', .7], [.515, 'magin', .85], [.565, 'grab', .4], ...(p ? [[.7, 'pull', .7], [.76, 'snap', .8]] : [[.72, 'grab', .6], [.728, L.hold ? 'snap' : 'tick', .75]])] }; },
  // 哈沃克：从机匣左边把能量罐抽出来，塞一个满的，推到底
  cell(L, S) { return {
    hand: [[0, 'fore', 0, 0, 0, 0], [.055, 'fore', .8, -1, .3, .85], [.15, 'mag', 3, -.4, .2, 1], [.2, 'mag', 0, 0, 0, 0], [.225, 'mag', .1, 0, .1, 0], [.31, 'mag', 4.6, -2.4, 1.4, 0], [.4, 'mag', 7, -13, 6, 0], [.45, 'mag', 6.4, -12, 5, 0], [.55, 'mag', 4.2, -1.6, .8, 0], [.605, 'mag', 1.3, 0, .1, 0], [.65, 'mag', 0, 0, 0, 0], [.69, 'mag', 1.5, .1, 0, .5], [.725, 'mag', .1, 0, 0, .1], [.765, 'mag', 2.6, -1.4, 0, .6], [.8, 'mag', 4, -5, -1, .9], [.865, 'fore', 2, -3.2, .3, .95], [.915, 'fore', .3, -1.2, .1, .7], [.962, 'fore', 0, 0, 0, 0], [1, 'fore', 0, 0, 0, 0]],
    gun: [[.18, null], [.25, [.2, -.1, .1, 1.3, -.8, -1.8]], [.37, null], [.6, null], [.67, [.3, .1, 0, 1.7, .5, -2.2]], [.8, null]], own: [[0, 'gun'], [.21, 'hand'], [.425, 'new'], [.65, 'gun']], up: [0, .14], down: [.79, .97], cue: [[.04, 'rustle', .4], [.21, 'magout', .7], [.32, 'cellout', .5], [.65, 'magin', .8], [.67, 'cellin', .6], [.725, 'grab', .4]] }; },
  // 小帮手：甩开转轮，抬起枪口倒掉空弹壳，把六发一起塞进去，手腕一甩合上
  cyl(L, S) { return {
    hand: [[0, 'fore', 0, 0, 0, 0], [.3, 'prop', 5, -11, 6, 0], [.42, 'prop', 2.4, -3, 4.4, 0], [.49, 'prop', 1.3, -.8, 1.9, 0], [.545, 'prop', 1.12, -.8, .35, 0], [.575, 'prop', 1.25, -.95, .9, .1], [.62, 'prop', 2.4, -2, 2.8, .5], [.76, 'prop', 5, -11, 6, .6], [1, 'fore', 0, 0, 0, 0]],
    gun: [[0, null], [.07, [.2, .3, 0, 1.4, 3, 4]], [.215, [.4, 1.6, 1.2, 4, 40, -8]], [.29, [.4, 1.5, 1.3, 4, 41, -7]], [.43, [0, -.2, 0, 0, -9, -4]], [.56, [0, -.3, -.1, 0, -10, -4]], [.64, [-.1, .1, 0, -1.5, -3, -8]], [.705, [.3, .3, -.1, 2.6, 1.6, 7]], [.83, null]], own: [[0, 'gun']], prop: [.3, .57], brass: [.215, .5], cyl: [.085, .15, .655, .7], spin: [.5, .98, 900], up: [0, .12], down: [.76, .97], cue: [[.1, 'cylopen', .7], [.23, 'brass', .6], [.55, 'magin', .55], [.6, 'spin', .5], [.7, 'snap', .85]] }; },
  // 和平：扳开杠杆，把一排弹塞进下面，合上杠杆。打空的时候多上一次膛
  lever(L, S, empty) { const k = empty ? .8 : 1; return {
    hand: [[0, 'fore', 0, 0, 0, 0], [.06 * k, 'fore', .6, -1, .3, .8], [.2 * k, 'prop', 3.4, -11, 5, 0], [.3 * k, 'prop', 3, -10, 4.4, 0], [.42 * k, 'prop', .9, -3.8, 1.6, 0], [.5 * k, 'prop', .1, -.9, .2, 0], [.555 * k, 'prop', 0, 0, 0, 0], [.6 * k, 'prop', .4, -1.4, .1, .5], [.645 * k, 'prop', 0, -.3, 0, .3], [.72 * k, 'prop', 1.6, -1.7, -.6, .9], [.86 * k, 'fore', .7, -1.2, .1, .8], [.93 * k, 'fore', 0, 0, 0, 0], [1, 'fore', 0, 0, 0, 0]],
    gun: [[.5 * k, null], [.575 * k, [0, .5, -.15, -.4, 1.8, -2]], [.7 * k, null], ...(empty ? [[.74, null], [.84, [.4, -1, .7, 4, 9, -9]], [.89, [.35, -.9, .65, 3.6, 8.4, -8.4]], [.99, null]] : [])], own: [[0, 'gun']], prop: [.16 * k, .555 * k], lever: [[.05 * k, 0], [.13 * k, 1], [.72 * k, 1], [.8 * k, 0], ...(empty ? [[.78, 0], [.84, 1], [.89, 1], [.94, 0]] : [])], up: [0, .18 * k], down: empty ? [.64, .8] : [.76, .97], cue: [[.07 * k, 'rack', .7], [.555 * k, 'magin', .75], [.645 * k, 'grab', .4], [.79 * k, 'lock', .8], ...(empty ? [[.82, 'rack', .8], [.93, 'lock', .9]] : [])] }; },
  // 双持莫桑比克：两把一起抬起来抖掉空弹壳，压到屏幕下面装好，再甩上来
  dual(L, S) { return { hand: null, gun: [[0, null], [.1, [.3, .9, .3, 2, 10, 5]], [.2, [.1, .2, .1, 0, 2, 2]], [.42, [1.4, -13, 1, 10, -46, 20]], [.56, [1.6, -14, 1, 12, -48, 22]], [.78, [-.1, .5, -.2, -.8, 5, -3]], [.92, null]], own: [[0, 'gun']], brass: [.13, .36], bolt: [.72, .77, .8, .84], up: [0, .1], down: [.78, .97], cue: [[.03, 'rustle', .5], [.14, 'brass', .55], [.42, 'magin', .55], [.54, 'magin', .55], [.77, 'pull', .6], [.83, 'snap', .7]] }; },
};
// 一发一发装的：每一发里手怎么动，1 就是推进去的那一刻
const LOOP = { tube: [[0, 0, 0, 0, .3], [.2, 1.2, -2.6, .8, .5], [.45, 2.4, -5.4, 2.4, 0], [.72, .8, -1.9, 1, 0], [.88, .05, -.1, 0, 0], [1, 0, .45, -.8, 0]], gate: [[0, 0, 0, 0, .15], [.35, 1.5, -.7, 1.3, .1], [.6, 1.3, -.5, 1.2, 0], [1, -.45, .05, -.5, 0]] };
const inKeys = (K, t) => { let j = 1; while (j < K.length - 1 && K[j][0] < t) j++; return j; };

// ── 换弹这一刻的样子：O 是枪偏了多少，hand 是左手在哪、怎么握，弹匣和小零件在哪 ──
class Load {
  constructor() { this.O = new Float64Array(6); this.N = new Float64Array(6); this.k = 0; this.u = 0; this.hand = null; this.on = false; this.say = () => {}; this.M = {}; this.last = null; this.d = { bolt: 0, lever: 0, open: 0, spin: 0 }; }
  // q 是枪的状态，G 是枪的模型。换弹被打断或者做完了，手和枪都是滑回去的，不会跳
  update(dt, q, G) {
    const L = LOADS[q.w.id], go = q.reloading && !!L && G?.id === q.w.id; if (go && (!this.on || q.t < this.was)) { this.empty = q.ammo <= 0; this.n0 = q.ammo; this.P = null; this.uw = -1; this.seg = -1; this.dur = q.dur; } const had = this.on; this.on = go; this.was = q.t;
    if (!go) { if (had && L && q.w.seg && this.seg >= 0 && q.ammo > this.seg) this.say(L.way === 'tube' ? 'shellin' : 'roundin', .8); if (had) { this.F = [this.k, ...this.O]; this.gone = 0; } this.gone = Math.min(1, (this.gone ?? 1) + dt / .2); const e = this.F ? 1 - smooth(0, 1, this.gone) : 0; this.k = e * (this.F?.[0] || 0); for (let i = 0; i < 6; i++) this.O[i] = e * (this.F?.[i + 1] || 0); this.d.bolt = L?.hold && q.ammo <= 0 && q.state === 'ready' ? 1 : Math.max(0, this.d.bolt - dt / .05); this.d.lever = Math.max(0, this.d.lever - dt / .1); this.d.open = Math.max(0, this.d.open - dt / .08); this.own = 'gun'; this.prop = this.brass = null; return; }
    const S = spotsOf(q.w, G), way = L.way; this.gone = 0; this.S = S; if (q.w.seg) return this.each(dt, q, L, S); const P = this.P ||= way === 'mag' ? LOAD_PLAY[this.empty ? 'empty' : 'mag'](L, S) : LOAD_PLAY[way](L, S, this.empty), u = this.u = clamp(q.t / q.dur, 0, 1); for (const [at, s, v] of P.cue) if (this.uw < at && u >= at) this.say(s, v); this.uw = u;
    const k = this.k = smooth(...P.up, u) * (1 - smooth(...P.down, u)); along6(P.gun, u, this.N); for (let i = 0; i < 6; i++) this.O[i] = L.at[i] * k + this.N[i];
    this.hand = P.hand && this.follow(P.hand, u); let o = P.own[0]; for (const e of P.own) if (u >= e[0]) o = e; this.own = o[1]; this.since = (u - o[0]) * q.dur;
    // 弹匣斜着进去再扶正
    { const [r, a, b] = P.rock || [0, 0, 1]; this.tilt = r && this.own === 'new' ? r * (1 - smooth(a, b, u)) : 0; }
    const B = P.bolt; this.d.bolt = B ? smooth(B[0], B[1], u) * (1 - smooth(B[2], B[3], u)) : 0; const V = P.lever; if (V) { const j = inKeys(V, u); this.d.lever = u >= V[V.length - 1][0] ? 0 : lerp(V[j - 1][1], V[j][1], smooth(V[j - 1][0], V[j][0], u)); } const C = P.cyl; this.d.open = C ? smooth(C[0], C[1], u) * (1 - smooth(C[2], C[3], u)) : 0; const W = P.spin; this.d.spin = W ? W[2] * (1 - (1 - clamp((u - W[0]) / (W[1] - W[0]), 0, 1)) ** 2.4) : 0;
    this.prop = P.prop && u >= P.prop[0] && u < P.prop[1]; this.brass = P.brass && u >= P.brass[0] && u < P.brass[1] ? (u - P.brass[0]) * q.dur : null;
  }
  // 一发一发装
  each(dt, q, L, S) {
    const [a, b, c] = q.w.seg.map(v => v / q.rel), first = q.ammo === this.n0, left = q.magMax - q.ammo, len = first ? a : b, p = clamp(1 - (q.segAt - q.t) / len, 0, 1), K = LOOP[L.way], end = left <= 0; this.u = clamp(q.t / q.dur, 0, 1); if (q.ammo !== this.seg) { if (this.seg >= 0) this.say(L.way === 'tube' ? 'shellin' : 'roundin', .8); else this.say('rustle', .4); this.seg = q.ammo; this.kick = 0; }
    this.kick = (this.kick ?? 9) + dt; const out = end ? smooth(0, Math.max(.05, c), q.t - (q.dur - c)) : left === 1 && !c ? smooth(.5, 1, p) * .5 : 0, k = this.k = (first ? smooth(0, Math.min(.8, .3 / a), p) : 1) * (1 - out), h = first ? 0 : smooth(0, .07, this.kick) * (1 - smooth(.07, .26, this.kick)); for (let i = 0; i < 6; i++) this.O[i] = L.at[i] * k + [0, .35, -.25, 0, 1.2, -1.4][i] * h;
    // 第一发：手先从护木过来
    const j = inKeys(K, p), A = K[j - 1], B = K[j], e = smooth(A[0], B[0], p), off = [1, 2, 3].map(i => lerp(A[i], B[i], e)), at = this.put('prop', off, lerp(A[4], B[4], e)); this.hand = first && p < .45 ? this.mix(this.put('fore', [.6 * smooth(0, .15, p), -1.4 * smooth(0, .15, p), 0], smooth(0, .12, p)), at, smooth(.08, .45, p)) : end ? this.mix(this.put('prop', [0, 0, 0], .3), this.put('fore', [0, 0, 0], 0), out) : at; this.prop = !end && (first ? p > .3 : p > (L.way === 'tube' ? .3 : .3)); this.own = 'gun'; this.brass = null; this.d.bolt = this.d.open = this.d.lever = 0;
  }
  // 手在某个地方，再挪一点，张开一点
  put(k, [x, y, z], open) { const s = this.S[k] || this.S.fore; if (!s) return null; const G = [...s.G]; G[3] += x; G[7] += y; G[11] += z; return { G, pose: open > 0 ? mixPose(s.pose, OPEN, open) : s.pose }; }
  mix(a, b, k) { return !a ? b : !b ? a : { G: mid34(a.G, b.G, k), pose: mixPose(a.pose, b.pose, k) }; }
  // 沿着时间表走：位置用曲线接，经过时不停顿；朝向和手指在两个地方之间慢慢换
  follow(K, u) {
    const n = K.length, j = inKeys(K, u), at = i => { const e = K[i], s = this.S[e[1]] || this.S.fore; return [s.G[3] + e[2], s.G[7] + e[3], s.G[11] + e[4]]; }, A = at(j - 1), B = at(j), h = K[j][0] - K[j - 1][0], t = clamp((u - K[j - 1][0]) / h, 0, 1), hp = j > 1 ? K[j - 1][0] - K[j - 2][0] : 0, hn = j < n - 1 ? K[j + 1][0] - K[j][0] : 0, P = hp ? at(j - 2) : A, N = hn ? at(j + 1) : B, k = smooth(0, 1, t), a = this.put(K[j - 1][1], [0, 0, 0], K[j - 1][5]), b = this.put(K[j][1], [0, 0, 0], K[j][5]), o = this.mix(a, b, k), G = [...o.G];
    for (let i = 0; i < 3; i++) { const d = (B[i] - A[i]) / h; G[3 + i * 4] = curve(A[i], B[i], hp ? bend((A[i] - P[i]) / hp, d, hp, h) : 0, hn ? bend(d, (N[i] - B[i]) / hn, h, hn) : 0, h, t); } return { G, pose: o.pose };
  }
  // 手把东西从原来的位置带到了哪（枪的坐标，4×4）
  carry(k, o) { const s = this.S[k], h = this.hand; if (!s || !h) return null; const G = this.tilt ? rotX([...h.G], this.tilt) : h.G; return mat44(o, unflip(aff([], G, inv34(s.G)))); }
  // 会动的零件：null 不动，HIDE 不画
  part(k, o) {
    if (k === 'mag') { if (this.own === 'gun') return null; if (this.own === 'drop') { const t = this.since, a = -190 * t * DEG, c = Math.cos(a), s = Math.sin(a), b = this.S.size, y = b.y, z = -b.c; if (t > .5) return HIDE; o.fill(0); o[0] = o[15] = 1; o[5] = c; o[6] = s; o[9] = -s; o[10] = c; o[12] = -9 * t; o[13] = y - c * y + s * z - 26 * t - 190 * t * t; o[14] = z - s * y - c * z + 5 * t; return o; } return this.carry('mag', o); }
    if (k === 'prop') return this.prop ? this.carry('prop', o) : HIDE;
    if (k === 'brass') { const t = this.brass; if (t == null || t > .55) return HIDE; const a = 160 * t * DEG, c = Math.cos(a), s = Math.sin(a), y = .6, z = -2.8; o.fill(0); o[0] = o[15] = 1; o[5] = c; o[6] = s; o[9] = -s; o[10] = c; o[12] = -10 * t - 1; o[13] = y - c * y + s * z - .8 - 120 * t * t; o[14] = z - s * y - c * z + 26 * t; return o; } return undefined;
  }
}
