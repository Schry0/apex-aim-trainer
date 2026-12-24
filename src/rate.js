// ───────────────────────── 回报率：设备每秒给网页多少次新数据 ─────────────────────────
// 鼠标：动的时候数消息。浏览器会把一帧里的好几条并成一个事件，用 getCoalescedEvents 拆开数；Chrome 和 Edge 有 pointerrawupdate，一到就发，数得最准。
// 手柄：Chrome 自己每 4 毫秒读一次手柄（源码 gamepad_provider.cc 的 kPollingIntervalMilliseconds），所以最多量到 250。它的 timestamp 每读一次就变，不管有没有新数据，所以要看摇杆的数值变没变。
//       “精确测量”用 WebHID 直接收手柄发来的每一份报告，没有这个上限；要玩家点一下、选一次设备。
// 键盘：只有按键的时候才有消息，没法一直量。好几个键一起乱按，看两次变化之间隔多久：1000 次的键盘总是隔 1 毫秒的整数倍，125 次的总是 8 毫秒的整数倍。
const GRADES = [125, 250, 500, 1000, 2000, 4000, 8000];

// 一条一条记下新数据什么时候到的，取最近半秒算每秒多少次。gap 毫秒没有新数据就算停了，下次重新数
class Meter {
  constructor(gap = 60) { this.gap = gap; this.clear(); }
  clear() { this.L = []; this.hz = this.top = this.sum = this.span = 0; this.at = -1e9; this.line = []; }
  add(t, n = 1) {
    const L = this.L; if (t - this.at > this.gap) { L.length = 0; } else { this.sum += n; this.span += t - this.at; } this.at = t; L.push([t, n]); while (t - L[0][0] > 500) L.shift();
    const d = t - L[0][0]; if (d < 120) return; let k = -L[0][1]; for (const x of L) k += x[1]; this.hz = k / d * 1000; if (d > 300) this.top = Math.max(this.top, this.hz);
  }
  live(now) { return now - this.at < Math.max(150, this.gap); }
  // 从头到现在，动着的时候平均每秒多少次
  get avg() { return this.span > 300 ? this.sum / this.span * 1000 : 0; }
  // 画曲线用的，每 60 毫秒记一个点，留最近 6 秒
  tick(now) { if (now - (this.lt ?? -1e9) < 60) return; this.lt = now; this.line.push(this.live(now) ? this.hz : 0); if (this.line.length > 100) this.line.shift(); }
}
// 离哪个常见的档位最近。差得多就不说
const gradeOf = hz => GRADES.find(g => Math.abs(hz / g - 1) < .14) || 0;
// 键盘：两次变化之间隔的毫秒数 → 每秒多少次。从慢的档位往快的试，第一个对得上的就是；都对不上返回 0
function keyRate(D) {
  const L = D.filter(d => d > .35 && d < 40); if (L.length < 14) return 0;
  for (const g of [125, 250, 500, 1000]) { const p = 1000 / g; if (L.reduce((s, d) => s + Math.abs(d / p - Math.round(d / p)), 0) / L.length < .13 && L.filter(d => d > p * .6).length > L.length * .9) return g; } return 0;
}

class Rate {
  constructor(input) { this.I = input; this.mouse = new Meter(); this.pad = new Meter(160); this.raw = new Meter(400); this.gaps = []; this.dev = []; this.on = {}; }
  // ── 鼠标 ──
  watchMouse(on) {
    if (!!on === !!this.on.mouse) return; this.on.mouse = !!on; const f = this.fm ||= e => { if (e.pointerType !== 'mouse') return; let n = 1; try { n = Math.max(1, e.getCoalescedEvents().length); } catch { /* 老浏览器没有 */ } this.mouse.add(performance.now(), n); }, k = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove';
    for (const w of [window, this.I.den?.ownerDocument.defaultView]) if (w) w[on ? 'addEventListener' : 'removeEventListener'](k, f, { capture: true, passive: true }); if (on) this.mouse.clear();
  }
  // ── 手柄 ── hard：在专门的页面里，摇杆动着的时候不停地看；不然每 4 毫秒看一次，不耽误对局
  watchPad(on, hard) {
    if (!!on === !!this.on.pad && !!hard === this.on.hard) return; this.on.pad = !!on; this.on.hard = !!hard; const id = this.pid = (this.pid || 0) + 1; clearInterval(this.pt); if (!on) return; this.pad.clear(); let was = null, moved = -1e9;
    const look = () => { const p = this.I.pad && this.I.list().find(p => p.index === this.I.pad.index); if (!p) return; let same = !!was; const v = []; for (const a of p.axes) v.push(a); for (const b of p.buttons) v.push(b.value); if (was) for (let i = 0; i < v.length; i++) if (v[i] !== was[i]) { same = false; break; } if (!same) { if (was) { moved = performance.now(); this.pad.add(moved); } was = v; } };
    if (!hard) { this.pt = setInterval(look, 4); return; } const ch = new MessageChannel(), go = () => { if (id !== this.pid) return ch.port1.close(); look(); if (performance.now() - moved < 400) ch.port2.postMessage(0); else setTimeout(go, 8); }; ch.port1.onmessage = go; go();
  }
  // ── 手柄，精确测量 ── 返回 ok、no（浏览器没有这个功能）、blocked（这个窗口不让用）、none（没选）、busy（打不开）
  async openRaw() {
    const H = navigator.hid; if (!H) return 'no'; let L; try { L = await H.requestDevice({ filters: [{ usagePage: 1, usage: 5 }, { usagePage: 1, usage: 4 }] }); } catch { return 'blocked'; } if (!L?.length) return 'none'; this.closeRaw(); this.raw.clear();
    for (const d of L) try { if (!d.opened) await d.open(); d.addEventListener('inputreport', this.fr ||= () => this.raw.add(performance.now())); this.dev.push(d); } catch { /* 被系统或者别的程序占着 */ } return this.dev.length ? 'ok' : 'busy';
  }
  closeRaw() { for (const d of this.dev) { d.removeEventListener('inputreport', this.fr); d.close?.().catch?.(() => {}); } this.dev = []; }
  // ── 键盘 ── 这几秒里的按键都归这里，不会动到菜单
  watchKeys(on) {
    if (!!on === !!this.on.keys) return; this.on.keys = !!on; const f = this.fk ||= e => { if (e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); const t = e.timeStamp; if (this.kt != null) this.gaps.push(t - this.kt); this.kt = t; }; for (const k of ['keydown', 'keyup']) window[on ? 'addEventListener' : 'removeEventListener'](k, f, true); if (on) { this.gaps = []; this.kt = null; } else this.I.keys.clear();
  }
  get keys() { const L = this.gaps.filter(d => d > .35 && d < 40); return { n: L.length, hz: keyRate(this.gaps), min: L.length ? Math.min(...L) : 0 }; }
  stop() { this.watchMouse(false); this.watchPad(false); this.watchKeys(false); this.closeRaw(); }
}
