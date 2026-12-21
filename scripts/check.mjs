import { makeFont, compile, game, loadTranslations, locales, pkg, sha256, validateTag } from './catalog.mjs'

validateTag(process.argv[2] ?? 'v' + pkg.version)
for (const locale of locales) {
  const rows = loadTranslations(locale)
  const patch = compile(rows)
  console.log(locale, 'Build', game.build, '·', game.slots, '处文本 ·', sha256(patch))

  const font = makeFont(rows)
  console.log('汉字', font.glyphs.length, '· 新增', font.aliases.size, '· 剩余字位', font.remaining)
}
