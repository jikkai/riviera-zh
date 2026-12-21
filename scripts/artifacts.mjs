import { zipSync } from 'fflate'
import { Converter } from 'opencc-js/cn2t'
import { renderer } from './renderer.mjs'
import { loadTranslations, locales, makeFont, rendererName, patchLayout, compile, game, pkg, read, sha256, validateTag } from './catalog.mjs'

const traditional = Converter({ from: 'cn', to: 'twp' })
const editions = {
  'zh-Hans': { install: '安装简体中文.cmd', restore: '还原日文.cmd', folder: 'patch' },
  'zh-Hant': { install: '安裝繁體中文.cmd', restore: '還原日文.cmd', folder: 'patch-hant' },
}

const windows = text => text.trimEnd().replace(/\r?\n/g, '\r\n') + '\r\n'
export const count = game.slots.toLocaleString('en-US')
export function names(tag) {
  return {
    install: 'Riviera-ZH-' + tag + '.zip',
    restore: 'Riviera-Restore-' + tag + '.zip',
    guide: 'Riviera-Guide-' + tag + '.txt',
    hashes: 'SHA256SUMS.txt',
  }
}

function launcher(tag, source, locale, fontHashes, digest) {
  const install = digest !== undefined
  // Localize only the Chinese messages, leaving commands and paths untouched.
  const template = file => locale === 'zh-Hant' ? read(file).replace(/[一-鿿]+/gu, traditional) : read(file)
  const config = [
    '$install = $' + install,
    "$version = '" + tag + "'",
    "$original = '" + source + "'",
    "$legacy = @('" + game.legacy.join("','") + "')",
    '$build = ' + game.build,
    '$size = ' + game.fileSize,
    '$slots = ' + patchLayout.length,
    "$fontHashes = @('" + fontHashes.join("','") + "')",
    "$folder = '" + editions[locale].folder + "'",
    "$dataHash = '" + (digest ?? '') + "'",
  ]
  // Every line is one complete PowerShell statement or a block boundary.
  const lines = template('windows/patch.ps1').split('\n').map(s => s.trim())
    .filter(s => s && !s.startsWith('#'))
  const code = [...config, ...lines].map(line => {
    if (/["%\r\n]/.test(line)) throw Error('启动器不接受双引号、百分号或换行 ' + line)
    return ' "' + line + (line.endsWith('{') ? '' : ';') + '"'
  }).join(' ^\n')
  const command = 'powershell.exe -NoLogo -NoProfile -NonInteractive -Command ^\n' + code
  if (windows(command).length >= 8000) throw Error('超出 cmd.exe 命令行预算')
  return Buffer.from(windows(template('windows/launcher.cmd.in').replace('{{COMMAND}}', () => command)))
}

function archive(name, entries) {
  const prefix = name.slice(0, -4) + '/'
  const files = Object.fromEntries(Object.entries(entries).map(([file, data]) => [prefix + file, data]))
  // A fixed local date keeps ZIP DOS timestamps identical across time zones.
  return Buffer.from(zipSync(files, { level: 9, mtime: new Date(2000, 0, 1, 0, 0, 0) }))
}

export function artifacts(tag = 'v' + pkg.version, source = game.original) {
  validateTag(tag)
  if (![source, ...game.legacy].every(s => /^[0-9a-f]{64}$/.test(s))) throw Error('摘要格式错误')
  const files = names(tag)
  const patches = {}
  const fontHashes = []
  for (const locale of locales) {
    const { install, folder } = editions[locale]
    const rows = loadTranslations(locale)
    const data = compile(rows)
    const native = renderer(makeFont(rows).glyphs, locale)
    const hash = sha256(native)
    fontHashes.push(hash)
    patches[install] = launcher(tag, source, locale, [hash], sha256(data))
    patches[folder + '/zh.dat'] = data
    patches[folder + '/' + rendererName] = native
  }

  const instructions = read('docs/使用说明.txt')
    .replaceAll('{{TAG}}', tag).replaceAll('{{BUILD}}', String(game.build))
    .replaceAll('{{APP}}', String(game.appId)).replaceAll('{{COUNT}}', count)
  // Insert the actual filenames after conversion so the guide matches the ZIP.
  const sections = locales.map(locale => {
    const hant = locale === 'zh-Hant'
    return (hant ? traditional(instructions) : instructions)
      .replace('{{LANG}}', hant ? '繁體中文' : '简体中文')
      .replace('{{HANS}}', editions['zh-Hans'].install).replace('{{HANT}}', editions['zh-Hant'].install)
      .replace('{{RESTORE}}', editions[locale].restore)
  })
  const guide = Buffer.from('\uFEFF' + windows(sections.join('\n')))
  const shared = {
    '使用说明.txt': guide,
    'LICENSE.txt': Buffer.from(windows(read('LICENSE'))),
  }
  // Either restore launcher recognizes both shipped DLLs, never an unrelated file.
  for (const locale of locales) {
    shared[editions[locale].restore] = launcher(tag, source, locale, fontHashes)
  }
  const assets = {
    [files.install]: archive(files.install, { ...patches, ...shared }),
    [files.restore]: archive(files.restore, shared),
    [files.guide]: guide,
  }
  assets[files.hashes] = Buffer.from(Object.entries(assets)
    .map(([name, data]) => sha256(data) + '  ' + name + '\n').join(''))
  return assets
}
