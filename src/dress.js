// ───────────────────────── 别人做的传家宝外观、手套图案：格式、检查、装上去 ─────────────────────────
// 传家宝外观：动作照原来四种里的一种（base），握把和套手指的圆环也是原来的，由程序自己加，所以手永远握得准。做的人只画握把以外的部分
const HEIR_MAX = { parts: 160, tris: 9000 }, HEIR_BOX = {          // 每一种能画到哪：x 左右各多宽，y 上下，z 前后（都是英寸，z 往刀尖）
  bat: { x: 3.4, y: [-3.4, 3.4], z: [5.4, 31] }, claw: { x: 2.4, y: [-7, 5], z: [1.4, 14] }, twin: { x: 2.6, y: [-4, 6], z: [.5, 32] }, kunai: { x: 2.4, y: [-4.6, 4.6], z: [1.8, 15] },
}, HEIR_BASE = { grip: '#33363c', metal: '#8f969e', dark: '#22252a', glow: '#ffd9a6' };
// 固定的握把。G 是握把的颜色，E 是金属的颜色，L 是发光的颜色
const HAFT = {
  bat(m, G, E, L) { const tape = i => dark3(G, i % 2 ? 1.28 : .86); lathe(m, [[-5.4, 0, G], [-5.35, .8, G], [-5, 1.08, E], [-4.55, 1.08, E], [-4.2, .62, G], ...Array.from({ length: 13 }, (_, i) => [-3.9 + i * .72, .55 + i * .006, tape(i)]), [5.4, .64, E], [5.7, .64, E], [5.7, 0, E]], 22); },
  claw(m, G, E, L) { m.prism([-3.5, .5, -1.6, .82, .4, .74, 1.7, .86, 1.7, -.7, .9, -1, .1, -.68, -.8, -1.02, -1.7, -.66, -2.6, -.92, -3.5, -.5], .96, G, .22); ring(m, -4.75, -.02, 1.22, .33, E); ring(m, -4.75, -.02, .93, .09, L, LIT); },
  twin(m, G, E, L) { m.prism([-9.4, .52, -4, .62, .7, .66, .7, -.66, -4, -.62, -9.4, -.52], .92, G, .24); for (let i = 0; i < 7; i++) { const z = -8.7 + i * 1.3; slab(m, [z, .1, z + .42, .44, z + .84, .1, z + .42, -.24], .98, dark3(E, .7), .01, false); } m.prism([-10, .56, -9.3, .62, -9.3, -.62, -10, -.56], 1.02, E, .14); },
  kunai(m, G, E, L) { m.prism([-3.7, .66, -2.7, .52, -.8, .47, .9, .6, 2, .92, 2, -.92, .9, -.6, -.8, -.47, -2.7, -.52, -3.7, -.66], .56, G, .13); m.prism([-2.9, .25, .5, .25, .74, 0, .5, -.25, -2.9, -.25, -3.14, 0], .64, dark3(G, .6), .05); ring(m, -4.6, 0, 1, .36, E, 0, 24, 8); ring(m, -4.6, 0, .66, .06, L, LIT, 24, 6); },
};
// 把别人发来的东西读成对象：可以是整段回答，里面带 ``` 也行
function readJson(raw, bad) { if (typeof raw !== 'string') return raw; const t = raw.replace(/^\uFEFF/, '').replace(/^[\s\S]*?```(?:json)?\s*\n([\s\S]*?)```[\s\S]*$/, '$1').trim(); try { return JSON.parse(t); } catch (e) { bad.push($t`不是正确的 JSON：${e.message}`); return null; } }
const sayName = (v, n = 24) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : ''), HEX6 = /^#[0-9a-f]{6}$/i;
// 检查一份传家宝外观。返回 { heir, bad, note }
function vetHeir(raw) {
  const bad = [], note = [], o = readJson(raw, bad), fail = t => ({ heir: null, bad: t ? [t] : bad, note }); if (bad.length) return fail(); if (!o || typeof o !== 'object' || Array.isArray(o)) return fail($t('最外面要是一个对象，用大括号包起来')); if (o.format !== 'aimpex-heir-1') note.push($t('format 要写成 "aimpex-heir-1"')); if (!Object.hasOwn(HAFT, o.base)) return fail($t`base 写的是 ${JSON.stringify(o.base) ?? '?'}，只能是 ${Object.keys(HAFT).join(', ')}`);
  const colors = {}; for (const [k, v] of Object.entries(o.colors || {})) if (HEX6.test(v)) colors[k] = v.toLowerCase(); else bad.push($t`颜色 ${k} 要写成 #rrggbb，现在是 ${JSON.stringify(v)}`); for (const k of ['grip', 'metal', 'glow']) if (!colors[k]) { colors[k] = HEIR_BASE[k]; note.push($t`colors 里没有 ${k}，先用默认的颜色`); }
  const parts = vetParts(o, colors, HEIR_BASE, bad, note).slice(0, HEIR_MAX.parts); if (Array.isArray(o.parts) && o.parts.length > HEIR_MAX.parts) bad.push($t`零件太多：${o.parts.length} 个，最多 ${HEIR_MAX.parts} 个`); for (const p of parts) delete p.group;
  const heir = parts.length ? { format: 'aimpex-heir-1', base: o.base, name: sayName(o.name) || $t('没起名'), author: sayName(o.author), about: sayName(o.about, 80), colors, variants: vetTints(o, bad), parts } : null; if (heir) bad.push(...fitHeir(heir)); return { heir, bad, note };
}
// 手握着的时候在哪：一截一截的胶囊，在这把东西自己的坐标里
const heirHand = base => { const o = heirHand.L ||= {}; return o[base] ||= (() => { const q = holdOf(base), I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], h = new Hand(); h.set(I, q.G, q.pose, ELBOW); return capsOf(h, I, '右手').filter(c => !/袖/.test(c[0])); })(); };
// 合不合适：画出了范围、伸进手里、太多三角形，都写清楚是第几个零件
function fitHeir(h) {
  const B = HEIR_BOX[h.base], bad = [], H = heirHand(h.base); let tris = 0; const D = (p, c) => { const [, a, b, d, e, f, g, r] = c, u = [e - a, f - b, g - d], v = [p[0] - a, p[1] - b, p[2] - d], t = clamp((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (u[0] ** 2 + u[1] ** 2 + u[2] ** 2 || 1), 0, 1); return Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t) - r; };
  h.parts.forEach((p, i) => {
    const V = Object.values(forge([p], { [p.color]: '#808080' }))[0]?.v || [], say = t => bad.push($t`第 ${p.no || i + 1} 个零件（${p.type + ', ' + p.color}）：${t}`), P = []; tris += V.length / 42; if (!V.length) return say($t('没有画出东西，检查一下点的顺序和尺寸'));
    for (let k = 0; k < V.length; k += 42) { const T = [0, 14, 28].map(o => [V[k + o], V[k + o + 1], -V[k + o + 2]]), l = Math.max(...[[0, 1], [1, 2], [2, 0]].map(([a, b]) => Math.hypot(T[a][0] - T[b][0], T[a][1] - T[b][1], T[a][2] - T[b][2]))), n = Math.min(12, Math.ceil(l / .5)); for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) P.push([0, 1, 2].map(j => (T[0][j] * a + T[1][j] * b + T[2][j] * (n - a - b)) / (n || 1))); }
    const e = j => [Math.min(...P.map(q => q[j])), Math.max(...P.map(q => q[j]))], [x, y, z] = [e(0), e(1), e(2)]; if (x[0] < -B.x || x[1] > B.x || y[0] < B.y[0] || y[1] > B.y[1] || z[0] < B.z[0] || z[1] > B.z[1]) say($t`画出范围了。x 要在 ${'±' + B.x} 以内，y 在 ${B.y.join(' ~ ')}，z 在 ${B.z.join(' ~ ')}`);
    let deep = 0; for (const c of H) for (const q of P) deep = Math.min(deep, D(q, c)); if (deep < -.2) say($t`伸进手里了，深 ${(-deep).toFixed(1)} 英寸`);
  }); if (tris > HEIR_MAX.tris) bad.push($t`三角形太多：${tris} 个，最多 ${HEIR_MAX.tris} 个`); return bad;
}
// 装在哪一种上：{ claw: 那一款 }。画的时候先画固定的握把，再画零件清单
const HEIRON = {};
function buildHeir(m, id) {
  const h = HEIRON[id], C = Object.fromEntries(Object.entries({ ...HEIR_BASE, ...h.colors }).map(([k, v]) => [k, hex(v)])), box = HEIR_BOX[id], K = new Mesh(); HAFT[id](m, C.grip, C.metal, C.glow); for (const G of Object.values(forge(h.parts, { ...HEIR_BASE, ...h.colors }))) for (let i = 0; i < G.v.length; i++) m.v.push(G.v[i]); let tip = [0, 0, -box.z[0] - 1]; for (let i = 0; i < m.v.length; i += 14) if (m.v[i + 2] < tip[2]) tip = [m.v[i], m.v[i + 1], m.v[i + 2]];
  const o = BUILD[id](K, C.metal, C.grip, C.glow), len = -tip[2] - (id === 'bat' ? -5.4 : id === 'twin' ? -10 : -6); return { ...o, tip, base: [0, 0, lerp(-box.z[0], tip[2], .18)], mid: (-tip[2] + (id === 'bat' ? -5.4 : id === 'twin' ? -10 : -6)) / 2, len };
}

