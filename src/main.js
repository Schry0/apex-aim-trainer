// ───────────────────────── 主程序：状态、主循环、开局与结算 ─────────────────────────
const App = {
  store: new Store(), mode: 'menu', page: 'train', game: null, run: null, ed: null, live: null, tick: null, grab: null, cal: null, fps: 60,
  get S() { return this.store.S; }, get T() { return this.store.T; },
  okBtn() { return this.input.kind === 'ns' ? 1 : 0; }, noBtn() { return this.input.kind === 'ns' ? 0 : 1; },
  // ── 当前选中的训练：算出项目数据、成绩分组键、说明文字 ──
  selected() {
    const T = this.T, b = BID[T.id] || BID.track; let spec, id, name, desc, src; if (T.map) { const m = this.store.maps[T.map], d = SAMPLES.find(s => s.id === T.map); if (m && !m.del) { spec = m.spec; id = 'm:' + T.map; src = m.rev; } else if (d) { spec = d; id = T.map; } else T.map = ''; }
    if (!spec) { spec = cleanSpec({ ...SPEC0, ...b.make({ ...T, d: T.dist[b.id] }), name: b.n }); id = b.id; name = b.n; desc = b.d; } else { name = spec.name; desc = spec.desc; }
    const w = WBYID[spec.weapon || T.weapon], o = this.fitOptic(w, spec.optic >= 0 ? spec.optic : T.optic), lvl = spec.lvl >= 0 ? spec.lvl : T.lvl, has = k => !T.map && b.opts.includes(k);
    const cfg = [!T.map && b.dist && `${T.dist[b.id]} 米`, has('diff') && DIFF[T.diff].n, has('shield') && SHIELDS[T.shield].n, spec.time ? `${spec.time} 秒` : '', `${w.s} ${o.s}`].filter(Boolean).join(' · ');
    const key = [id, src || '', !T.map && b.dist ? T.dist[b.id] : '', has('diff') ? T.diff : '', has('shield') ? T.shield : '', spec.time, has('fire') ? +T.fireback : '', w.id, o.id, lvl, +(T.infinite || spec.inf)].join('|'); return { id, spec, name, desc, cfg, key, b: T.map ? null : b };
  },
  fitOptic(w, i) { const a = CLS[w.c].opt; return OPTICS[a.includes(i) ? i : Math.min(i, a.at(-1))]; },
  optic() { const q = this.selected().spec; return this.fitOptic(WBYID[q.weapon || this.T.weapon], q.optic >= 0 ? q.optic : this.T.optic); },
  changed() { this.store.saveS(); this.resens(); },
  // 一局里换了灵敏度：还没开枪就按新的记成绩，开过枪这一局就不参与对比
  resens() { const r = this.run, g = this.game; if (!r || !g || g.over || this.mode === 'menu') return; const q = this.sig(); if (r.sig === q) return; r.sig = q; if (g.st.shots) r.mixed = true; else r.sens = sensName(this.S, g.slots[0].optic); },
  sig() { return this.game.slots.map(q => sensName(this.S, q.optic)).join('|'); },

  // ── 开始画面：打开网页先看到它，按任意键就开局；Y、Esc 或“更多训练和设置”进菜单 ──
  get titled() { return !$('title').hidden; },
  title() { $('menu').hidden = true; Panels.title(); UI.open($('title'), null); this.hint(); this.layout(); },
  go() { const I = this.input; if (!I.pad && document.body.dataset.dev !== 'touch') { this.kbOk = true; I.dev = 'kb'; } this.play(); },
  leaveTitle() { UI.close($('title')); $('title').replaceChildren(); },
  toMenu() { if (!this.titled) return; $('menu').hidden = false; this.leaveTitle(); this.render(); this.ask(); },
  // 第一次进菜单时问一次平时用的灵敏度
  ask() { if (!this.S.welcomed) Panels.welcome(); },

  // ── 菜单 ──
  tab(k) { if (k === 'sens' && !this.S.welcomed) { this.S.welcomed = true; this.store.saveS(); } this.page = k; $('tabs').querySelectorAll('button').forEach(b => { const on = b.dataset.t === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); this.render(); },
  render(keep) {
    if (this.ed) return; const p = $('page'), a = document.activeElement, k = keep && a?.dataset?.k, y = keep ? [...p.children].map(c => c.scrollTop) : [], top = keep ? p.scrollTop : 0; this.live = this.tick = this.onPadChange = this.onCloud = null; p.replaceChildren(); Pages[this.page](p); const h = el('div', 'help'), dock = p.querySelector('.side, .show'); h.hidden = true; h.dock = dock; (dock || p).append(h);
    if (keep) { [...p.children].forEach((c, i) => { c.scrollTop = y[i] || 0; }); p.scrollTop = top; } else p.scrollTop = 0; UI.sync(); if (UI.top === $('menu')) { const n = k && [...p.querySelectorAll('.f')].find(e => e.dataset.k === k); if (n) UI.focus(n); else UI.focus(p.querySelector('[data-first]') || p.querySelector('.f')); } this.hint(); this.layout();
  },
  hint() {
    if (this.titled) Panels.titleText(); const menu = UI.top === $('menu'), tabs = menu || (this.ed && UI.top === this.ed.root), dev = document.body.dataset.dev, ok = this.okBtn(), no = this.noBtn(); if (this.ed?.on) return UI.hints([['左摇杆', '移动光标'], [ok, '放下 / 拿起'], [2, '删除'], [3, this.ed.tool === 'pt' ? '换成掩体' : '换成点位'], [[4, 5], '缩放'], [no, '完成']]);
    if (dev === 'pad') UI.hints([[ok, UI.cur()?._once || UI.cur()?.dataset.k?.startsWith('wi:') ? '开始' : '确定'], [no, '返回'], UI.cols().length > 1 && [3, '换一栏'], tabs && [[4, 5], this.ed ? '切换分类' : '切换页面'], menu && [9, '开始训练']].filter(Boolean)); else UI.hints([['方向键', '移动'], ['回车', '确定'], ['Esc', '返回'], tabs && [['Q', 'E'], this.ed ? '切换分类' : '切换页面']].filter(Boolean));
  },
  back() { const t = UI.top; if (t && t !== $('menu')) return t._back?.(); const c = UI.cur(), on = $('page').querySelector('.it.on'); this.sfx.fx('back'); if (on && c !== on) UI.focus(on); else if (this.page !== 'train') this.tab('train'); },
  turn(s) { if (this.ed && UI.top === this.ed.root) { const L = ['rule', 'tgt', 'map']; this.ed.tab = L[(L.indexOf(this.ed.tab) + s + 3) % 3]; this.ed.build(true); return; } if (UI.top !== $('menu')) return; const i = TABS.findIndex(t => t[0] === this.page); this.sfx.fx('move'); this.tab(TABS[(i + s + TABS.length) % TABS.length][0]); },
  // 枪的展示位置跟着版面走
  showGun(on) { this.gunOn = on; this.vm.show = on; if (on) this.preview(); this.layout(); },
  preview() { if (this.mode !== 'menu') return; const s = this.selected().spec; this.R.setGun(WBYID[s.weapon || this.T.weapon], this.optic(), false); this.gunKey = null; },
  layout() { const T = this.titled, a = T ? $('title').querySelector('.t-gun') : $('page').querySelector('.show'); this.gunIn = T || (this.gunOn && innerWidth >= 1100); if (this.gunIn && a) { const r = a.getBoundingClientRect(), w = a.querySelector('.wpn')?.getBoundingClientRect(), h = Math.max(120, (w ? w.top : r.bottom) - r.top); this.sx = ((r.left + r.width / 2) / innerWidth - .5) * 2; this.vm.lift = -((r.top + h / 2) / innerHeight - .5) * 2; this.vm.fit = Math.min(r.width, 2.2 * h) / innerHeight * .94; } else this.sx = 0; },
  resize() { const d = Math.min(2, devicePixelRatio || 1) * this.S.scale / 100, w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d)); this.R?.resize(w, h); this.k = clamp(Math.min(innerWidth / 1500, innerHeight / 850), .6, 2.4) * d; document.documentElement.style.setProperty('--h', clamp(Math.min(innerHeight * .0195, innerWidth * .018), 13, 30) + 'px'); this.layout(); this.ed?.draw(); },
  async fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { UI.toast('当前窗口不允许全屏，可以按 F11'); } },
  // 离开页面前把没写完的都存下
  keep() { disk.set('d', this.ed?.draft || null); this.store.flush(); },
  reopen(d) {
    if (!d || typeof d !== 'object' || !d.s || typeof d.s !== 'object' || !this.S.welcomed) return false; const m = typeof d.id === 'string' && this.store.maps[d.id]; this.tab('work'); this.edit(cleanSpec(d.s), m && !m.del ? d.id : null); const e = this.ed; e.dirty = true; e.s0 = ''; if (['tgt', 'map'].includes(d.tab)) { e.tab = d.tab; e.build(true); } UI.toast('接着编辑上次没保存的项目'); return true;
  },
  edit(spec, id) { this.sfx.wake(); this.ed = new Editor(spec, id); this.ed.open(); this.hint(); },

  // ── 对局 ──
  play(back = 'menu') { const s = this.selected(); this.begin({ ...s, back }); },
  playSpec(r, back = 'menu') { if (!r) return; if (back !== 'edit' && !r.net) { this.T.map = r.key; this.changed(); return this.play(back); } const s = r.spec, w = WBYID[s.weapon || this.T.weapon], o = this.fitOptic(w, s.optic >= 0 ? s.optic : this.T.optic); this.begin({ id: 'x', spec: s, name: s.name, desc: s.desc, cfg: `${s.time ? s.time + ' 秒 · ' : ''}${w.s} ${o.s}`, key: r.net ? ['n', r.net.k, r.net.t, w.id, o.id, s.lvl >= 0 ? s.lvl : this.T.lvl].join('|') : '', back }); },
  begin(run) {
    this.sfx.wake(); const I = this.input; if (!I.pad && I.dev !== 'kb' && !this.kbOk) { this.want = { run, d: UI.dialog(I.blockedPads ? '这个页面读不到手柄' : '没有检测到手柄', el('p', '', I.blockedPads ? '当前窗口不让网页读手柄，聊天旁边的预览窗口常见这种情况。在浏览器的新标签页里打开这个页面的链接，手柄就能用。也可以先用键盘鼠标玩，那样没有目标补偿。' : '连上手柄，按一下手柄上任意一个键就开始。也可以先用键盘鼠标玩，那样没有目标补偿。'), [{ n: '用键盘鼠标玩', f: () => { this.kbOk = true; this.input.dev = 'kb'; this.begin(run); } }, { n: '返回' }]) }; return; }
    this.run = { ...run, T: structuredClone(this.T), mixed: false }; this.launch();
  },
  launch() {
    const r = this.run; this.leaveTitle(); UI.close($('panel')); $('panel').hidden = true; this.game = new Game(this.S, r.T, r.spec, this.seed); r.sens = sensName(this.S, this.game.gun.optic); r.sig = this.sig(); r.mixed = false; this.R.setCover(this.game.cover); this.fx.reset(); this.vm.show = false; this.gunKey = null; this.gunChanged(); this.sfx.prepare(this.game.slots.map(g => g.w.id)); $('menu').hidden = true; if (this.ed) this.ed.root.hidden = true; $('hud').hidden = false; this.hud.start(r); this.input.clear(); this.input.was.fill(1); this.hold = true; this.mode = 'play'; this.input.playing = true; document.body.classList.add('playing'); document.activeElement?.blur(); this.lock();
  },
  lock() { if (this.input.dev === 'pad' || (this.input.pad && this.input.dev !== 'kb')) return; try { const p = this.cv.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => { try { this.cv.requestPointerLock()?.catch?.(() => {}); } catch { /* 不允许锁定 */ } }); } catch { /* 不允许锁定 */ } },
  gunChanged() { const g = this.game.gun, k = g.w.id + g.optic.id; if (k !== this.gunKey) { this.gunKey = k; this.R.setGun(g.w, g.optic, true); } },
  pause(why) { if (this.mode !== 'play') return; this.mode = 'pause'; this.input.playing = false; document.body.classList.remove('playing'); if (document.pointerLockElement) document.exitPointerLock(); Panels.pause(why); this.hint(); },
  resume() { if (this.mode !== 'pause') return; UI.close($('panel')); $('panel').hidden = true; this.game.count = this.game.elapsed > 0 && (this.run.spec.time || this.run.spec.goal) ? 1 : this.game.count; this.input.clear(); this.input.was.fill(1); this.hold = true; this.mode = 'play'; this.input.playing = true; document.body.classList.add('playing'); document.activeElement?.blur(); this.hud.start(this.run); this.lock(); },
  restart() { this.run.T = structuredClone(this.T); if (!this.run.key && this.run.back !== 'edit') { this.quit(); return; } if (this.run.b || this.run.id !== 'x') { const s = this.selected(); if (s.id === this.run.id) Object.assign(this.run, s); } this.launch(); },
  finish(done) {
    const g = this.game, r = this.run; if (!g.over) g.finish(false); this.flushEvents(); const ok = r.key && !(this.hud.bot) && ((done && (r.spec.time || r.spec.goal)) || (r.id === 'recoil' && g.st.shots >= 20)); let rec = null, old = null;
    if (ok) { const st = g.st, pc = (a, b) => (b ? Math.round(1000 * a / b) / 10 : 0); rec = { t: Date.now(), k: r.key, n: r.name, c: r.cfg, v: g.score(), m: r.spec.score, s: r.mixed ? MIXED : r.sens, w: g.gun.w.id, a: pc(st.hits, st.shots), h: pc(st.heads, st.hits), o: pc(st.onT, st.aimT), p: this.input.dev === 'pad' ? 1 : 0 }; old = this.store.add(rec); }
    this.mode = 'result'; this.input.playing = false; document.body.classList.remove('playing'); if (document.pointerLockElement) document.exitPointerLock(); $('hud').hidden = true; Panels.result({ rec, old }); this.hint();
  },
  quit(silent) { const r = this.run; UI.close($('panel')); $('panel').hidden = true; $('hud').hidden = true; this.mode = 'menu'; this.input.playing = false; document.body.classList.remove('playing'); if (document.pointerLockElement) document.exitPointerLock(); this.game = null; this.fx.reset(); $('menu').hidden = false; this.R.setCover(this.demo.cover); if (r?.back === 'edit' && this.ed) { this.ed.root.hidden = false; this.ed.draw(); UI.first(); } else if (!silent) { if (r?.back === 'sens') this.tab('sens'); else this.render(true); } this.run = null; this.hint(); if (!silent && r?.back !== 'edit') this.ask(); },
  // 对局中用方向键实时调灵敏度
  bump(s) {
    const S = this.S, o = this.game.gun.optic, k = o.key, d = () => `${Math.round(resolveSens(S, o).ads[0] * 10) / 10}°/秒`; let t; if (S.sensMode === 'bug') { const a = S.bugMul[S.bugBase - 1], v0 = a[k], v = Math.round(clamp(v0 + s * MUL.step, MUL.min, MUL.max) * 10) / 10; S.bugSplit ? (a[k] = v) : a.fill(v); t = `4${S.bugBase}bug ${S.bugSplit ? o.s + ' ' : ''}${mulText(v0)} → ${mulText(v)}（${d()}）`; }
    else if (S.sensMode === 'alc') { const a = S.alc, y = a.aYaw, p = a.aPitch; a.aYaw = clamp(y + s * 5, 0, 500); a.aPitch = clamp(p + s * 5, 0, 500); t = `ADS ${y}/${p} → ${a.aYaw}/${a.aPitch}`; } else { const v0 = S.perOptic ? S.adsLv[k] : S.ads, v = clamp(v0 + s, 1, 8); if (S.perOptic) S.adsLv[k] = v; else S.ads = v; t = `瞄准镜灵敏度 ${v0} → ${v}（${d()}）`; } this.changed(); this.hud.message(t); this.sfx.fx('move');
  },
  turnOptic(s) { const g = this.game, sp = this.run.spec, q = g.gun, a = q.cls.opt; if (sp.optic >= 0) return this.hud.message('这个项目固定了瞄具'); const i = OPTICS.indexOf(q.optic), n = a[(a.indexOf(i) + s + a.length) % a.length], o = g.setOptic(n); this.T[g.cur ? 'optic2' : 'optic'] = n; this.resens(); if (g.st.shots) this.run.mixed = true; else { const q = this.selected(); if (q.id === this.run.id) { this.run.key = q.key; this.run.cfg = q.cfg; } } this.store.saveS(); this.gunChanged(); this.hud.message(`${o.n} · ${sensName(this.S, o)}`); this.sfx.fx('move'); },
  flushEvents() {
    const g = this.game, S = this.S; for (const e of g.ev) {
      this.fx.event(e, g, S); this.sfx.event(e, g); this.hud.event(e);
      if (e.k === 'shot') { this.vm.shot(e.w, e.ads, Math.random); const h = clamp(e.w.b * (e.w.pel ? e.w.pel.p.length : 1) / 60, .18, 1); this.input.rumble(h, h * .8, 28 + h * 60); } else if (e.k === 'draw') this.gunChanged(); else if (e.k === 'hurt') this.input.rumble(.5, .7, 90); else if (e.k === 'hit' && e.kill) this.input.rumble(.3, .5, 70); else if (e.k === 'land') this.input.rumble(.2, .1, 50);
    } const over = g.ev.some(e => e.k === 'over'); g.ev.length = 0; return over;
  },
  toDev(d) { if (document.body.dataset.dev !== d) { document.body.dataset.dev = d; this.hint(); } },
  menuInput(t, dt) {
    const I = this.input, b = I.pad ? I.anyHit : false; if (I.nav.length || b) { this.toDev('pad'); if (b) this.sfx.wake(); } if (this.grab) { for (let i = 0; i < 17; i++) if (I.hit(i)) { this.grab(i); break; } return; } if (this.cal) return this.cal(); if (this.ed?.on) return this.ed.pad(dt);
    if (b && this.want) { const { run, d } = this.want; this.want = null; if (UI.top === d.dlg) { d.shut(); return this.begin(run); } }
    if (UI.top === $('title')) { if (b) { this.sfx.fx('ok'); if (I.hit(3)) this.toMenu(); else this.go(); } return; }
    const ry = I.pad ? I.ax[3] : 0; if (Math.abs(ry) > .3 && !this.live && !this.tick) { const b = UI.scroller(); if (b) b.scrollTop += (ry - Math.sign(ry) * .3) * 1700 * dt; }
    for (const [d, n] of I.nav) UI.dir(d, n); if (I.hit(this.okBtn())) UI.act(); if (I.hit(this.noBtn())) this.back(); if (I.hit(3) && UI.jump()) this.sfx.fx('move'); if (I.hit(4)) this.turn(-1); if (I.hit(5)) this.turn(1); if (I.hit(9)) { if (this.mode === 'pause') this.resume(); else if (this.mode === 'menu' && UI.top === $('menu')) this.play(); else if (this.mode === 'result') this.restart(); }
  },
  padState() { const I = this.input, n = $('padst'); n.className = I.pad ? 'on' : ''; const t = I.pad ? PADNAME[I.kind] + ' 已连接' : I.blockedPads ? '这个窗口读不到手柄' : '没有手柄，按任意键连接'; n.replaceChildren(el('span', '', t)); n.title = t; n.setAttribute('aria-label', t); $('glb').textContent = I.glyph(4); $('grb').textContent = I.glyph(5); if (this.titled) Panels.titleText(); },

  frame(t) {
    requestAnimationFrame(x => this.frame(x)); const dt = clamp((t - (this.t0 ?? t)) / 1000, 0, .1); this.t0 = t; if (!dt) return; const I = this.input; I.poll(t); if (I.blockedPads !== this.wasBlocked) { this.wasBlocked = I.blockedPads; this.padState(); this.onPadChange?.(); }
    if (this.mode === 'play') {
      const g = this.game; if (I.hit(9) || I.khit.has('Escape') || I.khit.has('KeyP')) { I.end(); return this.pause(); } if (I.lost || (!I.pad && I.dev === 'pad')) { I.lost = false; I.end(); return this.pause('手柄断开了'); }
      if (this.sfx.muted && I.anyHit) this.sfx.wake(); const inp = I.frame(); if (this.hold) { if (!I.on[I.btnOf('fire')] && !I.on[0]) this.hold = false; inp.fire = false; }          // 开局时按着的确定键不算开火
      const y = g.view.yaw, p = g.view.pitch; if (this.bot) this.bot(inp, g, dt); if (I.pressed('mulUp')) this.bump(1); if (I.pressed('mulDn')) this.bump(-1); if (I.pressed('opUp')) this.turnOptic(1); if (I.pressed('opDn')) this.turnOptic(-1); g.update(dt, inp); const over = this.flushEvents(); this.vm.update(dt, g, wrap180(g.view.yaw - y) / dt, (g.view.pitch - p) / dt); this.fx.update(dt); this.hud.update(dt, g, this.run); this.draw(); if (over) this.finish(g.done);
    } else {
      this.menuInput(t, dt); this.tick?.(); if (this.live) this.live(I.pad ? Math.hypot(I.ax[2], I.ax[3]) : 0);
      if (this.game && this.mode !== 'menu') this.draw(); else { this.demo.update(dt, IDLE); this.demo.ev.length = 0; this.vm.update(dt, null, 0, 0); this.draw(); }
    } I.lost = false; I.end();
  },
  draw() {
    const S = this.S, g = this.mode === 'menu' ? null : this.game, a = 70 * fovScale(S.fov); const v = this.cam; if (g) { v.x = g.pl.x; v.y = g.pl.y + g.pl.eye - g.pl.land * 3; v.z = g.pl.z; v.yaw = g.view.yaw; v.pitch = g.view.pitch; v.roll = 0; v.fov = vfov(lerp(a, g.gun.fov * fovScale(S.fov), g.gun.z)); } else { const t = this.t0 / 1000, m = calm.matches ? 0 : 1; v.x = 0; v.y = 74; v.z = 30; v.yaw = -4 + Math.sin(t * .07) * 5 * m; v.pitch = 2.5; v.roll = 0; v.fov = 52; }
    const f = this.fr; f.targets = g ? g.targets : this.demo.targets; f.game = g; f.vm = g || this.gunIn ? this.vm : null; f.shift = g ? 0 : this.sx || 0; f.S = S; f.k = this.k; f.pull = g && this.hud.guide ? this.hud.pull : null; this.R.draw(f);
  },

  // ── 启动 ──
  start() {
    const cv = this.cv = $('cv'); document.body.dataset.dev = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; this.input = new Input(this.S, cv); this.sfx = new Sfx(this.S); this.cam = {}; this.fx = new Fx(); this.vm = new Viewmodel(); if (calm.matches) this.vm.calm = true; this.fr = { v: this.cam, fx: this.fx };
    try { this.R = new Renderer(cv); } catch (e) { $('boot').textContent = '浏览器没有开启 WebGL2，画面出不来。请换新版 Chrome 或 Edge，或者在浏览器设置里打开硬件加速。'; $('boot').hidden = false; console.warn(e); return; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.pause('画面中断了'); }); cv.addEventListener('webglcontextrestored', () => { this.R = new Renderer(cv); this.resize(); if (this.game && this.mode !== 'menu') { this.R.setCover(this.game.cover); this.gunKey = null; this.gunChanged(); } else { this.R.setCover(this.demo.cover); this.preview(); } });
    this.hud = new Hud(); this.demo = new Game(this.S, { ...T_DEF, d: 0 }, cleanSpec({ ...SPEC0, time: 0, groups: [{ ...GROUP0, n: 3, ai: 'patrol', span: 9, wait: 1, pts: [[5, 13], [-7, 22], [13, 30]] }], boxes: [[13, 17, 2.4, 1.6, 1.2], [-4, 26, 2, 2, 1.2], [20, 24, 3, 1.4, 1.7]] }), 11); this.R.setCover(this.demo.cover);
    $('tabs').replaceChildren(...TABS.map(([k, n]) => { const b = el('button', '', n); b.type = 'button'; b.dataset.t = k; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { this.sfx.wake(); this.sfx.fx('ok'); this.tab(k); }); return b; })); this.cloud = new Cloud(this.store); this.cloud.on(() => this.onCloud?.());
    this.input.onPad = () => { this.padState(); this.onPadChange?.(); this.hint(); }; this.input.onUnlock = () => { if (this.mode === 'play' && this.input.dev === 'kb') this.pause(); }; this.cloud.onPull = () => { this.sfx.mix(); this.resize(); this.resens(); if (this.mode === 'menu' && !this.ed) this.render(true); };
    addEventListener('resize', () => this.resize()); addEventListener('pointerdown', () => this.sfx.wake(), true); 
    // 点完再换样式，免得按下时布局一跳、点空
    addEventListener('click', e => { this.sfx.wake(); if (e.isTrusted && e.pointerType) this.toDev(e.pointerType === 'mouse' ? 'mouse' : 'touch'); }, true);
    // 用手柄玩又没声音时，点一下只为了让浏览器放声音，不抢走控制权
    cv.addEventListener('mousedown', () => { if (this.mode === 'play' && !this.input.locked && !(this.input.dev === 'pad' && this.sfx.muted)) { this.input.dev = 'kb'; this.lock(); } });
    // 另一个标签页存了东西，这边跟着更新
    addEventListener('storage', e => { const h = e.key === 'aim.h'; if (!h && e.key !== 'aim.m') return; let v = null; try { v = JSON.parse(e.newValue); } catch { return; } this.store.join(h ? v : null, h ? null : v); if (this.mode === 'menu' && !this.ed && UI.top === $('menu')) this.render(true); });
    addEventListener('keydown', e => this.key(e)); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.keep(); } }); addEventListener('blur', () => { if (this.mode === 'play' && this.input.dev === 'kb') this.pause(); }); addEventListener('pagehide', () => this.keep()); document.addEventListener('focusin', e => { UI.help(e.target); this.hint(); }); document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') UI.help(e.target.closest?.('.row') || UI.cur(), true); });
    this.padState(); this.resize(); UI.stack.push($('menu')); $('menu')._back = null; this.tab('train'); $('boot').hidden = true; if (document.fonts?.load) document.fonts.load('700 84px "Barlow Condensed"', '0123456789').then(() => this.R.atlas()).catch(() => {}); requestAnimationFrame(x => this.frame(x)); this.cloud.start();
  },
  key(e) {
    if (this.mode === 'play') return; const t = e.target, typing = t.tagName === 'TEXTAREA' || t.tagName === 'INPUT', D = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (typing) { if (e.key === 'Escape') { t.blur(); e.preventDefault(); } return; } if (e.metaKey || e.ctrlKey || e.altKey) return; if (UI.top === $('title')) return this.titleKey(e); if (this.grab || this.cal) { if (e.key === 'Escape') this.back(); return; } if (D) { this.toDev('kb'); UI.dir(D, e.repeat ? 12 : 0); e.preventDefault(); } else if (e.key === 'Enter' || e.key === ' ') { if (UI.cur()) { this.toDev('kb'); this.sfx.wake(); UI.act(); e.preventDefault(); } } else if (e.key === 'Escape') { this.back(); e.preventDefault(); } else if (e.key === 'q' || e.key === 'e') { this.turn(e.key === 'q' ? -1 : 1); }
  },
  // 开始画面上：Esc 进菜单，Tab 和回车照常选按钮，功能键不管，其余的键都算开始
  titleKey(e) {
    const k = e.key; if (e.repeat || document.activeElement?.closest('claude-share') || !(k.length === 1 || /^(Enter|Escape|Arrow\w+|Process)$/.test(k))) return; e.preventDefault(); this.toDev('kb'); this.sfx.wake(); this.sfx.fx('ok'); if (k === 'Escape' || ((k === 'Enter' || k === ' ') && UI.cur()?.dataset.k === 'menu')) this.toMenu(); else this.go();
  },
};
const IDLE = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: false };
Object.assign(App, { UI, Pages, Panels, SAMPLES, sensName, resolveSens, parseCfg, packSpec, unpackCode, cleanSpec });          // 给自动测试用
window.__AIM__ = App;
// 页面更新后接着用：设置和成绩已经存好，只需要回到原来的标签页和没保存的项目
const boot = d => { App.start(); if (!App.R) return; const t = TABS.some(q => q[0] === d?.tab); if (t) App.tab(d.tab); if (App.reopen(d?.ed || disk.get('d'))) return; if (t) App.ask(); else App.title(); }; const hot = window.claude?.hot;
hot?.snapshot?.(() => { App.keep(); return { tab: App.titled ? '' : App.page, ed: App.ed?.draft || null }; }); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
