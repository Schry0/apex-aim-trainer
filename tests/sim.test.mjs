// 数值测试：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const src = ['lang', 'data', 'body', 'spec', 'move', 'sim', 'beat'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const X = new Function(src + ';return{CUT,cutOf,CEE,ACCEL,AREA,polyAt,lookOut,SENS,CURVES,WEAPONS,WBYID,OPTICS,RECOIL,BUILTIN,SAMPLES,GROUP0,SPEC0,cleanSpec,packSpec,unpackCode,resolveSens,Look,Recoil,Gun,Game,Target,recoilPath,ttk,zoomScale,vfov,fovScale,fovOf,realFov,ASPECT,makeRng,rofOf,M,wrap180,mouseMul,mouseZoom,mouseCm,MOVE,CLIMB,MANTLE,HIGH,pose,stockOf,optsOf,CLS,RHYTHM,shotTimes,swayAt,swayOf,Beat,smoothOf,LIFT,MEL,CYCLE,reloadTime,RANKS,RINGS,aidOf}')();
export const S0 = { sensMode: 'num', look: 4, ads: 3, curve: 0, dzLook: 1, dzMove: 1, perOptic: false, adsLv: [3, 3, 3, 3], bugBase: 1, bugMul: [[3.2, 3.2, 3.2, 3.2], [1.8, 1.8, 1.8, 1.8], [1, 1, 1, 1]], bugExtra: true, alc: { yaw: 160, pitch: 120, exYaw: 220, exPitch: 0, time: 33, delay: 0, aYaw: 110, aPitch: 75, aExYaw: 30, aExPitch: 30, aTime: 100, aDelay: 25, curve: 10, dz: 15, outer: 2, aa: true, perOptic: false, mul: [1, 1, 1, 1] }, aaPreset: 0, aaCustom: 30, aaSlow: 35, aaRot: true, aaWhen: 0, aaMin: 0, aaWide: false, smoothRecoil: 0, invX: false, invY: false, mouse: 1.5, mouseAds: 1, mousePer: false, mouseMul: [1, 1, 1, 1], dpi: 800, autoSprint: false, crouchToggle: false, autoReload: true, lunge: true, fov: 110 };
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
    // 延迟 0.05 秒后，额外转速在 0.5 秒内照加速曲线升满（曲线下面的面积是 0.385）：1 秒内的积分 = 额外 × (0.5 × 0.385 + 0.45)
    near(X.wrap180(g.pl.yaw - y0), rate + ex * .6425, .6, `倍率 ${mul}`);
    const h = game({ sensMode: 'bug', curve: 4, bugMul: [[mul, mul, mul, mul], [1, 1, 1, 1], [1, 1, 1, 1]] }); run(h, 1, { ads: true }); const p0 = h.pl.pitch; run(h, .4, { ads: true, ry: 1 }); near(h.pl.pitch - p0, rate * .4, .3, '上下');
  }
});
test('1–8 档腰射与开镜转速、线性/传统曲线、死区', () => {
  for (let lv = 1; lv <= 8; lv++) { const a = X.SENS.hip[lv - 1], g = game({ look: lv }); run(g, .5); g.pl.yaw = 0; run(g, .02, { rx: .5 }); const t = (.5 - .15) / (1 - .02 - .15); near(g.look.yaw, a[0] * t * t, .01, `视角 ${lv}`); }
  const g = game({ curve: 4, dzLook: 0 }); run(g, .1, { rx: .49 }); near(g.look.yaw, 240 * .5, .01, '线性半推'); run(g, .1, { rx: .1 }); near(g.look.yaw, 240 * .1 / .98, .01, '无死区小幅'); const h = game(); run(h, .1, { rx: .149 }); assert.equal(h.look.yaw, 0);
});
test('射速：30 到 360 帧都等于标称射速', () => {
  for (const w of X.WEAPONS.filter(w => w.mode === 'auto')) for (const fps of [30, 60, 144, 240, 360, 500, 1000]) {
    const g = game({}, { weapon: w.id, infinite: true }); g.slots[0].magMax = g.slots[0].ammo = 1e6; run(g, 1.5, { ads: true }, fps); if (w.spin) run(g, w.spin + .01, { ads: true, fire: true }, fps); const s0 = g.st.shots; run(g, 10, { ads: true, fire: true }, fps); near(g.st.shots - s0, 10 * X.rofOf(w, 3), 1.01, `${w.n} @${fps}`);
  }
});
test('视野：滑块到 110 是 1.55，120 等于启动项 1.7；4:3、16:10、16:9 实际看到的角度', () => {
  for (const [f, k] of [[70, 1], [90, 1.275], [104, 1.4675], [110, 1.55], [115, 1.625], [120, 1.7]]) { near(X.fovScale(f), k, 1e-9, '视野 ' + f); near(X.fovOf(k), f, 1e-9, '反过来 ' + k); } for (let f = 71; f <= 120; f++) assert.ok(X.fovScale(f) > X.fovScale(f - 1));
  const T = Math.PI / 360; for (const f of [70, 90, 104, 110, 120]) { const base = Math.tan(70 * X.fovScale(f) * T); near(X.realFov(f, 4 / 3)[0], 70 * X.fovScale(f), 1e-6, '4:3 就是基准'); for (const a of Object.values(X.ASPECT)) { const [h, v] = X.realFov(f, a); near(Math.tan(v * T), base * .75, 1e-9, '上下和比例无关'); near(Math.tan(h * T), base * .75 * a, 1e-9, '左右随比例变'); } }
  for (const [f, a, h, v] of [[110, '4:3', 108.5, 92.3], [110, '16:10', 118.1, 92.3], [110, '16:9', 123.3, 92.3], [120, '4:3', 119, 103.7], [120, '16:10', 127.7, 103.7], [120, '16:9', 132.3, 103.7]]) { const q = X.realFov(f, X.ASPECT[a]); near(q[0], h, .06, f + ' ' + a); near(q[1], v, .06, f + ' ' + a); }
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
  const t = Object.fromEntries(X.WEAPONS.map(w => [w.id, X.ttk(w, 200, false)])); assert.deepEqual(t.r301, [14, 13 / 13.5]); assert.deepEqual(t.r99, [17, 16 / 18]); assert.deepEqual(t.flatline, [10, 9 / 10]); assert.deepEqual(t.wingman, [5, 4 / 2.8]); assert.equal(t.hemlok[0], 10); assert.equal(t.nemesis[0], 12); near(t.nemesis[1], 1.08, .005, '复仇女神从第一组开始，表格里的“冷启动”'); near(t.re45[1], .96, .005, 'RE-45');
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
test('平滑后坐力：×2、×2.5、×3 和自定义，反着转时后坐力剩几分之一；顺着转、停手都没有帮助', () => {
  const S = (r, m = 2.5) => ({ smoothRecoil: r, smoothMul: m }); assert.deepEqual([S(0), S(1), S(3), S(2), S(4, 4.2), S(4, 1), { smoothRecoil: 7 }].map(X.smoothOf), [1, 2, 2.5, 3, 4.2, 1, 1]);
  // 手往下每秒 v 度转 t 秒以后的样子
  const hand = (g, v = 12, t = .3, fast) => { const r = new X.Recoil(() => .5); for (let i = 0; i < t * 240; i++) r.absorb('p', -v / 240, g, 1 / 240, fast); return r; };
  for (const g of [1, 2, 2.5, 3, 4.2, 10]) { near(hand(g).ease('p', .5), .5 / g, 1e-9, '反着转 ×' + g); near(hand(g).ease('p', -.5), -.5, 1e-9, '顺着转 ×' + g); const r = hand(g); r.p = -.2; near(r.ease('p', .5), .2 + .3 / g, 1e-9, '先原样抵掉已经偏过去的'); }
  const slow = .5 - hand(3, .1).ease('p', .5); assert.ok(slow > .05 && slow < .3, '轻轻碰一下只减一点 ' + slow); const stop = hand(3); for (let i = 0; i < 72; i++) stop.absorb('p', 0, 3, 1 / 240); assert.ok(stop.ease('p', .5) > .45, '停手 0.3 秒以后恢复原来的后坐力'); near(hand(3, 12, .3, 1).ease('p', .5), .5, 1e-9, '“拉回更快”不减弱后坐力');
  // 已经跳上去的 1 度：平常视角基本跟着手走，慢慢收回；旧做法一下快 3 倍
  const back = fast => { const r = hand(3, 6, .3, fast); r.p = 1; let base = 0, top = 0, n = 0; while (r.p > 0 && n++ < 400) { const p = r.p, b = r.absorb('p', -6 / 240, 3, 1 / 240, fast); base += b; top = Math.max(top, (p - r.p - b) * 240); } return [top, n / 240]; }; const [v1, t1] = back(0), [v2, t2] = back(1); near(v2, 18, .1, '拉回更快：手每秒 6 度，视角每秒 18 度'); assert.ok(v1 < 11 && t1 > t2 * 1.3, `平常最快每秒 ${v1.toFixed(1)} 度，${t1.toFixed(2)} 秒收回；旧做法 ${t2.toFixed(2)} 秒`);
  // 倍率越大越省力
  const force = o => { let best = Infinity, at = 0; for (let u = .2; u < 12; u += .2) { const g = game({ smoothRecoil: 4, ...o }, { weapon: 'r99' }); run(g, 1.2, { ads: true, pad: false }); g.rng = g.recoil.rng = () => .5; let e = 0; for (let i = 0; i < 360 && g.gun.ammo; i++) { g.update(1 / 240, { ...I0, pad: false, ads: true, fire: true, mdy: -u / 240 / X.mouseZoom(g.S, g.gun.optic, g.gun.fov) }); e += g.view.pitch ** 2; } if (e < best) { best = e; at = u; } } return at; }, F = [1, 1.5, 2, 2.5, 3, 5].map(m => force({ smoothMul: m })); console.log('   稳住 R-99 要每秒往下转几度：' + ['关', '×1.5', '×2', '×2.5', '×3', '×5'].map((n, i) => `${n} ${F[i].toFixed(1)}`).join('，')); for (let i = 1; i < F.length; i++) assert.ok(F[i] < F[i - 1], String(F)); near(F[0], force({ smoothRecoil: 0 }), 1e-9, '自定义填 1 等于关'); near(F[3], force({ smoothRecoil: 3 }), 1e-9, '填 2.5 等于 ×2.5');
});
test('弹着图案的左右方向：R-301 先右后左，平行偏左，RE-45 两组左、两组右', () => { const p = (id, n) => X.recoilPath(X.WBYID[id], 0, n), q = p('re45', 14).map(x => x[0]); assert.ok(q[6] < -.5 && q[12] > q[6] + .8, String(q)); assert.ok(p('flatline', 20)[19][0] < -.3); assert.ok(p('r301', 11)[10][0] > .2); assert.ok(p('r301', 11)[10][1] > 1); });
// ── 横移压枪 ──
const RIDS = Object.keys(X.RHYTHM), wall = (T, S) => { const g = new X.Game({ ...S0, smoothRecoil: 2, ...S }, { ...T0, ...T }, X.cleanSpec({ ...X.SPEC0, ...X.BUILTIN.find(b => b.id === 'sway').make({ d: 25, shield: 3 }) }), 5); run(g, 1, { ads: true, pad: false }); return g; };
test('横移压枪：每把枪的弹道方向和 31 赛季的换向节奏一致', () => {
  for (const id of RIDS) { const w = X.WBYID[id], r = X.RECOIL[id], n = w.mag[3], f = [1, ...X.RHYTHM[id].slice(1), n + 1]; let d = X.RHYTHM[id][0]; assert.ok(f.every((v, i) => !i || v > f[i - 1]), id + ' 换向的位置要一个比一个大'); for (let k = 0; k + 1 < f.length; k++, d = -d) { let s = 0; for (let i = f[k]; i < f[k + 1]; i++) s += X.Recoil.entry(r, i - 1)[0]; assert.ok(s * d > 0, `${id} 第 ${k + 1} 段：${s.toFixed(2)}`); } }
  const T = (id, k) => X.swayOf(X.WBYID[id], 3)[k]; near(T('r301', 0)[2], .8, .02, 'R-301 第一次换边'); near(T('r301', 1)[2], 1.33, .02, 'R-301 第二次换边'); near(T('volt', 0)[2], .75, .01, '电能'); near(T('flatline', 2)[2], 2.2, .01, '平行'); near(T('havoc', 2)[2], 1.35, .02, '哈沃克'); assert.equal(X.swayOf(X.WBYID.wingman, 3), null); assert.equal(X.swayAt(X.WBYID.r301, 11), -1); assert.equal(X.swayAt(X.WBYID.r301, 12), 1);
});
test('横移压枪：按节奏走，左右偏差不到站着的七成；反着走没有这么好', () => {
  const go = (id, how) => { let sum = 0, n = 0; for (let seed = 0; seed < 5; seed++) { const g = wall({ weapon: id }); g.rng = g.recoil.rng = X.makeRng(seed * 77 + 3); const at = () => { const t = g.targets[0], p = g.pl; return Math.atan2(t.x - p.x, -(t.z - p.z)) * 180 / Math.PI; }; g.pl.yaw = at(); let prev = g.pl.yaw, c = 0; while (g.gun.ammo && c++ < 2400) { const a = at(), s = g.st.shots; g.update(1 / 240, { ...I0, pad: false, ads: true, fire: true, lx: -g.beat.dir * how, mdx: X.wrap180(a - prev) / X.mouseZoom(g.S, g.gun.optic, g.gun.fov) }); prev = a; if (g.st.shots > s) { sum += X.wrap180(at() - g.view.yaw) ** 2; n++; } } } return Math.sqrt(sum / n); };
  const out = []; for (const id of RIDS) { const [s, b, a] = [go(id, 0), go(id, 1), go(id, -1)]; out.push(`${X.WBYID[id].s} ${s.toFixed(2)}→${b.toFixed(2)}`); assert.ok(b < s * .7 && b < a * .85, `${id} 站着 ${s.toFixed(2)}° 按节奏 ${b.toFixed(2)}° 反着 ${a.toFixed(2)}°`); } console.log('   一梭子的左右偏差（度）：' + out.join('，'));
});
test('横移压枪：跟得准不准、换得早还是晚', () => {
  const play = (late, id = 'r301', lx) => { const g = wall({ weapon: id }), log = []; let c = 0, rang = []; while (g.gun.ammo && c++ < 2400) { const b = g.beat; log.push(b.dir); const d = late >= 0 ? log[Math.max(0, log.length - 1 - Math.round(late * 240))] : b.in < -late ? b.next : b.dir; g.update(1 / 240, { ...I0, pad: false, ads: true, fire: true, lx: lx ?? -d }); for (const e of g.ev) if (e.k === 'beat') rang.push([e.d, b.in]); g.ev.length = 0; } return { ...X.Beat.sums(g.beat.sum), rang, n: g.beat.sum.n, g }; };
  const a = play(0); assert.equal(a.p, 100); near(a.off, 0, .01, '正好'); assert.deepEqual(a.rang.map(r => r[0]), [1, -1], '每次换边响一声'); for (const r of a.rang) near(r[1], .1, .01, '提前 0.1 秒响'); const b = play(.1); assert.equal(b.p, 100, '晚 0.1 秒不扣分'); near(b.off, .1, .01, '晚了'); const d = play(-.08); assert.equal(d.p, 100); near(d.off, -.08, .012, '早了'); const e = play(.25); assert.ok(e.p < 90 && e.p > 60, '晚 0.25 秒 ' + e.p); near(e.off, .25, .01, '晚得多');
  assert.equal(play(0, 'r301', 0).p, 0, '不走没有分'); const f = play(0, 'r301', 1); assert.ok(f.p > 60 && f.p < 90 && f.n === 0, '一直往右 ' + f.p); for (const id of RIDS) { const q = play(0, id); assert.equal(q.p, 100, id); assert.equal(q.rang.length, X.RHYTHM[id].slice(1).filter(n => n < X.WBYID[id].mag[3]).length, id + ' 响几声'); }
  const g = a.g; run(g, 1, { ads: true, pad: false }); assert.equal(g.last.beat.p, 100); assert.equal(g.score(), 100); assert.equal(g.beat.live, false); assert.equal(g.beat.dir, -1, '打完回到开头'); const w = wall({ weapon: 'wingman' }); run(w, 1, { ads: true, fire: true, lx: 1 }); assert.equal(w.beat.L, null); assert.equal(w.score(), 0);
});
test('RE-45：先预热 0.4 秒，打到一半松手也会打完这一组', () => { const g = wall({ weapon: 're45' }), t = until(g, { ads: true, fire: true, pad: false }, g => g.st.shots > 0); near(t, .4, .01, '第一发'); run(g, .5, { ads: true, pad: false }); assert.equal(g.st.shots, 3); });
test('扩散：圆盘内均匀，开镜站立 AR 为 0', () => {
  const g = game({}, { weapon: 'r301' }); run(g, 1); const a = []; const y = g.view.yaw; for (let i = 0; i < 4000; i++) { g.spawn(g.gun, 5, 0, 0, i); const s = g.shots.pop(); a.push(Math.hypot(X.wrap180(Math.atan2(s.vx, -s.vz) * 180 / Math.PI - y), Math.asin(s.vy / Math.hypot(s.vx, s.vy, s.vz)) * 180 / Math.PI)); }
  const inner = a.filter(r => r < 5 / Math.SQRT2).length / a.length; near(inner, .5, .04, '半面积内比例'); assert.ok(Math.max(...a) < 5.2); run(g, 1, { ads: true }); assert.equal(g.gun.spread(g.pl), 0);
});
test('辅助瞄准：旋转辅助只跟上强度比例，没有摇杆输入就没有，每个倍镜都有', () => {
  const mk = (S, T, inp) => { const g = game({ dzMove: 0, aaSlow: 0, ...S }, { optic: 1, ...T }, { walk: false, groups: [{ ...X.GROUP0, ai: 'patrol', near: 12, far: 12, span: 20 }] }); run(g, .6, { ads: true }); const t = g.targets[0]; let s = 0, n = 0; for (let i = 0; i < 40; i++) { g.pl.yaw = Math.atan2(t.x, -t.z) * 180 / Math.PI; g.pl.pitch = -2; const y = g.pl.yaw, a = Math.atan2(t.x, -t.z); g.update(1 / 240, { ...I0, ads: true, ...inp }); s += X.wrap180(g.pl.yaw - y); n += (Math.atan2(t.x, -t.z) - a) * 180 / Math.PI; } return s / n; };
  near(mk({ aaPreset: 0 }, {}, { lx: .1 }), .3, .01, 'PC 0.3'); near(mk({ aaPreset: 1 }, {}, { lx: .1 }), .6, .01, '主机 0.6'); for (const v of [mk({ aaPreset: 1 }, {}, {}), mk({ aaPreset: 5 }, {}, { lx: .1 }), mk({ aaPreset: 1, aaRot: false }, {}, { lx: .1 })]) near(v, 0, 1e-9);
  for (const o of [2, 3, 4]) near(mk({ aaPreset: 0 }, { weapon: 'g7', optic: o }, { lx: .1 }), .3, .01, X.OPTICS[o].n); near(mk({ aaPreset: 2 }, {}, { lx: .1 }), .6 * .82, .01, '官方下调 18%'); near(mk({ aaPreset: 6 }, {}, { lx: .1 }), .6 * .78, .01, '120 帧下调 22%'); near(mk({ aaPreset: 4, aaCustom: 25 }, {}, { lx: .1 }), .25, .01, '自定义');
  // 什么时候有；推多少才触发（死角以外的部分）
  near(mk({ aaWhen: 1 }, {}, { lx: .1 }), .3, .01, '只在开镜时'); near(mk({ aaWhen: 2 }, {}, { lx: .1 }), 0, 1e-9, '只在腰射时'); near(mk({ aaMin: 10 }, {}, { lx: .1 }), 0, 1e-9, '推得太轻'); near(mk({ aaMin: 10 }, {}, { lx: .15 }), .3, .01, '推够了');
});
test('减速：慢掉的比例和跟随强度无关；压在目标上时推满的额外转速会停，移开从头加起', () => {
  const at = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 8]] }] }, turn = (S, sec = .02, inp = { rx: .6 }) => { const g = game({ curve: 4, aaRot: false, ...S }, {}, at); run(g, .3); g.pl.pitch = -3; const y = g.pl.yaw; run(g, sec, inp); return g.pl.yaw - y; };
  const free = turn({ aaPreset: 5 }), pc = turn({}), con = turn({ aaPreset: 1 }); near(pc / free, .65, .02, '慢掉 35%'); near(con, pc, 1e-9, '主机一样'); near(turn({ aaSlow: 0 }), free, 1e-9, '调到 0 就没有'); near(turn({ aaSlow: 60 }) / free, .4, .03);
  // 腰射 4 档：240 加额外 220，0.3 秒加满。准星一直压在目标上
  const hold = S => { const g = game({ curve: 4, aaRot: false, ...S }, {}, at), t = g.targets[0]; run(g, .3); for (let i = 0; i < 120; i++) { g.update(1 / 240, { ...I0, rx: 1 }); g.pl.yaw = 0; g.pl.pitch = -3; } return [g.look.yaw, g.look.ramp, g, t]; };
  assert.deepEqual(hold({ aaPreset: 5 }).slice(0, 2), [460, 1]); const [v, r, g] = hold({}); assert.deepEqual([v, r], [240, 0]); g.pl.yaw = 90; run(g, .15, { rx: 1 }); assert.ok(g.look.ramp > .27 && g.look.ramp < .36, '移开以后从头加：' + g.look.ramp); assert.deepEqual(hold({ aaSlow: 0 }).slice(0, 2), [460, 1], '减速关掉就不压');
});
// ── 移动。数值的来源写在 README ──
const sp = g => Math.hypot(g.pl.vx, g.pl.vz), dir = g => Math.atan2(g.pl.vx, -g.pl.vz) * 180 / Math.PI, FAST = { ly: 1, sprintHit: true };
const until = (g, inp, f, fps = 240, max = 5) => { let t = 0; while (!f(g) && t < max) { g.update(1 / fps, { ...I0, ...inp }); t += 1 / fps; } return t; }, once = (g, inp, fps = 240) => { g.update(1 / fps, { ...I0, ...inp }); return g; };
// 冲刺以后滑铲，滑 wait 秒再跳
const slideJump = (wait, fps = 240, S) => { const g = game(S); run(g, 1.6, FAST, fps); once(g, { ly: 1, crouch: true, crouchHit: true }, fps); const v0 = sp(g); run(g, wait, { ly: 1, crouch: true }, fps); once(g, { ly: 1, crouch: true, jumpHit: true }, fps); return [g, v0, sp(g)]; };
test('移动速度：走、开镜、冲刺、蹲、收起武器、摇杆推一半', () => {
  const v = (inp, S) => sp(run(game(S), 1.5, inp)); near(v({ lx: 1 }), 173.5, .1); near(v({ ly: -1 }), 173.5, .1, '后退一样快'); near(v({ lx: 1, ads: true }), 173.5 * .5, .1); near(v({ ly: 1 }, { autoSprint: true }), 260, .1); near(v(FAST), 260, .1); near(v({ lx: 1, crouch: true }), 80, .1);
  near(v({ ly: 1, lx: .3 }), 173.5, .1, '不按冲刺就是走'); near(v({ lx: 1, sprintHit: true }), 173.5, .1, '横着不能冲刺'); near(v({ ly: 1, sprintHit: true, ads: true }), 173.5 * .5, .1, '开着镜不能冲刺'); near(v({ lx: .5 }), 173.5 * .75, .1, '推一半'); near(v({ lx: .152 }), 48.6, .6, '刚过死角'); near(v({ lx: .149 }), 0, .01, '死角里');
  const g = game(); run(g, 1.2); once(g, { stowHit: true }); run(g, .6); assert.ok(g.away, '枪收好了'); near(sp(run(g, 1.5, { lx: 1 })), 199.5, .1, '收枪走'); near(sp(run(g, 2, FAST)), 299, .1, '收枪冲刺'); near(sp(run(g, .6, { ly: 1, crouch: true })), 92, .1, '收枪蹲');
});
test('起步、急停和变向：不会滑冰', () => {
  const g = game(), at = v => until(g, FAST, g => sp(g) >= v); const a = at(172), b = a + at(200), c = b + at(259.9); near(a, .16, .02, '到走路速度'); near(b, .43, .03, '到 200'); near(c, 1.03, .04, '到冲刺全速'); near(until(g, {}, g => sp(g) < 1), .208, .02, '冲刺急停');
  const h = game(); run(h, 1, { lx: 1 }); const r = until(h, { lx: -1 }, g => g.pl.vx <= 0), q = until(h, { lx: -1 }, g => g.pl.vx <= -173); near(r, .066, .01, '横移反向，先停下'); near(r + q, .225, .02, '反向到全速'); const d = game(); run(d, .8, { ads: true }); near(until(d, { lx: 1, ads: true }, g => sp(g) >= 86), .036, .01, '开镜横移到全速');
});
test('跳跃：高度、连跳疲劳、空中按的不算、起立时不能跳', () => {
  const hop = g => { let top = 0, t = 0; once(g, { jumpHit: true }); while (!g.pl.ground && t < 2) { once(g, {}); t += 1 / 240; top = Math.max(top, g.pl.y); } return [top, t]; };
  const g = game(), [h, t] = hop(g); near(h, 56, .5, '跳跃高度'); near(t, .773, .01, '滞空'); near(hop(g)[0], 56 * .3, 1, '落地马上再跳'); run(g, .45); near(hop(g)[0], 56 * .65, 1.5, '歇 0.45 秒'); run(g, .8); near(hop(g)[0], 56, .5, '歇 0.8 秒');
  const a = game(); once(a, { jumpHit: true }); until(a, {}, g => g.pl.vy < 0 && g.pl.y < 3); once(a, { jumpHit: true }); run(a, .1); assert.ok(a.pl.ground, '落地前按的跳不算');
  const c = game(); run(c, .6, { crouch: true }); run(c, .1); once(c, { jumpHit: true }); assert.ok(c.pl.ground, '正在站起来，跳不了'); run(c, .15); once(c, { jumpHit: true }); assert.ok(!c.pl.ground, '站直了可以跳');
});
test('滑铲：最多加到 400，2 秒内再滑没有加速；跳早了加速会被收回去', () => {
  const [, v0, v1] = slideJump(.25), [, , early] = slideJump(.1), [, , late] = slideJump(.35); near(v0, 400, 2, '滑铲第一帧'); near(v1, 350, .5, '滑铲跳'); near(late, 350, .5); near(early, 235, 12, '跳早了');
  const g = game(); run(g, 1.6, FAST); once(g, { ly: 1, crouch: true, crouchHit: true }); near(until(g, { ly: 1, crouch: true }, g => !g.pl.sliding), 1.45, .04, '滑多久'); run(g, .2, FAST); run(g, .1, FAST); const v = sp(g); once(g, { ly: 1, crouch: true, crouchHit: true }); assert.ok(sp(g) <= v + .1, '刚滑过，没有加速');
  const s = game(); run(s, 1.5, { ly: 1 }); once(s, { ly: 1, crouch: true, crouchHit: true }); assert.ok(!s.pl.sliding, '走路的速度滑不起来'); const b = game(); run(b, 1.6, FAST); once(b, { ly: 1, crouch: true, crouchHit: true }); assert.ok(until(b, { ly: -1, crouch: true }, g => !g.pl.sliding) < .7, '往回推会刹住');
  // 跳起来按住下蹲，落地自动接滑铲
  const j = game(); run(j, 1.6, FAST); once(j, { ly: 1, jumpHit: true }); until(j, { ly: 1, crouch: true }, g => g.pl.ground); assert.ok(j.pl.sliding, '落地滑铲'); near(sp(j), 400, 6);
});
// TS：滑铲跳 → 按住 D → 每秒 notch 格滚轮按“前”，视角在 sec 秒里右转 turn 度
const strafe = (turn, sec, notch, { fps = 240, key = true, delay = 0 } = {}) => {
  const g = game(); run(g, 1.6, FAST, fps); once(g, { ly: 1, crouch: true, crouchHit: true }, fps); run(g, .26, { lx: 1, crouch: true }, fps); once(g, { lx: 1, crouch: true, jumpHit: true }, fps); run(g, delay, { lx: 1 }, fps); const v0 = sp(g), d0 = dir(g); let n = 0;
  for (let i = 1; i <= Math.round(Math.min(.45, .7 - delay) * fps); i++) { const t = i / fps, k = key ? Math.floor(t * notch) - n : 0; n += k; g.update(1 / fps, { ...I0, pad: false, lx: 1, tap: k, tx: 1, ty: k ? 1 : 0, mdx: t <= sec + 1e-9 ? turn / sec / fps : 0 }); } return [X.wrap180(dir(g) - d0), sp(g) / v0, g];
};
test('键盘的空中转弯（TS）：滚轮按“前”同时转视角，方向跟着转，速度基本不掉；没有新按键就转不动', () => {
  const [a, k, g] = strafe(90, .25, 25); assert.ok(a > 100 && a < 150, `转了 ${a}°`); assert.ok(k > .93 && k < 1.02, `速度留下 ${k}`); assert.ok(g.ev.some(e => e.k === 'ts' && e.a > 100), '有提示'); const [b] = strafe(180, .4, 25); assert.ok(b > 150, `大转弯 ${b}°`);
  const [c, , h] = strafe(90, .25, 25, { key: false }); assert.ok(Math.abs(c) < 35, `手柄或者不滚滚轮，只转了 ${c}°`); assert.ok(!h.ev.some(e => e.k === 'ts')); const [d] = strafe(90, .25, 25, { delay: .41 }); assert.ok(Math.abs(d) < 35, `跳起来 0.4 秒以后就没用了，转了 ${d}°`);
  // 一次转向：转向目标的七成，但速度的改变最多 182，所以 260 的时候按一下 D 转不到 67°，只有 44° 左右
  const o = game(); run(o, 1.6, FAST); once(o, { ly: 1, jumpHit: true }); const s0 = sp(o); once(o, { lx: 1, tap: 1, tx: 1, ty: 0 }); near(dir(o), 43.6, 1.5, '按一下 D'); assert.ok(sp(o) <= s0 + .5);
  const e = game(); run(e, 1.6, FAST); once(e, { ly: 1, jumpHit: true }); const f = dir(e); once(e, { tap: 1, tx: 0, ty: 0 }); near(dir(e), f, .1, '左右同时按着，抵消'); const w = game(); run(w, 1, { ly: 1 }); once(w, { lx: 1, tap: 1, tx: 1, ty: 0 }); assert.ok(Math.abs(dir(w)) < 8, '在地上没有');
});
test('收起武器：按 3 收放，手柄按住换枪键收起来，瞄准拿出来；只有一把枪也能收', () => {
  const g = game(); run(g, 1.2); once(g, { swapHit: true, swap: true }); run(g, .1, { swap: true }); run(g, 1.5); assert.ok(!g.away && g.gun.w.id === 'wingman', '点一下是换枪'); once(g, { swapHit: true, swap: true }); run(g, 1, { swap: true }); assert.ok(g.away && g.gun.w.id === 'wingman', '按住是收枪'); const n = g.st.shots; once(g, { ads: true }); assert.ok(!g.away, '瞄准拿出来'); run(g, 1); assert.equal(g.st.shots, n); assert.equal(g.gun.state, 'ready');
  once(g, { stowHit: true }); run(g, 1); assert.ok(g.away); once(g, { stowHit: true }); run(g, 1); assert.ok(!g.away); const o = game({}, {}, { weapon: 'r99', groups: far }); run(o, 1); once(o, { swapHit: true, swap: true }); run(o, .1, { swap: true }); run(o, .5); assert.ok(!o.away, '只有一把枪，点一下没有反应'); run(o, 1, { swap: true }); assert.ok(o.away); once(o, { swapHit: true, swap: true }); run(o, 1.5, { swap: true }); assert.ok(!o.away, '拿出来以后还按着，不会又收回去');
});
test('换过弹、换弹换到一半收枪、收起来再拿出来：掏枪都和平时一样快', () => {
  for (const w of X.WEAPONS) { const g = game({}, { weapon: w.id, weapon2: w.id === 'r301' ? 'wingman' : 'r301' }, { groups: far }), until = f => { let i = 0; while (!f() && i++ < 3000) run(g, 1 / 240); return i / 240; }, back = () => { once(g, { swapHit: true }); until(() => g.gun !== a && g.gun.state === 'ready'); once(g, { swapHit: true }); until(() => g.gun === a && g.swapTo < 0); return until(() => a.state === 'ready'); }; until(() => g.gun.state === 'ready'); const a = g.gun, T = back(), same = n => { const q = back(); assert.ok(Math.abs(q - T) < .02, `${w.n} ${n}：掏枪 ${q.toFixed(2)} 秒，平时 ${T.toFixed(2)} 秒`); }; assert.ok(T > .1 && T < 1.22, `${w.n} 掏枪要 ${T} 秒`);
    a.ammo = 1; once(g, { reloadHit: true }); assert.equal(a.state, 'reload'); until(() => a.state === 'ready'); same('换过弹'); a.ammo = 1; once(g, { reloadHit: true }); run(g, .3); same('换弹换到一半'); a.ammo = 1; once(g, { reloadHit: true }); until(() => a.state === 'ready'); once(g, { stowHit: true }); run(g, 1); assert.ok(g.away); once(g, { stowHit: true }); const q = until(() => !g.away && a.state === 'ready'); assert.ok(Math.abs(q - T) < .02, `${w.n} 收起来再拿出来 ${q.toFixed(2)} 秒，平时 ${T.toFixed(2)} 秒`); }
});
test('自动开火：准星压在靶子上就开，移开就停；单发的连着点，射速和手动按满一样；冲刺、收枪、换弹、倒计时不开', () => {
  const spot = (T = {}, S) => { const g = game(S, T, { groups: [{ n: 1, ai: 'still', pts: [[0, 12]], hp: 100, shield: 0 }], lvl: 0 }); g.moveTarget = () => {}; const t = g.targets[0]; t.refill = () => {}; Object.assign(t, { alive: true, hp: 1e9, hpMax: 1e9 }); t.build(); return g; }, A = { auto: true };
  const a = spot(); run(a, 1.2); const n0 = a.st.shots; assert.equal(n0, 0, '没开的时候不会自己开枪'); a.pl.pitch = -2; run(a, .1, A); assert.ok(a.on, '准星在靶子上'); run(a, .4, A); const n = a.st.shots; assert.ok(n >= 3, `开了 ${n} 枪`); a.pl.yaw = 25; a.recoil.reset(); run(a, .1, A); const m = a.st.shots; run(a, .5, A); assert.equal(a.st.shots, m, '移开就停'); a.pl.yaw = 0; a.recoil.reset(); run(a, .3, A); assert.ok(a.st.shots > m, '移回来接着开'); assert.ok(a.st.hits > 0);
  const rate = (weapon, inp, sec = 1) => { const g = spot({ weapon, infinite: true }); run(g, 1.6); let s = 0; for (let i = 0; i < sec * 240; i++) { g.pl.yaw = 0; g.pl.pitch = -2; g.recoil.reset(); const k = g.st.shots; g.update(1 / 240, { ...I0, ...(typeof inp === 'function' ? inp(i) : inp) }); s += g.st.shots - k; } return s; };
  for (const w of ['wingman', 'r301', 'hemlok', 'havoc', 'pk']) { const x = rate(w, A), y = rate(w, i => ({ fire: ['wingman', 'pk'].includes(w) ? i % 4 < 2 : true })); assert.ok(x > 0 && Math.abs(x - y) <= Math.max(1, y * .12), `${w} 自动 ${x} 手动 ${y}`); }
  const none = (why, f, inp = {}) => { const g = spot(); run(g, 1.2); g.pl.pitch = -2; f(g); const k = g.st.shots; run(g, .12, { ...A, ...inp }); assert.equal(g.st.shots, k, why); }; none('冲刺时', g => { run(g, .6, FAST); g.pl.z = g.home.z; }, FAST); none('枪收着', g => { once(g, { stowHit: true }); run(g, .6); }); none('换弹时', g => { g.gun.ammo = 3; once(g, { reloadHit: true }); }); none('倒计时', g => { g.count = 1; });
  const e = spot({}, { autoReload: false }); run(e, 1.2); e.pl.pitch = -2; e.gun.ammo = 1; for (let i = 0; i < 60; i++) { e.recoil.reset(); e.pl.yaw = 0; e.pl.pitch = -2; once(e, A); } assert.equal(e.gun.state, 'reload', '打空了会自己换弹'); const h = spot(); run(h, 1.2); h.pl.pitch = -2; const io = { ...I0, ...A }; for (let i = 0; i < 30; i++) h.update(1 / 60, io); assert.equal(io.fire, false, '不改传进来的输入');
});
test('自动开火会等提前量：远处横着跑的靶子，准星压在它前面也开，而且真的打得中；站着不动的，压在旁边不开', () => {
  const go = (vx, off, weapon = 'wingman') => { const g = game({}, { weapon, infinite: true }, { groups: [{ n: 1, ai: 'still', pts: [[0, 60]], hp: 100, shield: 0 }], lvl: 0 }), t = g.targets[0]; g.moveTarget = (t, dt) => { t.x += t.vx * dt; t.build(); }; t.refill = () => {}; Object.assign(t, { alive: true, hp: 1e9, hpMax: 1e9, vx }); run(g, 1.4); t.x = -vx * 1.1; const D = Math.hypot(t.z - g.pl.z), q = D / g.gun.w.v; let on = 0, n = 0; for (let i = 0; i < 260; i++) { g.pl.yaw = Math.atan2(t.x + off(t, q) - g.pl.x, D) * 180 / Math.PI; g.pl.pitch = Math.atan2(t.y + 45 - g.pl.eye, D) * 180 / Math.PI; g.recoil.reset(); g.update(1 / 120, { ...I0, auto: i > 20, ads: true }); if (i > 20) { on += g.on; n++; } } return { shots: g.st.shots, hits: g.st.hits, on: on / n }; };
  const a = go(280, (t, q) => t.vx * q); assert.ok(a.on < .2, `准星不在身上 ${a.on}`); assert.ok(a.shots >= 4 && a.hits >= a.shots - 2, `开了 ${a.shots} 枪，中了 ${a.hits}`); const b = go(0, () => 25); assert.deepEqual([b.shots, b.on], [0, 0]); const c = go(280, (t, q) => -t.vx * q); assert.equal(c.shots, 0, '压在后面不开');
});
test('直接拿第几把枪：换过去、已经拿着的不动、收着的拿出来、换到一半改主意；近战时按的记着', () => {
  const g = game(); run(g, 1.2); once(g, { slotHit: 1 }); run(g, .1); assert.equal(g.swapTo, -1, '已经拿着第一把'); once(g, { slotHit: 2 }); assert.equal(g.swapTo, 1); run(g, 1.2); assert.equal(g.cur, 1); once(g, { slotHit: 1 }); once(g, { slotHit: 2 }); run(g, 1.2); assert.equal(g.cur, 1, '换到一半改主意');
  once(g, { stowHit: true }); run(g, .8); assert.ok(g.away); once(g, { slotHit: 1 }); run(g, 1); assert.deepEqual([g.away, g.cur], [false, 0], '收着的时候直接拿出第一把'); once(g, { stowHit: true }); once(g, { slotHit: 2 }); run(g, 1.2); assert.deepEqual([g.away, g.cur], [false, 1], '正在收的也改成拿它'); once(g, { meleeHit: true }); run(g, .1); once(g, { slotHit: 1 }); run(g, 1.6); assert.equal(g.cur, 0, '近战打完马上换');
  const s = game({}, { weapon2: '' }, { groups: far, weapon: 'r301' }); run(s, 1); if (!s.slots[1]) { once(s, { slotHit: 2 }); run(s, .6); assert.deepEqual([s.cur, s.away], [0, false], '没有第二把就不动'); }
});
test('切换式的下蹲：按一下蹲，再按一下站；跳起来就站直；和按住的可以一起用；能滑铲；键鼠的自动冲刺单独一个开关', () => {
  const g = game(), low = () => g.pl.crouchOn; run(g, .5); once(g, { duckHit: true, crouchHit: true }); run(g, .5); assert.ok(low() && g.pl.crouch === 1); once(g, { duckHit: true, crouchHit: true }); run(g, .5); assert.ok(!low() && g.pl.crouch === 0); once(g, { duckHit: true, crouchHit: true }); run(g, .5); once(g, { jumpHit: true }); assert.ok(!g.pl.ground); run(g, 1.2); assert.ok(!low(), '跳过以后是站着的'); once(g, { crouch: true, crouchHit: true }); run(g, .3, { crouch: true }); assert.ok(low()); run(g, .3); assert.ok(!low(), '按住的松手就站');
  const s = game(); run(s, 1.6, FAST); once(s, { ly: 1, duckHit: true, crouchHit: true }); run(s, .2, { ly: 1 }); assert.ok(s.pl.sliding, '切换的也能滑铲'); const kb = { ly: 1, pad: false }; near(sp(run(game({ autoSprint: true }), 1.5, kb)), 173.5, .1, '手柄的开关不管键鼠'); near(sp(run(game({ kSprint: true }), 1.5, kb)), 260, .1); near(sp(run(game({ kSprint: true }), 1.5, { ly: 1 })), 173.5, .1);
});
test('被打中会减速：掉到 189，3 秒内只掉一次', () => {
  const g = game(); run(g, 1.6, FAST); const hit = () => g.hurt(1, { from: { x: 0, z: -900 } }); hit(); near(sp(g), 189, .1); run(g, 1.2, FAST); near(sp(g), 260, 1); hit(); near(sp(g), 260, 1); run(g, 2, { ly: 1 }); hit(); near(sp(g), 189, .1);
});
test('换弹、空仓、无限弹药', () => {
  const g = game({}, { weapon: 'r301' }); run(g, 1); run(g, .5, { fire: true }); const left = g.gun.ammo; run(g, 2.2, { reloadHit: true }); assert.ok(left < 31 && g.gun.ammo === 31); const h = game({}, { weapon: 'mastiff' }); run(h, 1.2); h.gun.ammo = 2; run(h, .95, { reloadHit: true }); assert.equal(h.gun.ammo, 3); run(h, 2); assert.equal(h.gun.ammo, 5);
});
test('全部自带项目和示例：随机操作跑完全程，不出错、不越界、结果合理', () => {
  const list = [...X.BUILTIN.map(b => [b.n, b.make({ d: b.dist?.[2], dur: 40, diff: 3, shield: 3, rangeMove: true, fireback: true })]), ...X.SAMPLES.map(s => [s.name, s])];
  for (const [n, sp] of list) {
    const g = new X.Game(S0, { ...T0, infinite: true }, X.cleanSpec(sp), 5), r = X.makeRng(9); let inp = { ...I0 }, spawned = 0, moved = 0; const px = g.targets.map(t => t.x);
    for (let i = 0; i < ((sp.time || 40) + 5) * 60 && !g.over; i++) { if (i % 25 === 0) inp = { ...I0, lx: r() * 2 - 1, ly: r() * 2 - 1, rx: (r() * 2 - 1) * .5, ry: (r() * 2 - 1) * .1, fire: r() < .7, ads: r() < .6, crouch: r() < .2, crouchHit: r() < .3, jumpHit: r() < .2 }; g.update(1 / 60, inp); g.pl.pitch *= .97; g.ev.length = 0; g.targets.forEach((t, k) => { if (Math.abs(t.x - px[k]) > 5) moved++; assert.ok(Number.isFinite(t.x + t.y + t.z + t.yaw) && Math.abs(t.x) <= 1500 && t.y > -1 && t.y < (t.g.ai === 'valk' || t.g.ai === 'tower' ? X.LIFT.top + 60 : 900), `${n} 靶子 ${t.x},${t.y},${t.z}`); }); assert.ok(Number.isFinite(g.pl.x + g.pl.y + g.view.yaw + g.view.pitch), n); }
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
  const B = Object.fromEntries(X.BUILTIN.map(b => [b.id, b])), T = { d: 8, dur: 30, diff: 1, shield: 3, fireback: true, acts: true }, good = { lag: 11, k: .16, n: .05 }, bad = { lag: 18, k: .07, n: .16 };
  const avg = (skill, S) => { const l = [3, 4, 5, 6, 7, 8].map(k => bot(B.track.make(T), skill, k, S)); return [Math.round(l.reduce((q, g) => q + g.score(), 0) / l.length), l.reduce((q, g) => q + g.st.hits, 0) / l.reduce((q, g) => q + g.st.shots, 0)]; };
  const a = avg(good), b = avg(bad), n = avg(good, { aaPreset: 5 }), m = avg(good, { aaPreset: 1 }), f = v => `${v[0]}（命中 ${(100 * v[1]).toFixed(0)}%）`;
  console.log(`   近战跟枪 30 秒：熟练 ${f(a)}，生疏 ${f(b)}`); assert.ok(a[0] > b[0] * 1.5); console.log(`   同一个机器人：关辅瞄 ${f(n)}，PC 0.3 ${f(a)}，主机 0.6 ${f(m)}`); assert.ok(m[0] > a[0] && a[0] > n[0]);
  const d = [4, 5, 6, 7].map(k => bot(B.duel.make({ ...T, rank: 3, d: 14 }), good, k).st).reduce((q, s) => [q[0] + s.kills, q[1] + s.deaths], [0, 0]); console.log(`   1v1 四局：击倒 ${d[0]}，阵亡 ${d[1]}`); assert.ok(d[0] > 4 && d[1] > 0);
});

// 1v1 的八个段位：命中率和写的一样，不管玩家站着、左右晃还是边晃边蹲；段位越高走位越多变，不会跑出场地
test('1v1 段位：猎杀者打中你七成左右，往下一档比一档低；走位一档比一档多变', () => {
  const rows = []; let prev = null; for (const [i, K] of X.RANKS.slice(0, 8).entries()) {          // 第九档天榜猎杀在 camp.test.mjs 里
    const acc = [], move = [0, 0, 0, 0, new Set()]; for (const [k, how] of [t => 0, (t, m) => { if (t > m.at) { m.d = -m.d; m.at = t + .35 + m.r() * .55; } return m.d; }, (t, m) => { if (t > m.at) { m.d = -m.d; m.at = t + .15 + m.r() * .4; m.c = m.r() < .4; } return m.d; }].entries()) {
      const sp = X.cleanSpec(X.BUILTIN.find(b => b.id === 'duel').make({ d: [14, 10, 25][k], dur: 60, rank: i, shield: 3, fireback: true })); sp.time = 0; const g = new X.Game(S0, { ...T0 }, sp, 11 + k), t = g.targets[0], m = { at: 0, d: 1, r: X.makeRng(5) }; g.count = 0; let last = 0;
      for (let n = 0; n < 45 * 90; n++) { const lx = how(n / 90, m); g.update(1 / 90, { ...I0, lx, crouch: !!m.c }); g.ev.length = 0; g.pl.hp = 100; const y = t.yaw * Math.PI / 180, u = Math.sign(Math.round((t.vx * Math.cos(y) + t.vz * Math.sin(y)) / 60)); if (u && last && u !== last) move[0]++; if (u) last = u; if (!t.ground) move[1]++; if (t.crouch > .5) move[2]++; if (t.slide > 0) move[3]++; move[4].add(t.way); assert.ok(Number.isFinite(t.x + t.y + t.z) && Math.hypot(t.x - g.pl.x, t.z - g.pl.z) < 60 * 39.37, K.n + ' 跑到哪去了'); }
      const [s, h] = g.st.foe; assert.ok(s > 80, K.n + ' 开枪太少 ' + s); acc.push(h / s); assert.ok(Math.abs(h / s - K.acc) < .075, `${K.n}：该打中 ${K.acc}，实际 ${(h / s).toFixed(2)}（第 ${k + 1} 种走法）`); }
    const a = acc.reduce((q, v) => q + v, 0) / 3, flips = move[0] / 135, ways = [...move[4]].filter(Boolean).length, all = Object.keys(K.ways).length; if (prev) { assert.ok(a > prev.a + .03, K.n + ' 要比低一档更准'); assert.ok(all >= prev.all, K.n + ' 会的走位不能比低一档少'); } assert.ok(ways >= all - 1, `${K.n} 会 ${all} 种，只看到 ${ways} 种`); prev = { a, all }; rows.push([K.n, a, flips, ways]);
  }
  assert.ok(Math.abs(rows[7][1] - .7) < .04, '猎杀者 ' + rows[7][1]); assert.ok(rows[7][2] > 1.7 && rows[7][2] > rows[0][2] * 3, '变向：猎杀者 ' + rows[7][2] + '，菜鸟 ' + rows[0][2]); console.log('   ' + rows.map(([n, a, f, w]) => `${n} ${(a * 100).toFixed(0)}%/${f.toFixed(1)}/${w}`).join('，') + '（命中率/每秒变向/几种走位）');
});
// 走位也要越来越难瞄：同一个“像人一样”的玩家（看到的是 0.17 秒以前的位置，会按看到的速度提前瞄，手有点抖）去打三个段位
test('1v1 段位：猎杀者最难瞄，大师其次，都比钻石难', () => {
  const hard = rank => { let hits = 0, shots = 0, low = 0, hops = 0; for (const seed of [3, 4, 5, 6, 7, 8]) {
    const sp = X.cleanSpec(X.BUILTIN.find(b => b.id === 'duel').make({ d: 14, dur: 60, rank, shield: 3, fireback: true })); sp.time = 30; const g = new X.Game({ ...S0, sensMode: 'bug', curve: 4, smoothRecoil: 1 }, { ...T0, weapon: 'r301', infinite: true }, sp, seed), r = X.makeRng(seed + 1); g.count = 0; let L = [], nx = 0, ny = 0, vy = 0;
    const ang = t => [Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) * 180 / Math.PI, Math.atan2(t.y + 46 - 18 * t.crouch - g.pl.y - g.pl.eye, Math.hypot(t.x - g.pl.x, t.z - g.pl.z)) * 180 / Math.PI];
    while (!g.over && g.now < 35) { const t = g.targets.find(t => t.alive); let off = 9; if (!t) L = []; else {
      if (L.t !== t.born) { L = []; L.t = t.born; } L.push(ang(t)); const k = L.length - 11; if (k > 3) { const a = L[k], b = L[k - 3], q = 1 - Math.exp(-1 / 3); nx += (r() - .5) * .22 - nx * .1; ny += (r() - .5) * .16 - ny * .1; g.pl.yaw += X.wrap180(a[0] + X.wrap180(a[0] - b[0]) / 3 * 13 - g.view.yaw) * q + nx * .25; g.pl.pitch += (a[1] + (a[1] - b[1]) / 3 * 7 - g.view.pitch) * q + ny * .25; off = Math.abs(X.wrap180(L[L.length - 1][0] - g.view.yaw)); }
      // 刚落地接着跳，和玩家一样会“跳累”，跳不高
      if (vy < -60 && t.vy > 60) { hops++; if (t.vy < 175) low++; } vy = t.vy; }
      g.update(1 / 60, { ...I0, ads: true, fire: off < 6 && L.length > 16, lx: Math.sin(g.now * 2.3) }); g.ev.length = 0; g.pl.hp = 100; } hits += g.st.hits; shots += g.st.shots; } return [hits / shots, low, hops]; };
  const [dia, mas, pre] = [5, 6, 7].map(hard); assert.ok(pre[0] < .35 && pre[0] < dia[0] * .8, `猎杀者 ${pre[0].toFixed(2)}，钻石 ${dia[0].toFixed(2)}`); assert.ok(mas[0] < dia[0] * .95 && mas[0] > pre[0], `大师 ${mas[0].toFixed(2)}`); assert.ok(pre[2] > 8 && pre[1] === pre[2], `连跳 ${pre[2]} 次，只有 ${pre[1]} 次跳得低`);
  console.log(`   同一个玩家的命中率：钻石 ${(dia[0] * 100).toFixed(0)}%，大师 ${(mas[0] * 100).toFixed(0)}%，猎杀者 ${(pre[0] * 100).toFixed(0)}%；猎杀者连跳 ${pre[2]} 次`);
});

