/**
 * Kid’s Box 2 前两个单元的四个纸面练习。原页留白和教室裁图只核对过这一版。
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
export type EnglishStudy = Card & (
  | { kind: 'words'; words: ['bookcase', 'cupboard'] }
  | { kind: 'sounds'; parts: string[]; examples: string[] }
  | { kind: 'talk'; lines: string[] }
  | { kind: 'point'; crop: Box; items: Target[] }
);

export function englishStudies(fingerprint: string | undefined, sheets: readonly ZonePage[]): EnglishStudy[] {
  if (fingerprint !== source) return [];
  const out: EnglishStudy[] = [];
  for (const { page, zones } of sheets) {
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
