// ───────────────────────── 按零件清单搭模型：普通的枪、神话皮肤、别人做的皮肤都用它 ─────────────────────────
// 坐标单位英寸：x 往右，y 往上，z 往枪口，原点在握把顶端。一个零件是一个对象，type 是形状：
// side 侧面轮廓往两边拉厚；top 俯视轮廓往上下拉厚；front 正面轮廓往前后拉长；tube 圆管；ball 球；box 盒子；blade 沿着一串点走的刀刃、羽毛、触手；pixels 像素字
// 共用的字段：color 颜色的名字，glow 会发光，mirror 左右各来一个，group 属于哪一组（mag 弹匣、bolt 枪栓、lever 杠杆……，会动的零件要分组）
const SHAPES3 = ['side', 'top', 'front', 'tube', 'ball', 'box', 'blade', 'pixels'];
const pairs = f => (Array.isArray(f[0]) ? f : Array.from({ length: f.length >> 1 }, (_, i) => [f[i * 2], f[i * 2 + 1]]));
const spread2 = (v, d) => (v == null ? [d, d] : Array.isArray(v) ? [v[0], v[v.length - 1]] : [v, v]);
// 在一串数里按 0 到 1 取值，中间平滑过渡
const alongs = (L, u) => { if (!Array.isArray(L)) return L; if (L.length === 1) return L[0]; const x = clamp(u, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); return lerp(L[i], L[i + 1], x - i); };
class Forge extends Mesh {
  // 原来的盒子是放在地上的，没有底面
  box(x0, y0, z0, x1, y1, z1, col, m = 0) { super.box(x0, y0, z0, x1, y1, z1, col, m); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, m, [0, -1, 0], x1 - x0, z1 - z0); }
  // 一个平面里的多边形拉成有厚度的块，边上带倒角。map 把（横、竖、厚度）换成枪的坐标；grow(p, w) 可以让它一头大一头小
  block(pts, half, bev, col, m, map) {
    let P = pts.map(p => [...p]), A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) P.reverse(); const n = P.length;
    const I = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1e-6, lv = Math.hypot(...v) || 1e-6, nx = -u[1] / lu - v[1] / lv, ny = u[0] / lu + v[0] / lv, l = Math.hypot(nx, ny) || 1, k = Math.min(1.6, 2 / l) * Math.min(bev, lu * .3, lv * .3); return [p[0] + nx / l * k, p[1] + ny / l * k]; });
    const h = half, g = h - Math.min(bev, h * .4), at = (p, w) => map(p[0], p[1], w), q4 = (a, b, c, d) => this.quad(a, b, c, d, col, m);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; q4(at(P[i], -g), at(P[j], -g), at(P[j], g), at(P[i], g)); if (bev > 0) { q4(at(P[i], g), at(P[j], g), at(I[j], h), at(I[i], h)); q4(at(P[j], -g), at(P[i], -g), at(I[i], -h), at(I[j], -h)); } }
    const ix = I.map((_, i) => i), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let guard = 0; ix.length > 2 && guard < 400; guard++) { let cut = false; for (let i = 0; i < ix.length; i++) {
      const a = I[ix[(i + ix.length - 1) % ix.length]], b = I[ix[i]], c = I[ix[(i + 1) % ix.length]]; if (ix.length > 3 && (cr(a, b, c) <= 1e-9 || ix.some(k => I[k] !== a && I[k] !== b && I[k] !== c && cr(a, b, I[k]) >= 0 && cr(b, c, I[k]) >= 0 && cr(c, a, I[k]) >= 0))) continue;
      this.tri(at(a, h), at(b, h), at(c, h), col, m); this.tri(at(a, -h), at(c, -h), at(b, -h), col, m); ix.splice(i, 1); cut = true; break;
    } if (!cut) break; }
  }
  part(p, col) {
    const m = p.glow ? -1 : 0, bev = p.bevel ?? .12;
    if (p.type === 'side') { const P = pairs(p.points), [w0, w1] = spread2(p.width, 1), z = P.map(q => q[0]), a = Math.min(...z), b = Math.max(...z), W = Math.max(w0, w1, .001), x0 = p.x || 0; this.block(P, W / 2, bev, col, m, (u, v, w) => [x0 + w * lerp(w0, w1, (u - a) / (b - a || 1)) / W, v, -u]); }
    else if (p.type === 'top') { const [h0, h1] = spread2(p.height, .3), P = pairs(p.points), z = P.map(q => q[0]), a = Math.min(...z), b = Math.max(...z), H = Math.max(h0, h1, .001), y0 = p.y || 0, t = p.rise || 0; this.block(P, H / 2, Math.min(bev, H * .4), col, m, (u, v, w) => [v, y0 + t * (u - a) / (b - a || 1) - w * lerp(h0, h1, (u - a) / (b - a || 1)) / H, -u]); }
    else if (p.type === 'front') { const [z0, z1] = p.z, k = p.scale ?? 1, [kx, ky] = Array.isArray(k) ? k : [k, k], [cx, cy] = p.pivot || [0, 0], h = Math.max(.001, (z1 - z0) / 2), zc = (z0 + z1) / 2; this.block(pairs(p.points), h, Math.min(bev, h * .4), col, m, (u, v, w) => { const f = (h - w) / (2 * h); return [cx + (u - cx) * lerp(1, kx, f), cy + (v - cy) * lerp(1, ky, f), -zc + w]; }); }
    else if (p.type === 'tube') { const [r0, r1] = spread2(p.r, .4); this.pipe(p.x || 0, p.y || 0, p.z[0], p.z[1], r0, r1, p.hole || 0, p.sides || 14, col, m); }
    else if (p.type === 'ball') { const r = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r], N = 12, L = 8, V = (i, j) => { const a = i / N * TAU, b = j / L * Math.PI, n = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; return [[p.at[0] + n[0] * r[0], p.at[1] + n[1] * r[1], -p.at[2] + n[2] * r[2]], n]; }; for (let i = 0; i < N; i++) for (let j = 0; j < L; j++) { const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1); if (j) this.tri(a[0], b[0], c[0], col, m, [a[1], b[1], c[1]]); if (j < L - 1) this.tri(a[0], c[0], d[0], col, m, [a[1], c[1], d[1]]); } }
    else if (p.type === 'box') { const [a, b] = [p.from, p.to], c = [0, 1, 2].map(i => (a[i] + b[i]) / 2), h = [0, 1, 2].map(i => Math.abs(b[i] - a[i]) / 2), T = p.turn, s = this.v.length; this.box(c[0] - h[0], c[1] - h[1], -c[2] - h[2], c[0] + h[0], c[1] + h[1], -c[2] + h[2], col, m); if (T && T.some(Boolean)) { const R = rotX(rotY(rotZ(unit34(), T[2]), T[1]), T[0]), o = [c[0], c[1], -c[2]]; for (let i = s; i < this.v.length; i += 14) for (const j of [0, 3]) { const v = [0, 1, 2].map(k => this.v[i + j + k] - (j ? 0 : o[k])); for (let k = 0; k < 3; k++) this.v[i + j + k] = R[k * 4] * v[0] + R[k * 4 + 1] * v[1] + R[k * 4 + 2] * v[2] + (j ? 0 : o[k]); } } }
    else if (p.type === 'blade') this.sweep(p, col, m);
    else if (p.type === 'pixels') {
      const s = p.size || .12, d = .03, [z0, y0] = p.at, x = Math.abs(p.x ?? 1), S = p.side === 'both' ? ['left', 'right'] : [p.side || 'left'];
      for (const side of S) p.rows.forEach((r, j) => { for (const q of r.matchAll(/#+/g)) { const a = q.index * s, b = a + q[0].length * s, y1 = y0 - j * s, y2 = y1 - s; if (side === 'left') this.quad([-x - d, y2, -(z0 - a)], [-x - d, y2, -(z0 - b)], [-x - d, y1, -(z0 - b)], [-x - d, y1, -(z0 - a)], col, m, [-1, 0, 0]); else if (side === 'right') this.quad([x + d, y2, -(z0 - r.length * s + a)], [x + d, y2, -(z0 - r.length * s + b)], [x + d, y1, -(z0 - r.length * s + b)], [x + d, y1, -(z0 - r.length * s + a)], col, m, [1, 0, 0]); else this.quad([-r.length * s / 2 + a, y2, -z0 + d], [-r.length * s / 2 + b, y2, -z0 + d], [-r.length * s / 2 + b, y1, -z0 + d], [-r.length * s / 2 + a, y1, -z0 + d], col, m, [0, 0, 1]); } });
    }
  }
  // 圆管或者一头粗一头细的锥，hole 是中间空心的半径
  pipe(x, y, z0, z1, r0, r1, hole, seg, col, m) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, b = (i + 1) / seg * TAU, c = [Math.cos(a), Math.sin(a)], d = [Math.cos(b), Math.sin(b)], P = (q, r, z) => [x + q[0] * r, y + q[1] * r, -z], k = (r0 - r1) / Math.max(1e-6, Math.abs(z1 - z0)), N = q => { const l = Math.hypot(1, k); return [q[0] / l, q[1] / l, -k / l]; };
      this.tri(P(c, r0, z0), P(d, r0, z0), P(d, r1, z1), col, m, [N(c), N(d), N(d)]); this.tri(P(c, r0, z0), P(d, r1, z1), P(c, r1, z1), col, m, [N(c), N(d), N(c)]);
      if (hole) { const n = q => [-q[0], -q[1], 0]; this.tri(P(d, hole, z0), P(c, hole, z0), P(c, hole, z1), col, m, [n(d), n(c), n(c)]); this.tri(P(d, hole, z0), P(c, hole, z1), P(d, hole, z1), col, m, [n(d), n(c), n(d)]); this.quad(P(c, hole, z0), P(d, hole, z0), P(d, r0, z0), P(c, r0, z0), col, m, [0, 0, 1]); this.quad(P(d, hole, z1), P(c, hole, z1), P(c, r1, z1), P(d, r1, z1), col, m, [0, 0, -1]); }
      else { this.tri([x, y, -z0], P(c, r0, z0), P(d, r0, z0), col, m, [0, 0, 1]); if (r1 > 1e-3) this.tri([x, y, -z1], P(d, r1, z1), P(c, r1, z1), col, m, [0, 0, -1]); }
    }
  }
  // 沿着一串点走：每一段有多宽、多厚。截面是菱形（刀刃、羽毛），round 是椭圆（触手、管线）。face 是扁的那一面朝哪：side 朝两边，top 朝上下
  sweep(p, col, m) {
    const Q = p.path.map(q => [q[0], q[1], -q[2]]), n = Q.length, S = Math.max(1, p.steps ?? (n > 2 ? 5 : 1)), C = [], cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < S; s++) C.push([0, 1, 2].map(k => cat(Q[Math.max(0, i - 1)][k], Q[i][k], Q[i + 1][k], Q[Math.min(n - 1, i + 2)][k], s / S))); C.push(Q[n - 1]);
    const N = C.length, seg = p.round ? 8 : 4, up = p.face === 'top' ? [0, 1, 0] : Array.isArray(p.face) ? p.face : [1, 0, 0], ring = C.map((c, i) => {
      const a = C[Math.max(0, i - 1)], b = C[Math.min(N - 1, i + 1)]; let t = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...t) || 1; t = t.map(v => v / l); let d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], e = up.map((v, k) => v - t[k] * d); l = Math.hypot(...e); if (l < .05) { e = Math.abs(t[1]) < .9 ? [0, 1, 0] : [0, 0, 1]; d = e[0] * t[0] + e[1] * t[1] + e[2] * t[2]; e = e.map((v, k) => v - t[k] * d); l = Math.hypot(...e); } e = e.map(v => v / l);
      const f = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]], w = Math.max(.001, alongs(p.width, i / (N - 1))) / 2, h = Math.max(.001, alongs(p.thick, i / (N - 1))) / 2; return Array.from({ length: seg }, (_, j) => { const g = j / seg * TAU, x = Math.cos(g), y = Math.sin(g), nr = [0, 1, 2].map(k => f[k] * x / w + e[k] * y / h), L = Math.hypot(...nr); return [[0, 1, 2].map(k => c[k] + f[k] * x * w + e[k] * y * h), nr.map(v => v / L)]; });
    });
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, a = ring[i][j], b = ring[i][k], c = ring[i + 1][k], d = ring[i + 1][j]; if (p.round) { this.tri(a[0], d[0], c[0], col, m, [a[1], d[1], c[1]]); this.tri(a[0], c[0], b[0], col, m, [a[1], c[1], b[1]]); } else this.quad(a[0], d[0], c[0], b[0], col, m); }
    for (const [i, s] of [[0, 1], [N - 1, -1]]) for (let j = 1; j < seg - 1; j++) { const R = ring[i]; s > 0 ? this.tri(R[0][0], R[j][0], R[j + 1][0], col, m) : this.tri(R[0][0], R[j + 1][0], R[j][0], col, m); }
  }
}
// 一个零件最靠前伸到哪。整个在握把后面的算枪托：开镜时会自己往后收，不挡视线
const reachOf = p => Math.max(...(p.type === 'side' || p.type === 'top' ? pairs(p.points).map(q => q[0]) : p.type === 'front' || p.type === 'tube' ? p.z : p.type === 'ball' ? [p.at[2] + (Array.isArray(p.r) ? p.r[2] : p.r)] : p.type === 'box' ? [p.from[2], p.to[2]] : p.type === 'blade' ? p.path.map(q => q[2]) : [p.at[0]])), groupOf = p => p.group || (reachOf(p) < -2.4 ? 'stock' : 'body');
// 零件清单 → 每一组一个网格。colors 是颜色表；left 是 mirror 的零件往另一边再放一个
function forge(parts, colors, only) {
  const G = {}, C = Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, hex(v)]));
  for (const p of parts) {
    const g = groupOf(p); if (only && !only(p)) continue; const M = G[g] ||= new Forge(), c = C[p.color] || hex(/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#888888'), s = M.v.length; M.part(p, c);
    if (p.mirror) { const e = M.v.length; for (let i = s; i < e; i += 42) for (const o of [0, 28, 14]) { const v = M.v.slice(i + o, i + o + 14); v[0] = -v[0]; v[3] = -v[3]; M.v.push(...v); } }
  } return G;
}

