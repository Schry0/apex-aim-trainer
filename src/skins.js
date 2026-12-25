// ───────────────────────── 枪的皮肤：自带的、自己导入的、现在穿着哪个 ─────────────────────────
// 自带的皮肤在仓库的 skins 文件夹里，一个文件一款，拼网页的时候放进来
const MYTHIC = (/*SKINS*/[]).map(([id, raw]) => ({ id, ...vetSkin(raw).skin }));
// 设置里记的是 枪 → “皮肤:第几套配色”，0 是原来的颜色
const WORNRE = /^([\w-]{1,40}):([0-8])$/, wornOf = v => { const m = WORNRE.exec(typeof v === 'string' ? v : ''); return m ? [m[1], +m[2]] : null; };
// 这款皮肤的第几套配色，穿在枪上是什么样
const dressed = (s, i, key) => { const c = s.variants[i - 1]; return { ...s, colors: c ? { ...s.colors, ...c.colors } : s.colors, key }; };
function putOn(worn, all) {
  for (const k in WORN) delete WORN[k];
  for (const [g, v] of Object.entries(worn)) { const q = wornOf(v), s = q && all.find(x => x.id === q[0] && x.gun === g); if (s) WORN[g] = dressed(s, q[1], v); }
}
// 自己导入的，最多存多少款。编号由枪和名字算出来
const shortHash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
const OWNMAX = 24, cleanSkins = raw => { const L = []; for (const x of Array.isArray(raw) ? raw.slice(0, OWNMAX) : []) { if (!x || typeof x !== 'object' || !/^my[\w-]{1,20}$/.test(x.id) || L.some(q => q.id === x.id)) continue; const { skin } = vetSkin(x); if (skin) L.push({ id: x.id, ...skin }); } return L; };
// 按钮上的三个色块：挑用得最多的几种颜色
const skinChips = (s, v = 0) => { const n = {}, C = { ...s.colors, ...(s.variants[v - 1]?.colors || {}) }; for (const p of s.parts) if (C[p.color] && !['black', 'dark', 'grip'].includes(p.color)) n[p.color] = (n[p.color] || 0) + 1; const L = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k]) => C[k]); return [...new Set([...L, ...Object.values(C)])].slice(0, 3); };
