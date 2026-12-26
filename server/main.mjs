#!/usr/bin/env node
// ───────────────────────── Aimpex 官方服务器 ─────────────────────────
// 一个程序管四件事：发网页，开房间、当裁判，办 https 证书，自己更新。装的办法见 setup.sh。
// 裁判、线路、地图检查不另写一份：直接用网页 index.html 里的那一份代码，所以服务器和网页永远是同一个版本。
// 人连上来先走 WebSocket（TCP 443），再开一条 UDP（WebRTC），两条一起量着，见 src/serve.js 和 src/wire.js。
import http from 'node:http'; import https from 'node:https'; import dgram from 'node:dgram'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'; import { promisify } from 'node:util'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { keepCert } from './cert.mjs'; import { keepFresh } from './fresh.mjs'; import { keepPlug } from './plug.mjs';

const E = process.env, ROOT = path.resolve(E.AIMPEX_ROOT || fileURLToPath(new URL('..', import.meta.url))), DATA = E.AIMPEX_DATA || '/var/lib/aimpex', DEV = !!E.DEV, WEB = +(E.HTTP ?? 80), TLS = +(E.HTTPS ?? 443), CHECK = process.argv.includes('--check');
export const LIMIT = { rooms: 60, all: 300, per: +(E.PER || 14), msgs: 400, burst: 1600, bytes: 65536, empty: 150000 };          // 最多几间房、几条连线；一个地址最多几条；一条线一秒最多几句话、攒着最多几句；一句话最大；自己开的房间空了多久收掉（毫秒）
const log = (...a) => console.log(new Date().toISOString().slice(5, 19).replace('T', ' '), ...a);

// ── 从网页里把裁判那部分代码读出来 ──
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), MARK = '/*── 下面是界面 ──*/';
function core() {
  const b = html.indexOf(MARK), a = html.lastIndexOf('\n<script>', b); if (a < 0 || b < 0) throw new Error('index.html 里找不到裁判的代码');
  return new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', 'devicePixelRatio', html.slice(html.indexOf('{', a) + 1, b) + ';return{Room,Ref,Wire,SockLink,ROOM,HALL,SET0,cleanSet,cleanCode,roomCode,vetArena,rawArena,ARENAS,VER}')({ addEventListener() {} }, { addEventListener() {} }, () => ({}), {}, () => {}, 1);
}
const X = core(), VER = X.VER, NAME = (E.NAME || '香港').slice(0, 20);

// ── UDP：所有人共用一个端口 ──
const lan = () => Object.values(os.networkInterfaces()).flat().find(x => x.family === 'IPv4' && !x.internal)?.address || '127.0.0.1', IP = E.IP || lan(); let ndc = null, UDP = 0, hold = null;
const free = p => new Promise(ok => { const s = dgram.createSocket('udp4'); s.once('error', () => ok(false)); s.bind(p, () => s.close(() => ok(true))); });
async function openUdp() { if (E.UDP === '0') return; const hi = +(E.UDP || 49200), lo = +(E.UDP_LOW || Math.max(1024, hi - 40)); try { ndc = (await import('node-datachannel')).default; ndc.setSctpSettings({ minRetransmitTimeout: 120, maxRetransmitTimeout: 800 }); } catch (e) { return log('UDP 的库装不上，只走 TCP：', e.message); } for (let p = hi; p >= lo; p--) if (await free(p)) try { hold = new ndc.IceUdpMuxListener(p); if (!(await free(p))) { UDP = p; return; } hold.stop(); } catch { /* 换下一个 */ } hold = null; log('UDP 端口都被占了，只走 TCP'); }          // hold 一开张就把端口占住：中转（coturn）也用这一段，不占住会被它拿走
// 一条 UDP 线。浏览器先说，这边答。答的时候把自己的公网地址写进去：云服务器自己只知道内网地址
class UdpLink {
  constructor() {
    Object.assign(this, { up: false, gone: false, seen: performance.now(), more: [] }); this.onUp = this.onDown = this.onMsg = this.onFast = () => {}; const p = this.pc = new ndc.PeerConnection('p', { iceServers: [], enableIceUdpMux: true, portRangeBegin: UDP, portRangeEnd: UDP, maxMessageSize: LIMIT.bytes });
    p.onStateChange(s => { if (s === 'failed' || s === 'closed') this.drop(); }); p.onDataChannel(c => this.wire(c)); const me = this; this.sure = { get readyState() { return me.up ? 'open' : 'closed'; }, send: t => me.c1?.sendMessage(t) };
  }
  wire(c) {
    const k = c.getLabel(); if (k !== 'fast' && k !== 'sure') return c.close(); this[k === 'fast' ? 'c0' : 'c1'] = c; const go = () => { if (!this.up && !this.gone && this.c0?.isOpen() && this.c1?.isOpen()) { this.up = true; this.seen = performance.now(); this.onUp(); } }; c.onOpen(go); c.onClosed(() => this.drop());
    c.onMessage(m => safe(() => { if (this.gone) return; this.seen = performance.now(); if (k === 'fast') { if (typeof m === 'string' || m.byteLength > 4096) return; const u = m instanceof ArrayBuffer ? new Uint8Array(m) : m; this.onFast(new DataView(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength))); return; } if (typeof m !== 'string' || m.length > 60000) return; let o; try { o = JSON.parse(m); } catch { return; } if (o && typeof o === 'object') this.onMsg(o); })); go();
  }
  answer(sdp) {
    return new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('slow')), 4000), end = () => { const d = this.pc.localDescription(); if (!d?.sdp) return; clearTimeout(t); ok(d.sdp.split('\r\n').filter(l => !l.startsWith('a=candidate:')).flatMap(l => (l === 'a=end-of-candidates' ? [] : l.startsWith('a=mid:') ? [l, `a=candidate:1 1 UDP 2122317823 ${IP} ${UDP} typ host`, 'a=end-of-candidates'] : [l])).join('\r\n')); };
      this.pc.onGatheringStateChange(s => { if (s === 'complete') end(); }); try { this.pc.setRemoteDescription(sdp.split('\r\n').filter(l => !l.startsWith('a=candidate:')).join('\r\n'), 'offer'); } catch (e) { clearTimeout(t); no(e); }
    });
  }
  say(o) { if (!this.up) return false; try { return this.c1.sendMessage(JSON.stringify(o)); } catch { return false; } }
  push(b) { if (!this.up || this.c0.bufferedAmount() > 12000) return; try { this.c0.sendMessageBinary(new Uint8Array(b)); } catch { /* 正在断开 */ } }
  add() { /* 不用知道对方的地址，等他找上来 */ }
  drop() { if (this.gone) return; this.gone = true; this.up = false; try { this.pc.close(); } catch { /* 已经关了 */ } this.onDown(); }
  async kind() { return { fam: 'u', relay: false, lan: false }; }
}

