// ───────────────────────── 反杀天榜：你打倒天榜猎杀以后的处决短片，三种轮着来 ─────────────────────────
// 它跪在地上，头顶上的标还亮着；你走过来，把它平时说的话还给它，然后动手，标碎掉，它倒下去，再嘴硬一句。
// 位置都在一条线上量：0 是它跪着的地方，along 是往你那边多远，side 是往旁边多远，单位是游戏里的英寸，照标准身材写。时间是秒
//   kick 踹翻：走到跟前，一脚踹在胸口上，它往后飞出去；back 不回头：背对着它走开，枪往肩后一架，看都不看就开枪；crush 捏碎：把它头顶的标摘下来，一把捏碎
// at 是走到哪 [时间, along, side]；hit 是动手的那一刻；cam 是镜头 [从什么时候开始, 从哪拍 [along, side, 高], 慢慢挪到哪, 看着哪, 视野]，一条一条直接切过去
const FIN = {
  kick: { all: 3.5, hit: 1.24, at: [[0, 122, 0], [.86, 35, 0], [1.9, 35, 0], [2.3, 30, 0]], acts: [[0, 'stride'], [.98, 'kicker'], [1.72, 'rest']], foe: [[0, 'kneel'], [.7, 'lookup']], lines: ['p1', 'p2', 'p6', 'p9', 'p7'],
    cam: [[0, [58, 158, 36], [52, 140, 34], [48, 0, 40], 40], [1, [-50, 74, 15], [-42, 80, 15], [20, 0, 44], 46], [1.86, [-168, 66, 15], [-156, 60, 14], [-6, 0, 42], 42]] },
  back: { all: 3.4, hit: 1.56, at: [[0, 46, 0], [.1, 46, 0], [1.14, 96, 0], [3, 96, 0]], away: true, acts: [[0, 'stride'], [1.1, 'overback'], [2, 'dust']], foe: [[0, 'kneel'], [.45, 'reach']], lines: ['p5', 'p12', 'p4', 'p1'],
    cam: [[0, [176, 34, 42], [196, 30, 40], [66, 0, 42], 40], [2.12, [-126, 46, 15], [-114, 42, 15], [70, 0, 44], 38]] },
  crush: { all: 3.5, hit: 1.62, at: [[0, 116, 0], [.84, 31, 0], [3, 31, 0]], acts: [[0, 'stride'], [.86, 'grab'], [1.36, 'squeeze'], [1.78, 'drop']], foe: [[0, 'kneel'], [.86, 'lookup'], [1.2, 'reach']], lines: ['p11', 'p10', 'p3', 'p8'],
    cam: [[0, [62, 164, 38], [56, 146, 38], [50, 0, 46], 40], [.96, [58, 76, 62], [52, 66, 66], [14, 0, 70], 42], [2, [-132, 64, 15], [-122, 58, 14], [8, 0, 50], 42]] },
};
const FINS = { out: .18, skip: .7, shoot: 1.6, slow: [.1, .42, .3] };          // 最后多久黑下去；多久以后按跳跃能跳过、按开火能跳过（刚打完手还在按，晚一点才算）；动手的那一下先停多久，再用几倍速慢放多久
// ── 对话 ── 编号 → 说的话。它的：d 被你打倒，o 开局，h 甲被你打碎，w 打碎你的甲，t 你只剩一丝血，u 蹲起嘲讽，f 要用拳头了，x 用拳头打倒你。你的：p 处决，a 开局回它，b 重生以后，v 打碎它的甲，c 它晃个没完
const TALK = { d1: '不可能……我可是天榜。', d2: '你……只是运气好。', d3: '哼……这次不算。', d4: '你的脸……我记住了。', d5: '傲慢……果然是原罪。', d6: '有意思……终于有个能打的。', d7: '刚才……我没认真。', d8: '放手……那是我的标！', o1: '又来一个送死的。', o2: '报上名来。算了，我记不住输家。', o3: '三秒。我只给你三秒。', o4: '你身上，有失败的味道。', h1: '嗯？有点意思。', w1: '你的甲，是纸糊的吗？', t1: '就剩这么一点血了？', t2: '别急着死，陪我玩会儿。', t3: '来啊，打我。', u1: '打不中？我蹲下来给你打。', u2: '慢慢瞄，我不急。', u3: '看清楚了吗？我在这儿。', f1: '不玩了。用拳头送你。', f2: '子弹都懒得浪费在你身上。',
  p1: '就这？#我', p2: '跪着看，更清楚。#我', p3: '抬头看。天榜换人了。', p4: '下一个。#我', p5: '我的背影，好看吗？', p6: '起来，我准你再输一次。#我', p7: '我数到三了。', p8: '傲慢这笔账，我来收。', p9: '热身结束了吗？', p10: '天榜上，现在有我的位置了。', p11: '你的标，我捏碎了。', p12: '不用回头，也打得中你。', a1: '话真多。开打吧。', a2: '打完你就记住了。', a3: '三秒，够我赢你了。', a4: '你闻到的，是你自己。', b1: '再来。#我', b2: '刚才那次，我记下了。', b3: '笑够了没有？', b4: '这次，换你躺下。', v1: '甲碎了，还狂吗？', c1: '晃够了没有？', c2: '我还没倒呢。', c3: '站稳了，别后悔。' };
