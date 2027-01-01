/**
 * Kid’s Box 2 前两个单元的随书纸卡。原页留白和教室裁图只核对过这一版。
 * 入口由孩子能看到的活动选出。图和文字分别取现有点读框，换分块缺了对应项就不挂这张卡。
 */
import type { ZonePage } from '../../schema/index.ts';
import { phonicsParts } from '../../shared/phonics.ts';

const source = '6fe52b368582a11f60b63ad16b740ad5489a5affdbae02a4d0f9b56a5e810073';
type Box = [number, number, number, number];
interface Target { text: string; picture: Box; label: Box }
interface Card {
  page: number;
  /** 标记中心，坐标为原页的千分数 */
  at: [number, number];
  title: string;
  mark: string;
}
export type PracticePicture =
  | { type: 'pupil'; mia: boolean }
  | { type: 'letters'; tiles: string[] }
  | { type: 'crayon'; colour: 'green' | 'blue' | 'purple' }
  | { type: 'pencils'; count: number }
  | { type: 'rulers'; count: number }
  | { type: 'position'; where: 'on' | 'under' | 'next to' }
  | { type: 'bag'; ruler: boolean; pencil: boolean };

export interface EnglishPractice {
  question: string;
  picture: PracticePicture;
  reply: string;
}
export type EnglishStudy = Card & (
  | { kind: 'practice'; cards: EnglishPractice[] }
  | { kind: 'words'; words: ['bookcase', 'cupboard'] }
  | { kind: 'sounds'; parts: string[]; examples: string[] }
  | { kind: 'talk'; lines: string[] }
  | { kind: 'point'; crop: Box; items: Target[] }
);

// 只匹配本版的纸面页和公开点读内容。跟课本学过句型后用另一组物件、位置或数量独立说，不把课本的答案带进题面。
function practice(page: number, zones: ZonePage['zones']): EnglishStudy | undefined {
  const items = zones.flatMap(z => z.children ?? []);
  const has = (...keys: string[]) => keys.every(k => items.some(z => z.kind === 'sub' && z.say?.toLowerCase().replace(/’/g, "'").includes(k)));
  const image = (key: string) => items.some(z => z.kind === 'figure' && z.say === key);
  const make = (title: string, mark: string, cards: EnglishPractice[], at: [number, number] = [862, 122]): EnglishStudy =>
    ({ kind: 'practice', page, title, mark, cards, at });
  // 分块给的是 PDF 页码。这一版在纸面第 2 页之前还有七页封面、目录等。
  switch (page - 7) {
    case 3:
      if (has("who's he?", "who's she?")) return make('认识新同学', '问答', [
        { question: 'Who’s she?', picture: { type: 'pupil', mia: true }, reply: 'She’s Mia.' },
        { question: 'Who’s he?', picture: { type: 'pupil', mia: false }, reply: 'He’s Tim.' },
      ]);
      break;
    case 4:
      if (has('the letter b.', 'k.', 'y.')) return make('消失的字母', '字母', ['ABC', 'JKL', 'XYZ'].map(s => ({
        question: '哪一个字母不见了？', picture: { type: 'letters', tiles: [s[0], '?', s[2]] }, reply: s[1],
      })));
      break;
    case 5: {
      const colours = ['green', 'blue', 'purple'] as const;
      if (has(...colours)) return make('蜡笔的颜色', '颜色', colours.map(colour => ({
        question: 'What colour is it?', picture: { type: 'crayon', colour }, reply: 'It’s ' + colour + '.',
      })));
      break;
    }
    case 6:
      if (image('cat') && image('bag') && has('black bag')) return make('补全单词', '拼读',
        [['小猫', 'cat'], ['书包', 'bag'], ['黑色的', 'black']].map(([label, reply]) => ({
          question: '拼一拼「' + label + '」', reply,
          picture: { type: 'letters', tiles: phonicsParts(reply).map(part => part === 'a' ? '?' : part) },
        })), [604, 569]);
      break;
    case 7:
      if (has('b, l, u, e', 'f, o, u, r', 't, h, r, e, e')) return make('字母猜词', '猜词', ['blue', 'four', 'three'].map(reply => ({
        question: '合在一起是什么词？', picture: { type: 'letters', tiles: [...reply.toUpperCase()] }, reply,
      })), [880, 899]);
      break;
    case 9:
      if (image('pencil') && has('how many desks')) return make('数一数铅笔', '数数',
        [11, 14, 18].map((count, i) => ({
          question: 'How many pencils?', picture: { type: 'pencils', count }, reply: ['Eleven.', 'Fourteen.', 'Eighteen.'][i],
        })), [878, 126]);
      break;
    case 10:
      if (has('pink ruler', 'there are a lot of')) return make('一把尺还是几把尺', '看图', [1, 2, 3].map((count, i) => ({
        question: '用英语说说有几把尺', picture: { type: 'rulers', count },
        reply: ['There is a ruler.', 'There are two rulers.', 'There are three rulers.'][i],
      })), [866, 112]);
      break;
    case 11:
      if (image('ruler') && has("where's the cupboard?")) return make('尺子在哪里', '位置',
        (['on', 'under', 'next to'] as const).map(where => ({
          question: 'Where’s the ruler?', picture: { type: 'position', where }, reply: 'It’s ' + where + ' the book.',
        })));
      break;
    case 13:
      if (has('this bag is for school', 'is there a ruler?', 'pencils')) return make('整理书包', '问答', [
        { question: 'Is there a ruler?', picture: { type: 'bag', ruler: true, pencil: true }, reply: 'Yes, there is.' },
        { question: 'Is there a ruler?', picture: { type: 'bag', ruler: false, pencil: true }, reply: 'No, there isn’t.' },
        { question: 'Is there a pencil?', picture: { type: 'bag', ruler: true, pencil: false }, reply: 'No, there isn’t.' },
      ]);
  }
}

