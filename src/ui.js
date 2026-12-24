// ───────────────────────── 界面公共部分：建节点、控件、焦点导航、对话框 ─────────────────────────
// 所有文字都走文本节点，玩家写的名字和说明永远不会被当成网页代码
const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.flat(9).filter(x => x != null && x !== false && x !== '')); return n; };
const svg = (tag, at = {}, ...kids) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) n.setAttribute(k, at[k]); n.append(...kids.filter(x => x != null)); return n; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const nap = ms => new Promise(r => setTimeout(r, ms));
const fmtN = v => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

const UI = {
  stack: [], syncs: new Set(),
  // ── 焦点 ──
  get top() { return this.stack.at(-1); },
  items() { return this.top ? [...this.top.querySelectorAll('.f')].filter(e => !e.disabled && e.getClientRects().length) : []; },
  // 当前这一项。点了行里的小按钮或数字框，也算在这一行上
  cur() { const a = document.activeElement?.closest?.('.f'); return a && this.top?.contains(a) ? a : null; },
  // 对话框底部那排按钮固定在底边，一直看得见，选中它时不用滚动
  focus(e) { if (!e) return; e.focus({ preventScroll: true }); if (!e.closest('.box > .acts:last-child')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); },
  first() { const L = this.items(); this.focus(L.find(e => e.dataset.first != null) || L.find(e => e.id !== 'home') || L[0]); },
  // 按屏幕上的位置找最近的下一个：正对着的优先，斜着的要罚分。上下键先在同一栏里找，再找顶栏，最后按顺序接到下一栏
  move(d) {
    const c = this.cur(); if (!c) { this.first(); return true; } const r = c.getBoundingClientRect(), v = d === 'up' || d === 'down', s = d === 'up' || d === 'left' ? -1 : 1, L = this.items(), col = e => e.closest('.page > *, .pp > *'), cc = v && col(c), foot = e => !!e.closest('.go'); let best = null, bs = 1e9;
    // 吸在底部的按钮（.go）会盖住列表，所以总是排在所有行的后面
    const past = e => { const o = col(e); if (!o || o === cc) return false; const a = o.getBoundingClientRect(), b = cc.getBoundingClientRect(); return s > 0 ? a.top >= b.bottom - 6 : a.bottom <= b.top + 6; };
    // 顶栏上的“主页”排在最后：上面真的没有别的了，才走到它
    for (const ok of cc ? [e => col(e) === cc && !foot(e) && !(foot(c) && s > 0), e => col(e) === cc && foot(e), past, e => !col(e)] : [() => true]) if (!best) for (const e of L) {
      if (e === c || c.contains(e) || e.id === 'home' || !ok(e)) continue; const q = e.getBoundingClientRect(), main = v ? (s > 0 ? q.top - r.bottom : r.top - q.bottom) : (s > 0 ? q.left - r.right : r.left - q.right); if (main < -6) continue;
      const lo = v ? Math.max(q.left, r.left) : Math.max(q.top, r.top), hi = v ? Math.min(q.right, r.right) : Math.min(q.bottom, r.bottom), gap = Math.max(0, lo - hi), off = v ? Math.abs(q.left + q.right - r.left - r.right) / 2 : Math.abs(q.top + q.bottom - r.top - r.bottom) / 2, sc = Math.max(0, main) + gap * 3 + off * .1; if (sc < bs) { bs = sc; best = e; }
    }
    if (!best && v) best = L[L.indexOf(c) + s];
    if (best) this.focus(best); return !!best;
  },
  // 在左右两栏之间跳，回来时停在上次的位置
  cols() { return this.top ? [...this.top.querySelectorAll('.page > *, .pp > *')].filter(c => c.getClientRects().length && c.querySelector('.f:not([disabled])')) : []; },
  jump() { const L = this.cols(), c = this.cur(), i = L.findIndex(x => x.contains(c)); if (L.length < 2) return false; if (i >= 0) L[i]._last = c; const n = L[(i + 1) % L.length], l = n._last; this.focus(l && n.contains(l) && l.getClientRects().length ? l : n.querySelector('[data-first]') || [...n.querySelectorAll('.f')].find(e => !e.disabled && e.getClientRects().length)); return true; },
  dir(d, n) {
    const c = this.cur(); if (c?._adj && (d === 'left' || d === 'right')) { if (c._adj(d === 'right' ? 1 : -1, n)) App.sfx.fx('move'); return; } if (n > 0 && c?._once) return;
    // 停在对话框底部的按钮上时，上下键先翻内容，翻到头了再移动
    const s = d === 'up' ? -1 : d === 'down' ? 1 : 0, b = s && c?.closest('.box > .acts:last-child') && c.closest('.box'); if (b && (s < 0 ? b.scrollTop > 1 : b.scrollTop + b.clientHeight < b.scrollHeight - 1)) { b.scrollTop += s * 110; return; }
    if (this.move(d)) App.sfx.fx('move');
  },
  // 当前位置能上下滚动的容器，给右摇杆用
  scroller() { let e = this.cur() || this.top?.querySelector('.box'); for (; e && this.top?.contains(e); e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.tagName !== 'TEXTAREA') return e; return null; },
  act() { const c = this.cur(); if (!c) return this.first(); if (c._act) c._act(); else if (c.tagName === 'INPUT' || c.tagName === 'TEXTAREA') this.toast($t('用键盘输入，按 B 返回')); else c.click(); },
  // ── 图层 ──
  open(node, back) { node._from = document.activeElement; node._back = back; this.stack.push(node); node.hidden = false; this.first(); },
  // 关掉一层，叠在它上面的也一起关，不然对话框会留在屏幕上关不掉
  close(node) { const i = this.stack.indexOf(node); if (i < 0) return; for (const n of this.stack.splice(i)) if (n.classList.contains('dlg')) n.remove(); else n.hidden = true; const f = node._from; if (f && f.isConnected && this.top?.contains(f)) this.focus(f); else if (this.top) this.first(); },
  dialog(title, body, acts, o = {}) {
    const box = el('div', 'box' + (o.wide ? ' wide' : ''), title && el('h2', '', title), body), dlg = el('div', 'dlg', box), shut = () => this.close(dlg); dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-label', title || '');
    if (acts?.length) box.append(el('div', 'acts', acts.map((a, i) => { const b = this.btn(a.n, () => { if (a.keep) return a.f?.(shut); shut(); a.f?.(); }, a.k || ''); if (a.first || (i === 0 && !acts.some(x => x.first))) b.dataset.first = ''; return b; })));
    $('app').append(dlg); this.open(dlg, () => { if (o.stay) return; shut(); o.back?.(); }); dlg.addEventListener('pointerdown', e => { if (e.target === dlg) dlg._back(); }); return { shut, dlg, box };
  },
  // 复制一段文字。浏览器不让自动复制时，帮忙选中 node 里的，请玩家自己按
  async copy(text, node, done = $t('已复制'), ms = 2200) { try { await navigator.clipboard.writeText(text); this.toast(done, ms); } catch { node.focus(); node.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 不支持就走手动 */ } this.toast(ok ? done : $t('浏览器不让自动复制，已经帮你选中，按 Ctrl+C'), ok ? ms : 5000); } },
  toast(t, ms = 2200) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => n.classList.remove('on'), ms); },
  // 值变了以后，让屏幕上所有控件重新取值
  sync() { for (const f of this.syncs) { if (f._n && !f._n.isConnected) this.syncs.delete(f); else f(); } },
  bind(node, f) { f._n = node; this.syncs.add(f); f(); return node; },
  // ── 控件 ──
  btn(label, fn, cls = '', o = {}) { const b = el('button', 'f btn ' + cls, label); b.type = 'button'; if (o.id) b.id = o.id; if (o.k) b.dataset.k = o.k; if (o.off) b.disabled = true; b.addEventListener('click', e => { App.sfx.wake(); App.sfx.fx('ok'); fn(e); }); return b; },
  row(label, o, role) { const n = el('div', 'row f ' + (o.cls || ''), el('span', 'lb', label)); n.tabIndex = 0; n.dataset.k = o.k || label; n.setAttribute('role', role); n.setAttribute('aria-label', label); n._d = o.d; n._t = label; return n; },
  // 数值滑块：左右键每次走一步，按住会加速；也能拖、能点加减号。o.type 是数字可以直接输入，o.log 是按倍数分布
  range(label, o) {
    const n = this.row(label, o, 'slider'), fill = el('i'), tr = el('span', 'tr', fill), mi = el('button', 'pm', '−'), pl = el('button', 'pm', '+'), vl = el(o.type ? 'input' : 'b', 'vl'), nt = el('span', 'nt'); n.classList.add('rg'); for (const b of [mi, pl]) { b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
    n.append(el('span', 'ct', mi, tr, pl), vl); if (o.note) n.append(nt); n.setAttribute('aria-valuemin', o.min); n.setAttribute('aria-valuemax', o.max); const dec = (String(o.step).split('.')[1] || '').length, rd = v => +clamp(Math.round(v / o.step) * o.step, o.min, o.max).toFixed(dec);
    const put = (v, own) => { v = own ? r3(clamp(v, o.min, o.max)) : rd(v); if (v === o.get()) return false; o.set(v); this.sync(); o.done?.(); return true; }, go = (s, m = 1) => put(o.type && m === 1 ? nudge(o.get(), s, o.step, o.min, o.max) : o.get() + s * o.step * m); n._adj = (s, k) => go(s, o.fine ? 1 : k > 24 ? 10 : k > 9 ? 4 : 1); mi.onclick = () => { go(-1); }; pl.onclick = () => { go(1); };
    const lg = Math.log(o.max / o.min), to = v => (o.log ? Math.log(v / o.min) / lg : (v - o.min) / (o.max - o.min)), of = x => (o.log ? o.min * Math.exp(lg * x) : o.min + (o.max - o.min) * x), at = e => { const r = tr.getBoundingClientRect(); put(of(clamp((e.clientX - r.left) / r.width, 0, 1))); };
    if (o.type) {
      Object.assign(vl, { type: 'text', inputMode: 'decimal', maxLength: 7, tabIndex: -1, autocomplete: 'off' }); vl.setAttribute('aria-label', $t`${label}，输入数字`); n._act = () => { if (document.body.dataset.dev !== 'pad') vl.focus(); }; const show = () => { vl.value = o.fmt ? o.fmt(o.get()) : fmtN(o.get()); };
      vl.onfocus = () => vl.select(); vl.onchange = () => { const v = parseFloat(vl.value.replace(/[，。,]/g, '.')); if (Number.isFinite(v)) put(v, true); }; vl.onblur = show; vl.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); vl.blur(); n.focus({ preventScroll: true }); } };
    } tr.addEventListener('pointerdown', e => { try { tr.setPointerCapture(e.pointerId); } catch { /* 无妨 */ } at(e); tr.onpointermove = at; }); for (const k of ['pointerup', 'pointercancel']) tr.addEventListener(k, () => { tr.onpointermove = null; });
    return this.bind(n, () => { const v = o.get(), t = o.fmt ? o.fmt(v) : fmtN(v); fill.style.width = 100 * clamp(to(v), 0, 1) + '%'; if (!o.type) vl.textContent = t; else if (document.activeElement !== vl) vl.value = t; n.setAttribute('aria-valuenow', v); n.setAttribute('aria-valuetext', t); if (o.note) nt.textContent = o.note(v); });
  },
  // ── “高级控制”：收起来的细项 ──
  // 平时只露一个按钮，写着里面有什么、改过几项，点开才看得到。开没开着记在这台设备上。k 是哪一页的；keys 是里面那些设置的名字，或者一个返回改过几项的函数；more 是里面不是一行一行的东西叫什么，写成一句话就只显示这句
  shown(k) { const F = App.folds; return !!(F[k] ?? F.all); },
  fold(k, inner, keys = [], more = [], name = $t('高级控制')) {
    const num = el('span', 'nt'), say = el('small'), b = el('button', 'f adv', el('b', '', name), num, say), box = el('div', 'advb', inner), n = el('div', 'fold', b, box); b.type = 'button'; b.dataset.k = 'adv:' + k; b.addEventListener('click', () => { App.sfx.wake(); App.sfx.fx('ok'); App.folds[k] = !this.shown(k); disk.set('fold', App.folds); this.sync(); this.sync(); });
    return this.bind(n, () => { const on = this.shown(k), L = typeof more === 'string' ? [more] : [...[...box.querySelectorAll('.row')].filter(r => !r.hidden && r._t).map(r => r._t), ...more], c = typeof keys === 'function' ? keys() : keys.filter(q => JSON.stringify(App.S[q]) !== JSON.stringify(S_DEF[q])).length; n.hidden = !L.length; box.hidden = !on; b.setAttribute('aria-expanded', on); say.hidden = on; say.textContent = L.join($t('、')); num.textContent = c ? $t`改过 ${c} 项` : ''; });
  },
  // 只在“高级控制”开着（yes）或者收着的时候才露出来，旁边那一栏的图表用
  when(k, yes, ...kids) { const n = el('div', 'sbx', kids); return this.bind(n, () => { n.hidden = this.shown(k) !== yes; }); },
  // 选项：少的时候全部摊开，多的时候左右切换
  pick(label, o) {
    const n = this.row(label, o, 'radiogroup'), list = () => (typeof o.opts === 'function' ? o.opts() : o.opts); const go = i => { const L = list(), v = L[i].v; if (v === o.get()) return false; o.set(v); this.sync(); o.done?.(); return true; };
    const step = s => { const L = list(), i = L.findIndex(x => x.v === o.get()), j = o.wrap === false ? clamp(i + s, 0, L.length - 1) : (i + s + L.length) % L.length; return go(j); }; n._adj = step; n._act = () => { if (o.open) o.open(); else { step(1); App.sfx.fx('ok'); } };
    if (o.cycle) { const l = el('button', 'pm', '‹'), r = el('button', 'pm', '›'), b = el('button', 'cv'); for (const x of [l, r, b]) { x.type = 'button'; x.tabIndex = -1; } l.setAttribute('aria-label', $t('上一个')); r.setAttribute('aria-label', $t('下一个')); l.onclick = () => step(-1); r.onclick = () => step(1); b.onclick = () => n._act(); n.append(el('span', 'ct cy', l, b, r)); return this.bind(n, () => { const q = list().find(x => x.v === o.get()); b.textContent = q?.n ?? '—'; n.setAttribute('aria-valuetext', q?.n ?? ''); if (o.sub) { n._sub ||= n.appendChild(el('span', 'nt')); n._sub.textContent = o.sub(q) || ''; } }); }
    const sg = el('span', 'sg'); n.append(sg); let sig = ''; return this.bind(n, () => { const L = list(), s = L.map(x => x.n).join('|'); if (s !== sig) { sig = s; sg.replaceChildren(...L.map((x, i) => { const b = el('button', x.cls || '', x.c && Object.assign(el('i', 'sw'), { style: 'background:' + x.c }), x.n); b.type = 'button'; b.tabIndex = -1; if (x.tag) b.lang = x.tag; b.onclick = () => { go(i); App.sfx.fx('ok'); }; return b; })); } const v = o.get(); [...sg.children].forEach((b, i) => { const on = L[i].v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); n._d = (typeof o.d === 'string' ? o.d : '') || L.find(x => x.v === v)?.d || ''; if (n === this.cur()) this.soon(n); });
  },
  toggle(label, o) {
    const n = this.row(label, o, 'switch'), k = el('span', 'tg', el('i')); n.append(k); const flip = v => { if (v === o.get()) return false; o.set(v); this.sync(); o.done?.(); return true; }; n._adj = s => flip(s > 0); n._act = () => { flip(!o.get()); App.sfx.fx('ok'); }; n.addEventListener('click', () => n._act()); return this.bind(n, () => { const v = !!o.get(); n.classList.toggle('on', v); n.setAttribute('aria-checked', v); });
  },
  field(label, o) { const i = el(o.area ? 'textarea' : 'input', 'f'), id = 'fld-' + (o.k || label); i.id = id; if (!o.area) i.type = 'text'; i.maxLength = o.max || 24; i.value = o.get(); i.placeholder = o.ph || ''; i.autocomplete = 'off'; i.spellcheck = false; i.addEventListener('input', () => o.set(i.value)); const l = el('label', 'lb', label); l.htmlFor = id; const n = el('div', 'row fd', l, i); this.bind(n, () => { if (document.activeElement !== i) i.value = o.get(); }); return n; },
  // 说明栏：宽屏停在右侧，窄屏或没有右栏时跟在当前这一行下面
  held: false, hitAt: -1e9,
  get side() { const d = this.top?.querySelector('.help')?.dock; return !!d && innerWidth >= (d.classList.contains('both') ? 1240 : d.classList.contains('show') ? 1100 : 900); },
  // 换说明会挤动别的行，也会让滚到底的右栏跳一下。用鼠标或手指点的时候先不动，停手半秒再换，不然松手时就点到别处了
  soon(n) { clearTimeout(this.ht); if (!this.held && performance.now() - this.hitAt > 500) return this.help(n); this.ht = setTimeout(() => this.soon(document.activeElement), 250); },
  help(n, hover) {
    const h = this.top?.querySelector('.help'); if (!h) return; const side = this.side; if (hover && !side) return; const r = n?.closest?.('.row'), d = side && (r?.closest('.dock') || h.dock), pg = $('page'), low = side && h.parentNode === d && (d.scrollTop > 0 || pg.scrollTop > 0 && pg.contains(d)) && h.offsetHeight;
    h.style.minHeight = low ? low + 'px' : ''; if (!r?._d) { if (low) h.replaceChildren(); else h.hidden = true; return; }          // 右栏或者整页往下滚过以后，说明一变短就会弹回去，鼠标底下的那一行跟着挪走，所以先占住原来的高度
    if (side) { const a = h.parentNode; if (a !== d) { if (pg.scrollHeight > pg.clientHeight + 1 && pg.contains(a)) a.style.minHeight = a.offsetHeight + 'px'; d.append(h); } }          /* 说明搬到别的栏去，原来那一栏也先别变矮 */ else if (r.nextSibling !== h) r.after(h); h.hidden = false; h.replaceChildren(side ? el('b', '', r._t) : '', el('p', '', r._d));
  },
  glyph(i) { return el('kbd', 'g g' + i, App.input.glyph(i)); },
  // 身法里的一步按哪里：现在用的设备上的键帽、图标，摇杆和视角没有键，用字写
  acts(k) {
    const I = App.input, kb = App.kb, tp = App.tp, w = t => el('kbd', 'wd', t), hint = id => (tp ? el('kbd', '', tIcon(id)) : kb ? I.cap(id) : I.btnOf(id) === 10 ? w($t('按下左摇杆')) : I.btnOf(id) === 11 ? w($t('按下右摇杆')) : UI.glyph(I.btnOf(id)));
    if (k === 'free') return []; if (k === 'run') return [...this.acts('fwd'), ...(I.S[kb ? 'kSprint' : tp ? 'tSprint' : 'autoSprint'] || tp ? [] : [hint('sprint')])]; if (k === 'fwd') return [kb ? I.cap('fwd') : w(tp ? $t('摇杆 ↑') : $t('左摇杆 ↑'))]; if (k === 'side') return kb ? [I.cap('left'), I.cap('right')] : [w(tp ? $t('摇杆 ←→') : $t('左摇杆 ←→'))]; if (k === 'look') return [w(kb ? $t('鼠标') : tp ? $t('滑动视角') : $t('右摇杆 ←→'))];
    if (k === 'tap') { const c = I.S.keys.fwd.find(c => /^Wheel/.test(c)); return [c ? el('kbd', '', keyText(c)) : I.cap('fwd')]; } if (k === 'boost') { const m = I.S.mb; return [m === 'key' && kb ? I.cap('boost') : hint(m === 'crouch' ? 'crouch' : 'jump')]; } return [hint(k)];
  },
  hints(list) { const n = $('hints'); n.replaceChildren(...list.map(([k, t]) => el('span', '', [k].flat().map(x => (typeof x === 'number' ? this.glyph(x) : el('kbd', '', x))), t))); },
};

