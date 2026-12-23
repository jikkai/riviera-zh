import assert from 'node:assert/strict'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import {
  rendererName, rendererOffset, makeFont, applyInMemory, compile, game, layout, loadTranslations, locales, parseTranslations, pkg, reserved, root, sha256, validateTag, validateText,
} from '../scripts/catalog.mjs'
import { verifyGlyphs } from '../scripts/verify-glyphs.mjs'
import { traditionalText } from '../scripts/traditional.mjs'
import { artifacts, names } from '../scripts/artifacts.mjs'
import { spriteLabels } from '../scripts/sprites.mjs'

const tag = 'v' + pkg.version

test('translation files reject duplicate keys even on the same line', () => {
  const parse = body => parseTranslations('{\n' + body + '\n}', 'sample.json')
  const row = '"002c8c30": "V(test_001)伊恩"'
  assert.equal(parse(row)['002c8c30'], 'V(test_001)伊恩')
  assert.throws(() => parse(row + ',\n' + row), /重复地址/)
  assert.throws(() => parse(row + ', ' + row), /每行/)
  assert.throws(() => parse('"ABCDEF01": "伊恩"'), /每行/)
})

for (const locale of locales) test(locale + ' text fits the pinned layout and preserves non-text bytes', () => {
  const rows = loadTranslations(locale)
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

for (const locale of locales) test(locale + ' renders short labels without changing unpatched names', () => {
  const rows = loadTranslations(locale)
  const hant = locale === 'zh-Hant'
  const { aliases } = makeFont(rows)
  const decode = new Map([...aliases].map(([c, wire]) => [wire, c]))
  const raw = Buffer.alloc(game.fileSize)
  raw[0x2a8e47] = 0xc2
  raw.write('磯貝', 0x382d00)
  // The Japanese prompt uses three bytes in an eight-byte aligned field.
  raw.write('鎖', 0x2a9d70)
  const image = applyInMemory(raw, compile(rows))
  const displayed = start => Array.from(image.toString('utf8', start, image.indexOf(0, start)),
    c => decode.get(c) ?? c).join('')
  assert.equal(displayed(0x2a9d70), hant ? '鐵鏈' : '铁链')
  assert.equal(image[0x2a9d77], 0)
  assert.equal(displayed(0x2a9d78), hant ? '沿著鐵鏈走過去' : '沿着铁链走过去')
  assert.equal(displayed(0x2ad1d8), hant ? '紙片' : '纸片')
  assert.equal(displayed(0x2abcdc), '巢')
  assert.equal(displayed(0x381bd8), hant ? '淚' : '泪')
  assert.equal(displayed(0x38d984), hant ? '魚' : '鱼')
  assert.equal(displayed(0x2af998), hant ? '深暗迷宮Ⅵ' : '深暗迷宫Ⅵ')
  assert.equal(displayed(0x379ec0), displayed(0x5430a8))
  assert.equal(image[0x2a8e47], 0xc2)
  assert.equal(displayed(0x382d00), '磯貝')
  for (const wire of aliases.values()) assert.ok(!reserved.has(wire), wire)
  assert.equal(verifyGlyphs(raw, image, rows), 1)
  // Emulate a forgotten source label using a cell now assigned to Chinese.
  const wire = aliases.values().next().value
  raw.write(wire, 0x382d00)
  image.write(wire, 0x382d00)
  assert.throws(() => verifyGlyphs(raw, image, rows), /字形被替换/)
  raw[0x2a8e47] = 0xc1
  assert.throws(() => applyInMemory(raw, compile(rows)), /地址表不匹配/)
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
  const range = layout.find(([key]) => key === '003966b0')
  assert.deepEqual(range[2], ['%s', '%s'])
  assert.throws(() => validateText(range, '随机攻击%s次'), /标记/)
  assert.throws(() => validateText(range, '随机攻击%d～%s次'), /标记/)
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
  const common = ['使用说明.txt', '还原日文.cmd', '還原日文.cmd', 'LICENSE.txt']
  const editions = [
    ['zh-Hans', '安装简体中文.cmd', 'patch', 'Microsoft YaHei'],
    ['zh-Hant', '安裝繁體中文.cmd', 'patch-hant', 'Microsoft JhengHei'],
  ]
  const extra = editions.flatMap(([, script, folder]) => [script, folder + '/zh.dat', folder + '/' + rendererName])
  const guide = bundle[files.guide].toString()
  assert.doesNotMatch(guide, /{{/)
  for (const script of [...common, ...extra].filter(name => name.endsWith('.cmd'))) {
    assert.ok(guide.includes(script))
  }
  const installZip = unzipSync(bundle[files.install])
  const base = files.install.slice(0, -4) + '/'
  for (const [locale, script, folder, face] of editions) {
    const native = Buffer.from(installZip[base + folder + '/' + rendererName])
    const patch = installZip[base + folder + '/zh.dat']
    const launcher = Buffer.from(installZip[base + script]).toString()
    assert.equal(native.toString('ascii', 0, 2), 'MZ')
    assert.ok(native.includes(Buffer.from(face, 'utf16le')))
    for (const { text, hint } of spriteLabels(locale)) {
      for (const line of [text, hint].filter(Boolean)) {
        assert.ok(native.includes(Buffer.from(line + '\0', 'utf16le')), locale + ' missing ' + line)
      }
    }
    assert.ok(compile(loadTranslations(locale)).equals(patch))
    assert.ok(launcher.includes("$folder = '" + folder + "'"))
    assert.ok(launcher.includes("$fontHashes = @('" + sha256(native) + "')"))
    assert.ok(launcher.includes(sha256(patch)))
    for (const restore of ['还原日文.cmd', '還原日文.cmd']) {
      assert.ok(Buffer.from(installZip[base + restore]).toString().includes(sha256(native)))
    }
  }
  for (const archive of [files.install, files.restore]) {
    const zip = unzipSync(bundle[archive])
    const dir = archive.slice(0, -4) + '/'
    const allowed = archive === files.install ? [...common, ...extra] : common
    assert.deepEqual(Object.keys(zip).sort(), allowed.map(k => dir + k).sort())
    for (const file of common) assert.deepEqual(zip[dir + file], installZip[base + file])
    assert.ok(bundle[files.guide].equals(zip[dir + '使用说明.txt']))
    assert.match(Buffer.from(zip[dir + 'LICENSE.txt']).toString(), /白熱 <sonne@asaki.me>/)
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
  assert.match(text, /安装简体中文\.cmd/)
  assert.match(text, /安裝繁體中文\.cmd/)
  for (const asset of Object.values(names(tag))) {
    assert.ok(text.includes('/example/riviera-zh/releases/download/' + tag + '/' + asset + ')'))
  }
})

for (const locale of locales) test(locale + ' glyphs have unique display cells and are reversible', () => {
  const rows = loadTranslations(locale)
  const { encode, aliases, glyphs } = makeFont(rows)
  const decode = new Map([...aliases].map(([a, b]) => [b, a]))
  assert.equal(new Set(glyphs.map(([slot]) => slot)).size, glyphs.length)
  assert.ok(glyphs.every(([i]) => i >= 0 && i < 58 * 37))
  for (const text of rows.values()) {
    const wire = encode(text)
    assert.equal(Buffer.byteLength(wire), Buffer.byteLength(text))
    assert.equal(Array.from(wire, c => decode.get(c) ?? c).join(''), text)
  }
  for (const c of locale === 'zh-Hant' ? '你們嗎吧怎麼' : '你们吗吧怎么') assert.ok(glyphs.some(([, ch]) => ch === c))
})

test('dialogue uses modern pronouns and preserves the opening voice tracks', () => {
  const rows = loadTranslations()
  assert.match(rows.get('002c8cc0'), /^V\(112b_0002\).*你.*,V\(112b_0003\).*拖我后腿/u)
  for (const text of rows.values()) {
    assert.doesNotMatch(text, /汝|吾等|尔等|练学会|共喵|洗澡月光|这东西品/u)
  }
})

test('Traditional Chinese preserves controls, line breaks, names and game terminology', () => {
  assert.throws(() => loadTranslations('unknown'), /不支持/)
  const hans = loadTranslations()
  const hant = loadTranslations('zh-Hant')
  assert.deepEqual([...hant.keys()], [...hans.keys()])
  const symbols = text => text.replace(/[一-鿿]/gu, '')
  for (const [address, original] of hans) {
    assert.equal(symbols(hant.get(address)), symbols(original), address)
  }
  assert.equal(hant.get('002c8c30'), 'V(112b_0000)穿過天界之門，;應該就能看到約束之地了。')
  assert.match(hant.get('002c8cc0'), /拖我後腿/)
  assert.match(hant.get('002c91b0'), /「回復藥」/)
  assert.equal(hant.get('0037e7d8'), '設定')
  assert.equal(hant.get('003812f0'), '儲存')
  assert.match(hant.get('0035c000'), /留點體力/)
  assert.match(hant.get('00326220'), /乾枯/)
  assert.match(hant.get('00316e50'), /水是你們放的/)
  assert.equal(traditionalText('保存体力，早就干了，你们干的', 'chapter-4.json'),
    '保存體力，早就乾了，你們幹的')
  assert.equal(hant.get('00393ce8'), '選單')
  assert.equal(hant.get('005425a8'), '露里')
  assert.match(hant.get('0038b7f0'), /露;里/)
  assert.match(hant.get('00395cd0'), /^麻里壽　+鈴木　麻里子$/)
  assert.match(hant.get('00395dc0'), /陰山　真寿美$/)
  assert.equal(hans.get('00393ce8'), '菜单')
})

for (const locale of locales) test(locale + ' keeps story meaning across dialogue, choices and voice replay', () => {
  const rows = loadTranslations(locale)
  const tw = locale === 'zh-Hant'
  const line = key => rows.get(key).replace(/V\([^)]+\)|;/g, '')
  assert.equal(line('0032a8e8'), tw ? '這裡進水了！' : '这里进水了！')
  assert.ok(line('002c3070').includes(tw ? '她讓我去巨樹遺蹟封印魔神' : '她让我去巨树遗迹封印魔神'))
  assert.ok(line('002c6390').includes(tw ? '簽個名' : '签个名'))
  assert.ok(line('002f6770').includes(tw ? '乾透了' : '干透了'))
  assert.ok(line('002ed3b0').endsWith(line('003857d0')))
  assert.ok(line('003857d0').includes(tw ? '是你幹的' : '是你干的'))
  for (const id of ['0036e7b0', '002ad268']) assert.ok(line(id).includes('雷悠'))
  assert.ok(line('002e3620').includes(tw ? '打噴嚏' : '打喷嚏'))
})
