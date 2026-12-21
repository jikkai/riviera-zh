import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { applyInMemory, compile, game, pkg, sha256 } from '../scripts/catalog.mjs'
import { renderer } from '../scripts/renderer.mjs'
import { makeFont } from '../scripts/catalog.mjs'
import { launcher } from '../scripts/artifacts.mjs'

// Never look for a Steam installation. The file named Riviera.exe is an inert
// buffer of zeros and is only opened as data. Every command gets an explicit path.
test('Windows launcher installs and restores a synthetic fixture', {
  skip: process.platform !== 'win32', timeout: 90000,
}, t => {
  const dir = mkdtempSync(join(tmpdir(), 'riviera 汉化 '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const exe = join(dir, 'Riviera.exe')
  const backup = exe + '.jp-' + game.build + '.bak'
  const raw = Buffer.alloc(game.fileSize)
  const data = compile()
  const translated = sha256(applyInMemory(raw, data))
  const original = sha256(raw)
  const hash = () => sha256(readFileSync(exe))
  const tag = 'v' + pkg.version
  mkdirSync(join(dir, 'patch'))
  writeFileSync(exe, raw)
  const payload = join(dir, 'patch', 'zh.dat')
  writeFileSync(payload, data)
  const native = renderer(makeFont().glyphs)
  const component = join(dir, 'patch', 'RivZhFont.dll')
  const installed = join(dir, 'RivZhFont.dll')
  writeFileSync(component, native)
  function run(install, success = true) {
    const script = join(dir, install ? '安装汉化.cmd' : '还原日文.cmd')
    writeFileSync(script, launcher(install, tag, sha256(data), original))
    const result = spawnSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command', '& $env:TEST_SCRIPT $env:TEST_GAME /quiet; exit $LASTEXITCODE',
    ], {
      cwd: dir, encoding: 'utf8', timeout: 30000, windowsHide: true,
      env: { ...process.env, TEST_SCRIPT: script, TEST_GAME: exe },
    })
    assert.ifError(result.error)
    assert.equal(result.status === 0, success, result.stdout + result.stderr)
  }
  writeFileSync(component, native.subarray(1))
  run(true, false)
  assert.equal(hash(), original)
  assert.ok(!existsSync(installed))
  writeFileSync(component, native)
  writeFileSync(installed, 'unrelated component')
  run(true, false)
  assert.equal(hash(), original)
  assert.equal(readFileSync(installed, 'utf8'), 'unrelated component')
  renameSync(installed, join(dir, 'unrelated.dll'))
  run(true)
  assert.equal(hash(), translated)
  assert.ok(native.equals(readFileSync(installed)))
  assert.equal(sha256(readFileSync(backup)), original)
  run(true)
  assert.equal(hash(), translated)
  renameSync(backup, join(dir, 'saved.bak'))
  run(false)
  assert.equal(hash(), original)
  assert.ok(existsSync(backup))
  assert.ok(!existsSync(installed))
  run(false)
  writeFileSync(payload, data.subarray(10))
  run(true, false)
  assert.equal(hash(), original)
  writeFileSync(payload, data)
  raw[100] = 1
  writeFileSync(exe, raw)
  run(true, false)
  assert.equal(hash(), sha256(raw))
})
