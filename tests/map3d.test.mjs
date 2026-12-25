// 3D 地图引擎升级测试：立体立交桥（上下穿行 + 头顶碰撞）、平滑斜坡、多层 2.5D 寻路、3D 出生点与向后兼容。node --test tests/map3d.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { ORDER } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8');
const X = new Function('window', 'document', 'matchMedia', 'localStorage', 'addEventListener', ORDER.slice(0, ORDER.indexOf('ui')).map(rd).join('\n') + ';return{Game,Nav,Mesh,cleanSpec,cleanS,cleanT,BID,M,vetArena,rawArena,onArena,fullArena,spawnOf,segBox,boxTop,AR}')({ addEventListener() {} }, { addEventListener() {} }, () => ({}), {}, () => {});
const M = X.M, I0 = { lx: 0, ly: 0, rx: 0, ry: 0, fire: false, ads: false, pad: true };

// 构造一张带立交桥（东西向架在 3.2~3.6m，南北向从桥下 0m 穿行）和斜坡（0m 平滑升至 3.6m）的测试图
const BRIDGE_MAP = {
  format: 'apex-map-1',
  name: '立交桥测试',
  about: '用于测试立交桥上下穿行、斜坡与 3D 出生点',
  size: [40, 40],
  mirror: 'none',
  fence: 9,
  spawns: [[0, -16, 0], [-2, -16, 0], [2, -16, 0], [-4, -16, 0], [4, -16, 0]],
  spawns2: [[0, 16, 0], [-2, 16, 0], [2, 16, 0], [-4, 16, 0], [4, 16, 0]],
  duel: [0, -12, 0],
  duel2: [0, 12, 0],
  boxes: [
    // 桥体：横跨 x ∈ [-10, 10], z ∈ [-3, 3], y ∈ [3.2, 3.6]（下方净空 3.2m）
    { at: [0, 0], size: [20, 6], y: [3.2, 3.6], color: '#c8b28c', note: '立交桥面' },
    // 西侧上桥斜坡：x ∈ [-18, -10], z ∈ [-3, 3], 往 +x 从 0m 升到 3.6m
    { at: [-14, 0], size: [8, 6], h: 3.6, h0: 0, ramp: '+x', color: '#cdb083', note: '西斜坡' },
    // 东侧上桥斜坡：x ∈ [10, 18], z ∈ [-3, 3], 往 -x 从 0m 升到 3.6m
    { at: [14, 0], size: [8, 6], h: 3.6, h0: 0, ramp: '-x', color: '#cdb083', note: '东斜坡' },
    // 桥下挡视线的中央柱子（避开正中路径）
    { at: [-6, -8], size: [12, 1.2], h: 3.2, color: 'wall' },
    { at: [6, 8], size: [12, 1.2], h: 3.2, color: 'wall' },
    // 中央屏风（挡住两队出生点直视）
    { at: [0, -6], size: [8, 1], h: 2.5, color: 'wall' },
    // 桥下正中的出生点上方无阻挡，测试 3D 出生点落到桥下而不是桥顶
  ],
};

test('立交桥与斜坡：vetArena 通过、rawArena 往返保真、围墙高度生效', () => {
  const { map, bad, note } = X.vetArena(BRIDGE_MAP);
  assert.deepEqual(bad, []); assert.deepEqual(note, []);
  assert.equal(map.fence, 9);
  assert.equal(map.boxes[0].y0, 3.2); assert.equal(map.boxes[0].h, 3.6);
  assert.equal(map.boxes[1].r, '+x'); assert.equal(map.boxes[1].h0, 0);
  // 序列化往返（联机同步与本地存档）
  const rt = X.vetArena(X.rawArena(map));
  assert.deepEqual(rt.bad, []); assert.deepEqual(rt.note, []);
  assert.equal(rt.map.fence, 9);
  assert.equal(rt.map.boxes[0].y0, 3.2);
  assert.equal(rt.map.boxes[1].r, '+x');
  // 桥下出生点 [0, 0, 0] 必须落在地面 0m，而不是桥面 3.6m
  const underMap = { ...BRIDGE_MAP, duel: [0, 0, 0], duel2: [0, 12, 0] };
  const u = X.vetArena(underMap); assert.deepEqual(u.bad, []);
  const sp = X.onArena(X.cleanSpec(X.BID.duel.make(X.cleanT({}))), u.map);
  const g = new X.Game(X.cleanS({}), X.cleanT({}), sp, 1);
  assert.ok(Math.abs(g.pl.y) < 1, '桥下出生点应落地在 y=0，实际 ' + (g.pl.y / M).toFixed(2));
});

