// ───────────────────────── 对战界面：左下角队友和自己，右下角两把枪，治疗、投掷物、轮盘、读条 ─────────────────────────
// 图标是自己画的，一条线一条线勾出来的
const GICON = {
  cell: 'M9.200 5.500h5.600L17 9v8.500L14.800 21H9.200L7 17.500V9zM10.500 5.500V3.200h3v2.300M10 17h4M10 13.700h4M10 10.400h4', batt: 'M5.500 7h13L20 8.800V19l-1.500 1.500h-13L4 19V8.800zM8.500 7V4h7v3M8.500 16.500v-5.500M12 16.500v-5.500M15.500 16.500v-5.500', syr: 'M8 3.500h8M12 3.500V7M8.800 7h6.400v9.500l-1.700 1.700h-3L8.800 16.500zM12 18.200V21.500M8.800 10h3M8.800 13h3',
  med: 'M5.500 8h13L20 9.500V19l-1.500 1.500h-13L4 19V9.500zM9 8V5h6v3M12 10.800v6.600M8.700 14.100h6.600', full: 'M8 4.500h8l4 7.500-4 7.500H8L4 12zM12 8.800l3.200 3.200-3.200 3.200L8.800 12z', frag: 'M8.500 9.500h7l2 2.800v5l-2.600 3.200H9.100l-2.600-3.200v-5zM10 9.500V6.300h4v3.200M14 7.300l3.800 1.300.7 4.200M6.500 14.800h11',
  fire: 'M9 6h6l1 1.500v12L15 21H9l-1-1.500v-12zM10.200 6V3.300h3.600V6M12 18c-1.500 0-2.400-1-2.400-2.200 0-1.800 1.900-2.400 1.700-4.600 1.900.9 3.100 2.700 3.100 4.500C14.400 17 13.500 18 12 18z', arc: 'M12 9.700 10.300 3.600 12 1.800l1.700 1.800zM14 13.200l6.100 1.600.7 2.400-2.400.6-5.300-3.400zM10 13.200l-6.100 1.600-.7 2.400 2.400.6 5.300-3.400zM12 9.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600z',
};
const gearIcon = id => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ti'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', GICON[id]); s.append(p); return s; };

// 一把枪的侧面图：拿游戏里的模型从左边看过去，远的先画，近的后画。枪口朝左、靠右放（pad 是左边空出来多少），皮肤、瞄具都是现在装着的；own 是别人的那一把。一把画一次，记着
const gunPic = (() => {
  const L = new Map(), W = 360, H = 120; return (w, optic, own) => {
    const k = own?.k || w.id + optic.id + (WORN[w.id]?.key || ''); let c = L.get(k); if (c) return c; const G = own?.g || App.R.gunOf(w, optic).g, v = G.v, skip = Object.entries(G.part || {}).filter(([n]) => n === 'prop' || n === 'brass').map(([, [s, n]]) => [s, s + n]), T = []; let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < v.length / 14; i += 3) { if (skip.some(([a, b]) => i >= a && i < b)) continue; const o = [0, 14, 28].map(d => i * 14 + d); if (o.reduce((s, q) => s + v[q + 3], 0) > .3) continue; for (const q of o) { z0 = Math.min(z0, v[q + 2]); z1 = Math.max(z1, v[q + 2]); y0 = Math.min(y0, v[q + 1]); y1 = Math.max(y1, v[q + 1]); } T.push(o); }
    c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), s = Math.min((W - 8) / (z1 - z0), (H - 8) / (y1 - y0)), X = z => W - 4 - (z1 - z) * s, Y = y => H / 2 + ((y0 + y1) / 2 - y) * s; T.sort((a, b) => v[b[0]] + v[b[1]] + v[b[2]] - v[a[0]] - v[a[1]] - v[a[2]]); c.pad = W - 8 - (z1 - z0) * s; x.lineWidth = .7; x.lineJoin = 'round';
    for (const [a, b, d] of T) { const lit = v[a + 9] < 0 ? 1.25 : .72 + .5 * Math.max(0, v[a + 4]) + .3 * Math.max(0, -v[a + 3]), q = [6, 7, 8].map(i => Math.round(255 * Math.min(1, (v[a + i] * .86 + .13) * lit))); x.fillStyle = x.strokeStyle = `rgb(${q})`; x.beginPath(); x.moveTo(X(v[a + 2]), Y(v[a + 1])); x.lineTo(X(v[b + 2]), Y(v[b + 1])); x.lineTo(X(v[d + 2]), Y(v[d + 1])); x.closePath(); x.fill(); x.stroke(); }
    if (L.size > 40) L.delete(L.keys().next().value); L.set(k, c); return c;
  };
})();

