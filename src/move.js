// ───────────────────────── 玩家移动：走跑、急停、滑铲、跳跃、空中转向（TS） ─────────────────────────
// 每一步的顺序和游戏一样：先看下蹲和跳跃，再算摩擦，再算加速，最后移动。数值在 data.js 的 MOVE 里，来源写在 README。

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

class Mover {
  // 收起武器跑得更快，滑铲和空中转向也一起放大
  get hs() { return this.away ? MOVE.holster : 1; }
  movePlayer(dt, inp, first) {
    const p = this.pl, S = this.S, live = !(this.count > 0) && this.sc.walk, g = this.gun, hs = this.hs;
    // 摇杆过了死区就按实际推杆量算：推到 15% 是 48，推满是 173.5
    const raw = Math.hypot(inp.lx, inp.ly), m = live && raw > DZ_MOVE[S.dzMove].v ? Math.min(1, raw) : 0, fx = m ? inp.lx / raw : 0, fy = m ? inp.ly / raw : 0, fwd = m > .5 && fy > .69;
    if (first) {
      if (!S.crouchToggle) p.crouchOn = !!inp.crouch; else if (inp.crouchHit) p.crouchOn = !p.crouchOn;
      if (inp.sprintHit || (S.autoSprint && fwd && m > .9)) p.run = 3;
      this.jumpTry = live && inp.jumpHit ? this.fdt : 0; this.taps = live ? inp.tap | 0 : 0;
    }
    // 冲刺：按一下记 3 秒，往前推就跑（最多斜 45°）；开镜、开火或者停下来就作废
    if (inp.ads || inp.fire || (p.moved && !m)) p.run = 0; p.moved = m > 0 && fy > -.5;
    const on = fwd && p.run > 0; p.run = on ? 3 : Math.max(0, p.run - dt);
    p.slideCd -= dt; p.slowCd -= dt; p.hurtT += dt; p.jumpT += dt; p.landT += dt; p.airT += dt;
    // 下蹲和滑铲。滑得比 350 快的时候，松开下蹲也站不起来，只会刹得更狠
    let v = Math.hypot(p.vx, p.vz); if (first && inp.crouchHit && p.crouchOn && live && p.ground && !p.sliding && v > MOVE.slideMin) { this.slide(); v = Math.hypot(p.vx, p.vz); }
    const low = p.crouchOn || (p.sliding && v > MOVE.slideHold), c0 = p.crouch;
    p.crouch = clamp(p.crouch + (low ? dt / (p.sliding ? MOVE.duckS : MOVE.duck) : -dt / MOVE.stand), 0, 1);
    if (p.sliding) { p.slideT += dt; if (v < MOVE.slideEnd || !p.ground || (!low && p.crouch <= 0)) p.sliding = false; }
    p.sprinting = on && p.ground && !low && !p.sliding;
    // 跳跃：走下边缘 0.2 秒内也能跳；松开下蹲、正在站起来的时候跳不了，落地之前按的也不算
    if (this.jumpTry > 0) { this.jumpTry -= dt; if ((p.ground || (!p.jumped && p.airT < MOVE.coyote)) && (low || p.crouch <= 0)) this.jump(v); }
    // 速度
    const x = p.sprinting ? Math.min(1, m / MOVE.runAt) : m, sh = (2 - x) * x, cy = Math.cos(p.yaw * DEG), sy = Math.sin(p.yaw * DEG), wx = fx * cy + fy * sy, wz = fx * sy - fy * cy;
    if (this.taps > 0) { this.taps--; this.turn(inp.tx, inp.ty, cy, sy); }
    if (!p.ground) thrust(p, wx, wz, MOVE.airV * sh * hs, MOVE.airA * dt);
    else if (p.sliding) {
      // 滑铲时往前推没有用，往旁边推只能慢慢转向，往回推会刹住
      v = Math.hypot(p.vx, p.vz) || 1; const ux = p.vx / v, uz = p.vz / v, a = ux * wx + uz * wz, k = Math.max(0, a), qx = wx - ux * k, qz = wz - uz * k, l = Math.hypot(qx, qz);
      skid(p, dt, !p.crouchOn || a < -.05 ? MOVE.slideDrag : MOVE.slideD); if (l > .01) thrust(p, qx / l, qz / l, MOVE.crouch * l * sh * hs, MOVE.slideA * dt);
    } else tread(p, wx, wz, sh * (low ? MOVE.crouch : p.sprinting ? MOVE.sprint : MOVE.walk) * hs * lerp(1, g.w.ms ?? g.cls.ms, g.z), dt, hs, low);
    // 位置。空中下蹲是把脚收上来，站直是把脚伸下去
    p.x += p.vx * dt; p.z += p.vz * dt; this.collide(p, MOVE.hull, p.y); if (!p.ground) p.y += (p.crouch - c0) * (MOVE.h - MOVE.hC);
    const fl = this.floorAt(p.x, p.z, p.y); if (p.ground && p.y > fl + .01) { p.ground = p.jumped = p.tired = false; p.airT = p.vy = 0; }
    if (p.ground) p.y = fl; else { p.y += (p.vy - .5 * MOVE.g * dt) * dt; p.vy -= MOVE.g * dt; if (p.y <= fl) { if (p.vy > 0) p.y = fl; else this.touch(fl); } }
    p.land = Math.max(0, p.land - dt * 5); p.eye = lerp(MOVE.eye, MOVE.eyeC, smooth(0, 1, p.crouch));
    // 转向结束：告诉玩家这次 TS 转了多少、速度还剩多少
    if (p.ts && (p.ground || p.jumpT > MOVE.tapT1)) { const t = p.ts; p.ts = null; if (t.n > 1 && Math.abs(t.a) >= 45) this.ev.push({ k: 'ts', a: Math.abs(t.a), v0: t.v, v1: Math.hypot(p.vx, p.vz) }); }
    if (p.ground && !p.sliding && v > 40) { const b = Math.floor(p.bob); p.bob += dt / (low ? .45 : p.sprinting ? .275 : .4); if (Math.floor(p.bob) !== b) this.ev.push({ k: 'step', v: p.sprinting ? 1 : low ? .25 : .55 }); }
  }
  // 开始滑铲：离上一次滑铲超过 2 秒才有加速，加到 400 为止；本来就更快的不会变慢
  slide() {
    const p = this.pl, hs = this.hs, v = Math.hypot(p.vx, p.vz); p.sliding = true; p.slideT = 0; p.boost = -1;
    if (p.slideCd <= 0) { const to = Math.max(v, Math.min(v + MOVE.slideBoost, MOVE.slideCap) * hs), k = to / v; p.boost = to - v; p.vx *= k; p.vz *= k; } p.slideCd = MOVE.slideCd; this.ev.push({ k: 'slide' });
  }
  jump(v) {
    const p = this.pl, hs = this.hs, run = MOVE.sprint * hs, top = MOVE.slideV * hs; let h = MOVE.jumpH, s = v;
    // 滑铲跳：跳早了会把滑铲加的速度收回去；时机对的话，出去的速度正好是 350
    if (p.sliding) { h = MOVE.slideH; if (p.boost >= 0) { if (p.slideT < MOVE.slideT && v >= top) s = v - p.boost; else if (v > top * .85 && v < top) s = top; } }
    // 刚落地 0.1 秒内又跳，超过冲刺速度的部分最多扣 100；连着跳会没力气，刚落地只有三成高度，0.75 秒后恢复
    if (p.ground && p.landT < MOVE.hopT && s > run) s = Math.max(run, s - MOVE.hopCut * hs); if (p.tired) h *= lerp(MOVE.tired, 1, clamp((p.landT - MOVE.tired0) / (MOVE.tired1 - MOVE.tired0), 0, 1));
    if (s !== v) { p.vx *= s / v; p.vz *= s / v; } p.vy = Math.sqrt(2 * MOVE.g * h); p.ground = p.sliding = false; p.jumped = p.tired = true; p.jumpT = p.airT = this.jumpTry = 0; p.ts = { n: 0, a: 0, v: s }; if (this.S.crouchToggle) p.crouchOn = false; this.ev.push({ k: 'jump' });
  }
  // 落地：按着下蹲、又落得够快，就直接滑铲
  touch(fl) {
    const p = this.pl, f = -p.vy; p.y = fl; p.vy = 0; p.ground = true; p.landT = 0; p.land = clamp((f * f / (2 * MOVE.g) - 10) / 60, 0, 1); if (f > 120) this.ev.push({ k: 'land' });
    if (p.crouchOn && f >= MOVE.slideFall && Math.hypot(p.vx, p.vz) >= MOVE.slideAir) this.slide();
  }
  // 键盘转向：跳起来以后 0.4 秒内新按下一个方向键，水平速度就往按键的方向转，快慢基本不变，前 0.2 秒力度最大。
  // 连着按“前”（一般用滚轮）同时转视角，就是 TS。(kx, ky) 是这时按着的所有方向键加起来；手柄没有这个机制
  turn(kx, ky, cy, sy) {
    const p = this.pl, v = Math.hypot(p.vx, p.vz), l = Math.hypot(kx, ky), a = MOVE.tapA * clamp((MOVE.tapT1 - p.jumpT) / (MOVE.tapT1 - MOVE.tapT0), 0, 1); if (p.ground || !l || a <= 0 || v < 1 || v > MOVE.tapTop) return;
    const nx = lerp(p.vx / v, (kx * cy + ky * sy) / l, a), nz = lerp(p.vz / v, (kx * sy - ky * cy) / l, a), n = Math.hypot(nx, nz); if (n < 1e-6) return;
    const ax = nx / n * v - p.vx, az = nz / n * v - p.vz, k = Math.min(1, MOVE.tapMax * this.hs / Math.max(1e-6, Math.hypot(ax, az))), a0 = Math.atan2(p.vx, -p.vz); p.vx += ax * k; p.vz += az * k;
    if (p.ts) { p.ts.a += wrap180((Math.atan2(p.vx, -p.vz) - a0) / DEG); if (ky > 0) p.ts.n++; }
  }
  // 被打中：在地上跑得比 189 快就掉到 189，3 秒内只掉一次
  slow() { const p = this.pl, v = Math.hypot(p.vx, p.vz), s = MOVE.slowV * this.hs; if (p.slowCd > 0) return; p.slowCd = MOVE.slowCd; if (p.ground && v > s) { p.vx *= s / v; p.vz *= s / v; } }
  // 脚下最高的可站立面；y 是当前高度，只有不高于一级台阶的面才能站上去
  floorAt(x, z, y) { let f = 0; for (const b of this.cover) if (x > b[0] - 6 && x < b[3] + 6 && z > b[2] - 6 && z < b[5] + 6 && b[4] <= y + MOVE.step && b[4] > f) f = b[4]; return f; }
  collide(o, r, feet) {
    let hit = false;
    for (const b of this.boxes) {
      if (feet >= b[4] - MOVE.step || feet + 50 < b[1]) continue;
      const a = o.x - b[0] + r, c = b[3] + r - o.x, d = o.z - b[2] + r, e = b[5] + r - o.z; if (a <= 0 || c <= 0 || d <= 0 || e <= 0) continue;
      const m = Math.min(a, c, d, e); hit = true;
      if (m === a) { o.x -= a; o.vx = Math.min(0, o.vx); } else if (m === c) { o.x += c; o.vx = Math.max(0, o.vx); } else if (m === d) { o.z -= d; o.vz = Math.min(0, o.vz); } else { o.z += e; o.vz = Math.max(0, o.vz); }
    }
    return hit;
  }
}
