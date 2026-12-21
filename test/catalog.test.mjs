import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import {
  rendererName, rendererOffset, makeFont, applyInMemory, compile, game, layout, loadTranslations, parseTranslations, pkg, root, sha256, validateTag, validateText,
} from '../scripts/catalog.mjs'
import { artifacts, names } from '../scripts/artifacts.mjs'

const tag = 'v' + pkg.version

test('translation files reject duplicate keys even on the same line', () => {
  const parse = body => parseTranslations('{\n' + body + '\n}', 'sample.json')
  const row = '"002c8c30": "V(test_001)伊恩"'
  assert.equal(parse(row)['002c8c30'], 'V(test_001)伊恩')
  assert.throws(() => parse(row + ',\n' + row), /重复地址/)
  assert.throws(() => parse(row + ', ' + row), /每行/)
  assert.throws(() => parse('"ABCDEF01": "伊恩"'), /每行/)
})

test('all text fits the pinned layout and preserves non-text bytes', () => {
  const rows = loadTranslations()
  const { encode } = makeFont(rows)
  const records = compile(rows)
  const input = Buffer.alloc(game.fileSize)
  const expected = Buffer.from(input)
  expected.write(rendererName, rendererOffset, 'ascii')
  for (const [key, capacity] of layout) {
    const offset = parseInt(key, 16)
    input.fill(0x41, offset, offset + capacity)
    expected.write(encode(rows.get(key)), offset, 'utf8')
  }
  assert.ok(applyInMemory(input, records).equals(expected))
  assert.throws(() => applyInMemory(input, records.subarray(0, -1)))
  assert.throws(() => compile(new Map()), /条数/)
})

test('reject missing controls, out-of-font glyphs and overflow', () => {
  const plain = ['00000001', 6, []]
  validateText(plain, '伊恩')
  assert.throws(() => validateText(plain, '伊恩。'), /长度/)
  assert.throws(() => validateText(plain, '伊\0'), /无效/)
  assert.throws(() => validateText(plain, '🐈'), /字库/)
  const voice = ['00000002', 128, ['V(test_001)', 'B3', ',', 'p1']]
  validateText(voice, 'V(test_001)B3,p1')
  assert.throws(() => validateText(voice, 'V(test_001)B1,p1'), /标记/)
  assert.throws(() => validateText(voice, 'V(test_001)p1,B3'), /标记/)
})

test('only accept version-matched release tags', () => {
  assert.equal(validateTag(tag), tag)
  assert.equal(validateTag('v2.0.0-rc.1', '2.0.0-rc.1'), 'v2.0.0-rc.1')
  for (const bad of ['v1', 'v1.0', 'v01.0.0', 'v2.0.0+bad', 'v1.0.0/rc']) {
    assert.throws(() => validateTag(bad, bad.slice(1)))
  }
  assert.throws(() => validateTag('v1.0.1', '1.0.0'))
})

test('reproducible ZIPs contain only allowlisted files and the compiled text', () => {
  const files = names(tag)
  const bundle = artifacts(tag)
  assert.deepEqual(Object.keys(bundle), Object.values(files))
  const second = artifacts(tag)
  for (const key of Object.keys(bundle)) assert.ok(bundle[key].equals(second[key]))
  const common = ['使用说明.txt', '还原日文.cmd', 'LICENSE.txt']
  for (const archive of [files.install, files.restore]) {
    const zip = unzipSync(bundle[archive])
    const dir = archive.slice(0, -4) + '/'
    const extra = archive === files.install ? ['安装汉化.cmd', 'patch/zh.dat', 'patch/RivZhFont.dll'] : []
    assert.deepEqual(Object.keys(zip).sort(), [...common, ...extra].map(k => dir + k).sort())
    assert.ok(bundle[files.guide].equals(zip[dir + '使用说明.txt']))
    assert.match(Buffer.from(zip[dir + 'LICENSE.txt']).toString(), /白熱 <sonne@asaki.me>/)
    if (archive === files.install) {
      const native = Buffer.from(zip[dir + 'patch/RivZhFont.dll'])
      assert.equal(native.toString('ascii', 0, 2), 'MZ')
      assert.ok(Buffer.from(zip[dir + '安装汉化.cmd']).toString().includes(sha256(native)))
      const patch = zip[dir + 'patch/zh.dat']
      assert.ok(compile().equals(patch))
      assert.ok(Buffer.from(zip[dir + '安装汉化.cmd']).toString().includes(sha256(patch)))
    }
  }
  const expected = [files.install, files.restore, files.guide]
    .map(name => sha256(bundle[name]) + '  ' + name + '\n').join('')
  assert.equal(bundle[files.hashes].toString(), expected)
})

test('release notes refer to the four exact uploaded filenames', () => {
  const text = execFileSync(process.execPath, ['scripts/notes.mjs', tag], {
    encoding: 'utf8', cwd: root,
    env: { ...process.env, GITHUB_REPOSITORY: 'example/riviera-zh', GITHUB_SERVER_URL: 'https://github.com' },
  })
  for (const asset of Object.values(names(tag))) {
    assert.ok(text.includes('/example/riviera-zh/releases/download/' + tag + '/' + asset + ')'))
  }
})


test('all dialogue characters have unique display cells and are reversible', () => {
  const rows = loadTranslations()
  const { encode, aliases, glyphs } = makeFont(rows)
  const decode = new Map([...aliases].map(([a, b]) => [b, a]))
  assert.equal(new Set(glyphs.map(([slot]) => slot)).size, glyphs.length)
  assert.ok(glyphs.every(([i]) => i >= 0 && i < 58 * 37))
  for (const text of rows.values()) {
    const wire = encode(text)
    assert.equal(Buffer.byteLength(wire), Buffer.byteLength(text))
    assert.equal(Array.from(wire, c => decode.get(c) ?? c).join(''), text)
  }
  for (const c of '你们吗吧怎么') assert.ok(glyphs.some(([, ch]) => ch === c))
})


test('dialogue uses modern pronouns and preserves the opening voice tracks', () => {
  const rows = loadTranslations()
  assert.match(rows.get('002c8cc0'), /^V\(112b_0002\).*你.*,V\(112b_0003\).*拖我后腿/u)
  for (const text of rows.values()) {
    assert.doesNotMatch(text, /汝|吾等|尔等|练学会|共喵|洗澡月光|这东西品/u)
  }
})
