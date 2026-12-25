// ───────────────────────── 人：骨架、步子和各种动作。看到的样子和打得中的范围都从这副骨架来 ─────────────────────────
// 长度单位和游戏一样是英寸。身上的坐标：右、上、前。动作不是录好的，是一步一步算的：脚踩在地上就不动，身子过去了再迈下一步；
// 加速往前倾、急停往回仰、落地往下沉，都用弹簧，所以从一个动作到另一个动作中间总是连着的。
const PARTS = 11, BONES = 20;          // 打得中的有 11 截；骨头 20 根：0 胯 1 腰 2 胸 3 头 4–6 左上臂、小臂、手 7–9 右 10–12 左大腿、小腿、脚 13–15 右 16 枪 17 会晃的挂件 18 左脚趾 19 右脚趾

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
const LIMP = 17, TOES = 18, armOf = b => b.h * .62 + b.w * .38, THIGH = 16.1, SHIN = 15.8, deepOf = b => lerp(1, b.w, .75);
// 靴子：脚跟在脚踝后面 4.4，前脚掌弯折的地方在前面 4.8，脚尖再往前 4.8；脚踝离地 3.6，弯折的地方离地 1.2。
// 脚倾斜 a 度（脚跟抬起来是正的）、脚趾倾斜 p 度时，脚踝离地多高、比平放时往前挪多少，才正好贴着地，而且贴着地的那一头不挪地方
const SOLE = [0, 0], sole = (b, q, a, p) => { const D = deepOf(b) * q, H = b.h * q, s = Math.sin(a * DEG), c = Math.cos(a * DEG); SOLE[0] = Math.max(4.8 * D * s + 2.4 * H * c + 1.2 * H * Math.cos(p * DEG) + Math.max(0, 4.8 * D * Math.sin(p * DEG)), 3.6 * H * c - 4.4 * D * s); SOLE[1] = a >= 0 ? 4.8 * D * (1 - c) + 2.4 * H * s : 3.6 * H * s - 4.4 * D * (1 - c); return SOLE; };

// 两截骨头够一个点：a 到 c，中间那个关节往 p 的方向弯。结果写进 J 的第 i 个；够不着就伸直，c 也挪到够得着的地方。
// N 记着上次往哪边弯，这次只转过去一部分（m），手从胸前举过头顶的时候手肘才不会突然翻到另一边。floor 是中间那个关节最低能到多高，低了就从 (sx, sz) 那一边往上弯；已经在另一边的，不会突然翻过去。lim 是弯的方向这一下最多转多少，转到一半也不会进到地里
function fold(J, i, ax, ay, az, k, l1, l2, px, py, pz, N, o, m, floor = -1e9, sx = 0, sz = 0, lim = 9) {
  const n0 = N[o], n1 = N[o + 1], n2 = N[o + 2]; let P0 = px, P1 = py, P2 = pz;
  if (m < 1) { px = N[o] + (px - N[o]) * m; py = N[o + 1] + (py - N[o + 1]) * m; pz = N[o + 2] + (pz - N[o + 2]) * m; }
  let dx = J[k] - ax, dy = J[k + 1] - ay, dz = J[k + 2] - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const top = (l1 + l2) * .998, low = Math.abs(l1 - l2) + 1;
  if (d > top) { const q = top / d; J[k] = ax + dx * q; J[k + 1] = ay + dy * q; J[k + 2] = az + dz * q; dx *= q; dy *= q; dz *= q; d = top; } const e = Math.max(d, low), ux = dx / d, uy = dy / d, uz = dz / d, a = (l1 * l1 - l2 * l2 + e * e) / (2 * e), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), set = (x, y, z) => { const q = x * ux + y * uy + z * uz; x -= ux * q; y -= uy * q; z -= uz * q; const l = Math.sqrt(x * x + y * y + z * z) || 1; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; }; set(px, py, pz);
  if (floor > -1e8) {
    const at = y => ay + uy * a + y * h, r = Math.sqrt(Math.max(1e-6, 1 - uy * uy)), X = -uy * ux / r, Z = -uy * uz / r; { const y = at(N[o + 1]), e = floor - y; floor = e < -1.5 ? -1e9 : y + (e > 1.5 ? e : (e + 1.5) ** 2 / 6); }          // 离地还有一寸半就慢慢开始抬
    { const q = P0 * ux + P1 * uy + P2 * uz; P0 -= ux * q; P1 -= uy * q; P2 -= uz * q; const l = Math.sqrt(P0 * P0 + P1 * P1 + P2 * P2) || 1; P0 /= l; P1 /= l; P2 /= l; }
    // 太低了：想弯的方向本身够高，就往那边转到刚好够高；不够高，才从旁边往上抬
    const raise = out => {
      if (at(N[o + 1]) >= floor || h < .01) return; const x = N[o], y = N[o + 1], z = N[o + 2];
      if (at(P1) >= floor && x * P0 + y * P1 + z * P2 > -.9) { let p = 0, q = 1; for (let n = 0; n < 8; n++) { const t = (p + q) / 2; set(x + (P0 - x) * t, y + (P1 - y) * t, z + (P2 - z) * t); if (at(N[o + 1]) < floor) p = t; else q = t; } set(x + (P0 - x) * q, y + (P1 - y) * q, z + (P2 - z) * q); return; }
      const w = x * X + y * r + z * Z, n = clamp((floor - ay - uy * a) / h / r, w, 1); let vx = x - X * w, vy = y - r * w, vz = z - Z * w; if (out && vx * (sx + 1.3 * n0) + vy * 1.3 * n1 + vz * (sz + 1.3 * n2) < 0) { vx = -vx; vy = -vy; vz = -vz; } const e = Math.sqrt(Math.max(0, 1 - n * n)) / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1); N[o] = X * n + vx * e; N[o + 1] = r * n + vy * e; N[o + 2] = Z * n + vz * e;
    }; raise(true); if (lim < 3 && turn()) raise(false);
  } else if (lim < 3) turn();
  // 弯的方向一下转得太多：只转 lim 这么多
  function turn() { const q = n0 * ux + n1 * uy + n2 * uz; let a0 = n0 - ux * q, a1 = n1 - uy * q, a2 = n2 - uz * q; const l = Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2); if (l < .2) return false; a0 /= l; a1 /= l; a2 /= l; const c = clamp(a0 * N[o] + a1 * N[o + 1] + a2 * N[o + 2], -1, 1); if (c >= Math.cos(lim)) return false; const b0 = N[o] - a0 * c, b1 = N[o + 1] - a1 * c, b2 = N[o + 2] - a2 * c, m = Math.sqrt(b0 * b0 + b1 * b1 + b2 * b2) || 1, C = Math.cos(lim), S = Math.sin(lim) / m; N[o] = a0 * C + b0 * S; N[o + 1] = a1 * C + b1 * S; N[o + 2] = a2 * C + b2 * S; return true; }
  J[i] = ax + ux * a + N[o] * h; J[i + 1] = ay + uy * a + N[o + 1] * h; J[i + 2] = az + uz * a + N[o + 2] * h;
}
// 弹簧：o[k] 往 to 走，k 越大越快，z 小于 1 会冲过头一点再回来
const spring = (o, k, to, w, z, dt) => { const v = k + 'v'; o[v] += ((to - o[k]) * w * w - 2 * z * w * o[v]) * dt; o[k] += o[v] * dt; };
const toward = (a, b, dt, T) => a + (b - a) * (1 - Math.exp(-dt / T));

