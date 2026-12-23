// ───────────────────────── 传家宝：收起枪以后手里拿的近战武器（造型都是自己做的，不含游戏素材） ─────────────────────────
// 坐标和枪一样：单位英寸，z 向前、y 向上，原点在手握住的地方。三种颜色依次是主体、握把、发光
const LIT = -1;                                                             // 材质号：自己发光，不受光照影响
// 旋转加平移：a 往右转、b 抬头、c 侧倾（度）
const pose4 = (o, x, y, z, a, b, c) => { const A = -a * DEG, B = b * DEG, C = -c * DEG, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B), cc = Math.cos(C), sc = Math.sin(C); o[0] = ca * cc + sa * sb * sc; o[1] = cb * sc; o[2] = -sa * cc + ca * sb * sc; o[3] = 0; o[4] = -ca * sc + sa * sb * cc; o[5] = cb * cc; o[6] = sa * sc + ca * sb * cc; o[7] = 0; o[8] = sa * cb; o[9] = -sb; o[10] = ca * cb; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o; };
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), dark3 = (c, k) => c.map(v => v * k);

// 画在别的位置和角度：先照原点画，再把新加的顶点整个搬过去
function within(m, x, y, z, a, b, c, f) {
  const i0 = m.v.length, M4 = pose4([], x, y, z, a, b, c); f();
  for (let i = i0; i < m.v.length; i += 14) for (const [k, w] of [[0, 1], [3, 0]]) { const p = [m.v[i + k], m.v[i + k + 1], m.v[i + k + 2]]; for (let j = 0; j < 3; j++) m.v[i + k + j] = M4[j] * p[0] + M4[4 + j] * p[1] + M4[8 + j] * p[2] + w * M4[12 + j]; }
}
// 绕前后方向转出来的形状：P 是 [z, 半径, 颜色]，sq 把横截面压扁
function lathe(m, P, seg = 20, sq = 1) {
  for (let k = 0; k < P.length - 1; k++) {
    const [z0, r0, c0, lit] = P[k], [z1, r1] = P[k + 1], s = (r0 - r1) / (Math.abs(z1 - z0) || 1), l = Math.hypot(1, s);
    for (let i = 0; i < seg; i++) { const q = [i, i + 1].map(j => { const a = j / seg * TAU; return [Math.cos(a), Math.sin(a)]; }), at = (p, r, z) => [p[0] * r * sq, p[1] * r, -z], n = q.map(p => [p[0] / l, p[1] / l, -s / l]); m.tri(at(q[0], r0, z0), at(q[1], r0, z0), at(q[1], r1, z1), c0, lit || 0, [n[0], n[1], n[1]]); m.tri(at(q[0], r0, z0), at(q[1], r1, z1), at(q[0], r1, z1), c0, lit || 0, [n[0], n[1], n[0]]); }
  }
}
// 圆环：圆心 [z, y]，立在前后方向的平面里
function ring(m, z, y, R, r, col, mat = 0, S = 26, T = 10) {
  const at = (i, j) => { const a = i / S * TAU, b = j / T * TAU, d = R + r * Math.cos(b); return [[r * Math.sin(b), y + d * Math.sin(a), -(z + d * Math.cos(a))], [Math.sin(b), Math.cos(b) * Math.sin(a), -Math.cos(b) * Math.cos(a)]]; };
  for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) { const [a, na] = at(i, j), [b, nb] = at(i + 1, j), [c, nc] = at(i + 1, j + 1), [d, nd] = at(i, j + 1); m.tri(a, b, c, col, mat, [na, nb, nc]); m.tri(a, c, d, col, mat, [na, nc, nd]); }
}
// 侧面轮廓：发光的那种不要倒角
const slab = (m, f, w, col, bev, lit) => { const i0 = m.v.length; m.prism(f, w, col, bev); if (lit) for (let i = i0; i < m.v.length; i += 14) m.v[i + 9] = LIT; };

