// ───────────────────────── 横移压枪：该往哪边走，跟得准不准 ─────────────────────────
// 后坐力往哪边偏，人就往哪边走，视角反着转、跟住靶子。反着转的时候，平滑后坐力会让左右后坐力变弱，多数枪少掉一半以上。
const BEAT = { slack: .12, lead: .1, late: .35 };                      // 换边前后各 0.12 秒不算分；提示音提前 0.1 秒；差了 0.35 秒以上就不算是在换边
// 打出 n 发以后该往哪边走：1 往左，-1 往右，0 这把枪没有节奏
const swayAt = (w, n) => { const r = RHYTHM[w.id]; if (!r) return 0; let d = r[0]; for (let i = 1; i < r.length && n >= r[i]; i++) d = -d; return d; };
// 一梭子的节奏：每段是 [往哪边, 从几秒, 到几秒]，从第一发算起
function swayOf(w, lvl) {
  const r = RHYTHM[w.id]; if (!r) return null; const T = shotTimes(w, lvl, w.mag[lvl]), out = []; let d = r[0], a = 0;
  for (const n of r.slice(1)) { if (n >= T.length) break; out.push([d, a, T[n - 1]]); a = T[n - 1]; d = -d; } out.push([d, a, T.at(-1)]); return out;
}

// 换边早了还是晚了，差 0.04 秒以内算准
const offText = o => (Math.abs(o) < .04 ? $t('换边很准') : o > 0 ? $t`换边晚 ${o.toFixed(2)} 秒` : $t`换边早 ${(-o).toFixed(2)} 秒`);
// 节奏条：一格是一个方向，长短就是走多久。对局里和选枪时用的是同一个
const beatBar = (L, kb) => el('div', 'bb', L.map(([d, a, b]) => { const i = el('i', d > 0 ? 'l' : 'r', d > 0 ? (kb ? '« ' + kb.keyName('left') : '«') : kb ? kb.keyName('right') + ' »' : '»'); i.style.flexGrow = b - a; return i; }));

class Beat {
  constructor() { this.w = null; this.L = null; this.side = 0; this.sideT = -9; this.sum = this.blank(); this.clip = this.blank(); this.rest(); }
  blank() { return { all: 0, good: 0, n: 0, off: 0 }; }
  // 还没开火：停在第一段的开头
  rest() { this.k = 0; this.t = 0; this.rang = 0; this.want = null; this.live = false; this.dir = this.L ? this.L[0][0] : 0; this.next = this.L?.length > 1 ? -this.dir : 0; this.in = this.L ? this.L[0][2] : 9; }
  step(g, dt, lx) {
    const q = g.gun, now = g.now; if (this.w !== q.w || this.lvl !== q.lvl) { this.w = q.w; this.lvl = q.lvl; this.L = swayOf(q.w, q.lvl); this.T = this.L && shotTimes(q.w, q.lvl, q.w.mag[q.lvl]); this.rest(); }
    const s = lx > .3 ? -1 : lx < -.3 ? 1 : 0; if (s !== this.side) { this.side = s; this.sideT = now; }
    const L = this.L, T = this.T, r = g.recoil; if (!L) return;
    // 一梭子打完往往偏到一边了，换弹时该往哪边走回来
    const p = g.pl, h = g.home, o = (p.x - h.x) * Math.cos(h.yaw * DEG) + (p.z - h.z) * Math.sin(h.yaw * DEG); this.back = g.sc.score === 'beat' && Math.abs(o) > 1.5 * M ? Math.sign(o) : 0;
    if (!r.live || g.away || g.swapTo >= 0 || q.reloading || q.ammo <= 0) { if (this.live) this.rest(); return; }
    const i = Math.min(r.i, T.length), t = T[i - 1] + Math.min(r.since, (T[i] ?? T[i - 1]) - T[i - 1]); if (t < this.t) this.rest(); this.live = true; this.t = t;
    let k = 0; while (k + 1 < L.length && i >= RHYTHM[q.w.id][k + 1]) k++; if (k > this.k) this.want = { d: L[k][0], t: now }; this.k = k; this.dir = L[k][0]; this.next = k + 1 < L.length ? -this.dir : 0; this.in = this.next ? L[k][2] - t : 9;
    if (this.next && this.in <= BEAT.lead && this.rang <= k) { this.rang = k + 1; g.ev.push({ k: 'beat', d: this.next }); }
    // 换边早了还是晚了
    const w = this.want; if (w) { if (s === w.d) { const o = this.sideT - w.t; if (Math.abs(o) < BEAT.late) for (const c of [this.sum, this.clip]) { c.n++; c.off += o; } this.want = null; } else if (now - w.t > BEAT.late) this.want = null; }
    if (t - L[k][1] >= BEAT.slack && this.in >= BEAT.slack) for (const c of [this.sum, this.clip]) { c.all += dt; if (s === this.dir) c.good += dt; }
  }
  // 跟对节奏的百分比，换边平均差几秒（负数是早了）
  static sums(c) { return { p: c.all > .2 ? Math.round(100 * c.good / c.all) : null, off: c.n ? c.off / c.n : null }; }
}
