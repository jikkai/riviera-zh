import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { traditionalText } from './traditional.mjs'

export const locales = ['zh-Hans', 'zh-Hant']
export const root = fileURLToPath(new URL('../', import.meta.url))
export const read = file => readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n')
export const sha256 = data => createHash('sha256').update(data).digest('hex')
export const game = JSON.parse(read('data/game.json'))
export const pkg = JSON.parse(read('package.json'))
export const layout = JSON.parse(read('data/layout.json'))
const glyphs = new Set(read('data/characters.txt').trimEnd())
export const codes = text => text.match(/V\([^)]+\)|,|B[1-9]|c\d|p\d|%[ds]|\n/g) ?? []

// The original atlas has a fixed number of cells. Keep used characters in
// place and assign unused Japanese cells to the missing Chinese glyphs.
const slots = JSON.parse(read('data/slots.json'))
// Names displayed from unpatched staff and voice credits still use the same atlas.
export const reserved = new Set(read('data/reserved.txt').trimEnd())
export const rendererName = 'RivZhFont.dll'
export const rendererOffset = 0x3f8270
export const patchLayout = [...layout, [rendererOffset.toString(16).padStart(8, '0'), rendererName.length, []]]
  .sort((a, b) => parseInt(a[0], 16) - parseInt(b[0], 16))

export function makeFont(rows = loadTranslations()) {
  const chars = new Set([...rows.values()].join(''))
  const needed = [...chars].filter(c => /[一-鿿]/u.test(c)).sort()
  const original = new Map(slots.map(([i, c]) => [c, i]))
  const free = slots.filter(([, c]) => !chars.has(c) && !reserved.has(c)).reverse()
  const glyphs = [], aliases = new Map()
  for (const c of needed) {
    let slot = original.get(c)
    if (slot === undefined) {
      const spare = free.shift()
      if (!spare) throw Error('中文字位不足。请减少生僻字。')
      slot = spare[0]
      aliases.set(c, spare[1])
    }
    glyphs.push([slot, c])
  }
  const encode = text => Array.from(text, c => aliases.get(c) ?? c).join('')
  return { encode, glyphs, aliases, remaining: free.length }
}

export function parseTranslations(source, name) {
  // JSON.parse silently keeps the last value of a repeated key. Match complete
  // lines before accepting the parsed object, including when two keys share a line.
  const strings = JSON.parse(source)
  const lines = source.trim().split('\n').map(line => line.trim()).filter(Boolean)
  if (lines.shift() !== '{' || lines.pop() !== '}') throw Error(name + ' 需要多行 JSON 对象')
  const seen = new Set()
  for (const line of lines) {
    const key = /^"([a-f0-9]{8})"\s*:\s*"(?:[^"\\]|\\.)*"\s*,?$/.exec(line)?.[1]
    if (!key) throw Error(name + ' 每行需写一条八位小写十六进制地址的译文。')
    if (seen.has(key)) throw Error(name + ' 重复地址 ' + key)
    seen.add(key)
  }
  return strings
}

export function loadTranslations(locale = 'zh-Hans') {
  if (!locales.includes(locale)) throw Error('不支持的语言 ' + locale)
  const rows = new Map()
  const names = readdirSync(join(root, 'translations')).filter(n => n.endsWith('.json')).sort()
  for (const name of names) {
    const strings = parseTranslations(read('translations/' + name), name)
    for (const [address, text] of Object.entries(strings)) {
      if (rows.has(address)) throw Error(name + ' 重复地址 ' + address)
      rows.set(address, locale === 'zh-Hant' ? traditionalText(text, name) : text)
    }
  }
  return rows
}

export function validateText([address, size, expected], text) {
  const fail = reason => { throw Error('0x' + address + ' ' + reason) }
  if (typeof text !== 'string' || !text.trim()) fail('译文为空或缺失')
  if (!text.isWellFormed() || /[\x00-\x09\x0b-\x1f\x7f]/.test(text)) fail('含无效字符')
  if (JSON.stringify(codes(text)) !== JSON.stringify(expected)) fail('控制标记或分页顺序有误')
  for (const c of text) {
    if (c.codePointAt(0) > 127 && !glyphs.has(c) && !/[一-鿿]/u.test(c)) fail('游戏字库不含「' + c + '」')
  }
  const bytes = Buffer.byteLength(text)
  if (bytes > size) fail('UTF-8 长度 ' + bytes + ' 超过上限 ' + size)
}

// Each record is an address (u32 LE), capacity (u16 LE) and zero-padded UTF-8.
// Includes one 13-byte graphics library name. Original bytes stay on the player’s PC.
export function compile(rows = loadTranslations()) {
  if (sha256(JSON.stringify(layout)) !== game.layoutSha256 || layout.length !== game.slots) {
    throw Error('地址表与目标版本不匹配')
  }
  if (rows.size !== layout.length) throw Error('译文条数异常 ' + rows.size)
  const { encode } = makeFont(rows)
  const blocks = []
  let previous = 0
  for (const slot of patchLayout) {
    const [key, size] = slot
    const offset = Number.parseInt(key, 16)
    if (!/^[0-9a-f]{8}$/.test(key) || !Number.isInteger(size) || size < 1 || size > 65535 ||
        offset <= previous || offset + size >= game.fileSize) throw Error('地址范围异常 ' + key)
    previous = offset + size
    const text = offset === rendererOffset ? rendererName : rows.get(key)
    validateText(slot, text)
    const block = Buffer.alloc(6 + size)
    block.writeUInt32LE(offset)
    block.writeUInt16LE(size, 4)
    block.write(encode(text), 6, 'utf8')
    blocks.push(block)
  }
  return Buffer.concat(blocks)
}

export function applyInMemory(input, records) {
  const output = Buffer.from(input)
  let p = 0
  for (const [key, size] of patchLayout) {
    const offset = parseInt(key, 16)
    // The first map label follows a four-byte value, not another string.
    const prefix = input[offset - 1]
    if (records.readUInt32LE(p) !== offset || records.readUInt16LE(p + 4) !== size ||
        (prefix !== 0 && !(offset === 0x2a8e48 && prefix === 0xc2)) ||
        input[offset + size] !== 0) throw Error('地址表不匹配 ' + key)
    records.copy(output, offset, p + 6, p + 6 + size)
    p += 6 + size
  }
  if (p !== records.length) throw Error('数据长度异常')
  return output
}

export function validateTag(tag, version = pkg.version) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/.test(version) ||
      tag !== 'v' + version) throw Error('标签必须匹配 package.json 中的版本 v' + version)
  return tag
}