export function englishStudies(fingerprint: string | undefined, sheets: readonly ZonePage[]): EnglishStudy[] {
  if (fingerprint !== source) return [];
  const out: EnglishStudy[] = [];
  for (const { page, zones } of sheets) {
    const exercise = practice(page, zones);
    if (exercise) { out.push(exercise); continue; }
    const items = zones[0]?.children ?? [];
    const phrases = items.filter(z => z.kind === 'sub').map(z => z.say?.trim() ?? '');
    const pictures = items.filter(z => z.kind === 'figure');
    const phrase = (key: string) => phrases.find(s => s.replace(/’/g, "'").toLowerCase() === key);
    const name = phrase("what's your name?"), age = phrase('how old are you?');
    if (name && age && pictures.some(p => p.say === 'Unit one. Hello again!')) {
      out.push({ page, at: [782, 224], kind: 'talk', title: '初次见面', mark: '对话', lines: [name, 'I’m Mia.', age, 'I’m seven.'] });
    }
    if (pictures.some(p => p.say === 'fish') && phrases.some(s => /\bsix big pink fish\b/i.test(s))) {
      // 和长按词卡拆法一致，保留 sh 这个组合。
      out.push({ page, at: [882, 478], kind: 'sounds', title: '拼出小鱼', mark: '拼读',
        parts: phonicsParts('fish'), examples: ['six', 'big', 'pink', 'fish'] });
    }
    if (!pictures.some(p => p.say === 'Unit two. Back to school.')) continue;
    const words: ['bookcase', 'cupboard'] = ['bookcase', 'cupboard'];
    if (words.every(w => phrase(w))) {
      out.push({ page, at: [790, 228], kind: 'words', title: '教室里的两种柜子', mark: '词卡', words });
    }
    const crop: Box = [18, 286, 982, 870];
    const inside = ([x, y, r, b]: Box) => x >= crop[0] && y >= crop[1] && r <= crop[2] && b <= crop[3] && x < r && y < b;
    const targets = ['board', 'ruler', 'desk'].flatMap(text => {
      const picture = pictures.find(z => z.say === text)?.box;
      const label = items.find(z => z.kind === 'sub' && z.say === text)?.box;
      return label && picture && inside(label) && inside(picture) ? [{ text, picture, label }] : [];
    });
    if (targets.length === 3 && zones[1]?.children?.some(z => z.say?.startsWith('Listen, point and repeat.'))) {
      out.push({ page, at: [876, 904], kind: 'point', title: '在教室里找一找', mark: '点读', crop, items: targets });
    }
  }
  return out;
}
