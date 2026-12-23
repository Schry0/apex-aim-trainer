// ───────────────────────── 输入层：手柄、键鼠、按键映射、校准、震动 ─────────────────────────
// 按键编号用浏览器“标准手柄”的编号：0 下 1 右 2 左 3 上 4 LB 5 RB 6 LT 7 RT 8 视图 9 菜单 10 左摇杆 11 右摇杆 12–15 方向键 上下左右
const ACTS = [
  { id: 'fire', n: '开火', b: 7, k: 'Mouse0' }, { id: 'ads', n: '瞄准', b: 6, k: 'Mouse2' }, { id: 'jump', n: '跳跃', b: 0, k: 'Space' }, { id: 'crouch', n: '下蹲 / 滑铲', b: 1, k: 'KeyC' },
  { id: 'reload', n: '换弹', b: 2, k: 'KeyR' }, { id: 'swap', n: '切换武器', b: 3, k: 'KeyQ' }, { id: 'sprint', n: '冲刺', b: 10, k: 'ShiftLeft' }, { id: 'melee', n: '近战', b: 11, k: 'KeyV' },
  { id: 'opUp', n: '下一个瞄具', b: 12, k: 'KeyT' }, { id: 'opDn', n: '上一个瞄具', b: 13, k: 'KeyG' }, { id: 'mulDn', n: '灵敏度减一档', b: 14, k: 'BracketLeft' }, { id: 'mulUp', n: '灵敏度加一档', b: 15, k: 'BracketRight' },
];
const BTN_SETS = [{ id: 'def', n: '默认' }, { id: 'lb', n: 'LB 跳', m: { jump: 4 } }, { id: 'lbrb', n: 'LB 跳 RB 蹲', m: { jump: 4, crouch: 5 } }, { id: 'r3', n: '右摇杆蹲', m: { crouch: 11, melee: 1 } }, { id: 'cus', n: '自定义' }];
const STICKS = [{ n: '默认', d: '左摇杆移动，右摇杆转视角。' }, { n: '左撇子', d: '左右摇杆功能对调。' }, { n: '传统#摇杆', d: '左摇杆前后移动加左右转，右摇杆左右平移加上下看。' }, { n: '传统左撇子', d: '传统布局，左右摇杆对调。' }];
const GLYPH = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '视图', '菜单', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '创建', '选项', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'],
  ns: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
};
const MAC = /Mac/.test(navigator.platform);
// 滚轮每转一格做什么。游戏里 TS 就是把滚轮绑成“前进”
const WHEEL = [{ v: 'fwd', n: '前进（TS）' }, { v: 'jump', n: '跳跃' }, { v: 'swap', n: '切换武器' }, { v: 'off', n: '不用' }], MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
// 键鼠用哪个键开镜。有些浏览器的“鼠标手势”会抢走右键，所以可以换
const ADS_KEYS = [{ v: 'Mouse2', n: '右键' }, { v: 'Mouse4', n: '侧键（前）' }, { v: 'Mouse3', n: '侧键（后）' }, { v: 'Mouse1', n: '中键' }, { v: 'KeyE', n: 'E 键' }, { v: 'KeyF', n: 'F 键' }];
// MB（攀爬加速）用哪个键触发，和游戏里的“攀爬加速激活”一样。单独的键只有键鼠有，手柄选了它就按跳跃键算
const MB_BY = [{ v: 'jump', n: '跳跃键' }, { v: 'crouch', n: '下蹲键' }, { v: 'key', n: '单独的键' }, { v: 'off', n: '关闭' }], MB_KEYS = [{ v: 'KeyE', n: 'E 键' }, { v: 'KeyF', n: 'F 键' }, { v: 'Mouse4', n: '侧键（前）' }, { v: 'Mouse3', n: '侧键（后）' }];
const EDGE = /\bEdg\//.test(navigator.userAgent), FS_KEY = MAC ? ['Option', 'Enter'] : ['Alt', 'Enter'];          // 切换全屏的按键
const PADNAME = { xbox: 'Xbox 手柄', ps: 'PlayStation 手柄', ns: 'Switch 手柄' };
// 索尼手柄的名字就叫 Wireless Controller，微软的叫 Xbox Wireless Controller，所以先认 Xbox
const padKind = id => (/xbox|xinput|045e/i.test(id) ? 'xbox' : /054c|playstation|dualshock|dualsense|wireless controller/i.test(id) ? 'ps' : /057e|switch|joy-?con|pro controller/i.test(id) ? 'ns' : 'xbox');
const SWAP = { 4: 6, 6: 4, 5: 7, 7: 5 };
// 浏览器认不出的手柄，先按最常见的三种按键顺序对应到 Xbox 布局：安卓手柄、Linux 下的 Xbox 手柄、老式 DirectInput 手柄。
// 返回的格式和校准的结果一样。trig 表示第 3、第 6 根轴停在 -1，那是扳机，不是右摇杆
function guessPad(g, trig) {
  const ax = g.axes.length, own = ax < 6, n = g.buttons.length - (own ? 4 : 0); if (n < 10) return null; const c = {}, A = (i, a) => { c['a' + i] = { a, r: 0, s: 1 }; };
  (n >= 15 ? [0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14] : ax === 8 && n === 11 ? [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10] : [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11]).forEach((b, i) => { if (b >= 0) c[i] = { b }; });
  const [x, y] = ax >= 10 ? (trig ? [3, 4] : [2, 5]) : ax === 8 ? [3, 4] : [2, 3]; A(0, 0); A(1, 1); A(2, x); A(3, y); if (x === 3) for (const [i, a] of [[6, 2], [7, 5]]) if (trig || ax === 8) c[i] = { a, r: -1, s: 1 };
  // 方向键：Chrome 放在第 10 根轴上，八个方向八个数；Linux 是最后两根轴；Firefox 是最后四个按键
  if (ax >= 10) [[12, -1], [13, .143], [14, .714], [15, -.429]].forEach(([i, v]) => { c[i] = { a: 9, v }; }); else if (own) for (let i = 0; i < 4; i++) c[12 + i] = { b: n + i }; else [[12, ax - 1, -1], [13, ax - 1, 1], [14, ax - 2, -1], [15, ax - 2, 1]].forEach(([i, a, s]) => { c[i] = { a, r: 0, s }; });
  return c;
}
// 校准步骤：[提示, 写到哪里]；前四步是摇杆，其余是按键
const CAL = [['把左摇杆推到最右', 'a0'], ['把左摇杆推到最下', 'a1'], ['把右摇杆推到最右', 'a2'], ['把右摇杆推到最下', 'a3'], ['按住右扳机', 7], ['按住左扳机', 6], ['按最下面的键（A / ✕）', 0], ['按右边的键（B / ○）', 1], ['按左边的键（X / □）', 2], ['按上面的键（Y / △）', 3], ['按左肩键', 4], ['按右肩键', 5], ['按菜单键', 9], ['按下左摇杆', 10], ['按下右摇杆', 11], ['方向键 上', 12], ['方向键 下', 13], ['方向键 左', 14], ['方向键 右', 15]];

