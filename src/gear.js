// ───────────────────────── 治疗和投掷物：对战里带在身上的东西 ─────────────────────────
// 用多久、回多少、炸多大按 Apex 的数值（来源写在 README），造型、名字和界面是 Aimpex 自己的。
// 谁还剩几个、有没有用完、炸到谁，都由主机的裁判（room.js 的 Ref）说了算；自己这边先动手，裁判回话以后再对一遍
// t 是要按多少秒，sh、hp 是回多少，max 是一条命带几个
const HEALS = [
  { id: 'cell', n: '小电池', d: '护盾加 25', sh: 25, hp: 0, t: 2.5, max: 4, c: '#6fd0ff' }, { id: 'batt', n: '大电池', d: '护盾补满', sh: 200, hp: 0, t: 5, max: 2, c: '#3f9dff' },
  { id: 'syr', n: '注射器', d: '血量加 25', sh: 0, hp: 25, t: 4, max: 4, c: '#ff9a8c' }, { id: 'med', n: '医疗箱', d: '血量补满', sh: 0, hp: 100, t: 8, max: 1, c: '#ff5f57' }, { id: 'full', n: '全补箱', d: '血量和护盾都补满', sh: 200, hp: 100, t: 10, max: 1, c: '#ffc65a' },
];
// v 是扔出去多快（游戏单位每秒），up 是比准星抬高几度，g 是重力的倍数，fuse 是多少秒以后炸；hit 是直接砸中，dmg 是爆炸最多多少，r 是 [全部伤害, 伤害到头] 多少米以内
const NADES = [
  { id: 'frag', n: '手雷', d: '会弹会滚，扔出去 4 秒后爆炸', v: 1300, up: 9, g: 1, fuse: 4, pop: true, hit: 10, dmg: 100, r: [2.4, 8], c: '#a8b86a' },
  { id: 'fire', n: '铝热剂', d: '落地烧成一道 6 米宽的火墙，烧 8 秒', v: 1300, up: 9, g: 1, fuse: 0, hit: 0, dmg: 0, r: [0, 0], c: '#ff8a3c' },
  { id: 'arc', n: '电弧镖', d: '粘在墙上或人身上，2.8 秒后炸开，被炸到会变慢', v: 2200, up: 2, g: 1.6, fuse: 2.8, hit: 10, stick: 10, dmg: 75, r: [1.8, 8.75], c: '#58d8ff' },
  { id: 'smoke', n: '烟雾弹', d: '1.5 秒后冒出一大团烟，挡住视线 12 秒', v: 1300, up: 9, g: 1, fuse: 1.5, pop: true, hit: 0, dmg: 0, r: [0, 0], c: '#c3ced8' },
  { id: 'flash', n: '闪光弹', d: '1.6 秒后炸开，看着它的人眼前一片白，自己和队友也会', v: 1500, up: 9, g: 1, fuse: 1.6, pop: true, hit: 0, dmg: 0, r: [0, 0], c: '#fff0a6' },
], NID = Object.fromEntries(NADES.map((n, i) => [n.id, i]));
// slow 是用药时走多快；tol 是裁判允许早多少秒说“用完了”；draw、toss 是拿出投掷物、扔出去各要多久，let 是松手以后多久脱手；wheel 是按住多久出轮盘；back 是“不限量”时投掷物多久补一个
const GEAR = { slow: .6, tol: .35, draw: .28, toss: .42, let: .1, wheel: .22, back: 12, reach: 3.5 * M };
const PACKS = [{ v: 0, n: '不带' }, { v: 1, n: '标准' }, { v: 2, n: '不限量' }];
const FIRE = { n: 9, len: 6 * M, r: 34, h: 62, life: 8, warm: .35, each: .5, dmg: 4, burn: 25, burnT: 2.8, ticks: 7 }, SHOCK = { max: 5, slow: .5 };
// 烟：一格一格从落点往外漫，一共 n 格，每格上下两团，每团半径 r；窄的地方会漫得更远。隔着 thick 这么厚就看不见了
const SMOKE = { r: 1.55 * M, gap: 1.75 * M, n: 21, lo: 1.05 * M, hi: 2.65 * M, grow: .9, life: 12, fade: 1.7, thick: 1.4 * M };
// 闪光：正对着、near 米以内最久，T 秒；背对着、far 米以外几乎没有；队友扔的只有一半
const FLASH = { T: 3.4, near: 12, far: 55, mate: .5 };
const smokeK = t => smooth(0, SMOKE.grow, t) * (1 - smooth(SMOKE.life - SMOKE.fade, SMOKE.life, t));
// 一条命开始时带什么
const packOf = v => ({ bag: HEALS.map(h => (v ? h.max : 0)), nade: NADES.map(() => (v ? 1 : 0)) });
// 现在用得上吗：血和护盾至少有一样能补
const useful = (h, hp, sh, top) => (h.hp > 0 && hp < 100) || (h.sh > 0 && sh < top);
const cured = (h, hp, sh, top) => [Math.min(100, hp + h.hp), Math.max(sh, Math.min(top, sh + h.sh))];