class Rig {
  constructor() { this.J = new Float32Array(BONES * 3); this.F = new Float32Array(12); this.N = new Float32Array(12); this.down = null; this.foot = [0, 1].map(() => ({ x: 0, y: 0, z: 0, u: -1, T: .2, rx: 0, ry: 0, rz: 0, vx: 0, vz: 0, qx: 0, qy: 0, qz: 0, lx: 0, ly: 0, lz: 0, tilt: 0, t0: 0, lift: 3, kx: 0, kz: 0, a: 0, rel: 0, r0: 0, sx: 0, sz: 0, id: -9, wait: false, run: false, turn: false, hurry: false, cap: 0, pull: 0, slant: 0, ds: 0, u0: -1, bend: 0 })); this.clear(); }          // a 是脚尖朝哪（世界坐标，度）；slant、bend 是画出来的脚和脚趾倾斜多少
  clear() { Object.assign(this, { dt: -1, wx: 0, wz: 0, ex: 0, ez: 0, ph: 0, sh: 0, yw: null, mx: 0, mz: 0, lat: 0, vx: 0, vz: 0, ax: 0, az: 0, hip: 0, hipv: 0, lx: 0, lxv: 0, lz: 0, lzv: 0, dip: 0, dipv: 0, sag: 0, sl: 0, slv: 0, air: 0, fl: 0, aim: 0, run: 0, jog: 0, step5: 0, share: .5, calm: 0, go: 0, leg: 0, to: 0, ask: -1, yr: 0, spin: 0, hw: null, ref: 0, keep: 0, rest: 9, long: true, back: false, up: true, look: 0, t: Math.random() * 9, tx: 0, txv: 0, tz: 0, tzv: 0 }); }
  // 刚出现、换了地方：两只脚放好，什么惯性都没有
  reset(t) { this.clear(); this.yw = this.hw = t.yaw; this.up = !t.ground; this.air = t.ground ? 0 : 1; for (const s of [0, 1]) { const f = this.foot[s]; this.home(t, s, f); f.y = 0; f.u = -1; f.rel = this.toe(s); f.a = t.yaw + f.rel; f.tilt = f.kx = f.kz = 0; f.qx = f.qy = f.qz = f.ly = 0; f.lx = f.x - t.x; f.lz = f.z - t.z; } }
  // 腿朝着的方向，相对于胸口：站着跟胯走，走起来朝着走的方向。两只脚各在这条线的一边，所以不会绊在一起
  get way() { return this.hip + clamp(this.leg - this.hip, -48, 48) * this.go; }
  // 一只脚该站在哪：站着不动的时候一前一后，走起来就在身子正下方，左右分开
  home(t, s, o) { const b = t.b, q = t.size, a = (t.yaw + this.way) * DEG, w = (s ? 1 : -1) * lerp(5, 4.5, this.go) * b.w * lerp(1, 1.25, t.crouch) * q, f = lerp((s ? -5.4 : 5) * lerp(1, 1.5, t.crouch), 3.5 * t.crouch, this.go) * b.h * q; o.x = t.x + Math.cos(a) * w + Math.sin(a) * f; o.z = t.z + Math.sin(a) * w - Math.cos(a) * f; }
  // 脚尖该朝哪，相对于胸口：站着的时候后脚往外撇一点，走起来朝着走的方向。脚踝和胯拧不了太多，差得多的分两步转过去
  toe(s) { const g = s ? 1 : -1; return this.hip + clamp(lerp(s ? 17 : -7, this.leg + g * 4 - this.hip, this.go), -52, 52); }
  // 往前走一小步的时间
  step(t, dt) {
    const b = t.b, H = b.h * t.size, W = b.w * t.size, v = Math.hypot(t.vx, t.vz), on = t.ground && !t.fly, k = 1 - Math.exp(-dt / .045), c = t.crouch, sliding = t.slide > 0; this.t += dt; if (this.dt >= 0) this.dt += dt;
    // 落地：贴着地的那只脚踩住，还抬着的那只接着迈下去
    if (on && this.up) { this.dipv -= Math.min(420, this.fallV || 0) * .26; for (const s of [0, 1]) { const f = this.foot[s]; f.u = -1; if (!sliding && f.y > 1.8 * H) { f.u = 0; this.lift(s, .12, .6 * H, t); } } } this.up = !on; this.fallV = on ? 0 : Math.max(0, -t.vy);
    this.ax += ((t.vx - this.vx) / dt - this.ax) * k; this.az += ((t.vz - this.vz) / dt - this.az) * k; this.vx = t.vx; this.vz = t.vz;
    // 转身：胸口跟着枪马上转过去，胯和腿慢半拍。一下子转很多（甩枪、回头）就像真人那样脚下轻轻一跳，整个人带着腿转过去，不会拧着，也不会在地上蹭着转
    if (this.yw != null) { const d = wrap180(t.yaw - this.yw); this.spin = this.spin * Math.exp(-dt / .1) + d; const c = d * this.spin > 0 ? clamp(d * smooth(38, 76, Math.abs(this.spin)), -1300 * dt, 1300 * dt) : 0, l = d - c; this.hip = clamp(this.hip - l, -128, 128); this.leg = wrap180(this.leg - l); this.yr += (d / dt - this.yr) * (1 - Math.exp(-dt / .06)); if (c) this.whip(t, c, on && !sliding, H); } this.yw = t.yaw; { const o = Math.abs(this.hip) - 70; if (o > 0) this.hip -= Math.sign(this.hip) * Math.min(o * (1 - Math.exp(-dt / .035)), 1100 * dt); }
    // 走的方向，看的是这零点几秒里大致往哪走。腿朝着走的方向，胸口还对着人；往后退的时候腿朝着反方向，倒着迈
    { const m = 1 - Math.exp(-dt / .055); this.mx += (t.vx - this.mx) * m; this.mz += (t.vz - this.mz) * m; }
    const cy = Math.cos(t.yaw * DEG), sy = Math.sin(t.yaw * DEG), side = this.mx * cy + this.mz * sy, fwd = this.mx * sy - this.mz * cy, sv = Math.hypot(this.mx, this.mz), mv = smooth(35, 130, sv), a = Math.atan2(side, fwd) / DEG, Q = Math.abs(a);
    this.rest = sv > 26 ? 0 : this.rest + dt; if (sv > 26) {
      // 突然往回走：刚才走得久，腿就转过去；一直在快速左右晃，腿就不转，前后倒着小步挪，走得久了再转
      const w = wrap180(t.yaw + a - this.ref); if (Math.abs(w) > 60) { if (Math.abs(w) > 110) this.long = this.keep > .38; this.ref = t.yaw + a; this.keep = 0; } else { this.keep += dt; this.ref += w * (1 - Math.exp(-dt / .15)); }
      const o = a - 180 * (Math.sign(a) || 1), over = x => Math.max(0, Math.abs(x) - 96) * 8, bias = (this.long ? 260 : 26 + 250 * smooth(.34, .5, this.keep)) * (1 - smooth(92, 108, Q)), cf = over(a) + Math.abs(a - this.leg), cb = over(o) + Math.abs(o - this.leg) + bias; if (this.back ? cf < cb - 12 : cb < cf - 12) this.back = !this.back; this.to = this.back ? o : a;
    } else if (this.rest > .16) { this.to = 0; this.long = true; }
    // 差得不多，腿慢慢转过去；差得多（突然往回跑），就像人一样迈开一步转身：往左转先迈左脚，往右转先迈右脚，这一步离地的时候腿和胯才转。没轮到之前先倒着退
    { const n = this.to - this.leg, wide = Math.abs(n) > 60 && on && !sliding && this.go > .3, s = n < 0 ? 0 : 1, f = this.foot[s], p = this.foot[1 - s]; if (wide && f.u >= 0 && f.u < .85 && !f.turn && (p.u < 0 || p.u > .5)) { this.lift(s, .21, Math.max(3, f.lift - f.y * .5), t); f.turn = true; } this.ask = wide && !(f.turn && f.u >= 0) ? s : -1; if (this.ask < 0) this.leg += clamp(n * (1 - Math.exp(-dt / .05)), -1150 * dt, 1150 * dt); }
    this.go = toward(this.go, on ? smooth(12, 80, v) : 0, dt, .07); spring(this, 'sl', sliding && on ? 1 : 0, 24, 1, dt); this.air = toward(this.air, on || t.fly ? 0 : 1, dt, on ? .05 : .075); this.fl = toward(this.fl, t.fly ? 1 : 0, dt, .12); this.run = toward(this.run, on && !sliding ? smooth(200, 245, v) * (1 - c) : 0, dt, .1); this.aim = toward(this.aim, t.aim || 0, dt, .08); this.jog = toward(this.jog, on && !sliding ? smooth(40, 170, v) : 0, dt, .08); this.step5 = toward(this.step5, on && !sliding ? smooth(60, 165, v) * (1 - smooth(190, 245, v)) : 0, dt, .1);
    spring(this, 'hip', this.sl > .5 ? clamp(this.back ? this.to : a, -78, 78) : clamp(this.leg * .62, -56, 56), Math.abs(this.leg * .62 - this.hip) > 30 ? 23 : 16, .9, dt);
    // 重心：加速往前倾，急停往回仰
    const A = Math.hypot(this.ax, this.az), g = A > 2200 ? 2200 / A : 1, lv = .00015 + .00014 * this.run, w = on && !sliding ? 1 : .35; spring(this, 'lx', (this.ax * g * .000036 + t.vx * lv) * w, 17, .62, dt); spring(this, 'lz', (this.az * g * .000036 + t.vz * lv) * w, 17, .62, dt); spring(this, 'dip', 0, 17, .58, dt); spring(this, 'tx', t.vx * .0026, 10, .32, dt); spring(this, 'tz', t.vz * .0026, 10, .32, dt); this.look = toward(this.look, t.look || 0, dt, .09);
    if (!on || sliding) return this.loose(t, dt, sliding && on);
    // 步子：每一步多长看速度，脚在地上待多久看腿有多长。比冲刺还快的时候（刚从高处冲下来、被弹出去）步子不再变大，只会迈得更勤。
    // 走路和横移（每秒五米以下）照着参考录像里横移的人量的：不管快慢每秒都是三步左右，快慢只改步子的大小；慢的时候六成时间踩在地上，快起来四成多，身子不会一蹦一蹦的。gait 是现在有几成按这一套走，冲刺还是大步跑
    const tw = this.lat = toward(this.lat, Math.max(Math.abs(Math.sin(this.leg * DEG)) * .8, this.back ? 1 : 0), dt, .08), gait = 1 - smooth(190, 245, v), S0 = (30 + .5 * Math.min(v, 280) + .12 * Math.max(0, v - 280)) * H * lerp(1, .68, c) * (1 - .13 * tw), S1 = Math.max(v, 28) / lerp(1.5, 1.68, smooth(80, 170, v)) * lerp(1, .74, c), S = lerp(S0, S1, gait), G = lerp(Math.min(S0 * .58, 31 * H) * (1 - .08 * tw), Math.min(S1 * lerp(.62, .45, smooth(50, 165, v)), lerp(40, 26, c) * H), gait), tS = G / Math.max(v, 40), tW = clamp((S - G) / Math.max(v, 1), .19, .5), F = this.foot, cyc = v > 28 || this.rest < .1 && this.on ? Math.max(v, 28) / S : 0;          // 掉头的那一下速度会过零，步子不停
    if (cyc) {
      if (!this.on) { this.on = true; const d = F.map(f => (f.x - t.x) * t.vx + (f.z - t.z) * t.vz); this.ph = d[0] < d[1] ? -1e-6 : .5 - 1e-6; }          // 刚起步：在后面的那只脚先迈
      this.ph += cyc * dt; if (this.ph > 4) { this.ph -= 4; for (const f of F) f.id -= 4; }          // 总的节拍，左脚在整数的时候抬，右脚差半拍。脚被打断了就自己去追节拍，节拍不等脚，这样永远不会一瘸一拐
    } else this.on = false;
    // 身子跟着节拍颠、扭：节拍重新起的时候，身子慢慢跟上，对上之前先不颠（calm），不会一下子上下抖
    this.sh += cyc * dt; { const e = ((this.ph - this.sh) % 1 + 1.5) % 1 - .5; this.sh += e * (1 - Math.exp(-dt / .06)); this.calm = toward(this.calm, 1 - smooth(.05, .25, Math.abs(e)), dt, Math.abs(e) > .1 ? .035 : .16); } if (this.sh > 4) this.sh -= 4;
    const share = cyc ? clamp(tW * cyc, .3, .86) : 0; if (cyc) this.share = toward(this.share, share, dt, .1);          // 一拍里脚在空中的那一份
    // 下一步落在哪：身子前面一点。掉头的时候慢慢改
    { const m = 1 - Math.exp(-dt / .055), q = cyc ? tS * lerp(lerp(.4, .35, this.step5), .55, c) : 0; this.wx += (t.vx - this.wx) * m; this.wz += (t.vz - this.wz) * m; this.ex += (t.vx * q - this.ex) * m; this.ez += (t.vz * q - this.ez) * m; }
    const V = Math.hypot(this.wx, this.wz), nx = V > 1 ? this.wx / V : 0, nz = V > 1 ? this.wz / V : 0, ha = (t.yaw + this.way) * DEG, hx = Math.cos(ha), hz = Math.sin(ha), hip = t.yaw + this.hip, D = deepOf(b) * t.size, lead = clamp(this.yr * .1, -30, 30) * (1 - this.go); this.swing(hip);
    for (const s of [0, 1]) {
      const f = F[s], o = this.o ||= { x: 0, z: 0 }; this.home(t, s, o); const dx = o.x - f.x, dz = o.z - f.z, g = s ? 1 : -1, p = F[1 - s], along = dx * nx + dz * nz, d = Math.hypot(dx, dz), out = ((f.x - t.x) * hx + (f.z - t.z) * hz) * g, toe = this.toe(s) - this.hip, da = Math.abs(wrap180(hip + toe - f.a)), fa = f.a * DEG, fit = v > 1 ? (t.vx * Math.sin(fa) - t.vz * Math.cos(fa)) / v : 0;          // out 是这只脚在自己这一边多远，负的就是跨到另一条腿那边去了；da 是脚尖偏了多少；fit 是脚尖和走的方向合不合，倒着走是负的
      if (f.u < 0) {
        // 踩着：不动，也不原地拧。轮到它了，或者腿不够长了、两腿快绊住了、脚尖偏太多了，就迈一步；另一只脚刚离地的话要等它迈过一半，不然两条腿会并在一起跳。站着的时候离该站的地方太远也挪一步
        const far = cyc ? along > lerp(24, 30, gait) * H || along < -21 * H || Math.abs(dx * nz - dz * nx) > 15 * H || out < -4 * W || da > 50 && this.keep > .05 || f.slant > lerp(51, 66, gait) || f.pull > .5 * H && along > 8 * H : d > 4.6 * H || da > 30, at = cyc ? (this.ph + s * .5) % 1 : 0, id = Math.floor(this.ph + s * .5), due = cyc && at < share * .6 && along > 5 * H && id !== f.id, ok = p.u < 0 || p.u > (cyc ? .45 : .7), turn = this.ask === s && (p.u < 0 || p.u > .5);
        if (turn || (cyc ? (d > lerp(21, lerp(20, 27, smooth(-.5, .4, fit)), gait) * H || f.pull > 1.1 * H || out < -11 * W) && (p.u < 0 || p.u > .12 || p.ry > 1.5 * H) || (far || due) && ok && this.ask < 0 : far && ok)) {
          // 按节拍抬的，落地的时间也按节拍。没轮到它却够不着了：另一只脚站得稳就从这里重新起拍；另一只也在半空，就让那只赶紧落地接住身子，这一只晚半拍再落，两只脚还是一前一后
          let T = da > 60 ? .16 : .24, h = 2.6, cap = 0; if (cyc) { h = lerp(3.4, lerp(13, 8, gait), smooth(70, 250, v)) * lerp(1, .75, c); if (at < share - .2) T = Math.max(.16, (share - at) / cyc); else if (ok) { this.ph = Math.floor(this.ph) + (s ? .5 : 1) + 1e-6; T = tW; } else { p.hurry = true; T = cap = clamp(clamp((1 - p.u) * p.T, .06, .11) + .5 / cyc, .24, .44); const d = share - T * cyc - this.ph - s * .5; this.ph += d - Math.round(d); if (this.ph < 0) { this.ph += 4; f.id += 4; } p.id = Math.floor(this.ph + (1 - s) * .5); } if (turn) T = Math.min(T, .21); } this.lift(s, T, h * H, t); f.turn = turn; f.cap = cap; f.id = Math.floor(this.ph + s * .5);
        } else {
          // 身子过去了脚跟就抬起来，前脚掌还贴着地；倒着走的时候反过来，脚尖翘起来
          const back = cyc ? (t.vx * dx + t.vz * dz) / Math.max(v, 28) : 0, q = smooth(5, 21, back / H); f.tilt = toward(f.tilt, fit > 0 ? q * 46 * fit : q * 20 * fit, dt, f.tilt > q * 46 ? .035 : .02); f.y = f.y > .05 ? toward(f.y, 0, dt, .028) : 0;
          // 胯转得太快，脚踝跟不上了：以前脚掌为轴拧过来
          { const r = f.rel, n = r + clamp(clamp(r * g, -52, 82) * g - r, -850 * dt, 850 * dt); if (n !== r) { const e = f.a * DEG, a = (hip + n) * DEG, B = 4.8 * D; f.x += (Math.sin(e) - Math.sin(a)) * B; f.z -= (Math.cos(e) - Math.cos(a)) * B; f.a = hip + n; f.rel = n; } } continue;
        }
      }
      // 离地的脚跟着身子一起走，从离地时的位置摆到下一步该落的地方。先往后多甩一点，落地前往前多伸一点再收回来，离地和落地的那一下脚相对地面正好不动，不会突然一窜；这两下有上限，所以跑得再快、变向再急，脚也甩不出去。
      // 半路上掉头了，就赶紧把这一步踩下去
      { let T = f.T; if (cyc) T = Math.min(T, Math.max(tW * 1.05, f.cap)); if (this.ask === 1 - s || f.hurry) T = Math.min(T, .1 / (1.001 - f.u)); if (f.u > 0 && f.vx * t.vx + f.vz * t.vz < 0 && Math.hypot(f.vx - t.vx, f.vz - t.vz) > 110) T = Math.min(T, .12 / (1.001 - f.u)); f.T = Math.max(T, f.T * Math.exp(-dt * 9)); }          // 加快也是慢慢加快，不会突然一窜
      const go = f.wait ? 0 : dt / f.T, late = Math.max(0, f.u + go - 1) * f.T; f.wait = false; f.u = Math.min(1, f.u + go); const u = f.u, e = u * u * (3 - 2 * u), i = u * (1 - u) * (1 - u), sway = (A, u) => { const a = clamp(A * 2.718 / (Math.max(v, 20) * f.T), .07, .3); return A * u / a * Math.exp(1 - u / a) * (1 - u) * (1 - u); }, sw = sway(Math.min(V * .028, 6.5) * H, 1 - u) - (f.sx || f.sz ? 0 : sway(Math.min(V * .032, 8) * H, u)); const mx = o.x + this.ex - t.x - f.rx, mz = o.z + this.ez - t.z - f.rz, q = (mx * hx + mz * hz) * (smooth(0, .5, u) - e) * (nz * hx - nx * hz) ** 2 * smooth(50, 110, V); f.x = t.x + f.rx + mx * e + nx * sw + hx * q + f.sx * i; f.z = t.z + f.rz + mz * e + nz * sw + hz * q + f.sz * i;          // 左右的那一部分先走完，从另一只脚旁边过去的时候已经在自己这一边了
      // 脚尖在空中转过去，从胯的正面这边转，不会从背后绕
      f.rel = lerp(f.r0, toe + lead, smooth(0, f.run ? clamp(.14 / f.T, .2, .8) : .8, u)); f.a = hip + f.rel;
      // 从另一只脚旁边迈过去，走自己这一边：两只靴子并排的时候，左右至少隔开一只靴子的位置，斜着的靴子占的地方更宽
      { const q = p.a * DEG, X = Math.cos(q), Z = Math.sin(q), n = f.a * DEG, bx = f.x + Math.sin(n) * 2.6 * D, bz = f.z - Math.cos(n) * 2.6 * D, cx = bx - p.x - Z * 2.6 * D, cz = bz - p.z + X * 2.6 * D, al = Math.abs(cx * Z - cz * X), lat = (cx * X + cz * Z) * g, sn = Math.abs(Math.sin(n - q)), cs = Math.abs(Math.cos(n - q)), rz = 7 * D * (1 + cs) + 2.8 * W * sn, need = (2.8 * W * (1 + cs) + 7 * D * sn + 1.6 * H) * (1 - smooth(rz - 3 * D, rz + 5 * D, al)); let k = Math.max(0, need - lat) * Math.min(1, u * 5);
        // 站着的那条小腿是往前斜的，抬起来的脚从它旁边过的时候，也要隔开一条小腿的位置
        if (this.dt >= 0 && this.dt < .1) { const J = this.J, i = s ? 30 : 39, y = Math.max(1, J[i + 4] - J[i + 7]), at = h => { const e = clamp((f.y + h * H - J[i + 7] + t.y) / y, 0, 1), x = bx - J[i + 6] - (J[i + 3] - J[i + 6]) * e, z = bz - J[i + 8] - (J[i + 5] - J[i + 8]) * e; return [x * Z - z * X, (x * X + z * Z) * g]; }, A = at(1), B = at(6.8), al = A[0] * B[0] < 0 ? 0 : Math.min(Math.abs(A[0]), Math.abs(B[0])), l = Math.min(A[1], B[1]); k = Math.max(k, ((6.2 * W + .6 * H) * (1 - smooth(8.5 * D, 12.5 * D, al)) - l) * Math.min(1, u * 5) * smooth(-2 * W, 1.5 * W, l)); }
        const m = 1 - Math.exp(-dt / .008), z = 320 * dt; f.kx += clamp((X * g * k - f.kx) * m, -z, z); f.kz += clamp((Z * g * k - f.kz) * m, -z, z); f.x += f.kx; f.z += f.kz; }
      // 脚再快也有个头：转身的时候要绕过另一条腿，一帧里不许窜出去一大截
      { const x = f.x - t.x - f.lx, z = f.z - t.z - f.lz, l = Math.sqrt(x * x + z * z), m = 460 * dt; if (l > m) { f.x -= x * (1 - m / l); f.z -= z * (1 - m / l); } }
      f.y = f.ry * (1 - e) + f.lift * (u < .34 ? smooth(0, .34, u) * .6 + Math.sin(u / .34 * Math.PI / 2) * .4 : Math.cos((u - .34) / .66 * Math.PI / 2) ** 1.25);
      { const E = -13 * clamp((this.mx * Math.sin(f.a * DEG) - this.mz * Math.cos(f.a * DEG)) / 110, -1, 1); f.tilt = u < .7 ? lerp(f.t0 * lerp(1, 1.15, smooth(0, .2, u)), E, smooth(.12, .7, u)) : lerp(E, 0, smooth(.7, 1, u)); } if (u >= 1) { f.x -= t.vx * late; f.z -= t.vz * late; f.u = -1; f.y = 0; f.tilt = 0; f.turn = false; if (v > 60) t.stomp = (t.stomp || 0) + 1; }
    }
    // 记下脚相对身子动得多快：跳起来、滑出去的时候从这个速度接着动
    for (const f of F) { const x = f.x - t.x, z = f.z - t.z, q = Math.min(1, dt / .03); f.qx += ((x - f.lx) / dt - f.qx) * q; f.qy += ((f.y - f.ly) / dt - f.qy) * q; f.qz += ((z - f.lz) / dt - f.qz) * q; f.lx = x; f.ly = f.y; f.lz = z; }
  }
  // 整个人转过去 c 度，两只脚跟着绕身子转
  whip(t, c, hop, H) { const C = Math.cos(c * DEG), S = Math.sin(c * DEG); if (this.hw != null) this.hw += c; for (const s of [0, 1]) { const f = this.foot[s], x = f.x - t.x, z = f.z - t.z; f.x = t.x + x * C - z * S; f.z = t.z + x * S + z * C; f.a += c; if (f.u < 0) { if (hop) this.lift(s, .17, 2.8 * H, t); continue; } for (const [a, b] of [['rx', 'rz'], ['sx', 'sz'], ['kx', 'kz']]) { const x = f[a], z = f[b]; f[a] = x * C - z * S; f[b] = x * S + z * C; } } }
  // 胯转了多少，脚相对于胯的角度（rel）就反过来变多少。一直接着算，越过正后方的时候才不会突然翻到另一边
  swing(h) { const d = this.hw == null ? 0 : wrap180(h - this.hw); this.hw = h; for (const f of this.foot) { f.rel -= d; f.r0 -= d; } }
  lift(s, T, h, t) { const f = this.foot[s]; f.u0 = f.u; f.kx = f.kz = 0; f.rx = f.x - t.x; f.rz = f.z - t.z; f.ry = f.y; f.vx = t.vx; f.vz = t.vz; f.sx = f.u < 0 ? 0 : f.qx * T; f.sz = f.u < 0 ? 0 : f.qz * T; const l = Math.hypot(f.sx, f.sz), k = l > 60 ? 60 / l : 1; f.sx *= k; f.sz *= k; f.u = 0; f.wait = true; f.run = this.on; f.T = T; f.lift = h; f.t0 = f.slant + (f.u0 < 0 ? clamp(f.ds, 0, 900) * Math.max(0, this.dt) : 0); f.r0 = f.rel; f.turn = f.hurry = false; f.cap = 0; }          // sx、sz：在半空中改主意的，从原来的快慢接着动
  // 脚不在地上：跳起来、滑铲、飞着的时候，两只脚跟着身子走，像有弹簧拉着一样摆到该在的地方，有惯性，不会一下子到位。L 是离胯多远（右、上、前），上是鞋底最低的地方离身子底下多高
  loose(t, dt, slide) {
    this.on = false; this.wx = t.vx; this.wz = t.vz; this.ex = this.ez = 0; const b = t.b, q = t.size, h = t.yaw + this.hip, a = (this.swing(h), h * DEG), cy = Math.cos(a), sy = Math.sin(a), up = clamp(t.vy / 300, -1, 1), kick = Math.sin(this.t * 3.1) * 2.2, w = slide ? 21 : 19, e = Math.exp(-w * dt);
    for (const s of [0, 1]) { const f = this.foot[s], g = s ? 1 : -1, L = slide ? (s ? [5.5, 0, 7] : [-3.4, .6, 27]) : t.fly ? [g * 4.6, 1.4 + g * 1.6, -7 + kick * g] : s ? [4.8, 2.6 + 2.6 * up, -9 - 3 * up] : [-4.8, 8.6 + 3 * up, 7 + 2 * up], x = L[0] * b.w * q, y = L[1] * b.h * q, z = L[2] * b.h * q; f.u = -1; for (const [l, q, to] of [['lx', 'qx', cy * x + sy * z], ['lz', 'qz', sy * x - cy * z], ['ly', 'qy', y]]) { const d = f[l] - to, j = (clamp(f[q], -330, 330) + w * d) * dt; f[l] = to + (d + j) * e; f[q] = (clamp(f[q], -330, 330) - w * j) * e; } if (f.ly < 0) f.ly = 0; f.x = t.x + f.lx; f.y = f.ly; f.z = t.z + f.lz; f.tilt = toward(f.tilt, slide ? (s ? 6 : -28) : 38 - 14 * up * g, dt, .07); f.rel = toward(f.rel, g * 6, dt, .09); f.a = h + f.rel; }
  }
  // 关节在哪。结果在 J 里，每根骨头的起点；F 里是胯、胸的朝向和枪口方向
  solve(t) {
    const J = this.J, b = t.b, q = t.size, H = b.h * q, W = b.w * q, c = smooth(0, 1, t.crouch), sl = this.sl, air = this.air, fl = this.fl, gp = t.grip || 0, on = this.go, beat = on * this.calm, P2 = Math.PI * 2, run = this.run, F = this.F, act = t.act || null, aw = act ? act.w : 0, km = this.dt < 0 ? 1 : 1 - Math.exp(-this.dt / .035), ks = this.dt < 0 ? 1 : 1 - Math.exp(-this.dt / .05); this.dt0 = this.dt; this.dt = 0;
    const sway = Math.sin(this.sh * P2) * 5 * beat, ha = (t.yaw + this.hip + sway) * DEG, hc = Math.cos(ha), hs = Math.sin(ha), ca = (t.yaw - this.hip * .1 - Math.sin(this.sh * P2) * lerp(.5, 4, run) * beat + (act ? act.g('body', 2) * aw : 0)) * DEG, cc = Math.cos(ca), cs = Math.sin(ca);
    // 胯：蹲下去低一截，滑铲更低；跑的时候一步一颠，走路和横移是踩着的腿直起来的那一下最高、两腿分开的时候最低，一共差四厘米；腿够不着地就再低一点
    const bob = (Math.cos((this.sh - .5 - this.share * .5) * 2 * P2) * .85 * this.step5 - Math.cos((this.sh - .84) * 2 * P2) * lerp(.35, 1.25, run) * (1 - this.step5)) * beat * (1 - air), breath = Math.sin(this.t * 1.7) * .22 * (1 - on), hy0 = lerp(35.5 - 17.6 * c, 11.5, sl) * H, back = (3.4 * c * (1 - sl) + 1.2 * run) * H;
    // low：大腿根比站得笔直时低多少。膝盖一直留着一点弯，走起来才不会一下绷直一下弹开；上半身只跟着降一部分，头的高低和以前差不多。蹲着的时候反过来高一点，膝盖才不会压进地里
    const low = (lerp(.5, lerp(3.3, 2.5, this.step5), this.jog) * (1 - c) - 3 * c) * (1 - sl) * (1 - air) * (1 - fl) * H, sunk = Math.max(0, low - .8 * H); let hy = hy0 + (bob + breath) * H + clamp(this.dip, -8, 3) * H * (1 - sl); const wob = Math.sin(this.sh * P2) * lerp(.3, .9, run) * W * beat + (act ? act.g('sway') * aw * W : 0), px = t.x - cs * back + hc * wob, pz = t.z + cc * back + hs * wob, reach = (THIGH + SHIN) * H * .98, kneeY = (b.id === 'big' ? 5.9 : 5.2) * deepOf(b) * q, rear = 3.6 * c * (1 - sl) * (1 - air) * H, lx = px - Math.sin((t.yaw + this.way) * DEG) * rear, lz = pz + Math.cos((t.yaw + this.way) * DEG) * rear; let need = 0;          // rear：蹲着的时候屁股往后坐，脚在身子前面，膝盖才有地方放
    // 脚：脚跟抬多高、脚尖翘多高，正好让腿够得着；还不够，胯再低一点。这样踩着的脚永远留在原地
    for (const s of [0, 1]) {
      const f = this.foot[s], g = s ? 1 : -1, fa = f.a * DEG, fx = Math.sin(fa), fz = -Math.cos(fa), hx = lx + hc * 4.1 * g * W - f.x, hz = lz + hs * 4.1 * g * W - f.z, y = hy - low - .3 * H - f.y, firm = this.up || sl > .5 ? 0 : (f.u < 0 ? 1 : Math.max(smooth(.72, 1, f.u), 1 - smooth(0, .14, f.u))) * (1 - smooth(0, .4, sl)), over = hx * fx + hz * fz, ahead = over > 0; let a = f.tilt;
      const gap = e => { sole(b, q, e, Math.min(0, e)); return Math.hypot(Math.hypot(hx - fx * SOLE[1], hz - fz * SOLE[1]), y - SOLE[0]) - reach; };
      // 蹲着走的时候脚落在身子后面，膝盖会往地里压：脚跟再抬高一点，膝盖就不用往外撇
      const kneel = e => { const d = gap(e) + reach, D = Math.hypot(hx - fx * SOLE[1], hz - fz * SOLE[1]); return kneeY - (hy - low + f.y + SOLE[0]) / 2 + Math.sqrt(Math.max(0, (THIGH * H) ** 2 - d * d / 4)) * D / d; };
      // 从 a 往 z 那头找，正好够的那个角度。一直减半，算出来的角度是连着变的，脚不会一格一格地跳
      const find = (g, z) => { if (g(a) <= 0) return a; if (g(z) >= 0) return z; let p = a, q = z; for (let n = 0; n < 9; n++) { const m = (p + q) / 2; if (g(m) > 0) p = m; else q = m; } return q; };
      const most = lerp(Math.max(a, 40 * this.step5), ahead ? Math.max(a, 58 + 12 * this.step5) : Math.min(a, -22), smooth(0, 7 * H, Math.abs(over)));          // 最多能踮多高：身子往脚尖那边走最高，往旁边走是蹬地，往脚跟那边走就翘脚尖
      if (firm) { let e = find(gap, most); if (ahead && c > .3) e = Math.max(e, lerp(a, find(kneel, 60), smooth(.3, .8, c) * smooth(1 * H, 7 * H, over))); a = lerp(a, e, firm); const low = (x, z) => Math.sqrt(Math.max(9 * H * H, reach * reach - x * x - z * z)) + SOLE[0] - y; if (f.u > .9 && gap(a) > 0) need = Math.min(need, low(hx - fx * SOLE[1], hz - fz * SOLE[1]) * smooth(.9, 1, f.u)); if (f.u < 0) { if (gap(a) > 0) need = Math.min(need, low(hx - fx * SOLE[1], hz - fz * SOLE[1])); const n = Math.max(0, this.dt0); sole(b, q, most, Math.min(0, most)); f.pull = Math.max(0, -low(hx + t.vx * n - fx * SOLE[1], hz + t.vz * n - fz * SOLE[1])); } else f.pull = 0; } else f.pull = 0;
      // 刚离地的脚：腿够不着就被腿带着走，不会把腿绷得笔直，膝盖才不会一下弹开
      if (f.u >= 0 && f.u < .6 && !this.up && sl < .5) { sole(b, q, a, Math.min(0, a)); const x = hx - fx * SOLE[1], z = hz - fz * SOLE[1], h = y + this.sag - SOLE[0], D = Math.sqrt(x * x + z * z), m = Math.sqrt(Math.max(1, reach * reach - h * h)); if (D > m) { const k = (1 - m / D) * (1 - smooth(.3, .6, f.u)); f.x += x * k; f.z += z * k; } }
      if (this.dt0 > 0) f.ds = (a - f.slant) / this.dt0; f.slant = a; f.bend = a < 0 ? a : f.u < 0 && !this.up && sl < .5 ? 0 : a * .8 * smooth(0, 3 * H, f.y);
    }
    this.sag += (Math.max(need, -7 * H) - this.sag) * (this.dt0 < 0 ? 1 : need < this.sag ? 1 - Math.exp(-this.dt0 / .012) : ks); hy += this.sag;
    // 身子往上的方向：重心的偏移，加上蹲着、跑着往前倾，滑铲往后仰
    const pit = 9 * c * (1 - sl) + 7 * run + 5 * air + 13 * fl - 27 * sl, tp = Math.sin(pit * DEG) + (act ? Math.tan(act.g('body') * aw * DEG) : 0), lean = act ? Math.sin(act.g('body', 1) * aw * DEG) : 0; let ux = this.lx + cs * tp + cc * lean, uz = this.lz - cc * tp + cs * lean, uy = 1; const l = Math.sqrt(ux * ux + 1 + uz * uz); ux /= l; uy /= l; uz /= l; const y0 = t.y + hy - sunk, at = (i, h, r, f) => { J[i] = px + ux * h + cc * r + cs * f; J[i + 1] = y0 + uy * h; J[i + 2] = pz + uz * h + cs * r - cc * f; };
    // 51–53 是腰的根，命中范围从这里算
    J[0] = lx; J[1] = t.y + hy - low; J[2] = lz; J[51] = px; J[52] = y0; J[53] = pz; at(3, 5 * H, 0, 0); at(6, 10.5 * H, 0, 0); at(9, 22.2 * H, 0, .4 * H + 1.2 * c * H);
    // 挨了一枪：越往上晃得越多
    const jx = t.jx || 0, jz = t.jz || 0; if (jx || jz) for (const [i, k] of [[3, .15], [6, .45], [9, 1]]) { J[i] += jx * k; J[i + 2] += jz * k; }
    const jk = jx || jz ? .72 : 0; at(12, 17.8 * H, -9.5 * W, 0); at(21, 17.8 * H, 9.5 * W, 0); if (jk) for (const i of [12, 21]) { J[i] += jx * jk; J[i + 2] += jz * jk; }
    // 枪：平时端在胸前，瞄准时举到眼前，冲刺时斜抱着，抓着绳子的时候先放下。(r, u, f) 是握把在胸口坐标里的位置，d 是枪口方向
    const aim = this.aim * (1 - gp) * (1 - run), sw = Math.sin(this.sh * P2) * this.calm, lk = clamp(this.look, -60, 60), gr = lerp(lerp(3.6, 5, aim), 6.2 + sw * 1.6, run), gu = lerp(lerp(10.4, 19.6, aim), 8.6 + Math.abs(sw) * 1.2, run) + breath, gf = lerp(lerp(10.6, 9.4, aim), 9, run), ld = (t.load || 0) * (1 - gp), lt = t.loadT || 0, dy = (lerp(lerp(-24, 0, aim), -62 + sw * 7, run) + ld * lerp(-12, 34, run)) * DEG, dp = (lerp(lerp(-13 + lk * .4, lk, aim), 9 + sw * 3, run) + ld * 24) * DEG, A = armOf(b) * q;
    { const p = ca + dy, cd = Math.cos(dp), gx = Math.sin(p) * cd, gy = Math.sin(dp), gz = -Math.cos(p) * cd, K = J, k = 48; K[k] = px + ux * gu * H + cc * gr * W + cs * gf * A + jx * .6; K[k + 1] = y0 + uy * gu * H; K[k + 2] = pz + uz * gu * H + cs * gr * W - cc * gf * A + jz * .6; F[6] = gx; F[7] = gy; F[8] = gz;
      // 抓着绳子的时候，枪背在背上
      if (gp) { const bx = px + ux * 13 * H + cc * 3.4 * W - cs * 9.6 * A, by = y0 + uy * 13 * H, bz = pz + uz * 13 * H + cs * 3.4 * W + cc * 9.6 * A; K[k] += (bx - K[k]) * gp; K[k + 1] += (by - K[k + 1]) * gp; K[k + 2] += (bz - K[k + 2]) * gp; F[6] = lerp(gx, -cc * .34, gp); F[7] = lerp(gy, -.94, gp); F[8] = lerp(gz, -cs * .34, gp); }
      const hold = 10.4 * q, rx = Math.cos(p), rz = Math.sin(p); K[27] = K[k] - gx * 1.2 * q; K[28] = K[k + 1] - 1.4 * q; K[29] = K[k + 2] - gz * 1.2 * q; K[18] = K[k] + gx * hold - rx * .6 * q; K[19] = K[k + 1] + gy * hold - .9 * q; K[20] = K[k + 2] + gz * hold - rz * .6 * q;
      // 换弹：左手在弹匣和腰上的弹药包之间来回，一趟一秒左右
      if (ld > .01) { const m = .5 - .5 * Math.cos(Math.max(0, lt - .12) * TAU / 1.05), a = [K[k] + gx * 5 * q - rx * 1.5 * q, K[k + 1] + gy * 5 * q - 4.2 * q, K[k + 2] + gz * 5 * q - rz * 1.5 * q], b = [px + ux * 2 * H - cc * 7.5 * W + cs * 3 * H, y0 + 2 * H, pz + uz * 2 * H - cs * 7.5 * W - cc * 3 * H]; for (let i = 0; i < 3; i++) K[18 + i] += (lerp(a[i], b[i], m) - K[18 + i]) * ld; } }
    if (t.bare > .001 && gp < 1) bareArms(t, J, t.bare * (1 - gp), px, y0, pz, ux, uy, uz, cc, cs, H, W, A, sw, run, on, lk);
    if (gp) for (const [i, g, e] of [[18, -1, 0], [27, 1, 5]]) { const x = px + cc * 1.5 * g * W + cs * 7 * H, y = y0 + (39.5 + e) * H, z = pz + cs * 1.5 * g * W - cc * 7 * H; J[i] += (x - J[i]) * gp; J[i + 1] += (y - J[i + 1]) * gp; J[i + 2] += (z - J[i + 2]) * gp; }
    this.gu = null; this.hy = this.hp = this.hr = 0; if (act) { mimic(this, act, px, y0, pz, ux, uy, uz, cc, cs, H, W, A, q); this.hy = act.g('head') * aw; this.hp = act.g('head', 1) * aw; this.hr = act.g('head', 2) * aw; }
    for (const [i, g] of [[12, -1], [21, 1]]) { let r = g * .8, u = lerp(-.75, .2, gp), f = -.25; if (act) { const k = g < 0 ? 'le' : 're'; r = lerp(r, act.g(k), aw); u = lerp(u, act.g(k, 1), aw); f = lerp(f, act.g(k, 2), aw); } fold(J, i + 3, J[i], J[i + 1], J[i + 2], i + 6, 11 * A, 11.4 * A, cc * r + cs * f, u, cs * r - cc * f, this.N, g < 0 ? 0 : 3, km); }
    // 腿：脚踝在脚印上面；膝盖朝着脚尖那边，稍微往外，不会和脚尖拧着，也不会低到地里去
    for (const s of [0, 1]) { const f = this.foot[s], i = s ? 39 : 30, w = 4.1 * (s ? 1 : -1) * W, fa = f.a * DEG, fx = Math.sin(fa), fz = -Math.cos(fa); sole(b, q, f.slant, f.bend); J[i] = lx + hc * w; J[i + 1] = J[1] - .3 * H; J[i + 2] = lz + hs * w; J[i + 6] = f.x + fx * SOLE[1]; J[i + 7] = t.y + f.y + SOLE[0]; J[i + 8] = f.z + fz * SOLE[1]; }
    // 两条腿中间隔着一个看不见的面，朝着腿的方向：膝盖各在自己那一边，靠得太近就往外撇开一点
    const wa = t.yaw + this.way, X = Math.cos(wa * DEG), Z = Math.sin(wa * DEG), mid = ((J[30] + J[36] + J[39] + J[45]) * X + (J[32] + J[38] + J[41] + J[47]) * Z) / 4;
    for (const s of [0, 1]) {
      const f = this.foot[s], g = s ? 1 : -1, i = s ? 39 : 30, fa = f.a * DEG, fx = Math.sin(fa), fz = -Math.cos(fa), hr = this.hip - this.way + sway, L = Math.hypot(J[i + 6] - J[i], J[i + 7] - J[i + 1], J[i + 8] - J[i + 2]), h = Math.sqrt(Math.max(1, (THIGH * H) ** 2 - L * L / 4)), at = (((J[i] + J[i + 6]) * X + (J[i + 2] + J[i + 8]) * Z) / 2 - mid) * g;
      // 膝盖像合页，轴是横着的：腿往后甩的时候膝盖朝下，往前抬的时候朝上，永远不会反着弯
      const o = Math.max((hr + clamp(f.rel - sway, -80, 80) * .95) * g + lerp(5, s ? 12 : 19, c), sl > .5 ? -90 : Math.asin(clamp((3.5 * W - at) / h, -1, .8)) / DEG), e = (wa + o * g) * DEG, ux = (J[i + 6] - J[i]) / L, uy = (J[i + 7] - J[i + 1]) / L, uz = (J[i + 8] - J[i + 2]) / L, Se = Math.sin(e), Ce = Math.cos(e); fold(J, i + 3, J[i], J[i + 1], J[i + 2], i + 6, THIGH * H, SHIN * H, -Se * uy, Se * ux - Ce * uz, Ce * uy, this.N, s ? 9 : 6, km, this.up || this.dt0 === 0 ? -1e9 : t.y + kneeY, X * g * (1 + 1.5 * sl), Z * g * (1 + 1.5 * sl), this.dt0 < 0 ? 9 : 1500 * DEG * this.dt0);
      // 脚趾从哪里开始弯
      const S = Math.sin(f.slant * DEG), C = Math.cos(f.slant * DEG), D = deepOf(b) * q, A = 4.8 * D * C - 2.4 * H * S, k = (TOES + s) * 3; J[k] = J[i + 6] + fx * A; J[k + 1] = J[i + 7] - 4.8 * D * S - 2.4 * H * C; J[k + 2] = J[i + 8] + fz * A;
    }
    F[0] = hc; F[1] = hs; F[2] = cc; F[3] = cs; F[4] = lk; F[9] = ux; F[10] = uy; F[11] = uz; return J;
  }
}
// 没端着枪的两只手在哪：[右, 上, 前]，胸口的坐标，先右手后左手。站着的时候松松地放着，跑起来前后摆；挥出去是从右上往左下抡，两只手都有东西的轮流来
const BARE = { none: [[8.4, 2.6, 5], [8.4, 2.6, 4.2]], bat: [[8.2, 6.6, 8.6], [8.6, 3, 4.4]], claw: [[8.8, 9.6, 10.6], [8.6, 3.4, 4.8]], kunai: [[8.8, 9.6, 10.6], [8.6, 3.4, 4.8]], twin: [[9.6, 7.4, 9], [9.6, 7.4, 9]], glove: [[6.6, 11, 9.6], [6.4, 11.6, 11]], reader: [[5.6, 10.4, 11.4], [8.4, 3.4, 4.6]] };
const JAB = [[0, 0, 0, 0], [.1, 3.4, 6.4, -3.4], [.2, -7, .6, 8.6], [.29, -11, -4, 5], [.5, 0, 0, 0]], JABT = .5;
// 正挥着：往外伸了几成
const jabOf = t => { const u = t.jab ?? 9; return u >= JABT ? 0 : smooth(.05, .16, u) * (1 - smooth(.28, JABT, u)); };
function bareArms(t, J, w, px, y0, pz, ux, uy, uz, cc, cs, H, W, A, sw, run, on, lk) {
  const P = BARE[t.mel?.[0]] || BARE.none, u = t.jab ?? 9; let j = null; if (u < JABT) { let i = 1; while (JAB[i][0] < u) i++; const a = JAB[i - 1], b = JAB[i], k = smooth(a[0], b[0], u); j = [1, 2, 3].map(n => lerp(a[n], b[n], k)); } const both = t.mel && KIND[t.mel[0]].two, turn = both && (t.jabN || 0) % 2 === 0;
  for (const s of [0, 1]) { const g = s ? -1 : 1, i = s ? 18 : 27, z = sw * g, hit = j && s === +turn ? j : null, m = hit ? .25 : 1; let r = P[s][0], h = P[s][1] + lk * .04, f = P[s][2]; r = lerp(r, 7.4, run * .7); h += (on * .5 * z + run * (2.4 + 3.6 * Math.max(0, z))) * m; f = lerp(f, 4.6, run) + (on * 1.6 * z + run * 6.4 * z) * m; if (hit) { r += hit[0]; h += hit[1]; f += hit[2]; } r *= g; const X = [px + ux * h * H + cc * r * W + cs * f * A, y0 + uy * h * H, pz + uz * h * H + cs * r * W - cc * f * A]; for (let n = 0; n < 3; n++) J[i + n] = lerp(J[i + n], X[n], w); }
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
  const up = dir(2, 0), hf = turn([F[1], 0, -F[0]]), cf = turn([F[3], 0, -F[2]]), mid = [hf[0] + cf[0], hf[1] + cf[1], hf[2] + cf[2]], cu = dir(3, 1); put(0, up, hf); put(1, up, mid); put(2, cu, cf); const p = (F[4] * .55 + (r.hp || 0)) * DEG, cp = Math.cos(p), sp = Math.sin(p), hy = (r.hy || 0) * DEG, hr = Math.sin((r.hr || 0) * DEG), hC = F[2] * Math.cos(hy) - F[3] * Math.sin(hy), hS = F[3] * Math.cos(hy) + F[2] * Math.sin(hy); put(3, turn([F[9] * .45 - hS * sp + hC * hr, r.hp ? cp : 1, F[11] * .45 + hC * sp + hS * hr]), turn([hS * cp, sp, -hC * cp]));
  for (const [i, n] of [[4, 0], [7, 3]]) { const f = turn([-N[n], -N[n + 1], -N[n + 2]]), u = dir(i, i + 1), w = dir(i + 1, i + 2); put(i, u, f); const R = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], g = [w[1] * R[2] - w[2] * R[1], w[2] * R[0] - w[0] * R[2], w[0] * R[1] - w[1] * R[0]]; put(i + 1, w, g); put(i + 2, w, g); }
  for (const [i, n, s] of [[10, 6, 0], [13, 9, 1]]) { const f = turn([N[n], N[n + 1], N[n + 2]]), u = dir(i, i + 1), w = dir(i + 1, i + 2); put(i, u, f); const R = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; put(i + 1, w, [w[1] * R[2] - w[2] * R[1], w[2] * R[0] - w[0] * R[2], w[0] * R[1] - w[1] * R[0]]); const h = r.foot[s].a * DEG, x = Math.sin(h), z = -Math.cos(h); for (const [j, e] of [[i + 2, r.foot[s].slant * DEG], [TOES + s, r.foot[s].bend * DEG]]) { const c = Math.cos(e), k = Math.sin(e); put(j, turn([x * k, c, z * k]), turn([x * c, -k, z * c])); } }
  put(16, r.gu || [-F[6] * F[7], 1 - F[7] * F[7], -F[8] * F[7]], [F[6], F[7], F[8]], t.gunL || 1); const c = cu, l = Math.hypot(...c) || 1; put(LIMP, [c[0] / l + r.tx, c[1] / l, c[2] / l + r.tz], cf); return out;
}
// 倒下去的时候，朝向跟着整个人一起转。D 是转了多少、往哪边倒
const tip = (D, v) => { if (!D) return v; const [c, n, fx, fz] = D, d = v[0] * fx + v[2] * fz, h = v[1], m = d * c + h * n - d; return [v[0] + m * fx, h * c - d * n, v[2] + m * fz]; };
// 骨架 → 打得中的 11 截：头、胸、腰、两只手臂、两条腿。每截两头的位置、粗细、部位（0 头 1 身 2 腿）
function flesh(t, out) {
  const r = t.rig, J = r.J, F = r.F, b = t.b, q = t.size, H = b.h * q, W = b.w * q, D = r.down; let n = 0;
  const put = (ax, ay, az, bx, by, bz, r, g) => { out[n++] = ax; out[n++] = ay; out[n++] = az; out[n++] = bx; out[n++] = by; out[n++] = bz; out[n++] = r; out[n++] = g; }, seg = (i, k, r, g) => put(J[i], J[i + 1], J[i + 2], J[k], J[k + 1], J[k + 2], r, g), dir = (a, c) => { const x = J[a] - J[c], y = J[a + 1] - J[c + 1], z = J[a + 2] - J[c + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };
  const [hx, hy, hz] = tip(D, [F[3] * .6, 5.8, -F[2] * .6]), [ix, iy, iz] = tip(D, [F[3] * .6, 7.8, -F[2] * .6]); put(J[9] + hx * H, J[10] + hy * H, J[11] + hz * H, J[9] + ix * H, J[10] + iy * H, J[11] + iz * H, 5.2 * b.head * q, 0);
  const u = dir(6, 51), v = dir(9, 6), low = a => [J[51] + u[0] * a * H, J[52] + u[1] * a * H, J[53] + u[2] * a * H]; put(...low(7.6), J[6] + v[0] * 6.9 * H, J[7] + v[1] * 6.9 * H, J[8] + v[2] * 6.9 * H, 8.4 * W, 1); put(...low(-.4), ...low(5.6), 7.4 * W, 1);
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
  const e = u < .82 ? (u / .82) ** 2.1 : 1 - .045 * Math.sin((u - .82) / .18 * Math.PI), a = 87 * DEG * e, c = Math.cos(a), n = Math.sin(a), low = i => (i === 51 ? 6.4 * W : i === 9 ? 5 * o.b.head * q : i < 9 ? 6.4 * W : i < 30 ? 2.8 * W : i < 48 ? 3.3 * W : 1.2 * H); r.down = [c, n, fx, fz];
  for (let i = 0; i < BONES * 3; i += 3) { if (i === 48) continue; const d = (J[i] - o.x) * fx + (J[i + 2] - o.z) * fz, h = J[i + 1] - o.y, m = d * c + h * n - d; J[i] += m * fx; J[i + 2] += m * fz; J[i + 1] = o.y + Math.max(low(i) * lerp(.4, 1, e), h * c - d * n); }
  J[48] += (fx * 9 + F[2] * 13 * ra) * s; J[50] += (fz * 9 + F[3] * 13 * ra) * s; J[49] = o.y + Math.max(1.6 * q, g0 - .5 * MOVE.g * o.deadT ** 2); const f = smooth(0, .5, u); F[7] *= 1 - f; { const l = Math.hypot(F[6], F[7], F[8]) || 1; F[6] /= l; F[7] /= l; F[8] /= l; } flesh(o, o.caps);
}
