// ───────────────────────── 音效：全部用代码合成，没有音频文件 ─────────────────────────
class Sfx {
  constructor(S) { this.S = S; this.buf = {}; this.n = 0; }
  // 必须由用户操作触发；没有声音设备时静默
  wake() {
    if (!this.c) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { this.c = new C({ latencyHint: 'interactive' }); } catch { return; } const c = this.c, g = () => c.createGain(); this.master = g(); this.lim = c.createDynamicsCompressor(); this.lim.threshold.value = -8; this.lim.knee.value = 6; this.lim.ratio.value = 12; this.lim.attack.value = .002; this.lim.release.value = .09; this.bus = { shot: g(), hit: g(), ui: g() }; for (const k in this.bus) this.bus[k].connect(this.master); this.master.connect(this.lim); this.lim.connect(c.destination); this.mix(); }
    if (this.c.state !== 'running') this.c.resume().catch(() => {});
  }
  get muted() { return !this.c || this.c.state !== 'running'; }
  mix() { if (!this.c) return; const S = this.S, q = v => (v / 100) ** 2; this.master.gain.value = q(S.vol) * 1.2; this.bus.shot.gain.value = q(S.volShot); this.bus.hit.gain.value = q(S.volHit) * 1.15; this.bus.ui.gain.value = q(S.volUi) * .8; }
  make(sec, fn) { const r = this.c.sampleRate, n = Math.ceil(sec * r), b = this.c.createBuffer(1, n, r), d = b.getChannelData(0); fn(d, r, n); for (let i = 0, f = Math.min(n, 200); i < f; i++) d[n - 1 - i] *= i / f; return b; }
  // 一枪 = 高频爆裂 + 中频主体 + 低频冲击 + 峡谷回声；能量武器再加一段下滑的电流声
  gun(w, v) {
    const k = w.id + v; if (this.buf[k]) return this.buf[k]; const R = makeRng(v * 97 + w.id.length * 31 + w.b), P = { smg: [.55, 1.15, .9], ar: [.7, 1, 1], lmg: [.8, .85, 1.1], mm: [.95, .9, 1.35], pi: [w.id === 'wingman' ? 1.05 : .5, w.id === 'wingman' ? .8 : 1.2, w.id === 'wingman' ? 1.5 : .8], sg: [1.15, .7, 1.5] }[w.c], [pow, br, tail] = P, heavy = w.am === 'heavy' ? .82 : 1, en = w.am === 'energy';
    return this.buf[k] = this.make(.12 + .34 * tail, (d, r, n) => {
      let lp = 0, lp2 = 0, hp = 0, t2 = 0, ph = 0, pz = 0; const c1 = 1 - Math.exp(-TAU * 1500 * br * heavy / r), c2 = 1 - Math.exp(-TAU * 480 * br / r), ch = 1 - Math.exp(-TAU * 2300 * br / r);
      for (let i = 0; i < n; i++) {
        const t = i / r, x = R() * 2 - 1; hp += (x - hp) * ch; lp += (x - lp) * c1; lp2 += (lp - lp2) * c1; t2 += (x - t2) * c2; ph += TAU * (52 + 150 * heavy * Math.exp(-t * 38)) / r; pz += TAU * (260 + 1700 * Math.exp(-t * 34)) / r;
        let s = (x - hp) * Math.exp(-t * 130) * .95 + lp2 * Math.exp(-t * 34 / Math.sqrt(pow)) * 3.1 * pow + Math.sin(ph) * Math.exp(-t * 24 / pow) * .95 * pow + t2 * Math.exp(-t * 9.5 / tail) * .62 * tail; if (en) s = s * .72 + Math.sin(pz) * Math.exp(-t * 28) * .55;
        if (t > .034 && t < .05) s += (x - hp) * .16 * Math.exp(-(t - .034) * 260);                 // 枪机声
        d[i] = Math.tanh(s * 1.35) * .8;
      }
    });
  }
  // 名字 → [时长, 逐采样函数]
  def(k) {
    const ring = (f, a) => t => { let s = 0; for (const [h, g, q] of f) s += Math.sin(TAU * h * t) * g * Math.exp(-t * q); return s * a; }, nz = q => { let l = 0; return (x, c) => (l += (x - l) * c) * q; };
    const D = {
      body: [.07, () => { const f = nz(1.6), g = ring([[880, .6, 70], [1320, .25, 95]], .8); return (t, x) => g(t) + f(x, .35) * Math.exp(-t * 130); }], shield: [.09, () => { const f = nz(1), g = ring([[1480, .55, 60], [2220, .3, 80]], .8); return (t, x) => g(t) + f(x, .6) * Math.exp(-t * 180); }],
      head: [.2, () => { const f = nz(1.3), g = ring([[2093, .55, 26], [3136, .42, 30], [4710, .18, 44]], .9); return (t, x) => g(t) + f(x, .5) * Math.exp(-t * 170); }],
      crack: [.42, () => { const R = makeRng(4), g = ring(Array.from({ length: 13 }, () => [1900 + R() * 6800, .12 + R() * .17, 9 + R() * 30]), 1.0); return (t, x) => g(t) + x * .55 * Math.exp(-t * 48); }],
      kill: [.34, () => { const g = ring([[98, .9, 17], [659, .4, 15]], .9), h = ring([[988, .55, 15], [1976, .2, 22]], .9); return (t, x) => g(t) + (t > .055 ? h(t - .055) : 0) + x * .3 * Math.exp(-t * 90); }],
      hurt: [.2, () => { const f = nz(2.4); return (t, x) => Math.sin(TAU * (140 - 260 * t) * t) * .8 * Math.exp(-t * 19) + f(x, .1) * Math.exp(-t * 26); }], broke: [.5, () => { const R = makeRng(9), g = ring(Array.from({ length: 12 }, () => [700 + R() * 3400, .16, 7 + R() * 16]), 1); return (t, x) => g(t) + x * .5 * Math.exp(-t * 30); }],
      click: [.05, () => { const g = ring([[1750, .4, 130], [3300, .3, 190]], .8); return (t, x) => g(t) + x * .5 * Math.exp(-t * 320); }], clack: [.1, () => { const g = ring([[640, .5, 70], [1420, .4, 100], [2650, .2, 130]], .9), f = nz(1.4); return (t, x) => g(t) + f(x, .4) * Math.exp(-t * 90); }],
      // 衣服蹭一下、手拍在护木上；霰弹枪上膛：拉开、推回去、轻轻一声枪栓、可以开下一枪的那一下
      rustle: [.17, () => { const f = nz(1.7), g = nz(1); return (t, x) => (f(x, .14) + g(x, .5) * .2) * Math.sin(Math.PI * Math.min(1, t / .16)) ** 2 * .7; }], grab: [.1, () => { const f = nz(1.7), g = ring([[232, .5, 58], [610, .26, 88], [1320, .12, 120]], .85); return (t, x) => g(t) + f(x, .24) * Math.exp(-t * 78); }],
      rack: [.16, () => { const f = nz(1.4), h = nz(1.4), g = ring([[720, .36, 62], [1540, .3, 84], [2880, .16, 120]], .85); return (t, x) => g(t) + f(x, .42) * Math.exp(-t * 74) + (t > .05 ? g(t - .05) * .62 + h(x, .6) * .6 * Math.exp(-(t - .05) * 105) : 0); }], lock: [.17, () => { const f = nz(1.7), g = ring([[296, .6, 44], [668, .44, 60], [1430, .32, 86], [2660, .18, 130]], .95); return (t, x) => g(t) + f(x, .4) * Math.exp(-t * 92); }],
      bolt: [.09, () => { const f = nz(1.3), g = ring([[940, .42, 92], [2010, .3, 128], [430, .24, 70]], .85); return (t, x) => g(t) + f(x, .5) * Math.exp(-t * 120); }], tick: [.05, () => { const g = ring([[2520, .5, 120], [3790, .22, 170]], .8); return (t, x) => g(t) + x * .18 * Math.exp(-t * 420); }],
      step: [.09, () => { const f = nz(3); return (t, x) => f(x, .055) * Math.exp(-t * 48) * Math.min(1, t * 400); }], land: [.16, () => { const f = nz(3.2); return (t, x) => f(x, .05) * Math.exp(-t * 26) + Math.sin(TAU * 74 * t) * .4 * Math.exp(-t * 30); }], jump: [.1, () => { const f = nz(1.8); return (t, x) => f(x, .12) * Math.sin(Math.PI * Math.min(1, t / .1)); }],
      slide: [.55, () => { const f = nz(1.5); return (t, x) => f(x, .16) * Math.min(1, t * 22) * Math.exp(-t * 4.4); }], pad: [.4, () => { const f = nz(1.5); let p = 0; return (t, x, r) => { p += TAU * (190 + 620 * t) / r; return f(x, .08 + t * .4) * Math.exp(-t * 7) + Math.sin(p) * .25 * Math.exp(-t * 7); }; }],
      lift: [1.5, () => { const f = nz(1.7), g = nz(1); let p = 0; return (t, x, r) => { p += TAU * (62 + 130 * t) / r; const v = Math.min(1, t * 7) * Math.exp(-Math.max(0, t - .5) * 2.6); return (f(x, .05 + .12 * t) + g(x, .5) * .18 + Math.sin(p) * .22) * v; }; }],
      zip: [.6, () => { const f = nz(1.2); let p = 0; return (t, x, r) => { p += TAU * (320 + 520 * t) / r; const v = Math.min(1, t * 25) * Math.exp(-t * 5); return (f(x, .4) * .5 + Math.sin(p) * .22 + Math.sin(p * 2.7) * .1) * v; }; }],
      zap: [.16, () => { const f = nz(1.4), g = ring([[310, .5, 30], [930, .22, 46], [1660, .14, 60]], .9); return (t, x) => g(t) + f(x, .5) * Math.exp(-t * 70) + Math.sin(TAU * (120 - 180 * t) * t) * .5 * Math.exp(-t * 26); }],          // 护甲挨了一枪
      heart: [.34, () => t => (Math.sin(TAU * 58 * t) * Math.exp(-t * 24) + (t > .15 ? Math.sin(TAU * 50 * (t - .15)) * .8 * Math.exp(-(t - .15) * 24) : 0)) * .95],
      boost: [.62, () => { const f = nz(1.5), g = nz(1); let p = 0; return (t, x, r) => { p += TAU * (210 + 900 * Math.min(1, t * 5)) / r; const v = Math.min(1, t * 40) * Math.exp(-t * 6.5); return (f(x, .06 + .5 * Math.exp(-t * 7)) + g(x, .6) * .22 + Math.sin(p) * .16 * Math.exp(-t * 9)) * v; }; }],          // MB 弹出去
      slap: [.13, () => { const f = nz(2.4), g = ring([[180, .55, 42], [430, .25, 70]], .9); return (t, x) => g(t) + f(x, .22) * Math.exp(-t * 55); }],          // 手搭上边缘
      swing: [.3, () => { const f = nz(1.6), g = nz(1); return (t, x) => { const v = Math.sin(Math.PI * Math.min(1, t / .26)) ** 2; return (f(x, .08 + .34 * v) + g(x, .55) * .25) * v * .9; }; }],
      blade: [.42, () => { const f = nz(1.2), g = ring([[3150, .16, 13], [4720, .1, 17], [2080, .1, 11]], .8); return (t, x) => { const v = Math.sin(Math.PI * Math.min(1, t / .22)) ** 2; return f(x, .2 + .5 * v) * v * .8 + g(t) * Math.min(1, t * 60); }; }],
      thud: [.24, () => { const f = nz(2.6), g = ring([[210, .5, 34], [520, .28, 60]], .9); return (t, x) => Math.sin(TAU * (96 - 120 * t) * t) * .9 * Math.exp(-t * 20) + f(x, .16) * Math.exp(-t * 60) + g(t); }],
      bump: [.18, () => { const f = nz(2.8); return (t, x) => Math.sin(TAU * (118 - 190 * t) * t) * .8 * Math.exp(-t * 26) + f(x, .1) * Math.exp(-t * 44); }],          // 拳套碰拳套
      spring: [.6, () => { let p = 0; const g = ring([[1180, .16, 9], [1770, .1, 13]], .8); return (t, x, r) => { p += TAU * (190 + 150 * Math.exp(-t * 5) * (1 + .55 * Math.sin(TAU * 15 * t))) / r; return (Math.sin(p) * .5 + Math.sin(p * 2) * .22) * Math.exp(-t * 6.5) * Math.min(1, t * 90) + g(t) * Math.min(1, t * 200); }; }],          // 拳头弹出去
      portal: [.55, () => { const f = nz(1.4), g = nz(1); let p = 0, q = 0; return (t, x, r) => { p += TAU * (330 - 230 * Math.min(1, t * 2.4)) / r; q += TAU * (497 - 300 * Math.min(1, t * 2.4)) / r; const v = Math.min(1, t * 16) * Math.exp(-t * 6.5); return (f(x, .05 + .22 * Math.exp(-t * 6)) + g(x, .5) * .14 + (Math.sin(p) + Math.sin(q) * .7) * .24) * v; }; }],
      spark: [.4, () => { const R = makeRng(21), f = nz(1); let a = 0, p = 0; return (t, x, r) => { if (R() < 95 / r) a = .5 + R() * .5; a *= 1 - 95 / r; p += TAU * 118 / r; return (x * .75 + f(x, .5) * .5) * a * Math.exp(-t * 3.4) + Math.sign(Math.sin(p)) * .12 * Math.exp(-t * 7); }; }],          // 电火花
      key: [.05, () => { const g = ring([[1980, .4, 70], [2970, .16, 110]], .8); return (t, x) => g(t) + x * .25 * Math.exp(-t * 400); }], chirp: [.3, () => { let p = 0; return (t, x, r) => { const i = Math.floor(t / .075); p += TAU * [1319, 1568, 2093, 2637][Math.min(3, i)] / r; return Math.sign(Math.sin(p)) * .2 * Math.exp(-(t % .075) * 18) * Math.exp(-t * 3); }; }],          // 按键、小水怪吃到鱼
      left: [.12, () => { const g = ring([[587, .62, 30], [1174, .3, 55]], 1.15); return (t, x) => g(t) + x * .3 * Math.exp(-t * 420); }], right: [.12, () => { const g = ring([[1047, .55, 30], [2094, .28, 55]], 1.15); return (t, x) => g(t) + x * .3 * Math.exp(-t * 420); }],          // 横移压枪的提示音：左边低，右边高
      beep: [.1, () => t => Math.sin(TAU * 740 * t) * .5 * Math.exp(-t * 26)], go: [.26, () => t => (Math.sin(TAU * 1110 * t) * .45 + Math.sin(TAU * 1665 * t) * .15) * Math.exp(-t * 12)], move: [.03, () => (t, x) => (Math.sin(TAU * 1180 * t) * .5 + x * .12) * Math.exp(-t * 190)], ok: [.09, () => { let p = 0; return (t, x, r) => { p += TAU * (720 + 5200 * t) / r; return Math.sin(p) * .5 * Math.exp(-t * 38); }; }], back: [.09, () => { let p = 0; return (t, x, r) => { p += TAU * (880 - 3600 * t) / r; return Math.sin(p) * .45 * Math.exp(-t * 40); }; }],
      end: [.7, () => { const g = ring([[587, .4, 6], [880, .35, 6.5], [1175, .22, 7]], .8); return t => g(t) + (t > .13 ? ring([[1175, .35, 6]], .8)(t - .13) : 0); }],
    }[k]; if (!D) return null;
    return this.buf[k] ||= this.make(D[0], (d, r, n) => { const f = D[1](), R = makeRng(k.length * 7 + 3); for (let i = 0; i < n; i++) d[i] = Math.tanh(f(i / r, R() * 2 - 1, r) * 1.1) * .8; });
  }
  play(b, bus, gain = 1, pitch = 1, pan = 0) {
    if (!b || this.n > 40) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = pitch; g.gain.value = gain; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(this.bus[bus]); } else g.connect(this.bus[bus]); this.n++; s.onended = () => { this.n--; g.disconnect(); }; s.start();
  }
  // 每次播放都带一点随机：音高 ±1 半音，音量 ±2 分贝
  fx(k, bus = 'ui', gain = 1, pan = 0, vary = true) { if (this.muted) return; const p = vary ? 2 ** ((Math.random() * 2 - 1) / 12) : 1, v = vary ? 10 ** ((Math.random() * 4 - 2) / 20) : 1; this.play(this.def(k), bus, gain * v, p, pan); }
  shot(w, gain = 1, pan = 0) { if (this.muted) return; this.play(this.gun(w, Math.floor(Math.random() * 3)), 'shot', gain * .62 * 10 ** ((Math.random() * 3 - 1.5) / 20), 2 ** ((Math.random() * 1.4 - .7) / 12), pan); }
  prepare(ids) { if (this.c) for (const id of ids) for (let v = 0; v < 3; v++) this.gun(WBYID[id], v); }
  event(e, g) {
    if (this.muted) return; const P = (x, z) => { const a = wrap180(Math.atan2(x - g.pl.x, -(z - g.pl.z)) / DEG - g.view.yaw); return Math.sin(a * DEG) * .8; };
    switch (e.k) {
      case 'shot': this.shot(e.w); break; case 'eshot': { const d = Math.hypot(e.x - g.pl.x, e.z - g.pl.z) / M; this.shot(e.w || WBYID.r301, clamp(.75 - d / 90, .15, .6) * (e.ally ? .6 : 1), P(e.x, e.z)); break; }
      case 'estep': { const d = Math.hypot(e.x - g.pl.x, e.z - g.pl.z) / M, v = e.v * clamp(1 - d / 22, 0, 1) ** 1.6 * (e.ally ? .35 : 1.5); if (v > .03) this.fx('step', 'shot', v, P(e.x, e.z)); break; } case 'eswing': this.fx('swing', 'shot', clamp(1 - Math.hypot(e.x - g.pl.x, e.z - g.pl.z) / M / 12, 0, .7), P(e.x, e.z)); break;
      case 'hit': if (e.mel) { this.fx('thud', 'hit', .9); const h = g.S.heir; if (h === 'reader') this.fx('spark', 'hit', .9); else if (h === 'glove') this.fx('bump', 'hit', .8); } if (e.kill) this.fx('kill', 'hit', 1); else if (e.d <= 0) this.fx('click', 'hit', .3); else if (e.broke) this.fx('crack', 'hit', .85); else if (e.head) this.fx('head', 'hit', .8); else this.fx(e.tier >= 0 ? 'shield' : 'body', 'hit', .75); break;
      case 'hurt': { const a = Math.sin((e.yaw - g.view.yaw) * DEG) * .7; this.fx(e.flesh ? 'hurt' : 'zap', 'hit', e.flesh ? .95 : .7, a); if (e.broke) this.fx('broke', 'hit', 1, a * .4); break; } case 'die': this.fx('thud', 'hit', 1); break;
      case 'grab': this.fx('slap', 'shot', .6); break; case 'climb': this.fx('slap', 'shot', .35); break; case 'mb': if (e.ok) this.fx('boost', 'shot', .8); else if (e.by > 0) this.fx('back', 'ui', .5, 0, false); break; case 'kick': if (e.early) { if (g.sc.score === 'wb') this.fx('back', 'ui', .5, 0, false); } else { this.fx('slap', 'shot', .8); this.fx(e.ok ? 'boost' : 'jump', 'shot', e.ok ? .5 : .5); } break; case 'reach': this.fx('hurt', 'hit', 1); break; case 'tech': this.fx(e.ok ? 'ok' : 'back', 'ui', e.ok ? 1 : .5, 0, false); break;
      case 'reload': this.fx('clack', 'shot', .5); break; case 'magin': this.fx('clack', 'shot', .7); break; case 'shell': this.fx('clack', 'shot', .5); break; case 'dry': this.fx('click', 'shot', .8); break; case 'cycle': this.fx(e.s, 'shot', e.v, e.pan, false); break;
      case 'jump': this.fx('jump', 'shot', .5); break; case 'land': this.fx('land', 'shot', .7); break; case 'slide': this.fx('slide', 'shot', .6); break; case 'step': this.fx('step', 'shot', .75 * e.v); break; case 'pad': this.fx('pad', 'shot', .55, P(e.x, e.z)); break;
      case 'melee': this.fx(e.id === 'claw' || e.id === 'twin' || e.id === 'kunai' ? 'blade' : 'swing', 'shot', .8); if (e.id === 'kunai') this.fx('portal', 'shot', .45); else if (e.id === 'reader') this.fx('spark', 'shot', .55); else if (e.id === 'glove' && e.n % 3 === 0) this.fx('spring', 'shot', .5); break; case 'look': if (g.S.heir === 'claw' || g.S.heir === 'twin') this.fx('blade', 'shot', .35); break;
      case 'lift': case 'zip': this.fx(e.k, 'shot', clamp(1 - Math.hypot(e.t.x - g.pl.x, e.t.z - g.pl.z) / (110 * M), .3, .9), P(e.t.x, e.t.z)); break;
      case 'count': this.fx(e.n > 0 ? 'beep' : 'go', 'ui', .8, 0, false); break; case 'over': this.fx('end', 'ui', .9, 0, false); break;
    }
  }
}
