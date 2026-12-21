import { readFileSync } from 'node:fs'
import { applyInMemory, compile, game, sha256 } from './catalog.mjs'

if (!process.argv[2]) throw Error('用法  pnpm verify:game <日文原版程序或备份路径>')
const input = readFileSync(process.argv[2])
if (input.length !== game.fileSize || sha256(input) !== game.original) {
  throw Error('请选择匹配的日文原版文件')
}
const result = sha256(applyInMemory(input, compile()))
console.log('仅在内存中生成，汉化后 SHA-256 为', result)
if (process.argv[3] && result !== process.argv[3]) throw Error('与给定的目标摘要不符')
