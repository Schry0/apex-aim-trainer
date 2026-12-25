// ───────────────────────── 性能：现在用了多少 CPU、显卡、内存；测一测这台设备，推荐一套设置 ─────────────────────────
// 网页看不到整台电脑的 CPU 和显卡占用，只能量游戏自己用了多少：
// CPU：每一帧里程序跑了几毫秒。游戏只用一个核心，占满一个核心就是 100%
// 显卡：给每一帧掐表（浏览器支持才有），显卡忙的时间占多少
// 内存：程序用的（只有 Chrome、Edge 说）加上放进显卡里的贴图、模型、画面（自己记账）
const mb = v => (v == null ? null : Math.round(v / 1048576));
// 显卡的名字：去掉浏览器加的那些外壳，只留型号
const gpuName = gl => { let n = ''; try { const x = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* 浏览器不说 */ } const m = /^ANGLE \([^,]*,\s*(.+?)(?:,\s*[^,]*)?\)$/.exec(n), x = m ? m[1] : n; return (/^Vulkan [\d.]+ \((.*)\)$/.exec(x)?.[1] || x).replace(/^ANGLE Metal Renderer:\s*/, '').replace(/\s*\(0x[0-9a-f]+\)/ig, '').replace(/\s*Direct3D\S*.*$/, '').replace(/\s*(OpenGL|Vulkan)( Engine| \d).*$/, '').replace(/\((TM|R|C)\)/ig, '').replace(/^(\w+) \1\b/i, '$1').replace(/\s+/g, ' ').trim().slice(0, 60); };
// 给显卡里的东西记账：建了多大、删了没有
function vramOf(gl) {
  const M = new Map(), px = { [gl.DEPTH_COMPONENT24]: 4, [gl.DEPTH_COMPONENT16]: 2, [gl.R8]: 1, [gl.R11F_G11F_B10F]: 4, [gl.RGBA16F]: 8 }, put = (k, v) => { if (k) M.set(k, v); }, wrap = (n, f) => { const o = gl[n].bind(gl); gl[n] = (...a) => { const r = o(...a); try { f(a); } catch { /* 记不上就算了 */ } return r; }; }, tex = t => gl.getParameter(t === gl.TEXTURE_CUBE_MAP ? gl.TEXTURE_BINDING_CUBE_MAP : t === gl.TEXTURE_2D_ARRAY ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_2D);
  wrap('bufferData', ([t, d]) => put(gl.getParameter(t === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : t === gl.UNIFORM_BUFFER ? gl.UNIFORM_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING), typeof d === 'number' ? d : d?.byteLength || 0)); wrap('texImage2D', a => { const s = a.length >= 9 ? [a[3], a[4]] : [a[5]?.width || 0, a[5]?.height || 0]; if (!a[1]) put(tex(a[0]), s[0] * s[1] * (px[a[2]] || 4)); }); wrap('texStorage2D', ([t, n, f, w, h]) => put(tex(t), w * h * (px[f] || 4) * (n > 1 ? 4 / 3 : 1))); wrap('generateMipmap', ([t]) => { const k = tex(t); if (M.has(k)) put(k, M.get(k) * 4 / 3); });
  wrap('renderbufferStorageMultisample', ([, n, f, w, h]) => put(gl.getParameter(gl.RENDERBUFFER_BINDING), w * h * (px[f] || 4) * Math.max(1, n))); for (const n of ['deleteBuffer', 'deleteTexture', 'deleteRenderbuffer']) wrap(n, ([k]) => M.delete(k)); return () => { let s = 0; for (const v of M.values()) s += v; const c = gl.canvas; return s + (c ? c.width * c.height * 12 : 0); };          // 最后加的是画布自己：前后两张，再加一张深度
}
const PRESS = { nominal: 0, fair: 1, serious: 2, critical: 3 }, PRESS_N = ['很空闲', '正常', '有点忙', '很忙'];

