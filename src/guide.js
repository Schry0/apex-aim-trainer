// ───────────────────────── 标点：给队友指路 ─────────────────────────
// 点一下是“去这里”，准星对着敌人就是“敌人”，连点两下也是“敌人”；按住出轮盘挑。对着队友的标点再点一下是“收到”，对着自己的就是取消。
// 标点先告诉主机的裁判，裁判只转给同一队的人，对手的网页一个字也收不到。图标、颜色、说法都是 Aimpex 自己的
// n 名字，d 轮盘上的说明，s 队友看到的那句话，c 颜色，t 留几秒
const PINGS = [
  { id: 'go', n: '去这里', d: '大家往这边走', s: '去这里', c: '#ffcf5a', t: 25 }, { id: 'foe', n: '敌人', d: '这里有敌人', s: '这里有敌人', c: '#ff5a4d', t: 12 }, { id: 'push', n: '进攻', d: '从这里打进去', s: '从这里打进去', c: '#ff9a3d', t: 25 },
  { id: 'hold', n: '守这里', d: '守住这个位置', s: '守住这里', c: '#6fd08c', t: 30 }, { id: 'look', n: '看着这边', d: '盯住这个方向', s: '看着这边', c: '#63c7ff', t: 25 }, { id: 'been', n: '有动静', d: '刚才这里有人', s: '刚才这里有动静', c: '#c79bff', t: 20 },
];
// 每人最多留几个；按住多久出轮盘，多快算连点两下（秒）；最远标到多少米；离准星几度以内算对着标点、对着敌人；几秒里最多标几个；自己标的先画出来，最多等主机几秒；比这还高就算天上（英寸）
const PIN = { max: 3, wheel: .2, twice: .34, reach: 160, near: 2.6, foe: 3.2, rate: [6, 3], wait: 1.5, sky: 330 };
// 队友一人一种颜色：头顶的名字、小地图、左下角那一栏、标点上的名字都用它。按编号给，同一队里不重复，中途有人进出也不换
const CREW = ['#6db4ff', '#7ee0a1', '#ffb86b', '#d9a5ff', '#f3e36b'];
function crewOf(P, id) { const p = P.get(id), used = []; for (const q of [...P.values()].filter(q => q.team === p?.team).sort((a, b) => a.id - b.id)) { let i = q.id % CREW.length; while (used.includes(i) && used.length < CREW.length) i = (i + 1) % CREW.length; used.push(i); if (q === p) return CREW[i]; } return CREW[0]; }
// 位置记到十分之一英寸：标在跟前的时候，差半英寸就能看出来
const tenth = v => Math.round(v * 10) / 10;
// 打字：一句最多几个字；几秒里最多说几句；最多留几句；对局里一句显示几秒
const CHAT = { max: 60, rate: [5, 8], keep: 40, show: 9 };
const TALKS = ['打得好', '再来一局#聊天', '等我一下', '一起上', '帮帮我', '谢谢', '抱歉', '哈哈哈'];
const cleanSay = s => [...String(s ?? '').slice(0, 400).replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, CHAT.max).join('');
// 从 a 看过去，b 离看的方向差几度
const offBy = (a, d, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.sqrt(x * x + y * y + z * z) || 1; return Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / l, -1, 1)) / DEG; };