// ── 房间 ──
const HALL = new Map(), map = id => X.ARENAS.find(m => m.id === id) || X.ARENAS[0]; let conns = 0; const byIp = new Map();
const safe = f => { try { f(); } catch (e) { log('出错了：', e?.stack || e); } };
function open(code, o = {}) {
  const maps = (o.maps || []).map(map), m = maps[0] || map('yard'), R = X.Room.serve({ code, set: { ...o.set, map: m.id }, map: m, maps, title: o.name || '', auto: !!o.auto, wire: raw => Object.assign(new X.Wire(raw, { ways: [], route: w => (w === 'u' && UDP ? new UdpLink() : null) }), { who: raw.who }) });
  R.idle = performance.now(); R.timer = setInterval(() => safe(() => { if (R.links.size) { R.idle = performance.now(); R.ref.tick(); R.beat(); } else if (!o.auto && performance.now() - R.idle > LIMIT.empty) shut(R); }), 25); R.halt = () => clearInterval(R.timer); HALL.set(code, R); return R;
}
const shut = R => { clearInterval(R.timer); HALL.delete(R.code); };
for (const h of X.HALL) open(h.code, { ...h, auto: true });
const online = () => { let n = 0; for (const R of HALL.values()) n += R.ref.P.size; return n; };
// 每个人的线路好不好，写成一行一行的字，sudo aimpex 直接拿来看。名字是玩家自己起的，里面的控制符去掉
const pct = v => (v < .001 ? '0' : (v * 100).toFixed(v < .1 ? 1 : 0)) + '%';
function lines() {
  const L = []; for (const R of HALL.values()) for (const [id, w] of R.links) {
    const p = R.ref.P.get(id), b = w.best, g = b?.g; if (!p || !g || g.rtt == null) continue; const u = w.L.some(l => l.w === 'u'), bad = !u ? '只有 TCP：防火墙的 UDP 没放行，或者他那边的网络不让走' : g.out > .03 ? '香港到他那边在丢包：看看优选流量包开着没有、用完没有' : g.rtt > 120 ? '绕路了或者离得远：看看优选流量包开着没有、用完没有' : '';
    L.push(`${String(p.name).replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, '').slice(0, 20)}（${R.ref.title || R.code}）：${b.w === 'u' ? 'UDP' : 'TCP'}，来回 ${Math.round(g.rtt)} 毫秒，发给他丢 ${pct(g.out)}，他发来丢 ${pct(g.in)}${bad ? '  ← ' + bad : ''}`); } return L;
}
const list = () => ({ ok: 1, v: X.ROOM.v, ver: VER, name: NAME, on: online(), udp: UDP > 0, rooms: [...HALL.values()].filter(R => R.ref.auto).map(R => { const s = R.ref.set; return { code: R.code, name: R.ref.title, n: s.n, rule: s.rule, goal: s.goal, gear: s.gear, map: R.ref.map.id, on: R.ref.P.size, st: R.ref.st }; }) });

