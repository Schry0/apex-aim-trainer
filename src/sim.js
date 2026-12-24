// ───────────────────────── 模拟层：视角、辅助瞄准、后坐力、枪械、弹道、移动、靶子 ─────────────────────────
// 约定：x 右、y 上、z 朝后（正前方是 -z）；yaw 向右为正，pitch 向上为正，单位都是度。

// ── 视野 ──
// 游戏里的视野数值是 4:3 的水平视野，先乘 fovScale 再换算成垂直视野。游戏的滑块到 110 为止，再往上要靠启动项：玩家说的 120 就是 +cl_fovScale 1.7，也是游戏允许的最大值
const fovScale = f => (f <= 110 ? (11 * f + 30) / 800 : 1.55 + (f - 110) * .015), fovOf = s => (s <= 1.55 ? (800 * s - 30) / 11 : 110 + (s - 1.55) / .015);
const vfov = h43 => 2 * Math.atan(Math.tan(h43 * DEG / 2) * .75) / DEG;
// 画面比例。上下看到的范围和比例无关，左右随比例变宽变窄。realFov 是实际看到的 [左右, 上下] 度数
const ASPECT = { '16:9': 16 / 9, '16:10': 1.6, '4:3': 4 / 3 }, realFov = (f, asp) => { const v = vfov(70 * fovScale(f)); return [2 * Math.atan(Math.tan(v * DEG / 2) * asp) / DEG, v]; };
const zoomScale = fov => Math.tan(fov * DEG / 2) / Math.tan(30 * DEG);   // 相对 1 倍镜的转速缩放
const gunFov = (w, o) => (o.fov ?? w.fov ?? CLS[w.c].fov);

// ── 鼠标 ──
// 每个计数转 0.022° × 灵敏度。开镜再乘“开镜视野 ÷ 腰射视野”（都取半角的正切，按玩家的视野设置算），倍率 1.0 时准星附近的手感和腰射一致
const MOUSE_YAW = .022, mouseMul = (S, optic) => (S.mousePer ? S.mouseMul[optic.key] : S.mouseAds);
const sight = (S, fov) => { const k = fovScale(S.fov) * DEG / 2; return Math.tan(fov * k) / Math.tan(70 * k); }, mouseZoom = (S, optic, fov) => mouseMul(S, optic) * sight(S, fov);
// 触屏滑动：开镜时也按视野折算，再乘开镜的百分比
const touchMul = (S, optic) => (S.tPer ? S.tMul[optic.key] : S.tAds) / 100, touchZoom = (S, optic, fov) => touchMul(S, optic) * sight(S, fov);
// 陀螺仪：手机转一度，视角转几度。z 是开镜进度；只在开镜时用的，不开镜就是 0，开镜时慢慢接上
const gyroMul = (S, fov, z) => S.gSens / 100 * lerp(S.gyro === 'on' ? 1 : 0, (S.gyro === 'on' ? S.gAds / 100 : 1) * sight(S, fov), z);
// 转一圈鼠标要移动多少厘米，z 是开镜后的系数
const mouseCm = (S, z = 1) => 360 / (MOUSE_YAW * S.mouse * z * S.dpi) * 2.54;

// ── 灵敏度：把当前设置折算成一组"度/秒" ──
function resolveSens(S, optic) {
  const k = optic.key, zs = k ? zoomScale(optic.fov) : 1;
  if (S.sensMode === 'alc') {
    const a = S.alc, m = (a.perOptic ? a.mul[k] : 1) * zs;
    return { hip: [a.yaw, a.pitch, a.exYaw, a.exPitch, a.time / 100, a.delay / 100], ads: [a.aYaw * m, a.aPitch * m, a.aExYaw * m, a.aExPitch * m, a.aTime / 100, a.aDelay / 100], p: 1 + a.curve / 10, dz: a.dz / 100, outer: a.outer / 100, mul: a.perOptic ? a.mul[k] : 1, zs };
  }
  const hip = SENS.hip[S.look - 1], base = { hip, p: CURVES[S.curve].p, dz: DZ_LOOK[S.dzLook].v, outer: OUTER_DEFAULT, zs };
  if (S.sensMode === 'bug') {
    // bug 灵敏度：数字灵敏度 4-1 / 4-2 / 4-3 打底，自定义视角控制已关闭，但其中的每倍镜倍率仍然生效
    const b = SENS.ads[S.bugBase - 1], mul = S.bugMul[S.bugBase - 1][k], m = mul * zs, e = (S.bugExtra ? mul : 1) * zs;
    return { ...base, ads: [b[0] * m, b[1] * m, b[2] * e, b[3] * e, b[4], b[5]], mul };
  }
  const b = SENS.ads[(S.perOptic ? S.adsLv[k] : S.ads) - 1];
  return { ...base, ads: [b[0] * zs, b[1] * zs, b[2] * zs, b[3] * zs, b[4], b[5]], mul: 1 };
}
// 摇杆 → 归一化输出 t（死区内 0，外圈 1）
const stickT = (m, dz, outer) => clamp((Math.min(1, m) - dz) / Math.max(1e-6, 1 - outer - dz), 0, 1);

class Look {
  constructor() { this.edge = 0; this.yaw = 0; this.pitch = 0; this.t = 0; this.out = 0; this.ramp = 0; }
  // x 右为正，y 上为正；z 是开镜进度 0–1。结果写入 yaw/pitch（度/秒）。held：准星正压在目标上，推满摇杆的额外转速停掉，移开以后从头加起
  update(x, y, dt, s, z, held) {
    const m = Math.hypot(x, y), t = stickT(m, s.dz, s.outer);
    this.t = t;
    if (t <= 0) { this.edge = this.yaw = this.pitch = this.out = this.ramp = 0; return; }
    this.edge = t >= 1 && !held ? this.edge + dt : 0;
    const nx = x / m, ny = y / m, c = Math.pow(t, s.p), q = z > .5 ? s.ads : s.hip;
    const ramp = this.edge > 0 ? (q[4] > 0 ? clamp((this.edge - q[5]) / q[4], 0, 1) : this.edge > q[5] ? 1 : 0) : 0;
    this.out = c; this.ramp = ramp;
    this.yaw = nx * (c * lerp(s.hip[0], s.ads[0], z) + ramp * lerp(s.hip[2], s.ads[2], z));
    this.pitch = ny * (c * lerp(s.hip[1], s.ads[1], z) + ramp * lerp(s.hip[3], s.ads[3], z));
  }
}

// ── 后坐力 ──
// 平滑后坐力的倍率：反着后坐力转视角时，后坐力剩几分之一。最后一档是玩家自己填的
const smoothOf = S => [1, 2, 3, 2.5, S.smoothMul][S.smoothRecoil] ?? 1, EASE = 3, BACK = .15;
class Recoil {
  constructor(rng) { this.rng = rng; this.reset(); }
  // hand 是玩家的手：w 视角转得多快（度/秒，带方向，抹平 0.05 秒内的抖动），b 还能多抵掉几度，g 平滑倍率
  reset() { this.p = this.y = this.vp = this.vy = 0; this.i = 0; this.since = 9; this.def = null; this.hand = { p: { w: 0, b: 0, g: 1 }, y: { w: 0, b: 0, g: 1 } }; }
  // 还在同一串里：停得够久才从图案开头重来
  get live() { const r = this.def; return !!r && this.i > 0 && this.since <= r.hold + r.fade; }
  // idx 对应的图案项，超出后从 loop 处循环
  static entry(r, i) { const n = r.pat.length; return r.pat[i < n ? i : r.loop + (i - r.loop) % (n - r.loop)]; }
  static hardSoft(r) { return [r.ph, r.ps, r.yh, r.ys]; }
  rnd(inner) { const u = this.rng() * 2 - 1; return u < 0 ? -(inner - u * (1 - inner)) : inner + u * (1 - inner); }
  kick(r, stab, z, air) {
    if (this.def !== r) { this.def = r; this.i = 0; }
    if (!this.live) this.i = 0;
    let ky, kp;
    if (r.pat) {
      const e = Recoil.entry(r, this.i);
      ky = -(e[0] * r.yb * STAB.base[stab] + this.rnd(r.yi) * e[2] * r.yr * STAB.rx[stab]);
      kp = -(e[1] * r.pb * STAB.base[stab] + this.rnd(0) * e[3] * r.pr * STAB.ry[stab]);
    } else {
      ky = -(r.yb + this.rnd(r.yi) * r.yr); kp = -(r.pb + this.rnd(0) * r.pr);
    }
    const f = lerp((1 - r.frac) * lerp(1, r.ks || 1, Math.min(1, this.i / 6)), 1, z) * (air ? lerp(1, r.air, z) : 1);
    ky *= f; kp *= f;
    this.p += this.ease('p', kp * r.ph); this.vp += 20 * kp * r.ps;
    this.y += this.ease('y', ky * r.yh); this.vy += 20 * ky * r.ys;
    this.i++; this.since = 0;
  }
  step(dt, z) {
    const r = this.def; if (!r) return;
    const c = r.cold, h = r.hot || r.cold;
    for (let left = dt; left > 1e-9;) {
      const d = Math.min(left, .001); left -= d;
      const hot = r.hot ? (this.since < r.hold ? 1 : r.fade > 0 ? clamp(1 - (this.since - r.hold) / r.fade, 0, 1) : 0) : 0;
      const g = (j) => lerp(lerp(c[0][j], h[0][j], hot), lerp(c[1][j], h[1][j], hot), z);
      this.vp = (this.vp - g(0) * this.p * d) / (1 + g(1) * d); this.p += this.ease('p', this.vp * d);
      this.vy = (this.vy - g(2) * this.y * d) / (1 + g(3) * d); this.y += this.ease('y', this.vy * d);
      this.since += d;
    }
    if (this.since > 1 && Math.abs(this.p) + Math.abs(this.y) < .002 && Math.abs(this.vp) + Math.abs(this.vy) < .02) this.p = this.y = this.vp = this.vy = 0;
  }
  // 平滑后坐力：手正往反方向转的时候，这一下后坐力 x（度）只剩 1 / g；顺着转没有帮助。
  // 枪口已经偏在手的方向上时，先原样抵掉那一段，只减弱越过正中以后的部分，不然左右来回跳的枪会把准星一点点往一边带
  // 能减多少还要看手转得多快：每转 1 度，最多替你多抵掉 3 × (g − 1) 度。慢慢地、不中断地转就够用；轻轻碰一下摇杆，后坐力不会整个消失
  ease(axis, x) { const h = this.hand[axis]; if (x * h.w >= 0) return x; const off = this[axis], past = Math.max(0, Math.abs(x) - (off * x < 0 ? Math.abs(off) : 0)), cut = Math.min(past * (1 - 1 / h.g), h.b); h.b -= cut; return x - Math.sign(x) * cut; }
  // 玩家这一步转了 d 度。有没压住的后坐力时先拿 d 去抵，剩下的才转动视角，这样停火以后枪口不会往下掉。
  // 平常视角的快慢永远和手一样；fast 是以前的做法：后坐力照样全力来，抵的时候视角快 gain 倍
  absorb(axis, d, gain, dt, fast) {
    const h = this.hand[axis], w = h.w + (d / dt - h.w) * (1 - Math.exp(-dt / .05)); if (w * h.w < 0) h.b = 0; h.w = w; h.g = fast ? 1 : gain; const k = fast ? gain : 1, v = EASE * (gain - 1) * Math.abs(w); h.b = Math.min(h.b + v * dt, v * .15);
    // 手刚开始往反方向转时，之前已经跳上去的那一段也慢慢收回来，不是一下拽回来
    if (!fast && this[axis] * w < 0) { const c = Math.min(Math.abs(this[axis]) * (1 - 1 / gain) * (1 - Math.exp(-dt / BACK)), h.b); h.b -= c; this[axis] -= Math.sign(this[axis]) * c; }
    const off = this[axis]; if (off * d >= 0) return d; const have = Math.abs(off);
    if (Math.abs(d) * k <= have) { this[axis] = off + d * k; return 0; } this[axis] = 0; return d - Math.sign(d) * have / k;
  }
}
// 不压枪时的平均弹着图案（度），用于压枪提示：返回每一发出枪瞬间的 [右, 上]
function recoilPath(w, lvl, n) {
  const r = RECOIL[w.id], out = [], k = new Recoil(null), T = shotTimes(w, lvl, n + 1), stab = w.bar === 'stab' ? lvl : 0; k.rnd = () => 0;
  for (let i = 0; i < n; i++) { out.push([k.y, k.p]); k.kick(r, stab, 1, false); k.step(T[i + 1] - T[i], 1); }
  return out;
}

