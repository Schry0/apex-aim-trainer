// ───────────────────────── 身法练习：每个动作怎么做、场地、示范、裁判 ─────────────────────────
// 做法和时机照 apexmovement.tech 的 wiki，数值在 data.js 的 MOVE、CLIMB、MANTLE 里。每个动作有这几样：
//   how   分几步做，每一步是 [按哪些键, 做什么]。run 是冲刺：没开自动冲刺的话，除了推前还要按冲刺键。练习页和对局里的提示都用它。第三样写 'sl' 的，动图里从开始滑的那一刻算起
//   see   裁判收到一件事（起跳、滑铲、抓墙……）；step 裁判每一步看一次，算出现在该做第几步（J.k）、时机条画到哪（J.bar）
//   good  做成了说什么；bad 没做成的原因：[对局里说的话, 结算时给的建议]
//   bot   示范：这一帧该按什么键。练习页上的动图、对局里的示范、测试用的都是它
// “MB 身法”和“蹬墙跳”有自己的记分办法（st.mb、st.wb），这里只管分步提示和示范。
const LEVELS = ['入门', '进阶', '难'], TECH_FPS = [60, 90, 120, 144, 240], SLOW = [1, .75, .5];
const quick = p => Math.hypot(p.vx, p.vz), headOf = p => Math.atan2(p.vx, -p.vz) / DEG, inMs = s => Math.max(1, Math.round(Math.abs(s) * 1000)), mps = v => (v / M).toFixed(1);
// 滑铲多久以后跳才对：[最早, 最晚] 秒。滑得比 350 慢了，或者滑满 0.24 秒，跳出去就不丢速度；太慢了再跳就没有加成
function slideZone(p) {
  const o = { vx: quick(p), vz: 0 }, H = 1 / 240; let lo = MOVE.slideT, hi = 1;
  for (let t = 0, got = false; t < 1; t += H) { if (!got && o.vx < MOVE.slideV) { got = true; lo = Math.min(lo, t); } if (o.vx < MOVE.slideV * .85) { hi = t; break; } skid(o, H, MOVE.slideD); } return [lo, hi];
}
// 还有多久落地（秒）
const landing = g => { const p = g.pl, h = Math.max(0, p.y - g.floorAt(p.x, p.z, p.y)); return (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * MOVE.g * h))) / MOVE.g; };

// ── 裁判 ──
class Tech {
  constructor(id, g) { Object.assign(this, { id, d: BID[id], n: 0, ok: 0, row: 0, top: 0, best: 0, sum: 0, why: {}, at: 0, t: 0, k: 0, bar: null, marks: [], s: {}, fps: g.T.fps || 60 }); }
  // 先看这一步里发生的事，再看人现在的样子
  step(g, dt, inp) { this.t += dt; const L = g.ev; for (; this.at < L.length; this.at++) if (L[this.at].k !== 'tech') this.d.see?.(L[this.at], this, g, inp); this.d.step?.(this, g, dt, inp); }
  // 做成了一次，v 是这次做得多好（米/秒、度、米、连了几次）；without 没做成，by 是差多少
  hit(g, v, x) { this.n++; this.ok++; this.row++; this.top = Math.max(this.top, this.row); this.sum += v; this.best = Math.max(this.best, v); g.ev.push({ k: 'tech', ok: true, v, x, row: this.row }); }
  miss(g, why, by) { this.n++; this.row = 0; this.why[why] = (this.why[why] || 0) + 1; g.ev.push({ k: 'tech', ok: false, why, by }); }
  // 在时机条上留个记号
  mark(at, ok) { this.last = { at, ok, t: this.t }; if (this.marks.length < 300) this.marks.push([at, ok]); }
}

// ── 示范 ──
class Actor {
  constructor(d) { this.d = d; this.s = {}; this.K = {}; this.was = {}; this.t = 0; }
  // 视角往 to 转，一秒最多 rate 度。差不多对准了返回 true
  turn(g, to, rate, dt) { const d = wrap180(to - g.pl.yaw); this.K.turn = clamp(d, -rate * dt, rate * dt); return Math.abs(d) < 5; }
  play(o, g, dt) {
    const K = this.K, W = this.was, hit = k => !!K[k] && !W[k]; for (const k of ['jump', 'crouch', 'melee', 'boost']) W[k] = K[k]; Object.assign(K, { x: 0, y: 0, turn: 0, jump: false, crouch: false, melee: false, boost: false, tap: 0 });
    if (!(g.count > 0)) { this.t += dt; this.d.bot(K, g, this.s, dt, this); } const now = this.t * 1000; if (hit('jump')) this.jumpAt = now; if (hit('crouch')) this.crouchAt = this.gap ? this.jumpAt + this.gap : now;
    return Object.assign(o, { lx: K.x, ly: K.y, rx: 0, ry: 0, fire: false, ads: false, crouch: K.crouch, duckHit: false, swap: false, slotHit: 0, sprintHit: K.y > .7, jump: K.jump, jumpHit: hit('jump'), boostHit: hit('boost'), crouchHit: hit('crouch'), reloadHit: false, meleeHit: hit('melee'), lookHit: false, swapHit: false, stowHit: false, tap: K.tap, tx: Math.sign(K.x), ty: K.tap ? 1 : 0, mdx: K.turn, mdy: 0, gx: 0, gy: 0, pad: false, touch: false, hold: false, auto: false, jumpAt: this.jumpAt || 0, crouchAt: this.crouchAt || 0 });
  }
  // 在场地里来回跑：到头了掉头。返回现在该朝哪边
  lane(g, a, b) { const f = -g.pl.z / M, s = this.s; if (f > b) s.back = 180; else if (f < a) s.back = 0; return s.back || 0; }
  // 来回跑，同时往场地中间靠
  weave(g) { const b = this.lane(g, 6, 78); return wrap180(b + clamp(-g.pl.x / M * 9, -60, 60) * (b ? -1 : 1)); }
}
// 冲刺、滑铲、等一会儿再跳，几个示范都从这里开始。返回 true 是这一帧起跳
function slideJump(K, g, ok) { const p = g.pl, v = quick(p); K.y = 1; if (p.sliding) { K.crouch = true; K.jump = p.slideT >= MOVE.slideT || v < MOVE.slideV - 1; } else if (p.ground) K.crouch = ok && v > 255 && p.slideCd <= 0 && p.crouch <= 0; else K.crouch = p.jumpT < .12; return K.jump; }