// 一直在量，半秒结一次账。平时只记几个数，不影响帧率；显卡掐表只在有人看的时候开
// 最近一分钟的占用率：两条线，蓝的是 CPU，黄的是显卡，三条淡的横线是 0、50%、100%。量不到的地方断开
const USE = { n: 120, c: ['#3d8fe8', '#cf8a12'] };
function drawUse(c, H, W, h) {
  const k = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), y = v => 1.5 + (1 - clamp(v, 0, 1)) * (h - 3); if (c.width !== Math.round(W * k) || c.height !== Math.round(h * k)) { c.width = Math.round(W * k); c.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, h); x.fillStyle = 'rgba(243,239,232,.2)'; for (const v of [0, .5, 1]) x.fillRect(0, y(v) - .5, W, 1);
  USE.c.forEach((s, j) => { x.strokeStyle = s; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); let on = false; H.forEach((q, i) => { const v = q[j]; if (v == null) { on = false; return; } const X = W - 1 - (H.length - 1 - i) * (W - 2) / (USE.n - 1); if (on) x.lineTo(X, y(v)); else x.moveTo(X, y(v)); on = true; }); x.stroke(); });
}
class Probe {
  constructor() { this.hist = []; this.no = 0; this.want = 0; this.js = 0; this.jn = 0; this.gpu = 0; this.gn = 0; this.Q = []; this.free = []; this.at = performance.now(); this.v = { cpu: null, cms: null, gpu: null, gms: null, heap: null, vram: null, press: null, low: null, avg: null }; this.ft = new Float32Array(600); this.fi = 0; this.past = []; }
  // 换了画布就重新接上
  attach(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.Q = []; this.free = []; this.name = gpuName(gl); }
  begin() { if (!this.want || !this.ext || this.Q.length > 8 || this.gl.isContextLost()) return; const q = this.free.pop() || this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = q; }
  end() { if (!this.open) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.Q.push(this.open); this.open = null; }
  // 显卡的表要过一两帧才看得到
  poll() { const gl = this.gl; if (!this.Q.length || gl.isContextLost()) return; if (gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { for (const q of this.Q) gl.deleteQuery(q); this.Q = []; return; } while (this.Q.length && gl.getQueryParameter(this.Q[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.Q.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.free.push(q); if (ms < 1000) { this.gpu += ms; this.gn++; this.lastG = ms; } } }
  // 一帧画完：ms 是程序跑了多久，t 是这一帧开始的时刻
  frame(t, ms) {
    this.js += ms; this.jn++; if (this.t0) { const d = t - this.t0; if (d < 1000) this.ft[this.fi++ % 600] = d; } this.t0 = t; if (this.want) { this.poll(); this.past.push([ms, this.lastG ?? 0]); if (this.past.length > 120) this.past.shift(); } const d = t - this.at; if (d < 500) return false;
    const v = this.v; v.cms = this.js / this.jn; v.cpu = clamp(this.js / d, 0, 1); if (this.gn) { v.gms = this.gpu / this.gn; v.gpu = clamp(v.gms * this.jn / d, 0, 1); } else if (!this.want || !this.ext) v.gms = v.gpu = null; v.heap = performance.memory?.usedJSHeapSize ?? null; const n = Math.min(this.fi, 600); if (n > 30) { const a = this.ft.slice(0, n).sort(); v.low = 1000 / a[Math.floor(n * .99)]; let s = 0; for (const x of a) s += x; v.avg = 1000 * n / s; } if (this.want) { this.hist.push([v.cpu, v.gpu]); if (this.hist.length > USE.n) this.hist.shift(); this.no++; } this.js = this.jn = this.gpu = this.gn = 0; this.at = t; return true;
  }
  reset() { this.fi = 0; this.t0 = 0; this.past.length = 0; }
  // 整台电脑的 CPU 忙不忙：浏览器只肯说四档，Chrome、Edge 才有
  watch() { if (this.po || typeof PressureObserver !== 'function') return; try { this.po = new PressureObserver(L => { this.v.press = PRESS[L.at(-1).state] ?? null; }); this.po.observe('cpu', { sampleInterval: 1000 }).catch(() => {}); } catch { /* 不让看 */ } }
  // 简单的一行字
  line() { const v = this.v, pc = x => Math.round(x * 100) + '%', L = []; if (v.cpu != null) L.push('CPU ' + pc(v.cpu)); if (v.gpu != null) L.push($t`显卡 ${pc(v.gpu)}`); return L.join(' · '); }
}

// ── 性能测试 ── 同一段画面，四档画质各跑几秒，帧率放开跑。看每一档能跑多少帧，CPU 和显卡谁先忙不过来
const BENCH = { warm: 900, run: 2600, stop: 24 };
class Bench {
  constructor(app, done) {
    const S = app.S, B = [[-7, 13, 3, 1.2, 1.4], [7, 17, 1.4, 3, 2.6], [0, 24, 4, 1.4, 1.2], [-11, 27, 2, 2, 3], [11, 30, 3, 1.6, 1.4]]; this.app = app; this.done = done; this.rows = []; this.q = -1; this.keep = { gfx: S.gfx, auto0: S.auto0, scale: S.scale, autoRes: S.autoRes };
    this.game = new Game({ ...S, autoReload: true, dmgNum: 3 }, { ...structuredClone(app.T), weapon: 'r301', weapon2: 'r99', infinite: true }, cleanSpec({ ...SPEC0, time: 0, boxes: B, groups: [{ ...GROUP0, n: 4, ai: 'strafe', near: 9, far: 20, arc: 34, endless: true, fire: 1 }, { ...GROUP0, n: 2, ai: 'patrol', near: 22, far: 30, arc: 40, span: 8, endless: true, fire: 1 }] }), 9); this.game.count = 0;
  }
  start() { this.next(performance.now()); }
  next(t) {
    const A = this.app, S = A.S; this.q++; if (this.q > 3) return this.end(true); Object.assign(S, { gfx: this.q, scale: 100, autoRes: false }); A.pace.reset(); A.dress(); A.resize(); this.from = t; this.on = false; this.F = []; this.C = []; this.G = []; A.probe.reset(); this.say?.(this.q, 0);
  }
  // 画一帧要做的事：人自己走、自己转、自己开枪，和真的对局差不多忙
  step(dt, t) {
    const g = this.game, s = t / 1000; g.pl.hp = 100; g.pl.yaw = Math.sin(s * .7) * 26; g.pl.pitch = Math.sin(s * .9) * 2.5; g.update(Math.min(dt, .05), { lx: Math.sin(s * 1.3) > 0 ? 1 : -1, ly: 0, rx: 0, ry: 0, fire: s % 1.6 < 1.1, ads: s % 3.2 > 1.9, pad: true }); for (const e of g.ev) this.app.fx.event(e, g, this.app.S); g.ev.length = 0;
  }
  // 画完一帧记一笔。t 是这一帧开始的时刻，ms 是程序跑了多久。中间切到别的标签页去了，这一档重来
  mark(t, ms) {
    const e = t - this.from; if (!this.on) { if (e > BENCH.warm) { this.on = true; this.t0 = this.last = t; } return; } if (t - this.last > 1500) { this.q--; return this.next(t); } this.F.push(t - this.last); this.last = t; this.C.push(ms); const g = this.app.probe.lastG; if (g != null) this.G.push(g); const u = t - this.t0; this.say?.(this.q, u / BENCH.run); if (u < BENCH.run) return;
    const n = this.F.length, avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), f = [...this.F].sort((a, b) => a - b), fps = 1000 * n / u, row = { q: this.q, fps, low: 1000 / (f[Math.floor(n * .99)] || 1000), cms: avg(this.C), gms: this.app.probe.ext ? avg(this.G) : null }; this.rows.push(row); if (fps < BENCH.stop) return this.end(true); this.next(t);          // 这一档都卡了，更高的不用试
  }
  end(ok) { const A = this.app; Object.assign(A.S, this.keep); A.bench = null; A.probe.reset(); this.done(ok ? this.rows : null); }
}
// 从测出来的数推荐三套。hz 是显示器的刷新率。留一点余量：真的打起来比测的时候忙
function advise(rows, hz, win) {
  const R = rows.filter(r => r.fps > 0), H = hz || 60, good = (r, f) => r.fps >= f * 1.2 && r.low >= f * .8, best = f => R.filter(r => good(r, f)).at(-1), out = []; if (!R.length) return out; const r0 = R[0], a = best(H);
  // 推荐：跟得上显示器的里面画质最高的。最低一档都跟不上，就把清晰度也降一点
  if (a) out.push({ id: 'fit', gfx: a.q, scale: 100, free: false, cap: null, fps: Math.min(H, a.fps) }); else { const s = clamp(Math.round(100 * Math.sqrt(r0.fps / (H * 1.2)) / 5) * 5, 50, 100); out.push({ id: 'fit', slow: true, gfx: 0, scale: s, free: false, cap: null, fps: Math.min(H, r0.fps * (100 / s) ** 2 / 1.15) }); }
  // 帧率最高：最低一档，放开跑。留一成余量，帧数才稳
  if (r0.fps > H * 1.25) { const c = CAPS.filter(v => v && v <= r0.fps * .92).at(-1) || 0; out.push({ id: 'fast', gfx: 0, scale: 100, free: true, cap: c, fps: c || r0.fps, win }); }
  // 画面最好：还能有六十帧左右的里面最高的
  const p = best(Math.min(60, H)); if (p && p.q > out[0].gfx) out.push({ id: 'nice', gfx: p.q, scale: 100, free: false, cap: null, fps: Math.min(H, p.fps) }); return out;
}
