// ───────────────────────── 输入层：手柄、键鼠、按键映射、校准、震动 ─────────────────────────
// 按键编号用浏览器“标准手柄”的编号：0 下 1 右 2 左 3 上 4 LB 5 RB 6 LT 7 RT 8 视图 9 菜单 10 左摇杆 11 右摇杆 12–15 方向键 上下左右
const ACTS = [
  { id: 'fire', n: '开火', b: 7, k: 'Mouse0' }, { id: 'ads', n: '瞄准', b: 6, k: 'Mouse2' }, { id: 'jump', n: '跳跃', b: 0, k: 'Space' }, { id: 'crouch', n: '下蹲 / 滑铲', b: 1, k: 'KeyC' },
  { id: 'reload', n: '换弹', b: 2, k: 'KeyR' }, { id: 'swap', n: '切换武器', b: 3, k: 'KeyQ' }, { id: 'sprint', n: '冲刺', b: 10, k: 'ShiftLeft' },
  { id: 'opUp', n: '下一个瞄具', b: 12, k: 'KeyT' }, { id: 'opDn', n: '上一个瞄具', b: 13, k: 'KeyG' }, { id: 'mulDn', n: '灵敏度减一档', b: 14, k: 'BracketLeft' }, { id: 'mulUp', n: '灵敏度加一档', b: 15, k: 'BracketRight' },
];
const BTN_SETS = [{ id: 'def', n: '默认' }, { id: 'lb', n: 'LB 跳', m: { jump: 4 } }, { id: 'lbrb', n: 'LB 跳 RB 蹲', m: { jump: 4, crouch: 5 } }, { id: 'r3', n: '右摇杆蹲', m: { crouch: 11 } }, { id: 'cus', n: '自定义' }];
const STICKS = [{ n: '默认', d: '左摇杆移动，右摇杆转视角。' }, { n: '左撇子', d: '左右摇杆功能对调。' }, { n: '传统', d: '左摇杆前后移动加左右转，右摇杆左右平移加上下看。' }, { n: '传统左撇子', d: '传统布局，左右摇杆对调。' }];
const GLYPH = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '视图', '菜单', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '创建', '选项', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'],
  ns: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
};
const PADNAME = { xbox: 'Xbox 手柄', ps: 'PlayStation 手柄', ns: 'Switch 手柄' };
const padKind = id => (/054c|playstation|dualshock|dualsense|wireless controller/i.test(id) ? 'ps' : /057e|switch|joy-?con|pro controller/i.test(id) ? 'ns' : 'xbox');
const SWAP = { 4: 6, 6: 4, 5: 7, 7: 5 };
// 校准步骤：[提示, 写到哪里]；前四步是摇杆，其余是按键
const CAL = [['把左摇杆推到最右', 'a0'], ['把左摇杆推到最下', 'a1'], ['把右摇杆推到最右', 'a2'], ['把右摇杆推到最下', 'a3'], ['按住右扳机', 7], ['按住左扳机', 6], ['按最下面的键（A / ✕）', 0], ['按右边的键（B / ○）', 1], ['按左边的键（X / □）', 2], ['按上面的键（Y / △）', 3], ['按左肩键', 4], ['按右肩键', 5], ['按菜单键', 9], ['按下左摇杆', 10], ['按下右摇杆', 11], ['方向键 上', 12], ['方向键 下', 13], ['方向键 左', 14], ['方向键 右', 15]];

