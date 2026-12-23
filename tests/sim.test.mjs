// 数值测试：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = ['data', 'spec', 'sim'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const X = new Function(src + ';return{SENS,CURVES,WEAPONS,WBYID,OPTICS,RECOIL,BUILTIN,SAMPLES,GROUP0,SPEC0,cleanSpec,packSpec,unpackCode,resolveSens,Look,Recoil,Gun,Game,Target,recoilPath,ttk,zoomScale,vfov,fovScale,makeRng,rofOf,M,wrap180}')();
export const S0 = { sensMode: 'num', look: 4, ads: 3, curve: 0, dzLook: 1, dzMove: 1, perOptic: false, adsLv: [3, 3, 3, 3], bugBase: 1, bugMul: [[3.2, 3.2, 3.2, 3.2], [1.8, 1.8, 1.8, 1.8], [1, 1, 1, 1]], bugExtra: true, alc: { yaw: 160, pitch: 120, exYaw: 220, exPitch: 0, time: 33, delay: 0, aYaw: 110, aPitch: 75, aExYaw: 30, aExPitch: 30, aTime: 100, aDelay: 25, curve: 10, dz: 15, outer: 2, aa: true, perOptic: false, mul: [1, 1, 1, 1] }, aaPreset: 0, aaCustom: 30, aaSlow: true, aaRot: true, aaWide: false, smoothRecoil: 0, invX: false, invY: false, mouseAds: 1, autoSprint: false, crouchToggle: false, autoReload: true, fov: 110 };
const T0 = { weapon: 'r301', weapon2: 'wingman', optic: 1, optic2: 1, lvl: 3, shield: 3, infinite: false };
const I0 = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true };
const spec = o => X.cleanSpec({ ...X.SPEC0, time: 0, goal: 0, ...o });
const far = [{ ...X.GROUP0, ai: 'still', pts: [[30, 100]] }];
const game = (S = {}, T = {}, sp = { groups: far }, seed = 7) => new X.Game({ ...S0, ...S }, { ...T0, ...T }, spec(sp), seed);
const run = (g, sec, inp = {}, fps = 240) => { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) { const h = i === 0 ? inp : Object.fromEntries(Object.entries(inp).filter(([k]) => !k.endsWith('Hit'))); g.update(1 / fps, { ...I0, ...h }); } return g; };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} 期望 ${b} ±${tol}，实际 ${a}`);

test('bug 灵敏度：开镜转速 = 档位底数 × 倍率', () => {
  const v = (base, mul, extra = true) => { const m = X.resolveSens({ ...S0, sensMode: 'bug', bugBase: base, bugMul: [[mul], [mul], [mul]].map(a => [a[0], a[0], a[0], a[0]]), bugExtra: extra }, X.OPTICS[1]).ads.map(x => +x.toFixed(3)); return m; };
  assert.deepEqual(v(1, 3.2).slice(0, 3), [112, 112, 64]); assert.deepEqual(v(1, 3.3).slice(0, 3), [115.5, 115.5, 66]); assert.deepEqual(v(1, 3).slice(0, 2), [105, 105]);
  assert.deepEqual(v(1, 3.2, false).slice(0, 3), [112, 112, 20]); assert.deepEqual(v(2, 1.8).slice(0, 4), [108, 90, 63, 63]); assert.deepEqual(v(3, 1).slice(0, 4), [110, 75, 30, 30]);
  assert.deepEqual(X.resolveSens({ ...S0, sensMode: 'bug', bugBase: 3 }, X.OPTICS[1]).ads, X.resolveSens({ ...S0, ads: 3 }, X.OPTICS[1]).ads);
});
test('实际转过的角度：41bug 3.2 与 3.3，线性曲线，摇杆推满横向', () => {
  for (const [mul, rate, ex] of [[3.2, 112, 64], [3.3, 115.5, 66]]) {
    const g = game({ sensMode: 'bug', curve: 4, bugMul: [[mul, mul, mul, mul], [1, 1, 1, 1], [1, 1, 1, 1]] }); run(g, 1, { ads: true }); const y0 = g.pl.yaw; run(g, 1, { ads: true, rx: 1 });
    // 延迟 0.05 秒后，额外转速在 0.5 秒内升满：1 秒内的积分 = 额外 × (0.25 + 0.45)
    near(X.wrap180(g.pl.yaw - y0), rate + ex * .7, .6, `倍率 ${mul}`);
    const h = game({ sensMode: 'bug', curve: 4, bugMul: [[mul, mul, mul, mul], [1, 1, 1, 1], [1, 1, 1, 1]] }); run(h, 1, { ads: true }); const p0 = h.pl.pitch; run(h, .4, { ads: true, ry: 1 }); near(h.pl.pitch - p0, rate * .4, .3, '上下');
  }
});
test('1–8 档腰射与开镜转速、线性/传统曲线、死区', () => {
  for (let lv = 1; lv <= 8; lv++) { const a = X.SENS.hip[lv - 1], g = game({ look: lv }); run(g, .5); g.pl.yaw = 0; run(g, .02, { rx: .5 }); const t = (.5 - .15) / (1 - .02 - .15); near(g.look.yaw, a[0] * t * t, .01, `视角 ${lv}`); }
  const g = game({ curve: 4, dzLook: 0 }); run(g, .1, { rx: .49 }); near(g.look.yaw, 240 * .5, .01, '线性半推'); run(g, .1, { rx: .1 }); near(g.look.yaw, 240 * .1 / .98, .01, '无死区小幅'); const h = game(); run(h, .1, { rx: .149 }); assert.equal(h.look.yaw, 0);
});
test('射速：30 / 60 / 144 帧都等于标称射速', () => {
  for (const w of X.WEAPONS.filter(w => w.mode === 'auto')) for (const fps of [30, 60, 144]) {
    const g = game({}, { weapon: w.id, infinite: true }); g.slots[0].magMax = g.slots[0].ammo = 1e6; run(g, 1.5, { ads: true }, fps); if (w.spin) run(g, w.spin + .01, { ads: true, fire: true }, fps); const s0 = g.st.shots; run(g, 10, { ads: true, fire: true }, fps); near(g.st.shots - s0, 10 * X.rofOf(w, 3), 1.01, `${w.n} @${fps}`);
  }
});
test('松开再按：两发间隔不会短于射速间隔', () => {
  const g = game(); run(g, 1.2, { ads: true }); const at = []; const o = g.shoot.bind(g); g.shoot = x => { at.push(g.now); o(x); };
  for (let i = 0; i < 40; i++) { run(g, .02 + (i % 7) * .009, { ads: true, fire: true }); run(g, .015 + (i % 5) * .02, { ads: true }); }
  let min = 9; for (let i = 1; i < at.length; i++) min = Math.min(min, at[i] - at[i - 1]); assert.ok(at.length > 20 && min > 1 / 13.5 - .0045, `最短间隔 ${min}`);
});
test('点射武器与半自动', () => {
  const h = game({}, { weapon: 'hemlok' }); run(h, 1.2, { ads: true }); run(h, .3, { ads: true, fire: true }); assert.equal(h.st.shots, 3);
  const w = game({}, { weapon: 'wingman' }); run(w, 1.2, { ads: true }); run(w, 1, { ads: true, fire: true }); assert.equal(w.st.shots, 1, '按住不连发');
  const n = game({}, { weapon: 'nemesis' }); run(n, 1.2, { ads: true }); run(n, 2.2, { ads: true, fire: true }); assert.ok(n.st.shots >= 20 && n.st.shots <= 28, `复仇 2.2 秒 ${n.st.shots} 发`);
});
test('击杀用时表（紫甲 200 血，全身命中）', () => {
  const t = Object.fromEntries(X.WEAPONS.map(w => [w.id, X.ttk(w, 200, false)])); assert.deepEqual(t.r301, [14, 13 / 13.5]); assert.deepEqual(t.r99, [17, 16 / 18]); assert.deepEqual(t.flatline, [10, 9 / 10]); assert.deepEqual(t.wingman, [5, 4 / 2.8]); assert.equal(t.hemlok[0], 10);
});
test('后坐力：不压会上跳，停火会回正；平滑后坐力让反向输入更省力', () => {
  for (const w of X.WEAPONS.filter(w => X.RECOIL[w.id].pat)) {
    const g = game({}, { weapon: w.id, lvl: 3 }); g.recoil.rnd = () => 0; run(g, 1.3, { ads: true }); let n = 0, worst = 0; const path = X.recoilPath(w, 3, w.mag[3] + 1);
    if (w.spin) run(g, w.spin, { ads: true, fire: true }); g.recoil.reset(); g.st.shots = 0; g.gun.ammo = w.mag[3]; const o = g.shoot.bind(g); g.shoot = x => { if (w.mode === 'auto') worst = Math.max(worst, Math.hypot(g.recoil.y - path[n][0], g.recoil.p - path[n][1])); n++; o(x); };
    if (w.mode !== 'semi') { let c = 0; while (g.gun.ammo && c++ < 3000) g.update(1 / 240, { ...I0, ads: true, fire: true }); } const top = g.view.pitch; run(g, 2.6, { ads: true }); const end = Math.hypot(g.view.pitch, X.wrap180(g.view.yaw));
    if (w.mode === 'auto') console.log(`   ${w.s} ${n} 发上跳 ${top.toFixed(1)}°，与图案最大偏差 ${worst.toFixed(2)}°，回正后残留 ${end.toFixed(2)}°`); assert.ok(worst < .45, `${w.s} 偏差 ${worst}`); assert.ok(end < .3, `${w.s} 残留 ${end}`);
  }
  const need = m => { let best = 9, at = 0; for (let k = 0; k <= 60; k += 2) { const g = game({ smoothRecoil: m, curve: 4, dzLook: 0 }, { weapon: 'r301' }); run(g, 1.2, { ads: true }); let e = 0, n = 0; for (let i = 0; i < 480 && g.gun.ammo; i++) { g.update(1 / 240, { ...I0, ads: true, fire: true, ry: -k / 1000 }); e += Math.abs(g.view.pitch); n++; } if (e / n < best) { best = e / n; at = k; } } return at; };
  const a = need(0), b = need(2); console.log(`   稳住 R-301 需要的摇杆下拉：无平滑 ${a / 10}%，平滑 ×3 ${b / 10}%`); assert.ok(b < a * .5);
});
test('弹着图案的左右方向：R-301 先右后左，平行偏左，RE-45 一路偏右', () => { const p = (id, n) => X.recoilPath(X.WBYID[id], 0, n); assert.ok(p('re45', 20)[19][0] > 1); assert.ok(p('flatline', 20)[19][0] < -.3); assert.ok(p('r301', 11)[10][0] > .2); assert.ok(p('r301', 11)[10][1] > 1); });
test('扩散：圆盘内均匀，开镜站立 AR 为 0', () => {
  const g = game({}, { weapon: 'r301' }); run(g, 1); const a = []; const y = g.view.yaw; for (let i = 0; i < 4000; i++) { g.spawn(g.gun, 5, 0, 0, i); const s = g.shots.pop(); a.push(Math.hypot(X.wrap180(Math.atan2(s.vx, -s.vz) * 180 / Math.PI - y), Math.asin(s.vy / Math.hypot(s.vx, s.vy, s.vz)) * 180 / Math.PI)); }
  const inner = a.filter(r => r < 5 / Math.SQRT2).length / a.length; near(inner, .5, .04, '半面积内比例'); assert.ok(Math.max(...a) < 5.2); run(g, 1, { ads: true }); assert.equal(g.gun.spread(g.pl), 0);
});
test('辅助瞄准：旋转辅助只跟上强度比例，没有摇杆输入就没有，4 倍镜没有', () => {
  const mk = (S, T, inp) => { const g = game({ dzMove: 0, aaSlow: false, ...S }, { optic: 1, ...T }, { walk: false, groups: [{ ...X.GROUP0, ai: 'patrol', near: 12, far: 12, span: 20 }] }); run(g, .6, { ads: true }); const t = g.targets[0]; let s = 0, n = 0; for (let i = 0; i < 40; i++) { g.pl.yaw = Math.atan2(t.x, -t.z) * 180 / Math.PI; g.pl.pitch = -2; const y = g.pl.yaw, a = Math.atan2(t.x, -t.z); g.update(1 / 240, { ...I0, ads: true, ...inp }); s += X.wrap180(g.pl.yaw - y); n += (Math.atan2(t.x, -t.z) - a) * 180 / Math.PI; } return s / n; };
  near(mk({ aaPreset: 0 }, {}, { lx: .1 }), .3, .01, 'PC 0.3'); near(mk({ aaPreset: 1 }, {}, { lx: .1 }), .6, .01, '主机 0.6'); for (const v of [mk({ aaPreset: 1 }, {}, {}), mk({ aaPreset: 1 }, { optic: 4 }, { lx: .1 }), mk({ aaPreset: 5 }, {}, { lx: .1 })]) near(v, 0, 1e-9);
});
test('移动速度：走 / 开镜 / 冲刺 / 蹲 / 跳跃高度', () => {
  const v = (inp, S) => { const g = game(S); run(g, 1.5, inp); return Math.hypot(g.pl.vx, g.pl.vz); };
  near(v({ lx: 1 }), 173.5, 1); near(v({ lx: 1, ads: true }), 173.5 * .5, 1); near(v({ ly: 1 }, { autoSprint: true }), 260, 2); near(v({ lx: 1, crouch: true }), 80, 1);
  const g = game(); let top = 0, t = 0; g.update(1 / 240, { ...I0, jumpHit: true }); while (!g.pl.ground && t < 2) { g.update(1 / 240, I0); t += 1 / 240; top = Math.max(top, g.pl.y); } near(top, 56, 1.5, '跳跃高度'); near(t, .773, .02, '滞空');
});
test('换弹、空仓、无限弹药', () => {
  const g = game({}, { weapon: 'r301' }); run(g, 1); run(g, .5, { fire: true }); const left = g.gun.ammo; run(g, 2.2, { reloadHit: true }); assert.ok(left < 31 && g.gun.ammo === 31); const h = game({}, { weapon: 'mastiff' }); run(h, 1.2); h.gun.ammo = 2; run(h, .95, { reloadHit: true }); assert.equal(h.gun.ammo, 3); run(h, 2); assert.equal(h.gun.ammo, 5);
});
test('全部自带项目和示例：随机操作跑完全程，不出错、不越界、结果合理', () => {
  const list = [...X.BUILTIN.map(b => [b.n, b.make({ d: b.dist?.[2], dur: 40, diff: 3, shield: 3, rangeMove: true, fireback: true })]), ...X.SAMPLES.map(s => [s.name, s])];
  for (const [n, sp] of list) {
    const g = new X.Game(S0, { ...T0, infinite: true }, X.cleanSpec(sp), 5), r = X.makeRng(9); let inp = { ...I0 }, spawned = 0, moved = 0; const px = g.targets.map(t => t.x);
    for (let i = 0; i < ((sp.time || 40) + 5) * 60 && !g.over; i++) { if (i % 25 === 0) inp = { ...I0, lx: r() * 2 - 1, ly: r() * 2 - 1, rx: (r() * 2 - 1) * .5, ry: (r() * 2 - 1) * .1, fire: r() < .7, ads: r() < .6, crouch: r() < .2, crouchHit: r() < .3, jumpHit: r() < .2 }; g.update(1 / 60, inp); g.pl.pitch *= .97; g.ev.length = 0; g.targets.forEach((t, k) => { if (Math.abs(t.x - px[k]) > 5) moved++; assert.ok(Number.isFinite(t.x + t.y + t.z + t.yaw) && Math.abs(t.x) <= 1500 && t.y > -1 && t.y < 900, `${n} 靶子 ${t.x},${t.y},${t.z}`); }); assert.ok(Number.isFinite(g.pl.x + g.pl.y + g.view.yaw + g.view.pitch), n); }
    if (sp.time) assert.ok(g.over, `${n} 没有按时结束`); assert.ok(Number.isFinite(g.score()), n); const ai = sp.groups.map(q => q.ai); if (!ai.every(a => a === 'still')) assert.ok(moved > 0, `${n} 靶子没动`);
    console.log(`   ${n}：${g.st.shots} 发，命中 ${g.st.hits}，击倒 ${g.st.kills}，停留 ${(100 * g.st.onT / g.st.aimT).toFixed(0)}%，阵亡 ${g.st.deaths}，成绩 ${g.score()}`);
  }
});
test('瞄准机器人：越准分越高；1v1 能分出胜负；近战跟枪命中率合理', () => {
  // 像人一样：看到的是一小段时间以前的目标位置，按看到的速度估计现在的位置，再推摇杆
  const bot = (sp, skill, seed, S = {}) => {
    const g = new X.Game({ ...S0, sensMode: 'bug', curve: 4, smoothRecoil: 1, ...S }, { ...T0, weapon: 'r301', infinite: true }, X.cleanSpec(sp), seed), r = X.makeRng(seed + 1), c = v => Math.max(-1, Math.min(1, v)); let seen = [], nx = 0, ny = 0;
    const ang = t => [Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) * 180 / Math.PI, Math.atan2(t.y + (t.kind === 'man' ? 46 - 18 * t.crouch : 0) - g.pl.y - g.pl.eye, Math.hypot(t.x - g.pl.x, t.z - g.pl.z)) * 180 / Math.PI];
    while (!g.over && g.now < 90) {
      const t = g.targets.filter(t => t.alive).sort((a, b) => Math.abs(X.wrap180(ang(a)[0] - g.view.yaw)) - Math.abs(X.wrap180(ang(b)[0] - g.view.yaw)))[0]; let ex = 0, ey = 0;
      if (t) { if (seen.t !== t.born) { seen = []; seen.t = t.born; } seen.push(ang(t)); const L = skill.lag, k = seen.length - 1 - L; if (k > 4) { const v = [0, 1].map(i => X.wrap180(seen[k][i] - seen[k - 4][i]) / 4); ex = X.wrap180(seen[k][0] + v[0] * L * .8 - g.view.yaw); ey = seen[k][1] + v[1] * L * .5 - g.view.pitch; } } else seen = [];
      nx += (r() - .5) * skill.n - nx * .08; ny += (r() - .5) * skill.n - ny * .08;
      g.update(1 / 60, { ...I0, ads: true, fire: Math.abs(ex) < 5 && Math.abs(ey) < 6 && seen.length > skill.lag + 5, rx: c(ex * skill.k + nx), ry: c(ey * skill.k + ny), lx: Math.sin(g.now * 2.3) }); g.ev.length = 0;
    } return g;
  };
  const B = Object.fromEntries(X.BUILTIN.map(b => [b.id, b])), T = { d: 8, dur: 30, diff: 1, shield: 3, fireback: true }, good = { lag: 11, k: .16, n: .05 }, bad = { lag: 18, k: .07, n: .16 };
  const avg = (skill, S) => { const l = [3, 4, 5, 6, 7, 8].map(k => bot(B.track.make(T), skill, k, S)); return [Math.round(l.reduce((q, g) => q + g.score(), 0) / l.length), l.reduce((q, g) => q + g.st.hits, 0) / l.reduce((q, g) => q + g.st.shots, 0)]; };
  const a = avg(good), b = avg(bad), n = avg(good, { aaPreset: 5 }), m = avg(good, { aaPreset: 1 }), f = v => `${v[0]}（命中 ${(100 * v[1]).toFixed(0)}%）`;
  console.log(`   近战跟枪 30 秒：熟练 ${f(a)}，生疏 ${f(b)}`); assert.ok(a[0] > b[0] * 1.5); console.log(`   同一个机器人：关辅瞄 ${f(n)}，PC 0.3 ${f(a)}，主机 0.6 ${f(m)}`); assert.ok(m[0] > a[0] && a[0] > n[0]);
  const d = bot(B.duel.make({ ...T, d: 14 }), good, 4); console.log(`   1v1：击倒 ${d.st.kills}，阵亡 ${d.st.deaths}`); assert.ok(d.st.kills > 3 && d.st.deaths > 0);
});
