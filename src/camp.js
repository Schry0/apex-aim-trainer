// ───────────────────────── 天榜猎杀：靠掩体打 ─────────────────────────
// 平时缩在墙角后面，只把半个身子探出来打几枪就回去，打过一次多半换一边。挨了两发、子弹打空就躲，血少了躲得更久。你换弹、残血、贴上来，或者半天不露头，它会冲出来
// 位置都按“从你的眼睛看过去”来算：每个箱子有左右两个角能探头。你一动，它躲的地方也跟着挪，所以会绕着箱子和你周旋。走路的路线在 nav.js
const CAMP = { tall: 62, low: 44, in: 26, out: 8, gap: 43 };          // 箱子高过 62，站着就全挡住；44 到 62 之间要蹲下才挡得住，站起来只露出头和肩膀（游戏单位）。in 是躲在视线里面多深，out 是探出来多少，gap 是场地比箱子往外多出多少
// 天榜的场地：近处四个，远处五个，中间一排一排左右错开。d 是最远隔多少米；每个是 [左右, 前后, 宽, 厚, 高]，米
const campBoxes = d => {
  const L = [[-4.4, d - .5, 1.5, 1.5, 2.2], [4.4, d + .6, 1.5, 1.5, 2.2], [0, d + 2.6, 3.2, 1, 1.35], [-9.4, d + 1.6, 2.8, 1, 1.35], [9.8, d - 1.2, 2.8, 1, 2.2], [-3.4, 1.9, 1.6, 1.2, 2.2], [3.4, 2.1, 2.8, 1, 1.35], [-9, -.4, 2.8, 1, 1.35], [9, .2, 1.6, 1.4, 2.2]], n = Math.max(1, Math.round((d - 8) / 5.5));
  for (let i = 0; i < n; i++) { const z = 2 + (d - 3) * (i + 1) / (n + 1); L.push(...(n < 2 ? [[0, z, 2.2, 1.1, 1]] : i % 2 ? [[-3.4, z, 2.8, 1, 1.35], [4.2, z + .4, 1.5, 1.5, 2.2], [-9.8, z - .3, 1.5, 1.4, 2.2]] : [[0, z, 2.2, 1.1, 1], [-7.2, z + .5, 1.5, 1.5, 2.2], [7.4, z - .4, 2.8, 1, 1.35]])); } return L.map(b => b.map(v => Math.round(v * 100) / 100));
};
// 天榜在哪一片活动：箱子那一片再往外一点。[x0, z0, x1, z1]，游戏单位
const campZone = L => [Math.min(...L.map(b => b[0])) - CAMP.gap, Math.min(...L.map(b => b[2])) - CAMP.gap, Math.max(...L.map(b => b[3])) + CAMP.gap, Math.max(...L.map(b => b[5])) + CAMP.gap];
// 从 p 看箱子 b，左边（s 是 -1）或者右边那个挡住视线的角。u 是视线方向，n 是往外的方向；at(a, o) 是过了这个角再走 a，往外偏 o 的地方，o 是负的就在箱子的影子里
function nook(p, b, s) {
  const X = (b[0] + b[3]) / 2 - p.x, Z = (b[2] + b[5]) / 2 - p.z, l = Math.hypot(X, Z) || 1, U = X / l, W = Z / l; let m = -1e9, cx = 0, cz = 0; for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { const dx = x - p.x, dz = z - p.z, q = s * (dz * U - dx * W) / Math.max(20, dx * U + dz * W); if (q > m) { m = q; cx = x; cz = z; } }
  const dx = cx - p.x, dz = cz - p.z, L = Math.hypot(dx, dz) || 1, u = dx / L, w = dz / L; return { L, u, w, x: cx, z: cz, at: (a, o) => [cx + u * a - w * s * o, cz + w * a + u * s * o] };
}
// 角后面第一个站得下人的地方：过了角多远。was 是现在用的，还行就不换，免得来回跳
function tuckIn(G, q, was) { const ok = a => G.nav.floor(...q.at(a, -CAMP.in)) >= 0; if (was && ok(was)) return was; for (const a of [18, 32, 48, 66, 88, 112, 140]) if (ok(a)) return a; return 0; }
// 被逼到跟前时往哪跑：随便看十几个地方，挑离你远、过去又不用从你身上踩过去的
function escape(G, t) {
  const N = G.nav, p = G.pl, want = Math.max(t.D * .75, 250); let best = null, m = 1e9; for (let i = 0; i < 18; i++) { const k = Math.floor(G.rng() * N.ok.length); if (!N.ok[k] || Math.abs(N.H[k] - t.y) > 60) continue; const [x, z] = N.xz(k), ex = x - t.x, ez = z - t.z, e = Math.hypot(ex, ez), dp = Math.hypot(x - p.x, z - p.z); if (e < 150 || dp < 170) continue; const u = clamp(((p.x - t.x) * ex + (p.z - t.z) * ez) / (e * e), 0, 1), by = Math.hypot(t.x + ex * u - p.x, t.z + ez * u - p.z); const c = e * .7 - Math.min(dp, want) * 1.4 + (by < 70 ? 400 : 0) + G.R(0, 90); if (c < m) { m = c; best = [x, z, N.H[k]]; } } return best;
}
// 每一小步：返回想往哪走、多快；返回空就是这会儿在外面对打，走位用猎杀者那一套。ph 是在做什么：
//   pick 挑一个墙角，go 跑过去，hide 躲着，peek 探出来打，swing 冲出来，dash 被逼近了，滑铲接跳拉开
function camp(G, t, dt, K, d) {
  if (!G.nav) return null; const p = G.pl, g = t.g, R = (a, b) => G.R(a, b), odds = v => G.rng() < v, hp = t.hp + t.sh, E = p.y + p.eye, N = G.nav;
  let k = t.camp; if (!k || k.id !== t.born) k = t.camp = { id: t.born, ph: 'pick', T: 0, side: odds(.5) ? 1 : -1, hp, n: 0, quiet: 0, seen: 0, b: null, last: null, a: 0 };
  k.T -= dt; k.see = spots(G, t, dt); k.quiet = k.see ? 0 : k.quiet + dt;
  const low = hp < (t.hpMax + t.shMax) * .45, dry = g.fire && t.ammo <= 0, weak = p.hp + p.sh < 75 || G.gun.reloading, lost = k.hp - hp, swing = T => { k.ph = 'swing'; k.T = T; k.hp = hp; t.wantC = 0; t.dirT = 0; return null; }, leave = (push, bad = false) => { k.last = k.b; k.lost = bad; k.push = push; k.ph = 'pick'; }, tuck = () => { k.ph = 'hide'; k.seen = 0; k.T = dry ? .15 : low ? R(.8, 1.5) : R(.25, .7); if (g.fire && !dry && t.ammo < 11) { t.ammo = 0; t.gunT = 0; } };          // 躲回去的时候子弹不多了，顺手换弹
  const line = (x, y, z) => !G.cover.some(b => segBox(p.x, E, p.z, x - p.x, y - E, z - p.z, b) <= 1);          // 从你的眼睛到那里，中间有没有东西挡着
  if (k.ph !== 'dash' && k.see && t.ground && t.slide <= 0 && d < Math.max(170, t.D * .5) && G.now - (k.dashed ?? -9) > .9 && odds(dt * 5)) { const P = escape(G, t); if (P) { k.ph = 'dash'; k.to = P; k.T = 2.4; k.hop = 0; } }
  if (k.ph === 'dash') {
    const [x, z, y] = k.to, e = Math.hypot(x - t.x, z - t.z), w = e > 45 && k.T > 0 ? steer(G, t, x, z, y, dt) : null, V = Math.hypot(t.vx, t.vz); if (t.slide > 0 && (t.slide -= dt) <= 0 && t.ground) { t.vy = MOVE.jumpV; t.ground = false; }
    if (!w && t.ground) { k.dashed = G.now; t.slide = 0; leave(false); } else { t.way = 'camp'; const q = w || [x, z], l = Math.hypot(q[0] - t.x, q[1] - t.z) || 1, v = MOVE.sprint * .98; if (t.ground && t.slide <= 0 && V > 215 && G.now > k.hop && l > 110) { const u = Math.min(V + MOVE.slideBoost, MOVE.slideCap) / V; t.vx *= u; t.vz *= u; t.slide = R(.14, .26); k.hop = G.now + R(.8, 1.2); } t.wantC = t.slide > 0 ? 1 : 0; return [(q[0] - t.x) / l * v, (q[1] - t.z) / l * v]; }
  }
  if (k.ph === 'swing') { if (d < 170 && !dry && k.see || k.T > 0 && !dry && lost < 60) return null; leave(false); }
  if (!dry && k.see && d < (k.ph === 'pick' || k.ph === 'go' ? 340 : 160)) return swing(R(.8, 1.5));          // 你都到跟前了，跑去找掩体只会挨打，就在外面和你打
  if (k.ph === 'pick') {
    if (G.map && !k.see && d > t.D * 1.7 + 200) return swing(R(1.2, 2));          // 大地图上离得太远又看不见，先按路线找过去
    let best = null, m = 1e9;
    for (const b of G.cover) {
      if (b[4] < CAMP.low || Math.hypot(clamp(t.x, b[0], b[3]) - t.x, clamp(t.z, b[2], b[5]) - t.z) > 760) continue;
      for (const s of [-1, 1]) {
        const q = nook(p, b, s); const a = tuckIn(G, q, 0); if (!a || q.L + a < 190) continue; const [x, z] = q.at(a, -CAMP.in), walk = Math.hypot(x - t.x, z - t.z), far = q.L + a; let c = walk * (N.clear(t.x, t.z, x, z) ? 1 : 1.35) + Math.abs(far - t.D * (k.push ? .7 : 1)) * .9 + (b === k.last ? k.lost ? 900 : 280 : 0) + R(0, 130); if (c >= m) continue;
        const y = Math.max(0, N.floor(x, z)), tall = b[4] - y >= CAMP.tall; if (b[4] - y < CAMP.low) continue; if (!tall) c += 40; const [X, Z] = q.at(a, CAMP.out + 4), Y = N.floor(X, Z); if (c >= m || line(x, y + 40, z) || (Y >= 0 ? !line(X, Y + 60, Z) : tall)) continue; m = c; best = { b, s, a, y, open: Y >= 0 };
      }
    }
    if (!best) return swing(R(.7, 1.2)); if (best.b !== k.b) k.n = 0; Object.assign(k, { b: best.b, side: best.s, a: best.a, y: best.y, open: best.open, ph: 'go', T: 1.6 + m / 130, slid: false });
  }
  const q = nook(p, k.b, k.side), a = k.a = tuckIn(G, q, k.a), tall = k.b[4] - k.y >= CAMP.tall * t.b.h * t.size, V = Math.hypot(t.vx, t.vz); if (!a) { leave(false, true); return [0, 0]; } const [hx, hz] = q.at(a, -CAMP.in), away = Math.hypot(hx - t.x, hz - t.z); let to = [hx, hz], duck = false, v = MOVE.walk * K.speed;
  if (k.ph !== 'go' && away > 95) { k.ph = 'go'; k.T = 4; k.slid = true; }          // 你绕过去了，躲的地方跟着换到了另一个角
  if (k.ph === 'go') {
    if (away > 60) v = MOVE.sprint * .97; if (away < 13) tuck(); else if (k.T <= 0) { leave(false, true); return swing(R(.6, 1)); } else { const w = steer(G, t, hx, hz, k.y, dt); if (!w) { leave(false, true); return swing(R(.6, 1)); } to = w;
      // 快到的时候滑一段进去
      if (!k.slid && t.ground && away < 200 && away > 110 && V > 200 && w[0] === hx && w[1] === hz && odds(dt * 7)) { k.slid = true; const u = Math.min(V + MOVE.slideBoost, MOVE.slideCap) / V; t.vx *= u; t.vz *= u; t.slide = .4; } }
  }
  if (k.ph === 'hide') {
    duck = !tall; k.seen = k.see ? k.seen + dt : 0;
    if (k.seen > .45 && !dry || k.T <= 0 && !dry) {
      if (odds(weak && !low ? .55 : low ? .04 : .12)) return swing(R(.8, 1.5)); if (k.quiet > 4 || k.n > 1 && odds(.3)) { leave(k.quiet > 4); k.quiet = 0; return [0, 0]; }
      // 从哪边探头：探出去真的看得见你才行。另一边也站得下人、离得不远的话，多半换一边；两边都被别的东西挡着，就换个地方躲
      const sees = (o, a) => { const [x, z] = o.at(a, CAMP.out + 5), y = N.floor(x, z); return y >= 0 && line(x, y + 58, z); }; let side = k.side, open = sees(q, a); const o = nook(p, k.b, -side), a2 = tuckIn(G, o, 0), [ox, oz] = o.at(a2, -CAMP.in), other = a2 && Math.hypot(ox - t.x, oz - t.z) < 230 && !line(ox, k.y + 40, oz) && sees(o, a2); if (other && (!open || odds(.88))) { side = -side; k.a = a2; open = true; }
      const head = !tall && line(hx, k.y + 62, hz); if (!open && !head) { leave(false, true); return [0, 0]; }
      Object.assign(k, { ph: 'peek', out: false, n: k.n + 1, hp, side, over: head && (!open || odds(.5)), T: low ? R(.25, .45) : R(.45, 1), wait: 0, jig: R(.15, .35), off: 0, at: 0, low: odds(.3), run: null }); return [0, 0];
    }
  }
  if (k.ph === 'peek') {
    if (k.over) { to = q.at(a, -CAMP.in + k.at); duck = false; } else { const o = CAMP.out + k.off, far = Math.hypot(hx - t.x, hz - t.z) > 70; to = far ? steer(G, t, ...q.at(a, o), k.y, dt) || [hx, hz] : q.at(a, o); duck = k.out ? k.low : !tall; v *= 1.08; }
    // 露出来以后才开始算时间；在边上小步进进出出，有时蹲一下
    if (k.see) k.out = true; if (!k.out) { k.T += dt; if ((k.wait += dt) > 1.6) { tuck(); k.n++; } } else if ((k.jig -= dt) <= 0) { k.jig = R(.12, .3); k.off = k.off > 6 ? 0 : R(9, 24); if (k.over) k.at = clamp(k.at + R(-14, 14), -22, 10); if (odds(.25)) k.low = !k.low; }
    if (lost >= (low ? 12 : 26)) k.run ??= R(.07, .15); if (k.run != null) k.run -= dt; if (k.out && (k.T <= 0 || dry || k.run <= 0 && k.run != null)) tuck();
  }
  const ex = to[0] - t.x, ez = to[1] - t.z, e = Math.hypot(ex, ez), u = k.ph === 'go' && (to[0] !== hx || to[1] !== hz) ? v : Math.min(v * (duck ? .5 : 1), e * 18); t.way = 'camp'; t.wantC = duck || t.slide > 0 ? 1 : 0; if (t.slide > 0) t.slide -= dt; return e < 1.5 ? [0, 0] : [ex / e * u, ez / e * u];
}