const wordsOf = k => BARBS[k]?.[0] ?? TALK[k] ?? '', mineOf = k => 'pabvc'.includes(k[0]);
// 开局一问一答；各种时候的话。say 是现在说，then 是隔多久对方再接一句
const OPENERS = [['o1', 'a1'], ['o2', 'a2'], ['o3', 'a3'], ['o4', 'a4']];
function speak(G, k, after = 0, gap = 0) { if (!k) return false; const at = G.now + after; if (gap && at - (G.spokeAt ?? -99) < gap) return false; G.spokeAt = at; (G.chat ||= []).push([at, k]); return true; }
const pickOf = (G, h, L = spoke2) => { const q = Object.keys(TALK).filter(k => k.replace(/\d+/, '') === h); return fresh3(q, L, Math.min(6, Math.max(0, q.length - 1)), G.rng); };
// 到点了就说。天榜的局才有
function chatter(G) { const L = G.chat; if (!L?.length) return; for (let i = 0; i < L.length; i++) if (L[i][0] <= G.now) { const [[, k]] = L.splice(i--, 1); G.ev.push({ k: 'talk', say: k, who: mineOf(k) ? 'me' : 'foe' }); } }
function openTalk(G) { const [a, b] = OPENERS[Math.floor(G.rng() * OPENERS.length)]; speak(G, a, .5); speak(G, b, 2.9); }
// 你说完，它嘴硬一句。捏碎标的那次有专门的一句
const FOELINE = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'];
// 它这一局说过的话，正好可以还给它
const ECHO = { g3: 'p1', g11: 'p2', g5: 'p3', g4: 'p4', g9: 'p5', g1: 'p6', q1: 'p7', g8: 'p8', g2: 'p9', g10: 'p9', g12: 'p10' };
// 动作里多出来的几个姿势，写法和 taunt.js 一样
const POSES3 = {
  stride: { keys: [[0, { gun: [-52, -4], body: [-2, 0, 0], head: [0, -8, 0] }]] },
  kicker: { in: .12, keys: [[0, { gun: [-40, 6], R: [13, 2, 0], L: [-14, 6, 4], body: [-6, 0, 0], head: [0, -12, 0], w: 20 }], [.2, { body: [-17, 0, 0], R: [15, 8, -5], L: [-16, 11, 9], w: 26 }], [.46, { body: [4, 0, 0], R: [12, 0, 4], L: [-12, 1, 4], w: 14 }]] },
  overback: { in: .16, keys: [[0, { R: [9.4, 22.5, 6.5], re: [.75, -.5, .55], gun: [150, 0], head: [0, -2, 0], w: 17 }], [.2, { gun: [184, -4], R: [9.4, 23.4, 5], w: 24 }], [.47, { gun: [166, -4], R: [9.6, 24.4, 6.5], w: 30 }], [.7, { gun: [120, -30], R: [12, 12, 7], re: [1, -.7, -.1], head: [24, -6, 0], w: 13 }]] },
  grab: { in: .12, keys: [[0, { gun: [-50, -4], L: [-9, 27, 14], le: [-.6, -.8, .1], lw: [-20, 60, 0], lf: [.1, .15, .1], body: [-4, 0, 6], head: [0, 12, 0], w: 15 }], [.3, { L: [-6.5, 27, 19], lf: [.55, .6, .4], w: 20 }]] },
  squeeze: { in: .05, keys: [[0, { gun: [-50, -4], L: [-6.5, 26, 19.5], le: [-.6, -.8, .1], lw: [-10, 60, 0], lf: [.8, .85, .7], body: [-3, 0, 8], head: [0, 10, 0], w: 24 }], [.24, { lf: [1, 1, 1], L: [-6, 24, 20], w: 34 }]] },
  drop: { in: .05, keys: [[0, { gun: [-50, -4], L: [-7, 23, 20], le: [-.6, -.8, .1], lw: [-30, 100, 0], lf: [.1, .1, .1], body: [-3, 0, 8], head: [0, -6, 0], w: 20 }], [.75, { L: [-11, -1, 4], le: [-.9, -.1, -.5], lw: [0, 0, 0], lf: [.4, .5, .3], head: [0, -14, 4], w: 11 }]] },
  // 它：单膝跪着，一只手撑着腿；抬头看你；伸手够
  kneel: { in: .01, keys: [[0, { held: 0, R: [10.5, -3, 9], re: [1, .2, -.4], rf: [.6, .7, .5], L: [-9.5, -4.5, 11], le: [-1, .1, -.3], lf: [.5, .6, .4], body: [26, 5, -6], head: [0, -20, 5], w: 12 }], [.5, { body: [29, 4, -5], w: 5 }], [1, { body: [25, 5, -6], w: 5 }]] },
  lookup: { in: .01, keys: [[0, { held: 0, R: [10.5, -3, 9], re: [1, .2, -.4], rf: [.6, .7, .5], L: [-9.5, -4.5, 11], le: [-1, .1, -.3], lf: [.5, .6, .4], body: [14, 4, -4], head: [0, 20, 3], w: 13 }]] },
  reach: { in: .01, keys: [[0, { held: 0, R: [10.5, -3, 9], re: [1, .2, -.4], rf: [.6, .7, .5], L: [-7, 19, 17], le: [-.6, -.8, 0], lw: [-20, 20, 0], lf: [.12, .2, .1], body: [13, 2, 8], head: [0, 18, 0], w: 9 }], [.5, { L: [-6, 21, 19.5], body: [17, 2, 10], w: 7 }]] },
  // 近战：左手一记直拳，枪还拿在右手里
  jab: { in: .06, end: .62, keys: [[0, { gun: [-34, -30], R: [11, 5, 4], L: [-14.5, 15, -5], le: [-1, -.1, -.6], lf: [1, 1, 1], lw: [0, 40, 0], body: [-7, 0, -34], head: [16, -2, 0], w: 30 }], [.12, { L: [-13, 20.5, 24], le: [-.8, -.6, 0], lw: [0, 0, 0], body: [16, 0, 32], head: [-14, 2, 0], w: 46 }], [.33, { L: [-8, 12, 12], body: [4, 0, 6], head: [0, 0, 0], w: 20 }]] },
};
// 在一串 [时间, 数…] 里取 t 那一刻的数，中间平滑过渡
const track3 = (K, t) => { if (t <= K[0][0]) return K[0].slice(1); for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], u = smooth(0, 1, (t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], u)); } return K.at(-1).slice(1); };

