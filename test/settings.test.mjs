import assert from 'node:assert/strict'
import { test } from 'node:test'
import { read } from '../scripts/catalog.mjs'
import { settingsLabels } from '../scripts/settings.mjs'

test('both editions cover the same settings sprites and both button states', () => {
  const hans = settingsLabels('zh-Hans')
  const hant = settingsLabels('zh-Hant')
  const keys = labels => labels.map(({ width, height, hash, style }) => [width, height, hash, style])
  assert.equal(hans.length, 113)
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

test('reject ambiguous sprites, unsupported styles and unsafe or oversized text', () => {
  const [label] = JSON.parse(read('data/settings.json'))
  const parse = rows => settingsLabels('zh-Hant', rows)
  assert.throws(() => parse([label, label]), /重复/)
  for (const [index, value] of [[0, -1], [1, 129], [2, 'BAD'], [3, 'unknown'],
    [4, ''], [5, '"'], [4, '未分组|标题'], [5, '字'.repeat(30)]]) {
    assert.throws(() => parse([label.with(index, value)]), /设置/)
  }
})
