// ───────────────────────── 天榜猎杀的嘲讽：十一种动作，看你是怎么输的挑一句话 ─────────────────────────
// 动作是一串关键姿势，到点了就往那个姿势去，中间用弹簧接，所以手会稍微冲过头再收回来。
// 位置是身上的坐标：右、上、前，从腰算起，单位英寸，按标准身材写。R L 是两只手，re le 是手肘往哪边撇；
// rw lw 手腕 [往手心弯, 绕着小臂转, 往旁边歪]；rf lf 手指 [食指, 另外三根, 大拇指]，0 伸直 1 握紧；
// gun 枪口 [抬多高, 往右偏多少]，度，90 是朝天，过了 90 就是扛在肩上往后；held 1 是右手拿着，0 是背在背上；
// body [往前弯, 往右歪, 往右转]；head [往右转, 抬头, 往右歪]；sway 胯往右挪；low 蹲多低；w 弹簧有多快
const REST0 = { R: [11.2, -2.6, 3], re: [.9, -.1, -.5], L: [-11, -3, 2.2], le: [-.9, -.1, -.5], rw: [0, 0, 0], lw: [0, 0, 0], rf: [.9, .95, .8], lf: [.35, .4, .3], gun: [-58, -6], held: 1, body: [-3, 0, 0], head: [0, -3, 0], sway: 0, low: 0, w: 15 }, POSEK = Object.keys(REST0), flat3 = p => POSEK.flatMap(k => p[k]), POSEI = (() => { const o = {}; let n = 0; for (const k of POSEK) { o[k] = n; n += [REST0[k]].flat().length; } return o; })(), POSEN = flat3(REST0).length;
// 先把枪背到背上，两只手就空出来了。镜头滑过来的时候做，几乎看不见
const SLING = [[0, { R: [13, 19, -1], re: [1, .2, -.3], held: 0 }], [.2, { R: [11, -2.6, 3], re: [.9, -.1, -.5], rf: [.35, .4, .3] }]];
const TAUNTS = {
  // 勾勾手：过来
  come: { keys: [[0, { gun: [-62, 14], body: [-4, -2, 16], sway: 1.6 }], [.34, { L: [-15.5, 17, 13.5], le: [-.5, -1, -.1], lw: [-14, 70, 0], lf: [.02, .06, .1], head: [2, -2, 8] }], [.78, { lw: [34, 70, 0], lf: [.9, .95, .4], w: 26 }], [.98, { lw: [-14, 70, 0], lf: [.02, .06, .1] }], [1.18, { lw: [34, 70, 0], lf: [.9, .95, .4] }], [1.38, { lw: [-14, 70, 0], lf: [.02, .06, .1] }], [1.8, { L: [-11, 0, 5], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.4, .5, .3], head: [0, -4, 2], w: 13 }]] },
  // 掸掸肩上的灰，再低头看你
  dust: { keys: [[0, { gun: [-60, 8], body: [-3, 2, -8] }], [.34, { L: [4.5, 17.5, 10], le: [-.6, -.7, .6], lw: [10, 20, 0], lf: [.1, .12, .2], head: [34, -12, 6] }], [.72, { L: [13.5, 20.5, 5.5], lw: [-22, 20, 0], w: 24 }], [.92, { L: [5.5, 18, 9.5], lw: [14, 20, 0] }], [1.12, { L: [14.5, 20.5, 5], lw: [-26, 20, 0] }], [1.34, { L: [-3, 13, 15], lw: [0, 10, 0], head: [6, -8, -2], w: 17 }], [1.5, { L: [-11.6, 0, 5], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.35, .4, .3], head: [-3, -6, -4], body: [-6, 0, 6], w: 13 }]] },
  // 把枪甩上肩膀，另一只手叉腰
  rest: { keys: [[0, { gun: [-20, 0], R: [10, 6, 11], re: [.9, -.5, -.2] }], [.4, { gun: [121, -46], R: [12.6, 11.4, 6.4], re: [1, -.7, -.1], w: 13 }], [.48, { L: [-10.2, 3.4, 1.2], le: [-1, .05, -.35], lw: [34, -50, 0], lf: [.5, .55, .2], body: [-6, -3, -12], sway: -2.4, head: [10, -2, -7] }], [1.5, { head: [-8, 1, 6], w: 8 }]] },
  // 两手一摊：就这
  shrug: { keys: [...SLING, [.4, { R: [19.5, 7, 9.5], re: [.5, -1, -.35], rw: [-38, -72, 0], rf: [.05, .14, 0], L: [-19.5, 7, 9.5], le: [-.5, -1, -.35], lw: [-38, 72, 0], lf: [.05, .14, 0], body: [-2, 0, 0], head: [0, 1, 11] }], [.95, { R: [20.5, 11.4, 9], L: [-20.5, 11.4, 9], head: [-9, -2, -9], w: 11 }], [1.45, { R: [19, 6, 9.5], L: [-19, 6, 9.5], head: [5, -4, 5] }], [1.9, { R: [11.5, -2, 4], L: [-11.5, -2, 4], re: [.9, -.1, -.5], le: [-.9, -.1, -.5], rw: [0, 0, 0], lw: [0, 0, 0], rf: [.35, .4, .3], lf: [.35, .4, .3], body: [-5, 0, 0] }]] },
  // 假惺惺地鞠一躬，抬头看着你
  bow: { keys: [...SLING, [.38, { R: [15, 15, 11], re: [.8, -.8, 0], rw: [-10, 0, 0], rf: [.08, .16, .1], L: [-13, 1, -4] }], [.66, { R: [-3, 6.5, 9.6], re: [.9, -.3, .5], rw: [6, 30, 0], L: [-17, 5, -10], le: [-.7, .1, -.9], lf: [.1, .2, .1], body: [50, 0, 24], head: [-14, -26, 0], w: 10 }], [1.3, { head: [-20, 36, 6], w: 13 }], [1.72, { R: [11.4, -2.2, 3.4], re: [.9, -.1, -.5], rw: [0, 0, 0], L: [-11.4, -2.2, 3.4], le: [-.9, -.1, -.5], body: [-6, 0, 0], head: [0, -3, 0], rf: [.35, .4, .3], lf: [.35, .4, .3] }]] },
  // 慢慢地鼓掌
  clap: { claps: [.86, 1.24, 1.62], keys: [...SLING, [.36, { R: [6.4, 13.4, 13.4], re: [.45, -1, -.2], rw: [0, -12, 0], rf: [.06, .1, .15], L: [-6.4, 11.8, 13], le: [-.45, -1, -.2], lw: [0, -10, 0], lf: [.06, .1, .1], body: [-4, 0, 5], head: [-5, -2, -6] }], [.76, { R: [1.4, 13.2, 14], L: [-1.6, 12.2, 13.6], w: 30 }], [.92, { R: [6.6, 13.6, 13.2], L: [-6.2, 11.8, 12.8], w: 16 }], [1.14, { R: [1.4, 13.2, 14], L: [-1.6, 12.2, 13.6], w: 30 }], [1.3, { R: [6.6, 13.6, 13.2], L: [-6.2, 11.8, 12.8], w: 16, head: [6, -3, 5] }], [1.52, { R: [1.4, 13.2, 14], L: [-1.6, 12.2, 13.6], w: 30 }], [1.7, { R: [8, 11, 12], L: [-8, 9.6, 12], w: 12 }], [2, { R: [11.4, -2.2, 3.4], re: [.9, -.1, -.5], rw: [0, 0, 0], L: [-11.4, -2.2, 3.4], le: [-.9, -.1, -.5], lw: [0, 0, 0] }]] },
  // 竖起食指摇一摇：不行
  wag: { keys: [[0, { gun: [-60, 10], body: [-3, 0, 10], sway: 1.4 }], [.36, { L: [-15, 17.5, 13], le: [-.5, -1, -.1], lw: [-6, 74, 0], lf: [0, 1, .85], head: [0, -2, 4] }], [.74, { lw: [-6, 74, 30], head: [-6, -2, 2], w: 22 }], [.94, { lw: [-6, 74, -26], head: [6, -2, 6] }], [1.14, { lw: [-6, 74, 30], head: [-6, -2, 2] }], [1.34, { lw: [-6, 74, -26], head: [6, -2, 6] }], [1.54, { lw: [-6, 74, 0], head: [0, -4, 0] }], [1.86, { L: [-11, -2, 3], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.35, .4, .3], w: 12 }]] },
  // 抱起胳膊，抬着下巴看你
  cross: { keys: [...SLING, [.4, { R: [-4.2, 12.2, 11.4], re: [.5, -.75, .75], rw: [10, 14, 0], rf: [.4, .5, .5], L: [4.8, 9.6, 13.2], le: [-.5, -.75, .75], lw: [8, -10, 0], lf: [.3, .35, .5], body: [-7, 0, -10], sway: -1.8, head: [8, 2, -4] }], [1.25, { head: [-6, 5, 5], w: 8 }], [1.7, { head: [-6, -4, 7] }]] },
  // 往上一指：看清楚上面是什么
  up: { keys: [[0, { gun: [-60, 12], body: [-3, 0, 12] }], [.36, { L: [-9.5, 19, 9], le: [-.9, -.7, .1], lf: [.9, 1, .8] }], [.66, { L: [-12.5, 38, 4.5], le: [-1, .1, .3], lw: [0, 30, 0], lf: [0, 1, .85], body: [-7, -4, 12], head: [0, -6, -5], w: 20 }], [1.95, { L: [-11, 4, 6], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.35, .4, .3], body: [-4, 0, 8], w: 11 }]] },
  // 蹲蹲起
  duck: { keys: [[0, { gun: [-34, -4], R: [8.6, 3, 9], re: [.9, -.5, -.3], L: [-9, 2, 8], le: [-.9, -.4, -.3] }], [.46, { low: 1 }], [.64, { low: 0 }], [.82, { low: 1 }], [1, { low: 0 }], [1.18, { low: 1 }], [1.36, { low: 0 }], [1.54, { low: 1 }], [1.72, { low: 0, head: [0, 3, 8] }]] },
  // 大拇指朝下
  down: { keys: [[0, { gun: [-60, 10], body: [-3, 0, 8] }], [.36, { L: [-19, 14.5, 11.5], le: [-.4, -1, -.3], lw: [0, -45, 0], lf: [1, 1, -.7], head: [3, -2, 6] }], [.88, { lw: [0, 135, 0], head: [-4, -5, -4], w: 19 }], [1.16, { L: [-19.5, 10.5, 11.5], w: 26 }], [1.9, { L: [-11, -2, 3], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.35, .4, .3], w: 12 }]] },
};

