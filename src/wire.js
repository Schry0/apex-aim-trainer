// ───────────────────────── 线路：和一个人之间同时开几条路，走最快的那条，丢了的马上补 ─────────────────────────
// 离得远、走的网络又不一样的两个人（比如大陆和台湾），直接连常常又慢又丢包。这里做四件事：
// 1. 多条路：先连上一条，再悄悄试另外几条（IPv4、IPv6、自己租的中转），每条都一直量着延迟和丢包，走最好的；不稳的时候两条一起发，先到的算
// 2. 位置：每一包都带上前面几份，丢一两包也补得回来
// 3. 命中、倒下、重生这些事：保证送到的那条路丢一次包要等 0.4 秒以上才重发，所以另外再从快的那条路发，没回音就隔几十毫秒再发一次，先到的算，每件事只算一次、次序不乱
// 4. 一条路断了，马上换到另一条，对局不停
// 5. 路堵了（来回的时间比最快的时候多出一截）就少发几包，免得越排越长；通了再加回来。少发的那几份，下一包里都带着
const WIRE = {
  ping: 200, stale: 1300, look: 900, dead: 10000, small: 900,          // 隔多久量一次；多久没回音算不通；连上多久以后去试别的路；试多久算不行；多大的事才走快的路（毫秒、字节）
  again: [0, 40, 90, 160, 260, 400, 600, 900], lan: 6,                 // 没回音的事在这些时候再发一次；延迟小于这么多就是在一个屋子里，不用试别的路
};
const PV = { ping: 3, pong: 4, ev: 5, ack: 6, hop: 7, near: 8 };          // hop 请人转手的（hop.js），near 两个客人之间直接说的位置
// 从连接的说明书里只留一种地址：4、6 是 IPv4 和 IPv6，r 是中转；u 是到官方服务器的 UDP，它不用知道我的地址。本机在内网的名字（.local）只有一个屋子里才用得上，第一条路已经试过了
const candKeep = (line, w) => { if (w === 'u') return false; const m = /candidate:\S+ \d+ \S+ \d+ (\S+) \d+ typ (\S+)/.exec(line); if (!m) return true; if (w === 'r') return true; if (m[2] === 'relay' || /\.local$/.test(m[1])) return false; return m[1].includes(':') === (w === 6); };
const sdpKeep = (sdp, w) => (w ? sdp.split('\r\n').filter(l => !l.startsWith('a=candidate:') || candKeep(l.slice(2), w)).join('\r\n') : sdp);
const LINES = { 0: '直连', 4: '直连', 6: 'IPv6 直连', r: '中转', l: '同一个网络', d: '经队友转发', u: '官方服务器', s: '官方服务器（TCP）' };
const lossPct = v => Math.round(v * 100);

