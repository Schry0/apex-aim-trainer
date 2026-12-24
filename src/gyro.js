// ───────────────────────── 陀螺仪：转动手机微调准星 ─────────────────────────
// 浏览器每秒给六十次左右的角速度，单位是度每秒：alpha、beta、gamma 分别绕手机自己的横轴、竖轴、垂直屏幕的轴，都按手机竖着拿的方向算。
// 屏幕横过来以后，先换算成绕屏幕的横轴和竖轴转了多少：手机往左右转，准星就往左右走；手机上沿往前倒，准星往下走，像透过一扇窗在看。
// tight：比这慢的转动要打折，手抖就不会带着准星晃（度每秒）。ease：把一格一格来的数据匀开（秒）
const GYRO = { tight: 2, ease: .016 };
class Gyro {
  constructor(input) { this.S = input.S; this.x = this.y = this.v = 0; this.t = 0; this.got = false; this.no = false; this.on = false; this.used = -1e9; this.hear = e => this.motion(e.rotationRate, e.timeStamp); input.gyro = this; }
  // 手机从竖着拿往左倒了几度：横着拿是 90 或者 −90
  get lean() { const w = typeof window === 'undefined' ? null : window.orientation; return Number.isFinite(w) ? w : (typeof screen !== 'undefined' && screen.orientation?.angle) || 0; }
  // 开始听。苹果要先问玩家同不同意，而且只能在手指刚点过的时候问：这时返回一个 Promise，问完再接着走；不用问就返回 null
  start() {
    const D = globalThis.DeviceMotionEvent; this.want = true; if (this.on || !D) return null; if (this.busy) return this.busy; const go = () => { if (this.on || !this.want) return; this.on = true; this.drop(); addEventListener('devicemotion', this.hear); };
    if (!D.requestPermission || this.ok) { go(); return null; } let p; try { p = D.requestPermission(); } catch { p = null; }
    return this.busy = Promise.resolve(p).then(r => r, () => '').then(r => { this.busy = null; this.ok = r === 'granted'; this.no = r === 'denied' || (!r && this.no); if (this.ok) go(); });          // 不是手指点的，问都不让问，那就等下一次点
  }
  stop() { this.want = false; if (this.on) { this.on = false; removeEventListener('devicemotion', this.hear); } this.drop(); }
  drop() { this.x = this.y = this.v = 0; this.t = 0; }
  // 收到一次角速度。两次之间隔多久看事件的时间：interval 的单位各家浏览器不一样，不能用。隔得太久的（切出去过），只算一次的量
  motion(r, t) {
    if (!r || r.alpha == null || r.beta == null) return; this.got = true; const gap = this.t ? (t - this.t) / 1000 : 0, dt = gap > .5 ? .016 : Math.max(0, gap); this.t = t;
    const a = this.lean * DEG, c = Math.cos(a), s = Math.sin(a), X = r.alpha * c - r.beta * s, Y = r.alpha * s + r.beta * c, v = this.v = Math.hypot(X, Y), k = Math.min(1, v / GYRO.tight) * dt; this.x -= Y * k; this.y += X * k;
  }
  // 这一帧手机转了几度：往右、往上是正。停了一会儿没人取，攒着的就不要了，不会一下子跳过去
  turn(dt, now = performance.now()) {
    if (now - this.used > 400) this.x = this.y = 0; this.used = now; const S = this.S, k = 1 - Math.exp(-dt / GYRO.ease), x = this.x * k, y = this.y * k; this.x -= x; this.y -= y; return [S.gInvX ? -x : x, (S.gInvY ? -y : y) * S.gVert / 100];
  }
  // 现在的情况：ok 收到数据了，no 玩家没同意，none 没有陀螺仪或者窗口不让用，ask 还没问过，wait 正在问
  get state() { return this.got ? 'ok' : this.busy ? 'wait' : this.no ? 'no' : typeof globalThis.DeviceMotionEvent === 'undefined' ? 'none' : globalThis.DeviceMotionEvent.requestPermission && !this.ok ? 'ask' : 'none'; }
}
