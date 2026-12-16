/**
 * 拍照认词表:孩子端拍课本(课文、写字、词语、识字)或老师发的听写单,交给百炼的视觉模型,一次回齐:
 * 挑出的字词(是什么、哪一栏、在照片上的哪儿、默认选不选、认没认准、老师怎么念),再是正文全文(分好词,孩子端能点着加);
 * 照片页还要题框、英语作业正文里每次出现的单词框和看拼音写词语的格(印的拼音 + 孩子实际写的,PhotoCell)。
 * 「认哪些、默认选哪些、怎么念」在老师家里听写.md 的「认字收到什么」(照片页的认字在 activity 的同名一节)(`{{格式}}` 插槽由这里的 FORMAT 填);
 * workspace 里没有听写.md 时照出厂的要求(DICTATION_PROMPT_DEFAULT / EN),FORMAT 接在后面。改要求不会把解析改坏。
 * 流式:模型一行一段地吐,收到一行就交出到这时为止认出的全部,孩子端轮询着一个一个画框,不用干等整张认完。
 * 2026-10-10 拿一页仿课本试(识字 9、写字 9、读读写写 6):qwen3.8-max 24 项全对、框都套在字上,第一项 2.8 秒、全部 23 秒;
 * qwen3.5-omni-flash 整张 20 秒但不照一行一段回;qwen-vl-max / qwen3-vl-plus 36–37 秒。
 * 两处用:听写页的拍照认词(src/app/dictation/),和一节课的照片页(./store.ts:孩子在 activity 里发的作业照片,认出的行、题、字词是这一页的文字层:老师看哪道题、圈哪个字,孩子点哪个字,都照它找)。
 * 这里是认照片这件事的规则(要求怎么拼、一行一段怎么解析);看图的请求在 src/media/vision.ts(key 与端点按模型定),由路由那层交进来。出错、超时都不抛。
 */
import { DICTATION_PROMPT_DEFAULT, DICTATION_PROMPT_EN_DEFAULT, DICTATION_DEFAULT } from '../../schema/index.ts';
import { fillSlots } from '../../schema/index.ts';
import { DICTATION_SAY_MAX, dictationEmoji, dictationWordLang, type DictationLang } from '../../schema/dictation.ts';
import type { Look } from '../look.ts';
import { lineInQuestion, photoEnglishWords, photoQuestionId } from '../../shared/photo-box.ts';

export const VISION_TIMEOUT_MS = 120_000;

/** 一栏:char 写字(田字格里的)/ word 词语表、读读写写 / mark 课文里课本标出来的 / list 听写单上的 / read 识字(会认就行)/ other */
export type PhotoKind = 'char' | 'word' | 'mark' | 'list' | 'read' | 'other';
export const PHOTO_KINDS: readonly PhotoKind[] = ['char', 'word', 'mark', 'list', 'read', 'other'];
/** 模型没说默认选不选时,这几栏选上 */
const PICK_BY_KIND: readonly PhotoKind[] = ['char', 'word', 'mark', 'list'];

export interface PhotoItem {
  text: string;
  kind: PhotoKind;
  /** 默认选上(模型的判断;没说就按栏) */
  pick: boolean;
  /** 在照片上的框 [左, 上, 右, 下],0–1000(按照片宽高的千分比);没给 null */
  box: [number, number, number, number] | null;
  /** 认准了;糊的、反光的、拿不准的 false */
  sure: boolean;
  /** 老师怎么念 */
  say: string | null;
  /** 英文单词配的 emoji(只在对一对时出);汉字的、抽象的词没有 */
  emoji?: string;
}

/** 正文的一行。行框、行内词框的坐标都按整张照片宽高的千分比。 */
export interface PhotoLine {
  /** 照原样带标点，英文保留词间空格。 */
  text: string;
  box: [number, number, number, number];
  /** 英语作业逐词的位置，按原文顺序保留重复词。旧照片和没对齐的行只有行框。 */
  words?: { text: string; box: [number, number, number, number] }[];
}

