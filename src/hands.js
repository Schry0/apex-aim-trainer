// ───────────────────────── 手：带骨头、每一节都能弯的手，所有握法共用一只（造型是自己做的，不含游戏素材） ─────────────────────────
// 右手的坐标（英寸）：−z 是手腕到指根的方向，+y 是大拇指那边，+x 是手背。左手是右手的镜像
// 骨头：0 手掌，1–3 食指，4–6 中指，7–9 无名指，10–12 小指，13–15 大拇指，16 小臂
const WRIST = [0, -.04, 2.2], DIGIT = [
  { at: [.2, 1.3, -1.5], len: [1.62, .98, .84], r: [.48, .435, .395, .335], fan: .1 }, { at: [.27, .42, -1.68], len: [1.78, 1.12, .88], r: [.49, .445, .4, .34], fan: .03 },
  { at: [.21, -.46, -1.52], len: [1.66, 1.06, .86], r: [.47, .425, .385, .33], fan: -.06 }, { at: [.07, -1.27, -1.14], len: [1.3, .78, .76], r: [.425, .38, .345, .295], fan: -.16 },
  { at: [-.28, .92, 1.4], len: [1.56, 1.22, .96], r: [.62, .5, .465, .375] },
];
// 一个姿势 21 个数：四根手指各是 [往大拇指那边偏, 指根弯, 中节弯, 末节弯]，大拇指是 [往手心转, 往上抬, 绕自己转, 中节弯, 末节弯]，单位是度
const RELAX = [5, 22, 30, 18, 1, 28, 36, 20, -4, 32, 40, 22, -9, 34, 40, 24, 24, 34, 62, 18, 16], FLAT = [5, 4, 6, 4, 1, 3, 5, 3, -4, 5, 6, 3, -10, 8, 8, 4, 16, 40, 58, 8, 6];
// 握拳；松开手让刀移出来；伸出食指转圆环；点按键；张开手等着接；手心朝上托着；扒着边缘
const FIST = [0, 88, 110, 74, 0, 88, 110, 70, 0, 88, 110, 68, 0, 88, 106, 64, 56, 4, 158, 50, 36], LETGO = [8, 8, 10, 8, 1, 30, 22, 14, -4, 32, 24, 14, -10, 34, 26, 14, 14, 50, 96, 8, 6], TWIRL = [0, 88, 4, 3, 0, 62, 106, 62, 0, 66, 106, 62, 0, 70, 104, 60, 20, 44, 95, 14, 6], POINT = [2, 12, 10, 6, 0, 74, 104, 60, 0, 78, 104, 60, 0, 80, 102, 58, 50, 10, 140, 46, 30], CATCH = [8, 10, 26, 18, 2, 30, 38, 22, -5, 32, 40, 22, -12, 32, 40, 22, 34, 34, 90, 16, 10], CUP = [4, 24, 26, 16, 1, 28, 28, 16, -3, 30, 30, 16, -8, 32, 30, 16, 30, 30, 90, 16, 10], LEDGE = [3, 26, 34, 24, 1, 28, 36, 24, -2, 30, 38, 24, -6, 30, 36, 24, 26, 38, 80, 14, 10];
// 松手：大拇指先伸直再抬起来，不然会从刀柄里划过去。tip 是指尖比指根先张开（双刀的刀柄宽，指根先动的话指尖会从柄里划过去）
const letGo = (p, to, k, tip = 0) => { const q = [...p]; q[16] += 14; q[19] = -8; q[20] = 0; const m = mixPose(p, q, smooth(0, .45, k)), a = smooth(.42, 1, k), b = smooth(.42 - .08 * tip, 1 - .2 * tip, k); return b <= 0 ? m : m.map((v, i) => lerp(v, to[i], i < 16 && i % 4 > 1 ? b : a)); };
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
const digitOf = (pose, i) => { const D = DIGIT[i], p = i * 4, m = shift(unit34(), ...D.at), B = []; if (i < 4) { rotX(m, pose[p]); rotY(m, pose[p + 1]); } else { rotY(m, pose[16]); rotX(m, pose[17]); rotZ(m, pose[18]); } B.push([...m]); const [a, b] = i < 4 ? [pose[p + 2], pose[p + 3]] : [pose[19], pose[20]]; rotY(shift(m, 0, 0, -D.len[0]), a); B.push([...m]); rotY(shift(m, 0, 0, -D.len[1]), b); B.push(m); return B; };
const bonesOf = pose => [unit34(), ...[0, 1, 2, 3, 4].flatMap(i => digitOf(pose, i)), shift(unit34(), ...WRIST)];
const REST_B = bonesOf(REST), REST_I = REST_B.map(inv34);