// 一条线段最先碰到箱子的哪里：返回 [比例, 法线 x, y, z]，没碰到是 null。箱子往外放大 r，球形的东西就不会嵌进墙里
function hitBox(ox, oy, oz, dx, dy, dz, b, r = 0) {
  let lo = 0, hi = 1, ax = -1, sg = 0; const R = b[7];
  for (let k = 0; k < 3; k++) {
    const o = k === 0 ? ox : k === 1 ? oy : oz, d = k === 0 ? dx : k === 1 ? dy : dz, a = b[k] - r, c = b[k + 3] + r;
    if (Math.abs(d) < 1e-9) { if (o <= a || o >= c) return null; continue; }
    let t0 = (a - o) / d, t1 = (c - o) / d, s = -1; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; s = 1; }
    if (t0 > lo) { lo = t0; ax = k; sg = s; } if (t1 < hi) hi = t1; if (lo >= hi) return null;
  }
  if (R) {          // 斜坡：上面那一面是斜的
    const x = R.d[1] === 'x', u0 = x ? ox : oz, du = x ? dx : dz, s0 = x ? b[0] : b[2], s1 = x ? b[3] : b[5], pos = R.d[0] === '+', k = (b[4] - R.h0) / Math.max(1e-6, s1 - s0), n = Math.sqrt(1 + k * k), f0 = oy - r * n - (R.h0 + k * (pos ? u0 - s0 : s1 - u0)), df = dy - (pos ? k * du : -k * du), face = () => { const v = (pos ? -k : k) / n; return x ? [v, 1 / n, 0] : [0, 1 / n, v]; };
    if (Math.abs(df) < 1e-9) { if (f0 > 0) return null; } else { const tp = -f0 / df; if (df > 0) hi = Math.min(hi, tp); else if (tp > lo) { if (tp > hi) return null; return [tp, ...face()]; } if (lo >= hi) return null; }
  }
  if (ax < 0) return null; return [lo, ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0];
}