// ── 外接的一层 ── 环境变量 PLUGIN 写着一个 .mjs 文件，就先装上它：能管谁进得来（账号），能加自己的网页。没有写，就是有链接的人都能进。
// 它 export default 一个函数，收到 { data, name, ver, dev, log, players, kick }，返回这些，都可以不写：
//   page(q, r, 路径)  自己答了这个网页请求就返回 true        enter(q)  这个人是谁，返回一个名字；返回空就不让进房间
//   hi(q)  加在 /api/hi 里的东西；me: { n: 名字, links: [[写什么, 去哪], …] }（admin、pass、out 会写成管理、改密码、退出登录） 会显示在“对战”页上        check()  试跑的时候叫一次
let PLUG = null; const players = () => [...HALL.values()].flatMap(R => [...R.links].map(([id, w]) => { const p = R.ref.P.get(id), g = w.best?.g; return p && { who: w.who, name: p.name, room: R.ref.title || R.code, udp: w.best?.w === 'u', ms: g?.rtt == null ? null : Math.round(g.rtt), out: g?.out ?? 0, in: g?.in ?? 0 }; }).filter(Boolean)), kick = (who, why = 'kick') => { let n = 0; for (const R of HALL.values()) for (const [id, w] of [...R.links]) if (w.who === who) { w.say({ k: 'bye', why }); w.drop(); n++; void id; } return n; };
if (E.PLUGIN) try { PLUG = await (await import(pathToFileURL(path.resolve(E.PLUGIN)))).default({ data: DATA, name: NAME, ver: VER, dev: DEV || CHECK, log, players, kick }); if (CHECK) { await PLUG.check?.(); PLUG = null; } else log('外接的一层装上了'); } catch (e) { log('外接的一层装不上，先不开门：', e?.stack || e); process.exit(3); }          // 装不上就不开，免得变成谁都能进

// 有人连上来。先答他进没进得去，进得去就把这条线交给房间
function greet(w, q, ip, who) {
  const no = why => { w.send(JSON.stringify({ no: why })); setTimeout(() => w.terminate(), 1500); }, v = q.get('v'), code = X.cleanCode(q.get('room')), make = q.get('make') === '1'; if (+v !== X.ROOM.v) return no('old'); if (PLUG?.enter && !who) return no('login'); if (conns >= LIMIT.all || (byIp.get(ip) || 0) >= LIMIT.per) return no('busy');
  let R = code && HALL.get(code); if (!R) { if (!make) return no('none'); if (HALL.size >= LIMIT.rooms) return no('busy'); let c = code; while (!c || HALL.has(c)) c = X.roomCode(); R = open(c); } if (who) kick(who, 'twice'); if (R.ref.full) return no('full');          // 一个账号只在一个地方打：后来的算数
  conns++; byIp.set(ip, (byIp.get(ip) || 0) + 1); w.once('close', () => { conns--; const n = byIp.get(ip) - 1; if (n > 0) byIp.set(ip, n); else byIp.delete(ip); });
  let has = LIMIT.burst, at = performance.now(); w.on('message', () => { const t = performance.now(); has = Math.min(LIMIT.burst, has + (t - at) / 1000 * LIMIT.msgs); at = t; if (--has < 0) w.terminate(); });          // 话太多的断开
  w.send(JSON.stringify({ ok: R.code })); const l = new X.SockLink(w); l.who = who; const f = [l.ws.onmessage, l.ws.onclose]; w.onmessage = e => safe(() => f[0](e)); w.onclose = w.onerror = e => safe(() => f[1](e)); safe(() => R.guest(l));
}

