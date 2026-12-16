/**
 * 照片页的文字层:孩子拍的作业照片上认出的字
 * (src/scenes/photo-words/:挑出的字词、正文的行、每道题的框,都是整张照片的千分比)换成课本的样子——行与字(BookPage)、题(BookBlock)。
 * 这样照片页和课本页用同一份找框(bookFind、bookTarget)、点字(bookPick)、说窗里是哪(bookView),圈、遮、盖、点字只有一份实现。
 * 一张照片当一页:宽 1000(BOOK_W),高 1000 × 高宽比,几张从上往下连着(同 src/board/lesson.ts 的 photoSheetBox)。
 * 英文行按出现顺序用每个词自己的框；只有行框时，按印刷体的相对字宽估算。其他行按字数等分。
 * 挑出的字词另当一行放在前面。正文已有逐词框或排成英文词表时只用正文，避免圈词和点字各用一份坐标。
 * 看拼音写词语的格:拼音当一行(PHOTO_PY,挂在格子上面,老师写 [[看 zhǔ yào]] 照它找),孩子写的当一行(PHOTO_CELL);
 * 全文里被这些格盖住的行不要(同一处只留格,写的字以格为准)。给老师的正文一格写成「拼音(他写的)」。
 */
import { lineInQuestion, photoEnglishWords } from '../../shared/photo-box.ts';
import { spacedText, type BookLine, type BookPage } from '../../schema/index.ts';
import type { BookBlock, ReadText } from './book.ts';

type Box = [number, number, number, number];

/** 照片上认出的一项(挑出的字词):字与它的框,整张照片的千分比 [左, 上, 右, 下] */
export interface PhotoWord { text: string; box: readonly [number, number, number, number] }
/** 照片上正文的一行:字照原样带标点,框是这一行的位置(千分比) */
export interface PhotoLine { text: string; box: readonly [number, number, number, number]; words?: readonly PhotoWord[] }
/** 照片上的一道题:题号(数字)与框住整道题的框(千分比) */
export interface PhotoQuestion { no: string; section?: string; box: readonly [number, number, number, number] }
/** 英语课本页上印着栏目名的一块(Let's talk):栏目名与框住整块的框(千分比) */
export interface PhotoPart { name: string; box: readonly [number, number, number, number] }
/** 看拼音写词语的一格:印的拼音(音节空一格)、孩子写的(空着是 "")、让他写的括号或格子的框(千分比,不含拼音) */
export interface PhotoCell { py: string; wrote: string; box: readonly [number, number, number, number] }
/** 一张照片认出的字(还没认完的也行:有多少给多少) */
export interface PhotoText { items: readonly PhotoWord[]; lines: readonly PhotoLine[]; questions: readonly PhotoQuestion[]; parts?: readonly PhotoPart[]; cells?: readonly PhotoCell[] }

