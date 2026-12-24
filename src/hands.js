// ───────────────────────── 手：带骨头、每一节都能弯的手，所有握法共用一只（造型是自己做的，不含游戏素材） ─────────────────────────
// 右手的坐标（英寸）：−z 是手腕到指根的方向，+y 是大拇指那边，+x 是手背。左手是右手的镜像
// 骨头：0 手掌，1–3 食指，4–6 中指，7–9 无名指，10–12 小指，13–15 大拇指，16 小臂
const WRIST = [0, -.04, 2.2], DIGIT = [
  { at: [.2, 1.3, -1.5], len: [1.62, .98, .82], r: [.485, .46, .43, .36], fan: .1 }, { at: [.27, .42, -1.68], len: [1.78, 1.12, .86], r: [.495, .47, .44, .37], fan: .03 },
  { at: [.21, -.46, -1.52], len: [1.66, 1.06, .84], r: [.475, .45, .42, .355], fan: -.06 }, { at: [.07, -1.27, -1.14], len: [1.3, .78, .74], r: [.43, .4, .375, .32], fan: -.16 },
  { at: [-.28, .92, 1.4], len: [1.5, 1.2, .92], r: [.63, .52, .48, .395] },
];
// 一个姿势 21 个数：四根手指各是 [往大拇指那边偏, 指根弯, 中节弯, 末节弯]，大拇指是 [往手心转, 往上抬, 绕自己转, 中节弯, 末节弯]，单位是度
const RELAX = [5, 22, 30, 18, 1, 28, 36, 20, -4, 32, 40, 22, -9, 34, 40, 24, 24, 34, 62, 18, 16], FLAT = [5, 4, 6, 4, 1, 3, 5, 3, -4, 5, 6, 3, -10, 8, 8, 4, 16, 40, 58, 8, 6];
// 握拳；松开手让刀移出来；伸出食指转圆环；点按键；张开手等着接；手心朝上托着；扒着边缘
const FIST = [0, 88, 110, 74, 0, 88, 110, 70, 0, 88, 110, 68, 0, 88, 106, 64, 56, 4, 158, 50, 36], LETGO = [8, 8, 10, 8, 1, 30, 22, 14, -4, 32, 24, 14, -10, 34, 26, 14, 14, 50, 96, 8, 6], TWIRL = [0, 88, 4, 3, 0, 62, 106, 62, 0, 66, 106, 62, 0, 70, 104, 60, 20, 44, 95, 14, 6], POINT = [2, 12, 10, 6, 0, 74, 104, 60, 0, 78, 104, 60, 0, 80, 102, 58, 50, 10, 140, 46, 30], CATCH = [8, 10, 26, 18, 2, 30, 38, 22, -5, 32, 40, 22, -12, 32, 40, 22, 34, 34, 90, 16, 10], CUP = [4, 24, 26, 16, 1, 28, 28, 16, -3, 30, 30, 16, -8, 32, 30, 16, 30, 30, 90, 16, 10], LEDGE = [3, 26, 34, 24, 1, 28, 36, 24, -2, 30, 38, 24, -6, 30, 36, 24, 26, 38, 80, 14, 10];
// 松手：大拇指先伸直再抬起来，不然会从刀柄里划过去
const letGo = (p, to, k) => { const q = [...p]; q[16] += 14; q[19] = -8; q[20] = 0; return mixPose(mixPose(p, q, smooth(0, .45, k)), to, smooth(.42, 1, k)); };
const mixPose = (a, b, k) => k <= 0 ? a : k >= 1 ? b : a.map((v, i) => lerp(v, b[i], k));
// 做蒙皮用的原始姿势：手指半弯，两边弯都不会皱得太厉害；张得开、弯得一高一低，指缝才不会粘在一起
const REST = [17, 28, 44, 26, 5, 44, 50, 28, -8, 34, 48, 28, -21, 48, 48, 26, 34, 34, 80, 22, 18];