// 自己租的中转：一段“中转码”，里面是地址、用户名、密码。返回浏览器认识的写法，写得不对返回空
const relayCode = (host, port, user, pass) => 'AX' + btoa(JSON.stringify([host, port, user, pass])).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
function readRelay(text) {
  const s = String(text ?? '').trim(), ok = (h, p, u, c) => (/^(\[[0-9a-f:]+\]|[a-z0-9.-]{3,120})$/i.test(h) && +p > 0 && +p < 65536 && /^[\x21-\x7e]{1,120}$/.test(u) && /^[\x21-\x7e]{1,200}$/.test(c) ? { host: h, port: +p, user: u, pass: c } : null); if (!s || s.length > 900) return null;
  const m = /AX([\w-]{16,})/.exec(s); if (m) try { const [h, p, u, c] = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return ok(String(h), p, String(u), String(c)); } catch { return null; }
  const q = /^turns?:(\[[^\]]+\]|[^:\s]+)(?::(\d+))?\S*\s+(\S+)\s+(\S+)$/i.exec(s); return q ? ok(q[1], q[2] || 3478, q[3], q[4]) : null;
}
const relayIce = r => r && { urls: [`turn:${r.host}:${r.port}?transport=udp`], username: r.user, credential: r.pass };
// 试一下中转：自己和自己连，一头从它那里出去再回来，来回的时间除以二就是到它那里的来回。返回 { ms, loss }；连不上就抛出原因
async function tryRelay(r, ms = 3000) {
  const ice = [relayIce(r)], a = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: 'relay' }), b = new RTCPeerConnection({ iceServers: ice }), c = a.createDataChannel('t', { ordered: false, maxRetransmits: 0 }); let bad = '', got = 0, sent = 0; const T = [];
  try {
    for (const [x, y] of [[a, b], [b, a]]) { x.onicecandidate = e => { if (e.candidate) y.addIceCandidate(e.candidate).catch(() => {}); }; x.onicecandidateerror = e => { if (e.errorCode === 401 || e.errorCode === 403) bad = 'auth'; }; } b.ondatachannel = e => { e.channel.onmessage = m => { try { e.channel.send(m.data); } catch { /* 正在关 */ } }; }; c.onmessage = e => { got++; T.push(performance.now() - +e.data); };
    await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription);
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error(bad || 'none')), 9000); c.onopen = () => { clearTimeout(t); ok(); }; }); await new Promise(ok => { const t0 = performance.now(), t = setInterval(() => { if (performance.now() - t0 > ms) { clearInterval(t); setTimeout(ok, 500); } else { sent++; try { c.send(String(performance.now())); } catch { /* 正在关 */ } } }, 50); });
    if (!T.length) throw new Error('none'); T.sort((x, y) => x - y); return { ms: T[T.length >> 1] / 2, loss: 1 - got / sent };
  } finally { a.close(); b.close(); }
}

// 一条路的体检：延迟、抖动、丢包，都是最近几秒的
class Gauge {
  constructor() { this.rtt = null; this.jit = 0; this.out = 0; this.in = 0; this.sent = 0; this.got = 0; this.n = 0; this.at = performance.now(); this.back = this.at; this.S0 = null; this.loss = 0; this.m0 = this.m1 = 1e9; this.mAt = this.at; this.every = 1; this.tok = 1; }
  // 量一次：[3, 序号, 时间(2), 这条路一共发了多少(2), 我这边收到的丢包(1), 0]
  ask(now) { const v = new DataView(new ArrayBuffer(8)); v.setUint8(0, PV.ping); v.setUint8(1, this.n = this.n + 1 & 255); v.setUint16(2, now & 65535); v.setUint16(4, this.sent & 65535); v.setUint8(6, Math.min(200, Math.round(this.in * 200))); return v.buffer; }
  // 对方在量：记下它说发了多少，和收到的一比就是丢包。攒够二十来个再算，太少的不准
  heard(v) {
    const s = v.getUint16(4), q = this.S0; this.out += (v.getUint8(6) / 200 - this.out) * .35; if (!q) { this.S0 = [s, this.got]; return; } const n = s - q[0] & 65535, g = this.got - q[1]; if (n < 50) return; if (n < 4000) this.in += (clamp(1 - g / n, 0, 1) - this.in) * .3; this.S0 = [s, this.got];
  }
  pong(v, now) { const r = (now - v.getUint16(2) + 65536) % 65536; if (r > 9000) return; const t = this.back = performance.now(); if (t - this.mAt > 8000) { this.m1 = this.m0; this.m0 = 1e9; this.mAt = t; } this.m0 = Math.min(this.m0, r); const over = r - Math.min(this.m0, this.m1); if (over > 45) this.every = Math.min(4, this.every * 1.4 + .1); else if (over < 20) this.every = Math.max(1, this.every * .93); if (this.rtt == null) this.rtt = r; else { this.jit += (Math.abs(r - this.rtt) - this.jit) * .12; this.rtt += (r - this.rtt) * (r < this.rtt ? .25 : .12); } }
  // 位置这一包该不该发：every 是几份里发一份
  due() { this.tok += 1 / this.every; if (this.tok < 1) return false; this.tok = Math.min(1, this.tok - 1); return true; }
  get worst() { return Math.max(this.in, this.out); }
  // 越小越好：单程的时间，加上抖动和丢包要多等的时间
  get score() { return (this.rtt ?? 400) / 2 + this.jit * 1.5 + this.worst * 260 + (performance.now() - this.back > WIRE.stale ? 2000 : 0); }
}

