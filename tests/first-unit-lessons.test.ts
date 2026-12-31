/**
 * 第一单元题库的回归，日常跑测试不需要教材原件。合篇可从单首进入，统计时仍只算一课。
 * 除了核对题形，还按教材里的次序和含义核对题卡，防止移动卡片后答案跟串。
 */
import { firstUnits } from '../src/runtime/journal/first-unit-lessons.ts';
import { check, done } from './_check.ts';

const lessons = firstUnits.flatMap(u => u.lessons);
const distinct = (items: string[]) => items.every(s => !!s.trim()) && new Set(items).size === items.length;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
check('语文十二册', firstUnits.map(u => u.term).join(' ') === '一上 一下 二上 二下 三上 三下 四上 四下 五上 五下 六上 六下');
check('原件指纹完整且不重复', firstUnits.every(u => /^[a-f0-9]{64}$/.test(u.source)) && distinct(firstUnits.map(u => u.source)));
check('43 课逐课有不同的家庭话题', lessons.length === 43 && distinct(lessons.map(l => l.ask)) && lessons.every(l => l.ask.endsWith('？')));
check('合篇拆出 55 篇，第一课合计 19 篇', lessons.flatMap(l => l.parts ?? [l.entry]).length === 55 &&
  firstUnits.flatMap(u => u.lessons[0].parts ?? [u.lessons[0].entry]).length === 19);

for (const { term, lessons, game } of firstUnits) {
  const entries = lessons.flatMap(l => [l.entry, ...l.parts ?? []]);
  check(term + ' 整课和单篇均可按目录键定位', distinct(entries) && entries.every(s => /^.+@[1-9]\d*$/.test(s)));
  check(term + ' 合篇从第一首所在的 PDF 页起', lessons.every(l =>
    !l.parts || (l.parts.length >= 2 && l.entry.split('@')[1] === l.parts[0].split('@')[1])));
  const { cards, targets = [], answer, kind } = game;
  const ids = cards.map(c => c.id);
  const images = '一二'.includes(term[0]);
  check(term + ' 低年级用图卡，高年级用文字卡', distinct(cards.map(c => (images ? c.art : c.text) ?? '')));
  check(term + ' 每张卡可单独选中，均有一个答案', ids.length >= 3 && distinct(ids) && answer.length === ids.length);
  check(term + ' 题目、提示、家长回顾齐全', [game.title, game.prompt, game.hint, game.recall].every(x => !!x.trim()));
  if (kind === 'order') {
    check(term + ' 排序涵盖全部卡片且题面未排好', !targets.length && distinct(answer) && ids.every(id => answer.includes(id)) && !same(ids, answer));
  } else {
    check(term + ' 每个目标均可使用且全部答案可选', distinct(targets) && targets.every(t => answer.includes(t)) && answer.every(t => targets.includes(t)));
    check(term + ' 配对一一对应，分类允许多卡同组', kind === 'pair' ? distinct(answer) && !same(answer, targets) : targets.length >= 2 && !distinct(answer));
  }
}

function solution(term: string) {
  const { cards, targets, answer } = firstUnits.find(u => u.term === term)!.game;
  return targets ? targets.map(t => cards.filter((_, i) => answer[i] === t).map(c => c.id).sort().join('+')).join(' ') : answer.join(' ');
}
check('天、地、人', solution('一上') === 'sky earth person');
check('春风、夏雨、秋霜、冬雪', solution('一下') === 'breeze rain frost snow');
check('先长后腿再长前腿，尾巴变短到消失', solution('二上') === 'tadpole hind legs tail frog');
check('咏柳三幅图，村居一幅图', solution('二下') === 'willow leaf scissors kite');
check('到校、上课、下课', solution('三上') === 'salute read dance');
check('绝句与惠崇春江晚景同页仍有各自的诗景', solution('三下') === 'sand duck oriole' &&
  same(firstUnits.find(u => u.term === '三下')!.lessons[0].parts!, ['绝句@7', '惠崇春江晚景@7', '三衢道中@8']));
check('听见潮声后才看见白线', solution('四上') === 'mist rumble line wall wake');
check('麦花、追蝶、剥莲', solution('四下') === 'blossom chase lotus');
check('盼摇花、变天、摇花、收花、捡花', solution('五上') === 'wait storm shower box gift');
check('学种瓜、敲冰、吹笛', solution('五下') === 'melon ice flute');
check('羊群入景，骑马迎客写人', solution('六上') === 'hills+river+sheep riders+song+wrestling');
check('从腊八到元宵节', solution('六下') === 'garlic stove gather visit lantern');
done();
