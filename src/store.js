// ───────────────────────── 存储层：设置、成绩、我的项目、配置导入、云端 ─────────────────────────
const S_DEF = {
  // 灵敏度
  sensMode: 'bug', look: 4, ads: 3, perOptic: false, adsLv: Array(7).fill(3), curve: 4, dzLook: 1, dzMove: 1,
  bugBase: 1, bugSplit: false, bugMul: [Array(7).fill(3.2), Array(7).fill(1.8), Array(7).fill(1)], bugExtra: true, aaWide: false,
  alc: { yaw: 160, pitch: 120, exYaw: 220, exPitch: 0, time: 33, delay: 0, aYaw: 110, aPitch: 75, aExYaw: 30, aExPitch: 30, aTime: 100, aDelay: 25, curve: 10, dz: 15, outer: 2, aa: true, perOptic: false, mul: Array(7).fill(1) },
  aaPreset: 0, aaCustom: 30, aaSlow: 35, aaRot: true, aaWhen: 0, aaMin: 10, aaOut: 2, aaKind: 0, aaCee: 1, smoothRecoil: 5, smoothMul: 2.1, smoothWay: 0, smooth21: true,          // smoothRecoil：0 关，1 ×2，2 ×3，3 ×2.5，4 自定义（用 smoothMul），5 ×2.1，默认是它；smooth21 是存档里的记号：默认从 ×3 换成 2.1 以后存的。smoothWay：0 减弱后坐力，1 拉回更快
  // aaSlow 准星在目标附近时转速慢掉百分之几（以前是开关）；aaWhen 什么时候有；aaMin 摇杆推过百分之几才触发；aaKind 0 原版，1 C 型；aaCee C 的力度，见 CEE
  // 键鼠的辅助瞄准：内容和手柄一样，数值各存各的，默认关
  kaa: false, kaaPreset: 0, kaaCustom: 30, kaaSlow: 35, kaaRot: true, kaaWhen: 0, kaaOut: 2, kaaKind: 0, kaaCee: 1,
  // 手柄与键鼠
  btn: 'def', binds: {}, swapTrig: false, stick: 0, trig: 1, invX: false, invY: false, adsToggle: false, crouchToggle: false, autoSprint: false, autoReload: true, rumble: 60, glyph: 'xbox', cal: {}, flip: { xbox: { ab: false, xy: false }, ps: { ab: false, xy: false }, ns: { ab: false, xy: false } },          // glyph：不管接的是什么手柄，都先按 Xbox 的布局；pad 是跟着手柄换。flip：A、B 对调，X、Y 对调，每种手柄各记各的
  // 键鼠。last 是上次开枪用的设备，开始画面和菜单按它显示灵敏度
  mouse: 1.5, mouseAds: 1, mousePer: false, mouseMul: Array(7).fill(1), mouseInv: false, dpi: 800, wheelNat: true, last: 'pad', keys: stockKeys(), kSprint: false, told: false, mb: 'jump', mbUi: 0, radar: 2, radarUp: false, chat: 0, nadeFlash: 0, opening: 0, healSel: 0, nadeSel: 0, healChain: 1,          // healSel、nadeSel 选着哪种药、哪种投掷物；healChain 用着的时候再点一下治疗键：0 不接，1 接着用一个，2 一直用到满。keys 每个动作绑了哪些键；kSprint 键鼠的自动冲刺；told 是提醒过 Edge 的鼠标手势了。mb 是 MB 用哪个键触发，mbUi：0 完整提示，1 不显示按键，2 关
  // 触屏。tMode：swipe 是滑动，stick 是右边也当摇杆，用手柄的灵敏度。tSens、tAds、tMul、tFire（开火时）、tAcc（快滑多转多少）、tSize、tAlpha 都是百分比；tSmooth 把手指的移动匀开，0 关到 3 强
  // tZoom 瞄准键：tap 点一下切换，hold 按住，mix 两种都行。tDuck 下蹲要一直按着；tOne 开火时自动开镜；tFix 摇杆不跟着手指；tRun 往上推过头锁定奔跑；tLeft 左边也放一个开火键；tDrag 按着按钮也能拖动转视角；tPos 自己摆过的按钮 [横, 竖, 大小]
  tMode: 'swipe', tSens: 100, tAds: 80, tPer: false, tMul: Array(7).fill(80), tFire: 100, tAcc: 0, tSmooth: 1, tZoom: 'mix', tDuck: false, tOne: false, tSprint: true, tFix: false, tRun: true, tLeft: true, tDrag: true, tVib: false, tFull: true, tSize: 100, tAlpha: 75, tPos: {},
  taaPreset: 1, taaCustom: 60, taaSlow: 35, taaRot: true, taaWhen: 0, taaOut: 2, taaKind: 0, taaCee: 1,
  // 陀螺仪：off 关，ads 只在开镜时，on 一直开。gSens 是百分比，100 就是手机转几度视角转几度；gAds 一直开的时候，开镜以后再乘；gVert 上下是左右的百分之几；gSwap 左右和上下对调
  gyro: 'off', gSens: 200, gAds: 100, gVert: 100, gInvX: false, gInvY: false, gSwap: false,
  // 自动开火：手柄、键鼠、触屏各一个开关
  afPad: false, afKb: false, afTp: false,
  // 横移压枪的提示，别的项目里也能开：0 关，1 画面和声音，2 只有画面，3 只有声音。“横移压枪”那个项目用它自己的 T.cue
  sway: 0,
  // 被打中时：hurtFx 屏幕边缘的效果，hurtMove 画面侧倾，都是 0 关、1 弱、2 正常
  hurtFx: 2, hurtMove: 1, hitFx: 2,          // hitFx 打中别人时的反馈有多强：0 关，1 弱（以前的样子），2 标准，3 强，4 最强，数值在 cross.js 的 HITFX 里
 
  // 传家宝：拿哪一把，每一把各自的三种颜色
  heir: 'claw', lunge: true, glove: 'tac', own: [...OWN], skin: Object.fromEntries(HEIRS.filter(h => h.c).map(h => [h.id, [...h.c]])), heirOn: {}, worn: {},          // heirOn 每种传家宝用哪款导入的外观，写法和 worn 一样。worn 每把枪穿着哪款皮肤：{ r99: 'r99-raptor:1' }
 
  // 画面。asp 是对局画面的比例，bars 为真时比例不同就留黑边，否则拉伸铺满
  // gfx：auto 是自动选，0 到 3 是 GFX 里的第几档；auto0 是自动选出来的结果；scene 是哪个场景
  gfx: 'auto', auto0: -1, scene: 'canyon', fov: 110, asp: 'win', bars: false, scale: 100, particles: true, flash: 1, dmgNum: 0, tint: '#ff4a36', cross: '#ffffff', reticle: '#ff4a36', ...CROSS0, rtKind: 0, rtSize: 100, rtDrop: true, showAA: false, showStick: true, showHz: false, showFps: true,
  // perf：对局里显示 CPU、显卡用了多少，0 不显示，1 一行字，2 详细
  // 全屏与帧率：div 是每几次屏幕刷新画一帧；free 是解放帧率，不等屏幕刷新，cap 是这时候最高多少帧，0 是不限
  full: false, div: 1, autoRes: true, free: false, cap: 300, perf: 0,
  // 声音
  vol: 70, volShot: 70, volHit: 100, volUi: 60, volVoice: 90,
  // 天榜猎杀的声音：voice 是 voice.js 里 VOICES 的编号，off 只有字幕；voLang 说哪种话，auto 是跟界面一样
  // finish 打倒天榜以后放不放处决短片；voiceMe 是玩家自己的声音，编号在 MYVOICES 里
  voice: 'king', voLang: 'auto', finish: true, voiceMe: 'ace',
  // 防晕 3D：easy 是总开关，后面几项开着总开关才算。easyDark 四周压暗几档，0 不压；easyRest 连着练几分钟提醒歇一歇，0 不提醒
  easy: false, easyCam: true, easyGun: true, easyFov: true, easyDark: 2, easyDot: true, easyBox: true, easyRest: 30,
  // 界面语言：auto 是没选过，跟着浏览器走
  lang: 'auto', nick: '', me: 'mid', welcomed: false, seenVer: '',
};
const T_DEF = { id: 'track', map: '', weapon: 'r301', weapon2: 'wingman', optic: 1, optic2: 1, lvl: 3, shield: 3, diff: 1, acts: false, rank: 3, dur: 60, dist: { track: 8, duel: 14, swap: 10, recoil: 30, sway: 25, smooth: 12, air: 18, valk: 35, tower: 40, flick: 15, peek: 20 }, rangeMove: true, fireback: true, guide: true, cue: 0, pace: 0, dart: false, fly: 0, body: 'mid', high: 3, box: false, gap: 0, span: 1, place: '', infinite: false, rel: {}, mv: 'sj', at: '', fps: 60, slow: 1, steps: true };          // pace 是“横移压枪”里假人每秒走几米，0 不动；dart 是突然变向，不然就匀速来回。mv 是“身法”页里选的动作，at 是上一局玩的哪一边（'mv' 是身法），fps 是超级滑翔按多少帧算，slow 是慢放，steps 是分步提示。rel：改过换弹速度的枪，{ r301: 1.2 } 是快到 1.2 倍
const S_RANGE = { opening: [0, 2], radar: [0, 3], chat: [0, 2], nadeFlash: [0, 1], healSel: [0, 4], nadeSel: [0, 4], healChain: [0, 2], look: [1, 8], ads: [1, 8], curve: [0, 4], dzLook: [0, 2], dzMove: [0, 2], bugBase: [1, 3], aaPreset: [0, 6], aaCustom: [0, 100], aaSlow: [0, 80], aaWhen: [0, 2], aaMin: [0, 30], aaOut: [0, 3], kaaOut: [0, 3], taaOut: [0, 3], aaKind: [0, 1], kaaKind: [0, 1], taaKind: [0, 1], aaCee: [0, 2], kaaCee: [0, 2], taaCee: [0, 2], kaaPreset: [0, 6], kaaCustom: [0, 100], kaaSlow: [0, 80], kaaWhen: [0, 2], taaPreset: [0, 6], taaCustom: [0, 100], taaSlow: [0, 80], taaWhen: [0, 2], tSens: [10, 500], tAds: [10, 300], tFire: [10, 300], tAcc: [0, 100], tSmooth: [0, 3], tSize: [60, 150], tAlpha: [20, 100], gSens: [10, 1000], gAds: [10, 300], gVert: [30, 300], smoothRecoil: [0, 5], smoothMul: [1, 10], smoothWay: [0, 1], stick: [0, 3], trig: [0, 4], rumble: [0, 100], mouse: [.1, 20], mouseAds: [.1, 3], dpi: [100, 32000], div: [1, 4], perf: [0, 2], fov: [70, 120], scale: [40, 100], flash: [0, 1], dmgNum: [0, 3], mbUi: [0, 2], sway: [0, 3], csKind: [0, 6], csLen: [1, 40], csThick: [1, 10], csGap: [-6, 40], csDot: [0, 10], csRing: [4, 80], csAlpha: [20, 100], csEdge: [0, 100], rtKind: [0, 4], rtSize: [50, 200], hurtFx: [0, 2], hurtMove: [0, 2], hitFx: [0, 4], vol: [0, 100], volShot: [0, 100], volHit: [0, 100], volUi: [0, 100], volVoice: [0, 100], easyDark: [0, 3], easyRest: [0, 60] };
const MUL = { min: .2, max: 5, step: .1 }, r3 = v => Math.round(v * 1000) / 1000;
// 加减一档：落到下一个整格，1.25 往上是 1.3，往下是 1.2
const nudge = (v, s, st, lo, hi) => r3(clamp((s > 0 ? Math.floor(v / st + 1e-6) + 1 : Math.ceil(v / st - 1e-6) - 1) * st, lo, hi));
// 换算到 Apex 的倍数：鼠标 DPI 相同时，动同样的距离转同样的角度
const OTHER = [{ v: 'cs', n: 'CS2', k: 1 }, { v: 'val', n: '无畏契约', k: .07 / .022 }, { v: 'ow', n: '守望先锋 2', k: .0066 / .022 }, { v: 'cod', n: '使命召唤', k: .0066 / .022 }, { v: 'fn', n: '堡垒之夜（%）', k: .005555 / .022 }];
// 只接受类型对得上的值，其余用默认值，所以旧存档、坏存档都不会把页面弄崩
const fit = (d, r) => Array.isArray(d) ? (Array.isArray(r) && r.length === d.length ? d.map((x, i) => fit(x, r[i])) : structuredClone(d)) : d && typeof d === 'object' ? Object.fromEntries(Object.keys(d).map(k => [k, r && typeof r === 'object' && Object.hasOwn(r, k) ? fit(d[k], r[k]) : structuredClone(d[k])])) : typeof r === typeof d && (typeof d !== 'number' || Number.isFinite(r)) ? r : d;
// 平滑后坐力以前默认 ×3，现在默认 2.1 倍。以前的存档和分享码：这一项从来没动过的，跟着换成新的默认；自己选过倍率、改过方式的，照旧
// 上一版的分享码：默认就是“自定义”，所以只改了倍率的，码里没写选的是哪一档
const own21 = s => (Object.hasOwn(s, 'smoothMul') && !Object.hasOwn(s, 'smoothRecoil') ? { ...s, smoothRecoil: 4 } : s);
function smooth21(s) { const { smoothRecoil: a = 2, smoothMul: b = 2.5, smoothWay: c = 0 } = s; return a === 2 && b === 2.5 && !c ? { ...s, smoothRecoil: S_DEF.smoothRecoil, smoothMul: S_DEF.smoothMul } : { ...s, smoothRecoil: a, smoothMul: b }; }
// 以前每个倍镜分开调的灵敏度只有 1 到 4 倍四个，补上 6、8、10 倍
function wideS(r) { if (!isObj(r)) return r; const o = { ...r }; for (const k of ['adsLv', 'mouseMul', 'tMul']) if (o[k]) o[k] = wide7(o[k]); if (Array.isArray(o.bugMul)) o.bugMul = o.bugMul.map(wide7); if (isObj(o.alc) && o.alc.mul) o.alc = { ...o.alc, mul: wide7(o.alc.mul) }; return o; }
function cleanS(raw) {
  if (isObj(raw) && Object.hasOwn(raw, 'smoothRecoil') && !Object.hasOwn(raw, 'smooth21')) raw = smooth21(raw); const s = fit(S_DEF, wideS(raw)); s.smooth21 = true; for (const k in S_RANGE) { s[k] = clamp(s[k], ...S_RANGE[k]); if (Number.isInteger(S_DEF[k]) && !['mouse', 'mouseAds', 'flash'].includes(k)) s[k] = Math.round(s[k]) + 0; }
  const mul = v => Math.round(clamp(v, MUL.min, MUL.max) * 100) / 100; s.bugMul = s.bugMul.map(a => a.map(mul)); s.alc.mul = s.alc.mul.map(mul); s.adsLv = s.adsLv.map(v => clamp(Math.round(v), 1, 8)); if (!['num', 'alc', 'bug'].includes(s.sensMode)) s.sensMode = S_DEF.sensMode; if (!BTN_SETS.some(b => b.id === s.btn)) s.btn = 'def'; if (!['off', 'ace', 'nova'].includes(s.voiceMe)) s.voiceMe = 'ace'; if (!['off', 'king', 'queen', 'rogue'].includes(s.voice)) s.voice = 'king'; if (!['auto', 'zh', 'en', 'ja'].includes(s.voLang)) s.voLang = 'auto'; if (s.glyph !== 'pad' && !Object.hasOwn(GLYPH, s.glyph)) s.glyph = 'xbox';          // 以前的 auto 是默认值，不是玩家选的
  if (!MB_BY.some(k => k.v === s.mb)) s.mb = S_DEF.mb; s.keys = cleanKeys(raw); fixMb(s); if (raw && typeof raw === 'object' && !Object.hasOwn(raw, 'kSprint')) s.kSprint = s.autoSprint;          // 以前自动冲刺两边共用
  for (const k of ['aaSlow', 'kaaSlow']) if (raw?.[k] === false) s[k] = 0;          // 以前是开关，关着的就是 0
  // 以前全屏能用键盘 F 打开，挨着 WASD 很容易误按，还会记住。换成新按键以后，旧存档里的全屏先关掉一次
  if (raw && typeof raw === 'object' && !Object.hasOwn(raw, 'kaa')) s.full = false;
  if (!Object.hasOwn(ASPECT, s.asp)) s.asp = 'win'; s.gfx = [0, 1, 2, 3].includes(raw?.gfx) ? raw.gfx : 'auto'; s.auto0 = [0, 1, 2, 3].includes(s.auto0) ? s.auto0 : -1; if (!SCENES.some(x => x.id === s.scene)) s.scene = 'canyon'; if (!CAPS.includes(s.cap)) s.cap = 300;
  s.smoothMul = r3(s.smoothMul); if (s.smoothRecoil === 4 && s.smoothMul === 2.1) s.smoothRecoil = 5; s.mouse = r3(s.mouse); s.mouseAds = r3(s.mouseAds); s.mouseMul = s.mouseMul.map(v => r3(clamp(v, ...S_RANGE.mouseAds))); if (s.last !== 'kb' && s.last !== 'touch') s.last = 'pad';
  s.tMul = s.tMul.map(v => clamp(Math.round(v), ...S_RANGE.tAds)); if (!['swipe', 'stick'].includes(s.tMode)) s.tMode = 'swipe'; if (!['tap', 'hold', 'mix'].includes(s.tZoom)) s.tZoom = 'mix'; if (!['off', 'ads', 'on'].includes(s.gyro)) s.gyro = 'off'; const spot = raw?.tPos; s.tPos = Object.fromEntries(TBTN.filter(b => Array.isArray(spot?.[b.id]) && spot[b.id].length === 3 && spot[b.id].every(Number.isFinite)).map(b => { const [x, y, k] = spot[b.id]; return [b.id, [clamp(x, -2000, 2000), clamp(y, 0, 2000), clamp(k, .6, 1.8)]]; }));
  if (!Object.hasOwn(HID, s.heir)) s.heir = S_DEF.heir; if (!Object.hasOwn(GID, s.glove) && !/^my-\w{1,20}$/.test(s.glove) && !GLOVE0.some(g => g.id === s.glove)) s.glove = S_DEF.glove; s.heirOn = Object.fromEntries(Object.entries(isObj(raw?.heirOn) ? raw.heirOn : {}).filter(([k, v]) => Object.hasOwn(HAFT, k) && wornOf(v))); s.own = OWN.map((c, i) => (i ? (/^#[0-9a-f]{6}$/i.test(s.own?.[i]) ? s.own[i].toLowerCase() : c) : CLOTHS.some(q => q[0] === s.own?.[0]) ? s.own[0] : c)); for (const k in s.skin) s.skin[k] = s.skin[k].map((c, i) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : S_DEF.skin[k][i]));
  s.worn = Object.fromEntries(Object.entries(isObj(raw?.worn) ? raw.worn : {}).filter(([k, v]) => Object.hasOwn(WBYID, k) && wornOf(v)));
  // 有语言包以前的存档：之前看到的一直是简体，就接着用简体
  if (raw && typeof raw === 'object' && Object.keys(raw).length && !Object.hasOwn(raw, 'lang')) s.lang = 'zh'; else if (!LANGS.some(l => l.v === s.lang)) s.lang = 'auto';
  for (const k of ['tint', 'cross', 'reticle']) if (!/^#[0-9a-f]{6}$/i.test(s[k])) s[k] = S_DEF[k]; s.nick = s.nick.slice(0, 16); if (!Object.hasOwn(BODY, s.me)) s.me = 'mid';
  s.binds = Object.fromEntries(Object.entries(raw?.binds || {}).filter(([k, v]) => ACTS.some(a => a.id === k) && Number.isInteger(v) && v >= 0 && v < 17)); { const L = Object.values(s.binds); if (s.btn === 'cus' && s.binds.melee == null && L.includes(11)) s.binds.melee = [1, 5, 4, 3, 2].find(i => !L.includes(i)) ?? 11; if (s.btn === 'cus') for (const [id, d] of [['heal', 12], ['nade', 15]]) if (s.binds[id] == null) { const U = ACTS.filter(a => !a.tool && a.id !== id).map(a => s.binds[a.id] ?? a.b); if (U.includes(d)) s.binds[id] = [12, 15, 13, 14, 8].find(i => !U.includes(i)) ?? d; } }          // 近战是后来加的，自己改过按键的存档里，它的默认键可能已经被占了
  s.cal = raw?.cal && typeof raw.cal === 'object' ? raw.cal : {}; return s;
}
function cleanT(raw) { const t = fit(T_DEF, raw); if (BID[t.id]?.mv) { t.mv = t.id; t.id = T_DEF.id; if (!t.map) t.at = 'mv'; } if (!BID[t.mv]?.mv) t.mv = T_DEF.mv; if (t.at !== 'mv') t.at = ''; if (!KINDS.some(b => b.id === t.body)) t.body = 'mid'; if (!TECH_FPS.includes(t.fps)) t.fps = 60; if (!SLOW.includes(t.slow)) t.slow = 1; if (!Object.hasOwn(WBYID, t.weapon)) t.weapon = 'r301'; if (!Object.hasOwn(WBYID, t.weapon2)) t.weapon2 = 'wingman'; for (const k of ['optic', 'optic2', 'shield']) t[k] = clamp(Math.round(t[k]), 0, 4); for (const k of ['lvl', 'diff', 'cue']) t[k] = clamp(Math.round(t[k]), 0, 3); t.rank = clamp(Math.round(isObj(raw) && !Object.hasOwn(raw, 'rank') && Object.hasOwn(raw, 'diff') ? t.diff * 2 + 1 : t.rank), 0, RANKS.length - 1);          // 以前 1v1 用的是“靶子难度”那四档，换成差不多的段位
  t.fly = clamp(Math.round(t.fly), 0, 2); t.pace = Math.round(clamp(t.pace, 0, PACE) * 2) / 2; t.high = clamp(Math.round(t.high), 0, 3); t.gap = clamp(Math.round(t.gap), 0, 2); t.span = clamp(Math.round(t.span), 0, 3); t.place = t.place.slice(0, 24); t.dur = clamp(Math.round(t.dur), 15, 600); for (const b of BUILTIN) if (b.dist) t.dist[b.id] = clamp(t.dist[b.id], b.dist[0], b.dist[1]);
  t.rel = Object.fromEntries(Object.entries(raw?.rel && typeof raw.rel === 'object' ? raw.rel : {}).filter(([k, v]) => Object.hasOwn(WBYID, k) && Number.isFinite(v)).map(([k, v]) => [k, r3(clamp(v, REL.min, REL.max))]).filter(([, v]) => v !== 1)); return t; }

// ── 设置分享码：只装和默认不同的，换一台设备贴进去就和这里一样 ──
// 和这台设备的性能有关的设置：云端存档和分享码都不带走，手机不能用上电脑选的极致
const HERE = ['gfx', 'auto0', 'scale', 'autoRes', 'div', 'free', 'cap', 'perf', 'gSwap'];
// 分享码还不带：手柄校准（换个浏览器顺序就可能不一样）、上次用的设备、提醒过什么、语言、昵称
const STAY = [...HERE, 'cal', 'last', 'told', 'welcomed', 'seenVer', 'lang', 'nick'];
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// a 里和 d 不同的部分，全一样就是 undefined；overlay 反过来，把不同的部分盖回去
const differ = (a, d) => { if (!isObj(a) || !isObj(d)) return JSON.stringify(a) === JSON.stringify(d) ? undefined : a; const L = Object.entries(a).map(([k, v]) => [k, Object.hasOwn(d, k) ? differ(v, d[k]) : v]).filter(([, v]) => v !== undefined); return L.length ? Object.fromEntries(L) : undefined; };
const overlay = (d, x) => !isObj(d) || !isObj(x) ? structuredClone(x === undefined ? d : x) : Object.fromEntries([...new Set([...Object.keys(d), ...Object.keys(x)])].map(k => [k, !Object.hasOwn(x, k) ? structuredClone(d[k]) : Object.hasOwn(d, k) ? overlay(d[k], x[k]) : x[k]]));
const shared = S => Object.fromEntries(Object.entries(S).filter(([k]) => !STAY.includes(k)));
const setText = (S, T) => JSON.stringify({ v: 3, s: differ(shared(S), S_DEF) || {}, r: differ(T.rel, {}) });          // v 是分享码的版本：1（没写）的时候，平滑后坐力默认还是 ×3；2 的时候默认是“自定义 2.1”
const packSet = (S, T) => packText('APS', setText(S, T));
async function unpackSet(code) {
  const o = await unpackText('APS', code, $t('这不是设置分享码。它以 APS1. 开头，要整段复制。'), $t('这是练枪项目的分享码。到“创意工坊”里点“导入分享码”。'));
  if (!isObj(o) || !isObj(o.s)) throw new Error($t('分享码读不出来，内容可能被改动过。')); return { S: cleanS(overlay(S_DEF, o.v >= 3 ? o.s : o.v === 2 ? own21(o.s) : smooth21(o.s))), rel: cleanT({ rel: o.r }).rel };
}
// 两份设置有几项不一样，不算不带走的那些
const same = (a, b) => differ(a, b) === undefined && differ(b, a) === undefined, unlike = (S, T, q) => Object.keys(shared(S)).filter(k => !same(S[k], q.S[k])).length + !same(T.rel, q.rel);

// 灵敏度的短名字：HUD、成绩、对比都用它
const mulText = v => (Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? v.toFixed(1) : v.toFixed(2));
function sensName(S, optic) {
  const o = optic || OPTICS[1]; if (S.sensMode === 'bug') return `4${S.bugBase}bug ${mulText(S.bugMul[S.bugBase - 1][o.key])}${S.curve === 4 ? '' : ' ' + CURVES[S.curve].n}`;
  if (S.sensMode === 'alc') { const a = S.alc, m = a.perOptic ? a.mul[o.key] : 1; return `自定义 ${Math.round(a.aYaw * m)}/${Math.round(a.aPitch * m)}`; } return `${S.look}-${S.perOptic ? S.adsLv[o.key] : S.ads} ${CURVES[S.curve].n}`;
}

// 鼠标的数字照玩家填的显示：1.5、1.25、0.875
const decText = v => { const t = String(r3(v)); return t.includes('.') ? t : t + '.0'; };
const touchName = (S, optic) => (S.tMode === 'stick' ? `${TNAME[1]} ${sensName(S, optic)}` : `${TNAME[0]} ${S.tSens}% ${TNAME[2]} ${Math.round(touchMul(S, optic || OPTICS[1]) * 100)}%`) + (S.gyro === 'off' ? '' : ` ${TNAME[3]} ${S.gSens}%`);
const mouseName = (S, optic) => `鼠标 ${decText(S.mouse)} 开镜 ${decText(mouseMul(S, optic || OPTICS[1]))}`;

const mem = {}; const disk = { get(k) { try { const v = localStorage.getItem('aim.' + k); return v == null ? mem[k] ?? null : JSON.parse(v); } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('aim.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const okRec = r => !!r && typeof r === 'object' && typeof r.k === 'string' && Number.isFinite(r.v) && Number.isFinite(r.t);
// 键鼠的成绩单独一组，不和手柄混着比。早先的键鼠成绩没有分开，也没记鼠标灵敏度
// 键鼠开了辅助瞄准又是另一组
const kbKey = (k, dk, aid) => (dk === 'tp' ? k + '|tp' : dk ? k + (aid ? '|aa' : '') + '|kb' : k), kbAid = S => { const a = aidOf(S, true); return a.rot > 0 || a.slow > 0; }, fixRec = r => (r.p === 0 && !r.k.endsWith('|kb') ? { ...r, k: kbKey(r.k, true), s: '键鼠', c: (r.c || '') + ' · 键鼠' } : { ...r });
const newId = () => Array.from({ length: 8 }, () => B64[Math.floor(Math.random() * 36) + 26]).join('');

class Store {
  constructor() {
    this.S = cleanS(disk.get('s')); this.T = cleanT(disk.get('t')); this.hist = []; this.maps = {}; this.join(disk.get('h'), disk.get('m'));
    this.stamp = disk.get('at') || 0; this.timers = {}; this.skins = cleanSkins(disk.get('k')); this.heirs = cleanOwn9(disk.get('k2'), vetHeir, 'heir'); this.gloves = cleanOwn9(disk.get('k3'), vetGlove, 'glove');
  }
  putRaw(k, v) { if (!/^[\w-]{1,24}$/.test(k) || !v || typeof v !== 'object') return; const t = Number.isFinite(v.t) ? v.t : 0; this.maps[k] = v.del ? { del: 1, t } : { t, rev: Number.isFinite(v.rev) ? v.rev : 1, spec: cleanSpec(v.spec), from: v.from && typeof v.from === 'object' && typeof v.from.k === 'string' ? { k: v.from.k.slice(0, 80), t: +v.from.t || 0 } : null }; }
  // 可能同时开着两个标签页：写之前先把硬盘上的内容并进来，不会用旧数据盖掉另一个标签页刚存的东西
  join(h, m) {
    if (Array.isArray(h)) { const has = new Set(this.hist.map(r => r.t + r.k)); let n = 0; for (const q of h) { if (!okRec(q)) continue; const r = fixRec(q); if (!has.has(r.t + r.k)) { this.hist.push(r); n++; } } if (n) this.hist.sort((a, b) => a.t - b.t); }
    if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (!this.maps[k] || (Number.isFinite(v?.t) ? v.t : 0) > this.maps[k].t) this.putRaw(k, v);
  }
  later(k, fn, ms = 250) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(fn, ms); }
  saveS() { this.stamp = Date.now(); this.edited = true; this.later('s', () => this.flush()); this.onSave?.('save'); }
  // 成绩和项目一有变化就写了，这里只补还没写的设置
  flush() { if (!this.edited) return; this.edited = false; disk.set('s', this.S); disk.set('t', this.T); disk.set('at', this.stamp); }
  saveAll() { this.join(disk.get('h'), disk.get('m')); this.trim(); disk.set('h', this.hist); disk.set('m', this.maps); this.edited = true; this.flush(); }
  get mine() { return Object.entries(this.maps).filter(([, v]) => !v.del).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.t - a.t); }
  putMap(id, spec, from) { this.join(null, disk.get('m')); const o = this.maps[id]; this.maps[id] = { t: Date.now(), rev: (o?.rev || 0) + 1, spec: cleanSpec(spec), from: from === undefined ? o?.from || null : from }; disk.set('m', this.maps); this.onSave?.('map', id); return id; }
  delMap(id) { this.join(null, disk.get('m')); this.maps[id] = { del: 1, t: Date.now() }; disk.set('m', this.maps); this.onSave?.('map', id); }
  // 自己导入的皮肤。同一个文件再导入一次就盖掉原来的；存不下返回空
  addSkin(s) { const id = 'my-' + shortHash(s.gun + s.name), L = [...this.skins.filter(x => x.id !== id), { id, ...s }]; if (L.length > OWNMAX || !disk.set('k', L)) { disk.set('k', this.skins); return ''; } this.skins = L; return id; }
  delSkin(id) { this.skins = this.skins.filter(x => x.id !== id); disk.set('k', this.skins); }
  // 导入的传家宝外观和手套，做法一样。list 是 heirs 或者 gloves
  addOwn(list, s) { const key = list === 'heirs' ? 'k2' : 'k3', id = 'my-' + shortHash((s.base || 'glove') + s.name), L = [...this[list].filter(x => x.id !== id), { id, ...s }]; if (L.length > OWNMAX || !disk.set(key, L)) { disk.set(key, this[list]); return ''; } this[list] = L; return id; }
  delOwn(list, id) { this[list] = this[list].filter(x => x.id !== id); disk.set(list === 'heirs' ? 'k2' : 'k3', this[list]); }
  // 成绩
  add(r) { this.join(disk.get('h')); const old = this.bestOf(r.k); this.hist.push(r); this.trim(); disk.set('h', this.hist); this.onSave?.('save'); return old; }
  trim() { if (this.hist.length <= 800) return; const keep = new Set(); const best = {}; for (const r of this.hist) { const b = best[r.k]; if (!b || this.better(r, b)) best[r.k] = r; } for (const k in best) keep.add(best[k]); for (const r of this.hist.slice(-600)) keep.add(r); this.hist = this.hist.filter(r => keep.has(r)); }
  better(a, b) { return SCORE[a.m]?.low ? a.v < b.v : a.v > b.v; }
  bestOf(k) { let b = null; for (const r of this.hist) if (r.k === k && (!b || this.better(r, b))) b = r; return b; }
  of(k) { return this.hist.filter(r => r.k === k).sort((a, b) => a.t - b.t); }
}

// ── 读取游戏的 profile.cfg（手柄、视野）和 settings.cfg（鼠标、键位）──
// 游戏里的键名 → 浏览器的键名
const CFGKEY = { '`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', '[[': 'BracketLeft', ']': 'BracketRight', ';': 'Semicolon', SEMICOLON: 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash', SPACE: 'Space', TAB: 'Tab', CAPSLOCK: 'CapsLock', ENTER: 'Enter', BACKSPACE: 'Backspace', INS: 'Insert', DEL: 'Delete', HOME: 'Home', END: 'End', PGUP: 'PageUp', PGDN: 'PageDown', UPARROW: 'ArrowUp', DOWNARROW: 'ArrowDown', LEFTARROW: 'ArrowLeft', RIGHTARROW: 'ArrowRight', SHIFT: 'ShiftLeft', LSHIFT: 'ShiftLeft', RSHIFT: 'ShiftRight', CTRL: 'ControlLeft', LCTRL: 'ControlLeft', RCTRL: 'ControlRight', ALT: 'AltLeft', LALT: 'AltLeft', RALT: 'AltRight', MOUSE1: 'Mouse0', MOUSE2: 'Mouse2', MOUSE3: 'Mouse1', MOUSE4: 'Mouse3', MOUSE5: 'Mouse4', MWHEELUP: 'WheelUp', MWHEELDOWN: 'WheelDown', KP_INS: 'Numpad0', KP_END: 'Numpad1', KP_DOWNARROW: 'Numpad2', KP_PGDN: 'Numpad3', KP_LEFTARROW: 'Numpad4', KP_5: 'Numpad5', KP_RIGHTARROW: 'Numpad6', KP_HOME: 'Numpad7', KP_UPARROW: 'Numpad8', KP_PGUP: 'Numpad9', KP_DEL: 'NumpadDecimal', KP_ENTER: 'NumpadEnter', KP_PLUS: 'NumpadAdd', KP_MINUS: 'NumpadSubtract', KP_MULTIPLY: 'NumpadMultiply', KP_SLASH: 'NumpadDivide' };
const cfgKey = k => (/^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : /^\d$/.test(k) ? 'Digit' + k : /^F\d+$/i.test(k) ? k.toUpperCase() : /^\\+$/.test(k) ? 'Backslash' : CFGKEY[k.toUpperCase()] || '');
// 一行是 bind_US_standard "w" "+forward" 0，最后的 0 和 1 是游戏里的第一、第二个键位。一个键写了几条命令的，用第一条认识的。
// 返回 [[键, 动作], …]，这里没有的动作是空的；长按另外绑的（bind_held）不管
function readBinds(text) {
  const by = new Map(KEYS.filter(a => a.c).map(a => [a.c, a.id])), L = []; for (const m of String(text).matchAll(/^[ \t]*bind(?!_held)\w*[ \t]+"([^"\s]+)"[ \t]+"([^"]*)"[ \t]*(\d?)/gim)) { const c = cfgKey(m[1]); if (OKKEY.test(c)) L.push([c, m[2].toLowerCase().split(';').map(x => by.get(x.trim())).find(Boolean) || '', +m[3] || 0]); }
  return L.some(b => b[1] || b[0].startsWith('Wheel')) ? L.sort((a, b) => a[2] - b[2]) : [];
}
function parseCfg(text, S) {
  const v = {}; for (const line of String(text).split(/\r?\n/)) { const m = /^\s*"?([A-Za-z_]\w*)"?\s+"?([^"]*?)"?\s*$/.exec(line); if (m) v[m[1]] = m[2]; }
  const N = k => (v[k] != null && v[k] !== '' && Number.isFinite(+v[k]) ? +v[k] : null), s = cleanS(S), got = [], put = (n, val) => got.push([n, val]);
  const binds = readBinds(text); if (!binds.length && !Object.keys(v).some(k => k.startsWith('gamepad_') || k === 'cl_fovScale' || /^mouse_(sens|zoom)/.test(k))) return null;
  const f = N('cl_fovScale'); if (f != null) { s.fov = clamp(Math.round(fovOf(f)), ...S_RANGE.fov); put($t('视野'), s.fov); }
  const lk = N('gamepad_aim_speed'); if (lk != null) { s.look = clamp(lk + 1, 1, 8); put($t('视角灵敏度'), s.look); }
  const seven = k => { const L = ZOOM_KEYS.map((_, i) => N(k + i)); for (let i = 4; i < 7; i++) L[i] ??= L[i - 1]; return L; }, a = seven('gamepad_aim_speed_ads_'), base = a[0] != null && a[0] >= 0 ? a[0] : lk; if (base != null) { s.ads = clamp(base + 1, 1, 8); s.adsLv = ZOOM_KEYS.map((_, i) => clamp((a[i] != null && a[i] >= 0 ? a[i] : base) + 1, 1, 8)); s.perOptic = N('gamepad_use_per_scope_ads_settings') === 1; put($t('瞄准镜灵敏度'), s.perOptic ? s.adsLv.join(' / ') : s.ads); }
  const c = N('gamepad_look_curve'); if (c != null) { s.curve = clamp(c, 0, 4); put($t('响应曲线'), $t(CURVES[s.curve].n)); }
  const d1 = N('gamepad_deadzone_index_look'); if (d1 != null) { s.dzLook = clamp(d1, 0, 2); put($t('视角死角'), $t(DZ_LOOK[s.dzLook].n)); } const d2 = N('gamepad_deadzone_index_move'); if (d2 != null) { s.dzMove = clamp(d2, 0, 2); put($t('移动死角'), $t(DZ_MOVE[s.dzMove].n)); }
  const L = s.alc, q = (k, key, mul, lo, hi) => { const x = N('gamepad_custom_' + k); if (x != null) L[key] = clamp(Math.round(x * mul * 10) / 10, lo, hi); };
  q('curve', 'curve', 1, 0, 30); q('deadzone_in', 'dz', 100, 0, 50); q('deadzone_out', 'outer', 100, 1, 30); q('hip_yaw', 'yaw', 1, 0, 500); q('hip_pitch', 'pitch', 1, 0, 500); q('hip_turn_yaw', 'exYaw', 1, 0, 250); q('hip_turn_pitch', 'exPitch', 1, 0, 250); q('hip_turn_time', 'time', 100, 0, 100); q('hip_turn_delay', 'delay', 100, 0, 100);
  q('ads_yaw', 'aYaw', 1, 0, 500); q('ads_pitch', 'aPitch', 1, 0, 500); q('ads_turn_yaw', 'aExYaw', 1, 0, 250); q('ads_turn_pitch', 'aExPitch', 1, 0, 250); q('ads_turn_time', 'aTime', 100, 0, 100); q('ads_turn_delay', 'aDelay', 100, 0, 100); const as = N('gamepad_custom_assist_on'); if (as != null) L.aa = as !== 0;
  // 现在的游戏把目标补偿分成腰射和开镜两个开关（各分低倍镜、高倍镜，这里只有低倍镜）
  const ah = N('gamepad_aim_assist_hip_low_power_scopes'), aa = N('gamepad_aim_assist_ads_low_power_scopes'); if (ah != null && aa != null) { if (!ah && !aa) s.aaPreset = 5; else s.aaWhen = ah && aa ? 0 : aa ? 1 : 2; put($t('目标补偿'), !ah && !aa ? $t('关闭') : $t(AA_WHEN[s.aaWhen])); }
  const per = N('gamepad_use_per_scope_sensitivity_scalars') === 1, mul = seven('gamepad_ads_advanced_sensitivity_scalar_').map(x => clamp(x ?? 1, MUL.min, MUL.max)), odd = mul.some(x => Math.abs(x - 1) > .001); L.perOptic = per; if (per) L.mul = mul;
  if (N('gamepad_custom_enabled') === 1) { s.sensMode = 'alc'; put($t('模式'), $t('自定义视角控制')); put($t('ADS 左右 / 上下'), `${L.aYaw} / ${L.aPitch}`); if (per) put($t('每倍镜倍率'), mul.map(mulText).join(' / ')); }
  else if (per && odd && s.look === 4 && s.ads <= 3) { s.sensMode = 'bug'; s.bugBase = s.ads; s.bugMul[s.ads - 1] = mul; s.bugSplit = mul.some(x => x !== mul[0]); put($t('模式'), `4${s.ads}bug`); put($t('每倍镜倍率'), mul.map(mulText).join(' / ')); }
  else if (N('gamepad_custom_enabled') === 0) { s.sensMode = 'num'; put($t('模式'), $t('数字灵敏度')); }
  const st = N('gamepad_stick_layout'); if (st != null) { s.stick = clamp(st, 0, 3); put($t('摇杆布局'), $t(STICKS[s.stick].n)); } const ta = N('gamepad_toggle_ads'); if (ta != null) { s.adsToggle = ta === 1; put($t('瞄准方式'), ta === 1 ? $t('切换') : $t('按住')); } const hc = N('gamepad_togglecrouch_hold'); if (hc != null) { s.crouchToggle = hc !== 1; put($t('下蹲方式'), hc === 1 ? $t('按住') : $t('切换')); }
  const tr = N('gamepad_trigger_threshold'); if (tr != null) { s.trig = tr <= 5 ? 0 : tr <= 45 ? 1 : tr <= 95 ? 2 : tr <= 160 ? 3 : 4; put($t('扳机死区'), $t(TRIG[s.trig].n)); } const iy = N('joy_inverty'); if (iy != null) { s.invY = iy === 1; put($t('上下反转'), iy === 1 ? $t('开') : $t('关')); } const rb = N('joy_rumble'); if (rb != null) { s.rumble = rb === 0 ? 0 : s.rumble || 60; put($t('震动'), rb === 0 ? $t('关') : $t('开')); }
  const lim = v => r3(clamp(v, ...S_RANGE.mouseAds)), ms = N('mouse_sensitivity'), mz = seven('mouse_zoomed_sensitivity_scalar_'), mi = N('m_invert_pitch'); if (ms != null) { s.mouse = r3(clamp(ms, ...S_RANGE.mouse)); put($t('鼠标灵敏度'), decText(s.mouse)); }
  if (mz[0] != null) { s.mousePer = N('mouse_use_per_scope_sensitivity_scalars') === 1; s.mouseAds = lim(mz[0]); s.mouseMul = mz.map(v => lim(s.mousePer ? v ?? mz[0] : mz[0])); put($t('鼠标开镜倍率'), s.mousePer ? s.mouseMul.map(decText).join(' / ') : decText(s.mouseAds)); } if (mi != null) { s.mouseInv = mi === 1; put($t('鼠标上下反转'), mi === 1 ? $t('开') : $t('关')); } if (N('m_acceleration')) put($t('鼠标加速'), $t('游戏里开着，这里不模拟'));
  // 键位。认出八个以上的动作，就当成整份配置：游戏里没绑的，这里也空着；不到八个就只改写到的。这里才有的动作，键被占了就让出来
  if (binds.length) {
    const K = s.keys, now = JSON.stringify(K), M = {}, wheel = c => c.startsWith('Wheel'), full = new Set(binds.map(b => b[1]).filter(Boolean)).size >= 8; for (const [c, id] of binds) if (id) (M[id] ||= []).push(c);
    const lose = c => { for (const a of KEYS) K[a.id] = K[a.id].filter(q => q !== c); }; if (full) for (const a of KEYS) if (a.c) K[a.id] = []; for (const [c, id] of binds) if (id || wheel(c)) lose(c);
    for (const id in M) { const L = [...new Set([...K[id], ...M[id]])], w = L.filter(wheel); K[id] = L.length > KEYMAX ? [...L.filter(c => !wheel(c)).slice(0, KEYMAX - w.length), ...w] : L; } s.keys = cleanKeys(s); fixMb(s);
    const was = JSON.parse(now), diff = KEYS.filter(a => String(was[a.id]) !== String(s.keys[a.id])); if (!diff.length) put($t('键位'), $t('和现在的一样')); for (const a of diff) put($t(a.n), s.keys[a.id].map(keyText).join('  ') || $t('没设置'));
  }
  return { S: s, got, mouse: ms != null || mz[0] != null || binds.length > 0, pad: Object.keys(v).some(k => k.startsWith('gamepad_')) };
}

// ── 云端：在线工坊 + 自己的存档跨设备同步。只有在 claude.ai 里打开并登录才有 ──
class Cloud {
  constructor(store) { this.st = store; this.state = 'wait'; this.uid = null; this.can = null; this.items = []; this.likes = new Map(); this.myLikes = {}; this.myDoc = null; this.q = {}; this.cache = new Map(); this.cbs = new Set(); }
  on(f) { this.cbs.add(f); return () => this.cbs.delete(f); }
  tell() { for (const f of this.cbs) f(); }
  async start() {
    const C = window.claude; if (!C?.use) { this.state = 'local'; return this.tell(); } const slow = setTimeout(() => { if (this.state === 'wait') { this.state = 'slow'; this.tell(); } }, 10000);
    try {
      const [db, user] = await Promise.all([C.use('db'), C.use('user')]); clearTimeout(slow); if (!db || !user) { this.state = 'none'; return this.tell(); } this.db = db; this.uid = await user.id(); if (!this.uid) { this.state = 'none'; return this.tell(); } this.can = await user.can?.('data.write') ?? null; this.mod = !!await user.canEdit?.(); this.state = 'load'; this.tell();
      const late = setTimeout(() => { this.state = 'slow'; this.tell(); }, 10000);
      db.collection('workshop').onSnapshot(s => { if (!s.metadata?.fromCache) { clearTimeout(late); this.sure = true; } this.docs = s.docs.map(d => ({ uid: d.id, d: d.data() })); this.flatten(); }, e => { clearTimeout(late); this.state = 'error'; this.err = e?.code; this.tell(); });
      db.collection('likes').onSnapshot(s => { this.likes = new Map(); for (const d of s.docs) { const ids = d.data()?.ids; if (!ids || typeof ids !== 'object') continue; if (d.id === this.uid) this.myLikes = { ...ids }; for (const k of Object.keys(ids).filter(k => ids[k]).slice(0, 500)) this.likes.set(k, (this.likes.get(k) || 0) + 1); } this.tell(); }, () => {});
      this.st.onSave = (k, id) => this.push(k, id); this.pull();
    } catch (e) { clearTimeout(slow); this.state = 'error'; this.err = e?.code; this.tell(); }
  }
  // 在线作品来自其他玩家：内容一律先解码、检查、夹到允许范围，再显示
  async flatten() {
    const out = [], run = this.run = (this.run || 0) + 1;
    for (const { uid, d } of this.docs) { if (!d || typeof d.items !== 'object' || !d.items) continue; if (uid === this.uid) this.myDoc = d; for (const [id, it] of Object.entries(d.items).filter(([, it]) => typeof it?.c === 'string' && it.c.length <= 9000).slice(0, 40)) { let spec = this.cache.get(it.c); if (!spec) { try { spec = await unpackCode(it.c); } catch { continue; } this.cache.set(it.c, spec); } out.push({ k: uid + '/' + id, uid, id, t: Number.isFinite(it.t) ? it.t : 0, spec, mine: uid === this.uid }); } }
    if (run !== this.run) return; this.items = out; if (this.sure || out.length) this.state = 'on'; this.tell();
  }
  // 同一份文档的写入排队，一次只发一个
  write(path, fn) { const p = (this.q[path] || Promise.resolve()).catch(() => {}).then(fn); this.q[path] = p; return p; }
  why(e) { return e?.full ? $t('一个人最多发布 30 个作品，先下架一个再发布。') : { quota_exceeded: $t('存储空间满了。'), resource_exhausted: $t('操作太频繁，过一会儿再试。'), unavailable: $t('网络不通，过一会儿再试。'), revoked: $t('这个页面的在线权限被收回了。') }[e?.code] || $t('你没有发布权限。把分享码发给页面的主人，由对方导入并发布。'); }
  // 合并写入：只动自己这一条，不会盖掉同一个人在别的设备上刚发布的作品。读到的是缓存、又说不存在时，不能当真
  async merge(path, body) { const ref = this.db.doc(path), s = await ref.get(); if (s.exists) return ref.update(body); if (s.metadata?.fromCache) throw { code: 'unavailable' }; return ref.set(body); }
  async publish(id, spec) {
    const c = await packSpec(spec); if (!this.isLive(id) && Object.values(this.myDoc?.items || {}).filter(Boolean).length >= 30) throw { full: true };
    return this.write('workshop', () => this.merge('workshop/' + this.uid, { by: spec.by, items: { [id]: { c, n: spec.name, t: Date.now() } } }));
  }
  unpublish(id, uid = this.uid) { return this.write('workshop', () => this.db.doc('workshop/' + uid).update({ items: { [id]: null } })); }
  isLive(id) { return !!this.myDoc?.items?.[id]; }
  like(k) { const v = this.myLikes[k] ? null : 1; this.myLikes = { ...this.myLikes, [k]: v }; this.tell(); return this.write('likes', () => this.merge('likes/' + this.uid, { ids: { [k]: v } })).catch(e => { this.myLikes = { ...this.myLikes, [k]: v ? null : 1 }; this.tell(); throw e; }); }
  // 自己的存档：设置取较新的一份，成绩取并集，项目逐个比较时间
  get home() { return 'data/users/' + this.uid; }
  async pull() {
    try {
      const s = await this.db.doc(this.home + '/save').get(), st = this.st; if (s.exists) { const d = s.data(); st.join(d.h); if (Number.isFinite(d.at) && d.at > st.stamp) { const own = Object.fromEntries(HERE.map(k => [k, st.S[k]])); Object.assign(st.S, cleanS(d.S), own); Object.assign(st.T, cleanT(d.T)); st.stamp = d.at; this.onPull?.(); } }
      const m = await this.db.collection(this.home + '/maps/all').get(); for (const x of m.docs) { const v = x.data(), o = st.maps[x.id]; if (!o || (v.t || 0) > o.t) st.putRaw(x.id, v); } st.saveAll(); this.synced = true; this.tell();
      const cloud = new Map(m.docs.map(x => [x.id, x.data().t || 0])); for (const [id, v] of Object.entries(st.maps)) if ((cloud.get(id) ?? -1) < v.t && !(v.del && !cloud.has(id))) this.push('map', id); if (!s.metadata?.fromCache && !s.exists || s.exists && ((s.data().at || 0) < st.stamp || (s.data().h?.length || 0) < Math.min(300, st.hist.length))) this.push('save');
    } catch { this.synced = false; }
  }
  push(k, id) {
    if (!this.db || !this.uid) return; const st = this.st;
    if (k === 'map') return this.write('map' + id, () => { const v = st.maps[id]; return v && this.db.doc(this.home + '/maps/all/' + id).set(JSON.parse(JSON.stringify(v))); }).catch(() => {});
    if (!this.synced) return; clearTimeout(this.pt); this.pt = setTimeout(() => this.write('save', () => this.db.doc(this.home + '/save').set({ S: JSON.parse(JSON.stringify(st.S)), T: JSON.parse(JSON.stringify(st.T)), h: st.hist.slice(-300), at: st.stamp })).catch(() => {}), 1500);
  }
}
