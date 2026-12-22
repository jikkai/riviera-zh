import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { applyInMemory, compile, game, loadTranslations, sha256 } from './catalog.mjs'
import { verifyGlyphs } from './verify-glyphs.mjs'

const { values, positionals } = parseArgs({ options: { hant: { type: 'boolean' } }, allowPositionals: true })
if (positionals.length < 1 || positionals.length > 2) {
  throw Error('用法  pnpm verify:game [--hant] <日文原版程序或备份路径> [预期摘要]')
}
const [path, expected] = positionals
const input = readFileSync(path)
if (input.length !== game.fileSize || sha256(input) !== game.original) {
  throw Error('请选择匹配的日文原版文件')
}
const locale = values.hant ? 'zh-Hant' : 'zh-Hans'
const rows = loadTranslations(locale)
const output = applyInMemory(input, compile(rows))
const retained = verifyGlyphs(input, output, rows)
console.log(locale, '已核对', rows.size, '条译文和', retained, '条保留原文的字形')
const result = sha256(output)
console.log(locale, '仅在内存中生成，汉化后 SHA-256 为', result)
if (expected && result !== expected) throw Error('与给定的目标摘要不符')
