// ───────────────────────── 联机：找到对方，直接连上 ─────────────────────────
// 一台电脑开房间当主机，其他人直接连到它（WebRTC），对局的数据不经过任何服务器。
// 只有“找到对方”这一步要借公共的免费中转：双方各放一张纸条（怎么连到我），用房间码加密，中转看不懂。
// 几家中转同时用，哪家先送到算哪家，坏了一两家也不要紧。对局里不靠它们。
const ROOM = {
  abc: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', len: 6, v: 4,          // 没有 I、O、0、1，念出来不会听错；v 是联机的版本，不一样就进不来
  relays: ['peer://0.peerjs.com', 'mqtt://broker.emqx.io:8084/mqtt', 'mqtt://broker-cn.emqx.io:8084/mqtt', 'mqtt://broker.hivemq.com:8884/mqtt', 'mqtt://mqtt.eclipseprojects.io/mqtt'],
  // 问自己在外面的地址是什么。小米、哔哩哔哩的在国内快，另两个在国外快。浏览器建议不超过四个。
  // 自己租的中转（TURN）不写在这里：开房间的人在“对战”页里填中转码，见 wire.js 和 relay 文件夹
  stun: ['stun:stun.miwifi.com:3478', 'stun:stun.chat.bilibili.com:3478', 'stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'],
  wait: 14000, again: 2500, dead: 9000,          // 找房间最多等多久；多久没回音就再问一次；多久没有任何数据算掉线（毫秒）
};
const roomCode = () => { const b = crypto.getRandomValues(new Uint8Array(ROOM.len)); return [...b].map(x => ROOM.abc[x & 31]).join(''); };
// 玩家手打的：小写、空格、横线都行，看错的字换过来。不对就返回空
const cleanCode = s => { const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O').replace(/O/g, 'Q').replace(/[1I]/g, 'L'); return c.length === ROOM.len && [...c].every(x => ROOM.abc.includes(x)) ? c : ''; };
const shortId = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => (x & 31).toString(32)).join('');
const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// 房间码 → 一个查不回去的门牌号，和一把只有知道房间码的人才有的钥匙
async function roomKey(code) {
  const e = new TextEncoder(), m = await crypto.subtle.importKey('raw', e.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('room-v1'), iterations: 120000 }, m, 384));
  return { at: [...b.subarray(0, 12)].map(x => x.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', b.subarray(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const seal = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(o)))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return b64(u); };
const unseal = async (key, s) => { try { const u = unb64(s); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12)))); } catch { return null; } };