class Input {
  constructor(S, cv) {
    this.S = S; this.pad = null; this.b = new Float32Array(17); this.on = new Uint8Array(17); this.was = new Uint8Array(17); this.ax = [0, 0, 0, 0]; this.keys = new Set(); this.khit = new Set(); this.mdx = this.mdy = 0; this.dev = 'none'; this.blockedPads = false; this.seen = {}; this.nav = []; this.rep = {}; this.adsOn = false; this.quiet = 0; this.drift = [0, 0]; this.locked = false; this.usedAt = 0;
    this.out = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, crouch: false, sprintHit: false, jumpHit: false, crouchHit: false, reloadHit: false, swapHit: false, mdx: 0, mdy: 0, pad: false };
    addEventListener('gamepadconnected', e => { this.fresh = e.gamepad.index; }); addEventListener('gamepaddisconnected', e => { if (this.pad && e.gamepad.index === this.pad.index) this.lost = true; });
    addEventListener('keydown', e => { if (this.typing(e)) return; if (!e.repeat) { this.keys.add(e.code); this.khit.add(e.code); } if (this.locked || this.playing) { this.dev = 'kb'; if (e.code !== 'F11' && e.code !== 'F12' && !e.metaKey && !e.ctrlKey) e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); });
    addEventListener('mousedown', e => { if (this.locked) { this.keys.add('Mouse' + e.button); this.khit.add('Mouse' + e.button); this.dev = 'kb'; e.preventDefault(); } }); addEventListener('mouseup', e => this.keys.delete('Mouse' + e.button));
    addEventListener('mousemove', e => { if (this.locked) { this.mdx += e.movementX || 0; this.mdy += e.movementY || 0; if (e.movementX || e.movementY) this.dev = 'kb'; } }); addEventListener('contextmenu', e => { if (this.locked || this.playing) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === cv; this.mdx = this.mdy = 0; if (!this.locked) this.onUnlock?.(); });
  }
  typing(e) { const t = e.target; return t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range')); }
  list() {
    try { const l = navigator.getGamepads ? navigator.getGamepads() : []; this.blockedPads = false; return [...l].filter(g => g && g.connected !== false && (g.buttons.length >= 4 || g.axes.length >= 2)); }
    catch { this.blockedPads = true; return []; }                // 页面被嵌在不允许使用手柄的框架里
  }
  // 每帧最先调用：读手柄原始状态
  poll(now) {
    const L = this.list(), had = this.pad; let g = null, best = -1;
    // 多个手柄时用最近有动作的那个
    for (const p of L) { const a = p.buttons.some(b => b.pressed || b.value > .5) || p.axes.slice(0, 4).some(v => Math.abs(v) > .6), s = this.seen[p.index] ||= { t: -1 }; if (a) s.t = now; if (s.t > best || !g) { best = s.t; g = p; } }
    if (g && had && had.index !== g.index && this.seen[g.index].t < now - 50) g = L.find(p => p.index === had.index) || g;
    this.pad = g; this.was.set(this.on); if (g && (!had || had.id !== g.id)) { this.kind = padKind(g.id); this.onPad?.(true); } if (!g && had) { this.on.fill(0); this.b.fill(0); this.ax.fill(0); this.onPad?.(false); }
    if (g) {
      const c = this.S.cal[g.id], th = TRIG[this.S.trig].v;
      if (c) { for (let i = 0; i < 4; i++) { const q = c['a' + i]; this.ax[i] = q ? clamp(((g.axes[q.a] ?? 0) - q.r) * q.s / (1 - Math.min(.6, Math.abs(q.r))), -1, 1) : 0; } for (let i = 0; i < 17; i++) { const q = c[i]; this.b[i] = !q ? 0 : q.b != null ? g.buttons[q.b]?.value || +!!g.buttons[q.b]?.pressed : q.v != null ? +(Math.abs((g.axes[q.a] ?? 9) - q.v) < .12) : clamp(((g.axes[q.a] ?? q.r) - q.r) * q.s / (1 + Math.abs(q.r)), 0, 1); } }
      else { for (let i = 0; i < 4; i++) this.ax[i] = Number.isFinite(g.axes[i]) ? g.axes[i] : 0; for (let i = 0; i < 17; i++) { const q = g.buttons[i]; this.b[i] = q ? Math.max(q.value || 0, q.pressed && !q.value ? 1 : 0) : 0; } }
      let act = false; for (let i = 0; i < 17; i++) { const d = i === 6 || i === 7 ? this.b[i] > th : this.b[i] > .5; this.on[i] = d ? 1 : 0; if (d) act = true; }
      const ml = Math.hypot(this.ax[0], this.ax[1]), mr = Math.hypot(this.ax[2], this.ax[3]); if (act || ml > .3 || mr > .3) { this.dev = 'pad'; this.usedAt = now; this.quiet = 0; } else { this.quiet += 1; if (this.quiet > 30) { this.drift[0] += (ml - this.drift[0]) * .1; this.drift[1] += (mr - this.drift[1]) * .1; } }
    }
    this.navigate(now);
  }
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
  down(id) { return this.on[this.btnOf(id)] === 1 || this.keys.has(ACTS.find(q => q.id === id).k); }
  pressed(id) { return !!this.hit(this.btnOf(id)) || this.khit.has(ACTS.find(q => q.id === id).k); }
  // 对局里每帧调用一次，返回给模拟层的输入
  frame() {
    const S = this.S, o = this.out, [ax, ay, bx, by] = this.ax, l = S.stick; let mx = ax, my = ay, vx = bx, vy = by;
    if (l === 1 || l === 3) { mx = bx; my = by; vx = ax; vy = ay; } if (l >= 2) { const t = mx; mx = vx; vx = t; }
    const K = c => this.keys.has(c), kx = (K('KeyD') ? 1 : 0) - (K('KeyA') ? 1 : 0), ky = (K('KeyW') ? 1 : 0) - (K('KeyS') ? 1 : 0), kl = Math.hypot(kx, ky) || 1;
    o.lx = kx ? kx / kl : mx; o.ly = ky ? ky / kl : kx ? 0 : -my; if (ky && !kx) o.lx = 0; o.rx = vx; o.ry = -vy; o.pad = this.dev === 'pad';
    o.fire = this.down('fire'); if (S.adsToggle) { if (this.pressed('ads')) this.adsOn = !this.adsOn; if (this.pressed('sprint') || this.pressed('swap')) this.adsOn = false; o.ads = this.adsOn; } else o.ads = this.down('ads');
    o.crouch = this.down('crouch'); o.sprintHit = this.pressed('sprint'); o.jumpHit = this.pressed('jump'); o.crouchHit = this.pressed('crouch'); o.reloadHit = this.pressed('reload'); o.swapHit = this.pressed('swap');
    const m = .022 * S.mouse; o.mdx = this.mdx * m * (S.invX ? -1 : 1); o.mdy = -this.mdy * m * (S.invY ? -1 : 1); this.mdx = this.mdy = 0; return o;
  }
  end() { this.khit.clear(); }
  clear() { this.khit.clear(); this.keys.clear(); this.mdx = this.mdy = 0; this.adsOn = false; }
  rumble(strong, weak, ms) { if (!this.S.rumble || this.dev !== 'pad') return; const a = this.pad?.vibrationActuator; if (!a?.playEffect) return; const k = this.S.rumble / 100; try { a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong * k, 0, 1), weakMagnitude: clamp(weak * k, 0, 1) })?.catch?.(() => {}); } catch { /* 不支持震动 */ } }
  get canRumble() { return !!this.pad?.vibrationActuator?.playEffect; }
  glyph(i) { const k = this.S.glyph === 'auto' ? this.kind || 'xbox' : this.S.glyph; return GLYPH[k][i] ?? '?'; }
  // 数一数浏览器一秒能拿到多少次新的手柄数据
  async rate(ms = 1500) {
    const t0 = performance.now(), seen = new Set(), ch = new MessageChannel(); let done; const p = new Promise(r => (done = r));
    ch.port1.onmessage = () => { const g = this.list().find(q => q.index === this.pad?.index); if (g?.timestamp) seen.add(g.timestamp); if (performance.now() - t0 < ms) ch.port2.postMessage(0); else done(); }; ch.port2.postMessage(0); await p; ch.port1.close(); return Math.round(Math.max(0, seen.size - 1) / (ms / 1000));
  }
}