// ── 三把武器。返回网格，还有刀尖和护手的位置（画挥砍的光带用）、中间的位置和长度（展示用）、手指套着的位置 ──
const BUILD = {
  bat(m, C, G, L) {
    const tape = i => dark3(G, i % 2 ? 1.28 : .86), wood = k => mix3(C, dark3(C, .72), k);
    lathe(m, [[-5.4, 0, G], [-5.35, .8, G], [-5, 1.08, G], [-4.55, 1.08, G], [-4.2, .62, G], ...Array.from({ length: 13 }, (_, i) => [-3.9 + i * .72, .55 + i * .006, tape(i)]), [5.5, .64, dark3(G, .7)], [5.95, .66, wood(.5)], [9, .78, wood(.3)], [12, .98, L, LIT], [12.5, 1.02, wood(.1)], [15.5, 1.2, wood(0)], [19, 1.36, wood(0)], [24.2, 1.44, L, LIT], [24.9, 1.44, wood(.15)], [27.4, 1.38, wood(.35)], [28.3, 1.12, wood(.45)], [28.8, .62, wood(.5)], [28.95, 0, G]], 24);
    // 棍身上三道发光的槽，外面夹着金属条
    for (let i = 0; i < 3; i++) within(m, 0, 0, 0, 0, 0, i * 120 + 30, () => { slab(m, [13.4, 1.02, 23.4, 1.36, 23.4, 1.52, 13.4, 1.2], .34, L, .02, true); for (const s of [-1, 1]) within(m, s * .34, 0, 0, 0, 0, 0, () => m.prism([13, .98, 23.8, 1.32, 23.8, 1.5, 13, 1.18], .22, dark3(mix3(C, [.8, .82, .85], .6), .8), .05)); });
    return { tip: [0, 0, -28.4], base: [0, 0, -13], mid: 11.5, len: 34, pin: [0, 0, 0] };
  },
  claw(m, C, G, L) {
    const E = mix3(C, [1, 1, 1], .35);
    // 刀刃：外弧是刀背，内弧开刃，尖往下钩
    m.prism([2, .72, 3.4, 1.28, 5, 1.42, 6.7, 1.02, 8.1, .12, 9.1, -1.25, 9.45, -2.9, 8.45, -1.72, 7.2, -.86, 5.8, -.4, 4.3, -.3, 3, -.5, 2, -.62], .34, C, .13);
    slab(m, [3, -.52, 4.3, -.32, 5.8, -.42, 7.2, -.88, 8.45, -1.74, 9.42, -2.86, 8.2, -1.98, 7, -1.12, 5.7, -.66, 4.3, -.54, 3.05, -.72], .16, L, .01, true);
    m.prism([3.2, .98, 4.9, 1.18, 6.3, .84, 7.4, .2, 6.2, .36, 4.9, .62, 3.3, .5], .42, E, .1);
    // 护手和刀柄：下面一排手指槽
    m.prism([1.5, 1.02, 2.3, 1.16, 2.5, .2, 2.4, -1.02, 1.6, -.98, 1.5, 0], 1.05, dark3(E, .8), .14);
    m.prism([-3.5, .5, -1.6, .82, .4, .74, 1.7, .86, 1.7, -.7, .9, -1, .1, -.68, -.8, -1.02, -1.7, -.66, -2.6, -.92, -3.5, -.5], .96, G, .22);
    for (const z of [-2.3, -.7, .8]) m.box(-.53, -.16, -z - .16, .53, .16, -z + .16, dark3(E, .9));
    slab(m, [-3, .2, 1.4, .34, 1.4, .18, -3, .04], 1, L, .01, true);
    ring(m, -4.75, -.02, 1.22, .33, dark3(E, .82)); ring(m, -4.75, -.02, .93, .09, L, LIT);
    return { tip: [0, -2.6, -9.3], base: [0, .3, -3], mid: 2.2, len: 15.5, pin: [0, -.02, 4.75] };
  },
  twin(m, C, G, L) {
    const E = mix3(C, [1, 1, 1], .4), y = z => .0030 * z * z - .02 * z, N = 14, up = [], lo = [], ed = [];
    for (let i = 0; i <= N; i++) { const z = lerp(1.1, 25.6, i / N); up.push(z, y(z) + .62); lo.unshift(z, y(z) - .55); ed.unshift(z, y(z) - .4); }
    // 刀身、刃上的光、血槽
    m.prism([...up, 28.4, y(28.4) + .36, ...lo], .26, C, .1); { const f = []; for (let i = 0; i <= N; i++) { const z = lerp(1.6, 26, i / N); f.push(z, y(z) - .47); } const g = []; for (let i = N; i >= 0; i--) { const z = lerp(1.6, 26, i / N); g.push(z, y(z) - .66); } slab(m, [...f, 28.3, y(28.3) + .3, ...g], .12, L, .01, true); }
    { const f = [], g = []; for (let i = 0; i <= N; i++) { const z = lerp(2.2, 21, i / N); f.push(z, y(z) + .34); g.unshift(z, y(z) + .16); } m.prism([...f, ...g], .32, E, .03); }
    // 刀镡、刀柄、缠绳
    lathe(m, [[.55, 0, dark3(E, .7)], [.55, 1.42, dark3(E, .7)], [.62, 1.56, dark3(E, .75)], [.92, 1.56, L, LIT], [1, 1.56, dark3(E, .7)], [1.08, 1.42, dark3(E, .7)], [1.08, 0, G]], 8);
    m.prism([-9.4, .52, -4, .62, .5, .66, .5, -.66, -4, -.62, -9.4, -.52], .92, G, .24); for (let i = 0; i < 7; i++) { const z = -8.7 + i * 1.3; slab(m, [z, .1, z + .42, .44, z + .84, .1, z + .42, -.24], .98, i % 2 ? dark3(E, .62) : L, .01, i % 2 === 0); }
    m.prism([-10, .56, -9.3, .62, -9.3, -.62, -10, -.56], 1.02, dark3(E, .75), .14);
    return { tip: [0, y(28) + .3, -28], base: [0, 0, -5], mid: 9.5, len: 39, pin: [0, 0, 0] };
  },
};
// 握拳的右手：四根手指、手背、拇指。左手是镜像
function buildFist(m) {
  const g = hex('#33373c'), k = hex('#4a5058');
  for (let i = 0; i < 4; i++) { const z = -1.95 + i * .99, s = i === 3 ? .12 : 0; m.prism([z, 1.3 - s, z + .93, 1.3 - s, z + .93, -1.5 + s, z, -1.5 + s], 3 - s * 2, g, .34); }
  within(m, .55, .25, 0, 0, 0, -8, () => m.prism([-2.4, 1.35, 1.7, 1.45, 1.95, .5, 1.6, -1.2, -2.4, -1.35], 2.5, g, .5)); within(m, 1.15, .7, 0, 0, 0, -18, () => m.prism([-1.5, .85, 1.3, .95, 1.4, .15, -1.5, .1], 1.5, k, .2));
  within(m, -.95, 1.05, .2, 14, 6, 10, () => m.prism([-1.4, .5, 1.6, .55, 2.5, .15, 2.3, -.5, -1.4, -.55], 1.05, g, .3));
}
// 前臂：从手腕往后伸，方向每帧现算
function buildArm(m) { const g = hex('#33373c'), s = hex('#6b6f66'), d = hex('#4d5149'); m.prism([.4, 1.25, -2.6, 1.6, -2.6, -1.6, .4, -1.25], 2.7, g, .6); m.prism([-2.3, 1.78, -20, 2.7, -20, -2.7, -2.3, -1.78], 3.5, s, .7); m.prism([-3.4, 1.95, -4.4, 2, -4.4, -2, -3.4, -1.95], 3.75, d, .7); }