const rofOf = (w, lvl) => (w.rofs ? w.rofs[lvl] / 60 : w.rof);
// 按住不放，每一发离第一发多久。连发的枪组与组之间会越来越快
const shotTimes = (w, lvl, n) => { const r = rofOf(w, lvl), b = w.burst; let gap = 0; return Array.from({ length: n }, (_, i) => { if (b && i && i % b[0] === 0) gap += Math.max(b[2], b[1] - .04 * (i / b[0] - 1)) - 1 / r; return i / r + gap; }); };
const ttk = (w, hp, head, lvl = 0) => { const n = Math.ceil(hp / ((head ? w.h : w.b) * (w.pel ? w.pel.p.length : 1))); return [n, shotTimes(w, lvl, n)[n - 1]]; };

// 还剩 left 发时，换满要多少秒。rel 是玩家自己调的倍数，2 就是快一倍。一发一发装的枪，每一步都按倍数变快
const reloadTime = (w, lvl, left, rel = 1) => (w.seg ? w.seg[0] + (w.mag[lvl] - left - 1) * w.seg[1] + w.seg[2] : (left ? w.rt : w.re)[lvl]) / rel;

// ── 枪械状态机 ──
class Gun {
  constructor(w, lvl, optic, rng) {
    Object.assign(this, { w, cls: CLS[w.c], lvl, optic, rng, rec: RECOIL[w.id] });
    this.magMax = w.mag[lvl]; this.ammo = this.magMax; this.z = 0; this.choke = 0; this.sk = 0; this.skT = 9; this.mv = 0; this.spin = 0;
    this.state = 'draw'; this.t = 0; this.dur = (w.dep ?? this.cls.dep) * (this.stock = stockOf(w, lvl)); this.next = 0; this.burst = 0; this.burstN = 0; this.burstEnd = -9; this.edge = -9; this.wasTrig = false; this.filled = false; this.out = 0; this.fireT = 9;
    this.rel = 1; this.kick = w.kick || this.cls.kick; this.fov = gunFov(w, optic); this.stab = w.bar === 'stab' ? lvl : 0; this.laser = w.bar === 'laser' ? LASER[lvl] : 1;
  }
  get reloading() { return this.state === 'reload'; }
  // 这一枪打出的弹丸：霰弹枪一直是，装了粉碎帽的枪只在腰射时是
  get pellets() { return this.w.pel || (this.z < .5 && this.w.shat) || null; }
  startReload() {
    if (this.state !== 'ready' || this.ammo >= this.magMax) return false;
    this.state = 'reload'; this.t = 0; this.dur = reloadTime(this.w, this.lvl, this.ammo, this.rel); if (this.w.seg) this.segAt = this.w.seg[0] / this.rel;
    this.filled = false; this.burst = 0; return true;
  }
  // 当前扩散（整锥角，度）
  spread(pl) {
    const h = this.w.hip, a = this.cls.ads;
    const hip = (!pl.ground ? h[3] : pl.crouch > .5 && !pl.sliding ? h[2] : pl.sprinting ? h[4] : h[0] + this.mv) * this.laser + this.sk;
    return lerp(hip, !pl.ground ? a[2] : pl.crouch > .5 ? a[1] : a[0], this.z);
  }
  // 返回本步开了几枪；每一枪调用 fire(序号)
  update(dt, now, trig, ads, pl, fire, ev) {
    const w = this.w, edge = trig && !this.wasTrig; this.wasTrig = trig;
    if (edge) this.edge = now;
    this.t += dt; this.fireT += dt;
    // 霰弹枪上膛的声音。最后一发打完不上膛；一直按着连发的，下一枪的声音就在那一刻，不用再响
    const C = CYCLE[w.id]; if (C && this.fireT < 2 && this.state === 'ready' && this.ammo > 0) { const iv = 1 / rofOf(w, this.lvl); for (const [at, s, v] of C) { const T = at > 0 ? at * iv : iv + at; if (this.fireT >= T && this.fireT - dt < T && !(at === 0 && trig && w.mode === 'auto')) ev.push({ k: 'cycle', s, v, pan: w.dual ? (this.ammo % 2 ? .3 : -.3) : 0 }); } }
    // 状态
    if (this.state === 'draw' && this.t >= this.dur) this.state = 'ready';
    if (this.state === 'reload') {
      if (w.seg) {
        while (this.t >= this.segAt && this.ammo < this.magMax) { this.ammo++; this.segAt += w.seg[1] / this.rel; ev.push({ k: 'shell' }); }
        if (trig && edge && this.ammo > 0) { this.state = 'ready'; }          // 逐发装填可以随时打断
      } else if (!this.filled && this.t >= this.dur * .78) { this.ammo = this.magMax; this.filled = true; ev.push({ k: 'magin' }); }
      if (this.t >= this.dur) this.state = 'ready';
    }
    // 开镜
    const canAds = ads && this.state !== 'reload' && this.state !== 'draw';
    const zi = ((w.zi ?? this.cls.zi) + (this.optic.zi || 0)) * this.stock, zo = (w.zo ?? this.cls.zo);
    this.z = clamp(this.z + (canAds ? dt / zi : -dt / zo), 0, 1);
    this.choke = w.choke ? clamp(this.choke + (this.z >= 1 ? dt / w.choke : -dt / .2), 0, 1) : 0;
    // 扩散恢复
    this.skT += dt; if (this.skT > this.kick[2]) this.sk = Math.max(0, this.sk - this.kick[3] * dt);
    const moving = pl.ground && Math.hypot(pl.vx, pl.vz) > 60, mvMax = Math.max(0, w.hip[1] - w.hip[0]);
    this.mv = moving ? Math.min(mvMax, this.mv + 3 * dt) : Math.max(0, this.mv - 10.5 * dt);
    // 冲刺、爬墙以后要先把枪抬起来
    if (pl.sprinting || pl.hands) this.out = (w.out ?? this.cls.out) * this.stock; else if (this.out > 0) this.out -= dt;
    // 预热
    if (w.spin) this.spin = trig && this.state === 'ready' && this.ammo > 0 ? Math.min(w.spin, this.spin + dt) : Math.max(0, this.spin - dt * 3);
    const ready = this.state === 'ready' && this.out <= 0 && (!w.spin || this.burst > 0 || this.spin >= w.spin - 1e-9);
    if (this.ammo <= 0) { this.burst = 0; this.cont = false; if (edge && this.state === 'ready') ev.push({ k: 'dry' }); return; }
    if (!ready) { this.cont = false; return; }
    // 射击时钟：连续按住时按排定的时刻开火，掉帧也不改变射速；松开再按，从按下的那一刻重新排
    const iv = 1 / rofOf(w, this.lvl);
    if (w.mode === 'auto') {
      if (!trig) { this.cont = false; return; }
      if (!this.cont) { this.next = Math.max(this.next, now); this.cont = true; }
      while (this.next <= now && this.ammo > 0) { this.shoot(fire); this.next += iv; }
    } else if (w.mode === 'semi') {
      if (now - this.edge < .12 && this.next <= now) { this.edge = -9; this.shoot(fire); this.next = now + iv; }
    } else {
      if (!this.burst) {
        if (!trig) this.cont = false;
        if ((trig || now - this.edge < .12) && this.next <= now) {
          if (!this.cont) { this.next = now; this.cont = true; }
          this.edge = -9; this.burst = w.burst[0]; this.burstN = now - this.burstEnd < .5 ? this.burstN + 1 : 0;
        }
      }
      while (this.burst > 0 && this.next <= now && this.ammo > 0) {
        this.shoot(fire); this.burst--;
        if (this.burst > 0) this.next += iv; else { this.next += Math.max(w.burst[2], w.burst[1] - this.burstN * .04); this.burstEnd = now; }
      }
      if (this.ammo <= 0) this.burst = 0;
    }
  }
  shoot(fire) { this.ammo--; fire(); this.sk = Math.min(this.kick[1], this.sk + this.kick[0] * this.laser); this.skT = 0; this.fireT = 0; }
}

