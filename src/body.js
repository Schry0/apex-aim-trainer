// ───────────────────────── 人：骨架、步子和各种动作。看到的样子和打得中的范围都从这副骨架来 ─────────────────────────
// 长度单位和游戏一样是英寸。身上的坐标：右、上、前。动作不是录好的，是一步一步算的：脚踩在地上就不动，身子过去了再迈下一步；
// 加速往前倾、急停往回仰、落地往下沉，都用弹簧，所以从一个动作到另一个动作中间总是连着的。
const PARTS = 11, BONES = 18;          // 打得中的有 11 截；骨头 18 根：0 胯 1 腰 2 胸 3 头 4–6 左上臂、小臂、手 7–9 右 10–12 左大腿、小腿、脚 13–15 右 16 枪 17 会晃的挂件

// 体型。h 是高矮，w 是宽窄粗细，head 是头的大小。小、高瘦、中、中等偏宽、大，是 Apex 传奇的五档体型；
// 正面看过去的大小照玩家量的数据：恶灵 33，命脉 37，班加罗尔 44，侵蚀 68，直布罗陀 79（平方厘米），标准就是 44 那一档
const BODIES = [
  { id: 'mid', n: '标准', h: 1, w: 1, head: 1, d: '中等身材，和班加罗尔、幻象差不多大' },
  { id: 'small', n: '小个子', h: .93, w: .85, head: .95, d: '最难打的一种，和恶灵、命脉差不多大' },
  { id: 'tall', n: '高个子', h: 1.1, w: .84, head: .96, d: '又高又瘦的机器人，像探路者' },
  { id: 'wide', n: '宽身板', h: .99, w: 1.2, head: 1.04, d: '和标准一样高，身子宽两成' },
  { id: 'big', n: '大块头', h: 1.07, w: 1.48, head: 1.08, d: '最大的一种，像直布罗陀、侵蚀' },
], BODY = Object.fromEntries(BODIES.map(b => [b.id, b])), KINDS = [...BODIES, { id: 'mix', n: '混合', d: '每次出来的体型都不一样' }];

// 站直、手垂着的时候，每根骨头从哪里开始。左边是负的
function restOf(b) {
  const h = b.h, w = b.w, l = armOf(b), side = s => [[s * 9.5 * w, 53.3 * h, 0], [s * 9.7 * w, 53.3 * h - 11 * l, 0], [s * 9.8 * w, 53.3 * h - 22.4 * l, 0]], leg = s => [[s * 4.1 * w, 35.5 * h, 0], [s * 4.3 * w, 19.4 * h, 0], [s * 4.4 * w, 3.6 * h, 0]];
  return [[0, 35.5 * h, 0], [0, 40.5 * h, 0], [0, 46 * h, 0], [0, 57.7 * h, 0], ...side(-1), ...side(1), ...leg(-1), ...leg(1), [0, 0, 0]];
}
const LIMP = 17, armOf = b => b.h * .62 + b.w * .38, THIGH = 16.1, SHIN = 15.8;

// 两截骨头够一个点：a 到 c，中间那个关节往 p 的方向弯。结果写进 J 的第 i 个；够不着就伸直，c 也挪到够得着的地方。
// N 记着上次往哪边弯，这次只转过去一部分（m），手从胸前举过头顶的时候手肘才不会突然翻到另一边
function fold(J, i, ax, ay, az, k, l1, l2, px, py, pz, N, o, m) {
  if (m < 1) { px = N[o] + (px - N[o]) * m; py = N[o + 1] + (py - N[o + 1]) * m; pz = N[o + 2] + (pz - N[o + 2]) * m; }
  let dx = J[k] - ax, dy = J[k + 1] - ay, dz = J[k + 2] - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const top = (l1 + l2) * .998, low = Math.abs(l1 - l2) + 1;
  if (d > top) { const q = top / d; J[k] = ax + dx * q; J[k + 1] = ay + dy * q; J[k + 2] = az + dz * q; dx *= q; dy *= q; dz *= q; d = top; } const e = Math.max(d, low), ux = dx / d, uy = dy / d, uz = dz / d, a = (l1 * l1 - l2 * l2 + e * e) / (2 * e), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), q = px * ux + py * uy + pz * uz; px -= ux * q; py -= uy * q; pz -= uz * q; const l = Math.sqrt(px * px + py * py + pz * pz) || 1;
  N[o] = px / l; N[o + 1] = py / l; N[o + 2] = pz / l; J[i] = ax + ux * a + N[o] * h; J[i + 1] = ay + uy * a + N[o + 1] * h; J[i + 2] = az + uz * a + N[o + 2] * h;
}
// 弹簧：o[k] 往 to 走，k 越大越快，z 小于 1 会冲过头一点再回来
const spring = (o, k, to, w, z, dt) => { const v = k + 'v'; o[v] += ((to - o[k]) * w * w - 2 * z * w * o[v]) * dt; o[k] += o[v] * dt; };
const toward = (a, b, dt, T) => a + (b - a) * (1 - Math.exp(-dt / T));