class Squad {
  constructor(hud) {
    this.hud = hud; this.last = {}; this.rows = new Map(); this.mates = el('div', 'q-mates'); this.own = el('div', 'q-own', this.nm = el('b'), this.hn = el('span')); this.arms = el('div', 'q-arms', ...[0, 1].map(() => el('div', 'q-gun', el('i'), el('b'), el('span')))); this.items = el('div', 'q-items', ...['heal', 'nade'].map(k => el('div', 'q-it', el('i'), el('b'), el('span', '')))); this.items.children[0].dataset.k = 'heal'; this.items.children[1].dataset.k = 'nade';
    this.use = el('div', 'q-use', el('i'), el('div', '', el('p', '', el('b'), el('span')), el('div', 'q-bar', el('i')), el('small'))); this.wheel = el('div', 'q-wheel', this.wm = el('div', 'q-mid', el('b'), el('span'), el('small')), this.ws = el('div', 'q-ring')); this.zap = el('div', 'q-zap');
  }
  put(k, v, f) { if (this.last[k] !== v) { this.last[k] = v; f(v); } }
  start(on) { this.last = {}; this.rows.clear(); this.mates.replaceChildren(); for (const n of [this.mates, this.own, this.arms, this.items]) n.hidden = !on; this.use.hidden = this.wheel.hidden = this.zap.hidden = true; }
  // 队友一人一行：名字、护盾、血。倒下变灰，写还有几秒回来；在打药就亮出用的是哪种
  mate(t, R, g) {
    let n = this.rows.get(t.pid); if (!n) { const s = el('div', 'q-sh', ...Array.from({ length: Math.round(t.shMax / 25) }, () => el('i'))); s.style.setProperty('--c', SHIELDS[t.shIdx].c); n = el('div', 'q-row', el('i', 'q-ic'), el('div', '', el('p', '', el('b'), el('span')), s, el('div', 'q-hp', el('i')))); n.L = {}; n.style.setProperty('--w', crewOf(R.P, t.pid)); this.rows.set(t.pid, n); this.mates.append(n); }
    const L = n.L, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } }, [ic, box] = n.children, [p, sh, hp] = box.children, up = t.on, wait = !up && R.set.rule === 'tdm' && t.fellAt ? Math.max(0, Math.ceil(VS.again - (g.now - t.fellAt))) : 0, use = up && t.using >= 0 ? t.using : -1;
    set('n', t.name, v => { p.firstChild.textContent = v; }); set('st', !up ? (wait ? $t`${wait} 秒后回来` : $t('倒下了')) : t.stuck ? $t('网络卡住了') : use >= 0 ? $t(HEALS[use].n) : '', v => { p.lastChild.textContent = v; }); set('up', up, v => n.classList.toggle('out', !v)); set('ic', use, v => { ic.replaceChildren(...(v >= 0 ? [gearIcon(HEALS[v].id)] : [])); n.classList.toggle('use', v >= 0); });
    set('hp', Math.round(clamp(t.hp, 0, 100)), v => { hp.firstChild.style.width = (up ? v : 0) + '%'; n.classList.toggle('low', up && v <= 45); }); set('sh', Math.round(up ? t.sh : 0), v => [...sh.children].forEach((q, i) => q.style.setProperty('--f', clamp((v - i * 25) / 25, 0, 1) * 100 + '%')));
  }
  update(dt, g) {
    const R = App.room, K = g.sack, S = App.S, I = App.input, tp = App.tp, p = g.pl; if (!R?.mine) return;
    // 左下角
    const ids = g.mates.map(t => t.pid).join(); this.put('ids', ids, () => { for (const [id, n] of this.rows) if (!g.mates.some(t => t.pid === id)) { n.remove(); this.rows.delete(id); } }); for (const t of g.mates) this.mate(t, R, g); this.put('nm', R.mine.name, v => { this.nm.textContent = v; }); this.put('hn', `${Math.round(p.hp)}${p.sh > 0 ? ' + ' + Math.round(p.sh) : ''}`, v => { this.hn.textContent = v; });
    // 右下角的两把枪：手上这把大一点、亮一点。图要画几十毫秒，等空下来再画
    g.slots.forEach((q, i) => { const n = this.arms.children[i], on = g.cur === i && !g.away; n.hidden = false; const k = q.w.id + q.optic.id + (WORN[q.w.id]?.key || '') + (tp ? '|t' : ''); this.put('gp' + i, k, v => { const f = () => { if (this.last['gp' + i] !== v || App.game !== g) return; const c = gunPic(q.w, q.optic), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); n.firstChild.replaceChildren(o); const b = App.touch.n?.[i ? 'w2' : 'w1']; if (b) { b.style.backgroundImage = tp ? `url(${c.toDataURL()})` : ''; b.classList.toggle('pic', tp); } }; clearTimeout(this['gt' + i]); this['gt' + i] = setTimeout(f, 120 + i * 160); n.children[1].textContent = $t(q.w.s); }); this.put('ga' + i, String(q.ammo), v => { n.children[2].textContent = v; }); this.put('go' + i, on, v => n.classList.toggle('on', v)); }); if (!g.slots[1]) this.arms.children[1].hidden = true;
    // 治疗和投掷物：现在选着哪种、还剩几个、按哪个键
    const gear = K.gear > 0; this.put('gear', gear, v => { this.items.hidden = !v; }); if (gear) [[HEALS, K.sel, K.bag, 'heal'], [NADES, K.pick, K.nade, 'nade']].forEach(([L, i, c, act], j) => { const n = this.items.children[j]; this.put('ii' + j, i, () => { n.firstChild.replaceChildren(gearIcon(L[i].id)); n.style.setProperty('--c', L[i].c); }); this.put('in' + j, K.gear > 1 && act === 'heal' ? '∞' : String(c[i]), v => { n.children[1].textContent = v; }); this.put('iz' + j, c[i] > 0, v => n.classList.toggle('none', !v)); this.put('ik' + j, [App.kb, I.face, String(S.keys[act]), I.btnOf(act)].join(), () => { n.lastChild.replaceChildren(I.hintOf(act)); }); });
    // 读条
    const u = K.use, h = K.th, bar = u ? 'u' + u.i : h && h.st !== 'toss' ? 'h' + h.i : ''; this.put('bar', bar, v => { this.use.hidden = !v; if (!v) return; const q = u ? HEALS[u.i] : NADES[h.i], [ic, box] = this.use.children; ic.replaceChildren(gearIcon(q.id)); this.use.style.setProperty('--c', q.c); this.use.classList.toggle('nade', !u); box.children[0].firstChild.textContent = $t(q.n); });
    if (bar) { const [t, b, s] = this.use.children[1].children; if (u) { this.put('uw', Math.round(u.t / u.T * 200) / 2, v => { b.firstChild.style.width = v + '%'; }); this.put('us', Math.max(0, u.T - u.t).toFixed(1), v => { t.lastChild.textContent = $t`${v} 秒`; }); } else this.put('us', h.st, () => { t.lastChild.textContent = ''; }); this.put('uh', [bar, u?.next ?? h?.st, App.kb, tp, I.face].join(), () => { s.replaceChildren(...(u ? [u.next >= 0 ? $t`接着用：${$t(HEALS[u.next].n)}` : '', tp ? $t('点武器卡取消') : [I.hintOf('swap'), $t('取消')]] : [h.st === 'aim' ? $t('松开扔出去') : tp ? $t('按住开火瞄准，松开扔出去') : [I.hintOf('fire'), $t('按住瞄准，松开扔出去')]]).flat().filter(Boolean)); }); }
    // 轮盘
    const w = K.w?.open ? K.w : g.pins.w?.open ? g.pins.w : null; this.put('wo', w ? w.k : '', v => { this.wheel.hidden = !v; if (!v) return; const L = { heal: HEALS, nade: NADES, ping: PINGS }[v], c = v === 'heal' ? K.bag : v === 'nade' ? K.nade : null; this.ws.replaceChildren(...L.map((q, i) => { const a = i / L.length * TAU, n = el('div', 'q-w', gearIcon(q.id), c && el('b', '', v === 'heal' && K.gear > 1 ? '∞' : String(c[i]))); n.style.setProperty('--x', Math.sin(a).toFixed(3)); n.style.setProperty('--y', (-Math.cos(a)).toFixed(3)); n.style.setProperty('--c', q.c); if (c && !(c[i] > 0)) n.classList.add('none'); return n; })); this.last.wi = null; });
    if (w) this.put('wi', w.i, i => { const q = { heal: HEALS, nade: NADES, ping: PINGS }[w.k][i]; [...this.ws.children].forEach((n, j) => n.classList.toggle('on', j === i)); const [b, d, t] = this.wm.children; b.textContent = $t(q.n); d.textContent = $t(q.d); t.textContent = w.k === 'heal' ? $t`${q.t} 秒` : ''; });
    // 被电到：四周发蓝、画面糊一点，慢慢退掉
    const z = K.shock > 0 ? clamp(K.shock / 1.6, 0, 1) : 0; this.put('zap', Math.round(z * 20), v => { this.zap.hidden = !v; this.zap.style.setProperty('--k', v / 20); });
  }
}