// 从身体中间到表面多远
const girth = t => (t.kind === 'ball' ? t.r : 16 * t.size);
// ── 人形靶的骨架：渲染和命中判定用同一套胶囊体，看到哪就是打到哪 ──
// 每个胶囊 8 个数：ax ay az bx by bz r 组（0 头 1 身体 2 腿）
const PARTS = 11;
function pose(t, out) {
  const q = t.size, c = t.crouch, dn = 18 * c, s = Math.sin(t.phase), k = Math.cos(t.phase), sp = t.fly ? 0 : clamp(Math.hypot(t.vx, t.vz) / 170, 0, 1.3), air = t.ground ? 0 : 1;
  const cy = Math.cos(t.yaw * DEG), sy = Math.sin(t.yaw * DEG), px = t.x, py = t.y, pz = t.z;
  // 局部坐标：lx 右、ly 上、lz 前 → 世界
  let n = 0;
  const put = (ax, ay, az, bx, by, bz, r, g) => {
    out[n++] = px + (ax * cy + az * sy) * q; out[n++] = py + ay * q; out[n++] = pz + (ax * sy - az * cy) * q;
    out[n++] = px + (bx * cy + bz * sy) * q; out[n++] = py + by * q; out[n++] = pz + (bx * sy - bz * cy) * q; out[n++] = r * q; out[n++] = g;
  };
  // 腿的摆动方向跟着实际移动方向走（横移时左右迈步）
  const vl = sp > .02 ? Math.hypot(t.vx, t.vz) : 1, mx = sp > .02 ? (t.vx * cy + t.vz * sy) / vl : 0, mz = sp > .02 ? (t.vx * sy - t.vz * cy) / vl : 1;
  const st = 10 * sp * (1 - c * .4), lean = 2 * c, hip = 35 - dn, bob = Math.abs(k) * 1.2 * sp * (1 - air);
  const fx = s * st * mx, fz = s * st * mz, up1 = Math.max(0, k) * 7 * sp + air * 6, up2 = Math.max(0, -k) * 7 * sp + air * 2;
  put(0, 63.5 - dn + bob, 1 + lean, 0, 65.5 - dn + bob, 1 + lean, 5.2, 0);                       // 头
  put(0, 43 - dn + bob, lean * .5, 0, 53 - dn + bob, lean, 8.4, 1);                             // 胸
  put(0, hip + bob, 0, 0, 41 - dn + bob, lean * .3, 7.4, 1);                                   // 腰
  const gp = t.grip || 0, ey = lerp(43 - dn + bob, 62, gp), hy = lerp(45 - dn + bob, 75, gp), hz = lerp(13 + lean, 7, gp), ez = lerp(4 + lean, 5, gp);
  put(-9.5, 53 - dn + bob, lean, -11.5, ey, ez, 3.1, 1); put(-11.5, ey, ez, lerp(-4, -1.5, gp), hy, hz, 2.6, 1);   // 左臂
  put(9.5, 53 - dn + bob, lean, 11.5, ey, ez, 3.1, 1); put(11.5, ey, ez, lerp(4, 1.5, gp), hy + 5 * gp, hz, 2.6, 1);       // 右臂
  const kx = 2 * c, kz = 5 + 9 * c;
  put(-4, hip, 0, -4.6 - kx + fx * .5, 19 - 5 * c + up1 * .6, fz * .5 + kz * .5, 4.2, 2); put(-4.6 - kx + fx * .5, 19 - 5 * c + up1 * .6, fz * .5 + kz * .5, -4.8 + fx, 3.2 + up1, fz - 1, 3.2, 2);
  put(4, hip, 0, 4.6 + kx - fx * .5, 19 - 5 * c + up2 * .6, -fz * .5 + kz * .5, 4.2, 2); put(4.6 + kx - fx * .5, 19 - 5 * c + up2 * .6, -fz * .5 + kz * .5, 4.8 - fx, 3.2 + up2, -fz - 1, 3.2, 2);
  // 中枪时上身往后一顿，越往上晃得越多。只有会还击的对手才有
  if (t.jx || t.jz) for (let i = 0; i < n; i += 8) for (const j of [0, 3]) { const f = clamp(((out[i + j + 1] - py) / q - 30) / 30, 0, 1.15); out[i + j] += t.jx * f; out[i + j + 2] += t.jz * f; }
  return PARTS;
}
// 倒地：整个人绕着脚往后倒。k 从 0 到 1，(fx, fz) 是倒的方向
function topple(t, k) {
  const a = 86 * DEG * k * k * (3 - 2 * k), c = Math.cos(a), s = Math.sin(a), o = t.caps, [fx, fz] = t.fall;
  for (let i = 0; i < t.n * 8; i += 8) for (const j of [0, 3]) { const d = (o[i + j] - t.x) * fx + (o[i + j + 2] - t.z) * fz, h = o[i + j + 1] - t.y, e = d * c + h * s - d; o[i + j] += e * fx; o[i + j + 2] += e * fz; o[i + j + 1] = t.y + Math.max(o[i + 6], h * c - d * s); }
}

class Target {
  constructor(g, i) {
    const man = g.shape === 'man';
    Object.assign(this, { g, i, kind: man ? 'man' : 'ball', part: g.shape === 'head' ? 0 : 1, size: g.size, r: (g.shape === 'head' ? 5.2 : 9) * g.size, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, pc: 0, yaw: 180, crouch: 0, wantC: 0, slide: 0, phase: 0, ground: true, dir: 0, dirT: 0, fwd: 0, pt: null, home: 0, D: 0, ax: 0, az: 0, a: i * 2.4, shIdx: g.shield, hpMax: g.hp, shMax: SHIELDS[g.shield].v, hp: g.hp, sh: 0, alive: false, gone: false, deadT: 0, waitT: 0, age: 0, hitT: 9, crackT: 9, reveal: 0, firstHit: -1, stage: 0, side: 1, n: 0, gunT: null, fly: false, up: 0, grip: 0, rope: null, jx: 0, jz: 0, fall: null });
    this.caps = new Float32Array(PARTS * 8);
  }
  build() {
    if (this.kind === 'ball') { const c = this.caps; c[0] = c[3] = this.x; c[1] = c[4] = this.y; c[2] = c[5] = this.z; c[6] = this.r; c[7] = this.part; this.n = 1; }
    else this.n = pose(this, this.caps);
  }
  refill() { this.hp = this.hpMax; this.sh = this.shMax; this.firstHit = -1; }
  still() { this.px = this.x; this.py = this.y; this.pz = this.z; this.pc = this.crouch; }
}

// 线段与胶囊体：返回首次进入的比例 0–1，没碰到返回 2
function segCapsule(ox, oy, oz, dx, dy, dz, c, i, pad) {
  const ax = c[i], ay = c[i + 1], az = c[i + 2], ex = c[i + 3] - ax, ey = c[i + 4] - ay, ez = c[i + 5] - az, r = c[i + 6] + pad;
  const wx = ox - ax, wy = oy - ay, wz = oz - az, a = dx * dx + dy * dy + dz * dz, b = dx * ex + dy * ey + dz * ez, e = ex * ex + ey * ey + ez * ez, d = dx * wx + dy * wy + dz * wz, f = ex * wx + ey * wy + ez * wz;
  let s, t; const den = a * e - b * b;
  s = den > 1e-6 ? clamp((b * f - e * d) / den, 0, 1) : clamp(-d / a, 0, 1);
  t = e > 1e-6 ? clamp((b * s + f) / e, 0, 1) : 0; s = clamp((b * t - d) / a, 0, 1);
  const qx = wx + dx * s - ex * t, qy = wy + dy * s - ey * t, qz = wz + dz * s - ez * t, q = qx * qx + qy * qy + qz * qz;
  return q > r * r ? 2 : Math.max(0, s - Math.sqrt((r * r - q) / a));
}
function segBox(ox, oy, oz, dx, dy, dz, b) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 3; k++) {
    const o = k === 0 ? ox : k === 1 ? oy : oz, d = k === 0 ? dx : k === 1 ? dy : dz, a = b[k], c = b[k + 3];
    if (Math.abs(d) < 1e-9) { if (o < a || o > c) return 2; continue; }
    let t0 = (a - o) / d, t1 = (c - o) / d; if (t0 > t1) { const q = t0; t0 = t1; t1 = q; }
    if (t0 > lo) lo = t0; if (t1 < hi) hi = t1; if (lo > hi) return 2;
  }
  return lo;
}
const dirOf = (yaw, pitch, o) => { const cp = Math.cos(pitch * DEG); o[0] = Math.sin(yaw * DEG) * cp; o[1] = Math.sin(pitch * DEG); o[2] = -Math.cos(yaw * DEG) * cp; return o; };

// 场地四周的岩壁 [x0, y0, z0, x1, y1, z1]
const WALLS = [[-1530, 0, 700, 1530, 170, 730], [-1530, 0, -4530, -1500, 170, 730], [1500, 0, -4530, 1530, 170, 730], [-1530, 0, -4530, 1530, 170, -4500]];
const boxOf = b => [(b[0] - b[2] / 2) * M, 0, (-b[1] - b[3] / 2) * M, (b[0] + b[2] / 2) * M, b[4] * M, (-b[1] + b[3] / 2) * M];

class Game extends Mover {
  // S 玩家设置，T 训练配置（武器等），spec 项目数据
  constructor(S, T, spec, seed) {
    super(); this.S = S; this.T = T; this.sc = spec; this.seed = seed ?? (Date.now() & 0x7fffffff); this.rng = makeRng(this.seed);
    this.ev = []; this.now = 0; this.look = new Look(); this.recoil = new Recoil(this.rng); this.beat = new Beat(); this.shotId = 0; this.d3 = [0, 0, 0];
    this.shield = spec.shield >= 0 ? spec.shield : T.shield;
    const [sx, sz, sy] = spec.start; this.home = { x: sx * M, z: -sz * M, yaw: sy };
    this.pl = { x: this.home.x, y: 0, z: this.home.z, vx: 0, vy: 0, vz: 0, yaw: sy, pitch: 0, eye: MOVE.eye, crouch: 0, ground: true, sprinting: false, run: 0, moved: false, sliding: false, slideT: 0, slideCd: 0, boost: -1, crouchOn: false, duck: false, jumped: false, tired: false, jumpT: 9, landT: 9, airT: 9, ts: null, hp: 100, sh: SHIELDS[this.shield].v, slowCd: 0, hurtT: 9, bob: 0, land: 0,
      mt: null, wall: null, base: 0, att: 1e9, bump: 9, mtT: 9, mbT: 9, topT: 9, kickT: 9, mb: false, hands: false, dip: 0, tip: 0, got: 0, sg: null, shoveT: 0 };          // mt 正在翻的边；wall 正在爬的墙；base 能爬的范围从哪算起；att 上次抓墙的高度；bump 上次撞墙到现在多久；mb 是 MB 弹出去还没落地；dip、tip 镜头往下点和侧倾几度；hands 手没空拿枪
    this.cover = spec.boxes.map(boxOf); this.boxes = WALLS.concat(this.cover); this.pl.y = this.pl.base = this.floorAt(this.pl.x, this.pl.z, 1e6);
    this.shots = []; this.eshots = []; this.aa = { t: null, w: 0, on: false, e: 9, f: 0, dy: 0, dp: 0, R: 0, d: 0 }; this.over = false; this.on = false; this.elapsed = 0;
    this.st = { shots: 0, hits: 0, heads: 0, dmg: 0, kills: 0, deaths: 0, reach: 0, missed: 0, ttk: [], react: [], onT: 0, aimT: 0, mags: [], errN: 0, err: 0, lagN: 0, lag: 0, errY: 0, mb: { n: 0, ok: 0, early: 0, late: 0, miss: 0, at: 0 }, wb: { n: 0, ok: 0, early: 0, low: 0, high: 0, held: 0, up: 0, top: 0 }, got: 0 };
    this.clip = { shots: 0, hits: 0, marks: [] }; this.view = { yaw: sy, pitch: 0 }; this.recIdx = 0; this.jumpTry = this.taps = this.fdt = this.holdT = 0; this.away = this.stow = this.trig = false; this.still = 9; this.mel = { t: 9, n: 0, hit: true, next: 0, want: 0, go: false, to: null, stun: 0, push: null };
    const lvl = spec.lvl >= 0 ? spec.lvl : T.lvl, w1 = WBYID[spec.weapon || T.weapon], w2 = WBYID[T.weapon2], op = (w, i) => this.opticFor(w, spec.optic >= 0 ? spec.optic : i);
    this.slots = [this.arm(w1, lvl, op(w1, T.optic))]; if (!spec.weapon && w2) this.slots.push(this.arm(w2, lvl, op(w2, T.optic2)));
    this.cur = 0; this.swapTo = -1; this.swapT = 0; this.dur = spec.time; this.left = spec.time; this.count = spec.time || spec.goal ? 3 : 0;
    this.ropes = spec.groups.filter(g => g.ai === 'tower').flatMap(g => g.pts.map(p => [p[0] * M, -p[1] * M]));
    this.targets = []; for (const g of spec.groups) for (let i = 0; i < g.n; i++) this.targets.push(new Target(g, this.targets.length));
    this.targets.forEach((t, i) => { this.place(t); if (t.g.ai === 'air') t.waitUp = i * .8 + .1; });
    this.sens = resolveSens(S, this.gun.optic);
    // 身法练习的裁判；超级滑翔按多少帧算
    this.tech = spec.tech ? new Tech(spec.tech, this) : null; this.fps = T.fps || 60;
  }
  // MB 用哪个键。练超级滑翔时跳跃键不能是 MB，临时换成下蹲键
  get mbBy() { return this.sc.tech === 'sg' && this.S.mb === 'jump' ? 'crouch' : this.S.mb; }
  arm(w, lvl, o) { const g = new Gun(w, lvl, o, this.rng); g.rel = relOf(this.T, w.id); return g; }
  opticFor(w, id) { const a = optsOf(w); return OPTICS[a.includes(id) ? id : a[a.length - 1] < id ? a[a.length - 1] : 0]; }
  setOptic(id) { const g = this.gun, o = this.opticFor(g.w, id); g.optic = o; g.fov = gunFov(g.w, o); return o; }
  get gun() { return this.slots[this.cur]; }
  setWeapon(id, opt) { const w = WBYID[id], g = this.slots[this.cur] = this.arm(w, this.gun.lvl, this.opticFor(w, opt)); this.recoil.reset(); this.clip = { shots: 0, hits: 0, marks: [] }; this.swapTo = -1; this.away = false; return g; }
  R(a, b) { return a + (b - a) * this.rng(); }
  faceYaw(t) { return Math.atan2(this.pl.x - t.x, -(this.pl.z - t.z)) / DEG; }

