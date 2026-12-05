/**
 * 照片页的文字层:孩子拍的作业照片上认出的字
 * (src/scenes/photo-words/:挑出的字词、正文的行、每道题的框,都是整张照片的千分比)换成课本的样子——行与字(BookPage)、题(BookBlock)。
 * 这样照片页和课本页用同一份找框(bookFind、bookTarget)、点字(bookPick)、说窗里是哪(bookView),圈、遮、盖、点字只有一份实现。
 * 一张照片当一页:宽 1000(BOOK_W),高 1000 × 高宽比,几张从上往下连着(同 src/board/lesson.ts 的 photoSheetBox)。
 * 行里一个字多宽照行框按字数等分(课文正文差不多等宽、标点占一格);挑出的字词框更紧,也各当一行放在前面(找字先找到它)。
 * 手拍的歪照片上行框是正的、字是斜的,等分出来的位置只是大概(scripts/probe-photo-boxes.mjs 的结论)。
 */
import { lineInQuestion } from '../../shared/photo-box.ts';
import type { BookLine, BookPage } from '../../schema/index.ts';
import type { BookBlock, ReadText } from './book.ts';

type Box = [number, number, number, number];

/** 照片上认出的一项(挑出的字词):字与它的框,整张照片的千分比 [左, 上, 右, 下] */
export interface PhotoWord { text: string; box: readonly [number, number, number, number] }
/** 照片上正文的一行:字照原样带标点,框是这一行的位置(千分比) */
export interface PhotoLine { text: string; box: readonly [number, number, number, number] }
/** 照片上的一道题:题号(数字)与框住整道题的框(千分比) */
export interface PhotoQuestion { no: string; section?: string; box: readonly [number, number, number, number] }
/** 英语课本页上印着栏目名的一块(Let's talk):栏目名与框住整块的框(千分比) */
export interface PhotoPart { name: string; box: readonly [number, number, number, number] }
/** 一张照片认出的字(还没认完的也行:有多少给多少) */
export interface PhotoText { items: readonly PhotoWord[]; lines: readonly PhotoLine[]; questions: readonly PhotoQuestion[]; parts?: readonly PhotoPart[] }

/** 挑出的字词那几行的字体名(给老师的正文不重复它们) */
export const PHOTO_ITEM = 'item';

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** 一行字 → 课本的一行:框换成页的坐标(横 = 千分比,竖 = 千分比 × 高宽比),字照字数等分 */
function lineOf(text: string, b: PhotoLine['box'], k: number, f: string): BookLine | null {
  const cs = Array.from(text);
  if (!cs.length || !(b[2] > b[0]) || !(b[3] > b[1])) return null;
  const w = (b[2] - b[0]) / cs.length;
  return { text, x1: b[0], x2: b[2], y1: r1(b[1] * k), y2: r1(b[3] * k), z: r1((b[3] - b[1]) * k), f, chars: cs.map((c, i) => ({ c, x1: r1(b[0] + i * w), x2: r1(b[0] + (i + 1) * w) })) };
}

/**
 * 第 n 张照片(从 1 起;宽高是像素)的文字层:页(BookPage,印的页码没有)和题(problem 块,no 是题号;area 是题框,
 * refs 是框里的那几行)。还没认出来(text = null)就是一页空的
 */
export function photoBookPage(n: number, photo: { w: number; h: number }, text: PhotoText | null): { page: BookPage; blocks: BookBlock[] } {
  const k = photo.h / photo.w;
  const items = (text?.items ?? []).flatMap((x) => { const l = lineOf(x.text, x.box, k, PHOTO_ITEM); return l ? [l] : []; });
  const lines = (text?.lines ?? []).flatMap((x) => { const l = lineOf(x.text, x.box, k, ''); return l ? [l] : []; });
  const page: BookPage = { n, printed: null, w: 1000, h: r1(1000 * k), lines: [...items, ...lines] };
  const seen = new Set<string>();
  const blocks: BookBlock[] = [];
  for (const q of text?.questions ?? []) {
    const no = Number(q.no);
    const key = (q.section ?? '') + '#' + no;
    if (!Number.isInteger(no) || no <= 0 || seen.has(key)) continue;
    seen.add(key);
    const box: Box = [q.box[0], r1(q.box[1] * k), q.box[2], r1(q.box[3] * k)];
    const refs = page.lines.flatMap((l, i) => l.f !== PHOTO_ITEM && lineInQuestion([l.x1, l.y1, l.x2, l.y2], box) ? [{ n, i }] : []);
    blocks.push({ kind: 'problem', no, ...(q.section ? { head: q.section + '部分' } : {}), text: refs.map((r) => page.lines[r.i].text).join(' '), refs, area: { n, box } });
  }
  return { page, blocks };
}

