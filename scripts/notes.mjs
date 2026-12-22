import { count, names } from './artifacts.mjs'
import { game, pkg, read, validateTag } from './catalog.mjs'

const tag = validateTag(process.argv[2] ?? 'v' + pkg.version)
const ownerRepo = process.env.GITHUB_REPOSITORY
const server = process.env.GITHUB_SERVER_URL || 'https://github.com'
const changelog = read('CHANGELOG.md').split(/^##\s+/m).find(section =>
  section.startsWith('[' + pkg.version + ']') || section.startsWith('[v' + pkg.version + ']'))
const changes = changelog?.split('\n').slice(1).join('\n').trim()
const asset = (name, text) => ownerRepo
  ? '[' + text + '](' + server + '/' + ownerRepo + '/releases/download/' + tag + '/' + name + ')'
  : text + ' · ' + name
const files = names(tag)

console.log([
  '《约束之地》游戏内中文补丁 ' + tag + ' · Windows / Steam 日文版 · Build ' + game.build,
  '',
  '简繁两版各替换 ' + count + ' 处文本。完整解压汉化包，退出游戏后运行 **安装简体中文.cmd** 或 **安裝繁體中文.cmd**。升级或切换简繁前请先用已安装版本的还原脚本恢复日文。使用其他 Steam 库时，可将 Riviera.exe 拖到脚本上。请保留备份，游戏语言保持日语。',
  '',
  '## 下载',
  '',
  '- ' + asset(files.install, '简繁中文汉化包') + '（内含还原工具）',
  '- ' + asset(files.restore, '独立日文还原工具') + '（使用本机备份或恢复文件）',
  '- ' + asset(files.guide, '简繁中文使用说明'),
  '- ' + asset(files.hashes, 'SHA-256 校验值'),
  '',
  '## 本版变化',
  '',
  changes || '更新汉化文本和配套工具，详细变更见项目提交记录。',
  '',
  '简体版使用微软雅黑，繁體版使用微軟正黑體。请保留随补丁安装的 `RivZhFont.dll`。齿轮菜单的选项和说明支持中文。其余图片文字、语音和部分英文标签保留原样。',
  '',
  '非官方项目 · ' + pkg.author + ' · MIT',
].join('\n'))