class Input {
  constructor(S, cv) {
    this.S = S; this.pad = null; this.b = new Float32Array(17); this.on = new Uint8Array(17); this.was = new Uint8Array(17); this.ax = [0, 0, 0, 0]; this.keys = new Set(); this.khit = new Set(); this.mdx = this.mdy = 0; this.dev = 'none'; this.blockedPads = false; this.seen = {}; this.nav = []; this.rep = {}; this.adsOn = false; this.quiet = 0; this.drift = [0, 0]; this.locked = false; this.own = false; this.escAt = -1e9; this.usedAt = 0; this.px = 1; this.wh = { fwd: 0, jump: 0, swap: 0, off: 0 }; this.wa = 0; this.wt = -1e9; this.rb = false; this.rd = this.rm = 0; this.clean = false; this.side = 0; this.fab = this.fxy = false;
    this.out = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, crouch: false, swap: false, sprintHit: false, jump: false, jumpHit: false, boostHit: false, crouchHit: false, reloadHit: false, meleeHit: false, lookHit: false, swapHit: false, stowHit: false, tap: 0, tx: 0, ty: 0, mdx: 0, mdy: 0, pad: false };
    addEventListener('gamepadconnected', e => { this.fresh = e.gamepad.index; }); addEventListener('gamepaddisconnected', e => { if (this.pad && e.gamepad.index === this.pad.index) this.lost = true; });
    addEventListener('keydown', e => { if (this.typing(e)) return; if (!e.repeat) { this.keys.add(e.code); this.khit.add(e.code); } if (this.locked || this.playing) { this.dev = 'kb'; if (e.code !== 'F11' && e.code !== 'F12' && !e.metaKey && !e.ctrlKey) e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); });
    addEventListener('mousedown', e => { if (this.locked) { if (e.button === 2) { this.rb = !!(e.buttons & 2); this.rd = this.rm = 0; } if (e.button > 2) this.side++; this.keys.add('Mouse' + e.button); this.khit.add('Mouse' + e.button); this.dev = 'kb'; e.preventDefault(); } }); addEventListener('mouseup', e => { this.keys.delete('Mouse' + e.button); if (e.button === 2 && this.rd > 60) this.clean = true; if (e.button > 2 && (this.side || this.locked || this.playing)) { this.side = 0; e.preventDefault(); } }); addEventListener('auxclick', e => { if (this.locked || this.playing) e.preventDefault(); });          // 侧键松开时，浏览器会前进或后退，得拦住
    // 移动鼠标。最后一段：右键没收到松开，再动鼠标时却已经没按着了，就是被浏览器的鼠标手势拿走了。
    // 浏览器自己会补发没有移动量、也不带按键的假事件，所以要连着三次真的移动才算
    addEventListener('mousemove', e => { if (this.locked) { this.mdx += e.movementX || 0; this.mdy += e.movementY || 0; if (e.movementX || e.movementY) this.dev = 'kb'; const d = Math.abs(e.movementX) + Math.abs(e.movementY); if (d && this.keys.has('Mouse2')) { if (e.buttons & 2) { this.rd += d; this.rm = 0; } else if (this.rb && ++this.rm > 2) { this.keys.delete('Mouse2'); this.clean = false; this.onSteal?.(); } } } }); addEventListener('contextmenu', e => { if (this.locked || this.playing) e.preventDefault(); });
    addEventListener('wheel', e => { if (!this.locked && !this.playing) { const s = Math.sign(e.deltaY); if (s && s !== this.ws) { this.ws = s; this.onWheel?.(); } return; } e.preventDefault(); if (!this.locked && this.dev !== 'kb') return; const n = this.notch(e); if (n) { this.dev = 'kb'; this.wh[n < 0 ? this.S.wheelUp : this.S.wheelDn] += Math.abs(n); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === cv; this.mdx = this.mdy = 0; if (this.locked || !was) return; if (!this.own) this.escAt = performance.now(); this.own = false; this.onUnlock?.(); });          // own 是页面自己放开的，不是玩家按了 Esc
  }
  // 一个滚轮事件算几格，往上是负数。按着 Shift 时，浏览器把数值放在横向那一栏；网页缩放以后一格不是正好 120；
  // Mac 上的 Safari 和 Firefox，慢慢滚一格的数值特别小，所以一个事件算一格。触控板松手以后的惯性不算
  wheel(e) {
    const md = e.deltaMode, y = e.deltaY || (e.shiftKey ? e.deltaX : 0), sf = 'webkitDirectionInvertedFromDevice' in e; if (!y || e.momentum) return 0;
    const w = Math.abs(e.deltaY ? e.wheelDeltaY : e.wheelDeltaX) / 120 || 0, one = MAC && (md === 1 || (sf && y % 1 !== 0)), n = one ? 1 : w >= .5 ? Math.max(1, Math.round(w)) : md === 1 ? Math.abs(y) / 3 : md ? 1 : w || Math.abs(y) / 100;
    return Math.sign(y) * n * (MAC && (sf ? e.webkitDirectionInvertedFromDevice : this.S.wheelNat) ? -1 : 1);          // Mac 的“自然滚动”会把上下反过来，只有 Safari 会告诉网页
  }
  // 普通滚轮一次正好一格；触控板和高精度滚轮是一点一点来的，攒够一格才算
  notch(e) {
    const t = performance.now(), d = this.wheel(e); if (!d) return 0;
    if (t - this.wt > 250 || d * this.wa < 0) this.wa = 0; this.wt = t; this.wa += d; const n = Math.trunc(this.wa + Math.sign(d) * .001); this.wa -= n; return n;
  }
  typing(e) { const t = e.target; return t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range')); }
  list() {
    try { const l = navigator.getGamepads ? navigator.getGamepads() : []; this.blockedPads = false; return [...l].filter(g => g && g.connected !== false && (g.buttons.length >= 4 || g.axes.length >= 2)); }
    catch { this.blockedPads = true; return []; }                // 页面被嵌在不允许使用手柄的框架里
  }
  // 每帧最先调用：读手柄原始状态
  poll(now) {
    const dt = Math.min(.1, Math.max(0, now - (this.pt ?? now)) / 1000); this.pt = now;
    const L = this.list(), had = this.pad; let g = null, best = -1;
    // 多个手柄时用最近有动作的那个
    for (const p of L) { const a = p.buttons.some(b => b.pressed || b.value > .5) || p.axes.slice(0, 4).some(v => Math.abs(v) > .6), s = this.seen[p.index] ||= { t: -1 }; if (a) s.t = now; if (s.t > best || !g) { best = s.t; g = p; } }
    if (g && had && had.index !== g.index && this.seen[g.index].t < now - 50) g = L.find(p => p.index === had.index) || g;
    this.pad = g; this.was.set(this.on); if (g && (!had || had.id !== g.id)) { this.kind = padKind(g.id); this.onPad?.(true); } if (!g && had) { this.on.fill(0); this.b.fill(0); this.ax.fill(0); this.onPad?.(false); }
    if (g) {
      const c = this.S.cal[g.id] || (g.mapping !== 'standard' && this.auto(g)), th = TRIG[this.S.trig].v;
      if (c) { for (let i = 0; i < 4; i++) { const q = c['a' + i]; this.ax[i] = q ? clamp(((g.axes[q.a] ?? 0) - q.r) * q.s / (1 - Math.min(.6, Math.abs(q.r))), -1, 1) : 0; } for (let i = 0; i < 17; i++) { const q = c[i]; this.b[i] = !q ? 0 : q.b != null ? g.buttons[q.b]?.value || +!!g.buttons[q.b]?.pressed : q.v != null ? +(Math.abs((g.axes[q.a] ?? 9) - q.v) < .12) : clamp(((g.axes[q.a] ?? q.r) - q.r) * q.s / (1 + Math.abs(q.r)), 0, 1); } }
      else { for (let i = 0; i < 4; i++) this.ax[i] = Number.isFinite(g.axes[i]) ? g.axes[i] : 0; for (let i = 0; i < 17; i++) { const q = g.buttons[i]; this.b[i] = q ? Math.max(q.value || 0, q.pressed && !q.value ? 1 : 0) : 0; } }
      // A、B 对调，X、Y 对调。开关刚拨动、键还按着的那一帧，把上一帧的记录也对调，不然会当成又按了一下另一个键
      const f = this.flip, w = this.was, b = this.b, sw = (a, i) => { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }; if (f.ab) sw(b, 0); if (f.xy) sw(b, 2); if (f.ab !== this.fab) { this.fab = f.ab; sw(w, 0); } if (f.xy !== this.fxy) { this.fxy = f.xy; sw(w, 2); }
      let act = false; for (let i = 0; i < 17; i++) { const d = i === 6 || i === 7 ? this.b[i] > th : this.b[i] > .5; this.on[i] = d ? 1 : 0; if (d) act = true; }
      const ml = Math.hypot(this.ax[0], this.ax[1]), mr = Math.hypot(this.ax[2], this.ax[3]); if (act || ml > .3 || mr > .3) { this.dev = 'pad'; this.usedAt = now; this.quiet = 0; } else { this.quiet += dt; if (this.quiet > .5) { const k = 1 - Math.exp(-dt * 6.3); this.drift[0] += (ml - this.drift[0]) * k; this.drift[1] += (mr - this.drift[1]) * k; } }          // 都按秒算，和帧率无关
    }
    this.navigate(now);
  }
  auto(g) { if (g.axes[2] < -.9 && g.axes[5] < -.9) this.trg = g.id; const t = this.trg === g.id, m = this.map; if (m?.id !== g.id || m.t !== t) this.map = { id: g.id, t, c: guessPad(g, t) }; return this.map.c; }
  hit(i) { return this.on[i] && !this.was[i]; }
  get anyHit() { for (let i = 0; i < 16; i++) if (this.hit(i)) return true; return false; }
  // 菜单方向：方向键或左摇杆，按住 0.35 秒后连发
  navigate(now) {
    const n = this.nav; n.length = 0; if (!this.pad) return; const x = this.ax[0], y = this.ax[1], big = Math.abs(x) > Math.abs(y), T = this.navOn ? .35 : .6;
    const D = { up: this.on[12] || (!big && y < -T), down: this.on[13] || (!big && y > T), left: this.on[14] || (big && x < -T), right: this.on[15] || (big && x > T) }; let any = false;
    for (const k in D) { const r = this.rep; if (D[k]) { any = true; if (!r[k]) { r[k] = { t: now + 350, n: 0 }; n.push([k, 0]); } else if (now >= r[k].t) { r[k].t = now + 90; r[k].n++; n.push([k, r[k].n]); } } else r[k] = null; }
    this.navOn = any;
  }
  // 动作 → 按键编号（布局、自定义、扳机与肩键互换）
  btnOf(id) { const S = this.S, a = ACTS.find(q => q.id === id), i = S.btn === 'cus' ? S.binds[id] ?? a.b : BTN_SETS.find(q => q.id === S.btn)?.m?.[id] ?? a.b; return S.swapTrig ? SWAP[i] ?? i : i; }
  keyOf(id) { return id === 'ads' ? this.S.adsKey : ACTS.find(q => q.id === id).k; }
  down(id) { return this.on[this.btnOf(id)] === 1 || this.keys.has(this.keyOf(id)); }
  pressed(id) { return !!this.hit(this.btnOf(id)) || this.khit.has(this.keyOf(id)); }
  // 对局里每帧调用一次，返回给模拟层的输入
  frame() {
    const S = this.S, o = this.out, [ax, ay, bx, by] = this.ax, l = S.stick; let mx = ax, my = ay, vx = bx, vy = by;
    if (l === 1 || l === 3) { mx = bx; my = by; vx = ax; vy = ay; } if (l >= 2) { const t = mx; mx = vx; vx = t; }
    const K = c => this.keys.has(c), kx = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0), ky = (K('KeyW') ? 1 : 0) - (K('KeyS') ? 1 : 0), kl = Math.hypot(kx, ky) || 1;
    o.lx = kx ? kx / kl : mx; o.ly = ky ? ky / kl : kx ? 0 : -my; if (ky && !kx) o.lx = 0; o.rx = vx; o.ry = -vy; o.pad = this.dev === 'pad';
    // 空中转向看的是“刚按下”的方向键，一帧里按下又松开的也算。按着 W 的时候滚轮往前没有用，和游戏一样
    const H = c => this.khit.has(c), q = c => (K(c) || H(c) ? 1 : 0), w = K('KeyW') ? 0 : this.wh.fwd; o.tap = Math.max(MOVE_KEYS.some(H) ? 1 : 0, w); o.tx = q('KeyD') - q('KeyA'); o.ty = Math.max(q('KeyW'), w ? 1 : 0) - q('KeyS');
    o.swap = this.down('swap'); o.swapHit = this.pressed('swap') || this.wh.swap > 0; o.stowHit = H('Digit3');
    o.fire = this.down('fire'); if (S.adsToggle) { if (this.pressed('ads')) this.adsOn = !this.adsOn; if (this.pressed('sprint') || o.swapHit || o.stowHit) this.adsOn = false; o.ads = this.adsOn; } else o.ads = this.down('ads');
    o.crouch = this.down('crouch'); o.sprintHit = this.pressed('sprint'); o.jump = this.down('jump'); o.jumpHit = this.pressed('jump') || this.wh.jump > 0; o.crouchHit = this.pressed('crouch'); o.boostHit = S.mb === 'off' ? false : S.mb === 'crouch' ? o.crouchHit : S.mb === 'key' && !o.pad ? H(S.mbKey) : o.jumpHit; o.reloadHit = this.pressed('reload'); o.meleeHit = this.pressed('melee'); o.lookHit = H('KeyN');
    const m = MOUSE_YAW * S.mouse * this.px; o.mdx = this.mdx * m; o.mdy = -this.mdy * m * (S.mouseInv ? -1 : 1); this.mdx = this.mdy = 0; return o;
  }
  end() { this.khit.clear(); for (const k in this.wh) this.wh[k] = 0; }
  clear() { this.end(); this.keys.clear(); this.mdx = this.mdy = 0; this.adsOn = false; }
  rumble(strong, weak, ms) { if (!this.S.rumble || this.dev !== 'pad') return; const a = this.pad?.vibrationActuator; if (!a?.playEffect) return; const k = this.S.rumble / 100; try { a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong * k, 0, 1), weakMagnitude: clamp(weak * k, 0, 1) })?.catch?.(() => {}); } catch { /* 不支持震动 */ } }
  get canRumble() { return !!this.pad?.vibrationActuator?.playEffect; }
  // 按键图标，也决定菜单里哪个键是确定：Switch 的在右边，其他的都在下面
  get face() { return this.S.glyph === 'pad' ? this.kind || 'xbox' : this.S.glyph; }
  get flip() { return this.S.flip[this.kind] || this.S.flip.xbox; }
  // 第 i 个功能的图标。对调以后，按的其实是旁边那个键，图标也换过来。只有 Switch 手柄配 Xbox 图标时不用换：对调就是为了让印着的字母和图标一样
  glyph(i) { const f = this.flip, k = this.face, p = k === 'xbox' && this.kind === 'ns' ? i : i < 2 && f.ab ? 1 - i : (i === 2 || i === 3) && f.xy ? 5 - i : i; return $t(GLYPH[k][p] ?? '?'); }
  // MB 现在按哪个键：名字和图标
  get mbName() { const S = this.S; return S.mb === 'key' && this.dev === 'kb' ? MB_KEYS.find(k => k.v === S.mbKey).n : MB_BY.find(k => k.v === (S.mb === 'key' ? 'jump' : S.mb)).n; }
  get jumpHint() { return this.dev === 'kb' ? el('kbd', '', $t('空格')) : UI.glyph(this.btnOf('jump')); }
  get mbHint() { const S = this.S, kb = this.dev === 'kb'; if (S.mb === 'off') return null; if (kb && S.mb === 'key') return el('kbd', '', $t(this.mbName)); const id = S.mb === 'crouch' ? 'crouch' : 'jump'; return kb ? el('kbd', '', id === 'jump' ? $t('空格') : 'C') : UI.glyph(this.btnOf(id)); }
  // 数一数浏览器一秒能拿到多少次新的手柄数据
  async rate(ms = 1500) {
    const t0 = performance.now(), seen = new Set(), ch = new MessageChannel(); let done; const p = new Promise(r => (done = r));
    ch.port1.onmessage = () => { const g = this.list().find(q => q.index === this.pad?.index); if (g?.timestamp) seen.add(g.timestamp); if (performance.now() - t0 < ms) ch.port2.postMessage(0); else done(); }; ch.port2.postMessage(0); await p; ch.port1.close(); return Math.round(Math.max(0, seen.size - 1) / (ms / 1000));
  }
}

