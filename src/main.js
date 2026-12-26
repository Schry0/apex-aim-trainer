// ───────────────────────── 主程序：状态、主循环、开局与结算 ─────────────────────────
const App = {
  store: new Store(), pace: new Pace(), mode: 'menu', page: 'train', game: null, run: null, ed: null, live: null, tick: null, grab: null, grabKey: null, cal: null, cat: { pad: 'sens', kb: 'sens', tp: 'sens', pix: 'q' }, folds: (f => (f && typeof f === 'object' && !Array.isArray(f) ? f : {}))(disk.get('fold')), raw: null, wait: false, fsAt: -1e9, fsKeep: -1e9,
  get S() { return this.store.S; }, get T() { return this.store.T; },
  // 菜单里哪个是确定：平常是第 0 个。用 Switch 图标时总是右边那个键，A、B 对调以后右边的键正好就是第 0 个
  okBtn() { return this.input.face === 'ns' && !this.input.flip.ab ? 1 : 0; }, noBtn() { return 1 - this.okBtn(); },
  // ── 设备：手柄还是键鼠。这次打开还没碰过任何设备时，按上次开枪用的算 ──
  get kb() { const I = this.input; return I.dev === 'kb' || (I.dev === 'none' && !I.pad && this.S.last === 'kb' && document.body.dataset.dev !== 'touch'); },
  get tp() { const I = this.input; return I.dev === 'touch' || (I.dev === 'none' && !I.pad && document.body.dataset.dev === 'touch'); },
  // 传给辅助瞄准、成绩分组用的设备：false 手柄，true 键鼠，'tp' 触屏
  get dk() { return this.kb ? true : this.tp ? 'tp' : false; },
  // 现在这种设备开着自动开火吗
  get af() { return this.S[this.kb ? 'afKb' : this.tp ? 'afTp' : 'afPad']; },
  sname(o) { return (this.kb ? mouseName : this.tp ? touchName : sensName)(this.S, o); },
  onDev() { const r = this.run; if (r && this.game && this.mode !== 'menu') { r.sig = this.sig(); if (!r.used) r.sens = this.sname(this.game.slots[0].optic); this.hud.device(); } this.meter(); UI.sync(); },
  // 对局里显示回报率：用哪种设备就量哪种；不在对局里就停
  meter() { this.input.rush(this.S.free && this.mode === 'play'); const on = this.mode === 'play' && this.S.showHz && !this.actor; this.rate.watchMouse(on && this.kb); this.rate.watchPad(on && !this.kb && !this.tp); },
  // ── 当前选中的训练：算出项目数据、成绩分组键、说明文字 ──
  // “训练”页和“身法”页各记各的。人在哪一页就是哪一边；在别的页、在开始画面，就看上一局玩的是哪边
  get moving() { const r = this.mode !== 'menu' && this.run; return r ? !!r.b?.mv : !this.titled && this.page === 'mv' ? true : !this.titled && (this.page === 'train' || this.page === 'work') ? false : this.T.at === 'mv'; },
  selected() {
    const T = this.T, mv = this.moving, b = mv ? BID[T.mv] : BID[T.id] || BID.track; let spec, id, name, desc, title, src; if (T.map && !mv) { const m = this.store.maps[T.map], d = SAMPLES.find(s => s.id === T.map); if (m && !m.del) { spec = m.spec; id = 'm:' + T.map; src = m.rev; } else if (d) { spec = d; id = T.map; } else T.map = ''; }
    if (!spec) { spec = cleanSpec({ ...SPEC0, ...b.make({ ...T, d: T.dist[b.id] }), name: b.n }); if (b.mv) spec.tech = b.id; if (b.opts.includes('body')) for (const g of spec.groups) g.body = T.body; id = b.id; name = b.n; title = $t(b.n) + (b.opts.includes('rank') ? ' · ' + $t(RANKS[T.rank].n) : ''); desc = $t(b.d); } else { name = spec.name; title = nameOf(spec); desc = aboutOf(spec); }
    const map = mv ? '' : T.map, w = WBYID[spec.weapon || (map ? T.weapon : this.fitGun(b, T.weapon))], o = this.fitOptic(w, spec.optic >= 0 ? spec.optic : T.optic), lvl = spec.lvl >= 0 ? spec.lvl : T.lvl, inf = !!((T.infinite && (map || !b.mag)) || spec.inf), rel = inf ? 1 : relOf(T, w.id), has = k => !map && b.opts.includes(k), slow = !map && b.mv && T.slow !== 1;
    const top = has('rank') && RANKS[T.rank].camp, gap = has('gap') ? T.gap : 0, far = !map && b.dist && !gap ? Math.max(top ? 10 : 0, T.dist[b.id]) : 0, ar = has('place') && T.place ? this.arenas.find(m => m.id === T.place) : null, box = has('box') && T.box && !top && !ar, [lo, hi] = gap ? gapOf(T) : [], how = gap > 1 ? '自己走位' : '距离随机'; if (ar) spec = onArena(spec, ar);          // 天榜猎杀的场地固定有箱子，最近 10 米
    const cfg = [ar && ar.name, far && `${far} 米`, gap && `${how} ${lo}–${hi} 米`, has('diff') && DIFF[T.diff].n, has('acts') && T.acts && '会蹲跳滑铲', has('rank') && RANKS[T.rank].n, has('body') && T.body !== 'mid' && KINDS.find(b => b.id === T.body).n, has('shield') && SHIELDS[T.shield].n, has('fly') && FLY[T.fly], has('high') && HIGH[T.high].n, box && '有箱子', has('pace') && T.pace && `假人 ${T.pace} 米/秒`, has('fps') && `${T.fps} 帧`, slow && `慢放 ${T.slow * 100}%`, spec.time ? `${spec.time} 秒` : '', `${w.s} ${o.s}`, rel !== 1 && `换弹 ${rel}×`].filter(Boolean).join(' · ');
    const key = [id, src || '', gap ? 'g' + gap + T.span : far || '', has('diff') ? T.diff : has('rank') ? 'R' + T.rank : '', has('shield') ? T.shield : '', spec.time, has('fire') ? +T.fireback : '', w.id, o.id, lvl, +inf].join('|') + (has('fly') ? '|f' + T.fly : '') + (has('high') ? '|h' + T.high : '') + (box ? '|b' : '') + (ar ? '|m' + ar.id : '') + (has('acts') && !T.acts ? '|n' : '') + (has('pace') && T.pace ? '|p' + T.pace + (T.dart ? 'd' : '') : '') + (has('body') && T.body !== 'mid' ? '|y' + T.body : '') + (has('fps') ? '|q' + T.fps : '') + (slow ? '|s' + T.slow : '') + (rel !== 1 ? '|r' + rel : ''); return { id, spec, name, title, desc, cfg, key, w, o, b: map ? null : b };
  },
  // 能选的对战地图：自带的，加上自己导入的
  get arenas() { return ARENAS.concat(this.maps3 || []); },
  // 有的项目只能用一部分枪：选着别的枪时先用 R-301，玩家原来的选择不动
  fitGun(b, id) { return b?.guns && !b.guns(WBYID[id]) ? 'r301' : id; },
  // 这一局用的训练设置
  setup(r) { const T = structuredClone(this.T); if (r.b) { T.weapon = this.fitGun(r.b, T.weapon); if (r.b.mag) T.infinite = false; } if (r.vs) Object.assign(T, { infinite: false, rel: {}, lvl: 3 }); return T; },
  fitOptic(w, i) { const a = optsOf(w); return OPTICS[a.includes(i) ? i : Math.min(i, a.at(-1))]; },
  optic() { return this.selected().o; },
  changed() { this.seen = ''; this.store.saveS(); this.resens(); this.crew(); },
  // 菜单后面走来走去的几个人，体型跟着选的变
  crew() { this.demo?.targets.forEach((t, i) => { const k = this.T.body, b = k === 'mix' ? BODIES[[0, 4, 2][i % 3]] : BODY[k]; if (t.b !== b) { t.b = b; t.rig.reset(t); } }); },
  slow(v) { const r = this.run, g = this.game; this.T.slow = v; this.changed(); if (!r || !g || this.mode === 'menu') return; r.T.slow = v; if (g.tech?.n || g.st.shots) r.mixed = true; else { const q = this.selected(); r.key = q.key; r.cfg = q.cfg; } },
  // 一局里换了灵敏度：还没开枪就按新的记成绩，开过枪这一局就不参与对比
  resens() { const r = this.run, g = this.game; if (!r || !g || g.over || this.mode === 'menu') return; const q = this.sig(); if (r.sig === q) return; r.sig = q; if (g.st.shots) r.mixed = true; else r.sens = this.sname(g.slots[0].optic); },
  sig() { return this.game.slots.map(q => this.sname(q.optic)).join('|') + (this.kb && kbAid(this.S) ? '|' + JSON.stringify(aidOf(this.S, true)) : '') + (!this.kb && aidOf(this.S, this.tp ? 'tp' : false).cee ? '|C' + aidOf(this.S, this.tp ? 'tp' : false).cee : '') + (this.af ? '|af' : ''); },

  // ── 开始画面：打开网页先看到它，按任意键就开局；Y、Esc 或“更多训练和设置”进菜单 ──
  get titled() { return !$('title').hidden; },
  title() { $('menu').hidden = true; Panels.title(); UI.open($('title'), null); this.hint(); this.layout(); clearTimeout(this.prepT); this.prepT = setTimeout(() => this.titled && Intro.prep(), 700); },
  // 从开始画面往里走，第一次先放开场动画
  first(f) { if (!Intro.open(f)) f(); },
  // 回到开始画面。正在练的那一局不要了，联机的房间还留着
  home() { if (this.titled) return; if (this.mode !== 'menu') this.quit(true); this.tab('train'); this.title(); },
  go() { const I = this.input; if (!I.pad && document.body.dataset.dev !== 'touch') { this.kbOk = true; I.dev = 'kb'; } this.play(); },
  // 手机竖着拿：按钮挤不下，先请玩家横过来。转不过来的可以选“就这样玩”
  get tall() { return this.tp && !this.tallOk && innerHeight > innerWidth && innerWidth < 600; },
  leaveTitle() { Intro.drop(); UI.close($('title')); $('title').replaceChildren(); },
  toMenu() { if (!this.titled) return; $('menu').hidden = false; this.leaveTitle(); this.render(); this.ask(); },
  // 第一次进菜单时问一次平时用的灵敏度
  ask() { if (!this.S.welcomed) Panels.welcome(); },

  // ── 语言：换了以后把界面重写一遍，不用刷新 ──
  words() {
    const l = setLang(this.S.lang); this.said = this.S.lang; document.documentElement.lang = l.tag; document.title = $('menu').querySelector('h1').textContent = GAME; $('menu').querySelector('nav').setAttribute('aria-label', $t('页面')); $('title').setAttribute('aria-label', $t('开始画面'));
    for (const [id, L] of [['tabs', TABS], ['ctabs', CTL]]) $(id).querySelectorAll('button').forEach((b, i) => { (b.querySelector('span') || b).textContent = b.title = $t(L[i][1]); }); $('ctl').querySelector('h2').textContent = $t('操作设置'); $('cdone').textContent = $t('完成'); this.padState();
  },
  setLang(v) { this.S.lang = v; this.store.saveS(); this.words(); if (this.titled) { Panels.title(); UI.first(); this.hint(); } else this.render(true); UI.sync(); },

  // ── 菜单 ──
  // 灵敏度分在“手柄”和“键鼠”两页里：tab('sens') 去现在用的那一边。sub 是那一页里的哪一类
  tab(k, sub) { if (k === 'bag') return this.openBag(); if (k === 'ctl') k = this.kb ? 'kb' : this.tp ? 'tp' : 'pad'; if (k === 'look') k = this.lookAt || 'gun'; if (LOOKS.some(x => x[0] === k)) this.lookAt = k; if (k === 'sens') { k = sub || (this.kb ? 'kb' : this.tp ? 'tp' : 'pad'); sub = 'sens'; } if (this.cat[k] && sub) this.cat[k] = sub; if ((this.cat[k] && k !== 'pix') || k === 'aim') { this.sensDev = k === 'aim' ? sub || (this.kb ? 'kb' : this.tp ? 'tp' : 'pad') : k; if (!this.S.welcomed) { this.S.welcomed = true; this.store.saveS(); } } if (k === 'pix') this.pace.measure(performance.now() + 200); this.seen = ''; if (!this.ctl) this.ctlFrom = this.page; this.page = k; $('menu').classList.toggle('ctl', this.ctl); $('ctl').hidden = !this.ctl; this.lit(); this.render(); },
  // 上面两排标签：现在是哪一页就亮哪个
  lit() { for (const [id, q] of [['tabs', tabOf(this.page)], ['ctabs', this.page]]) $(id).querySelectorAll('button').forEach(b => { const on = b.dataset.t === q; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); },
  // ── 操作设置：手柄、键鼠、触屏、辅助瞄准在一个窗口里。菜单里点开，关掉回到原来那一页；对局暂停时也能开，关掉回到暂停页，over 就是这时候 ──
  get ctl() { return CTL.some(c => c[0] === this.page); },
  openCtl(k = 'ctl') { if (this.mode === 'pause') { this.over = true; UI.close($('panel')); $('menu').hidden = false; $('menu').classList.add('over'); } this.tab(k); },
  closeCtl() { if (!this.ctl) return; this.sfx.fx('back'); if (!this.over) return this.tab(this.ctlFrom || 'train'); this.shutCtl(); if (this.game.net) Panels.vsPause(); else Panels.pause(); this.hint(); },
  // 暂停时开着的窗口收起来：上面还开着的对话框也关掉（联机时这一局可能正好结束），页面换回原来那一页，回到菜单时不会又弹出来
  shutCtl() { this.shutBag(); if (!this.over) return; this.over = false; this.grab = this.grabKey = null; for (const n of UI.stack.slice(UI.stack.indexOf($('menu')) + 1)) UI.close(n); this.live = this.tick = this.onPadChange = null; this.rate.stop(); this.gyro.stop(); $('page').replaceChildren(); this.page = this.ctlFrom || 'train'; $('ctl').hidden = $('menu').hidden = true; $('menu').classList.remove('ctl', 'over'); this.lit(); },
  render(keep) {
    if (this.ed) return; if (this.said !== this.S.lang) { this.words(); if (this.titled) { Panels.title(); UI.first(); } } const p = $('page'), k = keep && UI.cur()?.dataset.k, y = keep ? [...p.children].map(c => c.scrollTop) : [], top = keep ? p.scrollTop : 0; this.live = this.tick = this.onPadChange = this.onCloud = this.onPace = this.onProbe = this.film = null; this.rate.stop(); this.gyro.stop(); p.replaceChildren(); Pages[this.page](p); const h = el('div', 'help'), dock = p.querySelector('.side, .show, .dock'); h.hidden = true; h.dock = dock; (dock || p).append(h);
    if (keep) { [...p.children].forEach((c, i) => { c.scrollTop = y[i] || 0; }); p.scrollTop = top; } else p.scrollTop = 0; UI.sync(); if (UI.top === $('menu')) { const n = k && [...p.querySelectorAll('.f')].find(e => e.dataset.k === k); UI.focus(n || p.querySelector('[data-now] [data-first]') || p.querySelector('[data-first]') || p.querySelector('.f')); } this.hint(); this.layout();
  },
  hint() {
    if (this.titled) Panels.titleText(); const menu = UI.top === $('menu'), tabs = menu || (this.ed && UI.top === this.ed.root), dev = document.body.dataset.dev, ok = this.okBtn(), no = this.noBtn(), I = this.input, bk = I.btnOf('bag'), fs = dev === 'pad' && this.mode === 'pause' && !this.run?.watch ? [8, $t('背包')] : document.fullscreenEnabled && [dev === 'pad' ? 8 : FS_KEY, this.full ? $t('退出全屏') : $t('全屏')]; if (this.bagAt && UI.top === $('bag')) return UI.hints(dev === 'pad' ? [[ok, $t('换上#枪')], [[no, bk > 7 && bk < 12 ? bk : 8], $t('关上')], [[4, 5], $t('换另一把')], UI.cols().length > 1 && [3, $t('换一栏')]].filter(Boolean) : [[$t('方向键'), $t('移动')], [$t('回车'), $t('换上#枪')], [['Esc', ...(I.S.keys.bag.length ? [I.keyName('bag')] : [])], $t('关上')], [['Q', 'E'], $t('换另一把')]]); if (this.ed?.on) return UI.hints([[$t('左摇杆'), $t('移动光标')], [ok, $t('放下 / 拿起')], [2, $t('删除')], [3, this.ed.tool === 'pt' ? $t('换成掩体') : $t('换成点位')], [[4, 5], $t('缩放')], [no, $t('完成')]]);
    if (dev === 'pad') UI.hints([[ok, UI.cur()?._once || UI.cur()?.dataset.k?.startsWith('wi:') ? $t('开始') : $t('确定')], [no, $t('返回')], UI.cols().length > 1 && [3, $t('换一栏')], tabs && [[4, 5], this.ed ? $t('切换分类') : $t('切换页面')], menu && [9, this.over ? $t('继续') : $t('开始训练')], fs].filter(Boolean)); else UI.hints([[$t('方向键'), $t('移动')], [$t('回车'), $t('确定')], ['Esc', $t('返回')], tabs && [['Q', 'E'], this.ed ? $t('切换分类') : $t('切换页面')], fs].filter(Boolean));
  },
  back() { const t = UI.top; if (t && t !== $('menu')) return t._back?.(); const c = UI.cur(), on = $('page').querySelector('.it.on'); this.sfx.fx('back'); if (on && c !== on) UI.focus(on); else if (this.ctl) this.closeCtl(); else if (this.page !== 'train') this.tab('train'); else UI.focus($('home')); },
  // 手机的“返回”手势。有东西可关、可退就照办，返回 true；已经在最外面了，返回 false
  slip() {
    if (this.mode === 'play') { const t = performance.now(), again = t - (this.slipAt ?? -1e9) < 1500; this.slipAt = again ? -1e9 : t; if (again) this.pause(); else this.hud.message($t('返回手势拦住了，再滑一次就暂停'), 1500); return true; }
    const t = UI.top; if (t && t !== $('menu') && t._back) { t._back(); return true; } if (t !== $('menu') || this.page === 'train') return false; if (this.ctl) { this.closeCtl(); return true; } this.sfx.fx('back'); this.tab('train'); return true;
  },
  turn(s) { if (this.bagAt && UI.top === $('bag')) { const L = $('bag').querySelectorAll('.bg-g'); if (L.length < 2) return; this.sfx.fx('move'); this.slot9 = 1 - this.slot9; UI.sync(); if (UI.cur()?.closest('.bg-2')) UI.focus(L[this.slot9]); return; } if (this.ed && UI.top === this.ed.root) { const L = ['rule', 'tgt', 'map']; this.ed.tab = L[(L.indexOf(this.ed.tab) + s + 3) % 3]; this.ed.build(true); return; } if (UI.top !== $('menu')) return; const C = CTL.map(c => c[0]), L = (this.over ? C : TABS.flatMap(t => (t[0] === 'ctl' ? C : t[0]))).filter(k => k !== 'bag' && (k !== 'tp' || TOUCH || k === this.page)); this.sfx.fx('move'); this.tab(L[(L.indexOf(this.ctl ? this.page : tabOf(this.page)) + s + L.length) % L.length]); },
  // 枪的展示位置跟着版面走
  showGun(on) { if (this.mode !== 'menu') return; this.gunOn = !!on; this.vm.show = on; if (on === 'heir' || on === 'hand') this.arm(); else if (on) this.preview(); this.layout(); },
  // 传家宝、手套换了哪一样、什么颜色，把模型换上
  vet9: { heir: vetHeir, glove: vetGlove },
  arm() { const S = this.S; for (const k in HEIRON) delete HEIRON[k]; for (const [k, v] of Object.entries(S.heirOn)) { const q = wornOf(v), h = [...HEIR0, ...this.store.heirs].find(x => x.id === q[0] && x.base === k), c = h?.variants[q[1] - 1]; if (h) HEIRON[k] = { ...h, colors: c ? { ...h.colors, ...c.colors } : h.colors, key: v + h.parts.length }; } GLOVE9.L = this.store.gloves; this.vm.mel.id = S.heir; this.R.setBlade(S.heir, S.skin[S.heir]); this.vm.mel.fit = this.R.blade.fit; this.R.setGlove(S.glove, S.own); },
  // 皮肤页里看的是选中的那一把，不装瞄具，机瞄也看得到
  preview() { if (this.mode !== 'menu') return; this.putOn(); const s = this.page === 'gun' && !this.titled ? { w: WBYID[this.rack], o: OPTICS[0] } : this.selected(); this.R.setGun(s.w, s.o, false); this.gunKey = null; },
  get rack() { return this.racked ||= this.selected().w.id; }, set rack(id) { this.racked = id; },
  skins() { return [...MYTHIC, ...this.store.skins]; },
  // 给每把枪换上选好的皮肤，没变过就什么都不做
  putOn() { const k = JSON.stringify(this.S.worn) + this.store.skins.map(s => s.id + s.parts.length); if (k !== this.wornKey) { this.wornKey = k; putOn(this.S.worn, this.skins()); clearTimeout(this.fitAt); this.fitAt = setTimeout(() => this.fitGrip(), 400); } },
  // 自己导入的皮肤：拇指搭在哪要算一下，趁在菜单里先算好，开打以后换枪就不会卡。一次算一把
  fitGrip() { const g = Object.keys(WORN).find(g => !GRIPS[WORN[g].id] && !REFIT.has(WORN[g].parts)); if (!g || this.mode === 'play') return; gripsOf(WBYID[g]); this.fitAt = setTimeout(() => this.fitGrip(), 60); },
  layout() { const T = this.titled, a = T ? $('title').querySelector('.t-gun') : $('page').querySelector('.show'); this.gunIn = T || (this.gunOn && (innerWidth >= 1100 || LOOKS.some(x => x[0] === this.vm.show))); if (this.gunIn && a) { const r = a.getBoundingClientRect(), w = a.querySelector('.wpn')?.getBoundingClientRect(), h = Math.max(120, (w ? w.top : r.bottom) - r.top); this.sx = ((r.left + r.width / 2) / innerWidth - .5) * 2; this.vm.lift = -((r.top + h / 2) / innerHeight - .5) * 2; this.vm.fit = Math.min(r.width, 2.2 * h) / innerHeight * .94; this.vm.tall = h / innerHeight * .94; } else this.sx = 0; },
  // 画布上的一点在界面上是哪里。比例拉伸以后，画布画的比屏幕窄，横着要跟着拉宽；face 是界面这一层有多大
  onHud(p) { return [p[0] / this.R.w * this.face[0], p[1] / this.R.h * this.face[1]]; },
  // 画布的大小在下一次画之前才真正改，免得改完到画之间闪一下黑
  get dots() { return Math.min(GFX[this.gq].dot, devicePixelRatio || 1) * this.S.scale / 100; },
  // 现在用哪一档画质。自动的先看显卡的名字猜一档，打起来帧率不够再往下降
  get gq() { const S = this.S; return S.gfx !== 'auto' ? S.gfx : this.autoQ; }, get autoQ() { const q = this.S.auto0; return q >= 0 ? q : this.guess ?? 1; },
  // 场景和画质变了：换着色器、重新拼场地
  // 最低一档连抗锯齿也省掉。要不要抗锯齿只有打开页面时能定
  get flat() { const S = this.S; return S.gfx === 0 || S.gfx === 'auto' && S.auto0 === 0; },
  // 设置整个换过以后（云端的存档、恢复默认、分享码），全部重新套用一遍
  renew() { this.pace.reset(); this.recanvas(); this.sfx.mix(); this.dress(); this.resize(); this.resens(); if ((this.mode === 'menu' || this.over) && !this.ed) this.render(true); },
  // 换成分享码里的设置。原来的留一份，不喜欢随时能换回去
  wear(q, back) { const S = this.S, T = this.T, was = { S: structuredClone(shared(S)), rel: { ...T.rel } }; Object.assign(S, structuredClone(shared(q.S)), { welcomed: true }); T.rel = { ...q.rel }; this.old = back ? null : was; this.changed(); this.renew(); },
  dress() { if (this.R) { this.R.dress(this.S.scene, this.gq); this.resize(); } },
  // 对局画面的形状：选了比例就按这个比例画，再拉伸铺满窗口，或者放在正中、旁边留黑。返回两边留空的 [横, 竖]。菜单和开始画面总是铺满
  get inset() { const W = innerWidth, H = innerHeight, a = this.mode === 'menu' ? 0 : ASPECT[this.S.asp]; return !a ? [0, 0] : W > H * a ? [Math.round((W - H * a) / 2), 0] : [0, Math.round((H - W / a) / 2)]; },
  resize() {
    const d = this.dots * this.pace.q, W = innerWidth, H = innerHeight, [x, y] = this.inset, w = W - 2 * x, h = H - 2 * y, b = this.S.bars, css = document.documentElement.style; this.face = b ? [w, h] : [W, H]; this.size = [w, h].map(v => Math.max(2, Math.round(v * d))); this.k = clamp(Math.min(W / 1500, h / 850), .6, 2.4) * d;
    css.setProperty('--x', (b ? x : 0) + 'px'); css.setProperty('--y', (b ? y : 0) + 'px'); css.setProperty('--h', clamp(Math.min((b ? h : H) * .0195, (b ? w : W) * .018), 13, 30) + 'px'); this.touch?.place(); this.layout(); this.ed?.draw();
  },

  // ── 全屏：按钮、键盘 Alt+回车、手柄视图键都走这里。选择会记住，开着的话以后开始训练时自动进全屏 ──
  get full() { return !!document.fullscreenElement; },
  // 正在用手指点。没有全屏可用的，就不放“全屏”按钮：苹果的手机和平板要从主屏幕打开，按钮留着讲怎么做
  get touching() { return document.body.dataset.dev === 'touch'; }, get noFs() { return this.touching && (IOS ? !!navigator.standalone : !document.fullscreenEnabled); },
  get entering() { return performance.now() - this.fsAt < 1500; },
  async toggleFull() {
    if (this.touching) { const v = !this.full; if (v && IOS) return Panels.homeScreen(); if (this.S.tFull !== v) { this.S.tFull = v; this.store.saveS(); } }
    if (this.full) { this.setFull(false); try { await document.exitFullscreen(); } catch { /* 已经退出了 */ } return; } if (!document.fullscreenEnabled) return Panels.noFull();
    if (await this.enter()) { if (!this.touching) this.setFull(true); } else UI.toast($t`浏览器没同意全屏。按一下键盘上的 ${FS_KEY.join('+')}，或者用鼠标点“全屏”`, 4500);
  },
  setFull(v) { if (this.S.full !== v) { this.S.full = v; this.store.saveS(); } },
  // 进全屏，成功返回 true。浏览器要求刚按过键或点过鼠标；在 Chrome 和 Edge 里，手柄按键也算
  async enter() { if (this.full) return true; if (!document.fullscreenEnabled) return false; this.fsAt = performance.now(); try { await Promise.race([document.documentElement.requestFullscreen({ navigationUI: 'hide' }), nap(2500)]); if (this.full && this.tp) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); return this.full; } catch { this.fsAt = -1e9; return false; } },
  onFull() {
    const on = this.full, mine = this.escMine; this.escMine = false; if (on) this.fsAt = performance.now();
    // Chrome 和 Edge 能把 Esc 留给页面：短按是返回或暂停，长按才退出全屏。绑了 Ctrl 的，连 Ctrl+W 这几个会关掉网页的也要过来
    try { if (on) navigator.keyboard?.lock?.(['Escape', ...(this.input.ctrl ? ['KeyW', 'KeyT', 'KeyN'] : [])])?.then(() => { this.escMine = this.full; }, () => {}); else navigator.keyboard?.unlock?.(); } catch { /* 浏览器不支持 */ }
    // 玩家自己退出的，以后就不再自动全屏。有两种不算：键鼠对局中按 Esc 暂停，浏览器顺带退出了；打开了选文件的窗口
    // 触屏对局中，安卓的返回手势会先把全屏退掉：不停下来，等手指下次抬起时再进
    if (!on && this.tp && this.mode === 'play' && this.S.tFull && !IOS) this.refull = true; if (on) this.refull = false;
    if (!on && !this.touching && !this.tp && (mine || !this.kb || this.mode === 'menu') && performance.now() - this.fsKeep > 3000) this.setFull(false); this.pace.measure(performance.now() + 500); UI.sync(); this.hint();
  },
  // 离开页面前把没写完的都存下
  keep() { disk.set('d', this.ed?.draft || null); this.store.flush(); },
  reopen(d) {
    if (!d || typeof d !== 'object' || !d.s || typeof d.s !== 'object' || !this.S.welcomed) return false; const m = typeof d.id === 'string' && this.store.maps[d.id]; this.tab('work'); this.edit(cleanSpec(d.s), m && !m.del ? d.id : null); const e = this.ed; e.dirty = true; e.s0 = ''; if (['tgt', 'map'].includes(d.tab)) { e.tab = d.tab; e.build(true); } UI.toast($t('接着编辑上次没保存的项目')); return true;
  },
  edit(spec, id) { this.sfx.wake(); this.ed = new Editor(spec, id); this.ed.open(); this.hint(); },

  // ── 对局 ──
  play(back = 'menu', watch) { const s = this.selected(), at = this.moving ? 'mv' : ''; if (this.T.at !== at) { this.T.at = at; this.store.saveS(); } this.begin({ ...s, back, watch: !!watch, spec: watch ? { ...s.spec, time: 0 } : s.spec }); },
  // 皮肤、灵敏度这些页面里的“去靶场试试”
  toRange() { Object.assign(this.T, { id: 'range', map: '', at: '' }); this.changed(); },
  playSpec(r, back = 'menu') { if (!r) return; if (back !== 'edit' && !r.net) { this.T.map = r.key; this.T.at = ''; this.changed(); return this.play(back); } const s = r.spec, w = WBYID[s.weapon || this.T.weapon], o = this.fitOptic(w, s.optic >= 0 ? s.optic : this.T.optic); this.begin({ id: 'x', spec: s, name: s.name, title: nameOf(s), desc: s.desc, cfg: `${s.time ? s.time + ' 秒 · ' : ''}${w.s} ${o.s}`, key: r.net ? ['n', r.net.k, r.net.t, w.id, o.id, s.lvl >= 0 ? s.lvl : this.T.lvl].join('|') : '', back }); },
  playTp(back) { this.input.dev = 'touch'; this.play(back); },
  playKb(back) { this.kbOk = true; this.input.dev = 'kb'; this.play(back); },
  begin(run) {
    this.sfx.wake(); const I = this.input; if (document.body.dataset.dev === 'touch' && (I.dev === 'none' || !I.pad)) I.dev = 'touch';          // 用手指点的“开始”，就用触屏玩。连着手柄的，动一下手柄会换过去
    if (!run.watch && !I.pad && !this.kb && !this.tp && !this.kbOk) { this.want = { run, d: UI.dialog(I.blockedPads ? $t('这个页面读不到手柄') : $t('没有检测到手柄'), el('p', '', I.blockedPads ? $t('当前窗口不让网页读手柄，聊天旁边的预览窗口常见这种情况。在浏览器的新标签页里打开这个页面的链接，手柄就能用。也可以先用键盘鼠标玩。') : $t('连上手柄，按一下手柄上任意一个键就开始。也可以先用键盘鼠标玩。')), [{ n: $t('用键盘鼠标玩'), f: () => { this.kbOk = true; this.input.dev = 'kb'; this.begin(run); } }, { n: $t('返回') }]) }; return; }
    if (EDGE && this.kb && !run.watch && I.uses('Mouse2') && !this.S.told) return Panels.gesture(() => this.begin(run));
    this.run = { ...run, T: this.setup(run), mixed: false }; if (run.spec.groups.some(g => g.ai === 'duel' && RANKS[g.rank]?.camp)) { this.voice.load(this.S); this.voice.load(this.S, null, 'me'); } this.launch();
  },
  launch() {
    const r = this.run; this.leaveTitle(); UI.close($('panel')); $('panel').hidden = true; this.ran = null; this.due = 0; this.game = r.vs ? new Arena(this.S, r.T, this.room, this.seed) : new Game(this.S, r.T, r.spec, this.seed); if (r.vs) { this.room.game = this.game; this.board.start(); } this.stand?.drop(); this.stand = r.b?.rack ? new Rack() : null; r.sens = this.sname(this.game.gun.optic); r.sig = this.sig(); r.mixed = r.swapped = false; r.used = 0; r.dev = ''; this.R.setCover(this.game.paint || this.game.cover, r.spec.score === 'wb' ? 1 : r.spec.tech === 'fat' ? 2 : 0); this.actor = r.watch ? new Actor(r.b) : null; this.tapped = false; this.input.watch(r.spec.tech === 'sg' && !r.watch); this.fx.reset(); this.vm.show = false; this.vm.reset(); this.gunKey = null; this.gunChanged(); for (const g of this.game.slots) this.R.gunOf(g.w, g.optic); this.arm(); if (r.back === 'heir') this.game.away = true; this.sfx.prepare(this.game.slots.map(g => g.w.id)); $('menu').hidden = true; if (this.ed) this.ed.root.hidden = true; $('hud').hidden = false; this.hud.start(r); this.input.clear(); this.input.was.fill(1); this.hold = true; this.mode = 'play'; this.input.playing = true; document.body.classList.add('playing'); document.activeElement?.blur(); this.touch.show(this.tp && !r.watch); this.resize(); this.meter(); this.ready();
  },
  // 对局中途、结算时想再看一遍示范
  show() { this.begin({ ...this.run, watch: true, spec: { ...this.run.spec, time: 0 } }); },
  // 看着示范，按了任意键：换玩家来做
  mine() { const I = this.input, back = this.run.back; if (I.dev === 'none') I.dev = this.touching ? 'touch' : I.pad ? 'pad' : 'kb'; if (I.dev === 'kb') this.kbOk = true; this.begin({ ...this.selected(), back }); },
  // 用键鼠要先锁住鼠标，选了全屏的要先进全屏，都好了才开始走时间。顺序不能反：进全屏会用掉这次点击，之后浏览器就不让锁鼠标了
  ready() {
    const I = this.input, lock = this.kb && !I.locked && !this.actor, full = (this.tp ? this.S.tFull && !IOS : this.S.full) && !this.full && document.fullscreenEnabled, tilt = this.tp && this.S.gyro !== 'off' && !this.actor ? this.gyro.start() : null, id = this.rid = (this.rid || 0) + 1, live = () => id === this.rid && this.mode === 'play'; this.wait = lock || full || !!tilt; if (this.tp && this.S.gyro !== 'off' && !this.actor) setTimeout(() => { if (live() && !this.gyro.got) this.hud.message(this.gyro.no ? $t('没有允许使用动作传感器，陀螺仪没打开') : $t('没收到陀螺仪的数据，这一局只能滑动瞄准'), 3500); }, 2500); if (!this.wait) return;
    (async () => {
      const ok = !lock || await this.lock(live); if (full && live()) await this.enter(); if (tilt) await tilt; if (!live()) return; this.wait = false; if (ok) return;
      // 没有刚点过鼠标或按过键，浏览器不让锁：回到暂停，点一下“继续”就好。点过了还不行，说明这个窗口不许锁鼠标，那就照常玩
      if (this.entering || navigator.userActivation?.isActive === false) this.pause($t('点“继续”，用鼠标控制视角')); else this.hud.message($t('这个窗口锁不住鼠标，点一下画面再试'), 4500);
    })();
  },
  // 锁住鼠标，成功返回 true。先锁在小框架里（见 input.js），两次都不行再锁画面。玩家按 Esc 放开以后，浏览器要过 1.25 秒才让再锁
  async lock(live = () => this.mode === 'play') {
    const cv = this.cv, den = this.input.den, left = this.input.escAt + 1300 - performance.now(); if (!cv.requestPointerLock) return false; if (left > 0) await nap(left);
    for (let i = 0; i < 3 && live(); i++) { if (i) await nap(350); if (!this.input.locked && !await this.grabMouse(den && i < 2 ? den : cv)) continue; this.input.px = this.raw || /Mac|iPhone|iPad/.test(navigator.platform) ? 1 : devicePixelRatio || 1; return true; } return false;
  },
  // 先要鼠标的原始数据，不经过系统的鼠标加速。浏览器认不认识这个选项，看它读没读就知道。
  // 原始数据不受显示缩放影响；拿不到时，Windows 上的移动量被除以了缩放比例（125% 就是 1.25），上面的 px 把它乘回来
  async grabMouse(c) {
    let read = false; const want = { get unadjustedMovement() { read = true; return true; } };
    for (const raw of this.raw === false ? [false] : [true, false]) try {
      const p = raw ? c.requestPointerLock(want) : c.requestPointerLock(); if (p?.then) { await p; this.raw = raw && read; return true; } await new Promise(r => { const D = c.ownerDocument, f = () => { for (const k of ['pointerlockchange', 'pointerlockerror']) D.removeEventListener(k, f); r(); }; for (const k of ['pointerlockchange', 'pointerlockerror']) D.addEventListener(k, f); setTimeout(f, 600); });
      this.raw = false; return c.ownerDocument.pointerLockElement === c;          // 老一点的浏览器不返回结果，只发事件
    } catch (e) { if (!raw || e?.name !== 'NotSupportedError') return false; } return false;
  },
  unlock() { const d = this.input.holder; if (d) { this.input.own = true; d.exitPointerLock(); } },
  // 右键被鼠标手势拿走了：停下来，告诉玩家怎么关掉
  stolen() { if (this.mode === 'play') this.pause($t('右键被别的程序抢走了')); if (this.mode !== 'pause' || UI.top !== $('panel')) return; this.S.told = false; Panels.gesture(() => this.resume(), true); },
  // 站在枪架前：看着哪一把就提示哪一把。键盘按“拿枪”，手柄和触屏按换弹，就换到手上；这一下不算换弹
  atRack(g, inp, dt) { const K = this.stand; K.look(g, dt); const q = K.hot; if (!q || g.swapTo >= 0 || !(this.input.keyHit('use') || (inp.reloadHit && !(this.kb && this.S.keys.use.length)))) return; inp.reloadHit = false; this.take(q.id); },
  take(id) { const g = this.game, T = this.T, s = g.cur; T[s ? 'weapon2' : 'weapon'] = id; this.changed(); g.takeGun(id, s ? T.optic2 : T.optic); this.gunChanged(); this.sfx.prepare([id]); this.sfx.fx('ok'); },
  gunChanged() { const g = this.game.gun, k = g.w.id + g.optic.id; this.putOn(); if (k !== this.gunKey) { this.gunKey = k; this.R.setGun(g.w, g.optic, true); } },
  // 停下来，把鼠标还给玩家。暂停和打开背包都先走这一步
  halt() { Talk.shut(); if (this.input.dev === 'pad') this.toDev('pad'); this.mode = 'pause'; this.voice.hush(); this.wait = false; this.input.playing = false; document.body.classList.remove('playing'); this.unlock(); this.touch.show(false); this.gyro.stop(); this.meter(); },
  // lost：别的窗口抢走了焦点。用右键开镜的话，多半是一按右键弹出了东西
  pause(why, lost) { if (this.mode !== 'play') return; this.halt(); if (this.game.net) Panels.vsPause(why); else Panels.pause(why, lost && this.kb && this.input.uses('Mouse2')); this.hint(); },
  resume() { if (this.mode !== 'pause') return; this.shutCtl(); UI.close($('panel')); $('panel').hidden = true; this.game.count = this.game.elapsed > 0 && (this.run.spec.time || this.run.spec.goal) ? 1 : this.game.count; this.input.clear(); this.input.was.fill(1); this.hold = true; this.mode = 'play'; this.input.playing = true; document.body.classList.add('playing'); document.activeElement?.blur(); this.hud.start(this.run); this.meter(); this.ready(); },
  restart() { if (this.run.vs) { if (this.room?.lead) this.room.say({ k: 'go' }); return; } this.run.T = this.setup(this.run); if (!this.run.key && this.run.back !== 'edit') { this.quit(); return; } if (this.run.b || this.run.id !== 'x') { const s = this.selected(); if (s.id === this.run.id) Object.assign(this.run, s, this.run.watch && { spec: { ...s.spec, time: 0 } }); } this.launch(); },
  // 离开一局：记下这次开枪用的设备
  left(r) { if (r?.dev && r.dev !== this.S.last) { this.S.last = r.dev; this.store.saveS(); } },
  // 自动选画质：这一局为了保住帧率把清晰度降过，说明这一档吃力，打完以后换低一档，清晰度再调回来
  ease() { const S = this.S, P = this.pace; if (S.gfx !== 'auto' || !P.lv) return; const q = this.gq; if (q > 0) { S.auto0 = q - 1; this.store.saveS(); P.reset(); this.dress(); } },
  finish(done) {
    const g = this.game, r = this.run, kb = r.used ? r.used === 2 : this.kb, tp = r.used ? r.used === 3 : this.tp; this.left(r); const aid = kb && kbAid(this.S), cee = (!kb || aid) && aidOf(this.S, tp ? 'tp' : kb).cee > 0; const af = this.S[kb ? 'afKb' : tp ? 'afTp' : 'afPad']; r.rk = r.key && kbKey(r.key + (af ? '|af' : ''), tp ? 'tp' : kb, aid); if (!g.over) g.finish(false); this.flushEvents(); const ok = r.key && !r.watch && !r.swapped && ((done && (r.spec.time || r.spec.goal)) || (['recoil', 'sway'].includes(r.id) && g.st.shots >= 20)); let rec = null, old = null;
    if (ok) { const st = g.st, pc = (a, b) => (b ? Math.round(1000 * a / b) / 10 : 0); rec = { t: Date.now(), k: r.rk, n: r.name, c: r.cfg + (kb ? ' · 键鼠' : tp ? ' · 触屏' : '') + (aid ? ' · 辅助瞄准' : '') + (cee ? ' · C 型' : '') + (af ? ' · 自动开火' : ''), v: g.score(), m: r.spec.score, s: r.mixed ? MIXED : r.sens, w: g.gun.w.id, a: pc(st.hits, st.shots), h: pc(st.heads, st.hits), o: pc(st.onT, st.aimT), p: kb ? 0 : tp ? 2 : 1 }; old = this.store.add(rec); }
    this.mode = 'result'; this.meter(); this.input.playing = false; document.body.classList.remove('playing'); this.unlock(); $('hud').hidden = true; this.touch.show(false); this.gyro.stop(); this.ease(); Panels.result({ rec, old }); this.hint();
  },
  quit(silent) { this.shutCtl(); this.voice.hush(); const r = this.run; clearTimeout(this.after); if (this.room) this.room.game = null; this.left(r); this.actor = null; this.input.watch(false); UI.close($('panel')); $('panel').hidden = true; $('hud').hidden = true; this.touch.show(false); this.gyro.stop(); this.mode = 'menu'; this.meter(); this.wait = false; this.input.playing = false; document.body.classList.remove('playing'); this.unlock(); this.game = null; this.fx.reset(); $('menu').hidden = false; this.resize(); this.R.setCover(this.demo.cover); if (r?.back === 'edit' && this.ed) { this.ed.root.hidden = false; this.ed.draw(); UI.first(); } else if (!silent) { if (['pad', 'kb', 'tp', 'heir', 'hand'].includes(r?.back)) this.tab(r.back); else this.render(true); } this.run = null; this.hint(); if (!silent && r?.back !== 'edit') this.ask(); },
  flushEvents() {
    const g = this.game, S = this.S; for (const e of g.ev) {
      this.fx.event(e, g, S); this.sfx.event(e, g); this.hud.event(e); if (e.say && e.k !== 'talk') { const n = this.voice.say(S, e.say, e.top ? .6 : .25); if (e.top && g.down && n) g.down.all = clamp(.6 + n + .1, OMEN.all, 3.3); } if (e.k === 'hit' && e.d > 0) { const b = HITFX[S.hitFx].buzz; if (b) { const [v, w, ms] = e.kill ? [.9, .9, 130] : e.broke ? [.5, .7, 80] : e.head ? [.25, .5, 45] : [.12, .34, 30]; this.input.rumble(v * b, w * b, ms); } } if (e.k === 'talk') this.voice.say(S, e.say, 0, e.who); else if (e.k === 'strike') this.input.rumble(1, 1, 260); if (e.k === 'omen') this.input.rumble(...(e.n === -1 ? [1, .9, 280] : e.n === -3 ? [.7, .5, 200] : e.n < 0 ? [.55, .2, 90] : [.22, .14, 45])); else if (e.k === 'die' && e.top) this.input.rumble(1, 1, 200); if (e.k === 'boom') { const v = this.sfx.near9(e, g, 30); if (v > .05) this.input.rumble(v, v * .8, 260); if (e.me) this.vm.hit(e.x > g.pl.x ? 1 : -1, [0, 20, 46][S.hurtMove] * e.me); } else if (e.k === 'heal' && e.st === 'done') this.input.rumble(.2, .5, 90); else if (e.k === 'toss' && e.me) this.input.rumble(.3, .4, 60); else if (e.k === 'wheel') this.input.rumble(.05, .25, 18); if (e.k === 'look') this.vm.mel.look(); else if (e.k === 'hit' && e.mel) this.vm.mel.impact(e.kill); else if (e.k === 'kick' && !e.early) this.vm.mel.shove('kick'); else if (e.k === 'mb' && e.ok) this.vm.mel.shove('mb');
      if (e.k === 'shot') { const r = this.run, d = this.kb ? 2 : this.tp ? 3 : 1; if (!r.used) r.used = d; else if (r.used !== d) r.mixed = true; r.dev = this.kb ? 'kb' : this.tp ? 'touch' : 'pad'; this.vm.shot(e.w, e.ads, Math.random); const h = clamp(e.w.b * (e.w.pel ? e.w.pel.p.length : 1) / 60, .18, 1); this.input.rumble(h, h * .8, 28 + h * 60); } else if (e.k === 'beam') this.input.rumble(.18, .5, 460); else if (e.k === 'draw') this.gunChanged(); else if (e.k === 'melee') this.input.rumble(.35, .5, 70); else if (e.k === 'look') this.input.rumble(.08, .3, 26); else if (e.k === 'hurt') { if (e.broke) this.input.rumble(1, 1, 220); else if (e.flesh) this.input.rumble(.65, .75, 110); else this.input.rumble(.35, .55, 70); this.vm.hit(Math.sin((e.yaw - g.view.yaw) * DEG) >= 0 ? 1 : -1, [0, 14, 38][S.hurtMove] * (e.broke ? 1.8 : 1)); } else if (e.k === 'die') this.input.rumble(1, .7, 380); else if (e.k === 'grab') this.input.rumble(.25, .1, 45); else if (e.k === 'mb') { if (e.ok) this.input.rumble(.5, .9, 140); else if (e.by > 0) this.input.rumble(.1, .4, 60); } else if (e.k === 'kick') { if (e.ok) this.input.rumble(.6, .7, 110); else if (!e.early) this.input.rumble(.25, .2, 60); } else if (e.k === 'tech') { if (e.ok) this.input.rumble(.4, .7, 110); } else if (e.k === 'hit' && e.kill) this.input.rumble(.3, .5, 70); else if (e.k === 'land') this.input.rumble(.2, .1, 50);
    } const over = g.ev.some(e => e.k === 'over'); g.ev.length = 0; return over;
  },
  toDev(d) { if (document.body.dataset.dev !== d) { document.body.dataset.dev = d; this.hint(); } },
  menuInput(t, dt) {
    const I = this.input, b = I.pad ? I.anyHit : false; if (I.nav.length || b) { this.toDev('pad'); if (b) this.sfx.wake(); } if (Intro.on) { if (b) Intro.end(false); return; } if (this.grab) { for (let i = 0; i < 17; i++) if (I.hit(i)) { this.grab(i); break; } return; } if (this.cal) return this.cal(); if (this.ed?.on) return this.ed.pad(dt);
    if (b && this.want) { const { run, d } = this.want; this.want = null; if (UI.top === d.dlg) { d.shut(); return this.begin(run); } }
    // 手柄左边的菜单键：背包开着就关上，暂停的时候是打开背包，别的地方是切换全屏
    { const bk = I.btnOf('bag'); if (this.bagAt && UI.top === $('bag') && (I.hit(8) || bk > 7 && bk < 12 && I.hit(bk))) return this.closeBag(); if (I.hit(8)) { if (this.mode !== 'pause' || this.run?.watch) this.toggleFull(); else this.openBag(); return; } }
    if (UI.top === $('title')) { if (b) { this.sfx.fx('ok'); if (I.hit(3)) this.first(() => this.toMenu()); else this.first(() => this.go()); } return; }
    const ry = I.pad ? I.ax[3] : 0; if (Math.abs(ry) > .3 && !this.live && !this.tick) { const b = UI.scroller(); if (b) b.scrollTop += (ry - Math.sign(ry) * .3) * 1700 * dt; }
    for (const [d, n] of I.nav) UI.dir(d, n); if (I.hit(this.okBtn())) UI.act(); if (I.hit(this.noBtn())) this.back(); if (I.hit(3) && UI.jump()) this.sfx.fx('move'); if (I.hit(4)) this.turn(-1); if (I.hit(5)) this.turn(1); if (I.hit(9)) { if (this.mode === 'pause') this.resume(); else if (this.mode === 'menu' && UI.top === $('menu') && this.page === 'vs') { if (this.room?.host) this.room.say({ k: 'go' }); } else if (this.mode === 'menu' && UI.top === $('menu')) this.play(); else if (this.mode === 'result') this.restart(); }
  },
  padState() { const I = this.input, n = $('padst'); n.className = I.pad ? 'on' : ''; const t = I.pad ? $t`${$t(PADNAME[I.kind])} 已连接` : I.blockedPads ? $t('这个窗口读不到手柄') : $t('没有手柄，按任意键连接'); n.replaceChildren(el('span', '', t)); n.title = t; n.setAttribute('aria-label', t); $('glb').textContent = $('clb').textContent = I.glyph(4); $('grb').textContent = $('crb').textContent = I.glyph(5); if (this.titled) Panels.titleText(); },

  // 示范一秒至少按 60 次来算该按什么，画面再卡也不会失手
  // ── 解放帧率 ── 只在对局里：菜单不用那么快，省点电
  get free() { return this.bench ? !document.hidden : this.S.free && this.mode === 'play' && !this.wait && !this.tall && !document.hidden; },
  // 能不能画完就直接送到屏幕。别的系统上浏览器会忽略这个要求，或者画到一半就给人看见，所以不开
  get fast() { return this.S.free && CHROME && /Windows/.test(navigator.userAgent); },
  // 画一帧，返回离下一帧还有几毫秒。慢了就从现在重新算，不追着补画；显卡还在忙就过一会儿再来
  spin() {
    if (!this.free) return -1; const t = performance.now(), gap = 1000 / (this.bench ? 1000 : this.S.cap || 1000), left = (this.due || 0) - t; if (left > .05) return Math.min(left, gap); if (this.R.busy) return 0;
    this.due = left < -gap ? t + gap : t + left + gap; if (this.frame(t)) { this.R.mark(); this.counted(t); this.probed(t, performance.now() - t); } return 0;
  },
  // 画布上的事件。画面丢了能自己回来
  hook(cv) {
    cv.addEventListener('webglcontextlost', e => { if (cv !== this.cv) return; e.preventDefault(); this.pause($t('画面中断了')); }); cv.addEventListener('webglcontextrestored', () => { if (cv === this.cv) this.revive(); });
    // 用手柄玩又没声音时，点一下只为了让浏览器放声音，不抢走控制权
    cv.addEventListener('mousedown', () => { if (this.mode === 'play' && !this.input.locked && !(this.input.dev === 'pad' && this.sfx.muted)) { this.input.dev = 'kb'; if (!this.wait) this.lock(); } });
  },
  revive() {
    this.R = new Renderer(this.cv, !this.flat, this.S.scene, this.gq, this.fast); this.probe.attach(this.R.gl); this.quick = this.fast; this.seen = ''; this.resize(); this.arm(); const g = this.mode !== 'menu' && this.game; if (g) { this.R.setCover(g.paint || g.cover, g.sc.score === 'wb' ? 1 : this.run?.spec.tech === 'fat' ? 2 : 0); this.gunKey = null; this.gunChanged(); } else { this.R.setCover(this.demo.cover); this.preview(); }
  },
  // 画完要不要直接送到屏幕，只能在建画布的时候说好。所以开关“解放帧率”以后，换一块新的画布
  recanvas() { if (!!this.quick === this.fast) return; const old = this.cv, gl = this.R.gl, cv = old.cloneNode(false); this.cv = cv; old.replaceWith(cv); this.hook(cv); this.revive(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  // 画完一帧：数帧数。每半秒看一次跟不跟得上，跟不上就降一点清晰度
  counted(t) {
    const P = this.pace; if (!P.count(t)) return; if (this.mode === 'play' && !this.wait) { if (this.S.free && this.hud.t > 1) this.ran = { n: (this.ran?.n || 0) + 1, sum: (this.ran?.sum || 0) + P.fps }; if (this.S.autoRes && P.hz && this.hud.t > 1 && P.tune(this.S.free ? Math.min(P.hz, this.S.cap || 1000) : P.hz / this.div, this.dots)) this.resize(); } this.onPace?.();
  },
  // 每次屏幕刷新调用一次，所以帧率跟着显示器走：60 赫兹就是 60 帧，144 赫兹就是 144 帧
  get div() { return this.pace.hz ? Math.min(this.S.div, Math.max(1, Math.floor(this.pace.hz / 30))) : this.S.div; },
  loop(t) {
    requestAnimationFrame(x => this.loop(x)); const P = this.pace; P.tick(t, this.mode === 'play' || !!this.bench); if (this.free) { this.fresh = true; return this.pump.start(); } if (P.skip(this.div)) return; const a = performance.now(); if (!this.frame(t)) return this.counted(t); this.counted(t); this.probed(a, performance.now() - a);
  },
  // 画完一帧：记下程序跑了多久。有人看的时候才给显卡掐表
  probed(t, ms) { const P = this.probe; this.bench?.mark(t, ms); P.want = !!(this.bench || this.onProbe || (this.mode === 'play' && this.S.perf)); if (P.frame(t, ms)) this.onProbe?.(); },
  // ── 性能测试：放开帧率，四档画质各跑几秒，测完推荐几套设置 ──
  testPerf() {
    if (this.bench || this.mode !== 'menu' || this.room) return; this.sfx.wake(); const n = $('panel'), bar = el('i'), h = el('b'), B = new Bench(this, rows => this.tested(rows)); B.say = (q, u) => { h.textContent = $t`性能测试 ${q + 1} / 4：${$t(GFX[q].n)}`; bar.style.width = Math.round((q + clamp(u, 0, 1)) * 25) + '%'; };
    this.mode = 'bench'; this.game = B.game; $('menu').hidden = true; n.className = 'panel bench'; n.replaceChildren(el('div', 'bbar', h, el('div', 'btrk', bar), UI.btn($t('取消'), () => this.bench?.end(false), 'sm', { k: 'bstop' }))); UI.open(n, () => this.bench?.end(false)); this.hint(); this.vm.show = false; this.vm.reset(); this.fx.reset(); this.R.setCover(B.game.cover); this.gunKey = null; this.gunChanged(); this.arm(); this.probe.watch(); this.due = 0; this.bench = B; B.start();
  },
  tested(rows) {
    UI.close($('panel')); $('panel').hidden = true; this.game = null; this.mode = 'menu'; this.fx.reset(); $('menu').hidden = false; this.pace.reset(); this.dress(); this.resize(); this.R.setCover(this.demo.cover); if (rows?.length) disk.set('b', { v: VER, hz: this.pace.hz || 60, gpu: this.probe.name, rows: rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? null : Math.round(v * 100) / 100]))) }); this.cat.pix = 'perf'; this.tab('pix'); if (rows?.length) Panels.tested(); this.hint();
  },
  // 防晕 3D 的休息提醒：连着练满几分钟，等打完或者暂停了再说；一直不停就多等两分钟。歇过三分钟重新算
  breather(dt) {
    const S = this.S, lim = eased(S, 'easyRest') * 60; if (this.mode === 'play') { this.busyT = (this.busyT || 0) + dt; this.idleT = 0; } else if ((this.idleT = (this.idleT || 0) + dt) > 180) this.busyT = 0;
    if (!lim || !(this.busyT > lim) || (this.mode === 'play' && this.busyT < lim + 120)) return; UI.toast($t`已经连着练了 ${Math.round(this.busyT / 60)} 分钟。起来走走，看看远处，歇五分钟再来。`, 7000); this.busyT = 0;
  },
  // 画了就返回 true。屏幕刷新报的时间会比现在早一点，解放帧率刚停下来的时候不能让时间倒着走
  frame(t) {
    const dt = clamp((t - (this.t0 ?? t)) / 1000, 0, .1); if (!(t <= this.t0)) this.t0 = t; if (!dt) return false; this.breather(dt); const I = this.input; I.poll(t); if (I.blockedPads !== this.wasBlocked) { this.wasBlocked = I.blockedPads; this.padState(); this.onPadChange?.(); } if (this.dk !== this.wasDk) { this.wasDk = this.dk; this.onDev(); }
    if (this.bench) { const b = this.bench, y = b.game.view.yaw, p = b.game.view.pitch; if (I.hit(1) || I.khit.has('Escape')) { b.end(false); I.end(); return true; } b.step(dt, t); this.vm.update(dt, b.game, wrap180(b.game.view.yaw - y) / dt, (b.game.view.pitch - p) / dt); this.fx.update(dt, b.game); this.draw(); I.lost = false; I.end(); return true; }
    if (this.mode === 'play') {
      const g = this.game; if (I.hit(9) || I.khit.has('Escape') || I.keyHit('pause')) { I.end(); return this.pause(); } if ((I.lost && !this.kb && !this.tp) || (!I.pad && I.dev === 'pad')) { I.lost = false; I.end(); return this.pause($t('手柄断开了')); } if (Talk.on && I.khit.has('Mouse0')) { Talk.shut(); I.keys.delete('Mouse0'); I.khit.delete('Mouse0'); } if (!this.actor && I.bagHit(!!g.net)) { I.end(); this.openBag(); return; } if (g.net && I.keyHit('chat')) Talk.open();
      const tall = this.tall; if (tall !== this.wasTall) { this.wasTall = tall; Panels.turn(tall); if (tall) I.clear(); } if (this.wait || tall) { this.gyro.drop(); if (g.net) this.idle(dt); else this.hud.update(0, g, this.run); this.draw(); I.lost = false; return I.end(); }
      if (this.sfx.muted && I.anyHit) this.sfx.wake(); I.scope = !!g.gun.optic.alt && g.gun.z > .25; I.vs = (g.sack?.gear | 0) > 0; I.crew = !!g.pins; const inp = I.frame(dt); if (this.hold) { if (!I.on[I.btnOf('fire')] && !I.on[this.okBtn()]) this.hold = false; inp.fire = false; }          // 开局时按着的确定键不算开火
      const q = dt * (this.run.b?.mv ? this.run.T.slow : 1); if (this.actor) { if (I.anyHit || I.khit.size || this.tapped) { I.end(); return this.mine(); } }
      const y = g.view.yaw, p = g.view.pitch; if (this.bot) this.bot(inp, g, dt); if (this.stand) this.atRack(g, inp, dt); for (let n = this.actor ? Math.ceil(q * 60) : 1, i = 0; i < n; i++) { if (this.actor) this.actor.play(inp, g, q / n); g.update(q / n, inp); } if (g.gun.optic.alt && g.gun.z > .95 && !this.toldZoom) { this.toldZoom = true; this.hud.message(this.tp ? $t('点放大镜按钮换倍率') : $t`开着镜按 ${this.kb ? I.keyName('sprint') : I.glyph(I.btnOf('sprint'))} 换倍率`, 2600); } const over = this.flushEvents(); this.vm.update(q, g, wrap180(g.view.yaw - y) / q, (g.view.pitch - p) / q); this.fx.update(q, g); this.slack = (this.slack || 0) + dt; if (this.fresh || !this.free) { this.hud.update(this.slack, g, this.run); if (this.tp) this.touch.paint(g); this.slack = 0; this.fresh = false; } this.draw(); if (over) this.finish(g.done);
    } else {
      this.menuInput(t, dt); this.bagTick?.(); this.film?.draw(dt); this.tick?.(); if (this.live) this.live(I.pad ? Math.hypot(I.ax[2], I.ax[3]) : 0);
      if (this.game && this.mode !== 'menu') { if (this.game.net && this.mode === 'pause') this.idle(dt); this.draw(); } else { this.demo.update(dt, IDLE); this.demo.ev.length = 0; this.vm.update(dt, null, 0, 0); this.draw(); }
    } I.lost = false; I.end(); return true;
  },
  draw() {
    if (Intro.on?.live) return;          // 在放开场动画，后面的画面看不见，不用画
    // 量刷新率时不画，但画面大小、页面或设置刚变过的要先画一次（seen 清空），免得还留着上一个画面
    const R = this.R, Z = this.size; if (this.pace.blind && this.seen === this.mode && R.w === Z[0] && R.h === Z[1]) return; this.seen = this.mode; R.resize(...Z); const S = this.S, g = this.mode === 'menu' ? null : this.game, a = 70 * fovScale(S.fov); const v = this.cam; if (g) { v.x = g.pl.x; v.y = g.pl.y + g.pl.eye - (calm.matches ? 0 : g.pl.land * 3) - this.vm.dip * 6; v.z = g.pl.z; v.yaw = g.view.yaw; v.pitch = g.view.pitch; v.roll = this.vm.roll; v.fov = vfov(lerp(a * (1 + .1 * smooth(0, 1, this.vm.wide)), g.gun.fov * fovScale(S.fov), g.gun.z)); } else { const t = this.t0 / 1000, m = calm.matches ? 0 : 1; v.x = 0; v.y = 74; v.z = 30; v.yaw = -4 + Math.sin(t * .07) * 5 * m; v.pitch = 2.5; v.roll = 0; v.fov = this.page === 'pix' && this.cat.pix === 'view' && !this.titled ? vfov(a) : 52; }
    g?.eyes(v); const f = this.fr; f.targets = !g ? this.demo.targets : g.net ? g.targets.concat(g.mates) : g.down?.win ? [g.down.foe, g.down.me] : g.targets; f.game = g; f.vm = g?.dead || g?.down ? null : g || this.gunIn ? this.vm : null; f.shift = g ? 0 : this.sx || 0; f.S = S; f.k = this.k; f.pull = g && this.hud.guide ? this.hud.pull : null; f.sway = g && this.hud.eye ? g.beat : null; f.stand = g ? this.stand : null; f.hot = g?.net && this.room ? this.R.carry.warm(this.R, g, this.room.P, this.room.me) : false; this.probe.begin(); this.R.draw(f); this.probe.end(); if (g?.net) { this.board.tags(g); this.hud.radar.place(g); }
  },

  // ── 启动 ──
  start() {
    const cv = this.cv = $('cv'); document.body.dataset.dev = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; this.input = new Input(this.S, cv); this.rate = new Rate(this.input); loadCaps(() => { if (UI.top === $('menu')) this.render(true); }); this.touch = new Touch(this.input); this.gyro = new Gyro(this.input); this.touch.mount($('touch')); this.sfx = new Sfx(this.S); this.cam = {}; this.fx = new Fx(); this.vm = new Viewmodel(); this.vm.mel.say = k => this.sfx.fx(k, 'shot', .6); this.vm.say = (k, v) => this.sfx.fx(k, 'shot', v); this.fr = { v: this.cam, fx: this.fx };
    setLang(this.S.lang); try { this.R = new Renderer(cv, !this.flat, this.S.scene, gl => { this.guess = guessGfx(gl); return this.gq; }, this.fast); } catch (e) { $('boot').textContent = $t('浏览器没有开启 WebGL2，画面出不来。请换新版 Chrome 或 Edge，或者在浏览器设置里打开硬件加速。'); $('boot').hidden = false; console.warn(e); return; }
    this.quick = this.fast; this.hook(cv); this.pump = new Pump(() => this.spin()); this.probe = new Probe(); this.probe.attach(this.R.gl);
    this.hud = new Hud(); this.voice = new Speaker(this.sfx); this.board = new Board(this.hud.root); this.maps3 = (disk.get('v') || []).map(m => ({ id: m?.id, ...vetArena(rawArena(m)).map })).filter(m => typeof m.id === 'string' && m.size); this.demo = new Game(this.S, { ...T_DEF, d: 0 }, cleanSpec({ ...SPEC0, time: 0, groups: [{ ...GROUP0, n: 3, ai: 'patrol', span: 9, wait: 1, pts: [[5, 13], [-7, 22], [13, 30]] }], boxes: [[13, 17, 2.4, 1.6, 1.2], [-4, 26, 2, 2, 1.2], [20, 24, 3, 1.4, 1.7]] }), 11); this.R.setCover(this.demo.cover); this.crew();
    $('cdone').onclick = () => { this.sfx.wake(); this.closeCtl(); }; $('menu').addEventListener('pointerdown', e => { if (this.ctl && e.target === $('menu')) this.closeCtl(); }); for (const [id, L] of [['tabs', TABS], ['ctabs', CTL]]) $(id).replaceChildren(...L.map(([k, , ic], i) => { const b = el('button'); if (ic) { b.className = 'rt' + (L[i - 1][2] ? '' : ' r0'); b.append(tIcon(ic), el('span')); } b.type = 'button'; b.dataset.t = k; b.setAttribute('role', 'tab'); b.hidden = k === 'tp' && !TOUCH; b.addEventListener('click', () => { this.sfx.wake(); this.sfx.fx('ok'); this.tab(k); }); return b; })); this.cloud = new Cloud(this.store); this.cloud.on(() => this.onCloud?.());
    this.input.onPad = () => { this.padState(); this.onPadChange?.(); this.hint(); }; this.input.onWheel = () => UI.sync(); this.input.onSteal = () => this.stolen(); this.input.onUnlock = () => { if (this.mode !== 'play' || !this.kb) return; if (this.entering) this.ready(); else this.pause(); }; this.cloud.onPull = () => this.renew();
    addEventListener('pointerdown', () => { this.tapped = !!this.actor && this.mode === 'play'; }); addEventListener('resize', () => { this.pace.reset(); this.pace.measure(performance.now() + 500); this.resize(); }); document.addEventListener('fullscreenchange', () => this.onFull()); { const b = $('home'); b.onclick = () => { this.sfx.wake(); this.sfx.fx('ok'); this.home(); }; UI.bind(b, () => { b.textContent = $t('主页'); b.title = $t('回到主页'); }); } { const b = $('fs'); b.onclick = () => { this.sfx.wake(); this.sfx.fx('ok'); this.toggleFull(); }; UI.bind(b, () => { b.textContent = this.full ? $t('退出全屏') : $t('全屏'); b.hidden = this.noFs; }); } for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'click']) addEventListener(k, () => { UI.held = k === 'pointerdown'; UI.hitAt = performance.now(); if (UI.held) this.sfx.wake(); }, true);
    // 点完再换样式，免得按下时布局一跳、点空
    // Safari 点按钮时不会给它焦点，而左边的列表是靠焦点来选的，所以补一下
    addEventListener('click', e => { this.sfx.wake(); const it = e.target.closest?.('.it'); if (it && document.activeElement !== it) it.focus({ preventScroll: true }); if (e.isTrusted && e.pointerType) this.toDev(e.pointerType === 'mouse' ? 'mouse' : 'touch'); }, true);
    // 另一个标签页存了东西，这边跟着更新
    addEventListener('storage', e => { const h = e.key === 'aim.h'; if (!h && e.key !== 'aim.m') return; let v = null; try { v = JSON.parse(e.newValue); } catch { return; } this.store.join(h ? v : null, h ? null : v); if (this.mode === 'menu' && !this.ed && UI.top === $('menu')) this.render(true); });
    // beforeunload：Edge 的手势会直接关掉网页或者后退；绑了 Ctrl 的，Ctrl+W 也会关掉。让浏览器先问一句。触屏对局中也问，免得一滑就没了
    addEventListener('keydown', e => this.key(e)); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.keep(); } else this.pace.measure(performance.now() + 500); }); addEventListener('blur', () => { if (this.mode !== 'play' || !this.kb) return; if (this.entering) setTimeout(() => { if (!document.hasFocus()) this.pause(null, true); }, 900); else this.pause(null, true); }); addEventListener('pagehide', () => this.keep()); addEventListener('beforeunload', e => { if (this.room) { e.preventDefault(); e.returnValue = ''; return; } if (this.mode !== 'play') return; if (this.tp) { e.preventDefault(); e.returnValue = ''; return; } if (!this.kb) return; const I = this.input, w = I.ctrl; if (!w && !(EDGE && I.uses('Mouse2') && !I.clean)) return; e.preventDefault(); e.returnValue = ''; setTimeout(() => (w ? this.pause() : this.stolen()), 250); }); document.addEventListener('focusin', e => { UI.soon(e.target); this.hint(); }); document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') UI.help(e.target.closest?.('.row') || UI.cur(), true); });
    this.words(); this.resize(); UI.stack.push($('menu')); $('menu')._back = null; this.tab('train'); $('boot').hidden = true; if (document.fonts?.load) document.fonts.load('700 84px "Barlow Condensed"', '0123456789').then(() => this.R.atlas()).catch(() => {}); this.pace.measure(performance.now() + 250); requestAnimationFrame(x => this.loop(x)); this.cloud.start(); Stay.start();
    // 手的网格、手套的贴图、五种体型的人，趁开始画面空着的时候先算好，第一次开打就不用等
    const warm = () => { if (this.mode === 'menu') { this.arm(); this.R.skin(); } }; const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 60)), men = BODIES.flatMap(b => [[b, false], [b, true]]), dress = () => { const m = men.shift(); if (!m) return; suitOf(...m); idle(dress); }; setTimeout(() => idle(() => { warm(); idle(dress); }), 1200);
  },
  key(e) {
    if (this.mode === 'play') return; if (Intro.on && !e.altKey && !e.ctrlKey && !e.metaKey) { if (/^(.|Enter|Escape|Tab|Backspace|Arrow\w+|Process)$/.test(e.key)) { e.preventDefault(); if (!e.repeat) { this.toDev('kb'); this.sfx.wake(); Intro.end(false); } } return; } const t = e.target, typing = t.tagName === 'TEXTAREA' || t.tagName === 'INPUT', D = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    // 正在改键：按什么就是什么，Esc 是取消
    if (this.grabKey) { e.preventDefault(); this.heldKey = e.code; if (e.code === 'Escape') this.back(); else if (!e.repeat) this.grabKey(e.code); return; } if (e.repeat && e.code === this.heldKey) return e.preventDefault(); this.heldKey = '';          // 刚绑好、还没松手的键不会在菜单里乱动
    if (typing) { if (e.key === 'Escape') { t.blur(); e.preventDefault(); } return; } if (e.altKey && e.key === 'Enter' && !this.grab && !this.cal) { e.preventDefault(); if (!e.repeat) this.toggleFull(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; if (!e.repeat && this.S.keys.bag.includes(e.code) && (this.bagAt ? UI.top === $('bag') : this.mode === 'pause' && e.code !== 'Tab')) { e.preventDefault(); this.toDev('kb'); if (this.bagAt) this.closeBag(); else this.openBag(); return; } if (UI.top === $('title')) return this.titleKey(e); if (this.grab || this.cal) { if (e.key === 'Escape') this.back(); return; } if (D) { this.toDev('kb'); UI.dir(D, e.repeat ? 12 : 0); e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { if (UI.cur()) { e.preventDefault(); if (e.repeat) return; this.toDev('kb'); this.sfx.wake(); UI.act(); } } else if (e.key === 'Escape') { this.back(); e.preventDefault(); } else if (e.key === 'q' || e.key === 'e') { this.turn(e.key === 'q' ? -1 : 1); }
  },
  // 开始画面上：Esc 进菜单，Tab 和回车照常选按钮，功能键不管，其余的键都算开始
  titleKey(e) {
    const k = e.key; if (e.repeat || document.activeElement?.closest('claude-share') || !(k.length === 1 || /^(Enter|Escape|Arrow\w+|Process)$/.test(k))) return; e.preventDefault(); this.toDev('kb'); const c = (k === 'Enter' || k === ' ') && UI.cur(); if (c && c.dataset.k !== 'start') return c.click(); this.sfx.wake(); this.sfx.fx('ok'); if (k === 'Escape') this.first(() => this.toMenu()); else this.first(() => this.go());
  },
};
const IDLE = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: false };
Object.assign(App, Match, Bag, { Intro, UI, Pages, Panels, BENCH, Room, Ref, ARENAS, vetArena, Rival, SAMPLES, GLOVES, paintGlove, sensName, mouseName, mouseCm, mouseZoom, OPTICS, resolveSens, parseCfg, packSpec, unpackCode, cleanSpec, packSet, unpackSet, S_DEF, STAY, forge, MODELS, LOCK, gripsOf, vetSkin, KILLS, hex, AMMO, CROSS0, WEAPONS, optsOf });          // 给自动测试用
window.__AIM__ = App;
// 页面更新后接着用：设置和成绩已经存好，只需要回到原来的标签页和没保存的项目
const boot = d => { App.start(); if (!App.R) return; App.meet(); const t = d?.tab === 'sens' || TABS.some(q => q[0] === tabOf(d?.tab)); if (t) App.tab(d.tab); const inv = cleanCode(/room=([\w-]+)/.exec(location.hash)?.[1]); if (inv && (canLink() || App.srv)) { App.title(); App.leaveTitle(); $('menu').hidden = false; App.invite = inv; App.tab('vs'); App.invited(inv); return; } if (App.reopen(d?.ed || disk.get('d'))) return; if (t) App.ask(); else App.title(); }; const hot = window.claude?.hot;
hot?.snapshot?.(() => { App.keep(); return { tab: App.titled ? '' : App.page, ed: App.ed?.draft || null }; }); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
