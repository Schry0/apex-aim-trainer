// 标点里不用画面就能查的部分：裁判只告诉同一队的、坏数据不认、最多几个；自己这边点一下、连点两下、按住各是什么。node --test tests/pins.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), X = new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', 'devicePixelRatio', ORDER.slice(0, ORDER.indexOf('ui')).map(rd).join('\n') + ';return{PINGS,PIN,Pins,CREW,crewOf,onRadar,Ref,AR,M,cleanSet,vetArena,yardOf,Yard,boxOf,NOINP};')({ addEventListener() {} }, { addEventListener() {}, documentElement: { style: {} } }, () => ({ matches: false, addEventListener() {} }), { getItem: () => null, setItem() {} }, () => {}, 1);
const { M, AR, PIN } = X, YARD = X.vetArena(readFileSync(new URL('../maps/yard.json', import.meta.url), 'utf8')).map, near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a}，应该是 ${b}`);
// 三对三的一局：0、2、4 一队，1、3、5 一队
const court = () => { const L = [], C = { t: 100 }, R = new X.Ref((to, m) => L.push([to, structuredClone(m)]), () => C.t); R.set = X.cleanSet({ n: 3, rule: 'tdm', goal: 20, time: 0 }); R.map = YARD; for (let i = 0; i < 6; i++) R.hear(i, { k: 'hi', name: 'P' + i }); R.hear(0, { k: 'go' }); for (let i = 0; i < 4; i++) { C.t += .05; R.tick(); } L.length = 0; return { R, C, L, to: k => L.filter(q => q[1].k === k).map(q => q[0]).sort(), last: k => L.filter(q => q[1].k === k).at(-1)?.[1], n: () => { L.length = 0; } }; }, AT = [120, 10, Math.round(-AR.at * M)];

test('六种标点：编号不重复，颜色、留几秒、三段说法都有', () => {
  assert.equal(X.PINGS.length, 6); assert.equal(new Set(X.PINGS.map(p => p.id)).size, 6); assert.equal(new Set(X.PINGS.map(p => p.c)).size, 6); for (const p of X.PINGS) { assert.match(p.c, /^#[0-9a-f]{6}$/); assert.ok(p.t >= 10 && p.t <= 30 && p.n && p.d && p.s, p.id); }
});
test('标点只告诉同一队的人；对手一条也收不到，取消和“收到”也一样', () => {
  const { R, L, to, last } = court(); assert.deepEqual([...R.P.values()].map(p => p.team), [0, 1, 0, 1, 0, 1]);
  R.hear(2, { k: 'ping', t: 1, p: AT }); assert.deepEqual(to('ping'), [0, 2, 4]); const m = last('ping'); assert.deepEqual([m.by, m.t, m.p], [2, 1, AT]); R.hear(4, { k: 'gotit', n: m.n }); assert.deepEqual(to('gotit'), [0, 2, 4]); R.hear(4, { k: 'gotit', n: m.n }); assert.equal(to('gotit').length, 3, '说一次就够了');
  R.hear(3, { k: 'gotit', n: m.n }); R.hear(2, { k: 'gotit', n: m.n }); assert.equal(to('gotit').length, 3, '对手和自己都不能说收到'); R.hear(3, { k: 'unping', n: m.n }); R.hear(0, { k: 'unping', n: m.n }); assert.equal(to('unping').length, 0, '别人的不能取消'); R.hear(2, { k: 'unping', n: m.n }); assert.deepEqual(to('unping'), [0, 2, 4]);
  R.hear(1, { k: 'ping', t: 0, p: AT }); assert.deepEqual(to('ping'), [0, 1, 2, 3, 4, 5]); assert.ok(L.every(q => q[0] != null), '有一条发给了所有人');
});
test('裁判：坏数据、倒下的人、没开打都不认；太远的拉回地图里；几秒里最多六个，每人最多留三个', () => {
  const { R, C, to, last, n } = court(); for (const m of [{ t: 9, p: AT }, { t: -1, p: AT }, { t: 0 }, { t: 0, p: [1, 2] }, { t: 0, p: [1, NaN, 2] }, { t: 0, p: ['1', 2, 3] }, { t: 0, p: { length: 3 } }]) R.hear(0, { k: 'ping', ...m }); assert.equal(to('ping').length, 0);
  R.hear(0, { k: 'ping', t: 0, p: [1e7, -50, 1e7] }); const [x, y, z] = last('ping').p; near(x, YARD.size[0] / 2 * M, 1); assert.equal(y, 0); near(z, (YARD.size[1] / 2 - AR.at) * M, 1);
  const p = R.P.get(2); p.alive = false; n(); R.hear(2, { k: 'ping', t: 0, p: AT }); assert.equal(to('ping').length, 0, '倒下了还能标'); p.alive = true; const ids = []; for (let i = 0; i < 9; i++) { n(); R.hear(2, { k: 'ping', t: 0, p: AT }); const m = last('ping'); if (m) ids.push([m.n, m.off || []]); } assert.equal(ids.length, PIN.rate[0], '点得太快要拦'); assert.deepEqual(ids[3][1], [ids[0][0]], '第四个挤掉最早的'); assert.equal(R.pins.filter(q => q.by === 2).length, PIN.max); C.t += PIN.rate[1] + .1; n(); R.hear(2, { k: 'ping', t: 0, p: AT }); assert.equal(to('ping').length, 3, '过几秒又能标');
  // 连点两下：换掉刚才那一个；隔久了就是新的一个
  C.t += 4; n(); R.hear(4, { k: 'ping', t: 0, p: AT }); const a = last('ping').n; C.t += .2; R.hear(4, { k: 'ping', t: 1, p: AT, re: 1 }); assert.deepEqual(last('ping').off, [a]); C.t += 4; R.hear(4, { k: 'ping', t: 1, p: AT, re: 1 }); assert.equal(last('ping').off, undefined);
  R.round(); assert.equal(R.pins.length, 0, '新的回合要清空');
});
// 自己这边：站在空地上朝北看。say 记着告诉裁判的话
const me = (o = {}) => { const said = [], g = { now: 1, ev: [], dead: null, view: { yaw: 0, pitch: 0 }, pl: { x: 0, y: 0, z: 0, eye: 60 }, targets: [], room: { me: 0, on: true, say: m => said.push(m) }, sack: { w: null, yard: new X.Yard(o.boxes || []), point(w, inp) { w.i = inp.pick ?? w.i; } }, tall: t => 72 - 25 * t.crouch }, K = g.pins = new X.Pins(g), IN = { ...X.NOINP }; const go = (s, inp = {}) => { let r; for (let i = 0; i < Math.max(1, Math.round(s * 120)); i++) { g.now += 1 / 120; r = K.frame(1 / 120, { ...IN, ...inp, pingHit: !!inp.pingHit && !i }); } return r; }, tap = () => { go(.05, { ping: true, pingHit: true }); go(.02); }; return { g, K, said, go, tap }; };

test('点一下：标在准星指着的墙上、地上；对着敌人就标敌人；墙后面的敌人标不出来', () => {
  const wall = X.boxOf([0, 10, 8, 1, 4]), A = me({ boxes: [wall] }); A.tap(); assert.deepEqual([A.said[0].k, A.said[0].t], ['ping', 0]); near(A.said[0].p[2], wall[5], 4, '墙面上'); near(A.said[0].p[1], 60, 2); assert.equal(A.K.L.length, 1, '不等裁判，自己先看得到'); assert.ok(A.g.ev.some(e => e.k === 'ping' && e.mine));
  const B = me(); B.g.view.pitch = -20; B.tap(); near(B.said[0].p[1], 0, 1); near(-B.said[0].p[2], 60 / Math.tan(20 * Math.PI / 180), 4, '地上'); const far = me(); far.g.view.pitch = 30; far.tap(); near(-far.said[0].p[2], PIN.reach * M * Math.cos(Math.PI / 6), 5, '指着天上，落在那个方向的地上'); assert.equal(far.said[0].p[1], 0);
  const foe = { alive: true, stuck: false, x: 12, y: 0, z: -900, crouch: 0 }, F = me(); F.g.targets = [foe]; F.tap(); assert.deepEqual([F.said[0].t, F.said[0].p], [1, [12, 4, -900]]); const H = me({ boxes: [wall] }); H.g.targets = [foe]; H.tap(); assert.equal(H.said[0].t, 0, '隔着墙标出了敌人'); const off = me(); off.g.targets = [{ ...foe, x: 300 }]; off.tap(); assert.equal(off.said[0].t, 0); const dead = me(); dead.g.targets = [{ ...foe, alive: false }]; dead.tap(); assert.equal(dead.said[0].t, 0);
});
test('连点两下是“敌人”；按住出轮盘挑，挑的时候不转视角、不开枪；倒下了不能标', () => {
  const A = me(); A.g.view.pitch = -10; A.tap(); A.go(.1); A.tap(); assert.deepEqual(A.said.map(m => [m.k, m.t, m.re]), [['ping', 0, undefined], ['ping', 1, 1]]); assert.equal(A.K.L.length, 1, '换掉刚才那一个'); const S = me(); S.g.view.pitch = -10; S.tap(); S.go(PIN.twice + .1); S.g.view.yaw = 40; S.tap(); assert.deepEqual(S.said.map(m => m.t), [0, 0], '隔开点就是两个');
  const W = me(); W.go(PIN.wheel + .1, { ping: true, pingHit: true }); assert.ok(W.K.w.open); const o = W.go(.05, { ping: true, rx: 1, ry: .5, mdx: 9, fire: true, ads: true, pick: 3 }); assert.deepEqual([o.rx, o.ry, o.mdx, o.fire, o.ads], [0, 0, 0, false, false]); W.go(.01); assert.deepEqual([W.said.length, W.said[0].t, W.K.w], [1, 3, null]); const D = me(); D.g.dead = {}; D.tap(); assert.equal(D.said.length, 0);
});
test('对着自己的标点再点一下是取消，对着队友的是“收到”；说过就不再说；到时间自己消失', () => {
  const A = me(), put = (n, by, t = 0) => A.K.hear({ k: 'ping', n, by, t, p: [0, 50, -800] }); put(7, 0); A.tap(); assert.deepEqual(A.said, [{ k: 'unping', n: 7 }]); A.K.hear({ k: 'unping', n: 7 }); assert.equal(A.K.L.length, 0); put(8, 2); A.go(.5); A.tap(); assert.deepEqual(A.said.at(-1), { k: 'gotit', n: 8 }); A.K.hear({ k: 'gotit', n: 8, by: 0 }); assert.deepEqual(A.K.L[0].ok, [0]); A.go(.5); const n = A.said.length; A.tap(); assert.equal(A.said.length, n);
  A.go(X.PINGS[0].t + .2); assert.equal(A.K.L.length, 0, '到时间要消失'); const B = me(); B.tap(); B.go(PIN.wait + .1); assert.equal(B.K.L.length, 0, '裁判没回话的不留'); B.K.hear({ k: 'ping', n: 1, by: 2, t: 1, p: [1, 2, 3] }); B.K.hear({ k: 'ping', n: 2, by: 2, t: 1, p: [1, 2, 3], off: [1] }); assert.deepEqual(B.K.L.map(q => q.n), [2]); B.K.hear({ k: 'ping', n: 3, by: 2, t: 99, p: [1, 2, 3] }); B.K.hear({ k: 'ping', n: 3, by: 2, t: 0 }); assert.equal(B.K.L.length, 1, '坏的不收');
});
test('小地图：面朝哪边，哪边就在上面；一队五个人颜色不重复', () => {
  const at = (dx, dz, yaw) => X.onRadar(dx, dz, yaw).map(v => Math.round(v * 100) / 100 + 0); assert.deepEqual(at(3, 10, 0), [3, 10]); assert.deepEqual(at(10, 0, 90), [0, 10], '朝东看，东边在上面'); assert.deepEqual(at(0, 10, 180), [0, -10], '背后的在下面'); assert.deepEqual(at(0, 10, 90), [-10, 0], '朝东看，北边在左手');
  const P = new Map([0, 5, 2, 7, 9, 1].map(id => [id, { id, team: id === 1 ? 1 : 0 }])), c = [0, 5, 2, 7, 9].map(id => X.crewOf(P, id)); assert.equal(new Set(c).size, 5); P.delete(9); assert.deepEqual([0, 5, 2, 7].map(id => X.crewOf(P, id)), c.slice(0, 4), '有人走了，别人不换颜色'); assert.ok(X.CREW.includes(X.crewOf(P, 77)));
});
