// ───────────────────────── 被天榜猎杀击倒：躺两秒多，看它亮出魂环，背后高处浮出猎杀标 ─────────────────────────
// 时间都是秒：镜头用 fly 秒滑到它脚前往上看；魂环从地上一道一道升起来，每道隔 gap；标在 mark 秒砸出来；all 是一共多久，最后 out 秒黑下去，再站起来重打
const OMEN = { far: 178, fly: .42, ring: .16, gap: .085, rings: 7, mark: .72, all: 2.3, out: .22 };
// 标的样子：自己画的，一把竖着的刃，两边是往上翘的翅。左右对称，[颜色, 点…]，点的单位是标的半个高
const CREST = [
  ['#2a0508', [0, 1.22], [.16, .5], [.52, .52], [1.2, 1.02], [.98, .12], [.62, -.36], [.2, -.5], [0, -1.32]],
  ['#ff2b2f', [.1, .42], [.52, .42], [1.08, .86], [.9, .14], [.5, .06]], ['#c30f1d', [.1, .42], [.5, .06], [.9, .14], [.56, -.3], [.16, -.34]],
  ['#ff5a4a', [0, 1.08], [.085, .44], [0, .1]], ['#ff2b2f', [0, .1], [.085, .44], [.14, -.36], [0, -1.12]], ['#ffd9cf', [0, .5], [.05, .1], [0, -.5]],
].map(([c, ...p]) => [rgb(c), p]);
const OMENC = { hot: rgb('#ff2a33'), deep: rgb('#a30812'), glow: rgb('#ff5a4c'), pale: rgb('#ffd2c8'), dark: rgb('#080204') };
const pull3 = u => { const k = 1.7, v = u - 1; return 1 + (k + 1) * v * v * v + k * v * v; };          // 冲过头一点再收回来

// 从哪边看它：中间不能有东西挡着，两旁越空越好，离你倒下的方向越近越好。返回一个角度
function omenSide(G, t) {
  const p = G.pl, base = Math.atan2(p.x - t.x, p.z - t.z), R = OMEN.far; let m = 1e9, best = base; for (let o = -180; o < 180; o += 15) { const a = base + o * DEG, dx = Math.sin(a) * R, dz = Math.cos(a) * R; let c = Math.abs(o) * .7; for (const b of G.boxes) { if (segBox(t.x, t.y + 40, t.z, dx, -24, dz, [b[0] - 10, b[1], b[2] - 10, b[3] + 10, b[4] + 9, b[5] + 10]) <= 1) { c += 900; continue; } if (b[4] < 30) continue; let q = 1e9; for (const u of [.25, .5, .75, 1]) { const x = t.x + dx * u, z = t.z + dz * u; q = Math.min(q, Math.hypot(clamp(x, b[0], b[3]) - x, clamp(z, b[2], b[5]) - z)); } if (q < 130) c += (130 - q) * 1.5; } if (c < m) { m = c; best = a; } } return best;
}
// 镜头：从你倒下的地方滑到它跟前，压得很低，往上看，再慢慢推近
function omenEye(G, v) {
  const D = G.down, t = D.by, calm1 = calm.matches;
  const e = calm1 ? 1 : smooth(0, OMEN.fly, D.t), a = D.cam + (calm1 ? 0 : (D.t - .4) * 1.6 * DEG), R = OMEN.far - (calm1 ? 0 : 11 * D.t), cx = t.x + Math.sin(a) * R, cz = t.z + Math.cos(a) * R, cy = t.y + 15, hit = calm1 ? 0 : Math.exp(-Math.max(0, D.t - OMEN.mark) * 9) * (D.t > OMEN.mark ? 1 : 0), jolt = (Math.sin(D.t * 91) + Math.sin(D.t * 57)) * hit;
  v.x = lerp(v.x, cx, e); v.y = lerp(v.y, cy, e) + jolt * 1.4; v.z = lerp(v.z, cz, e); const dx = t.x - v.x, dz = t.z - v.z, h = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, -dz) / DEG, pitch = Math.atan2(t.y + 66 - v.y, h) / DEG; v.yaw += wrap180(yaw - v.yaw) * e; v.pitch = lerp(v.pitch, pitch, e) + jolt * .5; v.roll = lerp(v.roll || 0, 0, e) + jolt * .6; v.fov = lerp(v.fov, 52, e);
}

