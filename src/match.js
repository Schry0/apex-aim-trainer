// ───────────────────────── 联机对战的界面：“对战”页、大厅、对局里的比分和战绩、打完的结果 ─────────────────────────
const WEBSITE = 'https://schry0.github.io/apex-aim-trainer/', DEVN = { pad: '手柄', kb: '键鼠', touch: '触屏' }, WHY = { none: '没有找到这个房间。核对一下房间码，再问问开房间的人是不是还开着网页。', nat: '找到了房间，但是两台电脑连不上。换一个人开房间，或者有一方换成手机热点再试。开着 VPN 的先关掉。', off: '连不上帮忙找房间的服务。看看网络，过一会儿再试。', old: '两边的版本不一样。都刷新一下网页再试。', full: '房间满了。', stop: '', lost: '和主机的连接断了。', closed: '主机关掉了房间。', kick: '你被请出了房间。' };
// 能不能联机：有的窗口（比如聊天旁边的预览）不让网页往外连
const canLink = () => typeof RTCPeerConnection === 'function' && !!globalThis.crypto?.subtle && !/claude/.test(location.hostname);
const arenaOf = id => ARENAS.find(m => m.id === id) || App.maps3.find(m => m.id === id) || ARENAS[0];
const teamName = (R, t) => (t === R.mine?.team ? $t('我方') : $t('对方'));