class Act {
  constructor(id) { this.id = id; this.k = TAUNTS[id] || POSES3[id]; this.keys = []; let p = { ...REST0 }; for (const [t, o] of this.k.keys) { p = { ...p, w: REST0.w, ...o }; this.keys.push([t, flat3(p), p.w]); } this.x = [...this.keys[0][1]]; this.v = new Float64Array(POSEN); this.x[POSEI.gun] = -13; this.x[POSEI.gun + 1] = -24; this.x[POSEI.held] = 1; this.t = 0; this.w = 0; this.i = 0; }
  step(h) {
    this.t += h; while (this.i < this.keys.length - 1 && this.keys[this.i + 1][0] <= this.t) this.i++; const [, to, w] = this.keys[this.i], x = this.x, v = this.v; this.w = smooth(0, this.k.in || .24, this.t) * (this.k.end ? 1 - smooth(this.k.end - .16, this.k.end, this.t) : 1);
    for (let i = 0; i < POSEN; i++) { v[i] += ((to[i] - x[i]) * w * w - 2 * .74 * w * v[i]) * h; x[i] += v[i] * h; }
  }
  g(k, i = 0) { return this.x[POSEI[k] + i]; }
  get low() { return clamp(this.keys[this.i][1][POSEI.low], 0, 1); }
}

