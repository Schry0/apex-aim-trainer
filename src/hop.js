// ───────────────────────── 副房主：绕一个队友，抄近路 ─────────────────────────
// 两台电脑直接连，网络不一定走最短的那条，有时会绕远、丢包。要是有个队友离两边都近，从他那里转一手，两段加起来反而更快。
// 主机一直看着每个人的延迟和丢包，谁不好就给他挑一个合适的队友试着搭一条路；两头从头量到尾（连转手的时间也算在内），比直连快才走，一直不比直连快就拆掉。
// 走近路的时候直连也没停，两边一起发，先到的算：副房主突然掉线，对局不会断。命中、血量、比分还是只有主机说了算，转手的人只管递东西。
const HOP = {
  bad: 65, loss: .02, jit: 20, gain: 18, tax: 4, stale: 700,          // 来回多少毫秒、丢多少、抖多少算不好；队友到主机至少要快这么多才值得试；近路要好出多少才走；多久没回音就不走（毫秒）
  old: 3000, open: 12000, keep: 25000, rest: 120000, most: 3,          // 连上多久以后量得才准；多久搭不起来算不行；一直不比直连快，留多久；不行的多久以后再试；一个人最多帮几个人转
};
// 要人转手的包：头上两个字节，写明是转手的、给谁或者谁发的
const wrapHop = (id, b) => { const u = new Uint8Array(2 + b.byteLength); u[0] = PV.hop; u[1] = id; u.set(new Uint8Array(b), 2); return u.buffer; };

// 从队友那里绕的一条路。用起来和直连的线一样，Wire 把它和别的路放在一起比。out 发一包，tell 说一件一定要送到的事，via 是从谁那里绕
class HopLane {
  constructor(via, out, tell) { Object.assign(this, { via, out, hop: true, up: true, gone: false, seen: performance.now(), more: [] }); this.onMsg = this.onFast = this.onDown = () => {}; this.sure = { readyState: 'open', send: t => { if (t.length < 40000) tell(t); } }; }
  push(b) { if (this.up) this.out(b); }
  take(b) { if (this.gone || !b.byteLength) return; this.seen = performance.now(); this.onFast(new DataView(b)); }
  read(t) { if (this.gone) return; let m; try { m = JSON.parse(t); } catch { return; } this.seen = performance.now(); if (m && typeof m === 'object') this.onMsg(m); }
  drop() { if (this.gone) return; this.gone = true; this.up = false; this.sure.readyState = 'closed'; this.onDown(); }
}

// 主机这边：挑人、搭路、拆路
class Deputy {
  constructor(R) { this.R = R; this.T = new Map(); this.no = new Map(); }
  // 一个人不走近路的时候，最好的那条路有多好
  straight(w) { let b = null; for (const l of w?.L || []) if (!l.hop && l.up !== false && (!b || l.g.score < b.g.score)) b = l; return b; }
  load(d) { let n = 0; for (const q of this.T.values()) if (q.d === d) n++; return n; }
  // 每秒看一次
  plan() {
    const R = this.R, L = R.links, now = performance.now(); if (!R.ref.set.dep || L.size < 2) { for (const k of [...this.T.keys()]) this.cut(k); return; }
    for (const [k, q] of [...this.T]) { const w = L.get(q.a); if (!q.up) { if (now - q.at > HOP.open) this.cut(k, true); continue; } const s = this.straight(w); if (!s || w.best === q.lane || q.lane.g.score + HOP.tax < s.g.score) q.good = now; else if (now - q.good > HOP.keep) this.cut(k, true); }
    let who = null, sick = 0; for (const [a, w] of L) { const s = this.straight(w); if (!w.up || !s || s.lan || s.g.rtt == null || now - s.born < HOP.old || [...this.T.values()].some(q => q.a === a || (q.d === a && q.up))) continue; const g = s.g; if (g.rtt < HOP.bad && g.worst < HOP.loss && g.jit < HOP.jit) continue; if (g.score > sick) { const d = this.choose(a, g, now); if (d) { sick = g.score; who = [a, d]; } } }          // 正在帮别人转的，自己不再绕路
    if (who) { const [a, d] = who; this.T.set(a + ':' + d, { a, d, at: now, up: false, lane: null, good: now }); L.get(a).say({ k: 'peer', a: 'try', id: d }); }
  }
  // 给 a 挑谁：到主机要比他快一截，自己不丢包、不靠别人绕、没帮太多人；差不多快的先挑同一队的
  choose(a, g, now) {
    const R = this.R, P = R.ref.P; let best = 0, low = 1e9; for (const [d, w] of R.links) { const s = this.straight(w); if (d === a || !w.up || !s || w.best?.hop || s.g.rtt == null || now - s.born < HOP.old || this.load(d) >= HOP.most || (this.no.get(a + ':' + d) || 0) > now) continue; const q = s.g, fast = q.rtt + HOP.gain < g.rtt && q.worst < .04, firm = g.worst >= HOP.loss && q.worst < .01 && q.rtt < g.rtt + 30; if (!fast && !firm) continue; const c = q.rtt / 2 + q.jit + q.worst * 260 + (P.get(d)?.team === P.get(a)?.team ? 0 : 4); if (c < low) { low = c; best = d; } } return best;
  }
  // 两个客人搭路时要说的话，从主机这里转交。只转交主机自己安排的那一对
  pass(from, m) {
    const L = this.R.links, id = m.id, k = this.T.has(from + ':' + id) ? from + ':' + id : id + ':' + from, q = this.T.get(k); if (!q || !L.has(id)) return;
    if ((m.a === 'o' && from === q.a) || (m.a === 'a' && from === q.d)) { if (typeof m.s === 'string' && m.s.length < 20000) L.get(id).say({ k: 'peer', a: m.a, id: from, s: m.s }); } else if (m.a === 'c' && Array.isArray(m.c)) L.get(id).say({ k: 'peer', a: 'c', id: from, c: m.c.slice(0, 30) });
    else if (m.a === 'up' && from === q.d && !q.up) { const w = L.get(q.a), D = L.get(q.d), l = q.lane = new HopLane(q.d, b => D.hop(q.a, b), t => D.say({ k: '_h', id: q.a, t })); q.up = true; q.good = performance.now(); w.add(l, 'd'); } else if (m.a === 'down') this.cut(k, true);
  }
  lane(d, a) { return this.T.get(a + ':' + d)?.lane; }
  cut(k, rest) { const q = this.T.get(k), L = this.R.links; if (!q) return; this.T.delete(k); if (rest) this.no.set(k, performance.now() + HOP.rest); q.lane?.drop(); for (const [x, y] of [[q.a, q.d], [q.d, q.a]]) L.get(x)?.say({ k: 'peer', a: 'off', id: y }); }
  // 有人走了：他搭的路全拆掉
  left(id) { for (const [k, q] of [...this.T]) if (q.a === id || q.d === id) this.cut(k); for (const k of [...this.no.keys()]) if (k.split(':').includes(String(id))) this.no.delete(k); }
}

