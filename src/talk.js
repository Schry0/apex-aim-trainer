// ───────────────────────── 打字：对局里按回车，房间里直接打；手柄按住方向键下，从轮盘里挑一句现成的 ─────────────────────────
// 现成的话发的是编号，每个人看到的是自己的语言。一秒能说几句、谁看得到，由裁判管（guide.js 里的 chat）。
// 别人打的字只当文字放上去，不会变成链接，也不会变成网页代码
const Talk = {
  on: false, team: false, draft: '', bar: null, add: null,
  // 从裁判那里来的一句
  hear(m) {
    const R = App.room, p = R?.P.get(m.id), me = m.id === R?.me, us = p && p.team === R.mine?.team, S = App.S; if (m.no) return UI.toast($t('说得太快了，歇一下再说')); if (!p || (!me && (S.chat === 2 || (S.chat === 1 && !us)))) return;
    const q = { n: p.name, c: me ? '#ffffff' : us ? crewOf(R.P, m.id) : '#ff8a7d', t: m.q != null ? $t(TALKS[m.q] ?? '') : String(m.t ?? ''), team: !!m.team }; (R.said ||= []).push(q); if (R.said.length > CHAT.keep) R.said.shift(); if (App.hud?.radar.on) App.hud.radar.say(q); this.add?.(q); if (!me) App.sfx.fx('key');
  },
  say(o) { const R = App.room; if (R) R.say({ k: 'chat', ...o, ...(this.team && R.set.n > 1 && { team: 1 }) }); },
  // 一行字：谁说的，说了什么
  row(q) { const b = el('b', '', q.n), p = el('p', '', q.team && el('i', '', $t('队伍#频道')), b, el('span', '', q.t)); b.style.color = q.c; return p; },
  // 输入框、发给谁、现成的话。对局里和房间里用同一套
  form(done) {
    const R = App.room, inp = el('input', 'f'), tag = el('button', 'f chat-c'), f = el('form', 'chat-f', tag, inp, el('button', 'f chat-s', $t('发送'))), name = () => { tag.textContent = this.team && R.set.n > 1 ? $t('队伍#频道') : $t('所有人#频道'); };
    inp.type = 'text'; inp.maxLength = CHAT.max; inp.autocomplete = 'off'; inp.enterKeyHint = 'send'; inp.dataset.k = 'say'; inp.setAttribute('aria-label', $t('打字')); inp.value = this.draft; inp.oninput = () => { this.draft = inp.value; }; tag.type = 'button'; tag.dataset.k = 'sayto'; tag.disabled = R.set.n < 2; tag.onclick = () => { this.team = !this.team; name(); if (done) inp.focus(); }; name();
    // 用输入法选字的时候按回车，是选字，不是发出去
    inp.onkeydown = e => { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) e.preventDefault(); else if (e.key === 'Tab' && done && R.set.n > 1) { e.preventDefault(); tag.click(); } else if (e.key === 'Escape' && done) { e.preventDefault(); done(); } };
    f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (t) this.say({ t }); this.draft = inp.value = ''; done?.(); };
    const quick = el('div', 'chat-q', TALKS.map((n, i) => { const b = el('button', 'f', $t(n)); b.type = 'button'; b.dataset.k = 'say' + i; b.onclick = () => { this.say({ q: i }); done?.(); }; return b; })); return { f, inp, quick };
  },
  // ── 对局里 ── 游戏不停，人站着不动；点一下鼠标就接着打
  open() {
    if (this.on || !App.room || App.mode !== 'play') return; const I = App.input; this.on = true; I.keys.clear(); I.khit.clear(); const { f, inp, quick } = this.form(() => this.shut()); inp.placeholder = App.tp ? $t('说点什么') : App.room.set.n > 1 ? $t('回车发送，空着按就是取消，Tab 换成只给队友看') : $t('回车发送，空着按就是取消');
    this.bar = el('div', 'chat' + (App.tp ? ' tp' : ''), f, quick); $('app').append(this.bar); inp.onblur = () => setTimeout(() => { if (this.on && !this.bar?.contains(document.activeElement)) this.shut(); }, 150); inp.focus({ preventScroll: true });
  },
  shut() { if (!this.on) return; this.on = false; const b = this.bar; this.bar = null; b?.remove(); },
  // ── 房间里 ──
  room(R) { const { f, inp, quick } = this.form(), log = el('div', 'chat-l'), put = q => { log.append(this.row(q)); while (log.children.length > CHAT.keep) log.firstChild.remove(); log.scrollTop = 1e6; }; inp.placeholder = $t('和房间里的人说点什么'); log.setAttribute('role', 'log'); (R.said || []).slice(-CHAT.keep).forEach(put); this.add = q => { if (log.isConnected) put(q); else this.add = null; }; requestAnimationFrame(() => { log.scrollTop = 1e6; }); return el('div', 'chat-r', log, f, quick); },
};
