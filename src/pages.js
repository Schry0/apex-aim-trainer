// ───────────────────────── 页面：训练、灵敏度、手柄、设置、成绩、暂停、结算 ─────────────────────────
const TABS = [['train', '训练'], ['mv', '身法'], ['vs', '对战'], ['work', '创意工坊'], ['look', '皮肤#页面'], ['rec', '成绩', 'chart'], ['ctl', '操作#设置', 'pad'], ['pix', '画质', 'screen'], ['set', '设置', 'gear']];          // 左边是玩的；带图标的是成绩和各种设置，靠到右上角
const bug = (o, k) => ({ get: () => o()[k], set: v => { o()[k] = v; App.changed(); } });
const MIXED = '中途改过';                                                    // 一局里换过灵敏度，不参与对比
const deg = v => $t`${Math.round(v * 10) / 10}°/秒`;
// 推满横转一圈要多久：基础转速立刻生效，额外转速先等延迟再线性升满
const spinTime = q => { const [y, , e, , t, d] = q; return (360 + e * (d + t / 2)) / Math.max(1, y + e); };
// 一句话说清现在的手感：手柄说开镜转速，键鼠说转一圈要移动多远
// 手指从屏幕中间滑到边上，视角转多少度。开着镜按开镜算
const swipeDeg = (S, o, W = Math.max(innerWidth, innerHeight)) => SWIPE * S.tSens / 100 * W / 2 * (o ? touchZoom(S, o, o.fov) : 1);
const cm = v => $t`${v < 100 ? Math.round(v * 10) / 10 : Math.round(v)} 厘米`, feel = (o, pre) => { const d = deg(resolveSens(App.S, o).ads[0]); return App.kb ? $t`转一圈 ${cm(mouseCm(App.S))}（${App.S.dpi} DPI）` : App.tp && App.S.tMode === 'swipe' ? $t`滑过半个屏幕转 ${Math.round(swipeDeg(App.S, o))}°` : pre ? $t`${pre}开镜 ${d}` : $t`开镜 ${d}`; };
// 成绩的单位；成绩的名字：自带项目跟着语言走，玩家自己的项目原样显示
const unitOf = m => (m.pct ? '%' : m.low ? ' ' + $t('秒') : ''), recName = r => (/^(m:|n\|)/.test(r.k) ? r.n : $t(r.n));
const fsBtn = cls => { const b = UI.btn('', () => App.toggleFull(), cls, { k: 'full' }); return UI.bind(b, () => { b.textContent = App.full ? $t('退出全屏') : $t('全屏'); b.hidden = App.noFs; }); };
const byKey = i => OPTICS.flatMap(o => [o, o.alt]).find(o => o && o.key === i && o.id !== 'iron');
// 嵌在别的网页里不让全屏时，请玩家改开这个网址
// “操作设置”是一个窗口，里面这几页，上面一排切换。菜单里、对局暂停时都从这里调
const CTL = [['pad', '手柄'], ['kb', '键鼠#页面'], ['tp', '触屏'], ['aim', '辅助瞄准']];
// “皮肤”里分四页，上面一排按钮切换；tabOf 是某一页算在哪一栏
const LOOKS = [['gun', '枪械'], ['heir', '传家宝'], ['hand', '手套'], ['xhair', '准星']], tabOf = k => (LOOKS.some(x => x[0] === k) ? 'look' : CTL.some(x => x[0] === k) ? 'ctl' : k);
const SITE = 'https://schry0.github.io/apex-aim-trainer/';
const Pages = {
  // 左边一列里的一项：选中就换右边的内容，再按一次确定就开始
  item(list, fill, key, n, sub, on, pick) {
    const b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', n), sub && el('small', '', sub)); b.type = 'button'; b.dataset.k = 'it:' + key; if (on) b.dataset.first = ''; b._once = true; b._act = () => App.play();
    b.addEventListener('focus', () => { if (b.classList.contains('on')) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; pick(); App.changed(); fill(); }); b.addEventListener('dblclick', () => App.play()); return b;
  },
  // ── 身法：左边选动作，中间是动图、分步做法和选项，右边是要点 ──
  mv(p) {
    const T = App.T, S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), tip = el('div', 'wpn hk tips'); p.className = 'page train mvp'; App.showGun(false);
    const fill = () => {
      const s = App.selected(), d = s.b, say = () => [el('h3', '', $t('要点')), el('ul', '', d.tips.map(t => el('li', '', $t(t))))], has = k => d.opts.includes(k), film = App.film = new Film(d), how = el('ol', 'how'), only = el('p', 'in'), R = [];
      film.onStep = k => [...how.children].forEach((c, i) => c.classList.toggle('on', i === k)); UI.bind(how, () => { const k = [App.kb, App.tp, App.input.face, S.mb, JSON.stringify([S.keys, S.btn, S.binds, S.flip])].join(); if (how.sig === k) return; how.sig = k; how.replaceChildren(...d.how.map(([ks, t]) => el('li', '', el('span', '', $t(t)), el('span', 'ks', ks.flatMap(x => UI.acts(x)))))); });
      UI.bind(only, () => { only.hidden = d.dev !== 'kb' || App.kb; only.textContent = $t('现在用的不是键盘，这个动作做不出来，可以先看示范。'); });
      const V = []; R.push(this.slow(), this.steps()); if (['mb', 'surf', 'sg', 'wall', 'fat'].includes(d.id)) V.push(Pages.hint()); if (has('high')) R.push(this.high()); if (has('fps')) R.push(UI.pick($t('按多少帧算'), { k: 'fps', opts: TECH_FPS.map(v => ({ v, n: String(v) })), ...bug(() => T, 'fps'), d: $t('填你在游戏里的帧数。60 帧时一帧是 16.7 毫秒，144 帧时只有 6.9 毫秒，帧数越高越难。') }));
      if (has('mbk')) V.push(...Pages.boost(true)); if (has('dur')) R.push(this.dur()); V.push(Pages.weapon($t('武器'), 'weapon'), Pages.optic($t('瞄具'), 'weapon', 'optic', s.spec), Pages.scene());
      const go = UI.btn($t('开始练习'), () => App.play(), 'pri', { id: 'go', k: 'go' }), see = UI.btn($t('看示范'), () => App.play('menu', true), '', { k: 'watch' });
      opts.replaceChildren(el('div', 'hd', el('h2', '', s.title), el('p', '', s.desc)), film.root, how, only, el('div', 'wpn hk tips lo', say()), el('div', 'fillh', el('div', 'rows', R), UI.fold('mv', el('div', 'rows', V), ['mb', 'mbUi'])), el('div', 'go', go, see, this.bestLine())); opts.scrollTop = 0; tip.replaceChildren(...say()); UI.sync(); App.layout();
    };
    for (const d of TECHS) list.append(this.item(list, fill, d.id, $t(d.n), $t(LEVELS[d.lv]) + (d.dev === 'kb' ? ' · ' + $t('只有键盘能做') : ''), T.mv === d.id, () => { T.mv = d.id; })); p.append(list, opts, el('aside', 'show', tip)); UI.sync(); fill();
  },
  slow() { return UI.pick($t('慢放'), { k: 'slow', opts: SLOW.map(v => ({ v, n: v === 1 ? $t('正常') : v * 100 + '%' })), get: () => App.T.slow, set: v => App.slow(v), d: $t('对局里的时间走慢一点，先把按键的顺序和节奏练熟，再调回正常。不同速度的成绩分开记。') }); },
  steps() { return UI.toggle($t('分步提示'), { k: 'steps', ...bug(() => App.T, 'steps'), d: $t('对局里显示现在该做哪一步，还有一条时机条：竖线走进绿色就是该按的时候。') }); },
  high() { return UI.pick($t('箱子高度'), { k: 'high', opts: HIGH.map((h, i) => ({ v: i, n: $t(h.n) })), ...bug(() => App.T, 'high'), d: $t('矮的 1.1 米，中等 1.7 米，高的 2.6 米要先爬一小段。') }); },
  dur() { return UI.pick($t('时长'), { opts: [30, 60, 90, 120].map(v => ({ v, n: $t`${v} 秒` })), ...bug(() => App.T, 'dur') }); },
  // “开始”下面的一行：这组设置的最好成绩
  bestLine() { const n = el('p', 'best'); return UI.bind(n, () => { const q = App.selected(), r = App.store.bestOf(kbKey(q.key + (App.af ? '|af' : ''), App.dk)), m = SCORE[q.spec.score]; n.textContent = r ? $t`最好成绩 ${r.v}${unitOf(m) || ' ' + $t(m.u, r.v)}（${$r(r.s)}）` : $t('这组设置还没有成绩。'); }); },
  // ── 训练 ──
  train(p) {
    const list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show'); const T = App.T;
    const it = (...a) => this.item(list, () => fill(), ...a);
    for (const b of BUILTIN) if (!b.mv) list.append(it(b.id, $t(b.n), '', !T.map && T.id === b.id, () => { T.id = b.id; T.map = ''; }));
    const mine = App.store.mine; if (mine.length) list.append(el('h3', '', $t('我的项目'))); for (const m of mine) list.append(it(m.id, nameOf(m.spec), '', T.map === m.id, () => { T.map = m.id; }));
    const demo = SAMPLES.find(s => s.id === T.map); if (demo) list.append(el('h3', '', $t('工坊示例')), it(demo.id, nameOf(demo), '', true, () => { T.map = demo.id; }));
    const fill = () => {
      // R 一直看得到，V 收在“高级控制”里
      const s = App.selected(), sp = s.spec, b = s.b, has = k => b?.opts.includes(k), top = () => has('rank') && !!RANKS[T.rank].camp, R = [], V = [], VK = [], more = (k, ...L) => { V.push(...L); if (k) VK.push(k); }; const wl = () => App.selected().spec;
      if (!sp.weapon) R.push(Pages.weapon($t('武器'), 'weapon', b?.guns), Pages.optic($t('瞄具'), 'weapon', 'optic', sp)), more('weapon2', Pages.weapon($t('副武器'), 'weapon2')); else R.push(Pages.fixed($t('武器'), $t`${$t(WBYID[sp.weapon].n)}（项目指定）`));
      if (sp.weapon && sp.optic < 0) R.push(Pages.optic($t('瞄具'), null, 'optic', sp));
      if (has('place')) R.push(UI.pick($t('地图'), { k: 'place', cycle: true, opts: () => [{ v: '', n: $t('空地'), d: $t('原来的场地。天榜猎杀那一档会放好箱子。') }, ...App.arenas.map(m => ({ v: m.id, n: $t(m.name), d: m.about ? $t(m.about) : '' }))], get: () => (App.arenas.some(m => m.id === T.place) ? T.place : ''), set: v => { T.place = v; App.changed(); } }));
      if (has('place')) { const cv = el('canvas', 'mapv sm'); cv.setAttribute('role', 'img'); let was = ''; R.push(UI.bind(cv, () => { const m = App.arenas.find(q => q.id === T.place); cv.hidden = !m; if (!m) return; cv.setAttribute('aria-label', $t`${$t(m.name)}的俯视图`); const k = m.id + cv.clientWidth; if (k !== was && cv.clientWidth) { was = k; drawArena(cv, m); } })); }
      if (has('gap')) R.push(UI.pick($t('距离'), { k: 'gap', opts: GAPS.map((g, v) => ({ v, n: $t(g.n), d: g.d ? $t(g.d) : '' })), ...bug(() => T, 'gap') }));
      if (b?.dist) { const n = UI.range(has('gap') ? $t('隔多远') : $t('距离'), { k: 'dist', min: b.dist[0], max: b.dist[1], step: 1, get: () => T.dist[b.id], set: v => { T.dist[b.id] = v; App.changed(); }, fmt: v => $t`${top() ? Math.max(10, v) : v} 米` }); R.push(n); if (has('gap')) { const s = UI.pick($t('范围'), { k: 'span', opts: SPANS.map((q, v) => ({ v, n: $t(q.n), d: $t`从 ${gapOf({ ...T, gap: 1, span: v })[0]} 米到 ${gapOf({ ...T, gap: 1, span: v })[1]} 米` })), ...bug(() => T, 'span') }); R.push(s); UI.bind(n, () => { n.hidden = T.gap > 0; s.hidden = !T.gap; }); } }
      if (has('diff')) R.push(UI.pick($t('靶子难度'), { opts: DIFF.map((d, i) => ({ v: i, n: $t(d.n) })), ...bug(() => T, 'diff'), d: has('acts') ? $t('越难，变向越突然。') : $t('越难，变向越突然，下蹲、起跳、滑铲越多。') }));
      if (has('acts')) more('acts', UI.toggle($t('加入下蹲、起跳、滑铲'), { k: 'acts', ...bug(() => T, 'acts'), d: $t('关着的时候靶子只左右横移，专心练跟枪。打开以后，难度越高蹲跳滑铲越多，成绩分开记。') }));
      if (has('rank')) R.push(UI.pick($t('对手段位'), { k: 'rank', opts: RANKS.map((r, i) => ({ v: i, n: $t(r.n), c: r.c, cls: r.camp ? 'apex' : '', d: r.camp ? $t`子弹大约有 ${Math.round(r.acc * 100)}% 会打中你。它会找掩体，也会主动进攻：借着箱子一步步压上来，换个角度冲到你跟前打，吃了亏再缩回去。你换弹、残血，它马上冲。场地固定放着箱子，你也能躲。` : $t`子弹大约有 ${Math.round(r.acc * 100)}% 会打中你，${r.react.toFixed(2)} 秒反应过来，会 ${Object.keys(r.ways).length} 种走位。段位越高，枪越准，走位越多变。` })), ...bug(() => T, 'rank') }));
      if (has('gap')) { const n = Pages.voice(), y = Pages.myVoice(), m = Pages.tongue(), f = Pages.finish(); R.push(n, y, m, f); UI.bind(n, () => { n.hidden = y.hidden = f.hidden = !top(); m.hidden = n.hidden || App.S.voice === 'off' && App.S.voiceMe === 'off'; }); }
      if (has('body')) more('body', UI.pick($t('体型'), { k: 'body', opts: KINDS.map(b => ({ v: b.id, n: $t(b.n), d: $t(b.d) })), ...bug(() => T, 'body') }));
      if (has('fly')) R.push(UI.pick($t('怎么飞'), { k: 'fly', opts: FLY.map((n, i) => ({ v: i, n: $t(n) })), ...bug(() => T, 'fly'), d: $t('大招直上 150 米，越来越快。喷气背包每秒升 11 米，会左右变向，油用完就落地。') }));
      if (has('shield')) more('shield', UI.pick($t('靶子护甲'), { opts: SHIELDS.map((d, i) => ({ v: i, n: $t(d.n.replace('甲', '')), c: d.c })), ...bug(() => T, 'shield') }));
      if (has('dur')) R.push(this.dur());
      if (sp.lvl < 0) more('lvl', UI.pick($t('配件'), { opts: [$t('无'), $t('白'), $t('蓝'), $t('紫')].map((n, i) => ({ v: i, n })), ...bug(() => T, 'lvl'), d: $t('弹匣、枪托和枪管或激光一起换。影响弹匣容量、换弹、开镜速度和后坐力。') }));
      if (has('fire')) more('fireback', UI.toggle($t('对手还击'), { ...bug(() => T, 'fireback'), d: $t('你被打中时，准星周围会指出从哪边打来的，屏幕边缘会亮。效果的强弱在“设置”里调。') })); if (has('box')) more('box', (n => UI.bind(n, () => { n.hidden = top() || !!T.place; }))(UI.toggle($t('场地放箱子'), { k: 'box', ...bug(() => T, 'box'), d: $t('可以躲，也可以翻过去做 MB。有箱子的成绩单独算。') }))); if (has('move')) more('rangeMove', UI.toggle($t('加入移动靶'), bug(() => T, 'rangeMove'))); if (has('guide')) R.push(UI.toggle($t('显示压枪方向'), { ...bug(() => T, 'guide'), d: $t('左侧小图：线是不压枪时子弹会走的路，蓝色一段往左偏，黄色一段往右偏。红点是当前这一发，文字告诉你往哪压。') }));
      if (has('pace')) R.push(...Pages.pace()); if (has('cue')) R.push(Pages.cue(true)); else if (RHYTHM[s.w.id]) more('', Pages.cue());
      if (!sp.inf && !b?.mag) more('infinite', UI.toggle($t('不用换弹'), { ...bug(() => T, 'infinite'), d: $t('打空自动补满。') }));
      if (!sp.inf) more('rel', Pages.reload(() => App.selected().w, () => b?.mag || !T.infinite)); more('', Pages.scene());
      const go = UI.btn($t('开始训练'), () => App.play(), 'pri', { id: 'go', k: 'go' }), best = this.bestLine();
      opts.replaceChildren(el('div', 'hd', el('h2', '', s.title), el('p', '', s.desc || (sp.by ? $t`作者：${makerOf(sp)}` : ''))), el('div', 'fillh', el('div', 'rows', R), UI.fold('train', el('div', 'rows', V), () => VK.filter(k => JSON.stringify(T[k]) !== JSON.stringify(T_DEF[k])).length)), el('div', 'go', go, best)); UI.sync(); App.preview(); App.layout();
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
  // 平滑后坐力：几档固定的倍率，加上自己填的。“辅助瞄准”页和暂停里都是这一组。“平滑方式”收在高级控制里
  smooth() {
    const S = App.S, when = (n, f) => UI.bind(n, () => { n.hidden = !f(); });
    const a = UI.pick($t('平滑后坐力'), { k: 'smooth', opts: [[0, $t('关')], [1, '×2'], [5, '×2.1'], [3, '×2.5'], [2, '×3'], [4, $t('自定义')]].map(([v, n]) => ({ v, n })), ...bug(() => S, 'smoothRecoil'), d: $j([$t('开枪时反着后坐力转视角，后坐力会变弱，×3 就是只剩三分之一；顺着转没有帮助。社区实测大约是 ×3，这里默认 2.1 倍。'), $t('鼠标上没有查到实测，先和手柄用一样的。')]) });
    const b = UI.range($t('平滑倍率'), { k: 'smul', min: 1, max: 10, step: .1, log: true, type: true, fine: true, fmt: decText, ...bug(() => S, 'smoothMul'), note: () => $t`后坐力剩 ${Math.round(100 / S.smoothMul)}%`, d: $t('倍率越大，反着推时后坐力越小；1 等于关掉。点一下数字可以直接输入，比如 2.25。') });
    return [a, when(b, () => S.smoothRecoil === 4)];
  },
  smoothWay() { const S = App.S, c = UI.pick($t('平滑方式'), { k: 'sway', opts: [{ v: 0, n: $t('减弱后坐力') }, { v: 1, n: $t('拉回更快') }], ...bug(() => S, 'smoothWay'), d: $t('减弱后坐力：反着推时每一枪都跳得小，视角快慢不变。拉回更快：每一枪照样跳，但是视角会快几倍把枪口拉回来，这是以前的做法。') }); return UI.bind(c, () => { c.hidden = !(S.smoothRecoil > 0); }); },
  // 一梭子该往哪边走、走多久，从第一发算起
  sway(w, lvl) { const L = swayOf(w, lvl), n = el('div', 'bn', L.map(([, a, b]) => { const s = el('span', '', (b - a).toFixed(2)); s.style.flexGrow = b - a; return s; })); return el('div', 'bt', el('small', '', $t`按住开火，左右各走几秒（一梭子 ${L.at(-1)[2].toFixed(1)} 秒）`), beatBar(L, App.kb && App.input), n); },
  // “横移压枪”的假人走多快、怎么走
  pace() {
    const T = App.T, how = UI.pick($t('假人怎么走'), { k: 'dart', opts: [{ v: false, n: $t('匀速来回') }, { v: true, n: $t('突然变向') }], ...bug(() => T, 'dart') });
    return [UI.range($t('假人移动速度'), { k: 'pace', min: 0, max: PACE, step: .5, get: () => T.pace, set: v => { T.pace = v; App.changed(); }, fmt: v => (v ? $t`${v} 米/秒` : $t('不动')), d: $t('走路是 4.4，冲刺是 7.6。速度不同的成绩分开记。') }), UI.bind(how, () => { how.hidden = !T.pace; })];
  },
  // 横移压枪的提示。own 是“横移压枪”项目自己的那一项；不带的是设置，别的项目都看它
  cue(own) {
    const S = App.S, T = App.T, L = [$t('画面+声音'), $t('画面#提示'), $t('声音#提示'), $t('关')]; if (own) return UI.pick($t('节奏提示'), { k: 'cue', opts: L.map((n, v) => ({ v, n })), get: () => T.cue, set: v => { T.cue = v; if (App.run?.id === 'sway') App.run.T.cue = v; App.changed(); }, d: $t('先跟着提示练熟，再一样一样关掉，看还跟不跟得上。往左的提示音低，在左耳；往右的高，在右耳。') });
    return UI.pick($t('横移压枪提示'), { k: 'swaycue', opts: [L[3], ...L.slice(0, 3)].map((n, v) => ({ v, n })), ...bug(() => S, 'sway'), d: $t('开枪时，准星两边的箭头告诉你该往哪边走，换边之前响一声。每个项目都能用，没有固定节奏的枪不会出现。“横移压枪”那个项目用它自己的“节奏提示”。') });
  },
  weapon(label, key, ok) { const T = App.T; return UI.pick(label, { cycle: true, opts: WEAPONS.filter(ok || (() => true)).map(w => ({ v: w.id, n: $t(w.n) })), get: () => (key === 'weapon' ? App.selected().w.id : T[key]), set: v => { T[key] = v; App.changed(); App.preview(); }, open: () => Pages.weaponGrid(key, null, ok), d: $t('按确定键打开全部武器。') }); },
  optic(label, wk, okey, sp) { const T = App.T, gun = () => (wk === 'weapon2' ? WBYID[T.weapon2] : App.selected().w), list = () => optsOf(gun()).map(i => ({ v: i, n: $t(OPTICS[i].s) })); return sp.optic >= 0 ? this.fixed(label, $t`${$t(OPTICS[sp.optic].s)}（项目指定）`) : UI.pick(label, { opts: list, get: () => OPTICS.indexOf(App.fitOptic(gun(), T[okey])), set: v => { T[okey] = v; App.changed(); App.preview(); } }); },
  fixed(label, t) { return el('div', 'row fx', el('span', 'lb', label), el('span', 'vl', t)); },
  weaponGrid(key, done, ok) {
    const T = App.T, body = el('div', 'wg'), cur = key === 'weapon' ? App.selected().w.id : T[key]; let D; for (const c in CLS) { const L = WEAPONS.filter(w => w.c === c && (!ok || ok(w))); if (!L.length) continue; body.append(el('h3', '', $t(CLS[c].n)), el('div', '', L.map(w => { const b = UI.btn($t(w.n), () => { D.shut(); if (done) return done(w.id); T[key] = w.id; App.changed(); UI.sync(); App.preview(); }, cur === w.id ? 'on' : ''); if (cur === w.id) b.dataset.first = ''; return b; }))); }
    D = UI.dialog($t('选择武器'), body, null, { wide: true });
  },

  // 一个区域：抬头写设备名和现在的设置，右边放按钮。现在在用的那一边，换页以后焦点先停在那里
  area(kb, say, ...acts) {
    const s = el('p'), n = el('section', 'main dock', el('div', 'hd ar', el('div', '', el('h2', '', kb === 'tp' ? $t('触屏') : kb ? $t('键盘鼠标') : $t('手柄')), UI.bind(s, () => { s.textContent = say(); })), acts)); const at = n.dataset.area = kb === 'tp' ? 'tp' : kb ? 'kb' : 'pad'; if (App.sensDev === at) n.dataset.now = ''; return n;
  },
  // ── 手柄、键鼠：左边选哪一类，中间是这一类的设置，右边是图表、说明和手柄的实时画面 ──
  device(p, L) {
    const page = App.page, list = el('div', 'list'), opts = el('div', 'opts'), body = el('div', 'sb'); p.className = 'page train dev'; p.append(list, opts, el('aside', 'side', body)); App.showGun(false);
    const fill = () => { const c = L.find(x => x.id === App.cat[page]) || L[0], m = el('div', 'fillh'); App.live = App.tick = App.onPadChange = null; body.replaceChildren(); opts.replaceChildren(el('div', 'hd', el('h2', '', c.n), c.d && el('p', '', c.d)), m); opts.scrollTop = 0; opts.append(...[c.f(m, body)].filter(Boolean)); UI.sync(); };
    for (const c of L) { const on = L.some(x => x.id === App.cat[page]) ? c.id === App.cat[page] : c === L[0], b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', c.n), el('small')); b.type = 'button'; b.dataset.k = 'cat:' + c.id; if (on) b.dataset.first = ''; UI.bind(b.lastChild, () => { b.lastChild.textContent = c.say(); }); b.addEventListener('focus', () => { if (b.classList.contains('on')) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; App.cat[page] = c.id; fill(); }); list.append(b); }
    fill();
  },
  // 每一类底部的按钮：去靶场试一下，回来还在这一页
  tryOut(kb, n) { return App.over ? null : el('div', 'go', UI.btn(n, () => { App.toRange(); if (kb === 'tp') return App.playTp('tp'); if (kb) return App.playKb('kb'); if (App.input.pad) App.input.dev = 'pad'; App.play('pad'); }, 'pri', { id: 'go', k: 'try' })); },
  pad(p) {
    const S = App.S, o = OPTICS[1]; this.device(p, [
      { id: 'sens', n: $t('灵敏度'), say: () => $r(sensName(S, o)), f: (m, side) => { this.stick(m, side); return this.tryOut(false, $t('去靶场试手感')); } },
      { id: 'btn', n: $t('按键'), say: () => $t(BTN_SETS.find(b => b.id === S.btn).n), f: (m, side) => { this.buttons(m); this.padLive(side); } },
      { id: 'stick', n: $t('摇杆和扳机'), say: () => $t(STICKS[S.stick].n) + ' · ' + (S.rumble ? $t`震动 ${S.rumble}%` : $t('不震动')), f: (m, side) => { this.sticks(m); this.padLive(side); } },
      { id: 'rate', n: $t('回报率'), d: $t('手柄每秒把新数据发给网页多少次。'), say: () => this.rateSay(App.rate.raw.avg || App.rate.pad.avg), f: (m, side) => this.ratePad(m, side) },
      { id: 'aim', n: $t('辅助瞄准'), say: () => this.aidSay(false), f: (m, side) => { m.append(...this.aid(false, true)); side.append(...this.aidBoth('h3')); } },
    ]);
  },
  kb(p) {
    const S = App.S, o = OPTICS[1]; this.device(p, [
      { id: 'sens', n: $t('灵敏度'), say: () => $r(mouseName(S, o)), f: (m, side) => { this.mouse(m, side); return this.tryOut(true, $t('去靶场试手感')); } },
      { id: 'keys', n: $t('按键#键鼠'), d: $t('点一下键帽，再按新的键。键盘、鼠标键、滚轮都可以，一个动作最多三个键。'), say: () => { const n = KEYS.filter(a => a.k.length && !S.keys[a.id].length).length, m = KEYS.filter(a => String(a.k) !== String(S.keys[a.id])).length; return n ? $t`${n} 个动作没有键` : m ? $t`改了 ${m} 个` : $t('默认'); }, f: (m, side) => { this.binds(m, side); return this.tryOut(true, $t('去靶场试试')); } },
      { id: 'rate', n: $t('回报率'), d: $t('鼠标和键盘每秒把新数据发给网页多少次。'), say: () => this.rateSay(App.rate.mouse.avg), f: (m, side) => this.rateKb(m, side) },
      { id: 'aim', n: $t('辅助瞄准'), say: () => this.aidSay(true), f: (m, side) => { m.append(...this.aid(true, true)); side.append(...this.aidBoth('h3')); } },
    ]);
  },
  // ── 回报率 ──
  rateSay(hz) { return hz ? Math.round(hz) + ' Hz' : ''; },
  // 一块表：大字是现在每秒多少次，下面是曲线、平均和最高。hint 是还没动的时候说的话
  gauge(M, title, hint) {
    const big = el('b'), gr = el('small'), sub = el('p'), cv = el('canvas'), n = el('div', 'gauge', title && el('h3', '', title), el('div', 'gz', big, el('span', '', 'Hz'), gr), cv, sub);
    n.draw = now => {
      M.tick(now); const g = gradeOf(M.avg || M.hz), k = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; n.classList.toggle('live', M.live(now)); big.textContent = M.hz ? String(Math.round(M.hz)) : '—'; gr.textContent = g ? $t`${g} Hz 档` : ''; sub.textContent = M.avg ? $t`平均 ${Math.round(M.avg)}，最高 ${Math.round(M.top)}` : hint; if (W < 40) return;
      if (cv.width !== Math.round(W * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); const top = GRADES.find(v => v >= Math.max(...M.line, 60) * .98) || 8000, Y = v => H - 4 - v / top * (H - 20); x.strokeStyle = '#4a4e55'; x.lineWidth = 1; x.fillStyle = '#b4b0a8'; x.font = '13px "Barlow Condensed",sans-serif'; x.textBaseline = 'middle'; for (const v of top > 125 ? [top, top / 2] : [top]) { const y = Math.round(Y(v)) + .5; x.beginPath(); x.moveTo(38, y); x.lineTo(W, y); x.stroke(); x.textAlign = 'right'; x.fillText(String(v), 32, y); }
      x.strokeStyle = '#ffcf33'; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); M.line.forEach((v, i) => { const X = 38 + (W - 40) * (i + 100 - M.line.length) / 99; (i ? x.lineTo : x.moveTo).call(x, X, Y(v)); }); x.stroke();
    }; return n;
  },
  // 对局里也显示：和帧率写在一起
  rateShow() { return el('div', 'rows', UI.toggle($t('对局里也显示'), { k: 'showhz', ...bug(() => App.S, 'showHz'), d: $t('写在右上角，和帧率在一起。用鼠标玩显示鼠标的，用手柄玩显示手柄的。') })); },
  ratePad(m, side) {
    const Q = App.rate, I = App.input, a = this.gauge(Q.pad, '', $t('快速转动摇杆，不要停。')), b = this.gauge(Q.raw, $t('精确测量'), $t('快速转动摇杆，不要停。')), say = el('p', 'in'), none = el('p', 'in bad', $t('先连上手柄，按一下上面的任意键。')); b.hidden = say.hidden = true; Q.pad.clear(); Q.raw.clear();
    const go = UI.btn($t('精确测量'), async () => { const r = await Q.openRaw(); b.hidden = r !== 'ok'; say.hidden = r === 'ok'; say.textContent = { no: $t('这个浏览器没有这个功能，用 Chrome 或者 Edge 打开才行。'), blocked: $t('这个窗口不让用。在浏览器的新标签页里打开这个网页再试。'), none: $t('没有选手柄。'), busy: $t('这个手柄不让网页直接读，看上面那个数就行。') }[r] || ''; }, '', { k: 'raw' });
    m.append(none, a, el('div', 'pre', go), say, b, this.rateShow()); side.append(el('h3', '', $t('怎么看')), el('ul', 'how2', [$t('125 Hz 是每 8 毫秒来一次，250 Hz 是每 4 毫秒，1000 Hz 是每 1 毫秒。'), $t('要快速转动摇杆。转得慢，前后两次的数值一样，就会少数。'), $t('Chrome 和 Edge 自己每 4 毫秒看一次手柄，所以平常最多量到 250 Hz。对局里每画一帧用一次最新的数据，屏幕刷新率越高越跟手。'), $t('“精确测量”直接收手柄发来的每一份数据，没有 250 的上限。点了以后在浏览器弹出的列表里选你的手柄。有的手柄不让网页直接读。')].map(t => el('li', '', t))));
    Q.watchPad(true, true); App.tick = () => { const t = performance.now(); none.hidden = !!I.pad; a.draw(t); if (!b.hidden) b.draw(t); };
  },
  rateKb(m, side) {
    const Q = App.rate, a = this.gauge(Q.mouse, $t('鼠标'), $t('在这一页里快速晃动鼠标，不要停。')), big = el('b', '', '—'), gr = el('small'), sub = el('p', '', $t('点“测键盘”，然后用手掌在键盘上乱按 5 秒。')), k = el('div', 'gauge', el('h3', '', $t('键盘')), el('div', 'gz', big, el('span', '', 'Hz'), gr), sub); let end = 0;
    const go = UI.btn($t('测键盘'), () => { if (end) return; end = performance.now() + 5000; Q.watchKeys(true); document.activeElement?.blur(); }, '', { k: 'keyhz' }), over = () => { const r = Q.keys; end = 0; Q.watchKeys(false); big.textContent = r.hz ? String(r.hz) : '—'; sub.textContent = r.hz ? $t`按了 ${r.n} 下，最短隔了 ${r.min.toFixed(1)} 毫秒。` : r.n < 14 ? $t('按得太少，量不出来。再试一次，多几根手指一起按。') : $t`对不上常见的档位，最短隔了 ${r.min.toFixed(1)} 毫秒。`; UI.focus(go); };
    Q.mouse.clear(); m.append(a, k, el('div', 'pre', go), this.rateShow()); side.append(el('h3', '', $t('怎么看')), el('ul', 'how2', [$t('125 Hz 是每 8 毫秒来一次，250 Hz 是每 4 毫秒，1000 Hz 是每 1 毫秒。'), $t('鼠标：数的是浏览器收到多少次移动。4000、8000 Hz 的鼠标，浏览器可能收不全，显示的会低一些。'), $t('键盘只在按键的时候才发数据，所以看两次变化之间隔多久来推算。好几个键一起乱按才量得出来，避开 Win 键。')].map(t => el('li', '', t))));
    Q.watchMouse(true); App.tick = () => { const t = performance.now(); a.draw(t); if (!end) return; if (t > end) return over(); big.textContent = '…'; sub.textContent = $t`用手掌在键盘上乱按，还有 ${Math.ceil((end - t) / 1000)} 秒`; };
  },
  // ── 触屏：滑动灵敏度、按钮、辅助瞄准 ──
  tp(p) {
    const S = App.S, o = OPTICS[1]; this.device(p, [
      { id: 'sens', n: $t('灵敏度'), say: () => $r(touchName(S, o)), f: (m, side) => { this.swipe(m, side); return this.tryOut('tp', $t('去靶场试手感')); } },
      { id: 'btn', n: $t('按钮和操作'), say: () => (Object.keys(S.tPos).length ? $t('自己摆的位置') : $t('默认位置')), f: (m, side) => { this.taps(m, side); return this.tryOut('tp', $t('去靶场试试')); } },
      { id: 'aim', n: $t('辅助瞄准'), say: () => this.aidSay('tp'), f: (m, side) => { m.append(...this.aid('tp', true)); side.append(...this.aidBoth('h3')); } },
    ]);
  },
  swipe(main, side) {
    const S = App.S, re = () => setTimeout(() => App.render(true)), pc = v => v + '%', sw = () => S.tMode === 'swipe', num = { step: 5, type: true, fine: true, log: true, fmt: pc }, half = i => () => Math.round(swipeDeg(S, i == null ? null : byKey(i))) + '°';
    const ads = (label, i, all) => UI.range(label, { k: 'tads' + i, min: 10, max: 300, ...num, get: () => (all ? S.tAds : S.tMul[i]), set: v => { if (all) S.tAds = v; else S.tMul[i] = v; App.changed(); }, note: half(i), d: $t('开镜以后再乘的百分比。100% 时，准星附近的手感和不开镜一样。') });
    main.append(el('div', 'rows', UI.pick($t('转视角的方式'), { k: 'tmode', opts: [{ v: 'swipe', n: $t('滑动'), d: $t('手指滑多远就转多少，停下就停，和 Apex 手游一样。') }, { v: 'stick', n: $t('右摇杆'), d: $t('右边也当摇杆用：按住往哪推，就一直往哪转。用“手柄”里的灵敏度、曲线和死角，41bug 也有效，最像手柄。') }], get: () => S.tMode, set: v => { S.tMode = v; App.changed(); re(); } }),
      sw() ? [UI.range($t('滑动灵敏度'), { k: 'tsens', min: 10, max: 500, ...num, ...bug(() => S, 'tSens'), note: half(null), d: $t('右边的角度，是手指从屏幕中间滑到边上，视角转多少度。') }), S.tPer ? ZOOM_KEYS.map((n, i) => ads($t`${$t(n)} 开镜倍率`, i)) : ads($t('开镜倍率'), 0, true)] : UI.btn($t('去调手柄的灵敏度'), () => App.tab('pad', 'sens'), 'sm', { k: 'topad' })), el('h3', '', $t('陀螺仪')), ...(L => [el('div', 'rows', L.slice(0, 2)), this.tiltTest(), UI.fold('tp-sens', [sw() && el('div', 'rows',
        UI.toggle($t('每个倍镜分开调'), { k: 'tper', get: () => S.tPer, set: v => { S.tPer = v; if (v) S.tMul.fill(S.tAds); else S.tAds = S.tMul[0]; App.changed(); re(); }, d: $t('打开后，1 倍到 10 倍各有自己的开镜倍率。') }),
        UI.range($t('开火时'), { k: 'tfire', min: 10, max: 300, ...num, ...bug(() => S, 'tFire'), d: $t('按着开火键的时候再乘的百分比，压枪觉得不够快就调高。') }),
        UI.pick($t('快滑加速'), { k: 'tacc', opts: [{ v: 0, n: $t('关') }, { v: 40, n: $t('弱') }, { v: 100, n: $t('强') }], ...bug(() => S, 'tAcc'), d: $t('滑得越快转得越多，转身省力，但是同样的距离转的角度会不一样。') }),
        UI.pick($t('顺滑'), { k: 'tsmooth', opts: [$t('关'), $t('弱'), $t('中'), $t('强')].map((n, v) => ({ v, n })), ...bug(() => S, 'tSmooth'), d: $t('把手指一格一格的移动匀开，转起来更像推摇杆。越强越顺，也越慢半拍。') })), (h => UI.bind(h, () => { h.hidden = S.gyro === 'off'; }))(el('h3', '', $t('陀螺仪'))), el('div', 'rows', L.slice(2))].filter(Boolean), ['tPer', 'tFire', 'tAcc', 'tSmooth', 'gAds', 'gVert', 'gSwap', 'gInvX', 'gInvY'])])(this.tilt()));
    const tb = el('table'), td = (...a) => el('tr', '', a.map((x, i) => el(i ? 'td' : 'th', '', x))), L = ZOOM_NAMES.map(n => $t(n)); UI.bind(tb, () => { tb.replaceChildren(el('caption', '', $t('这块屏幕横着拿')), el('thead', '', td($t('瞄具'), $t('倍率'), $t('滑过半个屏幕转'))), el('tbody', '', td($t('不开镜'), '—', half(null)()), L.map((n, i) => td(n, Math.round(touchMul(S, byKey(i)) * 100) + '%', half(i)())))); });
    side.append(...(sw() ? [UI.when('tp-sens', true, el('h3', '', $t('滑多远转多少')), tb)] : []), el('h3', '', $t('怎么玩')), el('ol', '', [$t('左手拇指按住左边走路，往上推满是冲刺，再往上推到箭头那里松手，就一直跑。'), $t('右手拇指在右边滑动转视角。按着开火、瞄准、跳、蹲也能一起拖动。'), $t('点下面的武器卡换枪，再点一下手上这把是收起来。'), $t('开火键两边各一个：左手食指开火，右手拇指专心瞄准，会更稳。')].map(t => el('li', '', t))));
  },
  // 陀螺仪的开关和灵敏度。右边的角度是手机转 10 度时视角转多少。quick 是暂停时那几行
  tilt(quick) {
    const S = App.S, G = App.gyro, num = { step: 10, type: true, fine: true, log: true, fmt: v => v + '%' }, turn = z => () => Math.round(10 * gyroMul(S, OPTICS[1].fov, z)) + '°', when = (n, f) => UI.bind(n, () => { n.hidden = !f(); }), on = () => S.gyro !== 'off', all = () => S.gyro === 'on', how = $t('转动手机，准星就跟着动，适合微调和压枪，和手指滑动可以一起用。');
    const R = [UI.pick($t('陀螺仪瞄准'), { k: 'gyro', opts: [{ v: 'off', n: $t('关'), d: how }, { v: 'ads', n: $t('开镜时'), d: $j([how, $t('不开镜的时候不动。')]) }, { v: 'on', n: $t('一直开'), d: how }], get: () => S.gyro, set: v => { S.gyro = v; if (on()) G.start(); else G.stop(); App.changed(); UI.sync(); } }),
      when(UI.range($t('陀螺仪灵敏度'), { k: 'gsens', min: 10, max: 1000, ...num, ...bug(() => S, 'gSens'), note: () => (all() ? turn(0) : turn(1))(), d: $t('100% 时，手机转多少度，视角就转多少度。右边是手机转 10 度时，视角转的角度。') }), on)];
    if (quick) return R; return [...R, when(UI.range($t('开镜倍率'), { k: 'gads', min: 10, max: 300, ...num, step: 5, ...bug(() => S, 'gAds'), note: turn(1), d: $t('开镜以后再乘的百分比。100% 时，准星附近的手感和不开镜一样。') }), all), when(UI.range($t('上下的比例'), { k: 'gvert', min: 30, max: 300, ...num, step: 5, ...bug(() => S, 'gVert'), d: $t('上下转得是左右的百分之几。压枪觉得要倒很多，就调高。') }), on), when(UI.toggle($t('左右和上下对调'), { k: 'gswap', ...bug(() => S, 'gSwap'), d: $t('手机往下压，准星却往左右走，就打开。') }), on), when(UI.toggle($t('左右反转'), { k: 'ginvx', ...bug(() => S, 'gInvX') }), on), when(UI.toggle($t('上下反转'), { k: 'ginvy', ...bug(() => S, 'gInvY') }), on)];
  },
  // 不用开局就能试，就放在开关下面：准星跟着手机动，慢慢回到中间
  tiltTest() {
    const S = App.S, G = App.gyro, dot = el('i'), box = el('div', 'gbox', el('b'), dot), say = el('p', 'sm'), ask = UI.btn($t('允许使用动作传感器'), () => { G.start(); }, 'sm', { k: 'gask' }), n = el('div', 'gtest', box, say, ask); let x = 0, y = 0, t = performance.now(), was = '', since = t, tried = false;
    UI.bind(n, () => { n.hidden = S.gyro === 'off'; if (n.hidden) { since = performance.now(); tried = false; } else if (!tried) { tried = true; G.start(); } });
    App.live = () => {
      const now = performance.now(), dt = Math.min(.1, (now - t) / 1000); t = now; if (n.hidden) return; const [dx, dy] = G.turn(dt), k = gyroMul(S, OPTICS[1].fov, S.gyro === 'ads' ? 1 : 0), e = Math.exp(-dt / 1.6); x = clamp((x + dx * k) * e, -30, 30); y = clamp((y + dy * k) * e, -14, 14); dot.style.transform = `translate(${(x / 30 * box.clientWidth / 2).toFixed(1)}px, ${(-y / 14 * 55).toFixed(1)}px)`;
      let s = G.state; if (s === 'none' && now - since < 1500) s = 'wait'; if (s === was) return; was = s; ask.hidden = s !== 'ask' && s !== 'no'; say.className = s === 'no' || s === 'none' ? 'bad' : 'sm';
      say.textContent = { ok: $t('左右转手机，准星左右走；往下压，准星往下走，就是好了。不对的话，打开下面的“高级控制”，用对调和反转改过来。'), ask: $t('先点下面的按钮，允许网页使用动作传感器。'), no: $t('没有允许使用动作传感器。把浏览器从后台划掉，重新打开这个网页，再点“允许”。'), none: $t('没收到陀螺仪的数据。这台设备可能没有陀螺仪，或者这个窗口不让网页用：在浏览器里直接打开网址再试。'), wait: $t('正在等陀螺仪的数据…') }[s];
    }; return n;
  },
  // 系统的手势网页管不了，告诉玩家在哪里关
  stuck() {
    return el('details', '', el('summary', 'f', $t('还是会滑出去？')), ...(IOS ? [el('p', 'sm', $t('从屏幕底边往上滑会回到桌面，网页拦不住，要用系统自带的“引导式访问”。')), el('ol', '', [$t('打开系统的“设置”，点“辅助功能”，再点“引导式访问”，把它打开。'), $t('回到这个网页，连按三次侧边按钮（iPad 是顶部按钮，有主屏幕按钮的按主屏幕按钮），点“开始”。'), $t('玩完以后再连按三次，点“结束”。')].map(t => el('li', '', t)))] : [el('p', 'sm', $t('从两边往里滑是手机的“返回”，对局里已经拦住了。从底边往上滑会回到桌面，网页拦不住，要在系统里改。')), el('ol', '', [$t('打开手机的“设置”，在最上面搜“导航”。'), $t('把手势导航换成按键导航（也叫“三键导航”）。以后在边上怎么滑都不会退出去。')].map(t => el('li', '', t)))]));
  },
  // 按钮的样子和用法，旁边是现在的摆法
  taps(main, side) {
    const S = App.S, pc = v => v + '%', T = App.touch, two = (n, k, a, b, d) => UI.pick(n, { k, opts: [{ v: false, n: a }, { v: true, n: b }], ...bug(() => S, k), d }), put = k => ({ get: () => S[k], set: v => { S[k] = v; App.changed(); T.place(); } });
    main.append(!App.over && el('div', 'pre', UI.btn($t('调整按钮的位置'), () => T.edit(), 'sm', { k: 'tedit' })) || '', el('div', 'rows', UI.range($t('按钮大小'), { k: 'tsize', min: 60, max: 150, step: 5, fmt: pc, ...put('tSize') }), UI.range($t('按钮深浅'), { k: 'talpha', min: 20, max: 100, step: 5, fmt: pc, ...put('tAlpha'), d: $t('越小越透明，越不挡画面。') })),
      el('h3', '', $t('操作方式')), el('div', 'rows', UI.pick($t('瞄准键'), { k: 'tzoom', opts: [{ v: 'mix', n: $t('两种都行'), d: $t('点一下是切换；按住不放，松手就关镜。') }, { v: 'tap', n: $t('点一下切换') }, { v: 'hold', n: $t('按住') }], ...bug(() => S, 'tZoom') }), this.autoFire('afTp'), UI.toggle($t('自动冲刺'), { k: 'tsprint', ...bug(() => S, 'tSprint'), d: $t('往前推满就冲刺。') }), !!navigator.vibrate && UI.toggle($t('震动'), { k: 'tvib', ...bug(() => S, 'tVib') })), UI.fold('tp-btn', el('div', 'rows', two($t('下蹲键'), 'tDuck', $t('点一下切换'), $t('按住')), UI.toggle($t('开火时自动开镜'), { k: 'tone', ...bug(() => S, 'tOne'), d: $t('按开火键的同时开镜，松开就关。') }), UI.toggle($t('左边也放一个开火键'), { k: 'tleft', ...put('tLeft') }), UI.toggle($t('按着按钮也能转视角'), { k: 'tdrag', ...bug(() => S, 'tDrag'), d: $t('按着开火、瞄准、跳、蹲不松，直接拖动就能转视角。') }), this.healRow(),
        two($t('左摇杆'), 'tFix', $t('跟着手指'), $t('固定位置'), $t('跟着手指：在左边随便哪里按下，那里就是摇杆的中心。')), UI.toggle($t('锁定奔跑'), { k: 'trun', ...bug(() => S, 'tRun'), d: $t('摇杆往上推过头，松手以后会一直跑，再碰一下摇杆就停。') }), document.fullscreenEnabled && !IOS && UI.toggle($t('开始时自动全屏'), { k: 'tfull', ...bug(() => S, 'tFull') }), this.autoLoad()), ['tDuck', 'tOne', 'tLeft', 'tDrag', 'tFix', 'tRun', 'tFull', 'autoReload']));
    const box = el('div', 'tmap'); side.append(el('h3', '', $t('现在的摆法')), box, el('p', 'sm', $t('想换位置就点“调整按钮的位置”，拖着走就行，大小也能一个一个改。')), el('div', 'info', IOS && !navigator.standalone && UI.btn($t('怎么全屏'), () => Panels.homeScreen(), 'sm', { k: 'home' }), this.stuck()));
    UI.bind(box, () => { const W = Math.max(innerWidth, innerHeight), H = Math.min(innerWidth, innerHeight); T.lay(W, H); box.style.aspectRatio = W + ' / ' + H; box.replaceChildren(...TBTN.filter(b => b.id === 'stick' || T.shown(b.id)).map(b => { const a = T.at[b.id], i = el('i', 'tb' + (b.w ? ' cd' : '') + (b.id === 'stick' ? ' st' : ''), !b.w && b.id !== 'stick' && tIcon(b.i || b.id)); Object.assign(i.style, { left: (a.x - a.hw) / W * 100 + '%', top: (a.y - a.hh) / H * 100 + '%', width: a.hw * 2 / W * 100 + '%', height: a.hh * 2 / H * 100 + '%' }); return i; })); T.place(); });
  },
  stick(main, side) {
    const S = App.S, pre = (n, f, on) => { const b = UI.btn(n, () => { f(); App.changed(); App.render(true); }, 'sm' + (on() ? ' on' : ''), { k: 'pre:' + n }); return b; }, bg = i => () => { S.sensMode = 'bug'; S.bugBase = i; S.look = 4; S.curve = 4; }, isB = i => () => S.sensMode === 'bug' && S.bugBase === i, num = c => () => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.perOptic = false; S.curve = c; }, isN = c => () => S.sensMode === 'num' && S.look === 4 && S.ads === 3 && !S.perOptic && S.curve === c;
    main.append(el('div', 'pre', pre('41bug', bg(1), isB(1)), pre('42bug', bg(2), isB(2)), pre('43bug', bg(3), isB(3)), pre($t('4-3 线性'), num(4), isN(4)), pre($t('4-3 传统'), num(0), isN(0)), UI.btn($t('导入游戏配置'), () => Pages.importCfg(), 'sm', { k: 'imp' })));
    const R = [], V = [], mulRow = (label, k, all, get, note) => UI.range(label, { min: MUL.min, max: MUL.max, step: MUL.step, fine: true, k: 'mul' + (all ? 'A' : k), get: () => get()[k], set: v => { all ? get().fill(v) : (get()[k] = v); App.changed(); }, fmt: mulText, note });
    // R 是一直看得到的，V 收在“高级控制”里
    V.push(UI.pick($t('模式'), { k: 'mode', opts: [{ v: 'num', n: $t('数字'), d: $t('和游戏里的 1–8 档一样，转速、额外转速和启动时间都按游戏数值。') }, { v: 'alc', n: $t('自定义视角控制'), d: $t('游戏里的高级选项，每个滑块都能单独调。') }, { v: 'bug', n: $t('bug 灵敏度'), d: $t('数字灵敏度 4-1、4-2、4-3 打底，再乘上“每项视觉设置”里留下来的倍率。') }], get: () => S.sensMode, set: v => { S.sensMode = v; if (v === 'bug') S.look = 4; App.changed(); setTimeout(() => App.render(true)); } }));
    const o1 = i => resolveSens(S, byKey(i)), adsNote = i => () => { const a = o1(i).ads; return a[0] === a[1] ? deg(a[0]) : `${Math.round(a[0])} / ${deg(a[1])}`; };
    if (S.sensMode === 'bug') {
      V.push(UI.pick($t('档位'), { k: 'base', opts: [1, 2, 3].map(i => { const a = SENS.ads[i - 1]; return { v: i, n: `4${i}bug`, d: $j([$t`底速左右 ${a[0]}、上下 ${a[1]}，推满再加 ${a[2]}。开镜转速就是底速乘倍率。`, i === 1 && $t('左右上下同速。')]) }; }), get: () => S.bugBase, set: v => { S.bugBase = v; App.changed(); } }));
      const M = () => S.bugMul[S.bugBase - 1]; if (S.bugSplit) ZOOM_KEYS.forEach((n, i) => R.push(mulRow($t`${$t(n)} 倍率`, i, false, M, adsNote(i)))); else R.push(mulRow($t('开镜倍率'), 0, true, M, adsNote(0)));
      V.push(UI.toggle($t('每个倍镜分开调'), { get: () => S.bugSplit, set: v => { S.bugSplit = v; if (!v) for (const a of S.bugMul) a.fill(a[0]); App.changed(); setTimeout(() => App.render(true)); }, d: $t('打开后，1 倍到 10 倍各有自己的倍率，和游戏里的每项视觉设置一样。') }));
      const ex = UI.toggle($t('额外转速也乘倍率'), { get: () => S.bugExtra, set: v => { S.bugExtra = v; App.changed(); } }); V.push(ex); UI.bind(ex, () => { const t = e => { const q = resolveSens({ ...S, bugExtra: e }, OPTICS[1]).ads; return spinTime(q).toFixed(2); }; ex._d = $t`游戏里是哪种，没有公开说明。可以掐表验证：开 1 倍镜推满横转一圈，乘倍率是 ${t(true)} 秒，不乘是 ${t(false)} 秒。`; if (UI.cur() === ex) UI.soon(ex); });
    } else if (S.sensMode === 'num') {
      R.push(UI.range($t('视角灵敏度'), { min: 1, max: 8, step: 1, ...bug(() => S, 'look'), note: () => deg(resolveSens(S, OPTICS[1]).hip[0]) })); if (!S.perOptic) R.push(UI.range($t('瞄准镜灵敏度'), { k: 'ads', min: 1, max: 8, step: 1, ...bug(() => S, 'ads'), note: adsNote(0) })); else ZOOM_KEYS.forEach((n, i) => R.push(UI.range($t`${$t(n)} 灵敏度`, { k: 'al' + i, min: 1, max: 8, step: 1, get: () => S.adsLv[i], set: v => { S.adsLv[i] = v; App.changed(); }, note: adsNote(i) })));
      V.push(UI.toggle($t('每个倍镜分开调'), { get: () => S.perOptic, set: v => { S.perOptic = v; if (v) S.adsLv.fill(S.ads); App.changed(); setTimeout(() => App.render(true)); } }));
    }
    if (S.sensMode !== 'alc') V.push(UI.pick($t('响应曲线'), { opts: CURVES.map((c, i) => ({ v: i, n: $t(c.n), d: $t(c.d) })), ...bug(() => S, 'curve') }), UI.pick($t('死角'), { opts: DZ_LOOK.map((c, i) => ({ v: i, n: $t(c.n), d: [$t('推一点点就动，精度最高。摇杆有漂移会自己转。'), $t('游戏默认值，15%。'), $t('30% 左右，数值为估计。')][i] })), ...bug(() => S, 'dzLook') }));
    else {
      const a = S.alc, q = (n, k, max, d, unit = '', min = 0) => UI.range(n, { min, max, step: 1, get: () => S.alc[k], set: v => { S.alc[k] = v; App.changed(); }, d, fmt: v => fmtN(v) + unit });
      R.push(q($t('左右移动速度'), 'yaw', 500), q($t('上下移动速度'), 'pitch', 500), q($t('ADS 左右移动速度'), 'aYaw', 500), q($t('ADS 上下移动速度'), 'aPitch', 500));
      V.push(q($t('死角'), 'dz', 50, $t('导致摇杆输入无效的内部范围大小。数值越小，能用的行程越多，控制越细。'), '%'), q($t('外部阈值'), 'outer', 30, $t('推到离边缘多近就算推满。'), '%', 1), q($t('响应曲线'), 'curve', 30, $t('数值越小越灵敏，越大越迟钝。0 是线性，10 等于传统。')), q($t('转向额外左右移动'), 'exYaw', 250, $t('推满以后再加上的左右转速。')), q($t('转向额外上下移动'), 'exPitch', 250), q($t('转向启动时间'), 'time', 100, $t('额外转速从 0 升满要多久，100% 是 1 秒。'), '%'), q($t('转向启动延迟'), 'delay', 100, $t('推满多久以后才开始加额外转速。'), '%'));
      V.push(q($t('ADS 转向额外左右移动'), 'aExYaw', 250), q($t('ADS 转向额外上下移动'), 'aExPitch', 250), q($t('ADS 转向启动时间'), 'aTime', 100, '', '%'), q($t('ADS 转向启动延迟'), 'aDelay', 100, '', '%'));
      V.push(UI.toggle($t('每项视觉设置'), { get: () => a.perOptic, set: v => { S.alc.perOptic = v; App.changed(); setTimeout(() => App.render(true)); }, d: $t('给每个倍镜单独乘一个倍率。') })); if (a.perOptic) ZOOM_KEYS.forEach((n, i) => V.push(mulRow($t`${$t(n)} 倍率`, i, false, () => S.alc.mul, adsNote(i))));
    }
    main.append(el('div', 'rows', R), UI.fold('pad-sens', el('div', 'rows', V), S.sensMode === 'alc' ? () => ['dz', 'outer', 'curve', 'exYaw', 'exPitch', 'time', 'delay', 'aExYaw', 'aExPitch', 'aTime', 'aDelay', 'perOptic'].filter(q => S.alc[q] !== S_DEF.alc[q]).length : S.sensMode === 'bug' ? ['bugSplit', 'bugExtra', 'curve', 'dzLook'] : ['perOptic', 'curve', 'dzLook']));
    // 旁边：转速曲线和表格
    const ch = el('div', 'chart'); App.live = m => ch._live?.(m); const tb = el('table'), cap = el('caption', '', $t('实际转速，度/秒')), more = UI.when('pad-sens', true); side.append(UI.when('pad-sens', false, el('h3', '', $t('不知道怎么选？')), el('ol', '', [$t('第一次用手柄打枪，点“4-3 线性”就行。Apex 里用过别的，就点一样的那个。'), App.over ? $t('关掉窗口接着打几枪。追不上靶子，把滑块往右调；老是转过头，往左调。') : $t('点下面的“去靶场试手感”打几枪。追不上靶子，把滑块往右调；老是转过头，往左调。'), $t('别的先不用管。想细调的时候，再打开“高级控制”。')].map(t => el('li', '', t)))), more); more.append(el('h3', '', $t('左右转速')), Chart.curve(ch, () => ({ r: resolveSens(S, OPTICS[1]) })), el('p', 'sm', $t('1 倍镜。竖线是推满后额外加上的转速。推右摇杆，图上会显示你现在的位置。')), tb);
    UI.bind(tb, () => { const td = (...a) => el('tr', '', a.map((x, i) => el(i ? 'td' : 'th', '', String(x)))); tb.replaceChildren(cap, el('thead', '', td($t('瞄具'), $t('左右'), $t('上下'), $t('额外'), $t('转一圈'))), el('tbody', '', [[$t('腰射'), resolveSens(S, OPTICS[1]).hip], ...ZOOM_NAMES.map((n, i) => [$t(n), o1(i).ads])].map(([n, q]) => td(n, Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, Math.round(q[2] * 10) / 10, $t`${spinTime(q).toFixed(2)} 秒`)))); });
    more.append(el('p', 'sm', $t('“转一圈”是推满横转 360° 的时间。在游戏里掐表对一下，就知道设置对不对。倍镜的转速已经按放大倍数折算。')));
    if (S.sensMode === 'bug') { const d = el('details', '', el('summary', 'f', $t('在游戏里怎么设置')), el('ol', '', [$t`视角灵敏度设 4，瞄准镜灵敏度设 ${S.bugBase}，响应曲线和死角按你的习惯。`, $t('打开“自定义视角控制”，再打开里面的“每项视觉设置”。'), $t`把每个倍镜的倍率设好，比如 ${mulText(S.bugMul[S.bugBase - 1][0])}。`, $t('退回上一页，关掉“自定义视角控制”。数字灵敏度重新生效，倍率会留下来。')].map(t => el('li', '', t))), el('p', 'sm', S.bugBase === 1 ? $t('常见范围是 1 倍镜 3.0 到 3.4。') : $t`${mulText(S_DEF.bugMul[S.bugBase - 1][0])} 是按接近 41bug 3.2 的转速算出来的起点，没有公认数值。`)); more.append(d); }
  },
  // 键盘鼠标：照着游戏里的数字填，下面算出转一圈要移动多少厘米
  mouse(main, side) {
    const S = App.S, re = () => setTimeout(() => App.render(true)), num = { step: .1, type: true, log: true, fine: true, fmt: decText }, z = i => mouseZoom(S, byKey(i), byKey(i).fov);
    const ads = (label, i, all) => UI.range(label, { k: 'mads' + i, min: .1, max: 3, ...num, get: () => (all ? S.mouseAds : S.mouseMul[i]), set: v => { if (all) S.mouseAds = v; else S.mouseMul[i] = v; App.changed(); }, note: () => cm(mouseCm(S, z(i))), d: $t('开镜以后再乘的倍数，对应游戏里的 ADS 鼠标灵敏度倍率。1.0 时，准星附近的手感和不开镜一样。') });
    const first = UI.range($t('鼠标灵敏度'), { k: 'mouse', min: .1, max: 20, ...num, ...bug(() => S, 'mouse'), note: () => cm(mouseCm(S)), d: $t('和游戏里填一样的数字。点一下数字可以直接输入，比如 1.25。右边是转一圈要移动的距离。') });
    main.append(el('div', 'rows', first, S.mousePer ? ZOOM_KEYS.map((n, i) => ads($t`${$t(n)} 开镜倍率`, i)) : ads($t('开镜倍率'), 0, true)), el('div', 'pre', UI.btn($t('导入游戏配置'), () => Pages.importCfg(), 'sm', { k: 'impk' })), UI.fold('kb-sens', el('div', 'rows',
      UI.toggle($t('每个倍镜分开调'), { k: 'mper', get: () => S.mousePer, set: v => { S.mousePer = v; if (v) S.mouseMul.fill(S.mouseAds); else S.mouseAds = S.mouseMul[0]; App.changed(); re(); }, d: $t('打开后，1 倍到 10 倍各有自己的开镜倍率。') }),
      UI.toggle($t('鼠标上下反转'), { k: 'minv', ...bug(() => S, 'mouseInv') }),
      UI.range($t('鼠标 DPI'), { k: 'dpi', min: 100, max: 32000, step: 50, type: true, log: true, fmt: String, ...bug(() => S, 'dpi'), d: $t('只用来算转一圈的距离，不影响手感。在鼠标的驱动软件里能看到，常见的是 800 和 1600。') })), ['mousePer', 'mouseInv', 'dpi']));
    // 从其他游戏换算
    const C = this.conv ||= { g: 'cs', v: '' }, res = () => { const v = parseFloat(C.v.replace(/[，。,]/g, '.')); return v > 0 ? r3(clamp(v * OTHER.find(x => x.v === C.g).k, ...S_RANGE.mouse)) : null; }, out = el('b', 'vl'), use = UI.btn($t('套用'), () => { S.mouse = res(); App.changed(); UI.sync(); UI.toast($t`鼠标灵敏度改成了 ${decText(S.mouse)}`); }, 'sm', { k: 'cuse' });
    const box = el('div', 'row fx', el('span', 'lb', $t('换算成 Apex')), out, use), show = () => { const v = res(); out.textContent = v == null ? '—' : decText(v); use.disabled = v == null; }, fd = UI.field($t('那边的灵敏度'), { k: 'conv', max: 8, ph: $t('例如 1.2'), get: () => C.v, set: v => { C.v = v; show(); } }); fd.querySelector('input').inputMode = 'decimal'; UI.bind(box, show);
    main.append(UI.fold('kb-conv', [el('div', 'rows', UI.pick($t('游戏'), { k: 'cg', cycle: true, opts: OTHER.map(x => ({ v: x.v, n: $t(x.n) })), get: () => C.g, set: v => { C.g = v; } }), fd, box), el('p', 'sm in', $t('两边的鼠标 DPI 要一样。只换算不开镜时的灵敏度。'))], [], $t('CS2、无畏契约等，填那边的数字就能算出来'), $t('从其他游戏换算')));
    const tb = el('table'), td = (...a) => el('tr', '', a.map((x, i) => el(i ? 'td' : 'th', '', x)));
    UI.bind(tb, () => { tb.replaceChildren(el('caption', '', $t`${S.dpi} DPI，eDPI ${Math.round(S.dpi * S.mouse)}`), el('thead', '', td($t('瞄具'), $t('倍率'), $t('转一圈要移动'))), el('tbody', '', td($t('不开镜'), '—', cm(mouseCm(S))), ZOOM_NAMES.map((n, i) => td($t(n), decText(mouseMul(S, byKey(i))), cm(mouseCm(S, z(i))))))); });
    side.append(UI.when('kb-sens', false, el('h3', '', $t('不知道怎么填？')), el('ol', '', [$t('玩过 Apex 的，把游戏里的鼠标灵敏度和开镜倍率照着填上来，手感就一样。'), $t('玩过别的枪战游戏的，打开“从其他游戏换算”，填那边的数字。'), $t('都没玩过就先用现在的。追不上靶子往右调，老是转过头往左调。')].map(t => el('li', '', t)))), UI.when('kb-sens', true, el('h3', '', $t('转一圈要移动多远')), tb, el('p', 'sm', $t('想确认和游戏一致：在游戏里把鼠标横着移动这么远，视角应该正好转一圈。'))), ...(App.raw === false ? [el('p', 'bad', $t('这个浏览器读不到鼠标的原始数据，系统的“鼠标加速”会影响手感。请换成 Chrome 或 Edge，或者在系统设置里关掉鼠标加速。'))] : []),
      el('details', '', el('summary', 'f', $t('在游戏里看哪几个数字')), el('ol', '', [$t('打开游戏设置里的鼠标和键盘那一页。'), $t('把鼠标灵敏度和 ADS（开镜）灵敏度倍率两个数字照着填到上面。'), $t('游戏里给每个倍镜单独设了 ADS 灵敏度的，这边也打开“每个倍镜分开调”。'), $t('游戏里的鼠标加速要关掉，这里没有模拟。')].map(t => el('li', '', t)))));
  },
  // ── 辅助瞄准：手柄一块，键盘鼠标一块，数值各存各的；右边一块是两边共用的。手柄页、键鼠页里也有自己那一块 ──
  aim(p) {
    const both = el('aside', 'side both', this.aidBoth('h2', true)), a = this.area(false, () => this.aidSay(false)), dk = TOUCH ? 'tp' : true, b = this.area(dk, () => this.aidSay(dk)); p.className = 'page tri'; App.showGun(false); for (const [n, kb] of [[a, false], [b, dk]]) { n.classList.remove('dock'); n.append(...this.aid(kb)); n.querySelector('.f').dataset.first = ''; } p.append(a, b, both);
  },
  aidSay(kb) { const S = App.S, a = aidOf(S, kb), m = smoothOf(S); return (a.rot > 0 ? $t`强度 ${a.rot.toFixed(2)}` : a.slow > 0 ? $t('只有减速') : $t('没有开')) + (m > 1 ? ' · ' + $t`平滑 ×${m}` : ''); },
  // all：手柄和键鼠并排的那一页，平滑后坐力两边共用，放在这一栏
  aidBoth(h, all) { const S = App.S; return [h && el(h, '', $t('两边共用')), el('div', 'rows', all && this.smooth(), UI.toggle($t('近战吸附'), { ...bug(() => S, 'lunge'), d: $t('近战时，前面三米左右有人就扑上去，视角也会转过去，和游戏里一样。') })), UI.fold('both', el('div', 'rows', all && this.smoothWay(), UI.toggle($t('显示作用范围'), { ...bug(() => S, 'showAA'), d: $t('在目标周围画出辅瞄生效的框。范围大小是近似值。') })), all ? ['smoothWay', 'showAA'] : ['showAA']), el('p', 'sm in', $t('6 倍以上的狙击镜、克莱伯和滋崩没有辅助瞄准，和游戏里一样。'))].filter(Boolean); },
  // lone 是手柄、键鼠、触屏自己那一页：平滑后坐力也放在这里
  aid(kb, lone) {
    const S = App.S, q = AID(kb).slice(0, -2), tp = kb === 'tp', on = () => tp || !kb || S.kaa, any = () => on() && S[q + 'aaPreset'] !== 5, show = (n, f) => UI.bind(n, () => { n.hidden = !f(); }), more = (...L) => UI.fold((q || 'pad') + '-aim', el('div', 'rows', V, L.filter(Boolean)), [...['aaRot', 'aaSlow', 'aaWhen'].map(k => q + k), ...(kb ? [] : ['aaMin', 'aaWide']), ...(lone ? ['smoothWay'] : [])]);
    const R = [
      show(UI.pick($t('强度'), { k: q + 'aap', opts: aaOpts(true), ...bug(() => S, q + 'aaPreset') }), on), show(UI.range($t('自定义强度'), { k: q + 'aac', min: 0, max: 100, step: 1, ...bug(() => S, q + 'aaCustom'), fmt: v => (v / 100).toFixed(2) }), () => on() && S[q + 'aaPreset'] === 4)], V = [
      show(UI.toggle($t('旋转跟随'), { k: q + 'aar', ...bug(() => S, q + 'aaRot'), d: tp ? $t('目标和你有相对移动时，镜头按强度自动跟一部分。手指按在右边不动也有，两只手都离开就没有。') : kb ? $t('目标和你有相对移动时，镜头按强度自动跟一部分。鼠标停下、也没按移动键，就没有。') : $t('目标和你有相对移动时，镜头按强度自动跟一部分。手离开两个摇杆就没有。') }), any),
      show(UI.range($t('减速'), { k: q + 'aas', min: 0, max: 80, step: 1, ...bug(() => S, q + 'aaSlow'), fmt: v => (v ? v + '%' : $t('关')), d: tp ? $t('准星在目标附近时，滑动会变慢多少。') : kb ? $t('准星在目标附近时，鼠标移动会变慢多少。') : $t('准星在目标附近时，转速慢掉多少。推满摇杆的额外转速也会停掉。官方下调的只是跟随，这一项各平台一样；35% 是从同一个引擎的游戏里查到的。') }), any),
      show(UI.pick($t('什么时候有'), { k: q + 'aaw', opts: AA_WHEN.map((n, i) => ({ v: i, n: $t(n) })), ...bug(() => S, q + 'aaWhen') }), any),
      !kb && show(UI.range($t('推多少才触发'), { k: 'aam', min: 0, max: 30, step: 1, ...bug(() => S, 'aaMin'), fmt: v => v + '%', d: $t('今年 7 月的更新以后，两个摇杆都推得太轻就没有辅助。官方没有公布数字，10% 是估计的。0 是更新以前的样子。') }), any)].filter(Boolean); if (lone) { R.push(...this.smooth()); V.push(this.smoothWay()); }
    if (tp) return [el('div', 'rows', R), more(), el('p', 'sm in', $t('算法和手柄一样。Apex 手游的开发者说过，手游的辅助瞄准比 PC 上强一点，但是没有公布数字，所以默认用主机那一档。'))];
    if (kb) return [el('div', 'rows', UI.toggle($t('键鼠也用辅助瞄准'), { k: 'kaa', ...bug(() => S, 'kaa'), d: $t('打开以后，键鼠也有和手柄一样的减速和跟随，强度可以单独调。') }), R), more(), el('p', 'sm in', $t('Apex 里键鼠没有辅助瞄准，这是给练习用的。开着打的成绩单独一组，不和没开的混在一起比。'))];
    return [el('div', 'rows', S.sensMode === 'alc' && UI.toggle($t('目标补偿'), { k: 'alcaa', get: () => S.alc.aa, set: v => { S.alc.aa = v; App.changed(); }, d: $t('自定义视角控制里的开关。关掉以后，下面几项都不起作用。') }), R), more(S.sensMode === 'bug' && UI.toggle($t('加宽目标补偿范围'), { ...bug(() => S, 'aaWide'), d: $t('有玩家说 bug 灵敏度的辅瞄范围更大，没有找到证据，默认关闭。') })), el('p', 'sm in', $t('就是游戏里的“目标补偿”。'))];
  },
  // 选颜色的一行：一排色块，最后一块能选任意颜色
  tint(n, k, get, set, L = TINTS) {
    const r = UI.pick(n, { k, opts: L.map(v => ({ v, n: '', c: v })), get, set, d: $t('左右换颜色。用鼠标可以点最后的方块，选任意颜色。') }), q = el('input', 'own'); r.classList.add('tints'); q.type = 'color'; q.tabIndex = -1; q.setAttribute('aria-label', $t`${n}：任意颜色`);
    q.addEventListener('input', () => set(q.value)); q.addEventListener('click', () => { App.fsKeep = performance.now(); }); r.append(q); [...r.querySelectorAll('.sg button')].forEach((b, j) => { b.setAttribute('aria-label', L[j]); }); return UI.bind(r, () => { q.value = get(); q.classList.toggle('on', !L.includes(get())); });
  },
  // ── 手套：左边选哪一副，中间是说明和自己配的选项，右边戴在手上看 ──
  hand(p) {
    const S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show', el('div', 'wpn hk', el('p', '', $t('拿枪、拿传家宝都会戴着。只有机器人的拳击手套不戴，那是机械手。')))), chips = c => el('span', 'chips', c.map(v => Object.assign(el('i', 'sw'), { style: 'background:' + v }))); p.className = 'page train heir'; p.append(list, opts, show); this.looks(list);
    // 画一副要一点时间，停下来再换，连着往下翻的时候不卡
    let wait = 0; const fresh = () => { App.changed(); UI.sync(); clearTimeout(wait); wait = setTimeout(() => App.arm(), 80); }, three = g => (g.c ? [g.c[0], g.tip || g.c[6], g.c[5]] : S.own.slice(1));
    const fill = () => {
      const g = GID[S.glove], put = i => v => { S.own[i] = v; fresh(); const n = list.querySelector('.on .chips'); if (n) n.replaceWith(chips(S.own.slice(1))); }, R = g.c ? [el('div', 'pre', UI.btn($t('照这副改颜色'), () => { S.own = ownOf(g); UI.focus(list.querySelector('[data-k="g:own"]')); }, 'sm', { k: 'mine' }))]
        : [el('div', 'rows', UI.pick($t('花纹'), { k: 'cloth', cycle: true, opts: CLOTHS.map(([v, n]) => ({ v, n: $t(n) })), get: () => S.own[0], set: put(0) }), [$t('中间和手心'), $t('侧面和指尖'), $t('胶条和包边')].map((n, i) => Pages.tint(n, 'part' + i, () => S.own[i + 1], put(i + 1)))), el('div', 'pre', UI.btn($t('恢复默认颜色'), () => { S.own = [...OWN]; put(0)(OWN[0]); }, 'sm', { k: 'own0' }))];
      const go = UI.btn($t('去靶场试试'), () => { App.toRange(); App.play('hand'); }, 'pri', { id: 'go', k: 'go' }); opts.replaceChildren(el('div', 'hd', el('h2', '', $t(g.n)), el('p', '', $t(g.d))), el('div', 'fillh', R, this.thin(show)), el('div', 'go', go)); fresh(); App.layout();
    };
    for (const g of GLOVES) { const b = el('button', 'f it gl' + (S.glove === g.id ? ' on' : ''), chips(three(g)), el('b', '', $t(g.n))); b.type = 'button'; b.dataset.k = 'g:' + g.id; if (S.glove === g.id) b.dataset.first = ''; b.addEventListener('focus', () => { if (S.glove === g.id) return; for (const x of list.querySelectorAll('.it.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; S.glove = g.id; if (!g.c) b.querySelector('.chips').replaceWith(chips(three(g))); fill(); }); list.append(b); }
    fill(); App.showGun('hand');
  },
  // 手机上展示的那一块只放得下模型，说明挪到选项下面
  thin(show) { return el('div', 'hk thin', [...show.querySelectorAll('.hk > p')].map(p => p.cloneNode(true))); },
  // 皮肤四页最上面的切换按钮
  looks(list) { list.append(el('div', 'seg3', LOOKS.map(([k, n]) => { const on = App.page === k, b = UI.btn($t(n), () => App.tab(k), 'sm' + (on ? ' on' : ''), { k: 'look:' + k }); b.setAttribute('aria-pressed', on); return b; }))); },
  // ── 枪的皮肤：左边选哪一把，中间选皮肤和配色，右边看样子 ──
  gun(p) {
    const S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show', el('div', 'wpn hk', el('p', '', $t('皮肤只换样子，伤害、后坐力和准星的位置都不变。')))), chips = c => el('span', 'chips', c.map(v => Object.assign(el('i', 'sw'), { style: 'background:' + v }))); p.className = 'page train heir'; p.append(list, opts, show); this.looks(list);
    const own = s => s.id.startsWith('my-'), word = (s, t) => (own(s) ? t : $t(t)), of = id => App.skins().filter(s => s.gun === id), now = id => { const q = wornOf(S.worn[id]), s = q && of(id).find(x => x.id === q[0]); return s ? [s, q[1]] : null; }, say = id => { const q = now(id); return q ? word(q[0], q[0].name) : of(id).length ? $t`${of(id).length} 款皮肤` : ''; }, put = v => { if (v) S.worn[App.rack] = v; else delete S.worn[App.rack]; App.changed(); App.preview(); fill(true); };
    const fill = keep => {
      const w = WBYID[App.rack], L = of(w.id), q = now(w.id), k = keep && UI.cur()?.dataset.k, R = [], pick = (k, on, label, f) => { const b = UI.btn(label, f, 'sm' + (on ? ' on' : ''), { k }); b.setAttribute('aria-pressed', on); return b; };
      R.push(el('h3', '', $t('皮肤')), el('div', 'pre skins', pick('sk:0', !q, $t('原样'), () => put('')), L.map(s => pick('sk:' + s.id, q?.[0] === s, [chips(skinChips(s)), word(s, s.name)], () => put(s.id + ':0')))));
      if (q?.[0].variants.length) R.push(el('h3', '', $t('配色')), el('div', 'pre skins', [null, ...q[0].variants].map((v, i) => pick('tone:' + i, q[1] === i, [chips(skinChips(q[0], i)), v ? word(q[0], v.name) : $t('原来的颜色')], () => put(q[0].id + ':' + i)))));
      const E = q?.[0].effects; if (E && (E.flash || E.tracer || E.kill !== 'none')) R.push(el('p', 'in', $t('枪口火光、弹道和击倒特效会跟着皮肤变。')));
      R.push(el('h3', '', $t('自己做的皮肤')), el('div', 'pre', UI.btn($t('导入皮肤文件'), () => Pages.importSkin(), 'sm', { k: 'skin-in' }), q && own(q[0]) && UI.btn($t('删除'), () => UI.dialog($t`删除“${q[0].name}”？`, el('p', '', $t('删除后不能恢复，要用的话得重新导入。')), [{ n: $t('取消'), first: true }, { n: $t('删除'), k: 'pri', f: () => { App.store.delSkin(q[0].id); put(''); } }]), 'sm', { k: 'skin-del' })), el('p', 'in', $t('可以让 AI 来做。提示词、白模和检查工具打包在 GitHub 首页最前面，点一下就能下载。')), this.thin(show));
      const go = UI.btn($t('去靶场试试'), () => { App.T.weapon = App.rack; App.toRange(); App.play('gun'); }, 'pri', { id: 'go', k: 'go' }); opts.replaceChildren(el('div', 'hd', el('h2', '', $t(w.n)), el('p', '', $t(CLS[w.c].n))), el('div', 'fillh', R), el('div', 'go', go)); UI.sync(); App.layout(); if (k) UI.focus([...opts.querySelectorAll('.f')].find(e => e.dataset.k === k) || opts.querySelector('.f'));
    };
    for (const c in CLS) { const L = WEAPONS.filter(w => w.c === c); if (!L.length) continue; list.append(el('h3', '', $t(CLS[c].n))); for (const w of L) { const on = App.rack === w.id, t = el('small'), b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', $t(w.n)), t); b.type = 'button'; b.dataset.k = 'w:' + w.id; if (on) b.dataset.first = ''; UI.bind(b, () => { t.textContent = say(w.id); t.hidden = !t.textContent; }); b.addEventListener('focus', () => { if (App.rack === w.id) return; for (const x of list.querySelectorAll('.it.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; App.rack = w.id; App.preview(); fill(); }); list.append(b); } }
    fill(); App.showGun('gun');
  },
  // 导入皮肤：贴文字或者选文件，马上说清楚有哪些地方不对，能用的照样能装上
  importSkin() {
    const ta = el('textarea', 'f'), out = el('div', 'got'), f = el('input'); ta.id = 'skin-text'; ta.rows = 6; ta.placeholder = $t('也可以把 AI 回答的内容整段粘贴到这里'); ta.setAttribute('aria-label', $t('皮肤文件的内容')); f.type = 'file'; f.accept = '.json,.txt'; f.id = 'skin-file'; f.hidden = true; let res = null, tips = [];
    const read = () => {
      res = null; tips = []; if (!ta.value.trim()) return out.replaceChildren(); const { skin, bad, note } = vetSkin(ta.value); tips = [...bad, ...note]; if (skin) { res = skin; tips.push(...fitSkin(skin).bad); }
      out.replaceChildren(...[skin && el('p', 'ok', $t`${$t(WBYID[skin.gun].n)}：“${skin.name}”，${skin.parts.length} 个零件`), tips.length ? el('p', 'bad', skin ? $t`能装上，不过有 ${tips.length} 处要改：` : $t('装不上：')) : skin && el('p', '', $t('检查过了，没有问题。')), tips.length && el('ul', '', tips.slice(0, 12).map(t => el('li', '', t))), tips.length > 12 && el('p', 'sm', $t`还有 ${tips.length - 12} 处`), tips.length && UI.btn($t('复制这些问题，发给 AI 改'), () => UI.copy(tips.join('\n'), ta), 'sm', { k: 'tips' })].filter(Boolean));
    }; ta.addEventListener('input', read); f.onchange = async () => { const x = f.files[0]; if (!x) return; if (x.size > 2e6) return UI.toast($t('文件太大，不像是皮肤文件')); ta.value = await x.text(); read(); };
    UI.dialog($t('导入皮肤文件'), el('div', '', el('p', '', $t('选 AI 做好的 .json 文件，或者把它的回答整段粘贴进来。')), ta, f, out), [{ n: $t('选择文件'), keep: true, f: () => { App.fsKeep = performance.now(); f.click(); } }, { n: $t('装上'), k: 'pri', keep: true, f: shut => { if (!res) return UI.toast($t('先选择文件或粘贴内容')); const id = App.store.addSkin(res); if (!id) return UI.toast($t('存不下了，先删掉几款')); App.S.worn[res.gun] = id + ':0'; App.rack = res.gun; App.wornKey = ''; App.changed(); shut(); App.tab('gun'); UI.toast($t`装好了：${res.name}`); } }, { n: $t('取消') }]);
  },
  // ── 准星：左边选腰射还是开镜，中间调，右边是现在的样子，大小和对局里一样 ──
  xhair(p) {
    const S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), cv = el('canvas', 'xp'), show = el('aside', 'show xs', cv, el('div', 'wpn hk', el('p', '', $t('大小和对局里一样。准星一张一合，是站着和跑动时的扩散。')))), INK = ['#ffffff', '#4dff6a', '#35e8ff', '#ff6ad5', '#ffe63a', '#ff4a36', '#ff9a2e', '#b06bff']; p.className = 'page train heir'; p.append(list, opts, show); this.looks(list); App.eyeing ??= 'hip'; App.showGun(false);
    const pc = v => v + '%', px = v => String(v), num = (n, k, min, max, step, o = {}) => UI.range(n, { k, min, max, step, ...bug(() => S, k), fmt: o.fmt || px, d: o.d }), when = (row, f) => UI.bind(row, () => { row.hidden = !f(); });
    // 小图标：把那一种画在按钮上
    const icon = draw => { const c = el('canvas', 'xi'), d = devicePixelRatio || 1; c.width = c.height = 34 * d; UI.bind(c, () => { const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, 34, 34); draw(new Pen(x)); }); return c; }, shape = (k, i, n, draw) => { const b = UI.btn([icon(draw), $t(n)], () => { S[k] = i; App.changed(); UI.sync(); }, 'sm', { k: k + ':' + i }); return UI.bind(b, () => { b.classList.toggle('on', S[k] === i); b.setAttribute('aria-pressed', S[k] === i); }); };
    const fill = () => {
      const hip = App.eyeing === 'hip', R = hip ? [el('div', 'pre', CROSS_SETS.map(([n, o], i) => UI.btn($t(n), () => { Object.assign(S, CROSS0, o); App.changed(); UI.sync(); }, 'sm', { k: 'set:' + i }))), el('h3', '', $t('形状')), el('div', 'pre skins', CROSS.map((n, i) => shape('csKind', i, n, P => drawCross(P, 17, 17, { ...S, csKind: i, csFollow: false, csLen: 6, csThick: 2, csGap: -1, csRing: 9, csAlpha: 95, csDot: i === 6 ? 3 : 1.5 }, 0, 1, .95, .4)))), el('div', 'rows', Pages.tint($t('颜色'), 'cross', () => S.cross, v => { S.cross = v; App.changed(); UI.sync(); }, INK)), UI.fold('xhair', el('div', 'rows',
        when(num($t('长度'), 'csLen', 1, 40, 1), () => S.csKind > 0 && S.csKind < 5), when(num($t('粗细'), 'csThick', 1, 10, 1), () => S.csKind > 0 && S.csKind < 6), when(num($t('中间空隙'), 'csGap', -6, 40, 1, { d: $t('调成负数会往中间靠。') }), () => S.csKind > 0 && S.csKind < 5), when(num($t('圆圈大小'), 'csRing', 4, 80, 1), () => S.csKind === 2 || S.csKind === 5), when(num($t('中心圆点'), 'csDot', 0, 10, 1, { fmt: v => (v ? px(v) : $t('没有')) }), () => S.csKind > 0), when(num($t('不透明度'), 'csAlpha', 20, 100, 5, { fmt: pc }), () => S.csKind > 0), when(num($t('黑边'), 'csEdge', 0, 100, 10, { fmt: v => (v ? pc(v) : $t('没有')), d: $t('黑边让准星在亮的地方也看得清。') }), () => S.csKind > 0),
        when(UI.toggle($t('跟着扩散张开'), { ...bug(() => S, 'csFollow'), d: $t('打开以后，张开多少就是子弹真实的扩散范围。关掉就一直不动。') }), () => S.csKind > 0 && S.csKind < 6), when(UI.toggle($t('霰弹枪也用这个'), { ...bug(() => S, 'csPel'), d: $t('关着的时候，霰弹枪显示每颗弹丸会落在哪。') }), () => S.csKind > 0)), ['csLen', 'csThick', 'csGap', 'csRing', 'csDot', 'csAlpha', 'csEdge', 'csFollow', 'csPel'])]
        : [el('h3', '', $t('形状')), el('div', 'pre skins', RETICLE.map((n, i) => shape('rtKind', i, n, P => drawReticle(P, 'x2', 17, i === 4 ? 12 : 17, { ...S, rtKind: i, rtSize: i === 2 ? 58 : 62, rtDrop: false }, 1, 1, 1, [])))), el('div', 'rows', Pages.tint($t('颜色'), 'reticle', () => S.reticle, v => { S.reticle = v; App.changed(); UI.sync(); }, ['#ff4a36', '#4dff6a', '#35e8ff', '#ff6ad5', '#ffe63a', '#ffffff', '#ff9a2e', '#b06bff']), num($t('大小#准星'), 'rtSize', 50, 200, 10, { fmt: pc }), UI.toggle($t('下坠刻度'), { ...bug(() => S, 'rtDrop'), d: $t('2 倍以上的镜子下方有两道短线，是 75 米和 100 米的真实下坠。') }))];
      const go = UI.btn($t('去靶场试试'), () => { App.toRange(); App.play('xhair'); }, 'pri', { id: 'go', k: 'go' }); opts.replaceChildren(el('div', 'hd', el('h2', '', hip ? $t('腰射准星') : $t('瞄具分划')), el('p', '', hip ? $t('不开镜时屏幕正中的准星。') : $t('装了瞄具开镜以后，正中间的那个点。机瞄没有。'))), el('div', 'fillh', R, this.thin(show)), el('div', 'go', go)); UI.sync(); App.layout();
    };
    for (const [id, n] of [['hip', $t('腰射准星')], ['ads', $t('瞄具分划')]]) { const on = App.eyeing === id, b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', n)); b.type = 'button'; b.dataset.k = 'x:' + id; if (on) b.dataset.first = ''; b.addEventListener('focus', () => { if (App.eyeing === id) return; for (const x of list.querySelectorAll('.it.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; App.eyeing = id; fill(); }); list.append(b); }
    fill();
    // 预览：腰射画一个，扩散在站着和跑动之间来回；开镜把每种瞄具各画一个
    App.tick = App.live = null; const draw = () => {
      const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1, W = Math.round(r.width * d), H = Math.round(r.height * d); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d'), P = new Pen(x), k = App.k || d, U = Math.min(innerHeight, innerWidth * .75) * d / 1080; x.clearRect(0, 0, W, H);
      if (App.eyeing === 'hip') { const px = innerHeight * d / 2 / Math.tan(vfov(70 * fovScale(S.fov)) * DEG / 2), q = WBYID.r301, t = calm.matches ? 0 : .5 - .5 * Math.cos(performance.now() / 700); drawCross(P, W / 2, H / 2, S, Math.tan(lerp(1.1, 3.4, t) * DEG) * px, k, .95, .45); }
      else { const L = OPTICS.slice(1), h1 = H - (show.querySelector('.hk')?.offsetHeight || 0) * d, two = W > h1 * 1.45 ? 4 : W > h1 * .8 ? 3 : 2, rows = Math.ceil(L.length / two), cw = W / two, ch = h1 / rows; L.forEach((o, i) => { const X = (i % two + (Math.floor(i / two) === rows - 1 ? (rows * two - L.length) / 2 : 0) + .5) * cw, Y = (Math.floor(i / two) + .5) * ch, R = Math.min(cw, ch) * .44; x.save(); x.beginPath(); x.arc(X, Y, R, 0, TAU); x.fillStyle = 'rgba(20,21,24,.5)'; x.fill(); x.clip(); const u = R / 480; drawReticle(P, o.id, X, Y, S, o.far ? k * clamp(u / U * 1.5, .4, 1) : k, o.far ? u : U, 1, o.id === 'x1' || o.far ? [] : [[26 * k, 9 * k], [44 * k, 6 * k]]); x.restore(); x.fillStyle = '#f3efe8'; x.font = `600 ${14 * d}px "Barlow Condensed",sans-serif`; x.textAlign = 'center'; x.fillText($t(o.s), X, Y + R * .82); }); }
    }; App.tick = draw; draw();
  },
  // ── 传家宝：左边选哪一把，中间换颜色，右边是实物 ──
  heir(p) {
    const S = App.S, I = App.input, list = el('div', 'list'), opts = el('div', 'opts'), show = el('aside', 'show'), chip = c => Object.assign(el('i', 'sw'), { style: 'background:' + c }), keys = el('div', 'wpn hk'); p.className = 'page train heir'; show.append(keys); p.append(list, opts, show); this.looks(list);
    const w = id => I.cap(id), fresh = () => { App.changed(); App.arm(); UI.sync(); };
    const fill = () => {
      const h = HID[S.heir], c = () => S.skin[h.id], R = [];
      if (h.c) {
        R.push(el('h3', '', $t('现成配色')), el('div', 'pre skins', SKINS.map((k, i) => { const b = UI.btn([el('span', 'chips', k.c.map(chip)), $t(k.n)], () => { S.skin[h.id] = [...k.c]; fresh(); }, 'sm', { k: 'skin:' + i }); return UI.bind(b, () => { const on = String(c()) === String(k.c); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); })), el('h3', '', $t('自己调颜色')));
        R.push(el('div', 'rows', h.part.map((n, i) => Pages.tint($t(n), 'tint' + i, () => c()[i], v => { c()[i] = v; fresh(); }))));
        R.push(el('div', 'pre', UI.btn($t('恢复默认颜色'), () => { S.skin[h.id] = [...h.c]; fresh(); }, 'sm', { k: 'skin0' })));
      }
      const go = UI.btn($t('去靶场试试'), () => { App.toRange(); App.play('heir'); }, 'pri', { id: 'go', k: 'go' }), g = id => UI.glyph(I.btnOf(id));
      keys.replaceChildren(...[el('p', '', w('stow'), g('swap'), $t('收起枪（手柄按住不放），传家宝就拿在手里')), el('p', '', w('fire'), g('fire'), $t('收起枪以后，按开火就是挥拳')), el('p', '', w('melee'), g('melee'), $t('近战，拿着枪也能打')), el('p', '', w('look'), g('reload'), $t('检视，要先收起枪')), h.c && el('p', '', $t('跑着的时候连着点检视，手里的东西会一直转'))].filter(Boolean)); opts.replaceChildren(el('div', 'hd', el('h2', '', $t(h.n)), el('p', '', $t(h.d))), el('div', 'fillh', R, this.thin(show)), el('div', 'go', go)); UI.sync(); App.arm(); App.layout();
    };
    for (const h of HEIRS) { const b = el('button', 'f it' + (S.heir === h.id ? ' on' : ''), el('b', '', $t(h.n))); b.type = 'button'; b.dataset.k = 'h:' + h.id; if (S.heir === h.id) b.dataset.first = ''; b.addEventListener('focus', () => { if (S.heir === h.id) return; for (const x of list.querySelectorAll('.it.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; S.heir = h.id; App.changed(); fill(); }); list.append(b); }
    fill(); App.showGun('heir');
  },
  howWall() { return el('details', '', el('summary', 'f', $t('蹬墙跳怎么做')), el('ol', '', [$t('朝着墙冲刺，离墙 7 米左右按下蹲滑铲，滑到 3.5 米左右按跳跃。训练里地上画了线：橙线滑铲，绿线起跳。'), $t('起跳以后松开前推，人会自己飞到墙上。'), $t('碰到墙的那一下再按一次跳跃，就往后上方弹出去。')].map(t => el('li', '', t))), el('p', 'sm', $t('不滑铲也行，离墙 5 米左右起跳，等过了最高点、往下落一点再碰墙。一直推着前，就只往上、不往外弹。'))); },
  // MB 用哪个键、要不要提示：设置里和“MB 身法”的选项里都有。few 是训练选项里的，不放提示那一项
  boost(few) {
    const S = App.S, key = this.keyRow(KID.boost); key._d = $t('只有键鼠能用单独的键，和游戏一样。手柄会按跳跃键算。');
    return [UI.pick($t('攀爬加速激活'), { k: 'mb', opts: MB_BY.map(k => ({ v: k.v, n: $t(k.n) })), get: () => S.mb, set: v => { S.mb = v; if (v === 'key' && !S.keys.boost.length) S.keys.boost = ['KeyE', 'KeyF', 'Mouse4', 'KeyX'].filter(c => !App.input.uses(c)).slice(0, 1); fixMb(S); App.changed(); }, d: $t('就是 MB。翻箱子、翻墙的最后 0.15 秒里按这个键，翻完就会弹出去。和游戏里的“攀爬加速激活”是同一项。') }), UI.bind(key, () => { key.hidden = S.mb !== 'key'; }),
      !few && Pages.hint()].filter(Boolean);
  },
  // 屏幕正中的圆圈和括号：MB 和蹬墙跳共用
  hint() { return UI.pick($t('身法提示'), { k: 'mbui', opts: [$t('完整'), $t('不显示按键'), $t('关闭')].map((n, v) => ({ v, n })), ...bug(() => App.S, 'mbUi'), d: $t('两边的括号碰到圆圈，就是可以按了，按早了变红。蹬墙跳时，圆圈是绿的说明高度正好，橙的说明太高或太低。') }); },
  importCfg() {
    const ta = el('textarea', 'f'), out = el('div', 'got'), f = el('input'); ta.id = 'cfg-text'; ta.rows = 7; ta.placeholder = $t('也可以把文件里的内容粘贴到这里'); ta.setAttribute('aria-label', $t('配置文件的内容')); f.type = 'file'; f.multiple = true; f.accept = '.cfg,.txt'; f.id = 'cfg-file'; f.hidden = true; let res = null, D;
    const read = () => { if (!ta.value.trim()) { out.replaceChildren(); res = null; return; } res = parseCfg(ta.value, App.S); out.replaceChildren(res ? el('dl', '', res.got.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', String(b))))) : el('p', 'bad', $t('没找到灵敏度和键位。手柄的在 profile.cfg，鼠标和键位在 settings.cfg。'))); }; ta.addEventListener('input', read); f.onchange = async () => { const L = [...f.files]; if (!L.length) return; if (L.some(x => x.size > 2e6)) return UI.toast($t('文件太大，不像是游戏的配置文件')); ta.value = (await Promise.all(L.map(x => x.text()))).join('\n'); read(); };
    D = UI.dialog($t('导入游戏配置'), el('div', '', el('p', '', $t('手柄和视野：'), el('code', '', '%USERPROFILE%\\Saved Games\\Respawn\\Apex\\profile\\profile.cfg')), el('p', '', $t('鼠标和键位：'), el('code', '', '%USERPROFILE%\\Saved Games\\Respawn\\Apex\\local\\settings.cfg')), el('p', 'sm', $t('把文件夹的位置复制到资源管理器的地址栏就能找到。两个文件可以一起选，只在你的浏览器里读取。')), ta, f, out), [{ n: $t('选择文件'), keep: true, f: () => { App.fsKeep = performance.now(); f.click(); } }, { n: $t('应用'), k: 'pri', keep: true, f: shut => { if (!res) return UI.toast($t('先选择文件或粘贴内容')); Object.assign(App.S, res.S, { cal: App.S.cal, binds: App.S.binds, nick: App.S.nick, welcomed: true }); const kb = res.mouse && (!res.pad || App.page === 'kb'), at = kb ? 'kb' : 'pad'; App.changed(); shut(); if (App.page === at) App.render(true); else App.tab('sens', at); UI.toast($t`已套用：${$r((kb ? mouseName : sensName)(App.S))}`); } }, { n: $t('取消') }]);
  },

  // ── 手柄：按键 ──
  // A、B 和 X、Y 对调：给现在连着的这种手柄用，没连手柄就先当成 Switch 的
  padKind() { const I = App.input; return I.pad ? I.kind : 'ns'; },
  buttons(main) {
    const S = App.S, I = App.input, re = () => setTimeout(() => App.render(true)), hold = [{ v: false, n: $t('按住') }, { v: true, n: $t('切换') }];
    const kd = this.padKind(), L = kd === 'ps' ? ['✕', '○', '□', '△'] : ['A', 'B', 'X', 'Y'], flip = (k, a, b, d) => UI.toggle($t`${$t(PADNAME[kd])}：${a}、${b} 对调`, { k: 'flip' + k, get: () => S.flip[kd][k], set: v => { S.flip[kd][k] = v; App.changed(); App.padState(); App.hint(); re(); if (k === 'ab' && I.face !== 'ns') UI.toast(v ? $t('对调好了，现在右边的键是确定') : $t('换回来了，现在下面的键是确定')); }, d: kd === 'ns' ? d : $t('打开以后，这两个键的作用互换。只对现在连着的这种手柄有效。') });
    main.append(el('div', 'rows',
      UI.pick($t('按键布局'), { d: $t('按住切换武器键不松，会把枪收起来，跑得更快。收着枪时，按开火是挥拳，按瞄准会把枪拿出来。'), opts: BTN_SETS.map(b => ({ v: b.id, n: $t(b.n) })), get: () => S.btn, set: v => { if (v === 'cus' && !Object.keys(S.binds).length) S.binds = Object.fromEntries(ACTS.map(a => [a.id, BTN_SETS.find(q => q.id === S.btn)?.m?.[a.id] ?? a.b])); S.btn = v; App.changed(); re(); } }),
      S.btn === 'cus' && ACTS.map(a => { const r = UI.row($t(a.n), { cls: 'bd', k: 'b:' + a.id }, 'button'), g = el('span', 'vl'); r.append(g); r._act = () => Pages.capture(a); r.onclick = () => r._act(); return UI.bind(r, () => g.replaceChildren(UI.glyph(S.binds[a.id] ?? a.b))); }),
      kd === 'ns' && [flip('ab', L[0], L[1], $t('Switch 手柄的 A 在右边、B 在下面，和 Xbox 相反。打开以后，按印着 A 的键就是 A，按印着 B 的键就是 B。')), flip('xy', L[2], L[3], $t('Switch 手柄的 X 在上面、Y 在左边，和 Xbox 相反。打开以后，按印着 X 的键就是 X，按印着 Y 的键就是 Y。'))]),
    el('h3', '', $t('操作方式')), el('div', 'rows', UI.pick($t('瞄准方式'), { opts: hold, ...bug(() => S, 'adsToggle') }), UI.pick($t('下蹲方式'), { opts: hold, ...bug(() => S, 'crouchToggle') }), UI.toggle($t('自动冲刺'), { ...bug(() => S, 'autoSprint'), d: $t('向前推满就冲刺，不用按左摇杆。') }), this.autoFire('afPad')),
    UI.fold('pad-btn', el('div', 'rows', kd !== 'ns' && [flip('ab', L[0], L[1]), flip('xy', L[2], L[3])], UI.toggle($t('扳机与肩键互换'), bug(() => S, 'swapTrig')), UI.pick($t('按键图标'), { k: 'glyph', d: $t('不管接什么手柄，默认都按 Xbox 布局：下面的键是确定，右边的键是返回。选 Switch 图标的话，右边的键是确定。'), opts: [{ v: 'xbox', n: 'Xbox' }, { v: 'ps', n: 'PS' }, { v: 'ns', n: 'Switch' }, { v: 'pad', n: $t('跟着手柄换') }], get: () => S.glyph, set: v => { S.glyph = v; App.changed(); App.padState(); App.hint(); re(); } }), this.autoLoad(), this.healRow()), () => ['swapTrig', 'glyph', 'autoReload', 'healChain'].filter(k => S[k] !== S_DEF[k]).length + (kd === 'ns' ? 0 : +S.flip[kd].ab + +S.flip[kd].xy)));
  },
  // 自动开火：手柄 afPad、键鼠 afKb、触屏 afTp
  autoFire(k) { return UI.toggle($t('自动开火'), { k, ...bug(() => App.S, k), d: $t('准星压到靶子上就自己开枪，移开就停。冲刺、换弹、收着枪的时候不会开。开着打的成绩单独一组，不和自己开火的混在一起比。') }); },
  healRow() { return UI.pick($t('连着用治疗道具'), { k: 'chain', opts: [{ v: 0, n: $t('一次用一个') }, { v: 1, n: $t('再按一下接着用') }, { v: 2, n: $t('一直用到满') }], ...bug(() => App.S, 'healChain'), d: $t('对战里用。正在用的时候再按一下治疗键，用完这个马上接着用下一个。') }); },
  autoLoad() { return UI.toggle($t('打空自动换弹'), { ...bug(() => App.S, 'autoReload'), d: $t('手柄和键鼠共用。') }); },
  // ── 手柄：摇杆和扳机 ──
  sticks(main) {
    const S = App.S, I = App.input; main.append(el('div', 'rows',
      UI.pick($t('摇杆布局'), { opts: STICKS.map((s, i) => ({ v: i, n: $t(s.n), d: $t(s.d) })), ...bug(() => S, 'stick') }), UI.toggle($t('上下反转'), bug(() => S, 'invY')),
      UI.range($t('震动强度'), { min: 0, max: 100, step: 10, get: () => S.rumble, set: v => { S.rumble = v; App.changed(); I.dev = I.pad ? 'pad' : I.dev; I.rumble(.7, .5, 120); }, fmt: v => (v ? v + '%' : $t('关')) })), UI.fold('pad-stick', el('div', 'rows', UI.pick($t('移动死角'), { opts: DZ_MOVE.map((s, i) => ({ v: i, n: $t(s.n) })), ...bug(() => S, 'dzMove'), d: $t('左摇杆推多少才开始走。右摇杆的死角在“灵敏度”里。') }), UI.pick($t('扳机死区'), { opts: TRIG.map((s, i) => ({ v: i, n: $t(s.n), d: $t('扳机按下多少才算数。默认 12%，更高几档为估计。') })), ...bug(() => S, 'trig') }), UI.toggle($t('左右反转'), bug(() => S, 'invX'))), ['dzMove', 'trig', 'invX']));
  },
  // 连接状态、校准和手柄的实时画面
  padLive(side) {
    const S = App.S, I = App.input, kd = this.padKind();
    // 右侧：连接状态和实时画面
    const st = el('div', 'pst'), cv = el('canvas', 'pcv'), bt = el('div', 'pbt', Array.from({ length: 17 }, (_, i) => UI.glyph(i))), dr = el('p', 'sm'); side.append(st, cv, bt, dr);
    const draw = () => {
      const g = I.pad; st.replaceChildren(g ? el('div', '', el('b', '', $t`${$t(PADNAME[I.kind])} 已连接`), el('small', '', g.id.slice(0, 80)), !S.cal[g.id] && g.mapping !== 'standard' && el('p', 'bad', $t('浏览器没认出这个手柄，已经按最常见的顺序对应到 Xbox 布局。哪个键不对，就点“校准按键”。'))) : el('div', '', el('b', '', I.blockedPads ? $t('这个页面不允许读取手柄') : $t('没有检测到手柄')), el('p', '', I.blockedPads ? $t('当前窗口不让网页读手柄，聊天旁边的预览窗口常见这种情况。请在浏览器的新标签页里打开这个页面的链接。') : $t('用数据线或蓝牙连上电脑，然后按一下手柄上的任意键。浏览器要等你按了键才会让网页看到手柄。'))));
      const ac = el('div', 'acts'); if (g) { ac.append(UI.btn(S.cal[g.id] ? $t('重新校准') : $t('校准按键'), () => Pages.calibrate(), 'sm', { k: 'cal' })); if (S.cal[g.id]) ac.append(UI.btn($t('清除校准'), () => { delete S.cal[g.id]; App.changed(); draw(); }, 'sm', { k: 'uncal' })); } st.append(ac);
    }; draw(); App.onPadChange = () => { if (this.padKind() !== kd) App.render(true); else draw(); };
    const trail = []; App.tick = () => {
      const k = devicePixelRatio || 1, W = side.clientWidth - 30, H = 160; if (W < 50) return; const w = Math.min(W, 420); if (cv.width !== Math.round(w * k)) { cv.width = Math.round(w * k); cv.height = Math.round(H * k); cv.style.width = w + 'px'; cv.style.height = H + 'px'; } const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, H); trail.push([...I.ax, App.t0]); while (trail[0][4] < App.t0 - 1500) trail.shift(); const R = 62, dz = [DZ_MOVE[S.dzMove].v, S.sensMode === 'alc' ? S.alc.dz / 100 : DZ_LOOK[S.dzLook].v];
      [0, 1].forEach(j => { const cx = j ? w - R - 34 : R + 34, cy = 70, a = I.ax[j * 2], b = I.ax[j * 2 + 1]; x.strokeStyle = '#7c8086'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); x.fillStyle = 'rgba(243,239,232,.12)'; x.beginPath(); x.arc(cx, cy, R * dz[j], 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,106,92,.55)'; x.lineWidth = 2; x.beginPath(); trail.forEach((t, i) => (i ? x.lineTo : x.moveTo).call(x, cx + t[j * 2] * R, cy + t[j * 2 + 1] * R)); x.stroke(); x.fillStyle = Math.hypot(a, b) > dz[j] ? '#ff6a5c' : '#f3efe8'; x.beginPath(); x.arc(cx + a * R, cy + b * R, 6, 0, TAU); x.fill(); x.fillStyle = '#f3efe8'; x.font = '15px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText(`${a.toFixed(2)}  ${(-b).toFixed(2)}`, cx, H - 6); const v = I.b[6 + j], tx = j ? w - 15 : 3; x.fillStyle = '#3a3e44'; x.fillRect(tx, 8, 12, 124); x.fillStyle = v > TRIG[S.trig].v ? '#ff6a5c' : '#b4b0a8'; x.fillRect(tx, 132 - 124 * v, 12, 124 * v); x.fillStyle = '#f3efe8'; x.fillRect(tx - 3, 132 - 124 * TRIG[S.trig].v, 18, 1.5); });
      [...bt.children].forEach((n, i) => n.classList.toggle('dn', !!I.on[i])); if (I.pad && I.quiet > 1) { const [a, b] = I.drift, need = b > .15 ? 2 : b > .03 ? 1 : 0, now = S.sensMode === 'alc' ? 9 : S.dzLook; dr.textContent = $j([$t`松手时的偏移：左 ${(a * 100).toFixed(1)}%，右 ${(b * 100).toFixed(1)}%。`, now < need ? $t('右摇杆偏移超过了死角，镜头会自己动，建议把死角调大一档。') : $t('在死角以内，不会自己动。')]); } else if (!I.pad) dr.textContent = '';
    };
  },
  // ── 键鼠：改键 ──
  binds(main, side) {
    const S = App.S, rows = g => [el('h3', '', $t(KEYGROUPS[g])), el('div', 'rows', KEYS.filter(a => a.g === g).map(a => this.keyRow(a)))];
    // Mac 的“自然滚动”会把滚轮上下反过来。Chrome 和 Firefox 不告诉网页开没开，所以给一个开关，滚一下就能看出对不对
    const nat = MAC && !('webkitDirectionInvertedFromDevice' in WheelEvent.prototype) && UI.toggle($t('Mac 的自然滚动'), { k: 'wnat', ...bug(() => S, 'wheelNat'), d: $t('Mac 开着“自然滚动”时，滚轮上下是反的，这一项会把它换回来。往上滚一下试试：旁边显示“滚轮往下”的话，就点一下这一项。') }); if (nat) { const t = el('span', 'nt'); nat.querySelector('.tg').before(t); UI.bind(t, () => { const s = App.input.ws * (S.wheelNat ? -1 : 1); t.textContent = !s ? '' : s < 0 ? $t('滚轮往上') : $t('滚轮往下'); }); }
    main.append(el('div', 'pre', UI.btn($t('导入游戏里的键位'), () => this.importCfg(), 'sm', { k: 'impb' }), UI.btn($t('恢复默认按键'), () => { S.keys = stockKeys(); fixMb(S); App.changed(); UI.sync(); UI.toast($t('按键都换回默认了')); }, 'sm', { k: 'keys0' })), ...rows(0), ...rows(1),
      el('h3', '', $t('操作方式')), el('div', 'rows', UI.toggle($t('自动冲刺'), { k: 'ksprint', ...bug(() => S, 'kSprint'), d: $t('按着前进就冲刺，不用按冲刺键。') }), this.autoFire('afKb')), UI.fold('kb-keys', [...rows(2), el('div', 'rows', this.autoLoad(), nat, this.healRow())], () => KEYS.filter(a => a.g === 2 && String(a.k) !== String(S.keys[a.id])).length + ['autoReload', 'wheelNat', 'healChain'].filter(k => S[k] !== S_DEF[k]).length));
    // 旁边：哪些动作没有键、Ctrl 的提醒、和游戏的对应、TS 和鼠标手势
    const no = el('p', 'bad'), ctrl = el('p', 'bad'), k = id => App.input.keyName(id), ts = el('ol'), more = el('p', 'sm');
    UI.bind(no, () => { const L = KEYS.filter(a => a.k.length && !S.keys[a.id].length).map(a => $t(a.n)); no.hidden = !L.length; no.textContent = L.length ? $t`这些动作现在没有键：${L.join($t('、'))}` : ''; });
    UI.bind(ctrl, () => { ctrl.hidden = !App.input.ctrl; ctrl.textContent = $t('Ctrl 加 W 在浏览器里是关掉网页。用 Chrome 或 Edge 全屏玩就不会；不全屏时，浏览器会先问一句，选“取消”就好。'); });
    UI.bind(ts, () => { ts.replaceChildren(...[$t`按住 ${k('fwd')}，按 ${k('sprint')} 冲刺，跑起来以后按 ${k('crouch')} 滑铲。`, $t`松开 ${k('fwd')}，按住 ${k('right')}（往右转）或者 ${k('left')}（往左转）。`, $t`滑出大约四分之一秒后按 ${k('jump')}。跳早了，滑铲加的速度会被收回去。`, $t('一跳起来就往上滚滚轮，同时把视角往同一边转。前 0.2 秒转得最多，0.4 秒以后就没用了。')].map(t => el('li', '', t))); more.textContent = $t`滚的时候不能按着 ${k('fwd')}，不然没有反应。先按 ${k('stow')} 收起武器，会快 15%。转得够多，屏幕上方会显示转了多少度。手柄在游戏里做不了 TS，这里也一样。`; });
    side.append(no, ctrl, this.board(main), el('h3', '', $t('和游戏对一下')), el('p', 'sm', $t('名字和 Apex 的“按键绑定”一样，瞄准、下蹲也分“按住”和“切换”。点“导入游戏里的键位”，选 settings.cfg，你在游戏里绑的键就全搬过来了。')), el('p', 'sm', $t('Esc 总是暂停，不能改。F11、F12 和 Win 键浏览器和系统要用，也不能绑。')),
      el('details', '', el('summary', 'f', $t('TS（空中转弯）怎么做')), ts, el('p', 'sm', $t('滚轮要绑在“前进”上，默认就是。')), more), el('div', 'pre', UI.btn($t('按右键弹出别的窗口？'), () => Panels.gesture(), 'sm', { k: 'gest' })));
  },
  // 键盘和鼠标的图：哪些键用掉了、管什么。选中一行，它的键会亮起来；点图上用着的键，就跳到那一行
  board(main) {
    const S = App.S, say = el('p', 'ki'), of = c => KEYS.find(a => S.keys[a.id].includes(c)), D = c => 'Digit' + c, K = c => 'Key' + c, W = { Backspace: 2, Tab: 1.5, Backslash: 1.5, CapsLock: 1.75, Enter: 2.25, ShiftLeft: 2.25, ShiftRight: 2.75, ControlLeft: 1.5, ControlRight: 1.5, AltLeft: 1.25, AltRight: 1.25, Meta: 1.25, Space: 7 }, T = { Backspace: '⌫', CapsLock: 'Caps', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Meta: '', Space: '', Mouse0: '', Mouse1: '', Mouse2: '', Mouse3: '', Mouse4: '', WheelUp: '', WheelDown: '' };
    const cell = c => { const i = el('i', 'kk', T[c] ?? keyText(c)); i.dataset.c = c; i.style.flexGrow = W[c] || 1; return i; }, L = [['Backquote', ...[...'1234567890'].map(D), 'Minus', 'Equal', 'Backspace'], ['Tab', ...[...'QWERTYUIOP'].map(K), 'BracketLeft', 'BracketRight', 'Backslash'], ['CapsLock', ...[...'ASDFGHJKL'].map(K), 'Semicolon', 'Quote', 'Enter'], ['ShiftLeft', ...[...'ZXCVBNM'].map(K), 'Comma', 'Period', 'Slash', 'ShiftRight'], ['ControlLeft', 'Meta', 'AltLeft', 'Space', 'AltRight', 'Meta', 'ControlRight']];
    const n = el('div', 'kbd', el('div', 'kbs', L.map(r => el('div', '', r.map(cell)))), el('div', 'kbm', el('div', 'mo', ['Mouse0', 'WheelUp', 'Mouse1', 'WheelDown', 'Mouse2', 'Mouse4', 'Mouse3'].map(cell)), el('div', '', KEYGROUPS.map((g, i) => el('span', 'kl', el('i', 'kk g' + i), $t(g))), say))); n.setAttribute('aria-hidden', 'true'); const all = [...n.querySelectorAll('.kk[data-c]')];
    const light = id => { for (const k of all) k.classList.toggle('hi', !!id && S.keys[id].includes(k.dataset.c)); }, row = e => e.target.closest?.('.kr')?.dataset.k.slice(4), tell = c => { const a = c && c !== 'Meta' && of(c); say.textContent = !c || c === 'Meta' ? '' : $t`${keyText(c)}：${a ? $t(a.n) : $t('没用到')}`; };
    main.addEventListener('focusin', e => light(row(e))); main.addEventListener('pointerover', e => { const id = row(e); if (id) light(id); }); n.addEventListener('pointerover', e => tell(e.target.dataset?.c)); n.addEventListener('pointerleave', () => tell()); n.addEventListener('click', e => { const a = e.target.dataset?.c && of(e.target.dataset.c); if (a) UI.focus(main.querySelector(`[data-k="key:${a.id}"]`)); });
    return UI.bind(n, () => { for (const k of all) { const a = of(k.dataset.c); k.className = 'kk' + (a ? ' g' + a.g : '') + (k.classList.contains('hi') ? ' hi' : ''); } });
  },
  // 一个动作一行，后面是它的键帽。左右键挑一个键帽，确定键换掉它；最后的加号是再加一个键
  keyRow(a) {
    const S = App.S, I = App.input, n = UI.row($t(a.n), { k: 'key:' + a.id, cls: 'kr', d: a.id === 'boost' ? $t('单独给 MB 用的键。设了它，就不再用跳跃键触发。') : null }, 'group'), box = el('span', 'kcs'), L = () => S.keys[a.id], cells = () => Math.min(KEYMAX, L().length + 1); let at = 0; n.append(box);
    const draw = () => { at = clamp(at, 0, cells() - 1); const mb = a.id === 'boost' && S.mb !== 'key', K = L().map((c, i) => { const b = el('button', 'kc' + (i === at ? ' at' : ''), keyText(c)); b.type = 'button'; b.tabIndex = -1; b.onclick = () => { at = i; UI.focus(n); Pages.bindKey(a, i); }; return b; }); if (K.length < KEYMAX) { const b = el('button', 'kc add' + (K.length === at ? ' at' : '') + (K.length || mb || !a.k.length ? '' : ' no'), K.length ? '+' : mb ? $t`用${I.mbName}` : a.k.length ? $t('没设置') : '+'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', $t('再加一个键')); b.onclick = () => { at = L().length; UI.focus(n); Pages.bindKey(a, at); }; K.push(b); } box.replaceChildren(...K); n.setAttribute('aria-label', $t(a.n) + ' ' + (L().map(keyText).join(' ') || $t('没设置'))); };
    n._adj = s => { const j = clamp(at + s, 0, cells() - 1); if (j === at) return false; at = j; draw(); return true; }; n._act = () => Pages.bindKey(a, at); return UI.bind(n, draw);
  },
  // 等玩家按一个新的键。已经被别的动作用着的，两边对换
  bindKey(a, i) {
    const S = App.S, I = App.input, old = S.keys[a.id][i], zone = el('div', 'kz', el('b', '', $t('按一下新的键')), el('span', '', $t('键盘、鼠标键、滚轮都行。要绑鼠标键，就在这个框里点。')), old && el('span', '', $t('现在的键'), ' ', el('kbd', '', keyText(old)))); zone.tabIndex = -1;
    const shut = () => { App.grabKey = null; D.shut(); App.changed(); UI.sync(); }, clear = () => { S.keys[a.id].splice(i, 1); fixMb(S); shut(); }, take = c => {
      if (!OKKEY.test(c)) return UI.toast($t('这个键浏览器或系统要用，换一个')); const r = putKey(S, a.id, i, c); App.sfx.fx('ok'); shut(); if (!r) return; const [q, k] = r; UI.toast(k ? $t`“${$t(q.n)}”换到了 ${keyText(k)}` : S.keys[q.id].length || !q.k.length ? $t`${keyText(c)} 从“${$t(q.n)}”换过来了` : $t`“${$t(q.n)}”现在没有键了`, 3500);
    };
    const D = UI.dialog($t`改键：${$t(a.n)}`, zone, [old && { n: $t('去掉这个键'), keep: true, f: clear }, { n: $t('取消'), keep: true, f: shut }].filter(Boolean), { stay: true }); D.dlg._back = shut; App.grabKey = take; zone.focus({ preventScroll: true });
    // 双击键帽时的第二下、打开前就在滚的触控板惯性，都不算
    const t0 = performance.now(); let tw = t0; zone.addEventListener('mousedown', e => { e.preventDefault(); if (e.button > 2) I.side++; if (e.timeStamp - t0 > 300) take('Mouse' + e.button); }); D.dlg.addEventListener('mousedown', e => { if (e.button > 2 && !zone.contains(e.target)) { e.preventDefault(); I.side++; take('Mouse' + e.button); } }); D.dlg.addEventListener('contextmenu', e => e.preventDefault()); D.dlg.addEventListener('wheel', e => { e.preventDefault(); const n = I.wheel(e), t = e.timeStamp, on = t - tw > 200; tw = t; if (on && n && App.grabKey) take(n < 0 ? 'WheelUp' : 'WheelDown'); }, { passive: false });
  },
  capture(a) {
    const S = App.S, D = UI.dialog($t`绑定：${$t(a.n)}`, el('p', '', $t('按下你想用的键。菜单键留给暂停，不能绑定。')), [{ n: $t('取消') }], { stay: true }); App.input.was.fill(1); App.grab = i => { if (i === 9 || i === 16) return UI.toast($t('菜单键不能绑定')); const old = S.binds[a.id] ?? a.b, other = ACTS.find(q => q.id !== a.id && !(a.vs && q.tool) && !(a.tool && q.vs) && (S.binds[q.id] ?? q.b) === i); if (other) { S.binds[other.id] = old; UI.toast($t`${$t(other.n)} 换到了 ${App.input.glyph(old)}`); } S.binds[a.id] = i; App.changed(); App.grab = null; D.shut(); UI.sync(); }; D.dlg._back = () => { App.grab = null; D.shut(); }; D.box.querySelector('.acts button').addEventListener('click', () => { App.grab = null; }, true);
  },
  calibrate() {
    const c = new Calib(App.input), id = App.input.pad.id, t = el('p', 'big'), n = el('p', 'sm'); const show = () => { t.textContent = c.step ? $t(c.step[0]) : ''; n.textContent = $t`第 ${Math.min(c.i + 1, CAL.length)} 步，共 ${CAL.length} 步。按住大约半秒。`; }; const end = ok => { App.cal = null; D.shut(); if (ok) { App.S.cal[id] = c.map; App.changed(); UI.toast($t('校准完成')); } App.render(true); };
    const D = UI.dialog($t('校准手柄'), el('div', '', t, n), [{ n: $t('没有这个键，跳过'), keep: true, f: () => { if (c.skip()) end(true); else show(); } }, { n: $t('取消'), keep: true, f: () => end(false) }], { stay: true }); show(); App.cal = () => { const i = c.i; if (c.tick()) end(true); else if (c.i !== i) { App.sfx.fx('ok'); show(); } };
  },

  // ── 画质：左边选哪一类，中间调，右边空着，后面的场景就是现在的效果 ──
  pix(p) {
    const S = App.S, list = el('div', 'list'), opts = el('div', 'opts'), pc = v => v + '%'; p.className = 'page train heir'; App.showGun(false);
    const P = App.pace, say = el('p', 'say rate'), ua = navigator.userAgent, safari = /Safari\//.test(ua) && !/Chrome|Chromium|Android/.test(ua), low = () => (S.free ? $j([App.ran ? $t`上一局平均每秒 ${Math.round(App.ran.sum / App.ran.n)} 帧。` : $t('打一局，这里会显示每秒跑到多少帧。'), $t('菜单里还是跟着屏幕走，省点电。')]) : safari ? $t('Safari 默认最多 60 帧，用 Chrome 或 Edge 打开才能更高。') : $t('帧率最高等于显示器的刷新率。先看看系统的显示设置里，刷新率有没有调到最高；还想更高，就打开“解放帧率”。')), rate = () => {
      const h = P.hz, f = P.fps, t = [!h ? $t('正在测量显示器的刷新率…') : f ? $t`显示器 ${h} 赫兹，现在每秒 ${f} 帧。` : $t`显示器 ${h} 赫兹。`]; if (h && (h < 100 || S.free)) t.push(low()); if (P.lv) t.push($t`为了保住帧率，清晰度自动降到了 ${Math.round(P.q * 100)}%。`);
      // 先按最长的写法留好高度，留过的不收回去：数字变长变短、量出高刷新率以后少一句，下面的东西都不会挪动，手指不会点空
      const w = say.clientWidth, k = [w, !h || h < 100, P.lv, S.free].join(); if (w && k !== say.kept) { const hold = say.wide === w ? say.offsetHeight : 0; say.kept = k; say.wide = w; say.style.minHeight = ''; say.textContent = $j([$t`显示器 ${240} 赫兹，现在每秒 ${240} 帧。`, ...(h ? t.slice(1) : [low()])]); say.style.minHeight = Math.max(hold, say.offsetHeight) + 'px'; } say.textContent = $j(t);
    }; App.onPace = () => { if (!UI.held) UI.sync(); }; UI.bind(say, rate);
    const show = el('aside', 'show', el('div', 'wpn hk', say)); p.append(list, opts, show);
    const note = f => { const n = el('p', 'in'); return UI.bind(n, () => { n.textContent = f(); }); }, L = [
      { id: 'q', n: $t('画质'), d: $t('越往上越清楚，也越吃显卡。选了马上就能看到。'), f: () => [el('div', 'pre skins', ['auto', 0, 1, 2, 3].map(v => { const b = UI.btn('', () => { S.gfx = v; if (v === 'auto') S.auto0 = -1; P.reset(); App.changed(); App.dress(); UI.sync(); }, 'sm', { k: 'gfx:' + v }); return UI.bind(b, () => { b.textContent = v === 'auto' ? $t`自动（${$t(GFX[App.autoQ].n)}）` : $t(GFX[v].n); b.classList.toggle('on', S.gfx === v); b.setAttribute('aria-pressed', S.gfx === v); }); })), note(() => (S.gfx === 'auto' ? $j([$t('先看显卡猜一档，打起来帧率不够就自动换低一档。'), $t(GFX[App.autoQ].d)]) : $t(GFX[S.gfx].d))), UI.fold('pix-q', el('div', 'rows', UI.range($t('渲染清晰度'), { min: 40, max: 100, step: 5, get: () => S.scale, set: v => { S.scale = v; P.reset(); App.changed(); App.resize(); }, fmt: pc, d: $t('帧率低就往下调，准星和文字不受影响。') }), UI.toggle($t('粒子效果'), bug(() => S, 'particles')), UI.pick($t('枪口闪光'), { opts: [{ v: 0, n: $t('关') }, { v: .5, n: $t('弱') }, { v: 1, n: $t('正常') }], ...bug(() => S, 'flash') })), ['scale', 'particles', 'flash'])] },
      { id: 'scene', n: $t('场景'), d: $t('只换样子，靶子和场地大小都一样，成绩照样放在一起比。'), f: () => [el('div', 'pre skins', SCENES.map(x => { const b = UI.btn($t(x.n), () => { S.scene = x.id; App.changed(); App.dress(); UI.sync(); }, 'sm', { k: 'scene:' + x.id }); return UI.bind(b, () => { b.classList.toggle('on', S.scene === x.id); b.setAttribute('aria-pressed', S.scene === x.id); }); })), note(() => $t(SCENES.find(x => x.id === S.scene).d))] },
      { id: 'view', n: $t('视野和比例'), d: $t('在这一页里，后面的画面会按你选的视野显示。'), f: () => { const [fov, asp, bars] = Pages.view(); return [el('div', 'rows', fov, asp), UI.fold('pix-view', [el('div', 'rows', bars), Pages.angles()], ['bars'], [$t('每种比例实际看到多少度')])]; } },
      { id: 'fps', n: $t('全屏和帧率'), d: '', f: () => [el('div', 'rows', UI.toggle($t('全屏'), { k: 'fs', get: () => App.full, set: () => App.toggleFull(), d: $t`键盘按 ${FS_KEY.join('+')}、手柄按视图键也能切换。打开以后，下次开始训练会自动全屏。` }), UI.toggle($t('解放帧率'), { k: 'free', get: () => S.free, set: v => { S.free = v; P.reset(); App.ran = null; App.changed(); App.recanvas(); App.render(true); }, d: CHROME && /Windows/.test(ua) ? $t('不等屏幕刷新，画完一帧马上画下一帧，和游戏里关掉垂直同步一样。屏幕每秒显示几张不会变，但是显示的总是刚画好的那一张，操作更跟手。更耗电、更热，转得快的时候画面可能横着错开一条。') : $t('不等屏幕刷新，画完一帧马上画下一帧，摇杆、鼠标和开枪算得更细。这个浏览器还是要等屏幕刷新才换画面，用 Windows 上的 Chrome 或 Edge 打开，画面也会更跟手。更耗电、更热。') }), UI.toggle($t('显示帧率'), bug(() => S, 'showFps'))), UI.fold('pix-fps', el('div', 'rows', S.free ? UI.pick($t('最高多少帧'), { k: 'cap', opts: CAPS.map(v => ({ v, n: v ? String(v) : $t('不限') })), get: () => S.cap, set: v => { S.cap = v; App.due = 0; App.changed(); }, d: $t('风扇太响、电脑太热就选低一点。要比显示器的刷新率高才有用。') }) : UI.pick($t('帧率'), { k: 'fps', opts: () => [1, 2, 3, 4].filter(n => n === 1 || (P.hz || 60) / n >= 30).map(n => ({ v: n, n: P.hz ? $t`${Math.round(P.hz / n)} 帧` : [$t('最高'), $t('一半')][n - 1] || $t('更低') })), get: () => App.div, set: v => { S.div = v; P.reset(); App.changed(); App.resize(); }, d: $t('最高的一档和显示器的刷新率一样。电脑发热、风扇响的时候可以选低一点。') }), UI.toggle($t('帧率不够时自动降清晰度'), { get: () => S.autoRes, set: v => { S.autoRes = v; P.reset(); App.changed(); App.resize(); }, d: $t('对局中帧率连续一秒多上不去时，自动把画面调糊一点来保住帧率。准星和文字不受影响。') })), () => +(S.free ? S.cap !== S_DEF.cap : S.div !== S_DEF.div) + +(S.autoRes !== S_DEF.autoRes))] },
      { id: 'perf', n: $t('性能检测'), d: $t('游戏自己用了多少 CPU、显卡和内存。网页看不到整台电脑的占用，只能量自己的。'), f: () => this.perf() },
    ];
    const fill = () => { const c = L.find(x => x.id === App.cat.pix) || L[0]; opts.replaceChildren(el('div', 'hd', el('h2', '', c.n), c.d && el('p', '', c.d)), el('div', 'fillh', c.f())); opts.scrollTop = 0; UI.sync(); };
    const say2 = { q: () => (S.gfx === 'auto' ? $t`自动（${$t(GFX[App.autoQ].n)}）` : $t(GFX[S.gfx].n)), scene: () => $t(SCENES.find(x => x.id === S.scene).n), view: () => $t`视野 ${S.fov}` + (S.asp === 'win' ? '' : ' · ' + S.asp), fps: () => (S.free ? (S.cap ? $t`最高 ${S.cap} 帧` : $t('不限')) : P.hz ? $t`${Math.round(P.hz / App.div)} 帧` : ''), perf: () => App.probe.line() };
    for (const c of L) { const on = App.cat.pix === c.id, t = el('small'), b = el('button', 'f it' + (on ? ' on' : ''), el('b', '', c.n), t); b.type = 'button'; b.dataset.k = 'cat:' + c.id; if (on) b.dataset.first = ''; UI.bind(b, () => { t.textContent = say2[c.id](); }); b.addEventListener('focus', () => { if (b.classList.contains('on')) return; for (const x of list.querySelectorAll('.on')) { x.classList.remove('on'); delete x.dataset.first; } b.classList.add('on'); b.dataset.first = ''; App.cat.pix = c.id; fill(); }); list.append(b); }
    fill();
  },
  // ── 性能检测：现在用了多少，和测一测这台设备 ──
  perf() {
    const S = App.S, B = App.probe; B.watch(); const ms = v => (v == null ? '—' : v.toFixed(v < 10 ? 1 : 0)), row = (n, k) => { const t = el('b'), i = el('i'), d = el('small'); return { n, t, i, d, k, e: el('div', 'pf', el('span', '', n), t, el('div', 'ptrk', i), d) }; };
    const R = { fps: row($t('帧率')), cpu: row('CPU'), gpu: row($t('显卡')), mem: row($t('内存')), sys: row($t('整台电脑')) }, set = (r, t, w, d = '') => { r.t.textContent = t; r.i.style.width = Math.round(clamp(w || 0, 0, 1) * 100) + '%'; r.i.className = w > .9 ? 'hi' : w > .7 ? 'mid' : ''; r.d.textContent = d; }, box = el('div', 'pfs', Object.values(R).map(r => r.e));
    const fill = () => {
      const v = B.v, hz = App.pace.hz || 60, h = mb(v.heap), g = mb(App.R.vram?.()); set(R.fps, $t`${App.pace.fps || Math.round(v.avg || 0)} 帧`, (App.pace.fps || 0) / hz, v.low ? $t`最慢的 1% 有 ${Math.round(v.low)} 帧` : ''); set(R.cpu, v.cpu == null ? '—' : Math.round(v.cpu * 100) + '%', v.cpu, v.cms == null ? '' : $t`每帧 ${ms(v.cms)} 毫秒，按占满一个核心算`);
      set(R.gpu, v.gpu == null ? '—' : Math.round(v.gpu * 100) + '%', v.gpu, v.gms == null ? (B.ext ? $t('正在量…') : $t('这个浏览器不让量，用 Chrome 或 Edge 打开就有')) : $t`每帧 ${ms(v.gms)} 毫秒`); set(R.mem, `${(h || 0) + (g || 0)} MB`, ((h || 0) + (g || 0)) / 2048, h == null ? $t`显卡里约 ${g} MB，程序用的这个浏览器不说` : $t`程序 ${h} MB，显卡里约 ${g} MB`); set(R.sys, v.press == null ? '—' : $t(PRESS_N[v.press]), v.press == null ? 0 : [.2, .5, .8, 1][v.press], v.press == null ? $t('这个浏览器不说整台电脑忙不忙') : $t('整台电脑的 CPU，浏览器只肯说大概'));
    }; App.onProbe = () => { if (!UI.held) fill(); }; fill(); const o = disk.get('b'), last = o?.rows?.length && el('div', '', el('h3', '', $t('上次测的结果')), el('div', 'pre', UI.btn($t('再看一次'), () => Panels.tested(), 'sm', { k: 'pagain' })));
    return [box, el('p', 'in', [B.name, navigator.hardwareConcurrency && $t`${navigator.hardwareConcurrency} 个线程`, App.pace.hz && $t`显示器 ${App.pace.hz} 赫兹`].filter(Boolean).join(' · ')), el('h3', '', $t('性能测试')), el('p', 'say', $t('放一段固定的画面，四档画质各跑三四秒，看这台设备每一档能跑多少帧，再推荐几套设置，点一下就换上。测的时候别动别的程序。')), el('div', 'pre', UI.btn($t('开始测试'), () => App.testPerf(), 'pri', { k: 'bench', off: !!App.room })), el('div', 'rows', UI.pick($t('对局里显示'), { k: 'perf', opts: [{ v: 0, n: $t('不显示'), d: $t('现在量的是菜单后面的画面。想看对局里用了多少，就选后面两个。') }, { v: 1, n: $t('一行字'), d: $t('右上角帧率旁边加上 CPU 和显卡的百分比。') }, { v: 2, n: $t('详细'), d: $t('右上角多一块：每帧几毫秒、最慢的 1%、内存，还有一条最近两秒的曲线。') }], ...bug(() => S, 'perf') })), last];
  },
  // ── 设置 ──
  set(p) {
    const S = App.S, col = (...k) => el('div', 'main', k), sw = (n, c) => ({ v: c, n, c }); p.className = 'page even';
    const pc = v => v + '%', vol = (n, k) => UI.range(n, { min: 0, max: 100, step: 5, get: () => S[k], set: v => { S[k] = v; App.changed(); App.sfx.mix(); }, done: () => k === 'volShot' ? App.sfx.shot(WBYID[App.T.weapon]) : k === 'volHit' ? App.sfx.fx('head', 'hit') : k === 'volVoice' ? Pages.hear() : 0, fmt: pc });
    p.append(col(el('div', 'rows', UI.pick($t('语言 / Language'), { k: 'lang', opts: LANGS, get: () => LANGS[COL].v, set: v => { setTimeout(() => App.setLang(v)); } })), Pages.share(),
      Pages.easy(), el('h3', '', $t('准星与反馈')), el('div', 'rows', Pages.hitFx(), UI.pick($t('靶子颜色'), { opts: [sw($t('红'), '#ff4a36'), sw($t('黄'), '#ffd23a'), sw($t('青'), '#25d3e6'), sw($t('紫'), '#d05bff'), sw($t('绿'), '#5fe04a')], ...bug(() => S, 'tint') })), el('div', 'pre', UI.btn($t('调准星'), () => App.tab('xhair'), 'sm', { k: 'toxhair' })), UI.fold('set-fx', el('div', 'rows', UI.pick($t('伤害数字'), { opts: [$t('叠加'), $t('浮动'), $t('两者'), $t('关闭')].map((n, v) => ({ v, n })), ...bug(() => S, 'dmgNum') }), Pages.cue(), UI.toggle($t('显示摇杆'), { ...bug(() => S, 'showStick'), d: $t('对局里在左下角显示两个摇杆的位置和当前转速。') }), UI.pick($t('屏幕边缘效果'), { k: 'hurtfx', opts: [$t('关'), $t('弱'), $t('正常')].map((n, v) => ({ v, n })), ...bug(() => S, 'hurtFx'), d: $t('打在护甲上，边缘亮护甲的颜色；打在身上，边缘变红；护甲碎了会有碎片。从哪边打来，哪边更亮。') }), UI.pick($t('画面晃动'), { k: 'hurtmv', opts: [$t('关'), $t('轻'), $t('重')].map((n, v) => ({ v, n })), ...bug(() => S, 'hurtMove'), d: $t('只是画面往旁边歪一下，准星不会动。现在的 Apex 里，被枪打中准星也不抖。') })), ['dmgNum', 'showStick', 'hurtFx', 'hurtMove'])),
    el('div', 'main dock', el('h3', '', $t('声音')), el('div', 'rows', vol($t('总音量'), 'vol')), UI.fold('set-snd', [el('div', 'rows', vol($t('枪声'), 'volShot'), vol($t('命中提示'), 'volHit'), vol($t('界面'), 'volUi')), el('h3', '', $t('天榜猎杀的对话')), el('div', 'rows', Pages.voice(), Pages.myVoice(), Pages.tongue(), vol($t('说话的音量'), 'volVoice'), Pages.finish()), el('h3', '', $t('攀爬加速（MB）和蹬墙跳')), el('div', 'rows', Pages.boost()), el('div', 'info', el('details', '', el('summary', 'f', $t('MB 怎么做')), el('ol', '', [$t('按住前冲向箱子或矮墙，跳起来，会自己翻上去。'), $t('看屏幕正中的圆圈。两边的括号碰到圆圈时，再按一次跳跃键。'), $t('翻完的那一刻会弹出去。摇杆往哪边推，就往哪边飞。'), $t('落地会自动滑一小段，这时接着跳，可以翻下一个箱子。')].map(t => el('li', '', t))), el('p', 'sm', $t('按早了只会普通地跳一下。先玩“MB 身法”这个训练，熟了再把提示关掉。'))), Pages.howWall())], ['volShot', 'volHit', 'volUi', 'mb', 'mbUi']),
      el('h3', '', $t('其他')), el('div', 'pre', UI.btn($t('恢复默认设置'), () => UI.dialog($t('恢复默认设置？'), el('p', '', $t('灵敏度、手柄、键鼠、画面、声音都会回到初始值。成绩和项目不受影响。')), [{ n: $t('取消'), first: true }, { n: $t('恢复默认'), k: 'pri', f: () => { const { nick, last, lang } = S; Object.assign(S, cleanS(null), { nick, last, lang, full: App.full, welcomed: true }); App.changed(); App.renew(); } }]), 'sm'), UI.btn($t('性能检测'), () => { App.cat.pix = 'perf'; App.tab('pix'); }, 'sm', { k: 'toperf' }), UI.btn($t('更新日志'), () => Panels.news(), 'sm', { k: 'news' }), UI.btn($t('制作者名单'), () => Panels.credits(), 'sm', { k: 'credits' })), Pages.about()));
    App.showGun(false);
  },
  // 设置分享码：一直是现在这套设置的，改了就跟着变
  share() {
    const S = App.S, T = App.T, box = el('input', 'f'); box.id = 'set-code'; box.readOnly = true; box.spellcheck = false; box.setAttribute('aria-label', $t('设置分享码')); box.onclick = () => box.select(); let was = '', ready = null;
    UI.bind(box, () => { const t = setText(S, T); if (t === was) return; was = t; ready = packSet(S, T).then(c => { if (t === was) box.value = c; return c; }); });
    return [el('h3', '', $t('设置分享码')), el('p', 'say', $t('你调好的灵敏度、键位、辅助瞄准、颜色和声音都在这串码里，改了设置它会跟着变。换了设备，把它粘贴进来就和现在一样。')), el('div', 'pre setcode', box, UI.btn($t('复制分享码'), async () => UI.copy(await ready, box, $t('已复制。换了设备，打开“设置”粘贴进去就行。'), 4000), 'sm pri', { k: 'code:copy' }), UI.btn($t('粘贴分享码#设置'), () => Panels.paste(), 'sm', { k: 'code:paste' }), App.old && UI.btn($t('换回原来的设置'), () => { App.wear(App.old, true); UI.toast($t('已经换回原来的设置')); }, 'sm', { k: 'code:undo' }))];
  },
  // 防晕 3D：平时只有一个总开关，细项收起来。暂停的时候也有这个开关
  easyOn() { const S = App.S; return UI.toggle($t('防晕 3D'), { k: 'easy', ...bug(() => S, 'easy'), done: () => { if (S.easy) UI.toast($t('打开了：镜头和枪不再晃，转得快时四周会压暗，正中一直有个点。'), 4000); }, d: $t('玩 3D 游戏会头晕、恶心就打开。镜头和枪不再晃，转得快时四周压暗，正中一直有个不动的点。只改看到的画面，移动、弹道和灵敏度都不变。') }); },
  easy() {
    const S = App.S, on = (k, n, d) => UI.toggle(n, { k, ...bug(() => S, k), d }), tip = el('li'), tips = el('details', 'about', el('summary', 'f', $t('还是晕怎么办')), el('ul', '', tip, el('li', '', $t('离屏幕远一点，房间里开着灯。')), el('li', '', $t('帧率忽高忽低也会晕。到“性能检测”里测一测，换上“帧率最高”那一套。')), el('li', '', $t('先练站着不动的项目，一次十分钟，习惯了再加。')), el('li', '', $t('一觉得不舒服就停下来，别硬撑。'))));
    UI.bind(tip, () => { tip.textContent = S.fov < 90 ? $t`视野太窄容易晕。现在是 ${S.fov}，可以调到 100 左右。` : $t`视野太窄容易晕。现在是 ${S.fov}，够宽了，不用动。`; });
    return [el('h3', '', $t('容易晕 3D？')), el('div', 'rows', Pages.easyOn()), UI.fold('set-easy', [el('div', 'rows', on('easyCam', $t('镜头不晃'), $t('落地、滑铲、翻墙、挨打的时候，镜头不往下沉，也不歪向一边。被打倒以后镜头不倒、不飞，要看对手就直接切过去。')), on('easyGun', $t('枪不晃'), $t('走路、转头、落地的时候，手里的枪停在原处。开枪的后坐力照旧。')), on('easyFov', $t('画面不拉伸'), $t('滑铲和 MB 起飞的时候，画面不再一下子变宽。开镜放大照旧。')),
      UI.pick($t('转得快时四周压暗'), { k: 'easyDark', opts: [$t('关'), $t('弱'), $t('中'), $t('强')].map((n, v) => ({ v, n })), ...bug(() => S, 'easyDark'), d: $t('转头的时候，画面四周动得最厉害，也最容易晕。转得越快遮得越多，停下来就亮回来。觉得挡视线就调弱一点。') }), on('easyDot', $t('正中固定的点'), $t('跑动、换弹的时候准星会变淡，这个点一直在，眼睛可以盯着它。')), on('easyBox', $t('固定的边框'), $t('四个角和左右两边几条不动的线，像坐在车里看着窗框。')),
      UI.pick($t('提醒休息'), { k: 'easyRest', opts: [{ v: 0, n: $t('不提醒') }, ...[15, 30, 45, 60].map(v => ({ v, n: $t`${v} 分钟` }))], ...bug(() => S, 'easyRest'), d: $t('连着练满这么久，等你打完或者暂停的时候提醒一声。中间歇过三分钟就重新算。') })), tips], EASY)];
  },
  // 命中反馈：几档强弱，下面一条把打中、爆头、碎甲、击倒的样子都画出来，换一档就响一声
  // 天榜猎杀的声音：选了就先说一句给你听
  hear() { const V = App.voice, S = App.S; V.load(S, () => V.say(S, fresh3(['g1', 'g2', 'g5', 'g6', 'n1', 'r1'], this.heard ||= [], 4, Math.random))); },
  voice() { const S = App.S; return UI.pick($t('他的声音'), { k: 'voice', opts: VOICES.map(v => ({ v: v.id, n: $t(v.n), d: $t(v.d) })), ...bug(() => S, 'voice'), done: () => (S.voice === 'off' ? App.voice.hush() : this.hear()) }); },
  // 你自己的声音：选了也先说一句
  myVoice() { const S = App.S, V = App.voice, hear = () => V.load(S, () => V.say(S, fresh3(['p1', 'p4', 'p7', 'p9', 'a1', 'b2'], this.heardMe ||= [], 4, Math.random), 0, 'me'), 'me'); return UI.pick($t('你的声音'), { k: 'voiceme', opts: MYVOICES.map(v => ({ v: v.id, n: $t(v.n), d: $t(v.d) })), ...bug(() => S, 'voiceMe'), done: () => (S.voiceMe === 'off' ? V.hush('me') : hear()) }); },
  finish() { return UI.toggle($t('反杀处决动画'), { k: 'finish', ...bug(() => App.S, 'finish'), d: $t('打倒天榜猎杀以后放一段三秒多的处决短片，一共三种，轮着来。按跳跃键可以跳过。') }); },
  // 配音说哪种话，和界面的语言分开选，字幕一直跟着界面
  tongue() { const S = App.S; return UI.pick($t('说哪种话'), { k: 'volang', opts: VLANGS.map(v => ({ v: v.v, n: v.v === 'auto' ? $t(v.n) : v.n, tag: v.tag })), ...bug(() => S, 'voLang'), done: () => this.hear(), d: $t('只换配音，字幕还是跟着界面的语言。') }); },
  hitFx(few) {
    const S = App.S, n = UI.pick($t('命中反馈'), { k: 'hitfx', opts: HITFX.map((q, v) => ({ v, n: $t(q.n) })), ...bug(() => S, 'hitFx'), done: () => { App.sfx.fx('head', 'hit', .8 * HITFX[S.hitFx].vol); }, d: $t('打中别人时有多明显：准星周围的标记、靶子闪光、声音、伤害数字和手柄震动一起变。爆头是金色带小尖，碎甲外面有一圈裂开的护甲，击倒是红的。') }); if (few) return n;
    const cv = el('canvas', 'hitp'), T = [[$t('打中'), {}], [$t('爆头'), { head: true }], [$t('碎甲'), { broke: true }], [$t('击倒'), { kill: true }]]; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', $t('命中反馈的样子')); let was = '';
    const draw = () => { const d = devicePixelRatio || 1, r = cv.getBoundingClientRect(), W = Math.round(r.width * d), H = Math.round(r.height * d); if (!W) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const Q = HITFX[S.hitFx], x = cv.getContext('2d'), P = new Pen(x), t = calm.matches ? .06 : performance.now() / 1000 % 1.1, sig = [W, S.hitFx, S.tint, calm.matches && 1, Math.round(t * 60)].join(); if (sig === was) return; was = sig; x.clearRect(0, 0, W, H); T.forEach(([n, h], i) => { const X = (i + .5) * W / 4, c = h.kill ? '#ff4b3a' : h.head ? HEAD : tierHex(h.broke ? 3 : 2); x.fillStyle = '#f3efe8'; P.disc(X, H * .43, 1.6 * d, WHITE3, .9); drawHit(P, X, H * .43, { ...h, c: rgb(c), t }, Q, d * .62); x.fillStyle = 'rgba(243,239,232,.72)'; x.font = `500 ${13 * d}px "Barlow Condensed",sans-serif`; x.textAlign = 'center'; x.fillText(n, X, H - 7 * d); }); };
    App.live = draw; return [n, UI.bind(cv, draw)];
  },
  // 画质和场景：换了马上就变，菜单后面就能看到
  gfx() {
    const S = App.S, P = App.pace, now = () => $t(GFX[App.autoQ].n); return UI.pick($t('画质'), { k: 'gfx', opts: () => [{ v: 'auto', n: $t`自动（${now()}）`, d: $j([$t('先看显卡猜一档，打起来帧率不够就自动换低一档。'), $t(GFX[App.autoQ].d)]) }, ...GFX.map((g, v) => ({ v, n: $t(g.n), d: $t(g.d) }))], get: () => S.gfx, set: v => { S.gfx = v; if (v === 'auto') S.auto0 = -1; P.reset(); App.changed(); App.dress(); } });
  },
  scene() { const S = App.S; return UI.pick($t('场景'), { k: 'scene', cycle: true, opts: SCENES.map(x => ({ v: x.id, n: $t(x.n), d: $j([$t(x.d), $t('只换样子，靶子和场地大小都一样，成绩照样放在一起比。')]) })), get: () => S.scene, set: v => { S.scene = v; App.changed(); App.dress(); } }); },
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
    return el('details', 'about', el('summary', 'f', $t('哪些和游戏一致，哪些是近似')), el('h4', '', $t('按公开的游戏数据做的')), li([$t('1–8 档的转速、额外转速、启动时间和延迟；传统、稳定、线性曲线；小死角 15%；外圈 2%。'), $t('目标补偿的跟随强度：PC 0.3，主机 0.6，主机进 PC 房 0.49，主机 120 帧进 PC 房 0.47。开镜不会把准星拉过去，这也是游戏文件里写的。'), $t('武器的伤害、射速、弹匣、弹速，换弹、开镜和切枪的时间，来自 B 站 UP 主“老葛你又在打电动”的 31 赛季数据表。'), $t('12 把枪往左还是往右偏、什么时候换边，按 apexrecoilstrafing.com 的 31 赛季数据核对过。'), $t('走、跑、蹲、跳、急停、滑铲和滑铲跳的速度，键盘的空中转弯（TS），来自玩家整理的游戏参数。'), $t('视野数值换算成实际视角的公式，以及 4:3、16:10、16:9 能看到的范围。'), $t('鼠标每个计数转 0.022° × 灵敏度，开镜按视野折算。'), $t('瓦尔基里大招升到 150 米的时间，喷气背包和跳伞塔绳子的速度，来自玩家整理的资料。'), $t('近战每下 30 点伤害。够得着多远、扑过去的距离和时间、把人推开的速度，用的是早期版本游戏脚本里的数值。'), $t('爬墙、翻越、MB 和蹬墙跳的时机、速度、轨迹，照带坐标读数的 120 帧游戏录像一帧一帧量的。'), $t('被枪打中时准星不会抖，这是第 22 赛季以后的规则。')]), el('h4', '', $t('近似或推测的')), li([$t('精细、高速两条曲线，大死角，以及扳机死区的中等到最高三档。'), $t('目标补偿的作用范围和边缘衰减，游戏没有公开。'), $t('目标补偿的减速 35%，还有压在人身上时额外转速会停，来自同一个引擎的 Titanfall 2。'), $t('摇杆推过 10% 才触发目标补偿。今年 7 月以后有这条规则，具体数字没有公开。'), $t('2 倍以上瞄具的转速缩放。'), $t('111 到 120 的视野。游戏的滑块没有这一段，按启动项 1.7 等于 120 平均分。'), $t('后坐力的力度来自较早赛季的公开脚本。复仇女神和 RE-45 没有公开的数据，力度是估计的。'), $t('C.A.R. 的腰射扩散。2026 年 12 月 9 日的更新调弱了，官方没给数值，这里还是更新前的。'), $t('空中转弯的力度和时间，不同资料差一点，这里用玩家测得最细的那份。'), $t('拿着枪做 MB 的速度。录像里手上拿的是传家宝，拿枪的按冲刺速度加 150 推算。'), $t('场地四周的岩壁不能爬，也不能蹬。'), $t('被打中时屏幕边缘的光、碎片和声音是自己做的，和游戏里的不一样。'), $t('平滑后坐力的强度，按社区实测的大约三分之一。游戏内部怎么算没有公开。'), $t('bug 灵敏度里，额外转速是否也乘倍率，没有公开说明，所以做成了开关。'), $t('42bug 的 1.8 和 43bug 的 1.0 是按转速折算的起点。'), $t('鼠标开镜时，游戏会先把视野取整再折算，和这里相差不到 1%。'), $t('键鼠的辅助瞄准。游戏里没有，这里照搬手柄的算法。'), $t('大招起飞中间怎么加速，坐跳伞塔时跳下来再挂上的时间。'), $t('近战出手的快慢。枪和传家宝都是自己做的模型，和游戏里的不完全一样。')]), el('p', 'sm', $t('非官方练习工具，与 EA、Respawn 无关。枪械模型、场景和声音都是自己做的。')));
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
  // 上次来的时候还是旧版本，这次有新的：开始画面的“更新日志”上亮一个红点，看过就没有了
  get fresh() { const S = App.S; return !!(S.welcomed || S.seenVer) && S.seenVer !== VER; },
  // 更新日志：每个版本改了什么，最新的在最上面。小标题四种语言都有，细节写的是中文
  news() {
    const S = App.S, full = COL < 2, body = el('div', 'news', NEWS.map(([v, [y, m, d], L], i) => el('section', '', el('h3', '', v ? el('b', '', 'v' + v) : '', el('small', '', $t`${y} 年 ${m} 月 ${d} 日`), i === 0 && el('i', '', $t('现在的版本'))), L.map(([t, k]) => el('div', '', el('h4', '', $t(t)), full && el('ul', '', k.map(x => el('li', '', x))))))));
    S.seenVer = VER; App.store.saveS(); document.querySelector('#title .t-ver')?.classList.remove('new'); return UI.dialog($t('更新日志'), body, [{ n: $t('知道了'), first: true }], { wide: true });
  },
  // 作品归谁、谁做的、用了哪些数据和开源的东西、商标归谁。外面的名字照原样写，写明是哪种文字
  credits() {
    const a = (t, u, zh) => { const n = Object.assign(el('a', 'f', t), { href: u, target: '_blank', rel: 'noopener' }); if (zh) n.lang = 'zh-CN'; return n; }, row = (t, ...k) => el('div', '', el('dt', '', t), el('dd', '', k)), part = (t, ...k) => el('section', '', el('h3', '', t), k), own = [['虚空裂隙'], ['众神印记'], ['密码核心'], ['拆弹专家'], ['Skippy'], ['激流掠食者']].map(([n]) => (n === 'Skippy' ? n : $t(n))).join($t('、'));
    return UI.dialog($t('制作者名单'), el('div', 'news cred',
      part($t('作品归谁'), el('p', '', el('b', '', GAME + ' © 2026 ' + OWNER)), el('p', '', $t`除了下面写明来自别处的，程序、模型、地图、皮肤和语音都归 ${OWNER} 所有。`), el('p', '', $t('玩家在创意工坊里分享的项目，还有自己导入的皮肤和地图，归做它们的人。'))),
      part($t('谁做的'), el('dl', '', row($t('策划、设计、测试'), OWNER), row($t('程序、模型、动作、声音'), $t`${OWNER}，用 AI 编程工具 Claude Code 制作`), row($t('另外六款皮肤'), $t`${own}：${OWNER} 用别的 AI 工具制作`), row($t('天榜猎杀的语音'), $t('用开源的语音模型照着文字描述生成，没有模仿真人')))),
      part($t('数据和资料'), el('dl', '', row($t('枪械数据'), a('老葛你又在打电动', 'https://docs.qq.com/sheet/DVHRMRG9Jdm5Udm10?tab=000149', true)), row($t('弹道方向'), a('apexrecoilstrafing.com', 'https://apexrecoilstrafing.com/'), ' · RaVeN_ShP'), row($t('横移节奏'), a('ahn99', 'https://docs.google.com/document/d/1olISc98UQ2ucUlvm3pGEt5sqG7Qf4LC7I2HnmTOB7w4/edit')), row($t('移动和身法'), a('apexmovement.tech', 'https://apexmovement.tech/wiki'), ' · ', a('ilses', 'https://docs.google.com/document/d/1EwLZ5gqTQRE_Zjc5CvUCiSZeOSrzESn4HIwZoZzY0bM/edit')), row($t('其他来源'), a('GitHub', REPO + '#数据来源')))),
      part($t('开源的工具和公共服务'), el('dl', '', row($t('字体'), a('Barlow Condensed', 'https://github.com/jpt/barlow'), ' · The Barlow Project Authors · SIL OFL 1.1'), row($t('语音模型'), a('Qwen3-TTS', 'https://github.com/QwenLM/Qwen3-TTS'), ' · Apache 2.0'), row($t('联机时帮忙找房间'), 'PeerJS · EMQX · HiveMQ · Eclipse Mosquitto'), row($t('联机时查自己的网络地址'), 'Xiaomi · Bilibili · Cloudflare · Google'))),
      part($t('商标'), el('p', '', $t('这是玩家自己做的练枪工具，不是官方作品，和 Electronic Arts、Respawn Entertainment 没有关系，也没有得到他们的认可。Apex Legends 的名称和商标归他们所有，别的游戏和公司的名字归各自的主人。')), el('p', '', $t('没有用到游戏里的模型、贴图和声音文件，都是照着样子自己做的。')))), [{ n: $t('知道了'), first: true }], { wide: true });
  },
  title() {
    if (!App.S.welcomed && !App.S.seenVer) App.S.seenVer = VER;          // 第一次来的人没有“旧版本”，不用亮红点
    const n = $('title'), go = UI.btn('', () => App.go(), 'pri t-go', { k: 'start' }), menu = UI.btn('', () => App.toMenu(), 't-menu', { k: 'menu' }), vs = UI.btn($t('和朋友对战'), () => { App.toMenu(); App.tab('vs'); }, 't-menu', { k: 'vs' }), full = UI.btn('', () => App.toggleFull(), 't-menu', { k: 'full' }), now = el('div', 't-now'), say = el('p', 't-say'), keys = el('div', 't-keys'); go.dataset.first = '';
    this.t = { go, menu, full, say, keys }; n.replaceChildren(el('claude-share'), el('div', 't-lang', LANGS.map((l, i) => { const b = UI.btn(l.n, () => App.setLang(l.v), i === COL ? 'on' : '', { k: 'lang:' + l.v }); b.lang = l.tag; b.setAttribute('aria-pressed', i === COL); return b; })), el('div', 't-gun'), el('div', 't-in', el('div', 't-top', el('h2', '', GAME), UI.btn([el('b', '', 'v' + VER), $t('更新日志')], () => Panels.news(), 't-ver' + (this.fresh ? ' new' : ''), { k: 'news' })), now, el('div', 'acts', go, vs, menu, full), say, keys, UI.btn('© 2026 ' + OWNER + ' · ' + $t('制作者名单'), () => Panels.credits(), 't-own', { k: 'credits' }))); n.onclick = e => { if (!e.target.closest('button, claude-share')) App.go(); };
    UI.bind(now, () => { const s = App.selected(), o = App.optic(), p = (a, b) => el('p', '', el('b', '', a), el('span', '', ...b.split(' · ').flatMap((x, i) => [i ? ' · ' : '', el('span', 'nb', x)]))); now.replaceChildren(p(s.title, $r(s.cfg)), p($r(App.sname(o)), feel(o))); });
  },
  // 换了设备、连上手柄时更新文字
  titleText() {
    const I = App.input, { go, menu, full, say, keys } = this.t, pad = !!I.pad, stop = !pad && I.blockedPads, touch = document.body.dataset.dev === 'touch', g = id => UI.glyph(I.btnOf(id)), w = t => el('kbd', '', t);
    go.replaceChildren(el('span', '', touch && !pad ? $t('点这里开始') : $t('按任意键开始'))); menu.replaceChildren(...[pad ? UI.glyph(3) : touch ? '' : w('Esc'), $t('更多训练和设置')].filter(Boolean)); full.replaceChildren(...[...(pad ? [UI.glyph(8)] : touch ? [] : FS_KEY.map(w)), App.full ? $t('退出全屏') : $t('全屏')].filter(Boolean)); full.hidden = App.noFs;
    say.classList.toggle('bad', stop); say.textContent = stop ? $t('这个窗口读不到手柄。用浏览器的新标签页打开这个链接，手柄就能用。') : pad ? $t`${$t(PADNAME[I.kind])}已连接` : touch ? $t('左边走路，右边滑动转视角。连上手柄也能玩。') : $t('手柄按任意键，没有手柄就点一下鼠标。');
    const row = (t, L) => el('p', '', el('small', '', t), L.map(([k, n]) => el('span', '', k, n))); keys.replaceChildren(...[!stop && !(touch && !pad) && row($t('手柄'), [[g('fire'), $t('开火')], [g('ads'), $t('开镜')], [[g('mulDn'), g('mulUp')], $t('调灵敏度')], [UI.glyph(9), $t('暂停')]]), !pad && !touch && row($t('键鼠'), [[I.cap('fire'), $t('开火')], [I.cap('ads'), $t('开镜')], [[I.cap('mulDn'), I.cap('mulUp')], $t('调灵敏度')], [w('Esc'), $t('暂停')]])].filter(Boolean));
  },
  // 手机竖着拿的时候，请玩家横过来
  turn(on) { const n = $('turn'); n.hidden = !on; if (on) n.replaceChildren(el('div', '', el('i'), el('h2', '', $t('把手机横过来')), el('p', '', $t('转不过来的话，先关掉系统里的“竖排方向锁定”。')), el('div', 'acts', UI.btn($t('就这样竖着玩'), () => { App.tallOk = true; }, 'sm'), UI.btn($t('返回'), () => App.pause(), 'sm')))); },
  // 苹果的手机和平板：从主屏幕打开才是真的全屏，也没有翻页的手势
  homeScreen() {
    if (window !== window.top) return this.noFull(); const pad = document.fullscreenEnabled;
    UI.dialog($t('从主屏幕打开，就是全屏'), el('div', '', el('p', '', pad ? $t('iPad 的浏览器里，全屏时手指往下一滑就会退出来，网页拦不住。添加到主屏幕再打开，就没有这个问题。') : $t('iPhone 的浏览器不让网页全屏，手指滑到边上还容易翻页。添加到主屏幕再打开，就没有这些问题。')), el('ol', '', [$t('点浏览器的“分享”按钮。'), $t('选“添加到主屏幕”，再点“添加”。'), $t('以后都从主屏幕上的图标打开。')].map(t => el('li', '', t))), el('p', 'sm', $t('那里的设置是单独存的：先在“设置”里复制分享码，打开以后粘贴进去就行。'))), [{ n: $t('知道了') }, pad && { n: $t('还是现在全屏'), f: () => App.enter() }].filter(Boolean));
  },
  // 这个窗口不让全屏：嵌在别的网页里就给出网址，单独打开的就说浏览器自带的快捷键
  noFull() {
    if (window === window.top) return UI.toast($t`这个浏览器不让网页全屏。按 ${/Mac/.test(navigator.platform) ? 'Control+Command+F' : 'F11'}，让整个浏览器全屏`, 5000);
    UI.dialog($t('这个窗口不能全屏'), el('p', '', $t('在浏览器里打开下面的网址，就能全屏玩：'), el('code', '', SITE)), [{ n: $t('打开网址'), k: 'pri', f: () => window.open(SITE, '_blank', 'noopener') }, { n: $t('返回') }]);
  },
  // 有程序把“按住右键移动鼠标”当成鼠标手势。Edge 自带的、电脑上的软件和鼠标驱动，网页拦不住，只能请玩家关掉，或者换个开镜键；扩展大多能拦（见 input.js）。go 是关好以后接着做的事
  gesture(go, caught) {
    const S = App.S, url = EDGE ? 'edge://settings/appearance/browserBehavior/mouseGestures' : /Firefox\//.test(navigator.userAgent) ? 'about:addons' : /Chrome\//.test(navigator.userAgent) ? 'chrome://extensions' : '', code = el('code', 'f', url), done = () => { S.told = true; App.changed(); go?.(); }; code.tabIndex = -1;
    const copy = async () => { try { await navigator.clipboard.writeText(url); UI.toast($t('地址已复制')); } catch { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); UI.toast($t('自动复制不了，地址已选中，按 Ctrl+C 复制')); } };
    const body = EDGE ? el('div', '', el('p', '', caught ? $t('Edge 把“按住右键移动鼠标”当成了它的“鼠标手势”。关掉这个功能就好，只用关一次：') : $t('Edge 自带的“鼠标手势”会抢走右键：一开镜就弹出盖住屏幕的窗口，还可能把网页关掉。先把它关掉，只用关一次：')), el('ol', '', el('li', '', $t('点下面的“复制地址”，新开一个标签页，粘贴到地址栏，按回车。'), code), el('li', '', $t('把第一个开关“启用鼠标手势”关掉。')), el('li', '', $t('回到这里，点“关好了”。')))) : el('div', '', el('p', '', $t('按住右键一拖就弹出东西，是有程序把它当成了“鼠标手势”。找到它关掉，只用关一次：')), el('ol', '', el('li', '', $t('浏览器的扩展：名字里带“手势”或者 Gesture 的，关掉。'), url && code), el('li', '', $t('浏览器自带的：360、QQ、搜狗这些浏览器有，在浏览器的设置里搜“鼠标手势”，关掉。')), el('li', '', $t('电脑上的软件：MouseInc、WGestures、Quicker 这一类，还有鼠标的驱动。关掉右键手势，或者把浏览器加进它的排除名单。'))), el('p', '', $t('不知道是哪个，就换一个开镜键，马上能玩。')));
    const D = UI.dialog(EDGE ? $t('先关掉 Edge 的鼠标手势') : $t('右键被别的程序抢走了'), body, [url && { n: EDGE ? $t('复制地址') : $t('复制扩展页的地址'), k: EDGE ? 'pri' : '', keep: true, f: copy }, { n: EDGE ? $t('关好了') : $t('知道了'), f: done }, { n: $t('换个开镜键'), f: () => { const T = UI.dialog($t('用哪个键开镜？'), el('div', 'acts', ADS_ALT.filter(c => !App.input.uses(c)).map((c, i) => { const b = UI.btn(keyText(c), () => { const a = S.keys.zoom.includes('Mouse2') ? 'zoom' : 'ads'; putKey(S, a, Math.max(0, S.keys[a].indexOf('Mouse2')), c); for (const L of Object.values(S.keys)) if (L.includes('Mouse2')) L.splice(L.indexOf('Mouse2'), 1); App.changed(); T.shut(); UI.sync(); UI.toast($t`开镜键改成了 ${keyText(c)}`); go?.(); }, '', { k: 'ak:' + c }); if (!i) b.dataset.first = ''; return b; })), null, { back: () => Panels.gesture(go, caught) }); } }].filter(Boolean)); return D;
  },
  // 暂停时右边那一栏：上面是常用的几项，别的收在“高级控制”里。练枪和联机都用它
  fine(top, more) { const V = [], R = this.quick(V); return el('div', '', el('div', 'rows', top, R, Pages.hitFx(true), Pages.autoFire(App.kb ? 'afKb' : App.tp ? 'afTp' : 'afPad'), Pages.easyOn()), UI.fold('pause', el('div', 'rows', V, more, Pages.view(), Pages.gfx(), Pages.scene()))); },
  quick(V) {
    const S = App.S, R = [], { optic: o, fov } = App.game.gun, k = o.key; if (App.tp && S.tMode === 'swipe') { const num = { step: 5, type: true, fine: true, log: true, fmt: v => v + '%' }; return [UI.range($t('滑动灵敏度'), { min: 10, max: 500, ...num, ...bug(() => S, 'tSens'), note: () => Math.round(swipeDeg(S)) + '°' }), UI.range(S.tPer ? $t`${$t(ZOOM_KEYS[k])} 开镜倍率` : $t('开镜倍率'), { min: 10, max: 300, ...num, get: () => (S.tPer ? S.tMul[k] : S.tAds), set: v => { if (S.tPer) S.tMul[k] = v; else S.tAds = v; App.changed(); }, note: () => Math.round(swipeDeg(S, o)) + '°' }), UI.pick($t('辅助瞄准'), { k: 'taaq', cycle: true, opts: aaOpts(), ...bug(() => S, 'taaPreset') }), Pages.smooth(), ...Pages.tilt(true)]; } if (App.kb) { const num = { step: .1, type: true, log: true, fine: true, fmt: decText }; return [UI.range($t('鼠标灵敏度'), { min: .1, max: 20, ...num, ...bug(() => S, 'mouse'), note: () => cm(mouseCm(S)) }), UI.range(S.mousePer ? $t`${$t(ZOOM_KEYS[k])} 开镜倍率` : $t('开镜倍率'), { min: .1, max: 3, ...num, get: () => mouseMul(S, o), set: v => { if (S.mousePer) S.mouseMul[k] = v; else S.mouseAds = v; App.changed(); }, note: () => cm(mouseCm(S, mouseZoom(S, o, fov))) }), UI.pick($t('辅助瞄准'), { k: 'kaaq', cycle: true, opts: aaOpts(), get: () => (S.kaa ? S.kaaPreset : 5), set: v => { S.kaa = v !== 5; if (S.kaa) S.kaaPreset = v; App.changed(); } }), Pages.smooth()]; }
    if (S.sensMode === 'bug') { const M = () => S.bugMul[S.bugBase - 1]; R.push(UI.pick($t('档位'), { opts: [1, 2, 3].map(i => ({ v: i, n: `4${i}bug` })), ...bug(() => S, 'bugBase') }), UI.range(S.bugSplit ? $t`${$t(ZOOM_KEYS[k])} 倍率` : $t('开镜倍率'), { min: MUL.min, max: MUL.max, step: MUL.step, fine: true, get: () => M()[k], set: v => { S.bugSplit ? (M()[k] = v) : M().fill(v); App.changed(); }, fmt: mulText, note: () => deg(resolveSens(S, o).ads[0]) })); }
    else if (S.sensMode === 'num') R.push(UI.range($t('视角灵敏度'), { min: 1, max: 8, step: 1, ...bug(() => S, 'look') }), UI.range($t('瞄准镜灵敏度'), { min: 1, max: 8, step: 1, get: () => (S.perOptic ? S.adsLv[k] : S.ads), set: v => { S.perOptic ? (S.adsLv[k] = v) : (S.ads = v); App.changed(); }, note: () => deg(resolveSens(S, o).ads[0]) })); else R.push(UI.range($t('ADS 左右移动速度'), { min: 0, max: 500, step: 1, get: () => S.alc.aYaw, set: v => { S.alc.aYaw = v; App.changed(); } }), UI.range($t('ADS 上下移动速度'), { min: 0, max: 500, step: 1, get: () => S.alc.aPitch, set: v => { S.alc.aPitch = v; App.changed(); } }));
    if (S.sensMode !== 'alc') V.push(UI.pick($t('响应曲线'), { opts: CURVES.map((c, i) => ({ v: i, n: $t(c.n) })), ...bug(() => S, 'curve') }), UI.pick($t('死角'), { opts: DZ_LOOK.map((c, i) => ({ v: i, n: $t(c.n) })), ...bug(() => S, 'dzLook') })); R.push(UI.pick($t('目标补偿'), { cycle: true, opts: aaOpts(), ...bug(() => S, 'aaPreset') }), Pages.smooth()); if (App.tp) R.push(...Pages.tilt(true)); return R;
  },
  // 性能测试的结果：四档各跑多少帧，谁先忙不过来；下面几套设置点一下就换上
  tested() {
    const o = disk.get('b'), S = App.S; if (!o?.rows?.length) return; const hz = o.hz || 60, top = Math.max(hz * 1.1, ...o.rows.map(r => r.fps)), N = { fit: [$t('推荐'), $t('跟得上显示器的里面，画质最高的')], fast: [$t('帧率最高'), $t('画质最低一档，放开帧率跑，操作最跟手。更耗电、更热')], nice: [$t('画面最好'), $t('还能稳稳玩的里面，画质最高的')] }, who = r => (r.gms == null ? '' : r.gms > r.cms * 1.25 ? $t('显卡先忙不过来') : r.cms > r.gms * 1.25 ? $t('CPU 先忙不过来') : $t('CPU 和显卡差不多忙'));
    const bars = el('div', 'bres', o.rows.map(r => { const i = el('i', r.low >= hz * .8 && r.fps >= hz * 1.2 ? 'ok' : r.fps >= hz * .9 ? 'mid' : 'hi'); i.style.width = 100 * r.fps / top + '%'; return el('div', 'br', el('span', '', $t(GFX[r.q].n)), el('div', 'ptrk', i, (m => { m.style.left = 100 * hz / top + '%'; return m; })(el('em'))), el('b', '', $t`${Math.round(r.fps)} 帧`), el('small', '', [$t`最慢的 1% 有 ${Math.round(r.low)} 帧`, r.gms == null ? $t`CPU ${r.cms.toFixed(1)} 毫秒` : $t`CPU ${r.cms.toFixed(1)}、显卡 ${r.gms.toFixed(1)} 毫秒`, who(r)].filter(Boolean).join(' · '))); }));
    const one = (a, b) => { if (a.id === 'fit') b.dataset.first = ''; return b; }, cards = advise(o.rows, hz, CHROME && /Windows/.test(navigator.userAgent)).map(a => el('div', 'card bc', el('b', '', N[a.id][0]), el('span', '', [$t(GFX[a.gfx].n), a.scale < 100 && $t`清晰度 ${a.scale}%`, a.free ? $t`解放帧率，${a.cap ? $t`最高 ${a.cap} 帧` : $t('不限')}` : $t('跟着屏幕走'), $t`大约 ${Math.round(a.fps)} 帧`].filter(Boolean).join(' · ')), el('small', '', a.slow ? $t('最低一档也跟不上显示器，就把清晰度也降一点') : N[a.id][1]), one(a, UI.btn($t('换上'), () => { Object.assign(S, { gfx: a.gfx, scale: a.scale, autoRes: true, free: a.free, div: 1 }, a.cap != null && { cap: a.cap }); App.changed(); D.shut(); App.renew(); UI.toast($t`换上了：${N[a.id][0]}`); }, a.id === 'fit' ? 'pri sm' : 'sm', { k: 'use:' + a.id }))));
    const D = UI.dialog($t('性能测试的结果'), el('div', 'btest', el('p', 'sm', [o.gpu, $t`显示器 ${hz} 赫兹`].filter(Boolean).join(' · ')), bars, el('p', 'sm', $t('竖线是显示器的刷新率。过了竖线、最慢的时候也掉不下来的，是绿色。')), el('div', 'cards', cards)), [{ n: $t('重新测一次'), f: () => App.testPerf() }, { n: $t('关闭#窗口'), first: !cards.length }]); D.box.classList.add('wide'); return D;
  },
  pause(why, lost) {
    const g = App.game, r = App.run, free = !r.spec.time && !r.spec.goal, n = $('panel'), acts = el('div', 'acts v', UI.btn($t('继续'), () => App.resume(), 'pri'), UI.btn($t('重新开始'), () => App.restart()), UI.btn($t('操作设置'), () => App.openCtl(), '', { k: 'ctl' }), lost && UI.btn($t('右键弹出了别的东西？'), () => Panels.gesture(null)), r.b?.mv && UI.btn(r.watch ? $t('换我来做') : $t('看示范'), () => (r.watch ? App.mine() : App.show())), !r.spec.weapon && free && !r.watch && UI.btn($t('换武器'), () => { const s = g.cur; Pages.weaponGrid(s ? 'weapon2' : 'weapon', id => { const T = App.T; T[s ? 'weapon2' : 'weapon'] = id; App.changed(); g.setWeapon(id, s ? T.optic2 : T.optic); App.gunChanged(); App.resume(); }, s ? null : r.b?.guns); }), (g.st.shots > 0 || g.tech?.n) && !r.watch && UI.btn($t('结束并看成绩'), () => App.finish()), fsBtn(), UI.btn(r.back === 'edit' ? $t('回到编辑器') : $t('退出训练'), () => App.quit()), r.back !== 'edit' && UI.btn($t('回到主页'), () => App.home(), '', { k: 'home' })); acts.querySelector('button').dataset.first = '';
    n.className = 'panel pause'; n.replaceChildren(el('div', 'box wide', el('h2', '', why || $t('已暂停')), el('p', 'sm', r.title), el('div', 'pp', acts, this.fine(r.b?.mv && [Pages.slow(), Pages.steps()], [r.b?.id === 'duel' && RANKS[r.T.rank]?.camp && [Pages.voice(), Pages.myVoice(), Pages.tongue(), Pages.finish()], r.b?.mv && Pages.hint(), Pages.cue(r.id === 'sway')])))); UI.open(n, () => App.resume());
  },
  result(q) {
    const { rec, old } = q, g = App.game, r = App.run, st = g.st, m = SCORE[r.spec.score], u = unitOf(m), pc = (a, b) => (b ? Math.round(1000 * a / b) / 10 + '%' : '—'), w = WBYID[r.spec.weapon || r.T.weapon], sh = SHIELDS[r.spec.groups[0].shield].v, best = ttk(w, r.spec.groups[0].hp + sh, false, r.spec.lvl >= 0 ? r.spec.lvl : r.T.lvl)[1], avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), n = $('panel');
    const cells = [[$t('命中率'), pc(st.hits, st.shots), $t`${st.hits} / ${st.shots} 发`], [$t('爆头率'), pc(st.heads, st.hits), $t`${st.heads} 发#爆头`], [$t('准星停留率'), pc(st.onT, st.aimT), $t('准星压在目标上的时间')]]; if (st.errN > 20) cells.push([$t('平均偏差'), (st.err / st.errN).toFixed(1) + '°', $t('开火时准星离目标中线')]); if (st.dmg && r.spec.score !== 'dmg') cells.push([$t('总伤害'), String(st.dmg), $t`每秒 ${Math.round(st.dmg / Math.max(1, g.elapsed))}`]); if (st.ttk.length && !r.spec.one) cells.push([$t('平均击倒用时'), $t`${avg(st.ttk).toFixed(2)} 秒`, $t`全中身体 ${best.toFixed(2)} 秒`]); if (r.spec.one && st.react.length) cells.push([$t('平均每个用时'), $t`${avg(st.react).toFixed(2)} 秒`, $t('从出现到打掉')]); if (st.deaths) cells.push([$t('被打倒'), $t`${st.deaths} 次`, '']); if (st.got) cells.push([$t('挨了伤害'), String(st.got), $t`每次击倒平均挨 ${Math.round(st.got / Math.max(1, st.kills))}`]); if (st.foe[0]) cells.push([$t('对手命中率'), pc(st.foe[1], st.foe[0]), $t`${st.foe[1]} / ${st.foe[0]} 发`]);
    if (r.spec.score === 'mb') { const q = st.mb, tm = n => $t`${n} 次`; cells.unshift([$t('成功率'), pc(q.ok, q.n), $t`翻了 ${q.n} 次`], [$t('按早了'), tm(q.early), $t('括号还没碰到圆圈')], [$t('按晚了'), tm(q.late), $t('已经翻完了')], [$t('没按'), tm(q.miss), ''], [$t('平均提前'), q.ok ? $t`${Math.round(1000 * q.at / q.ok)} 毫秒` : '—', $t('翻完前多久按的，150 以内都行')]); }
    if (r.spec.score === 'wb') { const q = st.wb, tm = n => $t`${n} 次`, up = v => (q.ok ? $t`${(v / M).toFixed(1)} 米` : '—'); cells.unshift([$t('成功率'), pc(q.ok, q.n + q.early), $t`蹬了 ${q.n} 次`], [$t('平均弹高'), up(q.up / q.ok), $t('离起跳的地面')], [$t('最高一次'), up(q.top), $t('最多 3.2 米左右')], [$t('按早了'), tm(q.early), $t('还没碰到墙')], [$t('太低'), tm(q.low), $t('离地不到 0.5 米')], [$t('太高'), tm(q.high), $t('离地超过 1.2 米')], [$t('没松前推'), tm(q.held), $t('只往上，不往外')]); } if (st.reach) cells.push([$t('被贴到'), $t`${st.reach} 次`, '']); if (st.missed) cells.push([$t('漏掉'), $t`${st.missed} 个`, $t('没打掉就跑了')]);
    // 身法：成功率、做得多好、最常见的几种失误
    const J = r.spec.score === 'mv' ? g.tech : null, W = J ? Object.entries(J.why).sort((a, b) => b[1] - a[1]) : []; if (J) { const d = J.d, tm = n => $t`${n} 次`; if (!st.shots) cells.splice(0, 3); cells.unshift([$t('成功率'), pc(J.ok, J.n), $t`试了 ${J.n} 次`], [d.unit === 'n' ? $t('最长一串') : $t('最好一次'), J.ok ? techSay(d, J.best) : '—', ''], ...(d.unit === 'n' ? [] : [[$t('平均'), J.ok ? techSay(d, J.sum / J.ok) : '—', '']]), [$t('最多连续成功'), tm(J.top), ''], ...W.slice(0, 5).map(([k, n]) => [$t(d.bad[k][2]), tm(n), ''])); }
    // 落后和超前：给出一个可以马上试的调整
    const S = App.S, sway = r.id === 'sway' ? Beat.sums(g.beat.sum) : null, also = !sway && S.sway ? Beat.sums(g.beat.sum) : null, lag = !sway && st.lagN > 60 ? st.lag / st.lagN : null; if (sway) cells.push([$t('换边时机'), sway.off == null ? '—' : offText(sway.off), $t`换了 ${g.beat.sum.n} 次`]); if (also?.p != null) cells.push([$t('跟对节奏'), also.p + '%', also.off == null ? '' : offText(also.off)]); let tip = null, again = null; if (lag != null) { const slow = lag > .62, fast = lag < .38; tip = $j([$t`目标移动时，准星有 ${Math.round(lag * 100)}% 的时间落后，${Math.round((1 - lag) * 100)}% 的时间超前。`, slow ? $t('可能是转速偏低，也可能是变向时反应慢了。可以用高一档打一局对比。') : fast ? $t('经常冲过头，可以用低一档打一局对比。') : $t('比较均衡。')]); if (App.kb && (slow || fast) && !r.mixed) { const o = g.gun.optic, v = nudge(mouseMul(S, o), slow ? 1 : -1, .1, ...S_RANGE.mouseAds); again = UI.btn($t`用开镜 ${decText(v)} 再打一局`, () => { if (S.mousePer) S.mouseMul[o.key] = v; else S.mouseAds = v; App.changed(); App.restart(); }); } else if (S.sensMode === 'bug' && (slow || fast) && !r.mixed) { const k = g.gun.optic.key, a = S.bugMul[S.bugBase - 1], v = Math.round(clamp(a[k] + (slow ? .1 : -.1), MUL.min, MUL.max) * 10) / 10; again = UI.btn($t`用 ${mulText(v)} 再打一局`, () => { S.bugSplit ? (a[k] = v) : a.fill(v); App.changed(); App.restart(); }); } }
    if (r.spec.score === 'mb') { const q = st.mb, bad = q.early + q.late + q.miss; tip = App.S.mb === 'off' ? $t('攀爬加速是关着的，在“设置”里打开。') : !q.n ? $t('按住前冲向箱子，跳起来就会自己翻上去。') : bad <= q.ok * .15 ? $t('很稳了。可以把提示关掉，或者换高一点的箱子。') : q.early >= bad / 2 ? $t('多半是按早了。等括号碰到圆圈再按，不用急。') : q.late >= bad / 2 ? $t('多半是按晚了。括号快碰到圆圈时就准备按。') : $t('很多次翻完了没有按。翻上去的后半段再按一次跳跃键。'); }
    if (r.spec.score === 'wb') { const q = st.wb, bad = q.early + q.low + q.high + q.held; tip = !q.n && !q.early ? $t('朝着墙冲刺，滑铲起跳，松开前推，碰到墙再按一次跳跃。') : bad <= q.ok * .2 ? $t('很稳了。试试把提示关掉，或者弹出去以后在空中转身打靶。') : q.early >= bad / 2 ? $t('多半是按早了。等人真的贴到墙上再按。') : q.held >= bad / 2 ? $t('起跳以后把前推松开，才会往外弹。') : q.high >= bad / 2 ? $t('多半是太高了。早一点起跳，或者用滑铲起跳，它跳得矮一点。') : q.low >= bad / 2 ? $t('多半是太低了。离墙再近一点起跳。') : $t('先固定一种起跳来练：橙线滑铲，绿线起跳。'); }
    if (J) { tip = !J.n ? $t('还没试过一次。先看一遍示范，再照着分步提示慢慢来。') : J.ok >= J.n * .85 ? (r.T.slow < 1 ? $t('很稳了，把慢放调回正常再试。') : $t('很稳了。把分步提示关掉，看还做不做得出来。')) : $t(J.d.bad[W[0][0]][1]); again = J.ok < J.n * .6 || !J.n ? UI.btn($t('看示范'), () => App.show()) : null; }
    if (sway?.off != null) tip = sway.off > .08 ? $t('你总是晚一点才换边。别等箭头变了再动，看着节奏条提前换。') : sway.off < -.08 ? $t('你换边太早了，等提示音响了再动。') : sway.p >= 85 ? $t('换边的时机不错。把节奏提示关掉一样，再打一局试试。') : $t('换边的时机对了，中间也要一直按住方向，别松手。');
    const hist = r.rk ? App.store.of(r.rk).slice(-20) : [], diff = old && rec ? Math.round((rec.v - old.v) * 100) / 100 : 0, good = old && rec && App.store.better(rec, old), a1 = UI.btn($t('再来一局'), () => App.restart(), 'pri'); a1.dataset.first = '';
    const head = el('div', 'rs', el('small', '', $t(m.n)), el('b', '', `${g.score()}${u}`), el('span', '', !rec ? $t('没有计入成绩') : !old ? $t('这组设置的第一次成绩') : good ? $t`新的最好成绩，之前是 ${old.v}${u}` : $t`最好成绩 ${old.v}${u}，差 ${Math.abs(diff)}${u}`));
    const right = el('div', 'rr', hist.length > 1 && [el('h3', '', $t`最近 ${hist.length} 局`), Chart.trend(el('div', 'chart tr'), hist, u, m.low)], (r.id === 'recoil' || sway) && g.last && [el('h3', '', $t('最后一梭子的弹着点')), Chart.marks(el('canvas'), g.last, 250, 220)], J && J.marks.length > 1 && [el('h3', '', $t('每一次按在哪，绿的一段是对的')), Chart.strip(J)], tip && el('p', 'tipx', tip));
    n.className = 'panel result'; n.replaceChildren(el('div', 'box wide', el('h2', '', r.title), el('p', 'sm', [r.cfg, rec?.s || App.sname(g.gun.optic)].filter(Boolean).map(x => $r(x)).join(' · ')), el('div', 'rg2', el('div', '', head, el('div', 'cells', cells.map(([a, b, c]) => el('div', '', el('small', '', a), el('b', '', b), el('span', '', c))))), right), el('div', 'acts', a1, again, UI.btn($t('调灵敏度'), () => { const kb = App.kb, tp = App.tp; App.quit(true); App.tab('sens', tp ? 'tp' : kb ? 'kb' : 'pad'); }), UI.btn(r.back === 'edit' ? $t('回到编辑器') : $t('返回'), () => App.quit())))); UI.open(n, () => App.quit());
  },
  // 粘贴别处的设置分享码
  paste(back) {
    const S = App.S, ta = el('textarea', 'f code'), out = el('p', 'sm'); ta.id = 'paste-code'; ta.rows = 4; ta.placeholder = 'APS1.…'; ta.spellcheck = false; ta.setAttribute('aria-label', $t('粘贴设置分享码')); let q = null, n = 0;
    ta.addEventListener('input', async () => { const i = ++n; q = null; if (!ta.value.trim()) { out.textContent = ''; return; } try { const r = await unpackSet(ta.value); if (i !== n) return; q = r; const k = unlike(S, App.T, r); out.className = 'sm'; out.textContent = $j([$t`手柄 ${$r(sensName(r.S))}，鼠标 ${decText(r.S.mouse)}，视野 ${r.S.fov}。`, k ? $t`有 ${k} 项和这里现在的不一样。` : $t('和这里现在的设置一样。')]); } catch (e) { if (i !== n) return; out.className = 'bad'; out.textContent = e.message; } });
    UI.dialog($t('粘贴设置分享码'), el('div', '', el('p', '', $t('把之前复制的分享码整段粘贴进来，这台设备的设置就会换成那一套。画质、语言和成绩不受影响。')), ta, out), [{ n: $t('应用'), k: 'pri', keep: true, f: shut => { if (!q) return UI.toast($t('先粘贴完整的分享码')); shut(); App.wear(q); UI.toast($t('设置换好了')); } }, { n: $t('取消'), f: back }], { back }); ta.focus();
  },
  welcome() {
    const S = App.S, pick = f => () => { f(); S.welcomed = true; App.changed(); App.render(true); }, b = i => pick(() => { S.sensMode = 'bug'; S.bugBase = i; S.look = 4; S.curve = 4; }), done = () => { S.welcomed = true; App.changed(); }, at = i => { const q = App.optic(); return $t`倍率 ${mulText(S.bugMul[i - 1][q.key])}，开镜 ${deg(resolveSens({ ...S, sensMode: 'bug', bugBase: i, look: 4 }, q).ads[0])}`; };
    const o = (n, d, f, first) => { const x = UI.btn('', () => { D.shut(); f(); }, 'big2'); x.replaceChildren(el('b', '', n), el('small', '', d)); if (first) x.dataset.first = ''; return x; };
    const kb = o($t('键盘鼠标'), $t('填鼠标灵敏度和开镜倍率'), () => { done(); App.tab('sens', 'kb'); }), easy = o($t('不清楚，先帮我选'), App.kb || App.tp ? $t('先用一套常见的，直接去练，以后随时能改') : $t('用 4-3 线性，直接去练，以后随时能改'), App.kb || App.tp ? done : pick(() => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.curve = 4; }), true);
    const D = UI.dialog($t('你在游戏里用什么灵敏度？'), el('div', 'wl', el('p', '', $t('选一个起点，之后随时能改，倍率可以 0.1 一档地调。')), el('div', 'wlg', easy, App.kb && kb, o('41bug', at(1), b(1)), o('42bug', at(2), b(2)), o('43bug', at(3), b(3)), o($t('4-3 线性'), $t('数字灵敏度'), pick(() => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.curve = 4; })), o($t('4-3 传统'), $t('数字灵敏度'), pick(() => { S.sensMode = 'num'; S.look = 4; S.ads = 3; S.curve = 0; })), !App.kb && kb, o($t('从游戏导入'), $t('读取游戏的配置文件'), () => { done(); App.tab('sens'); Pages.importCfg(); }), o($t('有设置分享码'), $t('粘贴进来，和以前一样'), () => Panels.paste(() => Panels.welcome())))), null, { wide: true, back: done });
  },
};
