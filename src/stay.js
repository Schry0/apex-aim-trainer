// ───────────────────────── 手机上不容易滑出去 ─────────────────────────
// 从屏幕边上往里滑，手机会当成“返回”，网页就关掉了。办法是先在浏览器的历史里垫两格：返回只会退到垫的格子，网页还在，马上再自己走回来。
// 对局中第一次不理它，一秒半以内又来一次才暂停；菜单里就关掉最上面的窗口，或者退回“训练”；已经在最外面了，再来一次才真的离开。
const Stay = {
  N: 2, at: 0, to: null, out: 0,
  start() {
    if (!TOUCH || navigator.standalone) return;          // 苹果从主屏幕打开的，本来就没有“返回”
    try { const n = history.state?.stay; this.at = Number.isInteger(n) ? n : 0; if (!Number.isInteger(n)) history.replaceState({ ...history.state, stay: 0 }, ''); } catch { return; }          // 有的窗口不让动历史
    addEventListener('popstate', e => this.pop(e.state?.stay));
    // 等手指碰过以后再垫：没碰过就垫的，浏览器返回时会直接跳过去
    for (const k of ['pointerup', 'click']) addEventListener(k, e => { if (e.pointerType !== 'mouse') this.pad(); }, true);
  },
  pad() {
    if (this.out) { clearTimeout(this.out); this.out = 0; return this.home(); } if (this.to != null || document.body.dataset.dev !== 'touch') return;
    try { for (let i = this.at + 1; i <= this.N; i++) { history.pushState({ stay: i }, ''); this.at = i; } } catch { /* 不让动就算了 */ }
  },
  walk(d) { if (!d) return; this.to = this.at + d; history.go(d); },
  home() { this.walk(this.N - this.at); },
  pop(n) {
    if (!Number.isInteger(n)) return; const back = n < this.at; this.at = n; if (this.to != null) { const d = this.to - n; this.to = null; return this.walk(d); }          // 自己走的那几步。中途又被滑了一下，就接着走
    if (!back) return; if (App.slip()) return this.home();
    UI.toast($t('再返回一次就离开'), 2500); this.out = setTimeout(() => { this.out = 0; this.home(); }, 2500); this.walk(-n);
  },
};