// 挑一个拍得开的地方和方向：你走的那条线上没有箱子，每个镜头都看得见你们两个。实在挤就挪开几米拍
function stageOf(G, t, F) {
  const spots = [[t.x, t.z]]; for (const r of [130, 260]) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r; spots.push([t.x + Math.cos(a) * r, t.z + Math.sin(a) * r]); } if (G.home) spots.push([G.home.x, G.home.z, G.home.y]);
  let best = null, m = 1e9; const base = Math.atan2(G.pl.x - t.x, -(G.pl.z - t.z));
  // 地图有上下两层：就在它那一层拍，不会跑到桥顶上去。脚下要平，头上要够高
  spots.forEach(([x, z, h], n) => {
    const y = G.floorAt(x, z, h ?? t.y + 4), free = (px, pz, r) => !G.boxes.some(b => px > b[0] - r && px < b[3] + r && pz > b[2] - r && pz < b[5] + r && b[4] > y + 4 && b[1] < y + 104) && Math.abs(G.floorAt(px, pz, y + 4) - y) < 5; if (n && h == null && Math.abs(y - t.y) > 60 || !free(x, z, 26)) { if (n) return; }
    for (let i = 0; i < 12; i++) for (const s of [1, -1]) {
      const a = base + i / 12 * TAU, ux = Math.sin(a), uz = -Math.cos(a), at = (q, w) => [x + ux * q - uz * w * s, z + uz * q + ux * w * s]; let c = (n ? 60 + Math.hypot(x - t.x, z - t.z) * .2 : 0) + Math.min(i, 12 - i) * 4 + (s < 0 ? 1 : 0);
      for (const [, q, w] of F.at) { const p = at(q, w); if (!free(...p, 20)) c += 900; } for (const [q, w] of F === FIN.kick ? [[-36, 900], [-72, 900], [-112, 260]] : [[-34, 320]]) if (!free(...at(q, 0), 15)) c += w;          // 它往后倒的地方
      for (const [T, A, B] of F.cam) for (const P of [A, B]) { const [cx, cz] = at(P[0], P[1]), cy = y + P[2]; if (!free(cx, cz, 7) && P[2] < 140) { c += 700; continue; } for (const q of [0, track3(F.at, T + .4)[0]]) { const [px, pz] = at(q, 0); if (G.boxes.some(b => segBox(cx, cy, cz, px - cx, y + 46 - cy, pz - cz, b) <= 1)) c += 420; } }
      if (c < m) { m = c; best = { x, y, z, ux, uz, s, cost: c }; }
    }
  }); return best;
}
// 一个演员：和靶子是同一种人，有自己的骨架，位置照着脚本走
function actor(G, t, b, tint, aura) { const o = new Target({ ...t.g, shape: 'man' }, 0); Object.assign(o, { b, size: 1, tint, aura, alive: true, ground: true, age: 9, hitT: 9, crackT: 9, crouch: 0, reveal: 0, act: null, fall: null }); return o; }