// ── 中转。每一家都是同一个用法：open(门牌号) 开始收，send(对方的门牌号, 内容)，收到就叫 on(内容) ──
class Relay {
  constructor(url) { this.url = url; this.up = false; this.on = this.onState = () => {}; this.dead = false; this.tries = 0; }
  open(me) { this.me = me; this.dial(); }
  // 断了自己再连，间隔越来越长
  dial() {
    if (this.dead) return; let w; try { w = this.ws = this.socket(); } catch { return this.lost(); } w.binaryType = 'arraybuffer'; const cut = setTimeout(() => w.close(), 9000);
    w.onopen = () => { clearTimeout(cut); this.hello(); }; w.onmessage = e => this.read(e.data); w.onerror = () => {}; w.onclose = () => { clearTimeout(cut); if (this.ws === w) this.lost(); };
  }
  live(v) { if (this.up === v) return; this.up = v; if (v) this.tries = 0; this.onState(); }
  lost() { clearInterval(this.beat); this.live(false); if (this.dead) return; clearTimeout(this.redial); this.redial = setTimeout(() => this.dial(), Math.min(30000, 1200 * 2 ** this.tries++)); }
  close() { this.dead = true; clearInterval(this.beat); clearTimeout(this.redial); const w = this.ws; this.ws = null; this.up = false; try { w?.close(); } catch { /* 还没连上 */ } }
}
// PeerJS 的公共服务器：每个人一个编号，消息用 JSON，写明给谁
class PeerRelay extends Relay {
  socket() { this.token ||= shortId(12); return new WebSocket(`${this.url.replace('peer:', this.plain ? 'ws:' : 'wss:')}/peerjs?key=peerjs&id=${this.me}&token=${this.token}&version=1.5.4`); }
  hello() { clearInterval(this.beat); this.beat = setInterval(() => this.put({ type: 'HEARTBEAT' }), 5000); }
  put(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  read(d) { let m; try { m = JSON.parse(d); } catch { return; } if (m.type === 'OPEN') this.live(true); else if (m.type === 'OFFER' && typeof m.payload?.x === 'string') this.on(m.payload.x); else if (m.type === 'ID-TAKEN') this.taken = true; }
  send(to, x) { this.put({ type: 'OFFER', src: this.me, dst: to, payload: { x, type: 'data' } }); }
}
// 公共的 MQTT 服务器：订阅自己的门牌号，往对方的门牌号发。这里只用到协议（3.1.1）里最少的几种包
const mqttPack = (head, ...parts) => { const L = parts.flatMap(p => (typeof p === 'string' ? (b => [b.length >> 8, b.length & 255, ...b])(new TextEncoder().encode(p)) : [...p])), o = [head]; let n = L.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return new Uint8Array([...o, ...L]); };
// 从收到的字节里取出一个完整的包：[类型, 内容, 用掉几个字节]。还没收全返回 null
function mqttTake(u) { if (u.length < 2) return null; let n = 0, k = 1, i = 1; for (; ; i++) { if (i >= u.length) return null; n += (u[i] & 127) * k; k *= 128; if (!(u[i] & 128)) break; if (i >= 4) return [0, u, u.length]; } i++; return u.length < i + n ? null : [u[0], u.subarray(i, i + n), i + n]; }
class MqttRelay extends Relay {
  socket() { this.buf = new Uint8Array(0); return new WebSocket(this.url.replace('mqtt:', this.plain ? 'ws:' : 'wss:'), 'mqtt'); }
  put(u) { if (this.ws?.readyState === 1) this.ws.send(u); }
  hello() { this.put(mqttPack(0x10, 'MQTT', [4, 2, 0, 60], 'r' + shortId(16))); }
  read(d) {
    const a = new Uint8Array(d), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b;
    for (let p; (p = mqttTake(this.buf));) {
      this.buf = this.buf.slice(p[2]); const t = p[0] >> 4;
      if (t === 2) { if (p[1][1]) return this.ws.close(); this.put(mqttPack(0x82, [0, 1], this.topic(this.me), [0])); clearInterval(this.beat); this.beat = setInterval(() => this.put(new Uint8Array([0xc0, 0])), 25000); }
      else if (t === 9) this.live(p[1][2] < 3); else if (t === 3) { const n = p[1][0] << 8 | p[1][1], q = (p[0] >> 1 & 3) > 0 ? 2 : 0; this.on(new TextDecoder().decode(p[1].subarray(2 + n + q))); }
    }
  }
  topic(at) { return 'rm1/' + at; }
  send(to, x) { this.put(mqttPack(0x30, this.topic(to), new TextEncoder().encode(x))); }
}
const relayOf = url => (url.startsWith('peer:') ? new PeerRelay(url) : new MqttRelay(url));

// ── 一条连线：fast 不保证送到，送位置用；sure 保证送到、保证顺序，送其余的 ──
class Link {
  constructor(stun, policy = 'all') { const S = stun.filter(x => typeof x === 'string'); this.pc = new RTCPeerConnection({ iceServers: [...(S.length ? [{ urls: S }] : []), ...stun.filter(x => typeof x !== 'string')], iceTransportPolicy: policy }); this.up = false; this.seen = performance.now(); this.more = []; this.onUp = this.onDown = this.onMsg = this.onFast = () => {}; this.pc.onicecandidate = e => { if (e.candidate) this.more.push(e.candidate.toJSON()); }; this.pc.onconnectionstatechange = () => { const s = this.pc.connectionState; if (s === 'failed' || s === 'closed') this.drop(); }; }
  wire(c) {
    c.binaryType = 'arraybuffer'; this[c.label] = c; c.onopen = () => this.ready(); c.onclose = () => this.drop();
    c.onmessage = c.label === 'fast' ? e => { this.seen = performance.now(); if (e.data instanceof ArrayBuffer && e.data.byteLength < 4096) this.onFast(new DataView(e.data)); } : e => { this.seen = performance.now(); if (typeof e.data !== 'string' || e.data.length > 60000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.onMsg(m); };
    if (c.readyState === 'open') this.ready();
  }
  ready() { if (this.up || this.gone || this.fast?.readyState !== 'open' || this.sure?.readyState !== 'open') return; this.up = true; this.seen = performance.now(); this.onUp(); }
  drop() { if (this.gone) return; this.gone = true; this.up = false; try { this.pc.close(); } catch { /* 已经关了 */ } this.onDown(); }
  say(o) { if (this.sure?.readyState === 'open') try { this.sure.send(JSON.stringify(o)); return true; } catch { /* 正在断开 */ } return false; }
  // 位置只要最新的：上一份还堵着就不再塞
  push(b) { const f = this.fast; if (f?.readyState === 'open' && f.bufferedAmount < 20000) try { f.send(b); } catch { /* 正在断开 */ } }
  // 等找齐了能连到自己的地址，或者等够了时间。先找到的先送，后找到的随后补上
  gather(ms) { const p = this.pc; return new Promise(r => { if (p.iceGatheringState === 'complete') return r(); const t = setTimeout(r, ms); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  // fast 是位置：0.06 秒还没发出去的就不要了。这种线自己会“怕堵”：一丢包就放慢，后面的排着队等，不扔的话会越压越晚，能晚出好几秒
  async offer() { this.wire(this.pc.createDataChannel('sure')); this.wire(this.pc.createDataChannel('fast', { ordered: false, maxPacketLifeTime: 60 })); await this.pc.setLocalDescription(await this.pc.createOffer()); await this.gather(900); this.more.length = 0; return this.pc.localDescription.sdp; }
  async answer(sdp) { this.pc.ondatachannel = e => { if (e.channel.label === 'fast' || e.channel.label === 'sure') this.wire(e.channel); }; await this.pc.setRemoteDescription({ type: 'offer', sdp }); await this.pc.setLocalDescription(await this.pc.createAnswer()); await this.gather(900); this.more.length = 0; return this.pc.localDescription.sdp; }
  // 现在走的是哪条路：fam 是 IPv4 还是 IPv6（看不出来是 0），relay 是不是从中转走，lan 是不是在一个屋子里
  async kind() {
    const S = await this.pc.getStats(), L = [...S.values()], t = L.find(x => x.type === 'transport' && x.selectedCandidatePairId), p = t ? S.get(t.selectedCandidatePairId) : L.find(x => x.type === 'candidate-pair' && (x.selected || (x.nominated && x.state === 'succeeded'))); if (!p) return null; const a = S.get(p.localCandidateId) || {}, b = S.get(p.remoteCandidateId) || {}, ip = [b, a].map(x => x.address || x.ip || '').find(x => x && !x.endsWith('.local')) || '', near = x => x.candidateType === 'host' || x.candidateType === 'prflx';
    return { fam: ip ? (ip.includes(':') ? 6 : 4) : 0, relay: a.candidateType === 'relay' || b.candidateType === 'relay', lan: near(a) && near(b) && (a.candidateType === 'host' || b.candidateType === 'host') && (p.currentRoundTripTime ?? 1) < .008 };
  }
  async accept(sdp) { if (this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp }); }
  async add(L) { for (const c of Array.isArray(L) ? L.slice(0, 30) : []) try { await this.pc.addIceCandidate(c); } catch { /* 用不上的地址 */ } }
}

// ── 在中转上等人、找人 ──
class Meet {
  constructor(code, o = {}) { this.code = code; this.relays = (o.relays || ROOM.relays).map(u => Object.assign(typeof u === 'string' ? relayOf(u) : u, o.plain && { plain: true })); this.stun = o.stun || ROOM.stun; this.onState = () => {}; this.done = false; this.heard = new Set(); }
  get up() { return this.relays.filter(r => r.up).length; }
  async start(me) { const k = await roomKey(this.code); if (this.done) return; this.key = k.key; this.at = k.at; this.me = me || k.at; for (const r of this.relays) { r.on = x => this.read(x, r); r.onState = () => { this.onState(); if (r.up) this.onRelay?.(r); }; r.open(this.me); } }
  // 同一张纸条会从好几家送来，只看第一次
  async read(x, r) { if (this.done || x.length > 30000 || this.heard.has(x)) return; this.heard.add(x); if (this.heard.size > 400) this.heard = new Set([...this.heard].slice(-200)); const m = await unseal(this.key, x); if (m && !this.done) this.got(m, r); }
  async send(to, o, only) { const x = await seal(this.key, o); for (const r of only ? [only] : this.relays) if (r.up) r.send(to, x); }
  close() { this.done = true; for (const r of this.relays) r.close(); }
}
// 主机：等人来敲门。每来一个人建一条连线
class Door extends Meet {
  constructor(code, o) { super(code, o); this.calls = new Map(); this.onLink = () => {}; this.full = () => ''; }
  async got(m) {
    if (typeof m.g !== 'string' || !/^[0-9a-v]{10}$/.test(m.g)) return; const c = this.calls.get(m.g); if (m.c && c) return c.link.add(m.c); if (typeof m.o !== 'string') return;
    if (c) { if (c.a) this.send(this.at + m.g, { a: c.a }); return; }          // 又问了一遍，说明回信丢了：原样再回一次
    const no = m.v !== ROOM.v ? 'old' : this.full(); if (no) return this.send(this.at + m.g, { no }); if (this.calls.size > 40) return;
    const link = new Link(this.stun), q = { link }; this.calls.set(m.g, q); setTimeout(() => { if (!link.up) link.drop(); this.calls.delete(m.g); }, 25000);
    try { q.a = await link.answer(m.o); } catch { this.calls.delete(m.g); return link.drop(); } link.onUp = () => this.onLink(link); await this.send(this.at + m.g, { a: q.a }); this.trail(link, this.at + m.g, { c: 1 });
  }
  // 后来才找到的地址，隔一会儿补一次
  trail(link, to) { for (const t of [500, 1500, 3500, 7000]) setTimeout(() => { if (!link.up && !link.gone && link.more.length) this.send(to, { c: link.more.splice(0) }); }, t); }
}
// 客人：拿着房间码去敲门。成功返回连线；失败抛出原因：none 没有这个房间，nat 找到了但是连不上，off 一家中转都连不上，old 版本不一样，full 人满了
class Knock extends Meet {
  constructor(code, o) { super(code, o); this.g = shortId(10); this.wait = o?.wait || ROOM.wait; }
  async go() {
    const link = this.link = new Link(this.stun), sdp = await link.offer(); let said = false; const key = await roomKey(this.code); this.key = key.key; if (this.halt) { link.drop(); throw new Error('stop'); }
    return new Promise((ok, no) => {
      const end = f => { if (this.done) return; clearInterval(this.again); clearTimeout(this.limit); setTimeout(() => this.close(), f ? 0 : 1500); if (f) { this.done = true; link.drop(); no(new Error(f)); } else ok(link); };
      const ask = r => this.send(key.at, { v: ROOM.v, g: this.g, o: sdp }, r); this.end = end; this.onRelay = r => { if (!said) ask(r); };
      this.got = async m => { if (typeof m.no === 'string') return end(m.no); if (m.c) return link.add(m.c); if (typeof m.a !== 'string' || said) return; said = true; this.onFound?.(); try { await link.accept(m.a); } catch { return end('nat'); } for (const t of [0, 500, 1500, 3500, 7000]) setTimeout(() => { if (!link.up && !link.gone && link.more.length) this.send(key.at, { g: this.g, c: link.more.splice(0) }); }, t); };
      link.onUp = () => end(''); link.onDown = () => end('nat'); this.again = setInterval(() => { if (!said) ask(); }, ROOM.again); this.limit = setTimeout(() => end(said ? 'nat' : this.up ? 'none' : 'off'), this.wait); this.start(key.at + this.g);
    });
  }
  stop() { this.halt = true; this.end?.('stop'); }
}
