// 回报率：不管一次来一条还是好几条，算出来都是设备真正的速度；停一下再动不受影响；键盘从两次变化隔多久推算。node --test tests/rate.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const X = new Function(readFileSync(new URL('../src/rate.js', import.meta.url), 'utf8') + ';return{Meter,keyRate,gradeOf,GRADES}')(), near = (a, b, e, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a}，应该是 ${b}`);
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
test('125 到 8000 次：一条一条来、每帧并成一包来，都算得准', () => {
  for (const hz of X.GRADES) for (const frame of [0, 1000 / 144, 1000 / 60]) { const M = new X.Meter(); if (!frame) for (let i = 0; i < hz * 2; i++) M.add(i * 1000 / hz); else for (let i = 1, n = 0; i * frame < 2000; i++) { const all = Math.floor(i * frame * hz / 1000); M.add(i * frame, all - n); n = all; } near(M.hz, hz, hz * .03, `${hz} 每帧 ${frame}`); near(M.avg, hz, hz * .03, '平均'); assert.equal(X.gradeOf(M.avg), hz); assert.ok(M.top >= M.hz * .99 && M.top < hz * 1.06); }
});
test('停下来：现在的数留着，平均不会被拉低；再动起来重新算', () => {
  const M = new X.Meter(); for (let t = 0; t < 1000; t++) M.add(t); assert.ok(M.live(1050)); assert.ok(!M.live(1300)); const a = M.avg; for (let t = 5000; t < 6000; t++) M.add(t); near(M.avg, a, 5, '停的那几秒不算'); near(M.hz, 1000, 10); M.tick(0); M.tick(30); M.tick(70); assert.equal(M.line.length, 2, '曲线 60 毫秒一个点'); M.clear(); assert.deepEqual([M.hz, M.avg, M.top, M.line.length], [0, 0, 0, 0]); assert.equal(X.gradeOf(700), 0, '不像任何一档就不说');
});
test('键盘：好几个键乱按，隔的时间总是一格的整数倍，看得出是哪一档；按得少、没有规律就不说', () => {
  const mash = (hz, n = 60, jit = .08) => { const p = 1000 / hz, D = []; for (let i = 0; i < n; i++) { D.push(Math.max(0, Math.ceil(rnd() * 24 / p) * p + (rnd() - .5) * 2 * jit)); if (rnd() < .3) D.push(rnd() * .2); } return D; };          // 同一份报告里的两个键几乎同时到，要去掉
  for (const hz of [125, 250, 500, 1000]) for (let k = 0; k < 20; k++) assert.equal(X.keyRate(mash(hz)), hz, hz + ' 次'); assert.equal(X.keyRate(mash(1000, 8)), 0, '按得太少'); let wrong = 0; for (let k = 0; k < 40; k++) { const D = Array.from({ length: 60 }, () => rnd() * 24); if (X.keyRate(D)) wrong++; } assert.ok(wrong <= 2, '没有规律的，不乱说 ' + wrong);
});
