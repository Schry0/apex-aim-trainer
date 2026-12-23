// 菜单：每个页面上的每个控件，都能只用手柄方向键走到
import { chromium, open } from './pad.mjs'; import assert from 'node:assert/strict';
const b = await chromium.launch(); const size = (process.argv[2] || '1280x720').split('x').map(Number), P = await open(b, { w: size[0], h: size[1] }); await P.eval(() => { __AIM__.S.scale = 40; __AIM__.resize(); });
const reach = skip => P.eval(skip => {
  // 焦点移动可能重建右栏，所以按标识而不是按节点去重
  const U = __AIM__.UI, id = e => e.dataset.k || e.id || e.textContent.slice(0, 16), find = k => U.items().find(e => id(e) === k); U.first(); const seen = new Set([id(U.cur())]), q = [...seen]; let n = 0;
  while (q.length && n++ < 300) { const k = q.shift(), c = find(k); if (!c) continue; for (const d of ['up', 'down', 'left', 'right']) { const e = find(k); if (!e || (e._adj && (d === 'left' || d === 'right'))) continue; U.focus(e); U.move(d); const m = U.cur(); if (m && !seen.has(id(m))) { seen.add(id(m)); if (!skip || !m.matches(skip)) q.push(id(m)); } } }
  const now = U.items().filter(e => !skip || !e.matches(skip)); return { n: now.length, miss: now.map(id).filter(k => !seen.has(k)) };
}, skip);
for (const t of ['train', 'work', 'sens', 'pad', 'set', 'rec']) { await P.eval(t => __AIM__.tab(t), t); await P.wait(120); const r = await reach(); console.log(t.padEnd(6), r.n, '个控件，走不到：', r.miss.length ? r.miss : '无'); assert.equal(r.miss.length, 0, t); }
for (const id of ['range', 'track', 'duel', 'swap', 'recoil', 'smooth', 'air', 'flick', 'peek']) { await P.eval(id => { __AIM__.T.id = id; __AIM__.tab('train'); document.querySelector('.list').style.display = 'none'; }, id); await P.wait(60); const r = await reach(); if (r.miss.length) console.log('train/' + id, r.miss); assert.equal(r.miss.length, 0, id); } console.log('九个训练的选项都能走到');
for (const m of ['alc', 'bug', 'num']) { await P.eval(m => { const A = __AIM__; A.S.sensMode = m; A.S.bugSplit = true; A.S.perOptic = true; A.S.alc.perOptic = true; A.S.aaPreset = 4; A.tab('sens'); }, m); await P.wait(100); const r = await reach(); console.log('sens/' + m, r.n, r.miss); assert.equal(r.miss.length, 0); }
await P.eval(() => { __AIM__.S.btn = 'cus'; __AIM__.tab('pad'); }); await P.wait(80); { const r = await reach(); console.log('pad/自定义', r.n, r.miss); assert.equal(r.miss.length, 0); }
await P.eval(() => { __AIM__.tab('train'); __AIM__.Pages.weaponGrid('weapon', 'optic'); }); await P.wait(80); { const r = await reach(); console.log('武器表', r.n, r.miss); assert.equal(r.miss.length, 0); }
await P.tap(1); await P.wait(80); assert.equal(await P.eval(() => __AIM__.UI.top.id), 'menu');
for (const t of ['rule', 'tgt', 'map']) { await P.eval(t => { const A = __AIM__; if (!A.ed) { const s = A.SAMPLES[1]; A.edit(structuredClone(s)); } A.ed.tab = t; A.ed.bi = 0; A.ed.build(true); }, t); await P.wait(100); const r = await reach(); console.log('编辑器/' + t, r.n, r.miss); assert.equal(r.miss.length, 0); }
assert.deepEqual(P.errors, []); assert.deepEqual(P.net, []); console.log('通过'); await b.close();