// ── 皮肤：先用一堆圆头的锥体拼出手的形状，挨着的地方圆滑地接起来，再把表面变成网格 ──
// 锥体 [起点, 终点, 两头的粗细]。手掌：四根掌骨和鼓起来的指根骨节、手心两边的肉垫（中间凹一点）、指缝里的蹼、手腕
const onRest = (b, x, y, z) => on34(REST_B[b], x, y, z);
const PALM_S = [
  ...DIGIT.slice(0, 4).map((d, i) => [.1, d.at[1] * .52, 1.85, d.at[0] - .05, d.at[1], d.at[2] + .1, .5, [.47, .48, .46, .42][i]]), ...DIGIT.slice(0, 4).map((d, i) => { const r = [.42, .43, .41, .36][i]; return [d.at[0] + .11, d.at[1], d.at[2] + .1, d.at[0] + .09, d.at[1], d.at[2] - .1, r, r * .96]; }),
  ...[0, 1, 2].map(i => { const a = DIGIT[i].at, b = DIGIT[i + 1].at; return [.04, (a[1] + b[1]) * .275, 1.7, (a[0] + b[0]) / 2 - .02, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + .5, .48, .41]; }), ...[0, 1, 2].map(i => [...onRest(1 + i * 3, -.1, 0, -.5), ...onRest(4 + i * 3, -.1, 0, -.5), .3, .3]),
  [-.04, .86, .95, .1, 1.24, -1.3, .5, .46], [-.02, -.86, 1.3, .02, -1.2, -.95, .5, .42], [-.3, .5, 1.55, -.22, .62, -.95, .5, .42], [-.28, -.82, 1.6, -.24, -1.08, -.3, .5, .42], [-.2, -.15, 1.5, -.2, -.1, -.85, .46, .42], [-.24, 1.1, -1.1, -.22, -.95, -.86, .38, .35], [.02, .3, 1.5, 0, .32, 3, .74, .72], [.02, -.32, 1.5, 0, -.36, 3, .74, .7],
];
// 手指一节一节的肉：[骨头, 起点, 终点, 两头的粗细]，坐标跟着那节骨头。关节鼓一点，中间细一点，手心那面有肉垫
const pulpOf = i => {
  const D = DIGIT[i], [r0, r1, r2, r3] = D.r, [a, b, c] = D.len, k = 1 + i * 3, on = (n, p, q, u, v) => [...onRest(k + n, ...p), ...onRest(k + n, ...q), u, v]; if (i > 3) return [
    on(0, [0, 0, .1], [0, 0, -a * .55], r0, r0 * .88), on(0, [0, 0, -a * .55], [.02, 0, -a], r0 * .88, r1 * 1.02), on(0, [-.16, -.3, .1], [-.18, -.22, -a * .7], .54, .42), on(1, [.03, 0, 0], [0, 0, -b * .5], r1, r1 * .9), on(1, [0, 0, -b * .5], [.02, 0, -b], r1 * .9, r2), on(1, [-.09, 0, -b * .25], [-.09, 0, -b * .72], r1 * .8, r2 * .84),
    ...[-1, 1].map(e => on(2, [0, .05 * e, 0], [-.02, .075 * e, -c * .55], r2 * .95, r2 * .86)), ...[-1, 1].map(e => on(2, [-.02, .075 * e, -c * .55], [.02, .03 * e, -c], r2 * .86, r3 * .94)), on(2, [-.1, 0, -c * .3], [-.07, 0, -c * .82], r2 * .8, r3 * .86)];
  return [on(0, [0, 0, 0], [0, 0, -a * .55], r0, (r0 + r1) * .48), on(0, [0, 0, -a * .55], [.01, 0, -a], (r0 + r1) * .48, r1), on(0, [-.1, 0, -a * .3], [-.1, 0, -a * .78], r0 * .82, r1 * .84), on(0, [.05, 0, -a + .06], [.05, 0, -a - .02], r1 * .96, r1 * .96), on(1, [.02, 0, -.02], [0, 0, -b * .5], r1 * .97, (r1 + r2) * .47), on(1, [0, 0, -b * .5], [.01, 0, -b], (r1 + r2) * .47, r2), on(1, [-.08, 0, -b * .26], [-.08, 0, -b * .74], r1 * .8, r2 * .84), on(2, [.01, 0, 0], [-.02, 0, -c * .5], r2 * .97, r2 * .93), on(2, [-.02, 0, -c * .5], [.02, 0, -c], r2 * .93, r3), on(2, [-.09, 0, -c * .35], [-.05, 0, -c * .88], r2 * .8, r3 * .88)];
};
// 虎口：大拇指和食指之间连着的那片皮，还有大拇指根鼓起来的肉
const WEB_S = [[-.2, 1, .95, ...onRest(13, -.1, -.1, -.75), .42, .4], [-.14, 1.14, .3, ...onRest(13, -.08, -.12, -1.15), .36, .33], [-.1, 1.2, -.35, ...onRest(13, -.06, -.16, -1.42), .32, .27], [-.4, .62, 1.3, ...onRest(13, -.22, -.42, -.85), .5, .36]];
// 一堆锥体离某一点多远（负数是在里面），k 是接缝有多圆滑
function blob(list, k) {
  const n = list.length, G = new Float64Array(n * 9); list.forEach((q, i) => { const [ax, ay, az, bx, by, bz, ra, rb] = q, x = bx - ax, y = by - ay, z = bz - az; G.set([ax, ay, az, x, y, z, 1 / (x * x + y * y + z * z), ra, rb - ra], i * 9); });
  return (x, y, z) => { let d = 99; for (let i = 0; i < G.length; i += 9) { const px = x - G[i], py = y - G[i + 1], pz = z - G[i + 2], a = G[i + 3], b = G[i + 4], c = G[i + 5]; let t = (px * a + py * b + pz * c) * G[i + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - a * t, v = py - b * t, w = pz - c * t, q = Math.sqrt(u * u + v * v + w * w) - G[i + 7] - G[i + 8] * t, h = k - Math.abs(d - q); d = d < q ? d : q; if (h > 0) d -= h * h / k * .25; } return d; };
}
const boneSeg = (F, i) => [0, 1, 2].map(j => { const m = F[1 + i * 3 + j], D = DIGIT[i]; return [...on34(m, 0, 0, 0), ...on34(m, 0, 0, -D.len[j]), D.r[j], D.r[j + 1]]; });
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h / k * .25 : Math.min(a, b); };
// 袖口：手腕那头收紧，往小臂那头张开；搭扣带那一圈高出来一点
const cuffD = (x, y, z) => { const f = .8 + clamp(z - 2.4, 0, 2.2) * .115 + .035 * (smooth(3.02, 3.14, z) - smooth(3.82, 3.94, z)), a = x / f, b = (y + .04) / (f * 1.22), q = (Math.sqrt(a * a + b * b) - 1) * f, e = Math.abs(z - 3.5) - 1; return (q > 0 && e > 0 ? Math.sqrt(q * q + e * e) : Math.max(q, e)) - .11; };
const palmD = blob([...PALM_S, ...WEB_S], .3);
// 整只手（原始姿势）离某一点多远
const SKIN = (() => {
  const S = [0, 1, 2, 3, 4].map(i => { const q = pulpOf(i), c = onRest(2 + i * 3, 0, 0, 0); return { d: blob(q, .1), c, R: Math.max(...q.flatMap(s => [Math.hypot(s[0] - c[0], s[1] - c[1], s[2] - c[2]) + s[6], Math.hypot(s[3] - c[0], s[4] - c[1], s[5] - c[2]) + s[7]])) }; });
  return (x, y, z) => { const p = palmD(x, y, z); let d = p; for (let i = 0; i < 5; i++) { const q = S[i], a = x - q.c[0], b = y - q.c[1], c = z - q.c[2]; if (Math.sqrt(a * a + b * b + c * c) - q.R > d + .55) continue; d = Math.min(d, smin(p, q.d(x, y, z), i < 4 ? .24 : .36)); } return z > 1.4 ? smin(d, cuffD(x, y, z), .12) : d; };
})();
function skinNet() {
  const h = .12, X0 = -3.35, Y0 = -3.1, Z0 = -4.9, nx = 40, ny = 60, nz = 84, sy = nx, sz = nx * ny, V = new Float32Array(nx * ny * nz), K = 4, far = h * K * .87 + .06;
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
  const S = DIGIT.map((D, i) => ({ d: blob(boneSeg(REST_B, i), .07), w: i < 4 ? [.46, .32, .25] : [.8, .36, .28], J: [0, 1, 2].map(j => { const b = 1 + i * 3 + j, a = j ? dir(b - 1) : i < 4 ? [0, 0, -1] : dir(b), c = dir(b), n = [a[0] + c[0], a[1] + c[1], a[2] + c[2]], l = Math.hypot(...n), m = REST_B[b]; return [m[3], m[7], m[11], n[0] / l, n[1] / l, n[2] / l]; }) }));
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

// 一把枪的三角形，平时不画的零件不算。左手那边是镜像
function trisOf(G, flip) { const S = ['prop', 'brass', 'tube', 'ring', 'sight'].filter(k => G.part[k]).map(k => [G.part[k][0], G.part[k][0] + G.part[k][1]]), L = []; for (let i = 0; i < G.v.length / 14; i += 3) if (!S.some(([a, b]) => i >= a && i < b)) for (const j of flip ? [0, 2, 1] : [0, 1, 2]) { const o = (i + j) * 14; L.push(flip ? -G.v[o] : G.v[o], G.v[o + 1], G.v[o + 2]); } return Float64Array.from(L); }
// 一个点离三角形最近有多远（平方）
function tri2(x, y, z, V, i) {
  const ax = V[i], ay = V[i + 1], az = V[i + 2], ux = V[i + 3] - ax, uy = V[i + 4] - ay, uz = V[i + 5] - az, vx = V[i + 6] - ax, vy = V[i + 7] - ay, vz = V[i + 8] - az, px = x - ax, py = y - ay, pz = z - az, uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, pu = px * ux + py * uy + pz * uz, pv = px * vx + py * vy + pz * vz, k = uu * vv - uv * uv, s = (vv * pu - uv * pv) / k, t = (uu * pv - uv * pu) / k, at = (s, t) => (px - ux * s - vx * t) ** 2 + (py - uy * s - vy * t) ** 2 + (pz - uz * s - vz * t) ** 2, c = v => clamp(v, 0, 1);
  if (k > 1e-12 && s >= 0 && t >= 0 && s + t <= 1) return at(s, t); const w = c((uu - uv + pv - pu) / (uu - 2 * uv + vv || 1)); return Math.min(at(c(pu / (uu || 1)), 0), at(0, c(pv / (vv || 1))), at(1 - w, w));
}
// 离枪面多远，里面是负的。先存在格子里，用到哪格算哪格
function meshField(V, c, R = 7, h = .125) {
  const n = Math.ceil(2 * R / h) + 1, F = new Float32Array(n * n * n).fill(NaN), o = c.map(v => v - R), near = []; for (let i = 0; i < V.length; i += 9) if ([0, 1, 2].every(k => Math.min(V[i + k], V[i + 3 + k], V[i + 6 + k]) < c[k] + R && Math.max(V[i + k], V[i + 3 + k], V[i + 6 + k]) > c[k] - R)) near.push(i);
  // 每个三角形先圈个球，离得远的不用细算
  const B = new Float64Array(V.length / 9 * 4); for (let i = 0, j = 0; i < V.length; i += 9, j += 4) { let r = 0; for (let k = 0; k < 3; k++) B[j + k] = (V[i + k] + V[i + 3 + k] + V[i + 6 + k]) / 3; for (let k = 0; k < 9; k += 3) r = Math.max(r, Math.hypot(V[i + k] - B[j], V[i + k + 1] - B[j + 1], V[i + k + 2] - B[j + 2])); B[j + 3] = r; }
  const calc = (x, y, z) => { let d = 16; for (const i of near) { const e = B[i / 9 * 4] - x, f = B[i / 9 * 4 + 1] - y, g = B[i / 9 * 4 + 2] - z, r = B[i / 9 * 4 + 3] + Math.sqrt(d); if (e * e + f * f + g * g < r * r) { const v = tri2(x, y, z, V, i); if (v < d) d = v; } } d = Math.sqrt(d); if (d > 1.2) return d; let w = 0; for (let i = 0; i < V.length; i += 9) { const ax = V[i] - x, ay = V[i + 1] - y, az = V[i + 2] - z, bx = V[i + 3] - x, by = V[i + 4] - y, bz = V[i + 5] - z, cx = V[i + 6] - x, cy = V[i + 7] - y, cz = V[i + 8] - z, a = Math.sqrt(ax * ax + ay * ay + az * az), b = Math.sqrt(bx * bx + by * by + bz * bz), q = Math.sqrt(cx * cx + cy * cy + cz * cz); const u = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), v = a * b * q + (ax * bx + ay * by + az * bz) * q + (bx * cx + by * cy + bz * cz) * a + (cx * ax + cy * ay + cz * az) * b; w += v > 0 && u * u < v * v * 1e-4 ? u / v : Math.atan2(u, v); } return Math.abs(w) > Math.PI ? -d : d; };
  const g = (i, j, k) => { const q = i + n * (j + n * k); let v = F[q]; if (v !== v) v = F[q] = calc(o[0] + i * h, o[1] + j * h, o[2] + k * h); return v; };
  return (x, y, z) => { const a = (x - o[0]) / h, b = (y - o[1]) / h, d = (z - o[2]) / h; if (!(a > 0 && b > 0 && d > 0 && a < n - 1 && b < n - 1 && d < n - 1)) return 4; const i = a | 0, j = b | 0, k = d | 0, u = a - i, v = b - j, w = d - k; return lerp(lerp(lerp(g(i, j, k), g(i + 1, j, k), u), lerp(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), lerp(lerp(g(i, j, k + 1), g(i + 1, j, k + 1), u), lerp(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w); };
}

// ── 握东西：手指一节一节收拢，碰到握把就停，所以不会陷进去，也不会悬空 ──
// 握把后面变细的，小指再多弯一点（pinky）。
// 握把是一根长条，横截面是圆角的长方形：左右半宽 hx、前后半宽 hd、圆角 rd，往前倾 lean 度，贴着手心，前后的位置是 cz
// yaw 是手绕着握把再转一点（猎兽的弹匣在枪把后面，手腕要让开）
const PALM_X = -.62, barX = g => { const a = (g.yaw || 0) * DEG; return PALM_X - g.hx * Math.cos(a) - g.hd * .55 * Math.sin(a); }, barD = g => { const c = Math.cos(g.lean * DEG), s = Math.sin(g.lean * DEG), cx = barX(g), p = Math.cos((g.yaw || 0) * DEG), q = Math.sin((g.yaw || 0) * DEG); return (x, y, z) => { const u = x - cx, v = z - g.cz, a = Math.abs(u * p + v * q) - g.hx + g.rd, b = Math.abs((v * p - u * q) * c + y * s) - g.hd + g.rd; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - g.rd; }; };
// 几个关节一起一点一点挪，cost 越小越好。返回 [角度, cost]
const settle = (q0, cost, steps = [18, 9, 4, 2, 1]) => { let q = [...q0], e = cost(q); for (const s of steps) for (let go = 0, up = true; up && go < 9; go++) { up = false; for (let k = 0; k < q.length; k++) for (const v of [s, -s]) { const w = [...q]; w[k] += v; const f = cost(w); if (f < e - 1e-6) { e = f; q = w; up = true; } } } return [q, e]; };
// 手指上的几个点 [x, y, z, 粗细]，用来看碰没碰到别的手指
const PALM_IN = blob(PALM_S, .3), knots = (pose, i, T = [.3, .65, 1]) => { const D = DIGIT[i]; return digitOf(pose, i).flatMap((m, k) => T.map(t => [...on34(m, 0, 0, -D.len[k] * t), lerp(D.r[k], D.r[k + 1], t)])); };
// 大拇指：找一个指肚贴着东西、不陷进去、关节也不别扭的姿势，直接写进 pose。d 是离东西多远，aim 是想朝哪边指，tip 是指尖想放在哪，都是手的坐标
const TH0 = [36, 26, 96, 14, 16], THS = [24, 22, 30, 22, 26], TH1 = [-25, -25, 30, -10, -12], TH2 = [100, 66, 170, 62, 78], THP = [[0, .6, 0], [0, .85, 0], [1, .15, 0], [1, .5, .5], [1, .9, .7], [2, .3, .9], [2, .65, 1.6], [2, 1, 1.1]];
function thumbOn(d, pose, { aim, tip, from = [TH0, [60, 10, 120, 20, 20], [20, 44, 80, 10, 10], [76, 30, 130, 30, 30]] } = {}) {
  const D = DIGIT[4], O = [0, 1, 2, 3].flatMap(i => knots(pose, i)), P = [...pose], l = aim ? Math.hypot(...aim) : 1, [ax, ay, az] = aim ? aim.map(v => v / l) : [], cost = q => {
    let e = 0; for (let k = 0; k < 5; k++) e += ((q[k] - TH0[k]) / THS[k]) ** 2 * .02 + (Math.max(0, TH1[k] - q[k]) ** 2 + Math.max(0, q[k] - TH2[k]) ** 2) * .02; for (let k = 0; k < 5; k++) P[16 + k] = q[k]; const B = digitOf(P, 4);
    for (const [k, t, w] of THP) { const p = on34(B[k], 0, 0, -D.len[k] * t), r = lerp(D.r[k], D.r[k + 1], t), v = d(...p), h = r - v; e += h > 0 ? h * h * 16 : h * h * w; if (!k) continue; for (const o of O) { const u = (o[3] + r) * .94 - Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); if (u > 0) e += u * u * 5; } const u = r * .8 - PALM_IN(...p); if (u > 0) e += u * u * 5; if (k === 2 && t === .65) { const s = .06, b = B[2], N = [d(p[0] + s, p[1], p[2]) - v, d(p[0], p[1] + s, p[2]) - v, d(p[0], p[1], p[2] + s) - v], n = Math.hypot(...N) || 1; e += (1 - (N[0] * b[0] + N[1] * b[4] + N[2] * b[8]) / n) * .22; } }
    if (tip) { const p = on34(B[2], 0, 0, -D.len[2]); e += ((p[0] - tip[0]) ** 2 + (p[1] - tip[1]) ** 2 + (p[2] - tip[2]) ** 2) * .06; } if (aim) e += (1 + ax * B[2][2] + ay * B[2][6] + az * B[2][10]) * .3 + (1 + ax * B[1][2] + ay * B[1][6] + az * B[1][10]) * .12; return e;
  }; let best = null; for (const s of from) { const r = settle(s, cost); if (!best || r[1] < best[1]) best = r; } pose.splice(16, 5, ...best[0]); return pose;
}
function clasp(g) {
  const d = barD(g), pose = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0, ...(g.thumb || [66, 2, 168, 0, 0])], touch = (i, j) => { const D = DIGIT[i], B = digitOf(pose, i); for (let n = j; n < 3; n++) for (const t of n ? [0, .25, .5, .75, 1] : i < 4 ? [.3, .55, .8, 1] : [.2, .4, .6, .8, 1]) { const q = on34(B[n], 0, 0, -D.len[n] * t), r = lerp(D.r[n], D.r[n + 1], t); if (d(...q) < r + .02 || (n && i < 4 && n === j && PALM_IN(...q) < r - .12)) return true; } return false; };
  // 大拇指：先把末节摆好（不写 tip 就是最后再弯），掌骨碰到了就往外让
  pose[20] = g.tip ?? 0; for (let n = 0; n < 40 && touch(4, 0); n++) pose[pose[16] > 88 ? 17 : 16] += 2;
  for (let i = 0; i < 5; i++) for (let j = i < 4 ? 0 : 1; j < 3; j++) { if (i === 4 && j === 2 && g.tip != null) continue; const k = i < 4 ? i * 4 + 1 + j : 18 + j, lo = i < 4 ? (j ? 0 : -8) : j < 2 ? -20 : -12, hi = i < 4 ? [90, 112, Math.min(74, 14 + pose[i * 4 + 2] * .7)][j] : [0, 80, 78][j]; let a = lo; for (; a < hi; a += 2) { pose[k] = a; if (touch(i, j)) break; } pose[k] = Math.max(lo, a - 1); }
  if (g.trigger) pose.splice(0, 4, ...g.trigger); if (g.pinky) { pose[13] += g.pinky[0]; pose[14] += g.pinky[1]; } if (g.under) { const G = seat(g), a = [0, .9, -.45]; thumbOn(d, pose, { aim: [0, 1, 2].map(i => G[i] * a[0] + G[4 + i] * a[1] + G[8 + i] * a[2]), from: [TH0, [20, 44, 80, 10, 10]] }); } return pose;
}
// 手放在握把上的位置：c 是握把的中心，turn 是手的前方相对枪或刀的前方转多少（0 像握枪，−60 左右像握刀）
// under 是从下面托着：手心朝上，手指从另一边包上来（写的是左手镜像以后的样子）。tilt 是托着的东西自己往后倒了多少度（斜着的弹匣）。x 是手掌离中心多远，不写就按粗细算
const UNDER = [0, 0, 1, 0, -1, 0, 0, 0, 0, -1, 0, 0], seat = g => { const m = shift(unit34(), ...g.c); if (g.yaw && !g.under) rotY(m, g.yaw); if (g.tilt) rotX(m, g.tilt); const M = g.under ? rotX(aff([], m, UNDER), g.lean) : rotX(m, g.turn || 0); if (g.yaw && g.under) rotY(M, g.yaw); return shift(M, g.x ?? -barX(g), 0, -g.cz); };
// 每把枪的手大概放在哪：右手握枪把，手掌往后转一点，虎口顶着握把的背；左手从左下方托着护木（写的是镜像以后的样子）。手枪只用右手
// 手掌贴过去多少、每个关节弯多少在 grips.js 里，是 kit/grips.mjs 照枪的真实表面算出来的。aim、tip 是大拇指朝哪边、指尖想放在哪，press 是食指按在哪（枪的坐标）
const holdsOf = w => {
  const X = MODELS[w.id], P = X.pistol, f = P ? X.grip[0] : [-3.4, -1, -.8, -1.1, -2.2, -5.4, -4.6, -5], y = P ? -3.12 : -3.25, edge = (a, b) => lerp(f[a], f[b], (y - f[a + 1]) / (f[b + 1] - f[a + 1]));
  return { r: { c: [0, y, -(edge(2, 4) + edge(0, 6)) / 2], yaw: X.back ? 18 : -14, cz: X.back ? -.4 : -.8, press: P ? [-.02, -1.5, -1.3] : [-.02, -1.78, -.62], aim: P ? [.1, .12, -1] : [.12, -.12, -1], tip: P ? [-1.02, -1.45, 1.2] : [-1.05, -1.85, 1.6], fan: [4, 0, 1, 3], ...(BOLTS[w.id] && { aim: [-.05, .05, -1], tip: [1.05, -.95, 1.9], from: [[-20, 30, 40, 10, 10], [0, 40, 60, 10, 10]] }) }, l: X.left && { c: [0, X.left.lo, -X.left.z], under: true, lean: 26, yaw: -30, cz: -.5, aim: [-.1, .3, -1], fan: [-2, 0, 2, 4] } };
};
const HOLDS = {}, REFIT = new WeakMap(), gripBy = (w, T) => { const H = holdsOf(w), mk = (g, q) => { g.x = q[0]; return { g, G: seat(g), pose: q.slice(1) }; }; return { r: mk(H.r, T[0]), ...(H.l && { l: mk(H.l, T[1]) }) }; };
// 自己导入的皮肤外形不一样：大拇指照它的表面重新搭一下，别的不动。原来就贴得好的不用算
function refit(w) {
  const h = gripBy(w, GRIPS[w.id]), G = buildGun(w, OPTICS[0]); for (const k of ['r', 'l']) { const q = h[k]; if (!q) continue; const f = meshField(trisOf(G, k === 'l'), q.g.c, 6, .16), d = (x, y, z) => f(...on34(q.G, x, y, z)), D = DIGIT[4], v = THP.slice(3).map(([n, t]) => d(...on34(digitOf(q.pose, 4)[n], 0, 0, -D.len[n] * t)) - lerp(D.r[n], D.r[n + 1], t)); if (Math.min(...v) > -.12 && Math.min(v[3], v[4]) < .12) continue; const I = inv34(q.G), a = q.g.aim; thumbOn(d, q.pose, { aim: [0, 1, 2].map(i => I[i * 4] * a[0] + I[i * 4 + 1] * a[1] + I[i * 4 + 2] * a[2]), from: [q.pose.slice(16)] }); }
  return h;
}
// plain：不管皮肤，只要枪原来的握法（检查皮肤的时候用，拇指会自己让，不用皮肤让它）
function gripsOf(w, plain = false) { const s = !plain && WORN[w.id]; if (!s) return HOLDS[w.id] ||= gripBy(w, GRIPS[w.id]); if (GRIPS[s.id]) return HOLDS[s.id] ||= gripBy(w, GRIPS[s.id]); let h = REFIT.get(s.parts); if (!h) REFIT.set(s.parts, h = refit(w)); return h; }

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