/** 一道题:题号与它在照片上的框(0–1000) */
export interface PhotoQuestion {
  no: string;
  section?: string;
  box: [number, number, number, number];
}

/** 英语课本页上印着栏目名的一块(Let's talk、Let's learn):栏目名与框住整块的框(0–1000);朗读照它一块一块读 */
export interface PhotoPart {
  name: string;
  box: [number, number, number, number];
}

/**
 * 看拼音写词语的一格:印的拼音、孩子在格里实际写的字(空着是 "")、让他写的括号或格子的框(0–1000,不含拼音)。
 * 拼音就是题,所以要单独认;写的字照他写的,老师才看得出哪格空、哪格错(2026-12-06 全文里只有「该写的词」时,空格认成了答案、「是去」认成了「失去」)
 */
export interface PhotoCell {
  py: string;
  wrote: string;
  box: [number, number, number, number];
}

/** 认到这时为止的全部:挑出的字词、课名、全文(一行一个字符串,词之间空一格);要了行框的(FORMAT_BOXED)多一份带框的行、每道题的框,英文的还有栏目 */
export interface PhotoProgress {
  items: PhotoItem[];
  lesson: string | null;
  full: string[];
  lines?: PhotoLine[];
  questions?: PhotoQuestion[];
  parts?: PhotoPart[];
  cells?: PhotoCell[];
}

export type Recognized = ({ ok: true; model: string } | { ok: false; error: string }) & PhotoProgress & { ms: number };
/** 认一张照片;每收到一行调一次 onProgress;lang = en 认英文单词(英语老师卡上的拍照听写) */
export type Recognize = (image: { data: Buffer; mime: string }, onProgress: (p: PhotoProgress) => void, lang?: DictationLang) => Promise<Recognized>;

/** 回什么格式:接在家长的要求后面,解析靠它 */
export const FORMAT = `回答的格式:一行一段 JSON,不要别的字、不要代码块。按这个顺序写:
1. 第一行写课名:{"lesson": "小蝌蚪找妈妈"},没有课名写 {"lesson": null}。
2. 挑出的字词,一项一行,默认选上的先写:
{"text": "脑袋", "kind": "word", "pick": true, "box": [左, 上, 右, 下], "sure": true, "say": "脑袋,小蝌蚪的大脑袋"}
   - text:只写汉字,一个字或一个词,最多四个字;照片上怎么分就怎么分。
   - kind:「写字」栏写 char;「词语表」「读读写写」写 word;课文里课本标出来的写 mark;听写单上的写 list;「识字」栏写 read;别的写 other。
   - pick:默认选不选(true / false)。
   - box:这一项在照片上的位置,按照片宽、高的千分比,0 到 1000 的整数。
   - sure:看清了 true;糊、反光、被挡住、拿不准写 false,text 写你觉得最可能的字。
   - say:念法。
3. 最后是全文:照片上的正文照原样一行写一行 {"full": "冬天来啦!一场大雪过后"};不要拼音、页码、栏目名。`;

/**
 * 全文的每一行也带框(照片页用:孩子点正文里任意一个字、老师圈正文里的字):FORMAT 的第 3 条换成这一条,别的一样。
 * 2026-11-13 scripts/probe-photo-text.mjs:统编版二上两页各两遍,行框紧贴着字、两遍差 0–2 个千分点;课文正文按字数等分,每个字都落在自己那一格。
 */
const FULL_RULE = '3. 最后是全文:照片上的正文照原样一行写一行 {"full": "冬天来啦!一场大雪过后"};不要拼音、页码、栏目名。';
const FULL_RULE_BOXED = `3. 最后是全文:照片上的正文一行写一行,从上到下 {"full": "冬天来啦!一场大雪过后", "box": [左, 上, 右, 下]};不要拼音、页码、栏目名。
   - full:这一行的字照原样,带标点;照片上在哪儿换行就在哪儿断,不把两行并成一行。
   - 孩子手写的照他实际写的写:写错的照错的写,空着的括号、格子就空着,不照拼音或题目替他补上。
   - box:这一行汉字在照片上的位置(不含上面的拼音),同样的千分比,紧贴着字。`;
