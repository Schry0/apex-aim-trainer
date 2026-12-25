// ───────────────────────── 治疗和投掷物的模型，和拿在手里的样子 ─────────────────────────
// 造型是 Aimpex 自己设计的，和瞄具一套颜色：石墨色的壳、砂色的细节，中间亮着自己的颜色。坐标单位英寸，y 往上，z 往前（人看到的是 z 小的那一面）
// lamp 开头的几组是进度灯：读条读到哪就亮到哪
const ITEMS = (() => {
  const F = (color, z, points, o) => ({ type: 'front', color, z, points, ...o }), T = (color, y, height, points, o) => ({ type: 'top', color, y, height, points, ...o }), S = (color, width, points, o) => ({ type: 'side', color, width, points, ...o }), C = (color, y, z0, z1, r, o) => ({ type: 'tube', color, y, z: [z0, z1], r, ...o }), B = (color, from, to, o) => ({ type: 'box', color, from, to, ...o });
  const ngon = (n, r, a = 0, x = 0, y = 0) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU + a * DEG; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }).flat(), c = { body: '#3b424c', body2: '#59626f', dark: '#23272d', black: '#101215', metal: '#949ba6', sand: '#d9a877', light: '#eef1f4' }, lamps = (n, f) => Array.from({ length: n }, (_, i) => ({ ...f(i), group: 'lamp' + i, glow: true, bevel: .01 }));
  return {
    // 小电池：六角的小柱子，正面三格灯
    cell: { c: { ...c, glow: '#6fd0ff' }, parts: [T('body', -.1, 2.3, ngon(6, .84, 30), { bevel: .1 }), T('dark', 1.18, .34, ngon(6, .68, 30), { bevel: .06 }), T('sand', 1.42, .16, ngon(6, .4, 30), { bevel: .04 }), T('dark', -1.36, .24, ngon(6, .72, 30), { bevel: .06 }), F('black', [-.8, -.68], [-.36, -.98, .36, -.98, .36, .82, -.36, .82], { bevel: .03 }), ...lamps(3, i => F('glow', [-.84, -.78], [-.27, -.86 + i * .56, .27, -.86 + i * .56, .27, -.42 + i * .56, -.27, -.42 + i * .56]))] },
    // 大电池：宽一倍，两排灯，上面一根提手
    batt: { c: { ...c, glow: '#3f9dff' }, parts: [F('body', [-.62, .62], [-1.2, -1.7, 1.2, -1.7, 1.5, -1.35, 1.5, 1.2, 1.15, 1.6, -1.15, 1.6, -1.5, 1.2, -1.5, -1.35], { bevel: .12 }), F('dark', [-.3, .3], [-.85, 1.5, -.6, 2.1, .6, 2.1, .85, 1.5, .6, 1.5, .42, 1.86, -.42, 1.86, -.6, 1.5], { bevel: .05 }), F('sand', [-.66, -.58], [-1.3, 1.02, 1.3, 1.02, 1.18, 1.24, -1.18, 1.24], { bevel: .02 }), ...[-.62, .62].map(x => F('black', [-.68, -.58], [x - .44, -1.36, x + .44, -1.36, x + .44, .82, x - .44, .82], { bevel: .03 })), ...lamps(4, i => F('glow', [-.72, -.66], [.27, -1.24 + i * .52, .97, -1.24 + i * .52, .97, -.84 + i * .52, .27, -.84 + i * .52], { mirror: true }))] },
    // 注射器：中间一管药，两根护条，上面推杆，下面针口
    syr: { c: { ...c, glow: '#ff9a8c' }, parts: [T('dark', 1.5, .26, ngon(8, .92, 22.5), { bevel: .06 }), T('metal', 1.98, .7, ngon(10, .22), { bevel: .03 }), T('sand', 2.4, .18, ngon(10, .5), { bevel: .05 }), T('dark', -1.42, .34, ngon(8, .72, 22.5), { bevel: .06 }), T('metal', -1.82, .5, ngon(8, .2), { bevel: .04 }), B('body', [-.78, -1.4, -.16], [-.56, 1.5, .16], { mirror: true }), T('black', .04, 2.72, ngon(12, .4), { bevel: .02 }), ...lamps(4, i => T('glow', -.98 + i * .68, .56, ngon(12, .46)))] },
    // 医疗箱：扁箱子，正面一个白色加号，下沿一条进度灯
    med: { c: { ...c, glow: '#ff5f57' }, parts: [F('body', [-.75, .75], [-1.8, -1.45, 1.8, -1.45, 2.1, -1.1, 2.1, 1, 1.75, 1.35, -1.75, 1.35, -2.1, 1, -2.1, -1.1], { bevel: .14 }), F('dark', [-.28, .28], [-.9, 1.25, -.62, 1.86, .62, 1.86, .9, 1.25, .6, 1.25, .42, 1.6, -.42, 1.6, -.6, 1.25], { bevel: .05 }), F('body2', [-.82, -.7], [-1.45, -.62, 1.45, -.62, 1.45, 1.02, -1.45, 1.02], { bevel: .05 }), B('light', [-.16, -.36, -.88], [.16, .76, -.8]), B('light', [-.56, .04, -.88], [.56, .36, -.8]), B('sand', [1.62, -.9, -.8], [1.8, .8, -.7], { mirror: true }), F('black', [-.8, -.72], [-1.5, -1.2, 1.5, -1.2, 1.5, -.78, -1.5, -.78], { bevel: .02 }), ...lamps(5, i => F('glow', [-.84, -.78], [-1.4 + i * .57, -1.1, -.88 + i * .57, -1.1, -.88 + i * .57, -.88, -1.4 + i * .57, -.88]))] },
    // 全补箱：六角的盒子，左边一圈是护盾的蓝，右边一圈是血的红，正中一颗砂色的菱形
    full: { c: { ...c, glow: '#ffc65a', sh: '#6fd0ff', hp: '#ff7a6e' }, parts: [F('body', [-.62, .62], ngon(6, 2.05, 0), { bevel: .16 }), F('dark', [-.7, -.56], ngon(6, 1.62, 0), { bevel: .05 }), F('sand', [-.8, -.64], ngon(4, .42), { bevel: .05 }), ...[[1.86, 0], [-1.86, 0]].map(([x]) => B('sand', [x - .1, -.4, -.5], [x + .1, .4, .5])), ...lamps(6, i => { const a = (i < 3 ? 110 + i * 48 : 70 - (i - 3) * 48) * DEG, b = a + (i < 3 ? 1 : -1) * 40 * DEG, r = [.8, 1.28], P = [a, (a + b) / 2, b]; return F(i < 3 ? 'sh' : 'hp', [-.76, -.68], [...P.flatMap(t => [Math.cos(t) * r[1], Math.sin(t) * r[1]]), ...P.reverse().flatMap(t => [Math.cos(t) * r[0], Math.sin(t) * r[0]])]); })] },
    // 手雷：八角的桶，三道箍，上面压片和拉环
    frag: { c: { ...c, shell: '#5d6a4c', glow: '#ffcf6b' }, parts: [T('shell', 0, 2.2, ngon(8, .98, 22.5), { bevel: .16 }), ...[-.62, 0, .62].map(y => T('dark', y, .2, ngon(8, 1.05, 22.5), { bevel: .04 })), T('body2', 1.3, .42, ngon(8, .56, 22.5), { bevel: .07 }), S('metal', .4, [-.45, 1.5, .5, 1.62, 1.08, 1.2, 1.26, -.5, 1.14, -.5, .96, 1.08, .44, 1.44, -.45, 1.36], { bevel: .03 }), C('sand', 1.5, -.95, -.83, .42, { hole: .3, sides: 14 }), T('sand', -1.2, .2, ngon(8, .7, 22.5), { bevel: .05 }), { ...T('glow', 1.6, .14, ngon(8, .24)), glow: true, group: 'hot' }] },
    // 铝热剂：细长的罐子，四道竖着的口子里透着火光
    fire: { c: { ...c, shell: '#7a4632', glow: '#ff8a2e' }, parts: [T('dark', 0, 2.7, ngon(12, .72), { bevel: .05 }), ...[45, 135, 225, 315].map(a => { const t = a * DEG; return B('shell', [Math.cos(t) * .72 - .26, -1.3, Math.sin(t) * .72 - .26], [Math.cos(t) * .72 + .26, 1.3, Math.sin(t) * .72 + .26], { turn: [0, a, 0] }); }), T('body', 1.52, .4, ngon(12, .92), { bevel: .08 }), T('body', -1.46, .36, ngon(12, .92), { bevel: .08 }), T('sand', 1.84, .28, ngon(6, .42), { bevel: .06 }), ...[0, 90, 180, 270].map(a => { const t = a * DEG; return { ...B('glow', [Math.cos(t) * .72 - .1, -1.05, Math.sin(t) * .72 - .1], [Math.cos(t) * .72 + .1, 1.05, Math.sin(t) * .72 + .1]), glow: true, group: 'hot' }; })] },
    // 烟雾弹：粗一点的圆罐，上下两道深色的箍，顶上四个出烟的口
    smoke: { c: { ...c, shell: '#8c98a3', glow: '#e3ebf2' }, parts: [T('shell', 0, 2.4, ngon(16, .84), { bevel: .06 }), ...[-1.22, 1.2].map(y => T('dark', y, .3, ngon(16, .94), { bevel: .07 })), T('sand', -.32, .3, ngon(16, .88), { bevel: .03 }), T('body', 1.5, .34, ngon(16, .66), { bevel: .07 }), ...[45, 135, 225, 315].map(a => T('black', 1.68, .06, ngon(8, .13, 0, Math.cos(a * DEG) * .42, Math.sin(a * DEG) * .42), { bevel: .01 })), S('metal', .32, [-.2, 1.86, .5, 1.9, 1.04, 1.56, 1.16, .1, 1.04, .1, .9, 1.42, .42, 1.72, -.2, 1.7], { bevel: .03 }), { ...T('glow', .42, .16, ngon(16, .87), { bevel: .02 }), glow: true, group: 'hot' }] },
    // 闪光弹：六角的笼子，六面开着长窗，里面一根亮芯
    flash: { c: { ...c, shell: '#4a525d', glow: '#fff3bd' }, parts: [{ ...T('glow', 0, 2, ngon(10, .46), { bevel: .04 }), glow: true, group: 'hot' }, ...[0, 60, 120, 180, 240, 300].map(a => { const t = (a + 30) * DEG, x = Math.cos(t) * .74, z = Math.sin(t) * .74; return T('shell', 0, 2.2, ngon(4, .2, a + 75, x, z), { bevel: .03 }); }), ...[-1.24, 1.24].map(y => T('body2', y, .48, ngon(6, .92, 30), { bevel: .1 })), ...[-.36, .36].map(y => T('dark', y, .14, ngon(6, .86, 30), { bevel: .03, hole: .5 })), T('sand', 1.54, .2, ngon(6, .6, 30), { bevel: .05 }), S('metal', .32, [-.3, 1.66, .46, 1.72, .98, 1.36, 1.1, 0, .98, 0, .84, 1.24, .4, 1.54, -.3, 1.5], { bevel: .03 }), C('sand', 1.66, -.9, -.78, .36, { hole: .26, sides: 14 })] },
    // 电弧镖：三片刃，中间一颗圆芯，刃尖发亮
    arc: { c: { ...c, glow: '#58d8ff' }, parts: [...[270, 30, 150].flatMap(a => { const t = a * DEG, P = L => L.flatMap(([u, v]) => [Math.cos(t) * u - Math.sin(t) * v, Math.sin(t) * u + Math.cos(t) * v]); return [F('body2', [-.16, .16], P([[.3, -.5], [1.1, -.42], [2, 0], [1.3, .16], [.3, .5]]), { bevel: .05 }), { ...F('glow', [-.2, .2], P([[1.42, -.2], [2.12, 0], [1.42, .1]])), glow: true, bevel: .02, group: 'hot' }]; }), C('body', 0, -.42, .42, .62, { sides: 18 }), C('sand', 0, -.5, .5, .4, { sides: 18 }), { ...C('glow', 0, -.56, .56, .24, { sides: 14 }), glow: true, group: 'hot' }] },
  };
})();
// 怎么拿：药用左手从下面托着，投掷物用右手握着。h 是半高，w 是半宽
const HOLD9 = (() => { const under = (y, h, w) => ({ c: [0, y, 0], under: true, lean: 24, hx: h, hd: w, rd: .2, cz: -.62, thumb: [34, 30, 120, 0, 0], tip: 14 }), fist = (r, y = 0) => ({ c: [0, y, 0], lean: 0, hx: r, hd: r, rd: r * .9, cz: -.5, thumb: [44, 16, 150, 0, 0], tip: 14 }); return { cell: under(-.7, .9, .8), batt: under(-1.1, .9, 1.4), syr: under(-.7, .9, .72), med: under(-.9, .9, 1.7), full: under(-1.1, .9, 1.5), frag: fist(1, -.1), fire: fist(.86, -.1), smoke: fist(.9, -.1), flash: fist(.84, -.1), arc: { ...fist(.34, -1.75), turn: -10 } }; })();
const itemGrip = id => { const o = itemGrip.L ||= {}; return o[id] ||= { G: seat(HOLD9[id]), pose: clasp(HOLD9[id]) }; };