// 和一个人之间的全部线路。用起来和一条线一样：say 说一件事（一定送到、次序不乱），push 发位置（只要最新的）
// link 是已经连上的第一条；o.first 是敲门的那一边（由它去试别的路）；o.stun、o.relay 是怎么找路
class Wire {
  constructor(link, o = {}) {
    Object.assign(this, { L: [], n: 0, next: 1, hold: new Map(), un: [], wait: new Map(), gone: false, id: 0, onMsg: () => {}, onFast: () => {}, onDown: () => {}, onLines: () => {}, onHop: () => {}, onHopSay: () => {}, relays: false, ...o }); this.add(link, 0); this.timer = setInterval(() => this.beat(), 20); this.asked = 0; if (this.relay) this.tell();
    if (this.first) this.look = setTimeout(() => this.scout(), this.soon ?? WIRE.look);
  }
  get up() { return this.L.length > 0 && !this.gone; }
  get seen() { let t = 0; for (const l of this.L) t = Math.max(t, l.seen); return t; }
  get g() { return this.best?.g; }
  get ping() { return Math.round(this.g?.rtt ?? 0); }
  // 补过以后还剩多少丢包：两条路一起发的时候是两条的乘积
  get loss() { const [a, b] = this.pair; return a ? (b ? a.g.worst * b.g.worst : a.g.worst) : 0; }
  get kind() { return this.best?.w ?? 0; }
  // 现在是从谁那里绕的，没绕就是空
  get via() { return this.best?.hop ? this.best.via : null; }