// 3×4 的矩阵，一行一行放。乘法，和在后面接着转、接着挪
const aff = (o, a, b) => { for (let r = 0; r < 12; r += 4) { const x = a[r], y = a[r + 1], z = a[r + 2], t = a[r + 3]; o[r] = x * b[0] + y * b[4] + z * b[8]; o[r + 1] = x * b[1] + y * b[5] + z * b[9]; o[r + 2] = x * b[2] + y * b[6] + z * b[10]; o[r + 3] = x * b[3] + y * b[7] + z * b[11] + t; } return o; };
const spinCols = (m, i, j, d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); for (let r = 0; r < 12; r += 4) { const a = m[r + i], b = m[r + j]; m[r + i] = a * c + b * s; m[r + j] = b * c - a * s; } return m; };
const rotX = (m, d) => spinCols(m, 1, 2, d), rotY = (m, d) => spinCols(m, 2, 0, d), rotZ = (m, d) => spinCols(m, 0, 1, d);
const shift = (m, x, y, z) => { for (let r = 0; r < 12; r += 4) m[r + 3] += m[r] * x + m[r + 1] * y + m[r + 2] * z; return m; };
const unit34 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], inv34 = m => { const o = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0]; for (let r = 0; r < 12; r += 4) o[r + 3] = -(o[r] * m[3] + o[r + 1] * m[7] + o[r + 2] * m[11]); return o; };
const on34 = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
// 每根骨头在手的坐标里的位置和朝向
function bonesOf(pose) {
  const B = [unit34()]; for (let i = 0; i < 5; i++) { const D = DIGIT[i], p = i * 4, m = shift(unit34(), ...D.at); if (i < 4) { rotX(m, pose[p]); rotY(m, pose[p + 1]); } else { rotY(m, pose[16]); rotX(m, pose[17]); rotZ(m, pose[18]); } B.push([...m]); const [a, b] = i < 4 ? [pose[p + 2], pose[p + 3]] : [pose[19], pose[20]]; rotY(shift(m, 0, 0, -D.len[0]), a); B.push([...m]); rotY(shift(m, 0, 0, -D.len[1]), b); B.push([...m]); }
  B.push(shift(unit34(), ...WRIST)); return B;
}
const REST_B = bonesOf(REST), REST_I = REST_B.map(inv34);

