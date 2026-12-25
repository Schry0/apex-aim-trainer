// ───────────────────────── 练习项目：格式、检查、分享码、自带项目、工坊示例 ─────────────────────────
// 自带项目和玩家自己做的项目用同一种格式，所以编辑器能做出来的和自带的没有区别。
// 距离、高度用米，时间用秒，概率用百分比；场地坐标 [右, 前]。
const AIS = [
  { id: 'still', n: '静止', d: '站着不动。加上“停留时间”就是闪现靶。' },
  { id: 'strafe', n: '左右横移', d: '像真人一样来回变向，可以加下蹲、起跳、滑铲。' },
  { id: 'duel', n: '段位对手', d: '像排位里遇到的人。段位越高，枪越准，反应越快，走位越多变。' },
  { id: 'patrol', n: '来回走', d: '匀速走到头再折返，没有突然变向。' },
  { id: 'smooth', n: '平滑飘动', d: '没有急停急转，适合练手稳。' },
  { id: 'orbit', n: '绕着你转', d: '围着你转圈，练大角度转身。' },
  { id: 'bounce', n: '连续弹跳', d: '一落地就再跳，练上下跟枪。' },
  { id: 'air', n: '弹起飞过', d: '从一侧弹起，划过空中落到另一侧。' },
  { id: 'rush', n: '冲向你', d: '一路冲过来。贴到你脸上算失手，扣 1 分。' },
  { id: 'peek', n: '闪身', d: '从原位横着闪出来，停一会儿再缩回去。放在掩体后面用。' },
  { id: 'valk', n: '大招升空', d: '蹲下蓄一会儿力，然后越冲越快，直上 150 米。飞到顶算跑掉一个。' },
  { id: 'jets', n: '喷气背包', d: '喷着气往上飞、左右变向，油用完就落地歇一会儿。' },
  { id: 'tower', n: '坐跳伞塔', d: '跑过去挂上绳子一路上升，到顶算跑掉一个。可以加中途跳下来再挂上。' },
];
const SHAPES = [{ id: 'man', n: '人形' }, { id: 'ball', n: '球' }, { id: 'head', n: '人头' }];
const SCORES = [
  { id: 'dmg', n: '总伤害', u: '伤害' }, { id: 'kill', n: '击倒数', u: '击倒' }, { id: 'hit', n: '命中数', u: '命中' }, { id: 'head', n: '爆头数', u: '爆头' },
  { id: 'track', n: '准星停留率', u: '停留率', pct: true }, { id: 'acc', n: '命中率', u: '命中率', pct: true }, { id: 'time', n: '完成用时', u: '用时', low: true },
  { id: 'mb', n: 'MB 次数', u: '次 MB' }, { id: 'wb', n: '蹬墙跳次数', u: '次蹬墙' },
  { id: 'beat', n: '节奏准确率', u: '节奏', pct: true, own: true }, { id: 'mv', n: '成功次数', u: '次成功', own: true },          // 只有自带的“横移压枪”和身法练习用，编辑器里不列
];
const SCORE = Object.fromEntries(SCORES.map(s => [s.id, s]));
const FIREBACK = [{ n: '不还击' }, { n: '手生', react: .6, aim: .28, err: 24 }, { n: '普通', react: .45, aim: .18, err: 16 }, { n: '很准', react: .32, aim: .11, err: 10 }];
// 1v1 的对手分九档，名字用 Apex 的段位。acc 是打中的比例，会一边打一边自己校准，所以不管你怎么走位都差不多是这个数（躲得特别好还能再低一点）；react 几秒才反应过来，
// lag 准星慢你半拍多少秒，rest 打一小串以后停多久，lvl 弹匣几级。走位：speed 几倍走路，a、b 多久换一次动作，dodge 挨了打马上变向的可能（百分比），ways 会哪些动作、各占多少份
const RANKS = [
  { n: '菜鸟', c: '#a89a8c', acc: .12, react: .75, lag: .32, rest: [.5, 1.1], lvl: 0, speed: .7, a: .95, b: 2, dodge: 0, ways: { side: 10, stop: 5 } },
  { n: '青铜', c: '#c07f45', acc: .2, react: .6, lag: .26, rest: [.35, .8], lvl: 0, speed: .85, a: .7, b: 1.6, dodge: 0, ways: { side: 10, stop: 3, duck: 1 } },
  { n: '白银', c: '#c3ccd4', acc: .28, react: .5, lag: .21, rest: [.25, .6], lvl: 1, speed: .95, a: .55, b: 1.35, dodge: 5, ways: { side: 10, stop: 2, duck: 2, hop: 1 } },
  { n: '黄金', c: '#e8bd45', acc: .37, react: .42, lag: .17, rest: [.15, .45], lvl: 1, speed: 1, a: .42, b: 1.15, dodge: 12, ways: { side: 10, stop: 1, duck: 3, hop: 1.6, slide: .8, jig: 1 } },
  { n: '白金', c: '#62d3d6', acc: .45, react: .35, lag: .14, rest: [.1, .35], lvl: 2, speed: 1, a: .32, b: 1, dodge: 22, ways: { side: 9, stop: .8, duck: 3, hop: 2, slide: 1.4, jig: 2, push: .8, back: .8 } },
  { n: '钻石', c: '#6f9bff', acc: .53, react: .29, lag: .11, rest: [.05, .25], lvl: 2, speed: 1, a: .24, b: .8, dodge: 35, ways: { side: 9, stop: .7, duck: 3, hop: 2, slide: 1.5, jig: 3.4, push: 1.2, back: 1.1, loop: .9 } },
  { n: '大师', c: '#b36bff', acc: .62, react: .24, lag: .09, rest: [0, .15], lvl: 3, speed: 1.05, a: .16, b: .58, dodge: 55, air: 1, hops: 1, ways: { side: 9, stop: .5, duck: 3.4, hop: 2.4, slide: .8, leap: 2, jig: 4.6, push: .7, back: 1, loop: .5, fake: 1.4, cut: 1.2 } },
  { n: '猎杀者', c: '#ff4a3d', acc: .7, react: .19, lag: .07, rest: [0, .06], lvl: 3, speed: 1.1, a: .1, b: .4, dodge: 82, air: 2, hops: 2, ways: { side: 10, stop: .4, duck: 4, hop: 3, slide: .8, leap: 3.6, jig: 5, push: .8, back: .8, loop: .8, fake: 2.4, cut: 2.6 } },
  // 比猎杀者还高一档：会找掩体、卡身位，场地固定有箱子（camp.js）
  { n: '天榜猎杀', c: '#ff1424', suit: '#8d0b16', acc: .6, grow: .05, react: .17, lag: .06, rest: [0, .05], lvl: 3, speed: 1.1, a: .1, b: .4, dodge: 85, air: 2, hops: 2, camp: true, ways: { side: 10, stop: .4, duck: 4, hop: 3, slide: .8, leap: 3.6, jig: 5, push: .8, back: .8, loop: .8, fake: 2.4, cut: 2.6 } },
];
// 天榜猎杀越输越准：开局六成，这一轮里你每打倒它一次加 5%，加到 95% 为止。重新开一局从头算
const aimOf = (K, lost = 0) => (K.grow ? Math.min(.95, K.acc + lost * K.grow) : K.acc);
const errOf = a => 9 / (1 - Math.sqrt(1 - a));          // 命中率该有这么高，瞄准一开始大约要偏多少
const GROUP0 = { shape: 'man', body: 'mid', n: 1, size: 1, near: 10, far: 10, arc: 0, h: 0, hv: 0, pts: [], ai: 'strafe', speed: 1, span: 3, a: .45, b: 1.15, crouch: 0, jump: 0, slide: 0, hp: 100, shield: 2, endless: false, wait: .3, life: 0, fire: 0, rank: 3, roam: false };
const SPEC0 = { v: 1, name: '未命名练习', by: '', desc: '', time: 60, goal: 0, score: 'kill', miss: 0, only: false, one: false, weapon: '', optic: -1, lvl: -1, inf: false, walk: true, shield: -1, start: [0, 0, 0], boxes: [], groups: [] };
const LIMIT = { groups: 8, per: 12, total: 24, pts: 24, boxes: 40, x: 36, back: 15, front: 105 };

