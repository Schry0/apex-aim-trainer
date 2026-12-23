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
// 一根弯管子：P 是 [右, 上, 后, 粗细]，两头收圆。手指和拇指用它拼
function tube(m, P, col, S = 9) {
  const n = P.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const face = (a, b, c, na, nb, nc) => (dot(cross(sub(b, a), sub(c, a)), na) >= 0 ? m.tri(a, b, c, col, 0, [na, nb, nc]) : m.tri(a, c, b, col, 0, [na, nc, nb])); let u = [0, 1, 0]; const R = [], dir = [];
  for (let i = 0; i < n; i++) { const t = unit(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])); if (!i && Math.abs(t[1]) > .9) u = [1, 0, 0]; const k = dot(u, t); u = unit(u.map((v, j) => v - k * t[j])); const w = cross(t, u); dir.push(t); R.push(Array.from({ length: S }, (_, j) => { const a = j / S * TAU, c = Math.cos(a), q = Math.sin(a), N = [0, 1, 2].map(e => u[e] * c + w[e] * q); return [N.map((v, e) => P[i][e] + v * P[i][3]), N]; })); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) { const a = R[i][j], b = R[i][(j + 1) % S], c = R[i + 1][(j + 1) % S], d = R[i + 1][j]; face(a[0], b[0], c[0], a[1], b[1], c[1]); face(a[0], c[0], d[0], a[1], c[1], d[1]); }
  for (const [i, k] of [[0, -1], [n - 1, 1]]) { const N = dir[i].map(v => v * k), e = [0, 1, 2].map(j => P[i][j] + N[j] * P[i][3] * .55); for (let j = 0; j < S; j++) { const a = R[i][j], b = R[i][(j + 1) % S]; face(a[0], b[0], e, a[1], b[1], N); } }
}
// 握着东西的右手：手背在右边，四根手指从下面绕到左边，拇指压在上面。左手是镜像
function buildFist(m) {
  const g = hex('#2f3338'), k = hex('#50565e'), e = hex('#23262a');
  for (let i = 0; i < 4; i++) { const z = 1.5 - i * .98, q = [1, 1.04, 1, .9][i], r = [.5, .53, .51, .45][i]; tube(m, [[1.45, .95 * q, z, r * 1.06], [1.86 * q, .2, z, r * 1.08], [1.5 * q, -.85 * q, z, r * 1.04], [.45, -1.42 * q, z, r], [-.62, -1.3 * q, z, r * .97], [-1.28 * q, -.62, z, r * .92], [-1.2 * q, .12, z + .06, r * .8]], g); tube(m, [[1.72, .72 * q, z - .1, r * .62], [2.02 * q, .28, z - .1, r * .66], [2.08 * q, -.12, z - .1, r * .55]], k, 7); }
  within(m, 1.02, .5, .2, 0, 0, -10, () => m.prism([-2.1, 1.1, 1.5, 1.2, 1.9, .5, 1.6, -.9, -2.1, -1.15], 1.5, g, .55)); within(m, 1.72, .72, .1, 0, 0, -14, () => m.prism([-1.7, .62, .9, .72, 1.1, .1, .8, -.5, -1.7, -.6], .55, e, .16));
  tube(m, [[1, 1.15, 1.6, .62], [.35, 1.55, .5, .6], [-.55, 1.42, -.6, .52], [-1.12, .92, -1.3, .42]], g); tube(m, [[.7, .1, 1.4, 1.12], [.62, .1, 2.5, 1.08]], e, 12);
}
// 前臂：从手腕往后伸，方向每帧现算。袖口收紧，往后越来越粗
function buildArm(m) {
  const g = hex('#2f3338'), s = hex('#6b6f66'), d = hex('#4a4e47'), P = [[1, 1.02, g], [.2, 1.16, g], [-1.4, 1.3, g], [-1.5, 1.62, d], [-2.5, 1.7, d], [-2.6, 1.48, s], [-3.4, 1.72, s], [-4.6, 1.66, s], [-6, 1.9, s], [-7.6, 1.86, s], [-10, 2.16, s], [-13, 2.36, s], [-17, 2.6, s], [-22, 2.8, s]];
  lathe(m, P.slice().reverse(), 18, 1.1); lathe(m, [[-9.4, 2.2, d], [-9.3, 2.34, d], [-8.3, 2.24, d], [-8.2, 2.08, d]], 18, 1.1);
}

