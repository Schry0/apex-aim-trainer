// ───────────────────────── 对战地图：格式、检查，和对战的那一局 ─────────────────────────
// 自带的地图在仓库的 maps 文件夹里，一个文件一张，拼网页的时候放进来。别人做的也能导入，开房间的人把地图发给大家
// deco 是只给人看的东西（屋顶、横梁、吊着的箱子）：离地至少 2.8 米，不挡人也不挡子弹。marks 是写在地上的字母和数字，比如 A 点、B 点
// 坐标单位是米：地图正中是 (0, 0)，x 往右，z 往前。A 队在后面（z 是负的），B 队在对面
const AR = { w: [20, 120], l: [20, 120], boxes: 400, deco: 160, up: [2.8, 24], marks: 12, h: [.2, 16], at: 48, fence: 5.2, edge: 1.2, text: 120000 };          // 宽、长、最多几个箱子、多高；地图正中在场地前方 48 米；围墙多高；出生点离围墙至少多远
const HUES = { crate: '#c9863f', metal: '#8b98a6', dark: '#4d5662', light: '#dfe3e6', wall: '', red: '#c4473d', blue: '#3f78c4', green: '#5d9a5a', yellow: '#d9b343', tree: '#5b4332' };
const RAMPS = ['+x', '-x', '+z', '-z'];
const flipRamp = (r, m) => (!r ? '' : m === 'turn' ? ({ '+x': '-x', '-x': '+x', '+z': '-z', '-z': '+z' }[r]) : ({ '+z': '-z', '-z': '+z' }[r] || r));
const boxed = (b, x, z, r) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
// 写一半，另一半自动放：turn 是转 180 度，flip 是前后翻过来。正中间自己和自己重合的不重复放
const twin = (m, x, z) => (m.mirror === 'turn' ? [-x, -z] : [x, -z]);
function fullArena(m) {
  if (m.mirror === 'none') return m.boxes; const L = [...m.boxes]; for (const b of m.boxes) { const [x, z] = twin(m, b.x, b.z); if (Math.hypot(x - b.x, z - b.z) > .05) L.push({ ...b, x, z, r: flipRamp(b.r, m.mirror), c: b.c === 'red' ? 'blue' : b.c === 'blue' ? 'red' : b.c }); } return L;
}
// 只给人看的那些，另一半也自动放
const fullDeco = m => (m.deco || []).flatMap(b => { if (m.mirror === 'none') return [b]; const [x, z] = twin(m, b.x, b.z); return Math.hypot(x - b.x, z - b.z) > .05 ? [b, { ...b, x, z }] : [b]; });
// 第 k 队的第 i 个出生点：[x, z, 朝向, 可选高度 y]。1v1 用离得近的那一对
function spawnOf(m, k, i, duel) {
  const p = duel && m.duel || m.spawns[i % m.spawns.length];
  const q = k ? (m.mirror === 'none' ? (duel && m.duel2) || m.spawns2[i % m.spawns2.length] : [...twin(m, p[0], p[1]), ...(p[2] != null ? [p[2]] : [])]) : p;
  return [q[0], q[1], k ? 180 : 0, q[2] ?? null];
}
const arenaBox = b => [b.x, b.z + AR.at, b.w, b.d, b.h, b.y0 || 0, b.r || '', b.h0 ?? (b.y0 || 0)];
// 检查一张地图。返回 { map, bad, note }：bad 是要改的，note 是提醒。数字超出范围的夹回来，能用的部分照样用
function vetArena(raw) {
  const bad = [], note = [], num = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100 + 0; let o = raw; const fail = t => ({ map: null, bad: [t], note });
  if (typeof raw === 'string') { if (raw.length > AR.text) return fail($t('文件太大了')); const t = raw.replace(/^\uFEFF/, '').replace(/^[\s\S]*?```(?:json)?\s*\n([\s\S]*?)```[\s\S]*$/, '$1').trim(); try { o = JSON.parse(t); } catch (e) { return fail($t`不是正确的 JSON：${e.message}`); } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return fail($t('最外面要是一个对象，用大括号包起来')); if (o.format !== 'apex-map-1') note.push($t('format 要写成 "apex-map-1"'));
  if (!Array.isArray(o.size) || !num(o.size[0]) || !num(o.size[1])) return fail($t('size 要写成 [宽, 长]，单位是米')); const size = [clamp(o.size[0], ...AR.w), clamp(o.size[1], ...AR.l)]; if (size[0] !== o.size[0] || size[1] !== o.size[1]) bad.push($t`size 太大或者太小：宽 ${AR.w.join(' ~ ')}，长 ${AR.l.join(' ~ ')}`);
  const X = size[0] / 2, Z = size[1] / 2, text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : ''), mirror = ['turn', 'flip', 'none'].includes(o.mirror) ? o.mirror : 'turn'; if (o.mirror !== mirror) note.push($t('mirror 只能是 turn、flip 或者 none，这里当成 turn'));
  const list = Array.isArray(o.boxes) ? o.boxes : [], boxes = []; if (list.length > AR.boxes) bad.push($t`箱子太多：${list.length} 个，最多 ${AR.boxes} 个`);
  list.slice(0, AR.boxes).forEach((b, i) => {
    const q = Array.isArray(b) ? { at: [b[0], b[1]], size: [b[2], b[3]], h: b[4], color: b[5], y0: b[6], ramp: b[7], h0: b[8] } : b, say = t => bad.push($t`第 ${i + 1} 个箱子：${t}`);
    const hasY = q && typeof q === 'object' && Array.isArray(q.y) && q.y.length > 1 && num(q.y[0]) && num(q.y[1]);
    const rawY0 = hasY ? q.y[0] : num(q?.y0) ? q.y0 : 0, rawH = hasY ? q.y[1] : q?.h;
    if (!q || typeof q !== 'object' || !Array.isArray(q.at) || !Array.isArray(q.size) || ![...q.at.slice(0, 2), ...q.size.slice(0, 2), rawH].every(num) || q.at.length < 2 || q.size.length < 2) return say($t('要有 at [x, z]、size [宽, 深]、h 高，都是数字'));
    const w = clamp(q.size[0], .2, size[0]), d = clamp(q.size[1], .2, size[1]), y0 = clamp(rawY0, 0, AR.h[1] - .15), h = clamp(rawH, Math.max(AR.h[0], y0 + .15), AR.h[1]), x = clamp(q.at[0], -X, X), z = clamp(q.at[1], -Z, Z);
    if (x !== q.at[0] || z !== q.at[1]) say($t`放到围墙外面了。x 在 ±${X} 以内，z 在 ±${Z} 以内`);
    if (rawH < AR.h[0] || rawH > AR.h[1] || rawY0 < 0 || rawY0 >= rawH) say($t`高度要在 ${AR.h.join(' ~ ')} 米之间`);
    const r = typeof q.ramp === 'string' && RAMPS.includes(q.ramp) ? q.ramp : '', h0 = r ? clamp(num(q.h0) ? q.h0 : y0, y0, h - .05) : y0;
    const c = typeof q.color === 'string' && (Object.hasOwn(HUES, q.color) || /^#[0-9a-f]{6}$/i.test(q.color)) ? q.color : ''; if (q.color && !c) note.push($t`第 ${i + 1} 个箱子的颜色 ${JSON.stringify(q.color)} 不认识，用场景的颜色`);
    const item = { x: r2(x), z: r2(z), w: r2(w), d: r2(d), h: r2(h), c: c || 'wall' };
    if (y0 > 0) item.y0 = r2(y0);
    if (r) { item.r = r; item.h0 = r2(h0); }
    boxes.push(item);
  });
  const pts = v => (Array.isArray(v) ? v : []).filter(p => Array.isArray(p) && num(p[0]) && num(p[1])).slice(0, 8).map(p => (num(p[2]) ? [r2(p[0]), r2(p[1]), r2(clamp(p[2], 0, AR.h[1]))] : [r2(p[0]), r2(p[1])]));
  const fence = num(o.fence) ? r2(clamp(o.fence, AR.fence, AR.h[1])) : undefined;
  const map = { name: text(o.name, 16) || $t('没起名的地图'), about: text(o.about, 80), size: size.map(r2), mirror, boxes, deco: [], marks: [], spawns: pts(o.spawns), duel: pts([o.duel])[0] || null, ...(fence ? { fence } : {}) };
  if (map.spawns.length < 5) bad.push($t`spawns 至少要五个点，现在能用的有 ${map.spawns.length} 个`); if (!map.spawns.length) map.spawns = [[0, -Z + 2]];
  if (mirror === 'none') { map.spawns2 = pts(o.spawns2); map.duel2 = pts([o.duel2])[0] || null; if (map.spawns2.length < 5) bad.push($t('mirror 是 none 的时候，B 队的出生点 spawns2 也要写五个')); if (!map.spawns2.length) map.spawns2 = [[0, Z - 2]]; if (!map.duel2) map.duel = null; }
  (Array.isArray(o.deco) ? o.deco : []).slice(0, AR.deco).forEach((q, i) => {
    if (!q || typeof q !== 'object' || ![q.at, q.size, q.y].every(v => Array.isArray(v) && v.length > 1 && v.slice(0, 2).every(num))) return note.push($t`第 ${i + 1} 个装饰写得不对，没有放进来`); const y0 = clamp(q.y[0], AR.up[0], AR.up[1]), c = typeof q.color === 'string' && (Object.hasOwn(HUES, q.color) && HUES[q.color] || /^#[0-9a-f]{6}$/i.test(q.color)) ? q.color : 'metal'; map.deco.push({ x: r2(clamp(q.at[0], -X, X)), z: r2(clamp(q.at[1], -Z, Z)), w: r2(clamp(q.size[0], .1, size[0])), d: r2(clamp(q.size[1], .1, size[1])), y: [r2(y0), r2(clamp(q.y[1], y0 + .05, AR.up[1] + 4))], c });
  });
  for (const q of (Array.isArray(o.marks) ? o.marks : []).slice(0, AR.marks)) if (Array.isArray(q) && /^[AB0-9]{1,2}$/.test(q[0]) && num(q[1]) && num(q[2])) map.marks.push(num(q[4]) ? [q[0], r2(clamp(q[1], -X, X)), r2(clamp(q[2], -Z, Z)), num(q[3]) ? clamp(q[3], 1, 8) : 3.5, r2(clamp(q[4], 0, AR.h[1]))] : [q[0], r2(clamp(q[1], -X, X)), r2(clamp(q[2], -Z, Z)), num(q[3]) ? clamp(q[3], 1, 8) : 3.5]);
  // 出生点：不能在箱子里、不能贴着墙，两队不能一出来就看见对方，走得到对面
  const all = fullArena(map), A = map.spawns.map((_, i) => spawnOf(map, 0, i)), B = (map.spawns2 || map.spawns).map((_, i) => spawnOf(map, 1, i)), D = map.duel ? [spawnOf(map, 0, 0, true), spawnOf(map, 1, 0, true)] : [];
  const mb = all.map(b => { const q = [b.x - b.w / 2, b.y0 || 0, b.z - b.d / 2, b.x + b.w / 2, b.h, b.z + b.d / 2]; if (b.r) q[7] = { d: b.r, h0: b.h0 ?? (b.y0 || 0) }; return q; });
  const floorM = (x, z, lim = 1e6) => { let f = 0; for (const q of mb) { if (x < q[0] - .15 || x > q[3] + .15 || z < q[2] - .15 || z > q[5] + .15) continue; const t = boxTop(q, x, z); if (t <= lim + .55 && t > f) f = t; } return f; };
  for (const [n, L] of [[$t('A 队'), A], [$t('B 队'), B], [$t('1v1 的'), D]]) L.forEach(([x, z, , py], i) => {
    if (Math.abs(x) > X - AR.edge || Math.abs(z) > Z - AR.edge) bad.push($t`${n}第 ${i + 1} 个出生点离围墙太近，至少留 ${AR.edge} 米`);
    const sy = floorM(x, z, py ?? 0);
    const k = mb.findIndex(q => x > q[0] - .6 && x < q[3] + .6 && z > q[2] - .6 && z < q[5] + .6 && boxTop(q, clamp(x, q[0], q[3]), clamp(z, q[2], q[5])) > sy + .55 && q[1] < sy + 1.8);
    if (k >= 0) bad.push($t`${n}第 ${i + 1} 个出生点卡在箱子里（${all[k].x}, ${all[k].z}）`);
  });
  const sees = (p, q) => { const py = floorM(p[0], p[1], p[3] ?? 0) + 1.55, qy = floorM(q[0], q[1], q[3] ?? 0) + 1.55; return !mb.some(b => segBox(p[0], py, p[1], q[0] - p[0], qy - py, q[1] - p[1], b) <= 1); };
  let seen = 0; for (const p of A) for (const q of B) if (sees(p, q)) seen++; if (seen) note.push($t`两队的出生点之间有 ${seen} 条直线能互相看见，中间加一堵 2 米以上的墙`); if (D.length && sees(...D)) note.push($t('1v1 的两个出生点能互相看见'));
  // 2.5D 连通性检查：与 Nav 一致，支持立交桥上下穿行与斜坡
  const wb = all.map(b => boxOf(arenaBox(b))), yard = [-X * M + 18, -(AR.at + Z) * M + 18, X * M - 18, -(AR.at - Z) * M - 18];
  const toW = p => [p[0] * M, -(p[1] + AR.at) * M, floorM(p[0], p[1], p[3] ?? 0) * M];
  const wA = A.map(toW), wAll = [...A, ...B, ...D].map(toW), nav = new Nav(wb, yard, wAll), go = nav.reach(...wA[0]);
  if (wAll.some(p => { const k = nav.cell(...p); return k < 0 || !go[k]; })) bad.push($t('有的出生点走不到，被箱子围住了。路至少留 1 米宽'));
  return { map, bad, note };
}
// 存过的、别人发来的地图再检查一遍：先写回文件里的样子
const rawArena = m => ({ ...m, format: 'apex-map-1', boxes: m?.boxes?.map(b => (b.y0 || b.r ? [b.x, b.z, b.w, b.d, b.h, b.c, b.y0 || 0, b.r || '', b.h0 ?? (b.y0 || 0)] : [b.x, b.z, b.w, b.d, b.h, b.c])), deco: m?.deco?.map?.(b => ({ at: [b.x, b.z], size: [b.w, b.d], y: b.y, color: b.c })) });
const ARENAS = (/*MAPS*/[]).map(([id, raw]) => ({ id, ...vetArena(raw).map })).sort((a, b) => a.size[0] * a.size[1] - b.size[0] * b.size[1]);          // 小的排前面
// 从上往下看的小图。me 是自己在哪一队，自己那边蓝、对面红
function drawArena(cv, m, me = 0) {
  const k = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 260, H = cv.clientHeight || 200; cv.width = Math.round(W * k); cv.height = Math.round(H * k); const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); if (!m) return; const turn = m.size[1] > m.size[0] * 1.2 && W > H, s = turn ? Math.min((W - 16) / m.size[1], (H - 16) / m.size[0]) : Math.min((W - 16) / m.size[0], (H - 16) / m.size[1]), P = (a, b) => (turn ? [W / 2 + b * s, H / 2 + a * s] : [W / 2 + a * s, H / 2 - b * s]), R = (a, b, w, d, c) => { const [p, q] = P(a, b), [u, v] = turn ? [d, w] : [w, d]; x.fillStyle = c; x.fillRect(p - u * s / 2, q - v * s / 2, u * s, v * s); };
  R(0, 0, ...m.size, '#2a2d32'); x.strokeStyle = '#6a7079'; x.lineWidth = 1.5; { const [u, v] = turn ? [m.size[1], m.size[0]] : m.size; x.strokeRect(W / 2 - u * s / 2, H / 2 - v * s / 2, u * s, v * s); }
  for (const b of [...fullArena(m)].sort((a, b) => a.h - b.h)) {
    const g = Math.round(lerp(92, 218, clamp(b.h / 8, 0, 1)));
    R(b.x, b.z, b.w, b.d, b.r ? `rgb(${Math.round(g * .95)},${Math.round(g * .9)},${Math.round(g * .78)})` : b.y0 ? `rgba(${g},${Math.round(g * 1.03)},${Math.min(255, Math.round(g * 1.08))},.85)` : `rgb(${g},${g},${Math.round(g * 1.02)})`);
  }
  for (const t of [0, 1]) for (let i = 0; i < 5; i++) { const [a, b] = P(...spawnOf(m, t, i)); x.fillStyle = t === me ? '#4da3ff' : '#ff6a5c'; x.beginPath(); x.arc(a, b, 3.2, 0, TAU); x.fill(); }
}

// ── 位置包：每人每秒发 60 次，一份 24 个字节，前面带着这一包是什么；每一包里还捎上前面几份 ──
const PK = { me: 1, all: 2, size: 25, z: 1900 }, FL = { ground: 1, slide: 2, wall: 4, mantle: 8, ads: 16, reload: 32, sprint: 64, away: 128 }, i16 = v => clamp(Math.round(v), -32767, 32767);
function packState(g, t, shots, punches) {
  const v = new DataView(new ArrayBuffer(PK.size + 1)), p = g.pl, q = t % 1 / 1000;          // 时间戳只到毫秒，零头折到位置里
   v.setUint8(0, PK.me); v.setUint8(1, 0); v.setUint16(2, t & 65535); v.setInt16(4, i16((p.x - p.vx * q) * 8)); v.setInt16(6, i16(p.y * 8)); v.setInt16(8, i16((p.z - p.vz * q + PK.z) * 8)); v.setInt16(10, i16(p.vx * 8)); v.setInt16(12, i16(p.vy * 8)); v.setInt16(14, i16(p.vz * 8)); v.setUint16(16, Math.round((g.view.yaw / 360 % 1 + 1) * 65536) & 65535); v.setInt16(18, i16(g.view.pitch * 256)); v.setUint8(20, Math.round(p.crouch * 255));
  v.setUint8(21, (p.ground ? FL.ground : 0) | (p.sliding ? FL.slide : 0) | (p.wall ? FL.wall : 0) | (p.mt ? FL.mantle : 0) | (g.gun.z > .5 ? FL.ads : 0) | (g.gun.reloading ? FL.reload : 0) | (p.sprinting ? FL.sprint : 0) | (g.away ? FL.away : 0)); v.setUint8(22, Math.max(0, WEAPONS.findIndex(w => w.id === g.gun.w.id))); v.setUint8(23, shots & 255); v.setUint8(24, punches & 255); return v.buffer.slice(0, PK.size);
}
// 到没到发下一份的时候：平均每秒 60 次。屏幕是 90、144 赫兹的时候和 60 对不齐，就有时隔一帧、有时隔两帧，不会掉到四十几次
const beat = (o, now) => { if (now < o.sendAt - 3) return false; o.sendAt = Math.max(o.sendAt + 1000 / 60, now + 5); return true; };
const readState = (v, o) => ({ id: v.getUint8(o), t: v.getUint16(o + 1), x: v.getInt16(o + 3) / 8, y: v.getInt16(o + 5) / 8, z: v.getInt16(o + 7) / 8 - PK.z, vx: v.getInt16(o + 9) / 8, vy: v.getInt16(o + 11) / 8, vz: v.getInt16(o + 13) / 8, yaw: v.getUint16(o + 15) / 65536 * 360, pitch: v.getInt16(o + 17) / 256, c: v.getUint8(o + 19) / 255, f: v.getUint8(o + 20), w: v.getUint8(o + 21), n: v.getUint8(o + 22), m: v.getUint8(o + 23) });

// 好几份装成一包：[是什么, 几份, 每份 24 个字节…]，新的在前。拆的时候从旧的开始，这样补回来的也按次序
const packStates = (k, L) => { const z = PK.size - 1, b = new Uint8Array(2 + L.length * z); b[0] = k; b[1] = L.length; L.forEach((u, i) => b.set(u, 2 + i * z)); return b.buffer; };
function readStates(v) { const z = PK.size - 1, n = v.getUint8(1), out = []; if (v.byteLength !== 2 + n * z) return out; for (let i = n - 1; i >= 0; i--) out.push([new Uint8Array(v.buffer.slice(v.byteOffset + 2 + i * z, v.byteOffset + 2 + (i + 1) * z)), readState(v, 2 + i * z)]); return out; }
// 一个人最近几份位置。捎上几份看线路好坏：好的捎一份，丢包的捎上前 1、2、4、7 份，连着丢好几包也补得回大概的路线
class Trail { constructor() { this.Q = []; this.last = null; } add(u) { this.Q.unshift(u); if (this.Q.length > 8) this.Q.pop(); } pick(k) { return [0, 1, 2, 4, 7].slice(0, k + 1).map(i => this.Q[i]).filter(Boolean); } static extra(g, n) { const k = !g || g.worst > .03 || g.jit > 20 ? 4 : g.worst > .004 || g.jit > 8 ? 3 : 1; return n > 5 ? 1 : n > 3 ? Math.min(2, k) : k; } }

// 别人：收到的位置攒着，晚几十毫秒放出来，两份之间补成连续的
class Rival extends Target {
  constructor(p) { super({ ...GROUP0, body: p.body, shield: 0 }, p.id); this.pid = p.id; this.net = true; this.wipe(); }
  wipe() { this.q = []; this.off = null; this.T = 0; this.buf = 40; this.age9 = new Float32Array(128); this.an = 0; this.from = -1; this.dry = 0; this.last = null; this.pend = []; this.sn = 0; this.raw = null; this.ox = this.oy = this.oz = this.dvx = this.dvz = 0; }
  // now 是自己的时钟（毫秒）。对方的时钟和自己的差多少，看最近几秒里到得最快的那一份
  push(s, now) {
    let t = s.t; if (this.last) { t += Math.round((this.last.u - t) / 65536) * 65536; if (t <= this.last.u) return; } const o = t - now; if (this.off == null || Math.abs(o - this.off) > 4000) { this.h0 = this.h1 = this.off = o; this.hAt = now; } else { if (now - this.hAt > 3000) { this.h1 = this.h0; this.h0 = o; this.hAt = now; } else if (o > this.h0) this.h0 = o; this.off = Math.max(this.h0, this.h1); }
    // 新的到了的时候，手上最新的那份已经旧了多少，就是要晚放多久才不会断。看最近两秒里最差的那百分之三：抖动、丢包、对方帧率低，全算在里面了
    if (this.last && now !== this.from) { this.age9[this.an++ & 127] = clamp(now + this.off - this.last.u, 0, 400); if (!(this.an & 7)) { const n = Math.min(this.an, 128), w = clamp(this.age9.slice(0, n).sort()[Math.floor((n - 1) * .97)] + 3, 12, 260); this.buf += (w - this.buf) * (w > this.buf ? .5 : .1); } } this.from = now; s.u = t; s.shots = this.last ? Math.min(6, s.n - this.last.n & 255) : 0; s.hits = this.last ? Math.min(2, s.m - this.last.m & 255) : 0; if (this.last && Math.hypot(s.x - this.last.x, s.z - this.last.z) > 260) s.cut = true; this.last = s; this.q.push(s); if (this.q.length > 40) this.q.shift();
  }
  // 走到现在该放的那一刻。返回这一小步里开了几枪、挥了几拳
  get stuck() { return this.dry > .25; }
  play(now, dt) {
    const Q = this.q; if (!Q.length) return null; const want = now + this.off - this.buf, e = want - this.T; this.T = Math.abs(e) > 180 ? want : this.T + dt * 1000 + (e - dt * 1000) * (1 - Math.exp(-dt / .3)); let out = null;
    while (Q.length > 1 && Q[1].u <= this.T) { Q.shift(); const s = Q[0]; if (s.shots || s.hits) { out ||= { shots: 0, hits: 0 }; out.shots += s.shots; out.hits += s.hits; } if (s.cut) this.cut = true; }
    const a = Q[0], b = Q[1], k = b && !b.cut ? clamp((this.T - a.u) / (b.u - a.u), 0, 1) : 0, mix = f => (b && !b.cut ? lerp(a[f], b[f], k) : a[f]), H = b && !b.cut ? (b.u - a.u) / 1000 : 0, path = (f, v) => { if (H < .022 || H > .25) return mix(f); const m = a[v] * H, n = b[v] * H, d = b[f] - a[f], q = 1 - k; return a[f] + d * k * k * (3 - 2 * k) + m * k * q * q - n * k * k * q; };          // 隔得久的两份之间，按两头的速度补一段弯的，不是直着滑过去
    // 新的还没到：先照着刚才的速度往前猜，最多猜 0.07 秒，再不来就慢慢停下，不是一下子定住
    const g = this.dry = b ? 0 : Math.max(0, this.T - a.u) / 1000, over = Math.max(0, g - .07), slow = Math.exp(-over / .06), far = Math.min(g, .07) + .06 * (1 - slow), up = a.f & FL.ground ? 0 : Math.min(far, .05), P = this.raw, X = path('x', 'vx') + a.vx * far, Y = Math.max(Math.min(0, a.y), path('y', 'vy') + a.vy * up - MOVE.g / 2 * up * up), Z = path('z', 'vz') + a.vz * far, vx = mix('vx') * slow, vy = mix('vy'), vz = mix('vz') * slow;
    this.glide(P, X, Y, Z, vx, vy, vz, dt); this.vy = vy; this.yaw = b && !b.cut ? a.yaw + wrap180(b.yaw - a.yaw) * k : a.yaw; this.look = mix('pitch'); { const m = P && !this.cut ? dt / .12 : 1; this.crouch += clamp(mix('c') - this.crouch, -m, m); }          // 蹲下、站起来也不会一下子到位
    const f = a.f; this.ground = !!(f & FL.ground); this.slide = f & FL.slide ? 1 : 0; this.fly = false; this.grip = toward(this.grip, f & (FL.wall | FL.mantle) ? .8 : 0, dt, .06); this.aim = f & FL.sprint || f & FL.reload ? 0 : f & FL.ads ? 1 : .55; this.loadT = f & FL.reload ? (this.loadT || 0) + dt : 0; this.load = toward(this.load || 0, f & FL.reload ? 1 : 0, dt, .07); this.gunL = WREACH[WEAPONS[a.w]?.c] || 1; this.wid = a.w; this.jab = (this.jab ?? 9) + dt; if (out?.hits) { this.jab = 0; this.jabN = (this.jabN || 0) + out.hits; } this.bare = toward(this.bare || 0, f & FL.away || this.jab < JABT ? 1 : 0, dt, .06); if (this.cut) { this.cut = false; this.fresh = true; this.rig.reset(this); } return out;
  }
  // 位置和速度对不上的时候（断了一下猜错了、上台阶、近战扑过来）：差的那一点先记着，零点几秒里慢慢抹平，看到的人不会跳。差得太远就是换了地方，直接过去。
  // 腿照着看到的速度迈，所以扑过来的时候脚也在跑，不是站着滑过来
  glide(P, X, Y, Z, vx, vy, vz, dt) {
    if (!P || this.cut) { this.ox = this.oy = this.oz = this.dvx = this.dvz = 0; this.raw = { x: X, y: Y, z: Z, vx, vz }; this.x = X; this.y = Y; this.z = Z; this.vx = vx; this.vz = vz; return; }
    const ex = X - P.x - (vx + P.vx) / 2 * dt, ey = Y - P.y - vy * dt, ez = Z - P.z - (vz + P.vz) / 2 * dt, d = Math.hypot(ex, ey, ez); if (d > 260) this.ox = this.oy = this.oz = 0; else if (d > 150 * dt) { this.ox -= ex; this.oy -= ey; this.oz -= ez; } P.x = X; P.y = Y; P.z = Z; P.vx = vx; P.vz = vz;
    const k = Math.exp(-dt / .065), x = this.x, z = this.z; this.ox *= k; this.oy *= k; this.oz *= k; this.x = X + this.ox; this.y = Y + this.oy; this.z = Z + this.oz; const m = 1 - Math.exp(-dt / .03); if (dt > 0 && d <= 260) { this.dvx += ((this.x - x) / dt - vx - this.dvx) * m; this.dvz += ((this.z - z) / dt - vz - this.dvz) * m; } const D = Math.hypot(this.dvx, this.dvz), w = smooth(90, 200, D) * Math.min(1, 260 / (D || 1)); this.vx = vx + this.dvx * w; this.vz = vz + this.dvz * w;
  }
}
const WREACH = { smg: .74, ar: 1, lmg: 1.08, mm: 1.16, sn: 1.34, sg: .96, pi: .46 };
const MATE = '#2f9bff', NOINP = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false };          // 队友的颜色；倒下以后按什么都没用