// ── 动作。一帧是 [时间, 右手, 左手]，手是 [右, 上, 后, 右转, 抬头, 侧倾, 绕手指转的角度, 往指尖挪多少]；左手不写就是右手的镜像 ──
const IDLE_AT = { bat: [8.4, -8.6, -17.5, -16, 46, 10, 0, 0], claw: [6.6, -6.1, -14.5, -36, 12, -24, 0, 0], twin: [9.8, -8.2, -16, -9, 30, 22, 0, 0], none: [9, -14, -10, 0, 20, 0, 0, 0] };
const RUN_AT = { bat: [9.6, -9.4, -15, 34, 22, 38, 0, 0], claw: [7.6, -7.4, -13, -58, -6, -34, 0, 0], twin: [10.4, -8.6, -14, 28, 4, 30, 0, 0], none: [9, -14, -10, 0, 20, 0, 0, 0] };
const LOW = [9, -21, -11, 20, -30, 20, 0, 0], ACT = {
  bat: {
    draw: [[0, [9, -21, -11, 30, -40, 20, -360, 0]], [.3, [7.6, -7.4, -18, -20, 58, 6, 12, 0]], [.52, null]],
    hit: [
      [[0, null], [.11, [13, -2.6, -13, 72, 34, 44, 0, 0]], [.25, [-2.5, -3.4, -21, -62, 4, -56, 0, 0]], [.36, [-9, -7, -17, -104, 4, -84, 0, 0]], [.62, null]],
      [[0, null], [.12, [-6, -2.6, -14, -84, 28, -44, 0, 0]], [.26, [6, -3.6, -21, 52, 4, 48, 0, 0]], [.37, [13, -7, -16, 96, 6, 76, 0, 0]], [.62, null]],
      [[0, null], [.14, [6.5, 5, -11, 8, 118, 4, 0, 0]], [.27, [3.4, -3.8, -21, -6, -14, 0, 0, 0]], [.38, [3.2, -7.6, -19, -8, -30, 0, 0, 0]], [.62, null]],
    ],
    look: [[0, null], [.4, [7.4, -3, -21, -66, 8, 0, 0, 0]], [1.5, [7.4, -3, -21, -66, 8, 360, 0, 0]], [1.75, [7, -5.4, -19, -30, 40, 366, 60, 0]], [2.25, [6.4, .6, -20, -16, 46, 370, -720, 0]], [2.45, [7.4, -7.6, -18, -16, 50, 370, -720, 0]], [2.75, [8.4, -8.6, -17.5, -16, 46, 370, -720, 0]]],
  },
  claw: {
    draw: [[0, [8, -17, -11, 10, -20, 0, -720, 1]], [.2, [6.2, -5, -14.5, -30, 26, -10, -420, 1]], [.48, [6.4, -5.4, -14.8, -36, 18, -20, 10, .4]], [.62, null]],
    hit: [
      [[0, null], [.08, [10.5, -1.8, -12, 24, 16, 34, 0, 0]], [.18, [-1.6, -2.6, -18, -78, 0, -46, 0, 0]], [.28, [-7, -5.8, -15, -112, -8, -70, 0, 0]], [.56, null]],
      [[0, null], [.09, [-5.4, -1.8, -13, -118, 12, -100, 0, 0]], [.19, [4.6, -2.8, -18, -8, 2, -140, 0, 0]], [.29, [10.4, -5.4, -14, 34, -4, -150, 0, 0]], [.58, null]],
      [[0, null], [.1, [6, 3.6, -12, -30, 60, -20, 0, 0]], [.19, [2.2, -3.4, -18.5, -34, -34, -14, 0, 0]], [.29, [1, -8, -16, -34, -58, -10, 0, 0]], [.58, null]],
    ],
    look: [[0, null], [.32, [4, -2.4, -13.4, -62, 22, 6, 0, 0]], [.8, [4, -2.2, -13.2, -58, 26, 74, 0, 0]], [1.1, [4.6, -2.6, -13.6, -46, 20, 4, 0, 1]], [2, [4.6, -2, -13.4, -46, 22, 4, -1440, 1]], [2.25, [5.4, -3.6, -14, -40, 18, -10, -1430, .6]], [2.55, [6.6, -6.1, -14.5, -36, 12, -24, -1440, 0]]],
  },
  twin: {
    draw: [[0, LOW], [.26, [5.4, -5.4, -17, -46, 54, 4, 0, 0]], [.52, null]],
    hit: [
      [[0, null, null], [.09, [12, 1, -13, 40, 62, 40, 0, 0], null], [.2, [-1.8, -4, -20, -56, 0, -40, 0, 0], [9.6, -9, -15, -14, 26, 20, 0, 0]], [.3, [-7, -8.6, -17, -88, -14, -60, 0, 0], [9.6, -9, -15, -14, 26, 20, 0, 0]], [.6, null, null]],
      [[0, null, null], [.09, null, [12, 1, -13, 40, 62, 40, 0, 0]], [.2, [9.6, -9, -15, -14, 26, 20, 0, 0], [-1.8, -4, -20, -56, 0, -40, 0, 0]], [.3, [9.6, -9, -15, -14, 26, 20, 0, 0], [-7, -8.6, -17, -88, -14, -60, 0, 0]], [.6, null, null]],
      [[0, null], [.12, [11, 2, -12, 26, 84, 30, 0, 0]], [.23, [-1, -3.4, -20, -44, 6, -30, 0, 0]], [.33, [-5.4, -7.6, -17, -70, -12, -46, 0, 0]], [.62, null]],
    ],
    look: [[0, null], [.38, [4.4, -5, -17, -34, 62, -8, 0, 0]], [1, [4.4, -4.6, -17, -34, 64, 84, 0, 0]], [1.35, [6.6, -5.2, -17, -18, 40, 10, 0, 0]], [1.95, [6.6, -4.6, -17, -18, 40, 10, -720, 0]], [2.2, [6.4, -6.6, -17, -30, 46, 10, -720, 0]], [2.5, [9.8, -8.2, -16, -9, 30, 22, -720, 0]]],
  },
  none: { draw: [[0, null], [.1, null]], hit: [[[0, null], [.08, [8, -7, -9, -10, 6, 60, 0, 0]], [.18, [1.6, -3.2, -20, -8, 4, 84, 0, 0]], [.26, [1.8, -3.6, -19, -8, 4, 84, 0, 0]], [.55, null]], [[0, null, null], [.08, null, [8, -7, -9, -10, 6, 60, 0, 0]], [.18, null, [1.6, -3.2, -20, -8, 4, 84, 0, 0]], [.26, null, [1.8, -3.6, -19, -8, 4, 84, 0, 0]], [.55, null, null]]], look: null },
};