// 检查并修正外来数据（分享码、在线作品都可能是任何内容）：只取认识的字段，数值夹在允许范围内
function cleanSpec(raw) {
  const o = raw && typeof raw === 'object' ? raw : {}, r2 = v => Math.round(v * 100) / 100 + 0;          // + 0 把 -0 变成 0
  const num = (v, a, b, d) => { v = typeof v === 'number' || typeof v === 'string' ? +v : NaN; return Number.isFinite(v) ? r2(clamp(v, a, b)) : d; };
  const int = (v, a, b, d) => Math.round(num(v, a, b, d)) + 0, str = (v, n, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '') || d;
  const one = (v, list, d) => (list.some(x => x.id === v) ? v : d), arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const s = { ...SPEC0, name: str(o.name, 24, SPEC0.name), by: str(o.by, 16, ''), desc: str(o.desc, 120, ''), time: int(o.time, 0, 600, 60), goal: int(o.goal, 0, 500, 0), score: one(o.score, SCORES, 'kill'), miss: int(o.miss, 0, 100, 0), only: !!o.only, one: !!o.one, weapon: typeof o.weapon === 'string' && Object.hasOwn(WBYID, o.weapon) ? o.weapon : '', optic: int(o.optic, -1, OPTICS.length - 1, -1), lvl: int(o.lvl, -1, 3, -1), inf: !!o.inf, walk: o.walk !== false, shield: int(o.shield, -1, 4, -1) };
  const st = arr(o.start, 3); s.start = [num(st[0], -LIMIT.x, LIMIT.x, 0), num(st[1], -LIMIT.back, LIMIT.front, 0), num(st[2], -180, 180, 0)];
  s.boxes = arr(o.boxes, LIMIT.boxes).filter(Array.isArray).map(b => [num(b[0], -LIMIT.x, LIMIT.x, 0), num(b[1], -LIMIT.back, LIMIT.front, 5), num(b[2], .3, 40, 2), num(b[3], .3, 40, 1), num(b[4], .2, 8, 1.2)]);
  let total = 0; s.groups = [];
  for (const g of arr(o.groups, LIMIT.groups)) {
    if (!g || typeof g !== 'object') continue;
    const q = { ...GROUP0, shape: one(g.shape, SHAPES, 'man'), body: one(g.body, KINDS, 'mid'), n: int(g.n, 1, LIMIT.per, 1), size: num(g.size, .4, 3, 1), near: num(g.near, 2, 100, 10), far: num(g.far, 2, 100, 10), arc: int(g.arc, 0, 180, 0), h: num(g.h, 0, 8, 0), hv: num(g.hv, 0, 4, 0), ai: one(g.ai, AIS, 'still'), speed: num(g.speed, .1, 3, 1), span: num(g.span, .5, 20, 3), a: num(g.a, .1, 10, .45), b: num(g.b, .1, 10, 1.15), crouch: int(g.crouch, 0, 100, 0), jump: int(g.jump, 0, 100, 0), slide: int(g.slide, 0, 100, 0), hp: int(g.hp, 1, 1000, 100), shield: int(g.shield, 0, 4, 0), endless: !!g.endless, wait: num(g.wait, -1, 10, .3), life: num(g.life, 0, 30, 0), fire: int(g.fire, 0, 3, 0), rank: int(g.rank, 0, RANKS.length - 1, 3), roam: !!g.roam };
    if (q.far < q.near) [q.near, q.far] = [q.far, q.near]; if (q.b < q.a) [q.a, q.b] = [q.b, q.a]; if (q.wait < 0) q.wait = -1;
    q.pts = arr(g.pts, LIMIT.pts).filter(Array.isArray).map(p => [num(p[0], -LIMIT.x, LIMIT.x, 0), num(p[1], -LIMIT.back, LIMIT.front, 10)]);
    q.n = Math.min(q.n, LIMIT.total - total); if (q.n <= 0) break; total += q.n; s.groups.push(q);
  }
  if (!s.groups.length) s.groups.push({ ...GROUP0 });
  if (s.score === 'time' && !s.goal) s.goal = s.groups.reduce((a, g) => a + g.n, 0);
  return s;
}
// 分享码：去掉默认值 → JSON → 压缩 → base64url，末尾带校验，能认出复制不完整的码
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 3) { const a = u[i], b = u[i + 1] ?? 0, c = u[i + 2] ?? 0, n = u.length - i; s += B64[a >> 2] + B64[(a & 3) << 4 | b >> 4] + (n > 1 ? B64[(b & 15) << 2 | c >> 6] : '') + (n > 2 ? B64[c & 63] : ''); } return s; };
const fromB64 = s => { const o = []; let v = 0, n = 0; for (const ch of s) { const k = B64.indexOf(ch); if (k < 0) throw new Error('bad'); v = v << 6 | k; n += 6; if (n >= 8) { n -= 8; o.push(v >> n & 255); v &= (1 << n) - 1; } } return new Uint8Array(o); };
const sum4 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h >>>= 0; return B64[h & 63] + B64[h >> 6 & 63] + B64[h >> 12 & 63] + B64[h >> 18 & 63]; };
const pipe = async (u8, stream, max) => { const w = stream.writable.getWriter(); w.write(u8).catch(() => {}); w.close().catch(() => {}); const r = stream.readable.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); throw new Error('big'); } parts.push(value); } const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
const slim = (o, d) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k in d && k !== 'groups' && JSON.stringify(v) !== JSON.stringify(d[k])));
// 开头三个字说明装的是什么：APX 是练枪项目，APS 是设置。后面的数字：1 压缩过，0 没有
async function packText(tag, text) {
  const u = new TextEncoder().encode(text); let z = 0, body = u;
  try { body = await pipe(u, new CompressionStream('deflate-raw'), 1e6); z = 1; } catch { body = u; }
  const b = toB64(body); return `${tag}${z}.${b}.${sum4(b)}`;
}
// wrong 是开头不对时说的话，other 是贴成了另一种码时说的话
async function unpackText(tag, text, wrong, other) {
  const t = String(text).replace(/\s+/g, ''), m = new RegExp(tag + '([01])\\.([\\w-]+)\\.([\\w-]{4})').exec(t);
  if (!m) throw new Error(/AP[XS][01]\./.test(t.replaceAll(tag, '')) ? other : wrong);
  if (sum4(m[2]) !== m[3]) throw new Error($t('分享码不完整，可能漏了几个字。请重新整段复制。'));
  try { let u = fromB64(m[2]); if (m[1] === '1') u = await pipe(u, new DecompressionStream('deflate-raw'), 2e5); return JSON.parse(new TextDecoder().decode(u)); } catch { return null; }
}
const packSpec = spec => { const s = cleanSpec(spec); return packText('APX', JSON.stringify({ ...slim(s, SPEC0), groups: s.groups.map(g => slim(g, GROUP0)) })); };
async function unpackCode(text) {
  const o = await unpackText('APX', text, $t('这不是分享码。分享码以 APX1. 开头，要整段复制。'), $t('这是设置的分享码。到“设置”里点“粘贴分享码”。'));
  try {
    if (!Array.isArray(o.groups)) throw 0;
    return cleanSpec({ ...SPEC0, ...o, groups: o.groups.map(g => ({ ...GROUP0, ...g })) });
  } catch { throw new Error($t('分享码读不出来，内容可能被改动过。')); }
}

