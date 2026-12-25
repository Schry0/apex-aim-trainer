// ───────────────────────── 认路：人机怎么在地图上从一个地方走到另一个地方 ─────────────────────────
// 场地分成半米一格，记下每格地面多高、站不站得下人。台阶一级一级能上，高处能往下跳，墙和箱子绕着走
const NAV = { cell: 19.685, r: 17, up: 21, off: [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] };
class Nav {
  constructor(boxes, [x0, z0, x1, z1]) {
    const C = NAV.cell, nx = this.nx = Math.max(1, Math.round((x1 - x0) / C)), nz = this.nz = Math.max(1, Math.round((z1 - z0) / C)), n = nx * nz; this.x0 = x0; this.z0 = z0; this.boxes = boxes; const H = this.H = new Float32Array(n), ok = this.ok = new Uint8Array(n).fill(1);
    // 只看盖得到的那几格，箱子再多也很快
    const over = (b, r, f) => { const i0 = Math.max(0, Math.ceil((b[0] - r - x0) / C - .5)), i1 = Math.min(nx - 1, Math.floor((b[3] + r - x0) / C - .5)), j0 = Math.max(0, Math.ceil((b[2] - r - z0) / C - .5)), j1 = Math.min(nz - 1, Math.floor((b[5] + r - z0) / C - .5)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * nx + i); };
    for (const b of boxes) over(b, 5, k => { if (b[4] > H[k]) H[k] = b[4]; }); for (const b of boxes) over(b, NAV.r, k => { if (b[4] > H[k] + NAV.up) ok[k] = 0; });
    // 从地面一格一格走过去，走不上去的（箱子顶上、墙头）不算能站
    { const go = new Uint8Array(n), Q = []; for (let k = 0; k < n; k++) if (ok[k] && H[k] <= NAV.up) { go[k] = 1; Q.push(k); } for (let q = 0; q < Q.length; q++) { const k = Q[q], i = k % nx; for (const m of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (m >= 0 && m < n && !go[m] && ok[m] && H[m] <= H[k] + NAV.up) { go[m] = 1; Q.push(m); } } ok.set(go); }
    // 紧挨着墙的格子走起来贵一点，路线就不会贴着墙角蹭
    this.w = new Float32Array(n); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i && !ok[k - 1] || i < nx - 1 && !ok[k + 1] || j && !ok[k - nx] || j < nz - 1 && !ok[k + nx]) this.w[k] = .45; }
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint32Array(n); this.ver = 0; this.Q = [];
  }
  xz(k) { const i = k % this.nx; return [this.x0 + (i + .5) * NAV.cell, this.z0 + ((k - i) / this.nx + .5) * NAV.cell]; }
  // 离这里最近、站得下人、高度也差不多的那一格；附近都没有就是 -1
  cell(x, z, y = 0) {
    const { nx, nz, ok, H } = this, C = NAV.cell, I = clamp(Math.floor((x - this.x0) / C), 0, nx - 1), J = clamp(Math.floor((z - this.z0) / C), 0, nz - 1); let best = -1, m = 1e9; for (let r = 0; r < 9; r++) { if (best >= 0 && r * C > m + C) break; for (let j = Math.max(0, J - r); j <= Math.min(nz - 1, J + r); j++) for (let i = Math.max(0, I - r); i <= Math.min(nx - 1, I + r); i++) { if (Math.max(Math.abs(i - I), Math.abs(j - J)) !== r) continue; const k = j * nx + i; if (!ok[k]) continue; const d = Math.hypot(i - I, j - J) * C + Math.abs(H[k] - y) * 1.5; if (d < m) { m = d; best = k; } } } return best;
  }
  // 站在 (x, z) 的地面有多高；出了场地、或者身子会碰到箱子，就是 -1
  floor(x, z) { const C = NAV.cell, i = Math.floor((x - this.x0) / C), j = Math.floor((z - this.z0) / C); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1; const k = j * this.nx + i, h = this.H[k]; if (h > NAV.up && !this.ok[k]) return -1; for (const b of this.boxes) if (b[4] > h + NAV.up && x > b[0] - NAV.r && x < b[3] + NAV.r && z > b[2] - NAV.r && z < b[5] + NAV.r) return -1; return h; }
  // 从 (ax, az) 直着走得到 (bx, bz) 吗：一路上台阶都跨得上，身子也碰不到箱子
  clear(ax, az, bx, bz) {
    const C = NAV.cell, n = Math.ceil(Math.hypot(bx - ax, bz - az) / (C * .45)); let h = null, top = 0; for (let q = 0; q <= n; q++) { const u = n ? q / n : 0, i = Math.floor((ax + (bx - ax) * u - this.x0) / C), j = Math.floor((az + (bz - az) * u - this.z0) / C); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false; const v = this.H[j * this.nx + i]; if (h != null && v > h + NAV.up) return false; h = v; if (!q || q === n) top = Math.max(top, v); }
    const r = NAV.r - 1.5; for (const b of this.boxes) { if (b[4] <= top + NAV.up) continue; let lo = 0, hi = 1, off = false; for (const [a, d, m, w] of [[ax, bx - ax, b[0] - r, b[3] + r], [az, bz - az, b[2] - r, b[5] + r]]) { if (Math.abs(d) < 1e-6) { if (a <= m || a >= w) off = true; continue; } const p = (m - a) / d, q = (w - a) / d; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } if (!off && lo < hi) return false; } return true;
  }
  // 一路上要拐的弯 [[x, z], …]，最后一个是终点。走不到就是 null
  path(ax, az, ay, bx, bz, by) {
    if (this.clear(ax, az, bx, bz)) return [[bx, bz]]; const { nx, nz, ok, H, g, from, seen, w } = this, a = this.cell(ax, az, ay), b = this.cell(bx, bz, by); if (a < 0 || b < 0) return null; const v = ++this.ver, bi = b % nx, bj = (b - bi) / nx, Q = this.Q; Q.length = 0;
    const far = k => { const i = k % nx, dx = Math.abs(i - bi), dz = Math.abs((k - i) / nx - bj); return Math.max(dx, dz) + .42 * Math.min(dx, dz); }, push = (k, f) => { let i = Q.push([f, k]) - 1; while (i > 0) { const p = i - 1 >> 1; if (Q[p][0] <= Q[i][0]) break; const t = Q[p]; Q[p] = Q[i]; Q[i] = t; i = p; } }, pop = () => { const r = Q[0], l = Q.pop(); if (Q.length) { Q[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[i][0] <= Q[c][0]) break; const t = Q[c]; Q[c] = Q[i]; Q[i] = t; i = c; } } return r; };
    g[a] = 0; from[a] = -1; seen[a] = v; push(a, far(a)); let hit = false;
    while (Q.length) {
      const [f, k] = pop(); if (k === b) { hit = true; break; } const i = k % nx, j = (k - i) / nx; if (f > g[k] + far(k) + 1e-3) continue;
      for (const [di, dj, c] of NAV.off) { const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const m = J * nx + I; if (!ok[m] || H[m] > H[k] + NAV.up) continue; if (di && dj && (!ok[j * nx + I] || !ok[J * nx + i] || H[j * nx + I] > H[k] + NAV.up || H[J * nx + i] > H[k] + NAV.up)) continue; const q = g[k] + c * (1 + w[m]); if (seen[m] !== v || q < g[m] - 1e-4) { seen[m] = v; g[m] = q; from[m] = k; push(m, q + far(m)); } }
    }
    if (!hit) return null; const L = []; for (let k = b; k >= 0; k = from[k]) L.push(k); L.reverse(); const P = []; let [x, z] = [ax, az], i = 0;
    // 能直走的几格并成一段
    while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 60); while (j > i + 1 && !this.clear(x, z, ...this.xz(L[j]))) j--; [x, z] = this.xz(L[j]); P.push([x, z]); i = j; } if (this.clear(x, z, bx, bz)) { if (P.length) P.pop(); P.push([bx, bz]); } return P.length ? P : [[bx, bz]];
  }
}
// 身子蹭在箱子角上，往前差半寸过不去：往旁边让一步。w 是本来要去的地方；没有东西挡着就返回 null
function aside(G, t, w) {
  const ex = w[0] - t.x, ez = w[1] - t.z, X = Math.abs(ez) >= Math.abs(ex); for (const b of G.boxes) { if (b[4] <= t.y + NAV.up || t.x < b[0] - 18 || t.x > b[3] + 18 || t.z < b[2] - 18 || t.z > b[5] + 18) continue; return X ? [t.x + (t.x * 2 < b[0] + b[3] ? -14 : 14), t.z + Math.sign(ez) * 2] : [t.x + Math.sign(ex) * 2, t.z + (t.z * 2 < b[2] + b[5] ? -14 : 14)]; } return null;
}
// 往 (x, z) 走：返回眼下该朝哪走。隔一会儿、目标挪远了、或者卡住了就重新找路。走不到返回 null
function steer(G, t, x, z, y, dt) {
  const q = t.trip ||= { T: 0, P: null, x: 1e9, z: 1e9, px: 0, pz: 0, still: 0, slip: 0 }; q.T -= dt; q.slip -= dt; q.still = Math.hypot(t.x - q.px, t.z - q.pz) < 25 * dt ? q.still + dt : 0; q.px = t.x; q.pz = t.z;
  if (q.still > .2 && q.slip <= 0 && q.P) { q.slip = .16; q.still = 0; q.w = aside(G, t, q.P[0]); } if (q.slip > 0 && q.w) return q.w;
  if (q.T <= 0 || q.still > .35 || Math.hypot(q.x - x, q.z - z) > 45) { q.P = G.nav.path(t.x, t.z, t.y, x, z, y); q.x = x; q.z = z; q.T = .6 + G.rng() * .3; q.still = 0; } if (!q.P) return null; while (q.P.length > 1 && Math.hypot(q.P[0][0] - t.x, q.P[0][1] - t.z) < 13) q.P.shift(); return q.P[0];
}
// 看不看得见你：从头到头连一条线，每 0.06 秒看一次
function spots(G, t, dt) { const p = G.pl, k = t.eyeOn ||= { T: 0, see: false }; k.T -= dt; if (k.T <= 0) { k.T = .06; const y = t.y + (64 - 18 * t.crouch) * t.size * t.b.h; k.see = !G.cover.some(b => segBox(t.x, y, t.z, p.x - t.x, p.y + p.eye - y, p.z - t.z, b) <= 1); } return k.see; }
// 看不见你就按路线找过来，看见了再对枪。段位越高找得越快。返回 null 就是照常对枪
function hunt(G, t, dt, K, d) {
  const h = t.lost ||= { T: 0 }; if (spots(G, t, dt)) { h.T = 0; return null; } h.T += dt; if (h.T < K.react + .2 || !t.ground || t.slide > 0) return null; const p = G.pl, w = steer(G, t, p.x, p.z, p.y, dt); if (!w) return null; const ex = w[0] - t.x, ez = w[1] - t.z, e = Math.hypot(ex, ez) || 1, v = MOVE.walk * K.speed * (d > 520 ? 1.45 : 1.05); t.way = 'hunt'; t.wantC = 0; t.dirT = 0; t.fwd = 0; return [ex / e * v, ez / e * v];
}