// 自己这边的标点。只有对战（Arena）里有
class Pins {
  constructor(g) { this.g = g; this.L = []; this.w = null; this.at = -9; }
  // 每一帧看按键。轮盘开着的时候，鼠标和右摇杆用来挑，不转视角
  frame(dt, inp) {
    const g = this.g; for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; q.a += dt; if (q.a > (q.n ? PINGS[q.t].t : PIN.wait)) this.L.splice(i, 1); } if (g.dead || !g.room.on || g.sack.w) { this.w = null; return inp; }
    if (!this.w && inp.chatHit) { this.w = { k: 'talk', m: TALKS.length, t: 0, x: 0, y: 0, i: -1, open: true }; g.ev.push({ k: 'wheel' }); }
    if (!this.w && inp.pingHit) this.w = { k: 'ping', m: PINGS.length, t: 0, x: 0, y: 0, i: 0, open: false }; const w = this.w; if (!w) return inp; const dn = !!(w.k === 'talk' ? inp.chat : inp.ping); let o = inp; w.t += dt; if (dn && w.t > PIN.wheel && !w.open) { w.open = true; g.ev.push({ k: 'wheel' }); }
    if (w.open) { o = { ...inp, rx: 0, ry: 0, mdx: 0, mdy: 0, gx: 0, gy: 0, fire: false, ads: false }; g.sack.point(w, inp); } if (!dn) { this.w = null; if (w.k === 'talk') { if (w.i >= 0) g.room.say({ k: 'chat', q: w.i }); } else if (w.open) this.put(w.i); else this.tap(); } return o;
  }
  get eye() { const p = this.g.pl; return [p.x, p.y + p.eye, p.z]; }
  get dir() { return dirOf(this.g.view.yaw, this.g.view.pitch, []); }
  // 准星指着哪：最先碰到的墙、箱子或者地。指着天上就停在半空：场地边上，或者八米多高的地方。不管哪一种，都在准星正中
  spot() { const e = this.eye, d = this.dir, L = PIN.reach * M, h = this.g.sack.yard.ray(...e, d[0] * L, d[1] * L, d[2] * L), m = this.g.map?.size || [1e4, 1e4], z = -AR.at * M, to = (i, lo, hi) => (d[i] > 1e-6 ? hi - e[i] : d[i] < -1e-6 ? lo - e[i] : 1e9) / (d[i] || 1), far = h ? Math.max(0, h[0] * L - 3) : Math.max(0, Math.min(L, to(0, -m[0] / 2 * M, m[0] / 2 * M), to(2, z - m[1] / 2 * M, z + m[1] / 2 * M), d[1] > 0 ? to(1, 0, Math.max(PIN.sky, e[1] + 90)) : L)); return [0, 1, 2].map(i => e[i] + d[i] * far); }
  // 准星旁边看得见的敌人：和他一样远，还是在准星正中
  foe() { const e = this.eye, d = this.dir; let b = null, m = 1; for (const t of this.g.targets) { if (!t.alive || t.stuck) continue; const h = this.g.tall(t), c = [t.x, t.y + h * .6, t.z], far = Math.hypot(c[0] - e[0], c[2] - e[2]) || 1, k = offBy(e, d, c) / Math.max(PIN.foe, Math.atan(26 / far) / DEG); if (k < m && (this.g.sack.yard.clear(...e, ...c) || this.g.sack.yard.clear(...e, t.x, t.y + h * .92, t.z))) { m = k; b = Math.min((c[0] - e[0]) * d[0] + (c[1] - e[1]) * d[1] + (c[2] - e[2]) * d[2], d[1] < -1e-6 ? (t.y + 2 - e[1]) / d[1] : 1e9); } } return b && [0, 1, 2].map(i => e[i] + d[i] * b); }
  // 准星旁边的标点
  near() { const e = this.eye, d = this.dir; let b = null, m = PIN.near; for (const q of this.L) { if (!q.n) continue; const k = offBy(e, d, q.p); if (k < m) { m = k; b = q; } } return b; }
  tap() {
    const g = this.g, two = g.now - this.at < PIN.twice; if (two) { this.at = -9; return this.put(1, true); } const q = this.near(); if (q) return q.by === g.room.me ? g.room.say({ k: 'unping', n: q.n }) : q.ok.includes(g.room.me) ? null : g.room.say({ k: 'gotit', n: q.n });
    this.at = g.now; this.put(-1);
  }
  // i 是哪一种，-1 是自己看着办。re：把刚才那一个换掉（连点两下）
  put(i, re = false) {
    const g = this.g, f = i === -1 || i === 1 ? this.foe() : null, t = i < 0 ? +!!f : i, p = (f || this.spot()).map(tenth), old = re ? this.L.filter(q => q.by === g.room.me).at(-1) : null; if (old) this.L.splice(this.L.indexOf(old), 1);
    this.L.push({ n: 0, by: g.room.me, t, p, a: 0, ok: [] }); g.ev.push({ k: 'ping', t, by: g.room.me, mine: true }); g.room.say({ k: 'ping', t, p, ...(re && { re: 1 }) });
  }
  // ── 裁判转过来的 ──
  hear(m) {
    const g = this.g, L = this.L, me = g.room.me; if (m.k === 'ping') { if (!PINGS[m.t] || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite)) return; this.L = L.filter(q => !(m.off || []).includes(q.n) && !(m.by === me && !q.n)); this.L.push({ n: m.n, by: m.by, t: m.t, p: m.p, a: 0, ok: [] }); if (m.by !== me) g.ev.push({ k: 'ping', t: m.t, by: m.by, x: m.p[0], z: m.p[2] }); }
    else if (m.k === 'unping') this.L = L.filter(q => q.n !== m.n); else { const q = L.find(q => q.n === m.n); if (q && !q.ok.includes(m.by)) { q.ok.push(m.by); g.ev.push({ k: 'gotit', by: m.by, to: q.by, mine: m.by === me }); } }
  }
}
// ── 裁判那边：记着谁标了什么，只告诉同一队的 ──
const Pinner = {
  crew(t, m) { for (const q of this.side(t)) this.send(q.id, m); },
  ping(p, m) {
    const now = this.now(), v = m.p, t = m.t | 0; if (this.st !== 'play' || !p.alive || !this.map || !PINGS[t] || !Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) return; p.pt = (p.pt || []).filter(x => now - x < PIN.rate[1]); if (p.pt.length >= PIN.rate[0]) return; p.pt.push(now);
    const X = this.map.size[0] / 2 * M, Z = this.map.size[1] / 2 * M, L = this.pins.filter(o => o.by === p.id), off = []; if (m.re && L.length && now - L.at(-1).at < PIN.wait) off.push(L.pop().n); while (L.length >= PIN.max) off.push(L.shift().n);
    const o = { n: ++this.pinN, by: p.id, team: p.team, at: now, ok: [] }; this.pins = this.pins.filter(q => !off.includes(q.n) && now - q.at < 40); this.pins.push(o); this.crew(p.team, { k: 'ping', n: o.n, by: p.id, t, p: [clamp(v[0], -X, X), clamp(v[1], 0, 1200), clamp(v[2], -AR.at * M - Z, -AR.at * M + Z)].map(tenth), ...(off.length && { off }) });
  },
  unping(p, m) { const o = this.pins.find(q => q.n === m.n && q.by === p.id); if (!o) return; this.pins.splice(this.pins.indexOf(o), 1); this.crew(o.team, { k: 'unping', n: o.n }); },
  // 说一句话：现成的只传编号；说得太快的不发，只告诉他自己
  chat(p, m) {
    const now = this.now(), q = Number.isInteger(m.q) && m.q >= 0 && m.q < TALKS.length ? m.q : -1, t = q < 0 ? cleanSay(m.t) : ''; if (q < 0 && !t) return; p.said = (p.said || []).filter(x => now - x < CHAT.rate[1]); if (p.said.length >= CHAT.rate[0]) return this.send(p.id, { k: 'chat', id: p.id, no: 1 }); p.said.push(now); p.act = now;
    const team = !!m.team && this.set.n > 1, o = { k: 'chat', id: p.id, ...(q < 0 ? { t } : { q }), ...(team && { team: 1 }) }; if (team) this.crew(p.team, o); else this.send(null, o);
  },
  gotit(p, m) { const o = this.pins.find(q => q.n === m.n && q.team === p.team && q.by !== p.id && !q.ok.includes(p.id)); if (!o) return; o.ok.push(p.id); this.crew(o.team, { k: 'gotit', n: o.n, by: p.id }); },
};

