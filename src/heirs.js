// ───────────────────────── 传家宝的模型：收起枪以后手里拿的近战武器（造型都是自己做的，不含游戏素材） ─────────────────────────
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
// col 可以是函数（第几段、绕一圈的第几格 → 颜色）；wide 是上下比左右宽多少，拳套的软垫用它压扁
function tube(m, P, col, S = 9, wide = 1) {
  const tint = typeof col === 'function' ? col : () => col;
  const n = P.length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const face = (a, b, c, na, nb, nc, q) => (dot(cross(sub(b, a), sub(c, a)), na) >= 0 ? m.tri(a, b, c, q, 0, [na, nb, nc]) : m.tri(a, c, b, q, 0, [na, nc, nb])); let u = [0, 1, 0]; const R = [], dir = [];
  for (let i = 0; i < n; i++) { const t = unit(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])); if (!i && Math.abs(t[1]) > .9) u = [1, 0, 0]; const k = dot(u, t); u = unit(u.map((v, j) => v - k * t[j])); const w = cross(t, u); dir.push(t); R.push(Array.from({ length: S }, (_, j) => { const a = j / S * TAU, c = Math.cos(a), q = Math.sin(a), at = [0, 1, 2]; return [at.map(e => P[i][e] + (u[e] * c * wide + w[e] * q) * P[i][3]), unit(at.map(e => u[e] * c / wide + w[e] * q))]; })); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) { const a = R[i][j], b = R[i][(j + 1) % S], c = R[i + 1][(j + 1) % S], d = R[i + 1][j]; const q = tint(i, j); face(a[0], b[0], c[0], a[1], b[1], c[1], q); face(a[0], c[0], d[0], a[1], c[1], d[1], q); }
  for (const [i, k] of [[0, -1], [n - 1, 1]]) { const N = dir[i].map(v => v * k), e = [0, 1, 2].map(j => P[i][j] + N[j] * P[i][3] * .55); for (let j = 0; j < S; j++) { const a = R[i][j], b = R[i][(j + 1) % S]; face(a[0], b[0], e, a[1], b[1], N, tint(i ? n - 2 : 0, j)); } }
}
// 袖子：从手腕往后伸，前面一小截塞在手套腕口里。画成横着扁一点的，和手腕一样
function buildArm(m) {
  const s = hex('#6b6f66'), d = hex('#5a5e56'), e = hex('#474b45'); lathe(m, [[-28, 2.75, s], [-20, 2.5, s], [-14, 2.26, s], [-11.2, 2.1, s], [-11, 2.18, d], [-10.4, 2.12, s], [-8.2, 1.9, s], [-8, 1.98, d], [-7.4, 1.88, s], [-5.9, 1.68, s], [-5.7, 1.74, d], [-5.2, 1.64, s], [-4, 1.52, e], [-3.4, 1.46, e], [-3.12, 1.3, e], [-2.86, 1.1, e], [-2, .98, e]], 22, .87);
}
// ── 拳套、苦无、阅读器 ──
// 整个缩小或放大；八边形的轮廓；侧面的螺丝（side 是 1 朝右、-1 朝左）；绕一圈的滚边
const sized = (m, k, f) => { const i0 = m.v.length, r = f(); for (let i = i0; i < m.v.length; i += 14) for (let j = 0; j < 3; j++) m.v[i + j] *= k; return r; };
const oct = r => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }).flat();
const stud = (m, x, y, z, side, r, col) => within(m, x, y, z, side * 90, 0, 0, () => lathe(m, [[-.05, r, col], [.07, r, col], [.12, r * .72, col], [.12, 0, col]], 10));
const hoop = (m, x, y, z, rx, ry, r, col, n = 24) => tube(m, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z, r]; }), col, 6);
const GOLD = hex('#c9a04a'), STEEL = hex('#9aa1a8'), RED = hex('#b8322b'), GLOVE = .8, DEVICE = .8;
Object.assign(BUILD, {
  // 拳套：金属骨架外面包着软垫，手背上一块屏幕。护腕和中间的剪刀架是单独的零件，重拳时拳头会弹出去
  glove: (m, C, G, L) => sized(m, GLOVE, () => {
    const colour = Math.max(...G) - Math.min(...G) > .22, R = colour ? G : RED, F = colour ? hex('#2f3237') : G, E = mix3(C, [1, 1, 1], .34), D = dark3(F, .62), H = mix3(F, [1, 1, 1], .16);
    tube(m, [[.05, 0, 1.15, 1.3], [.05, 0, .55, 1.74], [.1, 0, -.7, 1.96], [.3, 0, -2, 2.02], [.45, 0, -2.9, 1.85]], (i, j) => (i > 0 && i < 3 && j % 4 === 1 ? D : F), 16, 1.14);
    for (const y of [-1, 1]) for (const [a, b] of [[1.3, .1], [.1, -1.1]]) tube(m, [[a, y * 1.98, .5, .13], [(a + b) / 2, y * 2.32, -1.5, .13], [b, y * 1.98, .5, .13]], H, 6);
    tube(m, [[.7, 0, -1.6, 1.5], [.82, 0, -2.2, 1.98], [.78, 0, -3.3, 2.22], [.4, 0, -4.45, 2.28], [-.35, 0, -5.3, 2.14], [-1.2, 0, -5.6, 1.86], [-1.85, 0, -5.2, 1.58], [-2.2, 0, -4.45, 1.36], [-2.3, 0, -3.7, 1.16], [-2.25, 0, -3.2, .84], [-2.2, 0, -2.95, .42]], (i, j) => (i > 1 && i < 4 && j > 3 && j < 8 ? R : C), 22, 1.28);
    tube(m, [[.15, 1.7, .45, .5], [-.1, 2.35, -.3, .88], [-.45, 2.8, -1.4, 1.06], [-.95, 2.8, -2.6, 1.04], [-1.35, 2.48, -3.5, .86], [-1.55, 2.18, -4.05, .56], [-1.62, 2.05, -4.3, .26]], (i, j) => (i === 2 && j > 11 || i === 2 && j < 3 ? R : C), 14, 1.05);
    hoop(m, .74, 0, -1.78, 1.86, 2.36, .17, E); hoop(m, .1, 0, .72, 1.72, 1.94, .14, E);
    for (const y of [-1.62, 1.62]) stud(m, 1.45, y, .3, 1, .27, GOLD); for (const y of [-1.2, 1.2]) stud(m, -1.75, y, -.4, -1, .24, GOLD);
    // 屏幕：八边形的框，亮的底；上面的图案由动作那边一格一格画
    within(m, 1.98, 0, -.5, 14, 0, 0, () => { m.prism(oct(1.92), .84, E, .17); slab(m, oct(1.53), .92, dark3(L, .94), .01, true); });
    const M4 = pose4([], 1.98, 0, -.5, 14, 0, 0), px = .205 * GLOVE; return { tip: [-.3, 0, -5.4], base: [.2, 0, -.4], mid: 1.2, len: 13.5, pin: [0, 0, 0], face: { o: [0, 1, 2].map(i => (M4[12 + i] + M4[i] * .49) * GLOVE), r: [0, 1, 2].map(i => -M4[4 + i] * px), u: [0, 1, 2].map(i => -M4[8 + i] * px), n: [M4[0], M4[1], M4[2]] }, band: { r: 2 * GLOVE, wide: 1.08, z: 1.98 * GLOVE, px: .23 * GLOVE } };
  }),
  // 苦无：黑色的刀身分上下两半，中间留出菱形的孔；刃口发光，尾巴一个圆环
  kunai(m, C, G, L) {
    const E = mix3(L, mix3(C, [.8, .82, .9], .5), .5), D = dark3(G, .6), zs = [3.5, 4.75, 6, 7.35];
    m.prism([-3.7, .66, -2.7, .52, -.8, .47, .9, .6, 2, .92, 2, -.92, .9, -.6, -.8, -.47, -2.7, -.52, -3.7, -.66], .56, G, .13); m.prism([-2.9, .25, .5, .25, .74, 0, .5, -.25, -2.9, -.25, -3.14, 0], .64, D, .05);
    for (let i = 0; i < 6; i++) slab(m, [-2.75 + i * .46, .13, -2.55 + i * .46, .13, -2.55 + i * .46, -.13, -2.75 + i * .46, -.13], .68, dark3(L, .8), .01, true); for (const s of [-1, 1]) stud(m, s * .27, 0, 1.12, s, .3, GOLD);
    ring(m, -4.6, 0, 1, .36, G, 0, 24, 8); ring(m, -4.6, 0, .66, .06, L, LIT, 24, 6);
    for (const s of [1, -1]) {
      const y = a => a.map((v, i) => (i % 2 ? v * s : v)); m.prism(y([1.8, 0, ...zs.flatMap((z, i) => [z - .4 - i * .04, 0, z, .34 - i * .04, z + .4 + i * .06, 0]), 9.5, 0, 8.1, .47, 6.3, .93, 4.5, 1.24, 3.15, 1.3, 2.5, .95, 1.8, .84]), .46, C, .08);
      m.prism(y([3.1, 1.27, 4.5, 1.2, 6.3, .89, 8.1, .43, 9.5, -.02, 10.5, 0, 9.6, .38, 8.1, .92, 6.3, 1.42, 4.5, 1.74, 2.85, 1.86]), .3, E, .1); slab(m, y([2.86, 1.8, 4.5, 1.68, 6.3, 1.36, 8.1, .86, 9.6, .32, 10.6, 0, 9.7, .46, 8.1, 1, 6.3, 1.5, 4.5, 1.82, 2.8, 1.96]), .14, L, .01, true);
      for (const [z, q] of [[2.6, .62], [5.35, .66], [7, .4]]) for (const f of [-1, 1]) stud(m, f * .22, q * s, -z, f, .12, STEEL);
    }
    return { tip: [0, 0, -10.6], base: [0, 0, -2.6], mid: 2.9, len: 18.5, pin: [0, 0, 4.6] };
  },
  // 能量阅读器：像手枪一样握着，后面一块斜屏和按键，前面的伸缩臂、转头和四根天线是单独的零件
  reader: (m, C, G, L) => sized(m, DEVICE, () => {
    const K = hex('#3a3e44'), D = dark3(G, .55), S = mix3(C, hex('#5f7387'), .8);
    m.prism([-1.1, 1.6, 1.15, 1.6, .05, -4.1, -2.35, -4.1], .95, G, .16); slab(m, [-1.55, -2.35, -.62, -2.35, -1.05, -3.6, -1.95, -3.6], 1, D, .02); m.prism([-2.5, -3.95, .15, -3.95, .1, -4.4, -2.6, -4.4], 1.25, D, .1);
    m.prism([1.1, 1.6, 3.4, 1.6, 3.25, .1, 2.9, -.18, .7, -.18, .72, 0, 2.8, 0, 3, .2, 3.08, 1.36, 1.1, 1.36], .5, G, .05);
    m.prism([-5.2, 1.55, -5.75, 2.2, -5.55, 2.8, -1.75, 3.2, -.6, 5.5, 2.4, 5.7, 2.4, 1.55], 3.5, C, .24); m.prism([-5.3, 1.35, 2.5, 1.35, 2.5, 1.8, -5.55, 1.8], 3.64, G, .1); m.prism([-5.72, 2.2, -1.85, 2.75, -1.75, 3.32, -5.6, 2.96], 3.62, G, .08);
    m.prism([2.3, 1.3, 2.3, 5.85, 3.7, 5.6, 3.95, 5.1, 3.95, 1.8, 3.6, 1.3], 3.72, K, .2); for (const x of [-1.5, 1.5]) for (const y of [1.75, 5.2]) within(m, x, y, -3.9, 0, 0, 0, () => lathe(m, [[0, .22, STEEL], [.3, .22, STEEL], [.36, .12, STEEL], [.36, 0, STEEL]], 8));
    // 按键
    within(m, 0, 3.14, 3.65, 0, 6, 0, () => { m.box(-1.5, -.2, -1.75, 1.5, .03, 1.8, dark3(K, .7)); for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .95, z = (Math.floor(i / 3) - 1) * 1.05; m.box(x - .4, 0, z - .42, x + .4, .2, z + .42, i === 2 ? RED : S); } });
    // 斜屏：外框、暗色的屏幕，画面由动作那边画
    within(m, 0, 4.36, 1.15, 0, -26, 0, () => { m.box(-1.62, -1.28, -.3, 1.62, 1.28, .1, G); m.box(-1.42, -1.08, .05, 1.42, 1.08, .13, dark3(L, .13), LIT); });
    for (const x of [-1.05, 1.05]) within(m, x, 2.3, 5.6, 180, 0, 0, () => lathe(m, [[-.1, .46, GOLD], [.42, .46, GOLD], [.5, .36, GOLD], [.52, .24, x < 0 ? RED : STEEL], [.52, 0, x < 0 ? RED : STEEL]], 14)); within(m, -1.72, 4.25, -.9, -90, 0, 0, () => lathe(m, [[0, .5, GOLD], [.34, .5, GOLD], [.4, .34, GOLD], [.42, .28, RED], [.42, 0, RED]], 14));
    // 左边绕着一根红线，侧面一道闪电
    tube(m, [[-1.8, 3.6, -3.1, .13], [-2.25, 3.1, -2.6, .13], [-2.2, 2.35, -1.2, .13], [-1.95, 2.15, .4, .13], [-2.2, 2, 2.2, .13], [-2.15, 2.3, 3.8, .13], [-1.75, 2.6, 4.5, .13]], RED, 7); slab(m, [1.2, 4.4, .55, 3.3, 1, 3.3, .7, 2.4, 1.6, 3.6, 1.12, 3.6, 1.62, 4.4], 3.56, L, .01, true);
    const M4 = pose4([], 0, 4.36, 1.15, 0, -26, 0), px = .1 * DEVICE; return { tip: [0, 3.5 * DEVICE, -12 * DEVICE], base: [0, 3.5 * DEVICE, -4 * DEVICE], mid: 2, len: 20, pin: [0, 0, 0], face: { o: [0, 1, 2].map(i => (M4[12 + i] + M4[8 + i] * .16) * DEVICE), r: [0, 1, 2].map(i => M4[i] * px), u: [0, 1, 2].map(i => M4[4 + i] * px), n: [M4[8], M4[9], M4[10]] } };
  }),
});
// 单独会动的零件，都照原点画，朝前
const PIECES = {
  glove: {
    cuff: (m, C, G, L) => sized(m, GLOVE, () => { const F = Math.max(...G) - Math.min(...G) > .22 ? hex('#2f3237') : G, E = mix3(C, [1, 1, 1], .2), D = dark3(F, .6); lathe(m, [[-4.4, 0, D], [-4.4, 1.25, D], [-4.25, 1.75, F], [-3.8, 1.88, F], [-3.75, 2.06, E], [-3.45, 2.1, E], [-3.4, 2, dark3(L, .94), LIT], [-1.5, 2, dark3(L, .94), LIT], [-1.45, 2.1, E], [-1.15, 2.06, E], [-1.1, 1.8, F], [-.5, 1.6, F], [-.45, 1.2, D], [-.45, 0, D]], 26, 1.08); }),
    // 机器人的小臂：钢轴外面包着蓝壳，两根液压杆，一圈灯
    arm(m, C, G, L) {
      const F = Math.max(...G) - Math.min(...G) > .22 ? hex('#2f3237') : G, D = dark3(F, .7), E = mix3(C, [1, 1, 1], .22); lathe(m, [[-30, 1.05, F], [-10.2, .95, F], [-10.1, 1.5, D], [-9.7, 1.6, D], [-9.6, 1.62, L, LIT], [-9.35, 1.62, D], [-8.9, 1.5, D], [-8.8, .85, STEEL], [-2.9, .8, STEEL], [-2.8, 1.3, D], [-1.9, 1.35, D], [-1.8, .8, STEEL], [.4, .7, STEEL]], 18);
      for (const s of [-1, 1]) { within(m, s * 1.02, 0, 0, 0, 0, s * -6, () => { m.prism([-8.6, .5, -7.9, 1.05, -4, .9, -3.2, .4, -3.2, -.4, -4, -.9, -7.9, -1.05, -8.6, -.5], .42, C, .14); m.prism([-7.6, .62, -4.4, .52, -4.4, .22, -7.6, .3], .5, E, .05); }); within(m, s * 1.28, 0, 0, 0, 0, s * -4, () => m.prism([-26, 1.6, -12, 1.35, -10.6, .7, -10.6, -.7, -12, -1.35, -26, -1.6], .6, C, .2)); for (const z of [-8.2, -3.6]) stud(m, s * 1.22, 0, -z, s, .2, GOLD);
        tube(m, [[0, s * 1.12, 2.6, .17], [0, s * 1.16, 9, .17]], STEEL, 8); tube(m, [[0, s * 1.15, 5.6, .3], [0, s * 1.18, 9.2, .3]], D, 8); }
      tube(m, [[.5, 1.15, 2.4, .1], [.8, 1.5, 4.4, .1], [.6, 1.55, 7, .1], [.7, 1.3, 9.2, .1]], RED, 6);
    },
    bar: m => sized(m, GLOVE, () => { m.prism([-1.6, .24, 1.6, .24, 1.84, 0, 1.6, -.24, -1.6, -.24, -1.84, 0], .2, STEEL, .05); for (const z of [-1.55, 0, 1.55]) for (const s of [-1, 1]) stud(m, s * .1, 0, z, s, .17, GOLD); }),
  },
  reader: {
    rail: (m, C, G) => sized(m, DEVICE, () => { const K = hex('#3a3e44'); for (const s of [-1, 1]) m.prism([0, s * .98, 6.9, s * .98, 6.9, s * .6, 0, s * .6], .95, G, .09); m.prism([0, .62, 6.9, .62, 6.9, -.62, 0, -.62], .3, K, .04); for (const z of [1.9, 5]) slab(m, [z - 1.2, .3, z + 1.2, .3, z + 1.2, -.3, z - 1.2, -.3], .36, dark3(K, .5), .02); }),
    head: (m, C, G, L) => sized(m, DEVICE, () => { const K = hex('#3a3e44'); lathe(m, [[-.7, 0, K], [-.7, 1.02, K], [-.5, 1.2, K], [.25, 1.2, L, LIT], [.42, 1.2, K], [.75, 1, K], [.8, .5, STEEL], [1.05, .4, STEEL], [1.05, 0, STEEL]], 12); }),
    prong: (m, C, G, L) => sized(m, DEVICE, () => { const c = mix3(GOLD, G, .3); lathe(m, [[-.3, 0, STEEL], [-.3, .28, STEEL], [.5, .3, STEEL], ...Array.from({ length: 15 }, (_, i) => [.55 + i * .26, i % 2 ? .4 : .32, i % 2 ? c : dark3(c, .75)]), [4.35, .27, STEEL], [5.3, .22, STEEL], [5.35, .2, L, LIT], [5.8, 0, L]], 9); }),
  },
};
// 每一把的握把：c 是中心在哪，turn 是手相对刀转多少，lean 是握把在手心里斜多少，hx、hd、rd 是半个宽度、半个厚度和圆角
const HOLD = {
  bat: { c: [0, 0, 0], turn: -58, lean: 32, hx: .62, hd: .62, rd: .62, cz: -1 }, claw: { c: [0, -.1, .9], turn: -58, lean: 32, hx: .55, hd: .92, rd: .3, cz: -.95, pinky: [3, 9] }, twin: { c: [0, 0, 2.6], turn: -58, lean: 32, hx: .52, hd: .65, rd: .22, cz: -1 },
  kunai: { c: [0, 0, 1], turn: -58, lean: 32, hx: .41, hd: .6, rd: .14, cz: -1.05 }, reader: { c: [0, -1.05, .45], turn: 0, lean: 11.6, hx: .4, hd: .95, rd: .16, cz: -.55, thumb: [46, 16, 150, 0, 0], tip: 14, trigger: [9, 26, 52, 28] },
};
// 算一次就记住：手放在哪、手指怎么包着、转起来时绕着食指的哪一点
const HELD = {}, holdOf = id => HELD[id] ||= (() => { const g = HOLD[id], G = seat(g); return { c: g.c, G, pose: clasp(g), tip: on34(G, KIND[id].spin || 0, DIGIT[0].at[1], DIGIT[0].at[2]) }; })();
