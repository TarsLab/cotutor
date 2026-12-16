/**
 * 讲稿里的 `[[名 参数]]` 都在这里读:
 *  - 老师的动作:看、圈、划、加点、遮、盖、写、擦、摆、请、翻、演示、建议、气泡(src/schema/lesson.ts 的 ACT_NAMES),写在句子后面,这句念完才生效;
 * 纯函数,永不抛:不认得的、写错的回 bad(解析器丢掉它、给家长记一行)。
 * 每种动作的写法(也是给老师的说明,见 ACT_GUIDE):
 *   看 第 3 题 / 例 2 / 练一练第 3 题 / 第 55 页 / 栏目名 / 课本上的一句原话;小课堂上 0:19–0:30 / 0:19 / 课里一句原话(放那一段)
 *   圈 心理辅导室、井沿 / 划 一句原话 / 加点 迎(一句最多 3 处,多写的只做前 3 处)
 *   遮 傍晚、晒(拼音盖住,最多 8 处)   盖 3×5=15(印好的答案盖住,最多 8 处)
 *   写 6×4=24(白纸条里写字，中文最多 24 个字，英文可按词换行。前后可带 大 / 中 / 小)
 *   写 闪电 / 写 又大又红的 苹果(只有汉字、8 个字以内:应用弹田字格浮层,不认大小;后面顺手带的拼音音节数对得上就丢掉,读音由应用配)
 *   擦(擦掉自己上一样)/ 擦 全部(整条白纸条)
 *   摆 点阵 6 行 6 个 / 摆 方向盘 上 东(白纸条里摆一个图形;可带 大 / 中 / 小)
 *   摆 字卡 桥 qiáo 大桥(语文作业本。末项是提问里的词，能确定单字读音时可省)
 *   请 圈 / 请 写、圈(开放哪些作答:写、圈、点、涂、切、转、说、添)
 *   请 说 duck / 请 说 The ducks are under the bus(请孩子说出这一句:念完停下等他说,应用比转写,说了接着念下一句)
 *   翻 6的乘法口诀 / 翻 目录(换一课)/ 翻 白纸 / 翻 作业 / 翻 小课堂
 *   建议 提示 / 建议 讲解（数学课本上标出本小问已有的按钮）
 *   气泡 想先怎么做？ 给点提示、讲一讲 / 气泡 一起认认这个字！ 听读音、看笔顺、学过的课文 桥 qiáo（语文最后的拼音可省）
 *   气泡 看这两排？ 给点提示 讲法2 / 气泡 看到切线了吗？ 给点提示 观察1（只取当轮列出的讲法或观察段）
 *   单个讲解动作带明确编号，或只重听当前片段，漏写问句时补一句邀请。仍由本轮菜单校验讲法和动作。
 *   演示 1 / 演示 2（作业本上选这一轮可演示的课本例题）
 */
import { kitOf, readKitLines } from '../chalk/index.ts';
import { hanziRows } from './lesson.ts';
import { ACT_NAMES, ASK_NAMES, BubbleActSchema, MARKS_NEW_MAX, SIZES, STRIP_TEXT_MAX, type ActName, type AskName, type BubbleAct, type LineAct, type MarkName, type Size } from '../schema/index.ts';

/** [[...]] 里的一处读成什么 */
export type Mark =
  | { kind: 'act'; act: LineAct; /** 读成了,但丢了一部分(请里不认得的那几个) */ warn?: string }
  | { kind: 'bad'; text: string; why: string };

/** 白纸条里能摆的图形(src/chalk/kit/ 的画法) */
export const SHAPES = ['点阵', '方向盘'] as const;
/** 写一行最多几个字(同白板的一行) */
export const WRITE_CHARS = 24;
/** 圈、遮、盖、加点一处最多几个字(划的是一句,长些);各最多几处 */
export const SPOT_CHARS = 12;
const SPOT_CHARS_OF: Readonly<Record<MarkName, number>> = { 圈: SPOT_CHARS, 划: 40, 加点: SPOT_CHARS, 遮: SPOT_CHARS, 盖: SPOT_CHARS };
export const SPOT_MAX: Readonly<Record<MarkName, number>> = { 圈: MARKS_NEW_MAX, 划: MARKS_NEW_MAX, 加点: MARKS_NEW_MAX, 遮: 8, 盖: 8 };
/** 指着字的记号(圈、划、加点)写多了只做前几处,不整个丢 */
const LINE_MARK_NAMES: readonly string[] = ['圈', '划', '加点'];
/** 看、翻的参数最多几个字 */
const TARGET_CHARS = 40;
/** 请 说 后面要孩子说的一句最多几个字 */
export const SAY_CHARS = 60;
const LESSON_CHARS = 20;
const ERASE_ALL = ['全部', '全', '整条', '白纸条', '都擦'];

