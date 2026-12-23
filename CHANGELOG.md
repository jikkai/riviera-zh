# 更新记录

## [Unreleased]

### Added

- 简繁两版新增 40 行片头中文字幕，汉化标题画面的副标题和「播放片头」提示。保留英文标志和按钮。
- 设置菜单、键位设置和帮助说明等 113 张贴图支持简繁中文。字体组件在游戏加载时重绘已识别的文字，原版资源包保持不变。

### Changed

- 对照日文重新校对精灵城、第一至第八章、章节旁白和各条结局。调整简繁对白的称呼、语气和断句，统一剧情选项、语音鉴赏和地图介绍中的用词。

### Fixed

- 修正第五章的进水警报、羽露委托的对象、可可索要签名等误译。区分繁体的“乾透”“幹的”和“簽名”。
- 修复第 1-6 章连环石群的调查点显示成“纸”的问题，统一该处调查、移动和对白中的“铁链／鐵鏈”。
- 简繁两版各补入 269 条原先漏掉的文本，包括调查点、技能、敌人类型、物品和带参数的战斗说明。保留原版人员名单所用的字位，避免姓名和假名被替换。

## [1.4.0] - 2026-12-23

### Added

- **i18n:** localize Japanese text in opening and menu images ([#4](https://github.com/jikkai/riviera-zh/issues/4)) ([3fbc68f](https://github.com/jikkai/riviera-zh/commit/3fbc68f8daa03aa74a3bd184e307f24302dd813f))

## [1.3.0] - 2026-12-22

### Fixed

- **i18n:** retranslate the story in Simplified and Traditional Chinese ([#3](https://github.com/jikkai/riviera-zh/issues/3)) ([e1e3fbb](https://github.com/jikkai/riviera-zh/commit/e1e3fbb5abd2eba682924bc078ef513e99550f7a))

## [1.2.0] - 2026-12-22

### Added

- add Traditional Chinese support for Riviera ([#1](https://github.com/jikkai/riviera-zh/issues/1)) ([2693ade](https://github.com/jikkai/riviera-zh/commit/2693adedd8036f3380a4be5df7bea068451261d3))

### Changed

- update dependencies ([a988499](https://github.com/jikkai/riviera-zh/commit/a988499bf9d988793a95ae52561b1c020b4ce1bf))

## [1.1.0] - 2026-12-21

### Changed

- 改用简体中文和日常口语，重写开场对白、探索与战斗教学、章节旁白，统一“背包”“道具”“存档”等说法。
- 重新校对语气词、称呼和断句，保留原语音、按钮标记与翻页顺序。

### Added

- 新增开源字体组件 `RivZhFont.dll`，通过微软雅黑绘制 1,841 个汉字，补齐原字库中没有的 851 个字。
- 安装时校验字体组件，日文还原工具会清理本版本的组件。原版程序、图形库、字库和本机备份均不随包分发。
- 构建时检查汉字容量、字位冲突和编码往返，并在 Windows 测试安装与还原。

## [1.0.0] - 2026-12-20

### Added

- 整理 Steam 日文版 Build 15612042 的 13,820 处中文替换文本，覆盖主线、支线、结局、战斗、物品和系统提示。
- 提供 Windows 汉化与日文还原工具，兼容已有 v0.1 和 v1.0 用户。
- 加入可编辑的分章译文、字库与控制符检查、自动打包和标签发布流程。

[Unreleased]: https://github.com/jikkai/riviera-zh/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/jikkai/riviera-zh/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/jikkai/riviera-zh/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/jikkai/riviera-zh/compare/v1.1.0...v1.2.0