// 一样东西的模型：分组传到显卡，进度灯可以一格一格亮
class Prop {
  constructor(R, id) { const X = ITEMS[id], G = forge(X.parts, X.c); this.R = R; this.L = Object.entries(G).map(([k, m]) => ({ k, i: k.startsWith('lamp') ? +k.slice(4) : -1, m: R.vbo(new Float32Array(m.v)) })); this.n = this.L.filter(q => q.i >= 0).length; }
  // lit 是亮到几成；M 是放在哪
  draw(M, lit = 1) { const gl = this.R.gl; gl.uniformMatrix4fv(this.R.W.u.uM, false, M); for (const q of this.L) { if (q.i >= 0 && q.i >= lit * this.n - 1e-6) continue; gl.bindVertexArray(q.m.a); gl.drawArrays(gl.TRIANGLES, 0, q.m.n); } }
  static of(R, id) { const L = R.props9 ||= {}; return L[id] ||= new Prop(R, id); }
}

// 手里拿着药或者投掷物。姿势是 [右, 上, 后, 左右转, 抬头, 侧倾]，和传家宝一样
const PALM = { heal: [-4.4, -6.2, -19, 18, 14, 4], down: [-6, -18, -15, 30, -30, 14], nade: [6.4, -6.4, -19.5, -8, 12, -10], low: [8.5, -20, -15, 10, -40, 0], back: [8.6, -2.6, -14.5, 14, 58, -10], cast: [2, -2.6, -25, -16, -34, 14], after: [2.8, -16, -18, -20, -60, 10] };
class Palm {
  constructor() { this.M = new Float32Array(16); this.F = new Float32Array(16); this.H = [new Hand(), new Hand()]; this.q = [...PALM.low]; this.k = 0; this.id = ''; this.t = 0; }
  // g.sack.held：{ k: 'heal' | 'nade', i, t, T, st }，手上没东西是 null
  update(dt, g) {
    this.t += dt; const h = g?.sack?.held; if (!h) { this.id = ''; this.k = 0; return; } const id = (h.k === 'heal' ? HEALS : NADES)[h.i].id; if (id !== this.id) { this.id = id; this.q = [...(h.k === 'heal' ? PALM.down : PALM.low)]; } this.h = h; let to, v = 11;
    if (h.k === 'heal') { const left = h.T - h.t; to = [...PALM.heal]; const u = 1 - smooth(0, .3, left); to[1] -= 1.3 * u; to[2] += 2.4 * u; to[4] += 26 * u; if (h.t > .5 && left > .3) { const w = Math.sin(this.t * 2.1); to[5] += w * 2; to[1] += w * .1; } }
    else if (h.st === 'toss') { const u = h.t / GEAR.toss; to = u < .24 ? PALM.back : u < .62 ? PALM.cast : PALM.after; v = 26; } else to = h.st === 'aim' ? [7.8, -4.6, -17.5, 8, 38, -10] : PALM.nade;
    const e = 1 - Math.exp(-dt * v); for (let i = 0; i < 6; i++) this.q[i] += (to[i] - this.q[i]) * e;
  }
  draw(R, vm) {
    const h = this.h, id = this.id; if (!id) return; const q = this.q, P = Prop.of(R, id), b = vm.mv, w = vm.bob * Math.PI, x = q[0] + Math.sin(w) * .3 * b + vm.sx * .08, y = q[1] - Math.abs(Math.cos(w)) * .24 * b + vm.sy * .07 - vm.land * 1, M = pose4(this.M, x, y, q[2], q[3] + vm.sx * .7, q[4] + vm.sy * .5, q[5]), G = itemGrip(id), gone = h.st === 'toss' && h.t > GEAR.let + .02;
    if (!gone) P.draw(M, h.k === 'heal' ? clamp(h.t / h.T, 0, 1) * 1.02 : 1); let H; if (h.k === 'heal') { const F = this.F; F.set(M); F[0] = -F[0]; F[1] = -F[1]; F[2] = -F[2]; H = this.H[1].set(F, G.G, G.pose, [-9, -17, 3]); } else H = this.H[0].set(M, G.G, gone ? OPEN : G.pose, ELBOW_LOW);
    const gl = R.gl, a = R.blade?.arm; if (a) { gl.bindVertexArray(a.a); gl.uniformMatrix4fv(R.W.u.uM, false, H.S); gl.drawArrays(gl.TRIANGLES, 0, a.n); } R.hands([H]);
  }
}

