// ───────────────────────── 触屏：左边摇杆走路，右边滑动转视角，再加一圈按钮 ─────────────────────────
// 按钮按下去，就等于按了键鼠清单（KEYS）里的那个动作，所以开枪、换弹、滑铲都走同一条路；辅助瞄准和后坐力用的是手柄那一套。
// 位置照着 Apex 手游：两边各一个开火键，瞄准、跳、蹲围着右手拇指，武器卡在下面正中。at 是从哪里量起：l 左下角，r 右下角，t 右上角，c 下面正中；
// x、y 是离那里多远，r 是半径（武器卡的 w、h 是宽高的一半）。手机横着拿时一格是一个像素，平板上会放大。drag 是按着它也能拖动转视角
const TBTN = [
  { id: 'fire', n: '开火', at: 'r', x: 122, y: 106, r: 39, drag: true }, { id: 'fire2', n: '左边的开火', at: 'l', x: 54, y: 234, r: 29, i: 'fire' },
  { id: 'ads', n: '瞄准', at: 'r', x: 50, y: 192, r: 29, drag: true }, { id: 'jump', n: '跳跃', at: 'r', x: 42, y: 117, r: 28, drag: true }, { id: 'crouch', n: '下蹲', at: 'r', x: 66, y: 42, r: 28, drag: true },
  { id: 'reload', n: '换弹', at: 'r', x: 202, y: 56, r: 24 }, { id: 'melee', n: '近战', at: 'r', x: 128, y: 194, r: 23 },
  { id: 'power', n: '换倍率', at: 'r', x: 112, y: 254, r: 23 }, { id: 'heal', n: '治疗（对战）', at: 'l', x: 212, y: 46, r: 24, vs: true }, { id: 'nade', n: '投掷物（对战）', at: 'r', x: 200, y: 124, r: 23, vs: true }, { id: 'ping', n: '标点（对战）', at: 'r', x: 48, y: 262, r: 23, vs: true, crew: true },
  { id: 'w1', n: '拿第一把枪', at: 'c', x: -58, y: 31, w: 54, h: 23 }, { id: 'w2', n: '拿第二把枪', at: 'c', x: 58, y: 31, w: 54, h: 23 },
  { id: 'pause', n: '暂停', at: 't', x: 32, y: 32, r: 22 }, { id: 'bag', n: '背包', at: 't', x: 82, y: 32, r: 22 }, { id: 'chat', n: '打字（对战）', at: 't', x: 132, y: 32, r: 22, vs: true, crew: true }, { id: 'stick', n: '摇杆', at: 'l', x: 122, y: 116, r: 54 },
], TID = Object.fromEntries(TBTN.map(b => [b.id, b]));
const TICON = {
  fire: 'M8 21V10c0-3.500 1.800-6 4-7.500 2.200 1.500 4 4 4 7.500v11zM8 16.500h8', ads: 'M12 5.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM12 2v5M12 17v5M2 12h5M17 12h5', jump: 'M12 18V5M6.500 10.500 12 5l5.500 5.500M5 21.500h14', crouch: 'M12 3v13M6.500 10.500 12 16l5.500-5.500M5 21.500h14',
  ping: 'M12 21.500 6.300 13.500a7 7 0 1 1 11.400 0zM12 7v5M9.500 9.500h5', heal: 'M7 7.500h10a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H7A1.500 1.500 0 0 1 5.500 19V9A1.500 1.500 0 0 1 7 7.500zM9.500 7.500V4h5v3.500M12 11v6M9 14h6', nade: 'M8 10h8l1.500 3v4L15.500 20.500h-7L6.500 17v-4zM10 10V6.500h4V10M14 7.500l4 1.500.5 4M6.500 15h11',
  power: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300 21 21M10.500 7.500v6M7.500 10.500h6',
  reload: 'M19.500 12a7.500 7.500 0 1 1-2.400-5.500M19.500 2.500v5h-5', look: 'M2 12s3.800-6.500 10-6.500S22 12 22 12s-3.800 6.500-10 6.500S2 12 2 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z', melee: 'M4 20l4.500-4.500M6 13l5 5M9.500 14.500 19.500 3.500 20.500 4.500 12 17', pause: 'M8.500 5v14M15.500 5v14', run: 'M6 12.500l6-6 6 6M6 18.500l6-6 6 6',
  chat: 'M5.500 5h13A1.500 1.500 0 0 1 20 6.500v8a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 4v-4h-1A1.500 1.500 0 0 1 4 14.500v-8A1.500 1.500 0 0 1 5.500 5zM8 9h8M8 12h5',
  bag: 'M8.500 7V5.500A2.500 2.500 0 0 1 11 3h2a2.500 2.500 0 0 1 2.500 2.500V7M6 20.500V11a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v9.500zM9 14h6v6.500M9 14v6.500M9.500 10.500h5',
  chart: 'M4.500 19.500V11M10 19.500V4.500M15.500 19.500V8.500M3 19.500h18', pad: 'M7.500 7h9a5 5 0 0 1 4.900 4l.900 4.600a2.500 2.500 0 0 1-4.500 1.900L15.600 15H8.400l-2.200 2.500a2.500 2.500 0 0 1-4.500-1.900L2.600 11a5 5 0 0 1 4.900-4zM8 9.400v3.200M6.400 11h3.200M15.800 11h.900', screen: 'M3 5h18v11.500H3zM8.500 20.500h7M12 16.500v4',
  gear: 'M12 5.600a6.400 6.400 0 1 0 0 12.800 6.400 6.400 0 0 0 0-12.800zM12 9.600a2.400 2.400 0 1 0 0 4.800 2.400 2.400 0 0 0 0-4.800zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100',
};
const tIcon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ti'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TICON[k]); s.append(p); return s; };
// 成绩和标题里写的灵敏度，用这几个词拼出来
const TNAME = ['触屏', '触屏摇杆', '开镜', '陀螺仪'];
// 这台设备有没有触摸屏
const TOUCH = typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || (typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches));
// 苹果的手机和平板。iPad 的浏览器自称是 Mac，有触摸屏的就是它
const IOS = TOUCH && (/iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform || ''));
// 按钮的外沿离屏幕边至少多少像素：安卓从边上起手的滑动会变成“返回”。自己摆过的不管
const RIM = 22;
// 滑动一个像素转几度（灵敏度 100% 时）。把手指的移动匀开，用多少秒
const SWIPE = .3, TEASE = [0, .012, .025, .045];