// ── 皮肤：先用一堆圆头的锥体拼出手的形状，挨着的地方圆滑地接起来，再把表面变成网格 ──
// 锥体 [起点, 终点, 两头的粗细]：掌骨、手心的肉垫、指根的骨节、手腕
const PALM_S = [...DIGIT.slice(0, 4).map(d => [.03, d.at[1] * .55, 1.75, d.at[0] - .03, d.at[1], d.at[2] + .12, .5, .46]), ...[0, 1, 2].map(i => { const a = DIGIT[i].at, b = DIGIT[i + 1].at; return [.04, (a[1] + b[1]) * .275, 1.7, (a[0] + b[0]) / 2 + .02, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + .62, .48, .41]; }), [-.2, -.82, 1.7, -.2, -1, -.35, .5, .42], [-.18, .1, 1.5, -.2, .15, -.85, .46, .42], [-.2, 1.02, -1.1, -.2, -.95, -.9, .4, .36], ...DIGIT.slice(0, 4).map(d => [d.at[0] + .16, d.at[1], d.at[2] + .16, d.at[0] + .15, d.at[1], d.at[2] - .06, .34, .34]), [0, .26, 1.6, 0, .3, 3, .78, .8], [0, -.3, 1.6, 0, -.36, 3, .76, .8]];
// 一堆锥体离某一点多远（负数是在里面），k 是接缝有多圆滑
function blob(list, k) {
  const n = list.length, G = new Float64Array(n * 9); list.forEach((q, i) => { const [ax, ay, az, bx, by, bz, ra, rb] = q, x = bx - ax, y = by - ay, z = bz - az; G.set([ax, ay, az, x, y, z, 1 / (x * x + y * y + z * z), ra, rb - ra], i * 9); });
  return (x, y, z) => { let d = 99; for (let i = 0; i < G.length; i += 9) { const px = x - G[i], py = y - G[i + 1], pz = z - G[i + 2], a = G[i + 3], b = G[i + 4], c = G[i + 5]; let t = (px * a + py * b + pz * c) * G[i + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - a * t, v = py - b * t, w = pz - c * t, q = Math.sqrt(u * u + v * v + w * w) - G[i + 7] - G[i + 8] * t, h = k - Math.abs(d - q); d = d < q ? d : q; if (h > 0) d -= h * h / k * .25; } return d; };
}
const boneSeg = (F, i) => [0, 1, 2].map(j => { const m = F[1 + i * 3 + j], D = DIGIT[i]; return [...on34(m, 0, 0, 0), ...on34(m, 0, 0, -D.len[j]), D.r[j], D.r[j + 1]]; });
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / k * .25 : Math.min(a, b); };
const cuffD = (x, y, z) => { const f = .9 + clamp(z - 2.5, 0, 2) * .08, a = x / f, b = (y + .04) / (f * 1.22), q = (Math.sqrt(a * a + b * b) - 1) * f, e = Math.abs(z - 3.5) - .95; return (q > 0 && e > 0 ? Math.sqrt(q * q + e * e) : Math.max(q, e)) - .16; };
const palmD = blob(PALM_S, .32);
// 整只手（原始姿势）离某一点多远
const SKIN = (() => {
  const S = [0, 1, 2, 3, 4].map(i => { const q = boneSeg(REST_B, i), c = q[1].slice(0, 3); return { d: blob(q, .07), c, R: Math.max(...q.map(s => Math.hypot(s[0] - c[0], s[1] - c[1], s[2] - c[2]) + s[6]), Math.hypot(q[2][3] - c[0], q[2][4] - c[1], q[2][5] - c[2]) + q[2][7]) }; });
  return (x, y, z) => { const p = palmD(x, y, z); let d = p; for (let i = 0; i < 5; i++) { const q = S[i], a = x - q.c[0], b = y - q.c[1], c = z - q.c[2]; if (Math.sqrt(a * a + b * b + c * c) - q.R > d + .55) continue; d = Math.min(d, smin(p, q.d(x, y, z), i < 4 ? .26 : .5)); } return z > 1.4 ? smin(d, cuffD(x, y, z), .16) : d; };
})();
function skinNet() {
  const h = .135, X0 = -3.35, Y0 = -3.1, Z0 = -4.9, nx = 36, ny = 56, nz = 76, sy = nx, sz = nx * ny, V = new Float32Array(nx * ny * nz), K = 4, far = h * K * .87 + .06;
  // 离表面远的一大块直接跳过
  for (let c = 0; c < nz; c += K) for (let b = 0; b < ny; b += K) for (let a = 0; a < nx; a += K) { const m = SKIN(X0 + (a + 1.5) * h, Y0 + (b + 1.5) * h, Z0 + (c + 1.5) * h), skip = Math.abs(m) > far; for (let k = c; k < c + K; k++) for (let j = b; j < b + K; j++) for (let i = a; i < a + K; i++) V[i + j * sy + k * sz] = skip ? m : SKIN(X0 + i * h, Y0 + j * h, Z0 + k * h); }
  const at = new Int32Array(V.length).fill(-1), P = [], Q = [], O = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], E = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]], v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) { v[q] = V[c + O[q]]; if (v[q] < 0) m++; } if (!m || m === 8) continue; let s = 0; const w = [0, 0, 0]; for (const [a, b, ax] of E) if (v[a] < 0 !== v[b] < 0) { w[0] += a & 1; w[1] += a >> 1 & 1; w[2] += a >> 2 & 1; w[ax] += v[a] / (v[a] - v[b]); s++; }
    // 挪到真正的表面上，顺便算朝向
    let x = X0 + (i + w[0] / s) * h, y = Y0 + (j + w[1] / s) * h, z = Z0 + (k + w[2] / s) * h; const e = .025, a = SKIN(x + e, y - e, z - e), b = SKIN(x - e, y - e, z + e), g = SKIN(x - e, y + e, z - e), r = SKIN(x + e, y + e, z + e); let nX = a - b - g + r, nY = -a - b + g + r, nZ = -a + b - g + r; const l = Math.sqrt(nX * nX + nY * nY + nZ * nZ) || 1, d = (a + b + g + r) / 4; nX /= l; nY /= l; nZ /= l; x -= nX * d; y -= nY * d; z -= nZ * d; at[c] = P.length; P.push([x, y, z, nX, nY, nZ]);
  }
  const quad = (a, b, c, d, f) => { f ? Q.push(a, b, c, a, c, d) : Q.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const c = i + j * sy + k * sz, u = V[c] < 0; if (u !== V[c + 1] < 0) quad(at[c - sy - sz], at[c - sz], at[c], at[c - sy], u); if (u !== V[c + sy] < 0) quad(at[c - 1 - sz], at[c - 1], at[c], at[c - sz], u); if (u !== V[c + sz] < 0) quad(at[c - 1 - sy], at[c - sy], at[c], at[c - 1], u); }
  return { P, Q };
}
// 展开成平面以后的范围 [左, 下, 宽, 高]：手背朝上、手指伸直，大拇指在右边。贴图照这个画
const FLATBOX = [-2.5, -4.8, 6.4, 10.8];
// 每个顶点 18 个数：位置、朝向、展开以后的位置（横、竖、手背 1 到手心 −1）、跟着哪四根骨头动、各动多少、凹进去的地方暗一点
function skinMesh() {
  const { P, Q } = skinNet(), V = new Float32Array(P.length * 18), dir = b => { const m = REST_B[b]; return [-m[2], -m[6], -m[10]]; };
  const S = DIGIT.map((D, i) => ({ d: blob(boneSeg(REST_B, i), .07), w: i < 4 ? [.4, .3, .24] : [.55, .34, .27], J: [0, 1, 2].map(j => { const b = 1 + i * 3 + j, a = j ? dir(b - 1) : i < 4 ? [0, 0, -1] : dir(b), c = dir(b), n = [a[0] + c[0], a[1] + c[1], a[2] + c[2]], l = Math.hypot(...n), m = REST_B[b]; return [m[3], m[7], m[11], n[0] / l, n[1] / l, n[2] / l]; }) }));
  P.forEach((p, o) => {
    const [x, y, z, nx, ny, nz] = p; let i = 0, d = 99; for (let k = 0; k < 5; k++) { const q = S[k].d(x, y, z); if (q < d) { d = q; i = k; } }
    // 每个关节两边慢慢过渡；离手指远的算手掌
    const { w, J } = S[i], g = J.map((j, k) => smooth(-w[k], w[k], (x - j[0]) * j[3] + (y - j[1]) * j[4] + (z - j[2]) * j[5])), g0 = g[0] * (1 - smooth(.03, i < 4 ? .36 : .5, d)), f = smooth(1.8, 2.6, z), W = [g0 * (1 - g[1]), g0 * g[1] * (1 - g[2]), g0 * g[1] * g[2]], D = DIGIT[i];
    let a = 0, s = 0, e = 0; if (g0 > 0) W.forEach((v, k) => { if (!v) return; const m = REST_B[1 + i * 3 + k], u = x - m[3], q = y - m[7], r = z - m[11]; a += v * (m[1] * u + m[5] * q + m[9] * r); s += v * ((k ? D.len[0] : 0) + (k > 1 ? D.len[1] : 0) - clamp(m[2] * u + m[6] * q + m[10] * r, -D.len[k] - .8, .8)); e += v * (m[0] * nx + m[4] * ny + m[8] * nz); });
    const t = i < 4 ? D.fan : .72, X = (1 - g0) * y + g0 * D.at[1] + a * Math.cos(t) + s * Math.sin(t), Y = -(1 - g0) * z - g0 * D.at[2] - a * Math.sin(t) + s * Math.cos(t), N = (1 - g0) * nx + e;
    const B = [[0, (1 - g0) * (1 - f)], [16, f], ...W.map((v, k) => [1 + i * 3 + k, v * (1 - f)])].filter(q => q[1] > .004).sort((q, r) => r[1] - q[1]).slice(0, 4), l = B.reduce((q, r) => q + r[1], 0); while (B.length < 4) B.push([0, 0]);
    const dark = clamp(1 - (.24 - SKIN(x + nx * .24, y + ny * .24, z + nz * .24)) * 1.5 - (.6 - SKIN(x + nx * .6, y + ny * .6, z + nz * .6)) * .55, .4, 1); V.set([x, y, z, nx, ny, nz, X, Y, N, ...B.map(q => q[0]), ...B.map(q => q[1] / l), dark], o * 18);
  });
  return { V, Q: new Uint16Array(Q) };
}

