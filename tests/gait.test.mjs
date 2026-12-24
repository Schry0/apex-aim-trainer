// 横移的步态，照着一段参考录像（横移的假人）量出来的数：每秒三步左右，快慢只改步子大小，几乎总有一只脚踩着，上半身和枪不跟着晃。
// 量的是 0.8 米/秒到 4.4 米/秒，还有起步、停下、换向。node --test tests/gait.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), X = new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', ORDER.slice(0, ORDER.indexOf('ui')).map(rd).join('\n') + ';return{Game,cleanSpec,cleanS,cleanT,GROUP0,SPEC0,BID,BODIES,tread}')({ addEventListener() {} }, { addEventListener() {} }, () => ({}), {}, () => {}), M = 39.37, D2 = 180 / Math.PI;
const pp = L => Math.max(...L) - Math.min(...L), mean = L => L.reduce((a, b) => a + b, 0) / L.length;
// 一个朝着玩家的人，按游戏里的加速度去追 want 给的横向速度（米/秒）
const walk = (want, sec, fps = 60, body = 'mid') => {
  const g = new X.Game(X.cleanS({}), X.cleanT({}), X.cleanSpec({ ...X.SPEC0, time: 0, groups: [{ ...X.GROUP0, ai: 'still', near: 12, far: 12, endless: true, body, fire: 1 }] }), 7), t = g.targets[0], dt = 1 / fps, out = []; g.count = 0; Object.assign(t, { yaw: 180, x: 0, vx: 0, vz: 0, aim: 1 }); t.rig.reset(t);
  for (let i = 0; i < sec * fps; i++) { const w = want(i * dt) * M, l = Math.abs(w); X.tread(t, Math.sign(w), 0, l, dt, 1, false); t.x += t.vx * dt; t.rig.step(t, dt); t.rig.solve(t); const J = t.rig.J, F = t.rig.foot, G = t.rig.F; out.push({ T: i * dt, x: t.x, v: t.vx / M, on: F.map(f => f.u < 0), foot: F.map(f => [f.x, f.y, f.z, f.a]), hip: J[1], head: J[49], gun: [J[48] + G[6] * 21 - t.x, J[49] + G[7] * 21, J[50] + G[8] * 21 - t.z], aim: Math.atan2(G[6], -G[8]) * D2, J: Float64Array.from(J), x0: t.x, leg: t.rig.leg }); } return out;
};
test('0.8 到 4.4 米/秒：每秒三步左右，不蹦，踩着的脚一点不滑，身子走多远脚就走多远', () => {
  const rows = []; for (const v of [.8, 1.5, 2.5, 3.5, 4.4]) {
    const L = walk(t => (t < .3 ? 0 : v), 5, 120).filter(o => o.T > 2.5), sec = 2.5; let n = 0, slip = 0, turn = 0; const land = [[], []]; for (let i = 1; i < L.length; i++) for (const s of [0, 1]) { const a = L[i - 1], b = L[i]; if (b.on[s] && !a.on[s]) { n++; land[s].push([b.T, b.foot[s][0]]); } if (b.on[s] && a.on[s]) { slip = Math.max(slip, Math.hypot(b.foot[s][0] - a.foot[s][0], b.foot[s][2] - a.foot[s][2])); turn = Math.max(turn, Math.abs(b.foot[s][3] - a.foot[s][3])); } }
    const rate = n / sec, ground = mean(L.map(o => (o.on[0] + o.on[1]) / 2)), air = mean(L.map(o => +(!o.on[0] && !o.on[1]))), wide = Math.max(...L.map(o => Math.abs(o.foot[0][0] - o.foot[1][0]))) / 71;
    assert.ok(rate > 2.7 && rate < 3.8, `${v} 米/秒：每秒 ${rate} 步`); assert.ok(air < (v < 3 ? .03 : .3) && ground > .34, `${v} 米/秒：两脚都离地 ${(air * 100).toFixed(0)}%`); assert.ok(slip < .02 && turn < .1, `${v} 米/秒：踩着的脚挪了 ${slip}`); assert.ok(wide < .64, `${v} 米/秒：两脚张开 ${wide.toFixed(2)} 个身高，太大`);
    // 同一只脚前后两次落地之间，脚走的距离就是身子走的距离：动作和位移对得上
    for (const l of land) for (let i = 1; i < l.length; i++) assert.ok(Math.abs((l[i][1] - l[i - 1][1]) / (l[i][0] - l[i - 1][0]) / M - v) < v * .06 + .05, `${v} 米/秒：按脚步算出来是 ${((l[i][1] - l[i - 1][1]) / (l[i][0] - l[i - 1][0]) / M).toFixed(2)}`);
    assert.ok(pp(L.map(o => o.hip)) * 2.54 < 5 && pp(L.map(o => o.head)) * 2.54 < 5, `${v} 米/秒：骨盆起伏 ${(pp(L.map(o => o.hip)) * 2.54).toFixed(1)} 厘米`); assert.ok(pp(L.map(o => o.gun[0])) * 2.54 < 1.5 && pp(L.map(o => o.gun[2])) * 2.54 < 3 && pp(L.map(o => o.aim)) < 1.5, `${v} 米/秒：枪口左右晃 ${(pp(L.map(o => o.gun[0])) * 2.54).toFixed(1)} 厘米，指向晃 ${pp(L.map(o => o.aim)).toFixed(1)} 度`); rows.push(`${v}：${rate.toFixed(1)} 步，着地 ${(ground * 100).toFixed(0)}%，骨盆 ${(pp(L.map(o => o.hip)) * 2.54).toFixed(1)} 厘米，枪口 ${(pp(L.map(o => o.gun[0])) * 2.54).toFixed(1)} 厘米`);
  } console.log('   ' + rows.join('；'));
});
test('起步、停下、换向：骨盆、头、枪口都是连着的，没有哪个关节突然跳，停下来脚收回站姿', () => {
  for (const body of X.BODIES.map(b => b.id)) for (const [n, f] of [['换向', t => (t % 2 < 1 ? 4.4 : -4.4)], ['快换向', t => (t % 1 < .5 ? 4.4 : -4.4)], ['起步停下', t => (t % 2 < 1 ? 4.4 : 0)], ['慢慢换向', t => 3.5 * Math.sin(t * 2.2)], ['0.8 来回', t => (t % 3 < 1.5 ? .8 : -.8)]]) {
    const L = walk(f, 7, 60, body); let worst = [0], hip = 0, gun = 0; for (let i = 31; i < L.length; i++) { const a = L[i - 1], b = L[i]; for (let k = 0; k < 48; k += 3) { const d = Math.hypot(b.J[k] - a.J[k] - (b.x - a.x), b.J[k + 1] - a.J[k + 1], b.J[k + 2] - a.J[k + 2]); if (d > worst[0]) worst = [d, k / 3, b.T]; } hip = Math.max(hip, Math.abs(b.hip - a.hip)); gun = Math.max(gun, Math.hypot(...b.gun.map((v, j) => v - a.gun[j]))); }
    const who = `${body} ${n}`; assert.ok(worst[0] < 9.5, `${who}：关节 ${worst[1]} 在 ${worst[2].toFixed(2)} 秒一帧跳了 ${worst[0].toFixed(1)} 英寸`); assert.ok(hip * 2.54 < 3, `${who}：骨盆一帧动了 ${(hip * 2.54).toFixed(1)} 厘米`); assert.ok(gun * 2.54 < 3.8, `${who}：枪口一帧动了 ${(gun * 2.54).toFixed(1)} 厘米`); assert.ok(pp(L.slice(60).map(o => o.hip)) * 2.54 < 11, `${who}：骨盆总共起伏 ${(pp(L.slice(60).map(o => o.hip)) * 2.54).toFixed(1)} 厘米，像在下蹲`);
  }
  const L = walk(t => (t < 2 ? 4.4 : 0), 3.4), e = L.at(-1); assert.ok(e.on[0] && e.on[1] && Math.hypot(e.foot[0][0] - e.foot[1][0], e.foot[0][2] - e.foot[1][2]) < 17, '停下来两只脚都踩着，间距正常');
});
test('近战跟枪：靶子只横移，不蹲、不跳、不滑铲；打开开关才有', () => {
  for (const diff of [0, 1, 2, 3]) for (const acts of [false, true]) { const T = X.cleanT({ diff, acts }), g = new X.Game(X.cleanS({}), T, X.cleanSpec({ ...X.BID.track.make({ ...T, d: 8 }), time: 0 }), 5), t = g.targets[0]; g.count = 0; let odd = 0; for (let i = 0; i < 60 * 40; i++) { g.update(1 / 60, { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true }); g.ev.length = 0; if (t.crouch > .05 || !t.ground || t.slide > 0) odd++; } if (!acts) assert.equal(odd, 0, `难度 ${diff} 不该蹲跳滑铲`); else if (diff) assert.ok(odd > 30, `难度 ${diff} 打开以后要有`); }
});