const Match = {
  room: null, maps3: [], net: {}, lastSet: null,
  // 同一个房间里总用同一个编号：掉线了、刷新了再进来，战绩还在。换一个房间就换一个编号
  seat(code) { let r = disk.get('r'); if (r?.code !== code || typeof r.id !== 'string') disk.set('r', r = { code, id: shortId(12) }); return r.id; },
  // 开房间、进房间时报上自己的情况
  hi(code) { return { name: this.S.nick, uid: code ? this.seat(code) : shortId(12), dev: this.kb ? 'kb' : this.tp ? 'touch' : 'pad', body: this.S.me }; },
  openRoom() { this.sfx.wake(); const s = cleanSet(this.lastSet || {}), m = arenaOf(s.map); s.map = m.id; this.sit(Room.open(this.hi(), s, m, this.net)); this.render(); },
  async joinRoom(text) {
    this.sfx.wake(); const code = cleanCode(text); if (!code) return UI.toast($t('房间码是六个字母或数字')); if (this.room || this.knocking) return; const say = el('p', '', $t('正在找房间…')), D = UI.dialog($t`加入房间 ${code}`, say, [{ n: $t('取消'), f: () => { q.stop = true; q.k?.stop(); } }]), q = this.knocking = {};
    try { const o = { ...this.net }, R = await Room.join(this.hi(code), code, { ...o, knock: q.k = Object.assign(new Knock(code, o), { onFound: () => { say.textContent = $t('找到了，正在连…'); } }) }); if (q.stop) { R.close(); return; } D.shut(); this.invite = ''; this.sit(R); if (this.titled) this.toMenu(); this.tab('vs'); } catch (e) { D.shut(); const w = WHY[e?.message]; if (w) UI.dialog($t('没进去'), el('p', '', $t(w)), [{ n: $t('再试一次'), k: 'pri', f: () => this.joinRoom(code) }, { n: $t('关闭#窗口') }]); } finally { this.knocking = null; }
  },
  // 一个人进去看看地图：不找人，也不计分
  tour(m) { if (this.room) return; this.sfx.wake(); const R = Room.open(this.hi(), { ...SET0, rule: 'tdm', time: 0 }, m, { door: { up: 1, close() {} } }); R.solo = true; this.sit(R); queueMicrotask(() => R.say({ k: 'go' })); },
  sit(R) {
    this.room = R; const T = this.T; R.load = () => ({ w1: T.weapon, w2: T.weapon2, o1: T.optic, o2: T.optic2 }); R.onChange = () => this.onRoom?.(); R.onSay = m => this.heard(m); R.onEnd = why => this.unsit(why); if (!R.host) try { history.replaceState(history.state, '', '#room=' + R.code); } catch { /* 沙盒里改不了地址 */ }
  },
  unsit(why) { const R = this.room; if (!R) return; this.room = null; if (!R.host) try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* 无妨 */ } if (this.game?.net) this.quit(true); if (this.page === 'vs' && this.mode === 'menu') this.render(); else this.tab('vs'); if (WHY[why]) UI.toast($t(WHY[why]), 5000); },
  leaveRoom(then) { const R = this.room; if (!R) return; const go = () => { R.onEnd = () => {}; this.unsit(''); R.close(); then?.(); }; if (R.host && R.P.size > 1) UI.dialog($t('关掉房间？'), el('p', '', $t('你是主机，关掉以后所有人都会退出。')), [{ n: $t('关掉房间'), k: 'pri', f: go }, { n: $t('取消') }]); else go(); },
  saveMaps() { disk.set('v', this.maps3); },
  // 点了朋友发来的链接：问一下名字就进去
  invited(code) { const S = this.S, D = UI.dialog($t('朋友邀请你对战'), el('div', '', el('p', '', $t`房间 ${code}`), el('div', 'rows', UI.field($t('你的名字'), { k: 'nick2', max: 12, ph: $t('最多 12 个字'), get: () => S.nick, set: v => { S.nick = v; this.store.saveS(); } }))), [{ n: $t('加入'), k: 'pri', f: () => this.joinRoom(code) }, { n: $t('先不去') }]); return D; },
  // 邀请链接：在公开网站上就用现在的地址，在别的地方用公开网站的
  link() { const o = /^https?:/.test(location.protocol) && canLink() ? location.origin + location.pathname : WEBSITE; return o + '#room=' + this.room.code; },
  async copy(t, ok) { try { await navigator.clipboard.writeText(t); UI.toast(ok); } catch { UI.dialog($t('复制不了，手动选中复制'), el('p', 'code', t), [{ n: $t('关闭#窗口') }]); } },
  // 裁判说话了
  heard(m) {
    if (m.k === 'start') this.fight(); else if (m.k === 'lobby') { if (this.game?.net) this.quit(); else this.onRoom?.(true); } else if (m.k === 'over') this.fought(); this.board?.hear(m);
  },
  fight() { const R = this.room, I = this.input, T = this.T; if (this.game) this.quit(true); if (!I.pad && !this.tp && I.dev !== 'kb') { this.kbOk = true; I.dev = 'kb'; } if (this.titled) this.toMenu(); this.begin({ id: 'vs', spec: { ...SPEC0, name: R.map.name, time: 0, goal: 0, score: 'kill', groups: [] }, name: R.map.name, title: `${R.set.n}v${R.set.n} · ${$t(R.map.name)}`, desc: '', cfg: '', key: '', back: 'vs', vs: true, T0: { ...T } }); },
  // 打完：先停一下看谁赢了，再给战绩
  fought() { const R = this.room; if (!this.game?.net) return; this.board?.end(R.win); clearTimeout(this.after); this.after = setTimeout(() => { if (this.room !== R || !this.game?.net || R.st !== 'end') return; this.mode = 'result'; this.meter(); this.input.playing = false; document.body.classList.remove('playing'); this.unlock(); UI.close($('panel')); $('hud').hidden = true; this.touch.show(false); this.gyro.stop(); this.ease(); Panels.fought(); this.hint(); }, 1900); },
  // 对战不会因为打开菜单就停：人站在原地，别人照样动
  idle(dt) { const g = this.game; g.update(dt, { ...NOINP, pad: true }); this.flushEvents(); this.vm.update(dt, g, 0, 0); this.fx.update(dt, g); this.hud.update(dt, g, this.run); },
};