// 校准：依次提示，看哪个轴或按键变化最大
class Calib {
  constructor(input) { this.in = input; this.i = 0; this.map = {}; this.arm(); }
  arm() { const g = this.in.pad; this.rest = g ? [...g.axes] : []; this.wait = true; this.hold = 0; }
  get step() { return CAL[this.i]; }
  skip() { this.i++; this.arm(); return this.i >= CAL.length; }
  // 每帧调用，完成时返回 true
  tick() {
    const g = this.in.pad; if (!g || this.i >= CAL.length) return this.i >= CAL.length; const key = this.step[1], stick = typeof key === 'string', used = Object.values(this.map);
    const btn = g.buttons.findIndex((b, i) => (b.pressed || b.value > .5) && !used.some(u => u.b === i)); let ax = -1, dv = .55; g.axes.forEach((v, i) => { const d = Math.abs(v - (this.rest[i] ?? 0)); if (d > dv && !(stick && used.some(u => u.a === i))) { dv = d; ax = i; } });
    if (this.wait) { if (btn < 0 && ax < 0) { if (++this.hold > 6) { this.wait = false; this.rest = [...g.axes]; } } else this.hold = 0; return false; }
    let q = null; if (stick) { if (ax >= 0) q = { a: ax, s: Math.sign(g.axes[ax] - this.rest[ax]), r: this.rest[ax] }; } else if (btn >= 0) q = { b: btn }; else if (ax >= 0) q = key >= 12 ? { a: ax, v: g.axes[ax] } : { a: ax, s: Math.sign(g.axes[ax] - this.rest[ax]), r: this.rest[ax] };
    if (!q) return false; if (++this.hold < 14) return false; this.map[key] = q; this.i++; const r = this.rest; this.arm(); this.rest = r; return this.i >= CAL.length;
  }
}