// 开始：说哪句、用哪一种、在哪拍
function startFinish(G, t) {
  const heard = said.slice(-6).map(k => ECHO[k]).filter(Boolean), L = Object.keys(FIN), fresh = L.filter(k => k !== G.lastFin), id = fresh.find(k => FIN[k].lines.some(q => heard.includes(q)) && G.rng() < .6) || fresh[Math.floor(G.rng() * fresh.length)], F = FIN[id]; G.lastFin = id;
  const echo = F.lines.filter(q => heard.includes(q)), say = echo.length && G.rng() < .8 ? echo[Math.floor(G.rng() * echo.length)] : fresh3(F.lines, spoke, 5, G.rng), back = id === 'crush' && G.rng() < .55 ? 'd8' : fresh3(FOELINE, spoke2, 4, G.rng), st = stageOf(G, t, F);
  const me = actor(G, t, BODY[G.S.me] || BODIES[0], '#e6ebf2', false), foe = actor(G, t, t.b, t.tint, true), put = (o, q, yaw) => { o.x = st.x + st.ux * q; o.z = st.z + st.uz * q; o.y = st.y; o.yaw = yaw; o.rig.reset(o); }, yaw = Math.atan2(st.ux, -st.uz) / DEG;
  const [q0] = track3(F.at, 0); put(foe, 0, yaw); put(me, q0, F.away ? yaw : yaw + 180); foe.crouch = 1; foe.act = new Act('kneel'); me.act = new Act('stride'); me.gunL = 1; foe.gunL = 1;
  return { win: id, t: 0, real: 0, by: t, all: F.all, F, st, yaw, me, foe, say, back, talk: [.28, 1.9], hitAt: 0, done: false, cam: 0 };
}
const spoke = [], spoke2 = [];

