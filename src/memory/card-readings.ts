/**
 * 语文检查作业给老师核音。教材用实际印在同一个词上的音，词表按整个词查。
 * CC-CEDICT 的发布包随应用安装，直到第一次用拼音字卡才读进内存。
 */
import type { BookIndex } from '../schema/textbook.ts';

const tones: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
function marked(s: string): string {
  const m = /^([a-zü]+)([1-5])$/.exec(s.toLowerCase().replaceAll('u:', 'ü'));
  if (!m) return '';
  const [, base, tone] = m;
  if (tone === '5') return base;
  const main = base.match(/[ae]/)?.[0] ?? (base.includes('ou') ? 'o' : base.match(/[iouü](?!.*[iouü])/)?.[0]);
  return main ? base.replace(main, tones[main][Number(tone) - 1]) : '';
}

let dictionary: Promise<Map<string, string>> | undefined;
function localWords(): Promise<Map<string, string>> {
  return dictionary ??= import('@leonsilicon/cc-cedict').then(({ default: data }) => {
    const words = new Map<string, string>();
    for (const e of data.entries) {
      const was = words.get(e.simplified), value = e.pinyin.toLowerCase();
      if (!was) words.set(e.simplified, value);
      else if (!was.split('|').includes(value)) words.set(e.simplified, was + '|' + value);
    }
    // 作业本里的常用组词，有些透明组合在这份词典里没有单设词条。
    for (const [word, value] of Object.entries({ 石桥: 'shi2 qiao2', 柳树: 'liu3 shu4', 红花: 'hong2 hua1', 喝水: 'he1 shui3' })) {
      if (!words.has(word)) words.set(word, value);
    }
    return words;
  });
}

export async function cardReadings(book: BookIndex | null): Promise<(char: string, word: string) => string[]> {
  const words = await localWords();
  const printed = book?.pages.flatMap(page => page.lines.filter(l => l.chars.some(c => c.py))) ?? [];
  const cache = new Map<string, string[]>();
  return (char, word) => {
    const key = char + '/' + word, known = cache.get(key);
    if (known) return known;
    const letters = [...(word || char)];
    const found = new Set<string>();
    if (word) for (const line of printed) {
      for (let i = 0; i <= line.chars.length - letters.length; i++) {
        if (!letters.every((c, j) => line.chars[i + j].c === c && (!j || !line.chars[i + j].sp))) continue;
        for (const [j, c] of letters.entries()) {
          const py = line.chars[i + j].py;
          if (c === char && py) found.add(py.normalize('NFC'));
        }
      }
    }
    for (const value of words.get(word || char)?.split('|') ?? []) {
      const syllables = value.split(/\s+/);
      if (syllables.length !== letters.length) continue;
      for (const [i, c] of letters.entries()) if (c === char) {
        const py = marked(syllables[i]);
        if (py) found.add(py);
      }
    }
    const values = [...found];
    cache.set(key, values);
    return values;
  };
}
