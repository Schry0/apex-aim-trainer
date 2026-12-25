// 穿模检查：两只手的手指、手掌、袖口、袖子，对着 23 把枪和 5 把传家宝的表面一点一点量。
// 贴着没关系，陷进去超过 0.2 英寸（5 毫米）就算穿模；握着的手指、搭在枪上的大拇指离开枪面太远也不行。改了枪或者手的形状，先跑 node kit/grips.mjs 重新算握法。换弹在 load.test.mjs，左右手的东西互相碰在 spin.test.mjs。node --test tests/clip.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), NAMES = 'WEAPONS,OPTICS,buildGun,gripsOf,Viewmodel,Blade,Game,Mesh,hex,BUILD,PIECES,HOLD,holdOf,HEIRS,KIND,SPEC0,cleanSpec,S_DEF,T_DEF,WRIST,blob,boneSeg,palmD,cuffD,inv34,on34,buildArm,skinMesh,bonesOf,REST,GLOVES,GID,gloveOf,ownOf,OWN,CLOTHS,cleanS,WORN,WBYID,vetSkin,MODELS,GRIPS';
const X = new Function('window', 'document', 'matchMedia', 'localStorage', ORDER.filter(f => f !== 'main').map(rd).join('\n') + `;return{${NAMES}}`)({}, {}, () => ({}), {}), MAX = .2;
// 模型表面撒点，隔 0.3 英寸一个
const points = V => { const S = new Set(), P = []; for (let i = 0; i < V.length; i += 42) { const [a, b, c] = [0, 14, 28].map(o => [V[i + o], V[i + o + 1], V[i + o + 2]]), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), n = Math.min(30, Math.max(1, Math.ceil(Math.max(d(a, b), d(b, c), d(c, a)) / .3))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const p = [0, 1, 2].map(j => (a[j] * u + b[j] * v + c[j] * (n - u - v)) / n), k = p.map(q => Math.round(q * 8)).join(); if (!S.has(k)) { S.add(k); P.push(p); } } } return P; };
// 枪的模型去掉几组零件。换弹时才出现的弹和弹壳平时不画，不算
const solidOf = (G, ...not) => { const skip = ['prop', 'brass', ...not].filter(k => G.part[k]).map(k => [G.part[k][0] * 14, (G.part[k][0] + G.part[k][1]) * 14]); return skip.length ? G.v.filter((_, i) => !skip.some(([a, b]) => i >= a && i < b)) : G.v; };
// 袖子的粗细，从模型里量：离手腕多远 → 半径
const SLEEVE = (() => { const m = new X.Mesh(); X.buildArm(m); const R = new Map(); for (let i = 0; i < m.v.length; i += 14) { const z = Math.round(m.v[i + 2] * 100) / 100, r = Math.hypot(m.v[i] / .87, m.v[i + 1]); R.set(z, Math.max(R.get(z) || 0, r)); } return [...R].filter(q => q[0] > 0 && q[1] > .5).sort((a, b) => a[0] - b[0]); })();
const sleeve = z => { for (let i = 1; i < SLEEVE.length; i++) if (z >= SLEEVE[i - 1][0] && z <= SLEEVE[i][0]) { const [a, b] = [SLEEVE[i - 1], SLEEVE[i]]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0] || 1); } return -1; };
// 一堆点（在 M 的坐标里）和一只手。each(部位, 离表面多远, 哪个点)，负数是陷进去
const FINGER = ['食指', '中指', '无名指', '小指', '拇指'];
function probe(P, M, H, each) {
  const R = H.R, F = H.F, S = FINGER.map((_, i) => X.blob(X.boneSeg(F, i), .07)), I = X.inv34(F[16]); for (const p of P) {
    const v = [0, 1, 2].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]), a = v[0] - R[3], b = v[1] - R[7], c = v[2] - R[11], l = Math.hypot(a, b, c); if (l > 32) continue; const q = [R[0] * a + R[4] * b + R[8] * c, R[1] * a + R[5] * b + R[9] * c, R[2] * a + R[6] * b + R[10] * c];
    if (l < 8) { S.forEach((f, i) => each(FINGER[i], f(...q), p)); if (q[2] < 2.3) each('手掌', X.palmD(...q), p); } const w = X.on34(I, ...q); if (w[2] > .1 && w[2] < 2.6) each('袖口', X.cuffD(w[0] + X.WRIST[0], w[1] + X.WRIST[1], w[2] + X.WRIST[2]), p); const s = sleeve(w[2]); if (s > 0) each('袖子', Math.hypot(w[0] / .87, w[1]) - s, p);
  }
}
const said = o => Object.entries(o).sort((a, b) => a[1] - b[1]).map(([k, d]) => k + ' ' + (-d).toFixed(2)).join('，'), gl = new Proxy({}, { get: () => () => {} }), stage = o => ({ gl, W: { u: {} }, gunMesh: {}, hands(L) { this.L = [...L]; }, ...o });