// ── 握东西：手指一节一节收拢，碰到握把就停，所以不会陷进去，也不会悬空 ──
// 握把后面变细的，小指再多弯一点（pinky）。
// 握把是一根长条，横截面是圆角的长方形：左右半宽 hx、前后半宽 hd、圆角 rd，往前倾 lean 度，贴着手心，前后的位置是 cz
// yaw 是手绕着握把再转一点（猎兽的弹匣在枪把后面，手腕要让开）
const PALM_X = -.62, barX = g => { const a = (g.yaw || 0) * DEG; return PALM_X - g.hx * Math.cos(a) - g.hd * .55 * Math.sin(a); }, barD = g => { const c = Math.cos(g.lean * DEG), s = Math.sin(g.lean * DEG), cx = barX(g), p = Math.cos((g.yaw || 0) * DEG), q = Math.sin((g.yaw || 0) * DEG); return (x, y, z) => { const u = x - cx, v = z - g.cz, a = Math.abs(u * p + v * q) - g.hx + g.rd, b = Math.abs((v * p - u * q) * c + y * s) - g.hd + g.rd; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - g.rd; }; };
function clasp(g) {
  const d = barD(g), pose = [2, 0, 0, 0, 0, 0, 0, 0, -1, 0, 0, 0, -3, 0, 0, 0, ...(g.thumb || [66, 2, 168, 0, 0])], touch = (i, j) => { const D = DIGIT[i], B = bonesOf(pose); for (let n = j; n < 3; n++) for (const t of n ? [0, .25, .5, .75, 1] : i < 4 ? [.3, .55, .8, 1] : [.2, .4, .6, .8, 1]) { const q = on34(B[1 + i * 3 + n], 0, 0, -D.len[n] * t), r = lerp(D.r[n], D.r[n + 1], t); if (d(...q) < r + .02 || (n && i < 4 && n === j && palmD(...q) < r - .12)) return true; } return false; };
  // 大拇指：先把末节摆好（不写 tip 就是最后再弯），掌骨碰到了就往外让
  pose[20] = g.tip ?? 0; for (let n = 0; n < 40 && touch(4, 0); n++) pose[g.under || pose[16] > 88 ? 17 : 16] += 2;
  for (let i = 0; i < 5; i++) for (let j = i < 4 ? 0 : 1; j < 3; j++) { if (i === 4 && j === 2 && g.tip != null) continue; const k = i < 4 ? i * 4 + 1 + j : 18 + j, lo = i < 4 ? (j ? 0 : -8) : j < 2 ? -20 : -12, hi = i < 4 ? [90, 112, Math.min(74, 14 + pose[i * 4 + 2] * .7)][j] : [0, 80, 78][j]; let a = lo; for (; a < hi; a += 2) { pose[k] = a; if (touch(i, j)) break; } pose[k] = Math.max(lo, a - 1); }
  if (g.trigger) pose.splice(0, 4, ...g.trigger); if (g.pinky) { pose[13] += g.pinky[0]; pose[14] += g.pinky[1]; } return pose;
}
// 手放在握把上的位置：c 是握把的中心，turn 是手的前方相对枪或刀的前方转多少（0 像握枪，−60 左右像握刀）
// under 是从下面托着：手心朝上，手指从另一边包上来（写的是左手镜像以后的样子）
const UNDER = [0, 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, 0], seat = g => { const m = shift(unit34(), ...g.c); if (g.yaw) rotY(m, g.yaw); return shift(rotX(g.under ? aff([], m, UNDER) : m, g.under ? g.lean : g.turn || 0), -barX(g), 0, -g.cz); };
// 每把枪怎么拿：右手握枪把、食指在护圈里；左手托着护木，护木多宽多高从枪的轮廓里量出来。手枪只用右手
const HOLDS = {};
function gripsOf(w) {
  if (HOLDS[w.id]) return HOLDS[w.id]; const X = MODELS[w.id], G = X ? { p: X.pistol ? [X.grip] : [], pistol: X.pistol, back: X.back } : GUNS[w.id], mk = g => ({ g, G: seat(g), pose: clasp(g) });
  const Q = G.pistol && G.p.find(q => Math.min(...q[0].filter((_, i) => i % 2)) < -4), [f, wd] = Q || [[-3.4, -1, -.8, -1.1, -2.2, -5.4, -4.6, -5], 1.25], y = -3.3, edge = (a, b) => lerp(f[a], f[b], (y - f[a + 1]) / (f[b + 1] - f[a + 1])), front = edge(2, 4), rear = edge(0, 6), lean = Math.atan2(f[0] + f[2] - f[4] - f[6], f[1] + f[3] - f[5] - f[7]) / DEG;
  const r = mk({ c: [0, y, -(front + rear) / 2], lean, hx: wd / 2 + .01, hd: (front - rear) / 2 * Math.cos(lean * DEG) + .03, rd: .24, cz: -.4, thumb: [44, 16, 150, 0, 0], tip: 10, trigger: [G.pistol ? 14 : 9, 12, 42, 24], yaw: G.back ? 18 : 0 }); if (G.pistol) return HOLDS[w.id] = { r };
  const span = f => { let a = 99, b = -99; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); b = Math.max(b, f[i]); } return [a, b]; }, F = G.p.filter(q => q[1] > 1.2 && span(q[0])[0] >= 6).map(q => span(q[0])).sort((a, b) => a[0] - b[0])[0] || [7, 14]; let z = Math.min(F[0] + 3.7, (F[0] + F[1]) / 2, 13);
  let lo = 9, hi = -9, hw = 0; if (X) { z = X.left.z; lo = X.left.lo; hi = X.left.hi; hw = X.left.hw ?? X.left.w / 2; } else for (const z0 of [z - 1.7, z, z + 1.7]) for (const [f, wd] of G.p) { const z = z0; if (wd < 1.2) continue; const [a, b] = span(f); if (z < a || z > b) continue; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length, x0 = f[i], x1 = f[j]; if (x0 === x1 || (z < x0) === (z < x1)) continue; const y = lerp(f[i + 1], f[j + 1], (z - x0) / (x1 - x0)); lo = Math.min(lo, y); hi = Math.max(hi, y); } hw = Math.max(hw, wd / 2); }
  return HOLDS[w.id] = { r, l: mk({ c: [0, (lo + hi) / 2 + .5, -z], under: true, lean: 30, hx: (hi - lo) / 2 + .5, hd: hw + .02, rd: .2, cz: -.62, thumb: [34, 30, 120, 0, 0], tip: 14 }) };
}

