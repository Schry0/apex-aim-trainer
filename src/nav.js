// ───────────────────────── 认路：人机怎么在地图上从一个地方走到另一个地方 ─────────────────────────
// 场地分成半米一格，记下每格地面多高、站不站得下人。支持立体立交（上下多层同时可走）与斜坡，台阶一级一级能上，高处能往下跳，墙和箱子绕着走
const NAV = { cell: 19.685, r: 17, up: 21, head: 62, off: [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]] };
class Nav {
  constructor(boxes, [x0, z0, x1, z1], seeds = null) {
    const C = NAV.cell, nx = this.nx = Math.max(1, Math.round((x1 - x0) / C)), nz = this.nz = Math.max(1, Math.round((z1 - z0) / C)), n = this.n = nx * nz;
    this.x0 = x0; this.z0 = z0; this.boxes = boxes;
    const over = (b, r, f) => { const i0 = Math.max(0, Math.ceil((b[0] - r - x0) / C - .5)), i1 = Math.min(nx - 1, Math.floor((b[3] + r - x0) / C - .5)), j0 = Math.max(0, Math.ceil((b[2] - r - z0) / C - .5)), j1 = Math.min(nz - 1, Math.floor((b[5] + r - z0) / C - .5)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * nx + i, x0 + (i + .5) * C, z0 + (j + .5) * C); };
    // 先标出哪些格子上方有悬空箱子（立交桥、地道顶），这些格子才需要多层判断
    const air = new Uint8Array(n), byCell = new Map();
    for (const b of boxes) if (b[1] > 1) over(b, NAV.r, c => { air[c] = 1; });
    const H0 = new Float32Array(n), ok0 = new Uint8Array(n).fill(1), ceil0 = new Float32Array(n).fill(1e9);
    for (const b of boxes) {
      if (b[1] > 1) { over(b, NAV.r, c => { let L = byCell.get(c); if (!L) byCell.set(c, L = []); L.push(b); }); continue; }
      over(b, 5, (c, cx, cz) => { if (air[c]) return; const h = boxTop(b, cx, cz); if (h > H0[c]) H0[c] = h; });
      over(b, NAV.r, c => { if (!air[c]) return; let L = byCell.get(c); if (!L) byCell.set(c, L = []); L.push(b); });
    }
    for (const b of boxes) if (b[1] <= 1) over(b, NAV.r, (c, cx, cz) => {
      if (air[c]) return;
      const top = b[7] ? boxTop(b, clamp(cx, b[0], b[3]), clamp(cz, b[2], b[5])) : b[4];
      if (top > H0[c] + NAV.up) ok0[c] = 0;
    });
    // 有悬空层的格子：找出所有可站立的平面，并记下各自头顶净空
    const exH = [], exOk = [], exCeil = [], exAt = [], up = this.up = new Map();
    for (const [c, L] of byCell) {
      const i = c % nx, cx = x0 + (i + .5) * C, cz = z0 + ((c - i) / nx + .5) * C, ys = [0];
      for (const b of L) if (cx >= b[0] - 5 && cx <= b[3] + 5 && cz >= b[2] - 5 && cz <= b[5] + 5) ys.push(boxTop(b, cx, cz));
      ys.sort((a, b) => a - b); const valid = [];
      for (const y of ys) {
        if (valid.length && y - valid.at(-1)[0] < 6) continue;
        let blocked = false, cl = 1e9;
        for (const b of L) {
          const top = b[7] ? boxTop(b, clamp(cx, b[0], b[3]), clamp(cz, b[2], b[5])) : b[4];
          if (top > y + NAV.up && b[1] < y + NAV.head) { blocked = true; break; }
          if (b[1] >= y + NAV.head && b[1] < cl && cx >= b[0] - 10 && cx <= b[3] + 10 && cz >= b[2] - 10 && cz <= b[5] + 10) cl = b[1];
        }
        if (!blocked) valid.push([y, cl]);
      }
      if (!valid.length) { ok0[c] = 0; continue; }
      H0[c] = valid[0][0]; ok0[c] = 1; ceil0[c] = valid[0][1];
      if (valid.length > 1) {
        const ids = [];
        for (let k = 1; k < valid.length; k++) { ids.push(n + exH.length); exH.push(valid[k][0]); exOk.push(1); exCeil.push(valid[k][1]); exAt.push(c); }
        up.set(c, ids);
      }
    }
    const total = n + exH.length;
    const H = this.H = new Float32Array(total); H.set(H0); H.set(exH, n);
    const ok = this.ok = new Uint8Array(total); ok.set(ok0); ok.set(exOk, n);
    const ceil = this.ceil = new Float32Array(total); ceil.set(ceil0); ceil.set(exCeil, n);
    this.at = new Int32Array(exAt);
    // 能不能从节点 k 走到相邻格子 c 的节点 m：步差合法且不会穿楼板
    const stepOk = (k, m) => ok[m] && H[m] <= H[k] + NAV.up && !(H[k] - H[m] > NAV.up && H[k] >= ceil[m] - 10) && !(H[m] - H[k] > 0 && H[m] >= ceil[k] - 10);
    // 从地面和出生点一格一格走过去，走不上去的（箱子顶上、墙头、地道顶）不算能站
    const go = new Uint8Array(total), Q = [];
    for (let k = 0; k < total; k++) if (ok[k] && H[k] <= NAV.up) { go[k] = 1; Q.push(k); }
    for (const s of seeds || []) {
      const k = this.cell(s[0], s[1], s[2] > 1e5 ? 0 : s[2], true);
      if (k >= 0 && ok[k] && !go[k]) { go[k] = 1; Q.push(k); }
    }
    for (let q = 0; q < Q.length; q++) {
      const k = Q[q], c = k < n ? k : this.at[k - n], i = c % nx;
      for (const nc of [i ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) {
        if (nc < 0 || nc >= n) continue;
        if (!go[nc] && stepOk(k, nc)) { go[nc] = 1; Q.push(nc); }
        const L = up.get(nc); if (L) for (const m of L) if (!go[m] && stepOk(k, m)) { go[m] = 1; Q.push(m); }
      }
    }
    ok.set(go);
    // 紧挨着墙的格子走起来贵一点，路线就不会贴着墙角蹭
    this.w = new Float32Array(total);
    for (let k = 0; k < total; k++) {
      if (!ok[k]) continue;
      const c = k < n ? k : this.at[k - n], i = c % nx, j = (c - i) / nx;
      const has = nc => (stepOk(k, nc) && Math.abs(H[nc] - H[k]) <= NAV.up) || (up.get(nc)?.some(m => stepOk(k, m) && Math.abs(H[m] - H[k]) <= NAV.up) ?? false);
      if ((i && !has(c - 1)) || (i < nx - 1 && !has(c + 1)) || (j && !has(c - nx)) || (j < nz - 1 && !has(c + nx))) this.w[k] = .45;
    }
    this.g = new Float32Array(total); this.from = new Int32Array(total); this.seen = new Uint32Array(total); this.ver = 0; this.Q = [];
  }
  cellOf(k) { return k < this.n ? k : this.at[k - this.n]; }
  xz(k) { const c = this.cellOf(k), i = c % this.nx; return [this.x0 + (i + .5) * NAV.cell, this.z0 + ((c - i) / this.nx + .5) * NAV.cell]; }
  stepOk(k, m) { const { ok, H, ceil } = this; return ok[m] && H[m] <= H[k] + NAV.up && !(H[k] - H[m] > NAV.up && H[k] >= ceil[m] - 10) && !(H[m] - H[k] > 0 && H[m] >= ceil[k] - 10); }
  // 离这里最近、站得下人、高度也差不多的那一格；附近都没有就是 -1
  cell(x, z, y = 0, any = false) {
    const { nx, nz, ok, H, up } = this, C = NAV.cell, I = clamp(Math.floor((x - this.x0) / C), 0, nx - 1), J = clamp(Math.floor((z - this.z0) / C), 0, nz - 1);
    let best = -1, m = 1e9;
    const tryK = (k, di, dj) => { if (!ok[k]) return; const d = Math.hypot(di, dj) * C + (any && y > 1e5 ? 0 : Math.abs(H[k] - y) * 1.5); if (d < m) { m = d; best = k; } };
    for (let r = 0; r < 9; r++) {
      if (best >= 0 && r * C > m + C) break;
      for (let j = Math.max(0, J - r); j <= Math.min(nz - 1, J + r); j++) for (let i = Math.max(0, I - r); i <= Math.min(nx - 1, I + r); i++) {
        if (Math.max(Math.abs(i - I), Math.abs(j - J)) !== r) continue;
        const c = j * nx + i; tryK(c, i - I, j - J); const L = up.get(c); if (L) for (const k of L) tryK(k, i - I, j - J);
      }
    }
    return best;
  }
  // 从 (x, z, y) 出发能走到的所有节点集合
  reach(x, z, y = 0) {
    const { nx, n, up } = this, go = new Uint8Array(this.ok.length), s = this.cell(x, z, y); if (s < 0) return go;
    go[s] = 1; const Q = [s];
    for (let q = 0; q < Q.length; q++) {
      const k = Q[q], c = this.cellOf(k), i = c % nx;
      for (const nc of [i ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) {
        if (nc < 0 || nc >= n) continue;
        if (!go[nc] && this.stepOk(k, nc)) { go[nc] = 1; Q.push(nc); }
        const L = up.get(nc); if (L) for (const m of L) if (!go[m] && this.stepOk(k, m)) { go[m] = 1; Q.push(m); }
      }
    }
    return go;
  }
  // 站在 (x, z) 靠近 y 的地面有多高；出了场地、或者身子会碰到箱子，就是 -1
  floor(x, z, y = null) {
    const C = NAV.cell, i = Math.floor((x - this.x0) / C), j = Math.floor((z - this.z0) / C);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    const c = j * this.nx + i, L = this.up.get(c), cand = L ? [c, ...L] : [c];
    let best = -1, bd = 1e9;
    for (const k of cand) {
      if (!this.ok[k] && this.H[k] > NAV.up) continue;
      const d = y == null ? 0 : Math.abs(this.H[k] - y);
      if (d < bd) { bd = d; best = k; }
    }
    if (best < 0) return -1;
    const h = this.H[best];
    for (const b of this.boxes) {
      const top = b[7] ? boxTop(b, clamp(x, b[0], b[3]), clamp(z, b[2], b[5])) : b[4];
      if (top > h + NAV.up && b[1] < h + NAV.head && x > b[0] - NAV.r && x < b[3] + NAV.r && z > b[2] - NAV.r && z < b[5] + NAV.r) return -1;
    }
    return h;
  }
  // 从 (ax, az) 直着走得到 (bx, bz) 吗：一路上台阶都跨得上，身子也碰不到箱子；给了 by 时终点高度也要对得上
  clear(ax, az, bx, bz, ay = null, by = null) {
    const C = NAV.cell, steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (C * .45)), ys = [];
    let cur = null;
    for (let q = 0; q <= steps; q++) {
      const u = steps ? q / steps : 0, i = Math.floor((ax + (bx - ax) * u - this.x0) / C), j = Math.floor((az + (bz - az) * u - this.z0) / C);
      if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false;
      const c = j * this.nx + i, L = this.up.get(c), cand = L ? [c, ...L] : [c];
      let pick = -1, bd = 1e9;
      for (const k of cand) {
        if (cur != null) {
          if (this.H[k] > this.H[cur] + NAV.up) continue;
          if (this.H[cur] - this.H[k] > NAV.up && this.H[cur] >= this.ceil[k] - 10) continue;
          if (this.H[k] - this.H[cur] > 0 && this.H[k] >= this.ceil[cur] - 10) continue;
        }
        const d = cur != null ? Math.abs(this.H[k] - this.H[cur]) : ay != null ? Math.abs(this.H[k] - ay) : 0;
        if (d < bd) { bd = d; pick = k; }
      }
      if (pick < 0) return false;
      cur = pick; ys.push(this.H[pick]);
    }
    if (by != null && Math.abs(this.H[cur] - by) > NAV.up) return false;
    const r = NAV.r - 1.5, yAt = u => ys[clamp(Math.round(u * steps), 0, steps)];
    for (const b of this.boxes) {
      let lo = 0, hi = 1, off = false;
      for (const [a, d, m, w] of [[ax, bx - ax, b[0] - r, b[3] + r], [az, bz - az, b[2] - r, b[5] + r]]) {
        if (Math.abs(d) < 1e-6) { if (a <= m || a >= w) off = true; continue; }
        const p = (m - a) / d, q = (w - a) / d; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
      }
      if (!off && lo < hi) {
        const ly = Math.max(yAt(lo), yAt(hi), yAt((lo + hi) / 2));
        if (b[1] >= ly + NAV.head) continue;
        const top = b[7] ? boxTop(b, clamp(ax + (bx - ax) * ((lo + hi) / 2), b[0], b[3]), clamp(az + (bz - az) * ((lo + hi) / 2), b[2], b[5])) : b[4];
        if (top <= ly + NAV.up) continue;
        return false;
      }
    }
    return true;
  }
  // 一路上要拐的弯 [[x, z], …]，最后一个是终点。走不到就是 null
  path(ax, az, ay, bx, bz, by) {
    if (this.clear(ax, az, bx, bz, ay, by)) return [[bx, bz]];
    const { nx, nz, H, g, from, seen, w, up } = this, a = this.cell(ax, az, ay), b = this.cell(bx, bz, by); if (a < 0 || b < 0) return null;
    const v = ++this.ver, bc = this.cellOf(b), bi = bc % nx, bj = (bc - bi) / nx, Q = this.Q; Q.length = 0;
    const far = k => { const c = this.cellOf(k), i = c % nx, dx = Math.abs(i - bi), dz = Math.abs((c - i) / nx - bj); return Math.max(dx, dz) + .42 * Math.min(dx, dz); };
    const push = (k, f) => { let i = Q.push([f, k]) - 1; while (i > 0) { const p = i - 1 >> 1; if (Q[p][0] <= Q[i][0]) break; const t = Q[p]; Q[p] = Q[i]; Q[i] = t; i = p; } };
    const pop = () => { const r = Q[0], l = Q.pop(); if (Q.length) { Q[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= Q.length) break; if (c + 1 < Q.length && Q[c + 1][0] < Q[c][0]) c++; if (Q[i][0] <= Q[c][0]) break; const t = Q[c]; Q[c] = Q[i]; Q[i] = t; i = c; } } return r; };
    const hasSide = (k, nc) => this.stepOk(k, nc) || (up.get(nc)?.some(m => this.stepOk(k, m)) ?? false);
    g[a] = 0; from[a] = -1; seen[a] = v; push(a, far(a)); let hit = false;
    while (Q.length) {
      const [f, k] = pop(); if (k === b) { hit = true; break; }
      const c = this.cellOf(k), i = c % nx, j = (c - i) / nx; if (f > g[k] + far(k) + 1e-3) continue;
      for (const [di, dj, cost] of NAV.off) {
        const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= nz) continue;
        if (di && dj && (!hasSide(k, j * nx + I) || !hasSide(k, J * nx + i))) continue;
        const nc = J * nx + I, L = up.get(nc), cand = L ? [nc, ...L] : [nc];
        for (const m of cand) {
          if (!this.stepOk(k, m)) continue;
          const q = g[k] + cost * (1 + w[m]);
          if (seen[m] !== v || q < g[m] - 1e-4) { seen[m] = v; g[m] = q; from[m] = k; push(m, q + far(m)); }
        }
      }
    }
    if (!hit) return null; const L = []; for (let k = b; k >= 0; k = from[k]) L.push(k); L.reverse(); const P = []; let [x, z] = [ax, az], hy = ay, i = 0;
    // 能直走的几格并成一段
    while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 60); while (j > i + 1 && !this.clear(x, z, ...this.xz(L[j]), hy, H[L[j]])) j--; [x, z] = this.xz(L[j]); hy = H[L[j]]; P.push([x, z]); i = j; }
    if (this.clear(x, z, bx, bz, hy, by)) { if (P.length) P.pop(); P.push([bx, bz]); } return P.length ? P : [[bx, bz]];
  }
}
// 身子蹭在箱子角上，往前差半寸过不去：往旁边让一步。w 是本来要去的地方；没有东西挡着就返回 null
function aside(G, t, w) {
  const ex = w[0] - t.x, ez = w[1] - t.z, X = Math.abs(ez) >= Math.abs(ex);
  for (const b of G.boxes) {
    const top = b[7] ? boxTop(b, clamp(t.x, b[0], b[3]), clamp(t.z, b[2], b[5])) : b[4];
    if (top <= t.y + NAV.up || b[1] >= t.y + NAV.head || t.x < b[0] - 18 || t.x > b[3] + 18 || t.z < b[2] - 18 || t.z > b[5] + 18) continue;
    return X ? [t.x + (t.x * 2 < b[0] + b[3] ? -14 : 14), t.z + Math.sign(ez) * 2] : [t.x + Math.sign(ex) * 2, t.z + (t.z * 2 < b[2] + b[5] ? -14 : 14)];
  }
  return null;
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
