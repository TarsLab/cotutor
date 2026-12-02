/**
 * 拼音字卡给老师核音（activity 头上 cards: pinyin）。教材用实际印在同一个词上的音，词表按整个词查。
 * 词表不收很多透明组合（2026-12-02 查过「石桥」「喝水」都没有），整个词查不到时退回单字：单字只有一个读音才算核准，多音字交回老师问清。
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
    const listed = (text: string) => {
      const out = new Set<string>(), chars = [...text];
      for (const value of words.get(text)?.split('|') ?? []) {
        const syllables = value.split(/\s+/);
        if (syllables.length !== chars.length) continue;
        for (const [i, c] of chars.entries()) if (c === char) {
          const py = marked(syllables[i]);
          if (py) out.add(py);
        }
      }
      return out;
    };
    for (const py of listed(word || char)) found.add(py);
    if (!found.size && word && letters.includes(char)) {
      const alone = listed(char);
      if (alone.size === 1) for (const py of alone) found.add(py);
    }
    const values = [...found];
    cache.set(key, values);
    return values;
  };
}