  // 在项目规定的范围里找一个空位
  place(t) {
    const g = t.g, p = this.sc.walk ? this.pl : this.home, man = t.kind === 'man', ox = t.x, oz = t.z, old = t.pt != null || t.age > 0;
    if (g.pts.length) {
      const used = this.targets.filter(o => o !== t && o.alive && o.g === g).map(o => o.pt);
      const free = g.pts.map((_, i) => i).filter(i => !used.includes(i) && (i !== t.pt || g.pts.length <= g.n));
      const k = !free.length ? t.pt ?? 0 : t.pt == null ? free[0] : free[Math.floor(this.rng() * free.length)];
      t.pt = k; t.x = g.pts[k][0] * M; t.z = -g.pts[k][1] * M;
    } else {
      const prev = Math.atan2(ox - p.x, -(oz - p.z)) / DEG, gap = old && g.ai === 'still' ? Math.min(9, g.arc * .5) : 0;
      for (let k = 0; k < 24; k++) {
        const a = this.home.yaw + this.R(-g.arc, g.arc), d = this.R(g.near, g.far) * M;
        t.x = p.x + Math.sin(a * DEG) * d; t.z = p.z - Math.cos(a * DEG) * d;
        if (t.x < -1440 || t.x > 1440 || t.z > 640 || t.z < -4440) continue;
        if (gap && Math.abs(wrap180(a - prev)) < gap) continue;
        if (man && this.cover.some(b => t.x > b[0] - 20 && t.x < b[3] + 20 && t.z > b[2] - 20 && t.z < b[5] + 20)) continue;
        const near = man ? 55 : t.r + 14; if (this.targets.some(o => o !== t && o.alive && Math.hypot(o.x - t.x, o.z - t.z) < near)) continue;
        break;
      }
      t.x = clamp(t.x, -1440, 1440); t.z = clamp(t.z, -4440, 640);
    }
    t.y = man ? this.floorAt(t.x, t.z, 1e6) : Math.max(t.r + 1, (g.h + this.R(-g.hv, g.hv)) * M);
    Object.assign(t, { vx: 0, vy: 0, vz: 0, crouch: 0, wantC: 0, slide: 0, ground: true, dirT: g.ai === 'peek' ? this.R(g.a, g.b) * .6 : 0, dir: 0, fwd: 0, age: 0, alive: true, stage: 0, ax: t.x, ay: t.y, az: t.z, born: this.now, gunT: null, waitUp: 0, deadT: 0, slotY: t.y, fly: false, up: 0, grip: 0, jx: 0, jz: 0, fall: null, kT: 0, off: false });
    t.home = Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG; t.D = Math.hypot(t.x - p.x, t.z - p.z); t.rx = Math.cos(t.home * DEG); t.rz = Math.sin(t.home * DEG);
    if (g.ai === 'orbit') t.dir = this.rng() < .5 ? 1 : -1;
    if (g.ai === 'patrol') t.dir = this.rng() < .5 ? 1 : -1;
    if (g.ai === 'air') this.toPad(t);
    if (g.ai === 'valk' || g.ai === 'jets') t.dirT = this.R(g.a, g.b);
    // 跳伞塔：绳子在选好的位置，人从旁边几米外跑过来
    if (g.ai === 'tower') { if (!g.pts.length) { if (!t.rope) this.ropes.push(t.rope = [0, 0]); t.rope[0] = t.ax; t.rope[1] = t.az; } const a = this.rng() * TAU, q = this.R(2.5, 4) * M; t.x = clamp(t.ax + Math.cos(a) * q, -1440, 1440); t.z = clamp(t.az + Math.sin(a) * q, -4440, 640); t.dirT = this.R(g.a, g.b); }
    t.refill(); if (man) t.yaw = this.faceYaw(t); t.build(); t.still();
  }
  toPad(t) {
    const p = this.sc.walk ? this.pl : this.home; t.side = this.rng() < .5 ? -1 : 1;
    const s = t.D * Math.tan(Math.min(60, Math.max(18, t.g.arc)) * DEG) * this.R(.7, 1.1), a = this.home.yaw * DEG, d = t.D * this.R(.85, 1.1);
    t.x = clamp(p.x + Math.sin(a) * d - Math.cos(a) * s * t.side, -1440, 1440); t.z = clamp(p.z - Math.cos(a) * d - Math.sin(a) * s * t.side, -4440, 640); t.y = t.kind === 'man' ? 0 : t.r; t.vx = t.vy = t.vz = 0; t.ground = true; t.waitUp = this.R(.2, .6); t.span = 2 * s;
  }