// 客人这边：主机说“去连谁”就去连；连上以后，离得远的那个多一条路，近的那个帮着转手
class Peers {
  constructor(R) { this.R = R; this.L = new Map(); this.mk = () => new Link(R.stun); const w = R.link; w.onHop = (id, b) => { const q = this.L.get(id); if (q && !q.far) q.l.push(wrapHop(0, b)); }; w.onHopSay = (id, t) => { const q = this.L.get(id); if (q && !q.far) q.l.say({ h: t }); }; }
  say(a, id, o) { this.R.link.say({ k: 'peer', a, id, ...o }); }
  // far 是我离得远、要绕路；不是就是来帮忙转手的
  dial(id, far) {
    this.shut(id); const l = this.mk(), q = { l, far, lane: null }; this.L.set(id, q); l.onUp = () => this.joined(id, q); l.onDown = () => { if (this.L.get(id) !== q) return; this.shut(id); this.say('down', id); }; setTimeout(() => { if (!l.up) l.drop(); }, HOP.open);
    for (const t of [400, 1200, 3000, 6000]) setTimeout(() => { if (this.L.get(id) === q && !l.up && !l.gone && l.more?.length) this.say('c', id, { c: l.more.splice(0) }); }, t); return q;
  }
  async hear(m) {
    const id = m.id; if (!Number.isInteger(id) || id < 1 || id > 99 || id === this.R.me) return; const q = this.L.get(id);
    try {
      if (m.a === 'try') { const n = this.dial(id, true), s = await n.l.offer(); if (this.L.get(id) === n) this.say('o', id, { s }); } else if (m.a === 'o' && typeof m.s === 'string') { const n = this.dial(id, false), s = await n.l.answer(m.s); if (this.L.get(id) === n) this.say('a', id, { s }); }
      else if (m.a === 'a' && q?.far && typeof m.s === 'string') await q.l.accept(m.s); else if (m.a === 'c' && q) await q.l.add(m.c); else if (m.a === 'off') this.shut(id);
    } catch { this.L.get(id)?.l.drop(); }
  }
  joined(id, q) {
    const R = this.R, l = q.l; if (q.far) { const h = q.lane = new HopLane(id, b => l.push(wrapHop(0, b)), t => l.say({ h: t })); l.onMsg = m => { if (typeof m.h === 'string') h.read(m.h); }; l.onFast = v => { const k = v.getUint8(0); if (k === PV.hop) h.take(v.buffer.slice(2)); else if (k === PV.near) this.near(id, v.buffer.slice(1)); }; R.link.add(h, 'd'); return; }
    l.onMsg = m => { if (typeof m.h === 'string') R.link.say({ k: '_h', id, t: m.h }); }; l.onFast = v => { const k = v.getUint8(0); if (k === PV.hop) { const b = v.buffer.slice(2); R.link.hop(id, b); if (b.byteLength && new Uint8Array(b, 0, 1)[0] === PK.me) this.near(id, b); } else if (k === PV.near) this.near(id, v.buffer.slice(1)); }; this.say('up', id);
  }
  // 连着的两个人互相看位置，不用等主机转一圈
  near(id, b) { for (const [, s] of readStates(new DataView(b))) { s.id = id; this.R.game?.state(s); } }
  share(b) { if (!this.L.size) return; const u = new Uint8Array(1 + b.byteLength); u[0] = PV.near; u.set(new Uint8Array(b), 1); for (const q of this.L.values()) if (q.l.up) q.l.push(u.buffer); }
  shut(id) { const q = this.L.get(id); if (!q) return; this.L.delete(id); q.lane?.drop(); q.l.drop(); }
  close() { for (const id of [...this.L.keys()]) this.shut(id); }
}