// 校准：依次提示，看哪个轴或按键变化最大
class Calib {
  constructor(input) { this.in = input; this.i = 0; this.map = {}; this.arm(); }
  arm() { const g = this.in.pad; this.rest = g ? [...g.axes] : []; this.wait = true; this.t0 = null; this.on = ''; }
  get step() { return CAL[this.i]; }
  skip() { this.i++; this.arm(); return this.i >= CAL.length; }
  // 每帧调用，完成时返回 true。先等松手 0.1 秒，再要求同一个键或轴按住 0.3 秒
  tick(now = performance.now()) {
    const g = this.in.pad; if (!g || this.i >= CAL.length) return this.i >= CAL.length; const key = this.step[1], stick = typeof key === 'string', used = Object.values(this.map);
    const btn = g.buttons.findIndex((b, i) => (b.pressed || b.value > .5) && !used.some(u => u.b === i)); let ax = -1, dv = .55; g.axes.forEach((v, i) => { const d = Math.abs(v - (this.rest[i] ?? 0)); if (d > dv && !(stick && used.some(u => u.a === i))) { dv = d; ax = i; } });
    if (this.wait) { if (btn >= 0 || ax >= 0) this.t0 = null; else if (now - (this.t0 ??= now) > 100) { this.wait = false; this.rest = [...g.axes]; } return false; }
    let q = null; if (stick) { if (ax >= 0) q = { a: ax, s: Math.sign(g.axes[ax] - this.rest[ax]), r: this.rest[ax] }; } else if (btn >= 0) q = { b: btn }; else if (ax >= 0) q = key >= 12 ? { a: ax, v: g.axes[ax] } : { a: ax, s: Math.sign(g.axes[ax] - this.rest[ax]), r: this.rest[ax] };
    const on = !q ? '' : q.b != null ? 'b' + q.b : 'a' + q.a; if (on !== this.on) { this.on = on; this.t0 = now; } if (!q || now - this.t0 < 300) return false; this.map[key] = q; this.i++; const r = this.rest; this.arm(); this.rest = r; return this.i >= CAL.length;
  }
}