  // ── 每帧推进。inp: { lx, ly, rx, ry（右/上为正）, fire, ads, crouch, *Hit（本帧刚按下）, mdx, mdy（鼠标或者手指滑动，度）, pad, touch, hold（手指按在右边）, auto（自动开火） } ──
  update(frameDt, inp) {
    if (this.over) return;
    const n = Math.max(1, Math.ceil(frameDt / .004)), dt = frameDt / n; this.fdt = frameDt;
    if (this.count > 0) {
      const c0 = Math.ceil(this.count); this.count -= frameDt; const c1 = Math.max(0, Math.ceil(this.count)); if (c1 !== c0) this.ev.push({ k: 'count', n: c1 });
      if (this.count <= 0) for (const t of this.targets) t.born = this.now;
    }
    this.sens = resolveSens(this.S, this.gun.optic);
    // 自动开火：准星压在靶子上就当按着开火键，移开一眨眼（0.06 秒）才算松手，后坐力抖一下不会断。冲刺、收着枪、换枪、爬墙和翻越时不开
    const pl = this.pl; this.onT = this.on || inp.auto && this.lead() ? .06 : Math.max(0, (this.onT || 0) - frameDt); this.auto = !!inp.auto && this.onT > 0 && !(this.count > 0) && !pl.sprinting && !pl.hands && !this.away && this.swapTo < 0;
    if (this.mbBy !== this.S.mb) inp.boostHit = inp.crouchHit; const mdx = (inp.mdx || 0) / n, mdy = (inp.mdy || 0) / n;
    const gk = inp.gx || inp.gy ? 1 / n : 0;
    if (this.tech && !this.ev.length) this.tech.at = 0;
    for (let i = 0; i < n; i++) this.step(dt, inp, mdx, mdy, i === 0, gk);
    if (this.count > 0) { this.on = false; return; }
    this.elapsed += frameDt; this.on = this.crosshairOn(); this.st.aimT += frameDt; if (this.on) this.st.onT += frameDt;
    if (inp.fire || this.auto) this.measure(frameDt);
    if (this.dur) { this.left -= frameDt; if (this.left <= 0) { this.left = 0; this.finish(true); } }
    if (!this.over && this.sc.goal && this.st.kills >= this.sc.goal) this.finish(true);
    if (!this.over && this.tech?.done) this.finish(true);
    if (!this.over && this.targets.every(t => t.gone)) this.finish(true);
  }
  // 开火时准星离目标中线有多远，是落后还是超前
  measure(dt) {
    let best = null, bo = 12; const p = this.pl;
    for (const t of this.targets) if (t.alive) { const o = wrap180(Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG - this.view.yaw); if (Math.abs(o) < Math.abs(bo)) { bo = o; best = t; } }
    if (!best) return; const s = this.st, ang = Math.atan2(best.x - p.x, -(best.z - p.z)) / DEG, w = best.lastAng != null && best.lastT === this.frame - 1 ? wrap180(ang - best.lastAng) / dt : 0;
    const k = dt * 60; best.lastAng = ang; best.lastT = this.frame; s.errN += k; s.err += Math.abs(bo) * k; if (Math.abs(w) > 4) { s.lagN += k; if (bo * w > 0) s.lag += k; }          // 折成 60 帧的份数，帧率高低不影响结果
  }
  step(dt, inp, mdx, mdy, first, gk = 0) {
    const pl = this.pl, S = this.S, gun = this.gun, live = !(this.count > 0); this.now += dt; if (first) this.frame = (this.frame || 0) + 1;
    const ex = pl.x, ey = pl.y + pl.eye, ez = pl.z;
    // 1 位移
    this.movePlayer(dt, inp, first);
    for (const t of this.targets) { t.still(); if (live) this.moveTarget(t, dt); }
    if (this.mel.go || this.mel.push) this.lunge(dt, inp);
    if (this.sc.walk && !pl.mt) for (const t of this.targets) if (t.alive && t.kind === 'man') this.shove(t);
    const nx = pl.x, ny = pl.y + pl.eye, nz = pl.z;
    // 2 视角：摇杆 → 减速辅助 → 抵消后坐力 → 旋转辅助
    const s = this.sens, A = aidOf(S, inp.touch ? 'tp' : !inp.pad); this.look.update(inp.rx, inp.ry, dt, s, gun.z, this.aa.on && A.slow > 0);
    const moveT = stickT(Math.hypot(inp.lx, inp.ly), DZ_MOVE[S.dzMove].v, OUTER_DEFAULT);
    // 这一步视角要转多少度：摇杆是转速乘时间，鼠标直接就是移动量，开镜时按视野折算
    const mz = mdx || mdy ? lerp(1, (inp.touch ? touchZoom : mouseZoom)(S, gun.optic, gun.fov), gun.z) : 1;
    const gz = gk && gk * gyroMul(S, gun.fov, gun.z), gx = gz && inp.gx * gz, gy = gz && inp.gy * gz;
    let ry = this.look.yaw * (S.invX ? -1 : 1) * dt + mdx * mz + gx, rp = this.look.pitch * (S.invY ? -1 : 1) * dt + mdy * mz + gy, aY = 0, aP = 0;
    if (this.mel.stun > 0) { this.mel.stun -= dt; const k = 1 - clamp(this.mel.stun / .08, 0, 1); ry *= k; rp *= k; }          // 近战打中的一瞬间，视角停一下
    // 键鼠、触屏的辅助瞄准和手柄完全一样。鼠标停下 0.15 秒就算松手；触屏上，右手的手指还按着就不算松手（inp.hold）
    this.still = mdx || mdy || Math.hypot(gx, gy) > 3 * dt ? 0 : this.still + dt;
    const able = (A.rot > 0 || A.slow > 0) && !this.away && (!A.when || (A.when === 1) === gun.z > .5);
    const aa = this.scan(ex, ey, ez, pl.yaw + this.recoil.y, pl.pitch + this.recoil.p - pl.dip), active = able && aa.w > 0 && (Math.max(this.look.t, moveT) > A.min || (!inp.pad && this.still < .15) || !!inp.hold);
    aa.on = active;
    if (active) {
      const t = aa.t;
      if (A.slow > 0) {
        // 减速：朝目标中心推时减得少，离开时减得多
        const l = Math.hypot(ry, rp), q = Math.hypot(aa.dy, aa.dp), along = l > 1e-9 && q > 1e-6 ? (ry * aa.dy + rp * aa.dp) / (l * q) : 0;
        const k = 1 - A.slow * aa.w * lerp(1, .5, clamp(along, 0, 1) * smooth(.2, .6, aa.e)); ry *= k; rp *= k;
      }
      if (A.rot > 0 && !t.fresh) {
        // 旋转：不会把准星拉向目标，只按强度跟上目标和你之间的相对角位移
        const h0 = this.feet(t, true) + aa.f * this.tall(t, true), h1 = this.feet(t) + aa.f * this.tall(t), a = t.px - ex, b = h0 - ey, c = t.pz - ez, d = t.x - nx, e = h1 - ny, f = t.z - nz;
        aY = wrap180((Math.atan2(d, -f) - Math.atan2(a, -c)) / DEG) * A.rot * aa.w;
        aP = (Math.atan2(e, Math.hypot(d, f)) - Math.atan2(b, Math.hypot(a, c))) / DEG * A.rot * aa.w;
      }
    }
    const g = smoothOf(S);
    pl.yaw = wrap180(pl.yaw + this.recoil.absorb('y', ry, g, dt, S.smoothWay) + aY);
    pl.pitch = clamp(pl.pitch + this.recoil.absorb('p', rp, g, dt, S.smoothWay) + aP, -89, 89);
    this.recoil.step(dt, gun.z);
    this.view.yaw = pl.yaw + this.recoil.y; this.view.pitch = clamp(pl.pitch + this.recoil.p - pl.dip, -89, 89);
    // 3 枪械与弹道
    this.updateGun(dt, inp, live, first); this.beat.step(this, dt, inp.lx); if (this.tech && live) this.tech.step(this, dt, inp);          // 裁判最后看，这一步里发生的事才都看得到
    this.flyShots(dt); if (this.eshots.length) this.flyEnemy(dt);
  }
  tall(t, prev) { return t.kind === 'ball' ? t.r * 2 : (72 - 25 * (prev ? t.pc : t.crouch)) * t.size; }
  feet(t, prev) { const y = prev ? t.py : t.y; return t.kind === 'ball' ? y - t.r : y; }
  // 辅助瞄准的作用范围：以角色碰撞体（半宽 16、高 72）为底，随距离略微放大。游戏没公开尺寸，这里是近似值
  bubble(t, d) { return ((t.kind === 'ball' ? t.r + 4 : 16 * t.size) + d * Math.tan(.6 * DEG)) * (this.S.aaWide && this.S.sensMode === 'bug' ? 1.6 : 1); }
  scan(ex, ey, ez, yaw, pitch) {
    const aa = this.aa; aa.t = null; aa.w = 0; aa.e = 9;
    for (const t of this.targets) {
      if (!t.alive) continue;
      const dx = t.px - ex, dz = t.pz - ez, hd = Math.hypot(dx, dz); if (hd < 1 || hd > 90 * M) continue;
      const oy = wrap180(Math.atan2(dx, -dz) / DEG - yaw); if (Math.abs(oy) > 60) continue;
      const feet = this.feet(t, true), H = this.tall(t, true), R = this.bubble(t, Math.hypot(hd, feet + H * .5 - ey)), hy = Math.tan(pitch * DEG) * hd + ey - feet, f = clamp(hy / H, .12, .92), far = Math.hypot(hd, feet + H * f - ey);
      const off = hy < 0 ? -hy : hy > H ? hy - H : 0, e = Math.hypot(Math.tan(oy * DEG) * hd / R, off * Math.cos(pitch * DEG) / (R * .6));
      if (e >= 1 || e >= aa.e || this.blocked(ex, ey, ez, t)) continue;
      aa.t = t; aa.e = e; aa.w = (1 - smooth(.8, 1, e)) * (1 - smooth(60 * M, 90 * M, far)); aa.f = f; aa.dy = oy; aa.dp = Math.atan2(feet + H * f - ey, hd) / DEG - pitch; aa.R = R; aa.d = hd;
    }
    return aa;
  }
  blocked(x, y, z, t) { const h = this.feet(t) + this.tall(t) * .7; for (const b of this.cover) if (segBox(x, y, z, t.x - x, h - y, t.z - z, b) < .985) return true; return false; }
  crosshairOn() {
    const p = this.pl, d = dirOf(this.view.yaw, this.view.pitch, this.d3), L = 7000, y = p.y + p.eye; let u = 2;
    for (const t of this.targets) if (t.alive) for (let i = 0; i < t.n; i++) u = Math.min(u, segCapsule(p.x, y, p.z, d[0] * L, d[1] * L, d[2] * L, t.caps, i * 8, 0));
    if (u > 1) return false; for (const b of this.cover) if (segBox(p.x, y, p.z, d[0] * L, d[1] * L, d[2] * L, b) < u) return false; return true;
  }

  // 现在开枪，子弹飞到的时候靶子会不会正好走到那：远处跑动的靶子，准星要压在它前面一点。自动开火用
  lead() {
    const p = this.pl, w = this.gun.w, d = dirOf(this.view.yaw, this.view.pitch, this.d3), L = 7000, y = p.y + p.eye, G = MOVE.g * (w.g ?? this.gun.cls.g), Z = this.gun.cls.zero * M, end = u => !this.cover.some(b => segBox(p.x, y, p.z, d[0] * L, d[1] * L, d[2] * L, b) < u);
    for (const t of this.targets) { if (!t.alive) continue; const D = Math.hypot(t.x - p.x, t.z - p.z), q = D / w.v, up = .5 * G * D * (Z - D) / w.v ** 2; let u = 2; for (let i = 0; i < t.n; i++) u = Math.min(u, segCapsule(p.x - t.vx * q, y + up - (t.vy || 0) * q, p.z - t.vz * q, d[0] * L, d[1] * L, d[2] * L, t.caps, i * 8, 0)); if (u <= 1 && end(u)) return true; } return false;
  }