// ── 对局里：上面是比分和时间，右上角谁打倒了谁，队友头上有名字，按住 Tab 看战绩 ──
class Board {
  constructor(root) { const T = (k, tag = 'div') => (this[k] = el(tag, 'v-' + k)); this.bar = el('div', 'v-bar', T('a', 'b'), el('div', 'v-mid', T('clock', 'b'), T('goal', 'span')), T('b', 'b')); this.root = el('div', 'h-vs', this.bar, T('feed'), T('names'), T('dead'), T('list'), T('big', 'b')); root.append(this.root); this.last = {}; this.tags = new Map(); }
  start() { this.last = {}; this.feed.replaceChildren(); this.names.replaceChildren(); this.tags.clear(); this.big.hidden = this.list.hidden = this.dead.hidden = true; this.pin = false; }
  set(k, v) { if (this.last[k] !== v) { this.last[k] = v; this[k].textContent = v; } }
  say(t, ms = 1500) { this.big.textContent = t; this.big.hidden = !t; clearTimeout(this.bt); this.bt = setTimeout(() => { this.big.hidden = true; }, ms); }
  hear(m) { const R = App.room; if (!R?.mine) return; if (m.k === 'won') this.say(m.t < 0 ? $t('这回合平手') : m.t === R.mine.team ? $t('这回合赢了') : $t('这回合输了'), 2600); else if (m.k === 'round' && m.no > 1) this.say($t`第 ${m.no} 回合`, 1400); else if (m.k === 'kill') this.news(); }
  // 触屏没有 Tab 键：点一下上面的比分看战绩，再点一下收起来
  tap(x, y) { if (!App.game?.net) return false; const r = this.bar.getBoundingClientRect(); if (y > r.bottom + 12 || x < r.left - 12 || x > r.right + 12) return false; this.pin = !this.pin; return true; }
  end(t) { this.say(t < 0 ? $t('平手') : t === App.room.mine?.team ? $t('胜利') : $t('失败'), 3000); }
  // 谁打倒了谁
  news() { const R = App.room, me = R.mine?.team; this.feed.replaceChildren(...R.feed.map(f => el('p', f.me ? 'me' : '', el('b', f.at === me ? 'us' : 'em', f.a), el('span', '', f.w === 'fist' ? $t('拳头') : $t(WBYID[f.w]?.s || '')), f.h && el('i', 'hs', ''), el('b', f.bt === me ? 'us' : 'em', f.b)))); this.fT = 6; }
  table(R) {
    const me = R.mine?.team ?? 0; return el('div', 'v-tab', [me, 1 - me].map(t => el('table', t === me ? 'us' : 'em', el('caption', '', el('span', '', teamName(R, t)), el('b', '', String(R.score[t]))), el('tr', '', [$t('名字'), $t('击倒#战绩'), $t('倒下'), $t('助攻'), $t('伤害#战绩'), $t('延迟')].map(x => el('th', '', x))), R.side(t).map(p => el('tr', p.id === R.me ? 'me' : '', el('td', '', p.name), [p.k, p.d, p.a, p.dmg, p.id ? p.ping : '—'].map(v => el('td', '', String(v))))))));
  }
  update(dt, g) {
    const R = App.room; if (!R?.mine) return; const me = R.mine.team, c = R.clock, D = g.dead, tdm = R.set.rule === 'tdm', I = App.input; this.set('a', String(R.score[me])); this.set('b', String(R.score[1 - me])); this.set('clock', R.set.time ? `${Math.floor(Math.ceil(c) / 60)}:${String(Math.ceil(c) % 60).padStart(2, '0')}` : $t(RULES.find(x => x.id === R.set.rule).n)); this.set('goal', tdm ? $t`先到 ${R.set.goal}` : $t`先赢 ${R.set.goal} 回合`);
    if (this.fT > 0 && (this.fT -= dt) <= 0) { R.feed.length = 0; this.feed.replaceChildren(); }
    // 倒下了：被谁打倒的，还有几秒重生
    const show = this.pin || I.keys.has('Tab') || (I.dev === 'pad' && !!I.on[8]); this.dead.hidden = !D || R.st === 'end' || (show && (App.tp || innerHeight < 560 || innerWidth < 600)); if (D) { const k = R.P.get(D.by), t = D.by == null ? $t('等着进场') : D.w === 'fist' || !WBYID[D.w] ? $t`${k?.name || '?'} 一拳打倒了你` : $t`${k?.name || '?'} 用 ${$t(WBYID[D.w].s)} 打倒了你`, s = tdm && D.by != null ? Math.max(0, Math.ceil(VS.again - D.t)) : 0; this.set('dead', g.hide ? $t`在看 ${g.hide.name}` : s ? t + ' · ' + $t`${s} 秒后重生` : t); }
    if (show !== !this.list.hidden) this.list.hidden = !show; if (show && (this.lt = (this.lt || 0) - dt) <= 0) { this.lt = .4; this.list.replaceChildren(this.table(R)); } if (!show) this.lt = 0;
    // 队友的名字
    const seen = new Set(), k = App.dots * App.pace.q, [ox, oy] = App.inset; for (const t of g.mates) { if (!t.alive || t === g.hide) continue; const p = App.R.project(t.x, t.y + (82 - 25 * t.crouch) * t.b.h, t.z); if (!p) continue; seen.add(t.pid); let n = this.tags.get(t.pid); if (!n) { n = el('div', 'v-tag', el('span', ''), el('i', '', el('b', ''))); this.tags.set(t.pid, n); this.names.append(n); } if (n.name !== t.name) { n.name = t.name; n.firstChild.textContent = t.name; } const w = Math.round(100 * (t.hp + t.sh) / (100 + t.shMax)); if (n.w !== w) { n.w = w; n.lastChild.firstChild.style.width = w + '%'; } n.style.transform = `translate(${(p[0] / k).toFixed(1)}px, ${(p[1] / k).toFixed(1)}px) translate(-50%, -100%)`; n.hidden = false; }
    for (const [id, n] of this.tags) if (!seen.has(id)) n.hidden = true;
  }
}

