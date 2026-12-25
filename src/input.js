// ───────────────────────── 输入层：手柄、键鼠、按键映射、校准、震动 ─────────────────────────
// 按键编号用浏览器“标准手柄”的编号：0 下 1 右 2 左 3 上 4 LB 5 RB 6 LT 7 RT 8 视图 9 菜单 10 左摇杆 11 右摇杆 12–15 方向键 上下左右
const ACTS = [
  { id: 'fire', n: '开火', b: 7 }, { id: 'ads', n: '瞄准', b: 6 }, { id: 'jump', n: '跳跃', b: 0 }, { id: 'crouch', n: '下蹲 / 滑铲', b: 1 }, { id: 'reload', n: '换弹', b: 2 }, { id: 'swap', n: '切换武器', b: 3 }, { id: 'sprint', n: '冲刺', b: 10 }, { id: 'melee', n: '近战', b: 11 },
  { id: 'heal', n: '治疗（对战）', b: 12, late: true }, { id: 'nade', n: '投掷物（对战）', b: 15, late: true }, { id: 'ping', n: '标点（对战）', b: 5, late: true }, { id: 'bag', n: '背包', b: 8, late: true }, { id: 'chat', n: '说话（对战）', b: 13, late: true },          // late 是后来加的：默认的键已经给了别的动作，就自己挪开
];
const BTN_SETS = [{ id: 'def', n: '默认' }, { id: 'lb', n: 'LB 跳', m: { jump: 4 } }, { id: 'lbrb', n: 'LB 跳 RB 蹲', m: { jump: 4, crouch: 5, ping: 13, chat: 14 } }, { id: 'r3', n: '右摇杆蹲', m: { crouch: 11, melee: 1 } }, { id: 'cus', n: '自定义' }];
const STICKS = [{ n: '默认', d: '左摇杆移动，右摇杆转视角。' }, { n: '左撇子', d: '左右摇杆功能对调。' }, { n: '传统#摇杆', d: '左摇杆前后移动加左右转，右摇杆左右平移加上下看。' }, { n: '传统左撇子', d: '传统布局，左右摇杆对调。' }];
const GLYPH = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '视图', '菜单', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '创建', '选项', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'],
  ns: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', '左摇杆', '右摇杆', '↑', '↓', '←', '→', '主页'],
};
const MAC = /Mac/.test(navigator.platform);
// ── 键鼠的按键。每个动作最多三个键，键盘、鼠标键、滚轮都行，一个键只管一个动作 ──
// g 是分组，k 是默认的键，c 是游戏的 settings.cfg 里的命令（按游戏自己的按键绑定清单）。滚轮绑成“前进”就是 TS 用的那种
const KEYGROUPS = ['移动', '武器', '其他'], KEYS = [
  { id: 'fwd', g: 0, n: '前进', k: ['KeyW', 'WheelUp'], c: '+forward' }, { id: 'back', g: 0, n: '后退', k: ['KeyS'], c: '+backward' }, { id: 'left', g: 0, n: '左移', k: ['KeyA'], c: '+moveleft' }, { id: 'right', g: 0, n: '右移', k: ['KeyD'], c: '+moveright' }, { id: 'sprint', g: 0, n: '冲刺', k: ['ShiftLeft'], c: '+speed' },
  { id: 'jump', g: 0, n: '跳跃', k: ['Space', 'WheelDown'], c: '+jump' }, { id: 'crouch', g: 0, n: '下蹲（按住）', k: ['KeyC'], c: '+duck' }, { id: 'duck', g: 0, n: '下蹲（切换）', k: [], c: '+toggle_duck' }, { id: 'boost', g: 0, n: '攀爬加速', k: [] },
  { id: 'fire', g: 1, n: '开火', k: ['Mouse0'], c: '+attack' }, { id: 'ads', g: 1, n: '瞄准（按住）', k: ['Mouse2'], c: '+zoom' }, { id: 'zoom', g: 1, n: '瞄准（切换）', k: [], c: '+toggle_zoom' }, { id: 'use', g: 1, n: '拿枪（枪架）', k: ['KeyE'], c: '+use' }, { id: 'reload', g: 1, n: '换弹', k: ['KeyR'], c: '+reload' }, { id: 'swap', g: 1, n: '切换武器', k: ['KeyQ'], c: '+weaponcycle' },
  { id: 'w1', g: 1, n: '拿第一把枪', k: ['Digit1'], c: 'weaponselectprimary0' }, { id: 'w2', g: 1, n: '拿第二把枪', k: ['Digit2'], c: 'weaponselectprimary1' }, { id: 'stow', g: 1, n: '收起武器', k: ['Digit3'], c: 'weaponselectprimary2' }, { id: 'melee', g: 1, n: '近战', k: ['KeyV'], c: '+melee' }, { id: 'look', g: 1, n: '检视传家宝', k: ['KeyN'], c: 'weapon_inspect' }, { id: 'heal', g: 1, n: '治疗（对战）', k: ['Digit4'] }, { id: 'nade', g: 1, n: '投掷物（对战）', k: ['KeyG'] }, { id: 'ping', g: 1, n: '标点（对战）', k: ['Mouse1', 'KeyZ'], c: '+ping' },
  { id: 'pause', g: 2, n: '暂停', k: ['KeyP'] }, { id: 'bag', g: 2, n: '背包', k: ['KeyB'], c: 'toggle_inventory' }, { id: 'chat', g: 2, n: '打字（对战）', k: ['Enter'] },
], KID = Object.fromEntries(KEYS.map(a => [a.id, a])), KEYMAX = 3, stockKeys = () => Object.fromEntries(KEYS.map(a => [a.id, [...a.k]]));
// 能绑的键。Esc 总是暂停；F11、F12 和 Win / Command 键浏览器和系统要用
const OKKEY = /^(Key[A-Z]|Digit\d|F([1-9]|10)|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal|Enter|Equal|Comma)|Arrow(Up|Down|Left|Right)|Mouse\d|Wheel(Up|Down)|(Shift|Control|Alt)(Left|Right)|Space|Tab|CapsLock|Enter|Backspace|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash|Insert|Delete|Home|End|PageUp|PageDown|Intl(Backslash|Ro|Yen)|Convert|NonConvert|KanaMode)$/;
const KEYNAME = { Space: '空格', Enter: '回车', Backspace: '退格', Mouse0: '左键', Mouse1: '中键', Mouse2: '右键', Mouse3: '侧键（后）', Mouse4: '侧键（前）', WheelUp: '滚轮往上', WheelDown: '滚轮往下', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl', AltLeft: '左 Alt', AltRight: '右 Alt' };
const KEYSIGN = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps Lock', PageUp: 'Page Up', PageDown: 'Page Down', IntlBackslash: '\\', IntlRo: '\\', IntlYen: '¥', KanaMode: 'Kana', Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.' };
// 键帽上写什么。字母和符号按玩家的键盘来：法语键盘上，美式键盘 Q 的位置印的是 A。数字键不用管，都是数字
let KEYCAPS = null; const capText = c => { const t = /^Digit/.test(c) ? '' : KEYCAPS?.get(c) || '', u = t.toUpperCase(); return u.length === t.length ? u : t; }, keyText = c => (KEYNAME[c] ? $t(KEYNAME[c]) : /^Numpad/.test(c) ? $t`小键盘 ${KEYSIGN[c.slice(6)] || c.slice(6)}` : /^Mouse/.test(c) ? $t`鼠标键 ${+c.slice(5) + 1}` : capText(c) || KEYSIGN[c] || c.replace(/^(Key|Digit)/, ''));
// 只有电脑上的 Chrome 和 Edge 能读键盘的排列，读不到就按美式键盘写
const loadCaps = async done => { try { const m = await navigator.keyboard?.getLayoutMap?.(); if (m?.size) { KEYCAPS = m; done(); } } catch { /* 嵌在别的页面里，不让读 */ } };
// 把键 c 放到动作 id 的第 i 个位置。别的动作正用着它，就把换下来的那个键给人家。返回 [被动到的动作, 给了它什么]
function putKey(S, id, i, c) {
  const L = S.keys[id]; if (L.includes(c)) return null; const old = L[i], q = KEYS.find(a => S.keys[a.id].includes(c)); if (q) { const M = S.keys[q.id], j = M.indexOf(c); if (old) M[j] = old; else M.splice(j, 1); }
  L[Math.min(i, L.length)] = c; if (id === 'boost') S.mb = 'key'; fixMb(S); return q ? [q, old] : null;
}
// MB 选了“单独的键”才有自己的键；键被拿走了就回到跳跃键
const fixMb = S => { if (S.mb !== 'key') S.keys.boost = []; else if (!S.keys.boost.length) S.mb = 'jump'; };
// 存档里的按键：不认识的、重复的去掉；后来新加的动作，默认键没被占用才给。以前的存档里，开镜键、滚轮、攀爬加速键是分开存的，瞄准和下蹲的方式和手柄共用
function cleanKeys(raw) {
  const used = new Set(), take = L => (Array.isArray(L) ? L : []).filter(c => typeof c === 'string' && OKKEY.test(c) && !used.has(c) && used.add(c)).slice(0, KEYMAX), out = {}; let k = raw?.keys;
  if (!k || typeof k !== 'object') { const s = raw && typeof raw === 'object' ? raw : {}, one = (v, a) => (/^(Mouse[1-4]|Key[EF])$/.test(v) ? v : a), ads = one(s.adsKey, 'Mouse2'); k = stockKeys(); k.fwd.pop(); k.jump.pop(); for (const [c, v] of [['WheelUp', s.wheelUp ?? 'fwd'], ['WheelDown', s.wheelDn ?? 'jump']]) if (['fwd', 'jump', 'swap'].includes(v)) k[v].push(c); k[s.adsToggle === true ? 'zoom' : 'ads'] = [ads]; if (s.adsToggle === true) k.ads = []; if (s.crouchToggle === true) { k.duck = k.crouch; k.crouch = []; } if (s.mb === 'key') { const b = one(s.mbKey, 'KeyE'); k.boost = [b !== ads ? b : ads === 'KeyF' ? 'KeyE' : 'KeyF']; } }
  for (const a of KEYS) if (Object.hasOwn(k, a.id)) out[a.id] = take(k[a.id]); for (const a of KEYS) out[a.id] ||= take(a.k); return out;
}
// 有些浏览器的“鼠标手势”会抢走右键，这几个是换着用的开镜键
const ADS_ALT = ['Mouse4', 'Mouse3', 'Mouse1', 'KeyE', 'KeyF'];
// MB（攀爬加速）用哪个键触发，和游戏里的“攀爬加速激活”一样。单独的键只有键鼠有，手柄选了它就按跳跃键算
const MB_BY = [{ v: 'jump', n: '跳跃键' }, { v: 'crouch', n: '下蹲键' }, { v: 'key', n: '单独的键' }, { v: 'off', n: '关闭' }];
const EDGE = /\bEdg\//.test(navigator.userAgent), CHROME = /Chrome\//.test(navigator.userAgent), FS_KEY = MAC ? ['Option', 'Enter'] : ['Alt', 'Enter'];          // 切换全屏的按键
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

