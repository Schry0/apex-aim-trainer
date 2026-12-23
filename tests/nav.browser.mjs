// 菜单：每个页面上的每个控件，都能只用手柄方向键走到。换了语言，按钮的宽窄和位置都会变，所以每种语言都要走一遍。
// 可以指定尺寸和语言：node tests/nav.browser.mjs 1280x720 ja
import { chromium, open } from './pad.mjs'; import assert from 'node:assert/strict';
const [, , pick = 'all', lang = 'zh'] = process.argv, b = await chromium.launch(); const size = (pick === 'all' ? '1280x720' : pick).split('x').map(Number), P = await open(b, { w: size[0], h: size[1], lang }); await P.eval(() => { __AIM__.S.scale = 40; __AIM__.resize(); });
const reach = skip => P.eval(skip => {
  // 焦点移动可能重建右栏，所以按标识而不是按节点去重
  const U = __AIM__.UI, id = e => e.dataset.k || e.id || e.textContent.slice(0, 16), find = k => U.items().find(e => id(e) === k); U.first(); const seen = new Set([id(U.cur())]), q = [...seen]; let n = 0;
  while (q.length && n++ < 300) { const k = q.shift(), c = find(k); if (!c) { q.push(k); continue; }          // 选中别的训练时，中间那一栏会换掉，过一会儿再看
    for (const d of ['up', 'down', 'left', 'right']) { const e = find(k); if (!e || (e._adj && (d === 'left' || d === 'right'))) continue; U.focus(e); U.move(d); const m = U.cur(); if (m && !seen.has(id(m))) { seen.add(id(m)); if (!skip || !m.matches(skip)) q.push(id(m)); } } }
  const now = U.items().filter(e => !skip || !e.matches(skip)); return { n: now.length, miss: now.map(id).filter(k => !seen.has(k)) };
}, skip);
for (const t of ['train', 'work', 'sens', 'aim', 'pad', 'heir', 'set', 'rec']) { await P.eval(t => __AIM__.tab(t), t); await P.wait(120); const r = await reach(); console.log(t.padEnd(6), r.n, '个控件，走不到：', r.miss.length ? r.miss : '无'); assert.equal(r.miss.length, 0, t); }
for (const id of ['range', 'track', 'duel', 'swap', 'recoil', 'smooth', 'air', 'valk', 'tower', 'flick', 'peek']) { await P.eval(id => { __AIM__.T.id = id; __AIM__.tab('train'); document.querySelector('.list').style.display = 'none'; }, id); await P.wait(60); const r = await reach(); if (r.miss.length) console.log('train/' + id, r.miss); assert.equal(r.miss.length, 0, id); } console.log('每个训练的选项都能走到');
await P.eval(() => { __AIM__.tab('train'); __AIM__.Pages.reloads(); }); await P.wait(80); { const r = await reach(); console.log('换弹速度表', r.n, r.miss); assert.ok(r.n >= 21); assert.equal(r.miss.length, 0); } await P.tap(1); await P.wait(60);
for (const m of ['alc', 'bug', 'num']) { await P.eval(m => { const A = __AIM__; A.S.sensMode = m; A.S.bugSplit = true; A.S.perOptic = true; A.S.alc.perOptic = true; A.S.aaPreset = 4; A.S.kaa = true; A.S.kaaPreset = 4; A.S.smoothRecoil = 4; }, m); for (const t of ['sens', 'aim']) { await P.eval(t => __AIM__.tab(t), t); await P.wait(100); const r = await reach(); console.log(t + '/' + m, r.n, r.miss); assert.equal(r.miss.length, 0); } }
await P.eval(() => { __AIM__.S.btn = 'cus'; __AIM__.tab('pad'); }); await P.wait(80); { const r = await reach(); console.log('pad/自定义', r.n, r.miss); assert.equal(r.miss.length, 0); }
await P.eval(() => { __AIM__.tab('train'); __AIM__.Pages.weaponGrid('weapon', 'optic'); }); await P.wait(80); { const r = await reach(); console.log('武器表', r.n, r.miss); assert.equal(r.miss.length, 0); }
await P.tap(1); await P.wait(80); assert.equal(await P.eval(() => __AIM__.UI.top.id), 'menu');
for (const t of ['rule', 'tgt', 'map']) { await P.eval(t => { const A = __AIM__; if (!A.ed) { const s = A.SAMPLES[1]; A.edit(structuredClone(s)); } A.ed.tab = t; A.ed.bi = 0; A.ed.build(true); }, t); await P.wait(100); const r = await reach(); console.log('编辑器/' + t, r.n, r.miss); assert.equal(r.miss.length, 0); }
assert.deepEqual(P.errors, []); assert.deepEqual(P.net, []); await P.context.close();
// 用鼠标按住时，手底下的东西不能挪动，不然松手就点空了：每一页、每一行、每个按钮，宽、中、窄三种窗口
await Promise.all([[1280, 720], [1000, 640], [420, 800]].map(async ([w, h]) => {
  const Q = await open(b, { w, h, pad: null, lang }), lost = []; let n = 0; await Q.eval(() => { __AIM__.S.scale = 40; __AIM__.S.autoRes = false; __AIM__.resize(); });
  for (const [t, d] of [['train'], ['work'], ['sens', 'pad'], ['aim', 'kb'], ['pad'], ['heir'], ['set'], ['rec']]) {
    await Q.eval(([t, d]) => { __AIM__.tab(t, d); document.querySelectorAll('#page details').forEach(e => { e.open = true; }); window.__L = [...document.querySelectorAll('#page .row, #page .btn, #page .it, #page summary')].filter(e => e.offsetParent && !e.parentElement.closest('.row, .btn, .it')); }, [t, d]); await Q.frames(2); const c = await Q.eval(() => window.__L.length);
    for (let i = 0; i < c; i++) {
      const q = await Q.eval(i => { const r = window.__L[i], e = [...r.querySelectorAll('.sg button, .pm, .tg, input')].at(-1) || r; if (!e.isConnected) return null; e.scrollIntoView({ block: i % 2 ? 'center' : 'end' }); const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, u = document.elementFromPoint(x, y); window.__e = u; return u && (e === u || e.contains(u)) ? [x, y] : null; }, i); if (!q) continue; n++;
      await Q.page.mouse.move(...q); await Q.page.mouse.down(); await Q.frames(1); if (!await Q.eval(([x, y]) => document.elementFromPoint(x, y) === window.__e, q)) lost.push(`${w} ${t} ${d || ''} ${await Q.eval(i => window.__L[i].dataset.k || window.__L[i].textContent.slice(0, 16), i)}`); await Q.page.mouse.move(1, h - 1); await Q.page.mouse.up();
    }
  } assert.deepEqual(lost, []); assert.ok(n > 60, String(n)); assert.deepEqual(Q.errors, []); console.log(w, '宽：', n, '处，按住都不会挪动'); await Q.context.close();
}));
console.log('通过'); await b.close();