// ── “对战”页 ──
Object.assign(Pages, {
  vs(p) {
    const S = App.S, R = App.room; App.showGun(false); if (R) return this.lobby(p, R); p.className = 'page two vsp'; const save = () => App.store.saveS(), join = () => App.joinRoom(App.invite), ok = canLink(), f = UI.field($t('房间码'), { k: 'code', max: 12, get: () => App.invite || '', set: v => { App.invite = v; } }), ip = f.querySelector('input'); ip.classList.add('big'); ip.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); join(); } });
    p.append(el('div', 'opts', el('div', 'hd', el('h2', '', $t('联机对战')), el('p', '', $t('一个人开房间当主机，其他人用房间码进来，1 对 1 到 5 对 5。不用登录，也不用租服务器。'))), !ok && el('p', 'in bad', $t('这个窗口不能联机。到公开网站上玩：'), ' ', Object.assign(el('a', '', WEBSITE), { href: WEBSITE, target: '_blank', rel: 'noopener' })),
      el('div', 'rows', UI.field($t('你的名字'), { k: 'nick', max: 12, ph: $t('最多 12 个字'), get: () => S.nick, set: v => { S.nick = v; save(); } })), el('h3', '', $t('开房间')), el('div', 'pre', UI.btn($t('开房间'), () => App.openRoom(), 'pri', { k: 'open', off: !ok })), el('h3', '', $t('加入朋友的房间')), el('div', 'rows', f), el('div', 'pre', UI.btn($t('加入'), join, '', { k: 'join', off: !ok })), this.kit3()),
    el('aside', 'side', el('h3', '', $t('怎么玩')), el('ol', 'how2', [$t('一个人点“开房间”，把邀请链接发给朋友。电脑好、网快的那个人来开。'), $t('朋友点开链接就进来了，也可以在这里填房间码。'), $t('人到齐了，主机点“开始”。打到一半也能进来。'), $t('对局里按住 Tab 看战绩，手柄按住视图键，触屏点一下上面的比分。'), $t('开房间的人别关网页，关了房间就没了。')].map(t => el('li', '', t))), el('h3', '', $t('要知道的')), el('ul', 'how2', [$t('对局的数据在你们的电脑之间直接传，延迟就是两家之间的网络延迟。'), $t('找房间的那一下，要借公共的免费服务传一张加了密的纸条。'), $t('直接连要让对方知道你的网络地址，只和认识的人玩。'), $t('手柄、键鼠、触屏能一起玩，各用各的灵敏度和辅助瞄准。')].map(t => el('li', '', t))))); UI.sync();
  },
  // 自己做的地图：导入、删除
  kit3() {
    const one = m => el('div', 'row fx', el('span', 'lb', $t(m.name)), el('span', 'mb', UI.btn($t('进去逛逛'), () => App.tour(m), 'sm', { k: 'tour:' + m.id }), !ARENAS.includes(m) && UI.btn($t('删除'), () => { App.maps3 = App.maps3.filter(q => q.id !== m.id); App.saveMaps(); App.render(true); }, 'sm', { k: 'mapx:' + m.id })));
    return el('div', '', el('h3', '', $t('地图')), el('div', 'rows', [...ARENAS, ...App.maps3].map(one)), el('div', 'pre', UI.btn($t('导入地图文件'), () => Pages.mapFile(), 'sm', { k: 'mapin' })), el('p', 'say', $t('地图可以自己写，也可以让 AI 写，提示词和检查工具在 GitHub 的 kit/map 文件夹里。')));
  },
  mapFile() {
    let res = null; const out = el('div', 'fit'), ta = el('textarea', 'f'), cv = el('canvas', 'mapv'), go = UI.btn($t('加进来'), () => { if (!res) return; const id = 'my' + shortHash(JSON.stringify(res)); App.maps3 = [...App.maps3.filter(m => m.id !== id), { id, ...res }].slice(-12); App.saveMaps(); D.shut(); App.render(true); UI.toast($t`“${$t(res.name)}”加进来了`); }, 'pri', { off: true }), look = UI.btn($t('先进去逛逛'), () => { if (!res) return; const m = { id: 'try', ...res }; D.shut(); App.tour(m); }, '', { off: true, k: 'try' }), see = () => { const { map, bad, note } = ta.value.trim() ? vetArena(ta.value) : { bad: [], note: [] }; res = map && !bad.length ? map : null; go.disabled = look.disabled = !res; cv.hidden = !map; out.replaceChildren(...(map ? [el('p', bad.length ? 'bad' : 'ok', bad.length ? $t`有 ${bad.length} 处要改：` : $t`“${$t(map.name)}”，${fullArena(map).length} 个箱子，能用`)] : bad.length ? [el('p', 'bad', $t('装不上：'))] : []), el('ul', '', [...bad, ...note].slice(0, 12).map(t => el('li', '', t)))); if (map) requestAnimationFrame(() => drawArena(cv, map)); };
    ta.rows = 6; ta.placeholder = $t('把地图文件的内容粘贴到这里'); ta.setAttribute('aria-label', $t('地图文件的内容')); ta.oninput = see; const pick = el('input'); pick.type = 'file'; pick.accept = '.json,.txt,application/json'; pick.hidden = true; pick.onchange = async () => { const f = pick.files[0]; if (!f) return; if (f.size > AR.text) return UI.toast($t('文件太大了')); ta.value = await f.text(); see(); }; cv.hidden = true;
    const D = UI.dialog($t('导入地图'), el('div', '', el('div', 'pre', UI.btn($t('选择文件'), () => { App.fsKeep = performance.now(); pick.click(); }, '', { k: 'mapf' }), pick), ta, out, cv, el('div', 'pre', go, look)), [{ n: $t('关闭#窗口') }], { cls: 'wide' });
  },
  // ── 大厅 ──
  lobby(p, R) {
    const T = App.T, host = R.host, put = (k, v) => { const s = { ...R.set, [k]: v }; if (k === 'rule') s.goal = GOALS[v][1]; if (k === 'n' && v === 1 && R.set.n > 1) { s.rule = 'round'; s.goal = 5; } if (k === 'n' && v > 1 && R.set.n === 1) { s.rule = 'tdm'; s.goal = v > 3 ? 30 : 20; } App.lastSet = s; R.say({ k: 'set', set: s, map: arenaOf(s.map) }); }, of = k => ({ get: () => R.set[k], set: v => put(k, v) }), num = R.set.n;
    p.className = 'page tri vsp'; const teams = el('div', 'teams'), net = el('p', 'in'), cv = el('canvas', 'mapv'), inv = UI.btn($t('复制邀请链接'), () => App.copy(App.link(), $t('链接已复制，发给朋友')), 'pri', { k: 'link' }), go = UI.btn(host ? $t('开始') : $t('等主机开始'), () => host && R.say({ k: 'go' }), 'pri', { k: 'go', off: !host });
    const row = x => { const b = el(host && x.id !== R.me ? 'button' : 'div', 'pl' + (host && x.id !== R.me ? ' f' : '') + (x.id === R.me ? ' me' : ''), el('b', '', x.name), el('span', '', [x.id === R.me && $t('你'), x.id === 0 && $t('主机#联机'), $t(DEVN[x.dev])].filter(Boolean).join(' · ')), el('small', '', x.id ? x.ping + ' ms' : '')); if (b.tagName === 'BUTTON') { b.type = 'button'; b.dataset.k = 'pl' + x.id; b.onclick = () => UI.dialog(x.name, el('p', '', $t('要做什么？')), [{ n: $t('换到另一队'), f: () => R.say({ k: 'move', id: x.id }) }, { n: $t('请出房间'), f: () => R.kick(x.id) }, { n: $t('取消') }]); } return b; };
    let was = ''; const fill = () => { const L = [0, 1].map(t => [...R.P.values()].filter(x => x.team === t)), sig = JSON.stringify([R.set.n, L.map(l => l.map(x => [x.id, x.name, x.dev, x.ping]))]); if (sig !== was) { was = sig; const k = document.activeElement?.dataset?.k; teams.replaceChildren(...[0, 1].map(t => el('div', 'team t' + (t === (R.mine?.team ?? 0) ? 'us' : 'em'), el('h3', '', teamName(R, t) + ` ${L[t].length} / ${R.set.n}`), L[t].map(row), Array.from({ length: Math.max(0, R.set.n - L[t].length) }, () => el('div', 'pl empty', $t('空位')))))); if (k?.startsWith('pl')) UI.focus([...teams.querySelectorAll('.f')].find(e => e.dataset.k === k)); } const up = host ? R.door.up : 1; net.className = 'in' + (host && !up ? ' bad' : ''); net.textContent = !host ? $t('已经连上主机') : up ? $t('朋友现在可以进来了') : $t('正在连找房间的服务，连上之前朋友进不来…'); go.disabled = !host || R.st === 'play'; };
    const sum = el('dl', 'sum'), info = [[$t('人数'), `${num}v${num}`], [$t('地图'), $t(R.map?.name || '')], [$t('玩法'), $t(RULES.find(x => x.id === R.set.rule).n)], [$t('怎么赢'), R.set.rule === 'tdm' ? $t`先打倒 ${R.set.goal} 个` : $t`先赢 ${R.set.goal} 回合`], [$t('时间'), R.set.time ? $t`${R.set.time} 分钟` : $t('不限')], [$t('护甲'), $t(SHIELDS[R.set.shield].n)], [$t('脱战回血'), R.set.heal ? $t('开') : $t('关')], [$t('武器'), R.set.gun ? $t(WBYID[R.set.gun].n) : $t('各选各的')]]; sum.append(...info.map(([a, b]) => el('div', '', el('dt', '', a), el('dd', '', b))));
    const maps = () => [...ARENAS, ...App.maps3].map(m => ({ v: m.id, n: $t(m.name) })), rows = host ? el('div', 'rows', UI.pick($t('人数'), { k: 'n', opts: [1, 2, 3, 4, 5].map(v => ({ v, n: `${v}v${v}` })), ...of('n') }), UI.pick($t('地图'), { k: 'map', cycle: true, opts: maps, ...of('map') }), UI.pick($t('玩法'), { k: 'rule', opts: RULES.map(x => ({ v: x.id, n: $t(x.n), d: $t(x.d) })), ...of('rule') }), UI.pick(R.set.rule === 'tdm' ? $t('先打倒几个') : $t('先赢几回合'), { k: 'goal', opts: GOALS[R.set.rule].map(v => ({ v, n: String(v) })), ...of('goal') }), UI.pick($t('时间'), { k: 'time', opts: TIMES.map(v => ({ v, n: v ? $t`${v} 分钟` : $t('不限') })), ...of('time') }), UI.pick($t('护甲'), { k: 'shield', opts: SHIELDS.map((d, i) => ({ v: i, n: $t(d.n.replace('甲', '')), c: d.c })), ...of('shield') }), UI.toggle($t('脱战回血'), { k: 'heal', ...of('heal'), d: $t('5 秒没挨打就开始回血，先回血再回护甲。') }), UI.pick($t('武器'), { k: 'gun', cycle: true, opts: [{ v: '', n: $t('各选各的') }, ...WEAPONS.map(w => ({ v: w.id, n: $t(w.n) }))], ...of('gun') })) : sum;
    const mine = el('div', 'rows', !R.set.gun && [Pages.weapon($t('主武器'), 'weapon'), Pages.optic($t('瞄具'), 'weapon', 'optic', SPEC0), Pages.weapon($t('副武器'), 'weapon2'), Pages.optic($t('副武器瞄具'), 'weapon2', 'optic2', SPEC0)], UI.pick($t('我的样子'), { k: 'me', cycle: true, opts: BODIES.map(b => ({ v: b.id, n: $t(b.n) })), get: () => App.S.me, set: v => { App.S.me = v; App.store.saveS(); R.say({ k: 'me', body: v }); }, d: $t('命中范围跟着体型变，越小越难打中。') }));
    p.append(el('div', 'opts', el('div', 'hd', el('h2', 'rcode', $t('房间') + ' ', el('b', '', R.code)), net), el('div', 'pre', inv, UI.btn($t('复制房间码'), () => App.copy(R.code, $t('房间码已复制')), '', { k: 'copy' })), teams, el('div', 'pre', UI.btn($t('换到另一队'), () => R.say({ k: 'team', t: 1 - (R.mine?.team ?? 0) }), 'sm', { k: 'swap' }), UI.btn(host ? $t('关掉房间') : $t('离开房间'), () => App.leaveRoom(), 'sm', { k: 'leave' }))), el('div', 'opts', el('div', 'hd', el('h2', '', $t('这一局')), el('p', '', $t(RULES.find(x => x.id === R.set.rule).d))), rows, el('div', 'go', go)), el('aside', 'side both', el('h2', '', $t('我带什么')), mine, el('h3', '', $t('地图')), cv, el('p', 'say', $t(R.map?.about || '')))); (host && R.P.size > 1 ? go : inv).dataset.first = '';
    const key = () => JSON.stringify([R.set, R.map?.name, host, R.st === 'play']), k0 = key(); App.onRoom = all => { if (all || key() !== k0) App.render(true); else fill(); }; fill(); UI.sync(); requestAnimationFrame(() => drawArena(cv, R.map, R.mine?.team ?? 0));
  },
});
Object.assign(Panels, {
  // 对战里按暂停：对局不会停，只是把鼠标还给你
  vsPause(why) {
    const R = App.room, n = $('panel'), acts = el('div', 'acts v', UI.btn($t('继续'), () => App.resume(), 'pri'), !R.set.gun && UI.btn($t('换武器'), () => Pages.weaponGrid(App.game.cur ? 'weapon2' : 'weapon', id => { App.T[App.game.cur ? 'weapon2' : 'weapon'] = id; App.changed(); UI.toast($t('下次重生换上')); App.resume(); }), '', { k: 'gun' }), fsBtn(), R.host && !R.solo && UI.btn($t('结束这一局'), () => R.say({ k: 'lobby' }), '', { k: 'stop' }), UI.btn(R.solo ? $t('逛完了') : R.host ? $t('关掉房间') : $t('离开房间'), () => App.leaveRoom(), '', { k: 'leave' }), UI.btn($t('回到主页'), () => App.leaveRoom(() => App.home()), '', { k: 'home' })); acts.querySelector('button').dataset.first = '';
    n.className = 'panel pause'; n.replaceChildren(el('div', 'box wide', el('h2', '', why || (R.solo ? $t('已暂停') : $t('对局还在继续'))), el('p', 'sm', R.solo ? $t(R.map.name) : App.run.title + ' · ' + $t`房间 ${R.code}`), el('div', 'pp', acts, el('div', 'rows', this.quick(), Pages.autoFire(App.kb ? 'afKb' : App.tp ? 'afTp' : 'afPad'), Pages.view(), Pages.gfx(), Pages.scene())))); UI.open(n, () => App.resume());
  },
  fought() {
    const R = App.room, n = $('panel'), t = R.win, me = R.mine?.team, acts = el('div', 'acts', R.host ? UI.btn($t('再来一局'), () => R.say({ k: 'go' }), 'pri', { k: 'again' }) : el('p', 'in', $t('等主机开下一局…')), UI.btn(R.host ? $t('回到房间') : $t('先回房间'), () => (R.host ? R.say({ k: 'lobby' }) : App.quit()), '', { k: 'back' }), UI.btn(R.host ? $t('关掉房间') : $t('离开房间'), () => App.leaveRoom(), '', { k: 'leave' })); acts.querySelector('button').dataset.first = '';
    n.className = 'panel result'; n.replaceChildren(el('div', 'box wide', el('h2', '', t < 0 ? $t('平手') : t === me ? $t('胜利') : $t('失败')), el('p', 'sm', App.run?.title || ''), App.board.table(R), acts)); UI.open(n, () => (R.host ? null : App.quit()));
  },
});