// ── 动作。一帧是 [时间, 右手, 左手]，手是 [右, 上, 后, 右转, 抬头, 侧倾, 绕手指转的角度, 往指尖挪多少]；左手不写就是右手的镜像 ──
// null 是待机的姿势，第一帧写 null 是接着当时的姿势动；第 9 个数是 1 的，前面几个数加在待机上。每一帧之间用曲线接，经过时不停顿
const IDLE_AT = { bat: [7.4, -6.9, -16.4, -18, 50, 8, 0, 0], claw: [5.7, -5, -14.4, -40, 12, -22, 0, 0], twin: [9.2, -7.3, -16, -5, 28, 22, 0, 0], none: [5.4, -7.3, -13.8, -62, -8, -100, 0, 0] };
// 跑起来：棒球棍扛在肩上，爪子刀反握着贴住小臂，双刀在身前低低地交叉
const RUN_AT = { bat: [8.8, -7, -14.6, 10, 80, -32, 0, 0], claw: [3.2, -5.4, -14, -68, 6, -30, 0, 0], twin: [7.4, -7, -14.4, -44, -4, 34, 0, 0], none: [5, -7.6, -13.2, -56, 6, -78, 0, 0] };
// 开始跑和停下来时在手里转一下：spin 转多少度，hop 是中途手抬高、偏开多少，slip 是刀柄在手里挪到哪（2 是反握）
const FLIP = { bat: { spin: 0, hop: [-.6, 1.4, -.8, -10, -16, -8] }, claw: { spin: -180, hop: [.4, 1.3, -1.6, 10, 18, -18], slip: 2 }, twin: { spin: -360, hop: [.6, 1.4, -.8, 4, 12, 10] }, none: { spin: 0, hop: [0, 0, 0, 0, 0, 0] } };
// 空着的那只手：平时垂在左下角，跑起来跟着步子露一下
const FREE_AT = [4.4, -7.3, -13.8, -62, -8, -100, 0, 0], LOW = [8, -18, -11, 10, -30, 10, 0, 0], HOME = [[0, null], [.24, null]];
const ACT = {
  bat: {
    draw: [[0, [8, -20, -11, 24, -40, 20, -360, 0]], [.2, [7, -7.4, -16.6, -14, 40, 6, -90, 0]], [.36, [6.8, -5.2, -17, -20, 60, 6, 14, 0]], [.52, [.2, -.5, 0, 1, -4, 0, -4, 0, 1]], [.66, null]],
    hit: [
      [[0, null], [.1, [10.4, -.6, -12.8, 54, 56, 40, 0, 0]], [.18, [2.4, -1.8, -20, -26, 10, -34, 0, 0]], [.27, [-7, -5.6, -17.4, -96, -8, -78, 0, 0]], [.38, [-6.2, -8.8, -15.4, -88, 6, -66, 0, 0]], [.53, [-.7, .8, 0, -5, -5, -5, 0, 0, 1]], [.68, null]],
      [[0, null], [.11, [-4.6, -4.2, -14.2, -84, 2, -44, 0, 0]], [.19, [3, -2, -20.6, 18, 10, 28, 0, 0]], [.28, [10.2, -.8, -16.6, 82, 26, 62, 0, 0]], [.39, [10.2, -4.6, -15.2, 58, 40, 40, 0, 0]], [.53, [.6, -.6, 0, 5, 4, 5, 0, 0, 1]], [.68, null]],
      [[0, null], [.12, [5.4, 4.4, -11, 4, 114, 2, 0, 0]], [.19, [3, -1.2, -20.4, -6, 14, 0, 0, 0]], [.27, [2.6, -7, -20, -8, -32, 0, 0, 0]], [.38, [3, -9.4, -18.6, -8, -24, 2, 0, 0]], [.53, [0, .9, 0, 0, 5, 0, 0, 0, 1]], [.68, null]],
    ],
    look: [[0, null], [.38, [6.8, -2.8, -20.4, -66, 8, 0, 0, 0]], [.95, [6.6, -2.4, -20.6, -64, 10, 180, 0, 0]], [1.5, [6.8, -2.8, -20.4, -66, 8, 360, 0, 0]], [1.78, [6.2, -5.4, -18.4, -30, 42, 364, 40, 0]], [2, [5.8, -1.4, -19, -18, 52, 366, -240, 0]], [2.26, [5.8, 1, -19.6, -16, 48, 368, -560, 0]], [2.48, [6.6, -6.6, -17.4, -16, 46, 368, -724, 0]], [2.75, [0, 0, 0, 0, 0, 360, -720, 0, 1]]],
    fid: [[0, null], [.26, [7, -5.2, -17, -20, 60, 6, 24, 0]], [.6, [6.9, -4, -17.4, -20, 62, 4, -200, 0]], [.86, [7.2, -7.8, -16.6, -17, 44, 9, -368, 0]], [1.12, [0, 0, 0, 0, 0, 0, -360, 0, 1]]],
  },
  claw: {
    draw: [[0, [7, -17, -11, 10, -20, 0, -900, 1]], [.18, [5.4, -5, -14.4, -34, 24, -10, -560, 1]], [.4, [5.4, -4.2, -14.8, -40, 20, -16, -60, .8]], [.52, [-.1, -.3, 0, 0, -3, 2, 14, .1, 1]], [.64, null]],
    hit: [
      [[0, null], [.07, [8.8, .2, -11.8, 20, 34, 30, 0, 0]], [.155, [1.8, -1.6, -17.8, -44, 2, -28, 0, 0]], [.24, [-5.6, -5.2, -16, -102, -16, -62, 0, 0]], [.34, [-4.6, -7.6, -14.6, -92, -6, -54, 0, 0]], [.49, [-.6, .7, -.3, -4, 4, -4, 0, 0, 1]], [.63, null]],
      [[0, null], [.08, [-4.6, -4.8, -13.6, -112, -12, -92, 0, 0]], [.165, [2.2, -1.8, -17.8, -44, 6, -118, 0, 0]], [.25, [8.4, .8, -15.2, 18, 20, -136, 0, 0]], [.35, [8.6, -2.8, -14.2, 2, 18, -96, 0, 0]], [.5, [.6, -.5, 0, 3, -3, -6, 0, 0, 1]], [.64, null]],
      [[0, null], [.09, [4.8, 3.4, -11.8, -28, 66, -18, 0, 0]], [.17, [2, -1.4, -18.4, -32, -8, -14, 0, 0]], [.25, [.8, -7.2, -17, -32, -58, -10, 0, 0]], [.35, [1.8, -8.8, -15.4, -34, -44, -12, 0, 0]], [.5, [0, .8, 0, 0, 6, 0, 0, 0, 1]], [.64, null]],
    ],
    look: [[0, null], [.32, [3.8, -2.4, -13.4, -62, 22, 6, 0, 0]], [.62, [3.8, -2, -13.1, -58, 27, 64, 0, 0]], [.86, [3.9, -2.2, -13.2, -58, 25, 70, 0, 0]], [1.12, [4.4, -2.5, -13.6, -46, 20, 4, -40, 1]], [1.5, [4.4, -1.9, -13.4, -46, 23, 4, -700, 1]], [1.96, [4.4, -2.1, -13.4, -46, 21, 4, -1440, 1]], [2.2, [5, -3.6, -14, -40, 18, -12, -1452, .5]], [2.36, [-.1, -.3, 0, 0, -3, 2, -1434, 0, 1]], [2.55, [0, 0, 0, 0, 0, 0, -1440, 0, 1]]],
    fid: [[0, null], [.2, [5.2, -4.1, -14.4, -38, 20, -14, -20, 1]], [.44, [5.2, -3.8, -14.4, -38, 22, -12, -400, 1]], [.7, [5.4, -4.4, -14.4, -39, 16, -18, -734, .5]], [.88, [0, 0, 0, 0, 0, 0, -720, 0, 1]]],
  },
  twin: {
    draw: [[0, LOW], [.2, [5.8, -6, -16.4, -38, 46, 4, -90, 0]], [.36, [6.4, -4.8, -17, -30, 56, 10, -372, 0]], [.52, [.2, -.4, 0, 1, -4, 1, -358, 0, 1]], [.66, [0, 0, 0, 0, 0, 0, -360, 0, 1]]],
    hit: [
      [[0, null, null], [.09, [11, 1.2, -12.6, 40, 66, 42, 0, 0], [.6, -1.2, .6, 6, -6, 6, 0, 0, 1]], [.17, [2.6, -1.8, -20, -30, 14, -24, 0, 0], [.8, -1.6, .8, 8, -8, 8, 0, 0, 1]], [.26, [-6, -7, -18, -84, -12, -58, 0, 0], [.8, -1.6, .8, 8, -8, 8, 0, 0, 1]], [.36, [-4.6, -9.6, -16, -74, 0, -46, 0, 0], [.4, -.8, .4, 4, -4, 4, 0, 0, 1]], [.52, [-.6, .7, 0, -4, 4, -4, 0, 0, 1], null], [.66, null, null]],
      [[0, null, null], [.09, [.6, -1.2, .6, 6, -6, 6, 0, 0, 1], [11, 1.2, -12.6, 40, 66, 42, 0, 0]], [.17, [.8, -1.6, .8, 8, -8, 8, 0, 0, 1], [2.6, -1.8, -20, -30, 14, -24, 0, 0]], [.26, [.8, -1.6, .8, 8, -8, 8, 0, 0, 1], [-6, -7, -18, -84, -12, -58, 0, 0]], [.36, [.4, -.8, .4, 4, -4, 4, 0, 0, 1], [-4.6, -9.6, -16, -74, 0, -46, 0, 0]], [.52, null, [-.6, .7, 0, -4, 4, -4, 0, 0, 1]], [.66, null, null]],
      [[0, null], [.11, [10, 2.4, -12, 24, 88, 32, 0, 0]], [.19, [2.6, -1.6, -20.2, -26, 16, -20, 0, 0]], [.28, [-3.6, -6.8, -18, -66, -12, -44, 0, 0]], [.39, [-1.6, -9.2, -16.4, -50, 4, -28, 0, 0]], [.54, [-.3, .8, 0, -3, 5, -2, 0, 0, 1]], [.68, null]],
    ],
    look: [[0, null], [.36, [4.4, -4.8, -17, -34, 62, -8, 0, 0]], [.72, [4.4, -4.4, -17, -34, 65, 70, 0, 0]], [.96, [4.4, -4.6, -17, -34, 64, 78, 0, 0]], [1.3, [6.4, -5, -17, -18, 42, 10, 20, 0]], [1.62, [6.4, -4.2, -17.2, -18, 44, 10, -340, 0]], [1.94, [6.4, -4.8, -17, -20, 42, 11, -734, 0]], [2.2, [7.8, -7.4, -16.4, -16, 34, 15, -718, 0]], [2.46, [0, 0, 0, 0, 0, 0, -720, 0, 1]]],
    fid: [[0, null, null], [.24, [7.4, -5.6, -16.4, -14, 46, 14, 20, 0], [.2, -.3, 0, 0, -2, 0, 0, 0, 1]], [.56, [7.4, -5, -16.6, -14, 48, 13, -220, 0], [.2, -.4, 0, 0, -3, 0, 0, 0, 1]], [.82, [8.4, -7.6, -16, -12, 28, 18, -370, 0], null], [1.04, [0, 0, 0, 0, 0, 0, -360, 0, 1], null]],
  },
  none: {
    draw: [[0, LOW], [.34, null]],
    hit: [[[0, null, null], [.07, [8, -6.4, -9, -12, 8, 58, 0, 0], [1, -1.4, 1, 4, 0, 0, 0, 0, 1]], [.16, [1.6, -2.4, -21, -8, 4, 84, 0, 0], [1.4, -2, 1.6, 6, 0, 0, 0, 0, 1]], [.25, [1.8, -3, -19.6, -8, 4, 84, 0, 0], [1.2, -1.6, 1.4, 6, 0, 0, 0, 0, 1]], [.42, [4.4, -7.4, -13, -18, 18, 6, 0, 0], null], [.58, null, null]], [[0, null, null], [.07, [1, -1.4, 1, 4, 0, 0, 0, 0, 1], [8, -6.4, -9, -12, 8, 58, 0, 0]], [.16, [1.4, -2, 1.6, 6, 0, 0, 0, 0, 1], [1.6, -2.4, -21, -8, 4, 84, 0, 0]], [.25, [1.2, -1.6, 1.4, 6, 0, 0, 0, 0, 1], [1.8, -3, -19.6, -8, 4, 84, 0, 0]], [.42, null, [4.4, -7.4, -13, -18, 18, 6, 0, 0]], [.58, null, null]]],
    look: null, fid: null,
  },
};
// 身体一下子的动作带着手走，加在别的动作上面。蹬墙：手甩下去再荡上来，过头一点；MB：往后一坐再往前送
const BUMP = {
  kick: [[0, null], [.08, [1.4, -7.4, 1.6, -6, -30, 14]], [.18, [2, -1, .6, 20, 24, -24]], [.28, [.4, 2, -.6, 8, 12, -8]], [.4, [-.2, -.5, .1, -2, -3, 3]], [.54, null]],
  mb: [[0, null], [.09, [.4, -3.6, 2, 0, -16, 6]], [.22, [0, 1.6, -.8, 0, 9, -5]], [.34, [0, -.3, .1, 0, -2, 1]], [.46, null]],
};
// 曲线在一帧上的斜率：两边方向相反就是拐点，速度为零；同方向就取中间，不会冲过头。h 是两边各隔多久
const bend = (a, b, ha, hb) => (a * b <= 0 ? 0 : 3 * (ha + hb) / ((2 * hb + ha) / a + (hb + 2 * ha) / b));
const curve = (a, b, ma, mb, h, u) => { const v = u * u, w = v * u; return (2 * w - 3 * v + 1) * a + (w - 2 * v + u) * h * ma + (3 * v - 2 * w) * b + (w - v) * h * mb; };