// 投掷物飞的那一片地方。主机上有一份算伤害，每个人自己也有一份画给自己看；同样的出手，两边走的路线一样
class Yard {
  constructor(boxes, cover = boxes) { this.boxes = boxes; this.cover = cover; this.L = []; this.F = []; this.S = []; this.acc = 0; this.onHit = null; this.onLand = null; this.onBounce = null; }
  // 一条线最先碰到什么：[比例, 法线]。y = 0 是地面
  ray(ox, oy, oz, dx, dy, dz, r = 0) { let best = null, u = 1; if (dy < 0 && oy - r + dy < 0) { const t = Math.max(0, (oy - r) / -dy); if (t <= 1) { u = t; best = [t, 0, 1, 0]; } } for (const b of this.boxes) { const h = hitBox(ox, oy, oz, dx, dy, dz, b, r); if (h && h[0] < u) { u = h[0]; best = h; } } return best; }
  // 中间有没有墙
  clear(ax, ay, az, bx, by, bz) { for (const b of this.boxes) if (segBox(ax, ay, az, bx - ax, by - ay, bz - az, b) < .999) return false; return true; }
  floor(x, z, y) { let f = 0; for (const b of this.cover) { if (x <= b[0] || x >= b[3] || z <= b[2] || z >= b[5]) continue; const t = boxTop(b, x, z); if (t <= y + 1 && t > f) f = t; } return f; }
  // 出手：i 是哪一种，p、v 是从哪、多快。返回这一颗
  toss(i, p, v, o = {}) { const q = { i, N: NADES[i], x: p[0], y: p[1], z: p[2], vx: v[0], vy: v[1], vz: v[2], t: 0, stuck: null, done: false, n: [0, 1, 0], roll: 0, lit: false, dir: Math.atan2(v[0], -v[2]) / DEG, ...o }; this.L.push(q); return q; }
  step(dt) {
    this.acc = Math.min(.25, this.acc + dt); const h = 1 / 120; while (this.acc >= h) { this.acc -= h; for (const q of this.L) if (!q.done) this.one(q, h); } for (let i = this.L.length - 1; i >= 0; i--) if (this.L[i].gone) this.L.splice(i, 1);
    for (let i = this.F.length - 1; i >= 0; i--) { const f = this.F[i]; f.t += dt; if (f.t > FIRE.life) this.F.splice(i, 1); }
    for (let i = this.S.length - 1; i >= 0; i--) if ((this.S[i].t += dt) > SMOKE.life) this.S.splice(i, 1);
  }
  // 走一小步：先受重力，再一段一段地走，碰到东西就弹
  one(q, h) {
    q.t += h; const N = q.N; if (q.stuck) { q.lit = true; q.st += h; if (q.stuck.at) { const [x, y, z] = q.stuck.at(); q.x = x; q.y = y; q.z = z; } if (q.st >= N.fuse) this.end(q); return; } if (N.pop && q.t >= N.fuse) return this.end(q); if (q.t > 12) { q.done = q.gone = true; return; }
    q.vy -= MOVE.g * N.g * h; q.roll += Math.sqrt(q.vx * q.vx + q.vz * q.vz) * h; let left = h;
    for (let k = 0; k < 4 && left > 1e-6; k++) {
      const dx = q.vx * left, dy = q.vy * left, dz = q.vz * left, w = this.ray(q.x, q.y, q.z, dx, dy, dz, 2.5), u = w ? w[0] : 1, m = this.onHit?.(q, dx * u, dy * u, dz * u);
      if (m) { if (m.stuck) { q.stuck = m.stuck; q.st = 0; q.n = [0, 1, 0]; return; } q.x += dx * m.u * .98; q.y += dy * m.u * .98; q.z += dz * m.u * .98; q.vx *= -.25; q.vz *= -.25; q.vy *= .4; this.onKnock?.(q); return; }
      q.x += dx * u; q.y += dy * u; q.z += dz * u; if (!w) return; const [, nx, ny, nz] = w; q.x += nx * .02; q.y += ny * .02; q.z += nz * .02; left *= 1 - u; const into = q.vx * nx + q.vy * ny + q.vz * nz;
      if (N.id === 'arc') { q.stuck = { wall: true }; q.st = 0; q.n = [nx, ny, nz]; q.vx = q.vy = q.vz = 0; this.onBounce?.(q, 1, true); return; }
      if (N.id === 'fire' && ny > .75) { q.n = [nx, ny, nz]; return this.end(q); }
      // 弹起来：垂直的那一份留三成，顺着面的那一份留六到八成；快停下的时候贴着地滚
      const s = Math.abs(into) / (Math.sqrt(q.vx * q.vx + q.vy * q.vy + q.vz * q.vz) || 1), soft = ny > .7 && into > -70, e = soft ? 1 : 1.3, f = soft ? 1 - 1.5 * h : lerp(.82, .62, s); q.vx = (q.vx - e * into * nx - 0) ; q.vy = q.vy - e * into * ny; q.vz = q.vz - e * into * nz;
      const n2 = q.vx * nx + q.vy * ny + q.vz * nz; q.vx = nx * n2 + (q.vx - nx * n2) * f; q.vy = ny * n2 + (q.vy - ny * n2) * f; q.vz = nz * n2 + (q.vz - nz * n2) * f;
      if (soft) { const v = Math.sqrt(q.vx * q.vx + q.vz * q.vz), k = v > 1 ? Math.max(0, v - 190 * h) / v : 0; if (ny > .985 || v < 30) { q.vx *= k; q.vz *= k; } } else this.onBounce?.(q, Math.min(1, -into / 500), false);
    }
  }
  end(q) { q.done = true; this.onLand?.(q); }
  // 火墙往两边铺：和扔的方向垂直，一段一段地走，碰到墙停，台阶和小坡跟着上下，太高的地方掉下去就停
  spread(x, y, z, dir) {
    const c = Math.cos(dir * DEG), s = Math.sin(dir * DEG), gap = FIRE.len / (FIRE.n - 1), S = [[x, this.floor(x, z, y + 12), z]]; for (const k of [-1, 1]) { let [px, py, pz] = S[0]; for (let i = 1; i <= (FIRE.n - 1) / 2; i++) { const nx = px + c * gap * k, nz = pz + s * gap * k; if (!this.clear(px, py + 24, pz, nx, py + 24, nz)) break; const f = this.floor(nx, nz, py + 24); if (py - f > 90) break; S.push([nx, f, nz]); px = nx; py = f; pz = nz; } } return S;
  }
  // 炸到这个人多少：离得最近的那一处算距离，脚、腰、头有一处看得见才算。m 是 { x, y, z, h }，h 是有多高
  blast(N, x, y, z, m) {
    const P = [8, m.h * .5, m.h * .88].map(h => m.y + h); let d = 1e9, see = false; for (const h of P) { d = Math.min(d, Math.sqrt((m.x - x) ** 2 + (h - y) ** 2 + (m.z - z) ** 2) - 14); see ||= this.clear(x, y + 4, z, m.x, h, m.z); } d = Math.max(0, d) / M; if (!see || d >= N.r[1]) return [0, 1]; const k = clamp((d - N.r[0]) / (N.r[1] - N.r[0]), 0, 1); return [Math.max(1, Math.round(N.dmg * (1 - .9 * k))), k];
  }
  // 一团烟漫成什么样：碰到墙就绕过去，太高的台阶不上，掉下去不超过两米。只看地图和落点，每个人算出来都一样
  cloud(x, y, z) {
    const g = SMOKE.gap, P = [], seen = new Set(['0,0']), Q = [[0, 0, 0, x, this.floor(x, z, y + 30), z]]; for (let n = 0; Q.length && n < SMOKE.n; n++) {
      let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const [d, i, j, px, py, pz] = Q.splice(b, 1)[0], h = (i * 73 + j * 151 + 977) % 97 / 97, s = 1 - .16 * Math.min(1, d / (3 * g)); let q = [px + (h - .5) * 22, pz + ((h * 7.3) % 1 - .5) * 22]; if (!this.clear(px, py + SMOKE.lo, pz, q[0], py + SMOKE.lo, q[1])) q = [px, pz]; P.push([q[0], py + SMOKE.lo, q[1], SMOKE.r * s]); if (this.clear(px, py + 45, pz, px, py + SMOKE.hi, pz)) P.push([px + ((h * 3.7) % 1 - .5) * 30, py + SMOKE.hi * (1.02 - .18 * Math.min(1, d / (3 * g))), pz + (h - .5) * 30, SMOKE.r * s * .92]);
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) + ',' + (j + c); if (seen.has(k)) continue; const nx = px + a * g, nz = pz + c * g; if (!this.clear(px, py + 45, pz, nx, py + 45, nz)) continue; seen.add(k); const f = this.floor(nx, nz, py + 45); if (py - f > 2 * M) continue; Q.push([Math.hypot(nx - x, nz - z) + (d ? .08 * d : 0), i + a, j + c, nx, f, nz]); }
    } return { t: 0, P, x, y: P[0][1], z, R: Math.max(...P.map(p => Math.hypot(p[0] - x, p[2] - z))) + SMOKE.r, seed: (Math.abs(x * 3.1 + z * 1.7) % 100) };
  }
  // 从这里看到那里，中间隔着多厚的烟
  thick(ax, ay, az, bx, by, bz) {
    if (!this.S.length) return 0; const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; let all = 0; for (const c of this.S) {
      const k = smokeK(c.t); if (k <= .02) continue; const u = clamp(((c.x - ax) * dx + (c.y - ay) * dy + (c.z - az) * dz) / (L * L), 0, 1); if ((ax + dx * u - c.x) ** 2 + (az + dz * u - c.z) ** 2 > c.R * c.R) continue; const I = [];
      for (const [x, y, z, r0] of c.P) { const r = r0 * k, t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / L, h = (x - ax) ** 2 + (y - ay) ** 2 + (z - az) ** 2 - t * t; if (h >= r * r) continue; const w = Math.sqrt(r * r - h), a = Math.max(0, t - w), b = Math.min(L, t + w); if (b > a) I.push([a, b]); }
      I.sort((p, q) => p[0] - q[0]); let e = 0; for (const [a, b] of I) if (b > e) { all += b - Math.max(a, e); e = b; }
    } return all;
  }
  // 站在烟里有多深：0 在外面，1 在里面
  inside(x, y, z) { let k = 0; for (const c of this.S) { const s = smokeK(c.t); if (s > 0) for (const p of c.P) k = Math.max(k, s * smooth(1.05, .5, Math.hypot(p[0] - x, p[1] - y, p[2] - z) / p[3])); } return k; }
  // 站在火里没有
  burning(f, m) { return f.t > FIRE.warm && f.S.some(([x, y, z]) => (m.x - x) ** 2 + (m.z - z) ** 2 < (FIRE.r + 12) ** 2 && m.y < y + FIRE.h && m.y + m.h > y - 8); }
}
// 按这个准星方向扔出去：从哪里、多快。离墙太近就从眼睛那里出手
function tossFrom(p, yaw, pitch, N, yard) {
  const d = dirOf(yaw, clamp(pitch + N.up, -89, 89), []), e = [p.x, p.y + p.eye - 3, p.z], s = [e[0] + d[0] * 18 + Math.cos(yaw * DEG) * 5, e[1] + d[1] * 18, e[2] + d[2] * 18 + Math.sin(yaw * DEG) * 5], w = yard && !yard.clear(...e, ...s); return [w ? e : s, d.map(v => v * N.v)];
}
// 出手以前画的那条弧线：最多看 T 秒，碰到第一下弹起来的地方再走一小段
function tossPath(yard, i, p, v, T = 1.6) { const Y = new Yard(yard.boxes, yard.cover), out = [[...p]]; let hit = null, n = 0; const q = Y.toss(i, p, v); Y.onBounce = q => { hit ||= [q.x, q.y, q.z]; n++; }; Y.onLand = q => { hit ||= [q.x, q.y, q.z]; n = 9; }; for (let t = 0; t < T && !q.done && !q.stuck && n < 2; t += 1 / 120) { Y.one(q, 1 / 120); if (Math.round(t * 120) % 4 === 0) out.push([q.x, q.y, q.z]); } out.push([q.x, q.y, q.z]); return { L: out, hit: hit || (q.stuck ? [q.x, q.y, q.z] : null) }; }

