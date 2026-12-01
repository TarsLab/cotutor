/** 课本词表、照片认词和听写记录共用的词与念法。 */
import { z } from 'zod';
import { HAN } from '../shared/script.ts';

/** 一个词最多几个字(一个字一个田字格) */
export const DICTATION_WORD_MAX = 4;
/** 英文单词最多几个字母(一个单词一个四线三格) */
export const DICTATION_EN_MAX = 20;
/** 英文单词:字母开头,可以带连字符与撇号(ice-cream、don't);不带空格,一行一个单词 */
export const EN_WORD_RE = /^[A-Za-z][A-Za-z'-]*$/;
export type DictationLang = 'zh' | 'en';

/** 能不能听写、是哪种:一到四个汉字 = zh;一个英文单词(≤ 20 个字母)= en;都不是 null */
export function dictationWordLang(text: string): DictationLang | null {
  const cs = Array.from(text);
  if (cs.length && cs.length <= DICTATION_WORD_MAX && cs.every((c) => HAN.test(c))) return 'zh';
  if (EN_WORD_RE.test(text) && text.length <= DICTATION_EN_MAX) return 'en';
  return null;
}
/** 一次听写最多几个词 */
export const DICTATION_WORDS_MAX = 20;
/** 念法最多几个字 */
export const DICTATION_SAY_MAX = 40;
/** 一个 emoji:图形字符开头,后面只跟修饰符、连接符(👨‍👩‍👧、👍🏽、🇨🇳) */
const EMOJI_RE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f)*$/u;
/** 是一个 emoji 就回它(去掉两头空白),不是 undefined;英文单词配的图 */
export function dictationEmoji(v: unknown): string | undefined {
  const t = typeof v === 'string' ? v.trim() : '';
  return t && t.length <= 16 && EMOJI_RE.test(t) ? t : undefined;
}

export const DictationWordSchema = z.object({
  /** 要写的字,1–4 个汉字 */
  chars: z.string().min(1),
  /** 老师怎么念(「鼓励,老师鼓励我的鼓励」);没写就念词本身 */
  say: z.string().min(1).optional(),
  /** 英文单词配的 emoji(能画出来的东西才有);只在对一对时出 */
  emoji: z.string().min(1).max(16).optional(),
});
export type DictationWord = z.infer<typeof DictationWordSchema>;
