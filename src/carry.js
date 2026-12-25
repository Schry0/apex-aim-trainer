// ───────────────────────── 别人手里的枪：他选的是哪把，手里拿的就是哪把，瞄具和自带的皮肤也跟着 ─────────────────────────
// 自己导入的皮肤别人那里没有文件，就画原来的样子
const builtin = (v, id) => { const q = wornOf(v), s = q && MYTHIC.find(x => x.id === q[0] && x.gun === id); return s ? dressed(s, q[1], v) : null; };
// 每个人带着哪两把：[枪, 瞄具, 皮肤]。别的网页发来的，不认识的不要
const cleanArms = raw => (Array.isArray(raw) ? raw.slice(0, 9) : []).filter(a => Array.isArray(a) && typeof a[0] === 'string' && Object.hasOwn(WBYID, a[0])).slice(0, 2).map(a => { const w = WBYID[a[0]], o = optsOf(w); return [w.id, o.includes(a[1]) ? a[1] : o[0], builtin(a[2], w.id) ? a[2] : '']; });
// 这个人现在手上是哪把：[枪, 第几种瞄具, 皮肤]
const heldBy = t => { const w = t.net && WEAPONS[t.wid]; if (!w) return null; const a = t.arms?.find(a => a[0] === w.id), o = optsOf(w); return a ? [w, a[1], a[2]] : [w, o.includes(1) ? 1 : o[0], '']; };
// 穿着这款皮肤（没有就是原来的样子）拼一把枪，拼完把自己的皮肤换回去
const plainly = (w, s, f) => { const old = WORN[w.id]; if (s) WORN[w.id] = s; else delete WORN[w.id]; try { return f(); } finally { if (old) WORN[w.id] = old; else delete WORN[w.id]; } };
// 人物的手在枪的原点上，真枪的握把在 (0, -3.3, 2.8)，挪到一起；far 是多远以内画真的（米），画质低的近一点；keep 是最多留几把
const CARRY = { y: 1.6, z: -2.2, far: [14, 24, 34, 40], keep: 20 };
class Carry {
  constructor() { this.L = new Map(); this.M = new Float32Array(16); this.T = new Float32Array(16); this.R = null; this.n = 0; }
  // 一把枪要拼几十毫秒。make 是没有就现拼，一帧最多拼一把；不拼的话，还没有就先画原来那把简单的
  gun(R, w, o, v, make) {
    const k = [w.id, o, v].join(':'), L = this.L; if (this.R !== R) { this.R = R; L.clear(); } let q = L.get(k); if (!q) { if (!make || this.busy) return null; this.busy = true; const g = plainly(w, builtin(v, w.id), () => buildGun(w, OPTICS[o])), cut = ['prop', 'brass'].map(n => g.part?.[n]).filter(Boolean).sort((a, b) => a[0] - b[0]), S = []; let a = 0; const m = R.vbo(g.v); for (const [s, n] of [...cut, [m.n, 0]]) { if (s > a) S.push([a, s - a]); a = s + n; } q = { k, m, g, S, at: ++this.n }; L.set(k, q); if (L.size > CARRY.keep) { const old = [...L.values()].reduce((a, b) => (a.at < b.at ? a : b)); if (old !== q) { R.drop(old.m); L.delete(old.k); } } } q.at = ++this.n; return q;
  }
  // 趁倒数、倒下、好几秒没人开枪的时候，把大家带的枪先拼好，打起来的时候就不会卡一下。返回现在是不是在打
  warm(R, g, P, me) {
    const free = g.count > 0 || !!g.dead, hot = !free && (g.pl.hurtT < 3 || g.gun.fireT < 3 || g.targets.some(t => t.alive && t.reveal > 0)), t = performance.now(); if (hot || t < (this.next9 || 0)) return hot; const all = [...P.values()].filter(p => p.id !== me && p.arms?.length); for (const i of [0, 1]) for (const p of all) { const a = p.arms[i]; if (!a || this.L.has(a.join(':'))) continue; this.busy = false; this.gun(R, WBYID[a[0]], a[1], a[2], true); this.next9 = t + (free ? 80 : 900); return hot; } this.next9 = t + 1000; return hot;
  }
  // 这一帧给哪些人画真枪，这些人身上那把简单的收起来
  pick(R, hot) { this.busy = false; const out = this.out ||= []; out.length = 0; for (let i = 0; i < R.menN; i++) { const m = R.men[i]; if (!m.arm || m.F[3] < .4 || m.far > CARRY.far[R.q]) continue; const q = this.gun(R, ...m.arm, !hot); if (!q) continue; (m.K ||= new Float32Array(12)).set(m.B.subarray(192, 204)); m.B.fill(0, 192, 204); out.push([m, q]); } return out.length; }
  // 和枪架用同一套画法。人画完了再画枪，画完把骨头放回去
  draw(R) {
    const gl = R.gl, V = R.V, N = R.look.L, q3 = [0, 1, 2].map(i => V[i] * N[0] + V[4 + i] * N[1] + V[8 + i] * N[2]), T = R.IV; for (let i = 0; i < 3; i++) { T[i] = R.r[i]; T[3 + i] = R.u[i]; T[6 + i] = -R.f[i]; } R.light(R.W, q3); const u = R.W.u, m = this.M; gl.uniformMatrix4fv(u.uVP, false, R.P); gl.uniformMatrix3fv(u.uIV, false, T); gl.uniform1f(u.uPop, R.look.pop ?? .2); m[3] = m[7] = m[11] = 0; m[15] = 1;
    for (const [{ K, B, long }, q] of this.out) { for (let j = 0; j < 3; j++) { const a = K[j * 4], b = K[j * 4 + 1], c = K[j * 4 + 2] / long; m[j] = a; m[4 + j] = b; m[8 + j] = c; m[12 + j] = K[j * 4 + 3] + b * CARRY.y + c * CARRY.z; } gl.uniformMatrix4fv(u.uM, false, mul4(this.T, V, m)); gl.bindVertexArray(q.m.a); for (const [s, n] of q.S) gl.drawArrays(gl.TRIANGLES, s, n); B.set(K, 192); }
  }
}
// ── 倒下以后看别人：在他身后偏右一点的地方跟着，人和枪都看得到 ──
// 倒下几秒以后开始看；镜头在他身后、右边、上面多远（英寸），往左偏几度：偏一点，枪就不会被身体挡住
const WATCH = { duel: 1.1, team: 1.6, back: 70, side: 56, up: 8, turn: 17 };
const Watcher = {
  // 能看谁：回合制看还活着的队友；一对一没有队友，看打倒自己的人。人多的抢人头三秒就重生，不看
  onAir() { const D = this.dead, s = this.room.set; if (!D || eased(this.S, 'easyCam')) return []; if (s.n === 1) return D.t > WATCH.duel ? this.targets.filter(t => t.alive) : []; return s.rule === 'round' && D.t > WATCH.team ? this.mates.filter(t => t.alive) : []; },
  // 按一下开火、跳跃或者切枪，换下一个人看。倒下的时候还按着的不算
  switch9(inp) { const D = this.dead, dn = !!inp.fire, hit = (dn && D.held === false) || inp.jumpHit || inp.swapHit; D.held = dn; if (!hit || !this.watch) return; const L = this.onAir(), i = L.findIndex(t => t.pid === this.dead?.on); if (L.length > 1) { this.dead.on = L[(i + 1) % L.length].pid; this.ev.push({ k: 'wheel' }); } },
  // 背后有墙就往前收，不会钻进墙里；转头、上下坡都慢半拍，看着不晃
  behind(v, m) {
    const D = this.dead, dt = clamp(this.now - (D.wt ?? this.now), 0, .1), ease = t => 1 - Math.exp(-dt / t); D.wt = this.now; if (D.cam?.id !== m.pid) D.cam = { id: m.pid, yaw: m.yaw, pitch: m.look, y: m.y }; const C = D.cam; C.yaw += wrap180(m.yaw - C.yaw) * ease(.07); C.pitch += (clamp(m.look, -50, 50) - C.pitch) * ease(.07); C.y += (m.y - C.y) * ease(.05);
    const a = dirOf(C.yaw, C.pitch, []), c = Math.cos(C.yaw * DEG), s = Math.sin(C.yaw * DEG), y = C.y + (62 - 22 * m.crouch) * m.b.h, W = WATCH, to = [c * W.side - a[0] * W.back, W.up - a[1] * W.back, s * W.side - a[2] * W.back], h = this.sack.yard.ray(m.x, y, m.z, ...to, 6), u = h ? Math.max(.1, h[0] - .03) : 1; C.far = C.far == null || u < C.far ? u : C.far + (u - C.far) * ease(.25); Object.assign(v, { x: m.x + to[0] * C.far, y: y + to[1] * C.far, z: m.z + to[2] * C.far, yaw: C.yaw - WATCH.turn * C.far, pitch: C.pitch - 3, roll: 0 });
  },
};