// 自己身上的那一份：选着哪种药、正在用什么、手上拿着哪个投掷物、有没有被电到。只有对战（Arena）里有
// 点一下治疗键就用选着的那种，按住出轮盘挑；用着的时候再点一下，接着用下一个。切枪、近战、换弹键是取消
class Satchel {
  constructor(g) { this.g = g; this.yard = yardOf(g.map); this.gear = g.room.set.gear | 0; this.w = null; this.cn = 0; this.shock = this.shock0 = 0; this.arc = this.blind = null; this.yard.onLand = q => { q.over = 0; }; this.yard.onBounce = (q, v, stick) => g.ev.push({ k: 'bounce', x: q.x, y: q.y, z: q.z, v, stick, i: q.i }); this.fill(); }
  fill() { Object.assign(this, packOf(this.gear)); this.use = this.th = this.w = this.arc = this.blind = null; this.shock = 0; this.g.drag = 1; }
  get busy() { return !!(this.use || this.th); }
  get held() { const u = this.use, h = this.th; return u ? { k: 'heal', i: u.i, t: u.t, T: u.T } : h ? { k: 'nade', i: h.i, t: h.t, T: 0, st: h.st } : null; }
  get sel() { return clamp(this.g.S.healSel | 0, 0, HEALS.length - 1); } get pick() { return clamp(this.g.S.nadeSel | 0, 0, NADES.length - 1); }
  ok(i) { const p = this.g.pl; return this.bag[i] > 0 && useful(HEALS[i], p.hp, p.sh, SHIELDS[this.g.shield].v); }
  // 选着的那种用不上（没有了、已经满了），就换成还有的、用得上的，小的先用
  best(i) { if (this.ok(i)) return i; const p = this.g.pl, L = p.sh < SHIELDS[this.g.shield].v ? [0, 1, 2, 3, 4] : [2, 3, 4, 0, 1]; return L.find(k => this.ok(k)) ?? -1; }
  say(t) { this.g.ev.push({ k: 'gear', t }); }

