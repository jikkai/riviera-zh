import { layout, makeFont, read, reserved } from './catalog.mjs'

// Null-terminated text pools in Steam JP 15612042. The font map and sorting
// tables are data used by the game, not strings shown to the player.
const pools = [
  [0x25e010, 0x25e0aa], [0x2a8e48, 0x395860], [0x395b60, 0x396c84],
  [0x3a4540, 0x3a461c], [0x3cb380, 0x3cb393], [0x5424e8, 0x54377b],
  [0x567f90, 0x567fac], [0x568280, 0x56829c],
]
const cells = new Map(JSON.parse(read('data/slots.json')).map(([id, c]) => [c, id]))
const key = offset => offset.toString(16).padStart(8, '0')

export function verifyGlyphs(original, output, rows) {
  const painted = new Map(makeFont(rows).glyphs)
  const display = text => Array.from(text, c => painted.get(cells.get(c)) ?? c).join('')
  for (const [address, size] of layout) {
    const offset = parseInt(address, 16)
    const end = output.indexOf(0, offset)
    if (end < offset || end > offset + size ||
        display(output.toString('utf8', offset, end)) !== rows.get(address)) {
      throw Error('译文字形不匹配 0x' + address)
    }
  }

  // Scan the original independently of the catalog. An omitted label cannot
  // protect its own glyphs by appearing in the translated rows.
  let retained = 0
  for (const [start, stop] of pools) {
    for (let pos = start; pos < stop;) {
      const offset = pos
      const end = original.indexOf(0, offset)
      if (end < offset || end >= stop) throw Error('原文边界异常 0x' + key(offset))
      pos = end + 1
      if (end === offset || rows.has(key(offset))) continue
      const text = original.toString('utf8', offset, end)
      if (!Array.from(text).some(c => cells.has(c))) continue
      if (display(text) !== text || !output.subarray(offset, pos).equals(original.subarray(offset, pos))) {
        throw Error('保留原文的字形被替换 0x' + key(offset))
      }
      for (const c of text) {
        if (cells.has(c) && !reserved.has(c)) throw Error('原文字位未保留 0x' + key(offset) + ' ' + c)
      }
      retained++
    }
  }
  return retained
}
