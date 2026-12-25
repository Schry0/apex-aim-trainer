// ───────────────────────── 背包：换枪、换倍镜 ─────────────────────────
// 对局里按一下手柄左边的菜单键（Switch 上是“−”）、键盘的 B、触屏的背包按钮就打开，再按一下关上接着打。单机的时候会停下来等你，对战的时候对局不会停。
// 上面两张卡是手上的两把枪，倍镜直接在卡上换，亮着的那张就是要换的；下面按种类列出所有的枪，点一下就换上。菜单和暂停页里也能打开
// 从哪打开的记在 bagAt 里：play 是正打着，关上就接着打；别的就是盖在原来那一页上面，关上回到那里
const Bag = {
  openBag() {
    const from = this.mode, top = UI.top; if (this.bagAt || this.bench || (from === 'play' ? this.actor : from === 'menu' ? top !== $('menu') || this.ed || this.over : !['pause', 'result'].includes(from) || top !== $('panel') || this.run?.watch)) return false;
    if (from === 'play') this.halt(); this.sfx.wake(); this.sfx.fx('ok'); this.bagAt = from; document.body.classList.add('bagged'); const n = $('bag'); Pages.bag(n); UI.open(n, () => this.closeBag()); const l = n.querySelector('.bg-l'), on = l?.querySelector('.on'); if (on && l.scrollHeight > l.clientHeight + 1) l.scrollTop += Math.max(0, on.getBoundingClientRect().bottom + 8 - l.getBoundingClientRect().bottom); disk.set('bag', 1); this.hint(); return true;
  },
  closeBag() { const from = this.bagAt; if (!from) return; this.sfx.fx('back'); this.shutBag(); if (from === 'play') return this.resume(); if (from === 'menu') this.preview(); UI.sync(); this.hint(); },
  // 只收起来，不管接下来去哪：接着打、退出、一局正好结束的时候都会用到
  shutBag() { if (!this.bagAt) return; this.bagAt = ''; this.bagTick = null; document.body.classList.remove('bagged'); UI.close($('bag')); $('bag').replaceChildren(); },
  // 现在换枪是不是马上到手上。单机的都是；对战里倒数的时候、刚重生还没开过枪的时候也是，打起来以后要等下次重生，和 Apex 的死斗一样
  handy() { const g = this.game; return !g?.net || this.room.solo || !g.dead && this.room.st === 'play' && (g.count > 0 || g.now - (g.upAt ?? -99) < BAG.fresh && g.st.shots === g.upN); },
  // 换了第几把枪或者它的倍镜，返回一句话说什么时候到手上
  rearm(s) {
    const g = this.game, T = this.T, r = this.run; this.changed(); if (!g || this.mode === 'menu' || this.mode === 'result') { if (this.mode === 'menu') this.preview(); return ''; } if (!this.handy()) return $t('下次重生换上');
    const id = this.room?.set.gun || r.spec.weapon || (s ? T.weapon2 : this.fitGun(r.b, T.weapon)), w = WBYID[id], opt = r.spec.optic >= 0 ? r.spec.optic : s ? T.optic2 : T.optic; if (!g.slots[s]) return ''; if (s === g.cur) { g.setWeapon(id, opt); this.gunChanged(); } else g.slots[s] = g.arm(w, g.slots[s].lvl, g.opticFor(w, opt));
    if (g.net) g.arms9(this.room.load()); else if (g.st.shots) r.swapped = true; else { const q = this.selected(); if (q.id === r.id) { r.key = q.key; r.cfg = q.cfg; } } this.sfx.prepare([id]); return $t('换上了');
  },
};
// fresh 是对战里重生以后几秒内、没开过枪，换枪还算马上换；cols 是大屏幕上一列放哪几种枪
const BAG = { fresh: 6, cols: [['ar'], ['smg'], ['lmg', 'mm'], ['sn'], ['sg'], ['pi']] };
Object.assign(Pages, {
  bag(n) {
    const T = App.T, at = App.bagAt, g = at === 'play' || at === 'pause' ? App.game : null, r = App.run, R = g?.net ? App.room : null, sp = g && !R ? r.spec : null, fix = R?.set.gun || sp?.weapon || '', ok = g && !R && r.b?.guns, K = ['weapon', 'weapon2'], O = ['optic', 'optic2'];
    App.slot9 = fix ? 0 : g ? g.cur : App.slot9 || 0; const gun = s => WBYID[s ? T.weapon2 : fix || (ok ? App.fitGun(r.b, T.weapon) : T.weapon)], sight = s => (sp?.optic >= 0 ? OPTICS[sp.optic] : App.fitOptic(gun(s), T[O[s]])), put = (s, k, v) => { App.slot9 = s; T[k] = v; const t = App.rearm(s); if (t) UI.toast(t); UI.sync(); };
    // 什么时候到手上：对战里会变，开着背包的时候倒下了、重生了，这句话跟着换
    const when = el('p'), say = () => { const t = !g ? $t('训练和对战都用这两把。') : R ? (App.handy() ? $t('现在换，马上到手上。') : $t('换好以后，下次重生到手上。')) : (sp.time || sp.goal) && (g.st.shots || r.swapped) ? $t('换了马上到手上。中途换过枪的这一局不记成绩。') : $t('换了马上到手上。'); if (when.t !== t) when.textContent = when.t = t; }; UI.bind(when, say); App.bagTick = R ? say : null;
    const card = s => {
      const pic = el('i'), nm = el('b'), sub = el('small'), b = UI.btn('', () => { App.slot9 = s; UI.sync(); }, 'bg-g', { k: 'slot:' + s }), ops = el('div', 'bg-op'), c = el('section', 'bg-c', b, ops); b.append(el('span', '', el('kbd', '', String(s + 1)), nm, sub), pic);
      return UI.bind(c, () => {
        const w = gun(s), o = sight(s), on = App.slot9 === s; c.classList.toggle('on', on); b.setAttribute('aria-pressed', on); c.style.setProperty('--c', AMMO[w.am].c); nm.textContent = $t(w.n); sub.textContent = $t(CLS[w.c].n) + ' · ' + $t(o.n); this.gunArt(pic, w, o, true);
        if (ops.k !== w.id) { ops.k = w.id; ops.replaceChildren(...(sp?.optic >= 0 ? [el('p', 'in', $t('这个项目固定了瞄具'))] : optsOf(w).map(i => { const q = UI.btn($t(OPTICS[i].s), () => put(s, O[s], i), 'sm', { k: `sight:${s}:${i}` }); q.i = i; q.title = $t(OPTICS[i].n); return q; }))); } const k = OPTICS.indexOf(o); for (const q of ops.children) if (q.i != null) { q.classList.toggle('on', q.i === k); q.setAttribute('aria-pressed', q.i === k); }
      });
    };
    const tile = w => { const pic = el('i'), no = el('em'), b = UI.btn('', () => put(App.slot9, K[App.slot9], w.id), 'bg-w', { k: 'wg:' + w.id }); b.style.setProperty('--c', AMMO[w.am].c); b.append(pic, el('span', '', $t(w.n)), no); this.gunArt(pic, w, OPTICS[0]); return UI.bind(b, () => { const L = [0, 1].filter(s => gun(s).id === w.id), on = gun(App.slot9).id === w.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); no.textContent = L.map(s => s + 1).join(' '); }); };
    const cols = BAG.cols.map(L => L.flatMap(c => { const q = WEAPONS.filter(w => w.c === c && (!ok || ok(w))); return q.length ? [el('h3', '', $t(CLS[c].n)), el('div', '', q.map(tile))] : []; })).filter(L => L.length).map(L => el('section', 'bg-k', L));
    // 对战里还写着身上剩几个药、几个投掷物
    const S9 = R && g.sack?.gear > 0 ? g.sack : null, kit = S9 && el('div', 'bg-it', [[HEALS, S9.bag], [NADES, S9.nade]].flatMap(([L, c]) => L.map((q, i) => { const e = el('span', c[i] > 0 ? '' : 'none', gearIcon(q.id), el('b', '', String(c[i])), el('small', '', $t(q.n))); e.style.setProperty('--c', q.c); return e; })));
    n.replaceChildren(el('div', 'bgw', el('header', 'bg-h', el('h2', '', $t('背包')), when, UI.btn($t('关上'), () => App.closeBag(), 'sm', { k: 'bagx' })), el('div', 'bg-2' + (fix ? ' one' : ''), (fix ? [0] : [0, 1]).map(card)), kit, fix ? el('p', 'in', R ? $t('这一局主机指定了武器，只能换倍镜。') : $t('这个项目指定了武器，只能换倍镜。')) : el('div', 'bg-l', cols))); n.setAttribute('aria-label', $t('背包')); n.scrollTop = 0; n.querySelectorAll('.bg-g')[App.slot9].dataset.first = '';
  },
});
