import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { root, read, sha256 } from './catalog.mjs'
import { settingsHeader, settingsLabels } from './settings.mjs'

const local = join(root, 'node_modules', '.font-tools', 'ziglang', process.platform === 'win32' ? 'zig.exe' : 'zig')
const zig = process.env.ZIG || (existsSync(local) ? local : 'zig')

function compile(temp, glyphs, locale, labels) {
  const run = (...args) => execFileSync(zig, args, { cwd: temp, windowsHide: true, encoding: 'utf8' })
  const version = run('version').trim()
  if (version !== '0.14.1') throw Error('需要 Zig 0.14.1，请先运行 pnpm setup:font')
  const write = (file, data) => writeFileSync(join(temp, file), data)
  function lib(name, functions) {
    write(name + '.def', 'LIBRARY ' + name + '.dll\nEXPORTS\n' + functions.join('\n') + '\n')
    run('dlltool', '-m', 'i386:x86-64', '-d', name + '.def', '-l', name + '.lib')
  }
  lib('libGLESv2', ['glTexImage2D'])
  lib('kernel32', ['GetProcessHeap', 'HeapAlloc', 'HeapFree'])
  lib('gdi32', ['CreateCompatibleDC', 'CreateFontW', 'DeleteDC', 'DeleteObject',
    'GetGlyphOutlineW', 'GetTextMetricsW', 'SelectObject'])
  write('renderer.def', read('windows/renderer.def'))
  write('font.c', read('windows/font.c'))
  write('settings.h', read('windows/settings.h'))
  write('labels.h', settingsHeader(labels))
  write('glyphs.h', [
    locale === 'zh-Hant' ? '#define TRADITIONAL_CHINESE' : '',
    'static const struct Glyph { unsigned short slot, ch; } glyphs[] = {',
    ...glyphs.map(([slot, c]) => '    {' + slot + ', ' + c.codePointAt(0) + '},'),
    '};',
  ].join('\n'))
  run('cc', '-target', 'x86_64-windows-gnu', '-ffreestanding', '-fno-stack-protector',
    '-fno-builtin', '-O2', '-g0', '-c', 'font.c', '-o', 'font.obj')
  run('lld-link', '/dll', '/noentry', '/nodefaultlib', '/machine:x64', '/timestamp:0',
    '/def:renderer.def', '/out:RivZhFont.dll', 'font.obj', 'libGLESv2.lib', 'kernel32.lib', 'gdi32.lib')
  return readFileSync(join(temp, 'RivZhFont.dll'))
}

const cache = new Map()
export function renderer(glyphs, locale = 'zh-Hans') {
  const labels = settingsLabels(locale)
  const key = sha256(JSON.stringify([locale, glyphs, labels]))
  if (cache.has(key)) return cache.get(key)
  const dir = mkdtempSync(join(tmpdir(), 'riviera-render-'))
  try {
    const data = compile(dir, glyphs, locale, labels)
    cache.set(key, data)
    return data
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