  // ── 每一帧：看按键。轮盘开着的时候，鼠标和右摇杆用来挑，不转视角 ──
  frame(dt, inp) {
    const g = this.g; if (this.shock > 0) this.shock = Math.max(0, this.shock - dt); if (this.blind && (this.blind.t += dt) >= this.blind.T) this.blind = null; this.yard.step(dt); for (const q of this.yard.L) if (q.over != null && (q.over += dt) > 1.2) q.gone = true; if (!this.gear || g.dead || g.count > 0 || !g.room.on) { this.w = null; if (this.busy) this.stop(true); g.drag = 1; return inp; }
    let o = inp; if (!this.w) for (const k of ['heal', 'nade']) if (inp[k + 'Hit']) { this.w = { k, t: 0, x: 0, y: 0, i: k === 'heal' ? this.sel : this.pick, open: false }; break; }
    const w = this.w; if (w) {
      const dn = !!inp[w.k]; w.t += dt; if (dn && w.t > GEAR.wheel && !w.open) { w.open = true; g.ev.push({ k: 'wheel' }); }
      if (w.open) { o = { ...inp, rx: 0, ry: 0, mdx: 0, mdy: 0, gx: 0, gy: 0, fire: false, ads: false }; this.point(w, inp); } if (!dn) { this.w = null; if (w.open) this.choose(w.k, w.i); else this.tap(w.k); }
    }
    const h = this.th; this.arc = h && h.st === 'aim' ? tossPath(this.yard, h.i, ...this.from(h.i)) : null; return o;
  }
  // 往哪边指。鼠标是攒起来的，摇杆、手指是直接的方向；正上方是第一个，顺时针排
  point(w, inp) {
    const n = w.m || (w.k === 'heal' ? HEALS.length : NADES.length); let x = inp.wx || 0, y = inp.wy || 0; if (Math.hypot(inp.rx, inp.ry) > .45) { x = inp.rx; y = inp.ry; w.x = w.y = 0; } else if (inp.mdx || inp.mdy) { w.x += inp.mdx; w.y += inp.mdy; const l = Math.hypot(w.x, w.y); if (l > 4) { w.x *= 4 / l; w.y *= 4 / l; } }
    if (!x && !y && Math.hypot(w.x, w.y) > 1.2) { x = w.x; y = w.y; } if (Math.hypot(x, y) < .3) return; const i = (Math.round(Math.atan2(x, y) / TAU * n) + n) % n; if (i !== w.i) { w.i = i; this.g.ev.push({ k: 'wheel', i }); }
  }
  choose(k, i) { if (k === 'heal') { this.keep('healSel', i); if (this.use) this.chain(i); else this.start(i, true); } else { this.keep('nadeSel', i); this.equip(i, true); } }
  // 选了哪一种要记住，下次进来还是它
  keep(k, i) { if (this.g.S[k] === i) return; this.g.S[k] = i; App.store?.saveS(); }
  tap(k) { if (k === 'heal') { if (this.use) this.chain(this.sel); else this.start(this.sel); } else if (this.th && this.th.st !== 'toss') { const n = NADES.length; let i = this.th.i; for (let j = 1; j <= n; j++) if (this.nade[(i + j) % n] > 0) { i = (i + j) % n; break; } if (i === this.th.i) this.stop(); else { this.keep('nadeSel', i); this.equip(i, true); } } else if (!this.th) this.equip(this.pick); }

