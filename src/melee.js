// ───────────────────────── 传家宝的动作和特效（模型在 heirs.js） ─────────────────────────
// ── 动作。一帧是 [时间, 右手, 左手]，手是 [右, 上, 后, 右转, 抬头, 侧倾, 绕手指转的角度, 往指尖挪多少]；左手不写就是右手的镜像 ──
// null 是待机的姿势，第一帧写 null 是接着当时的姿势动；第 9 个数是 1 的，前面几个数加在待机上。每一帧之间用曲线接，经过时不停顿
const IDLE_AT = { bat: [7.4, -6.9, -16.4, -18, 50, 8, 0, 0], claw: [5.7, -5, -14.4, -40, 12, -22, 0, 0], twin: [8.6, -5.7, -16.4, -5, 27, 22, 0, 0], glove: [6.2, -6.6, -18.5, -13, 40, -74, 0, 0], kunai: [5.8, -5.1, -15, -46, 16, -24, 0, 0], reader: [5.6, -7.6, -17.5, 2, 12, -4, 0, 0], none: [5.1, -5.7, -15.8, -12, 24, -98, 0, 0] };
// 跑起来：棒球棍扛在肩上，爪子刀压低朝前，双刀在身前低低地交叉，拳套前后摆，苦无横在胸前，阅读器竖起来靠近身体
const RUN_AT = { bat: [8.8, -7, -14.6, 10, 80, -32, 0, 0], claw: [4.4, -6.1, -14.2, -66, -2, -18, 0, 0], twin: [7.4, -7, -14.4, -44, -4, 34, 0, 0], glove: [6.4, -7.6, -17.5, -26, 30, -80, 0, 0], kunai: [4.6, -5.9, -14.6, -74, 2, -26, 0, 0], reader: [5, -7.9, -16, -38, 28, -14, 0, 0], none: [5.2, -6.6, -14.8, -20, 22, -98, 0, 0] };
// 开始跑和停下来时在手里转一下：spin 转多少度，hop 是中途手抬高、偏开多少，mid 是中途挪到哪（1 是套在食指上）
const FLIP = { bat: { spin: 0, hop: [-.6, 1.4, -.8, -10, -16, -8] }, claw: { spin: -360, hop: [.9, .2, -1.4, 10, 2, -14], mid: 1 }, twin: { spin: -360, hop: [.6, 1.4, -.8, 4, 12, 10], mid: 1 }, glove: { spin: 0, hop: [0, .8, -.6, 0, 6, 0] }, kunai: { spin: -360, hop: [1.2, -.6, -1, 10, -10, -14], mid: 1 }, reader: { spin: 0, hop: [0, .9, -.5, 0, 8, 0] }, none: { spin: 0, hop: [0, 0, 0, 0, 0, 0] } };
// 怎么拿：two 是两只手都有；spin 是在手里转的时候刀在食指的哪里，绕着指头转（圆环套在食指上，双刀在指尖外侧），不从拳头里穿过去；mech 是机器人，不戴手套，小臂是机械的
const KIND = { bat: { roll: true }, claw: { spin: -2.85 }, twin: { two: true, spin: -4.05 }, glove: { two: true, mech: true }, kunai: { spin: -2.85 }, reader: { gun: true }, none: { two: true } };
// 手肘在屏幕外面。转刀的时候往外让（刀会扫到后面），拿枪和阅读器的时候放低（不蹭到枪托）。空着的那只手：平时垂在左下角，跑起来跟着步子露一下
const ELBOW = [11, -9.5, 1.5], ELBOW_OUT = [17, -6, -9], ELBOW_LOW = [9.5, -18, 1], ELBOW_FORE = [-12, -18, 0], ELBOW_WIDE = [22, -13, -9], flipX = v => [-v[0], v[1], v[2]], AS_IS = unit34(), FREE_AT = [5.2, -7.3, -13.2, -14, 18, -74, 0, 0], LOW = [8, -18, -11, 10, -30, 10, 0, 0], HOME = [[0, null], [.24, null]], AWAY = [[0, null], [.13, null]];
const ACT = {
  bat: {
    draw: [[0, [8, -20, -11, 24, -60, 20, -120, 0]], [.2, [7, -7, -16.6, -12, 62, 4, -30, 0]], [.36, [6.9, -5.6, -17, -20, 58, 7, 4, 0]], [.52, [.2, -.5, 0, 1, -4, 0, 0, 0, 1]], [.66, null]],
    hit: [
      [[0, null], [.1, [10.4, -.6, -12.8, 54, 56, 40, 0, 0]], [.18, [2.4, -1.8, -20, -26, 10, -34, 0, 0]], [.27, [-7, -5.6, -17.4, -96, -8, -78, 0, 0]], [.38, [-6.2, -8.8, -15.4, -88, 6, -66, 0, 0]], [.53, [-.7, .8, 0, -5, -5, -5, 0, 0, 1]], [.68, null]],
      [[0, null], [.11, [-4.6, -4.2, -14.2, -84, 2, -44, 0, 0]], [.19, [3, -2, -20.6, 18, 10, 28, 0, 0]], [.28, [10.2, -.8, -16.6, 82, 26, 62, 0, 0]], [.39, [10.2, -4.6, -15.2, 58, 40, 40, 0, 0]], [.53, [.6, -.6, 0, 5, 4, 5, 0, 0, 1]], [.68, null]],
      [[0, null], [.12, [5.4, 4.4, -11, 4, 114, 2, 0, 0]], [.19, [3, -1.2, -20.4, -6, 14, 0, 0, 0]], [.27, [2.6, -7, -20, -8, -32, 0, 0, 0]], [.38, [3, -9.4, -18.6, -8, -24, 2, 0, 0]], [.53, [0, .9, 0, 0, 5, 0, 0, 0, 1]], [.68, null]],
    ],
    look: [[0, null, LOW], [.36, [6.6, -3, -20.2, -64, 10, 6, 0, 0], LOW], [.9, [6.4, -2.7, -20.4, -62, 12, 6, 170, 0], LOW], [1.42, [6.6, -3, -20.2, -64, 10, 6, 360, 0], [7.4, -9.4, -18, -20, 16, 70, 0, 0]], [1.66, [6.4, -3.6, -19.4, -66, 24, 4, 360, 0], [6.9, -5.4, -19.4, -24, 14, 82, 0, 0]], [1.82, [6.3, -4.6, -19.2, -68, 5, 2, 360, 0], [6.9, -6.1, -19.22, -24, 12, 84, 0, 0]], [2, [6.4, -3.6, -19.4, -66, 22, 4, 360, 0], [6.9, -5.5, -19.3, -24, 14, 82, 0, 0]], [2.16, [6.3, -4.6, -19.2, -68, 5, 2, 360, 0], [6.9, -6.1, -19.22, -24, 12, 84, 0, 0]], [2.4, [6.8, -4.8, -18, -40, 40, 6, 360, 0], [7.4, -9, -18, -20, 12, 74, 0, 0]], [2.7, [0, 0, 0, 0, 0, 0, 360, 0, 1], LOW]],
    fid: [[0, null], [.24, [.1, 1, -.4, -2, 9, -2, 60, 0, 1]], [.46, [0, -.7, .2, 1, -8, 2, 130, 0, 1]], [.68, [.1, .8, -.3, -1, 7, -1, 230, 0, 1]], [.9, [0, -.4, .1, 1, -4, 1, 330, 0, 1]], [1.12, [0, 0, 0, 0, 0, 0, 360, 0, 1]]],
  },
  claw: {
    draw: [[0, [7, -17, -11, 10, -20, 0, -900, 1]], [.18, [5.4, -5, -14.4, -34, 24, -10, -560, 1]], [.38, [5.4, -4.2, -14.8, -40, 20, -16, -14, 1]], [.52, [-.1, -.3, 0, 0, -3, 2, 0, .3, 1]], [.66, null]],
    hit: [
      [[0, null], [.07, [8.8, .2, -11.8, 20, 34, 30, 0, 0]], [.155, [1.8, -1.6, -17.8, -44, 2, -28, 0, 0]], [.24, [-5.6, -5.2, -16, -102, -16, -62, 0, 0]], [.34, [-4.6, -7.6, -14.6, -92, -6, -54, 0, 0]], [.49, [-.6, .7, -.3, -4, 4, -4, 0, 0, 1]], [.63, null]],
      [[0, null], [.08, [-4.6, -4.8, -13.6, -112, -12, -92, 0, 0]], [.165, [2.2, -1.8, -17.8, -44, 6, -118, 0, 0]], [.25, [8.4, .8, -15.2, 18, 20, -136, 0, 0]], [.35, [8.6, -2.8, -14.2, 2, 18, -96, 0, 0]], [.5, [.6, -.5, 0, 3, -3, -6, 0, 0, 1]], [.64, null]],
      [[0, null], [.09, [4.8, 3.4, -11.8, -28, 66, -18, 0, 0]], [.17, [2, -1.4, -18.4, -32, -8, -14, 0, 0]], [.25, [.8, -7.2, -17, -32, -58, -10, 0, 0]], [.35, [1.8, -8.8, -15.4, -34, -44, -12, 0, 0]], [.5, [0, .8, 0, 0, 6, 0, 0, 0, 1]], [.64, null]],
    ],
    look: [[0, null], [.32, [3.8, -2.4, -13.4, -62, 22, 6, 0, 0]], [.62, [3.8, -2, -13.1, -58, 27, 64, 0, 0]], [.86, [3.9, -2.2, -13.2, -58, 25, 70, 0, 0]], [1.12, [4.4, -2.5, -13.6, -46, 20, 4, -40, 1]], [1.5, [4.4, -1.9, -13.4, -46, 23, 4, -700, 1]], [1.96, [4.4, -2.1, -13.4, -46, 21, 4, -1436, 1]], [2.16, [4.9, -3.2, -13.8, -42, 18, -8, -1440, .4]], [2.36, [-.1, -.3, 0, 0, -3, 2, -1440, 0, 1]], [2.55, [0, 0, 0, 0, 0, 0, -1440, 0, 1]]],
    fid: [[0, null], [.22, [5.2, -4.1, -14.4, -38, 20, -14, -6, 1]], [.44, [5.2, -3.8, -14.4, -38, 22, -12, -380, 1]], [.66, [5.3, -4.1, -14.4, -39, 18, -16, -716, 1]], [.82, [5.5, -4.7, -14.4, -40, 14, -20, -720, .35]], [.98, [0, 0, 0, 0, 0, 0, -720, 0, 1]]],
  },
  twin: {
    draw: [[0, [8, -18, -11, 10, -30, 10, -30, 1]], [.18, [6.6, -6, -16.4, -30, 44, 4, -110, 1]], [.34, [7, -5, -17, -24, 52, 10, -350, 1]], [.48, [.2, -.3, 0, 1, -4, 1, -360, .3, 1]], [.6, [.1, -.2, 0, 0, -2, 0, -360, 0, 1]], [.7, [0, 0, 0, 0, 0, 0, -360, 0, 1]]],
    hit: [
      [[0, null, null], [.09, [11, 1.2, -12.6, 40, 66, 42, 0, 0], [.6, -1.2, .6, 6, -6, 6, 0, 0, 1]], [.17, [2.6, -1.8, -20, -30, 14, -24, 0, 0], [.8, -1.6, .8, 8, -8, 8, 0, 0, 1]], [.26, [-6, -7, -18, -84, -12, -58, 0, 0], [.8, -1.6, .8, 8, -8, 8, 0, 0, 1]], [.36, [-4.6, -9.6, -16, -74, 0, -46, 0, 0], [.4, -.8, .4, 4, -4, 4, 0, 0, 1]], [.52, [-.6, .7, 0, -4, 4, -4, 0, 0, 1], null], [.66, null, null]],
      [[0, null, null], [.09, [.6, -1.2, .6, 6, -6, 6, 0, 0, 1], [11, 1.2, -12.6, 40, 66, 42, 0, 0]], [.17, [.8, -1.6, .8, 8, -8, 8, 0, 0, 1], [2.6, -1.8, -20, -30, 14, -24, 0, 0]], [.26, [.8, -1.6, .8, 8, -8, 8, 0, 0, 1], [-6, -7, -18, -84, -12, -58, 0, 0]], [.36, [.4, -.8, .4, 4, -4, 4, 0, 0, 1], [-4.6, -9.6, -16, -74, 0, -46, 0, 0]], [.52, null, [-.6, .7, 0, -4, 4, -4, 0, 0, 1]], [.66, null, null]],
      [[0, null], [.11, [10, 2.4, -12, 24, 88, 32, 0, 0]], [.19, [2.6, -1.6, -20.2, -26, 16, -20, 0, 0]], [.28, [-3.6, -6.8, -18, -66, -12, -44, 0, 0]], [.39, [-1.6, -9.2, -16.4, -50, 4, -28, 0, 0]], [.54, [-.3, .8, 0, -3, 5, -2, 0, 0, 1]], [.68, null]],
    ],
    look: [[0, null], [.36, [4.4, -4.8, -17, -34, 62, -8, 0, 0]], [.72, [4.4, -4.4, -17, -34, 65, 70, 0, 0]], [.96, [4.4, -4.6, -17, -34, 64, 78, 0, 0]], [1.2, [7.4, -5, -17, -14, 42, 10, 0, .3]], [1.38, [8, -4.4, -17.2, -12, 44, 10, -20, 1]], [1.66, [8, -4.2, -17.2, -12, 44, 10, -400, 1]], [1.94, [8, -4.6, -17, -12, 42, 11, -714, 1]], [2.1, [8.2, -6.4, -16.6, -12, 38, 13, -720, .35]], [2.26, [8.6, -7.4, -16.4, -12, 32, 16, -720, 0]], [2.5, [0, 0, 0, 0, 0, 0, -720, 0, 1]]],
    fid: [[0, null, null], [.18, [8, -5.8, -16.4, -10, 44, 14, 0, .4], [.2, -.3, 0, 0, -2, 0, 0, 0, 1]], [.34, [8.2, -5.2, -16.6, -10, 46, 13, -24, 1], [.2, -.4, 0, 0, -3, 0, 0, 0, 1]], [.62, [8.2, -5, -16.6, -10, 46, 13, -352, 1], [.2, -.4, 0, 0, -3, 0, 0, 0, 1]], [.77, [8.4, -6.6, -16.2, -8, 34, 17, -360, .35], null], [.9, [0, .2, 0, 0, 2, 0, -360, 0, 1], null], [1.06, [0, 0, 0, 0, 0, 0, -360, 0, 1], null]],
  },
  // 拳套：第 8 个数是拳头弹出去多远（英寸），第 7 个是拳头绕自己转多少
  glove: {
    draw: [[0, LOW], [.2, [3, -4.6, -18, -62, 24, -78, 0, 0]], [.27, [2.5, -4.5, -18.2, -70, 22, -78, 0, 0]], [.36, [4.2, -4.6, -18, -44, 32, -76, 0, 0]], [.56, null]],
    hit: [
      [[0, null], [.1, [6.8, -6.2, -13.8, -10, 24, -68, 0, 0]], [.165, [6.3, -3.7, -17.4, -19, 8, -80, 0, 6.2]], [.205, [5.8, -3.6, -18.4, -19, 8, -80, 0, 7.6]], [.28, [5.9, -3.7, -18.2, -19, 9, -80, 0, 6.4]], [.35, [5.9, -3.8, -18.2, -19, 10, -80, 0, 7.1]], [.49, [6.4, -5.4, -17.9, -17, 27, -77, 0, 1.2]], [.58, [0, .6, 0, 0, 4, 0, 0, 0, 1]], [.72, null]],
      [[0, null, null], [.075, [8.6, -5, -14.4, 2, 30, -58, 0, 0], [.5, -.3, -.6, 4, 2, 0, 0, 0, 1]], [.165, [1.6, -2.1, -23.2, -5, 4, -86, 0, 2.4], [.9, -.6, 1.2, 6, 0, 0, 0, 0, 1]], [.225, [1.4, -2.2, -23.6, -5, 3, -87, 0, 3], [.9, -.6, 1.2, 6, 0, 0, 0, 0, 1]], [.36, [4.7, -4.7, -18.6, -12, 24, -80, 0, .3], [.3, -.2, .3, 2, 0, 0, 0, 0, 1]], [.5, [.2, .5, 0, 0, 3, 0, 0, 0, 1], null], [.64, null, null]],
      [[0, null, null], [.085, [.4, -.4, .4, -2, 0, 0, 0, 0, 1], [9.8, -3.4, -15.8, 20, 14, -52, 0, 0]], [.17, [.8, -.8, 1, 4, 0, 0, 0, 0, 1], [2.2, -2.4, -21.4, -58, 6, -62, 0, 1.2]], [.25, [.8, -.8, 1, 4, 0, 0, 0, 0, 1], [-4.4, -3.6, -19, -98, 0, -60, 0, .6]], [.38, [.3, -.3, .4, 2, 0, 0, 0, 0, 1], [.6, -6.4, -16.8, -56, 16, -66, 0, 0]], [.53, null, [-.3, .6, 0, 0, 4, 0, 0, 0, 1]], [.67, null, null]],
    ],
    look: [[0, null, null], [.34, [3.6, -3.2, -17, -4, 58, -90, 0, 0]], [.86, [3.6, -3, -17, -4, 61, -90, 0, 0]], [1.04, [3.9, -3.6, -17.4, -56, 26, -80, 0, 0]], [1.14, [2.5, -3.7, -17.6, -72, 22, -78, 0, 0]], [1.27, [4.1, -3.6, -17.4, -56, 26, -80, 0, 0]], [1.38, [2.5, -3.7, -17.6, -72, 22, -78, 0, 0]], [1.62, [3.2, -5.2, -18, -4, 64, -88, 0, 0], [6.8, -7.4, -18, -22, 34, -74, 0, 0]], [1.72, [3.7, -5.4, -18, 6, 62, -88, 0, 0], [6.8, -7.5, -18, -22, 34, -74, 0, 0]], [1.82, [2.8, -5.5, -18, -12, 62, -88, 0, 0], [6.8, -7.4, -18, -22, 34, -74, 0, 0]], [1.94, [3.2, -6, -18, -4, 68, -88, 0, 8], [6.8, -7.4, -18, -22, 34, -74, 0, 0]], [2.05, [3.2, -5.6, -18, -4, 67, -88, 0, 6.2], [6.6, -7, -18, -24, 36, -74, 0, 0]], [2.18, [3.2, -5.7, -18, -4, 68, -88, 0, 7.4], [5, -4, -18.4, -34, 36, -78, 0, 0]], [2.42, [3.2, -5.7, -18, -4, 67, -88, 0, 6.9], [-.6, 4.6, -20.6, -52, 6, -84, 0, 0]], [2.62, [3.3, -6.2, -18, -4, 64, -88, 0, .2], [-1.2, -1.2, -19.6, -58, 2, -84, 0, 0]], [2.8, [4, -5.4, -18, -8, 56, -84, 0, 0], [2.4, -4, -18.4, -40, 20, -80, 0, 0]], [3.15, null, null]],
    fid: [[0, null, null], [.16, [.4, .4, 1.4, 2, 2, 0, 0, 0, 1], [-.6, .3, -.8, 2, -4, 0, 0, 0, 1]], [.3, [-2.6, 1.8, -3.6, 4, -22, -4, 0, .8, 1], [.4, -.2, .8, 0, 2, 0, 0, 0, 1]], [.46, [.2, .2, .6, 0, 2, 0, 0, 0, 1], [.2, .3, 1.2, 2, 2, 0, 0, 0, 1]], [.6, [.4, -.2, .8, 0, 2, 0, 0, 0, 1], [-2.6, 1.8, -3.6, 4, -22, -4, 0, .8, 1]], [.78, [0, .3, 0, 0, 2, 0, 0, 0, 1], [0, .2, .4, 0, 2, 0, 0, 0, 1]], [1, null, null]],
  },
  // 苦无：检视的时候丢进传送门，再从另一个门里掉回手上（在 TOSS 里）
  kunai: {
    draw: [[0, [7, -17, -11, 10, -20, 0, -720, 1]], [.2, [5.4, -4.6, -14.8, -40, 28, -12, -300, 1]], [.37, [5.5, -4.4, -15.2, -46, 22, -20, -10, 1]], [.5, [-.1, -.3, 0, 0, -3, 2, 0, .3, 1]], [.64, null]],
    hit: [
      [[0, null], [.09, [7, -3.4, -10.6, -16, 10, -44, 0, 0]], [.165, [1.7, -2.2, -20.4, -5, 5, -76, 0, 0]], [.23, [1.5, -2.3, -20.8, -5, 4, -80, 0, 0]], [.35, [3.8, -4.4, -16.8, -22, 10, -50, 0, 0]], [.5, [-.1, .6, 0, 0, 4, 0, 0, 0, 1]], [.62, null]],
      [[0, null], [.075, [8.8, .4, -12.2, 16, 34, 26, 0, 0]], [.16, [1.8, -1.6, -18, -44, 4, -24, 0, 0]], [.245, [-5.8, -5.2, -16.2, -104, -14, -58, 0, 0]], [.345, [-4.8, -7.6, -14.8, -92, -6, -50, 0, 0]], [.5, [-.6, .7, -.3, -4, 4, -4, 0, 0, 1]], [.64, null]],
      [[0, null], [.085, [-4.8, -4.6, -13.8, -114, -10, -88, 0, 0]], [.17, [2.2, -1.8, -18, -44, 6, -112, 0, 0]], [.255, [8.6, .8, -15.4, 16, 18, -132, 0, 0]], [.355, [8.8, -2.8, -14.4, 0, 16, -94, 0, 0]], [.51, [.6, -.5, 0, 3, -3, -6, 0, 0, 1]], [.65, null]],
    ],
    look: [[0, null], [.26, [4.2, -3.2, -15, -52, 24, 2, 0, 0]], [.44, [4.3, -2.9, -15, -50, 26, 0, -14, 1]], [.76, [4.3, -2.6, -14.9, -50, 27, 0, -560, 1]], [1.06, [4.3, -2.9, -15, -50, 25, 0, -1074, 1]], [1.2, [4.8, -3.2, -14.2, -36, 25, -10, -1080, .3]], [1.32, [6, -3.6, -12.4, -8, 26, -30, -1080, 0]], [1.46, [3.6, -2.4, -17.8, -6, 10, -34, -1080, 0]], [1.62, [3.8, -4.2, -16.6, -8, 2, -34, -1080, 0]], [1.95, [4.8, -4.8, -15.6, -12, 20, -30, -1080, 0]], [2.32, [4.9, -4.4, -15.6, -14, 22, -30, -1080, 0]], [2.46, [5, -5.9, -15.2, -16, 8, -30, -1080, 0]], [2.66, [5, -4.2, -15.2, -38, 22, -14, -1086, 1]], [2.94, [5.1, -3.9, -15.1, -42, 24, -14, -1430, 1]], [3.1, [5.3, -4.5, -15, -45, 19, -20, -1440, .35]], [3.28, [0, 0, 0, 0, 0, 0, -1440, 0, 1]]],
    fid: [[0, null], [.22, [5.3, -4.2, -15, -44, 24, -16, -6, 1]], [.46, [5.3, -3.8, -15, -44, 26, -14, -400, 1]], [.7, [5.4, -4.1, -15, -45, 22, -18, -716, 1]], [.86, [5.6, -4.8, -15, -45, 18, -22, -720, .35]], [1.02, [0, 0, 0, 0, 0, 0, -720, 0, 1]]],
  },
  // 阅读器：第 7 个数是转头转多少，第 8 个是天线翻开多少（0 收着，1 张开，1.6 往前抓）
  reader: {
    draw: [[0, LOW], [.22, [5, -5.6, -17.2, -6, 32, -8, 0, .2]], [.38, [5.2, -6.6, -17.4, -2, 22, -6, 180, 1.1]], [.54, [5.5, -7.4, -17.5, 1, 14, -4, 350, .7]], [.74, [0, 0, 0, 0, 0, 0, 360, 0, 1]]],
    hit: [
      [[0, null], [.1, [5.2, -2.4, -13, -4, 52, -4, 0, .8]], [.175, [2.4, -5.2, -21, -4, 2, -3, 200, 1.5]], [.27, [2.2, -6.8, -20.6, -4, -8, -2, 470, 1.4]], [.4, [3.4, -8.8, -18.8, -3, -2, -3, 640, .6]], [.55, [0, .6, 0, 0, 4, 0, 716, .1, 1]], [.68, [0, 0, 0, 0, 0, 0, 720, 0, 1]]],
      [[0, null], [.085, [6.8, -6.6, -13.6, 0, 14, -8, 0, .5]], [.165, [2.1, -5.6, -21.8, -4, 4, -4, 190, 1.55]], [.25, [2, -5.7, -22, -4, 3, -4, 420, 1.5]], [.38, [4.5, -7, -18.8, -3, 9, -4, 620, .7]], [.54, [0, .5, 0, 0, 3, 0, 714, .1, 1]], [.67, [0, 0, 0, 0, 0, 0, 720, 0, 1]]],
      [[0, null], [.09, [9.6, -4.8, -14, 28, 14, 16, 0, .9]], [.17, [2.6, -5.4, -20.4, -20, 4, -12, 190, 1.35]], [.26, [-4.4, -7.4, -18, -58, -6, -30, 420, 1.25]], [.38, [-2.6, -9.4, -16.6, -44, 2, -18, 620, .6]], [.55, [-.4, .7, 0, -3, 4, -3, 714, .1, 1]], [.69, [0, 0, 0, 0, 0, 0, 720, 0, 1]]],
    ],
    look: [[0, null, LOW], [.4, [2.9, -4.7, -16, 6, 23, -2, 0, 0], [4.6, -9.3, -6.6, -22, 10, -66, 0, 0]], [.74, [2.8, -4.4, -16, 6, 24, -1, 0, 0], [1.8, -2.16, -7.65, -34, -2, -70, 0, 0]], [.88, [2.8, -4.55, -16.1, 6, 23, -1, 0, 0], [1.66, -2.65, -8.2, -34, -8, -70, 0, 0]], [1.02, [2.8, -4.4, -16, 6, 24, -1, 0, 0], [1.4, -2.16, -7.75, -34, -2, -70, 0, 0]], [1.16, [2.8, -4.55, -16.1, 6, 23, -1, 0, 0], [1, -2.6, -8.25, -34, -8, -70, 0, 0]], [1.32, [2.8, -4.4, -16, 6, 24, -1, 0, 0], [1.6, -2.56, -7.45, -34, 0, -70, 0, 0]], [1.7, [2.9, -4.3, -16, 6, 24, -1, 0, 0], [5.4, -11, -7.6, -20, 6, -66, 0, 0]], [2.5, [3, -4.5, -16, 7, 24, 0, 0, 0], LOW], [2.78, [3.6, -6, -16.4, 2, 36, -4, 60, .7], LOW], [3, [3.7, -6, -16.6, 0, 38, -4, 300, 1.1], LOW], [3.4, [3.7, -5.9, -16.6, 0, 38, -4, 900, 1.05], LOW], [3.66, [4.8, -7, -17.2, 1, 20, -4, 1070, .4], LOW], [3.9, [0, 0, 0, 0, 0, 0, 1080, 0, 1], LOW]],
    fid: [[0, null, LOW], [.28, [.0, .5, .4, 2, 4, 0, 0, 0, 1], [-1, -5.6, -13.6, 10, 14, -20, 0, 0]], [.42, [.6, .2, 0, 6, 2, 5, 0, .5, 1], [-3.3, -4.9, -15, 4, 10, -10, 0, 0]], [.55, [0, .5, 0, 1, 3, 0, 90, 1, 1], [-1.2, -5.4, -13.8, 10, 14, -20, 0, 0]], [.68, [.6, .2, 0, 6, 2, 5, 200, .8, 1], [-3.3, -4.9, -15, 4, 10, -10, 0, 0]], [.95, [0, .3, 0, 0, 2, 0, 340, .3, 1], [4.6, -13, -11, -24, 0, -14, 0, 0]], [1.15, [0, 0, 0, 0, 0, 0, 360, 0, 1], LOW]],
  },
  none: {
    draw: [[0, LOW], [.34, null]],
    hit: [[[0, null, null], [.07, [7.4, -5.8, -11.6, 2, 18, -52, 0, 0], [.8, -.8, .8, 4, 0, 0, 0, 0, 1]], [.16, [1.5, -2.4, -21, -6, 3, -86, 0, 0], [1.2, -1.4, 1.4, 6, 0, 0, 0, 0, 1]], [.24, [1.6, -2.7, -20.2, -6, 3, -86, 0, 0], [1, -1.2, 1.2, 6, 0, 0, 0, 0, 1]], [.41, [4.8, -6.4, -14.4, -12, 24, -74, 0, 0], null], [.58, null, null]], [[0, null, null], [.07, [.8, -.8, .8, 4, 0, 0, 0, 0, 1], [7.4, -5.8, -11.6, 2, 18, -52, 0, 0]], [.16, [1.2, -1.4, 1.4, 6, 0, 0, 0, 0, 1], [1.5, -2.4, -21, -6, 3, -86, 0, 0]], [.24, [1, -1.2, 1.2, 6, 0, 0, 0, 0, 1], [1.6, -2.7, -20.2, -6, 3, -86, 0, 0]], [.41, null, [4.8, -6.4, -14.4, -12, 24, -74, 0, 0]], [.58, null, null]]],
    look: null, fid: null,
  },
};
// 身体一下子的动作带着手走，加在别的动作上面。蹬墙：手甩下去再荡上来，过头一点；MB：往后一坐再往前送
const BUMP = {
  kick: [[0, null], [.08, [1.4, -7.4, 1.6, -6, -30, 14]], [.18, [2, -1, .6, 20, 24, -24]], [.28, [.4, 2, -.6, 8, 12, -8]], [.4, [-.2, -.5, .1, -2, -3, 3]], [.54, null]],
  mb: [[0, null], [.09, [.4, -3.6, 2, 0, -16, 6]], [.22, [0, 1.6, -.8, 0, 9, -5]], [.34, [0, -.3, .1, 0, -2, 1]], [.46, null]],
};
// 苦无丢进传送门：t 依次是出手、碰到第一个门、从第二个门出来、接住；a、b 是两个门在画面里的位置
const TOSS = { t: [1.45, 1.6, 1.86, 2.38], a: [-3.4, 1.6, -30], b: [3.4, 4.6, -23], out: [4.4, 3.9, -17] };
// 左手什么时候来帮忙（秒），平时是垂着的
const HELP = { bat: { look: [1.2, 2.62, CUP] }, reader: { look: [.36, 1.75, POINT], fid: [.06, 1, FLAT] } };
// 动作做到第几秒出什么声音
const CUE = { bat: { look: [[1.8, 'slap'], [2.14, 'slap']] }, glove: { draw: [[.26, 'bump']], look: [[1.13, 'bump'], [1.37, 'bump'], [1.88, 'spring'], [2.6, 'bump']] }, kunai: { look: [[.44, 'blade'], [1.5, 'portal'], [1.84, 'portal'], [2.38, 'slap']], fid: [[.24, 'blade']] }, reader: { draw: [[.34, 'spark']], look: [[.88, 'key'], [1.16, 'key'], [1.7, 'chirp'], [2.8, 'spark'], [3.1, 'spark']], fid: [[.42, 'slap'], [.68, 'slap'], [.72, 'spark']] } };
// ── 屏幕上的像素图案：一行一行，用 / 隔开，# 是亮的格子。拆成一条一条的横线，画起来省事 ──
const sprite = (s, w) => { const rows = s.split('/'), runs = []; rows.forEach((r, y) => { for (const m of r.matchAll(/#+/g)) runs.push([y, m.index, m.index + m[0].length]); }); return { w: w || Math.max(...rows.map(r => r.length)), h: rows.length, runs }; };
const MOUTH = '///.#.........#/.##.......##/..##.....##/...#######/.....###/', FACES = Object.fromEntries(Object.entries({
  smile: '//...##...##/...##...##/...##...##' + MOUTH, blink: '////..####.####' + MOUTH, wink: '//...##/...##...####/...##' + MOUTH, love: '///.#.#.....#.#/#####...#####/#####...#####/.###.....###/..#.......#//...#.....#/....#####//', fight: '//..#.......#/...##...##/....#...#/...##...##///...#######/...#.#.#.#/...#######//',
  wow: '//...##...##/...##...##/...##...##//.....###/....#...#/....#...#/....#...#/.....###//', ko: '///.#...#..###/.#..#..#...#/.#.#...#...#/.##....#...#/.#.#...#...#/.#..#..#...#/.#...#..###///', dizzy: '//..#.#...#.#/...#.....#/..#.#...#.#////....#.#.#/...#.#.#.#///',
}).map(([k, v]) => [k, sprite(v, 13)]));
// 护腕的灯带：54 格正好绕一圈
const LETTER = { P: '####/#...#/#...#/####/#/#/#', O: '.###/#...#/#...#/#...#/#...#/#...#/.###', W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', B: '####/#...#/#...#/####/#...#/#...#/####', A: '.###/#...#/#...#/#####/#...#/#...#/#...#', M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', '!': '#/#/#/#/#//#', '~': '///#...#/.#.#.#.#/..#...#' };
const BAND = (() => { const runs = []; let x = 0; for (const ch of 'POW! ~ BAM! ') { if (ch === ' ') { x += 2; continue; } const g = sprite(LETTER[ch]); for (const [y, a, b] of g.runs) for (let i = a; i < b; i += 2) runs.push([y, x + i, x + Math.min(b, i + 2)]); x += g.w + 1; } return { n: 54, runs }; })();
// 阅读器屏幕里的小水怪、鱼、心、闪电
const NEEDS = '...........###/..........#.###/..........#####/..........##/..........##/#........###/##..#######/.##########/..#########/...#######/', PET = [sprite(NEEDS + '...##...##/...##...##', 16), sprite(NEEDS + '..##....##/..#......#', 16)], FISH = sprite('..###..#/.#.####/########/.######/..###..#'), HEART = sprite('.##.##/#######/#######/.#####/..###/...#'), DOT = sprite('#'), BOLT = sprite('.....####/....####/...####/..####/.########/....####/...####/...###/..###/..##/.##/.#');
// 曲线在一帧上的斜率：两边方向相反就是拐点，速度为零；同方向就取中间，不会冲过头。h 是两边各隔多久
const bend = (a, b, ha, hb) => (a * b <= 0 ? 0 : 3 * (ha + hb) / ((2 * hb + ha) / a + (hb + 2 * ha) / b));
const curve = (a, b, ma, mb, h, u) => { const v = u * u, w = v * u; return (2 * w - 3 * v + 1) * a + (w - 2 * v + u) * h * ma + (3 * v - 2 * w) * b + (w - v) * h * mb; };

// ── 手里的传家宝：现在是哪个动作、每只手在哪、光带和火焰 ──
class Blade {
  constructor() {
    const m = () => [new Float32Array(16), new Float32Array(16)], q = () => [new Float64Array(8), new Float64Array(8)]; this.id = 'claw'; this.on = this.out = this.grip = false; this.clock = 0; this.M = m(); this.I = m(); this.A = m(); this.L = new Float32Array(16); this.n = 0; this.info = null; this.glow = [1, 1, 1];
    // cur 是现在的姿势，vel 是它变得多快，from 是动作开始时的姿势；X 是惯性、脚步加起来的偏移，P、V 是惯性那六根弹簧
    this.cur = q(); this.vel = q(); this.from = [...q(), ...q()]; this.K = [0, 1, 2, 3].map(() => new Float64Array(8)); this.X = new Float64Array(6); this.P = new Float64Array(6); this.V = new Float64Array(6); this.Q = new Float64Array(8); this.side = new Float64Array(8); this.u = this.run = this.idle = this.stop = this.lift = this.far = this.down = 0; this.calm = 1; this.bump = null; this.flash = 9; this.T = new Float32Array(16); this.N = new Float32Array(16); this.S = new Float64Array(8); this.tips = [0, 1, 2, 3].map(() => [0, 0, 0]); this.gone = false; this.help = this.quit = 0; this.tool = RELAX; this.H = [new Hand(), new Hand()]; this.F = [[...FIST], [...FIST]]; this.say = () => {}; this.play('draw'); this.t = 9;
  }
  get two() { return !!KIND[this.id].two; }
  play(k, i = 0) { for (const s of [0, 1]) { const c = this.cur[s], f = this.from[s], v = this.from[s + 2]; for (let j = 0; j < 8; j++) { f[j] = c[j]; v[j] = clamp(this.vel[s][j], j < 3 ? -60 : -900, j < 3 ? 60 : 900); } f[6] -= 360 * Math.round(f[6] / 360); } this.act = k; this.i = i; this.t = 0; this.idle = 0; }
  get keys() { if (this.act === 'back') return HOME; if (this.act === 'off') return AWAY; const a = ACT[this.id][this.act]; return this.act === 'hit' ? a[this.i % a.length] : a; }
  // 不做动作时手放在哪：站着和跑着两种姿势，中间在手里转一下。拿着枪近战的时候，待机就是收到屏幕外面
  rest(s, i) { if (!this.out) return LOW[i]; const u = this.run, f = FLIP[this.id], q = Math.sin(Math.PI * u); return i < 6 ? lerp(IDLE_AT[this.id][i], RUN_AT[this.id][i], u) + f.hop[i] * q : i === 6 ? f.spin * smooth(.24, .76, u) : (f.mid || 0) * smooth(0, .26, u) * (1 - smooth(.74, 1, u)); }
  // 动作做到第 t 秒，这只手在哪（不算惯性）
  pose(s, t, q) {
    const K = this.keys, n = K ? K.length : 0; if (!n || t >= K[n - 1][0]) { for (let i = 0; i < 8; i++) q[i] = this.rest(s, i); return q; }
    let j = 1; while (K[j][0] < t) j++; const at = (e, o) => { const k = K[e], v = k[s + 1] === undefined ? k[1] : k[s + 1]; for (let i = 0; i < 8; i++) o[i] = v ? (v.length > 8 && i < 6 ? this.rest(s, i) + v[i] : v[i]) : e ? (i < 6 ? this.rest(s, i) : i === 6 ? this.rest(s, 6) - 360 * Math.round(this.rest(s, 6) / 360) : this.rest(s, 7)) : this.from[s][i]; return o; };
    const [P, A, B, N] = this.K, h = K[j][0] - K[j - 1][0], u = (t - K[j - 1][0]) / h, hp = j > 1 ? K[j - 1][0] - K[j - 2][0] : 0, hn = j < n - 1 ? K[j + 1][0] - K[j][0] : 0, go = !hp && (K[0][s + 1] ?? K[0][1]) == null ? this.from[s + 2] : null; at(j - 1, A); at(j, B); if (hp) at(j - 2, P); if (hn) at(j + 1, N);
    for (let i = 0; i < 8; i++) { const d = (B[i] - A[i]) / h; q[i] = curve(A[i], B[i], hp ? bend((A[i] - P[i]) / hp, d, hp, h) : go ? go[i] : 0, hn ? bend(d, (N[i] - B[i]) / hn, h, hn) : 0, h, u); } return q;
  }
  // g 是正在打的一局。枪收好了就拿出来；拿着枪按近战，也用它打一下
  update(dt, g, vm) {
    this.clock += dt; this.vm = vm; if (!g) { this.on = this.grip = this.out = false; this.quit = 0; return; } const p = this.pl = g.pl, hit = g.mel.t < (g.away ? MEL.dur : MEL.back); if (this.out && !g.away && this.on && !hit) { this.play('off'); this.quit = .13; } else this.quit = g.away || hit ? 0 : Math.max(0, this.quit - dt); const out = (g.away && vm.dr >= 1) || hit || this.quit > 0; this.out = g.away;
    this.grip = p.hands && vm.dr > .6 && !g.away; const was0 = !this.on; if (out && !this.on) { this.run = this.u = p.sprinting ? 1 : 0; for (const s of [0, 1]) { this.cur[s].set(LOW); this.vel[s].fill(0); } this.play('draw'); this.P.fill(0); this.V.fill(0); this.help = 0; } this.on = out; if (!out) return;
    if (g.mel.n !== this.n) { this.n = g.mel.n; if (hit) this.play('hit', this.n); }
    // 打中的一瞬间顿一下，再接着挥
    const q = this.stop > 0 ? dt * .15 : dt, was = this.t; this.stop -= dt; this.t += q; this.flash += dt; for (const [at, k] of CUE[this.id]?.[this.act] || []) if (was < at && this.t >= at) this.say(k);
    this.u = clamp(this.u + (p.sprinting ? dt / .46 : -dt / .4), 0, 1); this.run = smooth(0, 1, this.u); if (p.sprinting && (this.act === 'look' || this.act === 'fid') && this.busy) this.play('back');
    // 站着不动久了，自己耍一下
    const still = Math.hypot(p.vx, p.vz) < 5 && p.ground && !this.busy && Math.abs(vm.sx) + Math.abs(vm.sy) < .15; this.idle = still ? this.idle + dt : 0; if (this.idle > 7 && ACT[this.id].fid && !calm.matches) this.play('fid');
    { const h = this.busy ? HELP[this.id]?.[this.act] : null, k = h ? smooth(h[0], h[0] + .2, this.t) * (1 - smooth(h[1] - .25, h[1], this.t)) : 0; if (h) this.tool = h[2]; this.help += clamp(k - this.help, -6 * dt, 6 * dt); }
    this.lift += ((p.wall || p.mt ? 1 : 0) - this.lift) * (1 - Math.exp(-dt * 13)); this.far += ((this.busy && this.act !== 'back' ? 1 : 0) - this.far) * (1 - Math.exp(-dt * 12)); this.calm += ((this.busy ? .25 : 1) - this.calm) * (1 - Math.exp(-dt * 12)); this.sway(dt, p, vm);
    for (const s of [0, 1]) { const c = this.cur[s], v = this.vel[s], o = this.pose(s, this.t, this.Q); o[6] = c[6] + clamp(wrap180(o[6] - c[6]), -3600 * dt, 3600 * dt); for (let i = 0; i < 8; i++) { if (dt > 0) v[i] = (o[i] - c[i]) / dt; c[i] = o[i]; } }          // 在手里转：一圈一圈的不用算，差多少就往近的那边追，每秒最多十圈，动作怎么打断都不会跳
    // 手指最快每秒弯 2600 度：动作被打断时也是收拢过去，不会一下子变样
    for (const s of [0, 1]) { const P = this.fingers(s), F = this.F[s], m = was0 || F.id !== this.id ? 1e9 : 2600 * dt; F.id = this.id; for (let i = 0; i < 21; i++) F[i] += clamp(P[i] - F[i], -m, m); }
  }
  get busy() { const K = this.keys; return !!K && this.t < K[K.length - 1][0]; }
  // 手比身体慢半拍：六个方向各一根弹簧，追着“该在哪”走，追过头一点再回来。起跳往下沉，下落往上飘，落地一顿；左右走、转视角会拖在后面
  sway(dt, p, v) {
    const c = Math.cos(p.yaw * DEG), n = Math.sin(p.yaw * DEG), side = p.vx * c + p.vz * n, fwd = p.vx * n - p.vz * c, up = p.ground || p.mt ? 0 : p.vy, k = this.lift, slide = p.sliding ? 1 : 0, w = v.bob * Math.PI, r = this.run, step = v.mv * (1 - r) * this.calm, jog = r * this.calm, e = this.clock, b = this.calm * (1 - r), X = this.X, P = this.P, V = this.V;
    const T = [v.sx * .15 - clamp(side * .0036, -1.1, 1.1) + k * .5, v.sy * .12 - clamp(up * .0056, -2, 1.8) - slide * .5 + k * 1.7, clamp(fwd * .0014, -.6, .6) + k * .8, v.sx * 1.5 + clamp(side * .012, -4, 4), v.sy * 1.2 - clamp(up * .026, -8, 8) + k * 9, v.sx * -.7 + clamp(side * .022, -6, 6) + slide * 11 - k * 7];
    if (p.land > this.down + .05) { V[1] -= 34 * p.land; V[4] -= 170 * p.land; } this.down = p.land; let m = Math.max(1, Math.ceil(dt / .004)); const h = dt / m; while (m--) for (let i = 0; i < 6; i++) { V[i] = (V[i] + 300 * (T[i] - P[i]) * h) / (1 + 14.5 * h); P[i] += V[i] * h; }
    // 脚步、呼吸、蹬墙和 MB 带的那一下
    X[0] = P[0] + Math.sin(w) * (.3 * step + .55 * jog); X[1] = P[1] - Math.abs(Math.cos(w)) * .28 * step + Math.cos(2 * w) * .42 * jog + Math.sin(e * 1.7) * .13 * b; X[2] = P[2]; X[3] = P[3] + Math.sin(w) * 1.6 * jog + Math.sin(e * .9) * .5 * b; X[4] = P[4] + Math.cos(2 * w) * 1.5 * jog + Math.sin(e * 1.7 + .6) * .7 * b; X[5] = P[5] + Math.sin(w) * 2.6 * jog;
    const B = this.bump; if (B) { B.t += dt; const K = B.k, L = K.length; if (B.t >= K[L - 1][0]) this.bump = null; else { let j = 1; while (K[j][0] < B.t) j++; const at = (q, i) => (K[q]?.[1] ? K[q][1][i] : 0), ha = K[j][0] - K[j - 1][0], hp = j > 1 ? K[j - 1][0] - K[j - 2][0] : 0, hn = j < L - 1 ? K[j + 1][0] - K[j][0] : 0; for (let i = 0; i < 6; i++) { const a = at(j - 1, i), z = at(j, i), d = (z - a) / ha; X[i] += curve(a, z, hp ? bend((a - at(j - 2, i)) / hp, d, hp, ha) : 0, hn ? bend(d, (at(j + 1, i) - z) / hn, ha, hn) : 0, ha, (B.t - K[j - 1][0]) / ha); } } }
  }
  look() { if (!ACT[this.id].look || this.run > .3) return; if (this.act !== 'look' || !this.busy) this.play('look'); }
  shove(k) { this.bump = { k: BUMP[k], t: 0 }; }
  // 打中了：顿一下、闪一下、手震一下
  impact(kill) { this.stop = kill ? .07 : .05; this.flash = 0; this.V[2] += 26; this.V[5] += 90 * (this.i % 2 ? 1 : -1); }
  // 姿势加上偏移，变成矩阵
  place(s, q, o) { const X = this.X, f = s ? -1 : 1, arm = this.id === 'none' || this.id === 'glove' ? this.run * this.calm * Math.sin(this.vm.bob * Math.PI) * f : 0; pose4(o, f * q[0] + X[0], q[1] + X[1] + arm * 2, q[2] + X[2] - arm * 1.8, f * q[3] + X[3], q[4] + X[4], f * q[5] + X[5]); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; } return o; }
  // 武器相对手的位置。q[7]：0 正常握着，1 套在食指上转；q[6] 是转了多少度
  item(o, H, q) {
    // 拳套：拳头顺着手的方向弹出去；阅读器：和手一起动，会动的都在零件上
    if (this.id === 'glove') { const a = q[6] * DEG, c = Math.cos(a), s = Math.sin(a), L = this.L; L.fill(0); L[0] = c; L[1] = s; L[4] = -s; L[5] = c; L[10] = L[15] = 1; L[14] = -q[7]; return mul4(o, H, L); } if (this.id === 'reader') { o.set(H); return o; }
    const L = this.L, th = q[6] * DEG, c = Math.cos(th), s = Math.sin(th); L.fill(0); if (KIND[this.id].roll) { L[0] = L[5] = c; L[1] = s; L[4] = -s; L[10] = L[15] = 1; return mul4(o, H, L); }
    const p = this.info.pin, k = q[7], F = this.fit, u = smooth(.25, .64, k), hy = lerp(p[1], F.tip[1], u), hz = lerp(p[2], F.tip[2], u); L[0] = 1; L[5] = c; L[6] = s; L[9] = -s; L[10] = c; L[12] = lerp(-4.7 * u, F.tip[0], smooth(.7, 1, k)); L[13] = hy - c * p[1] + s * p[2]; L[14] = hz - s * p[1] - c * p[2]; L[15] = 1; mul4(o, H, L); return this.id === 'kunai' && this.act === 'look' ? this.toss(o) : o;
  }
  // 苦无丢出去：飞进第一个门，从第二个门里直着出来，再翻一圈掉回手上。门是不透明的，在门后面的部分看不见
  toss(o) {
    const { t: [t0, t1, t2, t3], a, b, out } = TOSS, t = this.t; this.gone = false; if (t <= t0 || t >= t3) return o; if (t < t1) { const u = (t - t0) / (t1 - t0), k = u * (.55 + .45 * u); for (let i = 0; i < 3; i++) o[12 + i] = lerp(o[12 + i], a[i] * 1.42, k) - o[i] * 3.8 * smooth(0, .22, u) * (1 - u); return o; }
    if (t < t2) { this.gone = true; return o; } const u = (t - t2) / (t3 - t2), p = clamp(u / .4, 0, 1), v = clamp((u - .4) / .6, 0, 1), k = 1 - (1 - p) ** 1.6, w = 360 * smooth(0, .8, v) * DEG, c = Math.cos(w), s = Math.sin(w), z = 2.2; for (let i = 0; i < 3; i++) { const y = o[4 + i], f = o[8 + i], m = lerp(lerp(b[i] * 1.5, out[i], k), o[12 + i], smooth(0, .74, v)) - f * z * (1 - c) - y * z * s; o[4 + i] = y * c + f * s; o[8 + i] = f * c - y * s; o[12 + i] = m - o[i] * 4.4 * smooth(0, .5, v) * (1 - smooth(.76, 1, v)) + (i === 1 ? 1.2 * Math.sin(Math.PI * Math.min(1, v * 1.3)) : 0); } return o;
  }
  // 会动的零件：拳套的护腕和剪刀架，阅读器的伸缩臂、转头、四根天线
  rig(put, B, H, q) {
    const T = this.T, N = this.N, P = B.parts, K = DEVICE, at = (x, y, z, a, b) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); T[0] = c; T[1] = s; T[2] = T[3] = T[7] = T[11] = 0; T[4] = -s * d; T[5] = c * d; T[6] = e; T[8] = s * e; T[9] = -c * e; T[10] = d; T[12] = x; T[13] = y; T[14] = z; T[15] = 1; return mul4(N, H, T); };
    if (this.id === 'glove') { put(P.cuff, H); if (q[7] < .04) return; const d = (q[7] + .5) / 4, f = Math.acos(clamp(d / (3.1 * GLOVE), 0, 1)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(P.bar, at(s * .12, 0, .3 - (i + .5) * d, 0, s * f)); return; }
    if (this.id !== 'reader') return; const w = q[7], y = 3.5 * K, z = (lerp(5, 0, smooth(0, .6, w)) - 3.9) * K, h = z - 7.3 * K, th = (w < 1 ? lerp(176, 100, smooth(.3, 1, w)) : lerp(100, 34, (w - 1) / .6)) * DEG; put(P.rail, at(0, y, z, 0, 0)); put(P.head, at(0, y, h, q[6] * DEG, 0)); this.hub = [0, 1, 2].map(i => N[12 + i]);
    for (let i = 0; i < 4; i++) { const a = (45 + 90 * i + q[6]) * DEG, r = .95 * K; at(-Math.sin(a) * r, y + Math.cos(a) * r, h, a, th); put(P.prong, N); for (let j = 0; j < 3; j++) this.tips[i][j] = N[12 + j] - N[8 + j] * 5.7 * K; }
  }
  // 把一只手从一个位置慢慢换到另一个位置，k 从 0 到 1
  blend(o, H, k) { for (let i = 0; i < 16; i++) o[i] = lerp(o[i], H[i], k); for (const j of [0, 4, 8]) { const l = Math.hypot(o[j], o[j + 1], o[j + 2]) || 1; o[j] /= l; o[j + 1] /= l; o[j + 2] /= l; } return o; }
  // 手指这一刻的样子：平时包着握把；刀转起来时伸出食指，苦无丢出去时张开等着接
  fingers(s) {
    const f = this.fit, k = this.cur[s][7]; if (!f) return this.id === 'none' ? mixPose(FIST, RELAX, .14 * (1 - this.far)) : FIST; let p = f.pose; if (KIND[this.id].spin && k > 0) p = mixPose(letGo(p, LETGO, clamp(k / .28, 0, 1)), TWIRL, smooth(.44, .7, k));
    if (this.id === 'kunai' && this.act === 'look') { const t = this.t, T = TOSS.t; p = letGo(p, CATCH, clamp((t - T[0] + .2) / .15, 0, 1) * clamp((T[3] + .1 - t) / .11, 0, 1)); } return p;
  }
  // 爬墙时两只手轮流往上够；翻的时候按着边缘，人上去了手就落到下面。手心朝着墙
  hold(s, o) {
    const p = this.pl, t = p.mt, q = Math.sin(p.bob * Math.PI + s * Math.PI), u = t ? clamp((p.y - t.y0) / Math.max(1, t.y1 - t.y0), 0, 1) : 0, x = 5.6 + (t ? u * 2 : 0), y = t ? lerp(-2.4, -17, u) : -4 + q * 3.4, z = t ? lerp(-15.5, -11, u) : -15.4 + Math.abs(q) * 1.4;
    pose4(o, s ? -x : x, y, z, s ? 12 : -12, 74 - u * 40, s ? 86 : -86); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; } return o;
  }
  // 空着的左手：垂在左下角，跑起来跟着步子露一下；另一只手有动作时让开；爬墙、翻越时去够墙；要帮忙时伸过来
  spare(o) {
    const q = this.side, r = this.run, w = Math.max(0, Math.sin(this.vm.bob * Math.PI)); for (let i = 0; i < 8; i++) q[i] = FREE_AT[i]; if (!this.out) q[1] = -20; q[1] += r * (3.4 * w * w * this.calm - 3.2) - this.far * 7.2; q[2] += r * 1.2; q[3] -= r * 8; this.place(1, q, o);
    if (this.lift > .01 && (this.pl.wall || this.pl.mt)) this.blend(o, this.hold(1, this.L), smooth(0, 1, this.lift)); if (this.help > .01) this.blend(o, this.place(1, this.cur[1], this.L), this.help); return o;
  }
  // 一只手：手指、手腕、小臂一起算好。M 是武器或手的位置
  reach(s, M, G, pose, spin = 0) { const e = KIND[this.id].gun && !s ? ELBOW_LOW : ELBOW.map((v, i) => lerp(v, ELBOW_OUT[i], spin)); return this.H[s].set(M, G, pose, s ? flipX(e) : e); }
  // 展示：武器自己慢慢转。双刀交叉着放，拳套并排竖着
  stand(o, s) {
    if (this.id === 'glove') { const t = this.clock, f = s ? -1 : 1, D = Math.max(21, 15.5 / (.9326 * (this.vm.fit || 1))); pose4(o, 3.5, -2.2 + Math.sin(t * .9 + s) * .2, -D, f * (Math.sin(t * .5) * 30 - 8), 74 + Math.sin(t * .7) * 5, -90 + f * 4); if (s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; o[12] = -o[12]; } return o; }
    const G = this.info, vm = this.vm, t = this.clock, a = (this.id === 'reader' ? 56 : 72) + Math.sin(t * .5) * 24, b = 14 + Math.sin(t * .7) * 5, c = Math.sin(t * .4) * 10, tw = this.id === 'twin', D = Math.max(this.id === 'claw' ? 17 : 24, G.len * 1.12 / (.9326 * (vm.fit || 1))); pose4(o, 0, 0, 0, tw && s ? -a : a, tw ? 34 : b, tw && s ? -c : c); if (tw && s) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; }
    for (let i = 0; i < 3; i++) o[12 + i] = o[8 + i] * G.mid; o[13] += .4 + Math.sin(t * .9) * .15; o[14] -= D; return o;
  }
  // 手套页：一左一右两只手，一只给看手背，一只给看手心，慢慢转、手指慢慢动
  pair(R) {
    const vm = this.vm, t = this.clock, D = Math.max(11.6 / (.9326 * (vm.fit || 1)), 12.4 / (.9326 * (vm.tall || 1))), L = []; for (const s of [0, 1]) {
      const M = this.M[s], f = s ? 1 : -1, q = mixPose(mixPose(RELAX, FLAT, .5 + .3 * Math.sin(t * .7 + s * 2)), FIST, .75 * smooth(.86, 1, Math.sin(t * .5 + s * .6))); pose4(M, 0, 0, 0, -90 + Math.sin(t * .45 + s) * 26, 80 - f * 8 + Math.sin(t * .6 + s) * 4, Math.sin(t * .4) * 4); if (!s) { M[0] = -M[0]; M[1] = -M[1]; M[2] = -M[2]; }
      for (let i = 0; i < 3; i++) M[12 + i] = M[8 + i] * .7; M[12] += f * 2.5; M[13] += f * .5 + Math.sin(t * .9 + s) * .12; M[14] -= D + (s ? 1.6 : -.4); L.push(this.H[s].set(M, AS_IS, q, [M[12] + M[8] * 40, M[13] + M[9] * 40, M[14] + M[10] * 40]));
    } R.hands(L);
  }
  // 画在枪那一层：武器、袖子，再是手，最后是火焰、光带
  draw(R, show) {
    const gl = R.gl, W = R.W.u, B = R.blade, put = (m, M4) => { if (!m) return; gl.bindVertexArray(m.a); gl.uniformMatrix4fv(W.uM, false, M4); gl.drawArrays(gl.TRIANGLES, 0, m.n); }, L = []; if (!B) return; this.info = B.info; this.fit = B.fit; this.glow = B.glow; const K = KIND[this.id], two = this.two; this.gone = false;
    if (this.grip && !show) { for (const s of [0, 1]) { const h = this.reach(s, this.hold(s, this.M[s]), AS_IS, LEDGE); put(B.arm, h.S); L.push(h); } R.hands(L); return; }
    if (show) { const q = this.S; q[6] = this.clock * 50; q[7] = this.id === 'reader' ? 1.06 : 0; for (const s of two ? [0, 1] : [0]) { put(B.item, this.stand(this.I[s], s)); this.rig(put, B, this.I[s], q); } return; }
    for (const s of [0, 1]) {
      const free = s && !two, H = free ? this.spare(this.M[1]) : this.place(s, this.cur[s], this.M[s]), climb = this.lift > .01 && (this.pl.wall || this.pl.mt) ? smooth(0, 1, this.lift) : 0; if (climb && (this.id === 'glove' || this.id === 'none') && !free) this.blend(H, this.hold(s, this.L), climb); if (H[13] < -17) continue;
      const h = this.reach(s, H, free || !B.fit ? AS_IS : B.fit.G, free ? mixPose(mixPose(mixPose(RELAX, FIST, .55 * this.run), LEDGE, climb), this.tool, this.help) : this.id === 'none' ? mixPose(this.F[s], LEDGE, climb) : this.F[s], K.spin && !free ? smooth(0, .4, this.cur[s][7]) : 0); put(K.mech ? B.parts.arm : B.arm, h.S); if (!K.mech) L.push(h);
      if (!B.item || free) continue; this.item(this.I[s], H, this.cur[s]); if (!this.gone) put(B.item, this.I[s]); this.rig(put, B, H, this.cur[s]);
    }
    R.hands(L);
  }
  after(R, dt, show) {
    const B = R.blade, c = this.glow; if (!B?.item || (this.grip && !show)) return; const at = (o, p) => [0, 1, 2].map(i => o[i] * p[0] + o[4 + i] * p[1] + o[8 + i] * p[2] + o[12 + i]), dot = (p, r, a) => { a *= clamp((-p[2] - 4) / 6, 0, 1); if (a > .004) R.quad(p[0] - r, p[1] - r, p[2], p[0] + r, p[1] - r, p[2], p[0] + r, p[1] + r, p[2], p[0] - r, p[1] + r, p[2], c, a, 1, R.dot); }, tip = B.info.tip, base = B.info.base, id = this.id; if (id === 'kunai' && !show) this.gates(R, at);
    for (const s of this.two ? [0, 1] : [0]) {
      const o = this.I[s]; if (id === 'glove') { this.lights(R, o, show ? o : this.M[s], s, show); if (!show && this.flash < .2 && this.hot(s)) this.burst(R, at(o, [tip[0], tip[1], tip[2] - 1.4])); continue; } if (id === 'reader') { this.screen(R, o, show); this.sparks(R, show); if (show || (this.act === 'hit' && this.i % 3 !== 2)) continue; }
      if (this.id === 'bat') for (let i = 0; i < 16; i++) { const k = (this.clock * (1.1 + i % 3 * .25) + i * .377) % 1, w = i * 2.4 + this.clock * 2, p = at(o, [Math.cos(w) * 1.3, Math.sin(w) * 1.3, -(13 + i * .92)]); p[1] += k * k * 4.2; p[0] += Math.sin(w + k * 5) * .4; dot(p, 1.5 * (1 - k) + .25, .34 * (1 - k)); }
      else if (id === 'kunai') { if (this.gone) continue; for (let i = 0; i < 12; i++) { const k = (this.clock * (.7 + i % 3 * .2) + i * .29) % 1, z = 2.9 + (i * .618 % 1) * 6.6, p = at(o, [0, (i % 2 ? 1 : -1) * Math.max(.1, 1.9 - (z - 2.9) * .22), -z]); p[1] += k * 1.5; p[0] += Math.sin(i * 7 + k * 4) * .3; dot(p, 1.3 * (1 - k) + .2, .3 * (1 - k)); } }
      else if (id !== 'reader') { const n = this.id === 'claw' ? 4 : 9; for (let i = 0; i <= n; i++) { const k = i / n, p = at(o, base.map((v, j) => lerp(v, tip[j], k))); dot(p, this.id === 'claw' ? 1.5 : 1.7, .1 + .03 * Math.sin(this.clock * 6 + i)); } } if (show) continue;
      if (this.flash < .12) dot(at(o, base.map((v, j) => lerp(v, tip[j], .75))), 5 + this.flash * 40, .8 * (1 - this.flash / .12) ** 2);
      // 光带：把刚刚这 0.12 秒里刀走过的地方直接算出来，多高的帧率都是圆滑的一道弧
      if (this.act !== 'hit' || this.t > .42) continue; const N = 13, t0 = this.keys[1][0] + .012, wide = this.id === 'claw' ? .42 : .7, H = this.trailM ||= new Float32Array(16), J = this.trailI ||= new Float32Array(16); let pa, pb, pm;
      for (let i = 0; i <= N; i++) { const t = this.t - i / N * .12; if (t < t0) break; const q = this.pose(s, t, this.Q); this.place(s, q, H); this.item(J, H, q); const a = at(J, tip), b = at(J, base), m = a.map((v, e) => lerp(b[e], v, .62)); if (pa) { const go = Math.hypot(a[0] - pa[0], a[1] - pa[1], a[2] - pa[2]), k = (1 - i / N) ** 1.2 * clamp(go / .75 - .15, 0, 1) * clamp((.42 - this.t) / .1, 0, 1); if (k > .01) {
          R.quad(...pm, ...m, ...a, ...pa, c, .5 * k, 1); R.quad(...pb, ...b, ...m, ...pm, c, .15 * k, 1);
          // 刀面正好侧对着镜头时，上面那条会薄得看不见，所以沿着刀尖走过的路再画一道，宽的方向总是对着镜头
          const d = [a[0] - pa[0], a[1] - pa[1], a[2] - pa[2]], x = d[1] * a[2] - d[2] * a[1], y = d[2] * a[0] - d[0] * a[2], z = d[0] * a[1] - d[1] * a[0], l = Math.hypot(x, y, z) || 1, e = (q, w, f) => [q[0] + x / l * w * f, q[1] + y / l * w * f, q[2] + z / l * w * f]; for (const [w, o] of [[wide * k, .5], [wide * .35 * k, .7]]) R.quad(...e(pa, w, 1), ...e(a, w, 1), ...e(a, w, -1), ...e(pa, w, -1), o > .6 ? mix3(c, WHITE3, .6) : c, o * k, 1);
        } } pa = a; pb = b; pm = m; }
    }
  }
  // 这一拳是不是这只手打的：第三下是两只一起
  hot(s) { const i = this.i % 3; return this.act === 'hit' && (!i || s === i - 1); }
  // 屏幕上画图案：F 是屏幕中心和往右、往上一格；ox、oy 再挪几格。背对着镜头就不画
  pix(R, o, F, g, c, a = 1, ox = 0, oy = 0, flip = 1) {
    const V = (v, w) => [0, 1, 2].map(i => o[i] * v[0] + o[4 + i] * v[1] + o[8 + i] * v[2] + w * o[12 + i]), O = V(F.o, 1), X = V(F.r, 0).map(v => v * flip), Y = V(F.u, 0), n = V(F.n, 0); if (n[0] * O[0] + n[1] * O[1] + n[2] * O[2] >= 0) return;
    const P = (x, y) => [0, 1, 2].map(i => O[i] + X[i] * (x - g.w / 2 + ox) + Y[i] * (g.h / 2 - y + oy)); for (const [y, x0, x1] of g.runs) R.quad(...P(x0, y + 1), ...P(x1, y + 1), ...P(x1, y), ...P(x0, y), c, a);
  }
  // 拳套：手背的表情，护腕上滚动的字。H 是护腕跟着的那只手
  lights(R, o, H, s, show) {
    const F = R.blade.info.face, d = dark3(this.glow, .1), p = this.pl, t = this.t, e = this.clock % 5.2, hit = this.act === 'hit' && this.busy; let k = 'smile';
    if (show) k = ['smile', 'wink', 'love', 'fight', 'wow', 'ko'][Math.floor(this.clock / 1.8 + s * 3) % 6]; else if (this.flash < .9) k = 'ko'; else if (p.hurtT < .8) k = 'dizzy'; else if (hit) k = 'fight'; else if (this.act === 'look' && this.busy) k = t < .5 ? 'smile' : t < .95 ? 'wink' : t < 1.86 ? 'fight' : t < 2.66 ? 'wow' : 'love'; else if (this.run > .5) k = 'love'; else if (e < .13) k = 'blink';
    this.face = k; this.pix(R, o, F, FACES[k], d, 1, 0, 0, s ? -1 : 1);
    const { r, wide, z, px } = R.blade.info.band, cx = -(H[0] * H[12] + H[1] * H[13] + H[2] * H[14]), cy = -(H[4] * H[12] + H[5] * H[13] + H[6] * H[14]), go = this.clock * (hit || this.flash < .9 ? 40 : 7), w = TAU / BAND.n, f = s ? -1 : 1, V = (a, y) => { const x = Math.cos(a) * (r + .03) * wide, q = Math.sin(a) * (r + .03); return [0, 1, 2].map(i => H[i] * x + H[4 + i] * q + H[8 + i] * y + H[12 + i]); };
    for (const [y, a, b] of BAND.runs) { const A = -f * (a + go) * w, C = -f * (b + go) * w, m = (A + C) / 2; if (Math.cos(m) * (cx - Math.cos(m) * r) + Math.sin(m) * (cy - Math.sin(m) * r) <= 0) continue; const z0 = z + (y - 3.5) * px, z1 = z0 + px; R.quad(...V(A, z1), ...V(C, z1), ...V(C, z0), ...V(A, z0), d, .95); }
  }
  // 拳头打中：漫画那样的星形
  burst(R, p) {
    const u = this.flash / .2, r = 2.4 + 5 * Math.sqrt(u), a = 1 - u, z = p[2]; for (const [m, c, k] of [[1, this.glow, .85], [.62, mix3(this.glow, WHITE3, .75), .95]]) for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + this.n, h = TAU / 18, q = (g, l) => [p[0] + Math.cos(g) * l * r * m, p[1] + Math.sin(g) * l * r * m, z]; R.quad(...p, ...q(w - h, .5), ...q(w, 1), ...q(w + h, .5), c, a * k, 0); }
  }
  // 一道闪电：从 a 到 b 折几下，每秒换 24 次样子。k 是亮度
  arc(R, a, b, k, seed, jag = .24) {
    const n = 6, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), c = this.glow, W = mix3(c, WHITE3, .7), T = Math.floor(this.clock * 24), h = i => { const v = Math.sin((i + 1) * 127.1 + (seed + T * 7) * 31.7) * 43758.5453; return v - Math.floor(v) - .5; }; let p = a;
    for (let i = 1; i <= n; i++) { const u = i / n, m = l * jag * Math.sin(Math.PI * u), q = [0, 1, 2].map(j => lerp(a[j], b[j], u) + h(i * 3 + j) * m), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], x = d[1] * p[2] - d[2] * p[1], y = d[2] * p[0] - d[0] * p[2], z = d[0] * p[1] - d[1] * p[0], g = Math.hypot(x, y, z) || 1; for (const [w, C, o, add] of [[.17, c, .55, 0], [.26, c, .22, 1], [.05, W, .95, 0]]) { const e = (v, f) => [v[0] + x / g * w * f, v[1] + y / g * w * f, v[2] + z / g * w * f]; R.quad(...e(p, 1), ...e(q, 1), ...e(q, -1), ...e(p, -1), C, o * k, add); } p = q; }
  }
  // 阅读器：天线之间的电。收着的时候偶尔冒一下，打出去和打中时最强
  sparks(R, show) {
    const w = show ? 1 : this.cur[0][7], T = this.tips, hit = !show && this.act === 'hit' && this.t < .5, k = clamp(w * 1.2 - .1, 0, 1) * (hit ? 1 : .75), f = this.flash < .25 ? 1 - this.flash / .25 : 0; if (!T || !this.hub || k <= .02 && !f) return; const g = Math.floor(this.clock * 24);
    for (let i = 0; i < 4; i++) { if ((g * 7 + i * 3) % 5 < (hit ? 4 : 2)) this.arc(R, T[i], T[(i + 1) % 4], k, i); if ((g * 3 + i) % 4 < (hit ? 3 : 1)) this.arc(R, this.hub, T[i], k * .8, i + 9, .16); const p = T[i], r = .8 + f * 2.4; R.quad(p[0] - r, p[1] - r, p[2], p[0] + r, p[1] - r, p[2], p[0] + r, p[1] + r, p[2], p[0] - r, p[1] + r, p[2], this.glow, .5 * k + f * .4, 1, R.dot); }
    if (f) for (let i = 0; i < 4; i++) this.arc(R, T[i], [Math.sin(i * 2.4 + g) * 3, Math.cos(i * 1.7 + g) * 2.4, -42], f, i + 20, .16);
  }
  // 阅读器的屏幕：平时小水怪走来走去，隔一会儿换成雷达；出手时是闪电；检视时喂它一条鱼
  screen(R, o, show) {
    const F = R.blade.info.face, c = this.glow, t = this.clock, a = this.t, look = !show && this.act === 'look' && this.busy, hit = !show && this.act === 'hit' && this.busy, P = (g, x, y, k = 1) => this.pix(R, o, F, g, c, k, x, y), dotAt = (x, y, k) => P(DOT, x, y, k); for (let x = -12.5; x < 13; x += 2) dotAt(x, -9.2, .5);
    if (hit || (look && a > 2.7)) { if (Math.floor(t * 14) % 2 || a > .4) P(BOLT, 0, 1); for (const s of [-1, 1]) P(BOLT, s * 8, 1, .3 + .3 * Math.sin(t * 40 + s)); return; }
    if ((look && a < .9) || (!look && t % 14 > 10)) { const w = t * 2.6; for (let i = 0; i < 28; i++) { const g = i / 28 * TAU; dotAt(Math.cos(g) * 8, 1 + Math.sin(g) * 7.6, .45); if (i % 2) dotAt(Math.cos(g) * 4.2, 1 + Math.sin(g) * 4, .3); } for (let i = 0; i < 14; i++) { const g = w - Math.floor(i / 7) * .16, l = i % 7 + 1; dotAt(Math.cos(g) * l * 1.1, 1 + Math.sin(g) * l * 1.05, i < 7 ? 1 : .4); } for (const [x, y] of [[5, 4], [-3, -2]]) { const g = (w - Math.atan2(y, x)) % TAU; dotAt(x, 1 + y, clamp(1.2 - g / 3, .1, 1)); } return; }
    const u = t * 2.2 % 24, x = look ? -4 : (u < 12 ? u : 24 - u) - 6, dir = look || u < 12 ? 1 : -1, step = PET[Math.floor(t * (look && a > 1.6 && a < 2.05 ? 0 : 5)) % 2]; this.pix(R, o, { ...F, r: F.r.map(v => v * dir) }, step, c, 1, x * dir, -2.6 + (look && a > 2.05 ? Math.abs(Math.sin(a * 14)) * 1.6 : 0));
    if (look && a > 1.62 && a < 2.05) P(FISH, lerp(13, 7, smooth(1.62, 2, a)), 2.2); if (look && a > 2.05) P(HEART, 6, 1.5 + (a - 2.05) * 6, clamp(1.6 - (a - 2.05) * 2, 0, 1)); else if (!look && t % 14 > 6 && t % 14 < 7.4) P(HEART, x + dir * 5, 5.5, 1);
  }
  // 小传送门：竖着的椭圆，中间不透明，边上一圈光在转。k 是开了多少
  gate(R, x, y, z, r, k, seed = 0) {
    if (k < .02) return; const c = this.glow, n = 26, t = this.clock * 4 + seed, D = dark3(c, .07), W = mix3(c, WHITE3, .7), P = (i, m) => { const g = i / n * TAU, e = 1 + .06 * Math.sin(g * 5 + t * 2.3) + .05 * Math.sin(g * 3 - t * 3.1); return [x + Math.cos(g) * r * .7 * m * e * k, y + Math.sin(g) * r * m * e * (.3 + .7 * k), z]; }, G = r * 2.1;
    R.quad(x - G * .8, y - G, z, x + G * .8, y - G, z, x + G * .8, y + G, z, x - G * .8, y + G, z, c, .5 * k, 1, R.dot); for (let i = 0; i < n; i++) R.quad(x, y, z, ...P(i, .9), ...P(i + 1, .9), ...P(i + 1, .9), D, 1);
    for (let i = 0; i < n; i++) { R.quad(...P(i, .84), ...P(i + 1, .84), ...P(i + 1, 1.05), ...P(i, 1.05), c, .95, 0); R.quad(...P(i, .95), ...P(i + 1, .95), ...P(i + 1, 1), ...P(i, 1), W, .8, 0); } for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const g = (j / 3 * n) + i * 1.5 + t * 3, m = .78 - i * .09; R.quad(...P(g, m), ...P(g + 1.5, m - .09), ...P(g + 1.5, m - .15), ...P(g, m - .06), c, .5 * (1 - i / 7), 1); }
  }
  // 苦无的传送门：挥一下，起手和收手的地方各开一个；检视时丢进一个、从另一个出来
  gates(R, at) {
    const t = this.t, open = (a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t)); if (this.act === 'look' && this.busy) { const { t: [t0, t1, t2], a, b } = TOSS; this.gate(R, ...a, 4.6, open(t0 - .2, t0, t1 + .05, t1 + .22)); this.gate(R, ...b, 3.9, open(t2 - .16, t2 - .02, t2 + .18, t2 + .36), 3); return; }
    if (this.act !== 'hit' || t > .6) return; const K = this.keys, H = this.trailM ||= new Float32Array(16), J = this.trailI ||= new Float32Array(16), spot = u => { this.item(J, this.place(0, this.pose(0, u, this.Q), H), this.Q); const p = at(J, B0.map((v, i) => lerp(v, TIP0[i], .8))); return [clamp(p[0], p[2] * .6, -p[2] * .6), clamp(p[1], p[2] * .27, -p[2] * .33), p[2]]; }, [TIP0, B0] = [R.blade.info.tip, R.blade.info.base];
    if (this.i % 3) { this.gate(R, ...spot(K[1][0]), 2.5, open(.02, .1, .2, .34)); this.gate(R, ...spot(K[3][0]), 2.5, open(.15, .22, .32, .5), 2); } else { const p = spot(K[2][0]); this.gate(R, p[0], p[1], p[2] + 2.5, 3.2, open(.07, .15, .3, .46)); }
  }
}
