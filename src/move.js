// ───────────────────────── 玩家移动：走跑、急停、滑铲、跳跃、空中转向（TS）、爬墙、蹬墙跳、翻越、MB ─────────────────────────
// 每一步的顺序和游戏一样：先看下蹲和跳跃，再算摩擦，再算加速，最后移动。数值在 data.js 的 MOVE、CLIMB、MANTLE 里，来源写在 README。

// 往 (wx, wz) 方向加速，最多加 s。这个方向上的速度到了 want 就不再加；cap 限制总速度
function thrust(o, wx, wz, want, s, cap = 1e9) {
  const add = want - o.vx * wx - o.vz * wz; if (add <= 0) return; s = Math.min(s, add); o.vx += wx * s; o.vz += wz * s;
  const v = Math.hypot(o.vx, o.vz); if (v > cap) { o.vx *= cap / v; o.vz *= cap / v; }
}
// 在地面上走一步，玩家和人形靶共用。顺着推动方向的速度不减，其余的按摩擦减掉；加速度看当前速度分三档，所以起步很快，冲刺的最后一段要慢慢加
// (wx, wz) 是想走的方向，want 是想要的速度，k 放大三档的分界，low 是蹲着
function tread(o, wx, wz, want, dt, k = 1, low = false) {
  const v = Math.hypot(o.vx, o.vz), d = o.vx * wx + o.vz * wz, a = low || v < MOVE.v0 * k ? MOVE.a0 : v > MOVE.v1 * k ? MOVE.a2 : MOVE.a1;
  const q = d > 0 ? d * Math.min(1, d * want / (v * v)) : 0, rx = o.vx - wx * q, rz = o.vz - wz * q, r = Math.hypot(rx, rz), f = r > 1e-6 ? Math.max(0, 1 - (low ? MOVE.stopC : MOVE.stop) * dt / r) : 0;
  o.vx = wx * q + rx * f; o.vz = wz * q + rz * f; if (want > 0) thrust(o, wx, wz, want, a * dt, Math.max(v, want));
}
// 滑铲的摩擦：每秒减 D，同时每秒只剩七成
function skid(o, dt, D) { const v = Math.hypot(o.vx, o.vz); if (v < 1e-6) return; const k = Math.max(0, v - D * dt) * MOVE.slideKeep ** dt / v; o.vx *= k; o.vz *= k; }
// 往上窜 h 高要多快；每过一成时间记一个数的曲线，取中间的值
const upTo = h => Math.sqrt(2 * MOVE.g * h), along = (L, u) => { const x = clamp(u, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return lerp(L[i], L[i + 1], x - i); };
// 箱子或斜坡在 (x, z) 处的顶面高度
function boxTop(b, x, z) {
  const r = b[7]; if (!r) return b[4];
  const t = r.d === '+x' ? (x - b[0]) / (b[3] - b[0]) : r.d === '-x' ? (b[3] - x) / (b[3] - b[0]) : r.d === '+z' ? (z - b[2]) / (b[5] - b[2]) : (b[5] - z) / (b[5] - b[2]);
  return r.h0 + (b[4] - r.h0) * clamp(t, 0, 1);
}

class Mover {
  // 收起武器跑得更快，滑铲和空中转向也一起放大
  // drag 是被拖慢几成：用药的时候、被电到的时候
  get hs() { return (this.away ? MOVE.holster : 1) * (this.drag ?? 1); }
  movePlayer(dt, inp, first) {
    const p = this.pl, S = this.S, live = !(this.count > 0) && this.sc.walk, g = this.gun, hs = this.hs;
    // 摇杆过了死区就按实际推杆量算：推到 15% 是 48，推满是 173.5
    const raw = Math.hypot(inp.lx, inp.ly), m = live && raw > DZ_MOVE[S.dzMove].v ? Math.min(1, raw) : 0, fx = m ? inp.lx / raw : 0, fy = m ? inp.ly / raw : 0, fwd = m > .5 && fy > .69;
    const cy = Math.cos(p.yaw * DEG), sy = Math.sin(p.yaw * DEG), wx = fx * cy + fy * sy, wz = fx * sy - fy * cy;          // 想走的方向
    if (first) {
      // 切换式的下蹲：按一下蹲，再按一下站。翻越时用下蹲键做 MB 的那一下不算
      if (inp.duckHit && !(p.mt && inp.boostHit)) p.duck = !p.duck; p.crouchOn = !!inp.crouch || p.duck;
      if (inp.sprintHit || ((inp.touch ? S.tSprint : inp.pad === false ? S.kSprint : S.autoSprint) && fwd && m > .9)) p.run = 3;
      this.jumpTry = live && inp.jumpHit && !p.mt && !p.wall ? this.fdt : 0; this.taps = live ? inp.tap | 0 : 0;
      // 还没碰到墙就按了跳：告诉玩家早了多少
      if (live && inp.jumpHit && !p.wall && !p.mt && !p.rub && !p.ground && p.airT > MOVE.coyote) this.hasty();
      // 翻完了才按 MB 的键：告诉玩家晚了多少
      if (live && inp.boostHit && !p.mt && p.topT < .25) { const q = this.st.mb; q.miss--; q.late++; this.ev.push({ k: 'mb', ok: false, by: -Math.max(.001, p.topT) }); p.topT = 9; }
    }
    // 冲刺：按一下记 3 秒，往前推就跑（最多斜 45°）；开镜、开火或者停下来就作废
    if (inp.ads || (inp.fire && !this.away) || (p.moved && !m) || this.gun?.bm >= 0 || this.sack?.use) p.run = 0; p.moved = m > 0 && fy > -.5;
    const on = fwd && p.run > 0; p.run = on ? 3 : Math.max(0, p.run - dt); this.ahead = m > 0 && fy > .3;
    if (p.sg) { p.sg.t += dt; if (first && inp.crouchHit) this.glide(p.sg.at && inp.crouchAt ? inp.crouchAt - p.sg.at : p.sg.t * 1000); else if (p.sg.t > .15 || p.ground) { this.ev.push({ k: 'sg', ok: false, why: p.sg.pre ? 'first' : 'none' }); p.sg = null; } }
    p.slideCd -= dt; p.slowCd -= dt; p.hurtT += dt; p.jumpT += dt; p.landT += dt; p.airT += dt; p.topT += dt; p.bump += dt; p.kickT += dt; p.mtT += dt; p.mbT += dt; p.rubT = (p.rubT || 0) + dt;
    p.land = Math.max(0, p.land - dt * 5); if (p.mt) return this.mantle(dt, inp, m, wx, wz, first && live);
    // 矮墙：身子贴着、没往墙上推，这时候按跳也是蹬墙，不是翻
    if (p.rub && !p.wall && !p.ground && first && live && inp.jumpHit) { const { nx, nz } = p.rub, q = p.vz * nx - p.vx * nz; p.vx = -nz * q; p.vz = nx * q; p.wall = { ...p.rub, y0: p.y, t: 0 }; }          // 往墙上冲的速度先去掉，沿着墙的留着
    if (p.wall && first && live && inp.jumpHit) this.kick(m, wx, wz);
    // 下蹲和滑铲。滑得比 350 快的时候，松开下蹲也站不起来，只会刹得更狠
    let v = Math.hypot(p.vx, p.vz); if (first && inp.crouchHit && p.crouchOn && live && p.ground && !p.sliding && v > MOVE.slideMin) { this.slide(); v = Math.hypot(p.vx, p.vz); }
    const low = p.crouchOn || (p.sliding && v > MOVE.slideHold), c0 = p.crouch;
    p.crouch = clamp(p.crouch + (low ? dt / (p.sliding ? MOVE.duckS : MOVE.duck) : -dt / MOVE.stand), 0, 1);
    if (p.sliding) { p.slideT += dt; if (v < MOVE.slideEnd || !p.ground || (!low && p.crouch <= 0)) p.sliding = false; }
    p.sprinting = on && p.ground && !low && !p.sliding;
    // 跳跃：走下边缘 0.2 秒内也能跳；松开下蹲、正在站起来的时候跳不了，落地之前按的也不算
    if (this.jumpTry > 0) { this.jumpTry -= dt; if ((p.ground || (!p.jumped && p.airT < MOVE.coyote)) && (low || p.crouch <= 0)) this.jump(v); }
    // 速度
    const x = p.sprinting ? Math.min(1, m / MOVE.runAt) : m, sh = (2 - x) * x;
    if (this.taps > 0) { this.taps--; this.turn(inp.tx, inp.ty, cy, sy); }
    if (p.wall) this.climb(dt, m, wx, wz);
    else if (!p.ground) thrust(p, wx, wz, MOVE.airV * sh * hs, MOVE.airA * dt);
    else if (p.shoveT > 0 && !p.sliding) p.shoveT -= dt;          // 出拳被墙弹开的一小会儿，脚底没有摩擦
    else if (p.sliding) {
      // 滑铲时往前推没有用，往旁边推只能慢慢转向，往回推会刹住
      v = Math.hypot(p.vx, p.vz) || 1; const ux = p.vx / v, uz = p.vz / v, a = ux * wx + uz * wz, k = Math.max(0, a), qx = wx - ux * k, qz = wz - uz * k, l = Math.hypot(qx, qz);
      skid(p, dt, !p.crouchOn || a < -.05 ? MOVE.slideDrag : MOVE.slideD); if (l > .01) thrust(p, qx / l, qz / l, MOVE.crouch * l * sh * hs, MOVE.slideA * dt);
    } else tread(p, wx, wz, sh * (low ? MOVE.crouch : p.sprinting ? MOVE.sprint : MOVE.walk) * hs * lerp(1, g.w.ms ?? g.cls.ms, g.z), dt, hs, low);
    // 位置。空中下蹲是把脚收上来，站直是把脚伸下去
    const ix = p.vx, iz = p.vz, tall = lerp(MOVE.h, MOVE.hC, p.crouch) - 2; p.x += ix * dt; p.z += iz * dt; this.collide(p, MOVE.hull, p.y, tall); if (!p.ground) p.y += (p.crouch - c0) * MOVE.tuck;
    const fl = this.floorAt(p.x, p.z, p.y); if (p.ground && p.y > fl + .01) { if (p.y - fl <= 12 && this.onRamp(p.x, p.z, fl)) p.y = fl; else { p.ground = p.jumped = p.tired = false; p.airT = p.vy = 0; } }
    if (p.ground) p.y = fl; else if (p.wall) p.y += p.vy * dt; else { p.y += (p.vy - .5 * MOVE.g * dt) * dt; p.vy -= MOVE.g * dt; }
    if (!p.ground) { const cl = this.ceilAt(p.x, p.z, p.y) - (tall + 2); if (p.y > cl) { p.y = Math.max(fl, cl); if (p.vy > 0) p.vy = 0; } }
    if (!p.ground && p.y <= fl) { if (p.vy > 0) p.y = fl; else this.touch(fl); }
    // 能爬的范围从脚下算起：站着就跟着脚走，掉到下面去了也跟着往下
    if (p.ground || p.y < p.base) p.base = p.y; if (p.ground) p.att = 1e9; if (live && (!p.ground || (inp.jump && m > 0))) this.reach(m, wx, wz, ix, iz);          // 按住跳靠近箱子，会直接翻上去
    p.eye = lerp(MOVE.eye, MOVE.eyeC, smooth(0, 1, p.crouch)); p.hands = !!p.wall || (!!p.mt && !p.mt.gun); if (p.kickT < .38) this.nod(dt, 4.5 * Math.sin(Math.PI * p.kickT / .38) ** 2, .93); else { const x = p.mbT / .15; this.nod(dt, x < 4 ? 3.5 * x * Math.exp(1 - x) * (1 - smooth(2, 4, x)) : 0, .2); }
    // 转向结束：告诉玩家这次 TS 转了多少、速度还剩多少
    if (p.ts && (p.ground || p.jumpT > MOVE.tapT1)) { const t = p.ts; p.ts = null; if (t.n > 1) this.ev.push({ k: 'ts', a: Math.abs(t.a), v0: t.v, v1: Math.hypot(p.vx, p.vz) }); }
    if ((p.ground && !p.sliding && v > 40) || (p.wall && p.vy > 40)) { const b = Math.floor(p.bob); p.bob += dt / (p.wall ? .24 : low ? .45 : p.sprinting ? .275 : .4); if (Math.floor(p.bob) !== b) this.ev.push({ k: 'step', v: p.sprinting ? 1 : low ? .25 : .55 }); }
  }
  // 开始滑铲：离上一次滑铲超过 2 秒才有加速，加到 400 为止；本来就更快的不会变慢
  slide(mb) {
    const p = this.pl, hs = this.hs, v = Math.hypot(p.vx, p.vz); p.sliding = true; p.slideT = 0; p.boost = -1;
    if (p.slideCd <= 0) { const to = Math.max(v, Math.min(v + MOVE.slideBoost, MOVE.slideCap) * hs), k = to / v; p.boost = to - v; p.vx *= k; p.vz *= k; } if (!mb) p.slideCd = MOVE.slideCd; p.shoveT = 0; this.ev.push({ k: 'slide', boost: p.boost, mb: !!mb });
  }
  jump(v) {
    const p = this.pl, hs = this.hs, run = MOVE.sprint * hs, top = MOVE.slideV, sl = p.sliding ? { t: p.slideT, boost: p.boost } : null, hop = p.ground ? p.landT : 9; let h = MOVE.jumpH, s = v;
    // 滑铲跳：跳早了会把滑铲加的速度收回去；时机对的话，出去的速度正好是 350，收着枪也一样
    if (p.sliding) { h = MOVE.slideH; if (p.boost >= 0) { if (p.slideT < MOVE.slideT && v >= top) s = v - p.boost; else if (v > top * .85 && v < top) s = top; } }
    // 刚落地 0.1 秒内又跳，超过冲刺速度的部分最多扣 100；连着跳会没力气，刚落地只有三成高度，0.75 秒后恢复
    if (p.ground && p.landT < MOVE.hopT && s > run) s = Math.max(run, s - MOVE.hopCut * hs); if (p.tired) h *= lerp(MOVE.tired, 1, clamp((p.landT - MOVE.tired0) / (MOVE.tired1 - MOVE.tired0), 0, 1));
    if (s !== v) { p.vx *= s / v; p.vz *= s / v; } p.vy = Math.sqrt(2 * MOVE.g * h); p.ground = p.sliding = false; p.jumped = p.tired = true; p.jumpT = p.airT = this.jumpTry = 0; p.ts = { n: 0, a: 0, v: s }; this.ev.push({ k: 'jump', sl, hop, v, out: s, h, low: p.crouchOn && !sl }); if (p.duck) p.duck = p.crouchOn = false;
  }
  // 落地：按着下蹲、又落得够快，就直接滑铲。MB 以后不按下蹲也会滑，不过滑铲的加速在起飞时就用掉了；落地时没推着前，这一次滑铲不重新计时，过两秒又能加速（滑铲冲浪）
  touch(fl) {
    const p = this.pl, f = -p.vy, mb = p.mb; p.y = fl; p.vy = 0; p.ground = true; p.landT = 0; p.wall = null; p.mb = false; p.land = clamp((f * f / (2 * MOVE.g) - 10) / 60, 0, 1); if (f > 120) this.ev.push({ k: 'land' });
    if ((p.crouchOn || mb) && f >= MOVE.slideFall && Math.hypot(p.vx, p.vz) >= MOVE.slideAir) this.slide(mb && !this.ahead);
  }
  // 键盘转向：跳起来以后 0.4 秒内新按下一个方向键，水平速度就往按键的方向转，快慢基本不变，前 0.2 秒力度最大。
  // 连着按“前”（一般用滚轮）同时转视角，就是 TS。(kx, ky) 是这时按着的所有方向键加起来；手柄没有这个机制
  turn(kx, ky, cy, sy) {
    const p = this.pl, v = Math.hypot(p.vx, p.vz), l = Math.hypot(kx, ky), a = MOVE.tapA * clamp((MOVE.tapT1 - p.jumpT) / (MOVE.tapT1 - MOVE.tapT0), 0, 1); if (p.ground || p.wall || !l || a <= 0 || v < 1 || v > MOVE.tapTop) return;
    const nx = lerp(p.vx / v, (kx * cy + ky * sy) / l, a), nz = lerp(p.vz / v, (kx * sy - ky * cy) / l, a), n = Math.hypot(nx, nz); if (n < 1e-6) return;
    const ax = nx / n * v - p.vx, az = nz / n * v - p.vz, k = Math.min(1, MOVE.tapMax * this.hs / Math.max(1e-6, Math.hypot(ax, az))), a0 = Math.atan2(p.vx, -p.vz); p.vx += ax * k; p.vz += az * k;
    if (p.ts) { p.ts.a += wrap180((Math.atan2(p.vx, -p.vz) - a0) / DEG); if (ky > 0) p.ts.n++; }
  }

  // ── 爬墙和翻越。只有箱子能爬，场地四周的岩壁不行 ──
  // 正前方贴着的墙：far 以内，视线和墙面斜得不太厉害。返回 { b 箱子, nx, nz 墙面朝外的方向, d 还差多远 }
  wallAt(far, view) {
    const p = this.pl, r = MOVE.hull, q = r + far, s = Math.sin(p.yaw * DEG), c = -Math.cos(p.yaw * DEG); let best = null, bd = far + 1;
    for (const b of this.cover) {
      if (b[7] || p.y >= b[4] - .5 || p.y + MOVE.h < b[1] || p.x < b[0] - q || p.x > b[3] + q || p.z < b[2] - q || p.z > b[5] + q) continue; const inX = p.x > b[0] - 10 && p.x < b[3] + 10, inZ = p.z > b[2] - 10 && p.z < b[5] + 10;
      const at = (ok, nx, nz, d) => { if (ok && d > -4 && d <= far && d < bd && -(nx * s + nz * c) >= view) { bd = d; best = { b, nx, nz, d }; } };
      at(inZ, -1, 0, b[0] - r - p.x); at(inZ, 1, 0, p.x - r - b[3]); at(inX, 0, -1, b[2] - r - p.z); at(inX, 0, 1, p.z - r - b[5]);
    }
    return best;
  }
  // 在空中碰到墙：够得着边缘就翻上去；够不着，等上升的速度慢下来就抓住墙往上爬。(ix, iz) 是撞上墙以前的速度
  reach(m, wx, wz, ix, iz) {
    const p = this.pl, w = this.wallAt(4.5, MANTLE.view), was = p.rub; p.rub = null; if (!w || this.sack?.use) return; const { b, nx, nz } = w, up = b[4] - p.y, k = -(wx * nx + wz * nz);
    // 推着方向的话要大致朝着墙；没推，就看是不是刚往墙上飞过去
    if (-(ix * nx + iz * nz) > 20) p.bump = 0;
    // 没往墙上推（松开了，或者推着侧面）：贴着的这一会儿按跳就蹬出去，墙多矮都行。没按的话，过了 CLIMB.rub 秒才挂到边上
    const push = m > 0 && k >= MANTLE.view; if (!push && p.wall && p.wall.t < CLIMB.rub) return;
    if (!push && !p.ground && !p.wall && !p.crouchOn && up > 4 && (up <= MANTLE.jump || m > 0) && p.y <= p.att && this.wallAt(4.5, CLIMB.view)) { if (was?.b !== b) p.rubT = 0; p.rub = { b, nx, nz }; if (p.rubT < CLIMB.rub) { if (p.bump <= .25) p.bump = Math.min(p.bump, .1); return; } }
    if (m > 0 ? k < MANTLE.view : p.bump > .25) return;
    if (up > (p.ground ? MOVE.step : 4) && up <= (p.wall ? MANTLE.climb : p.ground ? MANTLE.h : MANTLE.jump) && p.mtT > MANTLE.wait && p.kickT > MANTLE.wait && this.grab(w, up, m > 0)) return;          // 刚蹬出去的一小会儿不抓边，不然马上又被拽回来
    if (p.wall || p.vy > CLIMB.v || p.crouchOn || p.y - p.base > CLIMB.top || p.y > p.att || up <= MANTLE.jump || p.ground || !this.wallAt(4.5, CLIMB.view)) return;
    p.wall = { ...w, y0: p.y, t: 0 }; p.sliding = p.mb = false; p.ts = null; { const tx = -nz, tz = nx, s = p.vx * tx + p.vz * tz; p.vx = tx * s; p.vz = tz * s; } this.ev.push({ k: 'climb' });          // 往墙上冲的速度没了，沿着墙的还在
  }
  climb(dt, m, wx, wz) {
    const p = this.pl, w = p.wall, { b, nx, nz } = w, k = m > 0 ? -(wx * nx + wz * nz) : 0, tx = -nz, tz = nx, hs = this.hs, look = -(nx * Math.sin(p.yaw * DEG) - nz * Math.cos(p.yaw * DEG)); w.t += dt;
    // 按下蹲、往回推、扭头、爬出墙边、贴太久，都会掉下来
    if (p.crouchOn || k < -.5 || look < CLIMB.view || p.x < b[0] - 22 || p.x > b[3] + 22 || p.z < b[2] - 22 || p.z > b[5] + 22 || p.y >= b[4] || p.y + MOVE.h < b[1] || (w.t > CLIMB.hold && p.vy < 10)) return this.let(CLIMB.drop);
    if (p.y - w.y0 >= CLIMB.h || p.y - p.base >= CLIMB.top) { this.let(CLIMB.drop); p.vy = Math.max(p.vy, upTo(CLIMB.end)); return; }
    // 手松开方向：往上的劲很快没了，往下滑只会慢慢减
    const go = k > .3, want = go ? lerp(CLIMB.v0, CLIMB.v1, (p.y - w.y0) / CLIMB.h) * hs : 0, d = want - p.vy, side = p.vx * tx + p.vz * tz, to = m * (wx * tx + wz * tz) * CLIMB.side * hs, s = side + clamp(to - side, -CLIMB.acc * dt, CLIMB.acc * dt);
    p.vy += clamp(d, -(go ? MOVE.g : CLIMB.slow[0]) * dt, (go || m > 0 ? CLIMB.acc : CLIMB.slow[1]) * dt); p.vx = tx * s; p.vz = tz * s;
    const gap = nx ? (nx > 0 ? p.x - b[3] : b[0] - p.x) - MOVE.hull : (nz > 0 ? p.z - b[5] : b[2] - p.z) - MOVE.hull, pull = clamp(gap, 0, 120 * dt); p.x -= nx * pull; p.z -= nz * pull;          // 刚贴上时离墙还有一点，靠过去
  }
  // 松开墙：能爬的范围往下掉一截，而且要落到这次抓墙的位置以下才能再抓
  let(n) { const p = this.pl; p.att = p.wall.y0; p.base -= n; p.wall = null; p.airT = 9; p.jumped = true; }
  // 蹬墙跳：贴着墙按跳。弹多高看蹬的位置和之前掉得多快，规则写在 CLIMB 上面；一直往前推着就只往上，不往外弹
  kick(m, wx, wz) {
    const p = this.pl, { nx, nz } = p.wall, z = p.y - p.base, C = CLIMB, zone = this.zone(z), mini = !zone, green = zone === 1, k = m > 0 ? -(wx * nx + wz * nz) : 0, held = k > .5, out = held ? C.keep : mini ? C.out0 : C.out, q = this.st.wb;
    if (mini) p.vy = Math.max(p.vy, wallUp(z, p.vy, true)); else if (green) p.vy = wallUp(z, p.vy); p.vx += nx * out; p.vz += nz * out; if (m > 0) { const s = -wx * nz + wz * nx; p.vx -= nz * s * 75; p.vz += nx * s * 75; }
    this.let(mini ? C.drop : C.drop * 2); p.tired = true; p.jumpT = 0; p.ts = { n: 0, a: 0, v: Math.hypot(p.vx, p.vz) };
    p.kickT = 0;
    // 记成绩。up 是最高能到多高（离起跳的地面）
    const ok = green && !held, up = z + Math.max(0, p.vy) ** 2 / (2 * MOVE.g); q.n++; if (ok) { q.ok++; q.up += up; q.top = Math.max(q.top, up); } else if (zone !== 1) q[zone ? 'high' : 'low']++; else q.held++; this.ev.push({ k: 'kick', ok, zone, held, up, v: Math.hypot(p.vx, p.vz) });
  }
  // 离起跳的地面 z 高的地方蹬：0 太低、1 正好、2 太高
  zone(z) { return z <= CLIMB.mini ? 0 : z <= CLIMB.green ? 1 : 2; }
  // 在空中朝着能蹬的墙飞：还有多久碰到（秒），碰到的时候高度合不合适。已经贴上了 left 就是 0
  get closing() {
    const p = this.pl; if (p.ground || p.mt) return null; if (p.wall) return { left: 0, zone: this.zone(p.y - p.base) };
    const w = this.wallAt(240, CLIMB.view); if (!w || w.b[4] - p.y <= MANTLE.jump) return null; const v = -(p.vx * w.nx + p.vz * w.nz); if (v < 60) return null; const t = Math.max(0, w.d) / v; return t > .5 ? null : { left: t, zone: this.zone(p.y - p.crouch * MOVE.tuck + p.vy * t - MOVE.g / 2 * t * t - p.base) };          // 还蹲着的话，站起来脚会再伸下去一截
  }
  // 在空中朝着够不到顶的墙飞，还没碰到就按了跳
  hasty() {
    const p = this.pl, w = this.wallAt(90, CLIMB.view); if (!w || w.d < 1 || w.b[4] - p.y <= MANTLE.jump) return; const v = -(p.vx * w.nx + p.vz * w.nz), by = w.d / v; if (v < 60 || by > .3) return; this.st.wb.early++; this.ev.push({ k: 'kick', ok: false, early: by });
  }
  // 开始翻，先看上面站不站得下。on 是有没有推着方向：没推的话只能挂在高一点的边上
  grab({ b, nx, nz }, up, on) {
    const p = this.pl, K = MANTLE, e = p.eye - up, s = e < -10 ? 0 : e < 10 ? 1 : e < 30 ? 2 : 3, r = MOVE.hull, x1 = p.x - nx * K.go[s], z1 = p.z - nz * K.go[s], y1 = b[4]; if (!on && s > 1) return false;
    for (const q of this.boxes) if (boxTop(q, clamp(x1, q[0], q[3]), clamp(z1, q[2], q[5])) - MOVE.step > y1 && q[1] < y1 + MOVE.h - 4 && x1 > q[0] - r && x1 < q[3] + r && z1 > q[2] - r && z1 < q[5] + r) return false;
    const p0 = clamp((K.h - up) / K.h, 0, 1) * K.mid, rate = (1 - K.from[s] * K.mid) / K.dur[s];
    p.mt = { b, nx, nz, s, x0: p.x, y0: p.y, z0: p.z, x1, y1, z1, p: p0, p0, rate, last: on, T: 0, hung: false, auto: false, arm: false, at: 0, early: 0, gun: y1 - Math.max(p.base, 0) <= K.low && !p.wall }; p.wall = null; p.sliding = p.sprinting = false; p.ts = null; p.mb = false; p.vx = p.vy = p.vz = 0; this.ev.push({ k: 'grab' }); return true;
  }
  // 还有多久翻完（秒）；挂着不动的时候不算在翻
  get pulling() { const t = this.pl.mt; return t && !t.hung ? (1 - t.p) / t.rate : -1; }
  mantle(dt, inp, m, wx, wz, first) {
    const p = this.pl, t = p.mt, K = MANTLE, k = m > 0 ? -(wx * t.nx + wz * t.nz) : 0, rest = K.rest[t.s], left = (1 - t.p) / t.rate; t.T += dt;
    p.crouch = clamp(p.crouch + (p.crouchOn ? dt / MOVE.duck : -dt / MOVE.stand), 0, 1); p.eye = lerp(MOVE.eye, MOVE.eyeC, smooth(0, 1, p.crouch)); p.sprinting = false;
    if (first) {
      // 没往上推，刚挂到边上就按跳：晚了一点的蹬墙跳，照样蹬出去
      if (inp.jumpHit && t.p < K.mid && !t.last && k < .5 && t.T < CLIMB.late) { Object.assign(p, { x: t.x0, y: t.y0, z: t.z0, vy: 0, mt: null, wall: { b: t.b, nx: t.nx, nz: t.nz, y0: t.y0, t: 0 } }); return this.kick(m, wx, wz); }
      // MB：最后 0.15 秒里按就算成，翻完的那一刻弹出去。按早了，这一次就不能再按了，翻完只会普通地跳一下
      // 超级滑翔：先跳，隔一帧再蹲。两个键落在同一帧里时，按键的先后和间隔从时间戳看。跳跃键设成 MB 的话做不了，和游戏一样
      const gap = inp.jumpAt && inp.crouchAt ? inp.crouchAt - inp.jumpAt : 0; if (inp.jumpHit && !t.hung && !t.arm && this.mbBy !== 'jump') {
        if (left > K.win + 1e-4) { if (left < .4) this.ev.push({ k: 'sg', ok: false, why: 'early', by: left - K.win }); }
        else if (!inp.crouchHit || gap >= 500 / this.fps) { const run = p.run > 0, pre = !!inp.crouch && !inp.crouchHit; this.crest(m, wx, wz, true); p.sg = { at: inp.jumpAt || 0, t: 0, run, pre }; if (inp.crouchHit) this.glide(gap); return; }
        else if (!inp.boostHit) this.ev.push({ k: 'sg', ok: false, why: 'first', gap });
      }
      if (inp.boostHit && !t.hung) { if (!t.arm && !t.early) { t.auto = true; if (left <= K.win + 1e-4) { t.arm = true; t.at = left; this.ev.push({ k: 'arm' }); } else { t.early = left - K.win; this.st.mb.early++; this.ev.push({ k: 'mb', ok: false, by: t.early }); } } }
      else if (inp.jumpHit) return t.p >= K.mid ? this.crest(m, wx, wz, true) : this.drop(CLIMB.out0, upTo(CLIMB.up0));
      else if (inp.crouchHit && (t.hung || t.p < K.mid)) return this.drop();
    }
    if (k < -.5 && !t.auto) return this.drop();
    // 刚搭上手就松开方向，会挂在边上；已经在往上拉了，松开也会自己翻完
    const go = t.auto || k > .1 || t.p > K.mid || (t.p > rest && t.last); if (k > .1) t.last = true; else if (t.p <= rest) t.last = false;
    if (go) t.p = Math.min(1, t.p + t.rate * dt); else if (t.p < rest) t.p = Math.min(rest, t.p + t.rate * dt); else t.hung = true;
    const u = (t.p - t.p0) / (1 - t.p0), f = t.s ? u : clamp((u - .27) / .73, 0, 1); p.x = lerp(t.x0, t.x1, f); p.z = lerp(t.z0, t.z1, f); p.y = lerp(t.y0, t.y1, along(K.lift[t.s], u)); p.hands = !t.gun; this.nod(dt, t.hung ? 0 : K.nod[t.s] * Math.sin(Math.PI * clamp(u, 0, 1) ** .6), .28); if (t.p >= 1) this.crest(m, wx, wz);
  }
  // 翻完了：普通的话接着跑；MB 就弹出去；按早了是普通的一跳。hop 是玩家在顶上按了跳
  crest(m, wx, wz, hop) {
    const p = this.pl, t = p.mt, q = this.st.mb, hs = this.hs, jump = hop || t.early > 0, k = -(wx * t.nx + wz * t.nz); let dx = -t.nx, dz = -t.nz, v = 0;
    // 往哪边推就往哪边弹，最多往回偏 45°
    if (m > 0 && k > -.71) { dx = wx; dz = wz; } if (t.arm) v = MOVE.sprint * hs + MANTLE.add; else if (m > 0 || jump) v = (p.run > 0 || jump ? MOVE.sprint : MOVE.walk * m) * hs;
    Object.assign(p, { x: t.x1, y: t.y1, z: t.z1, vx: dx * v, vy: 0, vz: dz * v, mt: null, mtT: 0, base: t.y1, att: 1e9, ground: true, jumped: false, tired: false, landT: 9, airT: 0 }); q.n++;
    if (t.arm) { p.vy = upTo(MOVE.jumpH); p.ground = false; p.jumped = p.tired = p.mb = true; p.jumpT = 9; p.mbT = 0; p.slideCd = MOVE.slideCd; q.ok++; q.at += t.at; this.ev.push({ k: 'mb', ok: true, at: t.at, v, side: Math.acos(clamp(-(dx * t.nx + dz * t.nz), -1, 1)) / DEG }); }
    else if (jump) { p.vy = upTo(MOVE.jumpH); p.ground = false; p.jumped = p.tired = true; p.jumpT = 0; p.ts = { n: 0, a: 0, v }; this.ev.push({ k: 'jump' }); }
    else { if (!t.hung) { q.miss++; p.topT = 0; } this.ev.push({ k: 'top' }); }
  }
  // 超级滑翔的第二下：两个键隔了 gap 毫秒。正好一帧最准，差半帧以内都算成；odds 是在游戏里成功的机会。成了就在空中吃到滑铲的加速
  glide(gap) {
    const p = this.pl, s = p.sg, F = 1000 / this.fps, q = gap / F, odds = q <= 0 ? 0 : q < 1 ? q : Math.max(0, 2 - q), cool = p.slideCd > 0, why = q <= 0 ? 'first' : !s.run ? 'walk' : cool ? 'cool' : q < .5 ? 'fast' : q > 1.5 ? 'slow' : ''; p.sg = null; let v = Math.hypot(p.vx, p.vz);
    if (!why && v > 1) { const to = Math.max(v, Math.min(v + MOVE.slideBoost, MOVE.slideCap) * this.hs); p.vx *= to / v; p.vz *= to / v; v = to; p.slideCd = MOVE.slideCd; p.mbT = 0; } this.ev.push({ k: 'sg', ok: !why, why, gap, odds, v, f: F });
  }
  // 从边上松手：out 往外、up 往上弹多少
  drop(out = 0, up = 0) { const p = this.pl, t = p.mt; Object.assign(p, { x: t.x0, z: t.z0, vx: t.nx * out, vz: t.nz * out, vy: up, mt: null, mtT: 0, jumped: true, airT: 9, jumpT: 9 }); if (up) this.ev.push({ k: 'jump' }); }
  // 翻的时候镜头先往下点一下再抬回来，MB 起飞以后也会；准星跟着一起动，和游戏一样
  nod(dt, a, roll) { const p = this.pl, k = 1 - Math.exp(-dt / .02); if (eased(this.S, 'easyCam')) a = 0; p.dip += (a - p.dip) * k; p.tip += (a * roll - p.tip) * k; if (!a && p.dip < .01) p.dip = p.tip = 0; }
  // 被打中：在地上跑得比 189 快就掉到 189，3 秒内只掉一次
  slow() { const p = this.pl, v = Math.hypot(p.vx, p.vz), s = MOVE.slowV * this.hs; if (p.slowCd > 0) return; p.slowCd = MOVE.slowCd; if (p.ground && v > s) { p.vx *= s / v; p.vz *= s / v; } }
  // 脚下最高的可站立面；y 是当前高度，只有不高于一级台阶的面才能站上去
  floorAt(x, z, y) { let f = 0; for (const b of this.cover) { if (x <= b[0] - 6 || x >= b[3] + 6 || z <= b[2] - 6 || z >= b[5] + 6) continue; const t = boxTop(b, x, z); if (t <= y + MOVE.step && t > f) f = t; } return f; }
  onRamp(x, z, y) { return this.cover.some(b => b[7] && x > b[0] - 12 && x < b[3] + 12 && z > b[2] - 12 && z < b[5] + 12 && Math.abs(boxTop(b, x, z) - y) < 4); }
  ceilAt(x, z, y) { let c = 1e9; for (const b of this.cover) if (b[1] >= y + 20 && b[1] < c && x > b[0] - 12 && x < b[3] + 12 && z > b[2] - 12 && z < b[5] + 12) c = b[1]; return c; }
  collide(o, r, feet, tall = 68) {
    let hit = false;
    for (const b of this.boxes) {
      const top = b[7] ? boxTop(b, clamp(o.x, b[0], b[3]), clamp(o.z, b[2], b[5])) : b[4];
      if (feet >= top - MOVE.step || feet + tall <= b[1]) continue;
      const a = o.x - b[0] + r, c = b[3] + r - o.x, d = o.z - b[2] + r, e = b[5] + r - o.z; if (a <= 0 || c <= 0 || d <= 0 || e <= 0) continue;
      const m = Math.min(a, c, d, e); hit = true;
      if (m === a) { o.x -= a; o.vx = Math.min(0, o.vx); } else if (m === c) { o.x += c; o.vx = Math.max(0, o.vx); } else if (m === d) { o.z -= d; o.vz = Math.min(0, o.vz); } else { o.z += e; o.vz = Math.max(0, o.vz); }
    }
    return hit;
  }
}
