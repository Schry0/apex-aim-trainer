// 换弹的动作：23 把枪、打空和没打空都从头做到尾。弹匣在装满子弹以前插好，手最后回到护木上，中间不跳、不陷进枪里；打断了能滑回来；速度调快调慢都对得上。node --test tests/load.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { ORDER } from '../build.mjs'; import { points, grid, deepest, skinOf, SAME } from './solid.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), X = new Function('window', 'document', 'matchMedia', 'localStorage', ORDER.filter(f => f !== 'main').map(rd).join('\n') + ';return{WEAPONS,WBYID,OPTICS,WORN,buildGun,gripsOf,Viewmodel,Game,Mesh,buildArm,SPEC0,cleanSpec,S_DEF,T_DEF,skinMesh,mul4,HIDE,LOADS,PROPS,vetSkin,along6}')({}, {}, () => ({}), {}), SKIN = X.skinMesh().V, IDLE = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true };
const arm = new X.Mesh(); X.buildArm(arm); const SLEEVE = points(arm.v, .9);
// 拿着这把枪站好，剩 left 发，按换弹。step 走一小步，返回这一刻的手（右、左）和枪的位置
const take = (w, left, o = {}) => {
  const G = X.buildGun(w, X.OPTICS[1]); G.dual = !!w.dual; G.hold = X.gripsOf(w); const vm = new X.Viewmodel(), g = new X.Game(X.S_DEF, { ...X.T_DEF, weapon: w.id, weapon2: w.id === 'r301' ? 'r99' : 'r301', infinite: false, rel: o.rel ? { [w.id]: o.rel } : {} }, X.cleanSpec({ ...X.SPEC0, time: 0, goal: 0, groups: [{ ai: 'still', pts: [[30, 100]] }] }), 7), R = { gl: new Proxy({}, { get: () => () => {} }), W: { u: {} }, gunMesh: {}, blade: { arm: {} }, hands(L) { this.L = [...L]; } }, M = new Float32Array(16), say = []; let dt = 1 / 60; Object.assign(vm, { show: null, dr: 0, info: G }); vm.say = s => say.push([s, vm.load.u]); g.count = 0;
  const step = (f, s = 1) => { g.update(dt, { ...IDLE, ...f }); g.ev.length = 0; vm.update(dt, g, 0, 0); vm.matrix(M, G, s); vm.arms(R, M, s); return R.L; }; for (let i = 0; i < 100; i++) step(); dt = 1 / (o.fps || 120); for (let i = 0; i < 9; i++) step(); const q = g.gun, rest = [...M], L0 = step().map(h => [...h.R]); q.ammo = left; step({ reloadHit: true }); return { G, vm, g, q, R, M, dt, say, step, rest, L0 };
};
const some = w => Math.max(1, Math.floor(w.mag[3] / 2));