// ── 网页 ──
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.zip': 'application/zip', '.sh': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' }, FILES = new Map(), br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip);
const put = (url, buf, ext) => FILES.set(url, { buf, type: TYPE[ext] || 'application/octet-stream', tag: '"' + createHash('sha256').update(buf).digest('hex').slice(0, 20) + '"', age: ext === '.html' ? 0 : 86400 });
function shelve() {
  put('/', Buffer.from(html.replace('<html ', () => `<html data-srv="${NAME.replace(/["&<>]/g, '')}" `)), '.html'); const walk = d => { let L = []; try { L = fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }); } catch { return; } for (const f of L) { const p = d + '/' + f.name; if (f.isDirectory()) walk(p); else if (f.isFile() && !f.name.startsWith('.')) put('/' + p, fs.readFileSync(path.join(ROOT, p)), path.extname(f.name)); } }; for (const d of ['voice', 'downloads', 'intro']) walk(d);
  // 网页先压好，省得每次现压：两兆多压成几百 K
  for (const f of FILES.values()) if (/^text|json/.test(f.type)) { br(f.buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: f.age ? 5 : 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: f.buf.length } }).then(b => { f.br = b; }).catch(() => {}); gz(f.buf, { level: 8 }).then(b => { f.gz = b; }).catch(() => {}); }
}
const HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }, WORD = new Map();          // WORD 是办证书时要答的暗号
const send = (r, code, type, body, more = {}) => { r.writeHead(code, { ...HEAD, 'content-type': type, 'content-length': Buffer.byteLength(body), ...more }); r.end(r.req.method === 'HEAD' ? '' : body); };
const json = (r, o) => send(r, 200, TYPE['.json'], JSON.stringify(o), { 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
function page(q, r) {
  if (q.method !== 'GET' && q.method !== 'HEAD') return send(r, 405, TYPE['.txt'], '405'); let p = '/'; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { return send(r, 400, TYPE['.txt'], '400'); }
  if (p === '/api/hi') return json(r, { ...list(), ...PLUG?.hi?.(q) }); if (p === '/api/ping') { r.writeHead(204, { ...HEAD, 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); return r.end(); } if (p === '/api/room') { const c = X.cleanCode(new URL(q.url, 'http://x').searchParams.get('c')); return json(r, { ok: +HALL.has(c) }); }
  if (p === '/index.html') p = '/'; const f = FILES.get(p); if (!f) return send(r, 404, TYPE['.txt'], '404'); const h = { etag: f.tag, 'cache-control': f.age ? `public, max-age=${f.age}` : 'no-cache', vary: 'accept-encoding' }, A = String(q.headers['accept-encoding'] || ''); if (q.headers['if-none-match'] === f.tag) { r.writeHead(304, { ...HEAD, ...h }); return r.end(); }
  const [b, e] = f.br && /\bbr\b/.test(A) ? [f.br, 'br'] : f.gz && /\bgzip\b/.test(A) ? [f.gz, 'gzip'] : [f.buf, '']; send(r, 200, f.type, b, { ...h, ...(e && { 'content-encoding': e }) });
}
const wss = new WebSocketServer({ noServer: true, maxPayload: LIMIT.bytes, perMessageDeflate: false });
const serve = S => { S.on('request', async (q, r) => { try { if (PLUG?.page && await PLUG.page(q, r, new URL(q.url, 'http://x').pathname)) return; page(q, r); } catch (e) { log('网页出错：', e.message); r.destroy(); } }); S.on('upgrade', (q, s, h) => { s.on('error', () => {}); let u; try { u = new URL(q.url, 'http://x'); } catch { return s.destroy(); } if (u.pathname !== '/ws') return s.destroy(); s.setNoDelay(true); let who = null; try { who = PLUG?.enter?.(q) || null; } catch (e) { log('外接的一层出错：', e.message); } wss.handleUpgrade(q, s, h, w => { w.on('error', () => {}); safe(() => greet(w, u.searchParams, q.socket.remoteAddress || '', who)); }); }); S.headersTimeout = 15000; S.requestTimeout = 60000; return S; };
const listen = (S, p) => new Promise((ok, no) => { S.once('error', no); S.listen(p, () => { S.off('error', no); S.on('error', e => log(e.message)); ok(S.address().port); }); });

// ── 开张 ──
const HOST = E.DOMAIN || IP, URL_ = DEV ? `http://${E.DOMAIN || 'localhost'}` : `https://${HOST}${TLS === 443 ? '' : ':' + TLS}`, STATE = { ok: false, url: URL_ + '/', ver: VER, cert: '', until: 0, udp: 0, tcp: 0 }, note = o => { Object.assign(STATE, o, { at: Date.now(), on: online() }); if (!CHECK) try { fs.writeFileSync(path.join(DATA, 'status.json'), JSON.stringify(STATE)); } catch { /* 写不了就算了 */ } };
shelve(); await openUdp(); note({ udp: UDP });
if (DEV || CHECK) { const p = await listen(serve(http.createServer()), CHECK ? 0 : WEB); note({ ok: true, url: `http://localhost:${p}/`, tcp: p }); log(`测试用，没有 https：http://localhost:${p}/，UDP ${UDP || '没有'}`); process.send?.({ port: p, udp: UDP }); if (CHECK) await (await import('./check.mjs')).check(p, UDP, X); }
else {
  let S = null; const plain = http.createServer((q, r) => { const m = /^\/\.well-known\/acme-challenge\/([\w-]+)$/.exec(q.url); if (m) { const t = WORD.get(m[1]); return t ? send(r, 200, 'text/plain', t) : send(r, 404, 'text/plain', '404'); } if (S) { r.writeHead(301, { location: URL_ + (q.url.startsWith('/') ? q.url : '/') }); return r.end(); } send(r, 503, TYPE['.html'], `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="10"><title>Aimpex</title><p style="font:18px sans-serif;margin:3em">证书还没办好，过一会儿自动刷新。<br>${String(STATE.cert).replace(/[<&]/g, '')}</p>`); });
  await listen(plain, WEB); log('80 端口开了，等证书');
  await keepCert({ dir: path.join(DATA, 'tls'), names: [E.DOMAIN || IP], word: WORD, log, on: async ({ key, cert, until }) => { if (S) S.setSecureContext({ key, cert }); else { S = serve(https.createServer({ key, cert, minVersion: 'TLSv1.2' })); await listen(S, TLS); log('开张了：' + URL_ + '/'); } note({ ok: true, cert: 'ok', until, tcp: TLS }); }, bad: t => note({ cert: t }) });
  keepFresh({ root: ROOT, data: DATA, from: E.UPDATE ?? 'https://schry0.github.io/apex-aim-trainer/', busy: online, log, bye: () => { for (const R of HALL.values()) for (const l of R.links.values()) l.say({ k: 'bye', why: 'reboot' }); } }); if (E.PLUG_REPO) keepPlug({ repo: E.PLUG_REPO, data: DATA, root: ROOT, busy: online, log, bye: () => { for (const R of HALL.values()) for (const l of R.links.values()) l.say({ k: 'bye', why: 'reboot' }); } }); setInterval(() => note({}), 60000).unref(); let had = false; setInterval(() => safe(() => { const L = lines(); if (L.length || had) fs.writeFileSync(path.join(DATA, 'lines.txt'), L.join('\n') + (L.length ? '\n' : '')); had = L.length > 0; }), 4000).unref();
}
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => { for (const R of HALL.values()) for (const l of R.links.values()) l.say({ k: 'bye', why: 'reboot' }); setTimeout(() => process.exit(0), 400); });
let hurt = 0; setInterval(() => { hurt = Math.max(0, hurt - 1); }, 5000).unref(); for (const s of ['uncaughtException', 'unhandledRejection']) process.on(s, e => { log('没接住的错：', e?.stack || e); if (++hurt > 40) process.exit(1); });          // 偶尔一个错不停下；一直错就让系统重新拉起来