test('玩家物理：桥下自由穿行、桥下起跳顶头不穿模、顺着斜坡平滑上下与上桥', () => {
  const { map } = X.vetArena(BRIDGE_MAP);
  const sp = X.onArena(X.cleanSpec(X.BID.duel.make(X.cleanT({}))), map);
  const g = new X.Game(X.cleanS({}), X.cleanT({}), sp, 2); g.count = 0;
  // 1. 放到桥下 (0, 0, y=0)，起跳时头顶不得穿过桥底 y0 = 3.2m (126")
  g.pl.x = 0; g.pl.z = -X.AR.at * M; g.pl.y = 0; g.pl.ground = true;
  let maxHead = 0;
  for (let i = 0; i < 60; i++) {
    g.update(1 / 60, { ...I0, jumpHit: i === 0 });
    maxHead = Math.max(maxHead, g.pl.y + 72);
  }
  assert.ok(maxHead <= 3.2 * M + 1, '桥下起跳穿过了桥底：' + (maxHead / M).toFixed(2) + 'm');

  // 2. 走过桥下：从 z=-5m 走到 z=+5m 始终贴地 y=0
  g.pl.x = 0; g.pl.z = -(X.AR.at - 5) * M; g.pl.y = 0; g.pl.yaw = 0; g.pl.ground = true;
  for (let i = 0; i < 150; i++) g.update(1 / 60, { ...I0, ly: 1 });
  assert.ok(g.pl.z < -(X.AR.at + 3) * M, '没有从桥下穿过');
  assert.ok(g.pl.y < 1, '从桥下走过去不应瞬移到桥顶');

  // 3. 沿着西斜坡 (+x) 走上桥面 (3.6m)，再走到桥中央 (x=0, y=3.6m)
  g.pl.x = -19 * M; g.pl.z = -X.AR.at * M; g.pl.y = 0; g.pl.yaw = 90; g.pl.ground = true;
  for (let i = 0; i < 240; i++) g.update(1 / 60, { ...I0, ly: 1 });
  assert.ok(g.pl.x > -4 * M, '没有顺着斜坡走上桥面，当前 x=' + (g.pl.x / M).toFixed(2));
  assert.ok(Math.abs(g.pl.y - 3.6 * M) < 2, '桥面高度不对：' + (g.pl.y / M).toFixed(2) + 'm');

  // 4. 沿着西斜坡 (-x) 走下桥，过程中保持接地平滑下坡
  g.pl.x = -10 * M; g.pl.z = -X.AR.at * M; g.pl.y = 3.6 * M; g.pl.yaw = -90; g.pl.ground = true;
  let airFrames = 0;
  for (let i = 0; i < 120; i++) { g.update(1 / 60, { ...I0, ly: 1 }); if (!g.pl.ground) airFrames++; }
  assert.ok(g.pl.y < 2, '没有走下斜坡：' + (g.pl.y / M).toFixed(2));
  assert.equal(airFrames, 0, '下斜坡不应出现离地抖动，离地帧数 ' + airFrames);
});

test('射线与 2.5D 寻路：斜坡精确命中、桥面上下双层同时可寻路', () => {
  const { map } = X.vetArena(BRIDGE_MAP);
  const sp = X.onArena(X.cleanSpec(X.BID.duel.make(X.cleanT({}))), map);
  const g = new X.Game(X.cleanS({}), X.cleanT({}), sp, 3);
  const ramp = g.cover[1]; // 西斜坡 x ∈ [-18M, -10M], h: 0 -> 3.6M
  // 从斜坡低端上方 (y=2.5m) 水平射向中段 (x=-14m 处坡高 1.8m)，应穿过斜坡上方空间而不命中
  assert.equal(X.segBox(-19 * M, 2.5 * M, -X.AR.at * M, 5 * M, 0, 0, ramp), 2, '高射穿过斜坡低端上方不应被阻挡');
  // 从斜坡低端下方 (y=0.8m) 水平射向斜坡实心部分，必须精准命中在 x ≈ -18 + 8*(0.8/3.6) = -16.22m
  const hit = X.segBox(-19 * M, .8 * M, -X.AR.at * M, 9 * M, 0, 0, ramp);
  const hitX = (-19 + 9 * hit);
  assert.ok(hit < 1 && Math.abs(hitX - (-18 + 8 * (.8 / 3.6))) < .1, '斜坡命中点不对：x=' + hitX.toFixed(2));

  // 2.5D 寻路：同一 (x=0, z=0) 处既有桥下节点 (0m) 也有桥上节点 (3.6m)
  const nav = g.nav;
  const under = nav.cell(0, -X.AR.at * M, 0);
  const over = nav.cell(0, -X.AR.at * M, 3.6 * M);
  assert.ok(under >= 0 && over >= 0 && under !== over, '桥下和桥上应是两个独立的导航层');
  assert.ok(Math.abs(nav.H[under]) < 2 && Math.abs(nav.H[over] - 3.6 * M) < 2);
  // 从桥下南侧到桥下北侧可直接从桥下穿行
  const pUnder = nav.path(0, -(X.AR.at - 4) * M, 0, 0, -(X.AR.at + 4) * M, 0);
  assert.ok(pUnder && pUnder.length >= 1, '桥下应连通');
  // 从桥下到桥面中央必须绕到斜坡再上桥，不能直接穿楼板
  const pUp = nav.path(0, -X.AR.at * M, 0, 0, -X.AR.at * M, 3.6 * M);
  assert.ok(pUp && pUp.some(([x]) => Math.abs(x) > 9 * M), '从桥下到桥顶必须绕行斜坡，路径：' + JSON.stringify(pUp.map(p => [+(p[0] / M).toFixed(1), +(-p[1] / M - X.AR.at).toFixed(1)])));
});

test('渲染网格：悬空板带底面，斜坡法线朝上', () => {
  const m1 = new X.Mesh(); m1.box(0, 100, 0, 50, 120, 50, [1, 1, 1], 0, true);
  assert.equal(m1.v.length / 14, 36, '带底面的箱子应有 6 面 12 三角形 36 顶点');
  const m2 = new X.Mesh(); m2.ramp(0, 0, 0, 100, 50, 100, 0, '+x', [1, 1, 1], [1, 1, 1]);
  assert.ok(m2.v.length > 0 && m2.v[4] > 0, '斜坡顶面法线 y 分量应朝上');
});