// 靶子难度：变向间隔、下蹲、起跳、滑铲
const DIFF = [
  { n: '简单', speed: .7, a: .9, b: 1.8, crouch: 0, jump: 0, slide: 0 },
  { n: '普通', speed: 1, a: .45, b: 1.15, crouch: 10, jump: 4, slide: 0 },
  { n: '困难', speed: 1, a: .25, b: .8, crouch: 25, jump: 8, slide: 3 },
  { n: '真人', speed: 1, a: .14, b: .95, crouch: 30, jump: 10, slide: 6 },
];
const LANES = [5, 10, 20, 30, 50, 75, 100];
const ai = d => { const { speed, a, b, crouch, jump, slide } = DIFF[d]; return { speed, a, b, crouch, jump, slide }; };
const PACE = 9;                                                        // “横移压枪”的假人最快每秒走几米。走路是 4.4，冲刺是 7.6
const FLY = ['大招', '喷气背包', '两种都有'];
// “MB 身法”的箱子高度（米）。箱子隔 16 米：弹出去飞 10 到 12 米，落地滑一小段，站稳了正好跳下一个
const HIGH = [{ n: '矮', h: [1.1] }, { n: '中等', h: [1.7] }, { n: '高', h: [2.6] }, { n: '混着来', h: [1.1, 1.7, 1.1, 2.6, 1.7] }];
// 1v1 隔多远。固定：滑块上那个距离；随机：每个新对手都不一样；自己走位：它在给它的范围里自己决定什么时候靠近、什么时候拉开。范围是从几米到几米
const GAPS = [{ n: '固定' }, { n: '随机', d: '每个新对手出现的距离都不一样。' }, { n: '自己走位', d: '它自己决定什么时候靠近、什么时候拉开。你换弹、残血它就压上来，它自己血少就拉开。' }], SPANS = [{ n: '近', at: [5, 12] }, { n: '中', at: [12, 24] }, { n: '远', at: [24, 40] }, { n: '都有', at: [5, 40] }];
const gapOf = T => { const top = RANKS[T.rank]?.camp, [a, z] = T.gap ? SPANS[T.span].at : [T.d, T.d], lo = Math.max(top ? (T.gap ? 7 : 10) : 0, a); return [lo, Math.max(lo, z)]; };          // 天榜猎杀要靠箱子，不能一开始就贴在一起
// 自由靶场的枪架，每面两排。x 是架子离正中多远，z0 是第一把枪在前面多远，gap 是两把枪隔多远，都是米；rows 是两排枪各挂多高
const RACK = { x: 5.55, z0: .95, gap: 1.06, n: 6, rows: [1.56, .98], reach: 3.1, L: [['r301', 'flatline', 'hemlok', 'nemesis', 'havoc', 'spitfire'], ['r99', 'car', 'volt', 'alternator', 'prowler', 're45']], R: [['g7', 'r3030', 'longbow', 'sentinel', 'kraber', 'charge'], ['pk', 'mastiff', 'eva', 'mozam', 'wingman']] };
// 架子本身是两面两米高的薄墙，放进项目的箱子里：挡人，也挡子弹。[左右, 前后, 宽, 厚, 高]
const rackBoxes = () => [-1, 1].map(s => [s * RACK.x, RACK.z0 + (RACK.n - 1) / 2 * RACK.gap, .3, RACK.n * RACK.gap + .15, 2]);
// 自带项目。make(T) 把训练设置变成一份项目数据；dist = [最近, 最远, 默认]
const BUILTIN = [
  { id: 'range', n: '自由靶场', rack: true, d: '5 到 100 米都有靶子，不计时。两边墙上挂着全部的枪，走过去就能换。试枪、调灵敏度就用这里。', opts: ['body', 'move'], make: T => ({ time: 0, score: 'dmg', groups: [...LANES.map((m, i) => ({ ...GROUP0, ai: 'still', shield: i % 4 + 1, wait: 1.5, pts: [[(i % 2 ? 1 : -1) * (1 + m * .11), m]] })), ...(T.rangeMove ? [{ ...GROUP0, n: 4, ai: 'patrol', span: 7, wait: 1.5, pts: [[-6, 14], [7, 24], [-9, 40], [10, 62]] }] : [])], boxes: [...rackBoxes(), [-9, 8, 2, 2, 1.1], [9, 8, 2, 2, 1.1], [-13, 20, 4, 1.4, 1.7], [13, 20, 4, 1.4, 1.7]] }) },
  { id: 'track', n: '近战跟枪', d: '贴身左右横移、来回变向的靶子，一直咬住它。打空血立刻补满，跟枪不中断。', dist: [4, 15, 8], opts: ['diff', 'acts', 'body', 'shield', 'dur'], make: T => ({ time: T.dur, score: 'dmg', groups: [{ ...GROUP0, ...ai(T.diff), ...(T.acts ? {} : { crouch: 0, jump: 0, slide: 0 }), near: T.d, far: T.d, endless: true, shield: T.shield }] }) },
  { id: 'duel', n: '1v1 对枪', d: '对手按 Apex 的段位分九档，从菜鸟到天榜猎杀：枪越来越准，走位越来越多变，最高一档还会找掩体、卡身位。看谁先打空谁。', dist: [5, 40, 14], opts: ['rank', 'body', 'shield', 'dur', 'fire', 'box', 'gap', 'place'], make: T => { const top = RANKS[T.rank]?.camp, [lo, d] = gapOf(T); return { time: T.dur, score: 'kill', groups: [{ ...GROUP0, ai: 'duel', rank: T.rank ?? 3, speed: 1, near: lo, far: d, roam: T.gap === 2, arc: 25, shield: T.shield, wait: 1.1, fire: T.fireback ? 1 : 0 }], boxes: top ? campBoxes(d) : T.box ? [[-3, d * .4, 2.6, 1.2, 1.1], [3.6, d * .5, 2.6, 1.2, 1.7], [-8, d * .75, 3, 1.2, 1.7], [9, d * .8, 3, 1.2, 1.1], [0, d + 6, 4, 1.4, 1.1], [-7, -3, 3, 1.2, 1.1], [7, -4, 3, 1.2, 1.7]] : [] }; } },
  { id: 'swap', n: '多目标转火', d: '五个靶子散在前方，打倒一个马上转下一个。', dist: [5, 25, 10], opts: ['diff', 'body', 'shield', 'dur'], make: T => ({ time: T.dur, score: 'kill', groups: [{ ...GROUP0, ...ai(T.diff), speed: DIFF[T.diff].speed * .55, n: 5, arc: 50, near: T.d * .75, far: T.d * 1.25, shield: T.shield }] }) },
  { id: 'recoil', n: '压枪训练', d: '固定靶，屏幕上给出压枪方向。每打完一梭子显示命中率和弹着点。', dist: [10, 100, 30], opts: ['body', 'guide'], make: T => ({ time: 0, score: 'acc', groups: [{ ...GROUP0, ai: 'still', near: T.d, far: T.d, endless: true, shield: T.shield }], boxes: [[0, T.d + 1.3, 20, .5, 8]] }) },
  { id: 'sway', n: '横移压枪', d: '开枪时跟着弹道左右走，左右后坐力会被抵消一大半。跟着箭头和提示音换方向，视角反着转，跟住靶子。', dist: [10, 100, 25], opts: ['body', 'pace', 'cue'], mag: true, guns: w => !!RHYTHM[w.id], make: T => ({ time: 0, score: 'beat', groups: [{ ...GROUP0, ...(T.pace > 0 ? { ai: T.dart ? 'strafe' : 'patrol', speed: T.pace * M / MOVE.walk, span: 3 + T.pace * .7 } : { ai: 'still' }), near: T.d, far: T.d, endless: true, shield: T.shield }], boxes: [[0, T.d + 1.3, 30, .5, 8]] }) },
  { id: 'mb', n: 'MB 身法', d: '按住前冲向箱子，跳起来就会翻上去。两边的括号碰到圆圈时，再按一次跳跃键，整个人就弹出去。旁边有靶子，可以边飞边打。', opts: ['high', 'mbk', 'dur'], make: T => ({ time: T.dur, score: 'mb', groups: [{ ...GROUP0, n: 4, ai: 'patrol', span: 5, endless: true, shield: 3, pts: [[-9, 15], [9, 31], [-9, 47], [9, 63]] }], boxes: [0, 1, 2, 3, 4].map(i => { const L = (HIGH[T.high] || HIGH[3]).h; return [0, 7 + i * 16, 8, 1.6, L[i % L.length]]; }) }) },
  { id: 'wall', n: '蹬墙跳', d: '冲向墙，在橙线滑铲、绿线起跳，松开前推，碰到墙的那一下再按跳跃键，整个人就往后上方弹出去。平视时准星落在墙上的绿带里，高度就正好。前后各有一面墙，可以来回蹬。', opts: ['mbui', 'dur'], make: T => ({ time: T.dur, score: 'wb', groups: [{ ...GROUP0, n: 4, ai: 'patrol', span: 5, endless: true, shield: 3, pts: [[-11, 15], [11, 15], [-10, -13], [10, -13]] }], boxes: [[0, 12, 9, 1, 6], [0, -12, 9, 1, 6]] }) },
  { id: 'smooth', n: '平滑跟踪', d: '匀速飘动的球，不会急停急转。练手稳，看准星停在目标上的时间。', dist: [5, 40, 12], opts: ['diff', 'dur'], make: T => ({ time: T.dur, score: 'track', groups: [{ ...GROUP0, shape: 'ball', size: 1.2, ai: 'smooth', arc: 26, speed: [.7, 1, 1.35, 1.7][T.diff], near: T.d, far: T.d, h: 1.7, hv: .9, endless: true }] }) },
  { id: 'air', n: '空中目标', d: '靶子从一侧弹起、划过空中。练上下左右一起跟。', dist: [8, 40, 18], opts: ['diff', 'body', 'shield', 'dur'], make: T => ({ time: T.dur, score: 'dmg', groups: [{ ...GROUP0, n: 2, ai: 'air', arc: 30, speed: [.75, 1, 1.15, 1.3][T.diff], near: T.d * .8, far: T.d * 1.2, shield: T.shield }] }) },
  { id: 'valk', n: '瓦基起飞空摘', d: '瓦尔基里开大招往天上冲，趁她没飞走打下来。她越飞越快，子弹要往上多给一点提前量。', dist: [10, 80, 35], opts: ['diff', 'body', 'shield', 'dur', 'fly'], make: T => { const k = T.diff, g = { ...GROUP0, arc: 30, near: T.d * .85, far: T.d * 1.15, shield: T.shield, wait: .8, n: T.fly === 2 ? 1 : [1, 1, 2, 2][k] }; return { time: T.dur, score: 'kill', groups: [T.fly !== 1 && { ...g, ai: 'valk', speed: [.8, 1, 1, 1.5][k], a: [1, .6, .4, .3][k], b: [1.4, 1, .9, .7][k] }, T.fly !== 0 && { ...g, ai: 'jets', speed: [.7, 1, 1, 1.1][k], a: [.9, .6, .35, .2][k], b: [1.6, 1.2, .9, .7][k] }].filter(Boolean) }; } },
  { id: 'tower', n: '跳伞塔空摘', d: '敌人跑去坐跳伞塔，挂在绳子上一路往上升。到顶之前把人打下来。', dist: [15, 90, 40], opts: ['diff', 'body', 'shield', 'dur'], make: T => { const k = T.diff, x = Math.min(30, T.d * .5); return { time: T.dur, score: 'kill', groups: [{ ...GROUP0, ai: 'tower', n: [1, 1, 1, 2][k], speed: [.8, 1, 1, 1.4][k], jump: [0, 0, 45, 60][k], a: .8, b: 2, shield: T.shield, wait: .8, pts: [[0, T.d], [-x, T.d * 1.05], [x, T.d * 1.05]] }] }; } },
  { id: 'flick', n: '甩枪定位', d: '球随机出现，准星甩过去，一枪打掉。', dist: [8, 40, 15], opts: ['diff', 'dur'], make: T => ({ time: T.dur, score: 'kill', one: true, groups: [{ ...GROUP0, shape: 'ball', size: [1.5, 1.1, .8, .6][T.diff], ai: 'still', arc: 34, near: T.d * .75, far: T.d * 1.25, h: 1.9, hv: 1.1, wait: 0, shield: 0 }] }) },
  { id: 'peek', n: '架枪闪身', d: '靶子在掩体后面左右闪出来，停一下又缩回去。', dist: [8, 60, 20], opts: ['diff', 'body', 'shield', 'dur'], make: T => ({ time: T.dur, score: 'kill', groups: [{ ...GROUP0, n: 2, ai: 'peek', span: 2.2, speed: [.8, 1, 1.2, 1.4][T.diff], a: [.9, .6, .4, .25][T.diff], b: [1.8, 1.3, 1, .8][T.diff], shield: T.shield, wait: .8, pts: [[-6, T.d], [0, T.d * 1.1], [6, T.d]] }], boxes: [[-6, T.d - 1.2, 1.8, .6, 2.4], [0, T.d * 1.1 - 1.2, 1.8, .6, 2.4], [6, T.d - 1.2, 1.8, .6, 2.4]] }) },
];
const BID = Object.fromEntries(BUILTIN.map(b => [b.id, b]));