/** 读好的动作:参数拆开了 */
export type ActParts =
  | { name: '看'; target: string }
  | { name: '翻'; lesson: string }
  | { name: '建议'; help: 'hint' | 'example' }
  | ({ name: '气泡'; slot?: number; peek?: true } & Omit<BubbleAct, 'k' | 'target'>)
  | { name: '演示'; slot: number }
  /** over = 写多了没做的那几处(圈、划、加点一句最多 3 处) */
  | { name: MarkName; spots: string[]; over?: string[] }
  | { name: '写'; text: string; size: Size }
  | { name: '擦'; all: boolean }
  | { name: '摆'; kit: string; params: Record<string, string>; size: Size }
  | { name: '字卡'; char: string; reading: string; word: string }
  /** say = 请 说 后面写的那一句(要孩子说出来的;没写 = 只是开放说,他说什么都交给老师) */
  | { name: '请'; ops: AskName[]; dropped: string[]; say?: string };

const SEP = /[、,,;;]+/;
const chars = (s: string): number => Array.from(s).length;
// 英文例句的空格、标点和每个字母都占一个字符。混排时仍限制中文字数。
const fitsText = (s: string, limit: number): boolean => chars(s) <= limit ||
  (s.length <= STRIP_TEXT_MAX && /[A-Za-z]/.test(s) && chars(s.replace(/[\x20-\x7e]/g, '')) <= limit);