test('23 把枪：站着、开镜、跑，手和袖子都不陷进枪里，三根手指都贴着握把', () => {
  const vm = new X.Viewmodel(), bad = []; for (const w of X.WEAPONS) {
    const G = X.buildGun(w, X.OPTICS[1]), P = points(solidOf(G)), R = stage({ blade: { arm: {} } }), worst = {}, near = {}; G.dual = !!w.dual; G.hold = X.gripsOf(w); vm.show = null; for (const [z, sp] of [[0, 0], [1, 0], [0, 1]]) {
      vm.z = z; vm.sp = sp; vm.dr = 0; for (const s of w.dual ? [1, -1] : [1]) { const M = vm.matrix(new Float32Array(16), G, s); vm.arms(R, M, s); R.L.forEach((h, i) => probe(P, M, h, (k, d) => { const n = (i || s < 0 ? '左' : '右') + k; if (d < -MAX && d < (worst[n] ?? 0)) worst[n] = d; if (!i && s > 0) near[k] = Math.min(near[k] ?? 9, d); })); }
    } if (Object.keys(worst).length) bad.push(w.n + '：' + said(worst)); for (const k of FINGER.slice(1, 4)) if (near[k] > MAX) bad.push(`${w.n}：${k}悬空 ${near[k].toFixed(2)}`);
  } assert.deepEqual(bad, []);
});
test('每把枪、每款自带的皮肤：两只手的大拇指都贴着枪面，不悬空；自己导入的皮肤外形不一样，也会贴上去', () => {
  const bad = [], thumb = (w, who) => { const G = X.buildGun(w, X.OPTICS[0]), h = X.gripsOf(w); for (const k of ['r', 'l']) { if (!h[k]) continue; const I = X.inv34(h[k].G), tip = X.blob([X.boneSeg(X.bonesOf(h[k].pose), 4)[2]], .07), all = X.blob(X.boneSeg(X.bonesOf(h[k].pose), 4), .07); let near = 9, deep = 9; for (const [x, y, z] of points(solidOf(G))) { const q = X.on34(I, k === 'l' ? -x : x, y, z); if (Math.hypot(...q) > 8) continue; near = Math.min(near, tip(...q)); deep = Math.min(deep, all(...q)); } if (near > .16 || deep < -MAX) bad.push(`${who} ${k === 'l' ? '左' : '右'}手拇指：最近 ${near.toFixed(2)}，最深 ${(-deep).toFixed(2)}`); } };
  for (const w of X.WEAPONS) thumb(w, w.n); for (const f of readdirSync(new URL('../skins/', import.meta.url))) { const s = X.vetSkin(readFileSync(new URL('../skins/' + f, import.meta.url), 'utf8')).skin, id = f.slice(0, -5); assert.ok(X.GRIPS[id], f + ' 还没算握法：node kit/grips.mjs'); X.WORN[s.gun] = { id, ...s }; thumb(X.WBYID[s.gun], s.name); delete X.WORN[s.gun]; }
  for (const x of [1.35, 1.7]) { X.WORN.r301 = { id: 'my-x', gun: 'r301', colors: {}, effects: {}, motion: {}, parts: [...X.MODELS.r301.parts, { type: 'box', color: 'dark', from: [-x, -1.6, 8], to: [-.9, .6, 17] }] }; const old = JSON.stringify(X.GRIPS.r301); thumb(X.WBYID.r301, `护木加宽到 ${x}`); assert.equal(JSON.stringify(X.GRIPS.r301), old); delete X.WORN.r301; } assert.deepEqual(bad, []);
});
test('23 把枪：掏出来的时候，左手搭上护木不从枪里穿过去；打完一枪上膛时手也不陷进去', () => {
  const bad = []; for (const w of X.WEAPONS) {
    const G = X.buildGun(w, X.OPTICS[1]), P = points(solidOf(G, 'lever', 'mag', ...(w.cyc ? ['bolt'] : []))), R = stage({ blade: { arm: {} } }), vm = new X.Viewmodel(), g = new X.Game(X.S_DEF, { ...X.T_DEF, weapon: w.id, weapon2: w.id === 'r301' ? 'r99' : 'r301' }, X.cleanSpec({ ...X.SPEC0, time: 0, goal: 0, groups: [{ ai: 'still', pts: [[30, 100]] }] }), 7), worst = {}; G.dual = !!w.dual; G.hold = X.gripsOf(w); vm.show = null; vm.dr = 1; let up = 0;
    const n = Math.max(150, 90 + (w.cyc ? (w.cyc[0] + w.cyc[1]) * 60 : 0)); for (let i = 0; i < n; i++) { g.update(1 / 60, { lx: 0, ly: 0, rx: 0, ry: 0, fire: i >= 75 && i < 78, ads: false, pad: true }); vm.update(1 / 60, g, 0, 0); up = Math.max(up, vm.off[4]); if (i % 3 || Math.abs(vm.off[4]) + Math.abs(vm.off[1]) + Math.abs(vm.cyc[4]) < .3 || vm.off[1] < -9) continue; for (const s of w.dual ? [1, -1] : [1]) { const M = vm.matrix(new Float32Array(16), G, s); assert.ok(M.every(Number.isFinite)); vm.arms(R, M, s); R.L.forEach((h, j) => probe(P, M, h, (k, d) => { const n = (j || s < 0 ? '左' : '右') + k; if (d < -MAX - .06 && d < (worst[n] ?? 0)) worst[n] = d; })); } }
    if (Object.keys(worst).length) bad.push(w.n + '：' + said(worst)); if (!(up > 5)) bad.push(w.n + ' 没有往上带一下'); if (Math.max(...vm.off.map(Math.abs)) > .01) bad.push(w.n + ' 掏完没有回到原位 ' + [...vm.off]);
  } assert.deepEqual(bad, []);
});
for (const { id, n, c } of X.HEIRS.filter(h => X.HOLD[h.id])) test(n + '：待机、三下连击、检视、小动作、掏出、冲刺、停下，两只手都不陷进去', () => {
  const m = new X.Mesh(), info = X.BUILD[id](m, ...c.map(X.hex)), P = points(m.v), B = { item: {}, arm: {}, parts: {}, info, fit: X.holdOf(id), glow: [1, 1, 1] }, R = stage({ blade: B }), vm = new X.Viewmodel(), b = vm.mel, g = new X.Game(X.S_DEF, X.T_DEF, X.cleanSpec({ ...X.SPEC0, time: 0, goal: 0, groups: [{ ai: 'still', pts: [[30, 100]] }] }), 7), bad = [], near = {}; for (const p in X.PIECES[id]) B.parts[p] = {}; b.id = id; b.fit = B.fit; g.away = true;
  const step = f => { g.update(1 / 30, { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true, ...f }); g.away = true; vm.update(1 / 30, g, 0, 0); }, run = (name, sec, f, start) => {
    start?.(); const worst = {}, at = {}; for (let i = 0; i < sec * 30; i++) { step(f && f(i)); if (!b.on) continue; b.draw(R, false); if (b.gone) continue; const L = R.L; for (const s of b.two ? [0, 1] : [0]) for (const h of b.two ? [L.find(q => q === b.H[s])] : L) { if (!h) continue; const w = h === b.H[0] ? '右' : '左'; probe(P, b.I[s], h, (k, d) => { if (d < -MAX && d < (worst[w + k] ?? 0)) { worst[w + k] = d; at[w + k] = b.t; } if (name === '待机' && h === b.H[0]) near[k] = Math.min(near[k] ?? 9, d); }); } }
    if (Object.keys(worst).length) bad.push(`${name}：${said(worst)}（${Object.values(at).map(v => v.toFixed(2)).join('、')} 秒）`);
  };
  for (let i = 0; i < 45; i++) step(); run('待机', .3); for (let i = 0; i < 3; i++) run(`第 ${i + 1} 下`, .75, null, () => b.play('hit', i)); run('检视', 4.3, null, () => b.play('look')); run('小动作', 1.3, null, () => b.play('fid')); run('掏出', .8, null, () => b.play('draw')); run('冲刺', 1, i => ({ ly: 1, sprintHit: !i })); run('停下', .8);
  for (const k of FINGER.slice(1, 4)) if (!(near[k] < MAX)) bad.push(`${k}悬空 ${near[k]}`); assert.deepEqual(bad, []);
});
test('皮肤：每个点的权重加起来是 1，摆成原始姿势时形状不变，贴图坐标在画布里面', () => {
  const { V, Q } = X.skinMesh(), n = V.length / 18; assert.ok(n > 5000 && n < 20000 && Q.length / 3 < 40000, `${n} 个点`); for (let i = 0; i < Q.length; i++) assert.ok(Q[i] < n);
  for (let i = 0; i < n; i++) { const o = i * 18, s = V[o + 13] + V[o + 14] + V[o + 15] + V[o + 16]; assert.ok(Math.abs(s - 1) < 1e-3 && V[o + 17] >= .39 && V[o + 17] <= 1.001); for (let j = 9; j < 13; j++) assert.ok(V[o + j] >= 0 && V[o + j] < 17); assert.ok(V[o + 6] > -2.5 && V[o + 6] < 3.9 && V[o + 7] > -4.8 && V[o + 7] < 6, `贴图 ${V[o + 6]} ${V[o + 7]}`); }
});
test('手套的数据：名字不重复、颜色都写对、存坏了能恢复', () => {
  const C = /^#[0-9a-f]{6}$/; assert.equal(new Set(X.GLOVES.map(g => g.id)).size, X.GLOVES.length); assert.equal(new Set(X.GLOVES.map(g => g.n)).size, X.GLOVES.length); for (const g of X.GLOVES) { const q = X.gloveOf(g.id, X.OWN); assert.equal(q.c.length, 9, g.n); for (const c of q.c) assert.match(c, C, g.n); assert.ok(X.CLOTHS.some(k => k[0] === q.pat), g.n); if (g.c) { const o = X.ownOf(g); assert.equal(o.length, 4); for (const c of X.gloveOf('own', o).c) assert.match(c, C); } }
  const d = X.cleanS({}); assert.equal(d.glove, 'tac'); assert.deepEqual(d.own, X.OWN); const e = X.cleanS({ glove: 'constructor', own: ['nope', 'red', '#ABCDEF', 5] }); assert.equal(e.glove, 'tac'); assert.deepEqual(e.own, [X.OWN[0], X.OWN[1], '#abcdef', X.OWN[3]], '坏的那几格用默认，好的留着'); const f = X.cleanS({ glove: 'own', own: ['maze', 'red', '#ABCDEF', '#010203'] }); assert.equal(f.glove, 'own'); assert.deepEqual(f.own, ['maze', X.OWN[1], '#abcdef', '#010203']);
});