// 工坊示例：可以直接玩，也可以复制一份改成自己的
const SAMPLES = [
  { name: '六连铁板', desc: '六个小靶一字排开，打完一轮再来一轮。18 个全部打掉用了多久，就是成绩。', time: 0, goal: 18, score: 'time', one: true, weapon: 'wingman', optic: 1, groups: [{ shape: 'head', n: 6, size: 1.7, h: 1.5, ai: 'still', wait: .8, shield: 0, pts: [[-6, 15], [-3.6, 15], [-1.2, 15], [1.2, 15], [3.6, 15], [6, 15]] }], boxes: [[0, 15.6, 15, .3, 1.1]] },
  { name: '门口架枪', desc: '两扇门、一条走廊。对手从门框后闪出来，练预瞄和第一枪。', time: 60, score: 'kill', groups: [{ n: 2, ai: 'peek', span: 1.9, a: .35, b: .9, speed: 1.15, shield: 2, wait: .7, pts: [[-3.4, 17], [3.4, 17], [0, 24]] }], boxes: [[-3.4, 15.8, 1.6, .5, 2.8], [3.4, 15.8, 1.6, .5, 2.8], [-8.5, 15.8, 4, .5, 2.8], [8.5, 15.8, 4, .5, 2.8], [0, 22.8, 1.8, .5, 2.8], [-10.5, 9, .5, 14, 2.8], [10.5, 9, .5, 14, 2.8]] },
  { name: '冲脸霰弹', desc: '敌人从正面一路冲过来，在贴脸之前打倒，被贴到一次扣 1 分。', time: 60, score: 'kill', weapon: 'pk', optic: 1, groups: [{ n: 3, ai: 'rush', near: 18, far: 26, arc: 40, speed: .9, a: .3, b: .7, shield: 1, wait: .6 }] },
  { name: '只打头', desc: '普通横移靶，但只有爆头算伤害。练准星高度。', time: 60, score: 'head', only: true, groups: [{ ...ai(1), jump: 0, near: 12, far: 16, arc: 20, shield: 2, endless: true }] },
  { name: '绕圈跟枪', desc: '两个靶子围着你转，不停要转身。练大角度跟枪和额外转速。', time: 45, score: 'dmg', groups: [{ n: 2, ai: 'orbit', near: 7, far: 9, arc: 180, a: 1.2, b: 3, shield: 3, endless: true }] },
  { name: '三打一', desc: '三个人散开同时压你，会还击。先挑谁、什么时候换弹都要想。', time: 90, score: 'kill', weapon: 'r99', optic: 1, shield: 3, groups: [{ ...ai(1), n: 3, near: 7, far: 14, arc: 55, shield: 2, wait: 1.5, fire: 1 }], boxes: [[-3, 3.5, 2, .8, 1.2], [3, 3.5, 2, .8, 1.2]] },
  { name: '60 米压枪', desc: '3 倍镜、平行步枪，远处来回走的靶子。练远距离控枪。', time: 60, score: 'dmg', weapon: 'flatline', optic: 3, groups: [{ n: 2, ai: 'patrol', span: 8, speed: .8, shield: 3, endless: true, pts: [[-7, 58], [7, 64]] }] },
  { name: '弹跳球', desc: '球一直弹，练上下方向的速度。上下转速太慢的灵敏度在这里最吃亏。', time: 45, score: 'track', groups: [{ shape: 'ball', n: 1, size: 1.4, ai: 'bounce', near: 9, far: 9, arc: 30, speed: 1, h: 0, endless: true, shield: 0 }] },
].map((s, i) => ({ id: 'demo' + i, ...cleanSpec({ ...SPEC0, by: '自带示例', ...s, groups: s.groups.map(g => ({ ...GROUP0, ...g })) }) }));
// 显示用的名字、说明、作者：自带的跟着语言走，玩家写的原样显示
const ours = s => SAMPLES.includes(s), nameOf = s => (ours(s) || s.name === SPEC0.name ? $t(s.name) : s.name), aboutOf = s => (ours(s) ? $t(s.desc) : s.desc), makerOf = s => (ours(s) ? $t(s.by) : s.by);
// 分享示例或复制一份时，带上当前语言的文字
const inWords = s => ({ ...s, name: nameOf(s), desc: aboutOf(s), by: makerOf(s) });