test('每把枪都有换弹的动作；弹匣在装满以前插好，声音按顺序响，最后手和枪回到原来的地方', () => {
  assert.deepEqual(Object.keys(X.LOADS).sort(), X.WEAPONS.map(w => w.id).sort()); for (const w of X.WEAPONS) for (const left of [some(w), 0]) {
    const T = take(w, left), { q, vm, say } = T, n = `${w.n} ${left ? '没打空' : '打空'}`, dur = q.dur; assert.equal(q.state, 'reload', n); let gone = false, back = false, full = null, last = null, prev = null, worst = 0, tilt = 0; const seen = new Set();
    for (let i = 0; i < (dur + .5) / T.dt; i++) {
      const L = T.step(), u = vm.load.u, m = T.G.part.mag ? vm.limb('mag', T.G) : undefined; assert.ok(T.M.every(Number.isFinite) && L.every(h => h.B.every(Number.isFinite)), n); if (q.reloading) { seen.add(vm.load.own); if (m) { gone = true; assert.ok(m === X.HIDE || m.every(Number.isFinite), n); } else if (gone && !back) { back = true; } if (full == null && q.ammo === q.magMax && !w.seg) { full = u; assert.ok(!T.G.part.mag || (gone && back), `${n}：子弹满了，弹匣还没插好`); } tilt = Math.max(tilt, Math.abs(vm.load.O[5])); }
      const h = L[1]; if (h && prev) worst = Math.max(worst, Math.hypot(...[3, 7, 11].map(k => h.R[k] - prev[k])) / T.dt / 39.37); prev = h ? [...h.R] : null; last = L;
    }
    assert.equal(q.ammo, q.magMax, n); assert.ok(worst < 6.5, `${n}：左手每秒挪 ${worst.toFixed(1)} 米，太突然`); assert.ok(tilt > 8, n + ' 枪没有侧过来'); assert.ok(vm.load.O.every(v => Math.abs(v) < .02), n + ' 枪没有回到原位'); T.M.forEach((v, k) => assert.ok(Math.abs(v - T.rest[k]) < .06, `${n} 枪的位置 ${k}：${v} ${T.rest[k]}`)); assert.equal(last.length, T.L0.length, n + ' 最后有几只手'); last.forEach((h, j) => h.R.forEach((v, k) => assert.ok(Math.abs(v - T.L0[j][k]) < .08, `${n} 第 ${j} 只手没有回到原位`)));
    const names = say.map(s => s[0]), at = s => say.find(q => q[0] === s)?.[1] ?? -1; if (w.seg) assert.equal(names.filter(s => /in$/.test(s)).length, w.mag[3] - left, n + ' 一发响一声'); else { assert.ok(at('magin') > 0 && at('magin') < .7, n + ' 插弹匣的声音 ' + names); if (T.G.part.mag) assert.ok(at('magout') >= 0 && at('magout') < at('magin'), n); for (let i = 1; i < say.length; i++) assert.ok(say[i][1] >= say[i - 1][1] - 1e-9); } if (!left && X.LOADS[w.id].pull) assert.ok(at('pull') > at('magin') && at('snap') > at('pull'), n + ' 要拉枪栓');
  }
});
for (const part of [0, 1, 2]) test(`换弹时手和袖子不陷进枪里，第 ${part + 1} 份`, () => {
  const bad = []; let deep = [0]; X.WEAPONS.forEach((w, wi) => { if (wi % 3 !== part) return; for (const left of [some(w), 0]) {
    const T = take(w, left), { vm, q, G } = T, S = {}, M2 = new Float32Array(16), worst = {}; for (const k in G.part) if (k !== 'brass') { const [s, c] = G.part[k]; S[k] = grid(G.v.subarray(s * 14, (s + c) * 14), .25); }
    for (let i = 0; i < (q.dur + .3) / T.dt; i++) { const L = T.step(); if (i % 6) continue; L.forEach((h, j) => { const P = skinOf(SKIN, h, 11), who = j ? '左' : '右'; for (const k in S) { const m = k === 'body' ? null : vm.limb(k, G); if (m === X.HIDE) continue; const A = m ? X.mul4(M2, T.M, m) : T.M; for (const [n, d] of [[who + '手', deepest(P, SAME, S[k], A)[0]], [who + '袖子', deepest(SLEEVE, h.S, S[k], A)[0]]]) if (d < (worst[n + '进' + k]?.[0] ?? -.05)) worst[n + '进' + k] = [d, vm.load.u]; } }); }
    for (const [k, [d, u]] of Object.entries(worst)) { if (-d > deep[0]) deep = [-d, w.n, k, u]; if (d < -.62) bad.push(`${w.n} ${left ? '没打空' : '打空'} ${k} ${(-d * 25.4).toFixed(0)} 毫米（${u.toFixed(2)}）`); }
  } }); console.log(`   最深 ${(deep[0] * 25.4).toFixed(0)} 毫米（${deep.slice(1, 3).join(' ')}）`); assert.deepEqual(bad, []);
});
test('换到一半收枪、挥拳：手和枪慢慢滑回来，弹匣还在；再换一次从头来', () => {
  for (const id of ['r301', 'flatline', 'wingman', 'mastiff', 'havoc', 'pk']) for (const [how, f] of [['收枪', { stowHit: true }], ['挥拳', { meleeHit: true }]]) for (const at of [.25, .5, .7]) {
    const w = X.WBYID[id], T = take(w, some(w)), { q, vm } = T; while (q.reloading && q.t < q.dur * at) T.step(); let was = [...vm.load.O], jump = 0; T.step(f); assert.notEqual(q.state, 'reload', id + how); for (let i = 0; i < 90; i++) { T.step(); jump = Math.max(jump, ...[0, 1, 2].map(k => Math.abs(vm.load.O[k] - was[k]))); was = [...vm.load.O]; } assert.ok(jump < 2.2, `${id} ${how} 枪跳了 ${jump}`); assert.equal(vm.load.k, 0); assert.ok(vm.load.O.every(v => v === 0)); if (T.G.part.mag) assert.equal(vm.limb('mag', T.G), null, '弹匣还在枪上'); for (const k in X.PROPS[id] || {}) assert.equal(vm.limb(k, T.G), X.HIDE);
  }
});
test('换弹速度调快、调慢，30 帧到 300 帧：动作一样，只是快慢不同', () => {
  const pose = (id, u, o) => { const T = take(X.WBYID[id], 0, o); while (T.q.t < T.q.dur * u) T.step(); return [T.vm.load.u, ...T.vm.load.O, ...(T.vm.load.hand?.G || [])]; }; for (const id of ['r99', 'spitfire', 'wingman', 'pk']) for (const u of [.3, .55, .72]) { const a = pose(id, u, { fps: 480 }); for (const o of [{ rel: 2, fps: 480 }, { rel: .5, fps: 480 }, { fps: 240 }]) pose(id, u, o).forEach((v, i) => assert.ok(Math.abs(v - a[i]) < .8, `${id} ${u} ${JSON.stringify(o)} 第 ${i} 个数 ${v} ${a[i]}`)); }
  for (const w of X.WEAPONS) for (const fps of [30, 300]) { const T = take(w, 0, { fps }); let n = 0; while (T.q.reloading && n++ < 3000) T.step(); assert.equal(T.q.ammo, T.q.magMax); }
});
test('打空以后枪栓停在后面，插好弹匣拍一下才弹回去；皮肤的弹匣也抓得住', () => {
  for (const id of ['r301', 'car', 're45']) { const T = take(X.WBYID[id], 0), d = [], { q, vm } = T; while (q.reloading) { T.step(); d.push([vm.load.u, vm.load.d.bolt]); } assert.ok(d.filter(([u]) => u < .7).every(([, b]) => b > .99), id + ' 枪栓要一直停在后面'); assert.ok(d.filter(([u]) => u > .76).every(([, b]) => b < .01), id + ' 拍完要弹回去'); }
  const dir = new URL('../skins/', import.meta.url); for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) { const { skin, bad } = X.vetSkin(readFileSync(new URL(f, dir), 'utf8')); assert.deepEqual(bad, [], f); X.WORN[skin.gun] = { ...skin, key: f }; const T = take(X.WBYID[skin.gun], 0); while (T.q.reloading) { const L = T.step(); assert.ok(L.every(h => h.B.every(Number.isFinite)), f); } assert.equal(T.q.ammo, T.q.magMax); if (X.LOADS[skin.gun].way === 'mag') { const s = T.G.spots.size; assert.ok(T.G.part.mag && s.hi - s.lo > .8 && s.w > .2 && Math.abs(s.lean) <= 40, f + JSON.stringify(s)); } delete X.WORN[skin.gun]; }
});
// 抽搐：枪口来回变向。每把枪、每款神话皮肤，从头到尾数它掉头几次、转得多快；开完枪马上换弹，也不能一下跳过去
const ANG = m => [Math.asin(-m[9]) * 57.3, Math.atan2(-m[8], m[10]) * 57.3, Math.atan2(m[1], m[5]) * 57.3];
test('换弹时枪不抽搐：来回掉头不超过几次，开完枪、上着膛就换弹也不会跳', () => {
  const dir = new URL('../skins/', import.meta.url), list = [...X.WEAPONS.map(w => [w, null]), ...readdirSync(dir).filter(f => f.endsWith('.json')).map(f => { const { skin } = X.vetSkin(readFileSync(new URL(f, dir), 'utf8')); return [X.WBYID[skin.gun], { ...skin, key: f }]; })]; let most = [0], jump = [0];
  for (const [w, skin] of list) { if (skin) X.WORN[w.id] = skin; const n = `${w.n}${skin ? '（' + skin.name + '）' : ''}`;
    for (const left of [some(w), 0]) { const T = take(w, left), A = []; while (T.q.reloading) { T.step(); A.push(ANG(T.M)); } for (const k of [0, 1, 2]) { let turns = 0, d = 0, ref = A[0][k]; for (const a of A) { const s = Math.sign(a[k] - ref); if (Math.abs(a[k] - ref) > 1) { if (d && s !== d) turns++; d = s; ref = a[k]; } else if (s === d) ref = a[k]; } if (turns > most[0]) most = [turns, n]; assert.ok(turns <= (w.seg ? 2 * (w.mag[3] - left) + 3 : 5), `${n} ${left ? '没打空' : '打空'}：枪来回掉头 ${turns} 次`); } }
    for (const wait of [.05, .2, .35, .5]) { const T = take(w, some(w) + 1), { vm, q, g } = T; q.state = 'ready'; vm.load.on = false; for (let i = 0; i < 60; i++) T.step(); T.step({ fire: true, fireHit: true }); g.ev.length = 0; for (let i = 0; i < wait / T.dt; i++) T.step(); let p = ANG(T.M); T.step({ reloadHit: true }); let c = ANG(T.M); for (let i = 0; i < 20; i++) { for (const k of [0, 1, 2]) { const v = Math.abs(c[k] - p[k]) / T.dt; if (v > jump[0]) jump = [v, n]; assert.ok(v < 420, `${n}：开枪 ${wait} 秒后换弹，枪每秒转 ${v.toFixed(0)} 度，跳了一下`); } p = c; T.step(); c = ANG(T.M); } }
    if (skin) delete X.WORN[w.id]; }
  console.log(`   最多来回掉头 ${most[0]} 次（${most[1]}），开枪后换弹最快每秒转 ${jump[0].toFixed(0)} 度（${jump[1]}）`);
});