/** 照片页还要每道题在哪(老师「看 第 3 题」照它移,白纸条贴着题框的下沿) */
const QUESTION_RULE = `逐栏找有题号的练习，每道编号的题一行 {"question": "3", "box": [左, 上, 右, 下]}，框住这道题的题号、图、字、空格和手写答案，用整张照片的千分比。有栏目编号时加 "section": "D"，照抄印着的栏目编号。例如 C 栏和 D 栏各有 1–4 题就给八个框，C 的 4 和 D 的 4 分别框在各自那一栏。没有栏目编号就省略 section。没有题号不写。`;
/** 看拼音写词语:一格一行,拼音照抄、写的照他写的(PhotoCell);接在题框后面,只有这类题才写 */
const CELL_RULE = `5. 看拼音写词语这类题(印着拼音,下面的括号或格子让孩子写),每一格一行 {"cell": "zhǔ yào", "wrote": "主西", "box": [左, 上, 右, 下]},从上到下、从左到右。没有这类题不写。
   - cell:照抄这一格上面印的拼音,带声调,音节之间空一格。
   - wrote:孩子在这一格里实际写的字。写错的照错的写,涂掉的不算;空着写 ""。不要照拼音写出该填的词。
   - box:这一格让孩子写的括号或格子,不含上面的拼音,同样的千分比。`;

export const FORMAT_BOXED = `${FORMAT.replace(FULL_RULE, FULL_RULE_BOXED)}\n4. ${QUESTION_RULE}\n${CELL_RULE}`;

/** 英文单词的格式:一项一个单词;kind 只分 word(单词表、要会写的)与 read(会认就行)、other */
export const FORMAT_EN = `回答的格式:一行一段 JSON,不要别的字、不要代码块。按这个顺序写:
1. 第一行写单元名:{"lesson": "Unit 3 Colours"},没有写 {"lesson": null}。
2. 挑出的单词,一项一行,默认选上的先写:
{"text": "yellow", "kind": "word", "pick": true, "box": [左, 上, 右, 下], "sure": true, "say": "yellow, a yellow bus", "emoji": "🟡"}
   - text:一个英文单词,只写字母(可以带 - 和 '),不带空格;照课本的大小写。
   - kind:要会写的单词写 word;只要会认、会读的写 read;别的写 other。
   - pick:默认选不选(true / false)。
   - box:这一项在照片上的位置,按照片宽、高的千分比,0 到 1000 的整数。
   - sure:看清了 true;糊、反光、被挡住、拿不准写 false。
   - say:念法,英文。
   - emoji:能画出来的东西配一个 emoji(👵 🚌 🍎);抽象的词(like、the、is)不写这一栏。孩子写完对答案时才看到。
3. 最后是全文:照片上的正文照原样一行写一行 {"full": "What colour is it? It's yellow."};不要页码、栏目名。`;

/** 英语课本页的栏目(孩子按 ▶ 朗读时一个栏目一块,读完停):印着栏目名的才写,作业、练习没有就不写 */
const PART_RULE = `5. 课本页上印着栏目名的一块(Let's talk、Let's learn、Let's chant、Let's sing 这种),一块一行 {"part": "Let's talk", "box": [左, 上, 右, 下]}，从上到下写。part 照抄印着的栏目名；box 框住栏目名和它下面的对话、单词、chant 与图，到下一个栏目名之前为止，用整张照片的千分比。没有印栏目名的不写。`;

/** 英文的全文也带框(照片页上点课文里任意一个单词):FORMAT_EN 的第 3 条换成这一条,后面接题框与栏目 */
const FULL_RULE_EN = '3. 最后是全文:照片上的正文照原样一行写一行 {"full": "What colour is it? It\'s yellow."};不要页码、栏目名。';
export const FORMAT_EN_BOXED = FORMAT_EN.replace(FULL_RULE_EN, `3. 最后是全文:照片上的正文一行写一行,从上到下 {"full": "What colour is it? It's yellow.", "box": [左, 上, 右, 下]};不要页码、栏目名。
   - full:这一行的字照原样,带标点和空格;照片上在哪儿换行就在哪儿断,不把两行并成一行。
   - box:这一行在照片上的位置,同样的千分比,紧贴着字。\n4. ${QUESTION_RULE}\n${PART_RULE}`);

