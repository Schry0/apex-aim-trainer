// ───────────────────────── 房间：主机当裁判，算血、算分、管重生；其他人把动作和命中发过来 ─────────────────────────
const RULES = [{ id: 'tdm', n: '抢人头', d: '倒下 3 秒后重生，先拿到规定人头数的队赢。' }, { id: 'round', n: '回合制', d: '每回合一条命，一队全倒下就结束，先赢够回合的队赢。' }], GOALS = { tdm: [10, 20, 30, 50], round: [3, 5, 7, 10] }, TIMES = [0, 5, 10, 15];
const VS = { again: 3, start: 3, gap: 3.2, calm: 5, heal: 25, assist: 8, ghost: .35, top: 260 };          // 几秒重生；开局倒数；两回合之间；多久没挨打开始回血、每秒回多少；多久以内打过算助攻；倒下以后多久内的命中还算数；一次命中最多多少伤害
const SET0 = { n: 1, map: '', rule: 'round', goal: 5, time: 10, shield: 3, heal: true, gun: '' };
const cleanSet = (r, ok = () => true) => { const s = { ...SET0 }, o = r && typeof r === 'object' ? r : {}, int = (v, a, b, d) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : d); s.n = int(o.n, 1, 5, 1); s.map = typeof o.map === 'string' && ok(o.map) ? o.map.slice(0, 40) : ''; s.rule = RULES.some(x => x.id === o.rule) ? o.rule : 'round'; s.goal = GOALS[s.rule].includes(o.goal) ? o.goal : GOALS[s.rule][1]; s.time = TIMES.includes(o.time) ? o.time : 10; s.shield = int(o.shield, 0, 4, 3); s.heal = o.heal !== false; s.gun = typeof o.gun === 'string' && Object.hasOwn(WBYID, o.gun) ? o.gun : ''; return s; };
const cleanName = (v, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12) : '') || d;