  // ── 治疗 ──
  start(i, only) {
    const g = this.g, p = g.pl, top = SHIELDS[g.shield].v; if (p.hands || p.mt || g.mel.t < MEL.dur) return false; const k = only ? (this.ok(i) ? i : -1) : this.best(i); if (k < 0) { const h = HEALS[i]; this.say(!HEALS.some((_, j) => this.bag[j] > 0) ? $t('没有治疗道具了') : p.hp >= 100 && p.sh >= top ? $t('血量和护盾都是满的') : this.bag[i] > 0 ? (h.sh && !h.hp ? $t('护盾是满的') : $t('血量是满的')) : $t`${$t(h.n)}用完了`); return false; }
    this.th = null; this.halt(); this.use = { i: k, t: 0, T: HEALS[k].t, next: -1 }; g.room.say({ k: 'use', i: k }); g.ev.push({ k: 'heal', st: 'on', i: k }); return true;
  }
  // 用着的时候又点了：排在后面，用完这个马上接着用
  chain(i) { const u = this.use; if (!this.g.S.healChain) { const I = App.input; return this.say($t`按 ${App.tp ? $t('切换武器') : App.kb ? I.keyName('swap') : I.glyph(I.btnOf('swap'))} 取消`); } u.next = u.next === i ? -1 : i; this.say(u.next < 0 ? $t('不接着用了') : $t`接着用：${$t(HEALS[i].n)}`); this.g.ev.push({ k: 'wheel', i }); }
  finish() {
    const g = this.g, p = g.pl, u = this.use, h = HEALS[u.i], top = SHIELDS[g.shield].v; this.use = null; if (this.gear < 2) this.bag[u.i]--; [p.hp, p.sh] = cured(h, p.hp, p.sh, top); g.room.say({ k: 'used', i: u.i }); g.ev.push({ k: 'heal', st: 'done', i: u.i });
    const n = u.next >= 0 ? u.next : g.S.healChain === 2 ? u.i : -1; if (n >= 0 && this.best(n) >= 0 && this.start(n)) return; this.back();
  }

