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
  const hip = SENS.hip[S.look - 1], base = { hip, p: CURVES[S.curve].p, pts: CURVES[S.curve].pts, dz: DZ_LOOK[S.dzLook].v, outer: OUTER_DEFAULT, zs };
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
    const nx = x / m, ny = y / m, c = lookOut(t, s), q = z > .5 ? s.ads : s.hip;
    const ramp = this.edge > 0 ? (q[4] > 0 ? polyAt(ACCEL, clamp((this.edge - q[5]) / q[4], 0, 1)) : this.edge > q[5] ? 1 : 0) : 0;
    this.out = c; this.ramp = ramp;
    this.yaw = nx * (c * lerp(s.hip[0], s.ads[0], z) + ramp * lerp(s.hip[2], s.ads[2], z));
    this.pitch = ny * (c * lerp(s.hip[1], s.ads[1], z) + ramp * lerp(s.hip[3], s.ads[3], z));
  }
}

// ── 后坐力 ──
// 平滑后坐力的倍率：反着后坐力转视角时，后坐力剩几分之一。最后一档是玩家自己填的
const smoothOf = S => [1, 2, 3, 2.5, S.smoothMul, 2.1][S.smoothRecoil] ?? 1, EASE = 3, BACK = .15;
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
  kick(r, stab, z, air, far) {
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
    const f = lerp((1 - r.frac) * lerp(1, r.ks || 1, Math.min(1, this.i / 6)), r.fa ? 1 - r.fa[far ? 1 : 0] : 1, z) * (air ? lerp(1, r.air, z) : 1);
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
    this.magMax = w.mag[lvl]; this.ammo = this.magMax; this.z = 0; this.bm = -1; this.bmN = 0; this.choke = 0; this.sk = 0; this.skT = 9; this.mv = 0; this.spin = 0;
    this.stock = stockOf(w, lvl); this.draw(); this.next = 0; this.burst = 0; this.burstN = 0; this.burstEnd = -9; this.edge = -9; this.wasTrig = false; this.filled = false; this.out = 0; this.fireT = 9;
    this.rel = 1; this.kick = w.kick || this.cls.kick; this.fov = this.fov1 = gunFov(w, optic); this.fovT = 1; this.stab = w.bar === 'stab' ? lvl : 0; this.laser = w.bar === 'laser' ? LASER[lvl] : 1;
  }
  // 掏出来。dur 换弹时也用，每次掏枪都要重新算，不然换过弹以后掏枪会和换弹一样慢
  draw() { this.state = 'draw'; this.t = 0; this.dur = (this.w.dep ?? this.cls.dep) * this.stock; }
  get reloading() { return this.state === 'reload'; }
  // 换到镜子的另外一档，视野花一小会儿跟过去
  turn(o) { this.optic = o; this.fov0 = this.fov; this.fov1 = gunFov(this.w, o); this.fovT = 0; }
  // 打到一半停下：换枪、出拳、换弹
  halt() { this.burst = 0; this.bm = -1; }
  // 拉枪栓的时候要不要关镜（克莱伯）
  get bolting() { const c = this.w.cyc; return !!this.w.out0 && this.state === 'ready' && this.ammo > 0 && this.fireT >= c[0] && this.fireT < c[0] + c[1]; }
  // 这一枪打出的弹丸：霰弹枪一直是，装了粉碎帽的枪只在腰射时是
  get pellets() { return this.w.pel || (this.z < .5 && this.w.shat) || null; }
  startReload() {
    if (this.state !== 'ready' || this.ammo >= this.magMax || this.bm >= 0) return false;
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
    this.t += dt; this.fireT += dt; if (this.fovT < 1) { this.fovT = Math.min(1, this.fovT + dt / ZOOMT); this.fov = lerp(this.fov0, this.fov1, smooth(0, 1, this.fovT)); }
    // 霰弹枪上膛的声音。最后一发打完不上膛；一直按着连发的，下一枪的声音就在那一刻，不用再响
    const C = CYCLE[w.id]; if (C && this.fireT < 3 && this.state === 'ready' && this.ammo > 0) { const iv = 1 / rofOf(w, this.lvl); for (const [at, s, v] of C) { const T = at > 0 ? at * iv : iv + at; if (this.fireT >= T && this.fireT - dt < T && !(at === 0 && trig && w.mode === 'auto')) ev.push({ k: 'cycle', s, v, pan: w.dual ? (this.ammo % 2 ? .3 : -.3) : 0 }); } }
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
    const canAds = ads && this.state !== 'reload' && this.state !== 'draw' && !this.bolting;
    const zi = ((w.zi ?? this.cls.zi) + (this.optic.zi || 0)) * this.stock, zo = (w.zo ?? this.cls.zo);
    this.z = clamp(this.z + (canAds ? dt / zi : -dt / zo), 0, 1);
    this.choke = w.choke ? clamp(this.choke + (this.z >= 1 ? dt / w.choke : -dt / .2), 0, 1) : 0;
    // 扩散恢复
    this.skT += dt; if (this.skT > this.kick[2]) this.sk = Math.max(0, this.sk - this.kick[3] * dt);
    const moving = pl.ground && Math.hypot(pl.vx, pl.vz) > 60, mvMax = Math.max(0, w.hip[1] - w.hip[0]);
    this.mv = moving ? Math.min(mvMax, this.mv + 3 * dt) : Math.max(0, this.mv - 10.5 * dt);
    // 冲刺、爬墙以后要先把枪抬起来
    if (pl.sprinting || pl.hands) this.out = (w.out ?? this.cls.out) * this.stock; else if (this.out > 0) this.out -= dt;
    // 滋崩：按一下就停不下来。先滋一小会儿激光，隔一点算一下伤害，滋完再崩一下
    if (this.bm >= 0) {
      const B = w.beam; if (this.state !== 'ready') { this.bm = -1; return; } this.bm += dt; while (this.bmN < B.n && this.bm >= this.bmN * B.t / B.n) { this.bmN++; fire(1); }
      if (this.bm >= B.t) { this.bm = -1; this.next = now + B.cd; this.fireT = 0; fire(2); } return;
    }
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
    } else if (w.mode === 'beam') {
      if (now - this.edge < .12 && this.next <= now) { this.edge = -9; this.ammo = Math.max(0, this.ammo - w.beam.use); this.bm = 0; this.bmN = 0; }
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
const girth = t => (t.kind === 'ball' ? t.r : 16 * t.size * t.b.w);
class Target {
  constructor(g, i) {
    const man = g.shape === 'man';
    Object.assign(this, { g, i, kind: man ? 'man' : 'ball', part: g.shape === 'head' ? 0 : 1, size: g.size, r: (g.shape === 'head' ? 5.2 : 9) * g.size, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, pc: 0, yaw: 180, crouch: 0, wantC: 0, slide: 0, b: BODY[g.body] || BODIES[0], rig: man ? new Rig() : null, aim: 0, look: 0, ground: true, dir: 0, dirT: 0, fwd: 0, pt: null, home: 0, D: 0, ax: 0, az: 0, a: i * 2.4, shIdx: g.shield, hpMax: g.hp, shMax: SHIELDS[g.shield].v, hp: g.hp, sh: 0, alive: false, gone: false, deadT: 0, waitT: 0, age: 0, hitT: 9, crackT: 9, reveal: 0, firstHit: -1, stage: 0, side: 1, n: 0, gunT: null, fly: false, up: 0, grip: 0, rope: null, jx: 0, jz: 0 });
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
  const r = b[7]; if (!r) return lo;
  const x = r.d[1] === 'x', u0 = x ? ox : oz, du = x ? dx : dz, s0 = x ? b[0] : b[2], s1 = x ? b[3] : b[5], len = Math.max(1e-6, s1 - s0);
  const pos = r.d[0] === '+', k = (b[4] - r.h0) / len, f0 = oy - (r.h0 + k * (pos ? u0 - s0 : s1 - u0)), df = dy - (pos ? k * du : -k * du);
  if (Math.abs(df) < 1e-9) return f0 > 0 ? 2 : lo;
  const tp = -f0 / df; if (df > 0) hi = Math.min(hi, tp); else lo = Math.max(lo, tp);
  return lo > hi ? 2 : lo;
}
const dirOf = (yaw, pitch, o) => { const cp = Math.cos(pitch * DEG); o[0] = Math.sin(yaw * DEG) * cp; o[1] = Math.sin(pitch * DEG); o[2] = -Math.cos(yaw * DEG) * cp; return o; };

// 场地四周的岩壁 [x0, y0, z0, x1, y1, z1]
// 横移的靶子离墙多近开始躲（游戏单位）、场地中间那一片有多宽、绕出去跑多久（秒）、跑多快（平时的几倍）
const SHY = { gap: 130, mid: 900, T: [.9, 1.5], run: 1.45 };
const WALLS = [[-1530, 0, 700, 1530, 170, 730], [-1530, 0, -4530, -1500, 170, 730], [1500, 0, -4530, 1530, 170, 730], [-1530, 0, -4530, 1530, 170, -4500]];
const RAMPW = { '+x': '+x', '-x': '-x', '+z': '-z', '-z': '+z' };          // 地图 +z 对应世界 -z
const boxOf = b => {
  const q = [(b[0] - b[2] / 2) * M, (b[5] || 0) * M, (-b[1] - b[3] / 2) * M, (b[0] + b[2] / 2) * M, b[4] * M, (-b[1] + b[3] / 2) * M];
  if (b[6]) q[7] = { d: RAMPW[b[6]] || b[6], h0: (b[7] ?? b[5] ?? 0) * M };
  return q;
};

class Game extends Mover {
  // S 玩家设置，T 训练配置（武器等），spec 项目数据
  constructor(S, T, spec, seed) {
    super(); this.S = S; this.T = T; this.sc = spec; this.seed = seed ?? (Date.now() & 0x7fffffff); this.rng = makeRng(this.seed);
    this.ev = []; this.now = 0; this.look = new Look(); this.recoil = new Recoil(this.rng); this.beat = new Beat(); this.shotId = 0; this.d3 = [0, 0, 0];
    this.shield = spec.shield >= 0 ? spec.shield : T.shield;
    const [sx, sz, sy, sh] = spec.start; this.home = { x: sx * M, z: -sz * M, yaw: sy, y: 0 };
    this.pl = { x: this.home.x, y: 0, z: this.home.z, vx: 0, vy: 0, vz: 0, yaw: sy, pitch: 0, eye: MOVE.eye, crouch: 0, ground: true, sprinting: false, run: 0, moved: false, sliding: false, slideT: 0, slideCd: 0, boost: -1, crouchOn: false, duck: false, jumped: false, tired: false, jumpT: 9, landT: 9, airT: 9, ts: null, hp: 100, sh: SHIELDS[this.shield].v, slowCd: 0, hurtT: 9, bob: 0, land: 0,
      mt: null, wall: null, base: 0, att: 1e9, bump: 9, mtT: 9, mbT: 9, topT: 9, kickT: 9, mb: false, hands: false, dip: 0, tip: 0, got: 0, sg: null, shoveT: 0 };          // mt 正在翻的边；wall 正在爬的墙；base 能爬的范围从哪算起；att 上次抓墙的高度；bump 上次撞墙到现在多久；mb 是 MB 弹出去还没落地；dip、tip 镜头往下点和侧倾几度；hands 手没空拿枪
    this.cover = spec.boxes.map(boxOf); this.boxes = WALLS.concat(this.cover); this.map = spec.arena || null; if (this.map) fitArena(this, this.map, 1); this.pl.y = this.pl.base = this.home.y = this.floorAt(this.pl.x, this.pl.z, sh != null ? sh * M : 1e6);
    this.shots = []; this.eshots = []; this.aa = { t: null, w: 0, on: false, e: 9, f: 0, dy: 0, dp: 0, R: 0, d: 0, c: 0, go: { t: null, y: 0, p: 0 } }; this.over = false; this.on = false; this.elapsed = 0;
    this.foeErr = {}; this.foeLost = {}; this.st = { foe: [0, 0], shots: 0, hits: 0, heads: 0, dmg: 0, kills: 0, deaths: 0, reach: 0, missed: 0, ttk: [], react: [], onT: 0, aimT: 0, mags: [], errN: 0, err: 0, lagN: 0, lag: 0, errY: 0, mb: { n: 0, ok: 0, early: 0, late: 0, miss: 0, at: 0 }, wb: { n: 0, ok: 0, early: 0, low: 0, high: 0, held: 0, up: 0, top: 0 }, got: 0 };
    this.clip = { shots: 0, hits: 0, marks: [] }; this.view = { yaw: sy, pitch: 0 }; this.recIdx = 0; this.jumpTry = this.taps = this.fdt = this.holdT = 0; this.away = this.stow = this.trig = false; this.still = 9; this.mel = { t: 9, n: 0, hit: true, next: 0, want: 0, go: false, to: null, stun: 0, push: null };
    const lvl = spec.lvl >= 0 ? spec.lvl : T.lvl, w1 = WBYID[spec.weapon || T.weapon], w2 = WBYID[T.weapon2], op = (w, i) => this.opticFor(w, spec.optic >= 0 ? spec.optic : i);
    this.slots = [this.arm(w1, lvl, op(w1, T.optic))]; if (!spec.weapon && w2) this.slots.push(this.arm(w2, lvl, op(w2, T.optic2)));
    this.cur = 0; this.swapTo = -1; this.swapT = 0; this.dur = spec.time; this.left = spec.time; this.count = spec.time || spec.goal ? 3 : 0;
    // 有地图，或者对手是天榜猎杀，就给人机一张认路的图。天榜只在箱子那一片活动
    const top = spec.groups.some(g => g.ai === 'duel' && RANKS[g.rank].camp) && this.cover.length > 2; this.area = this.map || !top ? null : campZone(this.cover);
    const seeds = this.map ? [...this.map.spawns.map((_, i) => spawnOf(this.map, 0, i)), ...(this.map.spawns2 || this.map.spawns).map((_, i) => spawnOf(this.map, 1, i)), ...(this.map.duel ? [spawnOf(this.map, 0, 0, true), spawnOf(this.map, 1, 0, true)] : [])].map(q => [q[0] * M, -(q[1] + AR.at) * M, q[3] != null ? q[3] * M : 1e6]) : [[this.home.x, this.home.z, this.home.y]];
    this.nav = this.map || top ? new Nav(this.cover, this.area || this.yard, seeds) : null;
    this.ropes = spec.groups.filter(g => g.ai === 'tower').flatMap(g => g.pts.map(p => [p[0] * M, -p[1] * M]));
    this.fallen = []; this.targets = []; for (const g of spec.groups) for (let i = 0; i < g.n; i++) this.targets.push(new Target(g, this.targets.length));
    this.targets.forEach((t, i) => { this.place(t); if (t.g.ai === 'air') t.waitUp = i * .8 + .1; });
    this.sens = resolveSens(S, this.gun.optic);
    // 身法练习的裁判；超级滑翔按多少帧算
    this.tech = spec.tech ? new Tech(spec.tech, this) : null; this.fps = T.fps || 60;
  }
  // MB 用哪个键。练超级滑翔时跳跃键不能是 MB，临时换成下蹲键
  get mbBy() { return this.sc.tech === 'sg' && this.S.mb === 'jump' ? 'crouch' : this.S.mb; }
  arm(w, lvl, o) { const g = new Gun(w, lvl, o, this.rng); g.rel = relOf(this.T, w.id); return g; }
  opticFor(w, id) { const a = optsOf(w); return OPTICS[a.includes(id) ? id : a[a.length - 1] < id ? a[a.length - 1] : 0]; }
  setOptic(id) { const g = this.gun, o = this.opticFor(g.w, id); g.optic = o; g.fov = g.fov1 = gunFov(g.w, o); g.fovT = 1; return o; }
  get gun() { return this.slots[this.cur]; }
  setWeapon(id, opt) { const w = WBYID[id], g = this.slots[this.cur] = this.arm(w, this.gun.lvl, this.opticFor(w, opt)); this.recoil.reset(); this.clip = { shots: 0, hits: 0, marks: [] }; this.swapTo = -1; this.away = false; return g; }
  // 从枪架上拿：换掉手里这一把，像刚掏出来一样
  takeGun(id, opt) { this.endClip(this.gun); const g = this.setWeapon(id, opt); this.holdT = -1e9; g.draw(); g.z = 0; g.cont = false; this.ev.push({ k: 'draw' }); return g; }
  R(a, b) { return a + (b - a) * this.rng(); }
  faceYaw(t) { return Math.atan2(this.pl.x - t.x, -(this.pl.z - t.z)) / DEG; }

  // 在项目规定的范围里找一个空位
  place(t, at) {
    const g = t.g, p = this.sc.walk ? this.pl : this.home, man = t.kind === 'man', ox = t.x, oz = t.z, old = t.pt != null || t.age > 0; let py = null;
    if (g.pts.length) {
      const used = this.targets.filter(o => o !== t && o.alive && o.g === g).map(o => o.pt);
      const free = g.pts.map((_, i) => i).filter(i => !used.includes(i) && (i !== t.pt || g.pts.length <= g.n));
      const k = !free.length ? t.pt ?? 0 : t.pt == null ? free[0] : free[Math.floor(this.rng() * free.length)];
      t.pt = k; t.x = g.pts[k][0] * M; t.z = -g.pts[k][1] * M;
    } else if (old && man && g.ai === 'duel' && RANKS[g.rank].camp && this.nav && (at ||= nestFoe(this, t, [this.pl.x, this.pl.z, this.pl.y], this.pl.eye))) { [t.x, t.z, py] = at; t.nest = at; t.rest = this.now + NEST.rest; } else if (this.map) [t.x, t.z, py] = this.seat(t, !old); else {
      const prev = Math.atan2(ox - p.x, -(oz - p.z)) / DEG, gap = old && g.ai === 'still' ? Math.min(9, g.arc * .5) : 0;
      for (let k = 0; k < 24; k++) {
        const a = this.home.yaw + this.R(-g.arc, g.arc), d = this.R(g.near, g.far) * M;
        t.x = p.x + Math.sin(a * DEG) * d; t.z = p.z - Math.cos(a * DEG) * d;
        if (t.x < -1440 || t.x > 1440 || t.z > 640 || t.z < -4440) continue; if (this.area && (t.x < this.area[0] + 24 || t.x > this.area[2] - 24 || t.z < this.area[1] + 24 || t.z > this.area[3] - 24)) continue;
        if (gap && Math.abs(wrap180(a - prev)) < gap) continue;
        if (man && this.cover.some(b => t.x > b[0] - 20 && t.x < b[3] + 20 && t.z > b[2] - 20 && t.z < b[5] + 20)) continue;
        const near = man ? 55 : t.r + 14; if (this.targets.some(o => o !== t && o.alive && Math.hypot(o.x - t.x, o.z - t.z) < near)) continue;
        break;
      }
      t.x = clamp(t.x, -1440, 1440); t.z = clamp(t.z, -4440, 640);
      // 你跑到外面去了，照着你找不到位置：就在天榜的场地里挑一个离你远一点的
      if (this.area && (t.x < this.area[0] || t.x > this.area[2] || t.z < this.area[1] || t.z > this.area[3])) { const N = this.nav; let m = -1; for (let i = 0; i < 30; i++) { const k = Math.floor(this.rng() * N.ok.length); if (!N.ok[k]) continue; const [x, z] = N.xz(k), d = Math.min(Math.hypot(x - p.x, z - p.z), g.near * M) + this.rng() * 60; if (d > m) { m = d; t.x = x; t.z = z; py = N.H[k]; } } }
    }
    t.y = man ? this.floorAt(t.x, t.z, py ?? 1e6) : Math.max(t.r + 1, (g.h + this.R(-g.hv, g.hv)) * M);
    Object.assign(t, { vx: 0, vy: 0, vz: 0, crouch: 0, wantC: 0, slide: 0, way: '', gas: 1, duckT: 0, jigs: 0, next: null, tap: false, leap: false, sinceHit: 9, dodged: 0, ground: true, dirT: g.ai === 'peek' ? this.R(g.a, g.b) * .6 : 0, dir: 0, fwd: 0, age: 0, alive: true, stage: 0, ax: t.x, ay: t.y, az: t.z, born: this.now, gunT: null, waitUp: 0, deadT: 0, slotY: t.y, fly: false, up: 0, grip: 0, jx: 0, jz: 0, kT: 0, off: false, camp: null });
    t.home = Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG; t.D = (this.map || at) && g.ai === 'duel' ? this.R(g.near, g.far) * M : Math.hypot(t.x - p.x, t.z - p.z); t.rx = Math.cos(t.home * DEG); t.rz = Math.sin(t.home * DEG);
    if (g.ai === 'duel') { const K = RANKS[g.rank]; t.tint = K.suit || K.c; t.aura = !!K.camp; }          // 衣服跟着段位的颜色走，天榜猎杀是单独一身暗红的，还会发光（omen.js）
    if (g.ai === 'orbit') t.dir = this.rng() < .5 ? 1 : -1;
    if (g.ai === 'patrol') t.dir = this.rng() < .5 ? 1 : -1;
    if (g.ai === 'air') this.toPad(t);
    if (g.ai === 'valk' || g.ai === 'jets') t.dirT = this.R(g.a, g.b);
    // 跳伞塔：绳子在选好的位置，人从旁边几米外跑过来
    if (g.ai === 'tower') { if (!g.pts.length) { if (!t.rope) this.ropes.push(t.rope = [0, 0]); t.rope[0] = t.ax; t.rope[1] = t.az; } const a = this.rng() * TAU, q = this.R(2.5, 4) * M; t.x = clamp(t.ax + Math.cos(a) * q, -1440, 1440); t.z = clamp(t.az + Math.sin(a) * q, -4440, 640); t.dirT = this.R(g.a, g.b); }
    t.refill(); if (man) { if (g.body === 'mix') t.b = BODIES[Math.floor(this.rng() * BODIES.length)]; t.aim = g.fire ? 1 : 0; t.yaw = this.faceYaw(t); t.rig.reset(t); } t.build(); t.still();
  }
  toPad(t) {
    const p = this.sc.walk ? this.pl : this.home; t.side = this.rng() < .5 ? -1 : 1;
    const s = t.D * Math.tan(Math.min(60, Math.max(18, t.g.arc)) * DEG) * this.R(.7, 1.1), a = this.home.yaw * DEG, d = t.D * this.R(.85, 1.1);
    t.x = clamp(p.x + Math.sin(a) * d - Math.cos(a) * s * t.side, -1440, 1440); t.z = clamp(p.z - Math.cos(a) * d - Math.sin(a) * s * t.side, -4440, 640); t.y = t.kind === 'man' ? 0 : t.r; t.vx = t.vy = t.vz = 0; t.ground = true; t.waitUp = this.R(.2, .6); t.span = 2 * s;
  }

  // ── 每帧推进。inp: { lx, ly, rx, ry（右/上为正）, fire, ads, crouch, *Hit（本帧刚按下）, mdx, mdy（鼠标或者手指滑动，度）, pad, touch, hold（手指按在右边）, auto（自动开火） } ──
  update(frameDt, inp) {
    if (this.over) return; this.top ??= this.sc.groups.some(g => g.ai === 'duel' && g.fire && RANKS[g.rank]?.camp); if (this.down) return this.down.win ? stepFinish(this, frameDt, inp) : this.lie(frameDt);
    const n = Math.max(1, Math.ceil(frameDt / .004)), dt = frameDt / n; this.fdt = frameDt;
    if (this.count > 0) {
      const c0 = Math.ceil(this.count); this.count -= frameDt; const c1 = Math.max(0, Math.ceil(this.count)); if (c1 !== c0) this.ev.push({ k: 'count', n: c1 });
      if (this.count <= 0) { for (const t of this.targets) t.born = this.now; if (this.top) openTalk(this); }
    }
    this.sens = resolveSens(this.S, this.gun.optic);
    // 自动开火：准星压在靶子上就当按着开火键，移开一眨眼（0.06 秒）才算松手，后坐力抖一下不会断。冲刺、收着枪、换枪、爬墙和翻越时不开
    const pl = this.pl; this.onT = this.on || inp.auto && this.lead() ? .06 : Math.max(0, (this.onT || 0) - frameDt); this.auto = !!inp.auto && this.onT > 0 && !(this.count > 0) && !pl.sprinting && !pl.hands && !this.away && !this.sack?.busy && this.swapTo < 0;
    if (this.mbBy !== this.S.mb) inp.boostHit = inp.crouchHit; const mdx = (inp.mdx || 0) / n, mdy = (inp.mdy || 0) / n;
    const gk = inp.gx || inp.gy ? 1 / n : 0;
    if (this.tech && !this.ev.length) this.tech.at = 0;
    for (let i = 0; i < n; i++) { this.fine = i === n - 1 || this.shots.length > 0; this.step(dt, inp, mdx, mdy, i === 0, gk); } this.rest(frameDt);
    if (this.count > 0) { this.on = false; return; }
    this.elapsed += frameDt; this.on = this.crosshairOn(); this.st.aimT += frameDt; if (this.on) this.st.onT += frameDt;
    if (inp.fire || this.auto) this.measure(frameDt); if (this.chat) chatter(this);
    this.verdict(frameDt);
  }
  // 这一局该结束了没有
  verdict(frameDt) {
    if (this.down) return;          // 短片放完再算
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
    if (this.sc.walk && !pl.mt) for (const t of this.targets) if (t.alive && t.kind === 'man') this.shove(t, dt);
    const nx = pl.x, ny = pl.y + pl.eye, nz = pl.z;
    // 2 视角：摇杆 → 减速辅助 → 抵消后坐力 → 旋转辅助
    const s = this.sens, dk = inp.touch ? 'tp' : !inp.pad, A = aidOf(S, dk); this.look.update(inp.rx, inp.ry, dt, s, gun.z, this.aa.on && this.aa.e < 1 && A.slow > 0);
    const moveT = stickT(Math.hypot(inp.lx, inp.ly), DZ_MOVE[S.dzMove].v, OUTER_DEFAULT);
    // 这一步视角要转多少度：摇杆是转速乘时间，鼠标直接就是移动量，开镜时按视野折算
    const mz = mdx || mdy ? lerp(1, (inp.touch ? touchZoom : mouseZoom)(S, gun.optic, gun.fov), gun.z) : 1;
    const gz = gk && gk * gyroMul(S, gun.fov, gun.z), gx = gz && inp.gx * gz, gy = gz && inp.gy * gz;
    let ry = this.look.yaw * (S.invX ? -1 : 1) * dt + mdx * mz + gx, rp = this.look.pitch * (S.invY ? -1 : 1) * dt + mdy * mz + gy, aY = 0, aP = 0;
    if (this.mel.stun > 0) { this.mel.stun -= dt; const k = 1 - clamp(this.mel.stun / .08, 0, 1); ry *= k; rp *= k; }          // 近战打中的一瞬间，视角停一下
    // 键鼠、触屏的辅助瞄准和手柄完全一样。鼠标停下 0.15 秒就算松手；触屏上，右手的手指还按着就不算松手（inp.hold）
    this.still = mdx || mdy || Math.hypot(gx, gy) > 3 * dt ? 0 : this.still + dt;
    // 狙击镜（6 倍以上）、克莱伯、滋崩没有辅助瞄准：游戏的武器文件里就是关着的
    const able = (A.rot > 0 || A.slow > 0) && !this.away && !this.sack?.busy && !(this.sack?.glare > .35) && !gun.optic.far && !gun.w.raw && (!A.when || (A.when === 1) === gun.z > .5);
    const aa = this.scan(ex, ey, ez, pl.yaw + this.recoil.y, pl.pitch + this.recoil.p - pl.dip, A.ring, dt), active = able && aa.w > 0 && (Math.max(this.look.t, moveT) > A.min || (!inp.pad && this.still < .15) || !!inp.hold);
    aa.on = active; aa.c = 0; if (!active) aa.go.t = null;
    if (active) {
      const t = aa.t; let mY = 0, mP = 0, free = 0;
      // 这一步里，目标和你的相对移动让他在视野里走了几度
      if (!t.fresh && (A.rot > 0 || A.cee)) { const h0 = this.feet(t, true) + aa.f * this.tall(t, true), h1 = this.feet(t) + aa.f * this.tall(t), a = t.px - ex, b = h0 - ey, c = t.pz - ez, d = t.x - nx, e = h1 - ny, f = t.z - nz; mY = wrap180((Math.atan2(d, -f) - Math.atan2(a, -c)) / DEG); mP = (Math.atan2(e, Math.hypot(d, f)) - Math.atan2(b, Math.hypot(a, c))) / DEG; }
      // C 型：走得比这一档的门槛快就起作用（门槛上下几度里慢慢接上，速度抹平 0.03 秒，不会一跳一跳）。free 是推的方向和他走的方向有多顺
      const cut = A.cee && !t.fresh ? cutOf(S, dk, gun.z > .5, gun.optic.key) : -1, W = aa.go;
      if (cut > 0) { const q = W.t === t ? 1 - Math.exp(-dt / .03) : 1; W.t = t; W.y += (mY / dt - W.y) * q; W.p += (mP / dt - W.p) * q; const n = Math.hypot(W.y, W.p), l = Math.hypot(ry, rp), g = smooth(cut - 2, cut + 4, Math.atan(n * DEG) / DEG); aa.c = g * aa.s; free = n > 1e-6 && l > 1e-9 ? g * clamp((ry * W.y + rp * W.p) / (l * n), 0, 1) : 0; } else W.t = null;
      if (A.slow > 0) {
        // 减速：朝目标中心推时减得少，离开时减得多。在外圈里往回推，一点都不减，好让人马上追回来
        const l = Math.hypot(ry, rp), q = Math.hypot(aa.dy, aa.dp), along = l > 1e-9 && q > 1e-6 ? (ry * aa.dy + rp * aa.dp) / (l * q) : 0;
        const k = 1 - A.slow * aa.s * lerp(1, .5 - .5 * smooth(.8, 1.2, aa.e), clamp(along, 0, 1) * smooth(.2, .6, aa.e)) * (1 - free); ry *= k; rp *= k;
      }
      if (A.rot > 0 && !t.fresh) {
        // 旋转：不会把准星拉向目标，只按强度跟上目标和你之间的相对角位移
        const rot = A.rot + (1 - A.rot) * A.cee * aa.c; aY = mY * rot * aa.w; aP = mP * rot * aa.w;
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
  tall(t, prev) { return t.kind === 'ball' ? t.r * 2 : (72 - 25 * (prev ? t.pc : t.crouch)) * t.size * t.b.h; }
  feet(t, prev) { const y = prev ? t.py : t.y; return t.kind === 'ball' ? y - t.r : y; }
  // 辅助瞄准的作用范围：以角色碰撞体（半宽 16、高 72）为底，随距离略微放大。游戏没公开尺寸，这里是近似值
  bubble(t, d) { return ((t.kind === 'ball' ? t.r + 4 : 16 * t.size * t.b.w) + d * Math.tan(.6 * DEG)) * (this.S.aaWide && this.S.sensMode === 'bug' ? 1.6 : 1); }
  // e 是离目标多远（内圈的半宽算 1），w 是这里的力度。内圈八成以里是满的，往外平滑地降；有外圈的话先降到外圈那一点点，再慢慢降到 0。
  // 有外圈的时候力度也不会一下子跳：进来 0.025 秒，滑出去 0.12 秒。这段时间里还跟着刚才那个人；躲到掩体后面就马上没有
  scan(ex, ey, ez, yaw, pitch, ring = RINGS[0], dt = 0) {
    const aa = this.aa, was = aa.t, w0 = aa.w, s0 = aa.s || 0, big = ring.k > 0; let best = 9; aa.t = null; aa.w = aa.s = 0; aa.e = 9;
    for (const t of this.targets) {
      if (!t.alive) continue;
      const dx = t.px - ex, dz = t.pz - ez, hd = Math.hypot(dx, dz); if (hd < 1 || hd > 90 * M) continue;
      const oy = wrap180(Math.atan2(dx, -dz) / DEG - yaw); if (Math.abs(oy) > 60) continue;
      const feet = this.feet(t, true), H = this.tall(t, true), R = this.bubble(t, Math.hypot(hd, feet + H * .5 - ey)), hy = Math.tan(pitch * DEG) * hd + ey - feet, f = clamp(hy / H, .12, .92), far = Math.hypot(hd, feet + H * f - ey);
      const off = hy < 0 ? -hy : hy > H ? hy - H : 0, u = Math.tan(oy * DEG) * hd / R, v = off * Math.cos(pitch * DEG) / (R * .6), kA = 1 + ring.a / R, kD = 1 + ring.k / R, e = Math.hypot(u, v), a = Math.hypot(u / kA, v), o = big ? Math.hypot(u / kD, v * kA / kD) : e;          // e、a、o 是离 B、A、D 的边还有多远，1 就在边上
      const q = t === was ? o * .85 : o, tail = big && t === was && w0 > .02; if ((o >= 1 && !tail) || q >= best || this.blocked(ex, ey, ez, t)) continue;          // 两个人挨着的时候不来回换
      best = q; aa.t = t; aa.e = e; { const F = 1 - smooth(60 * M, 90 * M, far); aa.s = (1 - smooth(.8, 1, e)) * F; aa.w = big ? lerp(ring.w * (1 - smooth(.6, 1, o)), 1, 1 - smooth(.86, 1.06, a)) * F : aa.s; } aa.f = f; aa.dy = oy; aa.dp = Math.atan2(feet + H * f - ey, hd) / DEG - pitch; aa.R = R; aa.d = hd;
    }
    if (big && aa.t && dt > 0) { const go = (a, b) => a + (b - a) * (1 - Math.exp(-dt / (b > a ? .025 : .12))); aa.w = go(w0, aa.w); aa.s = go(s0, aa.s); }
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
    this.dtT = dt; const p = this.pl, g = t.g, man = t.kind === 'man', sp = MOVE.walk * g.speed; t.hitT += dt; t.age += dt; t.crackT += dt; t.fresh = false; if (t.reveal > 0) t.reveal -= dt;
    if (!t.alive) {
      if (t.gone) return; t.deadT += dt; if (g.wait < 0) { if (t.deadT > .3) t.gone = true; return; }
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
      const f = d > t.D * 1.3 ? 1 : d < t.D * .72 ? -1 : t.fwd, k = sp * (t.wantC ? .46 : g.ai === 'bounce' ? .7 : lerp(1.4, 1, smooth(t.D * .3, t.D * .68, d)));          // 你贴上来了，它退得快一点，尽量保持设定的距离
      wx = uz * t.dir + ux * f; wz = -ux * t.dir + uz * f; const l = Math.max(1, Math.hypot(wx, wz)); wx *= k / l; wz *= k / l; if (man || g.ai === 'strafe') [wx, wz] = this.shy(t, wx, wz, d, ux, uz, k);
      if (g.ai === 'bounce' && t.ground) { t.vy = MOVE.jumpV * (man ? 1 : this.R(.9, 1.5)); t.ground = false; }
    } else if (g.ai === 'duel') {
      if (g.roam) this.roam(t, dt, RANKS[g.rank]); [wx, wz] = this.foe(t, dt, RANKS[g.rank], d, ux, uz); if (this.area && t.toy?.ph !== 'dive') [wx, wz] = this.hem(t, wx, wz);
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
      else if (t.ground) { this.toPad(t); t.fresh = true; t.rig?.reset(t); }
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
      if (g.ai !== 'air') { if (!man) { const k = 1 - Math.exp(-dt / .11); t.vx += (wx - t.vx) * k; t.vz += (wz - t.vz) * k; } else if (t.ground) { if (t.slide > 0) skid(t, dt, MOVE.slideD); else { const l = Math.hypot(wx, wz), k = Math.max(1, g.speed); tread(t, l ? wx / l : 0, l ? wz / l : 0, l, dt * k * (t.toy ? TOY.quick : 1), k, t.wantC > 0); } } }
      t.x += t.vx * dt; t.z += t.vz * dt;
      if (this.collide(t, man ? 16 : t.r, this.feet(t), man ? lerp(66, 44, t.crouch) : 30)) { if (g.ai !== 'peek') t.dir = -t.dir; }
    }
    // 挨了一拳往后退一米左右。本来有固定位置和路线的，退完自己走回去
    if (t.kT > 0) { const k = t.kT / MEL.pushT * dt; t.kT -= dt; t.x += t.kx * k; t.z += t.kz * k; t.off = ['still', 'patrol', 'peek'].includes(g.ai); this.collide(t, 16, this.feet(t), lerp(66, 44, t.crouch)); }
    else if (t.off) {
      const still = g.ai === 'still'; let ex = t.x - t.ax, ez = t.z - t.az; if (!still) { const s = ex * t.rx + ez * t.rz; ex -= s * t.rx; ez -= s * t.rz; }
      const l = Math.hypot(ex, ez), k = Math.min(1, MOVE.walk * dt / (l || 1)); t.x -= ex * k; t.z -= ez * k; t.off = k < 1; if (still) { t.vx = t.off ? -ex / l * MOVE.walk : 0; t.vz = t.off ? -ez / l * MOVE.walk : 0; }
    }
    // 竖直方向：人形始终受重力；球只有弹跳和弹起时才受重力
    if (!t.fly && (man || g.ai === 'bounce' || g.ai === 'air')) {
      const rest = man ? 0 : t.r, fl = this.floorAt(t.x, t.z, t.y - rest) + rest;
      if (t.ground && t.y > fl + 1 && t.y - fl <= 12 && man && this.onRamp(t.x, t.z, fl)) t.y = fl;
      else if (!t.ground || t.y > fl + 1) {
        t.vy -= MOVE.g * dt; t.y += t.vy * dt; t.ground = false;
        if (man) { const cl = this.ceilAt(t.x, t.z, t.y) - lerp(68, 46, t.crouch); if (t.y > cl) { t.y = Math.max(fl, cl); if (t.vy > 0) t.vy = 0; } }
        if (t.y <= fl && t.vy <= 0) { t.y = fl; t.vy = 0; t.ground = true; }
      } else t.y = fl;
    }
    if (man) {
      t.crouch = clamp(t.crouch + (t.wantC ? dt / .16 : -dt / .18), 0, 1); t.look = Math.atan2(p.y + p.eye - t.y - 62 * t.size * t.b.h, d) / DEG;
      if (g.ai !== 'still') t.yaw += wrap180(this.faceYaw(t) - t.yaw) * (1 - Math.exp(-dt * 12));
    }
    if (t.jx || t.jz) { const k = Math.exp(-dt / .07); t.jx *= k; t.jz *= k; if (Math.abs(t.jx) + Math.abs(t.jz) < .02) t.jx = t.jz = 0; }
    if (t.act) { t.act.step(dt); if (t.act.t >= (t.act.k.end ?? 0)) t.act = null; }          // 出拳这种做完就收回来的动作
    if (man) t.rig.step(t, dt); if (this.fine) t.build(); if (g.fire) this.enemyFire(t, dt);
  }
  // 段位对手：每隔一小会儿从自己会的动作里挑一个。t.way 是现在在做什么，t.dir 是往哪边（面朝玩家的左右），t.fwd 是往前往后，t.gas 是跑几成（1 是走，1.7 是冲刺）
  //   side 换边横移，stop 突然站住，duck 横移时连蹲，jig 左右快速抖，hop 跳起来换方向，slide 滑铲，leap 滑铲接跳，push 冲上来，back 往后撤，loop 绕着你跑一大圈
  foe(t, dt, K, d, ux, uz) {
    if (K.camp && t.kind === 'man') { const r = camp(this, t, dt, K, d); if (r) return r; }          // 天榜猎杀：靠掩体打，写在 camp.js 里
    if (this.nav && t.kind === 'man') { const r = hunt(this, t, dt, K, d); if (r) return r; }          // 有地图的时候，看不见你就找过来
    const g = t.g, D = t.near || t.D, R = (a, b) => this.R(a, b), pro = K.air > 1, v = Math.hypot(t.vx, t.vz), hurt = t.hitT < .3 && t.hitT < t.sinceHit; t.sinceHit = t.hitT; t.dirT -= dt; t.duckT -= dt; t.dodged -= dt;
    // 冲到跟前打的时候被墙挡住了：马上换一边，不顶着墙站着
    if (t.near) { const mv = t.seenX == null ? 1e9 : Math.hypot(t.x - t.seenX, t.z - t.seenZ); t.jam = t.ground && t.dir && mv < 30 * dt ? (t.jam || 0) + dt : 0; if (t.jam > .1) { t.jam = 0; t.dir = -t.dir; t.fwd = R(-.5, .9); t.dirT = R(.3, .6); t.slide = 0; t.wantC = 0; t.next = null; } } t.seenX = t.x; t.seenZ = t.z;
    // 起跳：和玩家一样会“跳累”，刚落地接着跳就跳不高
    const up = () => { t.vy = Math.sqrt(2 * MOVE.g * MOVE.jumpH * lerp(MOVE.tired, 1, clamp((this.now - (t.landed ?? -9) - MOVE.tired0) / (MOVE.tired1 - MOVE.tired0), 0, 1))); t.ground = false; };
    // 挨了打：段位高的马上变向
    if (hurt && t.dodged <= 0 && t.dirT > .12 && t.ground && t.slide <= 0 && this.rng() * 100 < K.dodge) { t.dirT = R(.02, pro ? .07 : .12); t.dodged = pro ? .32 : .5; }
    // 落地接着跳，再换个方向
    if (!t.ground) t.flew = true; else if (t.flew) { t.flew = false; t.landed = this.now; if (t.more > 0 && t.slide <= 0) { t.more--; up(); if (this.rng() < .75) t.dir = -t.dir || 1; t.dirT = this.R(.2, .34); t.tap = Math.min(1, K.air || 0); const k = t.toy ? clamp(v, 250, TOY.air) : clamp(v * .9, MOVE.walk, MOVE.sprint); t.vx = (uz * t.dir + ux * t.fwd * .5) * k; t.vz = (-ux * t.dir + uz * t.fwd * .5) * k; } }
    if (t.dirT <= 0 && t.slide <= 0) {
      let L = Object.entries(t.toy ? TOY.ways : t.camp?.hot > this.now ? PUSH.ways : K.ways).filter(([k]) => k !== t.way || k === 'side'); if (t.kind !== 'man') L = L.filter(([k]) => !['duck', 'hop', 'slide', 'leap', 'cut'].includes(k)); if (!t.ground || !L.length) L = [['side', 1]]; if (d > D * 1.25) L = L.filter(([k]) => k !== 'back'); if (d < D * .7) L = L.filter(([k]) => k !== 'push' && k !== 'cut'); let n = this.rng() * L.reduce((q, [, w]) => q + w, 0); const w = t.way = (L.find(([, w]) => (n -= w) <= 0) || L[0])[0], turn = () => { t.dir = t.dir ? (this.rng() < .86 ? -t.dir : t.dir) : this.rng() < .5 ? 1 : -1; };
      t.gas = t.toy ? TOY.gas : 1; t.duckT = 0; t.wantC = 0; if (t.ground) t.more = 0; t.fwd = this.rng() < .4 ? R(t.camp?.hot > this.now ? .1 : -.7, .7) : 0; t.dirT = t.toy ? R(.15, .36) : R(K.a, K.b);
      if (w === 'stop') { t.dir = 0; t.dirT = R(.12, .4); if (this.rng() < .4) t.wantC = 1; } else turn();
      if (w === 'jig') { t.jigs = 2 + Math.floor(this.rng() * 4); t.dirT = pro ? R(.13, .27) : R(.09, .2); } else if (w === 'fake') { t.jigs = 1; t.dirT = R(.07, .13); } else if (w === 'duck') { t.dirT = R(.5, 1.1); t.duckT = pro ? R(.08, .18) : R(.12, .3); t.wantC = 1; } else if (w === 'hop') { up(); t.dirT = K.air ? R(.14, .3) : R(.25, .5); if (t.toy) { const q = clamp(v, 250, TOY.air); t.vx = uz * t.dir * q; t.vz = -ux * t.dir * q; } t.tap = this.rng() < .5 + .2 * (K.air || 0) ? K.air || 0 : 0; t.more = K.hops && this.rng() < (t.toy ? .85 : .6) ? 1 + Math.floor(this.rng() * K.hops) : 0; }
      else if (w === 'slide' || w === 'leap') { t.gas = 1.7; t.dirT = R(.12, .22); t.next = w; } else if (w === 'push') { t.fwd = 1.2; t.gas = 1.6; t.dirT = R(.35, .8); } else if (w === 'back') { t.fwd = -1.1; t.gas = 1.35; t.dirT = R(.35, .75); } else if (w === 'loop') { t.gas = 1.4; t.dirT = R(.9, 1.6); }
      // 贴脸横切：斜着冲过来，从面前滑过去再跳开，视角要一下子甩很快
      else if (w === 'cut') { t.fwd = .95; t.gas = 1.75; t.dirT = R(.3, .5); t.next = 'leap'; }
    }
    // 做到一半的动作：左右抖接着抖，助跑够了就滑出去，滑到一半跳起来
    if (t.way === 'jig' && t.dirT < dt * 1.5 && t.jigs > 0) { t.jigs--; t.dir = -t.dir || 1; t.dirT = pro ? this.R(.13, .27) : this.R(.09, .2); }
    // 假动作：往一边虚晃一下，马上往另一边走
    if (t.way === 'fake' && t.dirT < dt * 1.5 && t.jigs > 0) { t.jigs = 0; t.dir = -t.dir || 1; t.gas = 1.2; t.dirT = pro ? this.R(.14, .3) : this.R(.2, .45); }
    if (t.next && t.ground && t.dirT < .05) { const q = t.next; t.next = null; if (v > 90) { const k = Math.max(1, Math.min(v + MOVE.slideBoost, MOVE.slideCap) / v); t.vx *= k; t.vz *= k; t.slide = q === 'leap' ? this.R(.18, .32) : .7; t.wantC = 1; t.dirT = t.slide + (q === 'leap' ? .5 : .05); if (q === 'leap') t.leap = true; } }
    if (t.slide > 0) { t.slide -= dt; if (t.slide <= 0) { t.wantC = 0; if (t.leap && t.ground) { up(); t.tap = K.air || 0; } t.leap = false; } }
    if (t.way === 'duck' && t.duckT <= 0) { t.wantC = t.wantC ? 0 : 1; t.duckT = pro ? this.R(.09, .2) : this.R(.14, .36); if (pro && t.ground && this.rng() < .45) t.dir = -t.dir || 1; }
    // 半空中换方向：玩家用的空中转弯，只有大师以上会，猎杀者一跳能转两次
    if (!t.ground && t.tap > 0 && t.dirT < .1) { t.tap--; t.dir = -t.dir || 1; if (t.tap > 0) t.dirT = this.R(.2, .32); const k = t.toy ? clamp(v, 260, TOY.air) : Math.min(v * .88, pro ? 270 : 230); t.vx = uz * t.dir * k; t.vz = -ux * t.dir * k; }
    // 换弹：先往箱子后面躲，没有箱子就拉开距离
    const dry = g.fire && t.ammo <= 0 && RANKS.indexOf(K) > 3; let hide = null; if (dry && this.sc.boxes.length && t.ground) { for (const b of this.cover) { if (b[7] || b[1] > t.y + 32 || b[4] - t.y < 38) continue; const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2, q = Math.hypot(x - this.pl.x, z - this.pl.z) || 1, r = Math.max(b[3] - b[0], b[5] - b[2]) / 2 + 26, X = x + (x - this.pl.x) / q * r, Z = z + (z - this.pl.z) / q * r, e = Math.hypot(X - t.x, Z - t.z); if (e < 260 && e < (hide?.[2] ?? 1e9)) hide = [X, Z, e]; } }
    if (hide) { const [X, Z, e] = hide, s = MOVE.sprint * .95; t.wantC = e < 30 ? 1 : 0; return e < 12 ? [0, 0] : [(X - t.x) / e * s, (Z - t.z) / e * s]; }
    // 不跑出规定的角度和距离
    const off = wrap180(Math.atan2(t.x - this.pl.x, -(t.z - this.pl.z)) / DEG - this.home.yaw), lim = Math.max(40, g.arc + 16); if (!t.near && g.arc < 120 && Math.abs(off) > lim && t.dir !== -Math.sign(off)) { t.dir = -Math.sign(off); t.dirT = Math.max(t.dirT, .5); }
    // 自己控制距离的：离想待的地方差两米以上就往那边走，一边走一边左右晃；差得近就照常对枪
    const off2 = d - D, go = g.roam && Math.abs(off2) > 75, f = go ? Math.sign(off2) : g.roam ? t.fwd : d > D * 1.45 ? 1 : d < D * .55 ? -1 : t.fwd, side = go ? t.dir * .6 : t.dir, s = MOVE.walk * K.speed * g.speed * (t.wantC && t.slide <= 0 ? .5 : Math.max(t.gas || 1, go ? (off2 > 0 ? 1.4 : 1.15) : 0, t.near && d > 270 ? 1.45 : 0)), l = Math.max(1, Math.hypot(side, f)); return [(uz * side + ux * f) * s / l, (-ux * side + uz * f) * s / l];
  }
  // 自己控制距离：隔几秒挑一个想待的地方。你换弹、残血就压近，它自己血少就拉开
  roam(t, dt, K) {
    const g = t.g, p = this.pl, mood = t.hp + t.sh < (t.hpMax + t.shMax) * .4 ? 2 : p.hp + p.sh < 75 || this.gun.reloading ? 1 : 0; if (t.moodOf !== t.born) { t.moodOf = t.born; t.mood = mood; t.roamT = this.R(1, 2.5); return; } t.roamT -= dt; if (t.roamT > 0 && mood === t.mood) return;
    t.mood = mood; t.roamT = this.R(2, 4.5) * (K.speed < .9 ? 1.6 : 1); t.D = lerp(g.near, g.far, mood === 2 ? this.R(.6, 1) : mood ? this.R(0, .3) : this.rng()) * M;
  }
  // 在地图上从哪出来：第一次在对面的出生点，以后挑一个你看不见、不太近的
  seat(t, first) {
    const m = this.map, p = this.pl, at = q => [q[0] * M, -(q[1] + AR.at) * M, q[3] != null ? q[3] * M : null]; if (first) return at(spawnOf(m, 1, 0, true)); const L = [...m.spawns.map((_, i) => spawnOf(m, 0, i)), ...(m.spawns2 || m.spawns).map((_, i) => spawnOf(m, 1, i)), spawnOf(m, 0, 0, true), spawnOf(m, 1, 0, true)], want = this.R(t.g.near, t.g.far) * M, e = p.y + p.eye; let best = L[0], c0 = 1e9;
    for (const q of L) { const [x, z, sy] = at(q), d = Math.hypot(x - p.x, z - p.z), y = this.floorAt(x, z, sy ?? 1e6) + 60, c = Math.abs(d - want) * .7 + (d < 320 ? 1200 : 0) + (this.cover.some(b => segBox(p.x, e, p.z, x - p.x, y - e, z - p.z, b) <= 1) ? 0 : 1600) + this.R(0, 450); if (c < c0) { c0 = c; best = q; } } return at(best);
  }
  // 不往墙上贴：离墙近了就沿着墙走，还往外让一点；背后是墙、你又逼上来的时候，从你旁边绕出去，跑得比平时快。不然跟着它走一阵，两个人都会挪到场地边上，靶子就卡在墙根
  shy(t, wx, wz, d, ux, uz, k) {
    let nx = 0, nz = 0, near = 0; for (const b of this.boxes) { const top = b[7] ? boxTop(b, clamp(t.x, b[0], b[3]), clamp(t.z, b[2], b[5])) : b[4]; if (top < t.y + 30 || b[1] > t.y + 64) continue; const ex = t.x - clamp(t.x, b[0], b[3]), ez = t.z - clamp(t.z, b[2], b[5]), e = Math.hypot(ex, ez), q = 1 - (e - 16) / SHY.gap; if (q <= 0 || e < .01) continue; nx += ex / e * q; nz += ez / e * q; near = Math.max(near, q); }
    const p = this.pl, edge = Math.min(1500 - Math.abs(p.x), 700 - p.z, p.z + 4500); if (t.out > 0) t.out -= this.dtT; if (!near && !(t.out > 0)) return [wx, wz]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (near > 0) { const into = wx * nx + wz * nz; if (into < 0) { const c = Math.min(1, near * 2.2); wx -= nx * into * c; wz -= nz * into * c; } wx += nx * k * near * .8; wz += nz * k * near * .8; }
    // 往场地中间那一边绕：选好一边就走到底，别在墙根来回
    if (near > .15 && !(t.out > 0) && (d < SHY.gap * 2.2 || edge < SHY.gap * 2.4)) { const cx = clamp(t.x, -SHY.mid, SHY.mid) - t.x, cz = clamp(t.z, -3000, -300) - t.z; t.out = this.R(...SHY.T); t.way1 = cx * uz - cz * ux >= 0 ? 1 : -1; t.dir = t.way1; t.dirT = Math.max(t.dirT, t.out); }
    if (t.out > 0) { t.dir = t.way1; const v = k * SHY.run, s = t.way1; wx = uz * s * v + nx * v * .7 * near - ux * v * .12; wz = -ux * s * v + nz * v * .7 * near - uz * v * .12; const into = wx * nx + wz * nz; if (near > .3 && into < 0) { wx -= nx * into; wz -= nz * into; } }
    const s = Math.hypot(wx, wz), top = t.out > 0 ? k * SHY.run : k; if (s > top) { wx *= top / s; wz *= top / s; } return [wx, wz];
  }
  // 天榜猎杀不走出箱子那一片：到了边上就沿着边跑开，跳着、滑着的也停在边上
  hem(t, wx, wz) {
    const [x0, z0, x1, z1] = this.area, X = clamp(t.x, x0, x1) - t.x, Z = clamp(t.z, z0, z1) - t.z, far = Math.hypot(X, Z); t.astray = far > 34 || t.astray && far > 3; if (t.astray) return t.ground && t.slide <= 0 ? [X / far * MOVE.sprint, Z / far * MOVE.sprint] : [wx, wz];          // 冲到你脸上追出去了：自己跑回来
    const k = .14, run = MOVE.sprint * .92, side = (v, mid, at) => (Math.abs(v) > 90 ? v : (at < mid ? 1 : -1) * run), ox = t.x + wx * k < x0 ? 1 : t.x + wx * k > x1 ? -1 : 0, oz = t.z + wz * k < z0 ? 1 : t.z + wz * k > z1 ? -1 : 0;
    if (ox || oz) { const camp = t.way === 'camp'; if (ox) wx = (ox > 0 ? t.x < x0 : t.x > x1) ? ox * 90 : 0; if (oz) wz = (oz > 0 ? t.z < z0 : t.z > z1) ? oz * 90 : 0; if (!camp && !(ox && oz)) { if (ox) wz = side(wz, (z0 + z1) / 2, t.z); else wx = side(wx, (x0 + x1) / 2, t.x); } }
    const m = 12; if (t.x < x0 - m) { t.x = Math.min(x0 - m, t.x + 3); t.vx = Math.max(0, t.vx); } else if (t.x > x1 + m) { t.x = Math.max(x1 + m, t.x - 3); t.vx = Math.min(0, t.vx); } if (t.z < z0 - m) { t.z = Math.min(z0 - m, t.z + 3); t.vz = Math.max(0, t.vz); } else if (t.z > z1 + m) { t.z = Math.max(z1 + m, t.z - 3); t.vz = Math.min(0, t.vz); } return [wx, wz];
  }
  // 被打倒的人往后倒下去，躺一会儿再淡掉。只是样子，不挡子弹
  fell(t, x, z) { if (this.fallen.length > 7) this.fallen.shift(); this.fallen.push({ ...t, caps: t.caps.slice(), rig: t.rig, fall: [x, z], deadT: 0, alive: false, hitT: 0 }); t.rig = new Rig(); t.rig.reset(t); }
  rest(dt) { const L = this.fallen; for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; o.deadT += dt; o.hitT += dt; if (o.deadT > LIE.end) { L.splice(i, 1); continue; } lay(o); } }
  // 飞到顶、跑掉了
  flee(t) { this.st.missed++; t.alive = false; t.deadT = 0; this.ev.push({ k: 'flee', t }); }
  // 还击：先有反应时间，瞄准点总是慢半拍，所以横移能躲掉一部分子弹。段位对手会照着你现在的速度提前瞄，匀速走躲不掉，突然变向的那一下才会打空
  enemyFire(t, dt) {
    const p = this.pl, K = t.g.ai === 'duel' ? RANKS[t.g.rank] : null, f = K || FIREBACK[t.g.fire], w = WBYID.r301, ball = t.kind === 'ball', J = t.rig?.J, F = t.rig?.F, mx = ball ? t.x : J[48] + F[6] * 21, my = ball ? t.y : J[49] + F[7] * 21, mz = ball ? t.z : J[50] + F[8] * 21;
    const [ox, oy, oz] = K?.camp && J ? [J[9], J[10] + 3, J[11]] : [mx, my, mz];          // 从哪看、子弹从哪出去：靠掩体打的和玩家一样从眼睛出去，枪口还在箱子后面也打得到
    if (t.gunT == null || !t.wob) { t.gunT = -f.react - this.rng() * .25; t.ammo = K ? w.mag[K.lvl] : 21; t.tx = p.x + this.R(-40, 40); t.ty = p.y + 45; t.tz = p.z; t.err = K ? 0 : f.err * 2; t.wob = [0, 0]; t.gx = p.vx; t.gz = p.vz; t.losT = 0; t.los = false; }
    t.losT -= dt; if (t.losT <= 0) { t.losT = .1; const v = !this.cover.some(b => segBox(ox, oy, oz, p.x - ox, p.y + p.eye - 6 - oy, p.z - oz, b) <= 1); if (v && !t.los && t.ammo > 0) t.gunT = Math.min(t.gunT, -f.react * .7); t.los = v; }
    const k = 1 - Math.exp(-dt / (K ? K.lag : f.aim)); t.tx += (p.x - t.tx) * k; t.ty += (p.y + p.eye * .72 - t.ty) * k; t.tz += (p.z - t.tz) * k; if (K) { const e = 1 - Math.exp(-dt / (K.lag * 1.3)); t.gx += (p.vx - t.gx) * e; t.gz += (p.vz - t.gz) * e; } if (!K) t.err += (f.err - t.err) * (1 - Math.exp(-dt * 1.4)); else for (const i of [0, 1]) t.wob[i] += -t.wob[i] * dt / .16 + (this.rng() + this.rng() + this.rng() - 1.5) * 2 * Math.sqrt(2 * dt / .16);          // 手会慢慢飘，不是每一发都各偏各的
    if (t.ammo <= 0) { t.gunT += dt; if (t.gunT > w.re[0]) { t.gunT = 0; t.ammo = K ? w.mag[K.lvl] : 21; } return; }
    if (t.toy) { const y = t.toy; if (y.on > 0) y.on -= dt; else if ((y.gun -= dt) <= 0) { y.gun = this.R(...TOY.burst[0]); y.on = this.R(...TOY.burst[1]); y.by = this.rng() < TOY.real ? 0 : this.R(...TOY.by) * (this.rng() < .5 ? 1 : -1); } if (!(y.on > 0)) t.hush = Math.max(t.hush || 0, this.now + .02); }          // 玩你的时候隔一会儿才打一小串，子弹只擦着你过去
    if (!t.los) { t.gunT = Math.min(t.gunT, 0); return; } if (t.hush > this.now) { t.gunT = Math.min(t.gunT, -.05); return; }          // 冲刺的时候开不了枪
    t.gunT += dt;
    while (t.gunT > 0 && t.ammo > 0) {
      t.gunT -= 1 / w.rof; t.ammo--; if (t.ammo % 9 === 0) t.gunT -= K ? this.R(...K.rest) : this.R(.15, .5);
      const q = K ? this.foeErr[t.g.rank] ??= errOf(this.aimAt(t.g.rank)) : t.err * (.5 + t.D / 1200), W = K ? t.wob : [0, 0], z = K ? .55 : 1, lead = K ? K.lag + Math.hypot(p.x - mx, p.z - mz) / w.v : 0, tz = t.tz + (K ? t.gz * lead : 0), ax = t.tx + (K ? t.gx * lead : 0) + (W[0] * .5 + (this.rng() + this.rng() - 1) * z) * q, ay = t.ty + (W[1] * .3 + (this.rng() + this.rng() - 1) * z * (K ? .7 : 1)) * q, l = Math.hypot(ax - ox, ay - oy, tz - oz) || 1, v = w.v / l, by = t.toy ? t.toy.by || 0 : 0, bx = -(tz - oz) / l * by * v, bz = (ax - ox) / l * by * v;
      this.eshots.push({ x: ox, y: oy, z: oz, px: ox, py: oy, pz: oz, sx: mx, sy: my, sz: mz, vx: (ax - ox) * v + bx, vy: (ay - oy) * v, vz: (tz - oz) * v + bz, t: 0, from: t }); this.ev.push({ k: 'eshot', x: mx, y: my, z: mz });
    }
    if (t.ammo <= 0) t.gunT = 0;
  }
  flyEnemy(dt) {
    const p = this.pl, L = this.eshots, c = this.pcap ||= new Float32Array(8); c[0] = c[3] = p.x; c[1] = p.y + 10; c[2] = c[5] = p.z; c[4] = p.y + p.eye; c[6] = 11;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i]; if (!s) continue; s.px = s.x; s.py = s.y; s.pz = s.z; const dx = s.vx * dt, dy = s.vy * dt, dz = s.vz * dt, u = segCapsule(s.x, s.y, s.z, dx, dy, dz, c, 0, 0); let wall = 2; for (const b of this.cover) wall = Math.min(wall, segBox(s.x, s.y, s.z, dx, dy, dz, b));
      if (u < 2 && u <= wall) { L.splice(i, 1); this.judge(s, 1); this.hurt(15, s); if (!L.length) return; continue; }
      s.x += dx; s.y += dy; s.z += dz; s.t += dt; if (wall < 2 || s.t > .5 || s.y < 0) { if (wall >= 2 || s.y < 0) this.judge(s, 0); L.splice(i, 1); }
    }
  }
  // 对手这一发打中没有。段位对手会照着自己该有的命中率慢慢校准：老打不中就瞄细一点，打得太准就放松一点。打在箱子上的不算
  judge(s, hit) { const g = s.from?.g; if (g?.ai !== 'duel' || this.count > 0) return; this.st.foe[0]++; this.st.foe[1] += hit; if (s.from.toy) return; this.foeErr[g.rank] = clamp(this.foeErr[g.rank] * Math.exp(.22 * (hit - this.aimAt(g.rank))), 3, 260); }
  // 这个段位现在该打中几成。天榜猎杀每输一次就准一点，手抖的幅度当场按比例缩小，不用再慢慢校准
  aimAt(rank) { return aimOf(RANKS[rank], this.foeLost[rank]); }
  learn(rank) { if (!RANKS[rank]?.grow) return; const was = this.aimAt(rank); this.foeLost[rank] = (this.foeLost[rank] || 0) + 1; if (this.foeErr[rank]) this.foeErr[rank] = clamp(this.foeErr[rank] * errOf(this.aimAt(rank)) / errOf(was), 3, 260); }
  hurt(d, s) {
    const p = this.pl, f = s.from; if (this.count > 0) return; this.slow(); p.hurtT = 0; p.got += d; this.st.got += d;
    const a = Math.min(p.sh, d), broke = p.sh > 0 && a >= p.sh; p.sh -= a; p.hp -= d - a; this.ev.push({ k: 'hurt', yaw: Math.atan2(f.x - p.x, -(f.z - p.z)) / DEG, x: f.x, z: f.z, from: f, broke, flesh: d > a, tier: this.shield, mel: !!s.mel });
    if (p.hp <= 0 && f?.g?.ai === 'duel' && RANKS[f.g.rank].camp && f.alive) return this.fall(f, s.mel); if (broke && f?.g?.ai === 'duel' && RANKS[f.g.rank].camp && this.rng() < .45) speak(this, 'w1', .3, 9); if (p.hp <= 0) { this.st.deaths++; this.ev.push({ k: 'die', left: Math.ceil(f.hp + f.sh) }); p.got = 0; p.hp = 100; p.sh = SHIELDS[this.shield].v; this.eshots.length = 0; for (const t of this.targets) { t.gunT = null; if (t.alive) t.refill(); } }
  }

  // 被天榜猎杀击倒：躺两秒多，看它亮出魂环和猎杀标，这会儿不算时间；然后两边都满血满弹重新打
  fall(t, mel) {
    const p = this.pl, q = this.life || { at: t.born, n: 0 }, left = Math.ceil(t.hp + t.sh), dx = p.x - t.x, dz = p.z - t.z, far = Math.hypot(dx, dz) || 1; this.st.deaths++; this.row = (this.row || 0) + 1; const say = mel ? fresh3(['x1', 'x2'], said, 9, this.rng) : lineFor({ row: this.row, left, full: t.hpMax + t.shMax, shots: this.st.shots - q.n, sec: this.now - q.at, won: !!this.won, load: this.gun.reloading, run: (p.vx * dx + p.vz * dz) / far > 190 && far > 240 }, this.rng); this.won = false;
    this.down = { t: 0, by: t, left, all: OMEN.all, say, cam: omenSide(this, t) }; t.act = actFor(say, this.rng); t.toy = null; this.chat = null; p.hp = p.sh = 0; p.vx = p.vz = 0; this.eshots.length = this.shots.length = 0; this.endClip(this.gun); this.on = false; this.ev.push({ k: 'die', left, top: true, say });
  }
  lie(dt) {
    const D = this.down, n = Math.max(1, Math.ceil(dt / .004)), h = dt / n, was = D.t; D.t += dt; for (let i = 0; i < n; i++) { this.now += h; for (const t of this.targets) { if (!t.alive) continue; t.still(); t.hitT += h; t.age += h; t.crackT += h; t.fresh = false; t.wantC = 0; t.slide = 0; if (t.ground) { const k = Math.exp(-h / .07); t.vx *= k; t.vz *= k; } t.x += t.vx * h; t.z += t.vz * h; this.collide(t, 16, this.feet(t)); const fl = this.floorAt(t.x, t.z, t.y); if (!t.ground || t.y > fl + 1) { t.vy -= MOVE.g * h; t.y += t.vy * h; t.ground = false; if (t.y <= fl && t.vy <= 0) { t.y = fl; t.vy = 0; t.ground = true; } } t.act?.step(h); { const c = t.act ? t.act.low : 0; t.crouch += clamp(c - t.crouch, -h / .16, h / .16); } t.yaw += wrap180(180 - D.cam / DEG - t.yaw) * (1 - Math.exp(-h * 9)); t.look = -6; t.rig.step(t, h); t.build(); } } this.rest(dt);
    for (let i = 0; i < OMEN.rings; i++) { const at = OMEN.ring + i * OMEN.gap; if (was < at && D.t >= at) this.ev.push({ k: 'omen', n: i }); } if (was < OMEN.mark && D.t >= OMEN.mark) this.ev.push({ k: 'omen', n: -1 }); { const f = v => Math.floor((v - OMEN.mark - OMEN.beat) / OMEN.every), n = f(D.t); if (n >= 0 && n > f(was) && D.t < D.all - .2) this.ev.push({ k: 'omen', n: -2 }); } if (was < WING.at && D.t >= WING.at) this.ev.push({ k: 'omen', n: -3 }); for (const c of D.by.act?.k.claps || []) if (was < c && D.t >= c) this.ev.push({ k: 'clap' }); if (D.t >= D.all) this.rise();
  }
  // 重新打：你和它都到掩体后面去，谁也看不见谁；它先老实待一会儿再动
  rise() {
    const p = this.pl, by = this.down.by, at = this.nav && this.sc.walk ? nestMe(this, by) : null; by.act = null; this.down = null; this.life = { at: this.now, n: this.st.shots }; p.got = 0; p.hp = 100; p.sh = SHIELDS[this.shield].v; p.hurtT = 9; for (const g of this.slots) { g.ammo = g.magMax; g.state = 'ready'; g.halt(); }
    if (at) { const [x, z, sy] = at.me, y = this.floorAt(x, z, sy ?? 1e6); this.stand({ x, y, z, base: y, yaw: at.yaw }); } for (const t of this.targets) if (t.alive) { t.refill(); t.gunT = null; this.place(t, t === by ? at?.foe : null); t.rest = t.hush = this.now + NEST.calm; t.fresh = true; } this.eshots.length = 0; this.ev.push({ k: 'rise' }); if (this.rng() < .45) speak(this, pickOf(this, 'b', spoke), .5);
  }
  // 把玩家放到新的地方，站好，看向 yaw
  stand(o) { Object.assign(this.pl, { vx: 0, vy: 0, vz: 0, pitch: 0, eye: MOVE.eye, crouch: 0, crouchOn: false, duck: false, ground: true, sprinting: false, run: 0, sliding: false, slideCd: 0, jumped: false, tired: false, ts: null, sg: null, mt: null, wall: null, mb: false, hands: false, att: 1e9, dip: 0, tip: 0, land: 0, shoveT: 0, hurtT: 9 }, o); this.view.yaw = o.yaw; this.view.pitch = 0; this.recoil.reset(); this.look.yaw = this.look.pitch = 0; }
  eyes(v) { if (this.down) (this.down.win ? finishEye : omenEye)(this, v); }

  // ── 开火 ──
  // 收起武器：键盘有单独的键；手柄按住换枪键不松，枪收好以后就不再拿出来。收着的时候开火就是挥拳，换弹、检视键是把手里的东西转一下、看一看；瞄准、按换枪键会把刚才那把拿出来。
  // slotHit 是直接拿第几把：已经拿着的不动，正在收枪的改成拿它
  updateGun(dt, inp, live, first) {
    const g = this.gun, p = this.pl, put = (to, stow) => { this.swapTo = to; this.stow = stow; this.swapT = (g.w.hol ?? g.cls.hol) * g.stock; if (g.state === 'reload') g.state = 'ready'; g.halt(); this.ev.push({ k: 'holster' }); }, draw = () => { const n = this.gun; this.away = false; this.holdT = -1e9; n.draw(); n.z = 0; n.cont = false; this.ev.push({ k: 'draw' }); };
    this.holdT = inp.swap ? this.holdT + dt : 0; const mel = this.mel, tap = first && inp.fire && !this.trig; this.trig = !!inp.fire; mel.t += dt; mel.want -= dt; if (live && !mel.hit && mel.t >= MEL.hit) this.punch();
    if (live && first && (inp.meleeHit || (tap && this.away))) mel.want = MEL.soon;
    if (mel.want > 0 && live && !p.hands && this.swapTo < 0 && mel.t >= MEL.dur) { mel.want = mel.t = 0; mel.n++; mel.hit = false; mel.go = this.S.lunge; mel.to = mel.go ? this.near(MEL.pull, MEL.turn) : null; if (!this.away) { if (g.state === 'reload') g.state = 'ready'; g.halt(); this.endClip(g); } this.ev.push({ k: 'melee', n: mel.n, id: this.S.heir }); }
    // 这一下还没打完就按了换枪或收枪，记着，打完马上做
    if (mel.t < MEL.dur) { if (first && (inp.stowHit || inp.swapHit || inp.slotHit)) mel.next = inp.stowHit ? 2 : inp.swapHit ? 1 : 2 + inp.slotHit; g.t += dt; g.cont = false; g.z = Math.max(0, g.z - dt / .12); return; }
    const slot = first ? (inp.slotHit || Math.max(0, mel.next - 2)) - 1 : -1, pick = slot >= 0 && !!this.slots[slot];
    if (this.swapTo >= 0) { if (pick) { this.swapTo = slot; this.stow = false; } this.swapT -= dt; g.z = Math.max(0, g.z - dt / .15); if (this.swapT <= 0) { const to = this.swapTo; this.endClip(g); this.swapTo = -1; if (this.stow || inp.swap) this.away = true; else { this.cur = to; draw(); } } return; }
    const stow = first && (inp.stowHit || mel.next === 2), swap = first && (inp.swapHit || mel.next === 1); if (first) mel.next = 0;
    if (this.away && first && (inp.lookHit || inp.reloadHit)) { if (!p.hands) this.ev.push({ k: 'look' }); return; }
    if (this.away) { if (p.hands) return; if (pick) this.cur = slot; if (inp.ads || swap || stow || pick) draw(); return; }
    if (stow) return put(this.cur, true); if (pick && slot !== this.cur) return put(slot, false); if (swap && this.slots[1]) return put(1 - this.cur, false); if (!this.slots[1] && this.holdT > .25) return put(0, true);
    const reload = () => { if (g.startReload()) { this.endClip(g); this.ev.push({ k: 'reload', dur: g.dur }); } };
    if (first && inp.reloadHit) reload();
    if (first && (inp.sprintHit || inp.powerHit) && inp.ads && g.optic.alt && g.z > .25 && g.state === 'ready') { g.turn(g.optic.alt); this.ev.push({ k: 'zoom', x: g.optic.x }); }          // 开着镜按冲刺键：换到另外一档倍率
    const semi = g.w.mode === 'semi' || g.w.mode === 'beam'; this.tick = !this.tick;          // 单发的枪，自动开火是一下一下地点
    g.update(dt, this.now, live && (this.auto ? !semi || this.tick : inp.fire), inp.ads && !p.mt && !p.wall, p, k => this.shoot(g, k), this.ev);          // 爬墙和翻越时不能开镜
    if (g.ammo <= 0 && g.state === 'ready' && g.fireT > .06 && !g.burst && g.bm < 0) { if (this.T.infinite || this.sc.inf) { this.endClip(g); g.ammo = g.magMax; this.ev.push({ k: 'magin' }); } else if (this.S.autoReload || inp.fire || this.auto) reload(); }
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
  // k 只有滋崩有：1 是激光的一小下，2 是最后那一崩。一次滋加一次崩算开了一枪
  shoot(g, k) {
    const p = this.pl, w = g.w, sp = g.spread(p) * .5, id = k === 2 || (k && g.bmN > 1) ? this.shotId : ++this.shotId; if (id !== this.shotNo) { this.shotNo = id; this.st.shots++; this.clip.shots++; if (k) this.ev.push({ k: 'beam', w }); }
    if (k === 1) { const [x, y] = this.waver(g); return this.spawn(g, 0, x, y, id, w.beam); }
    const pel = g.pellets;
    if (!pel) this.spawn(g, k ? 0 : sp, 0, 0, id);
    else { const k = pel.s / 512 * (g.z > .5 && pel.ads || 1) * lerp(1, .15, g.choke); for (const q of pel.p) this.spawn(g, 0, Math.atan(q[0] * k) / DEG, Math.atan(q[1] * k) / DEG, id, pel.b ? pel : w); }
    const to = k && this.sees(this.view.yaw, this.view.pitch); this.recoil.kick(g.rec, g.stab, g.z, !p.ground, g.optic.far); this.recIdx = this.recoil.i; this.ev.push({ k: 'shot', w, ads: g.z, left: g.ammo, ...(k ? { to: [p.x + to.d[0] * to.l, p.y + p.eye + to.d[1] * to.l, p.z + to.d[2] * to.l] } : {}) });
  }
  // 激光没开镜的时候会晃：这一刻偏了多少度。算伤害和画出来的用的是同一个数
  waver(g) { const h = g.spread(this.pl) * .4, t = this.now; return h ? [h * Math.sin(t * 13.1), h * .8 * Math.sin(t * 17.7 + 1.3)] : NIL; }
  // 从眼睛往这个方向看，最先碰到的东西离多远（游戏单位），什么都没有就是 far
  sees(yaw, pitch, far = 600 * M) {
    const p = this.pl, y = p.y + p.eye, d = dirOf(yaw, pitch, [0, 0, 0]), X = d[0] * far, Y = d[1] * far, Z = d[2] * far; let u = Y < 0 ? Math.min(1, y / -Y) : 1;
    for (const t of this.targets) if (t.alive) for (let i = 0; i < t.n; i++) u = Math.min(u, segCapsule(p.x, y, p.z, X, Y, Z, t.caps, i * 8, 0)); for (const b of this.boxes) u = Math.min(u, segBox(p.x, y, p.z, X, Y, Z, b)); return { d, l: u * far, hit: u < 1 };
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
      else { s.x += dx; s.y += dy; s.z += dz; if (s.t > 1.5 || s.w.beam) L.splice(i, 1); }
    }
  }
  damage(t, part, s) {
    const w = s.dm, st = this.st, sc = this.sc; if (this.count > 0 || !t.alive) return;
    if (s.mel) this.lastHit = s.id; else if (this.lastHit !== s.id) { st.hits++; this.clip.hits++; if (part === 0) st.heads++; this.lastHit = s.id; }
    let d = part === 0 ? w.h : part === 2 ? w.l : w.b; if (sc.only && part !== 0) d = 0; else if (sc.one) d = t.hp + t.sh;
    if (t.firstHit < 0 && d) t.firstHit = this.now - s.t;
    const a = Math.min(t.sh, d), tier = t.sh > 0 ? t.shIdx : -1, broke = t.sh > 0 && a >= t.sh, real = Math.min(d, t.sh + t.hp); t.sh -= a; t.hp -= d - a; t.hitT = 0; t.reveal = 4; if (broke) t.crackT = 0; st.dmg += sc.one ? 0 : real; if (broke && this.top && RANKS[t.g.rank]?.camp && t.hp > 0 && this.rng() < .5) speak(this, this.rng() < .5 ? 'h1' : 'v1', .35, 8);
    const foe = t.g.fire > 0 && t.kind === 'man', kill = t.hp <= 0; if ((foe || (s.mel && t.kind === 'man')) && d) { const x = s.vx ?? t.x - this.pl.x, z = s.vz ?? t.z - this.pl.z, l = Math.hypot(x, z) || 1, j = part === 0 ? 3 : part === 2 ? .8 : 2; t.jx += x / l * j; t.jz += z / l * j; const q = Math.hypot(t.jx, t.jz); if (q > 4) { t.jx *= 4 / q; t.jz *= 4 / q; } }
    // 你打倒天榜：放一段处决短片，它不在原地倒下
    const show = kill && t.kind === 'man' && RANKS[t.g.rank]?.camp && t.g.ai === 'duel' && this.S.finish !== false;
    // 打空血立刻补满的靶子接着走，不倒下，也不换一副骨架：换了，两只脚就会从场地正中间甩回来
    if (kill && t.kind === 'man' && !show && !t.g.endless) { const x = s.vx ?? t.x - this.pl.x, z = s.vz ?? t.z - this.pl.z, l = Math.hypot(x, z) || 1; this.fell(t, x / l, z / l); }
    this.ev.push({ k: 'hit', t, d, head: part === 0, leg: part === 2, tier, broke, kill, mel: !!s.mel, x: s.x, y: s.y, z: s.z, id: s.id });
    if (kill) {
      if (t.g.fire) { const say = RANKS[t.g.rank]?.camp && !show ? lineBack(this) : ''; this.ev.push({ k: 'won', got: this.pl.got, say }); this.pl.got = 0; this.row = 0; this.won = true; this.life = null; }
      st.kills++; if (t.g.ai === 'duel') this.learn(t.g.rank); if (st.ttk.length < 2000) { st.ttk.push(this.now - s.t - t.firstHit); st.react.push(this.now - t.born); } t.born = this.now;
      if (t.g.endless) t.refill(); else { t.alive = false; t.deadT = 0; if (t.g.fire) this.eshots.length = 0; } if (show && !this.over) { this.down = startFinish(this, t); this.chat = null; this.shots.length = this.eshots.length = 0; this.endClip(this.gun); this.on = false; this.ev.push({ k: 'fin', id: this.down.win, n: st.kills }); }
    }
  }
  finish(done) { if (this.over) return; this.over = true; this.done = done; this.endClip(this.gun); this.ev.push({ k: 'over' }); }
  score() {
    const s = this.st, c = this.sc, pen = c.miss * Math.max(0, s.shots - s.hits), pct = (a, b) => (b > 0 ? Math.round(1000 * a / b) / 10 : 0);
    // 扣分最多扣到 0
    switch (c.score) { case 'dmg': return Math.max(0, s.dmg - pen); case 'hit': return Math.max(0, s.hits - pen); case 'head': return Math.max(0, s.heads - pen); case 'track': return pct(s.onT, s.aimT); case 'acc': return pct(s.hits, s.shots); case 'beat': return Beat.sums(this.beat.sum).p ?? 0; case 'mb': return s.mb.ok; case 'wb': return s.wb.ok; case 'mv': return this.tech?.ok ?? 0; case 'time': return Math.round(this.elapsed * 100) / 100; default: return Math.max(0, s.kills - s.reach - pen); }
  }
}