// 裁判：只有主机上有。只管规则，不碰画面和网络。send(给谁, 说什么)，给谁是 null 就是所有人
class Ref {
  constructor(send, now = () => performance.now() / 1000) { this.send = send; this.now = now; this.P = new Map(); this.set = cleanSet({}); this.map = null; this.st = 'lobby'; this.score = [0, 0]; this.gone = new Map(); this.next = 0; this.left = 0; this.no = 0; }
  // ── 人 ──
  view(p) { const { id, name, team, dev, body, k, d, a, dmg, ping, alive, hp, sh, on, gun } = p; return { id, name, team, dev, body, k, d, a, dmg, ping, alive, hp, sh, on, gun }; }
  who() { return [...this.P.values()].map(p => this.view(p)); }
  side(t) { return [...this.P.values()].filter(p => p.team === t); }
  get full() { return this.P.size >= this.set.n * 2; }
  full0() { return { k: 'room', st: this.st, set: this.set, map: this.map, P: this.who(), score: this.score, left: this.left }; }
  join(id, m) {
    const old = typeof m.uid === 'string' && this.gone.get(m.uid), a = this.side(0).length, b = this.side(1).length, room = t => this.side(t).length < this.set.n, team = old && room(old.team) ? old.team : a <= b && room(0) ? 0 : room(1) ? 1 : 0; if (old) this.gone.delete(m.uid);
    const p = { id, uid: typeof m.uid === 'string' ? m.uid.slice(0, 24) : '', name: this.free(cleanName(m.name, $t`玩家 ${id + 1}`), id), team, dev: ['pad', 'kb', 'touch'].includes(m.dev) ? m.dev : 'kb', body: Object.hasOwn(BODY, m.body) ? m.body : 'mid', gun: '', k: 0, d: 0, a: 0, dmg: 0, ping: 0, ...(old ? { k: old.k, d: old.d, a: old.a, dmg: old.dmg } : {}), alive: false, hp: 0, sh: 0, on: true, back: 0, hurt: -99, by: new Map(), seat: 0 }; this.P.set(id, p); this.seats(); this.send(id, { ...this.full0(), you: id }); this.tell(); if (this.st === 'play') { if (this.set.rule === 'tdm') p.back = this.now() + 1; else if (this.lone) this.round(); } return p;
  }
  // 同名的后面加个数字
  free(n, id) { const L = [...this.P.values()].filter(p => p.id !== id).map(p => p.name); let q = n; for (let i = 2; L.includes(q); i++) q = `${n.slice(0, 10)} ${i}`; return q; }
  seats() { for (const t of [0, 1]) this.side(t).forEach((p, i) => { p.seat = i; }); }
  leave(id) { const p = this.P.get(id); if (!p) return; this.P.delete(id); if (p.uid) this.gone.set(p.uid, p); this.seats(); this.tell(); if (this.st === 'play') this.check(); }
  tell() { this.send(null, { k: 'who', P: this.who(), score: this.score }); }
  // ── 别人说的话。id 0 是主机自己 ──
  hear(id, m) {
    const p = this.P.get(id), host = id === 0; if (m.k === 'hi') return p ? null : this.join(id, m); if (!p) return;
    if (m.k === 'hit') this.hits(p, m.L); else if (m.k === 'me') { if (m.name) p.name = this.free(cleanName(m.name, p.name), id); if (['pad', 'kb', 'touch'].includes(m.dev)) p.dev = m.dev; if (Object.hasOwn(BODY, m.body)) p.body = m.body; this.tell(); }
    else if (m.k === 'team' && this.st !== 'play') this.move(p, m.t ? 1 : 0); else if (m.k === 'ping' && Number.isFinite(m.v)) { p.ping = clamp(Math.round(m.v), 0, 999); this.pung = true; }
    else if (!host) return; else if (m.k === 'set') { if (this.st === 'play') return; const s = cleanSet(m.set); if (s.n * 2 < this.P.size) return; this.set = s; if (m.map) this.map = m.map; for (const t of [0, 1]) while (this.side(t).length > s.n) this.side(t).at(-1).team = 1 - t; this.seats(); this.send(null, { ...this.full0() }); }
    else if (m.k === 'move') { const q = this.P.get(m.id); if (q && this.st !== 'play') this.move(q, 1 - q.team); } else if (m.k === 'go') this.begin(); else if (m.k === 'lobby') { this.st = 'lobby'; for (const q of this.P.values()) q.alive = false; this.send(null, this.full0()); }
  }
  move(p, t) { if (p.team === t) return; const L = this.side(t); if (L.length >= this.set.n) { const q = L.at(-1); q.team = p.team; } p.team = t; this.seats(); this.tell(); }
  // ── 开打 ──
  begin() { if (!this.map) return; this.st = 'play'; this.score = [0, 0]; this.no = 0; this.lone = false; this.left = this.set.time * 60; this.t0 = this.now(); this.gone.clear(); for (const p of this.P.values()) Object.assign(p, { k: 0, d: 0, a: 0, dmg: 0, alive: false, back: 0 }); this.send(null, this.full0()); if (this.set.rule === 'round') this.round(); else for (const p of this.P.values()) this.born(p, VS.start); }
  round() { this.no++; this.next = 0; this.lone = !this.side(0).length || !this.side(1).length; this.send(null, { k: 'round', no: this.no, score: this.score }); for (const p of this.P.values()) this.born(p, this.lone ? 0 : VS.start); }
  born(p, wait = 0) {
    const s = this.set, duel = s.n === 1, foes = this.side(1 - p.team).filter(q => q.alive && q.at); let best = p.seat, far = -1; if (s.rule === 'tdm' && !duel && !wait) for (let i = 0; i < 5; i++) { const q = spawnOf(this.map, p.team, i), d = Math.min(99, ...foes.map(f => Math.hypot(f.at[0] - q[0], f.at[1] - q[1]))) + Math.random() * 3; if (d > far) { far = d; best = i; } }
    const [x, z, yaw] = spawnOf(this.map, p.team, best, duel); Object.assign(p, { alive: true, hp: 100, sh: SHIELDS[s.shield].v, back: 0, hurt: -99, at: [x, z] }); p.by.clear(); this.send(null, { k: 'spawn', id: p.id, x, z, yaw, wait });
  }
  // 打中了。开枪的人说打中就算，只查合不合理：两边都在场、是对手、伤害没有大得离谱
  hits(p, L) {
    if (this.st !== 'play' || this.next || !Array.isArray(L)) return; const now = this.now(); if (!p.alive && now - (p.fell ?? -9) > VS.ghost) return;
    for (const h of L.slice(0, 12)) {
      const q = h && this.P.get(h.to), d = h && Number.isFinite(h.d) ? clamp(Math.round(h.d), 0, VS.top) : 0; if (!q || !d || !q.alive || q.team === p.team) continue; const a = Math.min(q.sh, d), real = Math.min(d, q.sh + q.hp); q.sh -= a; q.hp = Math.max(0, q.hp - (d - a)); q.hurt = now; q.by.set(p.id, now); const n = Math.max(1, Math.round(real)); p.dmg += n;
      const w = h.w === 'fist' || Object.hasOwn(WBYID, h.w) ? h.w : ''; this.send(null, { k: 'hurt', to: q.id, by: p.id, d: n, sh: Math.ceil(q.sh), hp: Math.ceil(q.hp), h: !!h.h, w, n: h.n | 0 }); if (q.hp <= 0) this.kill(q, p, w, !!h.h);
    }
  }
  kill(q, p, w, h) {
    const now = this.now(), as = [...q.by].filter(([id, t]) => id !== p.id && now - t < VS.assist && this.P.has(id)).map(([id]) => id); q.alive = false; q.fell = now; q.d++; p.k++; for (const id of as) this.P.get(id).a++; if (this.set.rule === 'tdm') { this.score[p.team]++; q.back = now + VS.again; } this.send(null, { k: 'kill', to: q.id, by: p.id, w, h, as, score: this.score, back: this.set.rule === 'tdm' ? VS.again : 0 }); this.check();
  }
  // 有没有分出胜负
  check() {
    if (this.st !== 'play') return; const s = this.set; if (s.rule === 'tdm') { const t = this.score.findIndex(v => v >= s.goal); if (t >= 0) this.over(t); return; } if (this.next || this.lone) { if (!this.next && this.lone && this.side(0).length && this.side(1).length) this.round(); return; }
    const live = [0, 1].map(t => this.side(t).filter(p => p.alive).length); if (live[0] && live[1]) return; const t = live[0] ? 0 : live[1] ? 1 : -1; if (t >= 0) this.score[t]++; if (t >= 0 && this.score[t] >= s.goal) return this.over(t); this.next = this.now() + VS.gap; this.send(null, { k: 'won', t, score: this.score });
  }
  over(t) { this.st = 'end'; this.send(null, { k: 'over', t, score: this.score, P: this.who() }); }
  // 主机隔一会儿叫一次：重生、回血、时间
  tick() {
    const now = this.now(), s = this.set; if (this.pung && now - (this.told ?? 0) > 2) { this.told = now; this.pung = false; this.tell(); } if (this.st !== 'play') return; const dt = Math.min(1, now - (this.last ?? now)); this.last = now; for (const p of this.P.values()) if (!p.alive && p.back && now >= p.back) this.born(p); if (this.next && now >= this.next) this.round();
    if (s.heal) { const L = []; for (const p of this.P.values()) if (p.alive && now - p.hurt > VS.calm && (p.hp < 100 || p.sh < SHIELDS[s.shield].v)) { let v = VS.heal * dt; const a = Math.min(100 - p.hp, v); p.hp += a; v -= a; p.sh = Math.min(SHIELDS[s.shield].v, p.sh + v); L.push([p.id, Math.round(p.sh), Math.round(p.hp)]); } if (L.length) this.send(null, { k: 'heal', L }); }
    if (s.time) { const was = this.left; this.left = Math.max(0, s.time * 60 - (now - this.t0)); if (Math.ceil(was / 5) !== Math.ceil(this.left / 5)) this.send(null, { k: 'time', left: this.left }); if (this.left <= 0 && was > 0) this.over(this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1); }
  }
}

