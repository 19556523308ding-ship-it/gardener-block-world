# 小园丁的方块世界 · Gardener Block World

一个在浏览器里玩的方块小游戏，连载开发中：每天发一版进度，每天只加一件事。

![Day1 截图](day1-screenshot.png)

## 在线试玩

https://19556523308ding-ship-it.github.io/gardener-block-world/

也可以下载本仓后双击 `index.html` 本地玩（无需服务器、无需联网）。

## 玩法与操作

- 点击画面锁定鼠标，鼠标转视角，`Esc` 释放
- `WASD` 移动，空格跳跃
- 左键挖掉准星指向的方块，右键在相邻面放一块泥土

## 连载记录

- **Day1（2026-12-25）**：32×32 方块山丘地形（草/泥土/石头）、第一人称走路跳跃与碰撞、挖掉/放回方块。详见 [devlog-day1.md](devlog-day1.md)。
- Day2 计划：物品栏（5 种方块切换）。
- Day3 计划：树、花与昼夜交替。

## 技术说明

- 纯静态网页：`index.html` + 原生 JavaScript，无构建步骤。
- 3D 渲染用 [Three.js](https://threejs.org/) r128，MIT 许可（Copyright 2010-2021 Three.js Authors，许可声明保留在 `three.min.js` 文件头）。
- 世界数据是三维网格，渲染只画露在空气里的方块面并合并成单个网格；贴图为代码程序化生成的原创像素纹理。
- 游戏代码主要由 AI 模型 gpt-6.2-sol 分模块生成（世界/玩家/互动三段），人工拼装与验收；生成与验收记录见 devlog。
- 部署：GitHub Actions 构建检查（自有 JS 语法检查）后发布到 GitHub Pages，见 `.github/workflows/pages.yml`。

## 原创声明

本游戏为原创作品：名称、贴图、代码均为自制或开源许可组件，不包含任何第三方游戏的素材、名称或 Logo。方块挖建是通用玩法类型，本项目与任何商业游戏无关。
