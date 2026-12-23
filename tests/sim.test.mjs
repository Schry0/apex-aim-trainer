// 数值测试：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = ['lang', 'data', 'spec', 'move', 'sim', 'beat'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const X = new Function(src + ';return{SENS,CURVES,WEAPONS,WBYID,OPTICS,RECOIL,BUILTIN,SAMPLES,GROUP0,SPEC0,cleanSpec,packSpec,unpackCode,resolveSens,Look,Recoil,Gun,Game,Target,recoilPath,ttk,zoomScale,vfov,fovScale,fovOf,realFov,ASPECT,makeRng,rofOf,M,wrap180,mouseMul,mouseZoom,mouseCm,MOVE,stockOf,optsOf,CLS,RHYTHM,shotTimes,swayAt,swayOf,Beat,smoothOf,LIFT,MEL,reloadTime}')();
export const S0 = { sensMode: 'num', look: 4, ads: 3, curve: 0, dzLook: 1, dzMove: 1, perOptic: false, adsLv: [3, 3, 3, 3], bugBase: 1, bugMul: [[3.2, 3.2, 3.2, 3.2], [1.8, 1.8, 1.8, 1.8], [1, 1, 1, 1]], bugExtra: true, alc: { yaw: 160, pitch: 120, exYaw: 220, exPitch: 0, time: 33, delay: 0, aYaw: 110, aPitch: 75, aExYaw: 30, aExPitch: 30, aTime: 100, aDelay: 25, curve: 10, dz: 15, outer: 2, aa: true, perOptic: false, mul: [1, 1, 1, 1] }, aaPreset: 0, aaCustom: 30, aaSlow: true, aaRot: true, aaWide: false, smoothRecoil: 0, invX: false, invY: false, mouse: 1.5, mouseAds: 1, mousePer: false, mouseMul: [1, 1, 1, 1], dpi: 800, autoSprint: false, crouchToggle: false, autoReload: true, fov: 110 };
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
test('射速：30 到 360 帧都等于标称射速', () => {
  for (const w of X.WEAPONS.filter(w => w.mode === 'auto')) for (const fps of [30, 60, 144, 240, 360]) {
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
test('辅助瞄准：旋转辅助只跟上强度比例，没有摇杆输入就没有，4 倍镜没有', () => {
  const mk = (S, T, inp) => { const g = game({ dzMove: 0, aaSlow: false, ...S }, { optic: 1, ...T }, { walk: false, groups: [{ ...X.GROUP0, ai: 'patrol', near: 12, far: 12, span: 20 }] }); run(g, .6, { ads: true }); const t = g.targets[0]; let s = 0, n = 0; for (let i = 0; i < 40; i++) { g.pl.yaw = Math.atan2(t.x, -t.z) * 180 / Math.PI; g.pl.pitch = -2; const y = g.pl.yaw, a = Math.atan2(t.x, -t.z); g.update(1 / 240, { ...I0, ads: true, ...inp }); s += X.wrap180(g.pl.yaw - y); n += (Math.atan2(t.x, -t.z) - a) * 180 / Math.PI; } return s / n; };
  near(mk({ aaPreset: 0 }, {}, { lx: .1 }), .3, .01, 'PC 0.3'); near(mk({ aaPreset: 1 }, {}, { lx: .1 }), .6, .01, '主机 0.6'); for (const v of [mk({ aaPreset: 1 }, {}, {}), mk({ aaPreset: 1 }, { optic: 4 }, { lx: .1 }), mk({ aaPreset: 5 }, {}, { lx: .1 })]) near(v, 0, 1e-9);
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
test('收起武器：按 3 收放，手柄按住换枪键收起来，开火拿出来；只有一把枪也能收', () => {
  const g = game(); run(g, 1.2); once(g, { swapHit: true, swap: true }); run(g, .1, { swap: true }); run(g, 1.5); assert.ok(!g.away && g.gun.w.id === 'wingman', '点一下是换枪'); once(g, { swapHit: true, swap: true }); run(g, 1, { swap: true }); assert.ok(g.away && g.gun.w.id === 'wingman', '按住是收枪'); const n = g.st.shots; once(g, { fire: true }); assert.ok(!g.away, '开火拿出来'); run(g, 1); assert.equal(g.st.shots, n); assert.equal(g.gun.state, 'ready');
  once(g, { stowHit: true }); run(g, 1); assert.ok(g.away); once(g, { stowHit: true }); run(g, 1); assert.ok(!g.away); const o = game({}, {}, { weapon: 'r99', groups: far }); run(o, 1); once(o, { swapHit: true, swap: true }); run(o, .1, { swap: true }); run(o, .5); assert.ok(!o.away, '只有一把枪，点一下没有反应'); run(o, 1, { swap: true }); assert.ok(o.away); once(o, { swapHit: true, swap: true }); run(o, 1.5, { swap: true }); assert.ok(!o.away, '拿出来以后还按着，不会又收回去');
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
  const B = Object.fromEntries(X.BUILTIN.map(b => [b.id, b])), T = { d: 8, dur: 30, diff: 1, shield: 3, fireback: true }, good = { lag: 11, k: .16, n: .05 }, bad = { lag: 18, k: .07, n: .16 };
  const avg = (skill, S) => { const l = [3, 4, 5, 6, 7, 8].map(k => bot(B.track.make(T), skill, k, S)); return [Math.round(l.reduce((q, g) => q + g.score(), 0) / l.length), l.reduce((q, g) => q + g.st.hits, 0) / l.reduce((q, g) => q + g.st.shots, 0)]; };
  const a = avg(good), b = avg(bad), n = avg(good, { aaPreset: 5 }), m = avg(good, { aaPreset: 1 }), f = v => `${v[0]}（命中 ${(100 * v[1]).toFixed(0)}%）`;
  console.log(`   近战跟枪 30 秒：熟练 ${f(a)}，生疏 ${f(b)}`); assert.ok(a[0] > b[0] * 1.5); console.log(`   同一个机器人：关辅瞄 ${f(n)}，PC 0.3 ${f(a)}，主机 0.6 ${f(m)}`); assert.ok(m[0] > a[0] && a[0] > n[0]);
  const d = [4, 5, 6, 7].map(k => bot(B.duel.make({ ...T, d: 14 }), good, k).st).reduce((q, s) => [q[0] + s.kills, q[1] + s.deaths], [0, 0]); console.log(`   1v1 四局：击倒 ${d[0]}，阵亡 ${d[1]}`); assert.ok(d[0] > 8 && d[1] > 0);
});

// ── 帧率：60 帧和 360 帧手感一样 ──
const FPS = [60, 75, 120, 144, 165, 240, 360], alike = (n, f, tol) => { const v = FPS.map(f), lo = Math.min(...v), hi = Math.max(...v); assert.ok(hi - lo <= tol, `${n}：${v.map(x => +x.toFixed(3))}`); return v; };
test('帧率不影响手感：转动、开镜、走路、后坐力、压枪在 60 到 360 帧都一样', () => {
  alike('推满横转 1 秒', fps => { const g = game({ sensMode: 'bug', curve: 4 }); run(g, 1, { ads: true }, fps); const y = g.pl.yaw; run(g, 1, { ads: true, rx: 1 }, fps); return X.wrap180(g.pl.yaw - y); }, .4); alike('推一半 1 秒', fps => { const g = game({ curve: 4 }); run(g, 1, {}, fps); const y = g.pl.yaw; run(g, 1, { rx: .5 }, fps); return X.wrap180(g.pl.yaw - y); }, .3);
  alike('开镜开到一半要多久（秒）', fps => { const g = game(); run(g, 1, {}, fps); let t = 0; while (g.gun.z < .5) { g.update(1 / fps, { ...I0, ads: true }); t += 1 / fps; } return t; }, 1 / 60); alike('冲刺 2 秒走多远（米）', fps => { const g = game({ autoSprint: true }); run(g, 2, { ly: 1 }, fps); return -g.pl.z / X.M; }, .15);
  alike('滑铲 1 秒走多远（米）', fps => { const g = game(); run(g, 1.6, FAST, fps); const z = g.pl.z; once(g, { ly: 1, crouch: true, crouchHit: true }, fps); run(g, 1 - 1 / fps, { ly: 1, crouch: true }, fps); return (z - g.pl.z) / X.M; }, .08); alike('滑铲跳的速度', fps => slideJump(.25, fps)[2], 1); alike('TS 转多少度', fps => strafe(90, .25, 25, { fps })[0], 9); alike('TS 留下多少速度（%）', fps => strafe(90, .25, 25, { fps })[1] * 100, 2);
  alike('不压枪连射 1 秒，枪口跳多高', fps => { const g = game({}, { infinite: true }, undefined, 3); run(g, 1, { ads: true }, fps); g.rng = () => .5; g.recoil.rng = () => .5; run(g, 1, { ads: true, fire: true }, fps); return g.recoil.p; }, .45); alike('往下压 1 秒', fps => { const g = game({ smoothRecoil: 2 }, { infinite: true }, undefined, 3); run(g, 1, { ads: true }, fps); g.recoil.rng = () => .5; const p = g.pl.pitch; run(g, 1, { ads: true, fire: true, ry: -.6 }, fps); return g.pl.pitch - p; }, .5);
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
  const at = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 8]] }] }, K = { ...I0, ads: true, pad: false }, on = { kaa: true, kaaPreset: 1, kaaCustom: 30, kaaSlow: true, kaaRot: true };
  // 鼠标扫过目标：强度 0.6 时明显变慢，关掉就和没有一样
  const sweep = S => { const g = game(S, {}, at); run(g, 1, K); const y = g.pl.yaw; for (let i = 0; i < 24; i++) g.update(1 / 240, { ...K, mdx: .05 }); return g.pl.yaw - y; }, full = sweep({}); near(sweep({ ...on, kaa: false }), full, 1e-9); near(sweep({ ...on, kaaPreset: 5 }), full, 1e-9, '强度选关闭'); near(sweep({ ...on, kaaSlow: false, kaaRot: false }), full, 1e-9);
  const slow = sweep({ ...on, kaaRot: false }); assert.ok(slow < full * .75 && slow > full * .35, `${slow} / ${full}`); assert.ok(sweep({ ...on, kaaRot: false, kaaPreset: 0 }) > slow, '强度小就慢得少'); near(sweep({ ...on, kaaRot: false, kaaPreset: 4, kaaCustom: 60 }), slow, 1e-9, '自定义 60 等于主机的 0.6');
  // 目标横着走：鼠标在动或按着移动键时，镜头跟上一部分；都没有就不跟
  const pull = (S, inp) => { const g = game(S, {}, at); run(g, 1, K); const t = g.targets[0], y = g.pl.yaw; g.moveTarget = (q, dt) => { q.x += 60 * dt; q.build(); }; let my = 0; for (let i = 0; i < 48; i++) { const m = inp.mdx || 0; my += m; g.update(1 / 240, { ...K, ...inp, mdx: m * (i % 2 ? 1 : -1) }); } return [g.pl.yaw - y, Math.atan2(t.x - g.pl.x, -(t.z - g.pl.z)) / Math.PI * 180]; };
  const [a, real] = pull({ ...on, kaaSlow: false }, { mdx: 1e-4 }); near(a / real, .6, .06, '跟上六成'); near(pull(on, {})[0], 0, 1e-9, '鼠标没动就不跟'); near(pull({ ...on, kaa: false }, { mdx: 1e-4 })[0], 0, 1e-3); assert.ok(pull(on, { lx: .001 })[0] === 0 && pull({ ...on, kaaSlow: false }, { lx: 1 })[0] !== 0);
  // 手柄那边不受影响
  const pad = S => { const g = game(S, {}, at); run(g, 1, { ads: true }); run(g, .1, { ads: true, rx: .5 }); return g.pl.yaw; }; assert.equal(pad(on), pad({})); const four = game(on, { weapon: 'g7', optic: 4 }, at); run(four, 1.2, K); four.update(1 / 240, { ...K, mdx: .01 }); assert.equal(four.aa.on, false, '4 倍镜没有');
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
  // 收着枪时：换弹键是检视；空手时换弹键把枪拿出来。打的时候按了换枪，打完就换
  const d = game(S); run(d, 1); run(d, .7, { stowHit: true }); assert.equal(d.away, true); d.ev.length = 0; run(d, .1, { reloadHit: true }); assert.ok(d.away && d.ev.some(e => e.k === 'look')); run(d, .1, { meleeHit: true }); run(d, .1, { swapHit: true }); assert.equal(d.away, true); run(d, .6); assert.equal(d.away, false); const n = game({ heir: 'none' }); run(n, 1); run(n, .7, { stowHit: true }); run(n, .1, { reloadHit: true }); assert.equal(n.away, false);
});
test('鼠标：转一圈的距离，和常用换算网站一致；没有目标补偿', () => {
  near(X.mouseCm({ ...S0, mouse: 1.5, dpi: 800 }), 34.64, .01); near(X.mouseCm({ ...S0, mouse: 1, dpi: 800 }), 51.95, .01); near(X.mouseCm({ ...S0, mouse: 5, dpi: 400 }), 20.78, .01); near(X.mouseCm(S0, .5), 2 * X.mouseCm(S0), 1e-9);
  const sp = { groups: [{ ...X.GROUP0, ai: 'still', pts: [[0, 8]] }] }, g = game({}, {}, sp); run(g, 1, { ads: true, pad: false }); assert.equal(g.aa.on, false); const y = g.pl.yaw; g.targets[0].x += 10; run(g, .3, { ads: true, pad: false }); assert.equal(g.pl.yaw, y, '镜头不会自己跟');
});