const unquote = (s: string): string => s.replace(/[「」『』《》"“”]/g, '').trim();

/** 带调的拼音音节(ü 也写作 v);字卡、写后面顺手带的拼音照它认 */
const SYLLABLE = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜńňǹḿv]{1,6}[1-5]?$/u;

/** 写的是几个汉字、后面跟着同样多的拼音音节(写 闪电 shǎn diàn):摘掉拼音,只留字;不是这样的原样回 */
function dropPinyin(arg: string): string {
  const words = arg.split(/\s+/).filter(Boolean);
  const k = words.findIndex((w) => !/^\p{Script=Han}+$/u.test(w));
  if (k <= 0) return arg;
  const han = words.slice(0, k), tail = words.slice(k);
  const n = han.reduce((m, w) => m + Array.from(w).length, 0);
  return tail.length === n && tail.every((w) => SYLLABLE.test(w.normalize('NFC').toLowerCase())) ? han.join(' ') : arg;
}

/** 前后的「大 / 中 / 小」摘出来;没写是中 */
function sizeOf(arg: string): { size: Size; rest: string } {
  const words = arg.split(/\s+/).filter(Boolean);
  for (const at of [0, words.length - 1]) {
    const w = words[at]?.replace(/[号的]$/, '');
    if (words.length > 1 && w && (SIZES as readonly string[]).includes(w)) return { size: w as Size, rest: words.filter((_, i) => i !== at).join(' ') };
  }
  return { size: '中', rest: arg.trim() };
}

/** 一个动作的参数拆开;写错就抛(说清怎么写) */
export function actParts(act: LineAct): ActParts {
  const arg = act.arg.trim();
  switch (act.name) {
    case '建议':
      if (arg !== '提示' && arg !== '讲解') throw new Error('建议 后面只写 提示 或 讲解');
      return { name: '建议', help: arg === '提示' ? 'hint' : 'example' };
    case '气泡': {
      const tokens = arg.split(/\s+/u);
      if (arg === '再听一遍') tokens.unshift('再听一遍？');
      if (tokens.length === 2 && /^(给点提示|讲一讲|换个讲法)$/u.test(tokens[0]) &&
          /^(讲法|观察)\d+$/u.test(tokens[1])) tokens.unshift('一起看看？');
      const [text, buttons = '', char, py, ...extra] = tokens;
      const pick = !py && char?.match(/^(讲法|观察)([1-9]|1[0-2])$/u);
      const bubble = BubbleActSchema.safeParse({
        k: '气泡', text, actions: buttons.split(/[、,，]/u),
        ...(char && !pick ? { char } : {}), ...(py ? { py: py.normalize('NFC').toLowerCase() } : {}),
      });
      if (extra.length || !bubble.success) throw new Error('气泡写一句话（含标点最多 12 字）和同一类的 1 至 3 个动作，认字时还要写一个汉字，拼音可省');
      const { k: name, ...fields } = bubble.data;
      return { name, ...fields, ...(pick ? { slot: Number(pick[2]), ...(pick[1] === '观察' ? { peek: true as const } : {}) } : {}) };
    }
    case '演示':
      if (arg !== '1' && arg !== '2') throw new Error('演示 后面只写这一轮可演示的序号 1 或 2');
      return { name: '演示', slot: Number(arg) };
    case '看': {
      const t = unquote(arg);
      if (!t || chars(t) > TARGET_CHARS) throw new Error('看 后面写一处:第 3 题、例 2、练一练第 3 题、第 55 页、栏目名,或课本上的一句原话');
      return { name: '看', target: t };
    }
    case '翻': {
      const t = unquote(arg);
      if (!t || chars(t) > LESSON_CHARS) throw new Error('翻 后面写课名(翻 6的乘法口诀),或 翻 目录');
      return { name: '翻', lesson: t };
    }
    case '圈':
    case '划':
    case '加点':
    case '遮':
    case '盖': {
      const phrase = act.name === '圈' || act.name === '划';
      const sentence = phrase && /[a-z] +[a-z]/i.test(arg) && /[.?!]/.test(arg);
      const all = arg.split(sentence ? /[、;；]+/ : SEP).map(unquote).filter(Boolean);
      const max = SPOT_MAX[act.name], most = SPOT_CHARS_OF[act.name];
      const line = LINE_MARK_NAMES.includes(act.name);
      const what = act.name === '划' ? '课本上的一句原话' : '课本上的字词';
      if (!all.length || (!line && all.length > max) || all.some((s) => phrase ? !fitsText(s, most) : chars(s) > most)) throw new Error(`${act.name} 后面写${what}(一处 ${most} 个字以内${phrase ? '，英文最多 ' + STRIP_TEXT_MAX + ' 个字符' : ''}),几处用顿号隔开,最多 ${max} 处`);
      const spots = all.slice(0, max), over = all.slice(max);
      return { name: act.name, spots, ...(over.length ? { over } : {}) };
    }
    case '写': {
      // 只有汉字的进田字格:格子大小由应用排,「大 / 中 / 小」也是字(写 大 小 就是这两个字)
      const bare = dropPinyin(arg);
      if (hanziRows(bare)) return { name: '写', text: bare.split(/\s+/).filter(Boolean).join(' '), size: '中' };
      const { size, rest } = sizeOf(arg);
      const text = rest.trim();
      if (!text || !fitsText(text, WRITE_CHARS)) throw new Error(`写 后面写一段字(中文 ${WRITE_CHARS} 个字以内，英文最多 ${STRIP_TEXT_MAX} 个字符),如 写 6×4=24`);
      return { name: '写', text, size };
    }
    case '擦': {
      if (!arg) return { name: '擦', all: false };
      if (ERASE_ALL.includes(arg)) return { name: '擦', all: true };
      throw new Error('擦 不带参数是擦掉你上一样;擦 全部 是擦掉整条白纸条');
    }
    case '摆': {
      if (/^字卡(?:\s|$)/u.test(arg)) {
        const [, char = '', raw = '', word = '', ...extra] = arg.split(/\s+/u);
        const reading = raw.normalize('NFC').toLowerCase();
        if (extra.length || !/^\p{Script=Han}$/u.test(char) || !/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùüǖǘǚǜńňǹḿ]{1,12}$/u.test(reading)
          || (word && (!/^\p{Script=Han}{1,16}$/u.test(word) || !word.includes(char)))) throw new Error('字卡写一个字、完整音节和含这个字的提问词，如 摆 字卡 桥 qiáo 大桥');
        return { name: '字卡', char, reading, word };
      }
      const { size, rest } = sizeOf(arg);
      const [name, ...more] = rest.split(/\s+/);
      const kit = (SHAPES as readonly string[]).includes(name ?? '') ? kitOf(name) : undefined;
      if (!kit) throw new Error(`摆 后面先写图形的名字:${SHAPES.join('、')}(摆 点阵 6 行 6 个)`);
      const body = more.join(' ').trim();
      // 简写整句先试(6 行 6 个、共 17 个 每行 5 个);不是就一个键一个值(上 东 小人 没有;逗号隔开也行)
      const words = body.split(/[、,,;;\s]+/).filter(Boolean);
      const pairs = words.length % 2 === 0 && words.every((w, i) => i % 2 || kit.params.some((d) => d.key === w.replace(/[::]$/, '')));
      const lines = !body ? [] : kit.shorthand?.(body) ? [body] : pairs ? words.flatMap((w, i) => (i % 2 ? [] : [`${w.replace(/[::]$/, '')}: ${words[i + 1]}`])) : body.split(SEP).map((x) => x.trim().replace(/^(\S+?)\s+(?=\S)/, '$1: ')).filter(Boolean);
      const r = readKitLines(kit, lines);
      if (r.prompt) throw new Error(`摆 ${kit.name} 的参数认不出:「${r.prompt}」`);
      return { name: '摆', kit: kit.name, params: r.params, size };
    }
    case '请': {
      // 请 说 <一句>:说 后面的不是能请的名字,就是要孩子说的那一句(英文带空格,原样留着)
      const m = /(^|[、,,;;\s])说(?=$|[\s、,,;;::「『"“])/.exec(arg);
      const after = m ? arg.slice(m.index + m[0].length).replace(/^[\s、,,;;::]+/, '').trim() : '';
      const tail = after.split(/[、,,;;\s]+/).filter(Boolean);
      const phrase = after && !tail.every((x) => (ASK_NAMES as readonly string[]).includes(x)) ? unquote(after) : '';
      const head = m && phrase ? `${arg.slice(0, m.index + m[1].length)}说` : arg;
      const want = head.split(/[、,,;;\s]+/).map((x) => x.trim()).filter(Boolean);
      const ops = [...new Set(want.filter((x): x is AskName => (ASK_NAMES as readonly string[]).includes(x)))];
      const dropped = want.filter((x) => !(ASK_NAMES as readonly string[]).includes(x));
      if (!ops.length) throw new Error(`请 后面写请孩子做什么:${ASK_NAMES.join('、')}`);
      if (chars(phrase) > SAY_CHARS) throw new Error(`请 说 后面写孩子要说的一句(${SAY_CHARS} 个字以内)`);
      return { name: '请', ops, dropped, ...(phrase ? { say: phrase } : {}) };
    }
  }
}

/** 动作的名字和参数分开:名字长的先认(加点),后面可以不空格(看第3题) */
const NAMES_LONG_FIRST = [...ACT_NAMES].sort((a, b) => b.length - a.length);
function splitAct(inner: string): { name: ActName; arg: string } | null {
  const name = NAMES_LONG_FIRST.find((n) => inner.startsWith(n));
  return name ? { name, arg: inner.slice(name.length).trim() } : null;
}

/** [[ ]] 里面的一段读成什么 */
export function readMark(raw: string): Mark {
  const inner = raw.trim();
  const act = splitAct(inner);
  if (act) {
    try {
      const p = actParts(act);
      if (p.name === '请') return { kind: 'act', act: { name: '请', arg: p.ops.join('、') + (p.say ? ` ${p.say}` : '') }, ...(p.dropped.length ? { warn: `请 里的「${p.dropped.join('」「')}」不认得,没开放(能请的:${ASK_NAMES.join('、')})` } : {}) };
      return { kind: 'act', act };
    } catch (e) {
      return { kind: 'bad', text: inner, why: e instanceof Error ? e.message : String(e) };
    }
  }
  if (/^play\b/i.test(inner)) return { kind: 'bad', text: inner, why: '[[play]] 不用了:放小课堂里的一段写 [[看 0:19–0:30]]' };
  return { kind: 'bad', text: inner, why: `不认得这个动作(动作有:${ACT_NAMES.join('、')})` };
}

const MARK = /\[\[([^\[\]]+)\]\]/g;

/** 一行讲稿里的 [[ ]] 都读出来,句子里拿掉它们 */
export function readMarks(line: string): { text: string; marks: Mark[] } {
  const marks: Mark[] = [];
  const text = line.replace(MARK, (_, inner: string) => { marks.push(readMark(inner)); return ''; }).replace(/\s{2,}/g, ' ').trim();
  return { text, marks };
}

/** 动作说回原文(家长端、录像、上下文包):[[看 第 3 题]] */
export const actText = (a: LineAct): string => `[[${a.name}${a.arg ? ` ${a.arg}` : ''}]]`;