const NIL = [0, 0], PEEK = 220;          // PEEK：同一个键，按多久以内算短按（毫秒）
class Input {
  constructor(S, cv) {
    this.S = S; this.pad = null; this.b = new Float32Array(17); this.on = new Uint8Array(17); this.was = new Uint8Array(17); this.ax = [0, 0, 0, 0]; this.keys = new Set(); this.khit = new Set(); this.mdx = this.mdy = 0; this.dev = 'none'; this.blockedPads = false; this.seen = {}; this.nav = []; this.rep = {}; this.adsOn = false; this.quiet = 0; this.drift = [0, 0]; this.locked = false; this.own = false; this.escAt = -1e9; this.usedAt = 0; this.px = 1; this.wn = { WheelUp: 0, WheelDown: 0 }; this.wa = 0; this.wt = -1e9; this.rb = false; this.rd = this.rm = 0; this.clean = false; this.side = 0; this.fab = this.fxy = false; this.eager = this.eagerOk = false; this.tb = new Set(); this.thit = new Set(); this.when = {}; this.bw = new Float64Array(17);          // tb、thit：触屏上按着的、刚按下的动作
   
    this.out = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, crouch: false, duckHit: false, swap: false, slotHit: 0, sprintHit: false, jump: false, jumpHit: false, powerHit: false, boostHit: false, crouchHit: false, reloadHit: false, meleeHit: false, lookHit: false, swapHit: false, stowHit: false, heal: false, healHit: false, nade: false, nadeHit: false, ping: false, pingHit: false, chat: false, chatHit: false, wx: 0, wy: 0, tap: 0, tx: 0, ty: 0, mdx: 0, mdy: 0, gx: 0, gy: 0, pad: false, touch: false, hold: false, auto: false };
    addEventListener('gamepadconnected', e => { this.fresh = e.gamepad.index; }); addEventListener('gamepaddisconnected', e => { if (this.pad && e.gamepad.index === this.pad.index) this.lost = true; });
    addEventListener('keydown', e => { if (this.typing(e)) return; if (!e.repeat) { this.keys.add(e.code); this.khit.add(e.code); this.when[e.code] = e.timeStamp; } if (this.locked || this.playing) { this.dev = 'kb'; if (e.code !== 'F11' && e.code !== 'F12' && !e.metaKey && (!e.ctrlKey || this.ctrl)) e.preventDefault(); } });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); });
    this.mt = -1; this.ptr = CHROME; this.mouse(window); const lock = () => { const was = this.locked; this.locked = !!this.holder; this.mdx = this.mdy = 0; if (this.locked || !was) return; if (!this.own) this.escAt = performance.now(); this.own = false; this.onUnlock?.(); };          // own 是页面自己放开的，不是玩家按了 Esc
    document.addEventListener('pointerlockchange', lock); this.den = CHROME ? this.dig(lock) : null;
  }
  // ── 对局里的鼠标：装在窗口 W 上 ──
  mouse(W) {
    // 用指针事件来读，而且当场取消掉：浏览器就不再往外发 mousedown、mousemove、mouseup。“鼠标手势”一类的扩展靠这几个事件工作，看不到右键被按住，也就弹不出东西来。
    // 按着一个键再按另一个，来的是带按键号的 pointermove。ptr 是指针事件里有移动量，Chrome 和 Edge 一定有，别的浏览器收到过才算；没有的话，还走 mousedown 那一套。两套都来的时候，同一时刻的只算一次
    const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); }, own = e => this.locked && e.pointerType === 'mouse', side = e => { if (e.button > 2 && (this.side || this.locked || this.playing)) { this.side = 0; e.preventDefault(); } };          // 侧键松开时，浏览器会前进或后退，得拦住
    const press = e => { const k = 'Mouse' + e.button; if (e.button === 2) { this.rb = !!(e.buttons & 2); this.rd = this.rm = 0; } if (e.button > 2) this.side++; this.keys.add(k); this.khit.add(k); this.when[k] = e.timeStamp; this.dev = 'kb'; };
    const lift = e => { this.keys.delete('Mouse' + e.button); if (e.button === 2 && this.rd > 60) this.clean = true; };
    // 最后一段：右键没收到松开，再动鼠标时却已经没按着了，就是被别的程序拿走了。浏览器自己会补发没有移动量、也不带按键的假事件，所以要连着三次真的移动才算
    const move = e => {
      const x = e.movementX || 0, y = e.movementY || 0, d = Math.abs(x) + Math.abs(y); if (!d || (e.type === 'mousemove' && e.timeStamp === this.mt)) return; if (e.type === 'pointermove') { this.mt = e.timeStamp; this.ptr = true; } if (!this.eager || !this.eagerOk) { this.mdx += x; this.mdy += y; } this.dev = 'kb';
      if (this.keys.has('Mouse2')) { if (e.buttons & 2) { this.rd += d; this.rm = 0; } else if (this.rb && ++this.rm > 2) { this.keys.delete('Mouse2'); this.clean = false; this.onSteal?.(); } }
    };
    W.addEventListener('pointerdown', e => { if (!own(e)) return; press(e); if (this.ptr) eat(e); }, true); W.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') return; lift(e); side(e); if (this.locked && this.ptr) eat(e); }, true);
    W.addEventListener('pointermove', e => { if (!own(e)) return; if (e.button >= 0) { (e.buttons & [1, 4, 2, 8, 16][e.button] ? press : lift)(e); if (this.ptr) eat(e); } move(e); }, true);
    W.addEventListener('mousedown', e => { if (this.locked) { press(e); eat(e); } }, true); W.addEventListener('mouseup', e => { lift(e); side(e); if (this.locked) eat(e); }, true); W.addEventListener('mousemove', e => { if (this.locked) move(e); }, true);
    for (const k of ['auxclick', 'contextmenu']) W.addEventListener(k, e => { if (this.locked) eat(e); else if (this.playing) e.preventDefault(); }, true);
    W.addEventListener('wheel', e => { if (!this.locked && !this.playing) { const s = Math.sign(e.deltaY); if (s && s !== this.ws) { this.ws = s; this.onWheel?.(); } return; } e.preventDefault(); if (!this.locked && this.dev !== 'kb') return; const n = this.notch(e); if (n) { this.dev = 'kb'; const w = n < 0 ? 'WheelUp' : 'WheelDown'; if (!this.wn[w]) this.when[w] = e.timeStamp; this.wn[w] += Math.abs(n); } }, { passive: false });
  }
  // 解放帧率时，鼠标的移动一到就算进去。平时浏览器把移动攒到屏幕刷新时才给一次，多画的帧里就没有新东西。
  // 只有 Chrome、Edge 这样有 pointerrawupdate 的浏览器可以。普通的移动事件还照收，用来看右键有没有被抢走，只是不再算移动量
  rush(on) {
    if (!!on === this.eager || (on && !('onpointerrawupdate' in window))) return; this.eager = !!on; this.eagerOk = false; const f = this.fe ||= e => { if (!this.locked || e.pointerType !== 'mouse') return; const x = e.movementX || 0, y = e.movementY || 0; if (!x && !y) return; this.eagerOk = this.ptr = true; this.mdx += x; this.mdy += y; this.dev = 'kb'; };
    for (const w of [window, this.den?.ownerDocument.defaultView]) if (w) w[on ? 'addEventListener' : 'removeEventListener']('pointerrawupdate', f, { capture: true, passive: true });
  }
  // 锁鼠标的地方：页面里一个看不见的小框架。锁住以后，鼠标的消息只送给被锁的元素，外面网页上的“鼠标手势”扩展一点都收不到。
  // 有的扩展连小框架里也装监听：先 open 把它们清空，再装我们自己的，排在前面的说了算。只在 Chrome 和 Edge 里用，别的浏览器没有试过
  dig(lock) {
    try { const f = document.createElement('iframe'); f.className = 'den'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); document.body.append(f); const d = f.contentDocument; d.open(); this.mouse(f.contentWindow); d.write('<!doctype html><body></body>'); d.close(); d.addEventListener('pointerlockchange', lock); return d.body; } catch { return null; }
  }
  // 现在是哪个文档锁着鼠标
  get holder() { return document.pointerLockElement ? document : this.den?.ownerDocument.pointerLockElement ? this.den.ownerDocument : null; }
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
  // 背包键。对战里，手柄的视图键、键盘的 Tab 按住是看战绩；背包也绑在这两个键上的话，松手的时候才分得出来：按得短是打开背包，按得久是看战绩
  bagHit(vs) {
    const b = this.btnOf('bag'), K = this.S.keys.bag, tab = vs && K.includes('Tab'), view = vs && b === 8, t = performance.now(); let go = this.thit.has('bag') || this.notches('bag') > 0 || K.some(c => this.khit.has(c) && !(tab && c === 'Tab')) || (!!this.hit(b) && !view) || (tab && this.khit.has('Tab') && !this.keys.has('Tab'));
    if ((view && this.on[8]) || (tab && this.keys.has('Tab'))) { if (!this.peekAt) { this.peekAt = t; this.peekN = 0; this.peekOn = false; } this.peekOn ||= ++this.peekN > 2 && t - this.peekAt >= PEEK; } else if (this.peekAt) { go ||= !this.peekOn; this.peekAt = 0; this.peekOn = false; } return go;          // 画面很卡的时候，按一下可能就过了两百毫秒，所以三帧以内也算短按
  }
  // 按着看战绩的键
  get peek() { const pad = this.dev === 'pad' && !!this.on[8], tab = this.keys.has('Tab'), two = (pad && this.btnOf('bag') === 8) || (tab && this.S.keys.bag.includes('Tab')); return (pad || tab) && (!two || !!this.peekOn); }
  // 动作 → 按键编号（布局、自定义、扳机与肩键互换）
  // 自定义的键位里没设过的、后来加的动作：默认那个键已经给了别的动作，就挪到方向键上，不然一按出两样
  spare(a) { const S = this.S; if (!a.late) return a.b; const used = ACTS.filter(q => q !== a && !(q.late && S.binds[q.id] == null && ACTS.indexOf(q) > ACTS.indexOf(a))).map(q => S.binds[q.id] ?? q.b); return [a.b, 13, 14, 12, 15, 4, 5, 11, 10, 1, 2, 3, 0].find(i => !used.includes(i)) ?? a.b; }
  btnOf(id) { const S = this.S, a = ACTS.find(q => q.id === id), i = S.btn === 'cus' ? S.binds[id] ?? this.spare(a) : BTN_SETS.find(q => q.id === S.btn)?.m?.[id] ?? a.b; return S.swapTrig ? SWAP[i] ?? i : i; }
  padDown(id) { return this.on[this.btnOf(id)] === 1; }
  padHit(id) { return !!this.hit(this.btnOf(id)); }
  // 键鼠：滚轮滚一格，算按一下马上松开。held 只看真按着的
  held(id) { return this.tb.has(id) || this.S.keys[id].some(c => this.keys.has(c)); }
  notches(id) { let n = 0; for (const c of this.S.keys[id]) n += this.wn[c] || 0; return n; }
  keyDown(id) { return this.held(id) || this.notches(id) > 0; }
  keyHit(id) { return this.thit.has(id) || this.S.keys[id].some(c => this.khit.has(c)) || this.notches(id) > 0; }
  down(id) { return this.padDown(id) || this.keyDown(id); }
  pressed(id) { return this.padHit(id) || this.keyHit(id); }
  // 这一帧刚按下的动作是什么时候按的（毫秒）。超级滑翔的两个键只差几毫秒到十几毫秒，一帧一帧地看分不出先后
  since(...L) { let t = 0; for (const id of L) { for (const c of this.S.keys[id] || []) if (this.khit.has(c) || this.wn[c] > 0) t = Math.max(t, this.when[c] || 0); if (this.thit.has(id)) t = Math.max(t, this.when[id] || 0); if (id !== 'duck' && this.padHit(id)) t = Math.max(t, this.bw[this.btnOf(id)] || this.pt || 0); } return t; }
  // 手柄没有“按下”的通知，只能一直去问。练超级滑翔时每 4 毫秒问一次，记下跳跃和下蹲是什么时候按下的
  watch(on) { clearInterval(this.eyeing); this.bw.fill(0); if (!on) return; const L = ['jump', 'crouch'], was = {}; this.eyeing = setInterval(() => { const p = this.dev === 'pad' && this.pad && this.list().find(p => p.index === this.pad.index); if (!p) return; const c = this.S.cal[p.id] || (p.mapping !== 'standard' && this.auto(p)), f = this.flip; for (const id of L) { let i = this.btnOf(id); const to = i; if (i < 2 && f.ab) i = 1 - i; else if ((i === 2 || i === 3) && f.xy) i = 5 - i; const q = c ? p.buttons[c[i]?.b] : p.buttons[i], d = !!q && (q.pressed || q.value > .5); if (d && !was[id]) this.bw[to] = performance.now(); was[id] = d; } }, 4); }
  // 有没有哪个动作用着这个键
  uses(...c) { return Object.values(this.S.keys).some(L => L.some(k => c.includes(k))); }
  get ctrl() { return this.uses('ControlLeft', 'ControlRight'); }
  // 对局里每帧调用一次，返回给模拟层的输入
  frame(dt = 1 / 60) {
    const S = this.S, o = this.out, T = this.dev === 'touch' && this.touch, [ax, ay, bx, by] = T ? T.sticks : this.ax, l = T ? 0 : S.stick; let mx = ax, my = ay, vx = bx, vy = by;
    if (l === 1 || l === 3) { mx = bx; my = by; vx = ax; vy = ay; } if (l >= 2) { const t = mx; mx = vx; vx = t; }
    const K = id => (this.held(id) ? 1 : 0), kx = K('right') - K('left'), ky = K('fwd') - K('back'), kl = Math.hypot(kx, ky) || 1;
    o.lx = kx ? kx / kl : mx; o.ly = ky ? ky / kl : kx ? 0 : -my; if (ky && !kx) o.lx = 0; o.rx = vx; o.ry = -vy; o.pad = this.dev === 'pad'; o.touch = !!T; o.hold = !!T && T.hold; o.auto = S[T ? 'afTp' : this.dev === 'kb' ? 'afKb' : 'afPad'];
    // 空中转向看的是“刚按下”的方向键，一帧里按下又松开的也算。按着前进键的时候，滚轮往前没有用，和游戏一样
    const H = id => this.S.keys[id].some(c => this.khit.has(c)), W = id => (K(id) ? 0 : this.notches(id)), q = id => (K(id) || H(id) || W(id) ? 1 : 0), M = ['fwd', 'back', 'left', 'right']; o.tap = Math.max(M.some(H) ? 1 : 0, ...M.map(W)); o.tx = q('right') - q('left'); o.ty = q('fwd') - q('back');
    o.swap = this.down('swap'); o.swapHit = this.pressed('swap'); o.slotHit = this.keyHit('w1') ? 1 : this.keyHit('w2') ? 2 : 0; o.stowHit = this.keyHit('stow'); o.sprintHit = this.pressed('sprint'); o.powerHit = this.thit.has('power');
    // 开镜和下蹲：手柄是按住还是切换，在“手柄”页里选；键鼠和游戏一样，按住、切换各绑各的键
    o.fire = this.down('fire') || this.thit.has('fire'); if ((S.adsToggle && this.padHit('ads')) || this.keyHit('zoom')) this.adsOn = !this.adsOn; if (this.keyHit('ads') || (o.sprintHit && !this.scope) || o.swapHit || o.slotHit || o.stowHit) this.adsOn = false; o.ads = this.adsOn || this.keyDown('ads') || (!S.adsToggle && this.padDown('ads'));
    o.crouch = this.keyDown('crouch') || (!S.crouchToggle && this.padDown('crouch')); o.duckHit = this.keyHit('duck') || (S.crouchToggle && this.padHit('crouch')); o.crouchHit = this.pressed('crouch') || o.duckHit;
    o.jump = this.down('jump'); o.jumpHit = this.pressed('jump'); o.jumpAt = o.jumpHit ? this.since('jump') : 0; o.crouchAt = o.crouchHit ? this.since('crouch', 'duck') : 0; o.boostHit = S.mb === 'off' ? false : S.mb === 'crouch' ? o.crouchHit : S.mb === 'key' && this.dev === 'kb' ? this.keyHit('boost') : o.jumpHit; o.reloadHit = this.pressed('reload'); o.meleeHit = this.pressed('melee'); o.lookHit = this.keyHit('look'); for (const k of ['heal', 'nade', 'ping']) { o[k] = !!(k === 'ping' ? this.crew : this.vs) && this.down(k); o[k + 'Hit'] = !!(k === 'ping' ? this.crew : this.vs) && this.pressed(k); } o.chat = !!this.crew && this.padDown('chat'); o.chatHit = !!this.crew && this.padHit('chat'); [o.wx, o.wy] = T ? T.wheel : NIL;
    const m = MOUSE_YAW * S.mouse * this.px; o.mdx = this.mdx * m; o.mdy = -this.mdy * m * (S.mouseInv ? -1 : 1); this.mdx = this.mdy = 0; if (T) { const [x, y] = T.turn(dt), k = o.fire ? S.tFire / 100 : 1; o.mdx += x * k; o.mdy -= y * k; } [o.gx, o.gy] = T && this.gyro?.on ? this.gyro.turn(dt) : NIL; return o;
  }
  end() { this.khit.clear(); this.thit.clear(); this.wn.WheelUp = this.wn.WheelDown = 0; }
  clear() { this.touch?.drop(); this.end(); this.tb.clear(); this.keys.clear(); this.mdx = this.mdy = 0; this.adsOn = false; }
  rumble(strong, weak, ms) { if (this.dev === 'touch' && this.S.tVib) return void navigator.vibrate?.(Math.round(clamp(ms * strong * .5, 6, 60))); if (!this.S.rumble || this.dev !== 'pad') return; const a = this.pad?.vibrationActuator; if (!a?.playEffect) return; const k = this.S.rumble / 100; try { a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong * k, 0, 1), weakMagnitude: clamp(weak * k, 0, 1) })?.catch?.(() => {}); } catch { /* 不支持震动 */ } }
  get canRumble() { return !!this.pad?.vibrationActuator?.playEffect; }
  // 按键图标，也决定菜单里哪个键是确定：Switch 的在右边，其他的都在下面
  get face() { return this.S.glyph === 'pad' ? this.kind || 'xbox' : this.S.glyph; }
  get flip() { return this.S.flip[this.kind] || this.S.flip.xbox; }
  // 第 i 个功能的图标。对调以后，按的其实是旁边那个键，图标也换过来。只有 Switch 手柄配 Xbox 图标时不用换：对调就是为了让印着的字母和图标一样
  glyph(i) { const f = this.flip, k = this.face, p = k === 'xbox' && this.kind === 'ns' ? i : i < 2 && f.ab ? 1 - i : (i === 2 || i === 3) && f.xy ? 5 - i : i; return $t(GLYPH[k][p] ?? '?'); }
  // 键鼠上某个动作按哪个键，画成键帽。按住的没设置，就说切换的那个
  keyName(id) { const K = this.S.keys, c = K[id][0] || K[{ crouch: 'duck', ads: 'zoom' }[id]]?.[0]; return c ? keyText(c) : $t('没设置'); }
  cap(id) { return el('kbd', '', this.keyName(id)); }
  // 现在用的设备上，某个动作的键帽或图标
  hintOf(id) { return this.dev === 'touch' ? el('kbd', '', tIcon(id)) : this.dev === 'kb' ? this.cap(id) : UI.glyph(this.btnOf(id)); }
  // MB 现在算哪个动作，和它的名字
  get mbAct() { const v = this.S.mb; return v === 'crouch' ? 'crouch' : v === 'key' && this.dev === 'kb' ? 'boost' : 'jump'; }
  get mbName() { return this.mbAct === 'boost' ? this.keyName('boost') : $t(MB_BY.find(k => k.v === this.mbAct).n); }
  get jumpHint() { return this.hintOf('jump'); }
  get mbHint() { return this.S.mb === 'off' ? null : this.mbAct === 'boost' ? this.cap('boost') : this.hintOf(this.mbAct); }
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
