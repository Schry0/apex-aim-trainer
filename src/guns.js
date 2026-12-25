// ───────────────────────── 网格的基本形状，枪、手套、传家宝都用它；拼出一把枪 ─────────────────────────
// 坐标单位英寸，原点在握把顶端：x 往右，y 往上，-z 往枪口
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);

// 网格累积器：每个顶点 位置3 法线3 颜色3+材质1 面坐标4
class Mesh {
  constructor() { this.v = []; }
  tri(a, b, c, col, m = 0, n, e) {
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l); }
    [a, b, c].forEach((p, i) => this.v.push(p[0], p[1], p[2], ...(Array.isArray(n[0]) ? n[i] : n), col[0], col[1], col[2], m, ...(e ? e[i] : [9, 9, 18, 18])));
  }
  quad(a, b, c, d, col, m, n, w, h) { const e = w ? [[0, 0, w, h], [w, 0, w, h], [w, h, w, h], [0, h, w, h]] : null; this.tri(a, b, c, col, m, n, e && [e[0], e[1], e[2]]); this.tri(a, c, d, col, m, n, e && [e[0], e[2], e[3]]); }
  box(x0, y0, z0, x1, y1, z1, col, m = 0, bot = false) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, q = this.quad.bind(this);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, m, [0, 0, 1], w, h); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, m, [0, 0, -1], w, h);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, m, [1, 0, 0], d, h); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, m, [-1, 0, 0], d, h); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, m, [0, 1, 0], w, d);
    if (bot) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, m, [0, -1, 0], w, d);
  }
  ramp(x0, y0, z0, x1, y1, z1, h0, dir, col, top, m = 0, bot = false) {
    const w = x1 - x0, d = z1 - z0, q = this.quad.bind(this), a00 = dir === '-x' || dir === '-z' ? y1 : h0, a10 = dir === '+x' || dir === '-z' ? y1 : h0, a11 = dir === '+x' || dir === '+z' ? y1 : h0, a01 = dir === '-x' || dir === '+z' ? y1 : h0;
    const sw = dir[1] === 'x' ? Math.hypot(w, y1 - h0) : w, sd = dir[1] === 'z' ? Math.hypot(d, y1 - h0) : d;
    q([x0, a01, z1], [x1, a11, z1], [x1, a10, z0], [x0, a00, z0], top || col, m, null, sw, sd);
    const side = (ax, az, bx, bz, ya, yb, n, len) => {
      if (ya <= y0 + 1e-4 && yb <= y0 + 1e-4) return;
      if (ya <= y0 + 1e-4) this.tri([ax, y0, az], [bx, y0, bz], [bx, yb, bz], col, m, n);
      else if (yb <= y0 + 1e-4) this.tri([ax, y0, az], [bx, y0, bz], [ax, ya, az], col, m, n);
      else q([ax, y0, az], [bx, y0, bz], [bx, yb, bz], [ax, ya, az], col, m, n, len, Math.max(ya, yb) - y0);
    };
    side(x0, z1, x1, z1, a01, a11, [0, 0, 1], w); side(x1, z0, x0, z0, a10, a00, [0, 0, -1], w);
    side(x1, z1, x1, z0, a11, a10, [1, 0, 0], d); side(x0, z0, x0, z1, a00, a01, [-1, 0, 0], d);
    if (bot) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, m, [0, -1, 0], w, d);
  }
  // 侧面轮廓 [z, y, z, y, ...] 向 x 方向拉伸，边缘带倒角
  prism(f, w, col, bev = .16) {
    let P = []; for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
    let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) P.reverse();
    const n = P.length, I = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), nx = -u[1] / lu - v[1] / lv, ny = u[0] / lu + v[0] / lv, l = Math.hypot(nx, ny) || 1, k = Math.min(1.6, 2 / l) * Math.min(bev, lu * .3, lv * .3); return [p[0] + nx / l * k, p[1] + ny / l * k]; });
    const h = w / 2, g = h - Math.min(bev, w * .2), at = (p, x) => [x, p[1], -p[0]];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(at(P[i], -g), at(P[j], -g), at(P[j], g), at(P[i], g), col); this.quad(at(P[i], g), at(P[j], g), at(I[j], h), at(I[i], h), col); this.quad(at(P[j], -g), at(P[i], -g), at(I[i], -h), at(I[j], -h), col); }
    // 切耳三角化
    const ix = I.map((_, i) => i), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let guard = 0; ix.length > 2 && guard < 200; guard++) for (let i = 0; i < ix.length; i++) {
      const a = I[ix[(i + ix.length - 1) % ix.length]], b = I[ix[i]], c = I[ix[(i + 1) % ix.length]];
      if (ix.length > 3 && (cr(a, b, c) <= 0 || ix.some(k => I[k] !== a && I[k] !== b && I[k] !== c && cr(a, b, I[k]) >= 0 && cr(b, c, I[k]) >= 0 && cr(c, a, I[k]) >= 0))) continue;
      this.tri(at(a, h), at(b, h), at(c, h), col, 0, [1, 0, 0]); this.tri(at(a, -h), at(c, -h), at(b, -h), col, 0, [-1, 0, 0]); ix.splice(i, 1); break;
    }
  }
  tube(y, z0, z1, r, col, x = 0, inner = 0, seg = 14) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU, c = [Math.cos(a), Math.sin(a)], d = [Math.cos(b), Math.sin(b)], P = (q, k, z) => [x + q[0] * k, y + q[1] * k, -z];
      const e = [P(c, r, z0), P(d, r, z0), P(d, r, z1), P(c, r, z1)], n = [[...c, 0], [...d, 0], [...d, 0], [...c, 0]]; this.tri(e[0], e[1], e[2], col, 0, [n[0], n[1], n[2]]); this.tri(e[0], e[2], e[3], col, 0, [n[0], n[2], n[3]]);
      if (inner) { const f = [P(d, inner, z0), P(c, inner, z0), P(c, inner, z1), P(d, inner, z1)], m = [[-d[0], -d[1], 0], [-c[0], -c[1], 0], [-c[0], -c[1], 0], [-d[0], -d[1], 0]]; this.tri(f[0], f[1], f[2], col, 0, [m[0], m[1], m[2]]); this.tri(f[0], f[2], f[3], col, 0, [m[0], m[2], m[3]]); this.quad(P(c, inner, z0), P(d, inner, z0), P(d, r, z0), P(c, r, z0), col, 0, [0, 0, 1]); this.quad(P(d, inner, z1), P(c, inner, z1), P(c, r, z1), P(d, r, z1), col, 0, [0, 0, -1]); }
      else { this.tri([x, y, -z0], P(c, r, z0), P(d, r, z0), col, 0, [0, 0, 1]); this.tri([x, y, -z1], P(d, r, z1), P(c, r, z1), col, 0, [0, 0, -1]); }
    }
  }
}
// 每把枪现在穿着哪个皮肤：{ r99: 皮肤 }，没有就是原样
const WORN = {};
// 拼出一把带瞄具的枪；返回网格、瞄准线高度、枪口位置
function buildGun(w, optic) {
  const X = MODELS[w.id], K = WORN[w.id], m = new Mesh(), part = {}, iron = optic.id === 'iron', Q = SIGHTS[optic.id], P = [...LOCK(X), ...(K ? K.parts : X.parts)].filter(p => p.group !== 'sight' || iron), own = P.some(p => p.group === 'sight'), S = forge(P, K ? { ...X.c, ...K.colors } : X.c), add = M => { for (const v of M.v) m.v.push(v); };
  // 会动的那几组各占一段，画的时候可以单独挪
  let back = 0, rail = 0; for (const k of Object.keys(S).sort((a, b) => (a === 'body' ? -1 : b === 'body' ? 1 : 0))) { part[k] = [m.v.length / 14, S[k].v.length / 14]; add(S[k]); } for (let i = 2; i < m.v.length; i += 14) back = Math.min(back, -m.v[i]);
  // 枪面在 a 到 b 这一段有多高，只看正中间
  const top = (a, b) => { let t = -9; for (let i = 0; i < m.v.length; i += 42) { const z = [0, 1, 2].map(k => -m.v[i + k * 14 + 2]), h = [0, 1, 2].map(k => m.v[i + k * 14 + 1]), x = [0, 1, 2].map(k => m.v[i + k * 14]); if (Math.min(...z) > b || Math.max(...z) < a || Math.min(...x) > .3 || Math.max(...x) < -.3) continue; for (let k = 0; k < 3; k++) { const j = (k + 1) % 3, c = clamp(((a + b) / 2 - z[k]) / (z[j] - z[k] || 1e-9), 0, 1), q = lerp(z[k], z[j], c); if (q > a - .3 && q < b + .3) t = Math.max(t, lerp(h[k], h[j], c)); } } return t; };
  const dark = hex('#24272b'), blk = hex('#17191c'), red = hex('#ff4436'); let sh = X.sh;
  // 座子：枪面离瞄具远的，下面补一块
  const foot = (a, b, wd, y) => { const t = top(a, b); if (t > -3 && t < y - .02) m.prism([a - .5, t - .15, b + .5, t - .15, b + .1, y + .1, a - .1, y + .1], wd, dark, .05); };
  if (Q) {
    const z = Q.at, t = Math.max(top(z, z + 1), top(z + 1, z + 2)); sh = Math.max(X.sh + .2, t + Q.h - .1); rail = [sh - Q.h + .1, z + 3.4]; const G = forge(Q.parts, Q.c); for (const k in G) { const V = G[k].v; for (let i = 0; i < V.length; i += 14) { V[i + 1] += sh; V[i + 2] -= z; } if (k === 'ring' || k === 'tube') part[k] = [m.v.length / 14, V.length / 14]; add(G[k]); } if (optic.far) foot(z + 2.4, z + 6.9, 1.1, sh - Q.h + .02); else foot(z + .4, z + 1.8, 1.1, sh - Q.h + .02);
  } else if (!own) {
    const f = Math.min(X.muz[1] - 1.5, 20); foot(-.9, -.2, 1.1, sh - 1.35); foot(f - .2, f + .3, .34, sh - 1.5); for (const x of [-1, 1]) { const q = new Mesh(); q.prism([-.9, sh - 1.4, -.2, sh - 1.4, -.3, sh - .06, -.8, sh - .06], .2, blk, .03); for (let i = 0; i < q.v.length; i += 14) q.v[i] += x * .43; add(q); }
    m.prism([f - .2, sh - 1.6, f + .3, sh - 1.6, f + .15, sh - .28, f - .1, sh - .28], .17, blk, .03); m.prism([f - .1, sh - .28, f + .15, sh - .28, f + .12, sh, f - .07, sh], .15, red, .02);
  }
  // 换弹时才出现的小东西：弹、装弹器、空弹壳。平时不画
  for (const [k, L] of Object.entries(PROPS[w.id] || {})) { const q = forge(L.map(p => ({ ...p, group: k })), {})[k]; part[k] = [m.v.length / 14, q.v.length / 14]; add(q); }
  return { id: w.id, v: new Float32Array(m.v), sh, rail, muz: X.muz, pistol: !!X.pistol, part, motion: K?.motion || X.motion, flash: K?.effects.flash ? hex(K.effects.flash) : null, eye: Q ? Q.eye : 13, num: Q?.num && [Q.num[0], sh + Q.num[1], Q.at + Q.num[2], Q.num[3]], back };
}
