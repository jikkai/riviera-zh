import { locales, read } from './catalog.mjs'

const styles = new Set(['title', 'subtitle', 'section', 'label', 'help', 'detail', 'option', 'selected', 'action'])

// One label per RGBA8 texture. These strings bypass the fixed dialogue atlas.
// Store both translations explicitly so shorter buttons can differ by locale.
export function settingsLabels(locale, rows = JSON.parse(read('data/settings.json'))) {
  if (!locales.includes(locale) || !Array.isArray(rows) || !rows.length) throw Error('设置数据异常')
  const seen = new Set()
  return rows.map(row => {
    const [width, height, hash, style, hans, hant] = row
    const key = [width, height, hash].join('/')
    if (row.length !== 6 || !Number.isInteger(width) || width < 32 || width > 2048 ||
        !Number.isInteger(height) || height < 24 || height > 128 ||
        typeof hash !== 'string' || !/^[0-9a-f]{8}$/.test(hash) || !styles.has(style)) {
      throw Error('设置贴图信息无效 ' + key)
    }
    if (seen.has(key)) throw Error('设置贴图重复 ' + key)
    seen.add(key)
    for (const text of [hans, hant]) {
      if (typeof text !== 'string' || !/^[一-鿿A-Za-z0-9、，。＋（）？|]+$/u.test(text) ||
          text.length > 60 || text.split('|').length !== (style === 'section' ? 2 : 1) ||
          text.split('|').some(part => !part)) throw Error('设置译文无效 ' + key)
      const units = [...text].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.7 : 1), 0)
      if (units * 24 > width) throw Error('设置译文过长 ' + key)
    }
    const [text, hint] = (locale === 'zh-Hant' ? hant : hans).split('|')
    return { width, height, hash, style, text, hint }
  })
}

export function settingsHeader(labels) {
  return [
    'static const Label labels[] = {',
    ...labels.map(({ width, height, hash, style, text, hint }) =>
      `    {${width}, ${height}, 0x${hash}u, LABEL_${style.toUpperCase()}, L"${text}", ${hint ? 'L"' + hint + '"' : 'NULL'}},`),
    '};',
  ].join('\n')
}
