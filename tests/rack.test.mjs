// 枪架和命中反馈：19 把枪一把不少、互不重叠、离得近看得准才算；五档命中反馈一档比一档明显。node --test tests/rack.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), X = new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', ORDER.slice(0, ORDER.indexOf('ui')).map(rd).join('\n') + ';return{RACK,rackBoxes,rackSlots,rackAt,WEAPONS,BUILTIN,BID,cleanSpec,cleanS,cleanT,Game,HITFX,drawHit,S_DEF,M}')({ addEventListener() {} }, { addEventListener() {} }, () => ({}), {}, () => {}); const I0 = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true };

test('枪架：每把枪都有、只有一把，挂在墙上，互相不挨着', () => {
  const L = X.rackSlots(); assert.deepEqual(L.map(q => q.id).sort(), X.WEAPONS.map(w => w.id).sort()); L.forEach((a, i) => L.slice(i + 1).forEach(b => { if (a.s === b.s) assert.ok(Math.abs(a.z - b.z) > .9 * X.M || Math.abs(a.y - b.y) > .45 * X.M, a.id + ' 和 ' + b.id + ' 挨在一起'); }));
  const B = X.rackBoxes(); for (const q of L) { const b = B[q.s < 0 ? 0 : 1]; assert.ok(Math.abs(-q.z / X.M - b[1]) < b[3] / 2 - .4, q.id + ' 挂到墙外面去了'); assert.ok(q.y / X.M < b[4] - .25); } assert.deepEqual(X.BUILTIN.filter(b => b.rack).map(b => b.id), ['range'], '只有自由靶场有'); assert.ok(X.cleanSpec(X.BID.range.make(X.cleanT({}))).boxes.length >= 6);
});
test('枪架：走到跟前、对着哪把就是哪把；离得远、看别处都不算；19 把都够得着', () => {
  const L = X.rackSlots(), at = (x, z) => ({ x: x * X.M, y: 0, z: -z * X.M, eye: 60 }), see = (p, q) => { const x = q.x - q.s * 3 - p.x, y = q.y - p.y - p.eye, z = q.z - p.z; return { yaw: Math.atan2(x, -z) * 180 / Math.PI, pitch: Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI }; };
  for (const q of L) { const p = at(q.s * 3.9, -q.z / X.M); assert.equal(X.rackAt(L, p, see(p, q))?.id, q.id); assert.equal(X.rackAt(L, p, { yaw: q.s < 0 ? 90 : -90, pitch: 0 }), null, '背对着不算'); const far = at(q.s * 1.5, -q.z / X.M); assert.equal(X.rackAt(L, far, see(far, q)), null, '离得太远不算'); } assert.equal(X.rackAt(L, at(0, 0), { yaw: 0, pitch: 0 }), null, '出生的地方不会误按');
});
test('从枪架上拿：换掉手里那一把，像刚掏出来一样，不算换弹；另一把不动', () => {
  const T = X.cleanT({ weapon: 'r301', weapon2: 'wingman' }), g = new X.Game(X.cleanS({}), T, X.cleanSpec(X.BID.range.make(T)), 3); g.count = 0; for (let i = 0; i < 60; i++) g.update(1 / 60, { ...I0, fire: i > 20 && i < 40 }); g.ev.length = 0; const n = g.takeGun('volt', 1); assert.equal(g.gun.w.id, 'volt'); assert.equal(n.ammo, n.magMax); assert.equal(g.gun.z, 0); assert.ok(g.ev.some(e => e.k === 'draw')); assert.equal(g.slots[1].w.id, 'wingman'); for (let i = 0; i < 90; i++) g.update(1 / 60, I0); assert.equal(g.gun.state, 'ready'); g.ev.length = 0; for (let i = 0; i < 20; i++) g.update(1 / 60, { ...I0, fire: true }); assert.ok(g.ev.some(e => e.k === 'shot'), '拿到就能打');
  // 墙挡子弹、挡人
  assert.ok(g.cover.some(b => b[0] < -5.4 * X.M && b[3] > -5.6 * X.M && b[4] > 70));
});
test('命中反馈：五档，默认比以前明显；一档比一档大、粗、久、响', () => {
  const H = X.HITFX; assert.equal(H.length, 5); assert.equal(X.S_DEF.hitFx, 2); for (let i = 2; i < 5; i++) for (const k of ['k', 'w', 't', 'glow', 'last', 'vol', 'num']) assert.ok(H[i][k] > H[i - 1][k], `第 ${i} 档的 ${k} 没有更大`); assert.equal(H[0].k, 0);
  const pen = () => { const L = []; return { L, line: (...a) => L.push(['线', ...a]), arc: (...a) => L.push(['圈', ...a]), disc() {}, rect() {}, pie() {} }; }, draw = (q, h, t = .02) => { const P = pen(); X.drawHit(P, 0, 0, { c: [1, 1, 1], t, ...h }, H[q], 1); return P.L; }, size = L => Math.max(0, ...L.map(a => (a[0] === '线' ? Math.hypot(a[3], a[4]) : a[3])));
  assert.equal(draw(0, {}).length, 0, '关掉以后什么都不画'); for (let q = 1; q < 5; q++) { assert.ok(draw(q, {}).length >= 8); if (q > 1) assert.ok(size(draw(q, {})) > size(draw(q - 1, {}))); } for (let q = 2; q < 5; q++) { const kinds = [draw(q, {}), draw(q, { head: true }), draw(q, { broke: true }), draw(q, { kill: true })].map(L => JSON.stringify([L.filter(a => a[0] === '线').length, L.filter(a => a[0] === '圈').length])); assert.equal(new Set(kinds).size, 4, '四种样子要分得清 ' + kinds); assert.ok(size(draw(q, { kill: true })) > size(draw(q, {}))); assert.equal(draw(q, {}, .6).length, 0, '过一会儿就没了'); }
});