/** 照片页的正文给老师看(一行一句,挑出的字词不重复;有题号的行前面带题号) */
export function photoText(page: BookPage, blocks: readonly BookBlock[]): string[] {
  const head = new Map<number, string>();
  const pictures: string[] = [];
  for (const b of blocks) {
    const label = `${b.head ?? ''}第${b.no}题`;
    if (!b.refs.length) pictures.push(label);
    else if (!head.has(b.refs[0].i)) head.set(b.refs[0].i, label);
  }
  return [...page.lines.flatMap((l, i) => (l.f === PHOTO_ITEM ? [] : [head.has(i) ? `${head.get(i)} ${l.text}` : l.text])), ...pictures];
}

/** 英文按句切:. ? ! 后面(连着引号、括号)接空白或到头就是一句;空白照原样留一个(合成要它) */
export function enSentences(text: string): string[] {
  return (text.replace(/\s+/g, ' ').trim().match(/[^.?!]+(?:[.?!]+["'”’)\]]*|$)/g) ?? []).map((x) => x.trim()).filter((x) => /[A-Za-z0-9]/.test(x));
}

/** 单词那一行:没有句读、不是大写开头(句子开头、人名的对话行都带标点或大写),几个词摆成一排 */
const wordLine = (t: string): boolean => !/[.?!,;:"“”]/.test(t) && !/^[A-Z]/.test(t) && t.split(' ').length <= 6;

/**
 * 拍的英语书朗读的块(V8,docs/dev/照片页.md):一个栏目(认字给的 part)一块,读完停;没认出栏目的照片整张一块。
 * 块里的行照认出的先后:对话、chant 的句连起来按 . ? ! 切句;单词那一行一个词一截(念的时候词后停一下)。
 * 整块都是单词 = 单词表(轻点只念这一个词);别的同科学一栏(停着轻点只读一句,在读跳过去)。
 * 舞台照它切块铺底色(底色铺在句子落的那几行的行框上,手拍的歪照片上只是大概),服务端照同一份合成。
 */
export function photoReadTexts(page: BookPage, parts: readonly PhotoPart[] = []): ReadText[] {
  const k = page.h / page.w;
  const used = new Set<number>();
  const english = (i: number): boolean => page.lines[i].f !== PHOTO_ITEM && /[A-Za-z]/.test(page.lines[i].text) && !used.has(i);
  const blocks: { label: string; rows: number[] }[] = parts.map((part) => {
    const box: Box = [part.box[0], r1(part.box[1] * k), part.box[2], r1(part.box[3] * k)];
    const name = part.name.replace(/[’‘]/g, "'").toLowerCase();
    const rows = page.lines.flatMap((l, i) => (english(i) && lineInQuestion([l.x1, l.y1, l.x2, l.y2], box) && l.text.replace(/[’‘]/g, "'").trim().toLowerCase() !== name ? [i] : []));
    for (const i of rows) used.add(i);
    return { label: part.name, rows };
  });
  if (!parts.length) blocks.push({ label: '整页', rows: page.lines.flatMap((_, i) => (english(i) ? [i] : [])) });
  const out: ReadText[] = [];
  for (const b of blocks) {
    if (!b.rows.length) continue;
    const cuts: { t: string; word: boolean }[] = [];
    let prose = '';
    const flush = (): void => { for (const t of enSentences(prose)) cuts.push({ t, word: false }); prose = ''; };
    for (const i of b.rows) {
      const t = page.lines[i].text.replace(/\s+/g, ' ').trim();
      if (!prose && wordLine(t)) { for (const w of t.split(' ')) cuts.push({ t: w, word: true }); continue; }
      prose = prose ? `${prose} ${t}` : t;
      if (/[.?!]["'”’)\]]*$/.test(t)) flush();
    }
    flush();
    if (!cuts.length) continue;
    const rows = b.rows.map((i) => ({ n: page.n, i }));
    const base = { no: out.length + 1, label: b.label, rows, line: rows[0], lang: 'en' as const };
    if (cuts.every((c) => c.word)) { out.push({ ...base, list: '单词', sents: cuts.map((c) => c.t) }); continue; }
    // 夹在句子中间的单词后面加个逗号、一串的最后一个加句号,合成时停一下(对字、对时间都不看标点)
    out.push({ ...base, column: true, sents: cuts.map((c, j) => (c.word ? c.t + (cuts[j + 1]?.word ? ',' : '.') : c.t)) });
  }
  return out;
}
