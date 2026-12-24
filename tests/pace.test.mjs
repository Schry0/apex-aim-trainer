// 单元测试：量显示器的刷新率、数帧数、隔帧画、帧率不够时自动降清晰度。node --test tests/pace.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const { Pace, HZ, SHARP } = new Function(readFileSync(new URL('../src/pace.js', import.meta.url), 'utf8') + ';return{Pace,HZ,SHARP}')();
const rng = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
// 模拟一台显示器：每次刷新调一次 tick。画一帧要 cost(清晰度) 毫秒，显卡积压超过一次刷新时，浏览器这次就不叫网页画
const screen = (P, hz, sec, { t0 = 1000, grid = 0, drop = 0, cost = () => 0, play = false, div = 1, px = 2, tune = false, seed = 1 } = {}) => {
  const r = rng(seed), T = 1000 / hz, fps = [], q = v => (grid ? Math.floor(v / grid) * grid : v), n = Math.round(sec * hz); let t = t0, late = 0;
  for (let i = 0; i < n; i++, t = t0 + i * T) { late = Math.max(0, late - T); if (late > T || r() < drop) continue; P.tick(q(t), play); if (P.skip(div)) continue; if (!P.blind) late += cost(P.q); if (P.count(q(t))) { fps.push(P.fps); if (tune) P.tune(P.hz / div, px); } } return { t, fps };
};
test('量刷新率：60 到 540 赫兹都量得准，时间被取整、中间掉帧也不受影响', () => {
  for (const hz of HZ) for (const grid of [0, .1, 1]) for (const drop of [0, .12]) { const P = new Pace(); P.measure(1200); screen(P, hz, 1.6, { grid, drop, seed: hz }); assert.equal(P.hz, hz, `${hz} 赫兹，取整 ${grid}，掉帧 ${drop}`); assert.equal(P.probe, null); }
  for (const [real, want] of [[59.94, 60], [143.86, 144], [119.88, 120], [239.76, 240], [164.8, 165]]) { const P = new Pace(); P.measure(0); screen(P, real, 1); assert.equal(P.hz, want); }
  const P = new Pace(); P.measure(0); screen(P, 110, 1); assert.equal(P.hz, 110, '不常见的刷新率照实显示');
});
test('量刷新率时不画画面，所以显卡再忙也量得准；对局中不量，打完再量', () => {
  const P = new Pace(); P.measure(0); screen(P, 240, 2, { cost: () => 11 }); assert.equal(P.hz, 240); assert.ok(P.fps < 110 && P.fps > 80, `每帧要 11 毫秒，实际 ${P.fps} 帧`);
  const Q = new Pace(); Q.measure(1100); const a = screen(Q, 144, 2, { play: true }); assert.ok(Q.probe, '对局中一直往后推'); assert.equal(Q.blind, false); screen(Q, 144, 1, { t0: a.t }); assert.equal(Q.probe, null); assert.equal(Q.hz, 144);
  const R = new Pace(); screen(R, 165, 1.2, { play: true }); assert.equal(R.hz, 165, '还没量就开局，也能从对局里看出来');
});
test('帧数：跟着显示器走；隔几次画一帧时间隔均匀；切走再回来的那半秒不算', () => {
  for (const hz of [60, 120, 144, 240, 360]) { const P = new Pace(), { fps } = screen(P, hz, 3); assert.ok(fps.length >= 4); for (const f of fps) assert.ok(Math.abs(f - hz) <= 2, `${hz} 赫兹数出来 ${f}`); }
  for (const [hz, div] of [[144, 2], [240, 2], [240, 4], [144, 3]]) { const P = new Pace(); let last = 0; const gap = new Set(); for (let i = 1; i < 200; i++) if (!P.skip(div)) { if (last) gap.add(i - last); last = i; } assert.deepEqual([...gap], [div], `${hz}/${div}`); const Q = new Pace(), { fps } = screen(Q, hz, 3, { div }); assert.ok(Math.abs(fps.at(-1) - hz / div) <= 2); }
  const P = new Pace(), a = screen(P, 120, 1.7); const { fps } = screen(P, 120, 1.7, { t0: a.t + 60000 }); assert.ok(fps.every(f => Math.abs(f - 120) <= 2), String(fps));
});
test('显卡跟不上：一档一档降清晰度，直到跟上，然后不再动', () => {
  for (const [hz, full] of [[144, 9], [240, 7], [120, 14], [60, 24]]) {
    const P = new Pace(); P.hz = hz; const { fps } = screen(P, hz, 14, { play: true, tune: true, cost: q => full * q * q }); const need = SHARP.findIndex(q => full * q * q <= 1000 / hz); assert.ok(P.lv > 0 && P.lv <= need, `${hz} 赫兹降到第 ${P.lv} 档，算出来要 ${need} 档`); assert.ok(fps.slice(-4).every(f => f >= hz * .88), `${hz} 赫兹最后 ${fps.slice(-4)}`);
  }
  const P = new Pace(); P.hz = 144; screen(P, 144, 10, { play: true, tune: true, cost: () => 3 }); assert.equal(P.lv, 0, '跟得上就不动');
});
test('不是显卡的问题：降了没用就改回来，不再试；画面已经很糊时也不降；换窗口大小后重新来', () => {
  const P = new Pace(); P.hz = 144; screen(P, 144, 12, { play: true, tune: true, cost: () => 11 }); assert.deepEqual([P.lv, P.stuck], [0, true]); P.reset(); assert.deepEqual([P.lv, P.stuck, P.q], [0, false, 1]);
  const Q = new Pace(); Q.hz = 144; screen(Q, 144, 12, { play: true, tune: true, px: .6, cost: q => 40 * q * q }); assert.equal(Q.lv, 0); const R = new Pace(); R.hz = 144; screen(R, 144, 12, { play: true, tune: true, px: 1, cost: q => 60 * q * q }); assert.equal(R.q, .6, '一倍屏最多降到六成');
});
// ── 解放帧率的循环：假的时钟、消息和定时器，一步一步走 ──
const loop = (cap, { late = 0, cost = .6 } = {}) => {
  let now = 0, frames = 0, sleeps = 0, due = 0, stop = false, q = []; const at = (t, f) => { q.push([t, f]); q.sort((a, b) => a[0] - b[0]); };
  const P = new Function('performance', 'setTimeout', 'MessageChannel', 'navigator', 'matchMedia', readFileSync(new URL('../src/pace.js', import.meta.url), 'utf8') + ';return Pump')({ now: () => now }, (f, ms) => { sleeps++; at(now + ms + late, f); }, class { constructor() { this.port1 = {}; this.port2 = { postMessage: () => at(now + .02, () => this.port1.onmessage()) }; } }, {}, () => ({}));
  const gap = 1000 / cap, p = new P(() => { if (stop) return -1; const left = due - now; if (left > .05) return Math.min(left, gap); due = left < -gap ? now + gap : due + gap; now += cost; frames++; return 0; }); p.start(); p.start();
  const go = until => { while (q.length && now < until) { const [t, f] = q.shift(); now = Math.max(now, t); f(); } }; go(3000); const n = frames, s = sleeps; go(4000); const last = frames - n; stop = true; go(5000); return { fps: last, sleeps: sleeps - s, on: p.on, left: q.length };
};
test('解放帧率：到上限就等着，不多不少；定时器准的时候会睡一会儿省电', () => { for (const cap of [120, 144, 240, 300]) { const r = loop(cap); assert.ok(Math.abs(r.fps - cap) <= 2, `${cap} → ${r.fps}`); assert.ok(r.sleeps > cap * .8, '睡了 ' + r.sleeps); } assert.ok(Math.abs(loop(500, { cost: .3 }).fps - 500) <= 4); });
test('解放帧率：定时器总是叫晚的电脑，发现以后就不用它，帧数照样稳', () => { for (const cap of [120, 300]) { const r = loop(cap, { late: 4 }); assert.ok(Math.abs(r.fps - cap) <= 2, `${cap} → ${r.fps}`); assert.equal(r.sleeps, 0); } });
test('解放帧率：画得比上限慢就一帧接一帧，不追着补；说停就停，不留东西', () => { const r = loop(300, { cost: 8 }); assert.ok(r.fps > 118 && r.fps < 126, String(r.fps)); assert.equal(r.on, false); assert.equal(r.left, 0); });