// 走一步：两个人照着脚本走；动手那一下停一停再慢放；到点了碎标、倒地
function stepFinish(G, dt, inp) {
  const D = G.down, F = D.F, was = D.t; D.real += dt; let v = 1; if (D.hitAt && !stillCam(G.S)) { const s = D.real - D.hitAt, [stop, k, long] = FINS.slow; v = s < stop ? .04 : s < stop + long ? k : lerp(k, 1, smooth(stop + long, stop + long + .25, s)); }
  const dT = Math.min(dt * v, Math.max(0, D.all - D.t)), n = Math.max(1, Math.ceil(dT / .004)), h = dT / n;
  for (let i = 0; i < n && h > 0; i++) { D.t += h; G.now += h; if (!D.done && D.t >= F.hit) strike(G, D); for (const o of [D.me, D.foe]) perform(D, o, h); }
  for (const [k, at, who] of [[D.say, D.talk[0], 'me'], [D.back, D.talk[1], 'foe']]) if (was < at && D.t >= at) G.ev.push({ k: 'talk', say: k, who, fin: true });
  G.rest(dt); if (D.t >= D.all - 1e-6 || D.real > FINS.skip && (inp?.jumpHit || D.tap || D.real > FINS.shoot && inp?.fire && !D.held)) endFinish(G); else D.held = !!inp?.fire;
}
function strike(G, D) {
  D.done = true; D.hitAt = D.real; const f = D.foe, u = D.st; f.fall = [-u.ux, -u.uz]; f.deadT = 0; f.alive = false; f.push = D.win === 'kick' ? 330 : D.win === 'back' ? 60 : 24; f.act = null; f.aura = false; f.hitT = 0; G.ev.push({ k: 'strike', id: D.win, w: G.gun.w, x: f.x, y: f.y + 40, z: f.z });
}
function perform(D, o, h) {
  const F = D.F, T = D.t, mine = o === D.me, u = D.st; o.hitT += h; o.age += h;
  if (o.fall) { o.deadT = Math.min(.8, o.deadT + h); if (o.push > 1) { o.x += o.fall[0] * o.push * h; o.z += o.fall[1] * o.push * h; o.push *= Math.exp(-h * 5.2); } lay(o); return; }
  const L = mine ? F.acts : F.foe; let id = L[0][1]; for (const [t, k] of L) if (T >= t) id = k; if (o.act?.id !== id) { const x = o.act; o.act = new Act(id); if (x) { o.act.x.set?.(x.x) ?? (o.act.x = [...x.x]); o.act.v = x.v; } }
  if (mine) { const [q, w] = track3(F.at, T), x = u.x + u.ux * q - u.uz * w * u.s, z = u.z + u.uz * q + u.ux * w * u.s; o.vx = (x - o.x) / h; o.vz = (z - o.z) / h; o.x = x; o.z = z; } else o.vx = o.vz = 0;
  o.act.step(h); o.crouch = mine ? 0 : 1; o.rig.step(o, h);
  // 它单膝跪着：右脚收到身后，脚跟抬起来。你踹出去的那一脚：先提膝，再蹬直，再收回来
  const r = o.rig, f = r.foot[1], H = o.b.h, a = o.yaw * DEG, fx = Math.sin(a), fz = -Math.cos(a), sx = Math.cos(a), sz = Math.sin(a), set = (fwd, side, up, tilt, k) => { f.x = lerp(f.x, o.x + fx * fwd * H + sx * side * o.b.w, k); f.z = lerp(f.z, o.z + fz * fwd * H + sz * side * o.b.w, k); f.y = lerp(f.y, up * H, k); f.tilt = lerp(f.tilt, tilt, k); };
  if (!mine) { set(-13, 6, 0, 58, 1); f.u = -1; const g = r.foot[0]; g.x = o.x + fx * 9 * H - sx * 5.5 * o.b.w; g.z = o.z + fz * 9 * H - sz * 5.5 * o.b.w; g.y = 0; g.tilt = 0; g.u = -1; }
  else if (D.win === 'kick') { const k = F.hit, q = T - k, on = smooth(-.3, -.16, q) * (1 - smooth(.26, .48, q)); if (on > 0) { const e = smooth(-.12, 0, q) * (1 - smooth(.1, .26, q)); set(lerp(9, 27, e), 4, lerp(20, 34, e), lerp(26, -34, e), on); f.u = on > .5 ? .7 : f.u; f.T = .2; } }
  o.build();
}
// 演完了：它从你看不见的地方重新出来，你满血满弹
function endFinish(G) { const t = G.down.by, p = G.pl; G.down = null; t.act = null; G.place(t); t.fresh = true; t.rest = t.hush = G.now + NEST.calm; t.toy = null; p.hp = 100; p.sh = SHIELDS[G.shield].v; p.hurtT = 9; for (const g of G.slots) { g.ammo = g.magMax; g.state = 'ready'; g.halt(); } G.eshots.length = 0; G.life = { at: G.now, n: G.st.shots }; G.ev.push({ k: 'spawn', t }, { k: 'rise', win: true }); }

