// ───────────────────────── 天榜猎杀：靠掩体打，也主动压上来，身法和猎杀者一样多 ─────────────────────────
// 守：靠着箱子。先晃身露一下，看清你在哪；然后要么只露个头左右晃着打（小头位），要么从你的左边或右边大拉出来，滑铲、跳、连着变向，一边动一边打
// 攻：守一两秒就往前压，一步换一个更近的掩体，还专挑能从侧面看到你的，每到一个先探一下；压到跟前就冲出来贴着打。你换弹、残血，它马上冲
// 吃了亏也不往回缩：就近借一个箱子搓身法，从后面跑起来，左边甩出来打几枪，绕过去又从右边滑铲跳出来，只会离你更近，不会更远。换弹的时候也在箱子之间穿，不蹲着等
// 位置都按“从你的眼睛看过去”来算：每个箱子有左右两个角能探头。你一动，它躲的地方也跟着挪，所以会绕着箱子和你周旋。走路的路线在 nav.js
const CAMP = { tall: 62, low: 44, in: 26, out: 8, gap: 43 };          // 箱子高过 62，站着就全挡住；44 到 62 之间要蹲下才挡得住，站起来只露出头和肩膀（游戏单位）。in 是躲在视线里面多深，out 是探出来多少，gap 是场地比箱子往外多出多少
// 进攻：want 是每一步想压到原来距离的几成，close 是最近压到多近的掩体，near 是冲出来以后贴着多近打，T 冲出来打多久，hold 是两次进攻之间守多久（秒），hurt 是挨了多少算吃了亏，hot 是吃亏以后搓多久身法（秒），ways 是这时候做哪些动作、各占多少份
const PUSH = { want: [1, .72, .5, .34], close: 215, near: 160, T: [2.4, 3.8], hold: [1, 2.4], hurt: 80, hot: 5, ways: { leap: 7, hop: 5, slide: 3, fake: 2.4, jig: 2, cut: 1.2, side: 1 } };
// 身法：jig 晃身露出去多远、一次晃几下；head 小头位打多久；wide 大拉出来在外面打多久；reach 大拉的那一边至少要有多宽、最多看多宽；run 大拉之前往后退多远助跑。时间是秒，距离是游戏单位
const MOVES = { jig: [4, 13], reps: [1, 3], head: [1, 1.9], wide: [1.4, 2.5], reach: [80, 260], run: 170 };
// 天榜的场地：近处四个，远处五个，中间一排一排左右错开。d 是最远隔多少米；每个是 [左右, 前后, 宽, 厚, 高]，米
const campBoxes = d => {
  const L = [[-4.4, d - .5, 1.5, 1.5, 2.2], [4.4, d + .6, 1.5, 1.5, 2.2], [0, d + 2.6, 3.2, 1, 1.35], [-9.4, d + 1.6, 2.8, 1, 1.35], [9.8, d - 1.2, 2.8, 1, 2.2], [-3.4, 1.9, 1.6, 1.2, 2.2], [3.4, 2.1, 2.8, 1, 1.35], [-9, -.4, 2.8, 1, 1.35], [9, .2, 1.6, 1.4, 2.2]], n = Math.max(1, Math.round((d - 8) / 5.5));
  for (let i = 0; i < n; i++) { const z = 2 + (d - 3) * (i + 1) / (n + 1); L.push(...(n < 2 ? [[0, z, 2.2, 1.1, 1.35], [-6.8, z + .5, 1.5, 1.5, 2.2], [6.9, z - .4, 2.8, 1, 1.35]] : i % 2 ? [[-3.4, z, 2.8, 1, 1.35], [4.2, z + .4, 1.5, 1.5, 2.2], [-9.8, z - .3, 1.5, 1.4, 2.2]] : [[0, z, 2.2, 1.1, 1.35], [-7.2, z + .5, 1.5, 1.5, 2.2], [7.4, z - .4, 2.8, 1, 1.35]])); } return L.map(b => b.map(v => Math.round(v * 100) / 100));
};
// 天榜在哪一片活动：箱子那一片再往外一点。[x0, z0, x1, z1]，游戏单位
const campZone = L => [Math.min(...L.map(b => b[0])) - CAMP.gap, Math.min(...L.map(b => b[2])) - CAMP.gap, Math.max(...L.map(b => b[3])) + CAMP.gap, Math.max(...L.map(b => b[5])) + CAMP.gap];
// 从 p 看箱子 b，左边（s 是 -1）或者右边那个挡住视线的角。u 是视线方向，n 是往外的方向；at(a, o) 是过了这个角再走 a，往外偏 o 的地方，o 是负的就在箱子的影子里
function nook(p, b, s) {
  const X = (b[0] + b[3]) / 2 - p.x, Z = (b[2] + b[5]) / 2 - p.z, l = Math.hypot(X, Z) || 1, U = X / l, W = Z / l; let m = -1e9, cx = 0, cz = 0; for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { const dx = x - p.x, dz = z - p.z, q = s * (dz * U - dx * W) / Math.max(20, dx * U + dz * W); if (q > m) { m = q; cx = x; cz = z; } }
  const dx = cx - p.x, dz = cz - p.z, L = Math.hypot(dx, dz) || 1, u = dx / L, w = dz / L; return { L, u, w, x: cx, z: cz, at: (a, o) => [cx + u * a - w * s * o, cz + w * a + u * s * o] };
}
// 角后面第一个站得下人的地方：过了角多远。was 是现在用的，还行就不换，免得来回跳
function tuckIn(G, q, was, y = null) { const ok = a => G.nav.floor(...q.at(a, -CAMP.in), y) >= 0; if (was && ok(was)) return was; for (const a of [18, 32, 48, 66, 88, 112, 140]) if (ok(a)) return a; return 0; }
// 被逼到跟前时往哪跑：随便看十几个地方，挑离你远、过去又不用从你身上踩过去的
function escape(G, t) {
  const N = G.nav, p = G.pl, want = Math.max(t.D * .75, 250); let best = null, m = 1e9; for (let i = 0; i < 18; i++) { const k = Math.floor(G.rng() * N.ok.length); if (!N.ok[k] || Math.abs(N.H[k] - t.y) > 60) continue; const [x, z] = N.xz(k), ex = x - t.x, ez = z - t.z, e = Math.hypot(ex, ez), dp = Math.hypot(x - p.x, z - p.z); if (e < 150 || dp < 170) continue; const u = clamp(((p.x - t.x) * ex + (p.z - t.z) * ez) / (e * e), 0, 1), by = Math.hypot(t.x + ex * u - p.x, t.z + ez * u - p.z); const c = e * .7 - Math.min(dp, want) * 1.4 + (by < 70 ? 400 : 0) + G.R(0, 90); if (c < m) { m = c; best = [x, z, N.H[k]]; } } return best;
}
// ── 在掩体后面重生 ──
// 能藏住一个站着的人的地方：高箱子的每一面，离墙一步远、站得下人、从出生点走得到。[x, z, 地面高, 哪个箱子]，一张场地只算一次。tall 是箱子至少多高，gap 是离墙多远，先试宽松的；calm 是你重生以后它先老实待多久，rest 是它自己重生以后待多久（秒）
const NEST = { tall: 78, gap: [46, 30], calm: 1.2, rest: .35 };
function nests(G) {
  if (G.nestL) return G.nestL; const L = G.nestL = [], N = G.nav, go = N.reach(G.home.x, G.home.z, G.home.y || 0);
  for (const b of G.cover) {
    if (b[7]) continue;
    for (const [X, s] of [[true, -1], [true, 1], [false, -1], [false, 1]]) {
      const lo = X ? b[2] : b[0], w = (X ? b[5] : b[3]) - lo, n = Math.max(1, Math.round(w / 130)); if (w < 36) continue;
      for (let i = 0; i < n; i++) for (const gap of NEST.gap) {
        const u = lo + w * (i + .5) / n, v = X ? (s < 0 ? b[0] : b[3]) + s * gap : (s < 0 ? b[2] : b[5]) + s * gap, [x, z] = X ? [v, u] : [u, v], y = N.floor(x, z, b[1]);
        if (y < 0 || b[1] > y + 20 || b[4] - y < NEST.tall) continue;
        const k = N.cell(x, z, y); if (k < 0 || !go[k]) continue;
        L.push([x, z, y, b]); break;
      }
    }
  }
  return L;
}
// 眼睛在 a（高 e）的人，一点也看不见站在 b 的人：头、胸口，再往两边各让出半个身子
function unseen(G, a, e, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sx = -dz / l * 15, sz = dx / l * 15; return [[0, 68], [0, 44], [1, 60], [-1, 60]].every(([o, h]) => G.cover.some(c => segBox(a[0], a[2] + e, a[1], dx + sx * o, b[2] + h - a[2] - e, dz + sz * o, c) <= 1)); }
// 天榜在哪重生：你站在 me（眼睛高 e），挑一个你看不见的，离你差不多是设定的距离，别老是同一个。都看得见就返回空
function nestFoe(G, t, me, e) {
  const D = G.R(t.g.near, t.g.far) * M, A = G.area, L = []; for (const n of nests(G)) { if (A && (n[0] < A[0] || n[0] > A[2] || n[1] < A[1] || n[1] > A[3]) || G.targets.some(o => o !== t && o.alive && Math.hypot(o.x - n[0], o.z - n[1]) < 60)) continue; const d = Math.hypot(n[0] - me[0], n[1] - me[1]); if (d > 260) L.push([Math.abs(d - D) * .9 + (d < 330 ? 500 : 0) + (n === t.nest ? 260 : 0) + G.R(0, 190), n]); }
  L.sort((a, b) => a[0] - b[0]); for (const [, n] of L) if (unseen(G, me, e, n) && unseen(G, n, 64, me)) return n; return null;
}
// 你在哪重生：没有地图就回到自己这一头，有地图就在倒下的附近，挑一个高箱子后面，它也刚好有看不见你的地方。准星对着箱子边上，一抬头就知道从哪探出去
function nestMe(G, t) {
  const p = G.pl, at = G.map ? [p.x, p.z] : [G.home.x, G.home.z], L = nests(G).map(n => [Math.hypot(n[0] - at[0], n[1] - at[1]) + (n === G.nestAt ? 200 : 0) + G.R(0, 170), n]).sort((a, b) => a[0] - b[0]);
  for (const [, n] of L.slice(0, 14)) { const foe = nestFoe(G, t, n, MOVE.eye); if (!foe) continue; let m = 1e9, yaw = 0; for (const s of [-1, 1]) { const q = nook({ x: foe[0], z: foe[1] }, n[3], s), [x, z] = q.at(0, 6), e = Math.hypot(x - n[0], z - n[1]); if (e < m) { m = e; yaw = Math.atan2(x - n[0], -(z - n[1])) / DEG; } } G.nestAt = n; return { me: n, foe, yaw }; } return null;
}
// ── 边打边嘲讽 ──
// 它血还多、你只剩一丝血又没有甲的时候，它不急着打死你：在你面前把身法拉满，子弹只擦着你打。晃一阵你还没倒，就原地蹲起几下；再晃一阵，一路滑铲起跳冲到你脸上，用拳头把你打倒
//   me 你最多剩多少血才开始；foe、off 它的血至少要有几成才开始、掉到几成就不玩了；near 离你多远晃；dance 晃多久（秒）：先是蹲起之前，再是冲脸之前；tea 蹲起几下、每下多久；gas 跑多快（1 是走，1.73 是冲刺），quick 起步、变向比平时快几倍，air 空中折返以后最多多快
//   burst 隔多久打一小串、一串多久；by 故意从你身边多远擦过去，real 是有多少串是真打你的
//   hit 一拳多疼，reach 够得着多远，at 出拳以后多久打到，gap 两拳隔多久，T 最多冲多久，ways 晃的时候做哪些动作、各占多少份
const TOY = { me: 35, foe: .6, off: .45, near: 300, dance: [[5, 6.5], [4.2, 5.4]], tea: [4, .15], gas: 1.8, quick: 1.6, air: 335, burst: [[1.1, 1.9], [.2, .3]], by: [30, 58], real: .14, hit: 30, reach: 68, at: .2, gap: .85, T: 7, ways: { leap: 6, hop: 6, jig: 3, fake: 3, loop: .4, slide: 2, cut: 1.2, side: 1 } };
// 返回 undefined 是没在玩，照常打；返回空是在你面前晃，走位用对枪那一套
function toying(G, t, dt, d, k, hurry) {
  const p = G.pl, hp = (t.hp + t.sh) / (t.hpMax + t.shMax), way = () => (G.cover.some(b => b[4] > t.y + 20 && b[1] < t.y + 40 && segBox(t.x, t.y + 22, t.z, p.x - t.x, 0, p.z - t.z, [b[0] - 15, b[1], b[2] - 15, b[3] + 15, b[4], b[5] + 15]) <= 1) ? steer(G, t, p.x, p.z, p.y, dt) || [p.x, p.z] : [p.x, p.z]); let y = t.toy;          // way：中间没东西挡着就直直冲过来，挡着就绕 if (y && y.id !== t.born) y = t.toy = null;
  if (!y) { if (!t.g.fire || p.sh > 0 || p.hp > TOY.me || hp < TOY.foe) return undefined; y = t.toy = { id: t.born, ph: 'dance', T: G.R(...TOY.dance[0]), n: 0, gun: G.R(.6, 1.1), on: 0, s: 0, jab: 0, due: 0 }; t.dirT = 0; speak(G, pickOf(G, 't'), .3); }
  else if (p.sh > 0 || p.hp > TOY.me + 20 || hp < TOY.off) { t.toy = null; t.near = 0; t.wantC = 0; Object.assign(k, { ph: 'pick', todo: '', press: 0, last: null }); k.plan.length = 0; return undefined; }
  t.near = TOY.near; if (y.ph === 'dance') {
    if (k.see) y.T -= dt; else if (d > 90) return hurry(way(), d);          // 你躲起来了，它就找过来接着晃
    if (y.T <= 0 && k.see && t.ground && t.slide <= 0 && d > 120) { y.s = 0; if (y.n++ % 2) { y.ph = 'dive'; y.T = TOY.T; speak(G, pickOf(G, 'f')); } else { y.ph = 'tea'; speak(G, pickOf(G, 'u')); speak(G, pickOf(G, 'c', spoke), 2.1); } } return null;
  }
  t.hush = G.now + .1; if (y.ph === 'tea') {
    y.s += dt; t.way = 'camp'; t.dirT = 0; t.wantC = Math.floor(y.s / TOY.tea[1]) % 2 ? 0 : 1; if (y.s > TOY.tea[0] * 2 * TOY.tea[1]) { y.ph = 'dance'; y.T = G.R(...TOY.dance[1]); t.wantC = 0; } return [0, 0];
  }
  // 冲脸：到了跟前绕着你晃，够得着就出拳。拳头也要够得着才算，躲得开
  y.T -= dt; y.jab -= dt; if (y.due > 0 && (y.due -= dt) <= 0 && d < TOY.reach + 16 && k.see && Math.abs(p.y - t.y) < 60) { const l = d || 1; p.vx += (p.x - t.x) / l * 130; p.vz += (p.z - t.z) / l * 130; G.hurt(TOY.hit, { from: t, mel: true }); if (G.down) return [0, 0]; }
  if (y.jab <= 0 && d < TOY.reach && k.see) { y.jab = TOY.gap; y.due = TOY.at; t.act = new Act('jab'); if (t.ground) { t.vx += (p.x - t.x) / d * 110; t.vz += (p.z - t.z) / d * 110; } G.ev.push({ k: 'jab', x: t.x, z: t.z }); }
  if (y.T <= 0 && y.due <= 0) { y.ph = 'dance'; y.T = G.R(...TOY.dance[1]); y.n = 0; return null; }
  if (d > TOY.reach - 6 || !t.ground || t.slide > 0) return hurry(way(), d);
  if ((k.zig -= dt) <= 0) { k.zig = G.R(.18, .4); k.zag = -k.zag; } const ux = (p.x - t.x) / (d || 1), uz = (p.z - t.z) / (d || 1), f = (d - 46) / 20, v = MOVE.walk * 1.35; t.way = 'camp'; t.dirT = 0; t.wantC = 0; return [(uz * k.zag + ux * f) * v, (-ux * k.zag + uz * f) * v];
}
// 每一小步：返回想往哪走、多快；返回空就是这会儿在外面对打，走位用猎杀者那一套。ph 是在做什么：
//   pick 挑一个墙角，go 跑过去，hide 躲着想下一步，jig 晃身，head 小头位，wide 大拉出来，swing 站到外面打一会儿，rush 进攻的最后一步，冲到跟前贴着打，dash 被逼近了，滑铲接跳拉开
//   plan 是在这个箱子后面打算做的几件事，todo 是下一件（要先换到箱子另一边才做得了）；press 是这一轮进攻压到第几步，0 是在守
function camp(G, t, dt, K, d) {
  if (!G.nav) return null; const p = G.pl, g = t.g, R = (a, b) => G.R(a, b), odds = v => G.rng() < v, hp = t.hp + t.sh, E = p.y + p.eye, N = G.nav;
  let k = t.camp; if (!k || k.id !== t.born) k = t.camp = { id: t.born, ph: 'pick', T: 0, side: odds(.5) ? 1 : -1, hp, n: 0, quiet: 0, seen: 0, b: null, last: null, a: 0, press: 0, next: R(.5, 1.8), plan: [], todo: '', hop: 0, zig: 0, zag: odds(.5) ? 1 : -1, air: 0, back: 0, juke: R(.2, .7) };
  if (k.ph !== 'rush' && k.ph !== 'wide') t.near = 0; k.T -= dt; k.see = spots(G, t, dt); k.quiet = k.see ? 0 : k.quiet + dt;
  const low = hp < (t.hpMax + t.shMax) * .45, dry = g.fire && t.ammo <= 0, weak = p.hp + p.sh < 75 || G.gun.reloading, lost = k.hp - hp, sting = () => { k.hot = G.now + PUSH.hot; }, hot = () => G.now < (k.hot || 0), brg = Math.atan2(t.x - p.x, -(t.z - p.z)) / DEG, V = Math.hypot(t.vx, t.vz);
  if (G.now < (t.rest || 0) && !k.see && t.ground) { t.way = 'camp'; t.wantC = 0; return [0, 0]; }          // 刚重生：先在原地待一会儿
  const swing = T => { k.ph = 'swing'; k.T = T; k.hp = hp; t.wantC = 0; t.dirT = 0; return null; }, leave = (push, bad = false, again = hot() ? 0 : 280) => { k.last = k.b; k.again = bad ? 900 : again; k.push = push; k.ph = 'pick'; k.plan.length = 0; k.todo = ''; }, tuck = () => { k.ph = 'hide'; k.seen = 0; k.T = dry ? .15 : hot() ? .02 : R(.05, .28); if (g.fire && !dry && t.ammo < (k.press || k.next < 1.5 ? 20 : 11)) { t.ammo = 0; t.gunT = 0; } };          // 躲回去的时候子弹不多了，顺手换弹；要往前冲的早一点换
  // 开始压、压到跟前冲出来、这一轮不打了
  const push = () => { Object.assign(k, { press: 1, hp1: hp, d0: d, brg }); if (k.ph === 'hide') { k.plan = tall ? odds(.5) ? ['wide'] : ['jig', 'wide'] : odds(.75) ? ['head', 'wide'] : ['jig', 'wide']; k.n++; } else leave(true); }, near = () => k.press >= (k.d0 > 800 ? 3 : 2) || d < 340, calm = () => { k.press = 0; k.next = R(...PUSH.hold); t.near = 0; }, rush = () => { if (!k.press) Object.assign(k, { press: 1, hp1: hp, d0: d, brg }); k.ph = 'rush'; k.T = R(...PUSH.T); k.far = 0; k.hp = hp; t.near = PUSH.near; t.wantC = 0; t.dirT = 0; return null; };
  if (low) k.hot = Math.max(k.hot || 0, G.now + .5); if (!k.press) k.next -= dt * (weak ? 2.5 : 1); else if (k.hp1 - hp >= PUSH.hurt) { k.hp1 = hp; sting(); }
  const line = (x, y, z) => !G.cover.some(b => segBox(p.x, E, p.z, x - p.x, y - E, z - p.z, b) <= 1);          // 从你的眼睛到那里，中间有没有东西挡着
  const boost = T => { const u = Math.min(V + MOVE.slideBoost, MOVE.slideCap) / Math.max(1, V); t.vx *= u; t.vz *= u; t.slide = T; t.wantC = 1; };
  // 赶路的身法：w 是眼下该朝哪走，left 是还剩多远。看得见你就左右晃着跑，横着跑过你面前的时候会急停往回晃一下；跑起来滑一段，滑完接着跳，在空中再折一次方向。冲刺的时候和玩家一样开不了枪
  const hurry = (w, left, v = MOVE.sprint * .98) => {
    let ex = w[0] - t.x, ez = w[1] - t.z; const e = Math.hypot(ex, ez) || 1; ex /= e; ez /= e; t.way = 'camp'; t.dirT = 0; const bend = q => { const l = Math.hypot(1, q); return [(ex - ez * q) / l, (ez + ex * q) / l]; };
    if (!t.ground) { if (V < 60) { t.vx = ex * 180; t.vz = ez * 180; } if (k.air > 0 && (k.air -= dt) <= 0) { k.zag = -k.zag; const [x, z] = bend((t.toy ? .42 : .75) * k.zag), W = t.toy ? clamp(V, 270, TOY.air) : Math.min(V * .92, 275); t.vx = x * W; t.vz = z * W; } return [t.vx, t.vz]; }
    if (t.slide > 0) { if ((t.slide -= dt) <= 0) { t.wantC = 0; if (k.leap) { t.vy = MOVE.jumpV; t.ground = false; k.air = R(.14, .3); } k.leap = false; } return [t.vx, t.vz]; } t.wantC = 0;
    if (V > 200) t.hush = G.now + .08; if (V > 185 && G.now > k.hop && left > 115 && (!G.area || t.x + t.vx * .7 > G.area[0] && t.x + t.vx * .7 < G.area[2] && t.z + t.vz * .7 > G.area[1] && t.z + t.vz * .7 < G.area[3]) && !(k.back > 0) && (!t.toy || t.vx * ex + t.vz * ez > V * .82)) { boost(R(.15, .3)); k.leap = odds(t.toy || hot() ? .92 : k.see ? .75 : .4); k.hop = G.now + (t.toy ? R(.25, .55) : hot() ? R(.3, .7) : R(.6, 1.3)); return [t.vx, t.vz]; }
    if (k.back > 0) { k.back -= dt; return [-ex * v, -ez * v]; } if (k.see && !t.toy && left > 80 && Math.abs(ex * (p.z - t.z) - ez * (p.x - t.x)) > .55 * d && (k.juke -= dt) <= 0) { k.juke = R(.5, .95); k.back = R(.15, .24); }
    if (k.see) { if ((k.zig -= dt) <= 0) { k.zig = R(.16, .36); if (odds(.85)) k.zag = -k.zag; } const [x, z] = bend((t.toy ? .55 : .7) * k.zag * Math.min(1, left / 130)); return [x * v, z * v]; } return [ex * v, ez * v];
  };
  { const r = toying(G, t, dt, d, k, hurry); if (r !== undefined) return r; }          // 你只剩一丝血，它开始玩你
  // 大拉：从 s 那边拉出去。先在箱子后面助跑，到了边上多半接滑铲跳，出去以后就是猎杀者那一套走位，一直打到时间到、挨够了或者子弹打空
  const big = s => { k.ph = 'wide'; k.wide = s; k.lead = 1; k.T = R(...MOVES.wide); k.hp = hp; k.blind = 0; t.near = 0; }, burst = () => { const next = odds(hot() ? .85 : .68) ? 'leap' : odds(.62) ? 'slide' : null; k.lead = 0; t.near = clamp(d, 200, 760); Object.assign(t, { way: 'wide', dir: k.wide, fwd: R(-.1, .35), gas: 1.75, dirT: next ? .04 : R(.34, .52), next, duckT: 0, wantC: 0, more: 0, jigs: 0, leap: false, slide: 0 }); return null; };
  if (k.ph !== 'dash' && dry && k.see && t.ground && t.slide <= 0 && d < 170 && G.now - (k.dashed ?? -9) > .9 && odds(dt * 5)) { const P = escape(G, t); if (P) { k.ph = 'dash'; k.to = P; k.T = 2.4; k.hop = 0; } }
  if (k.ph === 'dash') { const [x, z, y] = k.to, e = Math.hypot(x - t.x, z - t.z), w = e > 45 && k.T > 0 ? steer(G, t, x, z, y, dt) : null; if (!w && t.ground) { k.dashed = G.now; t.slide = 0; leave(false); } else return hurry(w || [x, z], e); }
  if (k.ph === 'rush') {
    if (dry || lost >= (weak ? 130 : PUSH.hurt) || k.T <= 0 && !(p.hp + p.sh < hp * .8 && k.see && d < 330)) { if (lost >= PUSH.hurt) sting(); calm(); leave(false); }
    else if (k.see && d < 330 && (t.way !== 'camp' || t.ground && t.slide <= 0)) return null; else { const w = steer(G, t, p.x, p.z, p.y, dt); if (!w) return null; if ((k.far += dt) < 6) k.T += dt; if (d > 400) t.hush = G.now + .05; return hurry(w, d); }          // 到跟前就走位对打；还远的，按路线冲过来，子弹留到跟前再打
  }
  // 大拉出来以后：时间到了、子弹打空、挨够了就绕回箱子后面，换一边再出来；你快没血了就接着冲
  if (k.ph === 'wide' && !k.lead) {
    if (!t.ground || t.slide > 0 || !dry && k.T > 0 && lost < 65) { k.blind = k.see || !t.ground ? 0 : k.blind + dt; if (k.blind > .1 && t.slide <= 0) { k.blind = -.25; t.dir = k.wide; t.dirT = Math.max(t.dirT, .22); t.gas = 1.5; } return null; }          // 走着走着又被箱子挡住了，就再往外拉
    t.near = 0; if (lost >= 65) sting(); if (!dry && (weak || k.press && near() && t.ammo > 17 && !hot())) return rush(); if (k.press) k.press++; else if (k.next <= 0 && !dry) { push(); k.again = hot() ? 0 : 150; return [0, 0]; } leave(!!k.press, false, dry ? 500 : hot() ? 0 : 150);
  }
  if (k.ph === 'swing') { if (d < 170 && !dry && k.see || k.T > 0 && !dry && lost < 60) return null; if (lost >= 60) sting(); leave(false); }
  if (!dry && k.see && t.ground && t.slide <= 0 && d < (k.ph === 'pick' || k.ph === 'go' ? 340 : 160)) return k.press || k.next <= 0 ? rush() : swing(R(.8, 1.5));          // 你都到跟前了，跑去找掩体只会挨打，就在外面和你打；歇够了就冲
  if (k.ph === 'pick') {
    const H0 = hot() || dry, want = k.press ? Math.max(PUSH.close, k.d0 * PUSH.want[Math.min(k.press, 3)]) : H0 ? Math.max(PUSH.close, Math.min(d, t.D)) : t.D * (k.push ? .7 : 1);
    if (G.map && !k.press && !k.see && d > t.D * 1.7 + 200) return swing(R(1.2, 2));          // 大地图上离得太远又看不见，先按路线找过去
    let best = null, m = 1e9;
    for (const b of G.cover) {
      if (b[7] || b[4] < CAMP.low || Math.hypot(clamp(t.x, b[0], b[3]) - t.x, clamp(t.z, b[2], b[5]) - t.z) > 760) continue;
      for (const s of [-1, 1]) {
        const q = nook(p, b, s); const a = tuckIn(G, q, 0, t.y); if (!a || q.L + a < 190) continue; const [x, z] = q.at(a, -CAMP.in), walk = Math.hypot(x - t.x, z - t.z), far = q.L + a; if (k.press && far > d + 30) continue; let c = walk * (N.clear(t.x, t.z, x, z, t.y) ? 1.2 : 1.6) + Math.abs(far - want) * .9 + (b === k.last ? k.again : 0) + (H0 ? walk * .8 + Math.max(0, far - d - 25) * 4 : 0) + R(0, 130); if (k.press) { const turn = Math.abs(wrap180(Math.atan2(x - p.x, -(z - p.z)) / DEG - k.brg)); c -= 230 * smooth(10, 45, turn) * (turn > 125 ? .4 : 1); } if (c >= m) continue;          // 进攻的时候只往近处挑，能从侧面看到你的优先
        const y = Math.max(0, N.floor(x, z, t.y)), H = b[4] - y, tall = H >= CAMP.tall; if (H < CAMP.low || b[1] > y + 24) continue; if (!tall) c -= !line(x, y + 66, z) ? -40 : k.last && k.last[4] - y < CAMP.tall ? 60 : 210; const [X, Z] = q.at(a, CAMP.out + 4), Y = N.floor(X, Z, y); if (c >= m || line(x, y + 40, z) || (Y >= 0 ? !line(X, Y + 60, Z) : tall)) continue; m = c; best = { b, s, a, y };          // 站着只露个头的箱子最好用
      }
    }
    if (!best || H0 && !dry && m > 1500) return k.press ? rush() : swing(R(.7, 1.2)); if (best.b !== k.b) k.n = 0; Object.assign(k, { b: best.b, side: best.s, a: best.a, y: best.y, ph: 'go', T: 1.6 + m / 130 });
  }
  const q = nook(p, k.b, k.side), a = k.a = tuckIn(G, q, k.a, k.y), tall = k.b[4] - k.y >= CAMP.tall * t.b.h * t.size; if (!a) { leave(false, true); return [0, 0]; } const [hx, hz] = q.at(a, -CAMP.in), away = Math.hypot(hx - t.x, hz - t.z); let to = [hx, hz], duck = false, free = null, v = MOVE.walk * K.speed;
  if (k.ph !== 'go' && k.ph !== 'head' && k.ph !== 'wide' && !k.todo && away > 95) { k.ph = 'go'; k.T = 4; }          // 你绕过去了，躲的地方跟着换到了另一个角
  if (k.ph === 'go') {
    if (away < 13 && t.ground) tuck(); else if (k.T <= 0) { leave(false, true); return swing(R(.6, 1)); } else { const w = steer(G, t, hx, hz, k.y, dt); if (!w) { leave(false, true); return swing(R(.6, 1)); } if (away > 60 || !t.ground || t.slide > 0) return hurry(w, away); to = w; }
  }
  // 大拉的助跑：在箱子后面跑起来，快到边上的时候甩出去
  if (k.ph === 'wide') { const [cx, cz] = q.at(a, 0), [ex, ez] = q.at(a, 1), at = (t.x - cx) * (ex - cx) + (t.z - cz) * (ez - cz); k.T += dt; t.hush = G.now + .05; if (at > -14 || k.see && at > -30 || (k.lead -= dt) <= 0) return burst(); to = at < -70 && steer(G, t, hx, hz, k.y, dt) || q.at(a, 70); v = MOVE.sprint * .98; }
  if (k.ph === 'hide') {
    duck = !tall; k.seen = k.see ? k.seen + dt : 0; const o = nook(p, k.b, -k.side), a2 = tuckIn(G, o, 0, k.y), [ox, oz] = o.at(a2, -CAMP.in), sees = (o, a) => { const [x, z] = o.at(a, CAMP.out + 5), y = N.floor(x, z, k.y); return y >= 0 && line(x, y + 58, z); };
    // 换弹的时候也不闲着：晃一下身子骗你开枪，换好了接着大拉出来
    if (dry && !k.todo && k.T <= 0) { k.T = R(.4, .8); if (t.gunT < WBYID.r301.re[0] - .7 && odds(.6) && (sees(q, a) || a2 && sees(o, a2) && Math.hypot(ox - t.x, oz - t.z) < 230)) { if (!sees(q, a)) { k.side = -k.side; k.a = a2; } Object.assign(k, { todo: 'jig', over: false, T: .9, from: null }); if (!k.plan.includes('wide') && !(k.press && near())) k.plan = ['wide']; return [0, 0]; } }
    if (!k.todo && (k.seen > .4 || k.T <= 0) && !dry) {
      if (weak && odds(.6)) return rush();
      if (!k.press && k.next <= 0) push();          // 该往前压了，就从这个箱子拉出去开始
      if (!k.plan.length) {
        // 在这个箱子后面的花样做完了：接着压、冲出去，或者换个箱子
        if (!k.press) { if (k.n && (k.quiet > 4 || odds(.55))) { leave(k.quiet > 4); k.quiet = 0; return [0, 0]; } }
        else if (k.n || k.press > 1 && near() && odds(.7)) { if (near()) { if (g.fire && t.ammo < 24) { t.ammo = 0; t.gunT = 0; k.T = .1; return [0, 0]; } return rush(); } k.press++; leave(true); return [0, 0]; }
        const L = hot() ? tall ? [['wide'], ['wide'], ['wide'], ['jig', 'wide']] : [['wide'], ['wide'], ['head', 'wide']] : k.press > 1 && !near() ? tall ? [['wide'], ['jig'], ['head']] : [['head'], ['head'], ['wide']] : k.press ? tall ? [['jig', 'wide'], ['wide'], ['wide'], ['jig', 'head']] : [['head', 'wide'], ['head'], ['jig', 'wide'], ['wide']]
          : tall ? [['jig', 'wide'], ['jig', 'head', 'wide'], ['head', 'wide'], ['head', 'jig', 'wide'], ['jig', 'wide'], ['wide']] : [['head', 'wide'], ['jig', 'head', 'wide'], ['head', 'jig', 'wide'], ['head', 'jig', 'head']]; k.plan = [...L[Math.floor(G.rng() * L.length)]]; k.n++;
      }
      // 从哪边出去：要真的看得见你，外面也站得下人。大拉挑拉得开的一边，多半躲开你准星正对着的那边，还会左右换着来
      const here = sees(q, a), there = a2 && Math.hypot(ox - t.x, oz - t.z) < 230 && !line(ox, k.y + 40, oz) && sees(o, a2), over = !tall && line(hx, k.y + 66, hz) && !line(hx, k.y + 34, hz); let m = k.plan.shift(), side = k.side;
      if (m === 'wide') {
        const room = (o, a, on) => { if (!on) return 0; let n = 0; for (let e = 30; e <= MOVES.reach[1]; e += 30) { const [x, z] = o.at(a, e), y = N.floor(x, z, k.y); if (y < 0 || y > k.y + 30 || (G.area && (x < G.area[0] || x > G.area[2] || z < G.area[1] || z > G.area[3]))) break; n = e; } return n; }, r1 = room(q, a, here), r2 = room(o, a2, there), aim = (o, a) => { const [x, z] = o.at(a, 70); return Math.abs(wrap180(Math.atan2(x - p.x, -(z - p.z)) / DEG - p.yaw)); }, turn = s => (k.wide === s ? .5 : 1), w1 = r1 < MOVES.reach[0] ? 0 : r1 * (.4 + smooth(0, 12, aim(q, a))) * turn(k.side), w2 = r2 < MOVES.reach[0] ? 0 : r2 * (.4 + smooth(0, 12, aim(o, a2))) * turn(-k.side);
        if (w1 + w2 <= 0) m = 'head'; else if (G.rng() * (w1 + w2) < w2) side = -side;
      }
      if (m !== 'wide') { if (!here && !there && !over) { leave(false, true); return [0, 0]; } if (there && (!here || odds(m === 'jig' ? .4 : .6))) side = -side; }
      // 大拉要助跑：从另一边的角后面跑过来。那边太远或者站不了人，就往后退几步
      k.from = null; if (m === 'wide') { if (side !== k.side) k.from = [t.x, t.z]; else if (a2 && Math.hypot(ox - hx, oz - hz) < MOVES.run && !line(ox, k.y + 40, oz)) k.from = [ox, oz]; else { const P = q.at(a, -CAMP.in - 55); if (N.floor(...P, k.y) >= 0 && !line(P[0], k.y + 40, P[1])) k.from = P; } }
      if (side !== k.side) { k.side = side; k.a = a2; } Object.assign(k, { todo: m, over: m === 'head' && over, T: .9 }); return [0, 0];
    }
    // 要做的事定好了，走到那一边就开始
    if (k.todo) {
      const [sx, sz] = k.from || [hx, hz], e = Math.hypot(sx - t.x, sz - t.z); if (e < 24 || k.T <= 0) {
        const m = k.todo; k.todo = ''; Object.assign(k, { hp, run: null, out: false, wait: 0, low: odds(.3) }); if (m === 'wide') big(k.side);
        else if (m === 'jig') Object.assign(k, { ph: 'jig', go: 1, reps: Math.round(R(MOVES.reps[0] - .4, MOVES.reps[1] + .4)), off: R(...MOVES.jig), pop: tall && !dry && odds(.22), bob: !tall && line(hx, k.y + 66, hz) && odds(.6), tick: R(.24, .34), lane: R(0, 40) }); else Object.assign(k, { ph: 'head', T: hot() ? R(.45, .9) : R(...MOVES.head) * (k.over ? 1.2 : .8), jig: 0, off: -5, dip: 0 }); return [t.vx, t.vz];
      }
      to = e > 70 ? steer(G, t, sx, sz, k.y, dt) || [sx, sz] : [sx, sz]; v = MOVE.sprint * .9;
    }
  }
  // 晃身：贴着边闪出去一下马上缩回来，不开枪，只看你在哪。有时候蹲着晃，有时候跳起来晃，在空中就收回来
  if (k.ph === 'jig' && k.bob) { t.hush = G.now + .08; duck = k.go < 0; to = q.at(a, -CAMP.in - k.lane); v = MOVE.walk * 1.5; if ((k.wait += dt) > k.tick) { k.lane = R(0, 58); k.wait = 0; k.go = -k.go; k.tick = k.go > 0 ? R(.24, .34) : R(.16, .28); if (k.go < 0) k.reps--; else if (k.reps <= 0) tuck(); } }
  else if (k.ph === 'jig') {
    const [cx, cz] = q.at(a, 0), [nx, nz] = [q.at(a, 1)[0] - cx, q.at(a, 1)[1] - cz], at = (t.x - cx) * nx + (t.z - cz) * nz; t.hush = G.now + .08; k.wait += dt;
    if (k.go > 0 && k.pop && t.ground && t.slide <= 0) { k.pop = false; t.vy = MOVE.jumpV * .94; t.ground = false; t.vx = nx * 215; t.vz = nz * 215; k.fly = true; }
    if (k.fly) { if (k.go > 0 && (at > k.off || k.wait > .4)) { k.go = -1; const T = (t.vy + Math.sqrt(Math.max(0, t.vy * t.vy + 2 * MOVE.g * Math.max(0, t.y - k.y)))) / MOVE.g, W = clamp((at + CAMP.in) / Math.max(.12, T), 60, 260); t.vx = -nx * W; t.vz = -nz * W; } if (!t.ground) { t.way = 'camp'; t.wantC = 0; return [t.vx, t.vz]; } k.fly = false; if (k.go > 0) k.go = -1; }
    if (k.go > 0 && (at > k.off || k.see && at > 3 || k.wait > .8)) { k.go = -1; k.wait = 0; } else if (k.go < 0 && (at < -CAMP.in + 11 || k.wait > .8)) { if (--k.reps > 0 && !dry) Object.assign(k, { go: 1, wait: 0, off: R(...MOVES.jig), low: odds(.35), pop: tall && !dry && odds(.12) }); else tuck(); }
    if (k.ph === 'jig') { to = q.at(a, k.go > 0 ? k.off + 14 : -CAMP.in - 4); duck = k.low && tall || !tall && k.go < 0 && at < -8; v = MOVE.sprint * .95 * (duck ? 1.6 : 1); }
  }
  // 小头位：矮箱子后面站着只露个头，左右晃着打，时不时蹲一下；高箱子就贴着边，半个身子进进出出
  if (k.ph === 'head') {
    if (k.see) k.out = true; if (!k.out) { k.T += dt; if ((k.wait += dt) > 1.4) tuck(); }
    if (k.over) {
      const f = nook(p, k.b, -k.side), a2 = tuckIn(G, f, 0), A = q.at(a, -CAMP.in), B = a2 ? f.at(a2, -CAMP.in) : q.at(a, -CAMP.in - 60), l = Math.max(1, Math.hypot(B[0] - A[0], B[1] - A[1])), ax = (B[0] - A[0]) / l, az = (B[1] - A[1]) / l, at = (t.x - A[0]) * ax + (t.z - A[1]) * az, by = (t.z - A[1]) * ax - (t.x - A[0]) * az; k.dip -= dt;
      if ((k.jig -= dt) <= 0 || at < 4 && k.zag < 0 || at > l - 4 && k.zag > 0) { k.jig = R(.14, .36); k.zag = at < 14 ? 1 : at > l - 14 ? -1 : -k.zag; if (k.dip < -.3 && odds(.3)) k.dip = R(.12, .24); }
      duck = k.dip > 0; const w = MOVE.walk * 1.3 * (duck ? .6 : 1) * k.zag; free = [ax * w + az * by * 5, az * w - ax * by * 5];
    } else { if ((k.jig -= dt) <= 0) { k.off = k.off > 1 ? R(-13, -4) : R(2, 6); k.jig = k.off > 1 ? R(.2, .36) : R(.08, .16); if (odds(.35)) k.low = !k.low; } to = q.at(a, k.off); duck = k.low; v = MOVE.walk * 1.35; }
    if (lost >= (low ? 12 : 30)) k.run ??= R(.05, .13); if (k.run != null) k.run -= dt; if (k.ph === 'head' && k.out && (k.T <= 0 || dry || k.run <= 0 && k.run != null)) { tuck(); if (k.over) k.T = Math.max(k.T, .1); }
  }
  if (!t.ground) return [t.vx, t.vz]; const ex = to[0] - t.x, ez = to[1] - t.z, e = Math.hypot(ex, ez), u = Math.min(v * (duck ? .5 : 1), e * 18); t.way = 'camp'; t.wantC = duck || t.slide > 0 ? 1 : 0; if (t.slide > 0) t.slide -= dt; return free || (e < 1.5 ? [0, 0] : [ex / e * u, ez / e * u]);
}
