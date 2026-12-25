// ───────────────────────── 天榜猎杀的声音：一种声音、一种语言一个文件，用到才加载。加载不了就只有字幕 ─────────────────────────
// 这些话是用开源的语音合成模型照着文字描述生成的，没有模仿任何真人或者游戏里的角色。
// 文件由 voice/pack.mjs 打包，内容是 AIMPEX_VOICE('king-zh', { g1: [几秒, 'MP3 的 base64'], … })。用 <script> 加载，下载到本地双击打开也能用
const VOICES = [{ id: 'off', n: '关', d: '只有字幕' }, { id: 'king', n: '王座', d: '低沉的男声，不紧不慢，越平静越有压迫感' }, { id: 'queen', n: '女王', d: '清冷的女声，话不多，每句都看不起你' }, { id: 'rogue', n: '狂徒', d: '张狂的年轻男声，边笑边挑衅' }], MYVOICES = [{ id: 'off', n: '关', d: '只有字幕' }, { id: 'ace', n: '他', d: '干净利落的年轻男声，赢了也懒得多说' }, { id: 'nova', n: '她', d: '清亮的年轻女声，不服输，带点笑' }], VLANGS = [{ v: 'auto', n: '跟界面一样' }, { v: 'zh', n: '中文', tag: 'zh-CN' }, { v: 'en', n: 'English', tag: 'en' }, { v: 'ja', n: '日本語', tag: 'ja' }];
class Speaker {
  constructor(sfx) { this.sfx = sfx; this.packs = {}; this.now = {}; this.after = null; if (typeof window !== 'undefined') window.AIMPEX_VOICE = (k, d) => { this.packs[k] = d; const f = this.after; this.after = null; if (f && f[0] === k) f[1](); }; }
  // 现在该用哪一包：声音-语言。who 是 'me' 的话是玩家自己的声音，不然是天榜的
  key(S, who) { const v = who === 'me' ? S.voiceMe : S.voice; if (v === 'off') return ''; const l = S.voLang === 'auto' ? LANGS[COL].v : S.voLang; return `${v}-${l === 'tw' ? 'zh' : l}`; }
  // 先拿来备着。then 是拿到以后要做的事，比如在设置里试听
  load(S, then, who) { const k = this.key(S, who), P = this.packs; if (!k) return; if (P[k] && P[k] !== 1) return then?.(); if (then) this.after = [k, then]; if (P[k]) return; P[k] = 1; const n = document.createElement('script'); n.src = `voice/${k}.js`; n.onerror = () => { delete P[k]; n.remove(); }; n.onload = () => n.remove(); document.head.append(n); }
  has(S, line, who) { const p = this.packs[this.key(S, who)]; return !!(p && p !== 1 && p[line]); }
  // 过 wait 秒以后说这一句，返回要说几秒；没有声音就返回 0。两个人各说各的，自己的下一句才会打断自己
  say(S, line, wait = 0, who = 'foe') {
    this.hush(who); const X = this.sfx, N = this.now; if (!this.has(S, line, who) || X.muted || S.vol * S.volVoice <= 0) return 0; const c = X.c, [sec, b64] = this.packs[this.key(S, who)][line], at = c.currentTime + wait, me = N[who] = { s: null }, raw = Uint8Array.from(atob(b64), q => q.charCodeAt(0)).buffer;
    const play = b => { if (N[who] !== me) return; const s = me.s = c.createBufferSource(); s.buffer = b; s.connect(X.throat()); s.onended = () => { if (N[who] === me) N[who] = null; }; s.start(Math.max(at, c.currentTime)); X.duck(Math.max(at, c.currentTime), b.duration); }; try { const p = c.decodeAudioData(raw, play, () => { N[who] = null; }); p?.catch?.(() => {}); } catch { N[who] = null; return 0; } return sec;
  }
  hush(who) { for (const w of who ? [who] : ['foe', 'me']) { const n = this.now[w]; this.now[w] = null; if (n?.s) try { n.s.onended = null; n.s.stop(); } catch { /* 还没开始 */ } if (n) this.sfx.duck(0, 0); } }
}
