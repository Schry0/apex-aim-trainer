// ───────────────────────── 开场动画：一张单独的网页（或者一段视频），关在格子里放 ─────────────────────────
// 怎么做见 kit/intro/PROMPT.txt。网页放在 sandbox 里，碰不到游戏的设置和成绩；它准备好了说 ready，放完了说 done。
// 任何键、手柄任何按钮、点一下都能跳过；太久没动静、放得太长，自己收掉
const INTRO = { html: 3.2e6, video: 2e7, wait: 9000, max: 45 };
const Intro = {
  on: null,
  // src 是网页的内容，或者 { url } 一段视频。then 是收掉以后做什么：参数是真的放完了没有
  play(src, then) {
    this.end(false); this.ear ||= (addEventListener('message', e => this.hear(e)), true); const S = App.S, vid = !!src.url, box = el('div', 'intro'), skip = UI.btn($t('跳过'), () => this.end(false), 'sm', { k: 'skip' }), f = el(vid ? 'video' : 'iframe'), q = this.on = { box, f, then, vid, len: 0, t0: performance.now(), timer: 0 }; box.append(f, skip); document.body.append(box); UI.open(box, () => this.end(false)); box.addEventListener('pointerdown', e => { if (e.target !== skip) this.end(false); });
    if (vid) { Object.assign(f, { src: src.url, playsInline: true, volume: clamp(S.vol ?? 1, 0, 1), onended: () => this.end(true), onerror: () => this.bad($t('这个视频放不了')) }); f.play().catch(() => { f.muted = true; f.play().catch(() => {}); }); q.timer = setInterval(() => { if (performance.now() - q.t0 > (f.currentTime ? 6e4 : INTRO.wait)) this.bad($t('开场动画没有动静，收掉了')); }, 500); return; }
    f.setAttribute('sandbox', 'allow-scripts'); f.allow = 'autoplay'; f.title = $t('开场动画'); f.srcdoc = src; q.timer = setInterval(() => { const s = (performance.now() - q.t0) / 1000; if (!q.len ? s > INTRO.wait / 1000 : s > q.len + 6) this.bad($t('开场动画没有动静，收掉了')); }, 500);
  },
  hear(e) {
    const q = this.on, m = e.data; if (!q || q.vid || e.source !== q.f.contentWindow || !m || typeof m !== 'object') return; if (m.aimpex === 'ready' && !q.len) { q.len = clamp(+m.length || INTRO.max, 1, INTRO.max); q.t0 = performance.now(); q.f.contentWindow.postMessage({ aimpex: 'go', lang: App.S.lang, vol: App.S.vol ?? 1 }, '*'); } else if (m.aimpex === 'done') this.end(true); else if (m.aimpex === 'bad') this.bad($t`开场动画出错了：${String(m.why || '').slice(0, 160)}`);
  },
  bad(t) { this.end(false); UI.toast(t); },
  end(done) { const q = this.on; if (!q) return; this.on = null; clearInterval(q.timer); UI.close(q.box); q.box.remove(); q.then?.(done); },
  // 自带的例子有两兆，点了才去拿
  demo(b) { if (this.html) return this.play(this.html); if (b) b.disabled = true; const n = document.createElement('script'), over = t => { n.remove(); if (b) { b.disabled = false; b.focus({ preventScroll: true }); } if (t) UI.toast(t); }; window.AIMPEX_INTRO = s => { this.html = s; }; n.src = 'intro/demo.js'; n.onload = () => { over(); if (this.html) this.play(this.html); }; n.onerror = () => over($t('例子没下载下来，过一会儿再试')); document.head.append(n); },
  // 试放自己的文件
  async file(f) { if (!f) return; if (/^video\//.test(f.type) || /\.(mp4|webm)$/i.test(f.name)) { if (f.size > INTRO.video) return UI.toast($t('视频太大了，要小于 20 兆')); const url = URL.createObjectURL(f); return this.play({ url }, () => URL.revokeObjectURL(url)); } if (f.size > INTRO.html) return UI.toast($t('文件太大了，要小于 3 兆')); const s = await f.text(); if (!/<script|<canvas|<svg/i.test(s)) return UI.toast($t('这不是开场动画的文件')); if (/<script[^>]+src=/i.test(s)) return UI.toast($t('这个文件还引用着别的文件，先用包里的 intro_tool.py 打成一个')); this.play(s); },
  part() { const f = el('input'); f.type = 'file'; f.accept = '.html,.mp4,.webm'; f.hidden = true; f.id = 'intro-file'; f.onchange = () => { this.file(f.files[0]); f.value = ''; }; const d = UI.btn($t('看例子'), () => this.demo(d), 'sm', { k: 'introdemo' }); return [el('h3', '', $t('开场动画')), el('p', 'say', $t('想给 Aimpex 做一段开场动画？下载制作包交给 AI 做，做好了在这里试放。')), el('div', 'pre', d, UI.btn($t('试放做好的文件'), () => f.click(), 'sm', { k: 'introfile' }), UI.btn($t('下载制作包'), () => window.open(WEBSITE + 'downloads/aimpex-intro-kit.zip', '_blank', 'noopener'), 'sm', { k: 'introkit' }), f)]; },
};