// 隔一会儿叫一次。放在后台线程里，主机切到别的标签页时也不会变慢；开不了后台线程就用普通的。返回停下来的方法
function ticker(f, ms) { try { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = f; let t = 0; w.onerror = () => { t ||= setInterval(f, ms); }; return () => { w.terminate(); clearInterval(t); URL.revokeObjectURL(u); }; } catch { const t = setInterval(f, ms); return () => clearInterval(t); } }

// 房间。自己开的带着裁判，加入别人的就只有一条连到主机的线。界面和对局都从这里拿数据
class Room {
  constructor(o) { Object.assign(this, { host: false, code: '', st: 'lobby', me: -1, P: new Map(), set: cleanSet({}), map: null, score: [0, 0], left: 0, leftAt: 0, feed: [], on: false, links: new Map(), bytes: 0, onChange: () => {}, onSay: () => {}, onEnd: () => {}, ...o }); }
  get mine() { return this.P.get(this.me); }
  get names() { return [...this.P.values()].sort((a, b) => b.k - a.k || a.d - b.d || b.dmg - a.dmg || a.id - b.id); }
  side(t) { return this.names.filter(p => p.team === t); }
  // 还剩多少时间，两次报时之间自己接着数
  get clock() { return this.st === 'play' ? Math.max(0, this.left - (performance.now() - this.leftAt) / 1000) : this.left; }
  // ── 开房间 ──
  static open(hi, set, map, o = {}) {
    const R = new Room({ host: true, code: o.code || roomCode() }), send = (id, m) => { if (id == null || id === 0) { const c = structuredClone(m); queueMicrotask(() => R.hear(c)); } if (id !== 0) { const s = JSON.stringify(m); for (const [k, l] of R.links) if (id == null || k === id) l.sure?.readyState === 'open' && l.sure.send(s); } }; R.ref = new Ref(send, o.now); R.ref.set = cleanSet(set); R.ref.map = map; R.ref.hear(0, { k: 'hi', ...hi });
    R.door = o.door || new Door(R.code, o); R.door.full = () => (R.ref.full ? 'full' : ''); R.door.onState = () => R.onChange(); R.door.onLink = l => R.guest(l); R.door.start?.();
    // 切到别的标签页时，浏览器一秒只叫一次，对局会变慢但不会断；收到别人的位置时也顺便看一眼
    R.timer = ticker(() => { R.ref.tick(); R.beat(); }, 100); return R;
  }
  guest(l) {
    let id = 1; while (this.links.has(id)) id++; let hi = false; if (this.ref.full) { l.say({ k: 'bye', why: 'full' }); setTimeout(() => l.drop(), 400); return; } this.links.set(id, l); l.id = id; l.bad = 0;
    l.onMsg = m => { if (typeof m.k !== 'string') return; if (m.k === 'hi') { if (hi) return; hi = true; } this.ref.hear(id, m); }; l.onFast = v => { const k = v.getUint8(0); if (k === PK.me && v.byteLength === PK.size) { v.setUint8(1, id); this.relay(id, v); } else if (k === PK.ping) { v.setUint8(0, PK.pong); l.push(v.buffer); } };
    l.onDown = () => { this.links.delete(id); this.ref.leave(id); }; setTimeout(() => { if (!hi) l.drop(); }, 6000);
  }
  // 位置：收到以后攒几毫秒，和别人的并成一包再发
  relay(id, v) { const u = new Uint8Array(v.buffer.slice(1, PK.size)); if (id) { const s = readState(v, 1); this.game?.state(s); const p = this.ref.P.get(id); if (p?.alive) p.at = [s.x / M, -s.z / M - AR.at]; } (this.pack ||= new Map()).set(id, u); const now = performance.now(); if (now - (this.packAt || 0) > 12) this.flush(); else this.pend ||= setTimeout(() => this.flush(), 8); }
  flush() {
    clearTimeout(this.pend); this.pend = 0; this.packAt = performance.now(); const Q = this.pack; if (!Q?.size) return; this.pack = new Map(); for (const [id, l] of this.links) { if (!l.up) continue; const L = [...Q].filter(([k]) => k !== id).map(q => q[1]); if (!L.length) continue; const b = new Uint8Array(2 + L.length * (PK.size - 1)); b[0] = PK.all; b[1] = L.length; L.forEach((u, i) => b.set(u, 2 + i * (PK.size - 1))); l.push(b.buffer); }
  }
  // 太久没有动静的当掉线
  beat() { const t = performance.now(); for (const l of [...this.links.values()]) if (t - l.seen > ROOM.dead) l.drop(); }
  // ── 加入 ──
  static async join(hi, code, o = {}) {
    const R = new Room({ code }), k = R.knock = o.knock || new Knock(code, o); k.onFound = () => { R.found = true; R.onChange(); }; k.onState = () => R.onChange(); const l = R.link = await k.go(); l.onMsg = m => R.hear(m); l.onDown = () => R.close('lost'); l.onFast = v => {
      const k = v.getUint8(0); if (k === PK.all) { const n = v.getUint8(1), z = PK.size - 1; if (v.byteLength !== 2 + n * z) return; for (let i = 0; i < n; i++) R.game?.state(readState(v, 2 + i * z)); } else if (k === PK.pong) { const p = (performance.now() & 65535) - v.getUint16(2); R.ping = lerp(R.ping ?? (p + 65536) % 65536, (p + 65536) % 65536, .3); }
    }; R.say({ k: 'hi', ...hi }); R.timer = setInterval(() => { const v = new DataView(new ArrayBuffer(4)); v.setUint8(0, PK.ping); v.setUint16(2, performance.now() & 65535); l.push(v.buffer); if (R.ping != null) R.say({ k: 'ping', v: R.ping }); if (performance.now() - l.seen > ROOM.dead) l.drop(); }, 1000); return R;
  }
  say(m) { if (this.host) this.ref.hear(0, m); else this.link?.say(m); }
  kick(id) { const l = this.links.get(id); if (!l) return; l.say({ k: 'bye', why: 'kick' }); setTimeout(() => l.drop(), 250); }
  push(b) { if (this.host) this.relay(0, new DataView(b)); else this.link?.push(b); }
  // ── 裁判说的话。先记下来，再交给对局和界面 ──
  hear(m) {
    if (this.st === 'closed' || !m || typeof m.k !== 'string') return; const list = L => { this.P = new Map((Array.isArray(L) ? L : []).slice(0, 10).map(p => [p.id, p])); this.game?.crowd(); };
    if (m.k === 'room') { if (m.you != null) this.me = m.you; const start = m.st === 'play' && (this.st !== 'play' || m.you != null || !this.game); this.set = cleanSet(m.set); this.map = m.map && (this.host ? m.map : vetArena({ ...m.map, format: 'apex-map-1', boxes: m.map.boxes?.map(b => [b.x, b.z, b.w, b.d, b.h, b.c]) }).map); this.score = m.score; this.st = m.st; this.setTime(m.left); this.on = this.st === 'play'; list(m.P); if (start) { this.feed = []; this.onSay({ k: 'start' }); } else if (m.st === 'lobby') this.onSay({ k: 'lobby' }); }
    else if (m.k === 'who') { list(m.P); if (m.score) this.score = m.score; } else if (m.k === 'time') this.setTime(m.left); else if (m.k === 'bye') return this.close(m.why || 'closed');
    else { const p = this.P.get(m.to ?? m.id), q = this.P.get(m.by); if (m.score) this.score = m.score; if (m.k === 'spawn' && p) Object.assign(p, { alive: true, hp: 100, sh: SHIELDS[this.set.shield].v }); else if (m.k === 'hurt' && p) { p.sh = m.sh; p.hp = m.hp; if (q) q.dmg += m.d; } else if (m.k === 'kill' && p) { p.alive = false; p.hp = p.sh = 0; p.d++; if (q) q.k++; for (const id of m.as || []) { const a = this.P.get(id); if (a) a.a++; } this.feed.push({ t: performance.now(), a: q?.name || '?', at: q?.team, b: p.name, bt: p.team, w: m.w, h: m.h, me: m.by === this.me || m.to === this.me }); if (this.feed.length > 6) this.feed.shift(); } else if (m.k === 'over') { this.st = 'end'; this.on = false; this.win = m.t; list(m.P); } this.game?.hear(m); this.onSay(m); }
    this.onChange();
  }
  setTime(v) { this.left = Number.isFinite(v) ? v : 0; this.leftAt = performance.now(); }
  close(why = '') { if (this.st === 'closed') return; this.st = 'closed'; this.on = false; if (this.host) this.timer(); else clearInterval(this.timer); clearTimeout(this.pend); if (this.host) { for (const l of this.links.values()) { l.say({ k: 'bye', why: 'closed' }); setTimeout(() => l.drop(), 300); } this.door.close?.(); } else { this.knock?.stop(); const l = this.link; if (l) { l.onDown = () => {}; l.drop(); } } this.onEnd(why); }
}