/** 挑出的字词那几行的字体名(给老师的正文不重复它们) */
export const PHOTO_ITEM = 'item';
/** 格上印的拼音那一行的字体名 */
export const PHOTO_PY = 'cell-py';
/** 格里孩子写的那一行的字体名(紧跟在它的拼音那一行后面) */
export const PHOTO_CELL = 'cell';

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** 没有逐词框时，英文字母、空格与汉字按印刷体的大致比例分行宽。服务端与舞台都不依赖本机字体。 */
function printWidth(c: string): number {
  if (/[ilj'’]/.test(c)) return 0.22;
  if (/[\s.,:;!Ift]/.test(c)) return 0.28;
  if (/[r()/-]/.test(c)) return 0.34;
  if (/[cskxyzv]/.test(c)) return 0.5;
  if (c === 'W') return 0.94;
  if (c === 'w') return 0.72;
  if (/[mM]/.test(c)) return 0.83;
  if (/[A-Z]/.test(c)) return 0.68;
  return /[a-z0-9?]/.test(c) ? 0.56 : 1;
}

/** 一行仍只占一个正文位置，保留题号、标点和词间的空白。千分比的纵坐标换成页宽 1000 的坐标。 */
function lineOf(text: string, b: PhotoLine['box'], k: number, f: string, words?: PhotoLine['words']): BookLine | null {
  if (!text || !(b[2] > b[0]) || !(b[3] > b[1])) return null;
  const chars: BookLine['chars'] = [];
  const english = /[A-Za-z]{2}/.test(text);
  const span = (s: string, left: number, right: number, word?: PhotoWord) => {
    if (!s) return;
    const cs = Array.from(s);
    const widths = cs.map(c => english ? printWidth(c) : 1);
    // 编号到正文往往空一格左右，认字会把这一整段间隔缩成一个空格。
    const gap = /^\d{1,3}[.)]\s(?=[A-Za-z])/.exec(s);
    if (gap) widths[gap[0].length - 1] = 1.2;
    const scale = Math.max(0, right - left) / widths.reduce((a, w) => a + w, 0);
    const y = word && { y1: r1(word.box[1] * k), y2: r1(word.box[3] * k) };
    let x = left;
    cs.forEach((c, i) => {
      const x1 = r1(x);
      x += widths[i] * scale;
      chars.push({ c, x1, x2: r1(x), ...y });
    });
  };
  const tokens = words?.length ? [...photoEnglishWords(text)] : [];
  let from = 0, left = b[0];
  const bounds: Box = [...b];
  if (words && tokens.length === words.length && tokens.every((m, i) => m[0] === words[i].text)) {
    tokens.forEach((m, i) => {
      const w = words[i];
      // 斜拍时行框可能只含词的中心，点词的第一道判断要覆盖整个词框。
      bounds[0] = Math.min(bounds[0], w.box[0]);
      bounds[1] = Math.min(bounds[1], w.box[1]);
      bounds[2] = Math.max(bounds[2], w.box[2]);
      bounds[3] = Math.max(bounds[3], w.box[3]);
      span(text.slice(from, m.index), left, w.box[0]);
      span(m[0], w.box[0], w.box[2], w);
      from = m.index + m[0].length;
      left = w.box[2];
    });
  }
  span(text.slice(from), left, b[2]);
  const [x1, top, x2, bottom] = bounds;
  return { text, x1, x2, y1: r1(top * k), y2: r1(bottom * k), z: r1((bottom - top) * k), f, chars };
}

/** 一格的拼音 → 一行:摆在格子上面、和格子一样高(认字只框了格子),字母照个数等分,音节开头记 sp */
function pyLineOf(py: string, b: PhotoCell['box'], k: number): BookLine | null {
  const cs = py.split(' ').filter(Boolean).flatMap((s, j) => Array.from(s).map((c, i) => ({ c, sp: j > 0 && i === 0 })));
  if (!cs.length || !(b[2] > b[0]) || !(b[3] > b[1])) return null;
  const top = Math.max(0, b[1] - (b[3] - b[1])), bottom = b[1] > top ? b[1] : b[3];
  const w = (b[2] - b[0]) / cs.length;
  return { pinyin: true, text: cs.map((x) => x.c).join(''), x1: b[0], x2: b[2], y1: r1(top * k), y2: r1(bottom * k), z: r1((bottom - top) * k), f: PHOTO_PY,
    chars: cs.map((x, i) => ({ c: x.c, x1: r1(b[0] + i * w), x2: r1(b[0] + (i + 1) * w), ...(x.sp ? { sp: true as const } : {}) })) };
}

/** 上下重叠过一半算同一行 */
const sameRow = (a: readonly number[], b: readonly number[]): boolean => Math.min(a[3], b[3]) - Math.max(a[1], b[1]) >= Math.min(a[3] - a[1], b[3] - b[1]) / 2;

/** 全文的这一行一半以上落在格子里:是格里写的字,以格为准 */
function inCells(b: PhotoLine['box'], cells: readonly PhotoCell[]): boolean {
  const cover = cells.reduce((s, c) => s + (sameRow(b, c.box) ? Math.max(0, Math.min(b[2], c.box[2]) - Math.max(b[0], c.box[0])) : 0), 0);
  return cover >= (b[2] - b[0]) / 2;
}

/**
 * 第 n 张照片(从 1 起;宽高是像素)的文字层:页(BookPage,印的页码没有)和题(problem 块,no 是题号;area 是题框,
 * refs 是框里的那几行)。还没认出来(text = null)就是一页空的
 */
export function photoBookPage(n: number, photo: { w: number; h: number }, text: PhotoText | null): { page: BookPage; blocks: BookBlock[] } {
  const k = photo.h / photo.w;
  const words = (text?.lines ?? []).flatMap((l): readonly PhotoWord[] => {
    if (l.words?.length) return l.words;
    // 2026-12-15 逗号分开的词表，单独挑的词越往右越偏，甚至压在前一个词上。把整排照同一份行框排。
    if (!/[a-z](?:\s*[,，、]\s*[a-z]+){2}/i.test(l.text)) return [];
    return Array.from(photoEnglishWords(l.text), ([text]) => ({ text, box: l.box }));
  });
  const items = (text?.items ?? []).flatMap((x) => {
    if (words.some(w => w.text === x.text && sameRow(w.box, x.box) && w.box[0] < x.box[2] && w.box[2] > x.box[0])) return [];
    const l = lineOf(x.text, x.box, k, PHOTO_ITEM);
    return l ? [l] : [];
  });
  const cells = text?.cells ?? [];
  const cellLines = cells.flatMap((c) => { const py = pyLineOf(c.py, c.box, k); const w = py && c.wrote ? lineOf(c.wrote, c.box, k, PHOTO_CELL) : null; return py ? (w ? [py, w] : [py]) : []; });
  const lines = (text?.lines ?? []).flatMap((x) => { const l = cells.length && inCells(x.box, cells) ? null : lineOf(x.text, x.box, k, '', x.words); return l ? [l] : []; });
  const page: BookPage = { n, printed: null, w: 1000, h: r1(1000 * k), lines: [...items, ...cellLines, ...lines] };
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

/**
 * 照片页的正文给老师看(一行一句,挑出的字词不重复;有题号的行前面带题号)。
 * 看拼音写词语的格按行排,一格写「拼音(他写的)」,空着是「( )」,格与格之间一个全角空格;插在全文里它上下该在的地方
 */
export function photoText(page: BookPage, blocks: readonly BookBlock[]): string[] {
  const head = new Map<number, string>();
  const pictures: string[] = [];
  for (const b of blocks) {
    const label = `${b.head ?? ''}第${b.no}题`;
    // 格的几行排在全文前面:题号先挂在题里全文的第一行(题目那句),全是格才挂在格上
    const first = b.refs.find((r) => page.lines[r.i].f !== PHOTO_PY && page.lines[r.i].f !== PHOTO_CELL) ?? b.refs[0];
    if (!first) pictures.push(label);
    else if (!head.has(first.i)) head.set(first.i, label);
  }
  // 按格本身分行(拼音行是照格高往上推的,格高不一样,拿它比会串行)。拍斜了一行越往边上越低,只跟这一行里左右离它最近的那格比,
  // 上下重叠过一半就接进来:2026-12-06 一张斜照片,拿整行任一格比,第三行的格接到了第二行最左边那格上
  const rows: { y: number; boxes: number[][]; cells: { x: number; s: string; i: number[] }[] }[] = [];
  page.lines.forEach((l, i) => {
    if (l.f !== PHOTO_PY) return;
    const w = page.lines[i + 1]?.f === PHOTO_CELL ? page.lines[i + 1] : null;
    const box = [l.x1, l.y2, l.x2, l.y2 + l.y2 - l.y1];
    const cell = { x: l.x1, s: `${spacedText(l)}(${w?.text ?? ' '})`, i: w ? [i, i + 1] : [i] };
    const mid = (b: readonly number[]): number => (b[0] + b[2]) / 2;
    const row = rows.find((r) => sameRow(r.boxes.reduce((a, b) => (Math.abs(mid(b) - mid(box)) < Math.abs(mid(a) - mid(box)) ? b : a)), box));
    if (row) { row.cells.push(cell); row.boxes.push(box); row.y = Math.min(row.y, l.y1); }
    else rows.push({ y: l.y1, boxes: [box], cells: [cell] });
  });
  rows.sort((a, b) => a.y - b.y);
  const rowText = (r: (typeof rows)[number]): string => {
    const label = r.cells.flatMap((c) => c.i).map((i) => head.get(i)).find(Boolean);
    return (label ? `${label} ` : '') + [...r.cells].sort((a, b) => a.x - b.x).map((c) => c.s).join('　');
  };
  const out: string[] = [];
  page.lines.forEach((l, i) => {
    if (l.f === PHOTO_ITEM || l.f === PHOTO_PY || l.f === PHOTO_CELL) return;
    while (rows.length && rows[0].y < l.y1) out.push(rowText(rows.shift()!));
    out.push(head.has(i) ? `${head.get(i)} ${l.text}` : l.text);
  });
  return [...out, ...rows.map(rowText), ...pictures];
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
