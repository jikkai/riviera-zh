import { makeFont, compile, game, pkg, sha256, validateTag } from './catalog.mjs'

validateTag(process.argv[2] ?? 'v' + pkg.version)
const patch = compile()
console.log('Build', game.build, '·', game.slots, '处文本 ·', sha256(patch))

const font = makeFont()
console.log('汉字', font.glyphs.length, '· 新增', font.aliases.size, '· 剩余字位', font.remaining)
