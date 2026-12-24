// ───────────────────────── 陀螺仪：转动手机微调准星 ─────────────────────────
// 浏览器每秒给六十次左右的角速度，单位是度每秒：alpha、beta、gamma 分别绕手机自己的横轴、竖轴、垂直屏幕的轴，都按手机竖着拿的方向算。
// 屏幕横过来以后，先换算成绕屏幕的横轴和竖轴转了多少：手机往左右转，准星就往左右走；手机上沿往前倒，准星往下走，像透过一扇窗在看。
// tight：比这慢的转动要打折，手抖就不会带着准星晃（度每秒）。ease：把一格一格来的数据匀开（秒）
const GYRO = { tight: 2, ease: .016 };
class Gyro {
  constructor(input) { this.S = input.S; this.x = this.y = this.v = 0; this.t = 0; this.got = false; this.no = false; this.on = false; this.used = -1e9; this.ios = IOS; this.up = [0, 0]; this.was = 90; this.lean = 0; this.look = -1e9; this.hear = e => this.motion(e.rotationRate, e.timeStamp, e.accelerationIncludingGravity); input.gyro = this; }
  // 手机从竖着拿往左倒了几度：横着拿是 90 或者 −90。手机的轴怎么换算成屏幕的轴全靠它，差了 90 度，左右和上下就会对调。
  // 不能只听浏览器说的：苹果有个没修好的故障（WebKit 315120），横着打开网页时，它一直说手机是竖着的。所以和画面的宽高对一下，对得上才信；
  // 对不上就看重力往哪边。有的平板天生是横着的，横着拿时说 0 是对的，看重力也分得出来
  posture() {
    const W = typeof window === 'undefined' ? {} : window, said = [W.orientation, typeof screen === 'undefined' ? null : screen.orientation?.angle].filter(Number.isFinite).map(wrap180); if (!(W.innerWidth > 0)) return said[0] || 0;
    const wide = W.innerWidth > W.innerHeight, fit = a => (Math.abs(a) === 90) === wide, ok = said.find(fit); if (ok != null) return this.was = ok;
    const [x, y] = this.up, a = Math.hypot(x, y) > 3 ? Math.round(Math.atan2(x, y) / DEG / 90) * 90 : null; if (a != null && (fit(a) || (!this.ios && said.some(b => Math.abs(b - a) % 360 === 0)))) return this.was = a;
    return !this.ios && said.length ? said[0] : !wide ? 0 : Math.abs(this.was) === 90 ? this.was : 90;          // 手机平放着，重力看不出来：苹果就按上一次的，没有上一次就当成左边朝下
  }
  // 开始听。苹果要先问玩家同不同意，而且只能在手指刚点过的时候问：这时返回一个 Promise，问完再接着走；不用问就返回 null
  start() {
    const D = globalThis.DeviceMotionEvent; this.want = true; if (this.on || !D) return null; if (this.busy) return this.busy; const go = () => { if (this.on || !this.want) return; this.on = true; this.drop(); addEventListener('devicemotion', this.hear); };
    if (!D.requestPermission || this.ok) { go(); return null; } let p; try { p = D.requestPermission(); } catch { p = null; }
    return this.busy = Promise.resolve(p).then(r => r, () => '').then(r => { this.busy = null; this.ok = r === 'granted'; this.no = r === 'denied' || (!r && this.no); if (this.ok) go(); });          // 不是手指点的，问都不让问，那就等下一次点
  }
  stop() { this.want = false; if (this.on) { this.on = false; removeEventListener('devicemotion', this.hear); } this.drop(); }
  drop() { this.x = this.y = this.v = 0; this.t = 0; this.look = -1e9; }
  // 收到一次角速度。两次之间隔多久看事件的时间：interval 的单位各家浏览器不一样，不能用。隔得太久的（切出去过），只算一次的量
  motion(r, t, g) {
    // 重力：安卓报的是朝上的方向，苹果报的是朝下的。慢慢跟，手晃一下不算
    const gap = this.t ? (t - this.t) / 1000 : 0; if (Number.isFinite(g?.x) && Number.isFinite(g?.y)) { const s = this.ios ? -1 : 1, k = this.t ? 1 - Math.exp(-Math.max(0, gap) / .2) : 1; this.up[0] += (g.x * s - this.up[0]) * k; this.up[1] += (g.y * s - this.up[1]) * k; }
    if (!r || r.alpha == null || r.beta == null) return; this.got = true; if (Math.abs(t - this.look) > 250) { this.look = t; this.lean = this.posture(); }
    const dt = gap > .5 ? .016 : Math.max(0, gap); this.t = t;
    const a = this.lean * DEG, c = Math.cos(a), s = Math.sin(a), X = r.alpha * c - r.beta * s, Y = r.alpha * s + r.beta * c, v = this.v = Math.hypot(X, Y), k = Math.min(1, v / GYRO.tight) * dt; this.x -= Y * k; this.y += X * k;
  }
  // 这一帧手机转了几度：往右、往上是正。停了一会儿没人取，攒着的就不要了，不会一下子跳过去
  turn(dt, now = performance.now()) {
    if (now - this.used > 400) this.x = this.y = 0; this.used = now; const S = this.S, k = 1 - Math.exp(-dt / GYRO.ease), x = this.x * k, y = this.y * k; this.x -= x; this.y -= y; const [a, b] = S.gSwap ? [y, x] : [x, y]; return [S.gInvX ? -a : a, (S.gInvY ? -b : b) * S.gVert / 100];
  }
  // 现在的情况：ok 收到数据了，no 玩家没同意，none 没有陀螺仪或者窗口不让用，ask 还没问过，wait 正在问
  get state() { return this.got ? 'ok' : this.busy ? 'wait' : this.no ? 'no' : typeof globalThis.DeviceMotionEvent === 'undefined' ? 'none' : globalThis.DeviceMotionEvent.requestPermission && !this.ok ? 'ask' : 'none'; }
}
