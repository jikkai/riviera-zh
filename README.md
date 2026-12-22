# Riviera ～约束之地～ 简体中文 / 繁體中文補丁

适用于 Windows 上的 Steam 日文版《Riviera ～約束の地リヴィエラ～》。

同一个汉化包提供两种语言，安装时任选一种。简繁两版各覆盖 14,089 处文本，另支持齿轮菜单中的选项、说明和按钮。

| 语言 | 安装脚本 | 还原脚本 | Windows 字体 |
| --- | --- | --- | --- |
| 简体中文 | `安装简体中文.cmd` | `还原日文.cmd` | 微软雅黑（Microsoft YaHei） |
| 繁體中文 | `安裝繁體中文.cmd` | `還原日文.cmd` | 微軟正黑體（Microsoft JhengHei） |

**繁體中文安裝方式**　從 Releases 下載 `Riviera-ZH-vX.Y.Z.zip`，完整解壓縮。請保持 Steam 遊戲語言為日語，關閉遊戲後執行 **安裝繁體中文.cmd**。若已安裝簡體版，請先用原本的還原工具恢復日文版。

## 简体版实机截图

[![EX 菜单中的简体中文选项和提示“看看你收集了哪些道具。”](docs/screenshots/extra-menu.jpg)](docs/screenshots/extra-menu.jpg)

| 道具图鉴与技能效果 | 难度选择与模式说明 |
| :---: | :---: |
| [![神剑神威的斩击技能、攻击目标和效果](docs/screenshots/item-library.jpg)](docs/screenshots/item-library.jpg) | [![标准模式的中文介绍和道具使用规则](docs/screenshots/difficulty.jpg)](docs/screenshots/difficulty.jpg) |

## 繁體版設定畫面

在標題畫面或遊戲選單選擇齒輪，即可調整戰鬥、聲音、介面和其他選項。

[![繁體中文設定頁，包含隊伍陣型、技能游標和音源選項](docs/screenshots/settings-hant.jpg)](docs/screenshots/settings-hant.jpg)

## 下载和安装

1. 在本仓库 **Releases** 页面下载 `Riviera-ZH-vX.Y.Z.zip`。选择与游戏版本对应的汉化包。玩家无需安装 Node.js。
2. 保持 Steam 的游戏语言为日语，退出游戏。完整解压下载的 ZIP，保留同目录的 `patch` 和 `patch-hant` 文件夹。
3. 确认 Windows 已安装上表中对应的字体，双击 **安装简体中文.cmd** 或 **安裝繁體中文.cmd**。如果使用其他 Steam 库，或电脑上有多份游戏，请把目标 `Riviera.exe` 拖到该脚本上。
4. 看到安装成功提示后，从 Steam 启动游戏。标题画面的 `Game Start` 为开始游戏。

安装工具会核对原版文件与补丁的 SHA-256。通过校验后，工具会在游戏目录新增 `RivZhFont.dll`，更新 `Riviera.exe` 中的译文和图形库名称。字体组件在内存中重绘游戏字表中的汉字和匹配的设置菜单文字，绘图仍由原版 `libGLESv2.dll` 处理。不修改原版图形库、资源包、系统字体或存档。请勿单独移除组件，否则游戏可能无法启动。若检测到未知版本，请停止安装并核对 Steam 的语言与版本。

**请保留游戏目录中的 `Riviera.exe.jp-15612042.bak` 和 `.undo` 文件。** 前者是原版备份，后者可在备份丢失时重建原版。两者都只供本机使用。

## 还原、切换语言和升级

**升级或切换简繁前，先用已安装版本的还原脚本恢复日文，再安装目标版本。** 两版的译文和字体组件必须配套使用。

退出游戏后，运行汉化包里的 **还原日文.cmd** 或 **還原日文.cmd**。两个脚本均可还原同一版本的简体或繁体补丁。如果汉化包已删除，可以从同一 Release 下载独立还原包。还原工具依赖本机备份或匹配的恢复文件。还原时会移除与该版本校验值相符的字体组件。若提示已有不同的同名组件，请先用之前版本的还原工具还原。

Steam 更新、切换语言或验证文件可能会覆盖汉化。

## 从源码构建

推荐 Node.js 24 和 `package.json` 指定的 pnpm 版本。首次构建请准备 Python 3 与 pip，运行 `pnpm setup:font` 将 Zig 0.14.1 安装到项目的 `node_modules/.font-tools/`。如已安装该版本，可省略这一步并确保 `zig` 在 PATH 上，或将环境变量 `ZIG` 指向其可执行文件。构建和自动测试均无需原版游戏文件。

```sh
pnpm install
pnpm setup:font
pnpm check
pnpm test
pnpm build
```

`dist/` 中会生成四个文件。首次使用只需下载汉化包。

| 文件 | 用途 |
| --- | --- |
| `Riviera-ZH-vX.Y.Z.zip` | 简繁两版的汉化数据、字体组件、安装与还原脚本、使用说明、许可证 |
| `Riviera-Restore-vX.Y.Z.zip` | 单独下载的还原工具、使用说明、许可证 |
| `Riviera-Guide-vX.Y.Z.txt` | 可直接阅读的简繁双语使用说明 |
| `SHA256SUMS.txt` | 前三个文件的 SHA-256 校验值 |

在下载目录运行 `Get-FileHash -Algorithm SHA256 .\Riviera-ZH-v1.1.0.zip` 即可核对下载文件。其他版本请替换命令中的版本号。

## 校对与开发

简体译文按章节和用途存放在 [translations](translations/) 下。繁体版由 [OpenCC](https://github.com/nk2028/opencc-js) 在构建时转换，并通过[项目词表](scripts/traditional.mjs)校正人名、道具名和界面用语。每个条目都有固定的字节上限和控制标记。请先阅读[贡献指南](CONTRIBUTING.md)。有错字、缺字、断句或显示问题时，欢迎附上所选语言、补丁版本、章节和画面位置反馈。

## 署名与许可

[MIT License](LICENSE)

本项目为非官方汉化。仓库及发布包不附带原版游戏程序、字库文件或玩家备份。截图仅用于展示汉化效果。截图中的游戏画面及其他第三方内容归各自权利人所有，MIT 许可仅适用于贡献者有权授权的内容。