  // ── 靶子移动 ──
  moveTarget(t, dt) {
    const p = this.pl, g = t.g, man = t.kind === 'man', sp = MOVE.walk * g.speed; t.hitT += dt; t.age += dt; t.crackT += dt; t.fresh = false; if (t.reveal > 0) t.reveal -= dt;
    if (!t.alive) {
      if (t.gone) return; t.deadT += dt; if (t.fall) { t.crouch = Math.min(1, t.crouch + dt / .3); t.vx = t.vz = 0; t.jx = t.jz = 0; t.build(); topple(t, clamp(t.deadT / .5, 0, 1)); } if (g.wait < 0) { if (t.deadT > .3) t.gone = true; return; }
      if (t.deadT >= g.wait) { this.place(t); t.fresh = true; if (g.fire) { p.hp = 100; p.sh = SHIELDS[this.shield].v; } this.ev.push({ k: 'spawn', t }); } return;
    }
    if (g.life > 0 && t.age > g.life) { this.st.missed++; t.alive = false; t.deadT = 0; return; }
    const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; let wx = 0, wz = 0, free = true;
    if (g.ai === 'strafe' || g.ai === 'bounce') {
      t.dirT -= dt;
      if (t.dirT <= 0) {
        const r = this.rng(), q = this.rng() * 100, hop = g.ai === 'strafe', d0 = t.dir;
        t.dir = !t.dir ? (r < .5 ? 1 : -1) : r < .07 ? 0 : r < .86 ? -t.dir : t.dir; t.dirT = this.R(g.a, g.b) * (t.dir ? 1 : .35); t.fwd = this.rng() < .4 ? this.R(-.7, .7) : 0; t.wantC = 0;
        if (man && t.ground && hop) { if (q < g.crouch) t.wantC = 1; else if (q < g.crouch + g.jump) { t.vy = MOVE.jumpV; t.ground = false; } else if (q < g.crouch + g.jump + g.slide && Math.hypot(t.vx, t.vz) > 90) { t.slide = .75; t.wantC = 1; t.dir = d0 || t.dir; const v = Math.hypot(t.vx, t.vz), k = Math.max(1, Math.min(v + MOVE.slideBoost, MOVE.slideCap) / v); t.vx *= k; t.vz *= k; } }
      }
      if (t.slide > 0) t.slide -= dt;
      // 不跑出规定的角度和距离：越界时只允许往回走
      const off = wrap180(Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG - this.home.yaw), lim = Math.max(40, g.arc + 12); if (g.arc < 120 && Math.abs(off) > lim && t.dir !== -Math.sign(off)) { t.dir = -Math.sign(off); t.dirT = Math.max(t.dirT, .5); }
      const f = d > t.D * 1.3 ? 1 : d < t.D * .72 ? -1 : t.fwd, k = sp * (t.wantC ? .46 : g.ai === 'bounce' ? .7 : 1);
      wx = uz * t.dir + ux * f; wz = -ux * t.dir + uz * f; const l = Math.max(1, Math.hypot(wx, wz)); wx *= k / l; wz *= k / l;
      if (g.ai === 'bounce' && t.ground) { t.vy = MOVE.jumpV * (man ? 1 : this.R(.9, 1.5)); t.ground = false; }
    } else if (g.ai === 'patrol') {
      const s = (t.x - t.ax) * t.rx + (t.z - t.az) * t.rz, h = g.span * M / 2; if (s > h) t.dir = -1; else if (s < -h) t.dir = 1; wx = t.rx * t.dir * sp; wz = t.rz * t.dir * sp;
    } else if (g.ai === 'orbit') {
      t.dirT -= dt; if (t.dirT <= 0) { if (t.age > .1 && this.rng() < .6) t.dir = -t.dir; t.dirT = this.R(g.a, g.b); }
      const f = clamp((d - t.D) / 60, -1, 1); wx = (uz * t.dir + ux * f) * sp; wz = (-ux * t.dir + uz * f) * sp;
    } else if (g.ai === 'smooth') {
      // 几个不同周期的正弦叠加，角速度连续变化
      t.a += dt * g.speed; const a = t.a, o = this.sc.walk ? this.pl : this.home, base = g.pts.length ? t.home : this.home.yaw, arc = Math.max(4, g.arc), th = (base + arc * (.74 * Math.sin(a * .83) + .26 * Math.sin(a * 1.71 + 1))) * DEG, r = lerp(g.near, g.far, .5 + .5 * Math.sin(a * .5)) * M * (g.near === g.far ? 1 + .1 * Math.sin(a * .5) : 1), R = g.pts.length ? t.D : r;
      const X = clamp(o.x + Math.sin(th) * R, -1450, 1450), Z = clamp(o.z - Math.cos(th) * R, -4450, 650); if (t.age < dt * 1.5) { t.fresh = true; t.vx = t.vz = 0; } else { t.vx = (X - t.x) / dt; t.vz = (Z - t.z) / dt; }
      t.x = X; t.z = Z; if (!man) t.y = Math.max(t.r + 2, (g.h + g.hv * Math.sin(a * 1.13 + t.i)) * M); free = false;
    } else if (g.ai === 'air') {
      if (t.waitUp > 0) { t.waitUp -= dt; if (t.waitUp <= 0) { t.vy = this.R(430, 560); const air = 2 * t.vy / MOVE.g, v = t.span / air * g.speed, a = this.home.yaw * DEG; t.vx = Math.cos(a) * v * t.side; t.vz = Math.sin(a) * v * t.side; t.ground = false; this.ev.push({ k: 'pad', x: t.x, y: 0, z: t.z }); } }
      else if (t.ground) { this.toPad(t); t.fresh = true; }
      wx = t.vx; wz = t.vz;
    } else if (g.ai === 'rush') {
      t.dirT -= dt; if (t.dirT <= 0) { t.dir = this.rng() < .5 ? 1 : -1; t.dirT = this.R(g.a, g.b); if (man && t.ground && this.rng() * 100 < g.jump) { t.vy = MOVE.jumpV; t.ground = false; } }
      const v = MOVE.sprint * g.speed, side = t.dir * .5 * smooth(80, 300, d); wx = (ux + uz * side) * v; wz = (uz - ux * side) * v; if (!man) t.y += (p.y + 44 - t.y) * (1 - Math.exp(-dt * 1.2));
      if (d < 44) { this.st.reach++; t.alive = false; t.deadT = 0; this.ev.push({ k: 'reach' }); return; }
    } else if (g.ai === 'peek') {
      const s = (t.x - t.ax) * t.rx + (t.z - t.az) * t.rz, h = g.span * M; t.dirT -= dt; let v = 0;
      if (t.stage === 0) { if (t.dirT <= 0) { t.stage = 1; t.side = this.rng() < .5 ? -1 : 1; } } else if (t.stage === 1) { v = t.side; if (Math.abs(s) >= h) { t.stage = 2; t.dirT = this.R(g.a, g.b); } }
      else if (t.stage === 2) { if (t.dirT <= 0) t.stage = 3; } else { v = -Math.sign(s); if (Math.abs(s) < 6) { t.stage = 0; t.dirT = this.R(g.a, g.b); } }
      wx = t.rx * v * sp; wz = t.rz * v * sp;
    }
    if (g.ai === 'valk') {
      free = false; if (!t.stage) { t.wantC = 1; t.dirT -= dt; if (t.dirT <= 0) { t.stage = 1; t.fly = true; t.wantC = 0; t.ground = false; this.ev.push({ k: 'lift', t }); } }
      else { t.up += dt * g.speed; t.vy = climb(t.up) * g.speed; t.y += t.vy * dt; if (t.y - t.ay > LIFT.top) return this.flee(t); }
    } else if (g.ai === 'jets') {
      free = false; t.dirT -= dt; const top = (g.h > 2 ? g.h : 11) * M + t.ay;
      if (!t.stage) { t.wantC = 0; if (t.dirT <= 0) { t.stage = 1; t.fly = true; t.ground = false; t.up = 0; t.vy = Math.max(t.vy, 180); t.dirT = 0; this.ev.push({ k: 'lift', t }); } }
      else if (t.stage === 1) {
        // 往上喷到大约 11 米高，左右来回变向；油用完就掉下来
        t.up += dt; if (t.dirT <= 0) { t.dir = !t.dir ? (this.rng() < .5 ? 1 : -1) : this.rng() < .75 ? -t.dir : t.dir; t.fwd = this.R(-.5, .5); t.dirT = this.R(g.a, g.b); }
        const off = wrap180(Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG - this.home.yaw); if (Math.abs(off) > g.arc + 14 && t.dir !== -Math.sign(off)) t.dir = -Math.sign(off);
        const f = d > t.D * 1.3 ? 1 : d < t.D * .72 ? -1 : t.fwd, l = Math.hypot(1, f), v = LIFT.side * g.speed / l, k = 1 - Math.exp(-dt / .28); t.vx += ((uz * t.dir + ux * f) * v - t.vx) * k; t.vz += ((-ux * t.dir + uz * f) * v - t.vz) * k;
        const rise = LIFT.up * g.speed, want = clamp((top - t.y) * 2.2, -rise * .35, rise); t.vy += (want - t.vy) * (1 - Math.exp(-dt / .2)); if (t.up > LIFT.fuel) t.stage = 2;
      } else { t.vy = Math.max(t.vy - MOVE.g * dt * (t.vy > -160 && t.up < LIFT.fuel + 1 ? .35 : 1), -900); t.up += dt; }
      if (t.fly) { t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; this.collide(t, man ? 16 : t.r, this.feet(t)); const fl = this.floorAt(t.x, t.z, this.feet(t)) + (man ? 0 : t.r); if (t.stage === 2 && t.y <= fl) { t.y = fl; t.vx = t.vy = t.vz = 0; t.fly = false; t.ground = true; t.stage = 0; t.dirT = this.R(.7, 1.5); } }
    } else if (g.ai === 'tower') {
      const qx = t.ax - t.x, qz = t.az - t.z, q = Math.hypot(qx, qz) || 1;
      if (!t.stage) { const v = MOVE.sprint * g.speed; wx = qx / q * v; wz = qz / q * v; if (q < 26) { t.stage = 1; t.fly = true; t.ground = false; t.up = 0; t.dirT = this.R(g.a, g.b); this.ev.push({ k: 'zip', t }); } }
      if (t.stage) {
        free = false; t.up += dt; t.dirT -= dt;
        if (t.stage === 1) {
          // 挂在绳子上：身体贴到绳子旁边，速度很快升到每秒 600
          const k = 1 - Math.exp(-dt / .06), v = LIFT.rope * g.speed * smooth(0, .22, t.up); t.vx = qx * k / dt * (1 - 14 / Math.max(14, q)); t.vz = qz * k / dt * (1 - 14 / Math.max(14, q)); t.vy = v; t.grip = Math.min(1, t.grip + dt / .12);
          if (t.dirT <= 0) { t.dirT = this.R(g.a, g.b); if (this.rng() * 100 < g.jump) { const a = this.rng() * TAU; t.stage = 2; t.up = 0; t.vx = Math.cos(a) * 190; t.vz = Math.sin(a) * 190; t.vy = MOVE.jumpV; } }
        } else { t.grip = Math.max(0, t.grip - dt / .1); t.vy -= MOVE.g * dt; if (t.up > .22) { t.vx += (qx * 5 - t.vx) * (1 - Math.exp(-dt / .08)); t.vz += (qz * 5 - t.vz) * (1 - Math.exp(-dt / .08)); } if (t.up > .5) { t.stage = 1; t.up = 0; } }
        t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; if (t.y - t.ay > LIFT.top) return this.flee(t);
      }
    }
    if (free && g.ai !== 'still') {
      // 人形靶在空中不改变方向；球没有脚，平滑地变速。速度倍率大于 1 的，整套走路按倍率放大
      if (g.ai !== 'air') { if (!man) { const k = 1 - Math.exp(-dt / .11); t.vx += (wx - t.vx) * k; t.vz += (wz - t.vz) * k; } else if (t.ground) { if (t.slide > 0) skid(t, dt, MOVE.slideD); else { const l = Math.hypot(wx, wz), k = Math.max(1, g.speed); tread(t, l ? wx / l : 0, l ? wz / l : 0, l, dt * k, k, t.wantC > 0); } } }
      t.x += t.vx * dt; t.z += t.vz * dt;
      if (this.collide(t, man ? 16 : t.r, this.feet(t))) { if (g.ai !== 'peek') t.dir = -t.dir; }
    }
    // 挨了一拳往后退一米左右。本来有固定位置和路线的，退完自己走回去
    if (t.kT > 0) { const k = t.kT / MEL.pushT * dt; t.kT -= dt; t.x += t.kx * k; t.z += t.kz * k; t.off = ['still', 'patrol', 'peek'].includes(g.ai); this.collide(t, 16, this.feet(t)); }
    else if (t.off) {
      const still = g.ai === 'still'; let ex = t.x - t.ax, ez = t.z - t.az; if (!still) { const s = ex * t.rx + ez * t.rz; ex -= s * t.rx; ez -= s * t.rz; }
      const l = Math.hypot(ex, ez), k = Math.min(1, MOVE.walk * dt / (l || 1)); t.x -= ex * k; t.z -= ez * k; t.off = k < 1; if (still) { t.vx = t.off ? -ex / l * MOVE.walk : 0; t.vz = t.off ? -ez / l * MOVE.walk : 0; }
    }
    // 竖直方向：人形始终受重力；球只有弹跳和弹起时才受重力
    if (!t.fly && (man || g.ai === 'bounce' || g.ai === 'air')) {
      const rest = man ? 0 : t.r, fl = this.floorAt(t.x, t.z, t.y - rest) + rest;
      if (!t.ground || t.y > fl + 1) { t.vy -= MOVE.g * dt; t.y += t.vy * dt; t.ground = false; if (t.y <= fl && t.vy <= 0) { t.y = fl; t.vy = 0; t.ground = true; } } else t.y = fl;
    }
    if (man) {
      t.crouch = clamp(t.crouch + (t.wantC ? dt / .16 : -dt / .18), 0, 1); t.phase += Math.hypot(t.vx, t.vz) * dt * .062;
      if (g.ai !== 'still') t.yaw += wrap180(this.faceYaw(t) - t.yaw) * (1 - Math.exp(-dt * 12));
    }
    if (t.jx || t.jz) { const k = Math.exp(-dt / .07); t.jx *= k; t.jz *= k; if (Math.abs(t.jx) + Math.abs(t.jz) < .02) t.jx = t.jz = 0; }
    t.build(); if (g.fire) this.enemyFire(t, dt);
  }
  // 飞到顶、跑掉了
  flee(t) { this.st.missed++; t.alive = false; t.deadT = 0; this.ev.push({ k: 'flee', t }); }
  // 还击：先有反应时间，瞄准点总是慢半拍，所以横移能躲掉一部分子弹
  enemyFire(t, dt) {
    const p = this.pl, f = FIREBACK[t.g.fire], w = WBYID.r301, c = t.caps, ball = t.kind === 'ball', mx = ball ? t.x : (c[35] + c[51]) / 2, my = ball ? t.y : c[36] + 2, mz = ball ? t.z : (c[37] + c[53]) / 2;
    if (t.gunT == null) { t.gunT = -f.react - this.rng() * .25; t.ammo = 21; t.tx = p.x + this.R(-40, 40); t.ty = p.y + 45; t.tz = p.z; t.err = f.err * 2; t.losT = 0; t.los = false; }
    t.losT -= dt; if (t.losT <= 0) { t.losT = .1; const v = !this.cover.some(b => segBox(mx, my, mz, p.x - mx, p.y + p.eye - 6 - my, p.z - mz, b) <= 1); if (v && !t.los) t.gunT = Math.min(t.gunT, -f.react * .7); t.los = v; }
    const k = 1 - Math.exp(-dt / f.aim); t.tx += (p.x - t.tx) * k; t.ty += (p.y + p.eye * .72 - t.ty) * k; t.tz += (p.z - t.tz) * k; t.err += (f.err - t.err) * (1 - Math.exp(-dt * 1.4));
    if (t.ammo <= 0) { t.gunT += dt; if (t.gunT > w.re[0]) { t.gunT = 0; t.ammo = 21; } return; }
    if (!t.los) { t.gunT = Math.min(t.gunT, 0); return; }
    t.gunT += dt;
    while (t.gunT > 0 && t.ammo > 0) {
      t.gunT -= 1 / w.rof; t.ammo--; if (t.ammo % 9 === 0) t.gunT -= this.R(.15, .5);
      const q = t.err * (.5 + t.D / 1200), ax = t.tx + (this.rng() + this.rng() - 1) * q, ay = t.ty + (this.rng() + this.rng() - 1) * q, l = Math.hypot(ax - mx, ay - my, t.tz - mz) || 1, v = w.v / l;
      this.eshots.push({ x: mx, y: my, z: mz, px: mx, py: my, pz: mz, sx: mx, sy: my, sz: mz, vx: (ax - mx) * v, vy: (ay - my) * v, vz: (t.tz - mz) * v, t: 0, from: t }); this.ev.push({ k: 'eshot', x: mx, y: my, z: mz });
    }
    if (t.ammo <= 0) t.gunT = 0;
  }
  flyEnemy(dt) {
    const p = this.pl, L = this.eshots, c = this.pcap ||= new Float32Array(8); c[0] = c[3] = p.x; c[1] = p.y + 10; c[2] = c[5] = p.z; c[4] = p.y + p.eye; c[6] = 11;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i]; if (!s) continue; s.px = s.x; s.py = s.y; s.pz = s.z; const dx = s.vx * dt, dy = s.vy * dt, dz = s.vz * dt, u = segCapsule(s.x, s.y, s.z, dx, dy, dz, c, 0, 0); let wall = 2; for (const b of this.cover) wall = Math.min(wall, segBox(s.x, s.y, s.z, dx, dy, dz, b));
      if (u < 2 && u <= wall) { L.splice(i, 1); this.hurt(15, s); if (!L.length) return; continue; }
      s.x += dx; s.y += dy; s.z += dz; s.t += dt; if (wall < 2 || s.t > .5 || s.y < 0) L.splice(i, 1);
    }
  }
  hurt(d, s) {
    const p = this.pl, f = s.from; if (this.count > 0) return; this.slow(); p.hurtT = 0; p.got += d; this.st.got += d;
    const a = Math.min(p.sh, d), broke = p.sh > 0 && a >= p.sh; p.sh -= a; p.hp -= d - a; this.ev.push({ k: 'hurt', yaw: Math.atan2(f.x - p.x, -(f.z - p.z)) / DEG, x: f.x, z: f.z, from: f, broke, flesh: d > a, tier: this.shield });
    if (p.hp <= 0) { this.st.deaths++; this.ev.push({ k: 'die', left: Math.ceil(f.hp + f.sh) }); p.got = 0; p.hp = 100; p.sh = SHIELDS[this.shield].v; this.eshots.length = 0; for (const t of this.targets) { t.gunT = null; if (t.alive) t.refill(); } }
  }

  // ── 开火 ──
  // 收起武器：键盘有单独的键；手柄按住换枪键不松，枪收好以后就不再拿出来。收着的时候开火就是挥拳，瞄准、换弹、按换枪键会把刚才那把拿出来。
  // slotHit 是直接拿第几把：已经拿着的不动，正在收枪的改成拿它
  updateGun(dt, inp, live, first) {
    const g = this.gun, p = this.pl, put = (to, stow) => { this.swapTo = to; this.stow = stow; this.swapT = (g.w.hol ?? g.cls.hol) * g.stock; if (g.state === 'reload') g.state = 'ready'; g.burst = 0; this.ev.push({ k: 'holster' }); }, draw = () => { const n = this.gun; this.away = false; this.holdT = -1e9; n.state = 'draw'; n.t = 0; n.z = 0; n.cont = false; this.ev.push({ k: 'draw' }); };
    this.holdT = inp.swap ? this.holdT + dt : 0; const mel = this.mel, tap = first && inp.fire && !this.trig; this.trig = !!inp.fire; mel.t += dt; mel.want -= dt; if (live && !mel.hit && mel.t >= MEL.hit) this.punch();
    if (live && first && (inp.meleeHit || (tap && this.away))) mel.want = MEL.soon;
    if (mel.want > 0 && live && !p.hands && this.swapTo < 0 && mel.t >= MEL.dur) { mel.want = mel.t = 0; mel.n++; mel.hit = false; mel.go = this.S.lunge; mel.to = mel.go ? this.near(MEL.pull, MEL.turn) : null; if (!this.away) { if (g.state === 'reload') g.state = 'ready'; g.burst = 0; this.endClip(g); } this.ev.push({ k: 'melee', n: mel.n, id: this.S.heir }); }
    // 这一下还没打完就按了换枪或收枪，记着，打完马上做
    if (mel.t < MEL.dur) { if (first && (inp.stowHit || inp.swapHit || inp.slotHit)) mel.next = inp.stowHit ? 2 : inp.swapHit ? 1 : 2 + inp.slotHit; g.t += dt; g.cont = false; g.z = Math.max(0, g.z - dt / .12); return; }
    const slot = first ? (inp.slotHit || Math.max(0, mel.next - 2)) - 1 : -1, pick = slot >= 0 && !!this.slots[slot];
    if (this.swapTo >= 0) { if (pick) { this.swapTo = slot; this.stow = false; } this.swapT -= dt; g.z = Math.max(0, g.z - dt / .15); if (this.swapT <= 0) { const to = this.swapTo; this.endClip(g); this.swapTo = -1; if (this.stow || inp.swap) this.away = true; else { this.cur = to; draw(); } } return; }
    const stow = first && (inp.stowHit || mel.next === 2), swap = first && (inp.swapHit || mel.next === 1); if (first) mel.next = 0;
    if (this.away && first && (inp.lookHit || (inp.reloadHit && this.S.heir !== 'none'))) { this.ev.push({ k: 'look' }); return; }
    if (this.away) { if (p.hands) return; if (pick) this.cur = slot; if (inp.ads || (first && inp.reloadHit) || swap || stow || pick) draw(); return; }
    if (stow) return put(this.cur, true); if (pick && slot !== this.cur) return put(slot, false); if (swap && this.slots[1]) return put(1 - this.cur, false); if (!this.slots[1] && this.holdT > .25) return put(0, true);
    const reload = () => { if (g.startReload()) { this.endClip(g); this.ev.push({ k: 'reload', dur: g.dur }); } };
    if (first && inp.reloadHit) reload();
    const semi = g.w.mode === 'semi'; this.tick = !this.tick;          // 单发的枪，自动开火是一下一下地点
    g.update(dt, this.now, live && (this.auto ? !semi || this.tick : inp.fire), inp.ads && !p.mt && !p.wall, p, () => this.shoot(g), this.ev);          // 爬墙和翻越时不能开镜
    if (g.ammo <= 0 && g.state === 'ready' && g.fireT > .06 && !g.burst) { if (this.T.infinite || this.sc.inf) { this.endClip(g); g.ammo = g.magMax; this.ev.push({ k: 'magin' }); } else if (this.S.autoReload || inp.fire || this.auto) reload(); }
  }
  // 离身体表面 reach 以内、左右 cone 度以内的人里，最靠近准星的那个
  near(reach, cone) {
    const p = this.pl, ey = p.y + p.eye; let best = null, bo = cone;
    for (const t of this.targets) if (t.alive) { const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), lo = this.feet(t), hi = lo + this.tall(t), o = Math.abs(wrap180(Math.atan2(dx, -dz) / DEG - this.view.yaw)); if (d - girth(t) > reach || lo > ey + 40 || hi < p.y || (d > 24 && o > bo) || this.blocked(p.x, ey, p.z, t)) continue; bo = d > 24 ? o : 0; best = t; }
    return best;
  }
  // 人和人不能穿过去：贴上了就把玩家挡在外面
  shove(t) {
    const p = this.pl, dx = p.x - t.x, dz = p.z - t.z, r = MOVE.hull + girth(t) - 2, d2 = dx * dx + dz * dz; if (d2 >= r * r || p.y >= t.y + this.tall(t) - 4 || p.y + MOVE.h <= t.y) return;
    const d = Math.sqrt(d2), ux = d > .01 ? dx / d : -Math.sin(p.yaw * DEG), uz = d > .01 ? dz / d : Math.cos(p.yaw * DEG), v = p.vx * ux + p.vz * uz; p.x += ux * (r - d); p.z += uz * (r - d); if (v < 0) { p.vx -= ux * v; p.vz -= uz * v; } this.collide(p, MOVE.hull, p.y);
  }
  // 近战吸附：出手的时候挑好人，人扑过去，视角也转过去。只挪位置，不改速度，和游戏一样；先快后慢，0.35 秒到位。站在地上时不管上下。
  // 前面没有人的时候，推着前就往前冲一小步：走着、蹲着会快一点，冲刺时没有用
  lunge(dt, inp) {
    const m = this.mel, p = this.pl, walk = this.sc.walk, q = m.push; if (q) { const k = q.t / MEL.pushT * dt; q.t -= dt; if (walk && !p.mt && !p.wall) { p.x += q.x * k; p.z += q.z * k; this.collide(p, MOVE.hull, p.y); } if (q.t <= 0) m.push = null; }
    if (!m.go) return; const t = m.to, left = MEL.time - m.t; if (left <= 0 || p.hands || p.mt || (t && !t.alive)) { m.go = false; return; } let ux = Math.sin(p.yaw * DEG), uz = -Math.cos(p.yaw * DEG), s = 0;
    if (t) {
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1, gap = d - girth(t) - MEL.stop, k = 1 - Math.exp(-dt / .055), own = (p.vx * dx + p.vz * dz) / d; ux = dx / d; uz = dz / d; s = gap > 0 ? 2 * gap / left - own : -Math.max(0, own);
      if (d > 24) p.yaw = wrap180(p.yaw + wrap180(Math.atan2(dx, -dz) / DEG - this.view.yaw) * k); if (!p.ground) p.pitch = clamp(p.pitch + (Math.atan2(this.feet(t) + this.tall(t) * .7 - p.y - p.eye, d) / DEG - this.view.pitch) * k, -89, 89);
    } else s = Math.max(0, 2 * MEL.step * clamp(inp.ly, 0, 1) * left / MEL.time ** 2 - Math.max(0, p.vx * ux + p.vz * uz));
    if (walk && s) { p.x += ux * s * dt; p.z += uz * s * dt; this.collide(p, MOVE.hull, p.y); }
  }
  // 对着墙出拳：离墙不太近也不太远，人会被弹开一下。跳起来出拳的话，落地还带着速度，马上按下蹲就能滑出去（出拳加速）；站在地上只退半步。弹多快没有查到，是估计的
  knock() {
    const p = this.pl, w = !p.mt && !p.wall && this.wallAt(MEL.gap[1] + 20, .8); if (!w) return; const near = w.d < MEL.gap[0], far = w.d > MEL.gap[1]; if (near || far) { this.ev.push({ k: 'knock', why: near ? 'near' : 'far' }); return; }
    const m = this.mel, into = Math.min(0, p.vx * w.nx + p.vz * w.nz); p.vx += (MEL.wall - into) * w.nx; p.vz += (MEL.wall - into) * w.nz; p.shoveT = p.ground ? 0 : MEL.wallT; p.tired = true; m.go = false; this.ev.push({ k: 'knock', ok: true });
  }
  punch() {
    const p = this.pl, m = this.mel, ey = p.y + p.eye, t = this.near(MEL.reach, MEL.cone); m.hit = true; if (!t) return this.knock();
    // 打中：两个人都往后弹开，视角停一下，扑的动作到这里结束
    const dx = t.x - p.x, dz = t.z - p.z, l = Math.hypot(dx, dz) || 1; if (m.go) { m.go = false; m.stun = MEL.stun; m.push = { x: -dx / l * MEL.push / 2, z: -dz / l * MEL.push / 2, t: MEL.pushT }; } if (t.kind === 'man' && !['smooth', 'air', 'valk', 'jets', 'tower'].includes(t.g.ai)) { t.kx = dx / l * MEL.push; t.kz = dz / l * MEL.push; t.kT = MEL.pushT; }
    const y = clamp(ey + Math.tan(this.view.pitch * DEG) * 40, this.feet(t) + 8, this.feet(t) + this.tall(t) - 6); this.damage(t, 1, { dm: { b: MEL.dmg, h: MEL.dmg, l: MEL.dmg }, id: ++this.shotId, t: 0, x: t.x + (p.x - t.x) * .15, y, z: t.z + (p.z - t.z) * .15, mel: true });
  }
  endClip(g) {
    const c = this.clip; if (c.shots >= 3) { const r = { w: g.w.id, shots: c.shots, hits: c.hits, marks: c.marks, acc: c.hits / c.shots, beat: Beat.sums(this.beat.clip) }; if (this.st.mags.length < 500) this.st.mags.push({ w: r.w, shots: r.shots, hits: r.hits }); this.last = r; this.ev.push({ k: 'clip', r }); }
    this.clip = { shots: 0, hits: 0, marks: [] }; this.beat.clip = this.beat.blank();
  }
  shoot(g) {
    const p = this.pl, w = g.w, sp = g.spread(p) * .5, id = ++this.shotId; this.st.shots++; this.clip.shots++;
    const pel = g.pellets;
    if (!pel) this.spawn(g, sp, 0, 0, id);
    else { const k = pel.s / 512 * (g.z > .5 && pel.ads || 1) * lerp(1, .15, g.choke); for (const q of pel.p) this.spawn(g, 0, Math.atan(q[0] * k) / DEG, Math.atan(q[1] * k) / DEG, id, pel.b ? pel : w); }
    this.recoil.kick(g.rec, g.stab, g.z, !p.ground); this.recIdx = this.recoil.i; this.ev.push({ k: 'shot', w, ads: g.z, left: g.ammo });
  }
  // 子弹有飞行时间和下坠；枪口仰角按归零距离校准
  spawn(g, half, oy, op, id, dm = g.w) {
    const p = this.pl, w = g.w, a = this.rng() * TAU, r = half * Math.sqrt(this.rng()), G = MOVE.g * (w.g ?? g.cls.g), D = g.cls.zero * M, tz = D / w.v, zero = Math.atan(.5 * G * tz * tz / D) / DEG;
    const d = dirOf(this.view.yaw + Math.cos(a) * r + oy, this.view.pitch + Math.sin(a) * r + op + zero, this.d3), y = p.y + p.eye;
    this.shots.push({ x: p.x, y, z: p.z, px: p.x, py: y, pz: p.z, sx: p.x, sy: y, sz: p.z, vx: d[0] * w.v, vy: d[1] * w.v, vz: d[2] * w.v, G, w, dm, t: 0, id, hs: w.hs ?? g.cls.hs, gone: false });
  }
  flyShots(dt) {
    const L = this.shots;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i]; if (s.gone) { L.splice(i, 1); continue; }
      s.px = s.x; s.py = s.y; s.pz = s.z; const dx = s.vx * dt, dy = (s.vy - .5 * s.G * dt) * dt, dz = s.vz * dt; s.vy -= s.G * dt; s.t += dt;
      let best = 2, tgt = null, part = 0, wall = null; const pad = s.hs * Math.min(1, s.t / .05);
      for (const t of this.targets) {
        if (!t.alive) continue; const q = 60 * Math.max(1, t.size); if (Math.abs(t.x - s.x) > Math.abs(dx) + q || Math.abs(t.z - s.z) > Math.abs(dz) + q) continue;
        for (let k = 0; k < t.n; k++) { const u = segCapsule(s.x, s.y, s.z, dx, dy, dz, t.caps, k * 8, pad); if (u < best) { best = u; tgt = t; part = t.caps[k * 8 + 7]; } }
      }
      for (const b of this.boxes) { const u = segBox(s.x, s.y, s.z, dx, dy, dz, b); if (u < best) { best = u; tgt = null; wall = b; } }
      if (s.y + dy < 0) { const u = s.y / -dy; if (u < best) { best = u; tgt = null; wall = null; } }
      if (best <= 1) { s.x += dx * best; s.y += dy * best; s.z += dz * best; s.gone = true; const T0 = this.targets[0]; if (this.clip.marks.length < 100 && T0) this.clip.marks.push([(s.x - T0.x) / M, (s.y - T0.y) / M]); if (tgt) this.damage(tgt, part, s); else this.ev.push({ k: 'wall', x: s.x, y: s.y, z: s.z, b: wall }); }
      else { s.x += dx; s.y += dy; s.z += dz; if (s.t > 1.5) L.splice(i, 1); }
    }
  }
  damage(t, part, s) {
    const w = s.dm, st = this.st, sc = this.sc; if (this.count > 0 || !t.alive) return;
    if (s.mel) this.lastHit = s.id; else if (this.lastHit !== s.id) { st.hits++; this.clip.hits++; if (part === 0) st.heads++; this.lastHit = s.id; }
    let d = part === 0 ? w.h : part === 2 ? w.l : w.b; if (sc.only && part !== 0) d = 0; else if (sc.one) d = t.hp + t.sh;
    if (t.firstHit < 0 && d) t.firstHit = this.now - s.t;
    const a = Math.min(t.sh, d), tier = t.sh > 0 ? t.shIdx : -1, broke = t.sh > 0 && a >= t.sh, real = Math.min(d, t.sh + t.hp); t.sh -= a; t.hp -= d - a; t.hitT = 0; t.reveal = 4; if (broke) t.crackT = 0; st.dmg += sc.one ? 0 : real;
    const foe = t.g.fire > 0 && t.kind === 'man', kill = t.hp <= 0; if ((foe || (s.mel && t.kind === 'man')) && d) { const x = s.vx ?? t.x - this.pl.x, z = s.vz ?? t.z - this.pl.z, l = Math.hypot(x, z) || 1, j = part === 0 ? 3 : part === 2 ? .8 : 2; t.jx += x / l * j; t.jz += z / l * j; const q = Math.hypot(t.jx, t.jz); if (q > 4) { t.jx *= 4 / q; t.jz *= 4 / q; } if (kill && foe) t.fall = [x / l, z / l]; }
    this.ev.push({ k: 'hit', t, d, head: part === 0, leg: part === 2, tier, broke, kill, mel: !!s.mel, x: s.x, y: s.y, z: s.z, id: s.id });
    if (kill) {
      if (t.g.fire) { this.ev.push({ k: 'won', got: this.pl.got }); this.pl.got = 0; }
      st.kills++; if (st.ttk.length < 2000) { st.ttk.push(this.now - s.t - t.firstHit); st.react.push(this.now - t.born); } t.born = this.now;
      if (t.g.endless) t.refill(); else { t.alive = false; t.deadT = 0; if (t.g.fire) this.eshots.length = 0; }
    }
  }
  finish(done) { if (this.over) return; this.over = true; this.done = done; this.endClip(this.gun); this.ev.push({ k: 'over' }); }
  score() {
    const s = this.st, c = this.sc, pen = c.miss * Math.max(0, s.shots - s.hits), pct = (a, b) => (b > 0 ? Math.round(1000 * a / b) / 10 : 0);
    // 扣分最多扣到 0
    switch (c.score) { case 'dmg': return Math.max(0, s.dmg - pen); case 'hit': return Math.max(0, s.hits - pen); case 'head': return Math.max(0, s.heads - pen); case 'track': return pct(s.onT, s.aimT); case 'acc': return pct(s.hits, s.shots); case 'beat': return Beat.sums(this.beat.sum).p ?? 0; case 'mb': return s.mb.ok; case 'wb': return s.wb.ok; case 'mv': return this.tech?.ok ?? 0; case 'time': return Math.round(this.elapsed * 100) / 100; default: return Math.max(0, s.kills - s.reach - pen); }
  }
}
