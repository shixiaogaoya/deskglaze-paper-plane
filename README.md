# 百变折纸（Origami Pets）

[DeskGlaze](https://github.com/perfree/deskglaze) 桌面宠物插件：在屏幕、窗口顶边与 Dock 之间自由滑翔、游弋、弹跳与互动的九大百变折纸桌宠。

## 主要功能

- **九大折纸形态与双画风四纸张**：内置纸飞机（滑翔机 / 穿甲机 / 回旋镖 / 轰炸机）、折纸游龙、折纸蝴蝶、折纸螃蟹、千纸鹤、跳跳蛙、手里剑、风帆船与纸火箭，默认混编自动变换；支持「立体折纸」与「动漫涂鸦」两套画风及作业本、牛皮纸、折纸红、银锡箔 4 种纸张，鼠标悬停滚轮即可随时秒切形态。
- **按形态定制的鼠标与物理手感**：
  - 纸飞机支持弹弓拉射与顺手挥甩，双击或手里快搓可揉成弹力纸团；
  - 跳跳蛙贴地按压蓄力起跳，速度随蓄力平滑变化；
  - 风帆船点击左右水面拍浪冲浪，螃蟹侧戳亮钳横冲；
  - 折纸游龙舞龙戏珠绕指针盘旋，蝴蝶轻盈伴飞，手里剑快划弹反加速；
  - 非弹弓形态与拖离手势统一切换卡通白手套拎放，可精准安置到窗口顶边、Dock 或屏幕任意位置。
- **五款折纸桌面小部件与 Dock 感知**：支持摆放折纸风车（滚轮/单击秒切四向风）、弹簧跳板、花环靶圈、折纸漩涡与热气球靶；可感知自动隐藏 Dock 升起并乘浪登板。
- **可选破坏模式与视觉特效开关**：
  - 默认关闭破坏模式；开启后支持碎玻璃、次元洞、焦黑坑、彩墨等弹药，痕迹默认 3 秒自动愈合，也可一键创可贴修复；
  - 可选开启「重度应用破坏」档位（在支持窗口受击能力的主程序上，多只青蛙会合力顶起靠下方的浮动窗口，并触发游龙侧撞、螃蟹撬窗等互动，随时一键还原全部窗口）；
  - 快捷面板与设置页均提供独立「视觉特效」开关，随时关闭或恢复粒子、拖尾与水波动画。
- **跨插件桌宠联动（卡皮巴拉 + 通用开放协议）与高刷低耗**：
  - 在支持同宿主联动的版本中，与 [卡皮巴拉（`capybara`）](https://github.com/shixiaogaoya/deskglaze-capybara) 深度双向互动（空投降落伞橘子、停落头顶变迷你折纸帽、蝴蝶停鼻尖、青蛙起跳引发伴跳、被从上往下踩扁成薄纸后自动折回、帆船溅水花降温、顶回弹力纸团等）；
  - 同时向**任意第三方 `permissions=layer` 桌宠插件**开放通用联动协议（未安装其他桌宠时零额外开销），自动支持碰撞弹开、纸团互动、青蛙伴跳/踩扁变纸、头顶戴帽、风车/穿堂风与水波广播；
  - 自适应刷新率调度与 Z 序前景窗口遮挡裁剪，避免卡角与后台隐藏窗口误挡。

## 跨插件桌宠通用联动协议（供其他插件接入）

支持 `desk.peers()` 与 `desk.send(to, data)` 的任意 `permissions=layer` 桌宠插件均可直接与 `paper-plane` 联动：

- **自动位置感知**：`paper-plane` 通过 `desk.peers()` 自动识别其他桌宠的可见交互图层（`hit !== false`，尺寸 `36–420 px`），支持从上踩扁变纸、青蛙伴跳、纸团弹撞、蝴蝶/折纸帽停靠与头顶跟随。
- **可向 `paper-plane` 发送的消息**（`desk.send('paper-plane', payload)`）：
  - `{ t: 'hello' }`：握手发现，将收到 `{ t: 'origami_ack', plugin: 'paper-plane', proto: 1 }` 并同步当前风车状态；
  - `{ t: 'bonk', x, y, vx, vy }`：轻撞附近折纸使其惊跳起飞；
  - `{ t: 'kick_ball', x, y, vx, vy }`：将附近弹力纸团顶飞回击；
  - `{ t: 'wind_gust', dir }`（`1` / `-1`）：吹动折纸机队顺风滑翔（内置 1.5s 防回声冷却）；
  - `{ t: 'frog_leap', x, y }` / `{ t: 'jump', x, y }`：吸引附近停栖的折纸青蛙同步伴跳；
  - `{ t: 'hat_shakeoff', name, vx, vy }`：抖落停在头顶的折纸帽或蝴蝶；
  - `{ t: 'call_airdrop', name, x, y }` / `{ t: 'celebrate', x, y }`：召唤彩蛋礼盒降落伞或礼花通场致敬。
- **`paper-plane` 会发出的通用事件**：`origami_ack`、`bonk`、`origami_act`（`frog_squashed` / `crab_dodge` / `crab_snip` / `boat_splash` / `shuriken_spin` / `rocket_launch` / `crane_bless`）、`frog_leap`、`ball_bounce`、`plane_land`、`airdrop_gift`、`fan_state`、`wind_gust`、`ring_bullseye`。

## 安装方式

- **插件商店（推荐）**：在 DeskGlaze `0.2.4` 及以上版本的插件商店中搜索并安装「百变折纸」。
- **手动安装 / 本地打包试用**：
  1. 在本仓库 [Releases](https://github.com/shixiaogaoya/deskglaze-paper-plane/releases) 下载 `paper-plane-<version>.zip`（或本地运行 `node tools/package.mjs` 生成 `dist/paper-plane-<version>.zip`）。
  2. 将压缩包内容解压到 `%APPDATA%\DeskGlaze\plugins\paper-plane\` 后在 DeskGlaze 中刷新插件即可。

## 开源协议

采用 [MIT License](./LICENSE) 开源。
