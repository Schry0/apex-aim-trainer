// ───────────────────────── 帧率：量显示器的刷新率、数帧数、帧率不够时降清晰度 ─────────────────────────
// 平时屏幕刷新一次画一帧，所以帧率的上限就是显示器的刷新率：144 赫兹的屏幕就是 144 帧。“解放帧率”打开以后不等屏幕，由下面的 Pump 一帧接一帧地叫
const HZ = [60, 75, 90, 100, 120, 144, 165, 170, 175, 180, 200, 240, 280, 300, 320, 360, 380, 390, 480, 500, 540], SHARP = [1, .85, .72, .6, .5];
// 靠近常见刷新率就取整（59.94 → 60，143.9 → 144），否则照实显示
const snapHz = v => { let b = Math.round(v); for (const h of HZ) if (Math.abs(v - h) < h * .025 && (!HZ.includes(b) || Math.abs(v - h) < Math.abs(v - b))) b = h; return b; };
// 浏览器可能把时间取整到 1 毫秒，中间也可能卡一下，所以不看单个间隔：先估出刷新一次要多久，算出每个间隔里刷新了几次，再用总次数除以总时间
const rateOf = a => { const h = [...a].sort((x, y) => x - y)[a.length >> 1] * 1.5, b = a.filter(d => d <= h), m = b.reduce((x, y) => x + y, 0) / b.length; let n = 0, t = 0; for (const d of a) { n += Math.max(1, Math.round(d / m)); t += d; } return 1000 * n / t; };

class Pace {
  constructor() { this.hz = 0; this.fps = 0; this.i = 0; this.last = 0; this.probe = null; this.reset(); this.open(0); }
  open(t) { this.w0 = t; this.wn = this.wr = 0; this.broken = !t; }
  reset() { this.lv = 0; this.bad = this.rest = 0; this.old = null; this.stuck = false; }
  get q() { return SHARP[this.lv]; }
  // 量刷新率，从 at 这一刻开始：连着二十几次刷新都不画画面，显卡再忙也量得准
  measure(at = 0) { this.probe = { at, a: [] }; }
  get blind() { return !!this.probe && this.last >= this.probe.at; }
  // 每次屏幕刷新都调用，不管这一帧画不画。对局中（busy）不量，等打完再说
  tick(t, busy) {
    const d = t - this.last, first = !this.last; this.last = t; if (first || d <= 0) return; this.wr++; if (d > 1000) this.broken = true;          // 切到别的标签页再回来，这半秒不算
    const p = this.probe; if (!p) return; if (busy) { this.measure(t + 300); return; } if (t < p.at) return; p.a.push(d); p.sum = (p.sum || 0) + d; if (p.a.length < 27 || p.sum < 160) return;
    this.probe = null; const h = snapHz(rateOf(p.a.slice(3))); if (Math.abs(h - this.hz) > this.hz * .03) this.reset(); this.hz = h;
  }
  // 每 n 次刷新画一帧，间隔永远均匀
  skip(n) { this.i = (this.i + 1) % n; return this.i !== 0; }
  // 画完一帧调用，满半秒返回 true
  count(t) {
    this.wn++; const d = t - this.w0; if (this.blind) this.broken = true; if (this.broken) { this.open(t); return false; } if (d < 500) return false;
    this.fps = Math.round(1000 * this.wn / d); const r = 1000 * this.wr / d; if (this.wr > 20 && r > this.hz * 1.04) this.hz = snapHz(r); this.open(t); return true;
  }
  // 对局里每半秒调用一次：连续一秒半不到目标的九成，就降一档清晰度。降了也没变快，说明不是显卡的问题，改回来。px 是现在每个界面像素画几个点，太糊就不再降
  tune(target, px) {
    if (this.rest > 0) { this.rest--; return false; } const low = this.fps < target * .9, o = this.old; this.old = null;
    if (o && low && this.fps < o.fps * 1.06) { this.stuck = true; this.lv = o.lv; return true; }
    if (!low) { this.bad = 0; return false; } if (this.stuck || !SHARP[this.lv + 1] || px * SHARP[this.lv + 1] < .55 || ++this.bad < 3) return false;
    this.bad = 0; this.rest = 1; this.old = { fps: this.fps, lv: this.lv }; this.lv++; return true;
  }
}

// 解放帧率：画完一帧马上接着画下一帧，和游戏里关掉垂直同步一样。
// 靠给自己发消息来接着跑：消息排在已经等着的事情后面，按键、点击、屏幕刷新都不会被挤掉；定时器不行，套几层以后浏览器最少隔 4 毫秒才叫一次。
// f 画一帧，返回离下一帧还要等几毫秒，负数就是停。要等得久就用定时器睡一会儿，省点电。有的电脑定时器叫得晚（比如笔记本用电池的时候），帧数会忽高忽低：发现晚了就十秒不用它
class Pump {
  constructor(f) { this.f = f; this.on = false; this.slip = this.awake = 0; const c = this.c = new MessageChannel(); c.port1.onmessage = () => this.go(); }
  start() { if (this.on) return; this.on = true; this.next(); }
  next() { this.c.port2.postMessage(0); }
  go() {
    const left = this.f(); if (left < 0) { this.on = false; return; } if (left < 2 || performance.now() < this.awake) return this.next();
    const ms = Math.floor(left - .8), due = performance.now() + ms; setTimeout(() => { const now = performance.now(); this.slip += (Math.max(0, now - due) - this.slip) * .15; if (this.slip > .9) { this.slip = 0; this.awake = now + 10000; } this.go(); }, ms);
  }
}

// 按显卡的名字先猜一档画质：0 流畅，1 均衡，2 高清。极致要玩家自己选。猜得不准没关系，打起来帧率不够会自动往下降
const guessGfx = gl => {
  let n = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* 浏览器不说 */ } const mem = navigator.deviceMemory || 8, small = matchMedia('(pointer: coarse)').matches;
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return 0; if (/adreno/i.test(n)) { const v = +(n.match(/adreno[^0-9]*(\d+)/i)?.[1] || 0); return v >= 730 ? 2 : v >= 610 ? 1 : 0; } if (/immortalis/i.test(n)) return 2; if (/mali/i.test(n)) { const v = +(n.match(/mali-g(\d+)/i)?.[1] || 0); return v >= 710 ? 2 : v === 77 || v === 78 || v === 76 || v >= 610 ? 1 : 0; } if (/powervr|vivante|videocore|tegra/i.test(n)) return 0;
  if (/apple/i.test(n)) return small ? 1 : 2; if (/nvidia|geforce|rtx|gtx|radeon (rx|pro)|arc\W/i.test(n)) return 2; if (/iris|uhd|radeon|vega/i.test(n)) return 1; if (/intel/i.test(n)) return 0; return small || mem < 4 ? (mem < 4 ? 0 : 1) : 1;
};
