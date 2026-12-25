// 联机测试公用：自己拨的钟、自己造的网络（延迟、抖动、丢包、断线）
import { readFileSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8');
export const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// 一个自己拨的钟：到点的事按时间先后做
export class Clock {
  constructor() { this.now = 1000; this.Q = []; this.id = 0; } at(ms, f, every = 0) { const e = { t: this.now + Math.max(0, ms), f, every, id: ++this.id }; this.Q.push(e); return e.id; } off(id) { this.Q = this.Q.filter(e => e.id !== id); }
  async run(ms) { const end = this.now + ms; for (;;) { let b = null; for (const e of this.Q) if (e.t <= end && (!b || e.t < b.t || (e.t === b.t && e.id < b.id))) b = e; if (!b) break; this.now = Math.max(this.now, b.t); if (b.every) b.t += b.every; else this.off(b.id); b.f(); await null; await null; } this.now = end; }
}
export const world = () => { const c = new Clock(), X = new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', 'devicePixelRatio', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', ORDER.slice(0, ORDER.indexOf('ui')).map(rd).join('\n') + ';return{Wire,WIRE,Gauge,PV,PK,Trail,packStates,readStates,readRelay,relayCode,relayIce,sdpKeep,Rival,packState,WBYID,Room,Ref,VS,cleanSet,lossPct,HOP,HopLane,Peers,Deputy}')({ addEventListener() {} }, { addEventListener() {} }, () => ({}), {}, () => {}, 1, { now: () => c.now }, (f, ms) => c.at(ms, f), id => c.off(id), (f, ms) => c.at(ms, f, ms), id => c.off(id)); return { c, X }; };
// 一条假的线：fast 会丢、会乱序；sure 一定送到、按次序，但丢了要过一会儿才发现、才重发，后面的都得跟着等。
// 等多久照着真的 Chrome 量的：单程 45 毫秒、丢 8% 的时候，丢一次多等 200 毫秒左右；再丢就要等 0.4 秒往上
export const line = (c, r, o) => {
  const mk = () => ({ up: true, seen: c.now, more: [], onMsg() {}, onFast() {}, onDown() {}, kind: async () => ({ fam: o.fam || 4, relay: !!o.relay, lan: false }), sure: { readyState: 'open' }, drop() { if (this.gone) return; this.gone = true; this.up = false; this.sure.readyState = 'closed'; this.onDown(); } }), a = mk(), b = mk(), lag = () => o.lag - Math.log(1 - r()) * (o.jit || 0), N = { a, b, o, sent: 0, bytes: 0, cut() { for (const x of [a, b]) x.drop(); } }; let hold = [0, 0], full = [0, 0];
  for (const [k, x, y] of [[0, a, b], [1, b, a]]) { x.push = buf => { N.sent++; N.bytes += buf.byteLength; if (o.dead || x.gone || r() < (o.loss || 0)) return; const d = buf.slice(0); let q = 0; if (o.bw) { full[k] = Math.max(full[k], c.now) + (buf.byteLength + 90) / o.bw * 1000; q = full[k] - c.now; } c.at(lag() + q, () => { if (y.gone) return; y.seen = c.now; y.onFast(new DataView(d)); if (r() < (o.dup || 0)) y.onFast(new DataView(d)); }); }; x.sure.send = t => { if (o.dead) return; let w = 0, rto = Math.max(120, o.lag * 4.5); while (r() < (o.loss || 0)) { w += rto; rto = Math.min(3000, Math.max(400, rto * 2)); } hold[k] = Math.max(hold[k], c.now + w + lag()); c.at(hold[k] - c.now, () => { if (y.gone) return; y.seen = c.now; y.onMsg(JSON.parse(t)); }); }; } return N;
};
export const pair = (o, seed = 5) => { const { c, X } = world(), r = rng(seed), N = line(c, r, o), A = new X.Wire(N.a, { first: true, ways: [] }), B = new X.Wire(N.b, { ways: [] }); return { c, X, r, N, A, B }; }, pc = (L, q) => [...L].sort((a, b) => a - b)[Math.floor((L.length - 1) * q)];
