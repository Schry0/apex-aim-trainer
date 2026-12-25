// ── 自己试跑：开一间房，连两个人进去，开打、打中、分胜负都走一遍。换新版本之前用，不对就不换 ──
import WebSocket from 'ws';
export async function check(port, udp, X) {
  const over = setTimeout(() => { console.error('试跑超时'); process.exit(1); }, 25000), base = `http://localhost:${port}/`, hi = name => ({ name, uid: 'chk' + name, dev: 'pad', body: 'mid' }); globalThis.WebSocket = WebSocket;
  try {
    const p = await (await fetch(base)).text(); if (!p.includes('data-srv=')) throw new Error('网页不对'); const j = await (await fetch(base + 'api/hi')).json(); if (j.rooms.length !== X.HALL.length) throw new Error('房间不对');
    const join = async (code, make) => { const w = new WebSocket(`ws://localhost:${port}/ws?v=${X.ROOM.v}${code ? '&room=' + code : ''}${make ? '&make=1' : ''}`); w.binaryType = 'arraybuffer'; const got = [], hear = f => new Promise((ok, no) => { const t = setInterval(() => { const m = got.find(f); if (m) { clearInterval(t); clearTimeout(z); ok(m); } }, 10), z = setTimeout(() => { clearInterval(t); no(new Error('等不到回话')); }, 6000); }); w.onmessage = e => { if (typeof e.data === 'string') got.push(JSON.parse(e.data)); }; await new Promise((ok, no) => { w.onopen = ok; w.onerror = no; }); const m = await hear(m => m.ok || m.no); if (m.no) throw new Error('进不去：' + m.no); let n = 0; const say = o => w.send(JSON.stringify({ ...o, _: ++n })); say({ k: 'hi', ...hi(code || 'a') }); const r = await hear(m => m.k === 'room' && m.you); return { w, say, hear, code: m.ok, me: r.you, got }; };
    const A = await join('', true), B = await join(A.code); A.say({ k: 'go' }); await B.hear(m => m.k === 'spawn' && m.id === B.me); A.say({ k: 'hit', L: [{ to: B.me, d: 250, w: 'r301', n: 1 }] }); await A.hear(m => m.k === 'kill' && m.to === B.me); const C = await join(X.HALL[0].code); await C.hear(m => m.k === 'spawn' && m.id === C.me); for (const q of [A, B, C]) q.w.close(); clearTimeout(over); console.log('试跑通过'); process.exit(0);
  } catch (e) { console.error('试跑没过：', e?.stack || e); process.exit(1); }
}
