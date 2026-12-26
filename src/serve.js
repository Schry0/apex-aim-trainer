// ───────────────────────── 官方服务器：一直开着的一台，网页、房间、裁判都在上面，不用谁当主机 ─────────────────────────
// 服务器上的程序在 server 文件夹里，裁判和线路用的就是网页里的这同一份代码。网页是从官方服务器打开的，才有这些；从别的地方打开，和以前一样。
// 连法：先用 WebSocket（TCP，走 443）连上，马上能打；再悄悄开一条 UDP。两条一直量着，哪条快走哪条，丢包的时候两条一起发（wire.js）。
// 有的网络会限制 UDP，有的丢了包 TCP 要等重发，两条都开着就都不怕
// 常开的房间：谁都能进。一个人先逛着，对手一来就重新开始，打完自动换下一张地图
const HALL = [
  { code: 'DUEL22', name: '单挑一号', set: { n: 1, rule: 'round', goal: 5, time: 10, gear: 0 }, maps: ['blue', 'yard'] },
  { code: 'DUEL33', name: '单挑二号', set: { n: 1, rule: 'round', goal: 5, time: 10, gear: 1 }, maps: ['yard', 'blue'] },
  { code: 'TEAM22', name: '双人组队', set: { n: 2, rule: 'tdm', goal: 20, time: 10, gear: 1 }, maps: ['yard', 'newyear', 'dock'] },
  { code: 'TEAM33', name: '三人组队', set: { n: 3, rule: 'tdm', goal: 30, time: 10, gear: 1 }, maps: ['dock', 'forest', 'newyear', 'dust'] },
  { code: 'TEAM55', name: '五人大乱斗', set: { n: 5, rule: 'tdm', goal: 50, time: 15, gear: 1 }, maps: ['dust', 'forest', 'newyear', 'dock'] },
];
const IDLE9 = 240;          // 常开的房间里，几秒一动不动就请出去，把位置让给别人

// 一条 WebSocket 当线用：文字是保证送到的事，二进制是位置。用起来和 net.js 里的 Link 一样
class SockLink {
  constructor(ws) {
    ws.binaryType = 'arraybuffer'; Object.assign(this, { ws, up: true, gone: false, seen: performance.now(), more: [] }); this.onMsg = this.onFast = this.onDown = () => {}; this.sure = { get readyState() { return ws.readyState === 1 ? 'open' : 'closed'; }, send: t => ws.send(t) };
    ws.onmessage = e => { this.seen = performance.now(); if (typeof e.data !== 'string') { if (e.data.byteLength < 4096) this.onFast(new DataView(e.data)); return; } if (e.data.length > 60000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.onMsg(m); }; ws.onclose = ws.onerror = () => this.drop();
  }
  say(o) { if (this.ws.readyState !== 1) return false; this.ws.send(JSON.stringify(o)); return true; }
  // 堵住了就不再塞：位置只要最新的
  push(b) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 12000) this.ws.send(b); }
  drop() { if (this.gone) return; this.gone = true; this.up = false; try { this.ws.close(); } catch { /* 已经关了 */ } this.onDown(); }
  async kind() { return { fam: 's', relay: false, lan: false }; }
}
// 敲服务器的门。make 是请它新开一个房间；不是就进 code 那一间。抛出的原因和 net.js 的 Knock 一样，none 是服务器上没有这一间
class Gate {
  constructor(base, code, make = false) { Object.assign(this, { base, code, make, up: 1, srv: true, ways: ['u'] }); this.onFound = this.onState = () => {}; }
  go() {
    return new Promise((ok, no) => {
      const u = new URL('ws', this.base); u.protocol = u.protocol.replace('http', 'ws'); u.search = new URLSearchParams({ v: ROOM.v, ...(this.code && { room: this.code }), ...(this.make && { make: 1 }) }); u.hash = ''; let over = false; const w = new WebSocket(u), t = setTimeout(() => end('srv'), 9000), end = why => { if (over) return; over = true; clearTimeout(t); w.onopen = w.onmessage = w.onclose = w.onerror = null; if (why) { try { w.close(); } catch { /* 还没连上 */ } no(new Error(why)); } }; this.end = end;
      w.onclose = w.onerror = () => end('srv'); w.onmessage = e => { let m = null; try { m = JSON.parse(e.data); } catch { /* 不是我们的服务器 */ } if (!m || m.no || !m.ok) return end(m?.no || 'srv'); this.code = m.ok; this.onFound(); end(''); ok(new SockLink(w)); };
    });
  }
  stop() { this.end?.('stop'); }
}