/** 作业本先交题框，逐词只给坐标，避免每次出现都重复生成词条和念法。 */
const FORMAT_EN_HOMEWORK = `回答只写 JSON，每行一个对象。所有框都是整张照片的 [左,上,右,下]，按宽、高分别写 0 到 1000 的整数。按以下顺序写。
1. ${QUESTION_RULE}
2. 照片上的正文从上到下一行一个 full，保留题号、标点、空格和手写原样。空着的留空，不替孩子补答案或改拼写。左右分栏、不同题分开写。box 紧贴这一行。
{"full":"3. Can I? I can.","box":[80,210,480,250],"words":[[124,210,210,245],[226,211,237,246],[310,213,321,248],[340,213,462,250]]}
   - words 从左到右紧贴每个英文单词，重复词、小词、单个字母都要框，词内的撇号和连字符不拆。数字、标点和空格不单独框。只有一个词且恰好占满行框时省略 words。没有英文或框不准时也省略 words。
3. 最后写挑出的单词，每个词只写一次。例 {"text":"yellow","kind":"word","box":[210,320,350,358],"say":"yellow, a yellow bus"}。`;

/** 交给模型的整段(没有听写.md 时):出厂的要求 + 格式 */
export function photoPrompt(prompt?: readonly string[], lang: DictationLang = 'zh'): string {
  const ask = prompt ?? (lang === 'en' ? DICTATION_PROMPT_EN_DEFAULT : DICTATION_PROMPT_DEFAULT);
  return `${ask.join('\n')}\n\n${lang === 'en' ? FORMAT_EN : FORMAT}`;
}

/** 交给模型的整段。照片页要行框，英语作业本再要每个单词的位置。 */
export function photoPromptFrom(template: string, lang: DictationLang = 'zh', opts: { boxed?: boolean; wordBoxes?: boolean } = {}): string {
  const boxed = lang === 'zh' ? FORMAT_BOXED : opts.wordBoxes ? FORMAT_EN_HOMEWORK : FORMAT_EN_BOXED;
  return fillSlots(template, { 格式: opts.boxed ? boxed : lang === 'en' ? FORMAT_EN : FORMAT });
}


const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

const ZH_WORDS = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
/**
 * 全文的一行分成词(词之间空一格),孩子端一个词一个词点。不靠模型分:2026-10-10 同一张真照片,qwen3.8-max 一次整行连着回、
 * 一次每个字之间都空一格;所以去掉空格,一律用 Intl.Segmenter 的中文分词(Node 与 Safari 都有),分得准不准都一个样。
 */