class Touch {
  constructor(input) { this.I = input; this.S = input.S; this.P = new Map(); this.at = {}; this.two = true; this.run = false; this.mx = this.my = 0; this.dx = this.dy = 0; this.v = 0; this.lay(844, 390); input.touch = this; }
  // 屏幕多大，按钮就跟着多大。safe 是刘海和底部横条占掉的边 [上, 右, 下, 左]
  lay(W, H, safe = [0, 0, 0, 0]) {
    const S = this.S, u = this.u = clamp(Math.min(H / 390, W / 760), .78, 1.4) * S.tSize / 100, [st, sr, sb, sl] = this.safe = safe; this.W = W; this.H = H; const up = W < H ? 262 * u : 0;          // 竖着拿的时候，武器卡挪到两边按钮的上面
    // 右手那一组里，跳和下蹲离边最近，只有 14 格：不够 RIM 的时候，整组一起往里挪
    const rim = (v, s) => Math.max(0, RIM - v * u - s);
    for (const b of TBTN) {
      const q = S.tPos[b.id], k = u * (q ? q[2] : 1), hw = (b.w || b.r) * k, hh = (b.h || b.r) * k, x = (q ? q[0] : b.x) * u + (q ? 0 : b.at === 'r' ? rim(14, sr) : b.id === 'fire2' ? rim(25, sl) : 0), y = (q ? q[1] : b.y) * u + (q || b.at !== 'r' ? 0 : rim(14, sb)), cx = b.at === 'l' ? sl + x : b.at === 'c' ? W / 2 + x : W - sr - x, cy = b.at === 't' ? st + y : H - sb - y - (b.at === 'c' ? up : 0);
      this.at[b.id] = { x: clamp(cx, sl + hw + 2, W - sr - hw - 2), y: clamp(cy, st + hh + 2, H - sb - hh - 2), hw, hh, k };
    }
    // 屏幕窄的时候，武器卡往左让一让，别碰到换弹键
    const a = this.at, p = S.tPos; if (W > H && !p.w1 && !p.w2 && !p.reload) { const d = Math.max(0, a.w2.x + a.w2.hw + 6 - a.reload.x + a.reload.hw); a.w1.x -= d; a.w2.x -= d; }
  }
  // 反过来：按钮挪到屏幕上的 (px, py)，算出存档里的横和竖
  spot(b, px, py) { const [st, sr, sb, sl] = this.safe, u = this.u, up = this.W < this.H && b.at === 'c' ? 262 * u : 0, r = v => Math.round(v / u * 10) / 10; return [r(b.at === 'l' ? px - sl : b.at === 'c' ? px - this.W / 2 : this.W - sr - px), r(b.at === 't' ? py - st : this.H - sb - py - up)]; }
  shown(id) { return TID[id].vs ? !!(TID[id].crew ? this.I.crew : this.I.vs) : id === 'fire2' ? this.S.tLeft : id === 'w2' ? this.two : id === 'power' ? !!this.power : true; }
  // 点到了哪个按钮：离得最近的，边上多给一点
  pick(x, y, all) { let b = null, m = 1.18; for (const q of TBTN) { if (!all && (q.id === 'stick' || !this.shown(q.id))) continue; const a = this.at[q.id], d = q.w ? Math.max(Math.abs(x - a.x) / a.hw, Math.abs(y - a.y) / a.hh) : Math.hypot(x - a.x, y - a.y) / a.hw; if (d < m) { m = d; b = q; } } return b; }

