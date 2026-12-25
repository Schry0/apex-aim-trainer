// ───────────────────────── 枪架：自由靶场两边各一面，23 把枪都挂在上面，走到跟前按一下就换到手上 ─────────────────────────
// 每把枪挂在哪：id、朝里的那一面、正中的位置（游戏单位）
const rackSlots = () => [[-1, RACK.L], [1, RACK.R]].flatMap(([s, rows]) => rows.flatMap((L, r) => L.map((id, i) => ({ id, s, x: s * (RACK.x - .15) * M, y: RACK.rows[r] * M, z: -(RACK.z0 + (s < 0 ? i : RACK.n - 1 - i) * RACK.gap) * M }))));
// 站在这里往这边看，看着的是哪一把。太远、看偏了都不算
function rackAt(L, p, view) {
  const e = p.y + p.eye, d = dirOf(view.yaw, view.pitch, [0, 0, 0]); let best = null, m = 1e9;
  for (const q of L) { const x = q.x - q.s * 3 - p.x, y = q.y - e, z = q.z - p.z, l = Math.hypot(x, y, z); if (l > RACK.reach * M || l < 1) continue; const a = Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / l, -1, 1)) / DEG, lim = clamp(Math.atan(RACK.gap * .55 * M / l) / DEG, 9, 32); if (a < lim && a < m) { m = a; best = q; } } return best;
}

class Rack {
  constructor() { this.L = rackSlots(); this.hot = null; this.n = 0; this.R = null; this.M = new Float32Array(16); this.T = new Float32Array(16); }
  // 一帧装一把，开局时不会卡一下
  load(R) {
    if (this.R !== R) { this.R = R; this.n = 0; for (const q of this.L) q.m = null; } if (this.n >= this.L.length) return; const q = this.L[this.n++], g = buildGun(WBYID[q.id], OPTICS[0]), v = g.v, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < v.length; i += 14) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i + k]); hi[k] = Math.max(hi[k], v[i + k]); }
    q.m = R.vbo(v); q.c = lo.map((a, k) => (a + hi[k]) / 2); q.w = (hi[0] - lo[0]) / 2; q.k = Math.min(.94, .92 * RACK.gap * M / (hi[2] - lo[2])); q.up = 0;
  }
  drop() { for (const q of this.L) if (q.m) { this.R?.drop(q.m); q.m = null; } }
  // 看着哪一把。拿着的就是这一把的话不用提示
  look(g, dt) { const q = g.pl.mt || g.pl.wall ? null : rackAt(this.L, g.pl, g.view); this.hot = q && q.id !== g.gun.w.id ? q : null; for (const o of this.L) o.up = toward(o.up || 0, o === this.hot ? 1 : 0, dt, .05); }
  // 和手里的枪用同一套画法，只是位置换成世界里的。看着的那把会往外探一点、转一点、亮一点
  draw(R) {
    this.load(R); const gl = R.gl, K = R.look, V = R.V, near = this.L.some(q => Math.hypot(q.x - R.e[0], q.z - R.e[2]) < 32 * M); if (!near) return; const N = K.L, q3 = [0, 1, 2].map(i => V[i] * N[0] + V[4 + i] * N[1] + V[8 + i] * N[2]), T = R.IV; for (let i = 0; i < 3; i++) { T[i] = R.r[i]; T[3 + i] = R.u[i]; T[6 + i] = -R.f[i]; }
    R.light(R.W, q3); const u = R.W.u; gl.uniformMatrix4fv(u.uVP, false, R.P); gl.uniformMatrix3fv(u.uIV, false, T); const m = this.M; m.fill(0); m[15] = 1;
    for (const q of this.L) {
      if (!q.m) continue; const k = q.k * (1 + .1 * q.up), a = (q.s > 0 ? 180 : 0) * DEG + q.s * 9 * DEG * q.up, c = Math.cos(a) * k, s = Math.sin(a) * k; m[0] = c; m[2] = -s; m[5] = k; m[8] = s; m[10] = c; const X = q.x - q.s * (q.w * q.k + 1.6 + 5 * q.up); m[12] = X - (c * q.c[0] + s * q.c[2]); m[13] = q.y - k * q.c[1]; m[14] = q.z - (-s * q.c[0] + c * q.c[2]);
      gl.uniform1f(u.uPop, (K.pop ?? .2) + .7 * q.up); gl.uniformMatrix4fv(u.uM, false, mul4(this.T, V, m)); gl.bindVertexArray(q.m.a); gl.drawArrays(gl.TRIANGLES, 0, q.m.n);
    }
  }
}
