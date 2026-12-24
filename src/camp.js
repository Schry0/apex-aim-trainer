// ───────────────────────── 天榜猎杀：靠掩体打 ─────────────────────────
// 平时缩在箱子后面，只把半个身子探出来打几枪就回去，打过一次多半换一边。挨了两发、子弹打空就躲，血少了躲得更久。你换弹、残血、贴上来，或者半天不露头，它会冲出来
// 位置都按“从你的眼睛看过去”来算：站在箱子后面，往旁边挪多少才露出半个身子。你一动，它躲的地方也跟着转，所以会绕着箱子和你周旋
const CAMP = { tall: 62, low: 44 };          // 箱子高过 62，站着就全挡住；44 到 62 之间要蹲下才挡得住，站起来只露出头和肩膀（游戏单位）
// 天榜的场地：两边都有高的和齐胸的箱子，中间一个矮的。d 是和对手隔多少米；每个是 [左右, 前后, 宽, 厚, 高]，米
const campBoxes = d => [[-4.4, d - .5, 1.5, 1.5, 2.2], [4.4, d + .6, 1.5, 1.5, 2.2], [0, d + 2.6, 3.2, 1, 1.35], [-9.4, d + 1.6, 2.8, 1, 1.35], [9.8, d - 1.2, 2.8, 1, 2.2], [0, d * .5, 2.2, 1.1, 1], [-3.4, 1.9, 1.6, 1.2, 2.2], [3.4, 2.1, 2.8, 1, 1.35], [-9, -.4, 2.8, 1, 1.35], [9, .2, 1.6, 1.4, 2.2]];
// 从 p 看箱子 b：躲在它后面多远（far），往左、往右各挪多少正好看得见 p（edge）。at(s) 是躲着的那条线上，从正中往右挪 s 的位置
function behind(p, b, r = 18) {
  const cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, l = Math.hypot(cx - p.x, cz - p.z) || 1, u = (cx - p.x) / l, w = (cz - p.z) / l, far = l + ((b[3] - b[0]) / 2 + r) * Math.abs(u) + ((b[5] - b[2]) / 2 + r) * Math.abs(w);          // 整条线都碰不到箱子，左右挪的时候不会被角卡住
  const edge = s => { let m = -1e9; for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { const X = x - p.x, Z = z - p.z; m = Math.max(m, s * (Z * u - X * w) / Math.max(20, X * u + Z * w) * far); } return m; };
  return { far, edge: [edge(-1), edge(1)], at: s => [p.x + u * far - w * s, p.z + w * far + u * s] };
}
// 从 (ax, az) 直走到 (bx, bz)，会不会碰到箱子
const blocked = (ax, az, bx, bz, b, r) => { let lo = 0, hi = 1; for (const [a, d, m, n] of [[ax, bx - ax, b[0] - r, b[3] + r], [az, bz - az, b[2] - r, b[5] + r]]) { if (Math.abs(d) < 1e-6) { if (a <= m || a >= n) return false; continue; } const p = (m - a) / d, q = (n - a) / d; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } return lo < hi; };
// 直走会撞上箱子的话，先绕到它的一个角。从那个角还到不了的，把再拐一次的路也算上，不然会在角上来回犹豫
function around(L, t, x, z) {
  for (const b of L) {
    if (!blocked(t.x, t.z, x, z, b, 16)) continue; const C = [[b[0] - 23, b[2] - 23], [b[3] + 23, b[2] - 23], [b[3] + 23, b[5] + 23], [b[0] - 23, b[5] + 23]], far = (p, q) => (blocked(...p, ...q, b, 16) ? 1e9 : Math.hypot(p[0] - q[0], p[1] - q[1])), A = [t.x, t.z], Z = [x, z]; let m = 1e8, o = null;
    for (const c of C) { const e = far(A, c); if (e < 2 || e > 1e8) continue; const v = e + Math.min(far(c, Z), ...C.map(q => (q === c ? 1e9 : far(c, q) + far(q, Z)))); if (v < m) { m = v; o = c; } } if (o) return [...o, true];
  }
  return [x, z, false];
}
// 每一小步：返回想往哪走、多快；返回空就是这会儿在外面对打，走位用猎杀者那一套。ph 是在做什么：
//   pick 挑一个箱子，go 跑过去，hide 躲着，peek 探出来打，swing 冲出来
function camp(G, t, dt, K, d) {
  const p = G.pl, g = t.g, R = (a, b) => G.R(a, b), odds = v => G.rng() < v, L = G.cover.filter(b => b[4] >= CAMP.low), hp = t.hp + t.sh; if (!L.length) return null;
  let k = t.camp; if (!k || k.id !== t.born) k = t.camp = { id: t.born, ph: 'pick', T: 0, side: odds(.5) ? 1 : -1, hp, n: 0, quiet: 0, see: false, look: 0, b: null, last: null };
  // 看不看得见你：从头到头连一条线
  k.T -= dt; k.look -= dt; if (k.look <= 0) { k.look = .06; const y = t.y + (64 - 18 * t.crouch) * t.size * t.b.h; k.see = !G.cover.some(b => segBox(t.x, y, t.z, p.x - t.x, p.y + p.eye - y, p.z - t.z, b) <= 1); } k.quiet = k.see ? 0 : k.quiet + dt;
  const low = hp < (t.hpMax + t.shMax) * .45, dry = g.fire && t.ammo <= 0, weak = p.hp + p.sh < 75 || G.gun.reloading, lost = k.hp - hp, swing = T => { k.ph = 'swing'; k.T = T; k.hp = hp; t.wantC = 0; t.dirT = 0; return null; }, leave = push => { k.last = k.b; k.push = push; k.ph = 'pick'; }, tuck = () => { k.ph = 'hide'; k.seen = 0; k.T = dry ? .15 : low ? R(.8, 1.5) : R(.25, .7); if (g.fire && !dry && t.ammo < 11) { t.ammo = 0; t.gunT = 0; } };          // 躲回去的时候子弹不多了，顺手换弹
  if (k.ph === 'swing') { if (d < 170 && !dry || k.T > 0 && !dry && lost < 60) return null; leave(false); }
  if (d < 150 && !dry) return swing(R(.8, 1.5));
  if (k.ph === 'pick') {
    let best = null, m = 1e9; for (const b of L) { const q = behind(p, b), [x, z] = q.at(0), off = Math.abs(wrap180(Math.atan2(x - p.x, -(z - p.z)) / DEG - G.home.yaw)); if (q.far < 190 || q.far > t.D * 1.8 + 120 || off > 62) continue; const c = Math.hypot(x - t.x, z - t.z) + Math.abs(q.far - t.D * (k.push ? .7 : 1)) * .9 + (b === k.last ? 280 : 0) + (b[4] < CAMP.tall ? 40 : 0) + R(0, 130); if (c < m) { m = c; best = b; } }
    if (!best) return swing(R(.8, 1.4)); if (best !== k.b) k.n = 0; k.b = best; k.ph = 'go'; k.T = 4; k.slid = false;
  }
  const q = behind(p, k.b), tall = k.b[4] >= CAMP.tall * t.b.h * t.size, V = Math.hypot(t.vx, t.vz); let s = 0, duck = false, v = MOVE.walk * K.speed;
  if (k.ph === 'go') {
    const [x, z] = q.at(0), e = Math.hypot(x - t.x, z - t.z); if (e > 60) v = MOVE.sprint * .97; if (e < 15) tuck(); else if (k.T <= 0) return swing(R(.8, 1.4));
    // 快到的时候滑一段进去
    else if (!k.slid && t.ground && e < 200 && e > 110 && V > 200 && odds(dt * 7)) { k.slid = true; const u = Math.min(V + MOVE.slideBoost, MOVE.slideCap) / V; t.vx *= u; t.vz *= u; t.slide = .4; }
  }
  if (k.ph === 'hide') {
    duck = !tall; k.seen = k.see ? k.seen + dt : 0;
    if (k.seen > .45 && !dry || k.T <= 0 && !dry) {
      if (odds(weak && !low ? .55 : low ? .04 : .12)) return swing(R(.8, 1.5)); if (k.quiet > 4 || k.n > 1 && odds(.3)) { leave(k.quiet > 4); k.quiet = 0; return [0, 0]; }
      Object.assign(k, { ph: 'peek', out: false, n: k.n + 1, hp, side: odds(.8) ? -k.side : k.side, over: !tall && odds(.55), T: low ? R(.25, .45) : R(.45, 1), wait: 0, jig: R(.15, .35), off: 0, at: R(-1, 1), low: odds(.3), run: null });
    }
  }
  if (k.ph === 'peek') {
    const e = q.edge[k.side > 0 ? 1 : 0]; if (k.over) { const w = Math.max(0, Math.min(...q.edge) - 20); s = w * k.at; duck = false; } else { s = k.side * (e + 7 + k.off); duck = k.out ? k.low : !tall; v *= 1.08; }
    // 露出来以后才开始算时间；在边上小步进进出出，有时蹲一下
    if (k.see) k.out = true; if (!k.out) { k.T += dt; if ((k.wait += dt) > 1.3) tuck(); } else if ((k.jig -= dt) <= 0) { k.jig = R(.12, .3); k.off = k.off > 6 ? 0 : R(9, 24); if (k.over) k.at = clamp(k.at + R(-.6, .6), -1, 1); if (odds(.25)) k.low = !k.low; }
    if (lost >= (low ? 12 : 26)) k.run ??= R(.07, .15); if (k.run != null) k.run -= dt; if (k.out && (k.T <= 0 || dry || k.run <= 0 && k.run != null)) tuck();
  }
  const [x, z, via] = k.ph === 'go' ? around(L, t, ...q.at(0)) : q.at(s), ex = x - t.x, ez = z - t.z, e = Math.hypot(ex, ez), u = via ? v : Math.min(v * (duck ? .5 : 1), e * 18); t.way = 'camp'; t.wantC = duck || t.slide > 0 ? 1 : 0; if (t.slide > 0) t.slide -= dt; return e < 1.5 ? [0, 0] : [ex / e * u, ez / e * u];
}