  // ── 手指。x、y 是屏幕上的像素，t 是毫秒 ──
  down(id, x, y, t) {
    const S = this.S, b = this.pick(x, y), p = { b, k: 'look', x, y, x0: x, y0: y, ox: x, oy: y, t, go: true, a: [] }, s = this.at.stick; this.P.set(id, p);
    if (b) { p.k = 'btn'; p.go = false; this.press(p); }
    else if (![...this.P.values()].some(q => q.k === 'stick') && (S.tFix ? Math.hypot(x - s.x, y - s.y) < s.hw * 1.9 : x < this.W * .42 && y > this.H * .3)) { p.k = 'stick'; this.run = false; if (S.tFix) { p.ox = s.x; p.oy = s.y; } this.steer(p); }
    this.beat = performance.now();
  }
  move(id, x, y) {
    const p = this.P.get(id), S = this.S; if (!p) return; const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; if (p.k === 'stick') return this.steer(p); if (p.k === 'btn' && !(p.b.drag && S.tDrag)) return;
    // 按钮上的手指稍微动一下不算，真拖开了才转，而且从拖开的地方算起，不会跳一下
    if (!p.go) { if (Math.hypot(x - p.x0, y - p.y0) < 6) return; p.go = true; p.ox = x; p.oy = y; return; }
    this.aim = p; this.dx += dx; this.dy += dy; const R = 56 * this.u, a = x - p.ox, b = y - p.oy, m = Math.hypot(a, b); if (m > R) { p.ox = x - a / m * R; p.oy = y - b / m * R; }          // 右边当摇杆用时，推过头了，圆心跟着手指走，往回推马上就有反应
  }
  up(id, t, lost) { const p = this.P.get(id); if (!p) return; this.P.delete(id); if (p.k === 'stick') { this.mx = this.my = 0; this.run = !lost && p.lock; } else if (p.k === 'btn') this.release(p, t); }
  // 全部松开：暂停、换设备、窗口失焦的时候
  drop() { for (const p of this.P.values()) if (p.k === 'btn') this.release(p, 1e12); this.P.clear(); this.I.tb.clear(); this.mx = this.my = this.dx = this.dy = 0; this.run = false; }
  // 左摇杆。往上推过头就锁定奔跑：松手以后一直跑，再碰一下摇杆就停
  steer(p) { const R = 46 * this.at.stick.k, x = (p.x - p.ox) / R, y = (p.y - p.oy) / R, f = 1 / Math.max(1, Math.hypot(x, y)); this.mx = x * f; this.my = y * f; p.lock = this.S.tRun && y < -1.75 && Math.abs(x) < -y * .6; }
  press(p) {
    const I = this.I, S = this.S, id = p.b.id, on = a => { p.a.push(a); I.tb.add(a); I.thit.add(a); I.when[a] = performance.now(); }; this.el?.classList && this.n[id].classList.add('dn');
    if (id === 'fire' || id === 'fire2') { if (S.tOne && !I.adsOn) on('ads'); on('fire'); }
    // 瞄准：点一下切换，或者按住；两种都行的时候，按得短是切换，按得久就松手关镜
    else if (id === 'ads') { if (I.adsOn || S.tZoom === 'tap') I.thit.add('zoom'); else { on('ads'); p.mix = S.tZoom === 'mix'; } }
    else if (id === 'crouch') { if (S.tDuck) on('crouch'); else { I.thit.add('duck'); I.when.duck = performance.now(); } }
    // 武器卡：点另一把是换枪，点手上这把是收起来
    else if (id === 'w1' || id === 'w2') { const g = App.game; I.thit.add(g && !g.away && g.swapTo < 0 && g.cur === +(id === 'w2') ? 'stow' : id); }
    else if (id !== 'chat') on(id);
  }
  release(p, t) { const I = this.I; if (p.b.id === 'chat') Talk.open(); this.el?.classList && this.n[p.b.id].classList.remove('dn'); for (const a of p.a) if (![...this.P.values()].some(q => q.a.includes(a))) I.tb.delete(a); if (p.mix && t - p.t < 250) I.thit.add('zoom'); }