// ── 手里的传家宝：现在是哪个动作、每只手在哪、光带和火焰 ──
class Blade {
  constructor() { this.id = 'claw'; this.on = false; this.run = 0; this.play('draw'); this.t = 9; this.clock = 0; this.M = [new Float32Array(16), new Float32Array(16)]; this.I = [new Float32Array(16), new Float32Array(16)]; this.A = [new Float32Array(16), new Float32Array(16)]; this.L = new Float32Array(16); this.trail = [[], []]; this.n = 0; this.info = null; this.glow = [1, 1, 1]; }
  play(k, i = 0) { this.act = k; this.i = i; this.t = 0; }
  get keys() { const a = ACT[this.id][this.act]; return this.act === 'hit' ? a[this.i % a.length] : a; }
  // g 是正在打的一局。枪收好了就拿出来；拿着枪按近战，也用它打一下
  update(dt, g, vm) {
    this.clock += dt; this.t += dt; this.vm = vm; if (!g) { this.on = false; return; }
    const hit = g.mel.t < MEL.dur, out = (g.away && vm.dr >= 1) || hit; if (out && !this.on) { this.play('draw'); if (hit) this.t = 9; this.trail.forEach(t => { t.length = 0; }); }
    this.on = out && (this.id !== 'none' || hit); if (!out) return; if (g.mel.n !== this.n) { this.n = g.mel.n; if (hit) this.play('hit', this.n); }
    this.run += ((g.pl.sprinting ? 1 : 0) - this.run) * (1 - Math.exp(-dt * 9)); if (g.pl.sprinting && this.act === 'look') this.t = 9;
  }
  look() { if (ACT[this.id].look && this.act !== 'look') this.play('look'); else if (this.act === 'look' && this.t > 2.6) this.play('look'); }
  // 这只手现在的位置。动作放完就是待机，和跑动、晃动混在一起
  hand(s, o) {
    const id = this.id, W = IDLE_AT[id], R = RUN_AT[id], rest = i => lerp(W[i], R[i], this.run), K = this.keys, t = this.t, q = this.P ||= new Float64Array(8), at = k => k[s + 1] === undefined ? k[1] : k[s + 1]; let free = 1;
    for (let i = 0; i < 8; i++) q[i] = rest(i);
    if (K && t < K.at(-1)[0]) { let j = 1; while (K[j][0] < t) j++; const A = K[j - 1], B = K[j], a = at(A), b = at(B); let u = (t - A[0]) / (B[0] - A[0]); u = this.act === 'hit' && j === 2 ? u * (2 - u) : u * u * (3 - 2 * u); for (let i = 0; i < 8; i++) q[i] = lerp(a ? a[i] : i > 5 ? 0 : rest(i), b ? b[i] : i > 5 ? 0 : rest(i), u); free = .25; }
    const v = this.vm, bob = v.mv * free, r = this.run * free; let [x, y, z, a, b, c, sp, k] = q; const e = this.clock;
    x += v.sx * .06 + Math.sin(v.bob * Math.PI) * (.34 * bob + 1.3 * r); y += v.sy * .05 - Math.abs(Math.cos(v.bob * Math.PI)) * (.3 * bob + 1.1 * r) - v.land * 1.1 + Math.sin(e * 1.7 + s) * .1 * free; a += v.sx * .5; b += v.sy * .5 + Math.sin(e * 1.3 + s * 2) * .6 * free; c += v.slide * 9;
    if (s) { x = -x + v.sx * .12; a = -a + v.sx; c = -c; } pose4(o, x, y, z, a, b, c); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; } this.spin = sp; this.slip = k; return o;
  }
  // 武器相对手的位置：绕手指那个点转
  item(o, H) {
    const p = this.info.pin, th = this.spin * DEG, c = Math.cos(th), s = Math.sin(th), L = this.L, k = this.slip, hy = lerp(p[1], 2.1, k), hz = lerp(p[2], -1.6, k); L.fill(0); L[0] = 1; L[5] = c; L[6] = s; L[9] = -s; L[10] = c; L[12] = 0; L[13] = hy - c * p[1] + s * p[2]; L[14] = hz - s * p[1] - c * p[2]; L[15] = 1; return mul4(o, H, L);
  }
  // 前臂：一头接手腕，一头指向屏幕外的手肘
  arm(o, H, s) {
    const x = H[8] * 1.1 - H[4] * .3 + H[12], y = H[9] * 1.1 - H[5] * .3 + H[13], z = H[10] * 1.1 - H[6] * .3 + H[14]; let dx = (s ? -12 : 12) - x, dy = -19 - y, dz = 3 - z; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; const h = Math.hypot(dz, dx) || 1, ux = dz / h, uz = -dx / h;
    o[0] = ux; o[1] = 0; o[2] = uz; o[3] = 0; o[4] = dy * uz; o[5] = dz * ux - dx * uz; o[6] = -dy * ux; o[7] = 0; o[8] = dx; o[9] = dy; o[10] = dz; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  }
  get hands() { return this.id === 'twin' ? [0, 1] : this.id === 'none' ? [this.i % 2] : [0]; }
  // 展示：武器自己慢慢转。双刀交叉着放
  stand(o, s) {
    const G = this.info, vm = this.vm, t = this.clock, a = 72 + Math.sin(t * .5) * 24, b = 14 + Math.sin(t * .7) * 5, c = Math.sin(t * .4) * 10, tw = this.id === 'twin', D = Math.max(this.id === 'claw' ? 17 : 24, G.len * 1.12 / (.9326 * (vm.fit || 1))); pose4(o, 0, 0, 0, tw && s ? -a : a, tw ? 34 : b, tw && s ? -c : c); if (tw && s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; }
    for (let i = 0; i < 3; i++) o[12 + i] = o[8 + i] * G.mid; o[13] += .4 + Math.sin(t * .9) * .15; o[14] -= D; return o;
  }
  // 画在枪那一层：先手和武器，再是火焰、光带
  draw(R, show) {
    const gl = R.gl, W = R.W.u, B = R.blade, put = (m, M4) => { if (!m) return; gl.bindVertexArray(m.a); gl.uniformMatrix4fv(W.uM, false, M4); gl.drawArrays(gl.TRIANGLES, 0, m.n); }; if (!B) return; this.info = B.info; this.glow = B.glow;
    for (const s of show ? (this.id === 'twin' ? [0, 1] : [0]) : this.hands) { if (show) put(B.item, this.stand(this.I[s], s)); else { const H = this.hand(s, this.M[s]); put(B.fist, H); put(B.arm, this.arm(this.A[s], H, s)); if (B.item) put(B.item, this.item(this.I[s], H)); } }
  }
  after(R, dt, show) {
    const B = R.blade, c = this.glow; if (!B?.item) return; const at = (o, p) => [0, 1, 2].map(i => o[i] * p[0] + o[4 + i] * p[1] + o[8 + i] * p[2] + o[12 + i]), dot = (p, r, a) => R.quad(p[0] - r, p[1] - r, p[2], p[0] + r, p[1] - r, p[2], p[0] + r, p[1] + r, p[2], p[0] - r, p[1] + r, p[2], c, a, 1, R.dot);
    for (const s of this.id === 'twin' ? [0, 1] : [0]) {
      const o = this.I[s], T = this.trail[s];
      if (this.id === 'bat') for (let i = 0; i < 16; i++) { const k = (this.clock * (1.1 + i % 3 * .25) + i * .377) % 1, w = i * 2.4 + this.clock * 2, p = at(o, [Math.cos(w) * 1.3, Math.sin(w) * 1.3, -(13 + i * .92)]); p[1] += k * k * 4.2; p[0] += Math.sin(w + k * 5) * .4; dot(p, 1.5 * (1 - k) + .25, .34 * (1 - k)); }
      else { const n = this.id === 'claw' ? 4 : 9; for (let i = 0; i <= n; i++) { const k = i / n, p = at(o, B.info.base.map((v, j) => lerp(v, B.info.tip[j], k))); dot(p, this.id === 'claw' ? 1.5 : 1.7, .1 + .03 * Math.sin(this.clock * 6 + i)); } }
      if (show || this.act !== 'hit' || this.t < .1 || this.t > .44) { T.length = 0; continue; }
      T.push([at(o, B.info.tip), at(o, B.info.base)]); if (T.length > 14) T.shift(); for (let i = 1; i < T.length; i++) { const [a, b] = T[i - 1], [p, q] = T[i]; R.quad(...b, ...q, ...p, ...a, c, .34 * (i / T.length) ** 2 * clamp((.44 - this.t) / .12, 0, 1), 1); }
    }
  }
}