// ── 场地 ──
const foes = pts => [{ ...GROUP0, n: pts.length, ai: 'patrol', span: 4, endless: true, shield: 3, pts }];
const rail = [0, 1, 2, 3, 4, 5].flatMap(i => [[-7, 8 + i * 15, 1.4, 1.4, 1.1], [7, 8 + i * 15, 1.4, 1.4, 1.1]]);          // 两边的矮箱子，看得出自己跑了多远
const posts = [[-10, 12], [10, 26], [-10, 40], [10, 54], [-10, 68], [10, 82]].map(([x, z]) => [x, z, 3, 3, 2.6]);          // 绕着跑的柱子
const lined = (T, L, gap) => L.map((_, i) => { const H = (HIGH[T.high] || HIGH[3]).h; return [0, 8 + i * gap, 8, 1.6, H[i % H.length]]; });
const lesson = (T, boxes, pts, more) => ({ time: T.dur, score: 'mv', groups: foes(pts), boxes, ...more });

const TECHS = [
  {
    id: 'sj', n: '滑铲跳', lv: 0, unit: 'v', d: '冲刺时滑铲，等速度降下来一点再跳。赶路、躲枪、接别的身法，都从它开始。', opts: ['dur'], film: { pre: 1, post: .9 },
    how: [[['run'], '冲刺到全速'], [['crouch'], '滑铲'], [['jump'], '滑 0.2 秒左右再跳']],
    tips: ['跳的时候下蹲还要按着。先松开下蹲，这一跳就跳不起来。', '滑铲的加速隔 2 秒才有一次，刚滑过就先跑一会儿。', '跑得越快，要滑得越久。滑满 0.24 秒以后，什么速度都可以跳。'],
    make: T => lesson(T, rail, [[-14, 24], [14, 40], [-14, 56], [14, 72]]),
    good: e => $t`滑铲跳成功，${mps(e.v)} 米/秒`,
    bad: {
      early: [by => $t`跳早了 ${inMs(by)} 毫秒，滑铲的加速没了`, '多半是跳早了。滑出去以后先等一下，时机条走进绿色再跳。', '跳早了'], late: [() => $t('滑太久了，速度掉光了再跳没有加成'), '多半是滑太久了。时机条一进绿色就跳。', '滑太久'],
      cool: [by => $t`滑铲的加速还差 ${by.toFixed(1)} 秒才好`, '两次滑铲之间要隔 2 秒，中间跑一段再滑。', '加速没好'], slow: [() => $t('没滑起来，先冲刺到全速再按下蹲'), '先冲刺，跑到全速再按下蹲，才滑得起来。', '没滑起来'],
    },
    see(e, J, g) {
      const s = J.s, p = g.pl; if (e.k === 'slide' && !e.mb) { s.z = slideZone(p); s.cd = e.boost < 0 ? s.cool : 0; } if (e.k !== 'jump') return;
      if (e.sl) { const t = e.sl.t, [lo, hi] = s.z || [0, 1], ok = e.sl.boost >= 0 && t >= lo - .005 && e.v >= MOVE.slideV * .85; J.mark(t, ok); if (e.sl.boost < 0) J.miss(g, 'cool', s.cd || .1); else if (ok) J.hit(g, e.out); else if (t < lo) J.miss(g, 'early', lo - t); else J.miss(g, 'late', t - hi); } else if (e.low && s.slow != null && J.t - s.slow < .6) J.miss(g, 'slow');
    },
    step(J, g, dt, inp) { const p = g.pl, s = J.s; if (inp.crouchHit) s.slow = p.ground && !p.sliding && quick(p) > 80 ? J.t : null; if (!p.sliding) s.cool = p.slideCd; const [lo, hi] = s.z || [.2, .45]; J.k = p.sliding ? (p.slideT >= lo ? 2 : 1) : p.ground && quick(p) > 250 && p.slideCd <= 0 ? 1 : 0; J.bar = { min: 0, lo, hi, max: .6, now: p.sliding ? p.slideT : null }; },
    bot(K, g, s, dt, A) { slideJump(K, g, A.turn(g, A.lane(g, 2, 84), 400, dt)); },
  },
  {
    id: 'hop', n: '滑铲连跳', lv: 0, unit: 'n', d: '在空中先按住下蹲，脚一碰地马上再跳。落地滑不下来，被打中也不容易被拖慢。', opts: ['dur'], film: { pre: 1.6, post: .9, nth: 2, skip: 0 },
    how: [[['jump'], '先滑铲跳'], [['crouch'], '空中按住下蹲'], [['jump'], '脚一碰地就跳']],
    tips: ['要等脚碰到地再按跳，在空中按的不算。落地以后 0.1 秒里都算接上。', '连着跳会越跳越矮，这是正常的，和游戏一样。', '键鼠把跳跃绑到滚轮上最容易：落地的时候滚过去就行。'],
    make: T => lesson(T, rail, [[-14, 24], [14, 40], [-14, 56], [14, 72]]),
    good: e => $t`接上了，连跳 ${e.v} 次`,
    bad: { early: [by => $t`早了 ${inMs(by)} 毫秒，脚还没碰地`, '多半是按早了。看着时机条，走进绿色再按。', '按早了'], late: [by => $t`晚了 ${inMs(by)} 毫秒`, '多半是按晚了。快落地时手指就先准备好，一碰地就按。', '按晚了'] },
    see(e, J, g) { const s = J.s; if (e.k !== 'jump') return; const hop = e.hop; s.pre = s.lost = 0; if (hop < MOVE.hopT) { s.n = (s.n || 0) + 1; J.mark(hop, true); J.hit(g, s.n); } else { if (hop < .35) { J.mark(Math.min(.25, hop), false); J.miss(g, 'late', hop - MOVE.hopT); } s.n = 0; } },
    step(J, g, dt, inp) {
      const p = g.pl, s = J.s, left = p.ground ? -p.landT : landing(g); if (!p.ground && inp.jumpHit && p.vy < 0 && p.jumpT > .1 && left < .2) { s.pre = J.t; s.by = left; }
      if (p.ground && s.pre && p.landT > MOVE.hopT) { J.mark(-s.by, false); J.miss(g, 'early', s.by); s.pre = s.n = 0; } if (p.ground && p.landT > .6) s.n = 0;
      J.k = p.ground ? (p.landT < MOVE.hopT ? 2 : 0) : left < .12 ? 2 : 1; J.bar = { min: -.25, lo: 0, hi: MOVE.hopT, max: .25, now: left < .25 && left > -.25 ? -left : null };
    },
    bot(K, g, s, dt, A) {
      const p = g.pl, ok = A.turn(g, A.lane(g, 2, 80), 400, dt); if (s.n) { K.y = 1; K.crouch = p.ground || p.jumpT > .1; if (p.ground) { if (s.n < 7 && ok) { K.jump = true; s.n++; } else { s.n = 0; K.crouch = false; } } } else if (slideJump(K, g, ok)) s.n = 1;
    },
  },
  {
    id: 'turn', n: '空中转弯', lv: 0, unit: 'a', d: '跳起来以后松开前推，往弯里推左右，视角跟着一起转，人就在空中拐弯。从掩体后面绕出来、修正落点都用它。', opts: ['dur'], film: { pre: .9, post: .5, top: true, rot: true },
    how: [[['jump'], '跑起来，跳'], [['side'], '松开前推，往弯里推左右'], [['look'], '视角跟着人一起转']],
    tips: ['让准星一直对着自己飞的方向：转得太快或者太慢都拐不动。', '前推一定要松开，推着前就会一直往前飞。', '手柄可以不转视角：左摇杆先推到旁边，再慢慢绕到后面。'],
    make: T => lesson(T, posts, [[-14, 20], [14, 36], [-14, 52], [14, 68]]),
    good: e => $t`空中转了 ${Math.round(e.v)}°`,
    bad: { fwd: [() => $t('还推着前，拐不动'), '在空中还推着前。起跳以后马上松开前推，只推左右。', '没松前推'], view: [() => $t('视角没跟着转'), '只推左右不够，视角也要往同一边转。', '视角没转'], small: [by => $t`只转了 ${Math.round(by)}°，再多转一点`, '转得太快或者太慢。让准星一直对着自己飞的方向。', '转得少'] },
    see(e, J, g) { if (e.k === 'jump' && e.v > 150) { const p = g.pl; J.s.a = { a0: headOf(p), y0: p.yaw, t: 0, f: 0, x: 0 }; } else if (['grab', 'climb', 'kick'].includes(e.k)) J.s.a = null; },
    step(J, g, dt, inp) {
      const p = g.pl, a = J.s.a, now = a ? Math.abs(wrap180(headOf(p) - a.a0)) : 0; J.k = p.ground ? 0 : Math.abs(inp.lx) > .5 ? 2 : 1; J.bar = { min: 0, lo: 35, hi: 90, max: 90, now: a ? Math.min(90, now) : null, deg: true }; if (!a) return;
      a.t += dt; if (inp.ly > .5) a.f += dt; if (Math.abs(inp.lx) > .5) a.x += dt; const view = Math.abs(wrap180(p.yaw - a.y0)), v0 = a.v ?? 0; a.v = quick(p); if (!p.ground && a.v < v0 * .85) { J.s.a = null; return; } if (!p.ground) { a.now = now; a.view = Math.max(a.view || 0, view); return; }
      J.s.a = null; if (a.x < .12 && a.view < 25) return; const v = a.now || 0; J.mark(Math.min(90, v), v >= 35); if (v >= 35) J.hit(g, v); else J.miss(g, a.f > a.t * .4 ? 'fwd' : a.view < 15 ? 'view' : 'small', v);
    },
    bot(K, g, s, dt, A) {
      const p = g.pl, home = A.weave(g); if (p.ground) { K.y = 1; s.d = 0; s.a0 = p.yaw; A.turn(g, s.go ?? home, 420, dt); if (p.landT > .8) s.go = home; K.jump = quick(p) > 250 && p.landT > .4; return; }
      s.d ||= Math.sign(Math.round(wrap180(home - p.yaw))) || 1; s.go = headOf(p); if (p.jumpT > .03 && Math.abs(wrap180(s.go - s.a0)) < 72) K.x = s.d; A.turn(g, s.go, 500, dt);
    },
  },
  {
    id: 'ts', n: 'TS 急转', lv: 1, unit: 'a', dev: 'kb', d: '滑铲跳以后连着按“前”，同时转视角，能在空中急转，甚至掉头。只有键盘能做，游戏里手柄也没有这个动作。', opts: ['dur'], film: { pre: .9, post: .6, top: true, rot: true },
    how: [[['crouch'], '冲刺，滑铲'], [['jump'], '松开前推，跳'], [['side'], '按住要转的那边'], [['tap', 'look'], '连着滚“前”，视角一起转']],
    tips: ['把“前”再绑到滚轮上，一滚就是连按。在“键鼠 → 按键”里改。', '按着前进键的时候滚轮不管用，要先松开。', '不用甩得很快，滚轮和视角的速度要配上。', '跳起来 0.4 秒以内才有用，前 0.2 秒最有力。'],
    make: T => lesson(T, posts, [[-14, 20], [14, 36], [-14, 52], [14, 68]]),
    good: e => $t`急转 ${Math.round(e.v)}°，速度留下 ${e.x}%`,
    bad: { small: [by => $t`只转了 ${Math.round(by)}°，多滚几下，视角再转大一点`, '转得太少。多滚几下“前”，视角跟着一起转。', '转得少'], lost: [by => $t`速度只剩 ${Math.round(by)}%，视角转慢一点`, '速度丢得多。视角转慢一点，滚轮滚得均匀一点。', '丢了速度'], held: [() => $t('还按着前进键，滚轮不管用'), '起跳时没有松开前进键。先松开，再滚。', '没松前推'] },
    see(e, J, g) { if (e.k === 'jump') J.s.y0 = g.pl.yaw; if (e.k !== 'ts' || e.a < 12) return; const k = Math.round(100 * e.v1 / Math.max(1, e.v0)), ok = e.a >= 60 && k >= 60; J.mark(Math.min(180, e.a), ok); if (ok) J.hit(g, e.a, k); else if (e.a < 60) J.miss(g, 'small', e.a); else J.miss(g, 'lost', k); J.s.y0 = null; },
    step(J, g, dt, inp) {
      const p = g.pl, s = J.s, t = p.ts, a = t ? Math.abs(t.a) : 0; J.k = p.ground ? (p.sliding ? 1 : 0) : Math.abs(inp.lx) > .5 ? 3 : 2; J.bar = { min: 0, lo: 60, hi: 180, max: 180, now: t && !p.ground ? Math.min(180, a) : null, deg: true };
      if (s.y0 != null && !p.ground && p.jumpT > MOVE.tapT1) { if (inp.ly > .5 && Math.abs(wrap180(p.yaw - s.y0)) > 50 && a < 20) J.miss(g, 'held'); s.y0 = null; }
    },
    bot(K, g, s, dt, A) {
      const p = g.pl, home = A.weave(g); if (p.ground) { const ok = A.turn(g, s.go ?? home, 420, dt); if (p.landT > 2.4) s.go = home; if (slideJump(K, g, ok)) K.y = 0; s.d = 0; s.a0 = p.yaw; return; }
      s.d ||= Math.sign(Math.round(wrap180(home - p.yaw))) || 1; s.go = headOf(p); if (p.jumpT < .36 && p.jumpT > .02) { K.x = s.d; s.c = (s.c || 0) + dt; if (s.c > .03) { s.c = 0; K.tap = 1; } A.turn(g, s.a0 + s.d * 75, 300, dt); } else A.turn(g, s.go, 300, dt);
    },
  },
  {
    id: 'mb', how: [[['run'], '冲向箱子'], [['jump'], '跳起来，自己会翻上去'], [['boost'], '快翻完时再按一次']], lv: 0, film: { pre: 1.1, post: 1.1 },
    tips: ['翻完前的 0.15 秒里按都行，看准星旁边的括号：碰到圆圈就按。', '往哪边推，就往哪边弹。最多能往回偏 45°。', '按早了，这一次就不能再按，只会普通地跳一下。', '弹出去以后做不了 TS，要等落了地。'],
    step(J, g) { const p = g.pl; J.k = p.mt ? 2 : g.wallAt(110, .8) && p.ground ? 1 : 0; },
    bot(K, g, s, dt, A) { const p = g.pl, ok = A.turn(g, A.lane(g, 4, 78), 420, dt); K.y = 1; if (p.mt) K.boost = g.pulling > 0 && g.pulling < .1; else K.jump = p.ground && ok && !p.sliding && !!g.wallAt(50, .9); },
  },
  {
    id: 'surf', n: '滑铲冲浪', lv: 1, unit: 'v', d: '做完 MB 落地先滑一次，再跳起来，第二次落地还能再加速一次。', opts: ['mbk', 'dur'], film: { pre: 2.6, post: .7 },
    how: [[['boost'], '先做一次 MB'], [['crouch'], '松开前推，按住下蹲落地', 'sl'], [['jump'], '滑一会儿再跳'], [['crouch'], '按住下蹲再落地', 'sl']],
    tips: ['从 MB 弹出去算起，过了 2 秒，第二次滑铲才有加速。时机条走进绿色再落地。', '第一次落地的时候不能推着前，不然 2 秒要重新算。', '箱子越高，在空中待得越久，第一次滑铲就可以越短。'],
    make: T => lesson(T, [8, 42, 76].map(z => [0, z, 9, 1.6, 1.7]), [[-12, 20], [12, 34], [-12, 54], [12, 68]]),
    good: e => $t`冲浪成功，${mps(e.v)} 米/秒`,
    bad: { fwd: [() => $t('第一次落地时还推着前，不算'), '第一次落地时推着前了。弹出去以后马上松开前推。', '没松前推'], soon: [by => $t`第二次落地早了 ${Math.max(.1, by).toFixed(1)} 秒，前面多滑一会儿`, '第二次滑铲太早。第一次滑铲多留一会儿再跳，从 MB 算起要过 2 秒。', '落地早了'], stand: [() => $t('第二次落地没按住下蹲'), '跳起来以后下蹲也要一直按着，落地才会滑。', '没按下蹲'] },
    see(e, J, g) {
      const s = J.s; if (e.k === 'mb' && e.ok) { J.s = { t0: J.t, st: 1 }; return; } if (!s.st) return;
      if (e.k === 'slide' && s.st === 1) { s.st = 2; s.fwd = !e.mb; } else if (e.k === 'jump' && e.sl && s.st === 2) s.st = 3; else if (e.k === 'slide' && s.st === 3) { const t = J.t - s.t0, ok = e.boost >= 0; J.mark(Math.min(4, t), ok); if (ok) J.hit(g, quick(g.pl)); else J.miss(g, s.fwd ? 'fwd' : 'soon', MOVE.slideCd - t); s.st = 0; } else if (e.k === 'grab') s.st = 0;
    },
    // 第二次落地按着下蹲也没滑起来：第一次刚落地就跳了，跳得太矮，一样是太早
    step(J, g) { const p = g.pl, s = J.s, t = s.st ? J.t - s.t0 : null; if (s.st === 3 && p.ground && !p.sliding && p.landT > .03) { J.miss(g, p.crouchOn ? 'soon' : 'stand', MOVE.slideCd - t); s.st = 0; } if (s.st && t > 4) s.st = 0; J.k = !s.st ? 0 : s.st === 1 ? 1 : s.st === 2 ? 2 : 3; J.bar = { min: 0, lo: MOVE.slideCd, hi: 3.4, max: 3.4, now: s.st ? Math.min(3.4, t) : null, sec: true }; },
    bot(K, g, s, dt, A) {
      const p = g.pl; if (p.mt) { K.y = 1; K.boost = g.pulling > 0 && g.pulling < .1; s.k = 1; s.t = 0; return; }
      if (s.k) { s.t += dt; K.crouch = true; if (p.ground && s.k === 1 && s.t > 1.46) { K.jump = true; s.k = 2; } else if (s.k === 2 && p.sliding && p.slideT > .35 || s.t > 4) { s.k = 0; K.crouch = false; } return; }
      const ok = A.turn(g, A.lane(g, 4, 78), 420, dt); K.y = 1; K.jump = p.ground && ok && !p.sliding && p.crouch <= 0 && !!g.wallAt(50, .9);
    },
  },
  {
    id: 'sg', n: '超级滑翔', lv: 2, unit: 'v', d: '翻越快结束时先跳，隔一帧马上下蹲，人就一下子窜出去。和 MB 不一样：没有声音，也没有尾迹，空中还能转向。', opts: ['high', 'fps', 'dur'], film: { pre: 1.1, post: 1 },
    how: [[['run'], '冲刺，翻上箱子'], [['jump'], '快翻完时跳'], [['crouch'], '隔一帧，马上下蹲']],
    tips: ['跳跃和下蹲放在一根手指能同时按到的两个键上，手柄比如 A 和 B。', '隔正好一帧最准。游戏里帧数越高，一帧越短，“按多少帧算”可以改。', '要冲刺着翻才行。和滑铲共用冷却，两次之间隔 2 秒。', '翻越最后 0.15 秒里跳才算，准星旁边的括号碰到圆圈就是时候。', '在游戏里，MB 用跳跃键的话做不了超级滑翔，要换成下蹲键。这个练习会自动按下蹲键来算。'],
    make: T => lesson(T, lined(T, [0, 1, 2, 3], 21), [[-12, 18], [12, 39], [-12, 60], [12, 72]]),
    good: e => $t`超级滑翔成功。按这个间隔，在游戏里有 ${Math.round(e.x * 100)}% 的机会成`,
    bad: {
      first: [() => $t('两个键同时到，或者下蹲先到了'), '下蹲按得太早。先按跳跃，手指再带到下蹲上。', '下蹲先到'], fast: [by => $t`只隔了 ${by.toFixed(1)} 毫秒，太近了`, '两个键挨得太近。下蹲稍微晚一点点。', '隔得太近'], slow: [by => $t`隔了 ${Math.round(by)} 毫秒，太久了`, '两个键隔得太久。用一根手指同时压两个键，让跳跃先到。', '隔得太久'],
      none: [() => $t('跳了，没接上下蹲'), '跳完马上接下蹲，中间只隔一帧。', '没按下蹲'], early: [by => $t`跳早了 ${inMs(by)} 毫秒，还没翻完`, '多半是跳早了。等括号碰到圆圈再按。', '跳早了'], top: [() => $t('翻完了，没按'), '好几次翻完了没有按。括号一碰到圆圈就按。', '没按'], walk: [() => $t('翻之前没在冲刺'), '要冲刺着翻上去才行。', '没在冲刺'], cool: [() => $t('离上一次滑铲不到 2 秒'), '两次之间要隔 2 秒，落地以后先别滑铲。', '加速没好'], mb: [() => $t('下蹲先到了，变成了 MB'), '下蹲按得太早，变成了 MB。先按跳跃，再下蹲。', '变成了 MB'],
    },
    see(e, J, g) {
      const F = 1000 / J.fps, cap = v => clamp(v, -F, 4 * F); if (e.k === 'sg') { if (e.gap != null) J.mark(cap(e.gap), e.ok); if (e.ok) J.hit(g, e.v, e.odds); else J.miss(g, e.why, e.gap ?? e.by); } else if (e.k === 'mb' && e.ok) { J.mark(-F, false); J.miss(g, 'mb'); } else if (e.k === 'top') J.miss(g, 'top');
    },
    step(J, g) { const p = g.pl, left = g.pulling, F = 1000 / J.fps; J.k = p.sg ? 2 : left > 0 && left <= MANTLE.win ? 1 : 0; J.bar = { min: -F, lo: F / 2, hi: F * 1.5, max: 4 * F, now: null, ms: true }; },
    bot(K, g, s, dt, A) {
      const p = g.pl; A.gap = 1000 / g.fps; if (p.mt) { K.y = 1; K.jump = g.pulling > 0 && g.pulling < .09 && p.slideCd <= 0; s.t = 0; return; } s.t = (s.t ?? 9) + dt; if (s.t < .22) { K.y = 1; K.crouch = !!p.sg || s.t < .15 && p.mbT < .2; return; }
      const ok = A.turn(g, A.lane(g, 4, 80), 420, dt); K.y = 1; K.jump = p.ground && ok && p.crouch <= 0 && !!g.wallAt(50, .9);
    },
  },
  {
    id: 'wall', how: [[['run'], '冲向墙'], [['crouch'], '橙线滑铲'], [['jump'], '绿线起跳'], [['free'], '松开前推'], [['jump'], '碰到墙再跳']], lv: 1, film: { pre: 1.5, post: .9, skip: 0 },
    tips: ['碰到墙以后再按跳，早一点点都不算。', '松开前推才会往外弹。推着前的话只往上。', '蹬的位置离地 0.5 到 1.2 米最好。平视时，准星正好落在墙上的绿带里。', '弹出去以后可以在空中转身打人，也可以直接接下一面墙。'],
    step(J, g) { const p = g.pl, w = g.wallAt(500, .7), d = w ? w.d : 1e9; J.k = p.wall ? 4 : !p.ground ? (d < 60 ? 4 : 3) : p.sliding ? 2 : d < CLIMB.run[0] + 40 ? 1 : 0; },
    bot(K, g, s, dt, A) {
      const p = g.pl, w = g.wallAt(600, .7), d = w ? w.d : 1e9; if (p.wall) { K.jump = !A.was.jump; if (K.jump) s.home = s.home ? 0 : 180; return; } const ok = A.turn(g, s.home || 0, 560, dt); if (!p.ground) return;
      K.y = 1; if (p.sliding) { K.crouch = true; K.jump = d < CLIMB.run[1] + 4; } else K.crouch = ok && d < CLIMB.run[0] + 6 && quick(p) > 210 && p.crouch <= 0; if (d < 60 && !p.sliding) { K.y = -1; }
    },
  },
  {
    id: 'fat', n: '原地蹬墙跳', lv: 1, unit: 'm', d: '贴着墙先跳一下，落地马上再跳，趁跳得矮抓住墙，再跳一次弹出去。不用助跑，很窄的地方也能用。', opts: ['mbui', 'dur'], film: { pre: 1.6, post: .9 },
    how: [[['jump'], '贴着墙，先跳一下'], [['fwd', 'jump'], '一落地就推着墙再跳'], [['jump'], '松开前推，抓住墙再跳']],
    tips: ['第一跳只是为了“跳累”。刚落地时再跳会很矮，正好抓在能弹起来的高度。', '刚开始可以先不松前推，把三下跳的节奏练熟，再学松手。', '弹出去落地以后又是“跳累”的，可以马上接下一次。'],
    make: T => lesson(T, [[0, 4.2, 10, 1, 6], [0, -4.2, 10, 1, 6]], [[-13, 10], [13, 10], [-13, -8], [13, -8]], { start: [0, 2.6, 0] }),
    good: e => $t`弹到了 ${(e.v / M).toFixed(1)} 米`,
    bad: {
      fresh: [() => $t('第二跳太晚了，落地要马上跳'), '第二跳太晚，跳得太高，抓墙的位置就不对。一落地就跳。', '第二跳晚了'], low: [() => $t('太低了，抓住墙以后等一下再跳'), '抓住墙以后跳得太急。稍微往上爬一点再跳。', '太低'], high: [() => $t('太高了，抓住墙以后早一点跳'), '在墙上待太久了。抓住以后马上跳。', '太高'], held: [() => $t('没松开前推，只往上，没有弹出去'), '最后一跳之前要松开前推，才会往外弹。', '没松前推'], early: [by => $t`按早了 ${inMs(by)} 毫秒，碰到墙再按`, '还没碰到墙就按了。离墙再近一点，碰到了再按。', '按早了'],
    },
    see(e, J, g) { const s = J.s; if (e.k === 'jump') { s.low = e.h < 48; return; } if (e.k !== 'kick') return; if (e.early) { if (s.low) J.miss(g, 'early', e.early); return; } if (e.ok && s.low) J.hit(g, e.up); else J.miss(g, !s.low ? 'fresh' : e.held ? 'held' : e.zone ? 'high' : 'low'); },
    step(J, g) { const p = g.pl; J.k = p.wall || (!p.ground && J.s.low) ? 2 : p.ground && p.landT < .3 ? 1 : 0; },
    bot(K, g, s, dt, A) {
      const p = g.pl, w = g.wallAt(400, .7), d = w ? w.d : 1e9; A.turn(g, 0, 500, dt); if (p.wall) { const up = p.y - p.base > 23; K.y = up ? 0 : 1; K.jump = up && !A.was.jump; s.k = 0; return; }
      if (!p.ground) { K.y = s.k === 2 ? 1 : 0; return; } if (s.k === 1) { K.y = 1; K.jump = true; s.k = 2; return; } s.k = 0; if (d > 7) K.y = d > 40 ? 1 : .35; else if (p.landT > .9 && quick(p) < 4) { K.jump = true; s.k = 1; }
    },
  },
  {
    id: 'run', n: '爬墙横跑', lv: 1, unit: 'm', d: '斜着冲向墙跳上去，再往旁边推，就能贴着墙横着跑 1 秒。过沟、换位置的时候，对手很难跟住你。', opts: ['dur'], film: { pre: 1.6, post: .6, top: true },
    how: [[['run', 'jump'], '斜着冲向墙，跳'], [['side'], '贴上去以后，往旁边推'], [['look'], '视角往反方向偏一点']],
    tips: ['碰到墙之前要一直推向墙，才抓得住。', '贴上去以后看着墙，再往反方向偏一点点，人才会一直贴着。', '横着最多跑 1 秒。快到头时往前推，还能再往上爬一截。', '跑着的时候按跳跃，可以接蹬墙跳，速度也带过去。'],
    make: T => lesson(T, [[-5, 27, 1, 40, 5], [5, 27, 1, 40, 5]], [[0, 60], [-10, 66], [10, 66], [0, 72]]),
    good: e => $t`贴着墙跑了 ${(e.v / M).toFixed(1)} 米`,
    bad: { short: [by => $t`只跑了 ${(by / M).toFixed(1)} 米，就掉下来了`, '很快就掉下来了。视角对着墙，往反方向只偏一点点。', '掉得早'], up: [() => $t('在往上爬，要往旁边推'), '贴上去以后还推着前，就会往上爬。改成往旁边推。', '往上爬了'] },
    see(e, J, g) { const p = g.pl; if (e.k === 'climb') J.s.c = { x: p.x, z: p.z, y: p.y, w: p.wall, d: 0, up: 0, x0: 0 }; },
    step(J, g, dt, inp) {
      const p = g.pl, c = J.s.c; if (c) { c.d = Math.max(c.d, Math.abs((p.x - c.x) * c.w.nz) + Math.abs((p.z - c.z) * c.w.nx)); c.up = Math.max(c.up, p.y - c.y); if (Math.abs(inp.lx) > .5) c.x0 += dt; }
      J.k = p.wall ? (Math.abs(inp.lx) > .5 ? 2 : 1) : 0; J.bar = { min: 0, lo: 3, hi: 7, max: 7, now: c ? Math.min(7, c.d / M) : null, len: true };
      if (c && !p.wall) { J.s.c = null; if (c.x0 < .1 && c.up < 40) return; const ok = c.d >= 3 * M; J.mark(Math.min(7, c.d / M), ok); if (ok) J.hit(g, c.d); else J.miss(g, c.up > 40 ? 'up' : 'short', c.d); }
    },
    bot(K, g, s, dt, A) {
      const p = g.pl, home = A.lane(g, 8, 44), side = (s.side ||= 1), w = g.wallAt(70, .4); if (p.wall) { s.on = true; if (A.turn(g, home + side * 104, 500, dt) || side * wrap180(p.yaw - home) > 80) K.x = -side; else K.y = 1; return; } if (s.on) { s.on = false; s.side = -side; }
      K.y = 1; const f = -p.z / M, go = !p.ground ? 52 : f > 7.5 && f < 44 || side && Math.abs(p.x) > 2.5 * M ? 38 : 0; A.turn(g, home + side * go, 420, dt); K.jump = p.ground && p.landT > .25 && quick(p) > 200 && !!w && w.d < 62 && Math.abs(wrap180(home + side * go - p.yaw)) < 8;
    },
  },
  {
    id: 'pb', n: '出拳加速', lv: 1, unit: 'v', d: '对着墙出拳，人会被弹开一下，马上按下蹲就能滑出去。没有助跑、被减速的时候，也能一下子有速度。', opts: ['dur'], film: { pre: 1, post: .8 },
    how: [[['jump'], '离墙一小步，跳'], [['melee'], '往下落时，对着墙出拳'], [['crouch'], '被弹开时马上下蹲']],
    tips: ['贴得太近弹不开，要留一点距离。', '先不按下蹲，看清楚什么时候会被弹开，再把下蹲加上去。', '出拳也会让你“跳累”，后面正好接原地蹬墙跳。'],
    make: T => lesson(T, [[0, 6, 14, 1, 4]], [[-14, 14], [14, 14], [-14, -8], [14, -8]], { start: [0, 3.6, 0] }),
    good: e => $t`出拳加速成功，${mps(e.v)} 米/秒`,
    bad: { near: [() => $t('离墙太近，弹不开'), '离墙太近。往后退半步再试。', '太近'], far: [() => $t('离墙太远，没打到'), '离墙太远。再靠近一点。', '太远'], late: [by => $t`下蹲晚了 ${inMs(by)} 毫秒`, '下蹲按晚了。一看到自己往后退就按。', '下蹲晚了'], none: [() => $t('弹开了，没接上下蹲'), '被弹开以后没有按下蹲。', '没按下蹲'], held: [() => $t('下蹲按早了，被弹开以后再按'), '下蹲按得太早。先出拳，被弹开的那一下再按。', '下蹲早了'], cool: [() => $t('离上一次滑铲不到 2 秒'), '两次之间要隔 2 秒。', '加速没好'] },
    see(e, J, g, inp) {
      const s = J.s; if (e.k === 'knock') { if (!e.ok) { J.miss(g, e.why); return; } s.t = J.t; s.c = !!inp.crouch; s.cd = g.pl.slideCd; }
      if (e.k === 'slide' && s.t != null) { const t = J.t - s.t; J.mark(Math.min(.5, t), e.boost >= 0); if (e.boost >= 0) J.hit(g, quick(g.pl)); else J.miss(g, 'cool'); s.t = null; }
    },
    step(J, g, dt, inp) {
      const p = g.pl, s = J.s, t = s.t != null ? J.t - s.t : null; J.k = t != null ? 2 : p.ground ? 0 : 1; J.bar = { min: 0, lo: 0, hi: MEL.wallT, max: .5, now: t }; if (t == null) return;
      if (inp.crouchHit && t > MEL.wallT) { J.mark(Math.min(.5, t), false); J.miss(g, 'late', t - MEL.wallT); s.t = null; } else if (t > .5) { J.miss(g, s.c ? 'held' : 'none'); s.t = null; }
    },
    bot(K, g, s, dt, A) {
      const p = g.pl, w = g.wallAt(500, .7), d = w ? w.d : 1e9; A.turn(g, 0, 500, dt); if (p.shoveT > 0 || p.sliding) { K.crouch = p.slideT < .5 || !p.sliding; s.w = 0; return; }
      if (!p.ground) { K.melee = p.jumpT > .4; return; } if (d > 34) K.y = d > 60 ? 1 : .4; else if (d < 24) K.y = -.4; else if (quick(p) < 20 && p.landT > .5 && p.slideCd <= 0) K.jump = true;
    },
  },
];
// 成绩的数字带上单位
const techSay = (d, v) => (d.unit === 'v' ? $t`${mps(v)} 米/秒` : d.unit === 'a' ? Math.round(v) + '°' : d.unit === 'm' ? $t`${(v / M).toFixed(1)} 米` : $t`${Math.round(v)} 次`);
// 接到自带项目后面。“MB 身法”和“蹬墙跳”本来就有，补上教学的部分
for (const t of TECHS) { const b = BID[t.id]; t.mv = true; if (b) TECHS[TECHS.indexOf(t)] = Object.assign(b, t); else { BUILTIN.push(t); BID[t.id] = t; } }

