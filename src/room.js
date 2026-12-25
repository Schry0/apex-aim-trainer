// ───────────────────────── 房间：主机当裁判，算血、算分、管重生；其他人把动作和命中发过来 ─────────────────────────
const RULES = [{ id: 'tdm', n: '抢人头', d: '倒下 3 秒后重生，先拿到规定人头数的队赢。' }, { id: 'round', n: '回合制', d: '每回合一条命，一队全倒下就结束，先赢够回合的队赢。' }], GOALS = { tdm: [10, 20, 30, 50], round: [3, 5, 7, 10] }, TIMES = [0, 5, 10, 15];
const VS = { again: 3, start: 3, gap: 3.2, calm: 5, heal: 25, assist: 8, ghost: .35, top: 260, bar: 1.2, rest: 12 };          // 几秒重生；开局倒数；两回合之间；多久没挨打开始回血、每秒回多少；多久以内打过算助攻；倒下以后多久内的命中还算数；一次命中最多多少伤害；打中以后对方的血条亮几秒；常开的房间打完歇几秒
const SET0 = { n: 1, map: '', rule: 'round', goal: 5, time: 10, shield: 3, heal: false, gear: 1, gun: '', dep: true };          // dep 自动挑副房主，见 hop.js
const cleanSet = (r, ok = () => true) => { const s = { ...SET0 }, o = r && typeof r === 'object' ? r : {}, int = (v, a, b, d) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : d); s.n = int(o.n, 1, 5, 1); s.map = typeof o.map === 'string' && ok(o.map) ? o.map.slice(0, 40) : ''; s.rule = RULES.some(x => x.id === o.rule) ? o.rule : 'round'; s.goal = GOALS[s.rule].includes(o.goal) ? o.goal : GOALS[s.rule][1]; s.time = TIMES.includes(o.time) ? o.time : 10; s.shield = int(o.shield, 0, 4, 3); s.gear = int(o.gear, 0, 2, 1); s.heal = o.gear == null ? false : o.heal === true; s.dep = o.dep !== false; s.gun = typeof o.gun === 'string' && Object.hasOwn(WBYID, o.gun) ? o.gun : ''; return s; };
const cleanName = (v, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12) : '') || d;

