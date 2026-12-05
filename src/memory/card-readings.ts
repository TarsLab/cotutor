/**
 * 拼音字卡给老师核音（activity 头上 cards: pinyin）。教材用实际印在同一个词上的音，词表按整个词查。
 * 词表不收很多透明组合（2026-12-02 查过「石桥」「喝水」都没有），整个词查不到时退回单字：单字只有一个读音才算核准，多音字交回老师问清。
 * wordPinyin 给老师写的田字格配拼音(孩子端 /api/kid/pinyin 现查):每个字取一个读音，先教材(「一」「不」的变调、轻声照教材)、再词表整个词、再单字只有一个读音;
 * 哪一步有两个读音就空着，不往下猜。
 * CC-CEDICT 的发布包随应用安装，直到第一次用拼音字卡或田字格才读进内存(2026-12-05 量过:读一次约 100 毫秒，常驻多占约 110 MB)。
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

/** 一个字在一个词里的读音:教材上印在同一个词上的(printed)、词表整个词的(listed)、词表单字的(alone) */
async function readingsOf(book: BookIndex | null) {
  const words = await localWords();
  const lines = book?.pages.flatMap(page => page.lines.filter(l => l.chars.some(c => c.py))) ?? [];
  const printed = (char: string, word: string): Set<string> => {
    const found = new Set<string>(), letters = [...word];
    for (const line of lines) {
      for (let i = 0; i <= line.chars.length - letters.length; i++) {
        if (!letters.every((c, j) => line.chars[i + j].c === c && (!j || !line.chars[i + j].sp))) continue;
        for (const [j, c] of letters.entries()) {
          const py = line.chars[i + j].py;
          if (c === char && py) found.add(py.normalize('NFC'));
        }
      }
    }
    return found;
  };
  const listed = (char: string, text: string): Set<string> => {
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
  return { printed, listed };
}

export async function cardReadings(book: BookIndex | null): Promise<(char: string, word: string) => string[]> {
  const { printed, listed } = await readingsOf(book);
  const cache = new Map<string, string[]>();
  return (char, word) => {
    const key = char + '/' + word, known = cache.get(key);
    if (known) return known;
    const found = word ? printed(char, word) : new Set<string>();
    for (const py of listed(char, word || char)) found.add(py);
    if (!found.size && word && [...word].includes(char)) {
      const alone = listed(char, char);
      if (alone.size === 1) for (const py of alone) found.add(py);
    }
    const values = [...found];
    cache.set(key, values);
    return values;
  };
}

/** 一个词每个字的拼音(核不准的是空的):教材 → 词表整个词 → 单字只有一个读音,哪一步有两个就空着 */
export async function wordPinyin(book: BookIndex | null): Promise<(word: string) => string[]> {
  const { printed, listed } = await readingsOf(book);
  const one = (s: Set<string>): string | null => (s.size === 1 ? [...s][0] : s.size ? '' : null);
  return (word) => [...word].map((char) => one(printed(char, word)) ?? one(listed(char, word)) ?? one(listed(char, char)) ?? '');
}