// ── 小地图的底图：从上往下看 ──
// 地面有高有低的图，光看高度分不出哪是墙、哪是二楼的地。所以从两边的出生点走一遍（迈得上半米，往下随便跳）：走得到的是地，越高越亮；走不到的是墙和箱子，按比旁边的地高多少来画
const floorsOf = m => {
  const [A, B] = m.size, n = Math.max(A, B) > 90 ? 3 : 4, W = Math.ceil(A * n), H = Math.ceil(B * n), N = W * H, L = wallsOf(m).cover, G = new Float32Array(N), D = new Float32Array(N).fill(-1), who = new Int16Array(N).fill(-1), top = (b, i, j) => (b[7] ? boxTop(b, ((i + .5) / n - A / 2) * M, -(AR.at + B / 2 - (j + .5) / n) * M) : b[4]) / M;
  L.forEach((b, k) => { const slab = b[1] / M > .05, x0 = Math.max(0, Math.round((b[0] / M + A / 2) * n)), x1 = Math.min(W, Math.round((b[3] / M + A / 2) * n)), z0 = Math.max(0, Math.round((B / 2 + b[2] / M + AR.at) * n)), z1 = Math.min(H, Math.round((B / 2 + b[5] / M + AR.at) * n)); for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const c = j * W + i, h = top(b, i, j); if (slab) { if (h > D[c]) D[c] = h; } else if (h > G[c]) { G[c] = h; who[c] = k; } } });
  // 两层一起走：0 是地上，1 是桥面、楼板上
  const S = new Uint8Array(N * 2), Q = new Int32Array(N * 2); let q = 0, e = 0; const at = c => (c < N ? G[c] : D[c - N]), add = (c, h) => { for (const d of [c, c + N]) { const v = at(d); if (S[d] || v < 0 || v - h > .55 || (d >= N && v <= G[c])) continue; S[d] = 1; Q[e++] = d; } };
  for (const t of [0, 1]) for (let k = 0; k < 8; k++) for (const lone of [false, true]) { const p = spawnOf(m, t, k, lone); if (!p) continue; const i = clamp(Math.floor((p[0] + A / 2) * n), 0, W - 1), j = clamp(Math.floor((B / 2 - p[1]) * n), 0, H - 1); add(j * W + i, Math.max(p[3] || 0, G[j * W + i]) + .1); }
  while (q < e) { const d = Q[q++], c = d % N, h = at(d), i = c % W; if (i) add(c - 1, h); if (i < W - 1) add(c + 1, h); if (c >= W) add(c - W, h); if (c < N - W) add(c + W, h); }
  // 墙和箱子旁边的地有多高，一圈一圈往里传
  const F = new Float32Array(N).fill(-1); q = e = 0; for (let c = 0; c < N; c++) if (S[c]) { F[c] = G[c]; Q[e++] = c; } while (q < e) { const c = Q[q++], i = c % W; for (const d of [i ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) if (d >= 0 && d < N && F[d] < 0) { F[d] = F[c]; Q[e++] = d; } }
  return { n, W, H, G, D, S, F, who };
};
const CHART = new WeakMap();
function chart(m, team) {
  const C = CHART.get(m) || []; if (C[team]) return C[team]; const { n: s, W, H, G, D, S, F, who } = C.f ||= floorsOf(m), N = W * H, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), I = x.createImageData(W, H), P = I.data, tint = fullArena(m).map(b => (/^#[0-9a-f]{6}$/i.test(b.c) ? hex(b.c).map(v => v * 255) : null)); let lo = 1e9, hi = -1e9; for (let i = 0; i < N; i++) if (S[i]) { lo = Math.min(lo, G[i]); hi = Math.max(hi, G[i]); } const span = Math.max(2, hi - lo);
  for (let i = 0; i < N; i++) {
    let r, g, b; if (S[i]) { const k = 46 + 40 * (G[i] - lo) / span, t = who[i] >= 0 && tint[who[i]]; r = k; g = k * 1.08; b = k * 1.2; if (t) { const v = Math.max(...t) || 1, u = k * 1.25 / v; r = lerp(r, t[0] * u, .55); g = lerp(g, t[1] * u, .55); b = lerp(b, t[2] * u, .55); } } else { const k = clamp((G[i] - Math.max(0, F[i]) - .4) / 2.4, 0, 1); r = lerp(122, 190, k); g = lerp(112, 179, k); b = lerp(95, 158, k); }
    if (D[i] >= 0) { const u = S[N + i], a = u ? .5 : .3, v = u ? 150 : 176; r = lerp(r, v, a); g = lerp(g, v * 1.05, a); b = lerp(b, v * 1.1, a); } P[i * 4] = r; P[i * 4 + 1] = g; P[i * 4 + 2] = b; P[i * 4 + 3] = 255;
  }
  x.putImageData(I, 0, 0);
  // 斜坡画几道横线；自己这头蓝边，对面红边
  for (const b of fullArena(m)) if (b.r) { const X = (b.x - b.w / 2 + m.size[0] / 2) * s, Y = (m.size[1] / 2 - b.z - b.d / 2) * s, w = b.w * s, d = b.d * s, side = b.r.includes('x'); x.fillStyle = 'rgba(16,18,22,.34)'; for (let i = .6; i < (side ? w : d) / s; i += 1.2) side ? x.fillRect(X + i * s, Y, .3 * s, d) : x.fillRect(X, Y + i * s, w, .3 * s); }
  x.lineWidth = .7 * s; for (const [y, k] of [[H - .35 * s, team ? 1 : 0], [.35 * s, team ? 0 : 1]]) { x.strokeStyle = k ? '#e0523f' : '#3f8fe8'; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); } x.strokeStyle = '#8d939c'; x.lineWidth = 1; x.strokeRect(.5, .5, W - 1, H - 1); C[team] = { c, s }; CHART.set(m, C); return C[team];
}
// 离自己多少米（往东、往北），换成小地图上往右、往上多少米。yaw 是小地图上面对着的方向
const onRadar = (dx, dz, yaw) => { const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG); return [dx * c - dz * s, dx * s + dz * c]; };