// 把姿势放到骨架上。前面的参数是骨架算到一半时的腰在哪、身子朝哪
function mimic(rig, a, px, y0, pz, ux, uy, uz, cc, cs, H, W, A, q) {
  const J = rig.J, F = rig.F, w = a.w, put = (i, k) => { const r = a.g(k), u = a.g(k, 1), f = a.g(k, 2); for (const [j, v] of [px + ux * u * H + cc * r * W + cs * f * A, y0 + uy * u * H, pz + uz * u * H + cs * r * W - cc * f * A].entries()) J[i + j] += (v - J[i + j]) * w; }; put(27, 'R'); put(18, 'L');
  const e = a.g('gun') * DEG, d = a.g('gun', 1) * DEG, ce = Math.cos(e), se = Math.sin(e), cd = Math.cos(d), sd = Math.sin(d), hx = cc * sd + cs * cd, hz = cs * sd - cc * cd, held = clamp(a.g('held'), 0, 1), out = Math.sin(Math.PI * held) * 8 * W; let gx = hx * ce, gy = se, gz = hz * ce, tx = -hx * se, ty = ce, tz = -hz * se;
  const X = J[27] + gx * 1.2 * q + tx * 1.4 * q, Y = J[28] + gy * 1.2 * q + ty * 1.4 * q, Z = J[29] + gz * 1.2 * q + tz * 1.4 * q, bx = px + ux * 13 * H + cc * 3.4 * W - cs * 9.6 * A, by = y0 + uy * 13 * H, bz = pz + uz * 13 * H + cs * 3.4 * W + cc * 9.6 * A; J[48] = lerp(bx, X, held) + cc * out; J[49] = lerp(by, Y, held); J[50] = lerp(bz, Z, held) + cs * out;
  if (held < .999) { gx = lerp(-cc * .34, gx, held); gy = lerp(-.94, gy, held); gz = lerp(-cs * .34, gz, held); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; tx = -cs + (tx + cs) * held; tz = cc + (tz - cc) * held; } F[6] = gx; F[7] = gy; F[8] = gz; const m = tx * gx + ty * gy + tz * gz; rig.gu = [tx - gx * m, ty - gy * m, tz - gz * m];
}