// 裁判：只有主机上有。只管规则，不碰画面和网络。send(给谁, 说什么)，给谁是 null 就是所有人
class Ref {
  constructor(send, now = () => performance.now() / 1000) { this.send = send; this.now = now; this.P = new Map(); this.set = cleanSet({}); this.map = null; this.st = 'lobby'; this.score = [0, 0]; this.gone = new Map(); this.next = 0; this.left = 0; this.no = 0; this.yard = null; this.nid = 0; this.pins = []; this.pinN = 0; this.boss = 0; this.maps = []; }
  // boss 是谁说了算（换设置、开始、请人出去）：平时是主机自己，编号 0。官方服务器上没有主机：自己开的房间（hand）是第一个进来的人，他走了换下一个；常开的房间（auto）谁都不是，人到了自动开
  // ── 人 ──
  view(p) { const { id, name, team, dev, body, k, d, a, dmg, ping, loss, way, via, alive, hp, sh, on, gun, arms, mel } = p; return { id, name, team, dev, body, k, d, a, dmg, ping, loss, way, via, alive, hp, sh, on, gun, arms, mel }; }
  who() { return [...this.P.values()].map(p => this.view(p)); }
  side(t) { return [...this.P.values()].filter(p => p.team === t); }
  get full() { return this.P.size >= this.set.n * 2; }
  full0() { return { k: 'room', st: this.st, set: this.set, map: this.map, P: this.who(), score: this.score, left: this.left, boss: this.boss, ...(this.auto && { auto: 1 }), ...(this.title && { title: this.title }) }; }
  // 有一边没有人
  get apart() { return !this.side(0).length || !this.side(1).length; }
  join(id, m) {
    const apart = this.apart, old = typeof m.uid === 'string' && this.gone.get(m.uid), a = this.side(0).length, b = this.side(1).length, room = t => this.side(t).length < this.set.n, team = old && room(old.team) ? old.team : a <= b && room(0) ? 0 : room(1) ? 1 : 0; if (old) this.gone.delete(m.uid);
    const p = { id, uid: typeof m.uid === 'string' ? m.uid.slice(0, 24) : '', name: this.free(cleanName(m.name, $t`玩家 ${id + 1}`), id), team, dev: ['pad', 'kb', 'touch'].includes(m.dev) ? m.dev : 'kb', body: Object.hasOwn(BODY, m.body) ? m.body : 'mid', gun: '', k: 0, d: 0, a: 0, dmg: 0, ping: 0, loss: 0, way: 0, via: 0, ...(old ? { k: old.k, d: old.d, a: old.a, dmg: old.dmg } : {}), alive: false, hp: 0, sh: 0, on: true, back: 0, hurt: -99, by: new Map(), seat: 0 }; this.P.set(id, p); this.seats(); if (this.hand && this.boss == null) this.boss = id; this.send(id, { ...this.full0(), you: id }); this.tell(); if (this.auto && (this.st === 'lobby' || (this.st === 'play' && apart && !this.apart))) this.begin(); else if (this.st === 'play') { if (this.set.rule === 'tdm') p.back = this.now() + 1; else if (this.lone) this.round(); } return p;
  }
  // 同名的后面加个数字
  free(n, id) { const L = [...this.P.values()].filter(p => p.id !== id).map(p => p.name); let q = n; for (let i = 2; L.includes(q); i++) q = `${n.slice(0, 10)} ${i}`; return q; }
  seats() { for (const t of [0, 1]) this.side(t).forEach((p, i) => { p.seat = i; }); }
  leave(id) {
    const p = this.P.get(id), apart = this.apart; if (!p) return; this.P.delete(id); if (p.uid) this.gone.set(p.uid, p); if (this.gone.size > 40) this.gone.delete(this.gone.keys().next().value); if (this.hand && this.boss === id) this.boss = [...this.P.keys()][0] ?? null; this.seats(); this.tell();
    if (this.auto && !this.P.size) this.st = 'lobby'; else if (this.auto && this.st === 'play' && !apart && this.apart) this.begin(); else if (this.st === 'play') this.check();          // 常开的房间里对手走光了：从头来，一个人先逛着
  }
  tell() { this.send(null, { k: 'who', P: this.who(), score: this.score, boss: this.boss }); }
  // ── 别人说的话 ──
  hear(id, m) {
    const p = this.P.get(id), host = id === this.boss; if (m.k === 'hi') return p ? null : this.join(id, m); if (!p) return;
    if (m.k === 'hit') this.hits(p, m.L); else if (m.k === 'use') this.use(p, m.i | 0); else if (m.k === 'used') this.used(p, m.i | 0); else if (m.k === 'toss') this.toss(p, m); else if (m.k === 'blind') { const T = clamp(+m.T || 0, 0, FLASH.T); if (T && p.alive && this.st === 'play' && this.now() - (p.dazed ?? -9) > .5) { p.dazed = this.now(); this.send(null, { k: 'blind', id: p.id, T, by: m.by | 0 }); } } else if (m.k === 'ping' || m.k === 'unping' || m.k === 'gotit' || m.k === 'chat') this[m.k](p, m); else if (m.k === 'me') { if (m.name) p.name = this.free(cleanName(m.name, p.name), id); if (['pad', 'kb', 'touch'].includes(m.dev)) p.dev = m.dev; if (Object.hasOwn(BODY, m.body)) p.body = m.body; if (m.arms) p.arms = cleanArms(m.arms); if (m.mel) p.mel = cleanMel(m.mel); this.tell(); }
    else if (m.k === 'team' && this.st !== 'play') this.move(p, m.t ? 1 : 0);
    else if (!host) return; else if (m.k === 'set') { if (this.st === 'play') return; const s = cleanSet(m.set); if (s.n * 2 < this.P.size) return; const q = m.map && (this.vet ? this.vet(m.map) : m.map); if (q) this.map = q; this.set = s; for (const t of [0, 1]) while (this.side(t).length > s.n) this.side(t).at(-1).team = 1 - t; this.seats(); this.send(null, { ...this.full0() }); }
    else if (m.k === 'move') { const q = this.P.get(m.id); if (q && this.st !== 'play') this.move(q, 1 - q.team); } else if (m.k === 'kick') { if (m.id !== id && this.P.has(m.id)) this.out?.(m.id, 'kick'); } else if (m.k === 'go') this.begin(); else if (m.k === 'lobby') { this.st = 'lobby'; for (const q of this.P.values()) q.alive = false; this.send(null, this.full0()); }
  }
  move(p, t) { if (p.team === t) return; const L = this.side(t); if (L.length >= this.set.n) { const q = L.at(-1); q.team = p.team; } p.team = t; this.seats(); this.tell(); }
  // ── 开打 ──
  begin() { if (!this.map) return; if (this.auto) this.even(); this.st = 'play'; this.score = [0, 0]; this.no = 0; this.lone = false; this.left = this.set.time * 60; this.t0 = this.now(); this.gone.clear(); this.field(); this.pins = []; for (const p of this.P.values()) Object.assign(p, { k: 0, d: 0, a: 0, dmg: 0, alive: false, back: 0 }); this.send(null, this.full0()); if (this.set.rule === 'round') this.round(); else for (const p of this.P.values()) this.born(p, VS.start); }
  round() { this.no++; this.next = 0; this.pins = []; if (this.yard) this.yard.L.length = this.yard.F.length = 0; this.lone = !this.side(0).length || !this.side(1).length; this.send(null, { k: 'round', no: this.no, score: this.score }); for (const p of this.P.values()) this.born(p, this.lone ? 0 : VS.start); }
  born(p, wait = 0) {
    const s = this.set, duel = s.n === 1, foes = this.side(1 - p.team).filter(q => q.alive && q.at); let best = p.seat, far = -1; const n = (p.team && this.map.spawns2 || this.map.spawns).length; if (s.rule === 'tdm' && !duel && !wait) for (let i = 0; i < n; i++) { const q = spawnOf(this.map, p.team, i), d = Math.min(99, ...foes.map(f => Math.hypot(f.at[0] - q[0], f.at[1] - q[1]))) + Math.random() * 3; if (d > far) { far = d; best = i; } }
    const [x, z, yaw, y] = spawnOf(this.map, p.team, best, duel); Object.assign(p, { alive: true, hp: 100, sh: SHIELDS[s.shield].v, back: 0, hurt: -99, at: [x, z], pos: null, ...packOf(s.gear), wait: [0, 0, 0], use: null, burn: null }); p.by.clear(); this.send(null, { k: 'spawn', id: p.id, x, z, yaw, ...(y != null ? { y } : {}), wait });
  }
  // 打中了。开枪的人说打中就算，只查合不合理：两边都在场、是对手、伤害没有大得离谱
  hits(p, L) {
    if (this.st !== 'play' || this.next || !Array.isArray(L)) return; const now = this.now(); if (!p.alive && now - (p.fell ?? -9) > VS.ghost + Math.min(.5, (p.ping || 0) / 1000)) return;          // 离得远的人，倒下的消息到得晚，多等他一会儿
    for (const h of L.slice(0, 12)) { const q = h && this.P.get(h.to), d = h && Number.isFinite(h.d) ? clamp(Math.round(h.d), 0, VS.top) : 0; if (!q || !d || !q.alive || q.team === p.team) continue; this.harm(q, p, d, h.w === 'fist' || Object.hasOwn(WBYID, h.w) ? h.w : '', { h: !!h.h, n: h.n | 0 }); }
  }
  // 扣血：先扣护盾。at 是从哪边来的（投掷物），打的人自己也可能被自己炸到
  harm(q, p, d, w, { h = false, n = 0, at } = {}) {
    if (this.next || !q.alive || this.st !== 'play') return; const now = this.now(), a = Math.min(q.sh, d), real = Math.min(d, q.sh + q.hp); q.sh -= a; q.hp = Math.max(0, q.hp - (d - a)); q.hurt = now; const own = p === q; if (!own) q.by.set(p.id, now); const v = Math.max(1, Math.round(real)); if (!own) p.dmg += v;
    this.send(null, { k: 'hurt', to: q.id, by: p.id, d: v, sh: Math.ceil(q.sh), hp: Math.ceil(q.hp), h, w, n, ...(at ? { at: at.map(Math.round) } : {}) }); if (q.hp <= 0) this.kill(q, p, w, h);
  }
  kill(q, p, w, h) {
    const now = this.now(); if (p === q) { const [id] = [...q.by].filter(([id, t]) => now - t < VS.assist && this.P.has(id)).sort((a, b) => b[1] - a[1])[0] || []; if (id != null) p = this.P.get(id); } const own = p === q, as = [...q.by].filter(([id, t]) => id !== p.id && now - t < VS.assist && this.P.has(id)).map(([id]) => id); q.alive = false; q.use = q.burn = null; q.fell = now; q.d++; if (!own) p.k++; for (const id of as) this.P.get(id).a++; if (this.set.rule === 'tdm') { this.score[own ? 1 - q.team : p.team]++; q.back = now + VS.again; } this.send(null, { k: 'kill', to: q.id, by: p.id, w, h, as, score: this.score, back: this.set.rule === 'tdm' ? VS.again : 0 }); this.check();
  }
  // ── 治疗 ──
  use(p, i) {
    if (i < 0) { if (p.use) { p.use = null; this.send(null, { k: 'use', id: p.id, i: -1 }); } return; } const h = HEALS[i]; if (!h || this.st !== 'play' || !p.alive || this.next || !(p.bag?.[i] > 0) || !useful(h, p.hp, p.sh, SHIELDS[this.set.shield].v)) return this.send(p.id, { k: 'use', id: p.id, i: -1, no: true });
    p.use = { i, t: this.now() }; this.send(null, { k: 'use', id: p.id, i });
  }
  // 说用完了：看看时间够不够。路上有快有慢，允许差一点点
  used(p, i) {
    const h = HEALS[i], u = p.use; if (!h || !u || u.i !== i || !p.alive || this.next || this.now() - u.t < h.t - GEAR.tol) return this.send(p.id, { k: 'use', id: p.id, i: -1, no: true, sh: Math.round(p.sh), hp: Math.round(p.hp), bag: p.bag }); p.use = null; if (this.set.gear < 2) p.bag[i]--;
    [p.hp, p.sh] = cured(h, p.hp, p.sh, SHIELDS[this.set.shield].v); this.send(null, { k: 'cure', id: p.id, i, sh: Math.round(p.sh), hp: Math.round(p.hp), n: p.bag[i] });
  }
  // ── 投掷物 ──
  field() {
    this.yard = null; if (!this.set.gear || !this.map) return; const Y = this.yard = yardOf(this.map); this.flown = this.now();
    Y.onHit = (q, dx, dy, dz) => {          // 飞的路上碰到人：对手挨一下，电弧镖粘上去；队友和刚出手的自己只会弹开
      let b = null, u = 2; for (const m of this.P.values()) { if (!m.alive || !m.pos || (m.id === q.by && q.t < .4) || q.met?.has(m.id)) continue; const s = m.pos, t = segCapsule(q.x, q.y, q.z, dx, dy, dz, [s.x, s.y + 14, s.z, s.x, s.y + 60 - 24 * s.c, s.z, 15], 0, 2.5); if (t < u) { u = t; b = m; } } if (!b) return null; (q.met ||= new Set()).add(b.id); const p = this.P.get(q.by), foe = b.team !== q.team, N = q.N;
      if (foe && p && N.hit) this.harm(b, p, N.hit + (N.stick || 0), N.id, { at: [q.x, q.z] }); if (N.stick && foe) { const o = [q.x + dx * u - b.pos.x, q.y + dy * u - b.pos.y, q.z + dz * u - b.pos.z].map(v => Math.round(v * 10) / 10); this.send(null, { k: 'stick', n: q.id, to: b.id, o }); return { stuck: { to: b.id, at: () => [b.pos.x + o[0], b.pos.y + o[1], b.pos.z + o[2]] } }; } return { u };
    };
    Y.onKnock = q => { const r = L => L.map(v => Math.round(v * 10) / 10); this.send(null, { k: 'knock', n: q.id, t: Math.round(q.t * 1000) / 1000, p: r([q.x, q.y, q.z]), v: r([q.vx, q.vy, q.vz]) }); };
    Y.onLand = q => {
      q.gone = true; const p = this.P.get(q.by), N = q.N, at = [q.x, q.y, q.z], c = at.map(v => Math.round(v * 10) / 10); if (N.id === 'fire') { const S = Y.spread(q.x + q.n[0] * 3, q.y, q.z + q.n[2] * 3, q.dir); Y.F.push({ id: q.id, by: q.by, team: q.team, S, t: 0, next: FIRE.warm }); this.send(null, { k: 'fire', n: q.id, by: q.by, S: S.map(s => s.map(Math.round)) }); return; }
      if (N.id === 'smoke') { this.send(null, { k: 'smoke', n: q.id, by: q.by, at: c }); return; }
      const L = []; if (N.dmg && !this.next) for (const m of this.P.values()) if (m.alive && m.pos && (m.team !== q.team || m.id === q.by)) { const [d, k] = Y.blast(N, ...at, { ...m.pos, h: 72 - 25 * m.pos.c }); if (d) L.push([m, d, Math.round(k * 100) / 100]); } this.send(null, { k: 'boom', n: q.id, by: q.by, i: q.i, at: c, L: L.map(([m, , k]) => [m.id, k]) }); if (p) for (const [m, d] of L) this.harm(m, p, d, N.id, { at: [q.x, q.z] });
    };
  }
  toss(p, m) {
    const i = m.i | 0, N = NADES[i], ok = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite); if (!N || !this.yard || this.st !== 'play' || this.next || !p.alive || !(p.nade?.[i] > 0) || !ok(m.p) || !ok(m.v)) return this.send(p.id, { k: 'toss', no: true, c: m.c, i, n: 0 });
    let a = m.p, v = m.v; const l = Math.hypot(...v), s = p.pos; if (l > N.v * 1.05) v = v.map(q => q * N.v / l); if (s && Math.hypot(a[0] - s.x, a[1] - s.y - 50, a[2] - s.z) > GEAR.reach) a = [s.x, s.y + 55 - 22 * s.c, s.z]; p.nade[i]--; if (this.set.gear > 1) p.wait[i] = this.now() + GEAR.back; if (p.use) this.use(p, -1);
    const id = ++this.nid; this.yard.toss(i, a, v, { id, by: p.id, team: p.team }); this.send(null, { k: 'toss', n: id, by: p.id, i, p: a, v, c: m.c });
  }
  // 往前走一点：飞着的、烧着的。主机的画面每一帧叫一次；切到别的标签页时，靠每 0.1 秒的那一次
  fly() {
    const Y = this.yard, now = this.now(); if (!Y || this.st !== 'play') return; const dt = Math.min(.3, now - this.flown); this.flown = now; Y.step(dt);
    for (const f of Y.F) while (f.t >= f.next) { f.next += FIRE.each; const by = this.P.get(f.by); if (!by) break; for (const m of [...this.P.values()]) if (m.alive && m.pos && (m.team !== f.team || m.id === f.by) && Y.burning(f, { ...m.pos, h: 72 - 25 * m.pos.c })) { const at = [f.S[0][0], f.S[0][2]]; m.burn ||= { by: f.by, n: FIRE.ticks, t: now + FIRE.burnT / FIRE.ticks, at }; this.harm(m, by, FIRE.dmg, 'fire', { at }); } }
    for (const m of [...this.P.values()]) { while (m.burn && m.alive && now >= m.burn.t) { const b = m.burn, by = this.P.get(b.by); if (!by) { m.burn = null; break; } b.t += FIRE.burnT / FIRE.ticks; b.n--; if (!b.n) m.burn = null; this.harm(m, by, b.n % 2 ? 3 : 4, 'fire', { at: b.at }); } if (m.wait) for (let i = 0; i < NADES.length; i++) if (m.wait[i] && now >= m.wait[i]) { m.wait[i] = 0; m.nade[i] = 1; this.send(m.id, { k: 'nade', i, n: 1 }); } }
  }
  // 有没有分出胜负
  check() {
    if (this.st !== 'play') return; const s = this.set; if (s.rule === 'tdm') { const t = this.score.findIndex(v => v >= s.goal); if (t >= 0) this.over(t); return; } if (this.next || this.lone) { if (!this.next && this.lone && this.side(0).length && this.side(1).length) this.round(); return; }
    const live = [0, 1].map(t => this.side(t).filter(p => p.alive).length); if (live[0] && live[1]) return; const t = live[0] ? 0 : live[1] ? 1 : -1; if (t >= 0) this.score[t]++; if (t >= 0 && this.score[t] >= s.goal) return this.over(t); this.next = this.now() + VS.gap; this.send(null, { k: 'won', t, score: this.score });
  }
  over(t) { this.st = 'end'; if (this.auto) this.again = this.now() + VS.rest; this.send(null, { k: 'over', t, score: this.score, P: this.who(), ...(this.auto && { next: VS.rest }) }); }
  // 常开的房间：两边差两个人以上就把后来的挪过去；换下一张地图接着开
  even() { for (;;) { const [a, b] = [this.side(0), this.side(1)]; if (Math.abs(a.length - b.length) < 2) break; const L = a.length > b.length ? a : b; L.at(-1).team = 1 - L[0].team; } this.seats(); }
  turn() { const L = this.maps; if (L.length > 1) { this.map = L[(L.indexOf(this.map) + 1) % L.length]; this.set = { ...this.set, map: this.map.id }; } this.begin(); }
  // 主机隔一会儿叫一次：重生、回血、时间
  tick() {
    const now = this.now(), s = this.set; if (this.pung && now - (this.told ?? 0) > 2) { this.told = now; this.pung = false; this.tell(); } if (this.auto && this.st === 'end' && now >= this.again) return this.turn(); if (this.auto && this.out) for (const p of [...this.P.values()]) if (now - (p.act ??= now) > IDLE9) this.out(p.id, 'idle'); if (this.st !== 'play') return; const dt = Math.min(1, now - (this.last ?? now)); this.last = now; for (const p of this.P.values()) if (!p.alive && p.back && now >= p.back) this.born(p); if (this.next && now >= this.next) this.round();
    this.fly(); if (s.heal) { const L = []; for (const p of this.P.values()) if (p.alive && now - p.hurt > VS.calm && (p.hp < 100 || p.sh < SHIELDS[s.shield].v)) { let v = VS.heal * dt; const a = Math.min(100 - p.hp, v); p.hp += a; v -= a; p.sh = Math.min(SHIELDS[s.shield].v, p.sh + v); L.push([p.id, Math.round(p.sh), Math.round(p.hp)]); } if (L.length) this.send(null, { k: 'heal', L }); }
    if (s.time) { const was = this.left; this.left = Math.max(0, s.time * 60 - (now - this.t0)); if (Math.ceil(was / 5) !== Math.ceil(this.left / 5)) this.send(null, { k: 'time', left: this.left }); if (this.left <= 0 && was > 0) this.over(this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1); }
  }
}

