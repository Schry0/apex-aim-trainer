// ───────────────────────── 防晕 3D：少晃一点，给眼睛一个不动的东西 ─────────────────────────
// 晕 3D 多半是眼睛觉得自己在动，身体却没动。能做的有三样：不是玩家自己转出来的晃动全部关掉；转得快的时候遮住四周，那里的画面动得最厉害；再给眼睛一个一直不动的东西盯着。
// S.easy 是总开关，关着的时候下面几项都不算。只改看到的画面，移动、弹道、灵敏度都不变
// 要不要少动：系统里选了“减少动态效果”，或者开了防晕 3D 的“镜头不晃”
const calmQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, stillCam = S => calmQ.matches || !!eased(S, 'easyCam'), calm = { get matches() { return stillCam(App.S); } };
const EASY = ['easyCam', 'easyGun', 'easyFov', 'easyDark', 'easyDot', 'easyBox', 'easyRest'];
// 四周压暗的几档：a 转得很快时最外圈有多暗，r 从多远的地方开始暗（0 是正中，1 是画面边上）
const DIM = [null, { a: .5, r: .8 }, { a: .8, r: .64 }, { a: .96, r: .48 }];
class Ease {
  constructor() { this.reset(); }
  reset() { this.yaw = null; this.rate = 0; this.k = 0; this.lv = 0; }
  // 每帧量一次转得多快（度每秒），慢慢转不遮。暗下来要快，亮回来要慢，连着甩枪的时候不会一闪一闪
  update(dt, g) {
    const S = g.S; this.lv = eased(S, 'easyDark'); const v = g.view, p = g.pl; if (this.yaw == null || !(dt > 0)) { this.yaw = v.yaw; this.pitch = v.pitch; if (!(dt > 0)) return; }
    const w = Math.hypot(wrap180(v.yaw - this.yaw) * Math.cos(v.pitch * DEG), v.pitch - this.pitch) / dt; this.yaw = v.yaw; this.pitch = v.pitch; if (g.down || g.dead) { this.rate = 0; this.k *= Math.exp(-dt / .2); return; }
    this.rate += (Math.min(w, 2000) - this.rate) * (1 - Math.exp(-dt / .05)); const go = Math.max(smooth(70, 330, this.rate), .7 * smooth(380, 900, Math.hypot(p.vx, p.vy, p.vz))) * (1 - .35 * g.gun.z); this.k += (go - this.k) * (1 - Math.exp(-dt / (go > this.k ? .06 : .3)));
  }
  draw(R, S, k, cx, cy, ads) {
    const D = DIM[this.lv]; if (D && this.k > .015) R.veil(lerp(1.25, D.r, this.k), D.a * Math.min(1, this.k * 1.6)); if (!S.easy) return;
    // 固定的边框：四个角，加上两边正中的短线，像坐在车里看着窗框
    if (S.easyBox) { const x = R.w * .085, y = R.h * .15, X = R.w - x, Y = R.h * .8, n = 46 * k, m = 26 * k, L = []; for (const [a, b, s, t] of [[x, y, 1, 1], [X, y, -1, 1], [X, Y, -1, -1], [x, Y, 1, -1]]) L.push([a, b, a + s * n, b], [a, b, a, b + t * n]); L.push([x, cy, x + m, cy], [X, cy, X - m, cy]); for (const [w, c, a] of [[5 * k, BLACK, .28], [2.2 * k, WHITE3, .5]]) for (const q of L) R.line(...q, w, c, a); }
    // 正中的点：准星淡掉、收起来的时候它也在。开镜以后分划就在正中，不用再画
    if (S.easyDot && ads < 1) { const r = 2.3 * k, a = 1 - ads, c = rgb(S.cross); if (r > 2.4) { R.pie(cx, cy, r + 1.3 * k, BLACK, .55 * a); R.pie(cx, cy, r, c, a); } else { const n = Math.max(3, Math.round(r * 2)), x = Math.round(cx - n / 2), y = Math.round(cy - n / 2); R.rect(x - 1, y - 1, n + 2, n + 2, BLACK, .55 * a); R.rect(x, y, n, n, c, a); } }          // 很小的时候画成方的，对齐整像素，不发虚
  }
}