export function splitWords(line: string, lang: DictationLang = 'zh'): string {
  // 英文:只留单词(去掉标点),词之间空一格
  if (lang === 'en') return (line.match(/[A-Za-z][A-Za-z'-]*/g) ?? []).join(' ');
  const t = line.replace(/\s+/g, '');
  if (!ZH_WORDS) return t;
  return [...ZH_WORDS.segment(t)].map((x) => x.segment.trim()).filter(Boolean).join(' ');
}

/** 模型给的框 → 四个 0–1000 的整数;形状不对、左右或上下反了 → null */
function boxOf(v: unknown): [number, number, number, number] | null {
  const b = Array.isArray(v) && v.length === 4 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? (v as number[]).map((x) => Math.max(0, Math.min(1000, Math.round(x)))) : null;
  return b && b[2] > b[0] && b[3] > b[1] ? (b as [number, number, number, number]) : null;
}

/** 同一行的框按顺序与正文配对。漏词、串行、框倒序都会使后面的词错位，这时只留原行。 */
function lineWords(text: string, row: PhotoLine['box'], raw: unknown): PhotoLine['words'] {
  if (!Array.isArray(raw) || !raw.length) return;
  const words: NonNullable<PhotoLine['words']> = [];
  for (const [word] of photoEnglishWords(text)) {
    const box = boxOf(raw[words.length]);
    if (!box || !lineInQuestion(box, row)) return;
    // 至少半个词框落在本行。相邻词可稍有重叠，盖住较窄词的一半就分不清了。
    if (box[3] - box[1] > 2 * (row[3] - row[1]) || box[2] - box[0] > 2 * (row[2] - row[0])) return;
    const prev = words.at(-1)?.box;
    if (prev && prev[2] - box[0] >= Math.min(box[2] - box[0], prev[2] - prev[0]) / 2) return;
    words.push({ text: word, box });
  }
  return words.length === raw.length ? words : undefined;
}

/** 印的拼音:拉丁字母(带调)按音节空一格;不是拼音的样子 → null */
const PINYIN = /^\p{Script=Latin}+(?: \p{Script=Latin}+)*$/u;
const pinyinOf = (v: unknown): string | null => {
  const s = str(v)?.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
  return s && s.length <= 40 && PINYIN.test(s) ? s : null;
};

/** 模型的一行 → 一格;没有拼音、没有框 → null。写的字去掉空白和括号,别的照模型认的留着(写错的就是要它) */
export function parseCell(v: unknown): PhotoCell | null {
  if (!isObj(v)) return null;
  const py = pinyinOf(v.cell), box = boxOf(v.box);
  if (!py || !box) return null;
  const wrote = typeof v.wrote === 'string' ? v.wrote.replace(/[\s()（）[\]［］_＿]/g, '') : '';
  return { py, wrote: Array.from(wrote).length <= 8 ? wrote : '', box };
}

/** 模型的一行 → 一项;不是一项(形状不对、不是汉字、超过四个字;lang = en:不是一个英文单词)→ null */
export function parseItem(v: unknown, lang: DictationLang = 'zh'): PhotoItem | null {
  if (!isObj(v)) return null;
  const t = lang === 'en' ? (str(v.text) ?? '') : (str(v.text)?.replace(/\s+/g, '') ?? '');
  if (dictationWordLang(t) !== lang) return null;
  const kind = PHOTO_KINDS.includes(v.kind as PhotoKind) ? (v.kind as PhotoKind) : 'other';
  const box = boxOf(v.box);
  const say = str(v.say);
  const pick = typeof v.pick === 'boolean' ? v.pick : PICK_BY_KIND.includes(kind);
  const emoji = lang === 'en' ? dictationEmoji(v.emoji) : undefined;
  return { text: t, kind, pick, box, sure: v.sure !== false, say: say && Array.from(say).length <= DICTATION_SAY_MAX ? say : null, ...(emoji ? { emoji } : {}) };
}

/**
 * 一行一行地收:吐出来的字攒着,遇到换行就认一行;同一栏同一个字词只留第一个。
 * 课名、一项、一行全文都算一行;每认出一行调一次 onProgress。
 */
export class LineReader implements PhotoProgress {
  items: PhotoItem[] = [];
  lesson: string | null = null;
  full: string[] = [];
  lines: PhotoLine[] = [];
  questions: PhotoQuestion[] = [];
  parts: PhotoPart[] = [];
  cells: PhotoCell[] = [];
  private buf = '';
  private seen = new Set<string>();
  private onProgress: (p: PhotoProgress) => void;
  private lang: DictationLang;
  constructor(onProgress: (p: PhotoProgress) => void = () => {}, lang: DictationLang = 'zh') {
    this.onProgress = onProgress;
    this.lang = lang;
  }
  push(chunk: string): void {
    this.buf += chunk;
    let i: number;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      this.line(this.buf.slice(0, i));
      this.buf = this.buf.slice(i + 1);
    }
  }
  end(): void {
    this.line(this.buf);
    this.buf = '';
  }
  snapshot(): PhotoProgress {
    return { items: [...this.items], lesson: this.lesson, full: [...this.full], ...(this.lines.length ? { lines: [...this.lines] } : {}), ...(this.questions.length ? { questions: [...this.questions] } : {}), ...(this.parts.length ? { parts: [...this.parts] } : {}), ...(this.cells.length ? { cells: [...this.cells] } : {}) };
  }
  private line(raw: string): void {
    const s = raw.trim().replace(/,$/, '');
    if (!s.startsWith('{') || !s.endsWith('}')) return;
    let v: unknown;
    try {
      v = JSON.parse(s);
    } catch {
      return;
    }
    if (!isObj(v)) return;
    if ('question' in v && !('text' in v)) {
      const id = photoQuestionId(String(v.question ?? ''), str(v.section) ?? undefined);
      const box = boxOf(v.box);
      if (!id || !box || this.questions.some(q => q.no === id.no && q.section === id.section)) return;
      this.questions.push({ ...id, box });
    } else if ('part' in v && !('text' in v)) {
      const name = str(v.part)?.replace(/\s+/g, ' ').trim(), box = boxOf(v.box);
      if (!name || name.length > 40 || !box || this.parts.some(x => x.name === name && x.box.join() === box.join())) return;
      this.parts.push({ name, box });
    } else if ('cell' in v && !('text' in v)) {
      const c = parseCell(v);
      if (!c || this.cells.some(x => x.py === c.py && x.box.join() === c.box.join())) return;
      this.cells.push(c);
    } else if ('lesson' in v && !('text' in v)) {
      this.lesson = str(v.lesson);
    } else if ('full' in v && !('text' in v)) {
      const f = str(v.full);
      if (!f) return;
      this.full.push(splitWords(f, this.lang));
      const box = boxOf(v.box);
      // 同一行口算的空格可能隔开两道题。去掉它会把前一题的得数和后一题的乘数拼成一个数。
      const separate = this.lang === 'en' || /[=＝]\s*\d+\s+\d+\s*[×xX*÷+\-]/.test(f.normalize('NFKC'));
      if (box) {
        const text = f.replace(/\s+/g, separate ? ' ' : '').trim();
        const words = this.lang === 'en' ? lineWords(text, box, v.words) : undefined;
        this.lines.push({ text, box, ...(words ? { words } : {}) });
      }
    } else {
      const it = parseItem(v, this.lang);
      if (!it) return;
      const key = `${it.kind}\n${it.text}`;
      if (this.seen.has(key)) return;
      this.seen.add(key);
      this.items.push(it);
    }
    this.onProgress(this.snapshot());
  }
}

/** 认一张照片(流式;look = 看图的请求,src/media/vision.ts 的 lookAt);出错、超时都不抛,回 {ok: false} 并带上已经认出的 */
export async function recognizeWith(
  look: Look,
  image: { data: Buffer; mime: string },
  onProgress: (p: PhotoProgress) => void = () => {},
  opts: { env?: NodeJS.ProcessEnv; endpoint?: string; model?: string; prompt?: readonly string[]; text?: string; timeoutMs?: number; lang?: DictationLang } = {},
): Promise<Recognized> {
  const t0 = Date.now();
  const ms = (): number => Date.now() - t0;
  const reader = new LineReader(onProgress, opts.lang);
  const fail = (error: string): Recognized => ({ ok: false, error, ...reader.snapshot(), ms: ms() });
  const model = opts.model ?? DICTATION_DEFAULT.model;
  const r = await look({ image, prompt: opts.text ?? photoPrompt(opts.prompt, opts.lang), model, params: { temperature: 0.1, enable_thinking: false }, timeoutMs: opts.timeoutMs ?? VISION_TIMEOUT_MS, env: opts.env, endpoint: opts.endpoint, onDelta: (d) => reader.push(d) });
  if (!r.ok) return fail(r.error);
  reader.end();
  if (!reader.items.length && !reader.full.length && !reader.cells.length) return fail('nothing');
  return { ok: true, model, ...reader.snapshot(), ms: ms() };
}