// ── 手里的传家宝：现在是哪个动作、每只手在哪、光带和火焰 ──
class Blade {
  constructor() {
    const m = () => [new Float32Array(16), new Float32Array(16)], q = () => [new Float64Array(8), new Float64Array(8)]; this.id = 'claw'; this.on = this.out = this.grip = false; this.clock = 0; this.M = m(); this.I = m(); this.A = m(); this.L = new Float32Array(16); this.n = 0; this.info = null; this.glow = [1, 1, 1];
    // cur 是现在的姿势，vel 是它变得多快，from 是动作开始时的姿势；X 是惯性、脚步加起来的偏移，P、V 是惯性那六根弹簧
    this.cur = q(); this.vel = q(); this.from = [...q(), ...q()]; this.K = [0, 1, 2, 3].map(() => new Float64Array(8)); this.X = new Float64Array(6); this.P = new Float64Array(6); this.V = new Float64Array(6); this.Q = new Float64Array(8); this.side = new Float64Array(8); this.u = this.run = this.idle = this.stop = this.lift = this.far = this.down = 0; this.calm = 1; this.bump = null; this.flash = 9; this.play('draw'); this.t = 9;
  }
  play(k, i = 0) { for (const s of [0, 1]) { const c = this.cur[s], f = this.from[s], v = this.from[s + 2]; for (let j = 0; j < 8; j++) { f[j] = c[j]; v[j] = clamp(this.vel[s][j], j < 3 ? -60 : -900, j < 3 ? 60 : 900); } f[6] -= 360 * Math.round(f[6] / 360); } this.act = k; this.i = i; this.t = 0; this.idle = 0; }
  get keys() { if (this.act === 'back') return HOME; const a = ACT[this.id][this.act]; return this.act === 'hit' ? a[this.i % a.length] : a; }
  // 不做动作时手放在哪：站着和跑着两种姿势，中间在手里转一下。拿着枪近战的时候，待机就是收到屏幕外面
  rest(s, i) { if (!this.out) return LOW[i]; const u = this.run, f = FLIP[this.id], q = Math.sin(Math.PI * u); return i < 6 ? lerp(IDLE_AT[this.id][i], RUN_AT[this.id][i], u) + f.hop[i] * q : i === 6 ? f.spin * u : (f.slip || 0) * u; }
  // 动作做到第 t 秒，这只手在哪（不算惯性）
  pose(s, t, q) {
    const K = this.keys, n = K ? K.length : 0; if (!n || t >= K[n - 1][0]) { for (let i = 0; i < 8; i++) q[i] = this.rest(s, i); return q; }
    let j = 1; while (K[j][0] < t) j++; const at = (e, o) => { const k = K[e], v = k[s + 1] === undefined ? k[1] : k[s + 1]; for (let i = 0; i < 8; i++) o[i] = v ? (v.length > 8 && i < 6 ? this.rest(s, i) + v[i] : v[i]) : e ? (i < 6 ? this.rest(s, i) : i === 6 ? this.rest(s, 6) - 360 * Math.round(this.rest(s, 6) / 360) : this.rest(s, 7)) : this.from[s][i]; return o; };
    const [P, A, B, N] = this.K, h = K[j][0] - K[j - 1][0], u = (t - K[j - 1][0]) / h, hp = j > 1 ? K[j - 1][0] - K[j - 2][0] : 0, hn = j < n - 1 ? K[j + 1][0] - K[j][0] : 0, go = !hp && (K[0][s + 1] ?? K[0][1]) == null ? this.from[s + 2] : null; at(j - 1, A); at(j, B); if (hp) at(j - 2, P); if (hn) at(j + 1, N);
    for (let i = 0; i < 8; i++) { const d = (B[i] - A[i]) / h; q[i] = curve(A[i], B[i], hp ? bend((A[i] - P[i]) / hp, d, hp, h) : go ? go[i] : 0, hn ? bend(d, (N[i] - B[i]) / hn, h, hn) : 0, h, u); } return q;
  }
  // g 是正在打的一局。枪收好了就拿出来；拿着枪按近战，也用它打一下
  update(dt, g, vm) {
    this.clock += dt; this.vm = vm; if (!g) { this.on = this.grip = this.out = false; return; } const p = this.pl = g.pl, hit = g.mel.t < (g.away ? MEL.dur : MEL.back), out = (g.away && vm.dr >= 1) || hit; this.out = g.away;
    this.grip = p.hands && vm.dr > .6 && !g.away; if (out && !this.on) { this.run = this.u = p.sprinting ? 1 : 0; for (const s of [0, 1]) { this.cur[s].set(LOW); this.vel[s].fill(0); } this.play('draw'); this.P.fill(0); this.V.fill(0); } this.on = out; if (!out) return;
    if (g.mel.n !== this.n) { this.n = g.mel.n; if (hit) this.play('hit', this.n); }
    // 打中的一瞬间顿一下，再接着挥
    const q = this.stop > 0 ? dt * .15 : dt; this.stop -= dt; this.t += q; this.flash += dt;
    this.u = clamp(this.u + (p.sprinting ? dt / .46 : -dt / .4), 0, 1); this.run = smooth(0, 1, this.u); if (p.sprinting && (this.act === 'look' || this.act === 'fid') && this.busy) this.play('back');
    // 站着不动久了，自己耍一下
    const still = Math.hypot(p.vx, p.vz) < 5 && p.ground && !this.busy && Math.abs(vm.sx) + Math.abs(vm.sy) < .15; this.idle = still ? this.idle + dt : 0; if (this.idle > 7 && ACT[this.id].fid && !calm.matches) this.play('fid');
    this.lift += ((p.wall || p.mt ? 1 : 0) - this.lift) * (1 - Math.exp(-dt * 13)); this.far += ((this.busy && this.act !== 'back' ? 1 : 0) - this.far) * (1 - Math.exp(-dt * 12)); this.calm += ((this.busy ? .25 : 1) - this.calm) * (1 - Math.exp(-dt * 12)); this.sway(dt, p, vm);
    for (const s of [0, 1]) { const c = this.cur[s], v = this.vel[s], o = this.pose(s, this.t, this.Q); o[6] = c[6] + clamp(wrap180(o[6] - c[6]), -3600 * dt, 3600 * dt); for (let i = 0; i < 8; i++) { if (dt > 0) v[i] = (o[i] - c[i]) / dt; c[i] = o[i]; } }          // 在手里转：一圈一圈的不用算，差多少就往近的那边追，每秒最多十圈，动作怎么打断都不会跳
  }
  get busy() { const K = this.keys; return !!K && this.t < K[K.length - 1][0]; }
  // 手比身体慢半拍：六个方向各一根弹簧，追着“该在哪”走，追过头一点再回来。起跳往下沉，下落往上飘，落地一顿；左右走、转视角会拖在后面
  sway(dt, p, v) {
    const c = Math.cos(p.yaw * DEG), n = Math.sin(p.yaw * DEG), side = p.vx * c + p.vz * n, fwd = p.vx * n - p.vz * c, up = p.ground || p.mt ? 0 : p.vy, k = this.lift, slide = p.sliding ? 1 : 0, w = v.bob * Math.PI, r = this.run, step = v.mv * (1 - r) * this.calm, jog = r * this.calm, e = this.clock, b = this.calm * (1 - r), X = this.X, P = this.P, V = this.V;
    const T = [v.sx * .15 - clamp(side * .0036, -1.1, 1.1) + k * .5, v.sy * .12 - clamp(up * .0056, -2, 1.8) - slide * .5 + k * 1.7, clamp(fwd * .0014, -.6, .6) + k * .8, v.sx * 1.5 + clamp(side * .012, -4, 4), v.sy * 1.2 - clamp(up * .026, -8, 8) + k * 9, v.sx * -.7 + clamp(side * .022, -6, 6) + slide * 11 - k * 7];
    if (p.land > this.down + .05) { V[1] -= 34 * p.land; V[4] -= 170 * p.land; } this.down = p.land; let m = Math.max(1, Math.ceil(dt / .004)); const h = dt / m; while (m--) for (let i = 0; i < 6; i++) { V[i] = (V[i] + 300 * (T[i] - P[i]) * h) / (1 + 14.5 * h); P[i] += V[i] * h; }
    // 脚步、呼吸、蹬墙和 MB 带的那一下
    X[0] = P[0] + Math.sin(w) * (.3 * step + .55 * jog); X[1] = P[1] - Math.abs(Math.cos(w)) * .28 * step + Math.cos(2 * w) * .42 * jog + Math.sin(e * 1.7) * .13 * b; X[2] = P[2]; X[3] = P[3] + Math.sin(w) * 1.6 * jog + Math.sin(e * .9) * .5 * b; X[4] = P[4] + Math.cos(2 * w) * 1.5 * jog + Math.sin(e * 1.7 + .6) * .7 * b; X[5] = P[5] + Math.sin(w) * 2.6 * jog;
    const B = this.bump; if (B) { B.t += dt; const K = B.k, L = K.length; if (B.t >= K[L - 1][0]) this.bump = null; else { let j = 1; while (K[j][0] < B.t) j++; const at = (q, i) => (K[q]?.[1] ? K[q][1][i] : 0), ha = K[j][0] - K[j - 1][0], hp = j > 1 ? K[j - 1][0] - K[j - 2][0] : 0, hn = j < L - 1 ? K[j + 1][0] - K[j][0] : 0; for (let i = 0; i < 6; i++) { const a = at(j - 1, i), z = at(j, i), d = (z - a) / ha; X[i] += curve(a, z, hp ? bend((a - at(j - 2, i)) / hp, d, hp, ha) : 0, hn ? bend(d, (at(j + 1, i) - z) / hn, ha, hn) : 0, ha, (B.t - K[j - 1][0]) / ha); } } }
  }
  look() { if (!ACT[this.id].look || this.run > .3) return; if (this.act !== 'look' || !this.busy) this.play('look'); }
  shove(k) { this.bump = { k: BUMP[k], t: 0 }; }
  // 打中了：顿一下、闪一下、手震一下
  impact(kill) { this.stop = kill ? .07 : .05; this.flash = 0; this.V[2] += 26; this.V[5] += 90 * (this.i % 2 ? 1 : -1); }
  // 姿势加上偏移，变成矩阵
  place(s, q, o) { const X = this.X, f = s ? -1 : 1, arm = this.id === 'none' ? this.run * this.calm * Math.sin(this.vm.bob * Math.PI) * f : 0; pose4(o, f * q[0] + X[0], q[1] + X[1] + arm * 2, q[2] + X[2] - arm * 1.8, f * q[3] + X[3], q[4] + X[4], f * q[5] + X[5]); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; } return o; }
  // 武器相对手的位置：绕手指那个点转。q[7]：0 正常握着，1 挂在指尖上，2 反握，那个点到了手前面
  item(o, H, q) {
    const p = this.info.pin, th = q[6] * DEG, c = Math.cos(th), s = Math.sin(th), L = this.L, k = q[7], hy = k > 1 ? lerp(2.1, -p[1], k - 1) : lerp(p[1], 2.1, k), hz = k > 1 ? lerp(-1.6, -p[2], k - 1) : lerp(p[2], -1.6, k); L.fill(0); L[0] = 1; L[5] = c; L[6] = s; L[9] = -s; L[10] = c; L[12] = 0; L[13] = hy - c * p[1] + s * p[2]; L[14] = hz - s * p[1] - c * p[2]; L[15] = 1; return mul4(o, H, L);
  }
  // 前臂：一头接手腕，一头指向屏幕外的手肘
  arm(o, H, s) {
    const x = H[8] * 1.9 + H[0] * .6 + H[12], y = H[9] * 1.9 + H[1] * .6 + H[13], z = H[10] * 1.9 + H[2] * .6 + H[14]; let dx = (s ? -13.5 : 13.5) - x, dy = -14.5 - y, dz = 3 - z; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; const h = Math.hypot(dz, dx) || 1, ux = dz / h, uz = -dx / h;
    o[0] = ux; o[1] = 0; o[2] = uz; o[3] = 0; o[4] = dy * uz; o[5] = dz * ux - dx * uz; o[6] = -dy * ux; o[7] = 0; o[8] = dx; o[9] = dy; o[10] = dz; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
  }
  // 爬墙时两只手轮流往上够；翻的时候按着边缘，人上去了手就落到下面
  hold(s, o) {
    const p = this.pl, t = p.mt, q = Math.sin(p.bob * Math.PI + s * Math.PI), u = t ? clamp((p.y - t.y0) / Math.max(1, t.y1 - t.y0), 0, 1) : 0, x = 6.4 + (t ? u * 2 : 0), y = t ? lerp(-1.6, -17, u) : -3.4 + q * 3.4, z = t ? lerp(-15.5, -11, u) : -15 + Math.abs(q) * 1.4;
    pose4(o, s ? -x : x, y, z, s ? 16 : -16, 74 - u * 40, s ? -78 : 78); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; } return o;
  }
  // 空着的左手：垂在左下角，跑起来跟着步子露一下；另一只手有动作时让开；爬墙、翻越时去够墙
  spare(o) {
    const q = this.side, r = this.run, w = Math.max(0, Math.sin(this.vm.bob * Math.PI)); for (let i = 0; i < 8; i++) q[i] = FREE_AT[i]; if (!this.out) q[1] = -20; q[1] += r * (3.4 * w * w * this.calm - 3.6) - this.far * 5; q[2] += r * 1.2; q[3] -= r * 8; this.place(1, q, o);
    if (this.lift > .01 && (this.pl.wall || this.pl.mt)) { const H = this.hold(1, this.L), k = smooth(0, 1, this.lift); for (let i = 0; i < 16; i++) o[i] = lerp(o[i], H[i], k); for (const j of [0, 4, 8]) { const l = Math.hypot(o[j], o[j + 1], o[j + 2]) || 1; o[j] /= l; o[j + 1] /= l; o[j + 2] /= l; } } return o;
  }
  // 展示：武器自己慢慢转。双刀交叉着放
  stand(o, s) {
    const G = this.info, vm = this.vm, t = this.clock, a = 72 + Math.sin(t * .5) * 24, b = 14 + Math.sin(t * .7) * 5, c = Math.sin(t * .4) * 10, tw = this.id === 'twin', D = Math.max(this.id === 'claw' ? 17 : 24, G.len * 1.12 / (.9326 * (vm.fit || 1))); pose4(o, 0, 0, 0, tw && s ? -a : a, tw ? 34 : b, tw && s ? -c : c); if (tw && s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; }
    for (let i = 0; i < 3; i++) o[12 + i] = o[8 + i] * G.mid; o[13] += .4 + Math.sin(t * .9) * .15; o[14] -= D; return o;
  }
  // 画在枪那一层：先手和武器，再是火焰、光带
  draw(R, show) {
    const gl = R.gl, W = R.W.u, B = R.blade, put = (m, M4) => { if (!m) return; gl.bindVertexArray(m.a); gl.uniformMatrix4fv(W.uM, false, M4); gl.drawArrays(gl.TRIANGLES, 0, m.n); }; if (!B) return; this.info = B.info; this.glow = B.glow; if (this.grip && !show) { for (const s of [0, 1]) { const H = this.hold(s, this.M[s]); put(B.fist, H); put(B.arm, this.arm(this.A[s], H, s)); } return; }
    if (show) { for (const s of this.id === 'twin' ? [0, 1] : [0]) put(B.item, this.stand(this.I[s], s)); return; } const two = this.id === 'twin' || this.id === 'none';
    for (const s of [0, 1]) { const H = s && !two ? this.spare(this.M[1]) : this.place(s, this.cur[s], this.M[s]); if (H[13] < -17) continue; put(B.fist, H); put(B.arm, this.arm(this.A[s], H, s)); if (B.item && (two || !s)) put(B.item, this.item(this.I[s], H, this.cur[s])); }
  }
  after(R, dt, show) {
    const B = R.blade, c = this.glow; if (!B?.item || (this.grip && !show)) return; const at = (o, p) => [0, 1, 2].map(i => o[i] * p[0] + o[4 + i] * p[1] + o[8 + i] * p[2] + o[12 + i]), dot = (p, r, a) => { a *= clamp((-p[2] - 4) / 6, 0, 1); if (a > .004) R.quad(p[0] - r, p[1] - r, p[2], p[0] + r, p[1] - r, p[2], p[0] + r, p[1] + r, p[2], p[0] - r, p[1] + r, p[2], c, a, 1, R.dot); }, tip = B.info.tip, base = B.info.base;
    for (const s of this.id === 'twin' ? [0, 1] : [0]) {
      const o = this.I[s];
      if (this.id === 'bat') for (let i = 0; i < 16; i++) { const k = (this.clock * (1.1 + i % 3 * .25) + i * .377) % 1, w = i * 2.4 + this.clock * 2, p = at(o, [Math.cos(w) * 1.3, Math.sin(w) * 1.3, -(13 + i * .92)]); p[1] += k * k * 4.2; p[0] += Math.sin(w + k * 5) * .4; dot(p, 1.5 * (1 - k) + .25, .34 * (1 - k)); }
      else { const n = this.id === 'claw' ? 4 : 9; for (let i = 0; i <= n; i++) { const k = i / n, p = at(o, base.map((v, j) => lerp(v, tip[j], k))); dot(p, this.id === 'claw' ? 1.5 : 1.7, .1 + .03 * Math.sin(this.clock * 6 + i)); } } if (show) continue;
      if (this.flash < .12) dot(at(o, base.map((v, j) => lerp(v, tip[j], .75))), 5 + this.flash * 40, .8 * (1 - this.flash / .12) ** 2);
      // 光带：把刚刚这 0.12 秒里刀走过的地方直接算出来，多高的帧率都是圆滑的一道弧
      if (this.act !== 'hit' || this.t > .42) continue; const N = 13, t0 = this.keys[1][0] + .012, wide = this.id === 'claw' ? .42 : .7, H = this.trailM ||= new Float32Array(16), J = this.trailI ||= new Float32Array(16); let pa, pb, pm;
      for (let i = 0; i <= N; i++) { const t = this.t - i / N * .12; if (t < t0) break; const q = this.pose(s, t, this.Q); this.place(s, q, H); this.item(J, H, q); const a = at(J, tip), b = at(J, base), m = a.map((v, e) => lerp(b[e], v, .62)); if (pa) { const go = Math.hypot(a[0] - pa[0], a[1] - pa[1], a[2] - pa[2]), k = (1 - i / N) ** 1.2 * clamp(go / .75 - .15, 0, 1) * clamp((.42 - this.t) / .1, 0, 1); if (k > .01) {
          R.quad(...pm, ...m, ...a, ...pa, c, .5 * k, 1); R.quad(...pb, ...b, ...m, ...pm, c, .15 * k, 1);
          // 刀面正好侧对着镜头时，上面那条会薄得看不见，所以沿着刀尖走过的路再画一道，宽的方向总是对着镜头
          const d = [a[0] - pa[0], a[1] - pa[1], a[2] - pa[2]], x = d[1] * a[2] - d[2] * a[1], y = d[2] * a[0] - d[0] * a[2], z = d[0] * a[1] - d[1] * a[0], l = Math.hypot(x, y, z) || 1, e = (q, w, f) => [q[0] + x / l * w * f, q[1] + y / l * w * f, q[2] + z / l * w * f]; for (const [w, o] of [[wide * k, .5], [wide * .35 * k, .7]]) R.quad(...e(pa, w, 1), ...e(a, w, 1), ...e(a, w, -1), ...e(pa, w, -1), o > .6 ? mix3(c, WHITE3, .6) : c, o * k, 1);
        } } pa = a; pb = b; pm = m; }
    }
  }
}