// ── 张开的手：平时手里握着枪，画的是一个拳头；做动作的时候换成有手指的 ──
// 一只手六根骨头：0 手掌 1 2 食指 3 4 另外三根 5 大拇指，左手在前
const PALMS = {}, FINGERS = [[-1.3, .43, 1.75, 1.65], [-.43, .46, 1.95, 1.85], [.44, .44, 1.8, 1.7], [1.26, .37, 1.4, 1.3]];
function palmOf(b, lo = false) {
  const id = b.id + (lo ? '-' : ''); if (PALMS[id]) return PALMS[id]; const s = new Suit(b, lo), r = b.id === 'big' ? 1.2 : b.id === 'small' ? .92 : 1, bot = b.id === 'tall', raw = { raw: true };
  for (const g of [-1, 1]) {
    const o = g < 0 ? 0 : 6, [x, y] = s.rest[g < 0 ? 6 : 9], at = (a, u, z) => [x + g * a * r, y - u * r, z * r];
    s.cyl(at(0, -1, 0), at(0, .9, 0), 1.35 * r, bot ? 3 : 7, o, { ...raw, m: 9, r1: 1.2 * r }); s.box(at(0, 2.2, 0), [.72 * r, 1.85 * r, 1.72 * r], bot ? 3 : 5, o, { ...raw, bev: .4 }); s.box(at(.78, 2, 0), [.2 * r, 1.35 * r, 1.3 * r], 0, o, { ...raw, bev: .16 }); s.box(at(.1, .3, 0), [1.05 * r, .42 * r, 1.4 * r], 2, o, { ...raw, bev: .2 });
    FINGERS.forEach(([z, R, l1, l2], i) => { const b1 = o + (i ? 3 : 1), b2 = b1 + 1, A = 3.95, B = A + l1, C = B + l2, c = bot ? 3 : 5, j = bot ? 2 : 7; s.cyl(at(0, A - .2, z), at(0, B, z), R * r, c, b1, { ...raw, m: 7 }); s.ball(at(0, A, z), [R * 1.12 * r, R * 1.12 * r, R * 1.12 * r], j, b1, { ...raw, m: 7, n: 4 }); s.ball(at(0, B, z), [R * 1.08 * r, R * 1.08 * r, R * 1.08 * r], j, b2, { ...raw, m: 7, n: 4 }); s.cyl(at(0, B, z), at(0, C - R, z), R * .98 * r, c, b2, { ...raw, m: 7, r1: R * .84 * r }); s.ball(at(0, C - R, z), [R * .85 * r, R * .95 * r, R * .85 * r], c, b2, { ...raw, m: 7, n: 4 }); });
    const c = bot ? 3 : 5; s.ball(at(-.2, 1.3, -1.35), [.78 * r, .85 * r, .8 * r], c, o + 5, { ...raw, m: 7, n: 5 }); s.cyl(at(-.25, 1.5, -1.5), at(-.3, 2.7, -2.7), .5 * r, c, o + 5, { ...raw, m: 7, r1: .44 * r }); s.ball(at(-.3, 2.7, -2.7), [.45 * r, .45 * r, .45 * r], c, o + 5, { ...raw, m: 7, n: 4 }); s.cyl(at(-.3, 2.7, -2.7), at(-.3, 3.9, -3.2), .43 * r, c, o + 5, { ...raw, m: 7, r1: .35 * r }); s.ball(at(-.3, 3.9, -3.2), [.36 * r, .38 * r, .36 * r], c, o + 5, { ...raw, m: 7, n: 4 });
  }
  return PALMS[id] = { V: new Float32Array(s.V), I: new Uint16Array(s.I), rest: s.rest, r };
}
// 手掌和手指现在在哪。B 是身上的骨头（已经算好的），out 是 12 根手骨；手掌接在小臂后面，再按手腕、手指转
function knuckles(t, B, out, P) {
  const a = t.act, r = P.r, M = new Float64Array(12), T = (o, S, v, ax, deg) => { // out[o] = S 绕着 v 那一点、沿 ax 轴转 deg 度
    const c = Math.cos(deg * DEG), n = Math.sin(deg * DEG), i = (ax + 1) % 3, j = (ax + 2) % 3; for (let k = 0; k < 3; k++) { const q = k * 4, si = S[q + i], sj = S[q + j], sa = S[q + ax], w = S[q] * v[0] + S[q + 1] * v[1] + S[q + 2] * v[2] + S[q + 3]; M[q + i] = si * c + sj * n; M[q + j] = sj * c - si * n; M[q + ax] = sa; M[q + 3] = w - M[q] * v[0] - M[q + 1] * v[1] - M[q + 2] * v[2]; } for (let k = 0; k < 12; k++) o[k] = M[k]; };
  for (const g of [-1, 1]) {
    const L = g < 0, o = L ? 0 : 6, bone = L ? 6 : 9, at = i => out.subarray((o + i) * 12, (o + i + 1) * 12);
    const S = B.subarray(bone * 12, bone * 12 + 12), [x, y, z] = P.rest[bone], w = L ? 'lw' : 'rw', f = L ? 'lf' : 'rf', palm = at(0), k = -g; T(palm, S, [x, y, z], 1, a.g(w, 1) * g); T(palm, palm, [x, y, z], 2, a.g(w) * k); T(palm, palm, [x, y, z], 0, a.g(w, 2));
    for (const [i, n, l] of [[1, 0, 1.75], [3, 1, 1.85]]) { const u = a.g(f, n); T(at(i), palm, [x, y - 3.95 * r, 0], 2, (4 + 82 * u) * k); T(at(i + 1), at(i), [x, y - (3.95 + l) * r, 0], 2, (7 + 92 * u) * k); }
    const u = a.g(f, 2); T(at(5), palm, [x - g * .2 * r, y - 1.3 * r, -1.35 * r], 0, 12 - 38 * u); T(at(5), at(5), [x - g * .2 * r, y - 1.3 * r, -1.35 * r], 2, (8 + 34 * Math.max(0, u)) * k); S.fill(0);
  }
  return out;
}

