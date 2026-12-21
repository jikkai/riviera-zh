import { zipSync } from 'fflate'
import { renderer } from './renderer.mjs'
import { makeFont, rendererName, patchLayout, compile, game, pkg, read, sha256, validateTag } from './catalog.mjs'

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

export function launcher(install, tag, digest, source = game.original, fontHash = sha256(renderer(makeFont().glyphs))) {
  validateTag(tag)
  if (![source, digest, fontHash, ...game.legacy].every(s => /^[0-9a-f]{64}$/.test(s))) throw Error('摘要格式错误')
  const config = [
    '$install = $' + install,
    "$version = '" + tag + "'",
    "$original = '" + source + "'",
    "$legacy = @('" + game.legacy.join("','") + "')",
    '$build = ' + game.build,
    '$size = ' + game.fileSize,
    '$slots = ' + patchLayout.length,
    "$fontHash = '" + fontHash + "'",
    "$dataHash = '" + digest + "'",
  ]
  // Every line is one complete PowerShell statement or a block boundary.
  const lines = read('windows/patch.ps1').split('\n').map(s => s.trim())
    .filter(s => s && !s.startsWith('#'))
  const code = [...config, ...lines].map(line => {
    if (/["%\r\n]/.test(line)) throw Error('启动器不接受双引号、百分号或换行 ' + line)
    return ' "' + line + (line.endsWith('{') ? '' : ';') + '"'
  }).join(' ^\n')
  const command = 'powershell.exe -NoLogo -NoProfile -NonInteractive -Command ^\n' + code
  if (windows(command).length >= 8000) throw Error('超出 cmd.exe 命令行预算')
  return Buffer.from(windows(read('windows/launcher.cmd.in').replace('{{COMMAND}}', () => command)))
}

function archive(name, entries) {
  const prefix = name.slice(0, -4) + '/'
  const files = Object.fromEntries(Object.entries(entries).map(([file, data]) => [prefix + file, data]))
  // A fixed local date keeps ZIP DOS timestamps identical across time zones.
  return Buffer.from(zipSync(files, { level: 9, mtime: new Date(2000, 0, 1, 0, 0, 0) }))
}

export function artifacts(tag = 'v' + pkg.version) {
  validateTag(tag)
  const files = names(tag)
  const data = compile()
  const digest = sha256(data)
  const native = renderer(makeFont().glyphs)
  const guide = Buffer.from('\uFEFF' + windows(read('docs/使用说明.txt')
    .replaceAll('{{TAG}}', tag).replaceAll('{{BUILD}}', String(game.build))
    .replaceAll('{{APP}}', String(game.appId)).replaceAll('{{COUNT}}', count)))
  const shared = {
    '还原日文.cmd': launcher(false, tag, digest),
    '使用说明.txt': guide,
    'LICENSE.txt': Buffer.from(windows(read('LICENSE'))),
  }
  const assets = {
    [files.install]: archive(files.install, {
      '安装汉化.cmd': launcher(true, tag, digest),
      'patch/zh.dat': data,
      ['patch/' + rendererName]: native,
      ...shared,
    }),
    [files.restore]: archive(files.restore, shared),
    [files.guide]: guide,
  }
  assets[files.hashes] = Buffer.from(Object.entries(assets)
    .map(([name, data]) => sha256(data) + '  ' + name + '\n').join(''))
  return assets
}