// ── 动图：让示范在算好的场地里自己做一遍，把经过记下来 ──
// 返回 { L: 每 1/60 秒一帧 { x, y, z, eye, sl, k 按着的键 }, boxes, top, at 做成的那一刻是第几帧 }
function filmOf(d, S, T) {
  const spec = Object.assign(cleanSpec({ ...SPEC0, ...d.make({ ...T, dur: 60 }), name: d.n }), { tech: d.id }), g = new Game({ ...S, mb: S.mb === 'off' ? 'jump' : S.mb }, T, spec, 7), A = new Actor(d), o = {}, L = [], F = d.film, nth = F.nth || 1; let ok = 0, end = 1e9; g.count = 0;
  for (let i = 0; i < 60 * 40 && i < end; i++) {
    A.play(o, g, 1 / 60); g.update(1 / 60, o); const p = g.pl, K = A.K, y = K.y > .5 ? 'fwd' : K.y < -.5 ? 'back' : ''; L.push({ x: p.x, y: p.y, z: p.z, h: p.mt ? 72 : lerp(72, 47, p.crouch), yaw: p.yaw, sl: p.sliding, w: !!(p.wall || p.mt), g: p.ground, k: [y, Math.abs(K.x) > .5 && 'side', K.crouch && 'crouch', K.jump && 'jump', K.boost && 'boost', K.melee && 'melee', K.tap && 'tap', Math.abs(K.turn) > .8 && (p.ground ? 0 : 'look')].filter(Boolean) });
    for (const e of g.ev) if ((e.k === 'tech' || e.k === 'mb' || (e.k === 'kick' && d.id === 'wall')) && e.ok && ++ok === nth + (F.skip ?? 1)) { end = i + Math.round(F.post * 60); L.at = i; } g.ev.length = 0;
  }
  if (!L.at) return null; const a = Math.max(0, L.at - Math.round(F.pre * 60)); return { L: L.slice(a, L.at + Math.round(F.post * 60)), at: L.at - a, boxes: g.cover, top: !!F.top, rot: !!F.rot };
}
