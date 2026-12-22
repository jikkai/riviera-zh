import assert from 'node:assert/strict'
import { test } from 'node:test'
import { read } from '../scripts/catalog.mjs'
import { spriteLabels } from '../scripts/sprites.mjs'

test('both editions cover the same sprites and both settings button states', () => {
  const hans = spriteLabels('zh-Hans')
  const hant = spriteLabels('zh-Hant')
  const keys = labels => labels.map(({ width, height, hash, style }) => [width, height, hash, style])
  assert.equal(hans.length, 155)
  assert.deepEqual(keys(hans), keys(hant))
  for (const labels of [hans, hant]) {
    const texts = style => labels.filter(l => l.style === style).map(l => l.text)
    assert.deepEqual(texts('section'), labels === hans
      ? ['战斗', '声音', '界面', '其他'] : ['戰鬥', '聲音', '介面', '其他'])
    assert.equal(texts('detail').length, 5)
    assert.equal(texts('action').length, 5)
    const off = new Set(texts('option').filter(t => !['关', '關'].includes(t)))
    const on = new Set(texts('selected').filter(t => !['开', '開'].includes(t)))
    assert.deepEqual(on, off)
  }
})

test('opening captions and title text have paired translations and skip English buttons', () => {
  const [hans, hant] = ['zh-Hans', 'zh-Hant'].map(locale => spriteLabels(locale))
  for (const labels of [hans, hant]) {
    const captions = labels.filter(l => l.style === 'opening')
    assert.equal(captions.length, 40)
    assert.match(captions[0].text, /神界/)
    assert.match(captions.at(-1).text, /[约約]束之地/)
    assert.deepEqual(labels.filter(l => ['logo', 'demo'].includes(l.style)).map(l => l.text),
      labels === hans ? ['～约束之地～', '播放片头'] : ['～約束之地～', '播放片頭'])
    const keys = new Set(labels.map(l => l.hash))
    for (const hash of [3082629144, 1252642832, 4068336250, 2836958531, 1589850069,
      708691339, 871973693, 3505204651]) assert.ok(!keys.has(hash.toString(16)))
  }
})

test('enforce the title strip dimensions and subtitle limits in both locales', () => {
  const rows = JSON.parse(read('data/sprites.json'))
  const logo = rows.find(r => r[3] === 'logo')
  const line = rows.find(r => r[3] === 'opening')
  const parse = row => spriteLabels('zh-Hans', [row])
  assert.throws(() => parse(logo.with(0, 816)), /尺寸/)
  assert.throws(() => parse(logo.with(5, '～天地～')), /标题/)
  assert.throws(() => parse(line.with(1, 30)), /字幕/)
  assert.throws(() => parse(line.with(4, '字'.repeat(20))), /过长/)
})

test('reject ambiguous sprites, unsupported styles and unsafe or oversized text', () => {
  const [label] = JSON.parse(read('data/sprites.json'))
  const parse = rows => spriteLabels('zh-Hant', rows)
  assert.throws(() => parse([label, label]), /重复/)
  for (const [index, value] of [[0, -1], [1, 129], [2, 'BAD'], [3, 'unknown'],
    [4, ''], [5, '"'], [4, '未分组|标题'], [5, '字'.repeat(30)]]) {
    assert.throws(() => parse([label.with(index, value)]), /贴图|图片/)
  }
})