// 画在世界里：后面的天地暗下去，脚下和身上几道魂环，背后高处的标，往上飘的火星
function omenDraw(R, G) {
  const D = G.down, t = D.by, T = D.t, slow = calm.matches, { r, u, f } = R, end = smooth(D.all, D.all - OMEN.out, T), k = t.size * t.b.h, X = t.x, Y = t.y, Z = t.z, c = OMENC;
  // 一层一层的暗：离它越远越黑，它自己和身边的地还亮着
  const dim = smooth(.08, .5, T), L = R.q > 1 ? 7 : 4; for (let i = L; i > 0; i--) { const d = 46 + i * (R.q > 1 ? 42 : 74), s = 5200, x = X + f[0] * d, y = Y + 60 + f[1] * d, z = Z + f[2] * d; R.quad(x - (r[0] + u[0]) * s, y - (r[1] + u[1]) * s, z - (r[2] + u[2]) * s, x + (r[0] - u[0]) * s, y + (r[1] - u[1]) * s, z + (r[2] - u[2]) * s, x + (r[0] + u[0]) * s, y + (r[1] + u[1]) * s, z + (r[2] + u[2]) * s, x - (r[0] - u[0]) * s, y - (r[1] - u[1]) * s, z - (r[2] - u[2]) * s, c.dark, (R.q > 1 ? .24 : .36) * dim, 0); }
  // 标：在背后高一点的地方，正对镜头。后面是一圈光和转着的光芒
  const m = clamp((T - OMEN.mark) / (slow ? .3 : .2), 0, 1); if (m > 0) {
    const S = 29 * k * (slow ? 1 : lerp(2.3, 1, pull3(m))), bx = X + f[0] * 34, by = Y + 113 * k + (slow ? 0 : Math.sin(T * 2.6) * 1.6) + f[1] * 34, bz = Z + f[2] * 34, a = Math.min(1, m * 1.6) * end, at = (x, y, d = 0) => [bx + (r[0] * x + u[0] * y) * S - f[0] * d, by + (r[1] * x + u[1] * y) * S - f[1] * d, bz + (r[2] * x + u[2] * y) * S - f[2] * d], sq = (s, q, col, add, d) => R.quad(...at(-s, -s, d), ...at(s, -s, d), ...at(s, s, d), ...at(-s, s, d), col, q, add, R.dot);
    const beat = slow ? 1 : 1 + .16 * Math.sin(T * 9), pop = slow ? 0 : Math.exp(-(T - OMEN.mark) * 7); sq(2.9, .34 * a * beat, c.deep, 1, -3); sq(1.9, (.5 + pop) * a, c.hot, 1, -2); if (pop > .05) sq(4.2, pop * .8, c.glow, 1, -2);
    for (let i = 0; i < 16; i++) { const g = i / 16 * TAU + (slow ? 0 : T * (i % 2 ? .32 : -.22)), w = i % 2 ? .05 : .085, len = i % 2 ? 1.75 : 2.3, i0 = 1.12; R.quad(...at(Math.cos(g - w) * i0, Math.sin(g - w) * i0, -1), ...at(Math.cos(g + w) * i0, Math.sin(g + w) * i0, -1), ...at(Math.cos(g + w * .2) * len, Math.sin(g + w * .2) * len, -1), ...at(Math.cos(g - w * .2) * len, Math.sin(g - w * .2) * len, -1), c.hot, .17 * a * beat, 1); }
    for (let i = 0; i < 44; i++) { const g = i / 44 * TAU, h = (i + 1) / 44 * TAU; R.quad(...at(Math.cos(g) * 1.42, Math.sin(g) * 1.42), ...at(Math.cos(h) * 1.42, Math.sin(h) * 1.42), ...at(Math.cos(h) * 1.47, Math.sin(h) * 1.47), ...at(Math.cos(g) * 1.47, Math.sin(g) * 1.47), c.glow, .85 * a, .6); }
    CREST.forEach(([col, P], n) => { for (const s of [1, -1]) for (let i = 1; i < P.length - 1; i++) { const q = s < 0 && n ? col.map(v => v * .72) : col, A = at(P[0][0] * s, P[0][1], n * .25), B = at(P[i][0] * s, P[i][1], n * .25), C = at(P[i + 1][0] * s, P[i + 1][1], n * .25); R.quad(...A, ...B, ...C, ...C, q, a, 0); } });
  }
  // 魂环：从脚下一道一道升上来，套在身上慢慢转。每道一圈亮边、一圈刻纹、一层光晕
  for (let i = 0; i < OMEN.rings; i++) {
    const q = clamp((T - OMEN.ring - i * OMEN.gap) / (slow ? .3 : .34), 0, 1); if (q <= 0) continue; const e = slow ? 1 : pull3(q), top = i / (OMEN.rings - 1), y = Y + lerp(1.2, 5 + top * 82 * k + (slow ? 0 : Math.sin(T * 2.2 + i) * 1.3), clamp(e, 0, 1.1)), rad = (41 - 8 * Math.sin(top * Math.PI * .8)) * k * lerp(1.7, 1, clamp(e, 0, 1.06)), a = Math.min(1, q * 1.5) * end * lerp(1, .3 + .4 * Math.abs(top - .5), smooth(.74, 1.05, T)), spin = slow ? 0 : T * (i % 2 ? 1.1 : -.8) + i, N = 40, col = c.hot.map((v, j) => lerp(v, c.pale[j], .1 + .3 * top)), band = (r0, r1, A, add, pat, dy = 0) => { for (let j = 0; j < N; j++) { if (pat && !pat(j)) continue; const g = j / N * TAU + (pat ? spin : 0), h = (j + (pat ? .72 : 1)) / N * TAU + (pat ? spin : 0), C0 = Math.cos(g), S0 = Math.sin(g), C1 = Math.cos(h), S1 = Math.sin(h); R.quad(X + C0 * r0, y, Z + S0 * r0, X + C1 * r0, y, Z + S1 * r0, X + C1 * r1, y + dy, Z + S1 * r1, X + C0 * r1, y + dy, Z + S0 * r1, col, A * a, add); } };
    band(rad, rad + 1.5, .95, .45); band(rad + 9.5, rad + 10.4, .8, .5); band(rad + 2.6, rad + 8.4, .62, .7, j => j % 5 !== 4); band(rad - 6, rad + 17, .13, 1); if (R.q > 0) band(rad + 10, rad + 10, .1, 1, null, -11);
  }
  // 脚下的一片红光；眼睛
  { const s = 120 * smooth(0, .4, T), y = Y + .8; R.quad(X - s, y, Z + s, X + s, y, Z + s, X + s, y, Z - s, X - s, y, Z - s, c.hot, .55 * smooth(0, .3, T) * end, 1, R.dot); } const J = t.rig?.J; if (J && T > OMEN.fly) { const a = smooth(OMEN.fly, OMEN.fly + .3, T) * end, g = t.rig, tw = Math.atan2(g.F[3], g.F[2]) + (g.hy || 0) * DEG, pi = (g.F[4] * .55 + (g.hp || 0)) * DEG, cp = Math.cos(pi), sp = Math.sin(pi), ro = Math.sin((g.hr || 0) * DEG), fx = Math.sin(tw), fz = -Math.cos(tw); for (const s of [-1, 1]) { const d = 6.2 * cp - 4.6 * sp, x = J[9] + (fx * d + Math.cos(tw) * (s * 2.1 + ro * 4.6)) * k, y = J[10] + (4.6 * cp + 6.2 * sp - s * 2.1 * ro) * k, z = J[11] + (fz * d + Math.sin(tw) * (s * 2.1 + ro * 4.6)) * k; for (const [w, q, C] of [[4.6, .8, c.hot], [1.3, 1, c.pale]]) R.quad(x - (r[0] + u[0] * .6) * w, y - (r[1] + u[1] * .6) * w, z - (r[2] + u[2] * .6) * w, x + (r[0] - u[0] * .6) * w, y + (r[1] - u[1] * .6) * w, z + (r[2] - u[2] * .6) * w, x + (r[0] + u[0] * .6) * w, y + (r[1] + u[1] * .6) * w, z + (r[2] + u[2] * .6) * w, x - (r[0] - u[0] * .6) * w, y - (r[1] - u[1] * .6) * w, z - (r[2] - u[2] * .6) * w, C, q * a, 1, R.dot); } }
}