// ── 手套图案 ──
// 图案画在摊平的手上：x 从 -2.5（小指那边）到 3.9（大拇指那边），y 从 -4.8（袖口）到 6（指尖）。back 是手背，palm 是手心
const GLOVE_MAX = 240, GCOL = ['main', 'pattern', 'side', 'strip', 'inlay', 'trim', 'tip', 'palm', 'palm2'], GSIDE = ['same', 'speck', 'grain', 'mesh', 'foil'], GTYPE = ['poly', 'line', 'dot', 'pixels'];
function vetGlove(raw) {
  const bad = [], note = [], o = readJson(raw, bad), num = v => Number.isFinite(v), fail = t => ({ glove: null, bad: t ? [t] : bad, note }); if (bad.length) return fail(); if (!o || typeof o !== 'object' || Array.isArray(o)) return fail($t('最外面要是一个对象，用大括号包起来')); if (o.format !== 'aimpex-glove-1') note.push($t('format 要写成 "aimpex-glove-1"'));
  const colors = {}, D = GID.tac.c; for (const [k, v] of Object.entries(o.colors || {})) if (HEX6.test(v)) colors[k] = v.toLowerCase(); else bad.push($t`颜色 ${k} 要写成 #rrggbb，现在是 ${JSON.stringify(v)}`); GCOL.forEach((k, i) => { if (!colors[k]) { colors[k] = D[i]; note.push($t`colors 里没有 ${k}，先用默认的颜色`); } });
  const pat = CLOTHS.some(c => c[0] === o.cloth?.pattern) ? o.cloth.pattern : 'knit', on = GSIDE.includes(o.cloth?.side) ? o.cloth.side : 'same'; if (o.cloth?.pattern && pat !== o.cloth.pattern) note.push($t`cloth.pattern 只能是 ${CLOTHS.map(c => c[0]).join(', ')}`); let left = GLOVE_MAX;
  const side = (L, w) => (Array.isArray(L) ? L : []).slice(0, Math.max(0, left)).flatMap((p, i) => {
    left--; const say = t => { bad.push($t`${w} 的第 ${i + 1} 个图形：${t}`); return []; }; if (!p || typeof p !== 'object' || !GTYPE.includes(p.type)) return say($t`type 只能是 ${GTYPE.join(', ')}`); if (!colors[p.color] && !HEX6.test(p.color || '')) return say($t`colors 里没有 ${JSON.stringify(p.color) ?? '?'} 这个颜色`); const q = { type: p.type, color: p.color, alpha: num(p.alpha) ? clamp(p.alpha, 0, 1) : 1, raise: num(p.raise) ? clamp(p.raise, -1, 1) : 0, shine: num(p.shine) ? clamp(p.shine, 0, 1) : null }, in2 = c => Array.isArray(c) && c.length === 2 && c.every(num) && c[0] >= -3 && c[0] <= 4.4 && c[1] >= -5.2 && c[1] <= 6.4;
    if (p.type === 'poly' || p.type === 'line') { const P = Array.isArray(p.points) ? pairs(p.points).slice(0, 80) : []; if (P.length < (p.type === 'poly' ? 3 : 2) || !P.every(in2)) return say($t('points 里的点要写成 [x, y]，x 在 -2.5 ~ 3.9，y 在 -4.8 ~ 6')); q.points = P; q.curve = !!p.curve; if (p.type === 'line') q.width = num(p.width) ? clamp(p.width, .01, 1) : .06; q.closed = p.type === 'poly' || !!p.closed; }
    else if (p.type === 'dot') { if (!in2(p.at) || !num(p.r)) return say($t('at 要写成 [x, y]，r 是半径')); q.at = p.at; q.r = clamp(p.r, .01, 3); } else { if (!in2(p.at) || !Array.isArray(p.rows) || !p.rows.every(r => typeof r === 'string')) return say($t('pixels 要有 at 和 rows，rows 是一行一行的字符串')); q.at = p.at; q.rows = p.rows.slice(0, 40).map(r => r.slice(0, 60)); q.size = num(p.size) ? clamp(p.size, .02, .4) : .08; } return [q];
  }), back = side(o.back, 'back'), palm = side(o.palm, 'palm'); if ((o.back?.length || 0) + (o.palm?.length || 0) > GLOVE_MAX) bad.push($t`图形太多，最多 ${GLOVE_MAX} 个`);
  return { glove: { format: 'aimpex-glove-1', name: sayName(o.name) || $t('没起名'), author: sayName(o.author), about: sayName(o.about, 80), pat, on, colors, c: GCOL.map(k => colors[k]), ...(HEX6.test(o.colors?.thumb || '') ? { tip: o.colors.thumb } : {}), back, palm }, bad, note };
}
// 把图形画到手套的两张画布上：a 是颜色，b 是高低（红）和光泽（绿）
function drawMarks(a, b, G, L) {
  for (const p of L) {
    const c = G.colors[p.color] || p.color, S = [a, b], path = x => { x.beginPath(); if (p.type === 'dot') return x.arc(p.at[0], p.at[1], p.r, 0, TAU); const P = p.points; if (!p.curve || P.length < 3) P.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); else { const n = P.length, at = i => (p.closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]); x.moveTo(...P[0]); for (let i = 0; i < (p.closed ? n : n - 1); i++) { const [A, B, C, D] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; x.bezierCurveTo(B[0] + (C[0] - A[0]) / 6, B[1] + (C[1] - A[1]) / 6, C[0] - (D[0] - B[0]) / 6, C[1] - (D[1] - B[1]) / 6, C[0], C[1]); } } if (p.closed) x.closePath(); };
    const put = (x, style) => { if (p.type === 'pixels') { x.fillStyle = style; p.rows.forEach((r, j) => { for (const m of r.matchAll(/#+/g)) x.fillRect(p.at[0] + m.index * p.size, p.at[1] - (j + 1) * p.size, m[0].length * p.size, p.size); }); } else { path(x); if (p.type === 'line') { x.lineWidth = p.width; x.strokeStyle = style; x.stroke(); } else { x.fillStyle = style; x.fill(); } } };
    a.globalAlpha = p.alpha; put(a, c); a.globalAlpha = 1; if (p.shine != null || p.raise) { b.globalAlpha = p.alpha; put(b, `rgb(${Math.round(116 + p.raise * 90)},${Math.round(p.shine != null ? 30 + p.shine * 200 : 70)},0)`); b.globalAlpha = 1; } void S;
  }
}
// 存在浏览器里的：最多各存 24 款，读出来再检查一遍
const cleanOwn9 = (raw, vet, k) => { const L = []; for (const x of Array.isArray(raw) ? raw.slice(0, OWNMAX) : []) { if (!x || typeof x !== 'object' || !/^my[\w-]{1,20}$/.test(x.id) || L.some(q => q.id === x.id)) continue; const v = vet(k === 'glove' ? { ...x, cloth: { pattern: x.pat, side: x.on } } : x)[k]; if (v) L.push({ id: x.id, ...v }); } return L; };
// 自带的几款，在仓库的 heirs、gloves 文件夹里，一个文件一款，也是制作包里的例子
const HEIR0 = (/*HEIRS*/[]).map(([id, raw]) => ({ id, ...vetHeir(raw).heir })), GLOVE0 = (/*GLOVES*/[]).map(([id, raw]) => ({ id: 'g-' + id, ...vetGlove(raw).glove }));