// 镜头：一条一条切，每条里慢慢推。动手的那一下抖一下
function finishEye(G, v) {
  const D = G.down, C = D.F.cam, still = stillCam(G.S); let i = 0; while (i < C.length - 1 && D.t >= C[i + 1][0]) i++; if (still) i = C.length - 1; const [t0, A, B, L, fov] = C[i], t1 = C[i + 1]?.[0] ?? D.all, u = still ? 1 : clamp((D.t - t0) / (t1 - t0), 0, 1), S = D.st, at = ([q, w, h]) => [S.x + S.ux * q - S.uz * w * S.s, S.y + h, S.z + S.uz * q + S.ux * w * S.s], P = at(A.map((q, j) => lerp(q, B[j], u))), Q = at(L), s = D.hitAt ? D.real - D.hitAt : 9, jolt = still || eased(G.S, 'easyCam') ? 0 : Math.exp(-s * 7) * Math.sin(s * 70) * 1.5;
  let k = 1; for (const b of G.boxes) { const e = segBox(Q[0], Q[1], Q[2], P[0] - Q[0], P[1] - Q[1], P[2] - Q[2], [b[0] - 5, b[1], b[2] - 5, b[3] + 5, b[4] + 4, b[5] + 5]); if (e > .05 && e < k) k = e; } if (k < 1) for (let j = 0; j < 3; j++) P[j] = lerp(Q[j], P[j], Math.max(.3, k - .03));          // 有东西挡着就往前凑
  v.x = P[0]; v.y = Math.max(S.y + 5, P[1] + jolt); v.z = P[2]; const dx = Q[0] - v.x, dz = Q[2] - v.z; v.yaw = Math.atan2(dx, -dz) / DEG; v.pitch = Math.atan2(Q[1] - v.y, Math.hypot(dx, dz)) / DEG + jolt * .5; v.roll = jolt * .6; v.fov = fov;
}
// 标在哪、多大：跪着的时候浮在它头上；捏碎那一种，先被摘到你手里
function crestSpot(D) {
  const f = D.foe, T = D.t, S = D.st, H = f.b.h, up = [S.x - S.ux * 12, S.y + 98 * H + Math.sin(T * 2.6) * 1.4, S.z - S.uz * 12, 21 * H]; if (D.win !== 'crush') return up;
  const J = D.me.rig.J, k = smooth(.98, 1.24, T), hand = [J[18] + S.ux * -3, J[19] + 4.5, J[20] + S.uz * -3, 7.5]; if (D.done && !D.crestAt) D.crestAt = hand; return D.crestAt || up.map((v, i) => lerp(v, hand[i], k));
}
// 画：四周压暗；它头上的标，动手的一刻碎成一片一片；你身后一道光
function finishDraw(R, G) {
  const D = G.down, S = D.st, T = D.t, { r, u, f } = R, end = smooth(D.all, D.all - FINS.out, T), hq = R.q > 0, dark = rgb('#04060a'), gold = rgb('#ffd27a'), ice = rgb('#cfe4ff'), X = S.x + S.ux * 40, Z = S.z + S.uz * 40, Y = S.y;
  const L = R.q > 1 ? 7 : 4; for (let i = L; i > 0; i--) { const d = 130 + i * (R.q > 1 ? 44 : 78), s = 5200, x = X + f[0] * d, y = Y + 50 + f[1] * d, z = Z + f[2] * d; R.quad(x - (r[0] + u[0]) * s, y - (r[1] + u[1]) * s, z - (r[2] + u[2]) * s, x + (r[0] - u[0]) * s, y + (r[1] - u[1]) * s, z + (r[2] - u[2]) * s, x + (r[0] + u[0]) * s, y + (r[1] + u[1]) * s, z + (r[2] + u[2]) * s, x - (r[0] - u[0]) * s, y - (r[1] - u[1]) * s, z - (r[2] - u[2]) * s, dark, R.q > 1 ? .22 : .34, 0); }
  const glow = (P, w, c, a, add = 1) => R.quad(P[0] - (r[0] + u[0]) * w, P[1] - (r[1] + u[1]) * w, P[2] - (r[2] + u[2]) * w, P[0] + (r[0] - u[0]) * w, P[1] + (r[1] - u[1]) * w, P[2] + (r[2] - u[2]) * w, P[0] + (r[0] + u[0]) * w, P[1] + (r[1] + u[1]) * w, P[2] + (r[2] + u[2]) * w, P[0] - (r[0] - u[0]) * w, P[1] - (r[1] - u[1]) * w, P[2] - (r[2] - u[2]) * w, c, a, add, R.dot);
  // 你脚下和身后的光：动手以后亮起来
  const m = D.me, w = smooth(0, .5, T - D.F.hit); { const s = 90, y = Y + .7; R.quad(m.x - s, y, m.z + s, m.x + s, y, m.z + s, m.x + s, y, m.z - s, m.x - s, y, m.z - s, lerp3(ice, gold, w), (.22 + .3 * w) * end, 1, R.dot); } glow([m.x + f[0] * 26, Y + 48, m.z + f[2] * 26], 74, lerp3(ice, gold, w), (.16 + .3 * w) * end); { const s = 80, y = Y + .8, q = D.foe; R.quad(q.x - s, y, q.z + s, q.x + s, y, q.z + s, q.x + s, y, q.z - s, q.x - s, y, q.z - s, OMENC.hot, .5 * (1 - w) * end, 1, R.dot); }
  // 标
  const [cx, cy, cz, sz] = crestSpot(D), t = Math.max(0, T - D.F.hit), tight = D.win === 'crush' ? smooth(1.3, D.F.hit, T) : 0, shake = D.done ? 0 : tight * .05 * Math.sin(T * 120), lit = D.done ? 1 + 1.5 * Math.exp(-t * 9) : .8 + .2 * Math.sin(T * 5) + tight * .9, fade = (D.done ? 1 - smooth(.5, 1.5, t) : 1) * end; if (fade <= 0) return;
  const burst = D.win === 'crush' ? 2.6 : 1, P = (x, y, d) => [cx + (r[0] * x + u[0] * y) * sz - f[0] * d, Math.max(Y + .6, cy + (r[1] * x + u[1] * y) * sz - f[1] * d - (D.done ? 190 * t * t : 0)), cz + (r[2] * x + u[2] * y) * sz - f[2] * d];
  if (!D.done || t < .4) glow([cx + f[0] * 3, cy, cz + f[2] * 3], sz * (2.1 + (D.done ? 5 * t : 0)), OMENC.hot, (D.done ? .9 * (1 - t / .4) : .42) * fade); if (D.done && t < .22) glow([cx, cy, cz], sz * (1.6 + 9 * t), rgb('#fff2e6'), (1 - t / .22) * end);
  CREST.forEach(({ g, c, p }, n) => { for (const s of [1, -1]) {
    let mx = 0, my = 0; for (const [x, y] of p) { mx += x * s; my += y; } mx /= p.length; my /= p.length; const k = n * 2 + (s > 0 ? 0 : 1), a = D.done ? (seed1(k + 40) - .5) * 16 * t : 0, ca = Math.cos(a), sa = Math.sin(a), l = Math.hypot(mx, my) || 1, v = D.done ? (1.4 + 3.6 * seed1(k + 7)) * (1 - Math.exp(-t * 3.4)) / 3.4 * 2.2 * burst : 0, ox = mx / l * v + (seed1(k + 90) - .5) * v * .8 + shake, oy = my / l * v + (seed1(k + 130) - .3) * v * .7, col = c.map(q => Math.min(1, q * (s < 0 ? .84 : 1) * lit)), Q = p.map(([x, y]) => { const dx = x * s - mx, dy = y - my; return P(mx + dx * ca - dy * sa + ox, my + dx * sa + dy * ca + oy, n * .04); });
    const near = D.done ? smooth(24, 62, Math.hypot(Q[0][0] - R.e[0], Q[0][1] - R.e[1], Q[0][2] - R.e[2])) : 1; if (near > .02) for (let i = 1; i < Q.length - 1; i++) R.quad(...Q[0], ...Q[i], ...Q[i + 1], ...Q[i + 1], col, fade * near, 0);
  } });
  // 捏的时候从指缝里漏出来的光；开枪那一下的弹道
  if (tight > 0 && !D.done && hq) for (let i = 0; i < 9; i++) { const g = i / 9 * TAU + T * 2, l = sz * (1.6 + 1.2 * seed1(i + Math.floor(T * 24))) * tight, C = Math.cos(g), N = Math.sin(g), A = P(0, 0, 1), B = [cx + (r[0] * C + u[0] * N) * l, cy + (r[1] * C + u[1] * N) * l, cz + (r[2] * C + u[2] * N) * l]; R.flush && ray3(R, A, B, .5, .06, OMENC.glow, .8 * tight); }
  if (D.win === 'back' && D.done && t < .16) { const J = m.rig.J, F = m.rig.F, A = [J[48] + F[6] * 20, J[49] + F[7] * 20, J[50] + F[8] * 20], B = [D.foe.x, Y + 52, D.foe.z]; ray3(R, A, B, 1.1 * (1 - t / .16), 1.6 * (1 - t / .16), gold, 1); glow(A, 15 * (1 - t / .16), rgb('#ffe9b8'), 1); glow(B, 11 * (1 - t / .16), rgb('#ffb08a'), .9); }
}
const lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// 两点之间一条光带，正对镜头。w0、w1 是两头的宽
function ray3(R, A, B, w0, w1, c, a) { const e = R.e, q = B.map((v, i) => v - A[i]), v = B.map((x, i) => x - e[i]), n = [q[1] * v[2] - q[2] * v[1], q[2] * v[0] - q[0] * v[2], q[0] * v[1] - q[1] * v[0]], l = Math.hypot(...n) || 1; R.quad(A[0] - n[0] / l * w0, A[1] - n[1] / l * w0, A[2] - n[2] / l * w0, B[0] - n[0] / l * w1, B[1] - n[1] / l * w1, B[2] - n[2] / l * w1, B[0] + n[0] / l * w1, B[1] + n[1] / l * w1, B[2] + n[2] / l * w1, A[0] + n[0] / l * w0, A[1] + n[1] / l * w0, A[2] + n[2] / l * w0, c, a, .7); }
