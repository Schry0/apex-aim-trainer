// ───────────────────────── 对局界面 ─────────────────────────
// 天榜的标，和它背后亮出来的是同一个（omen.js）
const crestIcon = () => { const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', '-2.1 -1.88 4.2 3.44'); s.setAttribute('aria-hidden', 'true'); for (const { c, p: P } of CREST) for (const k of [1, -1]) { const p = document.createElementNS(N, 'polygon'); p.setAttribute('points', P.map(([x, y]) => `${x * k},${-y}`).join(' ')); p.setAttribute('fill', `rgb(${c.map(v => Math.round(v * 255)).join()})`); s.append(p); } return s; };
class Hud {
  constructor() {
    const T = (id, tag = 'span') => (this[id] = el(tag, 'h-' + id)), Q = this.squad = new Squad(this), Z = this.radar = new Radar(); this.last = {};
    this.root = el('div', 'hud-in',
      Q.fog, Q.glare, this.boss = el('div', 'h-boss'), this.duel = el('div', 'h-duel', el('p', 'me', el('small'), el('b')), el('span'), el('p', 'foe', el('b'), el('small', '', el('i'), el('em')))), el('div', 'h-top', T('time', 'b'), el('div', 'h-sc', T('score', 'b'), T('unit'))),
      el('div', 'h-left', T('name', 'b'), T('l1'), T('l2'), T('l3')),
      el('div', 'h-gun', el('div', 'h-am', T('ammo', 'b'), T('mag')), T('wpn'), T('alt'), T('bar', 'i'), Q.arms, Q.items),
      Q.zap, Z.pins, Z.box, Z.log, Q.mates, el('div', 'h-bl', el('div', 'h-ctl', this.stick = el('canvas', 'h-stick'), this.sens = el('div', 'h-sens', T('sn', 'b'), T('sd'), T('sp'))), Q.own, this.hpbox = el('div', 'h-hp', this.sh = el('div', 'h-sh'), el('div', 'h-hb', this.hp = el('i')))),
      this.rec = el('div', 'h-rec', this.rcv = el('canvas'), T('rt')), this.beat = el('div', 'h-beat'), this.mbx = el('div', 'h-mb'), this.tec = el('div', 'h-tech'), this.grab = el('div', 'h-take'), this.om = el('div', 'h-omen', el('b', '', ''), el('p', '', ''), el('i', '', el('i')), el('q', '', '')), this.sq = el('p', 'h-say'), Q.use, Q.wheel, T('count', 'b'), T('clip', 'div'), T('fps'), this.pfm = el('div', 'h-perf', T('pf1', 'div'), this.pfc = el('canvas'), this.pfu = el('div', 'h-use', el('p', '', el('i'), el('span'), el('i'), el('span')), el('canvas'))), T('msg', 'div'));
    $('hud').append(this.root); this.pathKey = '';
  }
  set(k, v) { if (this.last[k] !== v) { this.last[k] = v; this[k].textContent = v; } }
  show(k, on) { const id = '_' + k; if (this.last[id] !== on) { this.last[id] = on; this[k].hidden = !on; } }
  start(run) {
    this.grab.hidden = this.om.hidden = this.sq.hidden = true; $('hud').classList.remove('lying'); this.last = {}; const g = App.game, s = SCORE[run.spec.score]; this.set('name', run.title); for (const k of ['time', 'score', 'unit', 'l1', 'l2', 'l3', 'ammo', 'mag', 'wpn', 'alt', 'sn', 'sd', 'sp', 'count', 'clip', 'msg', 'fps', 'rt']) this.set(k, '');
    this.mbOn = run.spec.score === 'mb'; this.wbOn = run.spec.score === 'wb'; this.combo = 0; this.lesson(g, run); this.gh = 100; this.gs = SHIELDS[g.shield].v; this.show('mbx', false); this.fire = !!run.vs || run.spec.groups.some(q => q.fire > 0); $('hud').classList.toggle('vs', !!run.vs); this.squad.start(!!run.vs); this.radar.start(!!run.vs); this.show('hpbox', this.fire); this.guide = run.id === 'recoil' && App.T.guide; this.show('rec', this.guide); this.show('beat', false); this.barOf = null; this.show('clip', false); this.show('msg', false); this.show('fps', App.S.showFps || App.S.showHz); this.t = 0; this.sT = 1; this.device();
    // 天榜猎杀在正上方有一条大血条：名字、一格一格的护盾、一整条血
    this.bosses = run.vs ? [] : g.targets.filter(t => t.g.ai === 'duel' && RANKS[t.g.rank].camp).slice(0, 3).map(t => { const tier = SHIELDS.find(q => q.v === t.shMax) || SHIELDS.at(-1), s = el('div', 'bo-s', ...Array.from({ length: Math.round(t.shMax / 25) }, () => el('i'))), h = el('div', 'bo-h', el('i')), n = el('div', 'bo', el('p', '', crestIcon(), el('b', '', $t(RANKS[t.g.rank].n)), crestIcon()), s, h); s.style.setProperty('--c', tier.c); return { t, n, s, h, born: null, up: 0, gh: 0, gs: 0, key: '' }; }); this.boss.replaceChildren(...this.bosses.map(o => o.n)); this.show('boss', this.bosses.length > 0); $('hud').style.setProperty('--bn', this.bosses.length); $('hud').classList.toggle('bossy', this.bosses.length > 0); this.vs1 = this.bosses.length > 0 && run.spec.score === 'kill'; this.show('duel', this.vs1); $('hud').classList.toggle('vs1', this.vs1); if (this.vs1) { const [a, , b] = this.duel.children; a.className = 'me'; b.className = 'foe'; a.children[0].textContent = $t('你'); b.children[1].children[0].textContent = $t(RANKS.at(-1).n); }
    if (this.fire) { const n = Math.round(SHIELDS[g.shield].v / 25); this.sh.replaceChildren(...Array.from({ length: n }, () => el('i'))); this.sh.style.setProperty('--c', SHIELDS[g.shield].c); }
    this.clipT = 0; this.msgT = 0; this.countT = 0; if (this.mbOn && !g.elapsed) this.message(App.S.mb === 'off' ? $t('攀爬加速是关着的，在“设置”里打开') : $t`翻箱子时，括号碰到圆圈就按${App.input.mbName}`, 5000); if (this.wbOn && !g.elapsed) this.message($t('橙线滑铲，绿线起跳，松开前推，括号碰到圆圈（碰到墙）再按跳跃'), 5000);
  }
  // 身法练习：上面一排是分几步、现在该做哪一步，下面是时机条，竖线走进绿色就是该按的时候
  lesson(g, run) {
    const J = this.J = g.tech, d = J?.d; this.show('tec', false); this.tk = null; if (!J) return; this.steps = el('div', 'tk', d.how.map(([ks, t]) => { const K = ks.flatMap(k => UI.acts(k).map(n => [k, n])); const n = el('span', '', K.map(x => x[1]), el('b', '', $t(t))); n.K = K; return n; }));
    this.tb = d.unit ? el('div', 'tbar', this.tz = el('i', 'z'), this.tm = el('i', 'm'), this.tn = el('i', 'n')) : null; this.tec.replaceChildren(...[run.watch && el('p', '', $t('示范中，按任意键换你来')), this.steps, this.tb].filter(Boolean)); this.tl = ''; this.mark = null; if (!run.watch && !g.elapsed && d.unit) this.message($t(d.how[0][1]), 2500);
  }
  teach(g, run) {
    const J = this.J, on = !!J && (App.T.steps || run.watch); this.show('tec', on); if (!on) return; const o = App.input.out, B = J.bar; if (this.tk !== J.k) { this.tk = J.k; [...this.steps.children].forEach((n, i) => n.classList.toggle('on', i === J.k)); }
    for (const n of this.steps.children) for (const [k, c] of n.K) { const dn = k === 'fwd' || k === 'run' ? o.ly > .5 : k === 'side' ? Math.abs(o.lx) > .5 : k === 'boost' ? o.boostHit : k === 'melee' ? o.meleeHit : k === 'tap' ? o.tap > 0 : !!o[k]; if (c.dn !== dn) { c.dn = dn; c.classList.toggle('dn', dn); } }
    if (!this.tb) return; this.tb.hidden = !B; if (!B) return; const at = v => 100 * clamp((v - B.min) / (B.max - B.min), 0, 1), z = [at(B.lo).toFixed(1), (at(B.hi) - at(B.lo)).toFixed(1)].join(); if (z !== this.tl) { this.tl = z; const [a, w] = z.split(','); this.tz.style.left = a + '%'; this.tz.style.width = w + '%'; }
    this.tn.hidden = B.now == null; if (B.now != null) this.tn.style.left = at(B.now).toFixed(1) + '%'; const m = J.last; if (m !== this.mark) { this.mark = m; if (m) { this.tm.style.left = at(m.at).toFixed(1) + '%'; this.tm.classList.toggle('ok', m.ok); } } this.tm.hidden = !m || J.t - m.t > 2.5;
  }
  // 横移压枪的提示：0 画面和声音，1 只有画面，2 只有声音，3 关。“横移压枪”用它自己的选项，别的项目看设置，暂停时改了马上生效
  get cue() { const r = App.run; return !r ? 3 : r.id === 'sway' ? r.T.cue : [3, 0, 1, 2][App.S.sway]; }
  get eye() { return this.cue < 2; }
  get ear() { return this.cue % 2 === 0; }
  // 手柄还是键鼠：提示哪两个键、画不画摇杆
  device() { this.mbK = null; const kb = this.kb = App.kb, tp = this.tp = App.tp, I = App.input; $('hud').classList.toggle('tp', tp); App.touch.show(tp && App.mode === 'play'); this.show('stick', App.S.showStick && !kb && !tp); this.show('sp', kb); }
  message(t, ms = 1800) { this.set('msg', t); this.show('msg', true); this.msgT = ms / 1000; this.msg.classList.remove('in'); void this.msg.offsetWidth; this.msg.classList.add('in'); }
  event(e) {
    if (e.k === 'gear') return this.message(e.t, 1600); if (e.k === 'ping' || e.k === 'gotit') return this.radar.event(e); if (e.k === 'count') { this.set('count', e.n > 0 ? String(e.n) : $t('开始#倒计时')); this.show('count', true); this.countT = e.n > 0 ? 1.2 : .5; }
    else if (e.k === 'beat') { if (this.ear) App.sfx.fx(e.d > 0 ? 'left' : 'right', 'ui', 1.6, -.8 * e.d, false); }
    else if (e.k === 'reload' && this.eye && App.game.beat.back && !this.toldBack) { this.toldBack = true; this.message($t('换弹时顺着白箭头走回中间'), 2600); }
    else if (e.k === 'clip' && ['recoil', 'range', 'sway'].includes(App.run.id)) { const r = e.r, own = App.run.id === 'sway', b = (own || this.cue < 3) && r.beat.p != null ? r.beat : null, big = App.run.id !== 'range'; this.clip.replaceChildren(el('b', '', (own && b ? b.p : Math.round(r.acc * 100)) + '%'), b ? el('span', '', own ? $t('跟对节奏') : $t`跟对节奏 ${b.p}%`) : '', b && b.off != null ? el('span', '', offText(b.off)) : '', el('span', '', $t`${r.hits} / ${r.shots} 发命中`), big ? Chart.marks(el('canvas'), r, 190, 150) : ''); this.show('clip', true); this.clipT = big ? 6 : 3; }
    else if (e.k === 'hurt') this.flinch(e); else if (e.k === 'talk') this.talk(e); else if (e.k === 'fin') this.beaten(e); else if (e.k === 'die' && e.top) this.lying(true, e.left, e.say); else if (e.k === 'rise') this.lying(false); else if (e.k === 'die') { if (e.left != null) this.message($t`你被打倒了，对手还剩 ${e.left} 血`, 2000); } else if (e.k === 'won') { if (e.say) this.quip(e.say); if (App.run.id === 'duel') this.message(e.got ? $t`打赢了，挨了 ${e.got} 伤害` : $t('打赢了，一枪没挨'), 1500); }
    else if (e.k === 'mb') {
      this.combo = e.ok ? this.combo + 1 : 0; const ms = Math.max(1, Math.round(Math.abs(e.by || 0) * 1000)); if (!this.mbOn && !(App.game.sc.tech === 'surf' && !e.ok)) return;
      this.message(e.ok ? (this.combo > 1 ? $t`MB 成功，连续 ${this.combo} 次` : $t('MB 成功')) : e.by > 0 ? $t`按早了 ${ms} 毫秒` : $t`按晚了 ${ms} 毫秒`, 1300);
    }
    else if (e.k === 'kick') {
      this.combo = e.ok ? this.combo + 1 : 0; if (!this.wbOn) return; const up = (e.up / M).toFixed(1);
      this.message(e.ok ? (this.combo > 1 ? $t`蹬墙跳成功，弹到 ${up} 米，连续 ${this.combo} 次` : $t`蹬墙跳成功，弹到 ${up} 米`) : e.early ? $t`按早了 ${Math.max(1, Math.round(e.early * 1000))} 毫秒，碰到墙再按` : e.held ? $t('没松开前推，只往上，没有弹出去') : e.zone ? $t('太高了，往下落一点再按') : $t('太低了，弹不高，早一点贴上墙'), 1800);
    }
    else if (e.k === 'tech') { const d = this.J.d; this.message(e.ok ? (e.row > 1 && d.id !== 'hop' ? $t`${d.good(e)}，连续 ${e.row} 次` : d.good(e)) : d.bad[e.why][0](e.by || 0), e.ok ? 1500 : 2200); }
    else if (e.k === 'sg' && e.ok && App.game.sc.tech !== 'sg') this.message($t`超级滑翔。按这个间隔，在游戏里有 ${Math.round(e.odds * 100)}% 的机会成`, 2200);
    else if (e.k === 'top') this.combo = 0; else if (e.k === 'reach') this.message($t('被贴到了，扣 1 分'), 1200); else if (e.k === 'flee') this.message($t('跑掉了一个'), 1000); else if (e.k === 'ts' && e.a >= 45 && App.game.sc.tech !== 'ts') this.message($t`TS 转了 ${Math.round(e.a)}°，速度留下 ${Math.round(100 * e.v1 / Math.max(1, e.v0))}%`, 2200);
  }
  // 和天榜的记分版：左边你打倒它几次，右边它打倒你几次，中间是时间。谁得分谁跳一下。它名字下面写着现在的命中率，每输一次就往上跳
  tally(me, foe) {
    const [a, m, b] = this.duel.children, q = Math.round(100 * App.game.aimAt(RANKS.length - 1)); if (this.last.va !== q) { const e = b.children[1].children[1], was = this.last.va; this.last.va = q; e.textContent = $t`命中率 ${q + '%'}`; e.classList.remove('up'); if (was != null && q > was) { void e.offsetWidth; e.classList.add('up'); } } if (this.last.vt !== this.last.time) { m.textContent = this.last.vt = this.last.time; m.classList.toggle('low', this.time.classList.contains('low')); }
    for (const [n, i, v, k] of [[a, 1, me, 'vm'], [b, 0, foe, 'vf']]) if (this.last[k] !== v) { const was = this.last[k]; this.last[k] = v; n.children[i].textContent = v; n.classList.remove('up'); if (was != null && v > was) { void n.offsetWidth; n.classList.add('up'); } a.classList.toggle('lead', me > foe); b.classList.toggle('lead', foe > me); }
  }
  // 天榜的大血条：掉的那一截先留一层浅的，再慢慢跟上；倒下就空了，换下一条命从左到右充满
  life(dt) {
    for (const o of this.bosses) {
      const t = o.t, on = t.alive; if (on && o.born !== t.born) { if (o.born != null) o.up = 0; else o.up = 1; o.born = t.born; o.gh = o.gs = 0; } if (o.up < 1) o.up = Math.min(1, o.up + dt / .45); const hp = on ? 100 * clamp(t.hp / t.hpMax, 0, 1) * o.up : 0, sh = on ? Math.max(0, t.sh) * o.up : 0; if (t.hitT > .25 || !on) { o.gh -= dt * 130; o.gs -= dt * 130; } o.gh = Math.max(hp, o.gh); o.gs = Math.max(sh, o.gs);
      const key = [hp, sh, o.gh, o.gs].map(v => Math.round(v)).join(); if (key === o.key) continue; const cracked = o.sh > 0 && sh <= 0 && on && o.up === 1; o.key = key; o.sh = sh; o.h.style.setProperty('--f', hp.toFixed(1) + '%'); o.h.style.setProperty('--g', o.gh.toFixed(1) + '%'); [...o.s.children].forEach((n, i) => { n.style.setProperty('--f', clamp((sh - i * 25) / 25, 0, 1) * 100 + '%'); n.style.setProperty('--g', clamp((o.gs - i * 25) / 25, 0, 1) * 100 + '%'); }); o.n.classList.toggle('low', on && hp < 45 && sh <= 0); o.n.classList.toggle('out', !on); if (cracked) { o.n.classList.remove('crk'); void o.n.offsetWidth; o.n.classList.add('crk'); }
    }
  }
  // 自己被打中：血条晃一下；护甲碎了闪一下
  flinch(e) { if (!this.fire) return; const b = this.hpbox, S = App.S; if (!S.hurtFx) return; for (const c of ['hit', 'crk']) b.classList.remove(c); void b.offsetWidth; b.classList.add(e.broke ? 'crk' : 'hit'); }
  // MB 和蹬墙跳的文字：可以按的时候显示按哪个键，按早了说一声。圆圈和括号画在画面里
  boost(g) {
    const S = App.S, m = App.fx.mb, left = g.pulling, tech = g.sc.tech, able = S.mbUi !== 2 && (S.mb !== 'off' || m?.wall || this.wbOn || tech === 'sg' || tech === 'fat'), near = able && (this.wbOn || tech === 'fat') && !m && !(left > 0) ? g.closing : null;
    const st = !able ? '' : m ? (m.k === 'early' ? 'early' : m.k === 'late' ? (this.mbOn ? 'late' : '') : m.k === 'bad' ? '' : m.wall ? 'wok' : 'ok') : (S.mb !== 'off' || tech === 'sg') && left > 0 && left <= MANTLE.win ? (tech === 'sg' ? 'sg' : 'go') : near && near.left < .4 ? 'wall' : '', on = st && (S.mbUi === 0 || st === 'early' || st === 'late');
    if (on && this.mbK !== st) { this.mbK = st; this.mbx.replaceChildren(...(st === 'early' ? [$t('按早了！')] : st === 'late' ? [$t('按晚了！')] : st === 'wall' ? [$t('碰到墙就按'), App.input.jumpHint] : st === 'wok' ? [App.input.jumpHint, $t('蹬墙')] : st === 'sg' ? [App.input.jumpHint, App.input.hintOf('crouch')] : [App.input.mbHint, $t('加速')]).filter(Boolean)); } if (on) this.mbx.style.opacity = m ? 1 - smooth(.45, 1, Math.max(0, m.t)) : 1; this.show('mbx', !!on);
  }
  // 被天榜猎杀击倒的那两秒多：别的都收起来，只留它的名字、它还剩多少血、还要躺多久
  lying(on, left, say) { $('hud').classList.toggle('lying', on); this.om.hidden = !on; this.om.classList.remove('win'); if (!on) return; this.quip(''); const [b, p, , q] = this.om.children; q.textContent = say ? $t(BARBS[say][0]) : ''; q.hidden = !say; b.textContent = $t(RANKS.at(-1).n); p.textContent = $t`把你击倒了，它还剩 ${left} 血`; this.show('msg', false); this.msgT = 0; }
  // 他被你打倒的时候说的话，小一点，写在下面
  quip(say, me) { clearTimeout(this.sqT); this.sq.hidden = !say; if (!say) return; this.sq.classList.toggle('me', !!me); this.sq.replaceChildren(el('b', '', me ? $t('你') : $t(RANKS.at(-1).n)), el('q', '', $t(wordsOf(say)))); this.sqT = setTimeout(() => { this.sq.hidden = true; }, 2600); }
  // 对话：处决短片里两句都留在画面下面，平时只是一行小字
  talk(e) { if (!e.fin) return this.quip(e.say, e.who === 'me'); this.om.children[3].append(el('span', e.who, el('small', '', e.who === 'me' ? $t('你') : $t(RANKS.at(-1).n)), $t(wordsOf(e.say)))); }
  // 你把天榜打倒了：名字换成你的
  beaten(e) { $('hud').classList.add('lying'); this.om.hidden = false; this.om.classList.add('win'); this.quip(''); const I = App.input, [b, p, , q] = this.om.children; q.hidden = false; q.replaceChildren(); b.textContent = $t('反杀天榜'); p.textContent = App.tp ? $t`第 ${e.n} 次打倒它，点一下屏幕跳过` : $t`第 ${e.n} 次打倒它，按 ${App.kb ? I.keyName('jump') : I.glyph(I.btnOf('jump'))} 跳过`; this.show('msg', false); this.msgT = 0; }
  // 枪架前面的提示：按哪里，换成哪一把
  atRack() {
    const q = App.stand?.hot, I = App.input, k = q ? [q.id, App.kb, App.tp, I.face, String(I.S.keys.use), I.btnOf('reload')].join() : ''; if (this.last.tk === k) return; this.last.tk = k; this.grab.hidden = !q; if (!q) return; const w = WBYID[q.id];
    this.grab.replaceChildren(App.kb ? I.cap(I.S.keys.use.length ? 'use' : 'reload') : App.tp ? el('kbd', '', tIcon('reload')) : UI.glyph(I.btnOf('reload')), el('span', '', el('b', '', $t`换成 ${$t(w.n)}`), el('small', '', $t(CLS[w.c].n))));
  }
  // 触屏：直接点这条提示也能拿
  tap(x, y) { const D = App.game?.down; if (D?.win) { if (App.touch.pick(x, y)?.id === 'pause') return false; D.tap = D.real > FINS.skip; return true; } const q = App.stand?.hot, r = !this.grab.hidden && q && this.grab.getBoundingClientRect(); if (!r || x < r.left - 10 || x > r.right + 10 || y < r.top - 8 || y > r.bottom + 8) return false; if (App.game.swapTo < 0) App.take(q.id); return true; }
  update(dt, g, run) {
    this.atRack(); if (g.down) { const T = g.down.t; this.om.style.setProperty('--k', clamp(1 - T / g.down.all, 0, 1).toFixed(3)); this.om.style.setProperty('--o', smooth(g.down.all - OMEN.out, g.down.all, T).toFixed(3)); }
    if (run.vs) { App.board.update(dt, g); this.squad.update(dt, g); this.radar.update(dt, g); } const S = App.S, st = g.st, q = g.gun, sp = run.spec, sc = SCORE[sp.score]; this.t += dt; if (this.t > 1.5 && !this.told && App.sfx.muted && S.vol) { this.told = true; this.message($t('没有声音的话，用鼠标点一下画面'), 4500); }
    if (this.countT > 0 && (this.countT -= dt) <= 0) this.show('count', false); if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.show('msg', false); if (this.clipT > 0 && (this.clipT -= dt) <= 0) this.show('clip', false);
    // 时间与分数
    const tm = sp.time ? g.left : g.elapsed, m = Math.floor(tm / 60); this.set('time', sp.time && tm < 10 ? tm.toFixed(1) : `${m}:${String(Math.floor(sp.time ? Math.ceil(tm) % 60 : tm % 60)).padStart(2, '0')}`); if (sp.time && Math.ceil(tm) % 60 === 0 && tm % 60 > 0) this.set('time', `${Math.ceil(tm / 60)}:00`); this.time.classList.toggle('low', !!sp.time && tm < 5 && g.count <= 0);
    const v = sp.score === 'time' ? `${st.kills} / ${sp.goal}` : g.score(); if (this.last.v !== v) { this.last.v = v; this.set('score', sc.pct ? `${v}%` : String(v)); this.set('unit', sp.score === 'time' ? $t('已打掉') : $t(sc.u, v)); }
    const pc = (a, b) => (b ? Math.round(100 * a / b) + '%' : '—'); if (this.mbOn) { const q = st.mb; this.set('l1', $t`成功率 ${pc(q.ok, q.n)}`); this.set('l2', $t`按早 ${q.early}，按晚 ${q.late}，没按 ${q.miss}`); } else if (this.wbOn) { const q = st.wb; this.set('l1', $t`成功率 ${pc(q.ok, q.n + q.early)}`); this.set('l2', $t`按早 ${q.early}，太低 ${q.low}，太高 ${q.high}，没松前推 ${q.held}`); } else if (this.J?.d.unit) { const J = this.J; this.set('l1', $t`成功率 ${pc(J.ok, J.n)}`); this.set('l2', $t`连续 ${J.row} 次，最多 ${J.top} 次`); } else { this.set('l1', $t`命中率 ${pc(st.hits, st.shots)}`); this.set('l2', $t`准星停留 ${pc(st.onT, st.aimT)}`); } this.boost(g); this.teach(g, run); const off = run.id === 'sway' ? Beat.sums(g.beat.sum).off : null; this.set('l3', this.J?.d.unit ? (this.J.ok ? $t`最好 ${techSay(this.J.d, this.J.best)}` : '') : this.wbOn ? (st.wb.top ? $t`最高弹到 ${(st.wb.top / M).toFixed(1)} 米` : '') : this.mbOn ? $t`命中率 ${pc(st.hits, st.shots)}` : off != null ? offText(off) : st.errN > 20 ? $t`平均偏差 ${(st.err / st.errN).toFixed(1)}°` : '');
    // 枪
    if (!this.tp) this.set('ammo', String(q.ammo)); this.set('mag', `/ ${q.magMax}`); this.ammo.classList.toggle('low', q.ammo <= q.magMax * .25); this.set('wpn', g.away ? (S.heir === 'none' ? $t('武器已收起') : $t(HID[S.heir].n)) : $t(q.w.s) + ' · ' + $t(q.optic.s)); const o = g.slots[1 - g.cur]; this.set('alt', o ? $t(o.w.s) : ''); const rt = q.reloading ? clamp(q.t / q.dur, 0, 1) : 0, rw = Math.round(rt * 100); if (this.last.rw !== rw) { this.last.rw = rw; this.bar.style.width = rw + '%'; }
    if (this.bosses.length) this.life(dt); if (this.vs1) this.tally(st.kills, st.deaths);
    // 当前灵敏度
    if (this.tp) { /* 触屏的灵敏度在暂停里看，画面上地方要留给按钮 */ } else if (this.kb) { this.set('sn', $t`鼠标 ${decText(S.mouse)}`); this.set('sd', $t`${$t(q.optic.s)} 开镜 ${decText(mouseMul(S, q.optic))}`); if ((this.sT += dt) > .066) { this.sT = 0; this.set('sp', $t`速度 ${(Math.hypot(g.pl.vx, g.pl.vz) / M).toFixed(1)} 米/秒`); } } else { this.set('sn', $r(sensName(S, q.optic))); this.set('sd', $t`${$t(q.optic.s)} 开镜 ${Math.round(g.sens.ads[0])}°/秒`); }
    if (this.fire) {
      const p = g.pl, w = Math.round(clamp(p.hp, 0, 100)), n = this.sh.children.length, s = Math.round(p.sh), go = p.hurtT > .3 ? dt * 170 : 0, seg = (v, i) => clamp((v - i * 25) / 25, 0, 1) * 100 + '%'; this.gh = Math.max(w, this.gh - go); this.gs = Math.max(s, this.gs - go); const a = Math.round(this.gh), b = Math.round(this.gs);
      if (this.last.hw !== w) { this.last.hw = w; this.hp.style.width = w + '%'; this.hpbox.classList.toggle('low', w <= 45); } if (this.last.gh !== a) { this.last.gh = a; this.hp.parentNode.style.setProperty('--g', a + '%'); }
      if (this.last.sw !== s || this.last.gs !== b) { this.last.sw = s; this.last.gs = b; for (let i = 0; i < n; i++) { const q = this.sh.children[i].style; q.setProperty('--f', seg(p.sh, i)); q.setProperty('--g', seg(this.gs, i)); } }
    }
    // 摇杆小图一秒画 60 次就够了，高帧率时省点时间
    if (S.showStick && !this.kb && !this.tp && (this.sT += dt) > .0155) { this.sT %= .0155; this.sticks(g); } if (this.guide) this.recoil(g); if (this.eye && !this.J) this.rhythm(g); else this.show('beat', false);
    if (this.pfS !== S.perf) { this.pfS = S.perf; this.pfm.hidden = !S.perf; this.pf1.hidden = this.pfc.hidden = S.perf !== 2; this.useN = -1; for (const n of [1, 2]) $('hud').classList.toggle('pf' + n, S.perf === n); } if (S.perf && this.useN !== App.probe.no) this.usage(); if (S.perf === 2 && (this.pfT = (this.pfT || 0) - dt) <= 0) { this.pfT = .1; this.perf(); }
    if ((S.showFps && App.pace.fps) || S.showHz) { const M = S.showHz && !this.tp && App.rate[this.kb ? 'mouse' : 'pad'], hz = M && M.hz ? (this.kb ? $t`鼠标 ${Math.round(M.hz)} Hz` : $t`手柄 ${Math.round(M.hz)} Hz`) : ''; this.set('fps', [S.showFps && App.pace.fps ? (App.pace.lv ? $t`${App.pace.fps} 帧 · 清晰度 ${Math.round(App.pace.q * 100)}%` : $t`${App.pace.fps} 帧`) : '', hz].filter(Boolean).join(' · ')); }
  }
  // 占用率：现在的百分比，下面是最近一分钟的曲线，半秒动一下
  usage() { const P = App.probe, v = P.v, [p, c] = this.pfu.children, pc = x => (x == null ? '—' : Math.round(x * 100) + '%'); this.useN = P.no; p.children[1].textContent = 'CPU ' + pc(v.cpu); p.children[3].textContent = $t`显卡 ${pc(v.gpu)}`; drawUse(c, P.hist, 150, 40); }
  // 详细的性能：几行数字，加一条最近一百来帧的曲线。白的是 CPU，黄的是显卡，横线是显示器一次刷新的时间
  perf() {
    const P = App.probe, v = P.v, f = (x, n = 1) => (x == null ? '—' : x.toFixed(n)), pc = x => (x == null ? '—' : Math.round(x * 100) + '%'), h = mb(v.heap), g = mb(App.R.vram?.()); this.set('pf1', [$t`最慢的 1% 有 ${v.low ? Math.round(v.low) : '—'} 帧`, $t`CPU ${f(v.cms)} 毫秒 ${pc(v.cpu)}`, $t`显卡 ${f(v.gms)} 毫秒 ${pc(v.gpu)}`, $t`内存 ${(h || 0) + (g || 0)} MB`].join('\n'));
    const c = this.pfc, w = 120, H = 34, x = c.getContext('2d'); if (c.width !== w) { c.width = w; c.height = H; } x.clearRect(0, 0, w, H); const T = 1000 / (App.pace.hz || 60), k = H / (T * 1.6), L = P.past; x.fillStyle = 'rgba(243,239,232,.75)'; L.forEach(([a], i) => { const y = Math.min(H, a * k); x.fillRect(w - L.length + i, H - y, 1, y); }); x.fillStyle = 'rgba(255,196,77,.8)'; L.forEach(([a, b], i) => { const y = Math.min(H, a * k), z = Math.min(H - y, b * k); x.fillRect(w - L.length + i, H - y - z, 1, z); }); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(0, H - T * k, w, 1);
  }
  // 两个摇杆的位置、死角和转速
  sticks(g) {
    const c = this.stick, k = Math.min(2, devicePixelRatio || 1) * clamp(innerHeight / 900, .75, 1.6), W = 168, H = 92; if (c.width !== Math.round(W * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); c.style.width = W * clamp(innerHeight / 900, .75, 1.6) + 'px'; } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); const i = App.input.out, R = 32;
    const one = (cx, sx, sy, dz, live, t) => { x.fillStyle = 'rgba(20,21,24,.55)'; x.beginPath(); x.arc(cx, 38, R + 4, 0, TAU); x.fill(); x.strokeStyle = 'rgba(243,239,232,.55)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, 38, R, 0, TAU); x.stroke(); if (dz > .01) { x.fillStyle = 'rgba(243,239,232,.16)'; x.beginPath(); x.arc(cx, 38, R * dz, 0, TAU); x.fill(); } const m = Math.hypot(sx, sy), f = m > 1 ? 1 / m : 1; x.strokeStyle = live ? '#ff6a5c' : 'rgba(243,239,232,.5)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx, 38); x.lineTo(cx + sx * f * R, 38 - sy * f * R); x.stroke(); x.fillStyle = live ? '#ff6a5c' : '#f3efe8'; x.beginPath(); x.arc(cx + sx * f * R, 38 - sy * f * R, 5, 0, TAU); x.fill(); x.fillStyle = '#f3efe8'; x.font = '600 13px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText(t, cx, 88); };
    const l = g.look, dz = g.sens.dz; one(40, i.lx, i.ly, DZ_MOVE[App.S.dzMove].v, false, `${Math.round(Math.hypot(g.pl.vx, g.pl.vz) / M * 10) / 10} m/s`); one(124, i.rx, i.ry, dz, l.t > 0, `${Math.round(Math.hypot(l.yaw, l.pitch))}°/s`);
  }
  // 节奏条：白线是现在打到哪了，亮着的一格就是该走的方向
  rhythm(g) {
    const b = g.beat, L = b.L, on = !!L && !g.away && g.swapTo < 0 && !g.gun.reloading; this.show('beat', on); if (!on) return;
    if (this.barOf !== L || this.barKb !== this.kb) { this.barOf = L; this.barKb = this.kb; this.bars = beatBar(L, this.kb && App.input); this.beat.replaceChildren(this.bars, this.bp = el('i', 'bp')); this.bk = -1; } if (this.bk !== b.k) { this.bk = b.k; [...this.bars.children].forEach((c, i) => c.classList.toggle('on', i === b.k)); }
    this.bp.style.transform = `translateX(${(100 * Math.min(1, b.t / L.at(-1)[2])).toFixed(2)}%)`;
  }
  // 压枪引导：线是不压枪时弹着会走的路，蓝色一段往左偏、黄色一段往右偏；红箭头是接下来该把摇杆往哪推
  recoil(g) {
    const q = g.gun, r = q.rec; const key = q.w.id + q.lvl; if (this.pathKey !== key) { this.pathKey = key; this.path = recoilPath(q.w, q.lvl, Math.min(q.magMax, 40)); this.ri = -1; } const i = Math.min(g.recoil.since > r.hold + r.fade ? 0 : g.recoil.i, this.path.length - 1); if (i === this.ri) return; this.ri = i;
    const c = this.rcv, k = devicePixelRatio || 1, W = 170, H = 210; if (c.width !== W * k) { c.width = W * k; c.height = H * k; c.style.width = W + 'px'; c.style.height = H + 'px'; } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); const P = this.path, xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys, 1), s = Math.min((W - 44) / Math.max(x1 - x0, 2), (H - 34) / y1), X = v => W / 2 + (v - (x0 + x1) / 2) * s, Y = v => H - 16 - v * s;
    x.lineCap = 'round'; x.lineWidth = 2.6; for (let j = 1; j < P.length; j++) { const d = swayAt(q.w, j); x.strokeStyle = d ? (d > 0 ? '#5ab0ff' : '#ffcf33') : 'rgba(243,239,232,.45)'; x.beginPath(); x.moveTo(X(P[j - 1][0]), Y(P[j - 1][1])); x.lineTo(X(P[j][0]), Y(P[j][1])); x.stroke(); } P.forEach((p, j) => { x.fillStyle = j < i ? 'rgba(243,239,232,.4)' : '#f3efe8'; x.beginPath(); x.arc(X(p[0]), Y(p[1]), j === i ? 0 : 2.4, 0, TAU); x.fill(); }); x.fillStyle = '#ff4a36'; x.beginPath(); x.arc(X(P[i][0]), Y(P[i][1]), 5.5, 0, TAU); x.fill();
    const n = P[Math.min(P.length - 1, i + 4)], dx = -(n[0] - P[i][0]), dy = -(n[1] - P[i][1]), l = Math.hypot(dx, dy); this.pull = l > .05 ? [dx / l, dy / l, l] : null; const ways = [$t('上'), $t('右上'), $t('右'), $t('右下'), $t('下'), $t('左下'), $t('左'), $t('左上')]; this.set('rt', this.pull ? $t`第 ${i + 1} 发，往${ways[Math.round(((Math.atan2(dx, dy) / DEG + 360) % 360) / 45) % 8]}压` : $t('稳住'));
  }
}