// ── 场地里：飞着的投掷物、火墙、爆炸、瞄准时的弧线 ──
// 投掷物本身：和枪架上的枪用同一套画法。放大一点，远处也看得见
function gearDraw(R, g) {
  const L = g.sack.yard.L; if (!L.length) return; const gl = R.gl, K = R.look, V = R.V, N = K.L, q3 = [0, 1, 2].map(i => V[i] * N[0] + V[4 + i] * N[1] + V[8 + i] * N[2]), T = R.IV; for (let i = 0; i < 3; i++) { T[i] = R.r[i]; T[3 + i] = R.u[i]; T[6 + i] = -R.f[i]; } R.light(R.W, q3); const u = R.W.u, m = R.M9 ||= new Float32Array(16), o = R.O9 ||= new Float32Array(16); gl.uniformMatrix4fv(u.uVP, false, R.P); gl.uniformMatrix3fv(u.uIV, false, T);
  for (const q of L) {
    if (q.gone) continue; const k = q.i === 2 ? 2.3 : 2, a = q.stuck ? 0 : q.roll * (q.i === 2 ? .16 : .12), yaw = q.dir; if (q.stuck?.wall) { const [nx, ny, nz] = q.n; pose4(m, q.x, q.y, q.z, Math.atan2(-nx, nz) / DEG, Math.asin(clamp(ny, -1, 1)) / DEG, q.t * 20); } else pose4(m, q.x, q.y + (q.i === 2 ? 0 : 1), q.z, yaw, q.i === 2 ? -88 : -a * 57.3, q.i === 2 ? a * 57.3 : 90 * smooth(.2, 1, q.t)); for (let i = 0; i < 12; i++) if (i % 4 < 3) m[i] *= k; gl.uniform1f(u.uPop, (K.pop ?? .2) + .25); Prop.of(R, q.N.id).draw(mul4(o, V, m)); }
}
// 发亮的部分：投掷物身上的光点、火墙、弧线、别人打药时胸口的光
const FLAME = [[1, .9, .5], [1, .52, .1], [.86, .17, .04]], ARC9 = [[.62, .95, 1], [.25, .74, 1]];
// 烟：每一团两张软边的圆片，下面暗、上面亮，慢慢地翻；远的先画。贴着眼睛的那几团淡掉，由画面上蒙的一层灰接着
function smokeDraw(R, g, fx) {
  const L = [], e = R.e, { r, u } = R, t = g.now; for (const c of g.sack.yard.S) { const k = smokeK(c.t), out = smooth(0, SMOKE.grow * 1.2, c.t), up = 10 * smooth(SMOKE.life - SMOKE.fade, SMOKE.life, c.t); if (k <= .01) continue; c.P.forEach((p, i) => { const s = c.seed + i * 1.93, x = lerp(c.x, p[0], out) + Math.sin(t * .31 + s) * 7, y = lerp(c.y, p[1], out) + Math.sin(t * .43 + s * 1.7) * 5 + up, z = lerp(c.z, p[2], out) + Math.cos(t * .27 + s) * 7; L.push([(x - e[0]) ** 2 + (y - e[1]) ** 2 + (z - e[2]) ** 2, x, y, z, p[3] * (.4 + .6 * out), k, s, clamp((p[1] - c.y + 40) / 130, 0, 1)]); }); } if (!L.length) return; L.sort((a, b) => b[0] - a[0]);
  const put = (x, y, z, s, a, c, o) => { const p = Math.cos(a) * s, q = Math.sin(a) * s, A = [r[0] * p + u[0] * q, r[1] * p + u[1] * q, r[2] * p + u[2] * q], B = [u[0] * p - r[0] * q, u[1] * p - r[1] * q, u[2] * p - r[2] * q]; R.quad(x - A[0] - B[0], y - A[1] - B[1], z - A[2] - B[2], x + A[0] - B[0], y + A[1] - B[1], z + A[2] - B[2], x + A[0] + B[0], y + A[1] + B[1], z + A[2] + B[2], x - A[0] + B[0], y - A[1] + B[1], z - A[2] + B[2], c, o, 0, R.dot); };
  for (const [d2, x, y, z, s, k, h, hi] of L) { const d = Math.sqrt(d2), o = k * smooth(s * .35, s * 1.25, d); if (o <= .01) continue; const v = .5 + .2 * hi + .05 * Math.sin(h * 5.1); put(x, y, z, s * 1.85, h + t * .05, [v, v * 1.015, v * 1.035], .95 * o); const w = v + .13; put(x + Math.sin(h * 2.3) * s * .35, y + s * .34, z + Math.cos(h * 3.1) * s * .35, s * 1.05, h * 2 - t * .07, [w, w * 1.01, w * 1.03], .5 * o); }
}
function gearGlow(R, g, fx) {
  smokeDraw(R, g, fx);
  const { r, u } = R, K = g.sack, t = g.now, dot = (x, y, z, s, c, a, add = 1) => R.quad(x - (r[0] + u[0]) * s, y - (r[1] + u[1]) * s, z - (r[2] + u[2]) * s, x + (r[0] - u[0]) * s, y + (r[1] - u[1]) * s, z + (r[2] - u[2]) * s, x + (r[0] + u[0]) * s, y + (r[1] + u[1]) * s, z + (r[2] + u[2]) * s, x - (r[0] - u[0]) * s, y - (r[1] - u[1]) * s, z - (r[2] - u[2]) * s, c, a, add, R.dot);
  for (const q of K.yard.L) { if (q.gone) continue; const left = q.N.pop ? q.N.fuse - q.t : q.stuck ? q.N.fuse - q.st : 9, fast = left < 1.2 ? 16 : 7, b = .5 + .5 * Math.sin(t * fast * 2), c = rgb(q.N.c); dot(q.x, q.y + 1, q.z, 9 + 5 * b, c, .3 + .3 * b); if (q.i === 2 && q.stuck) for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1, s = 7 + 9 * b; dot(q.x + Math.cos(a) * s * r[0] + Math.sin(a) * s * u[0], q.y + Math.sin(a) * s * u[1], q.z + Math.cos(a) * s * r[2] + Math.sin(a) * s * u[2], 3, ARC9[1], .8); } if (left < 1.5 && q.N.dmg && Math.hypot(q.x - R.e[0], q.z - R.e[2]) < 9 * M) dot(q.x, q.y + 16, q.z, 5, [1, .3, .2], b); }
  // 火墙：每一段几条火舌，下宽上尖，一边往上窜一边左右摆，底下一层红光。先冒 0.35 秒再烧起来，最后半秒落下去
  const lick = (x, y, z, w, h, sway, c, a, add) => { const p = [r[0] * w, r[2] * w], q = [r[0] * w * .16, r[2] * w * .16], X = x + r[0] * sway, Z = z + r[2] * sway; R.quad(x - p[0], y, z - p[1], x + p[0], y, z + p[1], X + q[0], y + h, Z + q[1], X - q[0], y + h, Z - q[1], c, a, add, R.dot); };
  for (const f of K.yard.F) {
    const up = smooth(.05, FIRE.warm + .15, f.t) * (1 - smooth(FIRE.life - .6, FIRE.life, f.t)); if (up <= 0) continue; const S = [...f.S].sort((a, b) => (b[0] - R.e[0]) ** 2 + (b[2] - R.e[2]) ** 2 - (a[0] - R.e[0]) ** 2 - (a[2] - R.e[2]) ** 2);
    S.forEach(([x, y, z]) => {
      const i = Math.round(x * 7.1 + z * 3.3); R.quad(x - 34, y + 1, z + 34, x + 34, y + 1, z + 34, x + 34, y + 1, z - 34, x - 34, y + 1, z - 34, FLAME[2], .5 * up, .3, R.dot);
      for (let j = 0; j < 5; j++) { const s = f.seed + i * .37 + j * 2.4, w = ((t * (1.25 + .22 * j) + s * .61) % 1 + 1) % 1, k = Math.sin(Math.PI * Math.min(1, w * 1.25)) * up, h = FIRE.h * (.55 + .75 * Math.abs(Math.sin(s * 3.7 + t * 2.2))) * (.55 + .6 * w), dx = Math.sin(s * 5.3) * 15, dz = Math.cos(s * 7.1) * 11, sw = Math.sin(t * 6 + s * 4) * 9; if (k <= .02) continue; lick(x + dx, y - 3, z + dz, 15, h * 1.15, sw, FLAME[2], .8 * k, .1); lick(x + dx, y - 2, z + dz, 10.5, h * .86, sw * .8, FLAME[1], .9 * k, .25); lick(x + dx, y - 1, z + dz, 6, h * .5, sw * .5, FLAME[0], .95 * k, .5); }
    });
  }
  // 弧线：一截一截的虚线，落点一个圈
  const A = K.arc; if (A) { const c = rgb(NADES[K.th.i].c), L = A.L; for (let i = 1; i < L.length; i++) { if (i % 2) continue; const [a, b] = [L[i - 1], L[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d = Math.hypot(b[0] - R.e[0], b[1] - R.e[1], b[2] - R.e[2]), w = clamp(d * .0022, .5, 3), X = [0, 1, 2].map(k => (b[k] - a[k]) / l), v = [R.e[0] - a[0], R.e[1] - a[1], R.e[2] - a[2]], s = [X[1] * v[2] - X[2] * v[1], X[2] * v[0] - X[0] * v[2], X[0] * v[1] - X[1] * v[0]], n = w / (Math.hypot(...s) || 1); if (d < 30) continue; R.quad(a[0] - s[0] * n, a[1] - s[1] * n, a[2] - s[2] * n, b[0] - s[0] * n, b[1] - s[1] * n, b[2] - s[2] * n, b[0] + s[0] * n, b[1] + s[1] * n, b[2] + s[2] * n, a[0] + s[0] * n, a[1] + s[1] * n, a[2] + s[2] * n, c, .85, .4); } if (A.hit) fx.halo(R, { x: A.hit[0], y: A.hit[1] + 1, z: A.hit[2], a: 14, b: 14, t: 0, m: 9, c, w: 2.4, flat: true }); }
  for (const m of g.men.values()) if (m.alive && m.using >= 0) { const c = rgb(HEALS[m.using].c), b = .5 + .5 * Math.sin((t - m.useT) * 6), y = m.y + (46 - 14 * m.crouch) * m.b.h; dot(m.x + Math.sin(m.yaw * DEG) * 13, y, m.z - Math.cos(m.yaw * DEG) * 13, 8 + 4 * b, c, .55); }
  for (const b of fx.booms) if (b.i === 4) { const k = (1 - b.t / b.m) ** 2, s = b.r * (1.1 - .3 * k); dot(b.x, b.y + 8, b.z, s, [1, .97, .84], .8 * k); dot(b.x, b.y + 8, b.z, s * .35, [1, 1, 1], k); } else { const w = b.t / b.m, k = 1 - w, s = b.r * (.35 + .65 * (1 - k ** 3)); dot(b.x, b.y + b.r * .25, b.z, s, b.i === 2 ? ARC9[1] : FLAME[1], .55 * k); dot(b.x, b.y + b.r * .2, b.z, s * .55, b.i === 2 ? ARC9[0] : FLAME[0], .9 * k * k); }
}
// 一帧一帧地冒的东西：引信的烟、火墙的火星
function gearStep(fx, dt, g) {
  fx.booms = fx.booms.filter(b => (b.t += dt) < b.m); fx.bn9 = (fx.bn9 || 0) - dt; if (fx.bn9 <= 0) { fx.bn9 = .5; let v = 0; for (const f of g.sack.yard.F) if (f.t > FIRE.warm && f.t < FIRE.life - .3) for (const [x, , z] of f.S) v = Math.max(v, clamp(1 - Math.hypot(x - g.pl.x, z - g.pl.z) / M / 20, 0, 1) ** 1.6); if (v > .02) App.sfx.fx('burn', 'shot', v * .8, 0); }
  if (!g.S.particles) return; fx.gt9 = (fx.gt9 || 0) + dt; if (fx.gt9 < .05) return; fx.gt9 = 0; for (const q of g.sack.yard.L) if (!q.gone && !q.stuck && Math.hypot(q.vx, q.vz) > 60) fx.burst(q.x, q.y, q.z, 1, 14, q.i === 2 ? ARC9[1] : q.i === 1 ? FLAME[1] : [.75, .76, .78], 2.6, .4, q.i ? 1 : 0, 0); for (const f of g.sack.yard.F) if (f.t > FIRE.warm && f.t < FIRE.life - .4) { const [x, y, z] = f.S[Math.floor(fx.rng() * f.S.length)]; fx.burst(x, y + 20, z, 1, 60, FLAME[Math.floor(fx.rng() * 3)], 2, .7, 1, -90); } }
// 出手、爆炸、落地起火那一下。返回真就是这里管了
function gearFx(fx, e, g, S) {
  if (e.k === 'boom' && e.i === 4) { fx.booms.push({ x: e.x, y: e.y, z: e.z, i: 4, t: 0, m: .3, r: 7 * M }); if (S.particles) fx.burst(e.x, e.y + 8, e.z, 24, 640, [1, .95, .75], 2.4, .35, 1, 300); return true; }
  if (e.k === 'smoke') { if (S.particles) fx.burst(e.x, e.y + 10, e.z, 18, 210, [.72, .74, .77], 16, .9, 0, -30); return true; }
  if (e.k === 'boom') { const arc = e.i === 2, r = NADES[e.i].r[1] * M; fx.booms.push({ x: e.x, y: e.y, z: e.z, i: e.i, t: 0, m: arc ? .5 : .42, r: r * .55 }); fx.rings.push({ x: e.x, y: e.y + 2, z: e.z, a: 12, b: r * .95, t: 0, m: .4, c: arc ? ARC9[1] : FLAME[0], w: 5, flat: true }); if (S.particles) { fx.burst(e.x, e.y + 8, e.z, arc ? 26 : 34, arc ? 460 : 520, arc ? ARC9[0] : FLAME[1], 3.4, .55, 1, 420); if (!arc) fx.burst(e.x, e.y + 8, e.z, 16, 170, [.24, .23, .22], 15, 1.1, 0, -20); } return true; }
  if (e.k === 'blaze') { if (S.particles) fx.burst(e.x, e.y + 6, e.z, 26, 260, FLAME[1], 3, .5, 1, 380); return true; }
  if (e.k === 'bounce') { if (S.particles) fx.burst(e.x, e.y, e.z, e.stick ? 12 : 3, e.stick ? 170 : 60, e.stick ? ARC9[0] : [.8, .78, .72], 2, .3, e.stick ? 1 : 0, 260); return true; }
  return ['toss', 'heal', 'eheal', 'wheel', 'grab9', 'gear', 'blind'].includes(e.k);
}