  // ── 给对局用的 ──
  // 右手放在屏幕上，就当摇杆上有一点输入，辅助瞄准一直在
  get hold() { for (const p of this.P.values()) if (p.k === 'look' || (p.k === 'btn' && p.b.drag)) return true; return false; }
  // 按着治疗、投掷物按钮往哪边拖，用来在轮盘里挑。往上、往右是正数
  get wheel() { for (const p of this.P.values()) if (p.k === 'btn' && p.b.vs) return [(p.x - p.x0) / (40 * this.u), (p.y0 - p.y) / (40 * this.u)]; return NIL; }
  // [左横, 左竖, 右横, 右竖]，和手柄一样往下是正数。右边两个只有选了“摇杆”才有
  get sticks() { const p = this.S.tMode === 'stick' && this.aim && [...this.P.values()].includes(this.aim) ? this.aim : null, R = 56 * this.u; return [this.run ? 0 : this.mx, this.run ? -1 : this.my, p ? (p.x - p.ox) / R : 0, p ? (p.y - p.oy) / R : 0]; }
  // 这一帧视角转几度（腰射，往右往下是正）。手指的移动是一格一格来的，先攒着，再用十几毫秒匀开，转起来就和推摇杆一样顺
  turn(dt) {
    if (this.S.tMode === 'stick') { this.dx = this.dy = 0; return [0, 0]; } const T = TEASE[this.S.tSmooth], k = T ? 1 - Math.exp(-dt / T) : 1, x = this.dx * k, y = this.dy * k; this.dx -= x; this.dy -= y;
    // 滑得快就多转一点：每秒 500 像素以下没有，2500 以上加满
    this.v += (Math.hypot(x, y) / dt - this.v) * (1 - Math.exp(-dt / .03)); const q = SWIPE * this.S.tSens / 100 * (1 + this.S.tAcc / 100 * smooth(500, 2500, this.v)); return [x * q, y * q];
  }