// ── 别人做的皮肤 ──
const SKIN_MAX = { parts: 260, tris: 16000, z: [-17, 40], y: [-11, 7], x: 5 }, KILLS = ['none', 'feather', 'void', 'bomb', 'water', 'pixel', 'gold', 'ember'];
// 检查零件清单：写坏的零件跳过，说清楚是第几个、哪里不对。base 是不用写也认得的颜色
function vetParts(o, colors, base, bad, note) {
  const num = v => Number.isFinite(v), nums = (a, n) => Array.isArray(a) && (n == null || a.length === n) && a.every(num), HEX = /^#[0-9a-f]{6}$/i, parts = [];
  (Array.isArray(o.parts) ? o.parts : []).slice(0, SKIN_MAX.parts).forEach((p, i) => {
    const say = t => bad.push($t`第 ${i + 1} 个零件（${p?.type ?? '?'}）：${t}`), need = (k, v) => say($t`${k} 要写成 ${v}`), nn = $t('一个或两个数字'), xyz = '[x, y, z]'; if (!p || typeof p !== 'object') return say($t('不是对象')); if (!SHAPES3.includes(p.type)) return say($t`type 只能是 ${SHAPES3.join(', ')}`); const q = { ...p, no: i + 1 }, w1 = (v, d) => (v == null ? d : num(v) || (Array.isArray(v) && v.length && v.every(num)) ? v : NaN);
    if (p.type === 'side' || p.type === 'top' || p.type === 'front') { const L = Array.isArray(p.points) ? pairs(p.points) : []; if (L.length < 3 || !L.every(c => nums(c, 2))) return say($t('points 至少要三个点，每个点两个数')); q.points = L; if (p.type === 'side' && (q.width = w1(p.width, 1), Number.isNaN(q.width))) return need('width', nn); if (p.type === 'top' && (q.height = w1(p.height, .3), Number.isNaN(q.height))) return need('height', nn); if (p.type === 'front' && !nums(p.z, 2)) return need('z', $t('[后, 前]')); }
    else if (p.type === 'tube') { if (!nums(p.z, 2)) return need('z', $t('[后, 前]')); if (Number.isNaN(q.r = w1(p.r, .4))) return need('r', nn); q.sides = clamp(Math.round(num(p.sides) ? p.sides : 14), 3, 32); }
    else if (p.type === 'ball') { if (!nums(p.at, 3)) return need('at', xyz); if (!(num(p.r) || nums(p.r, 3))) return need('r', $t('一个或三个数字')); }
    else if (p.type === 'box') { if (!nums(p.from, 3) || !nums(p.to, 3)) return need('from, to', xyz); if (p.turn && !nums(p.turn, 3)) return need('turn', $t('三个角度')); }
    else if (p.type === 'blade') { if (!Array.isArray(p.path) || p.path.length < 2 || !p.path.every(c => nums(c, 3))) return say($t('path 至少要两个点，每个点是 [x, y, z]')); if (Number.isNaN(q.width = w1(p.width, .5)) || Number.isNaN(q.thick = w1(p.thick, .1))) return need('width, thick', $t('一个或一串数字')); q.steps = clamp(Math.round(num(p.steps) ? p.steps : p.path.length > 2 ? 5 : 1), 1, 12); }
    else { if (!Array.isArray(p.rows) || !p.rows.length || !p.rows.every(r => typeof r === 'string')) return say($t('rows 要是一行一行的字符串')); if (!nums(p.at, 2)) return need('at', '[z, y]'); q.rows = p.rows.slice(0, 40).map(r => r.slice(0, 80)); }
    if (['front', 'tube'].includes(p.type) && p.z[0] > p.z[1]) q.z = [p.z[1], p.z[0]]; for (const k of ['x', 'y', 'bevel', 'hole', 'size', 'rise']) if (p[k] != null && !num(p[k])) { delete q[k]; note.push($t`第 ${i + 1} 个零件的 ${k} 不是数字，没有用`); } if (p.scale != null && !(num(p.scale) || nums(p.scale, 2))) delete q.scale; if (p.pivot != null && !nums(p.pivot, 2)) delete q.pivot; if (Array.isArray(p.face) && !nums(p.face, 3)) delete q.face; q.bevel = q.bevel == null ? undefined : clamp(q.bevel, 0, 2); if (p.group != null && typeof p.group !== 'string') delete q.group; if (!colors[p.color] && !base[p.color] && !HEX.test(p.color || '')) { say($t`colors 里没有 ${JSON.stringify(p.color) ?? '?'} 这个颜色`); q.color = 'dark'; } parts.push(q);
  }); if (!parts.length) bad.push($t('parts 里没有能用的零件')); if (Array.isArray(o.parts) && o.parts.length > SKIN_MAX.parts) bad.push($t`零件太多：${o.parts.length} 个，最多 ${SKIN_MAX.parts} 个`);
  return parts;
}
// 另外的几套配色
const vetTints = (o, bad) => { const HEX = /^#[0-9a-f]{6}$/i; return (Array.isArray(o.variants) ? o.variants : []).slice(0, 8).filter(v => v && typeof v === 'object' && v.colors && typeof v.colors === 'object').map((v, i) => ({ name: String(v.name || $t`配色 ${i + 2}`).slice(0, 20), colors: Object.fromEntries(Object.entries(v.colors).filter(([k, c]) => HEX.test(c) || (bad.push($t`配色“${v.name ?? i + 2}”的 ${k} 要写成 #rrggbb`), false))) })); };
// 检查一份皮肤写得对不对。返回 { skin, bad, note }：bad 是要改的，note 是提醒。写坏的零件跳过，其余照样能看
function vetSkin(raw) {
  const bad = [], note = [], num = v => Number.isFinite(v), nums = (a, n) => Array.isArray(a) && (n == null || a.length === n) && a.every(num), HEX = /^#[0-9a-f]{6}$/i; let o = raw;
  if (typeof raw === 'string') { const t = raw.replace(/^\uFEFF/, '').replace(/^[\s\S]*?```(?:json)?\s*\n([\s\S]*?)```[\s\S]*$/, '$1').trim(); try { o = JSON.parse(t); } catch (e) { return { skin: null, bad: [$t`不是正确的 JSON：${e.message}`], note }; } }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { skin: null, bad: [$t('最外面要是一个对象，用大括号包起来')], note }; if (o.format !== 'apex-skin-1') note.push($t('format 要写成 "apex-skin-1"')); if (!Object.hasOwn(MODELS, o.gun)) return { skin: null, bad: [$t`gun 写的是 ${JSON.stringify(o.gun) ?? '?'}，只能是 ${Object.keys(MODELS).join(', ')}`], note };
  const colors = {}; for (const [k, v] of Object.entries(o.colors || {})) if (HEX.test(v)) colors[k] = v.toLowerCase(); else bad.push($t`颜色 ${k} 要写成 #rrggbb，现在是 ${JSON.stringify(v)}`); for (const k of ['grip', 'dark']) if (!colors[k]) note.push($t`colors 里没有 ${k}，握把和护木会用白模的颜色`);
  const parts = vetParts(o, colors, MODELS[o.gun].c, bad, note), variants = vetTints(o, bad), motion = {}; for (const [k, v] of Object.entries(o.motion || {})) if (v && ['float', 'spin'].includes(v.type)) { motion[k] = { type: v.type, axis: ['x', 'y', 'z'].includes(v.axis) ? v.axis : 'z', at: nums(v.at, 3) ? v.at : [0, 0, 0], speed: num(v.speed) ? clamp(v.speed, -1080, 1080) : undefined, amount: num(v.amount) ? clamp(v.amount, 0, 1) : undefined }; if (!parts.some(p => p.group === k)) note.push($t`motion 里的 ${k} 没有零件用它当 group`); } else bad.push($t`motion 的 ${k}：type 只能是 float 或者 spin`);
  const E = o.effects || {}, effects = { flash: HEX.test(E.flash || '') ? E.flash : null, tracer: HEX.test(E.tracer || '') ? E.tracer : null, kill: KILLS.includes(E.kill) ? E.kill : 'none' }; if (E.kill && !KILLS.includes(E.kill)) note.push($t`effects.kill 只能是 ${KILLS.join(', ')}`);
  return { skin: parts.length ? { format: 'apex-skin-1', gun: o.gun, name: String(o.name || $t('没起名')).slice(0, 24), colors, variants, motion, effects, parts } : null, bad, note };
}
// 一只手写成一截一截的胶囊 [名字, x0, y0, z0, x1, y1, z1, 半径]，在枪的坐标里。M 是枪的位置
function capsOf(h, M, who) {
  const L = [], inv = p => { const v = [p[0] - M[12], p[1] - M[13], p[2] - M[14]]; return [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[4] * v[0] + M[5] * v[1] + M[6] * v[2], -(M[8] * v[0] + M[9] * v[1] + M[10] * v[2])]; }, H = h.R, on = q => inv(on34(H, ...q));
  DIGIT.forEach((D, i) => { for (let n = 0; n < 3; n++) { const m = h.F[1 + i * 3 + n]; L.push([who + ['食指', '中指', '无名指', '小指', '拇指'][i], ...on(on34(m, 0, 0, 0)), ...on(on34(m, 0, 0, -D.len[n])), (D.r[n] + D.r[n + 1]) / 2]); } }); for (const [y, r] of [[.85, .5], [.1, .55], [-.7, .48]]) L.push([who + '手掌', ...on([0, y, -1.3]), ...on([-.05, y * .8, 1.7]), r]); const F = h.F[16]; L.push([who + '袖口', ...on(on34(F, 0, 0, .2)), ...on(on34(F, 0, 0, 2.6)), 1.1], [who + '袖子', ...on(on34(F, 0, 0, 2.8)), ...on(on34(F, 0, 0, 13)), 1.5]); return L;
}
const nullGL = () => ({ gl: { bindVertexArray() {}, uniformMatrix4fv() {}, drawArrays() {}, TRIANGLES: 4 }, W: { u: {} }, gunMesh: {}, hands(a) { this.L = [...a]; } });
// 两只手拿着枪时在哪。z 是开镜几成，sp 是冲刺几成
function handCaps(w, z = 0, sp = 0) { const G = buildGun(w, OPTICS[0]), vm = new Viewmodel(), M = new Float32Array(16), fake = nullGL(); G.hold = gripsOf(w, true); vm.show = null; vm.z = z; vm.sp = sp; vm.matrix(M, G, 1); vm.arms(fake, M, 1); return fake.L.flatMap((h, k) => capsOf(h, M, k ? '左手' : '右手')); }
// 换弹时两只手一路经过哪里：[做到几成, 左手的胶囊, 右手的胶囊]。一发一发塞的枪没有弹匣，不用查
function sweepOf(w, n = 16) {
  if (w.seg || w.dual) return []; const G = buildGun(w, OPTICS[1]), vm = new Viewmodel(), M = new Float32Array(16), out = []; G.hold = gripsOf(w, true); vm.show = null;
  for (const ammo of [0, 1]) { vm.load = new Load(); const q = { w, reloading: true, t: 0, dur: 1, ammo, magMax: w.mag[3], rel: 1, state: 'reload' }; for (let i = 0; i <= n; i++) { q.t = i / n * .999; vm.load.update(1 / n, q, G); vm.matrix(M, G, 1); const f = nullGL(); vm.arms(f, M, 1); if (f.L[1]) out.push([q.t, capsOf(f.L[1], M, '左手'), capsOf(f.L[0], M, '右手')]); } } return out;
}
// 一段时间里先穿上这个皮肤
const wearing = (skin, f) => { const old = WORN[skin.gun]; WORN[skin.gun] = skin; try { return f(); } finally { if (old) WORN[skin.gun] = old; else delete WORN[skin.gun]; } };
// 一组零件的中心和最靠左的地方：[左, 高低, 前后]
const middle = (G, k) => { const q = G.part[k]; if (!q || !q[1]) return null; let x = 0, a = [99, 99], b = [-99, -99]; for (let i = q[0]; i < q[0] + q[1]; i++) { x = Math.max(x, -G.v[i * 14]); for (let j = 0; j < 2; j++) { const v = j ? -G.v[i * 14 + 2] : G.v[i * 14 + 1]; a[j] = Math.min(a[j], v); b[j] = Math.max(b[j], v); } } return [x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
// 皮肤合不合适：太大、挡住准星、伸进手里、换弹时抓不住。每一条都写清楚是第几个零件，好让做的人改
function fitSkin(skin) {
  const w = WBYID[skin.gun], X = MODELS[skin.gun], bad = [], H = [handCaps(w, 0), handCaps(w, 1)], B = SKIN_MAX, own = { colors: {}, variants: [], motion: {}, effects: {}, ...skin }, way = LOADS[w.id], white = wearing({ ...own, parts: X.parts, colors: X.c }, () => buildGun(w, OPTICS[1])), G0 = wearing(own, () => buildGun(w, OPTICS[1])), path = wearing(own, () => sweepOf(w)); let tris = 0; const D = (p, c) => { const [, a, b, d, e, f, g, r] = c, u = [e - a, f - b, g - d], v = [p[0] - a, p[1] - b, p[2] - d], t = clamp((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1), 0, 1); return Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t) - r; };
  skin.parts.forEach((p, i) => {
    const G = forge([p], { [p.color]: '#808080' }), V = Object.values(G)[0]?.v || [], P = [], say = t => bad.push($t`第 ${p.no || i + 1} 个零件（${p.type + ', ' + p.color}）：${t}`); tris += V.length / 42; for (let k = 0; k < V.length; k += 42) { const T = [0, 14, 28].map(o => [V[k + o], V[k + o + 1], -V[k + o + 2]]), l = Math.max(...[[0, 1], [1, 2], [2, 0]].map(([a, b]) => Math.hypot(T[a][0] - T[b][0], T[a][1] - T[b][1], T[a][2] - T[b][2]))), n = Math.min(24, Math.ceil(l / .45)); for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) P.push([0, 1, 2].map(j => (T[0][j] * a + T[1][j] * b + T[2][j] * (n - a - b)) / (n || 1))); }
    const ext = j => [Math.min(...P.map(q => q[j])), Math.max(...P.map(q => q[j]))], [x, y, z] = [ext(0), ext(1), ext(2)]; if (!P.length) return say($t('没有画出东西，检查一下点的顺序和尺寸')); if (z[0] < B.z[0] || z[1] > B.z[1] || y[0] < B.y[0] || y[1] > B.y[1] || x[0] < -B.x || x[1] > B.x) say($t`太大或者太远了。x 要在 ${'±' + B.x} 以内，y 在 ${B.y.join(' ~ ')}，z 在 ${B.z.join(' ~ ')}`);
    const grp = groupOf(p); if (!['sight', 'stock'].includes(grp)) { const h = P.filter(q => Math.abs(q[0]) < .5 && q[1] > X.sh - .22 && q[2] > -3).reduce((m, q) => Math.max(m, q[1]), -99); if (h > -99) say($t`高到 ${h.toFixed(2)}，会挡住瞄准线。中间 1 英寸宽的地方，y 不要超过 ${(X.sh - .22).toFixed(2)}`); }
    if (grp === 'sight') return; const W = {}; for (const [zi, L] of H.entries()) for (const c of L) { if (zi && grp === 'stock') continue; for (const q of P) { const d = D(q, c); if (d < (c[0].endsWith('拇指') ? -.6 : -.22) && d < (W[c[0]] ?? 0)) W[c[0]] = d; } } const s = Object.entries(W).sort((a, b) => a[1] - b[1]); if (s.length) say($t`伸进了${s.slice(0, 3).map(([k, d]) => $t`${$t(k.slice(0, 2))}（${$t(k.slice(2))}）${(-d).toFixed(1)} 英寸`).join(' / ')}`);
    // 换弹时左手要从旁边过：跟着弹匣走的、枪栓、瞄具不算
    if (['mag', 'bolt', 'lever', 'cyl'].includes(grp)) return; let deep = 0; for (const [, L] of path) for (const c of L) { const r = c[7] - .5, box = [0, 1, 2].every(j => [x, y, z][j][0] < Math.max(c[1 + j], c[4 + j]) + r && [x, y, z][j][1] > Math.min(c[1 + j], c[4 + j]) - r); if (box) for (const q of P) deep = Math.min(deep, D(q, c)); } if (deep < -.7) say($t`换弹时左手会从它中间穿过去 ${(-deep).toFixed(1)} 英寸。往里收一点；要是弹匣上的装饰，group 写 mag 让它跟着弹匣走`);
  });
  // 换弹要用到的零件：弹匣、枪栓
  { const a = middle(white, 'mag'), b = middle(G0, 'mag'); if (a && !b) bad.push($t('没有弹匣零件（group 写 mag），换弹时左手会抓空')); else if (a && b) { const d = Math.hypot(a[1] - b[1], a[2] - b[2]); if (d > 1.5) bad.push($t`弹匣和白模的位置差了 ${d.toFixed(1)} 英寸，换弹时左手抓不准`); } }
  if (way.bolt && !middle(G0, 'bolt')) bad.push($t('没有枪栓零件（group 写 bolt），打空以后左手会拉空气'));
  if (way.way === 'mag' || way.way === 'cell') { let near = 9; for (const [, L, R] of path) for (const a of L) if (!/袖/.test(a[0])) for (const b of R) if (!/袖/.test(b[0])) for (const t of [0, .5, 1]) near = Math.min(near, D([0, 1, 2].map(j => lerp(a[1 + j], a[4 + j], t)), b) - a[7]); if (near < -.45) bad.push($t('换弹时两只手会撞在一起。枪栓、弹匣离握把远一点')); }
  if (tris > B.tris) bad.push($t`三角形太多：${tris} 个，最多 ${B.tris} 个`); return { bad, tris };
}