class Rig {
  constructor() { this.J = new Float32Array(BONES * 3); this.F = new Float32Array(12); this.N = new Float32Array(12); this.down = null; this.foot = [0, 1].map(() => ({ x: 0, y: 0, z: 0, u: -1, T: .2, rx: 0, ry: 0, rz: 0, vx: 0, vz: 0, qx: 0, qy: 0, qz: 0, lx: 0, ly: 0, lz: 0, tilt: 0, t0: 0, lift: 3, k: 0 })); this.clear(); }
  clear() { Object.assign(this, { dt: -1, wx: 0, wz: 0, ex: 0, ez: 0, ph: 0, sh: 0, yw: null, mx: 0, mz: 0, lat: 0, vx: 0, vz: 0, ax: 0, az: 0, hip: 0, hipv: 0, lx: 0, lxv: 0, lz: 0, lzv: 0, dip: 0, dipv: 0, sag: 0, sl: 0, slv: 0, air: 0, fl: 0, aim: 0, run: 0, go: 0, back: false, up: true, look: 0, t: Math.random() * 9, tx: 0, txv: 0, tz: 0, tzv: 0 }); }
  // 刚出现、换了地方：两只脚放好，什么惯性都没有
  reset(t) { this.clear(); this.yw = t.yaw; this.up = !t.ground; this.air = t.ground ? 0 : 1; for (const s of [0, 1]) { const f = this.foot[s]; this.home(t, s, f); f.y = 0; f.u = -1; f.tilt = f.k = 0; f.qx = f.qy = f.qz = f.ly = 0; f.lx = f.x - t.x; f.lz = f.z - t.z; } }
  // 一只脚该站在哪：胯的正下方。站着不动的时候一前一后，走起来就在正下方
  home(t, s, o) { const b = t.b, q = t.size, a = (t.yaw + this.hip) * DEG, w = (s ? 1 : -1) * lerp(5, 4.3 + 2.8 * this.lat, this.go) * b.w * lerp(1, 1.3, t.crouch) * q, f = (s ? -5.4 : 5) * (1 - this.go) * b.h * lerp(1, 1.5, t.crouch) * q; o.x = t.x + Math.cos(a) * w + Math.sin(a) * f; o.z = t.z + Math.sin(a) * w - Math.cos(a) * f; }
  // 往前走一小步的时间
  step(t, dt) {
    const b = t.b, H = b.h * t.size, v = Math.hypot(t.vx, t.vz), on = t.ground && !t.fly, k = 1 - Math.exp(-dt / .045), c = t.crouch, sliding = t.slide > 0; this.t += dt; if (this.dt >= 0) this.dt += dt;
    if (on && this.up) { this.dipv -= Math.min(420, this.fallV || 0) * .26; for (const f of this.foot) f.u = -1; } this.up = !on; this.fallV = on ? 0 : Math.max(0, -t.vy);
    this.ax += ((t.vx - this.vx) / dt - this.ax) * k; this.az += ((t.vz - this.vz) / dt - this.az) * k; this.vx = t.vx; this.vz = t.vz;
    // 一下子转很多（甩枪、回头）：胸口跟着枪马上转过去，胯和腿慢半拍，扭到头了才被带着走，也不是一下子拽过去
    if (this.yw != null) this.hip = clamp(this.hip - wrap180(t.yaw - this.yw), -128, 128); this.yw = t.yaw; { const o = Math.abs(this.hip) - 70; if (o > 0) this.hip -= Math.sign(this.hip) * Math.min(o * (1 - Math.exp(-dt / .035)), 1100 * dt); }
    // 胯转向走的方向，胸口还对着人，这样横着走也是一前一后地迈步，不会劈开。往后退的时候转向另一边
    // 看的是这零点几秒里大致往哪走：快速左右晃的时候胯朝着正面，只有腿在下面小步挪，不会来回拧、两腿绊在一起
    { const m = 1 - Math.exp(-dt / .11); this.mx += (t.vx - this.mx) * m; this.mz += (t.vz - this.mz) * m; }
    const cy = Math.cos(t.yaw * DEG), sy = Math.sin(t.yaw * DEG), side = this.mx * cy + this.mz * sy, fwd = this.mx * sy - this.mz * cy, sv = Math.hypot(this.mx, this.mz), mv = smooth(35, 130, sv); let a = sv > 8 ? Math.atan2(side, fwd) / DEG : 0; const q = Math.abs(a); if (q > (this.back ? 92 : 116)) { this.back = true; a -= 180 * Math.sign(a); } else this.back = false;
    this.go = toward(this.go, on ? smooth(12, 80, v) : 0, dt, .07); spring(this, 'sl', sliding && on ? 1 : 0, 24, 1, dt); this.air = toward(this.air, on || t.fly ? 0 : 1, dt, on ? .05 : .075); this.fl = toward(this.fl, t.fly ? 1 : 0, dt, .12); this.run = toward(this.run, on && !sliding ? smooth(200, 245, v) * (1 - c) : 0, dt, .1); this.aim = toward(this.aim, t.aim || 0, dt, .08);
    spring(this, 'hip', this.sl > .5 ? clamp(a, -78, 78) : clamp(a * .7, -60, 60) * mv, 15, .85, dt);
    // 重心：加速往前倾，急停往回仰
    const A = Math.hypot(this.ax, this.az), g = A > 2200 ? 2200 / A : 1, lv = .00015 + .00014 * this.run, w = on && !sliding ? 1 : .35; spring(this, 'lx', (this.ax * g * .000036 + t.vx * lv) * w, 17, .62, dt); spring(this, 'lz', (this.az * g * .000036 + t.vz * lv) * w, 17, .62, dt); spring(this, 'dip', 0, 17, .58, dt); spring(this, 'tx', t.vx * .0026, 10, .32, dt); spring(this, 'tz', t.vz * .0026, 10, .32, dt); this.look = toward(this.look, t.look || 0, dt, .09);
    if (!on || sliding) return this.loose(t, dt, sliding && on);
    // 步子：每一步多长看速度，脚在地上待多久看腿有多长
    // 比冲刺还快的时候（刚从高处冲下来、被弹出去）步子不再变大，只会迈得更勤；横着走的步子小一些
    const lat = this.lat = toward(this.lat, v > 28 ? Math.abs((t.vx * Math.cos((t.yaw + this.hip) * DEG) + t.vz * Math.sin((t.yaw + this.hip) * DEG)) / v) : 0, dt, .06), S = (44 + .42 * Math.min(v, 280) + .12 * Math.max(0, v - 280)) * H * lerp(1, .74, c) * (1 - .24 * lat), G = Math.min(S * .56, 37 * H) * (1 - .2 * lat), tS = G / Math.max(v, 40), tW = clamp((S - G) / Math.max(v, 1), .19, .5), F = this.foot, cyc = v > 28 ? v / S : 0;
    if (cyc) {
      if (!this.on) { this.on = true; const d = F.map(f => (f.x - t.x) * t.vx + (f.z - t.z) * t.vz); this.ph = d[0] < d[1] ? -1e-6 : .5 - 1e-6; }          // 刚起步：在后面的那只脚先迈
      this.ph += cyc * dt; if (this.ph > 4) this.ph -= 4;          // 总的节拍，左脚在整数的时候抬，右脚差半拍。脚被打断了就自己去追节拍，节拍不等脚，这样永远不会一瘸一拐
    } else this.on = false;
    // 身子跟着节拍颠、扭：节拍重新起的时候，身子慢慢跟上
    this.sh += cyc * dt; this.sh += (((this.ph - this.sh) % 1 + 1.5) % 1 - .5) * (1 - Math.exp(-dt / .06)); if (this.sh > 4) this.sh -= 4;
    const share = cyc ? clamp(tW * cyc, .3, .86) : 0;          // 一拍里脚在空中的那一份
    // 下一步落在哪：身子前面一点。掉头的时候慢慢改
    { const m = 1 - Math.exp(-dt / .055), q = cyc ? tS * .42 : 0; this.wx += (t.vx - this.wx) * m; this.wz += (t.vz - this.wz) * m; this.ex += (t.vx * q - this.ex) * m; this.ez += (t.vz * q - this.ez) * m; }
    const W = Math.hypot(this.wx, this.wz), nx = W > 1 ? this.wx / W : 0, nz = W > 1 ? this.wz / W : 0, ha = (t.yaw + this.hip) * DEG, hx = Math.cos(ha), hz = Math.sin(ha);
    for (const s of [0, 1]) {
      const f = F[s], o = this.o ||= { x: 0, z: 0 }; this.home(t, s, o); const dx = o.x - f.x, dz = o.z - f.z, g = s ? 1 : -1, p = F[1 - s], along = dx * nx + dz * nz, d = Math.hypot(dx, dz), out = ((f.x - t.x) * hx + (f.z - t.z) * hz) * g;          // out 是这只脚在自己这一边多远，负的就是跨到另一条腿那边去了
      if (f.u < 0) {
        // 踩着：不动。轮到它了，或者腿不够长了、两腿快绊住了，就迈一步；另一只脚刚离地的话要等它迈过一半，不然两条腿会并在一起跳。站着的时候离该站的地方太远也挪一步
        const far = cyc ? along > 24 * H || along < -21 * H || Math.abs(dx * nz - dz * nx) > 15 * H || out < -4.5 * b.w : d > 4.6 * H, at = cyc ? (this.ph + s * .5) % 1 : 0, due = cyc && at < share * .6 && along > 5 * H, ok = p.u < 0 || p.u > .45;
        if (cyc ? along > 30 * H || (far || due) && ok : far && p.u < 0) {
          // 按节拍抬的，落地的时间也按节拍。没轮到它却够不着了：另一只脚站得稳就从这里重新起拍，不然先赶紧补一小步
          let T = .24, h = 2.6; if (cyc) { h = lerp(3.4, 13, smooth(70, 250, v)) * lerp(1, .55, c); if (at < share - .2) T = Math.max(.16, (share - at) / cyc); else if (ok) { this.ph = Math.floor(this.ph) + (s ? .5 : 1) + 1e-6; T = tW; } else { T = .22; h = 6; } } this.lift(s, T, h * H, t);
        } else { const back = cyc ? (t.vx * dx + t.vz * dz) / v : 0; f.tilt = toward(f.tilt, smooth(5, 21, back / H) * 50, dt, .02); f.y = f.y > .05 ? toward(f.y, 0, dt, .028) : 0; continue; }
      }
      // 离地的脚跟着身子一起走，从离地时的位置摆到下一步该落的地方。先往后多甩一点，落地前往前多伸一点；这两下有上限，所以跑得再快、变向再急，脚也甩不出去。
      // 半路上掉头了，就赶紧把这一步踩下去
      if (cyc) f.T = Math.min(f.T, tW * 1.05); if (f.u > 0 && f.u < 1 && f.vx * t.vx + f.vz * t.vz < 0 && Math.hypot(f.vx - t.vx, f.vz - t.vz) > 110) f.T = Math.min(f.T, .12 / (1 - f.u));
      f.u = Math.min(1, f.u + dt / f.T); const u = f.u, e = u * u * (3 - 2 * u), m = 6.75 * u * (1 - u), sw = m * (u * Math.min(W * .021, 5.5) - (1 - u) * Math.min(W * .025, 6.5)) * H; f.x = t.x + f.rx + (o.x + this.ex - t.x - f.rx) * e + nx * sw; f.z = t.z + f.rz + (o.z + this.ez - t.z - f.rz) * e + nz * sw; { const k = Math.max(0, 1.4 * b.w - ((f.x - t.x) * hx + (f.z - t.z) * hz) * g) * Math.min(1, u * 3) * g; f.k += clamp((k - f.k) * (1 - Math.exp(-dt / .03)), -190 * dt, 190 * dt); f.x += hx * f.k; f.z += hz * f.k; } f.y = f.ry * (1 - e) + f.lift * (u < .34 ? Math.sin(u / .34 * Math.PI / 2) : Math.cos((u - .34) / .66 * Math.PI / 2) ** 1.25);
      f.tilt = u < .7 ? lerp(f.t0 * lerp(1, 1.15, smooth(0, .2, u)), -13 * mv, smooth(.12, .7, u)) : lerp(-13 * mv, 0, smooth(.7, 1, u)); if (u >= 1) { f.u = -1; f.y = 0; f.tilt = 0; if (v > 60) t.stomp = (t.stomp || 0) + 1; }
    }
    // 记下脚相对身子动得多快：跳起来、滑出去的时候从这个速度接着动
    for (const f of F) { const x = f.x - t.x, z = f.z - t.z, q = Math.min(1, dt / .03); f.qx += ((x - f.lx) / dt - f.qx) * q; f.qy += ((f.y - f.ly) / dt - f.qy) * q; f.qz += ((z - f.lz) / dt - f.qz) * q; f.lx = x; f.ly = f.y; f.lz = z; }
  }
  lift(s, T, h, t) { const f = this.foot[s]; f.k = 0; f.rx = f.x - t.x; f.rz = f.z - t.z; f.ry = f.y; f.vx = t.vx; f.vz = t.vz; f.u = 0; f.T = T; f.lift = h; f.t0 = f.tilt; }
  // 脚不在地上：跳起来、滑铲、飞着的时候，两只脚跟着身子走，像有弹簧拉着一样摆到该在的地方，有惯性，不会一下子到位。L 是离胯多远（右、上、前）
  loose(t, dt, slide) {
    this.on = false; this.wx = t.vx; this.wz = t.vz; this.ex = this.ez = 0; const b = t.b, q = t.size, a = (t.yaw + this.hip) * DEG, cy = Math.cos(a), sy = Math.sin(a), up = clamp(t.vy / 300, -1, 1), kick = Math.sin(this.t * 3.1) * 2.2, w = slide ? 21 : 19, e = Math.exp(-w * dt);
    for (const s of [0, 1]) { const f = this.foot[s], g = s ? 1 : -1, L = slide ? (s ? [5.5, 2.2, 7] : [-3, 3, 27]) : t.fly ? [g * 4.2, 6 + g * 1.6, -7 + kick * g] : s ? [4.6, 7 + 4 * up, -9 - 3 * up] : [-4.6, 13 + 3 * up, 7 + 2 * up], x = L[0] * b.w * q, y = (L[1] + (slide ? 0 : -3.6)) * b.h * q, z = L[2] * b.h * q; f.u = -1; for (const [l, q, to] of [['lx', 'qx', cy * x + sy * z], ['lz', 'qz', sy * x - cy * z], ['ly', 'qy', Math.max(slide ? 0 : -3, y)]]) { const d = f[l] - to, j = (clamp(f[q], -330, 330) + w * d) * dt; f[l] = to + (d + j) * e; f[q] = (clamp(f[q], -330, 330) - w * j) * e; } if (slide && f.ly < 0) f.ly = 0; f.x = t.x + f.lx; f.y = f.ly; f.z = t.z + f.lz; f.tilt = toward(f.tilt, slide ? (s ? 8 : -28) : 38 - 14 * up * g, dt, .07); }
  }
  // 关节在哪。结果在 J 里，每根骨头的起点；F 里是胯、胸的朝向和枪口方向
  solve(t) {
    const J = this.J, b = t.b, q = t.size, H = b.h * q, W = b.w * q, c = smooth(0, 1, t.crouch), sl = this.sl, air = this.air, fl = this.fl, gp = t.grip || 0, on = this.go, P2 = Math.PI * 2, run = this.run, F = this.F, km = this.dt < 0 ? 1 : 1 - Math.exp(-this.dt / .035), ks = this.dt < 0 ? 1 : 1 - Math.exp(-this.dt / .03); this.dt = 0;
    const ha = (t.yaw + this.hip + Math.sin(this.sh * P2) * 5 * on) * DEG, hc = Math.cos(ha), hs = Math.sin(ha), ca = (t.yaw - this.hip * .1 - Math.sin(this.sh * P2) * 4 * on) * DEG, cc = Math.cos(ca), cs = Math.sin(ca);
    // 胯：蹲下去低一截，滑铲更低；跑的时候一步一颠；腿够不着地就再低一点
    const S = .84, bob = -Math.cos((this.sh - S) * 2 * P2) * lerp(.35, 1.25, run) * on * (1 - air), breath = Math.sin(this.t * 1.7) * .22 * (1 - on), hy0 = lerp(35.5 - 17.6 * c, 11.5, sl) * H, back = (3.4 * c * (1 - sl) + 1.2 * run) * H;
    let hy = hy0 + (bob + breath) * H + clamp(this.dip, -8, 3) * H * (1 - sl); const wob = Math.sin(this.sh * P2) * .9 * W * on, px = t.x - cs * back + hc * wob, pz = t.z + cc * back + hs * wob, legs = THIGH * H + SHIN * H;
    if (!this.up && sl < .5) { let need = hy; for (const s of [0, 1]) { const f = this.foot[s]; if (f.u >= 0) continue; const g = s ? 1 : -1, hx = px + hc * 4.1 * g * W, hz = pz + hs * 4.1 * g * W, r = Math.sin(f.tilt * DEG), D = Math.max(0, Math.hypot(f.x - hx, f.z - hz) - 3 * r * H), top = Math.sqrt(Math.max(9, legs * legs - D * D)) + (3.6 + 6.4 * r) * H; need = Math.min(need, top); } this.sag += (Math.max(need - hy, -6 * H) - this.sag) * ks; } else this.sag -= this.sag * ks; hy += this.sag;
    // 身子往上的方向：重心的偏移，加上蹲着、跑着往前倾，滑铲往后仰
    const pit = 9 * c * (1 - sl) + 7 * run + 5 * air + 13 * fl - 27 * sl, tp = Math.sin(pit * DEG); let ux = this.lx + cs * tp, uz = this.lz - cc * tp, uy = 1; const l = Math.sqrt(ux * ux + 1 + uz * uz); ux /= l; uy /= l; uz /= l; const y0 = t.y + hy, at = (i, h, r, f) => { J[i] = px + ux * h + cc * r + cs * f; J[i + 1] = y0 + uy * h; J[i + 2] = pz + uz * h + cs * r - cc * f; };
    J[0] = px; J[1] = y0; J[2] = pz; at(3, 5 * H, 0, 0); at(6, 10.5 * H, 0, 0); at(9, 22.2 * H, 0, .4 * H + 1.2 * c * H);
    // 挨了一枪：越往上晃得越多
    const jx = t.jx || 0, jz = t.jz || 0; if (jx || jz) for (const [i, k] of [[3, .15], [6, .45], [9, 1]]) { J[i] += jx * k; J[i + 2] += jz * k; }
    const jk = jx || jz ? .72 : 0; at(12, 17.8 * H, -9.5 * W, 0); at(21, 17.8 * H, 9.5 * W, 0); if (jk) for (const i of [12, 21]) { J[i] += jx * jk; J[i + 2] += jz * jk; }
    // 枪：平时端在胸前，瞄准时举到眼前，冲刺时斜抱着，抓着绳子的时候先放下。(r, u, f) 是握把在胸口坐标里的位置，d 是枪口方向
    const aim = this.aim * (1 - gp) * (1 - run), sw = Math.sin(this.sh * P2), lk = clamp(this.look, -60, 60), gr = lerp(lerp(3.6, 5, aim), 6.2 + sw * 1.6, run), gu = lerp(lerp(10.4, 19.6, aim), 8.6 + Math.abs(sw) * 1.2, run) + breath, gf = lerp(lerp(10.6, 9.4, aim), 9, run), ld = (t.load || 0) * (1 - gp), lt = t.loadT || 0, dy = (lerp(lerp(-24, 0, aim), -62 + sw * 7, run) + ld * lerp(-12, 34, run)) * DEG, dp = (lerp(lerp(-13 + lk * .4, lk, aim), 9 + sw * 3, run) + ld * 24) * DEG, A = armOf(b) * q;
    { const p = ca + dy, cd = Math.cos(dp), gx = Math.sin(p) * cd, gy = Math.sin(dp), gz = -Math.cos(p) * cd, K = J, k = 48; K[k] = px + ux * gu * H + cc * gr * W + cs * gf * A + jx * .6; K[k + 1] = y0 + uy * gu * H; K[k + 2] = pz + uz * gu * H + cs * gr * W - cc * gf * A + jz * .6; F[6] = gx; F[7] = gy; F[8] = gz;
      // 抓着绳子的时候，枪背在背上
      if (gp) { const bx = px + ux * 13 * H + cc * 3.4 * W - cs * 9.6 * A, by = y0 + uy * 13 * H, bz = pz + uz * 13 * H + cs * 3.4 * W + cc * 9.6 * A; K[k] += (bx - K[k]) * gp; K[k + 1] += (by - K[k + 1]) * gp; K[k + 2] += (bz - K[k + 2]) * gp; F[6] = lerp(gx, -cc * .34, gp); F[7] = lerp(gy, -.94, gp); F[8] = lerp(gz, -cs * .34, gp); }
      const hold = 10.4 * q, rx = Math.cos(p), rz = Math.sin(p); K[27] = K[k] - gx * 1.2 * q; K[28] = K[k + 1] - 1.4 * q; K[29] = K[k + 2] - gz * 1.2 * q; K[18] = K[k] + gx * hold - rx * .6 * q; K[19] = K[k + 1] + gy * hold - .9 * q; K[20] = K[k + 2] + gz * hold - rz * .6 * q;
      // 换弹：左手在弹匣和腰上的弹药包之间来回，一趟一秒左右
      if (ld > .01) { const m = .5 - .5 * Math.cos(Math.max(0, lt - .12) * TAU / 1.05), a = [K[k] + gx * 5 * q - rx * 1.5 * q, K[k + 1] + gy * 5 * q - 4.2 * q, K[k + 2] + gz * 5 * q - rz * 1.5 * q], b = [px + ux * 2 * H - cc * 7.5 * W + cs * 3 * H, y0 + 2 * H, pz + uz * 2 * H - cs * 7.5 * W - cc * 3 * H]; for (let i = 0; i < 3; i++) K[18 + i] += (lerp(a[i], b[i], m) - K[18 + i]) * ld; } }
    if (gp) for (const [i, g, e] of [[18, -1, 0], [27, 1, 5]]) { const x = px + cc * 1.5 * g * W + cs * 7 * H, y = y0 + (39.5 + e) * H, z = pz + cs * 1.5 * g * W - cc * 7 * H; J[i] += (x - J[i]) * gp; J[i + 1] += (y - J[i + 1]) * gp; J[i + 2] += (z - J[i + 2]) * gp; }
    for (const [i, g] of [[12, -1], [21, 1]]) fold(J, i + 3, J[i], J[i + 1], J[i + 2], i + 6, 11 * A, 11.4 * A, cc * g * .8 - cs * .25, lerp(-.75, .2, gp), cs * g * .8 + cc * .25, this.N, g < 0 ? 0 : 3, km);
    // 腿：脚踝在脚印上面，脚跟抬起来的时候往上、往前挪一点；膝盖朝胯的前方，稍微往外
    for (const s of [0, 1]) {
      const f = this.foot[s], g = s ? 1 : -1, i = s ? 39 : 30, r = Math.sin(f.tilt * DEG), k = 1 - Math.cos(f.tilt * DEG), w = 4.1 * g * W; J[i] = px + hc * w; J[i + 1] = y0 - .3 * H; J[i + 2] = pz + hs * w; J[i + 6] = f.x + hs * k * 5 * H; J[i + 7] = t.y + f.y + (3.6 + Math.max(0, 6.2 * r)) * H; J[i + 8] = f.z - hc * k * 5 * H; const o = lerp(.14, s ? .26 : .4, c) * g + .3 * sl * g; fold(J, i + 3, J[i], J[i + 1], J[i + 2], i + 6, THIGH * H, SHIN * H, hs + hc * o, .15 + sl * .6, -hc + hs * o, this.N, s ? 9 : 6, km);
    }
    F[0] = hc; F[1] = hs; F[2] = cc; F[3] = cs; F[4] = lk; F[9] = ux; F[10] = uy; F[11] = uz; return J;
  }
}
// 每根骨头现在的位置和朝向，给显卡用：三行四列，一根 12 个数。rest 是站直时骨头从哪开始
const AX = new Float32Array(9);
function bones(t, out, rest) {
  const r = t.rig, J = r.J, F = r.F, N = r.N, q = t.size, D = r.down, turn = v => tip(D, v);
  // f 朝前，u 朝上（f 会被修成和 u 垂直）；i 是第几根
  const put = (i, u, f, z = 1) => {
    let [ux, uy, uz] = u; const l = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l; let rx = f[1] * uz - f[2] * uy, ry = f[2] * ux - f[0] * uz, rz = f[0] * uy - f[1] * ux; const m = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1; rx /= m; ry /= m; rz /= m; const bx = -(uy * rz - uz * ry), by = -(uz * rx - ux * rz), bz = -(ux * ry - uy * rx), R = rest[i], o = i * 12, k = i === LIMP ? 6 : i * 3; AX[0] = rx; AX[1] = ux; AX[2] = bx; AX[3] = ry; AX[4] = uy; AX[5] = by; AX[6] = rz; AX[7] = uz; AX[8] = bz;
    for (let j = 0; j < 3; j++) { const a = AX[j * 3] * q, b = AX[j * 3 + 1] * q, c = AX[j * 3 + 2] * q * z; out[o + j * 4] = a; out[o + j * 4 + 1] = b; out[o + j * 4 + 2] = c; let p = J[k + j]; if (i === LIMP) { const e = 24; p = out[e + j * 4] * R[0] + out[e + j * 4 + 1] * R[1] + out[e + j * 4 + 2] * R[2] + out[e + j * 4 + 3]; } out[o + j * 4 + 3] = p - a * R[0] - b * R[1] - c * R[2]; }
  }, dir = (a, b) => [J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]];
  const up = dir(2, 0), hf = turn([F[1], 0, -F[0]]), cf = turn([F[3], 0, -F[2]]), mid = [hf[0] + cf[0], hf[1] + cf[1], hf[2] + cf[2]], cu = dir(3, 1); put(0, up, hf); put(1, up, mid); put(2, cu, cf); const p = F[4] * .55 * DEG, cp = Math.cos(p), sp = Math.sin(p); put(3, turn([F[9] * .45 - F[3] * sp, 1, F[11] * .45 + F[2] * sp]), turn([F[3] * cp, sp, -F[2] * cp]));
  for (const [i, n] of [[4, 0], [7, 3]]) { const f = turn([-N[n], -N[n + 1], -N[n + 2]]), u = dir(i, i + 1), w = dir(i + 1, i + 2); put(i, u, f); const R = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], g = [w[1] * R[2] - w[2] * R[1], w[2] * R[0] - w[0] * R[2], w[0] * R[1] - w[1] * R[0]]; put(i + 1, w, g); put(i + 2, w, g); }
  for (const [i, n, s] of [[10, 6, 0], [13, 9, 1]]) { const f = turn([N[n], N[n + 1], N[n + 2]]), u = dir(i, i + 1), w = dir(i + 1, i + 2); put(i, u, f); const R = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; put(i + 1, w, [w[1] * R[2] - w[2] * R[1], w[2] * R[0] - w[0] * R[2], w[0] * R[1] - w[1] * R[0]]); const a = r.foot[s].tilt * DEG, c = Math.cos(a), k = Math.sin(a), o = (s ? 1 : -1) * .13, x = F[1] + F[0] * o, z = -F[0] + F[1] * o; put(i + 2, turn([x * k, c, z * k]), turn([x * c, -k, z * c])); }
  put(16, [-F[6] * F[7], 1 - F[7] * F[7], -F[8] * F[7]], [F[6], F[7], F[8]], t.gunL || 1); const c = cu, l = Math.hypot(...c) || 1; put(LIMP, [c[0] / l + r.tx, c[1] / l, c[2] / l + r.tz], cf); return out;
}
// 倒下去的时候，朝向跟着整个人一起转。D 是转了多少、往哪边倒
const tip = (D, v) => { if (!D) return v; const [c, n, fx, fz] = D, d = v[0] * fx + v[2] * fz, h = v[1], m = d * c + h * n - d; return [v[0] + m * fx, h * c - d * n, v[2] + m * fz]; };
// 骨架 → 打得中的 11 截：头、胸、腰、两只手臂、两条腿。每截两头的位置、粗细、部位（0 头 1 身 2 腿）
function flesh(t, out) {
  const r = t.rig, J = r.J, F = r.F, b = t.b, q = t.size, H = b.h * q, W = b.w * q, D = r.down; let n = 0;
  const put = (ax, ay, az, bx, by, bz, r, g) => { out[n++] = ax; out[n++] = ay; out[n++] = az; out[n++] = bx; out[n++] = by; out[n++] = bz; out[n++] = r; out[n++] = g; }, seg = (i, k, r, g) => put(J[i], J[i + 1], J[i + 2], J[k], J[k + 1], J[k + 2], r, g), dir = (a, c) => { const x = J[a] - J[c], y = J[a + 1] - J[c + 1], z = J[a + 2] - J[c + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };
  const [hx, hy, hz] = tip(D, [F[3] * .6, 5.8, -F[2] * .6]), [ix, iy, iz] = tip(D, [F[3] * .6, 7.8, -F[2] * .6]); put(J[9] + hx * H, J[10] + hy * H, J[11] + hz * H, J[9] + ix * H, J[10] + iy * H, J[11] + iz * H, 5.2 * b.head * q, 0);
  const u = dir(6, 0), v = dir(9, 6), low = a => [J[0] + u[0] * a * H, J[1] + u[1] * a * H, J[2] + u[2] * a * H]; put(...low(7.6), J[6] + v[0] * 6.9 * H, J[7] + v[1] * 6.9 * H, J[8] + v[2] * 6.9 * H, 8.4 * W, 1); put(...low(-.4), ...low(5.6), 7.4 * W, 1);
  seg(12, 15, 3.1 * W, 1); seg(15, 18, 2.6 * W, 1); seg(21, 24, 3.1 * W, 1); seg(24, 27, 2.6 * W, 1); seg(30, 33, 4.2 * W, 2); seg(33, 36, 3.2 * W, 2); seg(39, 42, 4.2 * W, 2); seg(42, 45, 3.2 * W, 2); return PARTS;
}
function pose(t, out) { t.rig.solve(t); return flesh(t, out); }
// 倒下去：膝盖先软，再往后倒，到地上轻轻弹一下。手松开，枪掉在旁边。躺多久、什么时候开始淡，一共多久
const LIE = { fall: .52, hold: .85, end: 1.15 };
function lay(o) {
  const r = o.rig, u = clamp(o.deadT / LIE.fall, 0, 1), k = Math.min(1, o.deadT / .2), q = o.size, H = o.b.h * q, W = o.b.w * q; o.vx = o.vz = 0; o.jx = o.jz = 0; o.crouch = Math.max(o.crouch, .55 * smooth(0, 1, k)); o.grip = 0; r.down = null; r.solve(o); const J = r.J, F = r.F, [fx, fz] = o.fall;
  // 两只手往外摊开；枪按重力往下掉
  const s = smooth(.1, .75, u), ra = Math.sin(o.i * 7.3), g0 = J[49] - o.y; for (const [i, g] of [[15, -1], [24, 1]]) for (const [n, a, b, c] of [[0, 8.5, 9, 2], [3, 15 + 4 * ra * g, 13.5, 4]]) { const S = i - 3, x = F[2] * g * a * W, z = F[3] * g * a * W; J[i + n] += (J[S] + x + F[3] * c * H - J[i + n]) * s; J[i + n + 1] += (J[S + 1] - b * H * .55 - J[i + n + 1]) * s; J[i + n + 2] += (J[S + 2] + z - F[2] * c * H - J[i + n + 2]) * s; }
  // 整个人绕着脚后跟转下去
  const e = u < .82 ? (u / .82) ** 2.1 : 1 - .045 * Math.sin((u - .82) / .18 * Math.PI), a = 87 * DEG * e, c = Math.cos(a), n = Math.sin(a), low = i => (i === 9 ? 5 * o.b.head * q : i < 9 ? 6.4 * W : i < 30 ? 2.8 * W : 3.3 * W); r.down = [c, n, fx, fz];
  for (let i = 0; i < 48; i += 3) { const d = (J[i] - o.x) * fx + (J[i + 2] - o.z) * fz, h = J[i + 1] - o.y, m = d * c + h * n - d; J[i] += m * fx; J[i + 2] += m * fz; J[i + 1] = o.y + Math.max(low(i) * lerp(.4, 1, e), h * c - d * n); }
  J[48] += (fx * 9 + F[2] * 13 * ra) * s; J[50] += (fz * 9 + F[3] * 13 * ra) * s; J[49] = o.y + Math.max(1.6 * q, g0 - .5 * MOVE.g * o.deadT ** 2); const f = smooth(0, .5, u); F[7] *= 1 - f; { const l = Math.hypot(F[6], F[7], F[8]) || 1; F[6] /= l; F[7] /= l; F[8] /= l; } flesh(o, o.caps);
}