// ── 台词 ── 编号 → [说的话, 配哪几种动作]。z 开头是一枪没中，n 是差一点就赢了，q 是倒得太快，r 是他刚输过一次，s 是连着输，m 是换弹的时候，e 是正在跑，k 是他自己被打倒
const BARBS = {
  g1: ['起来，我准你再输一次。', 'come'], g2: ['你的极限，是我的热身。', 'rest cross'], g3: ['就这？', 'shrug'], g4: ['下一个。', 'dust'], g5: ['抬头看。这就是天榜。', 'up'], g6: ['枪不错，可惜在你手里。', 'rest shrug'], g7: ['别急着起来，你还得躺下。', 'duck cross'], g8: ['傲慢是铁驭的原罪。我，罪无可赦。', 'bow rest'], g9: ['你能看见的，只有我的背影。', 'cross dust'], g10: ['我还没认真。', 'dust clap'], g11: ['跪着看，更清楚。', 'cross up'], g12: ['天榜上，没有你的位置。', 'wag up down'],
  z1: ['一枪没中？你在瞄风吗？', 'shrug clap'], z2: ['我的甲，还是新的。', 'dust'], n1: ['差一点？差一点，也是输。', 'wag'], n2: ['你刚才，差点让我认真了。', 'clap bow'], q1: ['我还没数到三。', 'shrug wag'], r1: ['刚才那次，是我赏你的。', 'bow rest'], s3: ['第三次了。你在等奇迹吗？', 'cross shrug'], s5: ['第五次。我都替你累。', 'clap dust'], s10: ['第十次。我开始同情你了。', 'bow clap'], m1: ['换弹？我准了吗？', 'wag'], e1: ['跑什么？我还没尽兴。', 'come down'],
  x1: ['一拳而已。', 'dust rest'], x2: ['你连让我开枪都不配。', 'shrug cross'],          // 用拳头把你打倒的
  k1: ['哼，让你一次。', ''], k2: ['记住这一刻，没有第二次。', ''], k3: ['不错，别让我太无聊。', ''],
};
// 最近说过的、做过的先不重复
const said = [], did = [], fresh3 = (L, H, n, rnd) => { const q = L.filter(k => !H.includes(k)), k = (q.length ? q : L)[Math.floor(rnd() * (q.length || L.length))]; H.push(k); while (H.length > n) H.shift(); return k; };
// 看你是怎么输的。q：{ row 连着输了几次, left 他还剩多少, full 他满的时候多少, shots 你这条命开了几枪, sec 撑了几秒, won 上一条命是不是你赢的, load 正在换弹, run 正在跑开 }
function lineFor(q, rnd = Math.random) {
  if (q.row === 3 || q.row === 5 || (q.row >= 10 && q.row % 5 === 0)) { const k = q.row === 3 ? 's3' : q.row === 5 ? 's5' : 's10'; said.push(k); return k; }
  const L = []; if (q.load) L.push('m1'); if (q.won) L.push('r1'); if (q.left >= q.full) L.push(q.shots > 5 ? 'z1' : 'z2'); else if (q.left <= 35) L.push('n1', 'n2'); if (q.sec < 3.2) L.push('q1'); if (q.run) L.push('e1'); const M = L.filter(k => !said.slice(-5).includes(k));
  if (M.length && rnd() < .72) return fresh3(M, said, 9, rnd); if (q.row === 1 && !said.length) return fresh3(['g8', 'g1', 'g5'], said, 9, rnd); return fresh3(Object.keys(BARBS).filter(k => k[0] === 'g'), said, 9, rnd);
}
// 他被你打倒的时候嘴也不软。第一次一定说，后面有一半的时候不说
const lineBack = G => (G.st.kills > 1 && G.rng() < .5 ? '' : fresh3(['k1', 'k2', 'k3'], said, 9, G.rng));
const actFor = (k, rnd = Math.random) => new Act(fresh3(BARBS[k][1].split(' '), did, 2, rnd));
