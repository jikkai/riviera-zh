import { Converter, CustomConverter } from 'opencc-js/cn2t'

const toTraditional = Converter({ from: 'cn', to: 'tw' })

// Apply the game's vocabulary after OpenCC. Keep line breaks and control codes
// in place, including the item description that splits 露里 across two lines.
const terms = CustomConverter([
  ['露裡', '露里'], ['露;裡', '露;里'], ['麻裡壽', '麻里壽'],
  ['雅裡夏', '雅里夏'], ['裡庫', '里庫'], ['塞裡嘉', '塞里嘉'], ['阿脩', '阿修'],
  ['里面', '裡面'], ['城里', '城裡'], ['小路里', '小路裡'],
  ['回覆', '回復'], ['回複', '回復'], ['暗之愈', '暗之癒'],
  ['菜單', '選單'], ['光標', '游標'], ['窗口', '視窗'], ['程序', '程式'],
  ['曆史', '歷史'], ['沈眠', '沉眠'], ['水錶面', '水表面'], ['隻能', '只能'],
  ['准備', '準備'], ['沖擊', '衝擊'], ['系在', '繫在'], ['系得', '繫得'],
  ['風凧', '風箏'], ['粘', '黏'], ['卷;成', '捲;成'], ['押ＭＥＮＵ', '按ＭＥＮＵ'],
  ['所制', '所製'], ['水晶制', '水晶製'], ['制索', '製索'], ['制魔杖', '製魔杖'],
  ['制一支', '做一支'], ['涌出', '湧出'],
  ['幹風', '乾風'], ['沒幹', '沒乾'], ['早就幹了', '早就乾了'],
  ['表面幹，', '表面乾，'], ['幹透了', '乾透了'], ['有點幹了', '有點乾了'],
  ['你們乾的', '你們幹的'], ['魔族乾的', '魔族幹的'], ['是你乾的', '是你幹的'],
  ['干活', '幹活'], ['整天干', '整天幹'], ['彙集', '匯集'],
  ['籤個名', '簽個名'],

  // Use consistent variants and common synonyms to fit the fixed atlas.
  ['巖', '岩'], ['昇天', '升天'], ['闇火', '暗火'], ['燒燬', '燒毀'],
  ['綵帶', '彩帶'], ['歎服', '嘆服'], ['唸咒', '念咒'], ['瞭解', '了解'],
  ['彙報', '回報'], ['彷彿', '好像'], ['在晝寢', '在午睡'],
  ['倚賴', '依賴'], ['甦醒', '醒來'],
])

const menu = CustomConverter([
  ['設置', '設定'], ['恢復默認設置', '還原預設值'], ['保存', '儲存'],
  ['當前', '目前'], ['批量丟棄', '一次丟棄'],
])

export function traditionalText(text, file) {
  // The voice cast credits align the translated role and the original Japanese name.
  const cast = file === 'credits.json' && text.match(/　{3,}.+$/u)
  if (cast) return terms(toTraditional(text.slice(0, cast.index))) + cast[0]
  const translated = terms(toTraditional(text))
  if (file === 'interface.json' || file === 'gallery.json' || file === 'system-events.json') {
    return menu(translated)
  }
  return translated
}
