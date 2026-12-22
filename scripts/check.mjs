import { makeFont, compile, game, loadTranslations, locales, pkg, sha256, validateTag } from './catalog.mjs'
import { settingsLabels } from './settings.mjs'

validateTag(process.argv[2] ?? 'v' + pkg.version)
for (const locale of locales) {
  const rows = loadTranslations(locale)
  const patch = compile(rows)
  console.log(locale, 'Build', game.build, '·', game.slots, '处文本 ·', sha256(patch))

  console.log('设置菜单贴图', settingsLabels(locale).length)
  const font = makeFont(rows)
  console.log('汉字', font.glyphs.length, '· 新增', font.aliases.size, '· 剩余字位', font.remaining)
}