// ── 小图：转速曲线、趋势线。颜色已用色盲与对比度校验过 ──
const C_ADS = '#f0564a', C_HIP = '#3f97e8', wide = (s, px) => [...s].reduce((a, c) => a + px * (c > '\u2e80' ? 1 : .4), 0);          // 大概的字宽，各种语言的标签长短不一样
const Chart = {
  // 身法：一条时机条，每个点是一次。圆的是做成的，红的菱形是没做成的
  strip(J) {
    const { min, lo, hi, max } = J.bar, at = v => 100 * clamp((v - min) / (max - min), 0, 1) + '%', z = el('i', 'z'); z.style.left = at(lo); z.style.width = 100 * (Math.min(hi, max) - lo) / (max - min) + '%';
    return el('div', 'tbar', z, J.marks.slice(-80).map(([v, ok]) => { const m = el('i', ok ? 'm ok' : 'm'); m.style.left = at(v); return m; }));
  },
  // 横轴摇杆推动百分比，纵轴左右转速（度/秒）
  curve(node, get) {
    const s = svg('svg', { role: 'img', 'aria-label': $t('摇杆推动量与转速的关系') }), tip = el('div', 'tip'); tip.hidden = true; node.append(s, tip); let W = 0, H = 0, A = null, hover = -1; const L = 44, B = 26, Tp = 12, Rr = Math.max(46, 12 + Math.max(wide($t('腰射'), 15), wide($t('开镜'), 15)));
    const X = v => L + v * (W - L - Rr), Y = v => H - B - (v / A.max) * (H - B - Tp);
    const at = (m, q) => { const t = stickT(m, A.r.dz, A.r.outer); return t > 0 ? Math.pow(t, A.r.p) * q : 0; };
    const draw = () => {
      W = node.clientWidth; H = node.clientHeight; if (W < 60 || H < 60) return; A = get(); const r = A.r, h = r.hip[0], a = r.ads[0], hx = r.hip[2], ax = r.ads[2], raw = Math.max(h + hx, a + ax, 40), st = [20, 25, 50, 100, 200, 250].find(k => raw / k <= 5) || 250; A.max = Math.ceil(raw / st) * st; s.setAttribute('viewBox', `0 0 ${W} ${H}`); const g = [];
      for (let v = 0; v <= A.max; v += st) g.push(svg('line', { x1: L, x2: W - Rr, y1: Y(v), y2: Y(v), class: 'gr' }), svg('text', { x: L - 8, y: Y(v) + 4, class: 'tk', 'text-anchor': 'end' }, String(v)));
      for (const v of [0, .25, .5, .75, 1]) g.push(svg('text', { x: X(v), y: H - 7, class: 'tk', 'text-anchor': 'middle' }, v * 100 + '%'));
      if (r.dz > .01) g.push(svg('rect', { x: X(0), y: Tp, width: X(r.dz) - X(0), height: H - B - Tp, class: 'dz' }), X(r.dz) - X(0) > 34 && (wide($t('死角'), 14) < X(r.dz) - X(0) - 4 ? svg('text', { x: X(r.dz / 2), y: Tp + 16, class: 'tk', 'text-anchor': 'middle' }, $t('死角')) : svg('text', { x: X(0) + 6, y: Tp + 16, class: 'tk' }, $t('死角'))));
      const path = q => { let d = ''; for (let i = 0; i <= 60; i++) { const m = i / 60; d += (i ? 'L' : 'M') + X(m).toFixed(1) + ' ' + Y(at(m, q)).toFixed(1); } return d; };
      for (const [q, x, c, n] of [[h, hx, C_HIP, $t('腰射')], [a, ax, C_ADS, $t('开镜')]]) { g.push(svg('path', { d: path(q), stroke: c, class: 'ln' })); if (x > 0) g.push(svg('line', { x1: X(1), x2: X(1), y1: Y(q), y2: Y(q + x), stroke: c, class: 'ex' }), svg('circle', { cx: X(1), cy: Y(q + x), r: 4, fill: c, class: 'dt' })); }
      const yh = Y(h + hx), ya = Y(a + ax), sep = Math.abs(yh - ya) < 18 ? (yh <= ya ? -1 : 1) * (18 - Math.abs(yh - ya)) / 2 : 0; g.push(svg('text', { x: X(1) + 9, y: yh + 5 + sep, class: 'nm' }, $t('腰射')), svg('text', { x: X(1) + 9, y: ya + 5 - sep, class: 'nm' }, $t('开镜')));
      s.replaceChildren(...g.filter(Boolean)); s._live = svg('g'); s.append(s._live); if (hover >= 0) show(hover);
    };
    const show = m => { hover = m; if (!A) return; const h = at(m, A.r.hip[0]), a = at(m, A.r.ads[0]); s._live.replaceChildren(svg('line', { x1: X(m), x2: X(m), y1: Tp, y2: H - B, class: 'ch' }), svg('circle', { cx: X(m), cy: Y(h), r: 5, fill: C_HIP, class: 'dt' }), svg('circle', { cx: X(m), cy: Y(a), r: 5, fill: C_ADS, class: 'dt' })); tip.hidden = false; tip.replaceChildren(el('b', '', $t`推 ${Math.round(m * 100)}%`), el('span', '', $t`开镜 ${a.toFixed(0)}°/秒`), el('span', '', $t`腰射 ${h.toFixed(0)}°/秒`)); const x = clamp(X(m) + 12, 0, W - 130); tip.style.transform = `translate(${x > X(m) ? x : X(m) - 130}px, ${Tp + 6}px)`; };
    const hide = () => { hover = -1; tip.hidden = true; s._live?.replaceChildren(); }; node.addEventListener('pointermove', e => { const r = node.getBoundingClientRect(); show(clamp((e.clientX - r.left - L) / (W - L - Rr), 0, 1)); }); node.addEventListener('pointerleave', hide);
    const ro = new ResizeObserver(draw); ro.observe(node); UI.bind(node, draw); node._live = m => { if (m > .02) show(m); else if (hover >= 0 && !node.matches(':hover')) hide(); }; return node;
  },
  // 成绩走势：单条线，最后一次和最好一次标数字
  trend(node, rows, unit, low) {
    const s = svg('svg', { role: 'img', 'aria-label': $t('最近成绩走势') }), tip = el('div', 'tip'); tip.hidden = true; node.append(s, tip); const L = 10, Rr = 62, Tp = 20, B = 12;
    const draw = () => {
      const W = node.clientWidth, H = node.clientHeight, n = rows.length; if (W < 60 || !n) return; s.setAttribute('viewBox', `0 0 ${W} ${H}`); const v = rows.map(r => r.v), lo = Math.min(...v), hi = Math.max(...v), pad = (hi - lo) * .12 || Math.max(1, Math.abs(hi) * .1), a = lo - pad, b = hi + pad, X = i => (n === 1 ? (W - Rr + L) / 2 : L + i / (n - 1) * (W - L - Rr)), Y = q => H - B - (q - a) / (b - a) * (H - B - Tp), bi = v.lastIndexOf(low ? lo : hi), g = [];
      for (const q of [0, .5, 1]) g.push(svg('line', { x1: L, x2: W - Rr, y1: Y(lerp(a, b, q)), y2: Y(lerp(a, b, q)), class: 'gr' })); if (n > 1) g.push(svg('path', { d: v.map((q, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(q).toFixed(1)).join(''), stroke: C_ADS, class: 'ln' }));
      if (bi !== n - 1) g.push(svg('circle', { cx: X(bi), cy: Y(v[bi]), r: 4, fill: '#f3efe8', class: 'dt' }), svg('text', { x: clamp(X(bi), wide($t`最好 ${v[bi]}`, 15) / 2, W - Rr - 20), y: Y(v[bi]) - 9, class: 'nm', 'text-anchor': 'middle' }, $t`最好 ${v[bi]}`)); g.push(svg('circle', { cx: X(n - 1), cy: Y(v[n - 1]), r: 5, fill: C_ADS, class: 'dt' }), svg('text', { x: X(n - 1) + 11, y: Y(v[n - 1]) + 5, class: 'nm' }, String(v[n - 1]))); const live = svg('g'); s.replaceChildren(...g, live);
      node.onpointermove = e => { const r = node.getBoundingClientRect(), i = clamp(Math.round((e.clientX - r.left - L) / Math.max(1, W - L - Rr) * (n - 1)), 0, n - 1), q = rows[i]; live.replaceChildren(svg('line', { x1: X(i), x2: X(i), y1: Tp - 6, y2: H - B, class: 'ch' }), svg('circle', { cx: X(i), cy: Y(q.v), r: 5, fill: C_ADS, class: 'dt' })); tip.hidden = false; tip.replaceChildren(el('b', '', `${q.v}${unit}`), el('span', '', $r(q.s)), el('span', '', when(q.t))); tip.style.transform = `translate(${X(i) > W / 2 ? X(i) - 140 : X(i) + 12}px, 4px)`; }; node.onpointerleave = () => { tip.hidden = true; live.replaceChildren(); };
    };
    const ro = new ResizeObserver(draw); ro.observe(node); return node;
  },
  // 不同灵敏度的平均成绩：横条
  compare(rows, unit, low) {
    const m = {}; for (const r of rows) (m[r.s || '?'] ||= []).push(r.v); const L = Object.entries(m).map(([s, v]) => ({ s, n: v.length, a: v.reduce((x, y) => x + y, 0) / v.length })).sort((a, b) => (low ? a.a - b.a : b.a - a.a)).slice(0, 8), hi = Math.max(...L.map(x => x.a), 1e-9);
    return el('div', 'cmp', L.map(x => { const b = el('i'); b.style.width = Math.max(1, 100 * x.a / hi) + '%'; const v = Math.round(x.a * 10) / 10; return Object.assign(el('div', '', el('span', '', $r(x.s), el('small', '', $t`${x.n} 局`)), el('span', 'bar', b, el('b', '', `${v}${unit}`))), { title: $t`${$r(x.s)}：${x.n} 局，平均 ${v}${unit}` }); }));
  },
  // 弹着图：靶子 0 的轮廓 + 每发落点（米）
  marks(cv, r, h = 260, w = 200) {
    const k = devicePixelRatio || 1; cv.width = w * k; cv.height = h * k; cv.style.width = w + 'px'; cv.style.height = h + 'px'; const x = cv.getContext('2d'); x.scale(k, k); x.fillStyle = '#26292d'; x.fillRect(0, 0, w, h); const z = h / 2.6, X = v => w / 2 + v * z, Y = v => h - 18 - v * z;
    x.fillStyle = '#3d4248'; const cap = (ax, ay, bx, by, q) => { x.lineCap = 'round'; x.strokeStyle = '#3d4248'; x.lineWidth = q * 2 / M * z; x.beginPath(); x.moveTo(X(ax / M), Y(ay / M)); x.lineTo(X(bx / M), Y(by / M)); x.stroke(); }; cap(0, 63.5, 0, 65.5, 5.2); cap(0, 43, 0, 53, 8.4); cap(0, 35, 0, 41, 7.4); cap(-9.5, 53, -11.5, 43, 3.1); cap(9.5, 53, 11.5, 43, 3.1); cap(-4, 35, -4.8, 3, 3.6); cap(4, 35, 4.8, 3, 3.6);
    r.marks.forEach(([mx, my], i) => { const a = i / Math.max(1, r.marks.length - 1); x.fillStyle = '#1d1f22'; x.beginPath(); x.arc(clamp(X(mx), 4, w - 4), clamp(Y(my), 4, h - 4), 4.6, 0, TAU); x.fill(); x.fillStyle = `rgb(${Math.round(lerp(255, 240, a))},${Math.round(lerp(214, 86, a))},${Math.round(lerp(206, 74, a))})`; x.beginPath(); x.arc(clamp(X(mx), 4, w - 4), clamp(Y(my), 4, h - 4), 3, 0, TAU); x.fill(); }); return cv;
  },
};
