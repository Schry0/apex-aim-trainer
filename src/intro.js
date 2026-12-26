// ───────────────────────── 开场动画：一张单独的网页（或者一段视频），关在格子里放 ─────────────────────────
// 怎么做见 kit/intro/PROMPT.txt。网页放在 sandbox 里，碰不到游戏的设置和成绩；它准备好了说 ready，放完了说 done。
// 任何键、手柄任何按钮、点一下都能跳过；太久没动静、放得太长，自己收掉
// 打开游戏时的开场是 INTRO.main，在 intro 文件夹里。外包的做好以后放进去，把名字换掉就行
const INTRO = { main: 'demo', html: 3.2e6, video: 2e7, wait: 9, own: 5, max: 45, kit: /^(stage|clips|(cast|gun|map)-[a-z0-9-]+)$/ };
const Intro = {
  on: null, pre: null, seen: false,
  // 搭一个放映的格子，先藏着。own 是打开游戏时的开场：没准备好、放不了都不吭声，直接往下走
  make(vid, own) {
    this.ear ||= (addEventListener('message', e => this.hear(e)), true); const f = el(vid ? 'video' : 'iframe'), skip = UI.btn($t('跳过'), () => this.end(false), 'sm', { k: 'skip' }), never = own && UI.btn($t('以后不放'), () => { App.S.opening = 2; App.changed(); this.end(false); }, 'sm', { k: 'never' }), box = el('div', 'intro wait', f, own && el('p', 'intro-w', $t('正在准备开场动画')), el('div', 'intro-b', never, skip));
    skip.dataset.first = ''; box.onclick = () => this.end(false); if (!vid) { f.setAttribute('sandbox', 'allow-scripts'); f.allow = 'autoplay'; f.title = $t('开场动画'); f.tabIndex = -1; } document.body.append(box); return { box, f, vid, own: !!own, len: 0, t0: 0, live: false, gone: false, line: w => w };
  },
  // 开始放。then 是收掉以后做什么：参数是真的放完了没有
  start(q, then) {
    this.end(false); this.on = q; q.then = then; q.t0 = performance.now(); q.box.classList.remove('wait'); UI.open(q.box, () => this.end(false)); q.timer = setInterval(() => this.watch(q), 250);
    if (q.vid) { q.live = true; q.box.classList.add('live'); q.f.play().catch(() => { q.f.muted = true; q.f.play().catch(() => {}); }); } else if (q.len) this.go(q);
  },
  // 音量和游戏里一个算法：滑块是 0 到 100，听起来的大小是平方
  get vol() { return clamp((App.S.vol / 100) ** 2 * 1.2, 0, 1); },
  go(q) { q.t0 = performance.now(); q.live = true; q.box.classList.add('live'); q.f.contentWindow.postMessage({ aimpex: 'go', lang: LANGS[COL].v, vol: this.vol, calm: calm.matches }, '*'); },
  hear(e) {
    const m = e.data, q = [this.on, this.pre].find(q => q && !q.vid && e.source === q.f.contentWindow); if (!q || !m || typeof m !== 'object') return;
    if (m.aimpex === 'ready' && !q.len) { q.len = clamp(+m.length || INTRO.max, 1, INTRO.max); if (q === this.on) this.go(q); } else if (m.aimpex === 'done') { if (q === this.on) this.end(true); } else if (m.aimpex === 'skip') { if (q === this.on) this.end(false); }
    else if (m.aimpex === 'bad') { if (q.own) return this.lose(q); const t = String(m.why || '').slice(0, 400), n = (Array.isArray(m.at) ? m.at : []).slice(0, 40).map(w => q.line(+w || 0)).find(w => w > 0); this.bad(n ? $t`${t}（第 ${n} 行）` : t); }
  },
  // 太久没动静、放得太长，自己收掉。切到别的标签页的时候不算
  watch(q) { if (document.hidden) { q.t0 += 250; return; } const s = (performance.now() - q.t0) / 1000, w = q.own ? INTRO.own : INTRO.wait; if (q.vid ? s <= (q.f.currentTime ? 60 : w) : s <= (q.live ? q.len + 6 : w)) return; if (q.own) this.end(false); else this.bad($t('开场动画没有动静，收掉了')); },
  // src 是 { html, line } 一张网页，或者 { url } 一段视频
  play(src, then) { const q = this.make(!!src.url); if (q.vid) Object.assign(q.f, { src: src.url, playsInline: true, volume: this.vol, onended: () => this.end(true), onerror: () => this.bad($t('这个视频放不了')) }); else { q.line = src.line; q.f.srcdoc = src.html; } this.start(q, then); },
  // ── 打开游戏时的开场 ──
  // S.opening：0 每次打开网页放一遍，1 每天第一次，2 不放。开着省流量的、点邀请链接进来的，都不放
  day: () => new Date().toDateString(),
  due() { const v = App.S.opening; return !this.seen && v < 2 && !(v && disk.get('op') === this.day()) && !navigator.connection?.saveData && !App.invite; },
  // 开始画面一出来就在后台备着，点“开始”马上能放
  prep() { if (this.pre || this.on || !this.due()) return; const q = this.pre = this.make(false, true); this.piece(INTRO.main).then(s => this.weave(s)).then(s => { if (q.gone) return; q.line = s.line; q.f.srcdoc = s.html; }).catch(() => this.lose(q)); },
  lose(q) { if (q.gone) return; if (q === this.on) return this.end(false); if (q === this.pre) this.pre = null; q.gone = true; q.box.remove(); },
  // 离开开始画面：备着没用上的收掉，正在放的停下来
  drop() { if (this.pre) this.lose(this.pre); if (this.on?.own) { this.on.then = null; this.end(true); } },
  // 从开始画面往里走的时候先放它。next 是本来要做的事，跳过就接着做；看完了留在开始画面，再按一下就进去
  open(next) { if (!this.due()) return false; this.prep(); const q = this.pre; if (!q) return false; this.pre = null; this.seen = true; disk.set('op', this.day()); if (App.S.full && !App.full) App.enter(); this.start(q, done => { if (!done) next(); }); return true; },
  // 说清楚哪里不对，能一键复制给做动画的 AI
  bad(t) { this.end(false); const p = el('textarea', 'f'); p.readOnly = true; p.rows = 3; p.value = t; p.setAttribute('aria-label', $t('出错的地方')); UI.dialog($t('开场动画放不了'), el('div', '', el('p', '', $t('把这句话发给做动画的 AI，让它改好再给你一份完整的文件。')), p), [{ n: $t('复制'), k: 'pri', keep: true, f: () => UI.copy(t, p) }, { n: $t('关闭#窗口') }]); },
  end(done) { const q = this.on; if (!q) return; this.on = null; q.gone = true; clearInterval(q.timer); UI.close(q.box); q.box.remove(); q.then?.(done); },
  // 包里的东西：引擎、白模、例子，在 intro 文件夹里，用到哪个才下哪个
  piece(n) { const G = this.got ||= new Map(); if (G.has(n)) return G.get(n); window.AIMPEX_INTRO ||= (n, s) => { (this.text ||= {})[n] = s; }; const p = new Promise((ok, no) => { const e = document.createElement('script'), end = () => { e.remove(); if (this.text?.[n] != null) ok(this.text[n]); else { G.delete(n); no(new Error($t`没有找到 ${n}.js：名字写错了，或者网络断了`)); } }; e.src = `intro/${n}.js`; e.onload = e.onerror = end; document.head.append(e); }); G.set(n, p); return p; },
  // 没打包的文件：照着它引用的名字，把包里的东西塞进去。line 把拼好以后的行号换算回原来的文件，落在包里的东西里就是 0
  async weave(s) { const R = /<script[^>]*\ssrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi, L = [...s.matchAll(R)].map(m => m[1].split(/[\\/]/).pop().replace(/\.js$/i, '')), odd = L.find(n => !INTRO.kit.test(n)); if (odd) throw new Error($t`引用了包里没有的文件：${odd.slice(0, 60)}`); const T = await Promise.all(L.map(n => this.piece(n))); let i = 0, html = '', at = 0; const nl = x => x.split('\n').length - 1, cut = []; for (const m of s.matchAll(R)) { html += s.slice(at, m.index); const t = '<script>' + T[i++].replace(/<\/script/gi, '<\\/script') + '<\/script>'; cut.push([nl(html) + 1, nl(t), nl(m[0])]); html += t; at = m.index + m[0].length; } html += s.slice(at); return { html, line: w => { let less = 0; for (const [from, n, was] of cut) { if (w <= from) break; if (w < from + n) return 0; less += n - was; } return w - less; } }; },
  async demo(b) { if (b) b.disabled = true; let s = null, bad = ''; try { s = await this.weave(await this.piece('demo')); } catch (e) { bad = e.message; } if (b) { b.disabled = false; b.focus({ preventScroll: true }); } if (s) this.play(s); else UI.toast(bad); },
  // 试放自己的文件
  async file(f) { if (!f) return; if (/^video\//.test(f.type) || /\.(mp4|webm)$/i.test(f.name)) { if (f.size > INTRO.video) return UI.toast($t('视频太大了，要小于 20 兆')); const url = URL.createObjectURL(f); return this.play({ url }, () => URL.revokeObjectURL(url)); } if (f.size > INTRO.html) return UI.toast($t('文件太大了，要小于 3 兆')); const s = await f.text(); if (!/<script|<canvas|<svg/i.test(s)) return UI.toast($t('这不是开场动画的文件')); try { this.play(await this.weave(s)); } catch (e) { this.bad(e.message); } },
  part() { const f = el('input'); f.type = 'file'; f.accept = '.html,.mp4,.webm'; f.hidden = true; f.id = 'intro-file'; f.onchange = () => { this.file(f.files[0]); f.value = ''; }; const d = UI.btn($t('看例子'), () => this.demo(d), 'sm', { k: 'introdemo' }); return [el('h3', '', $t('开场动画')), el('p', 'say', $t('想给 Aimpex 做一段开场动画？下载制作包交给 AI 做，做好了在这里试放。')), el('div', 'pre', d, UI.btn($t('试放做好的文件'), () => f.click(), 'sm', { k: 'introfile' }), UI.btn($t('下载制作包'), () => window.open(WEBSITE + 'downloads/aimpex-intro-kit.zip', '_blank', 'noopener'), 'sm', { k: 'introkit' }), f), UI.fold('intro', el('div', 'rows', UI.pick($t('打开游戏时放'), { k: 'opening', opts: [$t('每次'), $t('每天一次'), $t('不放')].map((n, v) => ({ v, n })), ...bug(() => App.S, 'opening') })), ['opening'])]; },
};