  // ── 路 ──
  add(l, w) {
    if (this.gone) return l.drop(); l.g = new Gauge(); l.w = w; l.born = performance.now(); this.L.push(l); l.onMsg = m => this.hear(m); l.onFast = v => this.fast(v, l); l.onDown = () => this.lose(l); if (!this.best) this.best = l; this.pick(); this.onLines();
    if (!w) l.kind?.().then(k => { if (k) { l.w = k.lan ? 'l' : k.fam; l.lan = k.lan; if (k.relay) l.w = 'r'; this.onLines(); } }).catch(() => {});
  }
  lose(l) { const i = this.L.indexOf(l); if (i < 0) return; this.L.splice(i, 1); if (!this.L.length) return this.end(); if (this.best === l) { this.best = null; this.pick(); } this.resend(); this.onLines(); this.redo(l.w); }
  // 到官方服务器的 UDP 断了、没搭起来：隔一会儿再搭一次，越隔越久
  redo(w) { if (w !== 'u' || !this.first || this.gone) return; this.redoN = (this.redoN || 0) + 1; clearTimeout(this.redoT); this.redoT = setTimeout(() => { if (!this.gone) this.dig(w).catch(() => {}); }, Math.min(180000, 6000 * 2 ** this.redoN)); }
  end() { if (this.gone) return; this.gone = true; clearInterval(this.timer); clearTimeout(this.look); clearTimeout(this.redoT); for (const w of this.wait.values()) w.drop(); for (const l of [...this.L]) l.drop(); this.L = []; this.onDown(); }
  drop() { this.end(); }
  // 挑最好的。要好出一截才换，免得来回跳
  // 从队友那里绕的要好出更多才走；走的时候直连那条也一起发，队友突然掉线，对局不会断
  pick() {
    const now = performance.now(), cost = l => l.g.score + (l.hop ? HOP.tax + (now - l.g.back > HOP.stale ? 2000 : 0) : 0), S = [...this.L].filter(l => l.up !== false).sort((a, b) => cost(a) - cost(b)), a = S[0]; if (!a) return; const was = this.best; if (!this.best || !this.L.includes(this.best) || cost(a) < cost(this.best) - 5) this.best = a; const b = this.best, two = S.find(l => l !== b && (!b.hop || !l.hop) && cost(l) < 1500), shaky = b.hop || b.g.worst > .004 || b.g.jit > 6 || now - b.born < 4000; this.pair = two && shaky && !b.lan ? [b, two] : [b]; if (b !== was && was) { this.resend(); this.onLines(); }          // 换了路：对方还没回音的，从新的路再说一遍
  }
  // 找别的路：现在走 IPv4 就再试 IPv6，反过来也一样；两边有一边填了中转，就再开一条走中转的
  async scout() {
    if (this.gone) return; const m = this.L[0], k = await m?.kind?.().catch(() => null); if (this.gone || !k || (!this.ways && (k.lan || (this.g?.rtt ?? 99) < WIRE.lan))) return; const W = this.ways || (k.relay ? [4, 6] : k.fam ? [k.fam === 6 ? 4 : 6] : [4, 6]); if (!this.ways && (this.relay || this.relays) && !k.relay) W.unshift('r');
    for (const w of W) this.dig(w).catch(() => {});
  }
  // 中转只用一头的：敲门的那边有就用它的，没有才用另一边的
  route(w) { if (w === 'u') return new Link([]); const mine = w === 'r' && this.relay && (this.first || !this.relays); return new Link(mine ? [relayIce(this.relay)] : [...(w === 'r' && this.near ? [this.near] : []), ...(w === 6 ? [...(this.stun || [])].reverse() : this.stun || []).filter(x => typeof x === 'string').slice(0, 3)], mine ? 'relay' : 'all'); }
  async dig(w) {
    if (this.L.some(l => l.w === w) || this.wait.has(w)) return; const l = this.route(w); this.wait.set(w, l); const over = setTimeout(() => { if (!l.up) { this.wait.delete(w); l.drop(); this.redo(w); } }, WIRE.dead); l.onUp = () => { clearTimeout(over); this.wait.delete(w); this.add(l, w); }; const o = sdpKeep(await l.offer(), w); if (this.gone) return l.drop(); this.say({ k: '_o', w, s: o }); this.trail(l, w);
  }
  // 后来才找到的地址，隔一会儿补一次
  trail(l, w) { for (const t of [400, 1200, 3000, 6000]) setTimeout(() => { if (l.up || l.gone || this.gone) return; const L = l.more.splice(0).filter(c => candKeep(c.candidate || '', w)); if (L.length) this.say({ k: '_c', w, c: L }); }, t); }
  // 半路上填了中转：告诉对方，再去试一次
  lend(r) { this.relay = r; if (!r || this.gone) return; this.tell(); if (this.first) this.scout(); }
  // 只告诉对方中转在哪，不给密码。对方要问它一声“我的地址是什么”，中转才肯把数据转给他
  tell() { this.say({ k: '_r', s: `stun:${this.relay.host}:${this.relay.port}` }); }
  // 线路自己的悄悄话，不往外传
  async inner(m) {
    if (m.k === '_h') { if (Number.isInteger(m.id) && typeof m.t === 'string') this.onHopSay(m.id, m.t); return; }
    if (m.k === '_r') { this.relays = true; if (/^stun:[\w.:[\]-]{3,130}$/.test(m.s)) this.near = m.s; if (this.first && this.L.length && !this.L.some(l => l.w === 'r')) { clearTimeout(this.look); this.look = setTimeout(() => this.scout(), 300); } return; } const w = m.w === 4 || m.w === 6 || m.w === 'r' || m.w === 'u' ? m.w : 0; if (!w) return;
    if (m.k === '_o' && typeof m.s === 'string' && !this.first) { if (this.wait.has(w) || this.L.some(l => l.w === w && l.up)) return; const l = this.route(w); if (!l) return; this.wait.set(w, l); l.onUp = () => { this.wait.delete(w); this.add(l, w); }; setTimeout(() => { if (!l.up) { this.wait.delete(w); l.drop(); } }, WIRE.dead); try { const s = await l.answer(m.s), a = w === 'u' ? s : sdpKeep(s, w); this.say({ k: '_a', w, s: a }); this.trail(l, w); } catch { this.wait.delete(w); l.drop(); } }
    else if (m.k === '_a' && typeof m.s === 'string') { try { await this.wait.get(w)?.accept(m.s); } catch { /* 这条不行就算了 */ } } else if (m.k === '_c') this.wait.get(w)?.add(m.c);
  }