// 一张地图里挡人、挡子弹的东西，换成游戏里的坐标：cover 是箱子，fence 是四周的围墙。s 是自己在哪头
function wallsOf(m, s = 1) {
  const X = m.size[0] / 2, Z = m.size[1] / 2, at = AR.at, fh = m.fence || AR.fence, mk = (x0, z0, x1, z1, c) => [x0 * M, 0, -(at + z1) * M, x1 * M, fh * M, -(at + z0) * M, c]; return { cover: fullArena(m).map(b => boxOf(arenaBox(b))), fence: [mk(-X - 1, -Z - 1, X + 1, -Z, s > 0 ? 'blue' : 'red'), mk(-X - 1, Z, X + 1, Z + 1, s > 0 ? 'red' : 'blue'), mk(-X - 1, -Z, -X, Z, 'fence'), mk(X, -Z, X + 1, Z, 'fence')] };
}
// 投掷物飞的场地：围墙当成一直高到天上，往外扔会弹回来
const yardOf = m => { const { cover, fence } = wallsOf(m); return new Yard(fence.map(b => [b[0], b[1], b[2], b[3], 1e5, b[5]]).concat(cover), cover); };
// 把地图装进一局里：箱子上色；四周的围墙爬不上去，靠自己这边的涂蓝条，靠对面的涂红条。s 是自己在哪头
function fitArena(G, m, s) {
  const X = m.size[0] / 2, Z = m.size[1] / 2, at = AR.at, all = fullArena(m); G.fence = wallsOf(m, s).fence;
  G.cover.forEach((b, i) => { b[6] = all[i].c; }); G.boxes = G.fence.concat(G.cover); G.paint = G.cover.concat(G.fence); G.paint.deco = fullDeco(m).map(b => [(b.x - b.w / 2) * M, b.y[0] * M, -(at + b.z + b.d / 2) * M, (b.x + b.w / 2) * M, b.y[1] * M, -(at + b.z - b.d / 2) * M, b.c]); G.yard = [-X * M + 18, -(at + Z) * M + 18, X * M - 18, -(at - Z) * M - 18];
}
// 打人机也能用对战的地图：训练项目不变，场地换成这张图，两边站在 1v1 的出生点
function onArena(spec, m) { const [x, z, yaw, y] = spawnOf(m, 0, 0, true); return { ...spec, boxes: fullArena(m).map(arenaBox), start: [x, z + AR.at, yaw, y], arena: m }; }
// ── 对战的那一局。自己怎么走、怎么开枪都在自己电脑上算，所以手感和练枪时一样；打没打中由开枪的人说了算，扣多少血听裁判的 ──
class Arena extends Game {
  constructor(S, T, room, seed) {
    const set = room.set, map = room.map, me = room.mine, [x, z, yaw, y] = spawnOf(map, me.team, 0, set.n === 1), all = fullArena(map);
    super(S, T, { ...SPEC0, name: map.name, time: 0, goal: 0, walk: true, lvl: 3, shield: set.shield, weapon: set.gun, boxes: all.map(arenaBox), groups: [], start: [x, z + AR.at, yaw, y], vs: true }, seed);
    fitArena(this, map, me.team ? -1 : 1); Object.assign(this, { room, net: true, map, mates: [], men: new Map(), hits: [], hn: 0, shotN: 0, dead: null, sendAt: 0, clk: null, feed: [], watch: null }); this.sack = new Satchel(this); this.pins = new Pins(this); this.crowd();
  }
  // 名单变了：谁是对手，谁是队友
  crowd() {
    const R = this.room, me = R.mine, sh = SHIELDS[R.set.shield].v; if (!me) return; for (const id of [...this.men.keys()]) if (!R.P.has(id) || id === R.me) this.men.delete(id);
    for (const p of R.P.values()) { if (p.id === R.me) continue; let t = this.men.get(p.id); if (!t) this.men.set(p.id, t = Object.assign(new Rival(p), { alive: false, on: p.alive, hp: p.hp, sh: p.sh, pend: [] })); Object.assign(t, { b: BODY[p.body] || BODIES[0], team: p.team, name: p.name, hpMax: 100, shMax: sh, shIdx: R.set.shield, tint: p.team === me.team ? MATE : '', arms: p.arms || [], mel: p.mel || ['none', '', ''] }); if (!p.on) t.on = false; }
    const L = [...this.men.values()]; this.targets = L.filter(t => t.team !== me.team); this.mates = L.filter(t => t.team === me.team);
  }
  // 收到别人的位置
  state(s) { const t = this.men.get(s.id); if (!t) return; if (t.wait) { if (Math.hypot(s.x - t.wait[0], s.z - t.wait[1]) > 220 && performance.now() - t.wait[2] < 1500) return; t.wait = null; } t.push(s, performance.now()); }
  verdict() {}
  // 对手挡路，队友不挡。别人的位置总是晚一点点才到，所以撞上了就停住，叠在一起就慢慢挤开，不会猛地弹走
  shove(t, dt) {
    if (this.dead) return; const p = this.pl, dx = p.x - t.x, dz = p.z - t.z, r = MOVE.hull + girth(t) - 2, d = Math.hypot(dx, dz); if (d >= r || p.y >= t.y + this.tall(t) - 4 || p.y + MOVE.h <= t.y) return;
    const ux = d > .5 ? dx / d : -Math.sin(p.yaw * DEG), uz = d > .5 ? dz / d : Math.cos(p.yaw * DEG), v = p.vx * ux + p.vz * uz, q = Math.min((r - d) * (1 - Math.exp(-dt / .05)), 170 * dt); p.x += ux * q; p.z += uz * q; if (v < 0) { p.vx -= ux * v; p.vz -= uz * v; } this.collide(p, MOVE.hull, p.y);
  }
  place() {}
  // 隔着烟：看不见，辅助瞄准也没有
  blocked(x, y, z, t) { const Y = this.sack.yard; return super.blocked(x, y, z, t) || (Y.S.length > 0 && Y.thick(x, y, z, t.x, t.y + this.tall(t) * .7, t.z) >= SMOKE.thick); }
  // 眼睛到这个人的头、胸口、小腿，有一处没被挡住就算看得见
  inView(t) { const p = this.pl, h = this.tall(t); return !t.hid && [.92, .6, .15].some(k => this.sack.yard.clear(p.x, p.y + p.eye, p.z, t.x, t.y + h * k, t.z)); }
  update(dt, inp) {
    const now = performance.now(), t0 = now - dt * 1000; this.clk = this.clk == null || Math.abs(t0 - this.clk) > 250 ? t0 : this.clk + (t0 - this.clk) * .1; if (this.dead) { this.dead.t += dt; this.switch9(inp); inp = { ...NOINP, pad: inp.pad, touch: inp.touch }; } if (this.room.host) this.room.ref.fly(); super.update(dt, this.sack.frame(dt, this.pins.frame(dt, inp)));
    // 整个人都在烟后面的，不画出来
    { const Y = this.sack.yard, p = this.pl; for (const t of this.targets) { const h = this.tall(t); t.hid = Y.S.length > 0 && !this.dead && [.92, .55, .12].every(k => Y.thick(p.x, p.y + p.eye, p.z, t.x, t.y + h * k, t.z) >= SMOKE.thick); } }
    // 挨打的人躲到掩体后面，血条马上收掉，不会隔着墙暴露位置
    for (const t of this.targets) if (t.reveal > .1 && !this.inView(t)) t.reveal = .1;
    if (this.hits.length) { this.room.say({ k: 'hit', L: this.hits }); this.hits = []; } if (!this.dead && beat(this, now)) { this.room.push(packState(this, now, this.shotN, this.mel.n)); }
  }
  // 手上拿着药或者投掷物的时候，枪不能用
  updateGun(dt, inp, live, first) { if (this.sack.step(dt, inp, live, first)) return; super.updateGun(dt, inp, live, first); }
  // clk 是放别人动作用的钟，一小步一小步往前走。别和 Game 里自动开火的 tick 重名，以前重了名，一帧里从第二小步起就乱了
  step(dt, inp, mdx, mdy, first, gk = 0) { this.clk += dt * 1000; for (const t of this.mates) { t.still(); this.moveTarget(t, dt); } if (this.count > 0) for (const t of this.targets) { t.still(); this.moveTarget(t, dt); } super.step(dt, inp, mdx, mdy, first, gk); }
  moveTarget(t, dt) {
    t.hitT += dt; t.age += dt; t.crackT += dt; t.fresh = false; if (t.reveal > 0) t.reveal -= dt; const was = t.alive; t.alive = t.on && t.q.length > 0; if (!t.alive) return; if (!was) { t.age = 0; t.cut = true; }
    const o = t.play(this.clk, dt); if (t.jx || t.jz) { const k = Math.exp(-dt / .07); t.jx *= k; t.jz *= k; if (Math.abs(t.jx) + Math.abs(t.jz) < .02) t.jx = t.jz = 0; } t.rig.step(t, dt); if (this.fine) t.build(); if (o?.shots) { if (!this.fine) t.build(); this.fire(t, o.shots); } if (o?.hits) this.ev.push({ k: 'eswing', x: t.x, z: t.z });
    if (t.stomp !== t.heard) { t.heard = t.stomp; this.ev.push({ k: 'estep', x: t.x, z: t.z, v: smooth(60, 240, Math.hypot(t.vx, t.vz)) * (1 - t.crouch * .8), ally: t.team === this.room.mine.team }); }
  }
  // 别人开枪：从枪口飞到打中的地方，只是给人看的
  fire(t, n) {
    const w = WEAPONS[t.wid] || WBYID.r301, J = t.rig.J, F = t.rig.F, l0 = 20 * t.gunL, mx = J[48] + F[6] * l0, my = J[49] + F[7] * l0 + 2, mz = J[50] + F[8] * l0, ey = t.y + (62 - 22 * t.crouch) * t.b.h, L = 7000, ally = t.team === this.room.mine.team;
    // 滋崩：第一下是开始滋，第二下是崩
    if (w.beam) { const on = t.zapAt >= 0 && this.now - t.zapAt < w.beam.t + .4; t.zapAt = on || n > 1 ? -9 : this.now; if (!on && n < 2) { this.ev.push({ k: 'ebeam', x: mx, z: mz, ally }); return; } const [x, y, z, b] = this.stare(t, [t.x, ey, t.z]); this.ev.push({ k: 'zap', a: [mx, my, mz], b: [x, y, z], ally }, { k: 'wall', x, y, z, b, far: true }, { k: 'eshot', x: mx, y: my, z: mz, w, ally }); return; }
    for (let k = 0; k < n * (w.pel ? 5 : 1); k++) { const j = w.pel ? 1.6 : .12, d = dirOf(t.yaw + (this.rng() - .5) * j, t.look + (this.rng() - .5) * j, []); let u = 1, b = null; for (const q of this.boxes) { const v = segBox(t.x, ey, t.z, d[0] * L, d[1] * L, d[2] * L, q); if (v < u) { u = v; b = q; } } if (d[1] < 0 && ey / (-d[1] * L) < u) { u = ey / (-d[1] * L); b = null; } const x = t.x + d[0] * L * u, y = ey + d[1] * L * u, z = t.z + d[2] * L * u, dx = x - mx, dy = y - my, dz = z - mz, l = Math.hypot(dx, dy, dz) || 1, v = w.v / l; this.eshots.push({ x: mx, y: my, z: mz, px: mx, py: my, pz: mz, sx: mx, sy: my, sz: mz, vx: dx * v, vy: dy * v, vz: dz * v, t: 0, life: l / w.v, from: t, ally, end: u < 1 ? [x, y, z, b] : null }); } if (this.eshots.length > 160) this.eshots.splice(0, this.eshots.length - 160);
    this.ev.push({ k: 'eshot', x: mx, y: my, z: mz, w, ally });
  }
  // 别人看着哪：顺着他的视线，最先碰到的墙或者地 [x, y, z, 哪个箱子]
  stare(t, [x, y, z] = [t.x, t.y + (62 - 22 * t.crouch) * t.b.h, t.z]) { const L = 7000, d = dirOf(t.yaw, t.look, []); let u = 1, b = null; for (const q of this.boxes) { const v = segBox(x, y, z, d[0] * L, d[1] * L, d[2] * L, q); if (v < u) { u = v; b = q; } } if (d[1] < 0 && y / (-d[1] * L) < u) { u = y / (-d[1] * L); b = null; } return [x + d[0] * L * u, y + d[1] * L * u, z + d[2] * L * u, b]; }
  flyEnemy(dt) { const L = this.eshots; for (let i = L.length - 1; i >= 0; i--) { const s = L[i]; s.t += dt; if (s.t >= s.life) { if (s.end) this.ev.push({ k: 'wall', x: s.end[0], y: s.end[1], z: s.end[2], b: s.end[3], far: true }); L.splice(i, 1); continue; } s.px = s.x; s.py = s.y; s.pz = s.z; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; } }
  shoot(g, k) { super.shoot(g, k); if (k !== 1 || g.bmN === 1) this.shotN++; }          // 滋崩：开始滋、最后一崩，各告诉别人一次
  // 打中了：马上给反馈，同时告诉裁判。血条先按自己算的往下掉，裁判回话以后再对一遍
  // 对方断了四分之一秒以上，看到的只是他最后站的地方，这时候打中不算，免得他一恢复就莫名其妙地倒下
  damage(t, part, s) {
    if (this.count > 0 || this.dead || !t.alive || !this.room.on || t.stuck) return; const w = s.dm, st = this.st, d = part === 0 ? w.h : part === 2 ? w.l : w.b; if (s.mel) this.lastHit = s.id; else if (this.lastHit !== s.id) { st.hits++; this.clip.hits++; if (part === 0) st.heads++; this.lastHit = s.id; }
    const a = Math.min(t.sh, d), tier = t.sh > 0 ? t.shIdx : -1, broke = t.sh > 0 && a >= t.sh; t.sh -= a; t.hp = Math.max(0, t.hp - (d - a)); t.hitT = 0; t.reveal = VS.bar; if (broke) t.crackT = 0; st.dmg += d; { const x = s.vx ?? t.x - this.pl.x, z = s.vz ?? t.z - this.pl.z, l = Math.hypot(x, z) || 1, j = part === 0 ? 3 : part === 2 ? .8 : 2; t.jx += x / l * j; t.jz += z / l * j; const q = Math.hypot(t.jx, t.jz); if (q > 4) { t.jx *= 4 / q; t.jz *= 4 / q; } }
    this.ev.push({ k: 'hit', t, d, head: part === 0, leg: part === 2, tier, broke, kill: false, mel: !!s.mel, x: s.x, y: s.y, z: s.z, id: s.id }); const wid = s.mel ? 'fist' : s.w.id, h = this.hits.find(q => q.to === t.pid && q.w === wid); if (h) { h.d += d; h.h ||= part === 0; } else this.hits.push({ to: t.pid, d, h: part === 0, w: wid, n: ++this.hn }); const n = h ? h.n : this.hn, P = t.pend, q = P.find(x => x.n === n); if (q) q.d += d; else P.push({ n, d });
  }
  // ── 裁判说的话 ──
  hear(m) {
    const R = this.room, me = R.me, t = this.men.get(m.to ?? m.id); if (['use', 'cure', 'nade', 'toss', 'stick', 'fire', 'boom', 'knock', 'smoke', 'blind'].includes(m.k)) return this.sack.hear(m); if (m.k === 'ping' || m.k === 'unping' || m.k === 'gotit') return this.pins.hear(m); if (m.k === 'round') { this.pins.L = []; this.sack.yard.L.length = this.sack.yard.F.length = this.sack.yard.S.length = 0; } if (m.k === 'spawn') { if (m.id === me) this.reborn(m); else if (t) { t.on = true; t.using = -1; t.hp = 100; t.sh = t.shMax; t.pend.length = 0; t.wipe(); t.wait = [m.x * M, -(m.z + AR.at) * M, performance.now()]; t.alive = false; } }
    else if (m.k === 'hurt') { if (m.to === me) this.struck(m); else if (t) { if (m.by === me && NID[m.w] != null) { const tier = t.sh > 0 ? t.shIdx : -1; this.st.dmg += m.d; t.hitT = 0; t.reveal = VS.bar; if (t.sh > 0 && m.sh <= 0) t.crackT = 0; this.ev.push({ k: 'hit', t, d: m.d, head: false, leg: false, tier, broke: t.sh > 0 && m.sh <= 0, kill: false, nade: true, x: t.x, y: t.y + 50, z: t.z, id: -2 }); } else if (m.by === me) t.pend = t.pend.filter(q => q.n > m.n); let sh = m.sh, hp = m.hp; for (const q of t.pend) { const a = Math.min(sh, q.d); sh -= a; hp -= q.d - a; } t.sh = sh; t.hp = Math.max(0, hp); } }
    else if (m.k === 'kill') {
      const by = this.men.get(m.by), from = m.by === me ? this.pl : by; if (m.to === me) { this.dead = { t: 0, by: m.by, w: m.w, h: m.h, yaw: this.view.yaw }; this.sack.stop(true); this.sack.shock = 0; this.drag = 1; this.pl.hp = this.pl.sh = 0; this.shots.length = 0; this.endClip(this.gun); this.ev.push({ k: 'die', by: m.by, w: m.w }); } else if (t) { if (t.alive) { const x = from ? t.x - from.x : 0, z = from ? t.z - from.z : 1, l = Math.hypot(x, z) || 1; this.fell(t, x / l, z / l); } t.on = t.alive = false; t.fellAt = this.now; t.using = -1; t.hp = t.sh = 0; t.pend.length = 0; }
      if (m.by === me && m.to !== me && t) { this.st.kills++; this.ev.push({ k: 'hit', t, d: 0, head: m.h, tier: -1, kill: true, mel: m.w === 'fist', x: t.x, y: t.y + 48, z: t.z, id: -1 }); }
    } else if (m.k === 'heal') for (const [id, sh, hp] of m.L) { if (id === me) { this.pl.sh = sh; this.pl.hp = hp; } else { const q = this.men.get(id); if (q) { q.sh = sh; q.hp = hp; } } }
  }
  struck(m) {
    const p = this.pl, f = m.at ? { x: m.at[0], z: m.at[1] } : this.men.get(m.by) || { x: p.x, z: p.z - 1 }; if (this.dead) return; const broke = p.sh > 0 && m.sh <= 0, flesh = m.hp < p.hp; this.slow(); p.hurtT = 0; p.got += m.d; this.st.got += m.d; p.sh = m.sh; p.hp = m.hp; this.ev.push({ k: 'hurt', yaw: Math.atan2(f.x - p.x, -(f.z - p.z)) / DEG, x: f.x, z: f.z, from: f, broke, flesh, tier: this.shield });
  }
  // 重生：换到新位置，子弹装满，枪按现在选的换
  reborn(m) {
    const p = this.pl, L = this.room.load(), x = m.x * M, z = -(m.z + AR.at) * M, y = this.floorAt(x, z, m.y != null ? m.y * M : 1e6); this.stand({ x, y, z, base: y, yaw: m.yaw, hp: 100, sh: SHIELDS[this.shield].v, got: 0 }); if (!this.sc.weapon) { const op = (w, i) => this.opticFor(w, i); this.slots = [this.arm(WBYID[L.w1], 3, op(WBYID[L.w1], L.o1)), this.arm(WBYID[L.w2], 3, op(WBYID[L.w2], L.o2))]; } else this.slots = [this.arm(this.slots[0].w, 3, this.slots[0].optic)]; this.cur = 0; this.swapTo = -1; this.stow = this.away = false; this.dead = null; this.watch = null; this.shots.length = this.eshots.length = 0; this.clip = { shots: 0, hits: 0, marks: [] }; this.count = m.wait || 0; this.upAt = this.now + this.count; this.upN = this.st.shots; this.gun.state = 'draw'; this.gun.t = 0; this.gun.z = 0; this.arms9(L); this.sack.fill(); this.ev.push({ k: 'draw' }, { k: 'born' });
  }
  // 告诉大家自己带着哪两把，变了才说
  arms9(L) { const a = this.sc.weapon ? [[this.sc.weapon, L.o1, L.s1 || '']] : [[L.w1, L.o1, L.s1 || ''], [L.w2, L.o2, L.s2 || '']], mel = melOf(this.S), k = JSON.stringify([a, mel]); if (k !== this.told9) { this.told9 = k; this.room.say({ k: 'me', arms: a, mel }); } }
  // 倒下以后镜头看哪：先倒在地上，慢慢转向打倒自己的人；过一会儿换成跟在别人身后看
  eyes(v) {
    const D = this.dead, p = this.pl; this.watch = null; if (!D) return; const E = eased(this.S, 'easyCam'), L = this.onAir(), m = L.find(t => t.pid === D.on) || L[0]; if (m) { D.on = m.pid; this.watch = m; return this.behind(v, m); }
    // 防晕 3D：镜头停在原地不动，不倒、不转、也不切到队友那里
    if (E) { Object.assign(v, { yaw: this.view.yaw, pitch: this.view.pitch, roll: 0 }); return; }
    const k = this.men.get(D.by), e = smooth(0, .45, D.t); v.y = p.y + lerp(p.eye, 13, e); v.roll = -14 * e; if (k?.alive) { const a = Math.atan2(k.x - p.x, -(k.z - p.z)) / DEG; D.yaw += wrap180(a - D.yaw) * .06; } v.yaw = D.yaw; v.pitch = lerp(this.view.pitch, 9, e);
  }
}
Object.assign(Arena.prototype, Watcher);          // 观战那几样在 carry.js
