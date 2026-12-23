// 浏览器测试公用：模拟一个标准手柄，按编号按键、推摇杆
import { createRequire } from 'node:module'; import { mkdirSync, readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); export const { chromium } = require('playwright');
export const URL_ = new URL('../index.html', import.meta.url).href;
export const PAD_INIT = id => {
  const pad = { id, index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })), vibrationActuator: { playEffect: (t, o) => { (window.__rumble ||= []).push(o); return Promise.resolve('complete'); } } };
  window.__pads = [pad, null, null, null]; window.__pad = pad; navigator.getGamepads = () => window.__pads;
};
export async function open(browser, { w = 1280, h = 720, pad = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', url = URL_, welcomed = true, dpr = 1, ctx = {}, init, web, title = false } = {}) {
  if (web) url = 'https://app.test/';          // 用网页地址打开（仍是本地内容）：反复刷新时，注入脚本会让 file:// 的存储偶尔读成空的
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...ctx }), page = await context.newPage(), errors = [], net = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/GPU stall|swiftshader|GroupMarkerNotSet|Automatic fallback|AudioContext was not allowed/i.test(t))          // 模拟手柄不是真实操作，浏览器会拦住声音
      errors.push(m.type() + ': ' + t); } }); page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e.message))); page.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url()) && !r.url().startsWith(url)) net.push(r.url()); });
  if (web) await page.route('https://app.test/**', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(new URL(URL_), 'utf8') }));
  if (pad) await page.addInitScript(PAD_INIT, pad); if (welcomed) await page.addInitScript(() => { try { if (!localStorage.getItem('aim.s')) localStorage.setItem('aim.s', JSON.stringify({ welcomed: true })); } catch { /* 沙盒 */ } }); if (init) await page.addInitScript(init);
  await page.goto(url); try { await page.waitForFunction(() => window.__AIM__?.input && document.getElementById('boot').hidden, null, { timeout: 9000 }); } catch (e) { console.log('页面没有启动：', errors.slice(0, 5)); throw e; }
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
