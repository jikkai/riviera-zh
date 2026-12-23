# 参与校对

## 反馈显示或翻译问题

请提供所选语言、补丁版本、Steam Build、章节或菜单位置、当前文字和建议改法。缺字或断行问题可以附局部截图。请勿上传游戏程序、存档、原版备份或恢复文件。

## 修改一条译文

先在 `translations/` 中搜索画面上的短句。例如 [chapter-1.json](translations/chapter-1.json) 有以下条目。

```json
{
  "002c8c30": "V(112b_0000)穿过天界之门，;应该就能看到约束之地了。"
}
```

- 左侧是固定的八位十六进制地址，使用小写。每条译文占一行，保留键名和所在文件。
- `V(112b_0000)` 是语音标记。保留原有语音、按键、颜色、参数与分页标记的内容、数量和顺序，包括 `B1`、`c1`、`p1`、`%d`、`%s`、半角逗号和 `\n` 等。
- 半角分号 `;` 用来手动断行。普通对白可先按每行约 15 个全角字符排版，较窄的物品栏可先按 10 个字估算。实际以游戏内显示为准。
- 本例的上限是 97 个 UTF-8 字节，包含全部标记。请根据提示缩短超长译文。写成日常对话，保留人物语气。字节不够时先缩短句子，不要把“你”“我们”“怎么”改成文言代词和疑问词。
- [data/characters.txt](data/characters.txt) 记录原有字形和特殊符号。[data/slots.json](data/slots.json) 列出可重新分配的字位。[data/layout.json](data/layout.json) 按顺序记录地址、字节上限和控制标记。普通校对无需改动这两个文件或 [data/game.json](data/game.json)。

## 繁体译文

两版共用 `translations/` 中的简体底稿。构建时 [traditional.mjs](scripts/traditional.mjs) 用 `opencc-js` 的 `cn → tw` 转换字形，再用项目词表处理多义字、专名和界面用语。玩家无需安装转换工具。

- 两版通用的修改请直接编辑简体底稿。仅影响繁体的修正请在 `terms` 中添加转换后的词组，例如 `['露裡', '露里']`。尽量使用完整词组，保留原有断行。仅用于界面的词放在 `menu` 中，以免把对白中的“保存体力”也改成“儲存體力”。
- 请检查同一词组在其他章节中的用法，并在 [catalog.test.mjs](test/catalog.test.mjs) 中给易错译文添加示例。配音表中角色名后的日文姓名保持原样。
- 可运行以下命令查看某一条繁体译文，替换末尾的地址即可。

```sh
node --input-type=module -e "import { loadTranslations } from './scripts/catalog.mjs'; console.log(loadTranslations('zh-Hant').get('002c8c30'))"
```

## 中文字库

简繁两版分别分配字位。构建时 `makeFont` 会保留仍在用的原字符，将新增汉字映射到闲置字位，并从同一张表生成 [字体组件](windows/font.c) 所需的字形清单。`pnpm check` 会显示使用量和剩余字位。如果超出容量，请优先调整生僻字。

游戏也会直接显示未改写的人员名单。[data/reserved.txt](data/reserved.txt) 保留这些姓名、公司名和共用标签中的字形，两个版本都不能借用。如果发现单字调查点或相同名称在不同界面显示错字，请按地址逐一核对。即使译文和原文相同，也要把该条纳入翻译表，或明确保留其字位。

组件通过 Windows GDI 读取字形轮廓。简体版使用微软雅黑，繁体版使用微軟正黑體。游戏加载 58 列、37 行的字形贴图时，组件只重绘指定字位。不同场景的字形边缘略有差别，因此还要检查字间的透明间隙。请同时检查读档列表、EX 菜单和实际对白。每次更新都要一起打包 `zh.dat`、`RivZhFont.dll` 和脚本。简体版文件放在 `patch/`，繁体版放在 `patch-hant/`，混用会导致错字。

## 图片文字

[贴图清单](data/sprites.json) 每行依次记录宽、高、指纹、样式、简体译文和繁体译文。指纹是原图连续 RGBA8 字节（含透明度）的 32 位 FNV-1a 值，用 8 位小写十六进制表示。两个语言版本分别填写，不占用对白字位。仅 `section` 样式用 `|` 分开栏目名与提示。

请先在对应画面确认原图和显示位置，再修改译文。片头字幕按播放顺序排列，每行独立计时。标题副标题和英文标志共用一张图，重绘范围见 [sprites.h](windows/sprites.h)。核对简繁两版的字形、边界和设置按钮的选中状态。英文按钮保留原样。请勿提交原图、资源包或调试文件。

## 检查改动

```sh
pnpm install --frozen-lockfile
pnpm setup:font
pnpm check
pnpm test
pnpm build
```

`pnpm check` 会报告出错的地址。通过静态检查后，仍需在游戏内确认长句、选项、换页和语音是否对应。自动测试使用模拟数据，Windows 另测启动脚本的安装、重复安装、还原和拒绝错误输入。

若本机保留了匹配的日文原版，可以只读验证替换结果。`verify:game` 按游戏字位逐条回读译文，还会独立扫描已知文本区，检查保留的原文是否会显示成其他字。请将下例路径换成原版或备份的实际路径。

```powershell
pnpm verify:game "D:\Games\Riviera\Riviera.exe.jp-15612042.bak"
pnpm verify:game --hant "D:\Games\Riviera\Riviera.exe.jp-15612042.bak"
```

第一条命令验证简体版，第二条验证繁体版。两者只在内存中应用补丁，并输出结果的 SHA-256。可在路径后追加预期摘要。不需要把原版复制进仓库。

## 提交前

请使用 Conventional Commits 风格的提交信息，例如 `fix(dialogue): 修正第一章天界之门的断行`。Verso 会在发布时根据提交信息更新 [CHANGELOG.md](CHANGELOG.md)，其中 `feat` 会归入 Added，`fix` 会归入 Fixed。请说明如何核对改动，以及是否做过游戏内检查。保持文件为 UTF-8 和 LF 换行。请勿提交 `dist/`、`node_modules/` 或任何本机游戏文件。

发布工具由 [scripts/artifacts.mjs](scripts/artifacts.mjs) 从 [windows/patch.ps1](windows/patch.ps1) 和 [windows/launcher.cmd.in](windows/launcher.cmd.in) 生成。修改安装逻辑时请编辑模板，在 Windows 上跑完测试，并确认还原后的文件摘要与原版完全一致。