// ── 一只摆好姿势的手：B 是给显卡的 17 根骨头，S 是袖子的位置 ──
class Hand {
  constructor() { this.B = new Float32Array(204); this.S = new Float32Array(16); this.w = [0, 0, 0]; }
  // M 是 4×4 的位置，G 是手相对它放在哪，pose 是 21 个数，elbow 是手肘在哪；手腕最多弯 bend 度，再多就让手肘让一让
  set(M, G, pose, elbow, bend = 50) {
    const R = this.R = aff([], [M[0], M[4], M[8], M[12], M[1], M[5], M[9], M[13], M[2], M[6], M[10], M[14]], G), F = bonesOf(pose), w = this.w = on34(R, ...WRIST), v = elbow.map((q, i) => q - w[i]), l = Math.hypot(...v) || 1; let e = [0, 4, 8].map((_, i) => (R[i] * v[0] + R[4 + i] * v[1] + R[8 + i] * v[2]) / l);
    const c = Math.cos(bend * DEG); if (e[2] < c) { const h = Math.hypot(e[0], e[1]) || 1, s = Math.sqrt(1 - c * c) / h; e = [e[0] * s, e[1] * s, c]; }
    // 小臂的朝向：长的方向指着手肘，手背那一面尽量不拧
    const h = Math.hypot(1 - e[0] * e[0], e[0] * e[1], e[0] * e[2]), x = [(1 - e[0] * e[0]) / h, -e[0] * e[1] / h, -e[0] * e[2] / h], y = [e[1] * x[2] - e[2] * x[1], e[2] * x[0] - e[0] * x[2], e[0] * x[1] - e[1] * x[0]], A = F[16] = [x[0], y[0], e[0], WRIST[0], x[1], y[1], e[1], WRIST[1], x[2], y[2], e[2], WRIST[2]];
    const T = [], U = []; for (let b = 0; b < 17; b++) this.B.set(aff(U, R, aff(T, F[b], REST_I[b])), b * 12); const q = aff(T, R, A), S = this.S; for (let i = 0; i < 3; i++) { S[i] = q[i * 4]; S[4 + i] = q[i * 4 + 1]; S[8 + i] = q[i * 4 + 2]; S[12 + i] = q[i * 4 + 3]; } S[3] = S[7] = S[11] = 0; S[15] = 1; this.F = F; return this;
  }
}
