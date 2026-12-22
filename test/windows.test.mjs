import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { applyInMemory, game, pkg, sha256 } from '../scripts/catalog.mjs'
import { artifacts, names } from '../scripts/artifacts.mjs'

// Never look for a Steam installation. The file named Riviera.exe is an inert
// buffer of zeros and is only opened as data. Every command gets an explicit path.
test('Windows launchers install, switch and restore both editions on a synthetic fixture', {
  skip: process.platform !== 'win32', timeout: 150000,
}, t => {
  const dir = mkdtempSync(join(tmpdir(), 'riviera 汉化 '))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const exe = join(dir, 'Riviera.exe')
  const backup = exe + '.jp-' + game.build + '.bak'
  const installed = join(dir, 'RivZhFont.dll')
  const raw = Buffer.alloc(game.fileSize)
  raw[0x2a8e47] = 0xc2
  raw.write('鎖', 0x2a9d70)
  const original = sha256(raw)
  const hash = () => sha256(readFileSync(exe))
  writeFileSync(exe, raw)

  const tag = 'v' + pkg.version
  const files = names(tag)
  const bundle = artifacts(tag, original)
  for (const name of [files.install, files.restore]) {
    for (const [path, data] of Object.entries(unzipSync(bundle[name]))) {
      const file = join(dir, path)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, data)
    }
  }
  const pack = join(dir, files.install.slice(0, -4))
  const restorePack = join(dir, files.restore.slice(0, -4))
  function run(script, success = true) {
    const result = spawnSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-Command', '& $env:TEST_SCRIPT $env:TEST_GAME /quiet; exit $LASTEXITCODE',
    ], {
      cwd: dir, encoding: 'utf8', timeout: 30000, windowsHide: true,
      env: { ...process.env, TEST_SCRIPT: script, TEST_GAME: exe },
    })
    assert.ifError(result.error)
    assert.equal(result.status === 0, success, result.stdout + result.stderr)
  }

  const hans = join(pack, '安装简体中文.cmd')
  const hant = join(pack, '安裝繁體中文.cmd')
  const component = join(pack, 'patch', 'RivZhFont.dll')
  const native = readFileSync(component)
  const payload = join(pack, 'patch', 'zh.dat')
  const data = readFileSync(payload)
  const translated = sha256(applyInMemory(raw, data))

  // Even an intact file from the other edition must fail validation.
  writeFileSync(component, readFileSync(join(pack, 'patch-hant', 'RivZhFont.dll')))
  run(hans, false)
  assert.equal(hash(), original)
  assert.ok(!existsSync(installed))
  writeFileSync(component, native)
  writeFileSync(payload, readFileSync(join(pack, 'patch-hant', 'zh.dat')))
  run(hans, false)
  assert.equal(hash(), original)
  writeFileSync(payload, data)
  writeFileSync(installed, 'unrelated component')
  run(hans, false)
  assert.equal(hash(), original)
  assert.equal(readFileSync(installed, 'utf8'), 'unrelated component')
  renameSync(installed, join(dir, 'unrelated.dll'))

  run(hans)
  assert.equal(hash(), translated)
  assert.ok(native.equals(readFileSync(installed)))
  assert.equal(sha256(readFileSync(backup)), original)
  run(hans)
  assert.equal(hash(), translated)
  run(hant, false)
  assert.equal(hash(), translated)
  assert.ok(native.equals(readFileSync(installed)))
  renameSync(backup, join(dir, 'saved.bak'))
  run(join(pack, '還原日文.cmd'))
  assert.equal(hash(), original)
  assert.ok(existsSync(backup))
  assert.ok(!existsSync(installed))

  const traditional = sha256(applyInMemory(raw, readFileSync(join(pack, 'patch-hant', 'zh.dat'))))
  assert.notEqual(traditional, translated)
  run(hant)
  assert.equal(hash(), traditional)
  assert.deepEqual(readFileSync(installed), readFileSync(join(pack, 'patch-hant', 'RivZhFont.dll')))
  run(hant)
  assert.equal(hash(), traditional)
  run(join(restorePack, '还原日文.cmd'))
  assert.equal(hash(), original)
  assert.ok(!existsSync(installed))
  run(join(restorePack, '還原日文.cmd'))

  run(hant)
  writeFileSync(installed, 'unrelated component')
  run(join(restorePack, '還原日文.cmd'))
  assert.equal(hash(), original)
  assert.equal(readFileSync(installed, 'utf8'), 'unrelated component')
  renameSync(installed, join(dir, 'other.dll'))

  raw[100] = 1
  writeFileSync(exe, raw)
  run(hant, false)
  assert.equal(hash(), sha256(raw))
})