// ── 帧率：60 帧和 1000 帧手感一样 ──
const FPS = [60, 75, 120, 144, 165, 240, 360, 500, 1000], alike = (n, f, tol) => { const v = FPS.map(f), lo = Math.min(...v), hi = Math.max(...v); assert.ok(hi - lo <= tol, `${n}：${v.map(x => +x.toFixed(3))}`); return v; };
test('帧率不影响手感：转动、开镜、走路、后坐力、压枪在 60 到 1000 帧都一样', () => {
  alike('推满横转 1 秒', fps => { const g = game({ sensMode: 'bug', curve: 4 }); run(g, 1, { ads: true }, fps); const y = g.pl.yaw; run(g, 1, { ads: true, rx: 1 }, fps); return X.wrap180(g.pl.yaw - y); }, .4); alike('推一半 1 秒', fps => { const g = game({ curve: 4 }); run(g, 1, {}, fps); const y = g.pl.yaw; run(g, 1, { rx: .5 }, fps); return X.wrap180(g.pl.yaw - y); }, .3);
  alike('开镜开到一半要多久（秒）', fps => { const g = game(); run(g, 1, {}, fps); let t = 0; while (g.gun.z < .5) { g.update(1 / fps, { ...I0, ads: true }); t += 1 / fps; } return t; }, 1 / 60); alike('冲刺 2 秒走多远（米）', fps => { const g = game({ autoSprint: true }); run(g, 2, { ly: 1 }, fps); return -g.pl.z / X.M; }, .15);
  alike('滑铲 1 秒走多远（米）', fps => { const g = game(); run(g, 1.6, FAST, fps); const z = g.pl.z; once(g, { ly: 1, crouch: true, crouchHit: true }, fps); run(g, 1 - 1 / fps, { ly: 1, crouch: true }, fps); return (z - g.pl.z) / X.M; }, .08); alike('滑铲跳的速度', fps => slideJump(.25, fps)[2], 1); alike('TS 转多少度', fps => strafe(90, .25, 25, { fps })[0], 9); alike('TS 留下多少速度（%）', fps => strafe(90, .25, 25, { fps })[1] * 100, 2);
  alike('不压枪连射 1 秒，枪口跳多高', fps => { const g = game({}, { infinite: true }, undefined, 3); run(g, 1, { ads: true }, fps); g.rng = () => .5; g.recoil.rng = () => .5; run(g, 1, { ads: true, fire: true }, fps); return g.recoil.p; }, .45); alike('往下压 1 秒', fps => { const g = game({ smoothRecoil: 2 }, { infinite: true }, undefined, 3); run(g, 1, { ads: true }, fps); g.recoil.rng = () => .5; const p = g.pl.pitch; run(g, 1, { ads: true, fire: true, ry: -.6 }, fps); return g.pl.pitch - p; }, .5);
});
test('帧率不影响辅助瞄准：靶子横着走，摇杆轻推，准星被带着转多少，60 到 1000 帧都一样；键鼠的也是', () => {
  const drag = (S, inp, count) => fps => { const g = game(S, { optic: 1 }, { walk: false, groups: [{ ...X.GROUP0, ai: 'still', near: 12, far: 12 }] }), t = g.targets[0]; run(g, .6, { ads: true }, fps); g.pl.yaw = Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) * 180 / Math.PI; g.pl.pitch = -2; const y = g.pl.yaw; g.moveTarget = (q, dt) => { q.x += 90 * dt; q.build(); }; run(g, .5, { ads: true, ...inp, ...(count && { mdx: count / fps }) }, fps); return g.pl.yaw - y; };
  const pad = alike('手柄', drag({}, { rx: .3 }), .35); assert.ok(pad[0] > drag({ aaPreset: 5 }, { rx: .3 })(240) + .3, '确实帮着转了'); alike('键鼠', drag({ kaa: true }, { pad: false }, 60), .5);
});
test('帧率不影响成绩统计：平均偏差、落后和超前的份数按时间算', () => {
  const sp = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 12]] }] }, at = fps => { const g = game({}, { infinite: true }, sp); run(g, .5, {}, fps); g.pl.yaw = 3; const t = g.targets[0], x = t.x; let s = 0; for (let i = 0; i < 4 * fps; i++) { s += 1 / fps; t.x = x + Math.sin(s * 3) * 60; g.update(1 / fps, { ...I0, fire: true }); } return g.st; };
  const a = at(60), v = FPS.map(at); assert.ok(a.errN > 200 && a.lagN > 100); for (const [i, b] of v.entries()) { near(b.errN / a.errN, 1, .03, FPS[i] + ' 帧的份数'); near(b.err / b.errN, a.err / a.errN, .06, FPS[i] + ' 帧的平均偏差'); near(b.lag / b.lagN, a.lag / a.lagN, .04, FPS[i] + ' 帧的落后比例'); }
});
// ── 鼠标 ──
test('鼠标：每个计数转 0.022° × 灵敏度，和帧率无关', () => {
  const turn = (S, inp, sec = .5, fps = 144, cnt = 1000) => { const g = game(S); run(g, 1, { ...inp, pad: false }, fps); const y = g.pl.yaw, p = g.pl.pitch, n = Math.round(sec * fps), d = cnt * .022 * (S.mouse ?? 1.5) / n; for (let i = 0; i < n; i++) g.update(1 / fps, { ...I0, ...inp, pad: false, mdx: d, mdy: -d / 5 }); return [X.wrap180(g.pl.yaw - y), g.pl.pitch - p, g]; };
  for (const fps of FPS) { const [y, p] = turn({}, {}, .5, fps); near(y, 33, .001, '1.5 腰射'); near(p, -6.6, .001); } near(turn({ mouse: 1.25 }, {})[0], 27.5, .001); near(turn({ mouse: .8 }, {})[0], 17.6, .001);
  // 开镜：倍率 1.0 时，准星附近的一小段在屏幕上移动的距离和腰射一样
  for (const fov of [70, 90, 104, 110, 120]) for (const [i, z] of [[1, 60], [2, 38.5907], [3, 26.2756], [4, 19.8583]]) { const k = X.fovScale(fov), px = f => 1 / Math.tan(f * k * Math.PI / 360), S = { ...S0, fov }, m = X.mouseZoom(S, X.OPTICS[i], z); near(m * px(z), px(70), 1e-9, `视野 ${fov} ${i} 倍`); }
  near(X.mouseZoom({ ...S0, fov: 70 }, X.OPTICS[1], 60), .8245, .0005, '70 视野 1 倍'); near(X.mouseZoom(S0, X.OPTICS[1], 60), .7586, .0005, '110 视野 1 倍');
  for (const [mul, k] of [[1, 1], [1.2, 1.2], [.5, .5]]) { const [y, , g] = turn({ mouseAds: mul }, { ads: true }); assert.equal(g.gun.z, 1); near(y, 33 * X.mouseZoom(S0, X.OPTICS[1], g.gun.fov) * k, .001, '开镜倍率 ' + mul); }
  const per = { mousePer: true, mouseMul: [1, 1.5, 2, .5], mouseAds: 9 }; assert.deepEqual([0, 1, 2, 3, 4].map(i => X.mouseMul({ ...S0, ...per }, X.OPTICS[i])), [1, 1, 1.5, 2, .5], '机瞄和 1 倍共用一个'); near(X.mouseMul({ ...S0, ...per, mousePer: false }, X.OPTICS[3]), 9, 0);
});
test('键鼠的辅助瞄准：默认没有；打开以后减速、跟随和手柄一样，强度各调各的', () => {
  const at = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 8]] }] }, K = { ...I0, ads: true, pad: false }, on = { kaa: true, kaaPreset: 1, kaaCustom: 30, kaaSlow: 35, kaaRot: true, kaaWhen: 0 };
  // 鼠标扫过目标：明显变慢，关掉就和没有一样
  const sweep = S => { const g = game(S, {}, at); run(g, 1, K); const y = g.pl.yaw; for (let i = 0; i < 24; i++) g.update(1 / 240, { ...K, mdx: .05 }); return g.pl.yaw - y; }, full = sweep({}); near(sweep({ ...on, kaa: false }), full, 1e-9); near(sweep({ ...on, kaaPreset: 5 }), full, 1e-9, '强度选关闭'); near(sweep({ ...on, kaaSlow: 0, kaaRot: false }), full, 1e-9);
  const slow = sweep({ ...on, kaaRot: false }); assert.ok(slow < full * .85 && slow > full * .6, `${slow} / ${full}`); assert.ok(sweep({ ...on, kaaRot: false, kaaSlow: 60 }) < slow, '调大就更慢'); near(sweep({ ...on, kaaRot: false, kaaPreset: 0 }), slow, 1e-9, '和跟随强度无关');
  // 目标横着走：鼠标在动或按着移动键时，镜头跟上一部分；都没有就不跟
  const pull = (S, inp) => { const g = game(S, {}, at); run(g, 1, K); const t = g.targets[0], y = g.pl.yaw; g.moveTarget = (q, dt) => { q.x += 60 * dt; q.build(); }; let my = 0; for (let i = 0; i < 48; i++) { const m = inp.mdx || 0; my += m; g.update(1 / 240, { ...K, ...inp, mdx: m * (i % 2 ? 1 : -1) }); } return [g.pl.yaw - y, Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) / Math.PI * 180]; };
  const [a, real] = pull({ ...on, kaaSlow: 0 }, { mdx: 1e-4 }); near(a / real, .6, .06, '跟上六成'); near(pull(on, {})[0], 0, 1e-9, '鼠标没动就不跟'); near(pull({ ...on, kaa: false }, { mdx: 1e-4 })[0], 0, 1e-3); assert.ok(pull(on, { lx: .001 })[0] === 0 && pull({ ...on, kaaSlow: 0 }, { lx: 1 })[0] !== 0);
  // 手柄那边不受影响
  const pad = S => { const g = game(S, {}, at); run(g, 1, { ads: true }); run(g, .1, { ads: true, rx: .5 }); return g.pl.yaw; }; assert.equal(pad(on), pad({})); const four = game(on, { weapon: 'g7', optic: 4 }, at); run(four, 1.2, K); four.update(1 / 240, { ...K, mdx: .01 }); assert.equal(four.aa.on, true, '4 倍镜也有');
});
test('换弹速度：按倍数变快变慢，只影响调过的那把，一发一发装的也算', () => {
  const secs = (T, empty) => { const g = game({}, T); run(g, 1.2); g.gun.ammo = empty ? 0 : 2; const full = g.gun.magMax; g.update(1 / 240, { ...I0, reloadHit: true }); let t = 0; while (g.gun.state === 'reload' && t < 20) { g.update(1 / 240, I0); t += 1 / 240; } assert.equal(g.gun.ammo, full); return t; };
  for (const w of ['r301', 'wingman', 'mastiff', 'r3030']) for (const e of [true, false]) { const base = secs({ weapon: w }, e); for (const k of [.5, 1.25, 3]) near(secs({ weapon: w, rel: { [w]: k } }, e), base / k, .02, `${w} ${k} 倍`); near(secs({ weapon: w, rel: { r99: 4 } }, e), base, 1e-9, '调的是别的枪'); }
  const W = X.WBYID; assert.equal(X.reloadTime(W.r301, 3, 0), W.r301.re[3]); assert.equal(X.reloadTime(W.r301, 0, 5, 2), W.r301.rt[0] / 2); near(X.reloadTime(W.mastiff, 3, 0), W.mastiff.seg[0] + 4 * W.mastiff.seg[1], 1e-9);
});
test('起飞：瓦基大招 6.4 秒升到 150 米，喷气背包每秒 436，跳伞塔 10 秒到顶；到顶算漏掉一个', () => {
  const fly = (ai, o = {}, sec = 14) => { const g = game({}, {}, { groups: [{ ...X.GROUP0, ai, near: 30, far: 30, a: .5, b: .5, wait: .5, ...o }] }), t = g.targets[0], r = { top: 0, vy: 0, side: 0, up: null, end: null, away: 0 }; for (let i = 0; i < sec * 120; i++) { g.update(1 / 120, I0); if (t.fly && t.alive) { r.up ??= g.now; r.top = Math.max(r.top, t.y - t.ay); r.vy = Math.max(r.vy, t.vy); r.side = Math.max(r.side, Math.hypot(t.vx, t.vz)); r.away = Math.max(r.away, Math.hypot(t.x - t.ax, t.z - t.az)); } if (r.end == null && g.st.missed) r.end = g.now; } return { ...r, sec: r.end - r.up, g, t }; };
  const v = fly('valk', {}, 9); near(v.sec, 6.4, .15); near(v.top, 5900, 40); assert.equal(v.g.st.missed, 1); assert.equal(v.side, 0, '直上直下'); near(fly('valk', { speed: 2 }, 6).sec, 3.2, .1);
  const j = fly('jets', { arc: 30 }, 20); near(j.vy, 436, 20); near(j.side, 409, 8); near(j.top / X.M, 11, 1); assert.equal(j.g.st.missed, 0);
  const w = fly('tower'); near(w.sec, 9.95, .15); near(w.vy, 600, 1); assert.ok(w.away < 30, '挂在绳子边上'); const h = fly('tower', { jump: 100, a: .6, b: 1.2 }, 26); assert.ok(h.away > 30 && h.away < 90 && h.sec > w.sec, '跳下来再挂上去会慢一点');
  // 三座塔：绳子一直在；随机位置的塔跟着人换地方
  assert.equal(game({}, {}, { groups: [{ ...X.GROUP0, ai: 'tower', pts: [[0, 30], [-9, 30], [9, 30]] }] }).ropes.length, 3); assert.equal(w.g.ropes.length, 1); assert.deepEqual(w.g.ropes[0], [w.t.ax, w.t.az]);
});
test('近战：30 点伤害，够得着才算；打断换弹、这一下打完前不能开枪；打完马上换枪', () => {
  const S = { heir: 'claw' }, at = m => ({ groups: [{ ...X.GROUP0, ai: 'still', shield: 0, hp: 100, pts: [[0, m]] }] }), hit = (m, o = {}) => { const g = game(S, {}, at(m)); run(g, 1); if (o.yaw) g.pl.yaw = o.yaw; run(g, .3, { meleeHit: true }); return g; };
  const a = hit(2); assert.equal(a.targets[0].hp, 70); assert.deepEqual([a.st.dmg, a.st.hits, a.st.shots], [30, 0, 0], '不算进命中率'); assert.equal(hit(4).targets[0].hp, 100, '太远'); assert.equal(hit(2, { yaw: 80 }).targets[0].hp, 100, '没对着');
  const b = hit(2); run(b, .3, { meleeHit: true }); assert.equal(b.targets[0].hp, 70, '上一下没打完'); run(b, .4); run(b, .4, { meleeHit: true }); assert.equal(b.targets[0].hp, 40);
  const c = game(S); run(c, 1); c.gun.ammo = 5; run(c, .3, { reloadHit: true }); assert.equal(c.gun.state, 'reload'); run(c, .3, { meleeHit: true, fire: true }); assert.equal(c.gun.state, 'ready'); assert.equal(c.st.shots, 0); run(c, .6, { fire: true }); assert.ok(c.st.shots > 0);
  // 收着枪时：换弹键是检视，空手也一样；开镜把枪拿出来。打的时候按了换枪，打完就换
  const d = game(S); run(d, 1); run(d, .7, { stowHit: true }); assert.equal(d.away, true); d.ev.length = 0; run(d, .1, { reloadHit: true }); assert.ok(d.away && d.ev.some(e => e.k === 'look')); run(d, .1, { meleeHit: true }); run(d, .1, { swapHit: true }); assert.equal(d.away, true); run(d, .6); assert.equal(d.away, false); const n = game({ heir: 'none' }); run(n, 1); run(n, .7, { stowHit: true }); n.ev.length = 0; run(n, .1, { reloadHit: true }); assert.ok(n.away && n.ev.some(e => e.k === 'look')); run(n, .1, { ads: true }); assert.equal(n.away, false);
});
test('收着枪按开火是挥拳：按一下打一下，按住不会连着打，快打完时按的接上下一拳；枪不会拿出来，冲刺也不断', () => {
  const g = game(); run(g, 1); once(g, { stowHit: true }); run(g, .8); assert.ok(g.away); g.ev.length = 0; run(g, 2, { fire: true }); const n = () => g.ev.filter(e => e.k === 'melee').length; assert.deepEqual([n(), g.away, g.st.shots], [1, true, 0]); run(g, .1); once(g, { fire: true }); run(g, X.MEL.dur - .1); once(g, { fire: true }); run(g, .15); assert.equal(n(), 3, '早按了 0.1 秒，打完马上接上'); run(g, .2); once(g, { fire: true }); run(g, 1); assert.equal(n(), 3, '早太多的不算');
  const s = game(); run(s, 1); once(s, { stowHit: true }); run(s, .8); run(s, 1, FAST); once(s, { ...FAST, sprintHit: false, fire: true }); run(s, .1, { ly: 1 }); assert.ok(s.mel.t < .2 && s.pl.sprinting, '跑着打不会停下来'); const h = game(); run(h, 1); run(h, 1, { fire: true, stowHit: true }); assert.ok(h.away); assert.equal(h.mel.n, 0, '收枪以前就按着的，不算挥拳');
  const c = game(); c.count = 3; c.away = true; once(c, { fire: true }); assert.equal(c.mel.n, 0, '倒计时里不能打');
});
test('近战吸附：三米左右有人就扑过去，视角也转过去；太远、太偏、隔着箱子都不会；打中以后两边弹开，视角停 0.25 秒；关掉就没有', () => {
  const at = (m, o = {}, S = {}) => { const g = game(S, {}, { groups: [{ ...X.GROUP0, ai: 'still', shield: 0, hp: 400, pts: [[0, m]] }], ...o }); run(g, 1); return g; }, gap = g => Math.hypot(g.targets[0].x - g.pl.x, g.targets[0].z - g.pl.z), hp = g => g.targets[0].hp;
  const a = at(3.3), d0 = gap(a); once(a, { meleeHit: true }); run(a, X.MEL.hit - .01); const d1 = gap(a); assert.ok(d0 > 128 && d1 < 76, `${d0} → ${d1}`); assert.ok(Math.hypot(a.pl.vx, a.pl.vz) < 1e-9, '不改变速度'); assert.equal(hp(a), 400); run(a, .02); assert.equal(hp(a), 370); run(a, .24); near(a.targets[0].az - a.targets[0].z, X.MEL.push * X.MEL.pushT / 2, 3, '对方退了多少'); assert.ok(gap(a) > d1 + 55); run(a, 1); near(a.targets[0].z, a.targets[0].az, .01, '自己走回去');
  for (const [m, o, why] of [[3.7, {}, '太远'], [3, { boxes: [[0, 1.6, 3, .4, 2.4]] }, '隔着箱子']]) { const g = at(m, o), p = { ...g.pl }; once(g, { meleeHit: true }); run(g, .5); assert.deepEqual([g.pl.x, g.pl.yaw, hp(g)], [p.x, p.yaw, 400], why); const back = g.pl.z - p.z; assert.ok(o.boxes ? back > 10 && back < 30 : back === 0, why + ' 退了 ' + back); }          // 打在箱子上会被弹退半步
  const t = at(3); t.pl.yaw = 27; once(t, { meleeHit: true }); run(t, .2); near(t.view.yaw, 0, 2, '转过去了'); assert.equal(hp(t), 370); assert.equal(t.pl.pitch, 0, '站着不管上下'); const u = at(3); u.pl.yaw = 36; once(u, { meleeHit: true }); run(u, .5); near(u.pl.yaw, 36, 1e-9, '太偏'); assert.equal(hp(u), 400);
  const f = at(2); once(f, { meleeHit: true }); run(f, X.MEL.hit); const y = f.pl.yaw; run(f, .16, { rx: 1 }); near(f.pl.yaw, y, .01, '停住了'); run(f, .3, { rx: 1 }); assert.ok(f.pl.yaw > y + 5, '过后能转'); const off = at(1.8, {}, { lunge: false }); once(off, { meleeHit: true }); run(off, X.MEL.hit); near(off.pl.z, off.home.z, 1e-9); assert.equal(hp(off), 370); run(off, .16, { rx: 1 }); assert.ok(off.pl.yaw > 3, '关掉以后视角不停'); const far3 = at(3, {}, { lunge: false }); once(far3, { meleeHit: true }); run(far3, .5); assert.equal(hp(far3), 400); near(far3.pl.z, far3.home.z, 1e-9);
  const st = at(2, { walk: false }); once(st, { meleeHit: true }); run(st, .5); near(st.pl.x, st.home.x, 1e-9); near(st.pl.z, st.home.z, 1e-9); assert.equal(hp(st), 400, '不能走动的项目里人不动，太远就打不到');
});
test('近战：前面没有人，推着前就往前冲一小步；走着、蹲着会快一点，站着不动、冲刺都没有用', () => {
  const go = (inp, mel) => { const g = game({}, {}, { groups: far }), p = g.pl; run(g, 1, inp); const x = p.x, z = p.z; for (let i = 0; i < 720; i++) g.update(1 / 240, { ...I0, ...inp, sprintHit: false, meleeHit: mel }); return Math.hypot(p.x - x, p.z - z) / 3; };
  near(go({}, true), 0, 1e-9); near(go({ ly: 1 }, false), 173.5, .5); near(go({ ly: 1 }, true), 198, 6); near(go({ ly: 1, crouch: true }, true), 139, 8); assert.ok(go(FAST, true) - go(FAST, false) < 9); assert.ok(go({ ly: -1 }, true) < 174, '往后走不冲');
});
test('近战跟枪：你跟着它走、把它逼到场地边上，它都不贴在墙上，会从你旁边绕出来；退的时候朝着你，左右两边都会去', () => {
  const T = { diff: 1, body: 'mid', shield: 3, dur: 60 }; for (const [name, at, act] of [['跟着左右走', null, (g, t) => { const a = g.pl.yaw * Math.PI / 180, v = t.vx * Math.cos(a) + t.vz * Math.sin(a); return { lx: Math.abs(v) > 40 ? Math.sign(v) : 0, ly: .2 }; }], ['往前顶', null, () => ({ ly: 1 })], ['在墙边顶', [-1380, -600], () => ({ ly: .7 })], ['在墙角', [1400, 600], () => ({ ly: .4 })]]) for (const seed of [1, 2]) {
    const sp = X.cleanSpec(X.BUILTIN.find(b => b.id === 'track').make({ ...T, d: 8 })), g = game({}, {}, { ...sp, time: 0 }, seed); g.count = 0; if (at) { g.pl.x = at[0]; g.pl.z = at[1]; g.place(g.targets[0]); } const t = g.targets[0]; let wall = 0, n = 0, R = 0, L = 0; for (let i = 0; i < 60 * 40; i++) { g.pl.yaw = Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) / (Math.PI / 180); g.update(1 / 60, { ...I0, ...act(g, t) }); assert.ok(Number.isFinite(g.pl.x + t.x)); if (i < 60) continue; n++; if (t.dir > 0) R++; else if (t.dir < 0) L++; if (Math.min(1500 - Math.abs(t.x), 700 - t.z, t.z + 4500) < 24) wall++; }
    assert.ok(wall / n < .01, `${name}：${(100 * wall / n).toFixed(0)}% 的时间贴着墙`); assert.ok(Math.min(R, L) / n > .2, `${name}：老往一边跑 ${R} ${L}`);
  }
});
test('打空血立刻补满的靶子：补满的那一下腿不会甩出去，脚边也不多出一个倒下的人', () => {
  for (const id of ['track', 'recoil']) { const T = { diff: 2, body: 'mid', shield: 3, dur: 60 }, sp = X.cleanSpec(X.BUILTIN.find(b => b.id === id).make({ ...T, d: 8 })), g = game({}, { infinite: true }, { ...sp, time: 0 }, 2); g.count = 0; const t = g.targets[0]; let worst = 0;
    for (let i = 0; i < 60 * 30; i++) { g.pl.yaw = Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) / (Math.PI / 180); g.pl.pitch = -3; g.update(1 / 60, { ...I0, fire: true }); assert.equal(g.fallen.length, 0); if (i < 20 || !t.ground) continue; const J = t.rig.J; for (const q of [30, 39]) worst = Math.max(worst, Math.min(Math.hypot(J[q + 6] - J[q], J[q + 8] - J[q + 2]) - 6, J[q + 7] - t.y)); }
    assert.ok(g.st.kills > 3, `${id}：只打空了 ${g.st.kills} 次`); assert.ok(worst < 21, `${id}：脚甩到又高又远的地方去了 ${worst.toFixed(1)}`); }
});
test('人形靶挡得住人：走不穿、贴着能滑过去；靶子走过来会把人推开；球和空中的不挡', () => {
  const g = game({}, {}, { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 3]] }] }), t = g.targets[0], d = () => Math.hypot(t.x - g.pl.x, t.z - g.pl.z); run(g, 1); let m = 1e9; for (let i = 0; i < 480; i++) { g.update(1 / 240, { ...I0, ly: 1 }); m = Math.min(m, d()); } near(m, 30, .5); near(d(), 30, .5); const x0 = g.pl.x; g.pl.x += 20; run(g, 1.5, { ly: 1 }); assert.ok(g.pl.z < t.z - 40 && Math.abs(g.pl.x - x0) > 25, `从旁边滑过去 ${g.pl.x} ${g.pl.z - t.z}`);
  const b = game({}, {}, { groups: [{ ...X.GROUP0, shape: 'ball', ai: 'still', h: 1.5, pts: [[0, 2]] }] }); run(b, 1); const z = b.pl.z; run(b, 1.5, { ly: 1 }); assert.ok(b.pl.z < z - 200, '球不挡');
});
test('霰弹枪每两枪之间上膛的声音：最后一声正好在能打下一枪的时候，枪栓越好越快；最后一发打完没有；双持的左右交替', () => {
  for (const id of Object.keys(X.CYCLE)) for (let lvl = 0; lvl < 4; lvl++) {
    const g = game({ autoReload: false }, { weapon: id, lvl }), w = X.WBYID[id], T = 1 / X.rofOf(w, lvl); run(g, 1.6); g.ev.length = 0; const at = [], said = []; let t = 0; for (let i = 0; i < 240 * 14 && g.gun.ammo; i++) { g.update(1 / 240, { ...I0, fire: w.mode === 'auto' || i % 4 < 2 }); t += 1 / 240; for (const e of g.ev) if (e.k === 'shot') at.push(t); else if (e.k === 'cycle') said.push([t, e.s, e.pan]); g.ev.length = 0; } run(g, 1.5); const late = g.ev.filter(e => e.k === 'cycle').length;
    assert.equal(at.length, g.gun.magMax, id); assert.equal(late, 0, id + ' 打空以后不上膛'); const n = X.CYCLE[id].filter(c => !(c[0] === 0 && w.mode === 'auto')).length; assert.equal(said.length, n * (at.length - 1), id + ' ' + said.length);
    for (let i = 0; i + 1 < at.length; i++) { near(at[i + 1] - at[i], T, .013, id + ' 间隔'); const L = said.filter(s => s[0] > at[i] && s[0] <= at[i + 1]); assert.equal(L.length, n); if (w.mode === 'semi') { const left = at[i + 1] - L.at(-1)[0]; assert.ok(left > .025 && left < .06, `${id} 最后一声离下一枪 ${left}`); } if (w.dual) assert.equal(Math.sign(L[0][2]), -Math.sign(said[(i ? i - 1 : 1) * n][2])); }
  }
  // 全自动的松了手，才在能开下一枪的那一刻响一声
  const g = game({}, { weapon: 'eva', lvl: 3 }); run(g, 1.6); g.ev.length = 0; once(g, { fire: true }); run(g, .6); assert.deepEqual(g.ev.filter(e => e.k === 'cycle').map(e => e.s), ['bolt', 'tick']);
});
test('鼠标：转一圈的距离，和常用换算网站一致；没有目标补偿', () => {
  near(X.mouseCm({ ...S0, mouse: 1.5, dpi: 800 }), 34.64, .01); near(X.mouseCm({ ...S0, mouse: 1, dpi: 800 }), 51.95, .01); near(X.mouseCm({ ...S0, mouse: 5, dpi: 400 }), 20.78, .01); near(X.mouseCm(S0, .5), 2 * X.mouseCm(S0), 1e-9);
  const sp = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 8]] }] }, g = game({}, {}, sp); run(g, 1, { ads: true, pad: false }); assert.equal(g.aa.on, false); const y = g.pl.yaw; g.targets[0].x += 10; run(g, .3, { ads: true, pad: false }); assert.equal(g.pl.yaw, y, '镜头不会自己跟');
});
// ── 爬墙、翻越、MB：标准答案是 120 帧的游戏录像，画面左上角有坐标和速度 ──
// 正前方一堵 hu 高的墙，人贴着墙站好；back 是离墙多远
const crate = (hu, { S, T, back = 0, away, more = [] } = {}) => { const g = game(S, T, { groups: far, boxes: [[0, 4, 12, 3, hu / X.M], ...more] }); g.away = !!away; g.pl.z = g.cover[0][5] + 16 + back; return g; };
// 跳起来、翻上去，翻完前 lead 秒按 MB 的键。返回等了多久、翻了多久、翻完那一刻的速度
const vault = (g, { lead = .07, inp = { ly: 1 }, fps = 240 } = {}) => {
  const p = g.pl, o = {}; let t = 0, hit = false; once(g, { ...inp, jumpHit: true }, fps); while (!p.mt && t < 3) { once(g, inp, fps); t += 1 / fps; } o.wait = t; o.y0 = p.y; if (!p.mt) return o; o.s = p.mt.s; t = 0; g.ev.length = 0;
  while (p.mt && t < 3) { const now = !hit && lead > 0 && g.pulling <= lead; if (now) hit = true; once(g, { ...inp, boostHit: now }, fps); t += 1 / fps; } return Object.assign(o, { T: t, vx: p.vx, vz: p.vz, vy: p.vy, y: p.y, v: sp(g), ev: g.ev.filter(e => e.k === 'mb') });
};
const flight = (g, inp = { ly: 1 }) => { const y0 = g.pl.y; let top = 0, t = 0; while (!g.pl.ground && t < 3) { once(g, inp); t += 1 / 240; top = Math.max(top, g.pl.y - y0); } return { top, t }; };
test('MB：翻越的时长、弹出去的速度和高度，和录像一致；落地不按下蹲也会滑', () => {
  const a = crate(94, { away: true }); run(a, .3, { ly: 1, sprintHit: true }); const A = vault(a, { lead: .075 }); near(94 - A.y0, 64, 1.5, '边缘比脚高多少时搭上手'); near(A.T, .558, .012, '翻了多久'); near(A.v, 449, 1, '水平速度'); near(A.vy, 288, 4, '向上的速度'); assert.ok(A.ev[0].ok); near(A.ev[0].at, .075, .006);
  const F = flight(a); near(F.top, 55.4, 1); assert.ok(a.pl.sliding, '自动滑铲'); near(sp(a), 449, 3, '滑铲没有再加速'); const v0 = sp(a); run(a, .175); near(v0 - sp(a), 92, 12, '没按下蹲，刹得很快'); run(a, .5); assert.ok(!a.pl.sliding && sp(a) < 1, '停下来站好');
  const B = vault(crate(94), { lead: .1 }); near(B.v, 410, 1, '拿着枪：冲刺 260 加 150'); near(vault(crate(38)).T, .41, .03, '矮的'); near(vault(crate(12, { back: 0 })).T, .25, .03, '很矮的'); console.log('   翻 94 高用了 ' + A.T.toFixed(3) + ' 秒（录像 0.558），弹出去 ' + A.v.toFixed(0) + ' / ' + A.vy.toFixed(0) + '（录像 449 / 288）');
});
test('MB 的时机：最后 0.15 秒里按都行；按早了只是普通一跳，按晚了没有', () => {
  for (const lead of [.148, .1, .05, .01]) { const g = crate(67), r = vault(g, { lead }); assert.ok(r.ev[0].ok, lead + ' 秒'); near(r.v, 410, 1); assert.equal(g.st.mb.ok, 1); }
  for (const lead of [.16, .3]) { const g = crate(67), r = vault(g, { lead }); assert.equal(r.ev.length, 1); assert.equal(r.ev[0].ok, false); near(r.ev[0].by, lead - .15, .006, '早了多少'); near(r.v, 260, 1, '只有冲刺的速度'); near(r.vy, 290, 4, '普通一跳'); assert.deepEqual([g.st.mb.ok, g.st.mb.early, g.st.mb.n], [0, 1, 1]); }
  // 按早了以后，在时机里再按一次也没用
  { const g = crate(67); once(g, { ly: 1, jumpHit: true }); until(g, { ly: 1 }, g => g.pl.mt); once(g, { ly: 1, boostHit: true }); until(g, { ly: 1 }, g => g.pulling < .1); once(g, { ly: 1, boostHit: true }); until(g, { ly: 1 }, g => !g.pl.mt); near(sp(g), 260, 1); assert.equal(g.st.mb.ok, 0); }
  { const g = crate(67), r = vault(g, { lead: 0 }); assert.ok(g.pl.ground && r.vy === 0, '没按就站在上面'); assert.equal(g.st.mb.miss, 1); run(g, .08, { ly: 1 }); g.ev.length = 0; once(g, { ly: 1, boostHit: true }); const e = g.ev.find(e => e.k === 'mb'); near(e.by, -.08, .012, '晚了多少'); assert.deepEqual([g.st.mb.miss, g.st.mb.late], [0, 1]); run(g, .5, { ly: 1 }); g.ev.length = 0; once(g, { ly: 1, boostHit: true }); assert.ok(!g.ev.some(e => e.k === 'mb'), '早就翻完了，不算'); }
});
test('MB 的方向：往哪边推就往哪边弹，最多往回 45°；不推就朝着翻的方向', () => {
  const go = at => { const g = crate(67); once(g, { ly: 1, jumpHit: true }); until(g, { ly: 1 }, g => g.pl.mt); until(g, { ly: 1 }, g => g.pulling < .12); once(g, { ...at, boostHit: true }); until(g, at, g => !g.pl.mt); near(sp(g), 410, 1); return dir(g); };
  near(go({ ly: 1 }), 0, .1); near(go({ lx: 1 }), 90, .1, '右'); near(go({ lx: -.7071, ly: .7071 }), -45, .1); near(go({}), 0, .1, '松手'); near(Math.abs(go({ lx: .7071, ly: -.7071 })), 135, .5, '往回 45°');
});
test('MB 以后：键盘不能马上空中转弯，落地再跳没力气；落地滑铲不重置滑铲的冷却', () => {
  const turn = lead => { const g = crate(67); vault(g, { lead }); once(g, { lx: 1, tap: 1, tx: 1, ty: 0, pad: false }); return dir(g); }; assert.ok(Math.abs(turn(.07)) < 3, 'MB 以后转不动 ' + turn(.07)); assert.ok(turn(.3) > 30, '按早了是普通的跳，可以转');
  const f = crate(67); vault(f); flight(f, { crouch: true }); assert.ok(f.pl.slideCd < 1.2 && f.pl.slideCd > .8, '冷却从起飞那一刻算 ' + f.pl.slideCd); const g = crate(67); vault(g); flight(g, { ly: 1, crouch: true }); near(g.pl.slideCd, 2, .02, '落地时推着前，重新算'); run(g, .05, { ly: 1, crouch: true }); assert.ok(g.pl.sliding); once(g, { ly: 1, crouch: true, jumpHit: true }); near(flight(g, { ly: 1, crouch: true }).top, 50 * .3, 2, '马上再跳');
});
test('爬墙：抓墙的时机和每一段的速度，和录像一致；6 米以下能翻上去，再高就掉下来', () => {
  const g = crate(300, { away: true }), L = []; once(g, { ly: 1, jumpHit: true }); let t = 0, at = 0; while (t < 1.4) { once(g, { ly: 1 }); t += 1 / 240; if (g.pl.wall) { at ||= t; L.push([g.pl.y, g.pl.vy]); } } near(at, .25, .015, '跳起来多久抓住'); near(L[0][0], 50.6, 2); for (const [y, v] of [[78.3, 184.8], [97.9, 151.1], [115.3, 121.1], [132.8, 89.4], [146, 67.3]]) near(L.find(q => q[0] >= y)[1], v, 6, '爬到 ' + y);
  const up = h => { const g = crate(h); run(g, .2, { ly: 1, sprintHit: true }); once(g, { ly: 1, jumpHit: true }); for (let i = 0; i < 700 && !(g.pl.ground && g.pl.y > 1); i++) once(g, { ly: 1 }); return g.pl.y; }; for (const m of [1.1, 1.7, 2.6, 4, 5.9]) near(up(m * X.M), m * X.M, .5, m + ' 米'); for (const m of [6.4, 8]) assert.equal(up(m * X.M), 0, m + ' 米上不去');
  const w = crate(232.6, { away: true }); run(w, .2, { ly: 1 }); const r = vault(w, { lead: .5 }); near(r.wait, 1.1, .08, '爬了多久'); near(r.T, .692, .02, '最低的那种翻法'); near(r.v, 299, 1); near(r.vy, 290, 4);
});
test('爬墙时：下蹲、往回拉、扭头都会松手；横着爬；蹬墙跳越低弹得越高；场地边的岩壁不能爬', () => {
  const on = () => { const g = crate(300); once(g, { ly: 1, jumpHit: true }); until(g, { ly: 1 }, g => g.pl.wall); return g; }; for (const [n, f] of [['下蹲', g => run(g, .02, { ly: 1, crouch: true, crouchHit: true })], ['往回拉', g => run(g, .02, { ly: -1 })], ['扭头', g => { g.pl.yaw = 60; run(g, .02, { ly: 1 }); }]]) { const g = on(); f(g); assert.equal(g.pl.wall, null, n); until(g, {}, g => g.pl.ground); near(g.pl.y, 0, .01); }
  const s = on(); const x = s.pl.x; run(s, .4, { lx: 1 }); assert.ok(s.pl.wall && s.pl.x > x + 20, '横着爬'); run(s, 1, { lx: 1 }); assert.equal(s.pl.wall, null, '不往上爬，最多贴 1 秒');
  // 蹬：脚在 19 以下弹一点点；19 到 47 弹得最高；更高只往外弹
  const kick = y => { const g = on(); g.pl.y = y; g.pl.vy = 0; g.pl.wall.y0 = y; once(g, { jumpHit: true }); return [g.pl.vy, sp(g)]; }; near(kick(10)[0], 206, 5); near(kick(10)[1], 188, 1); near(Math.hypot(...kick(20)), 484, 10, '最大'); near(Math.hypot(...kick(46.5)), 350, 14, '最小'); assert.ok(kick(80)[0] < 0); near(kick(80)[1], 258, 1);
  const e = game({}, {}, { groups: far, start: [0, -14, 180] }); run(e, 3, FAST); once(e, { ly: 1, jumpHit: true }); run(e, .3, { ly: 1 }); assert.ok(!e.pl.wall && !e.pl.mt); run(e, .7, { ly: 1 }); assert.ok(!e.pl.wall && !e.pl.mt && e.pl.ground);
});
test('蹬墙跳：八次录像，弹起的速度、最高点、往外的速度都对得上', () => {
  // [哪一次, 蹬的时候离地多高, 之前的竖直速度, 沿着墙的速度, 按着前, 录像里向上, 合起来的横向, 最高点]
  for (const [n, z, v, side, held, up, out, top] of [['站着跳', 28, -198, 0, 0, 277, 258, 79.8], ['滑铲跳', 37, -53.5, 0, 0, 329, 258, 110], ['快蹲跳', 38.9, -35, 0, 0, 320, 258, 107.5], ['连跳疲劳', 21, 64, 0, 0, 401, 258, 128.4], ['空中转向', 32.2, -80, 296, 0, 355, 392, 117.5], ['按着前', 39.8, 20, 0, 1, 317, 57, 106.8], ['按着前，斜着来', 27.35, -132, 372, 1, 343, 376, 107], ['太低', 18.4, -144, 0, 0, 157, 188, 35]]) {
    const g = crate(300), p = g.pl; Object.assign(p, { y: z, vy: v, vx: side, vz: 0, ground: false, jumped: true, airT: 1, base: 0, wall: { b: g.cover[0], nx: 0, nz: 1, y0: z, t: .1 } }); g.ev.length = 0; g.kick(held, 0, -1); near(p.vy / up, 1, .02, n + ' 向上 ' + p.vy.toFixed(0)); near(sp(g), out, 6, n + ' 横向'); const e = g.ev.find(e => e.k === 'kick'); near(e.up, top, 3, n + ' 最高点'); assert.deepEqual([e.ok, e.zone, e.held], [n !== '太低' && !held, n === '太低' ? 0 : 1, !!held], n);
  }
});
test('蹬墙跳：起跳以后松开方向也能贴上墙；和录像里碰墙的时间、高度一致；按早、太高、没松前推分别记下来', () => {
  // 离墙多远、起跳时多快，照录像摆好。slide 是蹲着跳，跳起来 0.12 秒后松开
  const fly = (dist, v, slide, inp = {}) => { const g = crate(300, { away: true, back: dist }), p = g.pl; g.ev.length = 0; Object.assign(p, { vz: -v, run: 3 }, slide && { crouch: 1, crouchOn: true, sliding: true, slideT: .4, boost: 0 }); once(g, { jumpHit: true, crouch: slide, ...inp }); g.t0 = 0; return g; }, to = (g, slide, inp = {}) => { let t = 1 / 240; while (!g.pl.wall && t < 1.5 && !g.pl.ground) { once(g, { crouch: slide && t < .12, ...inp }); t += 1 / 240; } return t; };
  const a = fly(195.3, 293.7), ta = to(a); near(ta, .654, .02, '站着跳，碰墙的时间'); near(a.pl.y, 28, 3); once(a, { jumpHit: true }); near(a.pl.vy, 277, 12); const b = fly(157.6, 354.85, true), tb = to(b, true); near(tb, .446, .02, '滑铲跳，碰墙的时间'); near(b.pl.y, 37, 2); near(b.pl.vy, -53.5, 8); once(b, { jumpHit: true }); near(b.pl.vy, 329, 10); assert.deepEqual([b.st.wb.n, b.st.wb.ok], [1, 1]); let top = 0; until(b, {}, g => (top = Math.max(top, g.pl.y), g.pl.ground)); near(top, 110, 2, '最高点'); assert.ok(b.pl.z > b.cover[0][5] + 200, '弹出去 5 米以上');
  // 按早了：离碰到还有 0.1 秒。贴上以后不按，1 秒就掉下来
  const c = fly(157.6, 354.85, true); run(c, .35, {}); c.ev.length = 0; once(c, { jumpHit: true }); const e = c.ev.find(e => e.k === 'kick'); assert.ok(!e.ok && e.early > .04 && e.early < .12, '早了 ' + e?.early); assert.equal(c.st.wb.early, 1); to(c); assert.ok(c.pl.wall); const y = c.pl.y; run(c, .3); assert.ok(c.pl.wall && y - c.pl.y < 25, '不推方向也贴着，慢慢往下滑'); run(c, .9); assert.equal(c.pl.wall, null);
  const d = fly(60, 293.7); to(d); d.pl.y = 80; once(d, { jumpHit: true }); assert.equal(d.st.wb.high, 1); const h = fly(157.6, 354.85, true); to(h, true, { ly: 1 }); once(h, { ly: 1, jumpHit: true }); assert.deepEqual([h.st.wb.held, h.st.wb.ok], [1, 0]); assert.ok(sp(h) < 70); assert.equal(crate(300).closing, null, '站在地上没有提示'); { const q = fly(157.6, 354.85, true); run(q, .3, {}); const s = q.closing; assert.ok(s.left > .08 && s.left < .16 && s.zone === 1, JSON.stringify(s)); }
  // 蹬出去以后镜头往下点、侧倾，再回正
  run(b, .5); assert.equal(b.pl.dip, 0); const k = fly(157.6, 354.85, true); to(k, true); once(k, { jumpHit: true }); let dip = 0, tip = 0; for (let i = 0; i < 110; i++) { once(k, {}); dip = Math.max(dip, k.pl.dip); tip = Math.max(tip, k.pl.tip); } near(dip, 4.4, .3); near(tip, 4.1, .3); near(k.pl.dip, 0, .1);
});
test('矮墙也蹬得起来：四张地图里每一种高度都行；按着前推照样翻上去；不按跳就挂住；按着蹲不算；侧着推也行', () => {
  // 朝着 H 高的墙滑铲跳过去，离墙 D 起跳，跳起来以后按 air 推，碰到墙 late 秒以后按跳
  const go = (H, D, air = {}, late = .05, press = true) => { const g = crate(H, { back: 420 }), p = g.pl, b = g.cover[0]; let on = 0, up = false; for (let i = 0; i < 500; i++) { const d = p.z - b[5] - 16, slide = p.ground && !up && !p.sliding && d < D + 142 && sp(g) > 215; if (!p.ground) up = true; if (up && d < 1.5) on += 1 / 240; g.ev.length = 0; once(g, up ? { ...air, jumpHit: press && on > late && on < late + .006 } : { ly: 1, sprintHit: true, crouch: slide || p.sliding, crouchHit: slide, jumpHit: p.sliding && d < D }); const e = g.ev.find(e => e.k === 'kick' && !e.early); if (e) return [e.ok ? '蹬成' : 'kick' + e.zone, g]; if (up && g.pl.mt) return [g.pl.mt.hung || !air.ly ? '挂住' : '翻', g]; if (up && p.ground) return ['落地', g]; } return ['', g]; };
  const HS = new Set([1.35, 1.5, 1.7, 2.2, 2.5, 3, 4]); for (const f of readdirSync(new URL('../maps/', import.meta.url)).filter(f => f.endsWith('.json'))) for (const q of JSON.parse(readFileSync(new URL('../maps/' + f, import.meta.url), 'utf8')).boxes) { const h = Array.isArray(q) ? q[4] : q.h; if (h >= 1.3 && h <= 6) HS.add(Math.round(h * 100) / 100); } const bad = []; /* 一米三的，跳高一点就直接落到上面了，能蹬的距离窄一些 */ for (const m of HS) { let ok = 0, n = 0; for (const D of [110, 125, 140, 155]) for (const late of [.01, .06, .1]) { n++; ok += go(m * X.M, D, {}, late)[0] === '蹬成'; } if (ok < n * (m < 1.45 ? .25 : .45)) bad.push(`${m} 米 ${ok}/${n}`); } assert.deepEqual(bad, [], '这些高度蹬不起来'); assert.ok(HS.size > 9, '地图里的高度 ' + HS.size);
  const [r, g] = go(2.2 * X.M, 138); assert.equal(r, '蹬成'); assert.ok(g.pl.vz > 200 && g.pl.vy > 230, `往外 ${g.pl.vz.toFixed(0)}、往上 ${g.pl.vy.toFixed(0)}`); let top = 0; until(g, {}, g => (top = Math.max(top, g.pl.y), g.pl.ground)); assert.ok(top > 80 && g.pl.z > g.cover[0][5] + 190, `最高 ${top.toFixed(0)}`); assert.equal(g.pl.rub, null);
  assert.equal(go(2.2 * X.M, 138, { ly: 1 }, .05, false)[0], '翻', '推着前面照样翻上去'); assert.equal(go(2.2 * X.M, 138, {}, .05, false)[0], '挂住', '不按跳，过一会儿挂在边上'); assert.equal(go(2.2 * X.M, 138, { lx: 1 })[0], '蹬成', '侧着推'); assert.notEqual(go(2.2 * X.M, 138, { crouch: true })[0], '蹬成', '按着蹲不行'); assert.notEqual(go(.9 * X.M, 138)[0], '挂住');
});
test('“蹬墙跳”训练：在两面墙之间来回蹬，成绩是成功的次数', () => {
  const B = X.BUILTIN.find(b => b.id === 'wall'), g = new X.Game({ ...S0 }, { ...T0 }, X.cleanSpec({ ...X.SPEC0, ...B.make({ dur: 60 }) }), 3), p = g.pl; g.count = 0; let t = 0, back = false; assert.equal(g.cover.length, 2); for (const t of g.targets) for (const b of g.cover) assert.ok(t.x < b[0] - 20 || t.x > b[3] + 20 || t.z < b[2] - 20 || t.z > b[5] + 20, '靶子不在墙里');
  while (t < 30) { const w = g.wallAt(1e4, .7), d = w ? w.d : 1e9, v = Math.hypot(p.vx, p.vz), slide = p.ground && !p.sliding && !back && d < X.CLIMB.run[0] && d > 200 && v > 215; if (p.ground && !p.sliding && !slide) back = d < (back ? 420 : 200); g.update(1 / 120, { ...I0, ly: p.ground ? (back ? -1 : 1) : 0, sprintHit: true, crouch: slide || p.sliding, crouchHit: slide, jumpHit: (p.sliding && d < X.CLIMB.run[1]) || !!p.wall }); g.ev.length = 0; t += 1 / 120; }
  assert.ok(g.st.wb.ok >= 5 && g.st.wb.ok === g.st.wb.n, JSON.stringify(g.st.wb)); assert.equal(g.score(), g.st.wb.ok); console.log(`   30 秒蹬成 ${g.st.wb.ok} 次，最高 ${(g.st.wb.top / X.M).toFixed(1)} 米`);
});
test('“蹬墙跳”训练地上的线：照着做就能成，前后差半米、按键慢一点也多半能成', () => {
  const B = X.BUILTIN.find(b => b.id === 'wall'), go = (slideAt, jumpAt, away, late) => { const g = new X.Game({ ...S0 }, { ...T0 }, X.cleanSpec({ ...X.SPEC0, ...B.make({ dur: 60 }) }), 3), p = g.pl; g.count = 0; g.away = away; let on = 0; for (let i = 0; i < 480; i++) { const w = g.wallAt(1e4, .7), d = w ? w.d : 1e9, slide = p.ground && !p.sliding && d < slideAt && p.jumpT > 1; on = p.wall ? on + 1 / 120 : 0; g.update(1 / 120, { ...I0, ly: p.ground ? 1 : 0, sprintHit: true, crouch: slide || p.sliding, crouchHit: slide, jumpHit: (p.sliding && d < jumpAt) || on > late }); const e = g.ev.find(e => e.k === 'kick' && !e.early); g.ev.length = 0; if (e) return e.ok; if (p.ground && i > 60 && p.landT < .02 && p.jumpT < 2) return false; } return false; };
  const [s, j] = X.CLIMB.run; for (const away of [false, true]) for (const late of [.01, .06, .12]) assert.ok(go(s, j, away, late), `正好在线上 ${away} ${late}`); let n = 0, ok = 0; for (const away of [false, true]) for (const a of [-20, -10, 0, 10, 20]) for (const b of [-20, -10, 0, 10, 20]) for (const late of [.03, .1]) { n++; ok += go(s + a, j + b, away, late); } assert.ok(ok / n > .92, ok + '/' + n); console.log(`   前后差半米以内 ${n} 种起跳成了 ${ok} 种`);
});
test('翻的时候：松手会挂住，挂着不能 MB；往回拉或下蹲就掉下来；上面站不下人就不翻', () => {
  const hang = () => { const g = crate(94); once(g, { ly: 1, jumpHit: true }); until(g, { ly: 1 }, g => g.pl.mt); run(g, 1, {}); assert.ok(g.pl.mt?.hung, '挂住了'); return g; };
  const a = hang(); assert.equal(g0(a), -1); once(a, { ly: 1, boostHit: true }); until(a, { ly: 1 }, g => !g.pl.mt); assert.ok(a.pl.ground); assert.equal(a.st.mb.ok, 0); near(a.pl.y, 94, .3, '再推就上去'); const b = hang(); once(b, { crouch: true, crouchHit: true }); assert.equal(b.pl.mt, null); until(b, {}, g => g.pl.ground); near(b.pl.y, 0, .01);
  const c = crate(94); once(c, { ly: 1, jumpHit: true }); until(c, { ly: 1 }, g => g.pl.mt); run(c, .1, { ly: 1 }); once(c, { ly: -1 }); assert.equal(c.pl.mt, null, '往回拉'); assert.ok(c.pl.z >= c.cover[0][5] + 15.9, '退回墙外');
  const d = crate(67, { more: [[0, 4.6, 12, 2, 5]] }); d.pl.z = d.cover[0][5] + 16; once(d, { ly: 1, jumpHit: true }); run(d, .5, { ly: 1 }); assert.ok(d.pl.y < 190, '紧挨着一堵高墙'); const z = d.cover[0]; assert.ok(!(d.pl.ground && d.pl.y > 60 && d.pl.z < z[5] - 40), '不会卡进高墙里');
});
const g0 = g => g.pulling;
test('翻的时候不能开镜；矮箱子手里还拿着枪能腰射，爬高墙时枪收着', () => {
  const g = crate(43); run(g, 1.2, { ads: true }); assert.equal(g.gun.z, 1); once(g, { ly: 1, jumpHit: true, ads: true }); until(g, { ly: 1, ads: true }, g => g.pl.mt); run(g, .22, { ly: 1, ads: true, fire: true }); assert.ok(g.pl.mt && !g.pl.hands); assert.ok(g.gun.z < .3, '镜收起来了 ' + g.gun.z); assert.ok(g.st.shots > 0, '能开枪');
  const h = crate(220); run(h, 1.2); once(h, { ly: 1, jumpHit: true }); until(h, { ly: 1 }, g => g.pl.wall); run(h, .3, { ly: 1, fire: true }); assert.ok(h.pl.hands); assert.equal(h.st.shots, 0, '爬墙时打不了枪');
});
test('MB 和帧率无关：30 到 1000 帧，速度、高度、翻多久都一样', () => { const R = [30, 60, 144, 240, 360, 500, 1000].map(fps => { const g = crate(67), r = vault(g, { lead: .09, fps }); return [r.T, r.v, r.y + flight(g).top - 67]; }); for (const r of R) { near(r[0], R[3][0], .036); near(r[1], 410, 1); near(r[2], 56, 1); } });
test('在箱子堆里乱跑乱跳：不会卡进箱子、掉到地下、跑出场地', () => {
  const r = X.makeRng(77); let n = 0, ok = 0; for (let k = 0; k < 40; k++) {
    const boxes = Array.from({ length: 14 }, () => [r() * 16 - 8, r() * 16 - 4, 1 + r() * 4, .5 + r() * 3, .3 + r() * 6]), g = game({ autoSprint: true }, {}, { groups: far, boxes }, k + 1), p = g.pl; let inp = {};
    for (let i = 0; i < 60 * 40; i++) { if (i % 40 === 0) { const b = g.cover[Math.floor(r() * 14)]; if (r() < .8) p.yaw = Math.atan2((b[0] + b[3]) / 2 - p.x, p.z - (b[2] + b[5]) / 2) * 180 / Math.PI + (r() - .5) * 40; } if (i % 40 === 0) inp = { lx: r() * .8 - .4, ly: r() < .92 ? 1 : -1, rx: (r() - .5) * .6, crouch: r() < .1 && k % 2 < 1 }; const down = r() < .004; g.update(1 / 60, { ...I0, ...inp, jump: r() < .3, jumpHit: r() < .1, crouchHit: down, duckHit: down && k % 2 > 0, boostHit: r() < .05, stowHit: r() < .002 }); g.ev.length = 0; assert.ok(Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz + g.view.pitch) && p.y > -.01 && p.y < 700 && Math.abs(p.x) < 1500 && Math.abs(p.z) < 4500, `${p.x} ${p.y} ${p.z}`); if (!p.mt) for (const b of g.cover) if (p.y < b[4] - X.MOVE.step - 1) { const d = Math.min(p.x - b[0] + 16, b[3] + 16 - p.x, p.z - b[2] + 16, b[5] + 16 - p.z); assert.ok(d < 16, `卡在箱子里 ${d.toFixed(1)}`); } }
    n += g.st.mb.n; ok += g.st.mb.ok; } console.log(`   翻了 ${n} 次，碰巧 MB ${ok} 次`); assert.ok(n > 40 && ok > 2, `翻了 ${n} 次，成 ${ok} 次`);
});
test('“MB 身法”：连着跑五个箱子，每个都能接上；高的箱子先爬一段', () => {
  const B = X.BUILTIN.find(b => b.id === 'mb'); for (let high = 0; high < 4; high++) for (const away of [false, true]) {
    const g = new X.Game({ ...S0 }, { ...T0 }, X.cleanSpec({ ...X.SPEC0, ...B.make({ high, dur: 60 }) }), 3); g.count = 0; g.away = away; let t = 0, hit = false, last = 0; assert.equal(g.cover.length, 5); while (t < 14 && g.st.mb.ok < 5) { const p = g.pl, nx = g.cover.find(b => b[5] < p.z && b[4] > p.y + 1), d = nx ? p.z - nx[5] : 1e9, jump = p.ground && d < 40 && t - last > .2; if (jump) last = t; if (!p.mt) hit = false; const now = !hit && g.pulling > 0 && g.pulling < .1; if (now) hit = true; g.update(1 / 120, { ...I0, ly: 1, sprintHit: true, jumpHit: jump, boostHit: now }); g.ev.length = 0; t += 1 / 120; }
    assert.equal(g.st.mb.ok, 5, `高度 ${high} ${away ? '收枪' : '拿枪'} 只成了 ${g.st.mb.ok} 次`); assert.equal(g.score(), 5); assert.ok(t < 13); if (!away) console.log(`   ${X.HIGH[high].n}：五个箱子 ${t.toFixed(1)} 秒`); }
});
// ── 1v1 里的受击反馈 ──
const duel = (o = {}) => { const g = game({}, {}, { groups: [{ ...X.GROUP0, ai: 'still', fire: 1, shield: 2, pts: [[0, 8]], wait: 1.1, ...o }], shield: 3 }); run(g, .1); g.targets[0].gunT = -99; g.ev.length = 0; return g; }, foe = g => g.targets[0], bang = (g, d = 15) => { g.ev.length = 0; g.hurt(d, { from: foe(g) }); return g.ev.find(e => e.k === 'hurt'); };
test('被打中：分得清打在护甲上还是身上，护甲碎了、挨了多少、对手还剩多少都报出来；准星不动', () => {
  const g = duel(), y = g.view.yaw, p = g.view.pitch; let e = bang(g); assert.deepEqual([e.flesh, e.broke, e.tier], [false, false, 3]); near(e.yaw, 0, .5); g.pl.sh = 10; e = bang(g); assert.deepEqual([e.flesh, e.broke], [true, true]); e = bang(g); assert.deepEqual([e.flesh, e.broke], [true, false]); assert.equal(g.pl.got, 45); assert.equal(g.st.got, 45); g.now += 0; assert.deepEqual([g.view.yaw, g.view.pitch], [y, p]); run(g, .1); assert.deepEqual([g.view.yaw, g.view.pitch], [y, p], '被枪打中准星不抖');
  foe(g).sh = 20; foe(g).hp = 60; g.pl.hp = 5; bang(g); assert.equal(g.ev.find(e => e.k === 'die').left, 80); assert.deepEqual([g.pl.hp, g.pl.got, g.st.deaths], [100, 0, 1]);
});
test('对手中枪会顿一下，被打倒会往后倒下、躺一会儿再消失，自己照常重新出现', () => {
  const s = (g, part, d = 12) => { const t = foe(g); g.damage(t, part, { dm: { b: d, h: d, l: d }, id: Math.random(), t: 0, x: t.x, y: t.y + 48, z: t.z, vx: 0, vz: -900 }); }, z = (g, i) => foe(g).caps[i * 8 + 2] - foe(g).z; const g = duel(), h0 = z(g, 0), l0 = z(g, 8); bang(g, 30); s(g, 0); once(g, {}); assert.ok(h0 - z(g, 0) > 2 && h0 - z(g, 0) < 5, '头往后 ' + (h0 - z(g, 0))); near(z(g, 8), l0, .05, '脚不动'); for (let i = 0; i < 9; i++) s(g, 0, 1); once(g, {}); assert.ok(h0 - z(g, 0) < 5, '连着打也不会越晃越远'); run(g, .5); near(z(g, 0), h0, .3, '回正');
  foe(g).sh = 0; g.ev.length = 0; s(g, 1, 500); assert.equal(g.ev.find(e => e.k === 'won').got, 30); assert.equal(g.pl.got, 0); assert.equal(g.fallen.length, 1); run(g, .55); const o = g.fallen[0], c = o.caps; assert.ok(!foe(g).alive); for (let i = 0; i < 11; i++) assert.ok(c[i * 8 + 1] < 24 && c[i * 8 + 1] >= 1.5, i + ' 躺在地上 ' + c[i * 8 + 1]); assert.ok(c[2] - o.z < -30, '往后倒 ' + (c[2] - o.z)); run(g, .7); assert.ok(foe(g).alive && !g.fallen.length, '躺完就没了'); assert.ok(foe(g).caps[1] > 60, '下一个站着');
  // 不还击的靶子挨枪不晃，被打倒一样会倒；球没有身子，不会倒
  const q = duel({ fire: 0 }), k = z(q, 0); s(q, 0); once(q, {}); near(z(q, 0), k, .02); foe(q).sh = 0; q.ev.length = 0; s(q, 1, 500); assert.equal(q.fallen.length, 1); assert.ok(!q.ev.some(e => e.k === 'won')); const b = duel({ fire: 0, shape: 'ball' }); foe(b).sh = 0; s(b, 1, 500); assert.equal(b.fallen.length, 0); const m = game({}, {}, { groups: [{ ...X.GROUP0, ai: 'still', n: 12, arc: 60, near: 5, far: 30, wait: 9 }] }); run(m, .1); for (const t of m.targets) { t.sh = 0; m.damage(t, 1, { dm: { b: 500, h: 500, l: 500 }, id: Math.random(), t: 0, x: t.x, y: 48, z: t.z, vx: 0, vz: -900 }); } assert.equal(m.fallen.length, 8, '最多同时躺着八个');
});
test('1v1 放箱子：对手不会卡住，隔着箱子打不中', () => {
  const B = X.BUILTIN.find(b => b.id === 'duel'), T = { d: 14, dur: 30, diff: 2, shield: 3, fireback: true }; assert.equal(B.make(T).boxes.length, 0); for (const d of [5, 14, 40]) { const g = new X.Game(S0, T0, X.cleanSpec({ ...X.SPEC0, ...B.make({ ...T, d, box: true }) }), 9); g.count = 0; assert.equal(g.cover.length, 7); let far = 0; const t = foe(g), x0 = t.x; for (let i = 0; i < 1800; i++) { g.update(1 / 60, I0); g.ev.length = 0; far = Math.max(far, Math.abs(t.x - x0)); for (const b of g.cover) assert.ok(t.y >= b[4] - 23 || !(t.x > b[0] - 15 && t.x < b[3] + 15 && t.z > b[2] - 15 && t.z < b[5] + 15), '卡进箱子'); } assert.ok(far > 40, d + ' 米时对手走动了 ' + far); }
});
// ── 外圈气泡：内圈外面再大一圈，力度小得多，越往外越弱 ──
const ringed = out => { const g = game({ aaOut: out, aaMin: 0 }, { optic: 1 }, { walk: false, groups: [{ ...X.GROUP0, ai: 'still', near: 14, far: 14 }] }); run(g, .4, { ads: true }); return g; }, forceAt = (g, e) => { const t = g.targets[0], p = g.pl, hd = Math.hypot(t.x - p.x, t.z - p.z), R = g.bubble(t, hd), y = Math.atan2(t.x - p.x, -(t.z - p.z)) * 180 / Math.PI, a = Math.atan2(R * e, hd) * 180 / Math.PI; g.aa.t = null; g.aa.w = 0; return g.scan(p.x, p.y + p.eye, p.z, y + a, -2, X.RINGS[g.S.aaOut], 0).w; };
test('三个圈：减速的那圈最窄，跟随的那圈宽得多、里面是满的，再外面很弱、一路降到零；关掉就和以前一模一样', () => {
  const at = (g, e) => { const w = forceAt(g, e), t = g.targets[0], R = g.bubble(t, Math.hypot(t.x - g.pl.x, t.z - g.pl.z)); return [w, g.aa.s, R]; }; for (const out of [1, 2, 3]) { const g = ringed(out), q = X.RINGS[out], R = at(g, 0)[2], A = 1 + q.a / R, D = 1 + q.k / R, L = Array.from({ length: 160 }, (_, i) => at(g, i / 159 * D * 1.04)); near(L[0][0], 1, 1e-6); near(L[0][1], 1, 1e-6); near(at(g, A * .82)[0], 1, 1e-6, '跟随的那圈里是满的'); assert.equal(at(g, 1.01)[1], 0, '减速只在最里面'); assert.ok(at(g, .9)[1] > .3); for (let i = 1; i < L.length; i++) { assert.ok(L[i][0] <= L[i - 1][0] + 1e-9, '越往外越弱'); assert.ok(L[i - 1][0] - L[i][0] < .13, '一格一格降，不是一下没有'); } const mid = at(g, (A * 1.08 + D) / 2)[0]; assert.ok(mid > .02 && mid < .4, `最外圈里 ${mid.toFixed(2)}`); assert.equal(at(g, D * 1.01)[0], 0); }
  { const g = ringed(2), R = at(g, 0)[2]; near(R, 21.2, 1, '12 到 14 米，减速的那圈半宽'); near(R + X.RINGS[2].a, 49, 2, '跟随的那圈半宽：玩家量出来 46 到 55'); } const g = ringed(0); near(forceAt(g, .9), .5, .02, '关掉：和以前一样在八成到边上降完'); near(g.aa.s, g.aa.w, 1e-9); assert.equal(forceAt(g, 1.01), 0); assert.deepEqual([X.aidOf({ ...S0, aaOut: 2 }, false).ring.k, X.aidOf({ ...S0, aaOut: 2, aaPreset: 5 }, false).ring.k, X.aidOf(S0, false).ring.k], [X.RINGS[2].k, 0, 0]);
});
test('外圈气泡：滑出去以后还跟着一点，力度是慢慢退的；躲到掩体后面马上没有；帧率不影响', () => {
  const slip = (out, fps = 240) => { const g = game({ aaOut: out }, { optic: 1 }, { walk: false, groups: [{ ...X.GROUP0, ai: 'still', near: 14, far: 14 }] }), t = g.targets[0]; run(g, .6, { ads: true }, fps); g.pl.yaw = Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) * 180 / Math.PI; g.pl.pitch = -2; const y = g.pl.yaw; g.moveTarget = (q, dt) => { q.x += 170 * dt; q.build(); }; run(g, .8, { ads: true, rx: .2 }, fps); return g.pl.yaw - y; }, none = slip(0), L = [1, 2, 3].map(o => slip(o)); assert.ok(L[0] > none + .05 && L[1] > L[0] + .1 && L[2] > L[1], `多跟了多少度：关 ${none.toFixed(2)}，${L.map(v => v.toFixed(2))}`); alike('滑出去', fps => slip(2, fps), .4);
  const g = ringed(2), t = g.targets[0]; forceAt(g, .2); let w = g.aa.w, n = 0; const p = g.pl, look = e => { const hd = Math.hypot(t.x - p.x, t.z - p.z); return Math.atan2(t.x - p.x, -(t.z - p.z)) * 180 / Math.PI + Math.atan2(g.bubble(t, hd) * e, hd) * 180 / Math.PI; }; for (; n < 200 && w > .02; n++) { const v = g.scan(p.x, p.y + p.eye, p.z, look(4), -2, X.RINGS[2], 1 / 240).w; assert.ok(v <= w && w - v < .08, '一下子没有了'); w = v; } assert.ok(n > 40 && n < 160, `退完用了 ${(n / 240).toFixed(2)} 秒`); forceAt(g, .2); g.cover.push([-1e4, 0, (p.z + t.z) / 2 - 5, 1e4, 400, (p.z + t.z) / 2 + 5]); g.scan(p.x, p.y + p.eye, p.z, look(.2), -2, X.RINGS[2], 1 / 240); assert.equal(g.aa.t, null, '挡住了就没有');
});
// ── 灵敏度表、加速曲线、响应曲线：照游戏文件 ──
test('1–8 档的转速、加速、延迟、门槛，和玩家从 Apex 的 VPK 里拆出来的表一格不差', () => {
  // 每行：左右、上下、额外左右、额外上下、延迟、启动时间、门槛
  const T = { hip: [[50, 50, 60, 0, .05, .5, 20], [80, 50, 150, 120, 0, .3, 30], [160, 120, 220, 0, 0, .33, 50], [240, 200, 220, 0, 0, .3, 55], [380, 240, 0, 0, 0, 0, 60], [450, 300, 0, 0, 0, 0, 60], [500, 500, 0, 0, 0, 0, 60], [500, 500, 0, 0, 0, 0, -1]], ads: [[35, 35, 20, 0, .05, .5, 20], [60, 50, 35, 35, 0, .5, 20], [110, 75, 30, 30, .25, 1, 30], [150, 80, 0, 0, 0, 0, 35], [200, 90, 0, 0, 0, 0, 50], [450, 300, 0, 0, 0, 0, -1], [500, 500, 0, 0, 0, 0, -1], [500, 500, 0, 0, 0, 0, -1]] };
  for (const k in T) assert.deepEqual(X.SENS[k].map((s, i) => [s[0], s[1], s[2], s[3], s[5], s[4], X.CUT[k][i]]), T[k], k);
});
test('推满以后的额外转速先慢后快：三成时间到 15%，六成到 40%；离开圆边从头来；帧率不影响', () => {
  near(X.AREA, .385, 1e-9); for (const [a, b] of [[0, 0], [.15, .075], [.3, .15], [.45, .275], [.6, .4], [.8, .7], [1, 1]]) near(X.polyAt(X.ACCEL, a), b, 1e-9);
  // 43bug 开镜：延迟 0.25 秒，启动 1 秒，额外 30
  const at = (sec, fps = 240) => { const g = game({ sensMode: 'bug', bugBase: 3, curve: 4, aaPreset: 5 }, {}, { groups: [] }); run(g, .6, { ads: true }, fps); run(g, sec, { ads: true, rx: 1 }, fps); return g.look.yaw; }; for (const [t, v] of [[.2, 110], [.55, 110 + 4.5], [.85, 110 + 12], [1.25, 140], [2, 140]]) for (const fps of [60, 240]) near(at(t, fps), v, .35, `${t} 秒，${fps} 帧`);
});
test('五条响应曲线：线性、传统平方、稳定三次方；精细推满才快；高速推四分之一就满；到头都是 100%', () => {
  const f = (i, t) => X.lookOut(t, X.CURVES[i]); for (let i = 0; i < 5; i++) { near(f(i, 0), 0, 1e-9); near(f(i, 1), 1, 1e-9); let w = 0; for (let t = 0; t <= 1; t += .01) { const v = f(i, t); assert.ok(v >= w - 1e-9, X.CURVES[i].n + ' 不能往回掉'); w = v; } }
  near(f(4, .5), .5, 1e-9); near(f(0, .5), .25, 1e-9); near(f(1, .5), .125, 1e-9); near(f(2, .1), .064, 1e-9); near(f(2, .5), (.4 + .2 * .4 / .88) ** 3, 1e-9); near(f(2, .98), .216, 1e-9); near(f(2, .99), 1, 1e-9); near(f(3, .125), .25, 1e-9); near(f(3, .25), 1, 1e-9); near(f(3, .6), 1, 1e-9); assert.ok(!X.CURVES.some(c => c.approx));
});
// ── C 型：近处互相横移时，顺着他推不减速，跟随补强一点；数字越小越容易，自定义没有 ──
// 准星一直摆在人正中间，人每秒走 v 单位，推 rx：一步里视角转了几度（折成每秒）
const glide = (S, d, v, rx, o = {}) => { const g = game({ aaMin: 0, aaPreset: 0, aaSlow: 35, aaRot: true, aaWhen: 0, aaOut: 2, aaCee: 1, smoothRecoil: 0, curve: 4, dzLook: 0, ...S }, { optic: 1 }, { walk: false, groups: [{ ...X.GROUP0, ai: 'still', near: d, far: d }] }), t = g.targets[0], fps = 240; run(g, .5, { ads: !o.hip }); t.x = -v * .3; g.moveTarget = (q, dt) => { q.x += v * dt; q.build(); }; let turn = 0, n = 0; for (let i = 0; i < .5 * fps; i++) { g.pl.yaw = Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) * 180 / Math.PI; const y = g.pl.yaw; g.update(1 / fps, { ...I0, ads: !o.hip, rx, tm: 0 }); if (i > .3 * fps) { turn += X.wrap180(g.pl.yaw - y) * fps; n++; } } return { turn: turn / n, c: g.aa.c }; };
const BUG = b => ({ sensMode: 'bug', bugBase: b }), ALC = { sensMode: 'alc' }, NUM = a => ({ sensMode: 'num', ads: a }), V9 = 173;
test('C 型的门槛就是引擎灵敏度表里的那一列；自定义没有；键鼠和滑动按 4-3', () => {
  assert.deepEqual(X.CUT, { hip: [20, 30, 50, 55, 60, 60, 60, -1], ads: [20, 20, 30, 35, 50, -1, -1, -1] }); const c = (S, dk, ads = true) => X.cutOf({ ...S0, ...S }, dk, ads, 1);
  assert.deepEqual([1, 2, 3].map(b => c(BUG(b), false)), [20, 20, 30]); assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(a => c(NUM(a), false)), X.CUT.ads); assert.equal(c(BUG(1), false, false), 55); assert.equal(c(ALC, false), -1); assert.equal(c(ALC, true), 30); assert.equal(c({ ...ALC, tMode: 'swipe' }, 'tp', false), 55); assert.equal(c({ ...ALC, tMode: 'stick' }, 'tp'), -1); assert.equal(c({ ...NUM(3), perOptic: true, adsLv: [4, 1, 4, 4] }, false), 20);
});
test('原版不受影响：C 的力度怎么改都一样；C 型在远处、对手站着、自定义、开镜 6 档，也和原版一模一样', () => {
  for (const S of [BUG(1), BUG(3), ALC]) assert.equal(glide({ ...S, aaKind: 0, aaCee: 0 }, 5, V9, .4).turn, glide({ ...S, aaKind: 0, aaCee: 2 }, 5, V9, .4).turn);
  for (const [S, d, v] of [[ALC, 5, V9], [NUM(6), 5, V9], [BUG(1), 20, V9], [BUG(3), 12, V9], [BUG(1), 5, 0]]) { const a = glide({ ...S, aaKind: 0 }, d, v, .4), b = glide({ ...S, aaKind: 1 }, d, v, .4); near(b.turn, a.turn, 1e-9, JSON.stringify([S, d, v])); assert.equal(b.c, 0); }
});
test('C 型在近处：顺着他推不减速、跟得更多；反着推照样减速，但是跟随一样补强；力度分三档', () => {
  const w = Math.atan2(V9 / 240, 5 * X.M) * 180 / Math.PI * 240, full = .4 * 112, A = k => glide({ ...BUG(1), aaKind: k }, 5, V9, .4).turn, Z = k => glide({ ...BUG(1), aaKind: k }, 5, V9, -.4).turn, rate = .4 / .98 * 112;
  near(A(0), rate * .65 + w * .3, 1.2, '原版：慢 35%，跟三成'); near(A(1), rate + w * (.3 + .7 * .35), 1.2, 'C 型：不慢，跟 54.5%'); near(Z(0), -rate * .65 + w * .3, 1.2); near(Z(1), -rate * .65 + w * (.3 + .7 * .35), 1.2, '反着推还是慢 35%'); assert.ok(full);
  const L = [0, 1, 2].map(n => glide({ ...BUG(1), aaKind: 1, aaCee: n }, 5, V9, .4).turn); assert.ok(L[0] < L[1] && L[1] < L[2]); near(L[2] - L[0], w * .7 * .3, .4);
});
test('C 型从多远开始：41、42 bug 12 米以内，43 bug 8 米以内，4-4 更近；关掉旋转跟随、减速，各管各的', () => {
  const reach = S => { let r = 0; for (let d = 3; d < 20; d += .5) if (glide({ ...S, aaKind: 1 }, d, V9, .4).c > .5) r = d; return r; }; const [a, b, c, e] = [BUG(1), BUG(2), BUG(3), NUM(4)].map(reach); assert.equal(a, b); assert.ok(a >= 10.5 && a <= 12.5, '41 ' + a); assert.ok(c >= 6.5 && c <= 8, '43 ' + c); assert.ok(e < c && e >= 5, '4-4 ' + e);
  const still = glide({ ...BUG(1), aaKind: 1, aaRot: false }, 5, V9, .4).turn; near(still, .4 / .98 * 112, 1, '不跟随，只是不减速'); const fps = [60, 240].map(f => { const g = game({ ...BUG(1), aaKind: 1, aaOut: 2, smoothRecoil: 0, curve: 4 }, { optic: 1 }, { walk: false, groups: [{ ...X.GROUP0, ai: 'still', near: 6, far: 6 }] }), t = g.targets[0]; run(g, .5, { ads: true }, f); t.x = 0; g.moveTarget = (q, dt) => { q.x += 120 * dt; q.build(); }; g.pl.yaw = 0; const y = g.pl.yaw; run(g, .5, { ads: true, rx: .2 }, f); return g.pl.yaw - y; }); near(fps[0], fps[1], .8, '帧率不影响');
});
