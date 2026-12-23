// ───────────────────────── 页面：训练、灵敏度、手柄、设置、成绩、暂停、结算 ─────────────────────────
const TABS = [['train', '训练'], ['work', '创意工坊'], ['sens', '灵敏度'], ['aim', '辅助瞄准'], ['pad', '手柄'], ['heir', '传家宝'], ['hand', '手套'], ['set', '设置'], ['rec', '成绩']];
const bug = (o, k) => ({ get: () => o()[k], set: v => { o()[k] = v; App.changed(); } });
const MIXED = '中途改过';                                                    // 一局里换过灵敏度，不参与对比
const deg = v => $t`${Math.round(v * 10) / 10}°/秒`;
// 推满横转一圈要多久：基础转速立刻生效，额外转速先等延迟再线性升满
const spinTime = q => { const [y, , e, , t, d] = q; return (360 + e * (d + t / 2)) / Math.max(1, y + e); };
// 一句话说清现在的手感：手柄说开镜转速，键鼠说转一圈要移动多远
const cm = v => $t`${v < 100 ? Math.round(v * 10) / 10 : Math.round(v)} 厘米`, feel = (o, pre) => { const d = deg(resolveSens(App.S, o).ads[0]); return App.kb ? $t`转一圈 ${cm(mouseCm(App.S))}（${App.S.dpi} DPI）` : pre ? $t`${pre}开镜 ${d}` : $t`开镜 ${d}`; };
// 成绩的单位；成绩的名字：自带项目跟着语言走，玩家自己的项目原样显示
const unitOf = m => (m.pct ? '%' : m.low ? ' ' + $t('秒') : ''), recName = r => (/^(m:|n\|)/.test(r.k) ? r.n : $t(r.n));
const fsBtn = cls => { const b = UI.btn('', () => App.toggleFull(), cls, { k: 'full' }); return UI.bind(b, () => { b.textContent = App.full ? $t('退出全屏') : $t('全屏'); }); };
const byKey = i => OPTICS.find(o => o.key === i && o.id !== 'iron');
// 嵌在别的网页里不让全屏时，请玩家改开这个网址
const SITE = 'https://schry0.github.io/apex-aim-trainer/';
const Pages = {
  // ── 训练 ──
  train(p) {
    const list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show'); const T = App.T;
    const it = (key, n, sub, on, pick) => { const b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', n), sub && el('small', '', sub)); b.type = 'button'; b.dataset.k = 'it:' + key; if (on) b.dataset.first = ''; b._once = true; b._act = () => App.play(); b.addEventListener('focus', () => { if (b.classList.contains('on')) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; pick(); App.changed(); fill(); }); b.addEventListener('dblclick', () => App.play()); return b; };
    for (const b of BUILTIN) list.append(it(b.id, $t(b.n), '', !T.map && T.id === b.id, () => { T.id = b.id; T.map = ''; }));
    const mine = App.store.mine; if (mine.length) list.append(el('h3', '', $t('我的项目'))); for (const m of mine) list.append(it(m.id, nameOf(m.spec), '', T.map === m.id, () => { T.map = m.id; }));
    const demo = SAMPLES.find(s => s.id === T.map); if (demo) list.append(el('h3', '', $t('工坊示例')), it(demo.id, nameOf(demo), '', true, () => { T.map = demo.id; }));
    const fill = () => {
      const s = App.selected(), sp = s.spec, b = s.b, has = k => b?.opts.includes(k), R = []; const wl = () => App.selected().spec;
      if (!sp.weapon) R.push(Pages.weapon($t('武器'), 'weapon', b?.guns), Pages.optic($t('瞄具'), 'weapon', 'optic', sp), Pages.weapon($t('副武器'), 'weapon2')); else R.push(Pages.fixed($t('武器'), $t`${$t(WBYID[sp.weapon].n)}（项目指定）`));
      if (sp.weapon && sp.optic < 0) R.push(Pages.optic($t('瞄具'), null, 'optic', sp));
      if (b?.dist) R.push(UI.range($t('距离'), { min: b.dist[0], max: b.dist[1], step: 1, get: () => T.dist[b.id], set: v => { T.dist[b.id] = v; App.changed(); }, fmt: v => $t`${v} 米` }));
      if (has('diff')) R.push(UI.pick($t('靶子难度'), { opts: DIFF.map((d, i) => ({ v: i, n: $t(d.n) })), ...bug(() => T, 'diff'), d: $t('越难，变向越突然，下蹲、起跳、滑铲越多。') }));
      if (has('fly')) R.push(UI.pick($t('怎么飞'), { k: 'fly', opts: FLY.map((n, i) => ({ v: i, n: $t(n) })), ...bug(() => T, 'fly'), d: $t('大招直上 150 米，越来越快。喷气背包每秒升 11 米，会左右变向，油用完就落地。') }));
      if (has('shield')) R.push(UI.pick($t('靶子护甲'), { opts: SHIELDS.map((d, i) => ({ v: i, n: $t(d.n.replace('甲', '')), c: d.c })), ...bug(() => T, 'shield') }));
      if (has('dur')) R.push(UI.pick($t('时长'), { opts: [30, 60, 90, 120].map(v => ({ v, n: $t`${v} 秒` })), ...bug(() => T, 'dur') }));
      if (sp.lvl < 0) R.push(UI.pick($t('配件'), { opts: [$t('无'), $t('白'), $t('蓝'), $t('紫')].map((n, i) => ({ v: i, n })), ...bug(() => T, 'lvl'), d: $t('弹匣、枪托和枪管或激光一起换。影响弹匣容量、换弹、开镜速度和后坐力。') }));
      if (has('high')) R.push(UI.pick($t('箱子高度'), { k: 'high', opts: HIGH.map((h, i) => ({ v: i, n: $t(h.n) })), ...bug(() => T, 'high'), d: $t('矮的 1.1 米，中等 1.7 米，高的 2.6 米要先爬一小段。') })); if (has('mbk')) R.push(...Pages.boost(true)); if (has('mbui')) R.push(Pages.hint());
      if (has('fire')) R.push(UI.toggle($t('对手还击'), { ...bug(() => T, 'fireback'), d: $t('你被打中时，准星周围会指出从哪边打来的，屏幕边缘会亮。效果的强弱在“设置”里调。') })); if (has('box')) R.push(UI.toggle($t('场地放箱子'), { k: 'box', ...bug(() => T, 'box'), d: $t('可以躲，也可以翻过去做 MB。有箱子的成绩单独算。') })); if (has('move')) R.push(UI.toggle($t('加入移动靶'), bug(() => T, 'rangeMove'))); if (has('guide')) R.push(UI.toggle($t('显示压枪方向'), { ...bug(() => T, 'guide'), d: $t('左侧小图：线是不压枪时子弹会走的路，蓝色一段往左偏，黄色一段往右偏。红点是当前这一发，文字告诉你往哪压。') }));
      if (has('cue')) R.push(UI.pick($t('节奏提示'), { opts: [$t('画面+声音'), $t('画面#提示'), $t('声音#提示'), $t('关')].map((n, i) => ({ v: i, n })), ...bug(() => T, 'cue'), d: $t('先跟着提示练熟，再一样一样关掉，看还跟不跟得上。往左的提示音低，在左耳；往右的高，在右耳。') }));
      if (!sp.inf && !b?.mag) R.push(UI.toggle($t('不用换弹'), { ...bug(() => T, 'infinite'), d: $t('打空自动补满。') }));
      if (!sp.inf) R.push(Pages.reload(() => App.selected().w, () => b?.mag || !T.infinite));
      const go = UI.btn($t('开始训练'), () => App.play(), 'pri', { id: 'go', k: 'go' }), best = el('p', 'best'); UI.bind(best, () => { const q = App.selected(), r = App.store.bestOf(kbKey(q.key, App.kb)), m = SCORE[q.spec.score]; best.textContent = r ? $t`最好成绩 ${r.v}${unitOf(m) || ' ' + $t(m.u, r.v)}（${$r(r.s)}）` : $t('这组设置还没有成绩。'); });
      opts.replaceChildren(el('div', 'hd', el('h2', '', s.title), el('p', '', s.desc || (sp.by ? $t`作者：${makerOf(sp)}` : ''))), el('div', 'rows', R), el('div', 'go', go, best)); UI.sync(); App.preview(); App.layout();
    };
    const wn = el('div', 'wpn'), sn = el('span'); show.append(UI.bind(wn, () => { const s = App.selected(), q = s.w, sh = SHIELDS[s.spec.groups[0].shield].v, sl = s.spec.lvl, [c, t] = ttk(q, 100 + sh, false, sl >= 0 ? sl : App.T.lvl), px = q.pel ? ` × ${q.pel.p.length}` : ''; wn.replaceChildren(el('h2', '', $t(q.n)), el('p', '', $t(q.d)), el('dl', '', [[$t('身体 / 头 / 腿'), `${q.b}${px} / ${q.h}${px} / ${q.l}${px}`], [$t('射速'), $t`${Math.round(rofOf(q, T.lvl) * 100) / 100} 发/秒`], [$t('弹匣'), $t`${q.mag[T.lvl]} 发`], [$t('换弹（没打空 / 打空）'), $t`${reloadTime(q, T.lvl, Math.ceil(q.mag[T.lvl] / 2), relOf(T, q.id)).toFixed(2)} / ${reloadTime(q, T.lvl, 0, relOf(T, q.id)).toFixed(2)} 秒`], [$t('理论最快击倒'), $t`${c} 发，${t.toFixed(2)} 秒`]].map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))))); if (s.b?.id === 'sway') wn.append(Pages.sway(q, T.lvl)); }));
    show.append(el('div', 'cs', UI.bind(sn, () => { const o = App.optic(); sn.replaceChildren(el('small', '', $t('当前灵敏度')), el('b', '', $r(App.sname(o))), el('small', '', feel(o, $t(o.s)))); }), UI.btn($t('更改'), () => App.tab('sens'), 'sm')));
    p.className = 'page train'; p.append(list, opts, show); UI.sync(); fill(); App.showGun(true);
  },
  // 换弹速度：一把枪一个倍数，1 是游戏原版。按确定键打开全部武器的列表
  relRow(label, gun, k) {
    const T = App.T, lv = () => { const s = App.selected().spec.lvl; return s >= 0 ? s : T.lvl; };
    return UI.range(label, { k, min: REL.min, max: REL.max, step: REL.step, log: true, type: true, fmt: v => decText(v), get: () => relOf(T, gun().id), set: v => { if (v === 1) delete T.rel[gun().id]; else T.rel[gun().id] = v; App.changed(); }, note: () => $t`空仓 ${reloadTime(gun(), lv(), 0, relOf(T, gun().id)).toFixed(2)} 秒`, d: $t('1 是游戏原版，2 就是快一倍。只改这一把枪，每把枪各记各的。点一下数字可以直接输入。') });
  },
  reload(gun, when) {
    const n = this.relRow($t('换弹速度'), gun, 'rel'), all = UI.btn($t('全部武器的换弹速度'), () => Pages.reloads(), 'sm', { k: 'relall' }), box = el('div', 'pre', all); n._act = () => Pages.reloads(); return [n, box].map(x => UI.bind(x, () => { x.hidden = !when(); }));
  },
  reloads() {
    const T = App.T, body = el('div', 'rl'), cur = App.selected().w.id; for (const c in CLS) body.append(el('h3', '', $t(CLS[c].n)), el('div', 'rows', WEAPONS.filter(w => w.c === c).map(w => { const r = this.relRow($t(w.n), () => w, 'rel:' + w.id); if (w.id === cur) r.dataset.first = ''; return r; })));
    UI.dialog($t('全部武器的换弹速度'), body, [{ n: $t('完成'), k: 'pri' }, { n: $t('全部恢复原版'), keep: true, f: () => { T.rel = {}; App.changed(); UI.sync(); UI.toast($t('换弹速度都恢复成原版了')); } }], { wide: true });
  },
  // 平滑后坐力：几档固定的倍率，加上自己填的。“辅助瞄准”页和暂停里都是这一组，暂停里不放“平滑方式”
  smooth(few) {
    const S = App.S, when = (n, f) => UI.bind(n, () => { n.hidden = !f(); });
    const a = UI.pick($t('平滑后坐力'), { k: 'smooth', opts: [[0, $t('关')], [1, '×2'], [3, '×2.5'], [2, '×3'], [4, $t('自定义')]].map(([v, n]) => ({ v, n })), ...bug(() => S, 'smoothRecoil'), d: $j([$t('开枪时反着后坐力转视角，后坐力会变弱，×3 就是只剩三分之一；顺着转没有帮助。社区实测大约是 ×3。'), $t('鼠标上没有查到实测，先和手柄用一样的。')]) });
    const b = UI.range($t('平滑倍率'), { k: 'smul', min: 1, max: 10, step: .1, log: true, type: true, fine: true, fmt: decText, ...bug(() => S, 'smoothMul'), note: () => $t`后坐力剩 ${Math.round(100 / S.smoothMul)}%`, d: $t('倍率越大，反着推时后坐力越小；1 等于关掉。点一下数字可以直接输入，比如 2.25。') });
    const c = UI.pick($t('平滑方式'), { k: 'sway', opts: [{ v: 0, n: $t('减弱后坐力') }, { v: 1, n: $t('拉回更快') }], ...bug(() => S, 'smoothWay'), d: $t('减弱后坐力：反着推时每一枪都跳得小，视角快慢不变。拉回更快：每一枪照样跳，但是视角会快几倍把枪口拉回来，这是以前的做法。') });
    return [a, when(b, () => S.smoothRecoil === 4), !few && when(c, () => S.smoothRecoil > 0)].filter(Boolean);
  },
  // 一梭子该往哪边走、走多久，从第一发算起
  sway(w, lvl) { const L = swayOf(w, lvl), n = el('div', 'bn', L.map(([, a, b]) => { const s = el('span', '', (b - a).toFixed(2)); s.style.flexGrow = b - a; return s; })); return el('div', 'bt', el('small', '', $t`按住开火，左右各走几秒（一梭子 ${L.at(-1)[2].toFixed(1)} 秒）`), beatBar(L, App.kb), n); },
  weapon(label, key, ok) { const T = App.T; return UI.pick(label, { cycle: true, opts: WEAPONS.filter(ok || (() => true)).map(w => ({ v: w.id, n: $t(w.n) })), get: () => (key === 'weapon' ? App.selected().w.id : T[key]), set: v => { T[key] = v; App.changed(); App.preview(); }, open: () => Pages.weaponGrid(key, null, ok), d: $t('按确定键打开全部武器。') }); },
  optic(label, wk, okey, sp) { const T = App.T, gun = () => (wk === 'weapon2' ? WBYID[T.weapon2] : App.selected().w), list = () => optsOf(gun()).map(i => ({ v: i, n: $t(OPTICS[i].s) })); return sp.optic >= 0 ? this.fixed(label, $t`${$t(OPTICS[sp.optic].s)}（项目指定）`) : UI.pick(label, { opts: list, get: () => OPTICS.indexOf(App.fitOptic(gun(), T[okey])), set: v => { T[okey] = v; App.changed(); App.preview(); } }); },
  fixed(label, t) { return el('div', 'row fx', el('span', 'lb', label), el('span', 'vl', t)); },
  weaponGrid(key, done, ok) {
    const T = App.T, body = el('div', 'wg'), cur = key === 'weapon' ? App.selected().w.id : T[key]; let D; for (const c in CLS) { const L = WEAPONS.filter(w => w.c === c && (!ok || ok(w))); if (!L.length) continue; body.append(el('h3', '', $t(CLS[c].n)), el('div', '', L.map(w => { const b = UI.btn($t(w.n), () => { D.shut(); if (done) return done(w.id); T[key] = w.id; App.changed(); UI.sync(); App.preview(); }, cur === w.id ? 'on' : ''); if (cur === w.id) b.dataset.first = ''; return b; }))); }
    D = UI.dialog($t('选择武器'), body, null, { wide: true });
  },

  // 一个区域：抬头写设备名和现在的设置，右边放按钮。现在在用的那一边，换页以后焦点先停在那里
  area(kb, say, ...acts) {
    const s = el('p'), n = el('section', 'main dock', el('div', 'hd ar', el('div', '', el('h2', '', kb ? $t('键盘鼠标') : $t('手柄')), UI.bind(s, () => { s.textContent = say(); })), acts)); n.dataset.area = kb ? 'kb' : 'pad'; if ((App.sensDev === 'kb') === kb) n.dataset.now = ''; return n;
  },
  // ── 灵敏度：左边手柄，右边键盘鼠标，各调各的 ──
  sens(p) {
    const S = App.S, o = OPTICS[1]; p.className = 'page even'; App.showGun(false);
    const a = this.area(false, () => $r(sensName(S, o)), UI.btn($t('去靶场试手感'), () => { App.T.id = 'range'; App.T.map = ''; App.changed(); if (App.input.pad) App.input.dev = 'pad'; App.play('sens'); }, 'sm', { k: 'try' })), b = this.area(true, () => $r(mouseName(S, o)), UI.btn($t('去靶场试手感'), () => { App.T.id = 'range'; App.T.map = ''; App.changed(); App.playKb('sens'); }, 'sm', { k: 'tryk' }));
    p.append(a, b); this.stick(a); this.mouse(b);
  },
  stick(main) {
    const S = App.S, side = el('div', 'info'), pre = (n, f, on) => { const b = UI.btn(n, () => { f(); App.changed(); App.render(true); }, 'sm' + (on() ? ' on' : ''), { k: 'pre:' + n }); if (n === '41bug') b.dataset.first = ''; return b; }, bg = i => () => { S.sensMode = 'bug'; S.bugBase = i; S.look = 4; S.curve = 4; }, isB = i => () => S.sensMode === 'bug' && S.bugBase === i, num = c => () => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.perOptic = false; S.curve = c; }, isN = c => () => S.sensMode === 'num' && S.look === 4 && S.ads === 3 && !S.perOptic && S.curve === c;
    main.append(el('div', 'pre', pre('41bug', bg(1), isB(1)), pre('42bug', bg(2), isB(2)), pre('43bug', bg(3), isB(3)), pre($t('4-3 线性'), num(4), isN(4)), pre($t('4-3 传统'), num(0), isN(0)), UI.btn($t('导入游戏配置'), () => Pages.importCfg(), 'sm', { k: 'imp' })));
    const R = [], mulRow = (label, k, all, get, note) => UI.range(label, { min: MUL.min, max: MUL.max, step: MUL.step, fine: true, k: 'mul' + (all ? 'A' : k), get: () => get()[k], set: v => { all ? get().fill(v) : (get()[k] = v); App.changed(); }, fmt: mulText, note });
    R.push(UI.pick($t('模式'), { k: 'mode', opts: [{ v: 'num', n: $t('数字'), d: $t('和游戏里的 1–8 档一样，转速、额外转速和启动时间都按游戏数值。') }, { v: 'alc', n: $t('自定义视角控制'), d: $t('游戏里的高级选项，每个滑块都能单独调。') }, { v: 'bug', n: $t('bug 灵敏度'), d: $t('数字灵敏度 4-1、4-2、4-3 打底，再乘上“每项视觉设置”里留下来的倍率。') }], get: () => S.sensMode, set: v => { S.sensMode = v; if (v === 'bug') S.look = 4; App.changed(); setTimeout(() => App.render(true)); } }));
    const o1 = i => resolveSens(S, byKey(i)), adsNote = i => () => { const a = o1(i).ads; return a[0] === a[1] ? deg(a[0]) : `${Math.round(a[0])} / ${deg(a[1])}`; };
    if (S.sensMode === 'bug') {
      R.push(UI.pick($t('档位'), { k: 'base', opts: [1, 2, 3].map(i => { const a = SENS.ads[i - 1]; return { v: i, n: `4${i}bug`, d: $j([$t`底速左右 ${a[0]}、上下 ${a[1]}，推满再加 ${a[2]}。开镜转速就是底速乘倍率。`, i === 1 && $t('左右上下同速。')]) }; }), get: () => S.bugBase, set: v => { S.bugBase = v; App.changed(); } }));
      const M = () => S.bugMul[S.bugBase - 1]; if (S.bugSplit) ZOOM_KEYS.forEach((n, i) => R.push(mulRow($t`${$t(n)} 倍率`, i, false, M, adsNote(i)))); else R.push(mulRow($t('开镜倍率'), 0, true, M, adsNote(0)));
      R.push(UI.toggle($t('每个倍镜分开调'), { get: () => S.bugSplit, set: v => { S.bugSplit = v; if (!v) for (const a of S.bugMul) a.fill(a[0]); App.changed(); setTimeout(() => App.render(true)); }, d: $t('打开后，1 倍、2 倍、3 倍、4 倍各有自己的倍率，和游戏里的每项视觉设置一样。') }));
      const ex = UI.toggle($t('额外转速也乘倍率'), { get: () => S.bugExtra, set: v => { S.bugExtra = v; App.changed(); } }); R.push(ex); UI.bind(ex, () => { const t = e => { const q = resolveSens({ ...S, bugExtra: e }, OPTICS[1]).ads; return spinTime(q).toFixed(2); }; ex._d = $t`游戏里是哪种，没有公开说明。可以掐表验证：开 1 倍镜推满横转一圈，乘倍率是 ${t(true)} 秒，不乘是 ${t(false)} 秒。`; if (UI.cur() === ex) UI.soon(ex); });
    } else if (S.sensMode === 'num') {
      R.push(UI.range($t('视角灵敏度'), { min: 1, max: 8, step: 1, ...bug(() => S, 'look'), note: () => deg(resolveSens(S, OPTICS[1]).hip[0]) })); if (!S.perOptic) R.push(UI.range($t('瞄准镜灵敏度'), { k: 'ads', min: 1, max: 8, step: 1, ...bug(() => S, 'ads'), note: adsNote(0) })); else ZOOM_KEYS.forEach((n, i) => R.push(UI.range($t`${$t(n)} 灵敏度`, { k: 'al' + i, min: 1, max: 8, step: 1, get: () => S.adsLv[i], set: v => { S.adsLv[i] = v; App.changed(); }, note: adsNote(i) })));
      R.push(UI.toggle($t('每个倍镜分开调'), { get: () => S.perOptic, set: v => { S.perOptic = v; if (v) S.adsLv.fill(S.ads); App.changed(); setTimeout(() => App.render(true)); } }));
    }
    if (S.sensMode !== 'alc') R.push(UI.pick($t('响应曲线'), { opts: CURVES.map((c, i) => ({ v: i, n: $t(c.n), d: $t(c.d) })), ...bug(() => S, 'curve') }), UI.pick($t('死角'), { opts: DZ_LOOK.map((c, i) => ({ v: i, n: $t(c.n), d: [$t('推一点点就动，精度最高。摇杆有漂移会自己转。'), $t('游戏默认值，15%。'), $t('30% 左右，数值为估计。')][i] })), ...bug(() => S, 'dzLook') }));
    else {
      const a = S.alc, q = (n, k, max, d, unit = '', min = 0) => UI.range(n, { min, max, step: 1, get: () => S.alc[k], set: v => { S.alc[k] = v; App.changed(); }, d, fmt: v => fmtN(v) + unit });
      R.push(q($t('死角'), 'dz', 50, $t('导致摇杆输入无效的内部范围大小。数值越小，能用的行程越多，控制越细。'), '%'), q($t('外部阈值'), 'outer', 30, $t('推到离边缘多近就算推满。'), '%', 1), q($t('响应曲线'), 'curve', 30, $t('数值越小越灵敏，越大越迟钝。0 是线性，10 等于传统。')), q($t('左右移动速度'), 'yaw', 500), q($t('上下移动速度'), 'pitch', 500), q($t('转向额外左右移动'), 'exYaw', 250, $t('推满以后再加上的左右转速。')), q($t('转向额外上下移动'), 'exPitch', 250), q($t('转向启动时间'), 'time', 100, $t('额外转速从 0 升满要多久，100% 是 1 秒。'), '%'), q($t('转向启动延迟'), 'delay', 100, $t('推满多久以后才开始加额外转速。'), '%'));
      R.push(q($t('ADS 左右移动速度'), 'aYaw', 500), q($t('ADS 上下移动速度'), 'aPitch', 500), q($t('ADS 转向额外左右移动'), 'aExYaw', 250), q($t('ADS 转向额外上下移动'), 'aExPitch', 250), q($t('ADS 转向启动时间'), 'aTime', 100, '', '%'), q($t('ADS 转向启动延迟'), 'aDelay', 100, '', '%'));
      R.push(UI.toggle($t('每项视觉设置'), { get: () => a.perOptic, set: v => { S.alc.perOptic = v; App.changed(); setTimeout(() => App.render(true)); }, d: $t('给每个倍镜单独乘一个倍率。') })); if (a.perOptic) ZOOM_KEYS.forEach((n, i) => R.push(mulRow($t`${$t(n)} 倍率`, i, false, () => S.alc.mul, adsNote(i))));
    }
    main.append(el('div', 'rows', R), side);
    // 下面：转速曲线和表格
    const ch = el('div', 'chart'); App.live = m => ch._live?.(m); const tb = el('table'), cap = el('caption', '', $t('实际转速，度/秒')); side.append(el('h3', '', $t('左右转速')), Chart.curve(ch, () => ({ r: resolveSens(S, OPTICS[1]) })), el('p', 'sm', $t('1 倍镜。竖线是推满后额外加上的转速。推右摇杆，图上会显示你现在的位置。')), tb);
    UI.bind(tb, () => { const td = (...a) => el('tr', '', a.map((x, i) => el(i ? 'td' : 'th', '', String(x)))); tb.replaceChildren(cap, el('thead', '', td($t('瞄具'), $t('左右'), $t('上下'), $t('额外'), $t('转一圈'))), el('tbody', '', [[$t('腰射'), resolveSens(S, OPTICS[1]).hip], ...[0, 1, 2, 3].map(i => [[$t('1倍'), $t('2倍'), $t('3倍'), $t('4倍')][i], o1(i).ads])].map(([n, q]) => td(n, Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.round(q[2] * 10) / 10, $t`${spinTime(q).toFixed(2)} 秒`)))); });
    side.append(el('p', 'sm', $t('“转一圈”是推满横转 360° 的时间。在游戏里掐表对一下，就知道设置对不对。倍镜的转速已经按放大倍数折算。')));
    if (S.sensMode === 'bug') { const d = el('details', '', el('summary', 'f', $t('在游戏里怎么设置')), el('ol', '', [$t`视角灵敏度设 4，瞄准镜灵敏度设 ${S.bugBase}，响应曲线和死角按你的习惯。`, $t('打开“自定义视角控制”，再打开里面的“每项视觉设置”。'), $t`把每个倍镜的倍率设好，比如 ${mulText(S.bugMul[S.bugBase - 1][0])}。`, $t('退回上一页，关掉“自定义视角控制”。数字灵敏度重新生效，倍率会留下来。')].map(t => el('li', '', t))), el('p', 'sm', S.bugBase === 1 ? $t('常见范围是 1 倍镜 3.0 到 3.4。') : $t`${mulText(S_DEF.bugMul[S.bugBase - 1][0])} 是按接近 41bug 3.2 的转速算出来的起点，没有公认数值。`)); side.append(d); }
  },
  // 键盘鼠标：照着游戏里的数字填，下面算出转一圈要移动多少厘米
  mouse(main) {
    const S = App.S, side = el('div', 'info'), re = () => setTimeout(() => App.render(true)), num = { step: .1, type: true, log: true, fine: true, fmt: decText }, z = i => mouseZoom(S, byKey(i), byKey(i).fov);
    const ads = (label, i, all) => UI.range(label, { k: 'mads' + i, min: .1, max: 3, ...num, get: () => (all ? S.mouseAds : S.mouseMul[i]), set: v => { if (all) S.mouseAds = v; else S.mouseMul[i] = v; App.changed(); }, note: () => cm(mouseCm(S, z(i))), d: $t('开镜以后再乘的倍数，对应游戏里的 ADS 鼠标灵敏度倍率。1.0 时，准星附近的手感和不开镜一样。') });
    const first = UI.range($t('鼠标灵敏度'), { k: 'mouse', min: .1, max: 20, ...num, ...bug(() => S, 'mouse'), note: () => cm(mouseCm(S)), d: $t('和游戏里填一样的数字。点一下数字可以直接输入，比如 1.25。右边是转一圈要移动的距离。') }); first.dataset.first = '';
    main.append(el('div', 'rows', first, S.mousePer ? ZOOM_KEYS.map((n, i) => ads($t`${$t(n)} 开镜倍率`, i)) : ads($t('开镜倍率'), 0, true),
      UI.toggle($t('每个倍镜分开调'), { k: 'mper', get: () => S.mousePer, set: v => { S.mousePer = v; if (v) S.mouseMul.fill(S.mouseAds); else S.mouseAds = S.mouseMul[0]; App.changed(); re(); }, d: $t('打开后，1 倍、2 倍、3 倍、4 倍各有自己的开镜倍率。') }),
      UI.toggle($t('鼠标上下反转'), { k: 'minv', ...bug(() => S, 'mouseInv') }),
      UI.range($t('鼠标 DPI'), { k: 'dpi', min: 100, max: 32000, step: 50, type: true, log: true, fmt: String, ...bug(() => S, 'dpi'), d: $t('只用来算转一圈的距离，不影响手感。在鼠标的驱动软件里能看到，常见的是 800 和 1600。') })),
    el('div', 'pre', UI.btn($t('导入游戏配置'), () => Pages.importCfg(), 'sm', { k: 'impk' })));
    // 从其他游戏换算
    const C = this.conv ||= { g: 'cs', v: '' }, res = () => { const v = parseFloat(C.v.replace(/[，。,]/g, '.')); return v > 0 ? r3(clamp(v * OTHER.find(x => x.v === C.g).k, ...S_RANGE.mouse)) : null; }, out = el('b', 'vl'), use = UI.btn($t('套用'), () => { S.mouse = res(); App.changed(); UI.sync(); UI.toast($t`鼠标灵敏度改成了 ${decText(S.mouse)}`); }, 'sm', { k: 'cuse' });
    const box = el('div', 'row fx', el('span', 'lb', $t('换算成 Apex')), out, use), show = () => { const v = res(); out.textContent = v == null ? '—' : decText(v); use.disabled = v == null; }, fd = UI.field($t('那边的灵敏度'), { k: 'conv', max: 8, ph: $t('例如 1.2'), get: () => C.v, set: v => { C.v = v; show(); } }); fd.querySelector('input').inputMode = 'decimal'; UI.bind(box, show);
    main.append(el('h3', '', $t('从其他游戏换算')), el('div', 'rows', UI.pick($t('游戏'), { k: 'cg', cycle: true, opts: OTHER.map(x => ({ v: x.v, n: $t(x.n) })), get: () => C.g, set: v => { C.g = v; } }), fd, box), el('p', 'sm in', $t('两边的鼠标 DPI 要一样。只换算不开镜时的灵敏度。')), side);
    const tb = el('table'), td = (...a) => el('tr', '', a.map((x, i) => el(i ? 'td' : 'th', '', x)));
    UI.bind(tb, () => { tb.replaceChildren(el('caption', '', $t`${S.dpi} DPI，eDPI ${Math.round(S.dpi * S.mouse)}`), el('thead', '', td($t('瞄具'), $t('倍率'), $t('转一圈要移动'))), el('tbody', '', td($t('不开镜'), '—', cm(mouseCm(S))), [$t('1倍'), $t('2倍'), $t('3倍'), $t('4倍')].map((n, i) => td(n, decText(mouseMul(S, byKey(i))), cm(mouseCm(S, z(i))))))); });
    side.append(el('h3', '', $t('转一圈要移动多远')), tb, el('p', 'sm', $t('想确认和游戏一致：在游戏里把鼠标横着移动这么远，视角应该正好转一圈。')), ...(App.raw === false ? [el('p', 'bad', $t('这个浏览器读不到鼠标的原始数据，系统的“鼠标加速”会影响手感。请换成 Chrome 或 Edge，或者在系统设置里关掉鼠标加速。'))] : []),
      el('details', '', el('summary', 'f', $t('在游戏里看哪几个数字')), el('ol', '', [$t('打开游戏设置里的鼠标和键盘那一页。'), $t('把鼠标灵敏度和 ADS（开镜）灵敏度倍率两个数字照着填到上面。'), $t('游戏里给每个倍镜单独设了 ADS 灵敏度的，这边也打开“每个倍镜分开调”。'), $t('游戏里的鼠标加速要关掉，这里没有模拟。')].map(t => el('li', '', t)))));
  },
  // ── 辅助瞄准：手柄一块，键盘鼠标一块，数值各存各的；右边一块是两边共用的 ──
  aim(p) {
    const S = App.S, both = el('aside', 'side both'), show = (n, f) => UI.bind(n, () => { n.hidden = !f(); }); p.className = 'page tri'; App.showGun(false);
    const now = kb => { const a = aidOf(S, kb); return a.rot > 0 ? $t`强度 ${a.rot.toFixed(2)}` : a.slow > 0 ? $t('只有减速') : $t('没有开'); };
    const rows = kb => { const q = kb ? 'k' : '', on = () => !kb || S.kaa, any = () => on() && S[q + 'aaPreset'] !== 5; return [
      show(UI.pick($t('强度'), { k: q + 'aap', opts: aaOpts(true), ...bug(() => S, q + 'aaPreset') }), on), show(UI.range($t('自定义强度'), { k: q + 'aac', min: 0, max: 100, step: 1, ...bug(() => S, q + 'aaCustom'), fmt: v => (v / 100).toFixed(2) }), () => on() && S[q + 'aaPreset'] === 4),
      show(UI.toggle($t('旋转跟随'), { k: q + 'aar', ...bug(() => S, q + 'aaRot'), d: kb ? $t('目标和你有相对移动时，镜头按强度自动跟一部分。鼠标停下、也没按移动键，就没有。') : $t('目标和你有相对移动时，镜头按强度自动跟一部分。手离开两个摇杆就没有。') }), any),
      show(UI.range($t('减速'), { k: q + 'aas', min: 0, max: 80, step: 1, ...bug(() => S, q + 'aaSlow'), fmt: v => (v ? v + '%' : $t('关')), d: kb ? $t('准星在目标附近时，鼠标移动会变慢多少。') : $t('准星在目标附近时，转速慢掉多少。推满摇杆的额外转速也会停掉。官方下调的只是跟随，这一项各平台一样；35% 是从同一个引擎的游戏里查到的。') }), any),
      show(UI.pick($t('什么时候有'), { k: q + 'aaw', opts: AA_WHEN.map((n, i) => ({ v: i, n: $t(n) })), ...bug(() => S, q + 'aaWhen') }), any),
      !kb && show(UI.range($t('推多少才触发'), { k: 'aam', min: 0, max: 30, step: 1, ...bug(() => S, 'aaMin'), fmt: v => v + '%', d: $t('今年 7 月的更新以后，两个摇杆都推得太轻就没有辅助。官方没有公布数字，10% 是估计的。0 是更新以前的样子。') }), any)].filter(Boolean); };
    const a = this.area(false, () => now(false)), b = this.area(true, () => now(true)), sw = UI.toggle($t('键鼠也用辅助瞄准'), { k: 'kaa', ...bug(() => S, 'kaa'), d: $t('打开以后，键鼠也有和手柄一样的减速和跟随，强度可以单独调。') }); sw.dataset.first = ''; for (const n of [a, b]) n.classList.remove('dock');
    const ra = rows(false); ra[0].dataset.first = ''; a.append(el('div', 'rows', S.sensMode === 'alc' && UI.toggle($t('目标补偿'), { k: 'alcaa', get: () => S.alc.aa, set: v => { S.alc.aa = v; App.changed(); }, d: $t('自定义视角控制里的开关。关掉以后，下面几项都不起作用。') }), ra, S.sensMode === 'bug' && UI.toggle($t('加宽目标补偿范围'), { ...bug(() => S, 'aaWide'), d: $t('有玩家说 bug 灵敏度的辅瞄范围更大，没有找到证据，默认关闭。') })), el('p', 'sm in', $t('就是游戏里的“目标补偿”。')));
    b.append(el('div', 'rows', sw, rows(true)), el('p', 'sm in', $t('Apex 里键鼠没有辅助瞄准，这是给练习用的。开着打的成绩单独一组，不和没开的混在一起比。')));
    both.append(el('h2', '', $t('两边共用')), el('div', 'rows', UI.toggle($t('显示作用范围'), { ...bug(() => S, 'showAA'), d: $t('在目标周围画出辅瞄生效的框。范围大小是近似值。') })), el('h3', '', $t('后坐力')), el('div', 'rows', Pages.smooth())); p.append(a, b, both);
  },
  // 选颜色的一行：一排色块，最后一块能选任意颜色
  tint(n, k, get, set) {
    const r = UI.pick(n, { k, opts: TINTS.map(v => ({ v, n: '', c: v })), get, set, d: $t('左右换颜色。用鼠标可以点最后的方块，选任意颜色。') }), q = el('input', 'own'); r.classList.add('tints'); q.type = 'color'; q.tabIndex = -1; q.setAttribute('aria-label', $t`${n}：任意颜色`);
    q.addEventListener('input', () => set(q.value)); q.addEventListener('click', () => { App.fsKeep = performance.now(); }); r.append(q); [...r.querySelectorAll('.sg button')].forEach((b, j) => { b.setAttribute('aria-label', TINTS[j]); }); return UI.bind(r, () => { q.value = get(); q.classList.toggle('on', !TINTS.includes(get())); });
  },
  // ── 手套：左边选哪一副，中间是说明和自己配的选项，右边戴在手上看 ──
  hand(p) {
    const S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show', el('div', 'wpn hk', el('p', '', $t('拿枪、拿传家宝都会戴着。只有机器人的拳击手套不戴，那是机械手。')))), chips = c => el('span', 'chips', c.map(v => Object.assign(el('i', 'sw'), { style: 'background:' + v }))); p.className = 'page train heir'; p.append(list, opts, show);
    // 画一副要一点时间，停下来再换，连着往下翻的时候不卡
    let wait = 0; const fresh = () => { App.changed(); UI.sync(); clearTimeout(wait); wait = setTimeout(() => App.arm(), 80); }, three = g => (g.c ? [g.c[0], g.tip || g.c[6], g.c[5]] : S.own.slice(1));
    const fill = () => {
      const g = GID[S.glove], put = i => v => { S.own[i] = v; fresh(); const n = list.querySelector('.on .chips'); if (n) n.replaceWith(chips(S.own.slice(1))); }, R = g.c ? [el('div', 'pre', UI.btn($t('照这副改颜色'), () => { S.own = ownOf(g); UI.focus(list.querySelector('[data-k="g:own"]')); }, 'sm', { k: 'mine' }))]
        : [el('div', 'rows', UI.pick($t('花纹'), { k: 'cloth', cycle: true, opts: CLOTHS.map(([v, n]) => ({ v, n: $t(n) })), get: () => S.own[0], set: put(0) }), [$t('中间和手心'), $t('侧面和指尖'), $t('胶条和包边')].map((n, i) => Pages.tint(n, 'part' + i, () => S.own[i + 1], put(i + 1)))), el('div', 'pre', UI.btn($t('恢复默认颜色'), () => { S.own = [...OWN]; put(0)(OWN[0]); }, 'sm', { k: 'own0' }))];
      const go = UI.btn($t('去靶场试试'), () => { App.T.id = 'range'; App.T.map = ''; App.changed(); App.play('hand'); }, 'pri', { id: 'go', k: 'go' }); opts.replaceChildren(el('div', 'hd', el('h2', '', $t(g.n)), el('p', '', $t(g.d))), el('div', 'fillh', R), el('div', 'go', go)); fresh(); App.layout();
    };
    for (const g of GLOVES) { const b = el('button', 'f it gl' + (S.glove === g.id ? ' on' : ''), chips(three(g)), el('b', '', $t(g.n))); b.type = 'button'; b.dataset.k = 'g:' + g.id; if (S.glove === g.id) b.dataset.first = ''; b.addEventListener('focus', () => { if (S.glove === g.id) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; S.glove = g.id; if (!g.c) b.querySelector('.chips').replaceWith(chips(three(g))); fill(); }); list.append(b); }
    fill(); App.showGun('hand');
  },
  // ── 传家宝：左边选哪一把，中间换颜色，右边是实物 ──
  heir(p) {
    const S = App.S, I = App.input, list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show'), chip = c => Object.assign(el('i', 'sw'), { style: 'background:' + c }), keys = el('div', 'wpn hk'); p.className = 'page train heir'; show.append(keys); p.append(list, opts, show);
    const w = t => el('kbd', '', t), fresh = () => { App.changed(); App.arm(); UI.sync(); };
    const fill = () => {
      const h = HID[S.heir], c = () => S.skin[h.id], R = [];
      if (h.c) {
        R.push(el('h3', '', $t('现成配色')), el('div', 'pre skins', SKINS.map((k, i) => { const b = UI.btn([el('span', 'chips', k.c.map(chip)), $t(k.n)], () => { S.skin[h.id] = [...k.c]; fresh(); }, 'sm', { k: 'skin:' + i }); return UI.bind(b, () => { const on = String(c()) === String(k.c); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); })), el('h3', '', $t('自己调颜色')));
        R.push(el('div', 'rows', h.part.map((n, i) => Pages.tint($t(n), 'tint' + i, () => c()[i], v => { c()[i] = v; fresh(); }))));
        R.push(el('div', 'pre', UI.btn($t('恢复默认颜色'), () => { S.skin[h.id] = [...h.c]; fresh(); }, 'sm', { k: 'skin0' })));
      }
      const go = UI.btn($t('去靶场试试'), () => { App.T.id = 'range'; App.T.map = ''; App.changed(); App.play('heir'); }, 'pri', { id: 'go', k: 'go' }), g = id => UI.glyph(I.btnOf(id));
      opts.replaceChildren(el('div', 'hd', el('h2', '', $t(h.n)), el('p', '', $t(h.d))), el('div', 'fillh', R), el('div', 'go', go)); keys.replaceChildren(...[el('p', '', w('3'), g('swap'), $t('收起枪（手柄按住不放），传家宝就拿在手里')), el('p', '', w('V'), g('melee'), $t('近战，拿着枪也能打')), h.c && el('p', '', w('N'), g('reload'), $t('检视，要先收起枪'))].filter(Boolean)); UI.sync(); App.arm(); App.layout();
    };
    for (const h of HEIRS) { const b = el('button', 'f it' + (S.heir === h.id ? ' on' : ''), el('b', '', $t(h.n))); b.type = 'button'; b.dataset.k = 'h:' + h.id; if (S.heir === h.id) b.dataset.first = ''; b.addEventListener('focus', () => { if (S.heir === h.id) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; S.heir = h.id; App.changed(); fill(); }); list.append(b); }
    fill(); App.showGun('heir');
  },
  howWall() { return el('details', '', el('summary', 'f', $t('蹬墙跳怎么做')), el('ol', '', [$t('朝着墙冲刺，离墙 7 米左右按下蹲滑铲，滑到 3.5 米左右按跳跃。训练里地上画了线：橙线滑铲，绿线起跳。'), $t('起跳以后松开前推，人会自己飞到墙上。'), $t('碰到墙的那一下再按一次跳跃，就往后上方弹出去。')].map(t => el('li', '', t))), el('p', 'sm', $t('不滑铲也行，离墙 5 米左右起跳，等过了最高点、往下落一点再碰墙。一直推着前，就只往上、不往外弹。'))); },
  // MB 用哪个键、要不要提示：设置里和“MB 身法”的选项里都有。few 是训练选项里的，不放提示那一项
  boost(few) {
    const S = App.S, key = UI.pick($t('攀爬加速按键'), { k: 'mbkey', cycle: true, opts: MB_KEYS.filter(k => k.v !== S.adsKey).map(k => ({ v: k.v, n: $t(k.n) })), ...bug(() => S, 'mbKey'), d: $t('只有键鼠能用单独的键，和游戏一样。手柄会按跳跃键算。') });
    return [UI.pick($t('攀爬加速激活'), { k: 'mb', opts: MB_BY.map(k => ({ v: k.v, n: $t(k.n) })), ...bug(() => S, 'mb'), d: $t('就是 MB。翻箱子、翻墙的最后 0.15 秒里按这个键，翻完就会弹出去。和游戏里的“攀爬加速激活”是同一项。') }), UI.bind(key, () => { key.hidden = S.mb !== 'key'; }),
      !few && Pages.hint()].filter(Boolean);
  },
  // 屏幕正中的圆圈和括号：MB 和蹬墙跳共用
  hint() { return UI.pick($t('身法提示'), { k: 'mbui', opts: [$t('完整'), $t('不显示按键'), $t('关闭')].map((n, v) => ({ v, n })), ...bug(() => App.S, 'mbUi'), d: $t('两边的括号碰到圆圈，就是可以按了，按早了变红。蹬墙跳时，圆圈是绿的说明高度正好，橙的说明太高或太低。') }); },
  // ── 键盘鼠标的按键：放在设置里 ──
  keys() {
    const S = App.S, hold = [{ v: false, n: $t('按住') }, { v: true, n: $t('切换') }], list = (...L) => el('div', 'keys', L.map(([k, n]) => el('p', '', k.map(x => (typeof x === 'string' ? el('kbd', '', x) : x)), n)));
    // Mac 的“自然滚动”会把滚轮上下反过来。Chrome 和 Firefox 不告诉网页开没开，所以给一个开关，滚一下就能看出对不对
    const nat = MAC && !('webkitDirectionInvertedFromDevice' in WheelEvent.prototype) && UI.toggle($t('Mac 的自然滚动'), { k: 'wnat', ...bug(() => S, 'wheelNat'), d: $t('Mac 开着“自然滚动”时，滚轮上下是反的，这一项会把它换回来。往上滚一下试试：旁边显示“滚轮往下”的话，就点一下这一项。') }); if (nat) { const t = el('span', 'nt'); nat.querySelector('.tg').before(t); UI.bind(t, () => { const s = App.input.ws * (S.wheelNat ? -1 : 1); t.textContent = !s ? '' : s < 0 ? $t('滚轮往上') : $t('滚轮往下'); }); }
    const whl = k => { const n = el('span'); return UI.bind(n, () => { n.textContent = $t(WHEEL.find(w => w.v === S[k]).n); }); }, adk = el('kbd'); UI.bind(adk, () => { adk.textContent = $t(ADS_KEYS.find(k => k.v === S.adsKey).n); });
    return [el('h3', '', $t('键盘鼠标')), el('div', 'rows', UI.pick($t('开镜键'), { k: 'adsk', cycle: true, opts: ADS_KEYS.map(k => ({ v: k.v, n: $t(k.n) })), ...bug(() => S, 'adsKey'), d: $t('按住右键移动鼠标时，如果浏览器弹出别的窗口，那是浏览器的“鼠标手势”。在浏览器里关掉它，或者在这里换一个键。') }), UI.pick($t('瞄准方式'), { opts: hold, ...bug(() => S, 'adsToggle'), d: $t('和手柄共用。') }), UI.pick($t('下蹲方式'), { opts: hold, ...bug(() => S, 'crouchToggle'), d: $t('和手柄共用。') }), UI.toggle($t('自动冲刺'), { ...bug(() => S, 'autoSprint'), d: $t('按着 W 就冲刺，不用按 Shift。和手柄共用。') }), [['wheelUp', '滚轮往上'], ['wheelDn', '滚轮往下']].map(([k, n]) => UI.pick($t(n), { k, opts: WHEEL.map(w => ({ v: w.v, n: $t(w.n) })), ...bug(() => S, k), d: $t('“前进”用来做 TS：跳起来以后一边滚一边转视角，就能在空中转弯。“跳跃”用来连跳：落地的瞬间更容易接上下一跳。') })), nat), el('div', 'info', UI.btn($t('按右键弹出别的窗口？'), () => Panels.gesture(), 'sm', { k: 'gest' }),
      el('details', '', el('summary', 'f', $t('TS（空中转弯）怎么做')), el('ol', '', [$t('按住 W，按 Shift 冲刺，跑起来以后按住 C 滑铲。'), $t('松开 W，按住 D（往右转）或者 A（往左转）。'), $t('滑出大约四分之一秒后按空格。跳早了，滑铲加的速度会被收回去。'), $t('一跳起来就往上滚滚轮，同时把视角往同一边转。前 0.2 秒转得最多，0.4 秒以后就没用了。')].map(t => el('li', '', t))), el('p', 'sm', $t('滚的时候不能按着 W，不然没有反应。先按 3 收起武器，会快 15%。转得够多，屏幕上方会显示转了多少度。手柄在游戏里做不了 TS，这里也一样。'))),
      el('details', '', el('summary', 'f', $t('键盘鼠标的按键')), list([['W', 'A', 'S', 'D'], $t('移动')], [[$t('左键')], $t('开火')], [[adk], $t('开镜')], [[$t('空格')], $t('跳跃')], [['C'], $t('下蹲')], [['R'], $t('换弹')], [['Q'], $t('换武器')], [['3'], $t('收起武器')], [['V'], $t('近战')], [['N'], $t('检视传家宝')], [['Shift'], $t('冲刺')], [[$t('滚轮往上')], whl('wheelUp')], [[$t('滚轮往下')], whl('wheelDn')], [['T', 'G'], $t('换瞄具')], [['[', ']'], $t('调灵敏度，开着镜就调开镜倍率')], [['P'], $t('暂停')])))];
  },
  importCfg() {
    const ta = el('textarea', 'f'), out = el('div', 'got'), f = el('input'); ta.id = 'cfg-text'; ta.rows = 7; ta.placeholder = $t('也可以把文件里的内容粘贴到这里'); ta.setAttribute('aria-label', $t('配置文件的内容')); f.type = 'file'; f.multiple = true; f.accept = '.cfg,.txt'; f.id = 'cfg-file'; f.hidden = true; let res = null, D;
    const read = () => { if (!ta.value.trim()) { out.replaceChildren(); res = null; return; } res = parseCfg(ta.value, App.S); out.replaceChildren(res ? el('dl', '', res.got.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', String(b))))) : el('p', 'bad', $t('没找到灵敏度设置。手柄的在 profile.cfg，鼠标的在 settings.cfg。'))); }; ta.addEventListener('input', read); f.onchange = async () => { const L = [...f.files]; if (!L.length) return; if (L.some(x => x.size > 2e6)) return UI.toast($t('文件太大，不像是游戏的配置文件')); ta.value = (await Promise.all(L.map(x => x.text()))).join('\n'); read(); };
    D = UI.dialog($t('导入游戏配置'), el('div', '', el('p', '', $t('手柄和视野：'), el('code', '', '%USERPROFILE%\\Saved Games\\Respawn\\Apex\\profile\\profile.cfg')), el('p', '', $t('鼠标：'), el('code', '', '%USERPROFILE%\\Saved Games\\Respawn\\Apex\\local\\settings.cfg')), el('p', 'sm', $t('把文件夹的位置复制到资源管理器的地址栏就能找到。两个文件可以一起选，只在你的浏览器里读取。')), ta, f, out), [{ n: $t('选择文件'), keep: true, f: () => { App.fsKeep = performance.now(); f.click(); } }, { n: $t('应用'), k: 'pri', keep: true, f: shut => { if (!res) return UI.toast($t('先选择文件或粘贴内容')); Object.assign(App.S, res.S, { cal: App.S.cal, binds: App.S.binds, nick: App.S.nick, welcomed: true }); App.sensDev = res.pad || !res.mouse ? (res.mouse ? App.sensDev : 'pad') : 'kb'; App.changed(); shut(); App.render(true); UI.toast($t`已套用：${$r((App.sensDev === 'kb' ? mouseName : sensName)(App.S))}`); } }, { n: $t('取消') }]);
  },

  // ── 手柄 ──
  pad(p) {
    const S = App.S, I = App.input, main = el('div', 'main'), side = el('aside', 'side'); p.className = 'page two'; p.append(main, side); const re = () => setTimeout(() => App.render(true));
    // A、B 和 X、Y 对调：给现在连着的这种手柄用，没连手柄就先当成 Switch 的
    const kind = () => (I.pad ? I.kind : 'ns'), kd = kind(), L = kd === 'ps' ? ['✕', '○', '□', '△'] : ['A', 'B', 'X', 'Y'], flip = (k, a, b, d) => UI.toggle($t`${$t(PADNAME[kd])}：${a}、${b} 对调`, { k: 'flip' + k, get: () => S.flip[kd][k], set: v => { S.flip[kd][k] = v; App.changed(); App.padState(); App.hint(); re(); if (k === 'ab' && I.face !== 'ns') UI.toast(v ? $t('对调好了，现在右边的键是确定') : $t('换回来了，现在下面的键是确定')); }, d: kd === 'ns' ? d : $t('打开以后，这两个键的作用互换。只对现在连着的这种手柄有效。') });
    main.append(el('div', 'rows',
      UI.pick($t('按键布局'), { d: $t('按住切换武器键不松，会把枪收起来，跑得更快。按开火或者瞄准，枪就拿出来。'), opts: BTN_SETS.map(b => ({ v: b.id, n: $t(b.n) })), get: () => S.btn, set: v => { if (v === 'cus' && !Object.keys(S.binds).length) S.binds = Object.fromEntries(ACTS.map(a => [a.id, BTN_SETS.find(q => q.id === S.btn)?.m?.[a.id] ?? a.b])); S.btn = v; App.changed(); re(); } }),
      S.btn === 'cus' && ACTS.map(a => { const r = UI.row($t(a.n), { cls: 'bd', k: 'b:' + a.id }, 'button'), g = el('span', 'vl'); r.append(g); r._act = () => Pages.capture(a); r.onclick = () => r._act(); return UI.bind(r, () => g.replaceChildren(UI.glyph(S.binds[a.id] ?? a.b))); }),
      flip('ab', L[0], L[1], $t('Switch 手柄的 A 在右边、B 在下面，和 Xbox 相反。打开以后，按印着 A 的键就是 A，按印着 B 的键就是 B。')), flip('xy', L[2], L[3], $t('Switch 手柄的 X 在上面、Y 在左边，和 Xbox 相反。打开以后，按印着 X 的键就是 X，按印着 Y 的键就是 Y。')),
      UI.toggle($t('扳机与肩键互换'), bug(() => S, 'swapTrig')), UI.pick($t('摇杆布局'), { opts: STICKS.map((s, i) => ({ v: i, n: $t(s.n), d: $t(s.d) })), ...bug(() => S, 'stick') }), UI.pick($t('扳机死区'), { opts: TRIG.map((s, i) => ({ v: i, n: $t(s.n), d: $t('扳机按下多少才算数。默认 12%，更高几档为估计。') })), ...bug(() => S, 'trig') }), UI.pick($t('移动死角'), { opts: DZ_MOVE.map((s, i) => ({ v: i, n: $t(s.n) })), ...bug(() => S, 'dzMove') }),
      UI.pick($t('瞄准方式'), { opts: [{ v: false, n: $t('按住') }, { v: true, n: $t('切换') }], ...bug(() => S, 'adsToggle') }), UI.pick($t('下蹲方式'), { opts: [{ v: false, n: $t('按住') }, { v: true, n: $t('切换') }], ...bug(() => S, 'crouchToggle') }), UI.toggle($t('自动冲刺'), { ...bug(() => S, 'autoSprint'), d: $t('向前推满就冲刺，不用按左摇杆。') }), UI.toggle($t('打空自动换弹'), bug(() => S, 'autoReload')), UI.toggle($t('上下反转'), bug(() => S, 'invY')), UI.toggle($t('左右反转'), bug(() => S, 'invX')),
      UI.range($t('震动强度'), { min: 0, max: 100, step: 10, get: () => S.rumble, set: v => { S.rumble = v; App.changed(); I.dev = I.pad ? 'pad' : I.dev; I.rumble(.7, .5, 120); }, fmt: v => (v ? v + '%' : $t('关')) }), UI.pick($t('按键图标'), { k: 'glyph', d: $t('不管接什么手柄，默认都按 Xbox 布局：下面的键是确定，右边的键是返回。选 Switch 图标的话，右边的键是确定。'), opts: [{ v: 'xbox', n: 'Xbox' }, { v: 'ps', n: 'PS' }, { v: 'ns', n: 'Switch' }, { v: 'pad', n: $t('跟着手柄换') }], get: () => S.glyph, set: v => { S.glyph = v; App.changed(); App.padState(); App.hint(); re(); } })));
    // 右侧：连接状态和实时画面
    const st = el('div', 'pst'), cv = el('canvas', 'pcv'), bt = el('div', 'pbt', Array.from({ length: 17 }, (_, i) => UI.glyph(i))), dr = el('p', 'sm'); side.append(st, cv, bt, dr);
    const draw = () => {
      const g = I.pad; st.replaceChildren(g ? el('div', '', el('b', '', $t`${$t(PADNAME[I.kind])} 已连接`), el('small', '', g.id.slice(0, 80)), !S.cal[g.id] && g.mapping !== 'standard' && el('p', 'bad', $t('浏览器没认出这个手柄，已经按最常见的顺序对应到 Xbox 布局。哪个键不对，就点“校准按键”。'))) : el('div', '', el('b', '', I.blockedPads ? $t('这个页面不允许读取手柄') : $t('没有检测到手柄')), el('p', '', I.blockedPads ? $t('当前窗口不让网页读手柄，聊天旁边的预览窗口常见这种情况。请在浏览器的新标签页里打开这个页面的链接。') : $t('用数据线或蓝牙连上电脑，然后按一下手柄上的任意键。浏览器要等你按了键才会让网页看到手柄。'))));
      const ac = el('div', 'acts'); if (g) { ac.append(UI.btn(S.cal[g.id] ? $t('重新校准') : $t('校准按键'), () => Pages.calibrate(), 'sm', { k: 'cal' })); if (S.cal[g.id]) ac.append(UI.btn($t('清除校准'), () => { delete S.cal[g.id]; App.changed(); draw(); }, 'sm', { k: 'uncal' })); const rb = UI.btn($t('测回报率'), async () => { UI.toast($t('一直转动右摇杆'), 1600); const n = await I.rate(); rate = n; UI.toast(n ? $t`浏览器每秒收到 ${n} 次新数据` : $t('没有收到数据，转动摇杆再试一次'), 4000); }, 'sm', { k: 'rate' }); ac.append(rb); } st.append(ac);
    }; let rate = 0; draw(); App.onPadChange = () => { if (kind() !== kd) App.render(true); else draw(); };
    const trail = []; App.tick = () => {
      const k = devicePixelRatio || 1, W = side.clientWidth - 30, H = 160; if (W < 50) return; const w = Math.min(W, 420); if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(H * k); cv.style.width = w + 'px'; cv.style.height = H + 'px'; } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, H); trail.push([...I.ax, App.t0]); while (trail[0][4] < App.t0 - 1500) trail.shift(); const R = 62, dz = [DZ_MOVE[S.dzMove].v, S.sensMode === 'alc' ? S.alc.dz / 100 : DZ_LOOK[S.dzLook].v];
      [0, 1].forEach(j => { const cx = j ? w - R - 34 : R + 34, cy = 70, a = I.ax[j * 2], b = I.ax[j * 2 + 1]; x.strokeStyle = '#7c8086'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); x.fillStyle = 'rgba(243,239,232,.12)'; x.beginPath(); x.arc(cx, cy, R * dz[j], 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,106,92,.55)'; x.lineWidth = 2; x.beginPath(); trail.forEach((t, i) => (i ? x.lineTo : x.moveTo).call(x, cx + t[j * 2] * R, cy + t[j * 2 + 1] * R)); x.stroke(); x.fillStyle = Math.hypot(a, b) > dz[j] ? '#ff6a5c' : '#f3efe8'; x.beginPath(); x.arc(cx + a * R, cy + b * R, 6, 0, TAU); x.fill(); x.fillStyle = '#f3efe8'; x.font = '15px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText(`${a.toFixed(2)}  ${(-b).toFixed(2)}`, cx, H - 6); const v = I.b[6 + j], tx = j ? w - 15 : 3; x.fillStyle = '#3a3e44'; x.fillRect(tx, 8, 12, 124); x.fillStyle = v > TRIG[S.trig].v ? '#ff6a5c' : '#b4b0a8'; x.fillRect(tx, 132 - 124 * v, 12, 124 * v); x.fillStyle = '#f3efe8'; x.fillRect(tx - 3, 132 - 124 * TRIG[S.trig].v, 18, 1.5); });
      [...bt.children].forEach((n, i) => n.classList.toggle('dn', !!I.on[i])); if (I.pad && I.quiet > 1) { const [a, b] = I.drift, need = b > .15 ? 2 : b > .03 ? 1 : 0, now = S.sensMode === 'alc' ? 9 : S.dzLook; dr.textContent = $j([$t`松手时的偏移：左 ${(a * 100).toFixed(1)}%，右 ${(b * 100).toFixed(1)}%。`, now < need ? $t('右摇杆偏移超过了死角，镜头会自己动，建议把死角调大一档。') : $t('在死角以内，不会自己动。')]); } else if (!I.pad) dr.textContent = '';
    }; App.showGun(false);
  },
  capture(a) {
    const S = App.S, D = UI.dialog($t`绑定：${$t(a.n)}`, el('p', '', $t('按下你想用的键。菜单键留给暂停，不能绑定。')), [{ n: $t('取消') }], { stay: true }); App.input.was.fill(1); App.grab = i => { if (i === 9 || i === 16) return UI.toast($t('菜单键不能绑定')); const old = S.binds[a.id] ?? a.b, other = ACTS.find(q => q.id !== a.id && (S.binds[q.id] ?? q.b) === i); if (other) { S.binds[other.id] = old; UI.toast($t`${$t(other.n)} 换到了 ${App.input.glyph(old)}`); } S.binds[a.id] = i; App.changed(); App.grab = null; D.shut(); UI.sync(); }; D.dlg._back = () => { App.grab = null; D.shut(); }; D.box.querySelector('.acts button').addEventListener('click', () => { App.grab = null; }, true);
  },
  calibrate() {
    const c = new Calib(App.input), id = App.input.pad.id, t = el('p', 'big'), n = el('p', 'sm'); const show = () => { t.textContent = c.step ? $t(c.step[0]) : ''; n.textContent = $t`第 ${Math.min(c.i + 1, CAL.length)} 步，共 ${CAL.length} 步。按住大约半秒。`; }; const end = ok => { App.cal = null; D.shut(); if (ok) { App.S.cal[id] = c.map; App.changed(); UI.toast($t('校准完成')); } App.render(true); };
    const D = UI.dialog($t('校准手柄'), el('div', '', t, n), [{ n: $t('没有这个键，跳过'), keep: true, f: () => { if (c.skip()) end(true); else show(); } }, { n: $t('取消'), keep: true, f: () => end(false) }], { stay: true }); show(); App.cal = () => { const i = c.i; if (c.tick()) end(true); else if (c.i !== i) { App.sfx.fx('ok'); show(); } };
  },

  // ── 设置 ──
  set(p) {
    const S = App.S, col = (...k) => el('div', 'main', k), sw = (n, c) => ({ v: c, n, c }); p.className = 'page even';
    const pc = v => v + '%', vol = (n, k) => UI.range(n, { min: 0, max: 100, step: 5, get: () => S[k], set: v => { S[k] = v; App.changed(); App.sfx.mix(); }, done: () => k === 'volShot' ? App.sfx.shot(WBYID[App.T.weapon]) : k === 'volHit' ? App.sfx.fx('head', 'hit') : 0, fmt: pc });
    const P = App.pace, say = el('p', 'say'), ua = navigator.userAgent, safari = /Safari\//.test(ua) && !/Chrome|Chromium|Android/.test(ua), rate = () => {
      const h = P.hz, f = P.fps, t = [!h ? $t('正在测量显示器的刷新率…') : f ? $t`显示器 ${h} 赫兹，现在每秒 ${f} 帧。` : $t`显示器 ${h} 赫兹。`]; if (h && h < 100) t.push(safari ? $t('Safari 默认最多 60 帧，用 Chrome 或 Edge 打开才能更高。') : $t('帧率最高等于显示器的刷新率。想要 120 帧以上，要用高刷新率的显示器，并且在系统的显示设置里把刷新率调上去。')); if (P.lv) t.push($t`为了保住帧率，清晰度自动降到了 ${Math.round(P.q * 100)}%。`); say.textContent = $j(t);
    }; App.onPace = () => { UI.sync(); }; UI.bind(say, rate);
    p.append(col(el('div', 'rows', UI.pick($t('语言 / Language'), { k: 'lang', opts: LANGS, get: () => LANGS[COL].v, set: v => { setTimeout(() => App.setLang(v)); } })), el('h3', '', $t('画面')), el('div', 'rows', UI.toggle($t('全屏'), { k: 'fs', get: () => App.full, set: () => App.toggleFull(), d: $t`键盘按 ${FS_KEY.join('+')}、手柄按视图键也能切换。打开以后，下次开始训练会自动全屏。` }), Pages.view(), Pages.angles(),
      UI.pick($t('帧率'), { k: 'fps', opts: () => [1, 2, 3, 4].filter(n => n === 1 || (P.hz || 60) / n >= 30).map(n => ({ v: n, n: P.hz ? $t`${Math.round(P.hz / n)} 帧` : [$t('最高'), $t('一半')][n - 1] || $t('更低') })), get: () => App.div, set: v => { S.div = v; P.reset(); App.changed(); App.resize(); }, d: $t('最高的一档和显示器的刷新率一样。电脑发热、风扇响的时候可以选低一点。') }), say,
      UI.toggle($t('帧率不够时自动降清晰度'), { get: () => S.autoRes, set: v => { S.autoRes = v; P.reset(); App.changed(); App.resize(); }, d: $t('对局中帧率连续一秒多上不去时，自动把画面调糊一点来保住帧率。准星和文字不受影响。') }), UI.range($t('渲染清晰度'), { min: 40, max: 100, step: 5, get: () => S.scale, set: v => { S.scale = v; P.reset(); App.changed(); App.resize(); }, fmt: pc, d: $t('帧率低就往下调，准星和文字不受影响。') }), UI.toggle($t('粒子效果'), bug(() => S, 'particles')), UI.pick($t('枪口闪光'), { opts: [{ v: 0, n: $t('关') }, { v: .5, n: $t('弱') }, { v: 1, n: $t('正常') }], ...bug(() => S, 'flash') }), UI.toggle($t('显示帧率'), bug(() => S, 'showFps')), UI.toggle($t('显示摇杆'), { ...bug(() => S, 'showStick'), d: $t('对局里在左下角显示两个摇杆的位置和当前转速。') })),
      el('h3', '', $t('准星与反馈')), el('div', 'rows', UI.pick($t('伤害数字'), { opts: [$t('叠加'), $t('浮动'), $t('两者'), $t('关闭')].map((n, v) => ({ v, n })), ...bug(() => S, 'dmgNum') }), UI.pick($t('靶子颜色'), { opts: [sw($t('红'), '#ff4a36'), sw($t('黄'), '#ffd23a'), sw($t('青'), '#25d3e6'), sw($t('紫'), '#d05bff'), sw($t('绿'), '#5fe04a')], ...bug(() => S, 'tint') }), UI.pick($t('腰射准星'), { opts: [sw($t('白'), '#ffffff'), sw($t('绿'), '#4dff6a'), sw($t('青'), '#35e8ff'), sw($t('粉'), '#ff6ad5'), sw($t('黄'), '#ffe63a')], ...bug(() => S, 'cross') }), UI.pick($t('瞄具分划'), { opts: [sw($t('红'), '#ff4a36'), sw($t('绿'), '#4dff6a'), sw($t('青'), '#35e8ff'), sw($t('粉'), '#ff6ad5'), sw($t('黄'), '#ffe63a')], ...bug(() => S, 'reticle') })), el('h3', '', $t('被打中时')), el('div', 'rows', UI.pick($t('屏幕边缘效果'), { k: 'hurtfx', opts: [$t('关'), $t('弱'), $t('正常')].map((n, v) => ({ v, n })), ...bug(() => S, 'hurtFx'), d: $t('打在护甲上，边缘亮护甲的颜色；打在身上，边缘变红；护甲碎了会有碎片。从哪边打来，哪边更亮。') }), UI.pick($t('画面晃动'), { k: 'hurtmv', opts: [$t('关'), $t('轻'), $t('重')].map((n, v) => ({ v, n })), ...bug(() => S, 'hurtMove'), d: $t('只是画面往旁边歪一下，准星不会动。现在的 Apex 里，被枪打中准星也不抖。') }))),
    el('div', 'main dock', el('h3', '', $t('声音')), el('div', 'rows', vol($t('总音量'), 'vol'), vol($t('枪声'), 'volShot'), vol($t('命中提示'), 'volHit'), vol($t('界面'), 'volUi')), el('h3', '', $t('攀爬加速（MB）和蹬墙跳')), el('div', 'rows', Pages.boost()), el('div', 'info', el('details', '', el('summary', 'f', $t('MB 怎么做')), el('ol', '', [$t('按住前冲向箱子或矮墙，跳起来，会自己翻上去。'), $t('看屏幕正中的圆圈。两边的括号碰到圆圈时，再按一次跳跃键。'), $t('翻完的那一刻会弹出去。摇杆往哪边推，就往哪边飞。'), $t('落地会自动滑一小段，这时接着跳，可以翻下一个箱子。')].map(t => el('li', '', t))), el('p', 'sm', $t('按早了只会普通地跳一下。先玩“MB 身法”这个训练，熟了再把提示关掉。'))), Pages.howWall()), this.keys(),
      el('h3', '', $t('其他')), el('div', 'pre', UI.btn($t('恢复默认设置'), () => UI.dialog($t('恢复默认设置？'), el('p', '', $t('灵敏度、手柄、键鼠、画面、声音都会回到初始值。成绩和项目不受影响。')), [{ n: $t('取消'), first: true }, { n: $t('恢复默认'), k: 'pri', f: () => { const { nick, last, lang } = S; Object.assign(S, cleanS(null), { nick, last, lang, full: App.full, welcomed: true }); P.reset(); App.changed(); App.sfx.mix(); App.resize(); App.render(true); } }]), 'sm')), Pages.about()));
    App.showGun(false);
  },
  // 视野和画面比例：设置页和暂停时都有
  view() {
    const S = App.S, how = UI.pick($t('比例和屏幕不同时'), { k: 'bars', opts: [{ v: false, n: $t('拉伸铺满'), d: $t('横向拉宽到整个屏幕，靶子和准星都变宽，和游戏里的拉伸一样。') }, { v: true, n: $t('留黑边'), d: $t('画面放在正中，不变形。') }], get: () => S.bars, set: v => { S.bars = v; App.changed(); App.resize(); } });
    return [UI.range($t('视野'), { k: 'fov', min: S_RANGE.fov[0], max: S_RANGE.fov[1], step: 1, ...bug(() => S, 'fov'), d: $t('和游戏里的视野数值一致，请和游戏设成一样。游戏里的滑块最高到 110；120 对应启动项 +cl_fovScale 1.7。') }),
      UI.pick($t('画面比例'), { k: 'asp', opts: [{ v: 'win', n: $t('跟随窗口') }, ...Object.keys(ASPECT).map(v => ({ v, n: v }))], get: () => S.asp, set: v => { S.asp = v; App.changed(); App.resize(); }, d: $t('和游戏里选的分辨率比例一致，比如 1440×1080 是 4:3。比例越窄，左右看到的越少。只影响对局，全屏时最准。') }), UI.bind(how, () => { how.hidden = S.asp === 'win'; })];
  },
  // 每种比例实际能看到多少度，全屏拉伸后靶子变宽多少
  angles() {
    const S = App.S, tb = el('table'), q = screen.width / screen.height, sc = Math.max(q, 1 / q), td = (on, a) => el('tr', on ? 'on' : '', a.filter(x => x != null).map((x, i) => el(i ? 'td' : 'th', '', x)));
    UI.bind(tb, () => { const st = !S.bars; tb.replaceChildren(el('caption', '', $t`视野 ${S.fov} 实际看到的角度`), el('thead', '', td(false, [$t('比例'), $t('左右'), $t('上下'), st ? $t('全屏拉伸后的靶子') : null])), el('tbody', '', Object.entries(ASPECT).map(([n, a]) => { const [h, v] = realFov(S.fov, a), r = Math.round((sc / a - 1) * 100); return td(S.asp === n, [n, h.toFixed(1) + '°', v.toFixed(1) + '°', st ? (!r ? $t('不变形') : r > 0 ? $t`宽 ${r}%` : $t`高 ${Math.round((a / sc - 1) * 100)}%`) : null]); }))); });
    return el('div', 'say', tb);
  },
  about() {
    const li = a => el('ul', '', a.map(t => el('li', '', t)));
    return el('details', 'about', el('summary', 'f', $t('哪些和游戏一致，哪些是近似')), el('h4', '', $t('按公开的游戏数据做的')), li([$t('1–8 档的转速、额外转速、启动时间和延迟；传统、稳定、线性曲线；小死角 15%；外圈 2%。'), $t('目标补偿的跟随强度：PC 0.3，主机 0.6，主机进 PC 房 0.49，主机 120 帧进 PC 房 0.47。开镜不会把准星拉过去，这也是游戏文件里写的。'), $t('武器的伤害、射速、弹匣、弹速，换弹、开镜和切枪的时间，来自 B 站 UP 主“老葛你又在打电动”的 31 赛季数据表。'), $t('12 把枪往左还是往右偏、什么时候换边，按 apexrecoilstrafing.com 的 31 赛季数据核对过。'), $t('走、跑、蹲、跳、急停、滑铲和滑铲跳的速度，键盘的空中转弯（TS），来自玩家整理的游戏参数。'), $t('视野数值换算成实际视角的公式，以及 4:3、16:10、16:9 能看到的范围。'), $t('鼠标每个计数转 0.022° × 灵敏度，开镜按视野折算。'), $t('瓦尔基里大招升到 150 米的时间，喷气背包和跳伞塔绳子的速度，来自玩家整理的资料。'), $t('近战每下 30 点伤害。'), $t('爬墙、翻越、MB 和蹬墙跳的时机、速度、轨迹，照带坐标读数的 120 帧游戏录像一帧一帧量的。'), $t('被枪打中时准星不会抖，这是第 22 赛季以后的规则。')]), el('h4', '', $t('近似或推测的')), li([$t('精细、高速两条曲线，大死角，以及扳机死区的中等到最高三档。'), $t('目标补偿的作用范围和边缘衰减，游戏没有公开。'), $t('目标补偿的减速 35%，还有压在人身上时额外转速会停，来自同一个引擎的 Titanfall 2。'), $t('摇杆推过 10% 才触发目标补偿。今年 7 月以后有这条规则，具体数字没有公开。'), $t('2 倍以上瞄具的转速缩放。'), $t('111 到 120 的视野。游戏的滑块没有这一段，按启动项 1.7 等于 120 平均分。'), $t('后坐力的力度来自较早赛季的公开脚本。复仇女神和 RE-45 没有公开的数据，力度是估计的。'), $t('C.A.R. 的腰射扩散。2026 年 12 月 9 日的更新调弱了，官方没给数值，这里还是更新前的。'), $t('空中转弯的力度和时间，不同资料差一点，这里用玩家测得最细的那份。'), $t('拿着枪做 MB 的速度。录像里手上拿的是传家宝，拿枪的按冲刺速度加 150 推算。'), $t('场地四周的岩壁不能爬，也不能蹬。'), $t('被打中时屏幕边缘的光、碎片和声音是自己做的，和游戏里的不一样。'), $t('平滑后坐力的强度，按社区实测的大约三分之一。游戏内部怎么算没有公开。'), $t('bug 灵敏度里，额外转速是否也乘倍率，没有公开说明，所以做成了开关。'), $t('42bug 的 1.8 和 43bug 的 1.0 是按转速折算的起点。'), $t('鼠标开镜时，游戏会先把视野取整再折算，和这里相差不到 1%。'), $t('键鼠的辅助瞄准。游戏里没有，这里照搬手柄的算法。'), $t('大招起飞中间怎么加速，坐跳伞塔时跳下来再挂上的时间。'), $t('近战出手的快慢和距离。传家宝是自己做的模型，和游戏里的不一样。')]), el('p', 'sm', $t('非官方练习工具，与 EA、Respawn 无关。枪械模型、场景和声音都是自己做的。')));
  },

  // ── 成绩 ──
  rec(p) {
    const st = App.store, by = new Map(); for (const r of st.hist) { const q = by.get(r.k); if (!q) by.set(r.k, [r]); else q.push(r); } const L = [...by.entries()].map(([k, a]) => ({ k, a: a.sort((x, y) => x.t - y.t), t: Math.max(...a.map(x => x.t)) })).sort((a, b) => b.t - a.t).slice(0, 60); p.className = 'page two rec';
    if (!L.length) { p.append(el('div', 'main empty', el('h2', '', $t('还没有成绩')), el('p', '', $t('打完一局计时训练，这里会出现成绩走势，还能比较不同灵敏度的平均分，比如 41bug 3.2 和 3.3 哪个更适合你。')), UI.btn($t('去训练'), () => App.tab('train'), 'pri'))); App.showGun(false); return; }
    const list = el('div', 'main list'), side = el('aside', 'side'); if (!L.some(x => x.k === App.recKey)) App.recKey = L[0].k;
    const fill = () => { const x = L.find(q => q.k === App.recKey), l = x.a.at(-1), m = SCORE[l.m] || SCORES[0], u = unitOf(m), best = st.bestOf(x.k), rows = x.a.slice(-20), pure = x.a.filter(r => r.s !== MIXED), kinds = new Set(pure.map(r => r.s)); side.replaceChildren(el('h2', '', recName(l)), el('p', 'sm', $r(l.c)), el('div', 'nums', [[$t('最好'), best.v + u], [$t('最近一次'), l.v + u], [$t('局数'), x.a.length]].map(([a, b]) => el('div', '', el('small', '', a), el('b', '', String(b))))), el('h3', '', $t`最近 ${rows.length} 局的${$t(m.n)}`), Chart.trend(el('div', 'chart tr'), rows, u, m.low), el('h3', '', $t('不同灵敏度的平均成绩')), kinds.size > 1 ? Chart.compare(pure, u, m.low) : el('p', 'sm', $t('换一个倍率再打几局同样的训练，这里就能对比。'))); };
    for (const x of L) { const l = x.a.at(-1), b = el('button', 'f it' + (x.k === App.recKey ? ' on' : ''), el('b', '', recName(l)), el('small', '', [$r(l.c), $t`${x.a.length} 局`].filter(Boolean).join(' · '))); b.type = 'button'; b.dataset.k = 'r:' + x.k; if (x.k === App.recKey) b.dataset.first = ''; b.addEventListener('focus', () => { if (App.recKey === x.k) return; App.recKey = x.k; for (const q of list.querySelectorAll('.on')) q.classList.remove('on'); b.classList.add('on'); fill(); }); list.append(b); }
    p.append(list, side); fill(); App.showGun(false);
  },
};

// ── 开始画面、暂停和结算 ──
const Panels = {
  title() {
    const n = $('title'), go = UI.btn('', () => App.go(), 'pri t-go', { k: 'start' }), menu = UI.btn('', () => App.toMenu(), 't-menu', { k: 'menu' }), full = UI.btn('', () => App.toggleFull(), 't-menu', { k: 'full' }), now = el('div', 't-now'), say = el('p', 't-say'), keys = el('div', 't-keys'); go.dataset.first = '';
    this.t = { go, menu, full, say, keys }; n.replaceChildren(el('claude-share'), el('div', 't-lang', LANGS.map((l, i) => { const b = UI.btn(l.n, () => App.setLang(l.v), i === COL ? 'on' : '', { k: 'lang:' + l.v }); b.lang = l.tag; b.setAttribute('aria-pressed', i === COL); return b; })), el('div', 't-gun'), el('div', 't-in', el('h2', '', $t('Apex 手柄练枪')), now, el('div', 'acts', go, menu, full), say, keys)); n.onclick = e => { if (!e.target.closest('button, claude-share')) App.go(); };
    UI.bind(now, () => { const s = App.selected(), o = App.optic(), p = (a, b) => el('p', '', el('b', '', a), el('span', '', ...b.split(' · ').flatMap((x, i) => [i ? ' · ' : '', el('span', 'nb', x)]))); now.replaceChildren(p(s.title, $r(s.cfg)), p($r(App.sname(o)), feel(o))); });
  },
  // 换了设备、连上手柄时更新文字
  titleText() {
    const I = App.input, { go, menu, full, say, keys } = this.t, pad = !!I.pad, stop = !pad && I.blockedPads, touch = document.body.dataset.dev === 'touch', g = id => UI.glyph(I.btnOf(id)), w = t => el('kbd', '', t);
    go.replaceChildren(el('span', '', touch && !pad ? $t('按手柄任意键开始') : $t('按任意键开始'))); menu.replaceChildren(...[pad ? UI.glyph(3) : touch ? '' : w('Esc'), $t('更多训练和设置')].filter(Boolean)); full.replaceChildren(...[...(pad ? [UI.glyph(8)] : touch ? [] : FS_KEY.map(w)), App.full ? $t('退出全屏') : $t('全屏')].filter(Boolean)); full.hidden = touch && !document.fullscreenEnabled;
    say.classList.toggle('bad', stop); say.textContent = stop ? $t('这个窗口读不到手柄。用浏览器的新标签页打开这个链接，手柄就能用。') : pad ? $t`${$t(PADNAME[I.kind])}已连接` : touch ? $t('先把手柄连到手机或平板上。') : $t('手柄按任意键，没有手柄就点一下鼠标。');
    const row = (t, L) => el('p', '', el('small', '', t), L.map(([k, n]) => el('span', '', k, n))); keys.replaceChildren(...[!stop && row($t('手柄'), [[g('fire'), $t('开火')], [g('ads'), $t('开镜')], [[g('mulDn'), g('mulUp')], $t('调灵敏度')], [UI.glyph(9), $t('暂停')]]), !pad && !touch && row($t('键鼠'), [[w($t('左键')), $t('开火')], [w($t(ADS_KEYS.find(k => k.v === App.S.adsKey).n)), $t('开镜')], [[w('['), w(']')], $t('调灵敏度')], [w('Esc'), $t('暂停')]])].filter(Boolean));
  },
  // 这个窗口不让全屏：嵌在别的网页里就给出网址，单独打开的就说浏览器自带的快捷键
  noFull() {
    if (window === window.top) return UI.toast($t`这个浏览器不让网页全屏。按 ${/Mac/.test(navigator.platform) ? 'Control+Command+F' : 'F11'}，让整个浏览器全屏`, 5000);
    UI.dialog($t('这个窗口不能全屏'), el('p', '', $t('在浏览器里打开下面的网址，就能全屏玩：'), el('code', '', SITE)), [{ n: $t('打开网址'), k: 'pri', f: () => window.open(SITE, '_blank', 'noopener') }, { n: $t('返回') }]);
  },
  // 浏览器的“鼠标手势”会抢走右键。网页拦不住，只能请玩家关掉，或者换个开镜键。go 是关好以后接着做的事
  gesture(go, caught) {
    const S = App.S, url = 'edge://settings/appearance/browserBehavior/mouseGestures', code = el('code', 'f', url), done = () => { S.told = true; App.changed(); go?.(); }; code.tabIndex = -1;
    const copy = async () => { try { await navigator.clipboard.writeText(url); UI.toast($t('地址已复制')); } catch { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); UI.toast($t('自动复制不了，地址已选中，按 Ctrl+C 复制')); } };
    const body = EDGE ? el('div', '', el('p', '', caught ? $t('Edge 把“按住右键移动鼠标”当成了它的“鼠标手势”。关掉这个功能就好，只用关一次：') : $t('Edge 自带的“鼠标手势”会抢走右键：一开镜就弹出盖住屏幕的窗口，还可能把网页关掉。先把它关掉，只用关一次：')), el('ol', '', el('li', '', $t('点下面的“复制地址”，新开一个标签页，粘贴到地址栏，按回车。'), code), el('li', '', $t('把第一个开关“启用鼠标手势”关掉。')), el('li', '', $t('回到这里，点“关好了”。')))) : el('div', '', el('p', '', $t('有的浏览器会把“按住右键移动鼠标”当成“鼠标手势”，网页拦不住。')), el('p', '', $t('在浏览器的设置里搜“鼠标手势”，把它关掉。不想关的话，就换一个开镜键。')));
    const D = UI.dialog(EDGE ? $t('先关掉 Edge 的鼠标手势') : $t('右键被浏览器抢走了'), body, [EDGE && { n: $t('复制地址'), k: 'pri', keep: true, f: copy }, { n: EDGE ? $t('关好了') : $t('知道了'), f: done }, { n: $t('换个开镜键'), f: () => { const T = UI.dialog($t('用哪个键开镜？'), el('div', 'acts', ADS_KEYS.slice(1).map((k, i) => { const b = UI.btn($t(k.n), () => { S.adsKey = k.v; App.changed(); T.shut(); UI.sync(); UI.toast($t`开镜键改成了 ${$t(k.n)}`); go?.(); }, '', { k: 'ak:' + k.v }); if (!i) b.dataset.first = ''; return b; })), null, { back: () => Panels.gesture(go, caught) }); } }].filter(Boolean)); return D;
  },
  quick() {
    const S = App.S, R = [], { optic: o, fov } = App.game.gun, k = o.key; if (App.kb) { const num = { step: .1, type: true, log: true, fine: true, fmt: decText }; return [UI.range($t('鼠标灵敏度'), { min: .1, max: 20, ...num, ...bug(() => S, 'mouse'), note: () => cm(mouseCm(S)) }), UI.range(S.mousePer ? $t`${$t(ZOOM_KEYS[k])} 开镜倍率` : $t('开镜倍率'), { min: .1, max: 3, ...num, get: () => mouseMul(S, o), set: v => { if (S.mousePer) S.mouseMul[k] = v; else S.mouseAds = v; App.changed(); }, note: () => cm(mouseCm(S, mouseZoom(S, o, fov))) }), UI.pick($t('辅助瞄准'), { k: 'kaaq', cycle: true, opts: aaOpts(), get: () => (S.kaa ? S.kaaPreset : 5), set: v => { S.kaa = v !== 5; if (S.kaa) S.kaaPreset = v; App.changed(); } }), Pages.smooth(true)]; }
    if (S.sensMode === 'bug') { const M = () => S.bugMul[S.bugBase - 1]; R.push(UI.pick($t('档位'), { opts: [1, 2, 3].map(i => ({ v: i, n: `4${i}bug` })), ...bug(() => S, 'bugBase') }), UI.range(S.bugSplit ? $t`${$t(ZOOM_KEYS[k])} 倍率` : $t('开镜倍率'), { min: MUL.min, max: MUL.max, step: MUL.step, fine: true, get: () => M()[k], set: v => { S.bugSplit ? (M()[k] = v) : M().fill(v); App.changed(); }, fmt: mulText, note: () => deg(resolveSens(S, o).ads[0]) })); }
    else if (S.sensMode === 'num') R.push(UI.range($t('视角灵敏度'), { min: 1, max: 8, step: 1, ...bug(() => S, 'look') }), UI.range($t('瞄准镜灵敏度'), { min: 1, max: 8, step: 1, get: () => (S.perOptic ? S.adsLv[k] : S.ads), set: v => { S.perOptic ? (S.adsLv[k] = v) : (S.ads = v); App.changed(); }, note: () => deg(resolveSens(S, o).ads[0]) })); else R.push(UI.range($t('ADS 左右移动速度'), { min: 0, max: 500, step: 1, get: () => S.alc.aYaw, set: v => { S.alc.aYaw = v; App.changed(); } }), UI.range($t('ADS 上下移动速度'), { min: 0, max: 500, step: 1, get: () => S.alc.aPitch, set: v => { S.alc.aPitch = v; App.changed(); } }));
    if (S.sensMode !== 'alc') R.push(UI.pick($t('响应曲线'), { opts: CURVES.map((c, i) => ({ v: i, n: $t(c.n) })), ...bug(() => S, 'curve') }), UI.pick($t('死角'), { opts: DZ_LOOK.map((c, i) => ({ v: i, n: $t(c.n) })), ...bug(() => S, 'dzLook') })); R.push(UI.pick($t('目标补偿'), { cycle: true, opts: aaOpts(), ...bug(() => S, 'aaPreset') }), Pages.smooth(true)); return R;
  },
  pause(why) {
    const g = App.game, r = App.run, free = !r.spec.time && !r.spec.goal, n = $('panel'), acts = el('div', 'acts v', UI.btn($t('继续'), () => App.resume(), 'pri'), UI.btn($t('重新开始'), () => App.restart()), !r.spec.weapon && free && UI.btn($t('换武器'), () => { const s = g.cur; Pages.weaponGrid(s ? 'weapon2' : 'weapon', id => { const T = App.T; T[s ? 'weapon2' : 'weapon'] = id; App.changed(); g.setWeapon(id, s ? T.optic2 : T.optic); App.gunChanged(); App.resume(); }, s ? null : r.b?.guns); }), g.st.shots > 0 && UI.btn($t('结束并看成绩'), () => App.finish()), fsBtn(), UI.btn(r.back === 'edit' ? $t('回到编辑器') : $t('退出训练'), () => App.quit())); acts.querySelector('button').dataset.first = '';
    n.className = 'panel pause'; n.replaceChildren(el('div', 'box wide', el('h2', '', why || $t('已暂停')), el('p', 'sm', r.title), el('div', 'pp', acts, el('div', 'rows', this.quick(), Pages.view())))); UI.open(n, () => App.resume());
  },
  result(q) {
    const { rec, old } = q, g = App.game, r = App.run, st = g.st, m = SCORE[r.spec.score], u = unitOf(m), pc = (a, b) => (b ? Math.round(1000 * a / b) / 10 + '%' : '—'), w = WBYID[r.spec.weapon || r.T.weapon], sh = SHIELDS[r.spec.groups[0].shield].v, best = ttk(w, r.spec.groups[0].hp + sh, false, r.spec.lvl >= 0 ? r.spec.lvl : r.T.lvl)[1], avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), n = $('panel');
    const cells = [[$t('命中率'), pc(st.hits, st.shots), $t`${st.hits} / ${st.shots} 发`], [$t('爆头率'), pc(st.heads, st.hits), $t`${st.heads} 发#爆头`], [$t('准星停留率'), pc(st.onT, st.aimT), $t('准星压在目标上的时间')]]; if (st.errN > 20) cells.push([$t('平均偏差'), (st.err / st.errN).toFixed(1) + '°', $t('开火时准星离目标中线')]); if (st.dmg && r.spec.score !== 'dmg') cells.push([$t('总伤害'), String(st.dmg), $t`每秒 ${Math.round(st.dmg / Math.max(1, g.elapsed))}`]); if (st.ttk.length && !r.spec.one) cells.push([$t('平均击倒用时'), $t`${avg(st.ttk).toFixed(2)} 秒`, $t`全中身体 ${best.toFixed(2)} 秒`]); if (r.spec.one && st.react.length) cells.push([$t('平均每个用时'), $t`${avg(st.react).toFixed(2)} 秒`, $t('从出现到打掉')]); if (st.deaths) cells.push([$t('被打倒'), $t`${st.deaths} 次`, '']); if (st.got) cells.push([$t('挨了伤害'), String(st.got), $t`每次击倒平均挨 ${Math.round(st.got / Math.max(1, st.kills))}`]);
    if (r.spec.score === 'mb') { const q = st.mb, tm = n => $t`${n} 次`; cells.unshift([$t('成功率'), pc(q.ok, q.n), $t`翻了 ${q.n} 次`], [$t('按早了'), tm(q.early), $t('括号还没碰到圆圈')], [$t('按晚了'), tm(q.late), $t('已经翻完了')], [$t('没按'), tm(q.miss), ''], [$t('平均提前'), q.ok ? $t`${Math.round(1000 * q.at / q.ok)} 毫秒` : '—', $t('翻完前多久按的，150 以内都行')]); }
    if (r.spec.score === 'wb') { const q = st.wb, tm = n => $t`${n} 次`, up = v => (q.ok ? $t`${(v / M).toFixed(1)} 米` : '—'); cells.unshift([$t('成功率'), pc(q.ok, q.n + q.early), $t`蹬了 ${q.n} 次`], [$t('平均弹高'), up(q.up / q.ok), $t('离起跳的地面')], [$t('最高一次'), up(q.top), $t('最多 3.2 米左右')], [$t('按早了'), tm(q.early), $t('还没碰到墙')], [$t('太低'), tm(q.low), $t('离地不到 0.5 米')], [$t('太高'), tm(q.high), $t('离地超过 1.2 米')], [$t('没松前推'), tm(q.held), $t('只往上，不往外')]); } if (st.reach) cells.push([$t('被贴到'), $t`${st.reach} 次`, '']); if (st.missed) cells.push([$t('漏掉'), $t`${st.missed} 个`, $t('没打掉就跑了')]);
    // 落后和超前：给出一个可以马上试的调整
    const S = App.S, sway = r.id === 'sway' ? Beat.sums(g.beat.sum) : null, lag = !sway && st.lagN > 60 ? st.lag / st.lagN : null; if (sway) cells.push([$t('换边时机'), sway.off == null ? '—' : offText(sway.off), $t`换了 ${g.beat.sum.n} 次`]); let tip = null, again = null; if (lag != null) { const slow = lag > .62, fast = lag < .38; tip = $j([$t`目标移动时，准星有 ${Math.round(lag * 100)}% 的时间落后，${Math.round((1 - lag) * 100)}% 的时间超前。`, slow ? $t('可能是转速偏低，也可能是变向时反应慢了。可以用高一档打一局对比。') : fast ? $t('经常冲过头，可以用低一档打一局对比。') : $t('比较均衡。')]); if (App.kb && (slow || fast) && !r.mixed) { const o = g.gun.optic, v = nudge(mouseMul(S, o), slow ? 1 : -1, .1, ...S_RANGE.mouseAds); again = UI.btn($t`用开镜 ${decText(v)} 再打一局`, () => { if (S.mousePer) S.mouseMul[o.key] = v; else S.mouseAds = v; App.changed(); App.restart(); }); } else if (S.sensMode === 'bug' && (slow || fast) && !r.mixed) { const k = g.gun.optic.key, a = S.bugMul[S.bugBase - 1], v = Math.round(clamp(a[k] + (slow ? .1 : -.1), MUL.min, MUL.max) * 10) / 10; again = UI.btn($t`用 ${mulText(v)} 再打一局`, () => { S.bugSplit ? (a[k] = v) : a.fill(v); App.changed(); App.restart(); }); } }
    if (r.spec.score === 'mb') { const q = st.mb, bad = q.early + q.late + q.miss; tip = App.S.mb === 'off' ? $t('攀爬加速是关着的，在“设置”里打开。') : !q.n ? $t('按住前冲向箱子，跳起来就会自己翻上去。') : bad <= q.ok * .15 ? $t('很稳了。可以把提示关掉，或者换高一点的箱子。') : q.early >= bad / 2 ? $t('多半是按早了。等括号碰到圆圈再按，不用急。') : q.late >= bad / 2 ? $t('多半是按晚了。括号快碰到圆圈时就准备按。') : $t('很多次翻完了没有按。翻上去的后半段再按一次跳跃键。'); }
    if (r.spec.score === 'wb') { const q = st.wb, bad = q.early + q.low + q.high + q.held; tip = !q.n && !q.early ? $t('朝着墙冲刺，滑铲起跳，松开前推，碰到墙再按一次跳跃。') : bad <= q.ok * .2 ? $t('很稳了。试试把提示关掉，或者弹出去以后在空中转身打靶。') : q.early >= bad / 2 ? $t('多半是按早了。等人真的贴到墙上再按。') : q.held >= bad / 2 ? $t('起跳以后把前推松开，才会往外弹。') : q.high >= bad / 2 ? $t('多半是太高了。早一点起跳，或者用滑铲起跳，它跳得矮一点。') : q.low >= bad / 2 ? $t('多半是太低了。离墙再近一点起跳。') : $t('先固定一种起跳来练：橙线滑铲，绿线起跳。'); }
    if (sway?.off != null) tip = sway.off > .08 ? $t('你总是晚一点才换边。别等箭头变了再动，看着节奏条提前换。') : sway.off < -.08 ? $t('你换边太早了，等提示音响了再动。') : sway.p >= 85 ? $t('换边的时机不错。把节奏提示关掉一样，再打一局试试。') : $t('换边的时机对了，中间也要一直按住方向，别松手。');
    const hist = r.rk ? App.store.of(r.rk).slice(-20) : [], diff = old && rec ? Math.round((rec.v - old.v) * 100) / 100 : 0, good = old && rec && App.store.better(rec, old), a1 = UI.btn($t('再来一局'), () => App.restart(), 'pri'); a1.dataset.first = '';
    const head = el('div', 'rs', el('small', '', $t(m.n)), el('b', '', `${g.score()}${u}`), el('span', '', !rec ? $t('没有计入成绩') : !old ? $t('这组设置的第一次成绩') : good ? $t`新的最好成绩，之前是 ${old.v}${u}` : $t`最好成绩 ${old.v}${u}，差 ${Math.abs(diff)}${u}`));
    const right = el('div', 'rr', hist.length > 1 && [el('h3', '', $t`最近 ${hist.length} 局`), Chart.trend(el('div', 'chart tr'), hist, u, m.low)], (r.id === 'recoil' || sway) && g.last && [el('h3', '', $t('最后一梭子的弹着点')), Chart.marks(el('canvas'), g.last, 250, 220)], tip && el('p', 'tipx', tip));
    n.className = 'panel result'; n.replaceChildren(el('div', 'box wide', el('h2', '', r.title), el('p', 'sm', [r.cfg, rec?.s || App.sname(g.gun.optic)].filter(Boolean).map(x => $r(x)).join(' · ')), el('div', 'rg2', el('div', '', head, el('div', 'cells', cells.map(([a, b, c]) => el('div', '', el('small', '', a), el('b', '', b), el('span', '', c))))), right), el('div', 'acts', a1, again, UI.btn($t('调灵敏度'), () => { App.quit(true); App.tab('sens'); }), UI.btn(r.back === 'edit' ? $t('回到编辑器') : $t('返回'), () => App.quit())))); UI.open(n, () => App.quit());
  },
  welcome() {
    const S = App.S, pick = f => () => { f(); S.welcomed = true; App.changed(); App.render(true); }, b = i => pick(() => { S.sensMode = 'bug'; S.bugBase = i; S.look = 4; S.curve = 4; }), done = () => { S.welcomed = true; App.changed(); }, at = i => { const q = App.optic(); return $t`倍率 ${mulText(S.bugMul[i - 1][q.key])}，开镜 ${deg(resolveSens({ ...S, sensMode: 'bug', bugBase: i, look: 4 }, q).ads[0])}`; };
    const o = (n, d, f, first) => { const x = UI.btn('', () => { D.shut(); f(); }, 'big2'); x.replaceChildren(el('b', '', n), el('small', '', d)); if (first) x.dataset.first = ''; return x; };
    const kb = o($t('键盘鼠标'), $t('填鼠标灵敏度和开镜倍率'), () => { done(); App.tab('sens', 'kb'); }, App.kb);
    const D = UI.dialog($t('你在游戏里用什么灵敏度？'), el('div', 'wl', el('p', '', $t('选一个起点，之后随时能改，倍率可以 0.1 一档地调。')), el('div', 'wlg', App.kb && kb, o('41bug', at(1), b(1), !App.kb), o('42bug', at(2), b(2)), o('43bug', at(3), b(3)), o($t('4-3 线性'), $t('数字灵敏度'), pick(() => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.curve = 4; })), o($t('4-3 传统'), $t('数字灵敏度'), pick(() => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.curve = 0; })), !App.kb && kb, o($t('从游戏导入'), $t('读取游戏的配置文件'), () => { done(); App.tab('sens'); Pages.importCfg(); }))), null, { wide: true, back: done });
  },
};
