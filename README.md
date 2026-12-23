# Apex 手柄练枪

## [▶ 点这里直接玩](https://schry0.github.io/apex-aim-trainer/)

[![点这里直接玩](docs/title.jpg)](https://schry0.github.io/apex-aim-trainer/)

用电脑上的 Chrome 或 Edge 打开，插上手柄，按任意键就开始。不用登录，也不用安装。

网页版的手柄练枪工具，按 Apex Legends 的数值还原手柄的转速、死角、响应曲线、目标补偿（辅助瞄准）、后坐力和移动。

- 支持 41bug、42bug、43bug。倍率每格 0.1，每个倍镜可以分开调，对局中按十字键左右也能调。
- 9 个训练项目，19 把枪，成绩按灵敏度分开对比。
- 创意工坊：玩家可以自己做练枪项目，用分享码交换。

非官方练习工具，与 EA、Respawn 无关。枪械模型、场景和声音都是自己做的，没有使用游戏素材。

## 使用

点最上面的链接就能玩。也可以下载 `index.html`，用 Chrome 或 Edge 打开，插上手柄，按任意键开始，不需要安装，也不需要联网。

第一次打开默认是近战跟枪、41bug 3.2。开始画面上按 Y（键盘按 Esc）进菜单，可以换训练、换枪、调灵敏度，下次打开会接着用上次的选择。

没有手柄时按键盘或点一下鼠标也能玩，但不会有目标补偿。

## 开发

需要 Node.js 22 或更新的版本。源码没有运行时依赖，测试用到 Playwright。

```bash
npm install
```

```bash
npx playwright install chromium
```

修改 `src/` 之后重新生成 `index.html`：

```bash
npm run build
```

跑全部测试，大约两三分钟：

```bash
npm test
```

只跑其中几个，例如 `node tests/all.mjs io sens`。测试用的是模拟手柄，不能代替用实体手柄试手感。

## 目录

| 文件 | 内容 |
| --- | --- |
| `src/data.js` | 灵敏度表、武器、瞄具、护甲、后坐力数值 |
| `src/spec.js` | 练枪项目的格式、检查和分享码 |
| `src/sim.js` | 视角、目标补偿、后坐力、射击、移动、靶子的行为 |
| `src/input.js` | 手柄和键鼠输入、改键、震动 |
| `src/store.js` | 本地存储、在线工坊、`profile.cfg` 导入 |
| `src/render.js`、`src/guns.js` | WebGL2 画面和枪械模型 |
| `src/audio.js`、`src/hud.js` | 声音、对局中的界面 |
| `src/ui.js`、`src/pages.js`、`src/workshop.js` | 菜单、各个页面、创意工坊和编辑器 |
| `src/main.js` | 主循环，开始画面、开局、暂停、结算 |
| `build.mjs` | 把源码、样式和字体拼成一个 `index.html` |

## bug 灵敏度怎么算

开镜转速 = 档位底数 × 倍率。

| 档位 | 左右底数 | 上下底数 | 推满后的额外转速 |
| --- | --- | --- | --- |
| 41bug | 35°/秒 | 35°/秒 | 左右 +20 |
| 42bug | 60°/秒 | 50°/秒 | 左右 +35，上下 +35 |
| 43bug | 110°/秒 | 75°/秒 | 左右 +30，上下 +30 |

例如 1 倍镜下，41bug 3.2 是 35 × 3.2 = 112°/秒，3.3 是 115.5°/秒。

额外转速在游戏里是否也乘倍率，没有找到公开说明，所以做成了开关。校准方法：在游戏里用 41bug 3.2 开 1 倍镜，右摇杆向一侧推满，计时转一整圈。约 2.15 秒说明会乘，约 2.8 秒说明不乘。

## 近似的部分

- 精细、高速两条曲线，大死角，以及扳机死区的中等到最高三档。
- 目标补偿的作用范围和边缘衰减，游戏没有公开。
- 2 倍以上瞄具的转速缩放。
- 后坐力图案来自较早赛季的公开脚本，复仇女神是估计值。
- 平滑后坐力的强度，按社区实测的大约三分之一。
- 42bug 的 1.8 和 43bug 的 1.0 是按转速折算的起点。

## 在线工坊

在线工坊依赖 claude.ai 作品页面自带的数据库。在其他地方打开时没有在线工坊，分享码仍然可用。重新创建作品页面时，需要声明这些能力：

```json
{
  "db": {
    "rules": [
      { "path": "workshop", "read": "view", "write": "admin" },
      { "path": "workshop/{self}", "write": "interact" },
      { "path": "likes", "read": "view", "write": "admin" },
      { "path": "likes/{self}", "write": "interact" }
    ]
  },
  "user": {},
  "ui": { "claims": "all" }
}
```

## 数据来源

- 灵敏度和 bug 档：[预设灵敏度转 ALC](https://www.bilibili.com/opus/798742898028838914)、[线性转传统曲线](https://www.bilibili.com/opus/721183364891017222)、[手柄参数释义](https://game.3loumao.org/18658)、[bug 灵敏度问答](https://game.3loumao.org/654160819)、[41bug 设置方法](https://gl.ali213.net/html/2024-5/1401293.html)、[Recoil Trainer](https://recoil-trainer.com/guides/apex-sensitivity)、[4-1 线性设置](https://blog.sktdr.com/apex-pad-sensitivity-4-1-linear/)
- 游戏配置和脚本：[scripts_r5](https://github.com/Mauler125/scripts_r5)、[ApexConfigs](https://raw.githubusercontent.com/240hz/ApexConfigs/master/profile.cfg)、[yak autoexec](https://github.com/isaacyakl/yak-apex-legends-autoexec)
- 武器、移动和目标补偿：[Apex Wiki](https://apexlegends.wiki.gg/wiki/Weapon)、[移动速度汇总](https://apexmovement.tech/wiki/articles/Wiki%20help%3EVelocities%20collected%20in%20one%20place)、[Cipher 补丁说明](https://store.steampowered.com/news/app/1172470/view/680765564125186773)、[Shockwave 补丁说明](https://www.ea.com/games/apex-legends/apex-legends/news/shockwave-patch-notes)、[辅助瞄准机制](https://forum.gamer.com.tw/C.php?bsn=36072&snA=15992)

参考过的 skill：[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills)、[threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills)。只参考了做法，没有复制代码。

## 字体

Barlow Condensed，SIL Open Font License 1.1，见 `fonts/OFL.txt`。