  // ── 画面上的按钮 ──
  mount(root) {
    this.el = root; this.n = {}; this.last = {}; root.setAttribute('aria-hidden', 'true');
    for (const b of TBTN) { const n = this.n[b.id] = el('div', 'tb' + (b.w ? ' cd' : '') + (b.id === 'stick' ? ' st' : '')); n.dataset.b = b.id; if (b.id === 'stick') n.append(this.nub = el('i')); else if (b.w) n.append(el('b'), el('span')); else n.append(tIcon(b.i || b.id)); root.append(n); }
    root.append(this.lk = el('div', 'tb lk', tIcon('run')));
    // 事件都在 window 上收：哪怕按钮这一层还没显示，手指一碰画面也能接过来
    const own = e => App.mode === 'play' && e.pointerType !== 'mouse' && !App.wait && !App.tall && !e.target.closest?.('.chat'), on = (k, f) => addEventListener(k, f, { passive: false });
    on('pointerdown', e => { if (!own(e)) return; this.I.dev = 'touch'; if (App.board?.tap(e.clientX, e.clientY) || App.hud?.tap(e.clientX, e.clientY)) return; this.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); }); on('pointermove', e => { if (this.P.has(e.pointerId)) this.move(e.pointerId, e.clientX, e.clientY); });
    for (const k of ['pointerup', 'pointercancel']) on(k, e => { this.up(e.pointerId, e.timeStamp, k === 'pointercancel'); if (App.refull && k === 'pointerup' && App.mode === 'play') { App.refull = false; App.enter(); } });
    // 不让浏览器自己滚动、放大、下拉刷新、从边上滑返回。苹果的浏览器在菜单里也会从边上翻页，那里只拦空白的地方，点按钮、滑列表不受影响
    for (const k of ['touchstart', 'touchmove']) on(k, e => { const x = e.touches?.[0]?.clientX ?? 99; if (e.cancelable && !e.target.closest?.('button, .chat') && (App.mode === 'play' || (IOS && k === 'touchstart' && (x < 22 || x > innerWidth - 22) && !e.target.closest('input, textarea, summary, .row, .it')))) e.preventDefault(); }); on('gesturestart', e => { if (App.mode === 'play') e.preventDefault(); });
  }
  // 窗口大小、按钮设置变了以后，重新摆一次
  place() {
    if (!this.el) return; const cs = getComputedStyle(document.documentElement), S = this.S, edge = k => parseFloat(cs.getPropertyValue('--s' + k)) || 0; this.lay(innerWidth, innerHeight, ['t', 'r', 'b', 'l'].map(edge)); this.el.style.setProperty('--to', S.tAlpha / 100);
    for (const b of TBTN) { const a = this.at[b.id], n = this.n[b.id], q = n.style; q.width = a.hw * 2 + 'px'; q.height = a.hh * 2 + 'px'; q.fontSize = clamp(15 * a.k, 13, 22) + 'px'; n.hidden = !this.shown(b.id) && !this.el.classList.contains('ed'); q.transform = `translate(${a.x - a.hw}px, ${a.y - a.hh}px)`; }
    // 血条跟在武器卡上面，帧率让开暂停键
    const w = this.at.w1, p = ['pause', 'bag', ...(this.shown('chat') ? ['chat'] : [])].map(k => this.at[k]).filter(a => a.y - a.hh < 70 && a.x > innerWidth / 2).sort((a, b) => a.x - a.hw - b.x + b.hw)[0], css = document.documentElement.style, near = !!p; css.setProperty('--tc', (w.y > innerHeight * .5 ? innerHeight - w.y + w.hh + 8 : 16) + 'px'); css.setProperty('--tr', (near ? innerWidth - p.x + p.hw + 10 : 14) + 'px');
    const r = 20 * this.at.stick.k; Object.assign(this.lk.style, { width: 2 * r + 'px', height: 2 * r + 'px' }); this.lk.hidden = true; this.last = {};
  }
  show(on) { if (!this.el) return; this.el.hidden = !on; if (on) return this.place(); this.drop(); Panels.turn(App.wasTall = false); }
  put(k, v, f) { if (this.last[k] !== v) { this.last[k] = v; f(v); } }
  // 每帧：摇杆的位置、武器卡上的字
  paint(g) {
    const a = this.at.stick, n = this.n, R = 46 * a.k; let p = null; for (const q of this.P.values()) if (q.k === 'stick') p = q; const bx = p ? p.ox : a.x, by = p ? p.oy : a.y, [mx, my] = this.sticks, lock = this.run || !!p?.lock;
    this.put('st', `${bx},${by}`, () => { n.stick.style.transform = `translate(${bx - a.hw}px, ${by - a.hh}px)`; this.lk.style.transform = `translate(${bx - 20 * a.k}px, ${by - a.hh - 52 * a.k}px)`; }); this.put('nub', `${mx.toFixed(3)},${my.toFixed(3)}`, () => { this.nub.style.transform = `translate(${mx * R}px, ${my * R}px)`; });
    this.put('sto', !!p, v => n.stick.classList.toggle('dn', v)); this.put('lkv', this.S.tRun && (this.run || (!!p && my < -.85)), v => { this.lk.hidden = !v; }); this.put('lko', lock, v => this.lk.classList.toggle('dn', v));
    const two = g.slots.length > 1, power = !!g.gun.optic.alt && !g.away, vs = !!this.I.vs + 2 * !!this.I.crew; if (two !== this.two || power !== this.power || vs !== this.wasVs) { this.two = two; this.power = power; this.wasVs = vs; this.place(); } if (vs & 1) this.gear(g.sack); this.put('rl', g.away, v => { n.reload.replaceChildren(tIcon(v ? 'look' : 'reload')); for (const b of [n.fire, n.fire2]) b.replaceChildren(tIcon(v ? 'melee' : 'fire')); }); this.put('low', !g.away && g.gun.ammo <= g.gun.magMax * .25 && !g.gun.reloading, v => n.reload.classList.toggle('low', v)); this.put('zo', this.I.adsOn, v => n.ads.classList.toggle('on', v)); this.put('du', !!g.pl.duck, v => n.crouch.classList.toggle('on', v));
    g.slots.forEach((q, i) => { const c = n[i ? 'w2' : 'w1'], on = g.cur === i && !g.away; this.put('n' + i, $t(q.w.s), v => { c.firstChild.textContent = v; }); this.put('a' + i, `${q.ammo} / ${q.magMax}`, v => { c.lastChild.textContent = v; }); this.put('o' + i, on, v => c.classList.toggle('on', v)); });
  }

  // 治疗、投掷物按钮：画着现在选的是哪一种，角上是还剩几个
  gear(K) { for (const [b, L, i, c] of [['heal', HEALS, K.sel, K.bag], ['nade', NADES, K.pick, K.nade]]) { const n = this.n[b], k = c[i]; this.put('gi' + b, i, () => n.replaceChildren(gearIcon(L[i].id), el('small'))); this.put('gn' + b, k, v => { n.lastChild.textContent = v; n.classList.toggle('none', !c.some(q => q > 0)); }); this.put('go' + b, b === 'heal' ? !!K.use : !!K.th, v => n.classList.toggle('on', v)); } }

  // ── 自己摆按钮：拖着走，点一下选中，再改大小 ──
  edit(done) {
    const S = this.S, L = this.el, nm = el('b'), say = el('p', '', $t('拖动按钮换位置。点一下选中，再改大小。')), size = d => { const b = TID[this.sel]; if (!b) return UI.toast($t('先点一个按钮')); const q = S.tPos[b.id] || [b.x, b.y, 1]; S.tPos[b.id] = [q[0], q[1], Math.round(clamp(q[2] + d, .6, 1.8) * 100) / 100]; fresh(); }; let at = null; this.sel = '';
    const fresh = () => { this.place(); for (const b of TBTN) this.n[b.id].classList.toggle('sel', b.id === this.sel); const b = TID[this.sel]; nm.textContent = b ? $t(b.n) + ` ${Math.round((S.tPos[b.id]?.[2] ?? 1) * 100)}%` : ''; }, end = () => { UI.close(L); L.classList.remove('ed'); bar.remove(); L.onpointerdown = L.onpointermove = L.onpointerup = L.onpointercancel = null; L.setAttribute('aria-hidden', 'true'); $('menu').hidden = false; this.show(false); App.changed(); App.render(true); done?.(); };
    const bar = el('div', 'te', say, el('div', 'acts', UI.btn('−', () => size(-.1), 'sm', { k: 'te-' }), nm, UI.btn('+', () => size(.1), 'sm', { k: 'te+' }), UI.btn($t('全部放回原位'), () => { S.tPos = {}; this.sel = ''; fresh(); }, 'sm', { k: 'te0' }), UI.btn($t('完成'), end, 'pri sm', { k: 'teok' }))); bar.querySelector('.pri').dataset.first = '';
    L.classList.add('ed'); L.removeAttribute('aria-hidden'); L.append(bar); this.two = this.power = true; L.hidden = false; this.n.w1.firstChild.textContent = $t(WBYID[App.T.weapon].s); this.n.w2.firstChild.textContent = $t(WBYID[App.T.weapon2].s); for (const k of ['w1', 'w2']) this.n[k].lastChild.textContent = ''; $('menu').hidden = true; UI.open(L, end); fresh();
    L.onpointerdown = e => { if (e.target.closest('.te')) return; const b = this.pick(e.clientX, e.clientY, true); this.sel = b?.id || ''; if (b) { const a = this.at[b.id]; at = [e.pointerId, a.x - e.clientX, a.y - e.clientY]; try { L.setPointerCapture(e.pointerId); } catch { /* 模拟的触摸 */ } } fresh(); };
    L.onpointermove = e => { if (!at || at[0] !== e.pointerId) return; const b = TID[this.sel], a = this.at[b.id], [st, sr, sb, sl] = this.safe, x = clamp(e.clientX + at[1], sl + a.hw + 2, this.W - sr - a.hw - 2), y = clamp(e.clientY + at[2], st + a.hh + 2, this.H - sb - a.hh - 2); S.tPos[b.id] = [...this.spot(b, x, y), S.tPos[b.id]?.[2] ?? 1]; fresh(); }; L.onpointerup = L.onpointercancel = () => { at = null; };
  }
}