  // ── 说一件事 ──
  say(o) {
    if (this.gone) return false; const n = ++this.n, s = JSON.stringify(o), t = `{"_":${n}${s.length > 2 ? ',' + s.slice(1) : '}'}`, q = { n, t, at: performance.now(), i: 0, b: null }; this.sure(t); if (s.length <= WIRE.small) { const u = new TextEncoder().encode(s), b = new Uint8Array(5 + u.length); b[0] = PV.ev; new DataView(b.buffer).setUint32(1, n); b.set(u, 5); q.b = b.buffer; } this.un.push(q); if (this.un.length > 600) this.un.shift(); this.nudge(q, performance.now()); return true;
  }
  sure(t) { const l = [this.best?.hop ? null : this.best, ...this.L.filter(x => !x.hop), ...this.L].find(x => x?.sure?.readyState === 'open'); if (l) try { l.sure.send(t); } catch { /* 正在断开，换了路会再发 */ } }
  resend() { const now = performance.now(); for (const q of this.un) { this.sure(q.t); q.i = 0; q.at = now; } }
  nudge(q, now) { if (!q.b || q.i >= WIRE.again.length || now - q.at < WIRE.again[q.i]) return; q.i++; this.send(q.b); }
  // 收到的事：按次序交出去，重复的不要。收到了就告诉对方一声。中间老缺一件、后面却发个不停的，断开
  take(n, m) {
    if (!(n > 0) || n > this.next + 5000) return; if (this.hold.size > 800) return this.end(); if (n >= this.next && !this.hold.has(n)) { this.hold.set(n, m); while (this.hold.has(this.next)) { const q = this.hold.get(this.next); this.hold.delete(this.next++); if (typeof q.k === 'string' && q.k[0] === '_') this.inner(q); else this.onMsg(q); if (this.gone) return; } } this.owe = true;
  }
  hear(m) { const n = m._; if (typeof n !== 'number') return; delete m._; this.take(n, m); }
  thank() { this.owe = false; const v = new DataView(new ArrayBuffer(5)); v.setUint8(0, PV.ack); v.setUint32(1, this.next); this.send(v.buffer); }

  // ── 发位置、量线路 ──
  push(b) { for (const l of this.pair || []) if (l.g.due()) { l.g.sent++; l.push(b); } }
  // 帮别人转手：只走自己最好的那条，id 是给谁的，或者是谁发的
  hop(id, b) { const l = this.best && !this.best.hop ? this.best : this.L.find(x => !x.hop); if (!l) return; l.g.sent++; l.push(wrapHop(id, b)); }
  send(b) { for (const l of this.pair || []) { l.g.sent++; l.push(b); } }
  beat() {
    const now = performance.now(); if (now - this.asked >= WIRE.ping) { this.asked = now; for (const l of [...this.L]) { l.g.sent++; l.push(l.g.ask(performance.now())); if (this.L.length > 1 && now - l.seen > WIRE.dead) l.drop(); } this.pick(); } for (const q of this.un.slice(0, 12)) this.nudge(q, now); if (this.owe) this.thank();
  }
  fast(v, l) {
    const k = v.getUint8(0); l.g.got++; if (k === PV.ping && v.byteLength === 8) { l.g.heard(v); const b = v.buffer.slice(0); new DataView(b).setUint8(0, PV.pong); l.g.sent++; l.push(b); } else if (k === PV.pong && v.byteLength === 8) l.g.pong(v, performance.now()); else if (k === PV.ack && v.byteLength === 5) { const n = v.getUint32(1); let i = 0; while (i < this.un.length && this.un[i].n < n) i++; if (i) this.un.splice(0, i); }
    else if (k === PV.hop) { if (v.byteLength > 2) this.onHop(v.getUint8(1), v.buffer.slice(v.byteOffset + 2)); }
    else if (k === PV.ev && v.byteLength > 6) { const n = v.getUint32(1); if (n < this.next || this.hold.has(n)) { this.owe = true; return; } let m; try { m = JSON.parse(new TextDecoder().decode(new Uint8Array(v.buffer, 5))); } catch { return; } if (m && typeof m === 'object') this.take(n, m); if (this.owe) this.thank(); } else this.onFast(v);
  }
}