// 隔一会儿叫一次。放在后台线程里，主机切到别的标签页时也不会变慢；开不了后台线程就用普通的。返回停下来的方法
function ticker(f, ms) { try { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = f; let t = 0; w.onerror = () => { t ||= setInterval(f, ms); }; return () => { w.terminate(); clearInterval(t); URL.revokeObjectURL(u); }; } catch { const t = setInterval(f, ms); return () => clearInterval(t); } }

Object.assign(Ref.prototype, Pinner);          // 标点那几样在 guide.js
// 房间。自己开的带着裁判，加入别人的就只有一条连到主机的线。界面和对局都从这里拿数据
class Room {
  constructor(o) { Object.assign(this, { host: false, code: '', st: 'lobby', me: -1, P: new Map(), set: cleanSet({}), map: null, score: [0, 0], left: 0, leftAt: 0, feed: [], on: false, links: new Map(), bytes: 0, boss: 0, auto: false, title: '', srv: false, onChange: () => {}, onSay: () => {}, onEnd: () => {}, ...o }); }
  get mine() { return this.P.get(this.me); }
  // 这间房是不是我说了算
  get lead() { return this.me === this.boss; }
  get names() { return [...this.P.values()].sort((a, b) => b.k - a.k || a.d - b.d || b.dmg - a.dmg || a.id - b.id); }
  side(t) { return this.names.filter(p => p.team === t); }
  // 还剩多少时间，两次报时之间自己接着数
  get clock() { return this.st === 'play' ? Math.max(0, this.left - (performance.now() - this.leftAt) / 1000) : this.left; }
  // ── 开房间 ──
  static open(hi, set, map, o = {}) {
    const R = new Room({ host: true, code: o.code || roomCode(), relay: o.relay || null, ways: o.ways }), send = (id, m) => { if (id == null || id === 0) { const c = structuredClone(m); queueMicrotask(() => R.hear(c)); } if (id !== 0) for (const [k, l] of R.links) if (id == null || k === id) l.say(m); }; R.stun = o.stun || ROOM.stun; R.ref = new Ref(send, o.now); R.dep = new Deputy(R); R.ref.set = cleanSet(set); R.ref.map = map; R.ref.hear(0, { k: 'hi', ...hi });
    R.door = o.door || new Door(R.code, { ...o, stun: R.ice() }); R.door.full = () => (R.ref.full ? 'full' : ''); R.door.onState = () => R.onChange(); R.door.onLink = l => R.guest(l); R.door.start?.();
    // 切到别的标签页时，浏览器一秒只叫一次，对局会变慢但不会断；收到别人的位置时也顺便看一眼
    R.timer = ticker(() => { R.ref.tick(); R.beat(); }, 100); return R;
  }
  // 官方服务器上的一间房：没有主机这个人。wire 是怎么把连上来的一条线包起来，别的见 server/main.mjs
  static serve({ code, set, map, maps = [], title = '', auto = false, wire }) {
    const R = new Room({ host: true, code, stun: [], mk: wire }), F = R.ref = new Ref((id, m) => { for (const [k, l] of [...R.links]) if (id == null || k === id) l.say(m); }); R.dep = new Deputy(R); R.door = { up: 1, close() {} };
    Object.assign(F, { boss: null, hand: !auto, auto, maps, title, set: cleanSet(set), map, vet: m => { const r = vetArena(rawArena(m)); return r.bad.length ? null : r.map; }, out: (id, why) => R.kick(id, why) }); if (auto) F.set.dep = false; return R;          // 常开的房间里都是生人，不让他们的电脑互相连
  }
  // 找路用的服务器：公共的，加上自己租的中转
  ice() { return this.relay ? [...this.stun, relayIce(this.relay)] : this.stun; }
  guest(raw) {
    const l = this.mk ? this.mk(raw) : new Wire(raw, { stun: this.stun, relay: this.relay, ways: this.ways }); let id = 1; while (this.links.has(id)) id++; let hi = false; if (this.ref.full) { l.say({ k: 'bye', why: 'full' }); setTimeout(() => l.drop(), 600); return; } this.links.set(id, l); this.trails?.delete(id); l.id = id;
    l.onMsg = m => { if (typeof m.k !== 'string') return; if (m.k === 'peer') return this.dep.pass(id, m); if (m.k === 'hi') { if (hi) return; hi = true; } this.ref.hear(id, m); }; l.onHop = (a, b) => this.dep.lane(id, a)?.take(b); l.onHopSay = (a, t) => this.dep.lane(id, a)?.read(t); l.onFast = v => { if (v.getUint8(0) === PK.me) for (const s of readStates(v)) this.relayed(id, s); }; l.onLines = () => this.onChange();
    l.onDown = () => { this.links.delete(id); this.dep.left(id); this.ref.leave(id); }; setTimeout(() => { if (!hi) l.drop(); }, 6000);
  }
  // ── 位置。每个人最近几份都留着：发的时候带上前面几份，路上丢了一两包，下一包就补回来 ──
  relayed(id, [u, s]) { const T = this.trail(id); if (T.last != null && !(s.t - T.last << 16 >> 16 > 0)) return; T.last = s.t; u[0] = s.id = id; T.add(u); if (id) this.game?.state(s); const p = this.ref.P.get(id); if (p?.alive) { p.at = [s.x / M, -s.z / M - AR.at]; p.pos = { x: s.x, y: s.y, z: s.z, c: s.c }; } if (p && this.ref.auto) { const w = p.was; if (!w || Math.hypot(s.x - w[0], s.z - w[1]) > 12 || Math.abs(wrap180(s.yaw - w[2])) > 3) { p.was = [s.x, s.z, s.yaw]; p.act = this.ref.now(); } } (this.pack ||= new Set()).add(id); const now = performance.now(), gap = this.links.size > 3 ? 12 : 5; if (this.links.size < 2 || now - (this.packAt || 0) > gap) this.flush(); else this.pend ||= setTimeout(() => this.flush(), gap); }
  trail(id) { const L = this.trails ||= new Map(); if (!L.has(id)) L.set(id, new Trail()); return L.get(id); }
  flush() {
    clearTimeout(this.pend); this.pend = 0; this.packAt = performance.now(); const Q = this.pack; if (!Q?.size) return; this.pack = new Set(); for (const [id, l] of this.links) { if (!l.up) continue; const k = Trail.extra(l.g, this.links.size), L = []; for (const q of Q) if (q !== id && (q === 0 || this.links.has(q))) L.push(...this.trail(q).pick(k)); if (L.length) l.push(packStates(PK.all, L)); }
  }
  // 太久没有动静的当掉线。每秒把各人的延迟、丢包告诉大家
  beat() {
    const t = performance.now(); for (const l of [...this.links.values()]) { if (t - l.seen > ROOM.dead) l.drop(); else l.beat(); } if (t - (this.toldAt || 0) < 1000) return; this.toldAt = t; let ch = false; for (const [id, l] of this.links) { const p = this.ref.P.get(id); if (!p) continue; const v = [clamp(l.ping, 0, 999), lossPct(l.g?.worst ?? 0), l.kind, l.via || 0]; if (v[0] !== p.ping || v[1] !== p.loss || v[2] !== p.way || v[3] !== p.via) { [p.ping, p.loss, p.way, p.via] = v; ch = true; } } if (ch) this.ref.pung = true; this.dep.plan();
  }
  // ── 加入 ──
  static async join(hi, code, o = {}) {
    const R = new Room({ code, relay: o.knock?.srv ? null : o.relay || null, stun: o.stun || ROOM.stun, srv: !!o.knock?.srv }), k = R.knock = o.knock || new Knock(code, { ...o, stun: R.ice() }); k.onFound = () => { R.found = true; R.onChange(); }; k.onState = () => R.onChange(); const raw = await k.go(); if (k.srv) R.code = k.code; const l = R.link = new Wire(raw, { first: true, stun: R.stun, relay: R.relay, ways: k.ways || o.ways, ...(k.srv && { soon: 60 }) }); l.onMsg = m => R.hear(m); l.onDown = () => R.close('lost'); l.onLines = () => R.onChange(); l.onFast = v => { if (v.getUint8(0) === PK.all) for (const [, s] of readStates(v)) R.game?.state(s); };
    R.peers = new Peers(R); if (o.mk) R.peers.mk = o.mk; R.say({ k: 'hi', ...hi }); R.timer = setInterval(() => { if (performance.now() - l.seen > ROOM.dead) l.drop(); }, 1000); return R;
  }
  say(m) { if (this.host) this.ref.hear(0, m); else this.link?.say(m); }
  kick(id, why = 'kick') { if (!this.host) return this.say({ k: 'kick', id }); const l = this.links.get(id); if (!l) return; l.say({ k: 'bye', why }); setTimeout(() => l.drop(), 600); }
  push(b) { const u = new Uint8Array(b.slice(1)); if (this.host) return this.relayed(0, [u, readState(new DataView(u.buffer), 0)]); const T = this.trail(0), l = this.link; T.add(u); if (!l) return; const s = packStates(PK.me, T.pick(Trail.extra(l.g, 1))); l.push(s); this.peers?.share(s); }
  // ── 裁判说的话。先记下来，再交给对局和界面 ──
  hear(m) {
    if (this.st === 'closed' || !m || typeof m.k !== 'string') return; const list = L => { this.P = new Map((Array.isArray(L) ? L : []).slice(0, 10).map(p => [p.id, p])); this.game?.crowd(); };
    if (m.boss !== undefined) this.boss = m.boss; if (m.k === 'room') { this.auto = !!m.auto; this.title = typeof m.title === 'string' ? m.title.slice(0, 40) : ''; if (m.you != null) this.me = m.you; const start = m.st === 'play' && (this.st !== 'play' || m.you != null || !this.game); this.set = cleanSet(m.set); this.map = m.map && (this.host ? m.map : vetArena(rawArena(m.map)).map); this.score = m.score; this.st = m.st; this.setTime(m.left); this.on = this.st === 'play'; list(m.P); if (start) { this.feed = []; this.onSay({ k: 'start' }); } else if (m.st === 'lobby') this.onSay({ k: 'lobby' }); }
    else if (m.k === 'peer') { this.peers?.hear(m); return; } else if (m.k === 'chat') return this.onSay(m); else if (m.k === 'who') { list(m.P); if (m.score) this.score = m.score; } else if (m.k === 'time') this.setTime(m.left); else if (m.k === 'bye') return this.close(m.why || 'closed');
    else { const p = this.P.get(m.to ?? m.id), q = this.P.get(m.by); if (m.score) this.score = m.score; if (m.k === 'spawn' && p) Object.assign(p, { alive: true, hp: 100, sh: SHIELDS[this.set.shield].v }); else if (m.k === 'cure' && p) { p.sh = m.sh; p.hp = m.hp; } else if (m.k === 'hurt' && p) { p.sh = m.sh; p.hp = m.hp; if (q && q !== p) q.dmg += m.d; } else if (m.k === 'kill' && p) { p.alive = false; p.hp = p.sh = 0; p.d++; if (q && q !== p) q.k++; for (const id of m.as || []) { const a = this.P.get(id); if (a) a.a++; } this.feed.push({ t: performance.now(), a: q === p ? '' : q?.name || '?', at: q?.team, b: p.name, bt: p.team, w: m.w, h: m.h, me: m.by === this.me || m.to === this.me }); if (this.feed.length > 6) this.feed.shift(); } else if (m.k === 'over') { this.st = 'end'; this.on = false; this.win = m.t; this.nextAt = m.next ? performance.now() + m.next * 1000 : 0; list(m.P); } this.game?.hear(m); this.onSay(m); }
    this.onChange();
  }
  setTime(v) { this.left = Number.isFinite(v) ? v : 0; this.leftAt = performance.now(); }
  close(why = '') { if (this.st === 'closed') return; this.st = 'closed'; this.on = false; if (this.host) this.timer(); else clearInterval(this.timer); clearTimeout(this.pend); if (this.host) { for (const l of this.links.values()) { l.say({ k: 'bye', why: 'closed' }); setTimeout(() => l.drop(), 600); } this.door.close?.(); } else { this.peers?.close(); this.knock?.stop(); const l = this.link; if (l) { l.onDown = () => {}; l.drop(); } } this.onEnd(why); }
}