  // ── 投掷物 ──
  equip(i, only) { const g = this.g, p = g.pl; if (p.hands || p.mt || g.mel.t < MEL.dur) return; const k = this.nade[i] > 0 ? i : only ? -1 : this.nade.findIndex(n => n > 0); if (k < 0) return this.say(this.nade.some(n => n > 0) ? $t`${$t(NADES[i].n)}用完了` : $t('没有投掷物了')); if (this.use) this.stop(true); if (!this.th) this.halt(); this.th = { i: k, st: 'draw', t: 0 }; g.ev.push({ k: 'grab9', i: k }); }
  from(i) { const g = this.g, r = L => L.map(v => Math.round(v * 10) / 10), [a, v] = tossFrom(g.pl, g.view.yaw, g.view.pitch, NADES[i], this.yard); return [r(a), r(v)]; }
  let(i) { const g = this.g, [p, v] = this.from(i), c = ++this.cn; this.nade[i]--; this.yard.toss(i, p, v, { c, by: g.room.me }); g.room.say({ k: 'toss', i, p, v, c }); g.ev.push({ k: 'toss', i, x: p[0], y: p[1], z: p[2], me: true }); }

  // 把枪放下；收起手上的东西，把枪拿回来。quiet 是不用拿枪（倒下了，或者马上换成别的）
  halt() { const g = this.g, q = g.gun; if (q.state === 'reload') q.state = 'ready'; q.halt(); g.endClip(q); g.swapTo = -1; g.ev.push({ k: 'holster' }); }
  back() { const g = this.g; g.away = false; g.gun.draw(); g.gun.z = 0; g.gun.cont = false; g.ev.push({ k: 'draw' }); }
  stop(quiet) { const u = this.use; this.use = this.th = this.arc = null; if (u) { if (!this.g.dead) this.g.room.say({ k: 'use', i: -1 }); this.g.ev.push({ k: 'heal', st: 'off', i: u.i }); } if (!quiet) this.back(); }
  // 一小步一小步地走。返回真的时候，枪这一步不能用
  step(dt, inp, live, first) {
    const g = this.g, u = this.use, h = this.th, s = this.shock > 0 ? SHOCK.slow * smooth(0, 1.2, this.shock) : 0; g.drag = (u ? GEAR.slow : 1) * (1 - s); if (!u && !h) return false; g.gun.z = Math.max(0, g.gun.z - dt / .12); g.trig = !!inp.fire; g.mel.t += dt;
    if (first && (inp.swapHit || inp.slotHit || inp.stowHit || inp.meleeHit || inp.reloadHit) && !(h && h.st === 'toss')) { if (inp.slotHit && g.slots[inp.slotHit - 1]) g.cur = inp.slotHit - 1; this.stop(); return true; }
    if (g.pl.hands) { this.stop(); return true; } if (u) { u.t += dt; if (u.t >= u.T) this.finish(); return true; }
    h.t += dt; if (h.st === 'draw' && h.t >= GEAR.draw) { h.st = 'hold'; h.t = 0; h.wait = !!inp.fire; } if (h.wait && !inp.fire) h.wait = false; if (h.st === 'hold' && inp.fire && !h.wait && live) { h.st = 'aim'; h.t = 0; } else if (h.st === 'aim' && !inp.fire) { h.st = 'toss'; h.t = 0; h.go = false; }
    if (h.st === 'toss') { if (!h.go && h.t >= GEAR.let) { h.go = true; this.let(h.i); } if (h.t >= GEAR.toss) { this.th = null; this.back(); } } return true;
  }

