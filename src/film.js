// ───────────────────────── 身法的动图：人怎么走，键什么时候按 ─────────────────────────
// 经过是示范在算好的场地里真做一遍记下来的（tech.js 的 filmOf），不是画的，所以和对局里一模一样。
// 上面是从侧面（转弯的动作从上面）看人怎么走，下面一条一条是每个键按了多久，竖线走到哪就是现在。
const FILMS = new Map(), REEL = .5;                                          // REEL：放慢一半，看得清楚
const TINT = { slide: '#ff8a3d', wall: '#7dd3a0', air: '#8fc4ff', run: '#a9a69e' };
class Film {
  constructor(d) {
    this.d = d; this.t = 0; this.at = []; this.root = el('div', 'film', this.cv = el('canvas'), el('div', 'fl', this.names = el('div', 'fn'), el('div', 'ft', this.rows = el('div', 'fk'), this.head = el('i', 'ph'))));
    this.cv.setAttribute('role', 'img'); this.cv.setAttribute('aria-label', $t`${$t(d.n)}的动图：人怎么走，每个键什么时候按`); UI.bind(this.root, () => this.load());
  }
  // 箱子高度、按多少帧算、换了设备，都要重新来过
  load() {
    const d = this.d, S = App.S, T = App.T, key = [d.id, d.opts.includes('high') && T.high, d.opts.includes('fps') && T.fps].join(), dev = [App.kb, App.tp, App.input.face, COL].join(); if (key !== this.key) { this.key = key; if (!FILMS.has(key)) FILMS.set(key, filmOf(d, S, { ...T, dur: 60 })); this.f = FILMS.get(key); this.t = 0; this.w = 0; this.dev = ''; } if (!this.f || dev === this.dev) return; this.dev = dev;
    const L = this.f.L, n = L.length, real = k => (k === 'run' ? 'fwd' : k), on = (i, k) => i >= 0 && L[i].k.includes(real(k)), lanes = [...new Set(d.how.flatMap(h => h[0]).map(real))].filter(k => k !== 'free' && L.some(q => q.k.includes(k)));
    this.names.replaceChildren(...lanes.map(k => el('span', '', UI.acts(k)))); this.rows.replaceChildren(...lanes.map(k => { const r = el('div'); for (let i = 0; i < n; i++) if (on(i, k) && !on(i - 1, k)) { let j = i; while (j < n && on(j, k)) j++; const b = el('i'); b.style.left = 100 * i / n + '%'; b.style.width = 100 * (j - i) / n + '%'; r.append(b); } return r; }));
    // 每一步是从哪一帧开始的：这一步的键刚按下（“松开前推”是刚松开）的时候
    let from = 0, was = ''; this.at = d.how.map(([ks, , sl]) => { const free = ks.includes('free'), k = real(free ? 'fwd' : ks.includes('jump') ? 'jump' : ks[0]), hit = i => (sl ? L[i].sl && !L[i - 1]?.sl : free ? !on(i, k) && on(i - 1, k) : on(i, k) && !on(i - 1, k)); let i = from + (was === k ? 1 : 0); while (i < n && !hit(i)) i++; if (i >= n) return -1; from = i; was = k; return i; });
  }
  // 现在做到第几步
  get step() { let k = -1; this.at.forEach((a, i) => { if (a >= 0 && a <= this.t) k = i; }); return k; }
  draw(dt) {
    const f = this.f, c = this.cv, W = c.clientWidth, H = c.clientHeight, still = calm.matches; if (!f || W < 60) return; const n = f.L.length; if (still) { if (this.w === W && this.shot === this.dev) return; this.shot = this.dev; this.t = f.at; } else { this.t += dt * 60 * REEL; if (this.t > n + 24) this.t = 0; }
    const k = Math.min(2, devicePixelRatio || 1); if (this.w !== W || this.h !== H) { this.w = W; this.h = H; c.width = Math.round(W * k); c.height = Math.round(H * k); this.fit(); } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); const { U, V, s } = this, i = Math.min(n - 1, Math.floor(this.t)), P = q => [U(q), V(q)];
    // 地面、箱子
    x.fillStyle = '#4a4e55'; for (const b of f.boxes) { if (!f.top && (f.L[0].x < b[0] - 30 || f.L[0].x > b[3] + 30)) continue; x.beginPath(); for (const q of f.top ? [[0, 2], [3, 2], [3, 5], [0, 5]].map(([i, j]) => ({ x: b[i], z: b[j] })) : [[2, 0], [2, b[4]], [5, b[4]], [5, 0]].map(([i, y]) => ({ x: 0, z: b[i], y }))) x.lineTo(...P(q)); x.fill(); } if (!f.top) { x.fillStyle = '#6a6e75'; x.fillRect(0, V({ y: 0 }), W, 1.5); }
    // 走过的路。侧面看画的是身子中间
    x.lineJoin = 'round'; const kind = j => { const b = f.L[j]; return b.sl ? 'slide' : b.w ? 'wall' : b.g ? 'run' : 'air'; }; for (let j = 1; j < n;) { const c = kind(j), past = j <= i; x.strokeStyle = TINT[c]; x.globalAlpha = past ? 1 : .3; x.lineWidth = c === 'slide' ? 4 : 2.4; x.beginPath(); x.moveTo(...P(f.L[j - 1])); while (j < n && kind(j) === c && (j <= i) === past) x.lineTo(...P(f.L[j++])); x.stroke(); } x.globalAlpha = 1; x.lineCap = 'round';
    // 每一步开始的地方：一个淡淡的人影和数字
    const put = []; this.at.forEach((a, j) => { if (a < 0) return; const q = f.L[a], live = this.step === j; this.man(x, q, live ? 0 : .22, a); const [u0, v] = P(q), up = f.top ? 22 : (q.h * .62) * s + 13, hits = () => put.some(p => Math.hypot(p[0] - u, p[1] - y) < 19); let u = u0, y = Math.max(11, v - up); while (hits()) if (y > 11) y--; else u++; put.push([u, y]); x.fillStyle = live ? '#ffcf33' : '#f3efe8'; x.beginPath(); x.arc(u, y, 9, 0, TAU); x.fill(); x.fillStyle = '#17181b'; x.font = '700 13px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(j + 1), u, y + .5); });
    this.man(x, f.L[i], 1, i); this.head.style.left = 100 * Math.min(1, this.t / n) + '%'; this.head.hidden = still; const st = this.step; if (st !== this.st) { this.st = st; this.onStep?.(st); }
  }
  // 把经过放进画布：横着是往前，竖着是高度（从上面看时是左右）
  fit() {
    const { L, top, rot } = this.f, W = this.w, H = this.h, a = this.turn = rot ? L[0].yaw * DEG : 0, ax = Math.sin(a), az = -Math.cos(a), us = L.map(q => q.x * ax + q.z * az), vs = top ? L.map(q => -q.x * az + q.z * ax) : L.map(q => q.y), u0 = Math.min(...us) - 34, u1 = Math.max(...us) + 34, v0 = top ? Math.min(...vs) - 40 : -6, v1 = top ? Math.max(...vs) + 40 : Math.max(...L.map(q => q.y + q.h)) + 22, s = this.s = Math.min((W - 16) / (u1 - u0), (H - 12) / (v1 - v0)), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    this.U = q => W / 2 + (q.x * ax + q.z * az - cu) * s; this.V = top ? q => H / 2 + (-q.x * az + q.z * ax - cv) * s : q => H - 8 - ((q.h ? q.y + q.h * .5 : q.y) - v0) * s;
  }
  man(x, q, a, i) {
    if (!a) return; const { U, V, s } = this, u = U(q); x.globalAlpha = a; x.fillStyle = x.strokeStyle = '#f3efe8';
    if (this.f.top) { const v = V(q), r = Math.max(5, 15 * s), w = (q.yaw - 90) * DEG - this.turn; x.beginPath(); x.arc(u, v, r, 0, TAU); x.fill(); x.lineWidth = Math.max(2, 4 * s); x.beginPath(); x.moveTo(u, v); x.lineTo(u + Math.cos(w) * r * 2.4, v + Math.sin(w) * r * 2.4); x.stroke(); x.globalAlpha = 1; return; }
    // 侧面：滑铲时身子往后仰，跑和跳时往前倾一点
    const L = this.f.L, b = L[Math.min(L.length - 1, i + 1)], e = L[Math.max(0, i - 1)], go = Math.sign(Math.round((e.z - b.z) * 20)), lean = q.sl ? -16 * go : go * 5, y0 = V({ y: q.y }), foot = q.sl ? u + 12 * go * s : u, t = Math.max(3, 13 * s), hy = y0 - (q.h - 8) * s, hx = u + lean * s; x.lineWidth = t; x.beginPath(); x.moveTo(foot, y0 - t / 2); x.lineTo(u + lean * .4 * s, y0 - q.h * .42 * s); x.lineTo(hx, hy + 14 * s); x.stroke(); x.beginPath(); x.arc(hx, hy, Math.max(3, 7.5 * s), 0, TAU); x.fill(); x.globalAlpha = 1;
  }
}
