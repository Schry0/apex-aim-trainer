// 浏览器测试公用：模拟一个标准手柄，按编号按键、推摇杆
import { createRequire } from 'node:module'; import { mkdirSync, readFileSync, existsSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); export const { chromium } = require('playwright');
export const URL_ = new URL('../index.html', import.meta.url).href;
export const PAD_INIT = id => {
  const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })), vibrationActuator: { playEffect: (t, o) => { (window.__rumble ||= []).push(o); return Promise.resolve('complete'); } } };
  window.__pads = [pad, null, null, null]; window.__pad = pad; navigator.getGamepads = () => window.__pads;
};
// 装成开着省流量：不放开场动画，别的测试不用等它
export const QUIET = () => Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ saveData: true }) });
export async function open(browser, { w = 1280, h = 720, pad = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', url = URL_, welcomed = true, dpr = 1, ctx = {}, init, web, title = false, lang, folds = true, intro = false } = {}) {          // folds：把“高级控制”都打开，测试才点得到里面的东西
  if (web) url = 'https://app.test/';          // 用网页地址打开（仍是本地内容）：反复刷新时，注入脚本会让 file:// 的存储偶尔读成空的
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: 'zh-CN', ...ctx }), page = await context.newPage(), errors = [], net = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/GPU stall|swiftshader|GroupMarkerNotSet|Automatic fallback|AudioContext was not allowed/i.test(t))          // 模拟手柄不是真实操作，浏览器会拦住声音
      errors.push(m.type() + ': ' + t); } }); page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e.message))); page.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url()) && !r.url().startsWith(url)) net.push(r.url()); });
  if (web) await page.route('https://app.test/**', r => { const v = /\/((?:voice|intro)\/[\w-]+\.js)$/.exec(r.request().url()); if (v && !existsSync(new URL('../' + v[1], import.meta.url))) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ contentType: v ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8', body: readFileSync(new URL(v ? '../' + v[1] : URL_, import.meta.url), 'utf8') }); });
  if (!intro) await page.addInitScript(QUIET);
  if (pad) await page.addInitScript(PAD_INIT, pad); if (welcomed) await page.addInitScript(lang => { try { if (!localStorage.getItem('aim.s')) localStorage.setItem('aim.s', JSON.stringify({ welcomed: true, lang })); } catch { /* 沙盒 */ } }, lang); if (folds) await page.addInitScript(() => { try { if (!localStorage.getItem('aim.fold')) localStorage.setItem('aim.fold', '{"all":true}'); } catch { /* 沙盒 */ } }); if (init) await page.addInitScript(init);          // 不写 lang 就是老存档，界面保持简体中文
  await page.goto(url); try { await page.waitForFunction(() => window.__AIM__?.input && document.getElementById('boot').hidden, null, { timeout: 25000 }); } catch (e) { console.log('页面没有启动：', errors.slice(0, 5)); throw e; }
  if (!title) await page.evaluate(() => window.__AIM__.toMenu());          // 大部分测试从菜单开始，跳过开始画面
  const P = {
    page, context, errors, net,
    set: (i, v) => page.evaluate(([i, v]) => { const b = window.__pad.buttons[i]; b.value = v; b.pressed = v > .1; b.touched = v > 0; window.__pad.timestamp = performance.now(); }, [i, v]),
    axes: (...a) => page.evaluate(a => { window.__pad.axes = a; window.__pad.timestamp = performance.now(); }, a),
    // 按下、等主循环看到、松开、再等一帧，不依赖固定时长
    frames: (n = 2) => page.evaluate(n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n),
    // 主循环一看到按下就松开，机器再慢也不会变成长按
    async tap(i, n = 1) { for (let k = 0; k < n; k++) await page.evaluate(i => new Promise(r => { const b = window.__pad.buttons[i], I = window.__AIM__.input, put = v => { b.value = v; b.pressed = b.touched = v > 0; window.__pad.timestamp = performance.now(); }; let n = 0; put(1); const f = () => { if (I.on[i] || ++n > 40) { put(0); requestAnimationFrame(() => requestAnimationFrame(r)); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }), i); },
    eval: (f, a) => page.evaluate(f, a), wait: ms => page.waitForTimeout(ms),
    // 快进：不画画面，按固定步长跑主循环
    fast: (sec, hz = 60) => page.evaluate(([sec, hz]) => { const A = window.__AIM__, raf = window.requestAnimationFrame, draw = A.draw; window.requestAnimationFrame = () => 0; A.draw = () => {}; let n = Math.round(sec * hz), t = A.t0; try { for (; n > 0 && A.mode === 'play'; n--) { t += 1000 / hz; A.frame(t); } } finally { window.requestAnimationFrame = raf; delete A.draw; if (A.draw !== draw) A.draw = draw; A.t0 = performance.now(); } return A.mode; }, [sec, hz]),
    // 会瞄准的机器人：把视角按比例推向最近的靶子
    bot: (skill = .22) => page.evaluate(k => { const D = 180 / Math.PI, A = window.__AIM__; A.bot = (inp, g) => { let b = null, be = 1e9; for (const t of g.targets) { if (!t.alive) continue; const dx = t.x - g.pl.x, dz = t.z - g.pl.z, h = Math.hypot(dx, dz), y = Math.atan2(dx, -dz) * D, cy = t.kind === 'man' ? t.y + 44 * t.size : t.y, ex = ((y - g.view.yaw + 540) % 360) - 180, ey = Math.atan2(cy - g.pl.y - g.pl.eye, h) * D - g.view.pitch, e = Math.hypot(ex, ey); if (e < be) { be = e; b = [ex, ey]; } } inp.pad = true; inp.ads = !!b && Math.abs(b[0]) < 25; if (!b) { inp.fire = false; inp.rx = inp.ry = 0; return; } const c = v => Math.max(-1, Math.min(1, v)); inp.rx = c(b[0] * k); inp.ry = c(b[1] * k); inp.fire = be < 2.2 && (g.frame % 12 < 10 || !!g.gun.w.auto); }; }, skill),
    focus: () => page.evaluate(() => { const e = document.activeElement; return e?.dataset?.k || e?.id || e?.textContent?.slice(0, 20) || e?.tagName; }),
    shot: async name => { const dir = process.env.SHOTS || fileURLToPath(new URL('shots', import.meta.url)), f = `${dir}/${name}.png`; mkdirSync(dir, { recursive: true }); await page.screenshot({ path: f }); return f; },
  }; return P;
}
// 屏幕正中有没有东西盖着准星：有底色的、有边框的、有字的都算。开局的倒数不算
export const COVER = () => { const cx = innerWidth / 2, cy = innerHeight / 2, R = 60, out = []; for (const e of document.querySelectorAll('#hud *, #touch *')) { if (!e.getClientRects().length || e.closest('.h-count')) continue; const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || c.visibility === 'hidden' || +c.opacity < .02 || r.right < cx - R || r.left > cx + R || r.bottom < cy - R || r.top > cy + R) continue; if (!/, 0\)$|transparent/.test(c.backgroundColor) || c.backgroundImage !== 'none' || parseFloat(c.borderTopWidth) > 0 || e.tagName === 'CANVAS' || [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) out.push(`${e.className} ${Math.round(r.width)}×${Math.round(r.height)}`); } return out; };
// 开一个不连网的房间，坐进几个假的客人，用来看大厅和对局里的界面
export const SEATS = ([names, set]) => { const A = __AIM__; A.net = { relays: [{ up: true, open() {}, close() {}, send() {} }], stun: [] }; A.tab('vs'); A.lastSet = { n: 3, rule: 'tdm', goal: 20, map: 'yard', ...set }; A.openRoom(); const R = A.room.ref; names.forEach((name, i) => { R.hear(i + 1, { k: 'hi', name, dev: ['pad', 'kb', 'touch'][i % 3] }); Object.assign(R.P.get(i + 1), { ping: 23 + i * 17, loss: i === 1 ? 3 : 0, way: [4, 'r', 6, 'l'][i % 4] }); }); R.tell(); A.room.beat = () => {}; };
// 用内存里的数据库代替在线工坊
export const FAKE = ({ uid, can, owner, seed, deny }) => {
  const docs = new Map(Object.entries(seed || {})), subs = []; const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))), merge = (a, x) => { for (const k in x) { if (x[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) && a[k] && typeof a[k] === 'object') merge(a[k], x[k]); else a[k] = clone(x[k]); } return a; };
  const snap = p => ({ id: p.split('/').pop(), exists: docs.has(p), data: () => Object.freeze(clone(docs.get(p))), metadata: { fromCache: false } }), list = c => ({ docs: [...docs.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(snap), metadata: { fromCache: false } }), fire = () => { for (const s of subs) s.f(list(s.c)); }, tick = () => new Promise(r => setTimeout(r, 5));
  const guard = p => { if (deny && !p.startsWith('data/users/' + uid)) throw Object.assign(new Error('denied'), { code: 'invalid_argument' }); if (/^(workshop|likes)\//.test(p) && p.split('/')[1] !== uid && !owner) throw Object.assign(new Error('denied'), { code: 'invalid_argument' }); };
  const db = { doc: p => { if (p.split('/').length % 2) throw new Error('bad doc path ' + p); return { get: async () => { await tick(); return snap(p); }, set: async v => { await tick(); guard(p); docs.set(p, clone(v)); fire(); }, update: async v => { await tick(); guard(p); if (!docs.has(p)) throw Object.assign(new Error('missing'), { code: 'invalid_argument' }); merge(docs.get(p), v); fire(); } }; }, collection: c => { if (c.split('/').length % 2 === 0) throw new Error('bad collection path ' + c); return { get: async () => { await tick(); return list(c); }, onSnapshot: f => { subs.push({ c, f }); setTimeout(() => f(list(c)), 10); } }; } };
  const user = { id: async () => uid, can: async () => can, canEdit: async () => !!owner, isOwner: async () => !!owner }; window.__docs = docs; window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : null) };
};