  // 闪光弹炸了：看得见它、又朝着它，眼前就一片白。墙和烟都挡得住，转过头去只白一下。白多久是自己算的，告诉裁判一声，扔的人就知道闪到了谁
  dazzle(at, by) {
    const g = this.g, p = g.pl, e = [p.x, p.y + p.eye, p.z], d = at.map((v, i) => v + (i === 1 ? 6 : 0) - e[i]), l = Math.hypot(...d) || 1; if (g.dead || !this.yard.clear(...e, ...at.map((v, i) => v + (i === 1 ? 6 : 0))) || this.yard.thick(...e, ...at) >= SMOKE.thick) return 0;
    const v = dirOf(g.view.yaw, g.view.pitch, []), a = Math.acos(clamp((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l, -1, 1)) / DEG, k = lerp(1, .12, smooth(50, 115, a)) * lerp(1, .2, smooth(FLASH.near * M, FLASH.far * M, l)), mate = by !== g.room.me && g.men.get(by)?.team === g.room.mine.team, T = FLASH.T * k * (mate ? FLASH.mate : 1); if (T < .25 || (this.blind && this.blind.T - this.blind.t > T)) return 0;
    this.blind = { t: 0, T, k }; g.room.say({ k: 'blind', T: Math.round(T * 100) / 100, by }); g.ev.push({ k: 'blind', T }); return T;
  }
  // 现在白到几成：先全白，后一半慢慢退
  get glare() { const b = this.blind; return b ? Math.min(1, .45 + b.k) * (1 - smooth(.42, 1, b.t / b.T)) : 0; }

  // ── 裁判说的 ──
  spot(id) { const g = this.g, t = id === g.room.me ? g.pl : g.men.get(id); return t ? [t.x, t.y, t.z] : null; }
  find(n) { return this.yard.L.find(q => q.id === n); }
  hear(m) {
    const g = this.g, me = g.room.me, Y = this.yard;
    if (m.k === 'use') { if (m.id === me) { if (m.no) { if (this.use) { this.use = null; g.ev.push({ k: 'heal', st: 'off', i: 0 }); this.back(); } if (m.bag) { this.bag = m.bag; g.pl.hp = m.hp; g.pl.sh = m.sh; } } } else { const t = g.men.get(m.id); if (t) { t.using = m.i; t.useT = g.now; if (m.i >= 0) g.ev.push({ k: 'eheal', x: t.x, z: t.z, i: m.i, ally: t.team === g.room.mine.team }); } } }
    else if (m.k === 'cure') { if (m.id === me) { g.pl.hp = m.hp; g.pl.sh = m.sh; this.bag[m.i] = m.n; } else { const t = g.men.get(m.id); if (t) { t.hp = m.hp; t.sh = m.sh; t.using = -1; } } }
    else if (m.k === 'nade') { this.nade[m.i] = m.n; this.say($t`${$t(NADES[m.i].n)}又有了`); }
    else if (m.k === 'toss') { if (m.no) { const q = Y.L.find(q => q.c === m.c); if (q) q.gone = true; return; } const mine = m.by === me && Y.L.find(q => q.c === m.c); if (mine) mine.id = m.n; else { Y.toss(m.i, m.p, m.v, { id: m.n, by: m.by }); g.ev.push({ k: 'toss', i: m.i, x: m.p[0], y: m.p[1], z: m.p[2] }); } }
    // 砸在人身上弹开了：照裁判说的位置和速度接着飞，路上花掉的时间补上
    else if (m.k === 'knock') { const q = this.find(m.n); if (!q || q.stuck || q.done) return; const late = clamp(q.t - m.t, 0, .4) * 120; [q.x, q.y, q.z] = m.p; [q.vx, q.vy, q.vz] = m.v; q.t = m.t; for (let i = 0; i < late && !q.done; i++) Y.one(q, 1 / 120); g.ev.push({ k: 'bounce', x: m.p[0], y: m.p[1], z: m.p[2], v: .5, i: q.i }); }
    else if (m.k === 'stick') { const q = this.find(m.n); if (q) { q.stuck = { to: m.to, at: () => { const s = this.spot(m.to); return s ? s.map((v, i) => v + m.o[i]) : [q.x, q.y, q.z]; } }; q.st = 0; } const s = this.spot(m.to); if (s) g.ev.push({ k: 'bounce', x: s[0], y: s[1] + 45, z: s[2], v: 1, stick: true, i: 2, to: m.to === me }); }
    else if (m.k === 'smoke') { const q = this.find(m.n); if (q) q.gone = true; Y.S.push(Y.cloud(...m.at)); g.ev.push({ k: 'smoke', x: m.at[0], y: m.at[1], z: m.at[2] }); }
    else if (m.k === 'blind') { const t = g.men.get(m.id); if (!t) return; t.dazed = m.T; t.dazedAt = g.now; if (m.by === me && t.team !== g.room.mine.team) this.say($t`闪到了 ${t.name}`); }
    else if (m.k === 'fire') { const q = this.find(m.n); if (q) q.gone = true; Y.F.push({ id: m.n, by: m.by, S: m.S, t: 0, seed: m.n * 7.3 }); g.ev.push({ k: 'blaze', x: m.S[0][0], y: m.S[0][1], z: m.S[0][2] }); }
    else if (m.k === 'boom') {
      const q = this.find(m.n), [x, y, z] = m.at, N = NADES[m.i]; if (q) q.gone = true; if (N.id === 'flash') this.dazzle(m.at, m.by); const hit = (m.L || []).find(l => l[0] === me), p = g.pl; if (hit && !g.dead) { const k = hit[1], a = [p.x - x, p.y + 40 - y, p.z - z], l = Math.hypot(...a) || 1; if (N.id === 'arc') { this.shock = this.shock0 = Math.max(this.shock, SHOCK.max * (1 - .82 * k)); if (!p.ground || p.sliding) { p.vx *= .5; p.vz *= .5; p.sliding = false; } } else { const v = 230 * (1 - k); p.vx += a[0] / l * v; p.vz += a[2] / l * v; } } g.ev.push({ k: 'boom', i: m.i, x, y, z, me: hit ? 1 - hit[1] : 0 });
    }
  }
}
