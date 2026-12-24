/**
 * 课本:vault 里的教材 PDF 做页。一课的几页竖着排成一长条,屏幕是看它的一扇窗:
 * 老师说看哪里(`[[看 第 6–7 段]]`、`[[看 日积月累]]`、`[[看 小鸟回答说]]`),应用照课本的索引算出那一块在哪、窗移过去;孩子用手指拖、点两下放大,Apple Pencil 写画。
 * 字的位置来自 PDF 的文字层(src/memory/textbook-index.ts),不认图:圈字、遮拼音、盖字、点字都照它找,不用老师估坐标。
 *
 * 场景坐标:一页的宽是 1000,高 = 1000 × 页的高宽比;几页从上往下排。每页底下没有字的那一条裁掉(bookCut:教育平台盖的「仅供个人学习使用」就印在那里),
 * 页和页直接连着(没裁的页之间空 BOOK_GAP)。老师的记号、孩子的笔画、窗都在这套坐标里,所以窗怎么动,孩子画在第 55 页上的那一笔都还在那里。
 * 这个文件是纯函数:服务端和舞台共用索引(BookPage)与分块,用 bookRing 从一笔里找孩子指的块、字或图。
 * 老师的动作落到页上在 src/board/lesson-fit.ts;这里只有课本的几何。
 */

import { bodySize, bookChrome, guidePracticeRows, guideStarts, movingSteps, sharingSteps, splitBookWords, spacedText, walkZones, withPinyin, type BookLayout, type BookLesson, type BookLine, type BookPage, type Zone, type ZonePage, type ZoneRegion, type ZoneTeacher } from '../../schema/index.ts';
import { boundsOfPoints, insidePolygon } from '../geometry.ts';
import { PHOTO_ITEM } from './photo.ts';
import { BOOK_W, bookPageHeight } from './book-size.ts';

export { BOOK_W };
/** 页和页之间空多少(没裁页底的;裁了的直接连着) */
export const BOOK_GAP = 30;

/** 课件的原页号不连续时，空出写「跳过第几页」的位置。 */
export function courseSheets(pages: readonly { n: number; w: number; h: number }[]) {
  return bookSheets(pages, undefined, 0, pages.map((p, i) => !i ? 0 : p.n === pages[i - 1].n + 1 ? BOOK_GAP : 64));
}
/** 没量过高宽比时取的数:16 开的课本(人教版 521.6 × 737 pt) */
export const BOOK_ASPECT = 1.413;
/** 刚进来、还没定哪一课时板上铺的那几页 */
export const BOOK_TOC = '目录';
/** 常规单课的页数和底图预算。数学长单元需要连续铺到整理复习，页码解析也要接受同一范围。 */
export const BOOK_STANDARD_PAGES = 13;
export const BOOK_MAX_PAGES = 20;

type Box = [number, number, number, number];

/** 一页在场景里的位置:top 是页顶,s 是 PDF 的点到场景坐标的倍数 */
export interface BookSheet { n: number; top: number; s: number; height: number }

/**
 * 几页从上往下排(页的宽高比照各页自己的;只给页号时都按 aspect);cut 是每页底下裁掉多少(场景坐标),裁了页和页就直接连着。
 * gaps = 每页上面空多少(第一页上面的也算;作业本照天、周分开,src/board/lesson.ts 的 photoGaps);不给就是第一页贴顶、之后空 BOOK_GAP
 */
export function bookSheets(pages: readonly { n: number; w?: number; h?: number }[], aspect = BOOK_ASPECT, cut = 0, gaps?: readonly number[], origin = 0): BookSheet[] {
  let top = origin;
  return pages.map((p, i) => {
    const s = p.w ? BOOK_W / p.w : 1;
    const full = p.w && p.h ? (BOOK_W * p.h) / p.w : BOOK_W * aspect;
    const height = bookPageHeight(BOOK_W, full, cut);
    top += gaps ? (gaps[i] ?? 0) : i && cut <= 0 ? BOOK_GAP : 0;
    const sh = { n: p.n, top, s, height };
    top += height;
    return sh;
  });
}

/** 窗中央落在哪张 PDF 原页；页缝归较近的一张，书页以外取两端。 */
export function bookPageAt(sheets: readonly BookSheet[], y: number): number | undefined {
  for (let i = 1; i < sheets.length; i++) {
    const prev = sheets[i - 1];
    if (y < (prev.top + prev.height + sheets[i].top) / 2) return prev.n;
  }
  return sheets.at(-1)?.n;
}

const cuts = new WeakMap<readonly BookPage[], number>();
/** 页底的字和页边之间留的一点(PDF 的点) */
const CUT_KEEP = 3;

/**
 * 这一册每页底下裁掉多少(场景坐标):整册里印得最低的那行字(页码)以下。给整册的页(index.pages),一册一个数,每一课都一样。
 * 国家中小学智慧教育平台下载的课本每页底边盖着一行「仅供个人学习使用」,不在文字层里(认不出来),但总在页码下面;没盖的书裁掉的只是白边。
 * 只是显示时不铺这一条,vault 里的 PDF 不改。
 */
export function bookCut(pages: readonly BookPage[]): number {
  const had = cuts.get(pages);
  if (had !== undefined) return had;
  let cut = Infinity;
  for (const p of pages) {
    if (!p.lines.length || !p.w) continue;
    const low = Math.max(...p.lines.map((l) => l.y2));
    cut = Math.min(cut, ((p.h - low - CUT_KEEP) * BOOK_W) / p.w);
  }
  const out = Number.isFinite(cut) ? Math.max(0, r1(cut)) : 0;
  cuts.set(pages, out);
  return out;
}

/** 这一长条有多高 */
export const bookHeight = (sheets: readonly BookSheet[]): number => (sheets.length ? sheets[sheets.length - 1].top + sheets[sheets.length - 1].height : 0);

const r1 = (n: number): number => Math.round(n * 10) / 10;
const union = (bs: readonly Box[]): Box | null => (bs.length ? [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))] : null);
const toScene = (sh: BookSheet, x1: number, y1: number, x2: number, y2: number): Box => [r1(x1 * sh.s), r1(sh.top + y1 * sh.s), r1(x2 * sh.s), r1(sh.top + y2 * sh.s)];
/** 分块里的千分比框 → 场景框 */
const zoneSceneBox = (p: BookPage, sh: BookSheet, b: Box): Box => toScene(sh, b[0] * (p.w / 1000), b[1] * (p.h / 1000), b[2] * (p.w / 1000), b[3] * (p.h / 1000));

/** 一行在场景里的框 */
export const lineBox = (sh: BookSheet, l: BookLine): Box => toScene(sh, l.x1, l.y1, l.x2, l.y2);
/** 照片可给逐词的上下边。课本里整列字共用左右边的竖排样字，按列内字序分格。 */
function charBox(sh: BookSheet, l: BookLine, ch: BookLine['chars'][number]): Box {
  if (ch.y1 === undefined && l.chars.length > 1 && l.y2 - l.y1 > (l.x2 - l.x1) * 1.5 &&
      l.chars.every(c => c.x1 === ch.x1 && c.x2 === ch.x2)) {
    const i = l.chars.indexOf(ch), step = (l.y2 - l.y1) / l.chars.length;
    return toScene(sh, ch.x1, l.y1 + i * step, ch.x2, l.y1 + (i + 1) * step);
  }
  return toScene(sh, ch.x1, ch.y1 ?? l.y1, ch.x2, ch.y2 ?? l.y2);
}

/**
 * 一课几页上能写的格(场景坐标):id = <PDF 第几页>.<作答区的 id>(一节课状态里 kid.cells 的键;课本的作答区 id 是「4-格3」,换协议前写的字对不上就不显示);kind、ch、m 同 BookCell(练习册照着写的字母是 model.glyph)。
 * 课本给这一课挑好的分块、练习册给它每页的块(src/chalk/kit/workbook.ts 的 workbookZones):格是作答区里能写的(write;表格的空格当填空开写字卡,打勾的小方框不开卡);
 * 不给 zones 的照页上规则认的 cells(只有比规则出的格和分块的格时用)
 */
export interface SceneCell { id: string; box: Box; kind: 'model' | 'trace' | 'empty' | 'blank'; ch?: string; m?: string }
export function bookCellsOf(pages: readonly BookPage[], sheets: readonly BookSheet[], zones?: readonly ZonePage[]): SceneCell[] {
  return pages.flatMap((p) => {
    const sh = sheetOf(sheets, p.n);
    if (!sh) return [];
    if (!zones) return (p.cells ?? []).flatMap((c, i): SceneCell[] => (c.kind === 'tick' ? [] : [{ id: `${p.n}.${i}`, box: toScene(sh, c.x1, c.y1, c.x2, c.y2), kind: c.kind === 'table' ? 'blank' : c.kind, ...(c.ch ? { ch: c.ch } : {}), ...(c.m ? { m: c.m } : {}) }]));
    const zp = zones.find((x) => x.page === p.n);
    if (!zp) return [];
    const rs: ZoneRegion[] = [...(zp.regions ?? [])];
    walkZones(zp.zones, (z) => { rs.push(...(z.regions ?? [])); });
    const writes = rs.filter((r) => r.kind === 'write');
    // 照这一页的第几格排(作答区 id 是「4-格3」、练习册的是「3」):写字卡挪到下一格照这个先后
    const nth = (id: string): number => Number(/(?:^|格)(\d+)$/.exec(id)?.[1] ?? NaN);
    if (writes.every((r) => !Number.isNaN(nth(r.id)))) writes.sort((a, b) => nth(a.id) - nth(b.id));
    const kx = p.w / 1000, ky = p.h / 1000;
    return writes.map((r): SceneCell => ({ id: `${p.n}.${r.id}`, box: toScene(sh, r.box[0] * kx, r.box[1] * ky, r.box[2] * kx, r.box[3] * ky), kind: r.cell && r.cell !== 'table' ? r.cell : r.tian ? 'empty' : 'blank', ...(r.ch ? { ch: r.ch } : {}), ...(r.m ?? r.model?.glyph ? { m: r.m ?? r.model!.glyph } : {}) }));
  });
}

// ——— 找一课 ———

// 课名前的编号要隔开才去掉(「11 坐井观天」「第11课」「1.乘法的初步认识」);「6的乘法口诀」的 6 是课名的一部分
const bare = (s: string): string => s.trim().replace(/^[《「]?第?\s*\d{1,2}\s*(?:课|[.．、]|\s)\s*/, '').replace(/[《》「」""“”\s·.。,,、::]/g, '');

/**
 * 课名(「坐井观天」「11 坐井观天」「《语文园地八》」)→ 目录里的一项;认不出 = null。先找一模一样的,再找包含的(短的那个在长的里)。
 * 同名的课可按编号、单元或印刷页指定。省掉这些限定时取第一处。
 */
export function findLesson(lessons: readonly BookLesson[], name: string): BookLesson | null {
  const q = bare(name);
  if (!q) return null;
  // 同系列可以有 Unit 1 和 Unit 10，先完整比单元号。只给英文题名时忽略大小写。
  const unitName = name.replace(/[《》「」“”\s]/g, '');
  const ordinal = /^第([一二三四五六七八九十]+)单元$/.exec(unitName)?.[1];
  const number = ordinal ? ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'].indexOf(ordinal) : -1;
  const unitNumber = /^(?:unit|u)(\d+)$/i.exec(q)?.[1] ?? /^第(\d+)单元$/.exec(unitName)?.[1] ?? (number > 0 ? String(number) : undefined);
  if (unitNumber || /[a-z]/i.test(q)) {
    const englishTitle = (s: string) => bare(s).toLowerCase().replace(/[!?！？]/g, '');
    const text = englishTitle(q);
    const match = lessons.find(l => {
      const entry = /^Unit\s+(\d+)\b(.*)$/i.exec(l.title);
      if (!entry) return false;
      if (unitNumber) return entry[1] === unitNumber;
      return englishTitle(l.title) === text || englishTitle(entry[2]) === text;
    });
    if (match || (unitNumber && lessons.some(l => /^Unit\s+\d+/i.test(l.title)))) return match ?? null;
  }
  const same = lessons.filter((l) => bare(l.title) === q);
  const no = /^[《「]?第?\s*(\d{1,2})\s*(?:课|[.．、]|\s)/.exec(name.trim())?.[1];
  if (same.length) return same.find((l) => no !== undefined && l.no === no) ?? same[0];
  const named = lessons.find((l) => bare(lessonName(lessons, l)) === q);
  if (named) return named;
  const unit = /^第([一二三四五六七八九\d])单元的?(.+)$/.exec(q);
  if (unit) {
    const ord = (c: string) => /\d/.test(c) ? '〇一二三四五六七八九'[Number(c)] : c;
    return lessons.find((l) => l.unit?.startsWith(`第${ord(unit[1])}单元`) && (bare(l.title) === unit[2] || (unit[2] === '语文园地' && /^语文园地[一二三四五六七八九]$/.test(l.title)))) ?? null;
  }
  return lessons.find((l) => bare(l.title).includes(q) || (q.length >= 2 && q.includes(bare(l.title)) && bare(l.title).length >= 2)) ?? null;
}

// 一上目录的音节间是排版空隙。界面沿用纸上的分隔，保存的目录键仍用原题名。
const phonicsTitles = new Map([
  'a o e', 'i u ü', 'b p m f', 'd t n l', 'g k h', 'j q x', 'z c s', 'zh ch sh r', 'y w',
  'ai ei ui', 'ao ou iu', 'ie üe er', 'an en in un ün', 'ang eng ing ong',
].map(title => [title.replaceAll(' ', ''), title]));

/** 页上和板的日志里用的课名。同名先用课号，再用单元，最后用印刷页区分。 */
export function lessonName(lessons: readonly BookLesson[], l: BookLesson): string {
  const title = l.unit?.includes('汉语拼音') ? phonicsTitles.get(l.title) ?? l.title : l.title;
  const same = lessons.filter((x) => x.title === l.title);
  if (same.length < 2) return title;
  if (l.no && /^\d+$/.test(l.no) && same.filter((x) => x.no === l.no).length === 1) return `${l.no} ${title}`;
  if (l.unit && same.filter((x) => x.unit === l.unit).length === 1) return `${l.unit} ${title}`;
  return `${title}（第${l.from}页）`;
}

// ——— 一课的结构:读分块 ———

/**
 * 一课里的一块:标题、一段(no 从 1 起)、一个栏目(section,head 是栏目名)、别的(认字栏、写字栏、课后题、注释)。
 * 数学:例题(example,no 是例几)、栏目(做一做、练一练)下面的一道题(problem,no 是题号,head 是哪个栏目);科学:栏目下面的段和别的字记着 head。
 * 课本、练习册的块从分块读回来(zoneBlocks;练习册的块都带 area);照片的题由 ./photo.ts 换成同样的块(带 area)
 */
export interface BookBlock {
  /** 英语分块和数学小题可用单独的念法描述图标、数字和符号。 */
  say?: string;
  guide?: { id: string; script: NonNullable<Zone['explanation']> };
  /** group 可包含成组的材料行，也可只包住小块或作答区。 */
  kind: 'title' | 'para' | 'section' | 'other' | 'example' | 'problem' | 'group' | 'bubble' | 'note' | 'figure' | 'sub' | 'table';
  role?: Zone['role'];
  no?: number;
  head?: string;
  text: string;
  /** 哪几行:页号 + 那一页的第几行 */
  refs: { n: number; i: number }[];
  /** 数学点读专用的分组。保留原 refs，讲稿、点题与书写仍用原块。 */
  mathRead?: { refs: BookBlock['refs']; say?: string }[];
  /** 朗读一题时，题干后面接精修稿列出的材料行。 */
  readGroups?: { rows: BookBlock['refs']; kind?: Zone['kind']; role?: Zone['role'] }[];
  /** 这一块自己的框(页的坐标,PDF 的点):照片上认出的题框住整道题(题里的图、要填的空也在里面),比框里那几行的并集大;没有就照 refs 算 */
  area?: { n: number; box: Box };
  /** 老师和孩子怎么叫它(分块的 label:「例 2」「练一练第 3 题」);老师 [[看 …]] 先照它找 */
  label?: string;
  /** 套在它里面的块有几个(分块读回来的,照先后紧跟在它后面):「看」一块连着它里面的 */
  kids?: number;
  /** 套着它的那一块的叫法:一课里好几处「7×2」,老师写「练一练第 1 题的 7×2」 */
  parent?: string;
  /** 只给老师的话(分块的 teacher:练什么、卡住怎么引、答案);答案引的作答区照 regions 换成名字 */
  teacher?: ZoneTeacher;
  /** 这一块的作答区:id 和名字(几页上的合起来) */
  regions?: { id: string; label: string }[];
  /** 这一块里能指的东西:id 和是什么(连线的答案照它换成名字) */
  objects?: { id: string; label: string }[];
}

const linePm = (p: BookPage, l: BookLine): Box => [(l.x1 / p.w) * 1000, (l.y1 / p.h) * 1000, (l.x2 / p.w) * 1000, (l.y2 / p.h) * 1000];
/** 两个框有多重合(交 / 并);没有面积的(取出来宽是 0 的乱码行)四边都差不到 0.2 千分就算对上 */
const iou = (a: Box, b: Box): number => {
  const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const i = w * h, u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i;
  if (u > 1e-6) return i / u;
  return a.every((v, k) => Math.abs(v - b[k]) <= 0.2) ? 0.99 : 0;
};

/**
 * 一课的块(给老师看的段、栏目、题,点读的段):照这一课挑好的分块(schema 的 pickZones)读回来。
 * 块的行:写了 rows 的照框对上这一页没被占的行里重合最多的那行(重合一半以上);没写 rows 的,框里没被占的行归框住它中心的最里面那块。
 * 跨页的同一块(下一页那一截写 cont;练习册的两页上同一个 id)连成一块,照先出现的先后;栏目下面的小块记着栏目名(head);一行字都没有的块(表格、插图、一组口诀)成 group 块,只带叫法和框;
 * 小块照先后紧跟在它外面那块后面,kids 是有几个。
 * 字照行重拼,和规则分块时一样(src/memory/textbook-zones-rules.ts):段的行直接连,别的用空格隔开,语文的栏目、别的字带读音,例题去掉开头的例题号。
 * opts(练习册用):area = 每块都带自己的框(题框住题里的图和格,「看 第 3 题」照框不照行);skip = 不归给哪块的行(练习册挑出的字词那几行,和正文重了)
 */
export function zoneBlocks(pages: readonly BookPage[], zones: readonly ZonePage[], layout: BookLayout = 'prose', opts: { area?: boolean; skip?: (l: BookLine) => boolean; onBlock?: (index: number, id: string) => void } = {}): BookBlock[] {
  interface Node { z: Zone; refs: { n: number; i: number }[]; kids: Node[]; parent: Node | null; regions: { id: string; label: string }[]; objects: { id: string; label: string }[]; teacher?: ZoneTeacher }
  const byId = new Map<string, Node>();
  const top: Node[] = [];
  for (const p of pages) {
    const zp = zones.find((x) => x.page === p.n);
    if (!zp) continue;
    const taken = new Set<number>();
    const loose: { node: Node; z: Zone; depth: number }[] = [];
    const visit = (zs: readonly Zone[], parent: Node | null, depth: number): void => {
      for (const z of zs) {
        // 接着上一页的那一截(cont)连到那一块上;练习册跨页的同一题两页上用同一个 id,也连
        let node = byId.get(z.cont ?? z.id) ?? byId.get(z.id);
        if (!node) {
          node = { z, refs: [], kids: [], parent, regions: [], objects: [] };
          (parent ? parent.kids : top).push(node);
        }
        byId.set(z.id, node);
        for (const r of z.regions ?? []) node.regions.push({ id: r.id, label: r.label });
        for (const o of z.objects ?? []) node.objects.push({ id: o.id, label: o.label });
        // 逐法和逐问备课只在选准题目时取，不随普通的整页上下文带进别的小问。
        if (!node.teacher && z.teacher) {
          const { prep: _prep, teaching: _teaching, ...teacher } = z.teacher;
          if (teacher.goal || teacher.hint || teacher.note || teacher.answers?.length) node.teacher = teacher;
        }
        if (z.rows) {
          for (const row of z.rows) {
            let best = -1, score = 0.5;
            p.lines.forEach((l, i) => { if (!taken.has(i)) { const s = iou(row, linePm(p, l)); if (s > score) { score = s; best = i; } } });
            if (best >= 0) { taken.add(best); node.refs.push({ n: p.n, i: best }); }
          }
        } else loose.push({ node, z, depth });
        if (z.children) visit(z.children, node, depth + 1);
      }
    };
    visit(zp.zones, null, 0);
    if (loose.length) {
      p.lines.forEach((l, i) => {
        if (taken.has(i) || bookChrome(p, l) || opts.skip?.(l)) return;
        const b = linePm(p, l), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        const host = loose.filter((x) => cx >= x.z.box[0] && cx <= x.z.box[2] && cy >= x.z.box[1] && cy <= x.z.box[3])
          .sort((a, c) => c.depth - a.depth || (a.z.box[2] - a.z.box[0]) * (a.z.box[3] - a.z.box[1]) - (c.z.box[2] - c.z.box[0]) * (c.z.box[3] - c.z.box[1]))[0];
        if (host) { taken.add(i); host.node.refs.push({ n: p.n, i }); }
      });
    }
  }
  const lineOf = (r: { n: number; i: number }): BookLine | undefined => pages.find((p) => p.n === r.n)?.lines[r.i];
  // 没有字行的块(表格、插图、一组口诀)记它在头一页的框(PDF 的点),照叫法找得到
  const firstBox = (z: Zone): { n: number; box: Box } | undefined => {
    for (const zp of zones) {
      const p = pages.find((x) => x.n === zp.page);
      let hit: Zone | undefined;
      walkZones(zp.zones, (y) => { if (!hit && y.id === z.id) hit = y; });
      if (p && hit) return { n: p.n, box: [(hit.box[0] * p.w) / 1000, (hit.box[1] * p.h) / 1000, (hit.box[2] * p.w) / 1000, (hit.box[3] * p.h) / 1000] };
    }
    return undefined;
  };
  const out: BookBlock[] = [];
  const materialGroups = (node: Node): NonNullable<BookBlock['readGroups']> =>
    ['note', 'figure', 'table', 'bubble'].includes(node.z.kind) || node.z.role === 'models' ? [] :
      [...(node.refs.length ? [{ rows: node.refs, kind: node.z.kind, role: node.z.role }] : []), ...node.kids.flatMap(materialGroups)];
  const walk = (ns: readonly Node[]): void => {
    for (const node of ns) {
      const at = out.length;
      opts.onBlock?.(at, node.z.id);
      const more = { ...((layout === 'english' || (layout === 'math' && node.z.kind === 'sub')) && node.z.say ? { say: node.z.say } : {}), ...(node.z.explanation ? { guide: { id: node.z.id, script: node.z.explanation } } : {}), ...(node.z.role ? { role: node.z.role } : {}), ...(node.parent ? { parent: node.parent.z.label } : {}), ...(node.teacher ? { teacher: node.teacher } : {}), ...(node.regions.length ? { regions: node.regions } : {}), ...(node.objects.length ? { objects: node.objects } : {}) };
      if (node.refs.length) { const area = opts.area || node.z.explanation ? firstBox(node.z) : undefined; out.push({ ...zoneBlock(node.z, node.refs.map(lineOf).filter((l): l is BookLine => Boolean(l)), node.parent?.z ?? null, layout), refs: node.refs, ...(area ? { area } : {}), ...more }); }
      else { const area = firstBox(node.z); out.push({ kind: 'group', text: '', refs: [], label: node.z.label, ...(node.parent?.z.kind === 'column' ? { head: node.parent.z.label } : {}), ...(area ? { area } : {}), ...more }); }
      walk(node.kids);
      if (out.length - at > 1) out[at].kids = out.length - at - 1;
      if (node.z.role === 'exercise' && node.kids.length) out[at].readGroups = materialGroups(node);
      if (layout === 'math' && node.z.mathRead) {
        const nodes = [node];
        const collect = (child: Node) => { nodes.push(child); child.kids.forEach(collect); };
        if (node.z.kind === 'figure' || node.z.kind === 'table') node.kids.forEach(collect);
        // 任一行没在原页上对齐都退回普通读法，防止索引平移后把数字配给相邻列。
        const refs = nodes.flatMap(n => n.refs);
        if (nodes.every(n => n.refs.length === n.z.rows?.length) &&
            node.z.mathRead.every(g => g.rows.every(k => refs[k]))) {
          out[at].mathRead = node.z.mathRead.map(({ rows, say }) => ({ refs: rows.map(k => refs[k]), ...(say ? { say } : {}) }));
        }
      }
    }
  };
  walk(top);
  return out;
}

/** 一块读回来是哪种、第几、在哪个栏目下、字(照 lines 重拼) */
function zoneBlock(z: Zone, lines: readonly BookLine[], parent: Zone | null, layout: BookLayout): Omit<BookBlock, 'refs'> {
  return { ...zoneKind(z, lines, parent, layout), label: z.label };
}

function zoneKind(z: Zone, lines: readonly BookLine[], parent: Zone | null, layout: BookLayout): Omit<BookBlock, 'refs'> {
  const num = (re: RegExp): number | undefined => { const m = re.exec(z.label.replace(/\s/g, '')); return m ? Number(m[1]) : undefined; };
  const col = parent?.kind === 'column' ? parent.label : undefined;
  const join = (ls: readonly BookLine[], f: (l: BookLine) => string = (l) => spacedText(l)): string => ls.map(f).filter(Boolean).join(' ');
  const voiced = (l: BookLine): string => (layout === 'prose' ? withPinyin(l) : spacedText(l));
  if (z.kind === 'group') return { kind: 'group', text: join(lines, voiced) };
  if (z.kind === 'para') {
    const no = num(/第(\d+)(?:自然段|段|节|句)/) ?? (parent?.role === 'poem' ? 1 : undefined);
    const text = lines.map((l) => l.text).join('');
    return { kind: 'para', ...(no !== undefined ? { no } : {}), ...(col ? { head: col } : {}), text: parent?.role === 'poem' ? text.replace(/\.(?=[。，！？])|(?<=[。，！？])\./g, '') : text };
  }
  if (z.kind === 'title') return { kind: 'title', text: join(lines) };
  if (z.kind === 'column') return { kind: 'section', head: z.label, text: join(lines.slice(1), voiced) };
  if (z.kind === 'example') {
    const no = num(/例(\d+)/);
    const first = lines[0] ? spacedText({ chars: lines[0].chars.slice(String(no ?? '').length) }) : '';
    return { kind: 'example', ...(no !== undefined ? { no } : {}), text: [first, ...lines.slice(1).map((l) => spacedText(l))].filter(Boolean).join(' ') };
  }
  if (z.kind === 'problem') {
    const m = /^(.*?)第(\d+)题$/.exec(z.label.replace(/\s/g, ''));
    const head = col ?? (m?.[1] || undefined);
    // 规则出的题第一行是单独的题号;别的(编程助手量的、练习册的)第一行就是题面
    const body = lines[0] && /^\d{1,2}[.．、]?$/.test(lines[0].text.trim()) ? lines.slice(1) : lines;
    return { kind: 'problem', ...(m ? { no: Number(m[2]) } : {}), ...(head ? { head } : {}), text: join(body) };
  }
  return { kind: z.kind, ...(col ? { head: col } : {}), text: join(lines, voiced) };
}

// ——— 点读课文 ———

/**
 * 一段话切成一截一截(点读时正在读的那一截铺底色):句末(。！？…；)和停顿(，、：)后面切开,紧跟的引号、括号跟着前一截;不管长短,一个停顿一截。
 * 半角的逗号、冒号不切(数里有:1,000、8:30)。空白都去掉(PDF 的文字层里一行里偶尔有空格)
 */
export function readSentences(text: string): string[] {
  const cs = Array.from(text.replace(/\s+/g, ''));
  const out: string[] = [];
  let cur = '';
  for (let i = 0; i < cs.length; i++) {
    cur += cs[i];
    if (!/[。！？!?…；;，、：]/.test(cs[i])) continue;
    while (i + 1 < cs.length && /[。！？!?…”’」』)）]/.test(cs[i + 1])) cur += cs[++i];
    out.push(cur);
    cur = '';
  }
  if (cur) out.push(cur);
  return out;
}

/** 正文里的标点没有独立的语音起点。引号后的逗号、图形之间的顿号随上句高亮，段首的省略号跟着后文。 */
function proseSentences(text: string): string[] {
  const out: string[] = [];
  let prefix = '';
  for (const sent of readSentences(text)) {
    if (/^[\p{P}\p{S}]+$/u.test(sent)) {
      if (out.length) out[out.length - 1] += sent;
      else prefix += sent;
    } else {
      out.push(prefix + sent);
      prefix = '';
    }
  }
  return out;
}

/** 标题里的课名:去掉课号和略读课的星号(「5 秋天的信」「*8 古诗二首」「第1课认识空气」→ 课名) */
const titleSay = (t: string): string => t.replace(/^[\s*＊]*(?:第\s*\d{1,2}\s*课|\d{1,2})[\s.．、]*/, '').replace(/\s+/g, '');

/**
 * 一课里点读的几块(语文课文,docs/dev/课本.md):标题(no 0)和一个个自然段(no = 第几段),每块切成一截一截(readSentences,停顿处切;sents 就是这些截);
 * 标题读课名,古诗再读诗题和作者(标题下面同一页、字不太小的那几行:「登鹳雀楼」「[唐]王之涣」);
 * 一行一段的诗(识字课、古诗)按节读:一节一块(同一页里空出一截、或换页就是下一节),no 是这一节第一行那段。
 * line = 这一块读的那一行(标题是字号最大的那行,段是段首那一行);rows = 这一块的字在哪几行(照读的先后;舞台照它把句对到字上)。识字表每组里的每字一截，园地标了用途的一题单独播放。
 * 服务端照它整篇合成(/api/kid/textbook/read,readLessonText、readTimes),舞台照它认孩子点中哪一截、铺正在读的那一截(bookReadParts),两边拿同一份行,所以块和截对得上。
 */
export interface ReadText {
  guide?: BookBlock['guide'];
  area?: BookBlock['area'];
  no: number;
  sents: string[];
  line: { n: number; i: number };
  rows: { n: number; i: number }[];
  label?: string;
  readings?: string[];
  /** 纸上独立印出的拼音与配音接口所用的数字标调。 */
  phonics?: Record<string, string>;
  list?: '识字表' | '写字表' | '词语表' | '汉语拼音' | '单词';
  /** 科学的一栏、英语课本的一个栏目:读到栏末停,轻点同课文(停着只读一截) */
  column?: boolean;
  /** 英文(拍的英语书,src/chalk/kit/photo.ts 的 photoReadTexts):合成时句与句空一格,单词之间逗号 */
  lang?: 'en';
  /** 读法不同于纸面时直接记录每截原行。同行多句按去空白后的字位取左闭右开区间。 */
  sentenceRows?: ReadRow[][];
}

type ReadRow = BookBlock['refs'][number] & { span?: [number, number] };

/** 英语书读完一个活动停。图上的物件保留单击念法，避免连续播放时重复读标签。 */
function englishReads(blocks: readonly BookBlock[]): ReadText[] {
  const out: ReadText[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const first = blocks[i], end = i + (first.kids ?? 0);
    const items = blocks.slice(i, end + 1).filter(b => b.refs.length && b.kind !== 'figure' &&
      b.kind !== 'note' && (b.say ?? b.text).trim());
    i = end;
    if (!items.length) continue;
    const rows = items.flatMap(b => b.refs);
    out.push({ no: out.length + 1, label: first.label || 'Activity ' + (out.length + 1), lang: 'en', column: true,
      line: rows[0], rows, sentenceRows: items.map(b => b.refs), sents: items.map(b => (b.say ?? b.text).trim()) });
  }
  return out;
}

export function bookReadTexts(pages: readonly BookPage[], blocks: readonly BookBlock[], layout: BookLayout = 'prose'): ReadText[] {
  const lineOf = (r: { n: number; i: number }): BookLine | undefined => pages.find((p) => p.n === r.n)?.lines[r.i];
  if (layout === 'math') return mathReads(lineOf, blocks);
  if (layout === 'science') return scienceReads(blocks);
  if (layout === 'english') return englishReads(blocks);
  const unit = (b: BookBlock) => b.role === 'literacy' || b.role === 'writing' || b.role === 'vocabulary' || b.role === 'exercise' || b.role === 'pinyin';
  if (blocks.some(unit)) {
    const out: ReadText[] = [];
    let from = 0;
    // 正文从题名起连读，末尾的阅读链接、资料袋仍可单独点播。园地从题目开始，保留逐题模式。
    let lastParagraph = -1;
    const appendProse = (to: number) => {
      const prose = bookReadTexts(pages, blocks.slice(from, to));
      if (!prose.length) return;
      const opening = from === 0 && prose[0].no === 0 && prose.some(t => t.no > 0);
      // 两个连续自然段中间的对照表属于原文，如《鲁滨逊漂流记》。读完表格继续下一段。
      const inserts = out.slice(lastParagraph + 1);
      const resumes = lastParagraph >= 0 && prose[0].no === out[lastParagraph].no + 1 &&
        inserts.every(t => !t.guide && !t.list && t.label);
      if (opening || resumes) {
        for (const t of inserts) {
          delete t.label;
          t.no = out[lastParagraph].no;
        }
        out.push(...prose);
        lastParagraph = out.length - 1;
      } else {
        for (const t of prose) out.push({ ...t, label: t.no ? `第${t.no}段` : t.sents[0] });
      }
    };
    blocks.forEach((b, i) => {
      if (i < from || !unit(b)) return;
      appendProse(i); from = i + 1 + (b.kids ?? 0);
      out.push(...readUnit(b, out.length));
    });
    appendProse(blocks.length);
    return out;
  }
  function readUnit(b: BookBlock, i: number): ReadText[] {
    if (b.role === 'pinyin') {
      const rows = b.refs.filter(r => lineOf(r)?.pinyin);
      if (!rows.length) return [];
      const sents = rows.map(r => lineOf(r)!.text);
      return [{ no: i + 1, label: b.label, list: '汉语拼音', sents, rows, line: rows[0], phonics: phoneticWords(sents, true) }];
    }
    if (b.role === 'exercise') {
      const groups = b.readGroups ?? [{ rows: b.refs }];
      const rows = groups.flatMap(g => g.rows);
      const sents: string[] = [];
      let prompt = '';
      for (const g of groups) {
        const lines = g.rows.map(lineOf).filter((l): l is BookLine => Boolean(l));
        if (!lines.length) continue;
        const first = lines[0].text;
        const paired = /每组.*词|多音字|注意加点的字/.test(prompt || first);
        const title = g.kind === 'title';
        const texts = lines.map(l => /^[［\[〔].+[］\]〕]/.test(l.text) ? l.text.replace(/^[［\[〔]/, '').replace(/[］\]〕]/, '，') :
          title ? l.text.replace(/^(?:—+|\d+(?=\p{Script=Han}))/u, '') :
          g.role === 'characters' ? l.chars.map(c => c.c).join('、') :
          spacedText(l, '、').replace(/[◇◆◎●○]/g, '').replace(/^、/, '').replace(/、?—+、?/g, '，').replace(/[（(]、?[）)]/g, '，'));
        const words = (t: string) => /^\p{Script=Han}{1,8}(?:、\p{Script=Han}{1,10})*$/u.test(t);
        const wordRun = texts.every(words) || (texts.length > 1 && texts.slice(1).every(words));
        const chunks = texts.map((t, j) => {
          const l = lines[j], next = lines[j + 1];
          if (l.pinyin) return t+(next?'、':'。');
          if (title || !t) return t;
          if (words(t) && (wordRun || t.includes('、') || (t.length <= 4 && next && words(texts[j + 1])))) {
            return t + (!next || (paired && (texts.length - j) % 2 === 1) ? '。' : '、');
          }
          if (next && !/[。！？；，：、]$/.test(t) && (l.z > next.z * 1.18 || /^[［\[〔]/.test(l.text) ||
            /^[◇◎]/.test(next.text) || (l.text.includes('—') && /、/.test(t) && !/[。！？]/.test(t)))) return t + '。';
          return t;
        });
        const spoken = chunks.join('').replace(/[（(][）)]/g, '，').replace(/，、|、，/g, '，').replace(/，+/g, '，');
        const cuts = readSentences(spoken).filter(t => /[\p{L}\p{N}]/u.test(t));
        if (sents.length && cuts.length && !/[。！？，、：；…”」]$/.test(sents.at(-1)!)) sents[sents.length - 1] += '。';
        sents.push(...cuts); prompt ||= first;
      }
      const spells = rows.map(lineOf).filter(l=>l?.pinyin).map(l=>l!.text);
      return rows.length && sents.length ? [{ no: b.no ?? i + 1, label: b.label, rows, line: rows[0], sents,
        ...(b.guide ? { guide: b.guide, area: b.area } : {}),
        ...(spells.length ? {phonics:phoneticWords(spells,prompt.includes('记一记'))} : {}) }] : [];
    }
    const rows = b.refs.filter(r => {
      const l = lineOf(r);
      return l && !/^语文园地/.test(l.text) && (b.role === 'vocabulary' || b.role === 'writing' || l.chars.some(c => c.py));
    });
    const list = b.role === 'vocabulary' ? '词语表' : b.role === 'writing' ? '写字表' : '识字表';
    // 写字表常只印汉字。孤立的多音字需要本课的读音:没印的借识字表同一组印的(say,lendSounds 填),借不到的字不念
    const all = rows.flatMap(r => lineOf(r)!.chars.filter(c => /^\p{Script=Han}$/u.test(c.c)));
    const chars = b.role === 'writing' ? all.filter(c => c.py ?? c.say) : all;
    const readings = b.role === 'writing' ? chars.map(c => (c.py ?? c.say)!) : b.role !== 'vocabulary' && chars.every(c => c.py) ? chars.map(c => c.py!) : undefined;
    if (b.role === 'writing' && !chars.length) return [];
    const sents = b.role === 'vocabulary' ? rows.flatMap(r => { const l = lineOf(r)!; return splitBookWords(l.chars, l.z, false); }) : chars.map(c => c.c);
    return sents.length ? [{ no: i + 1, sents, readings, list, label: b.label, line: rows[0], rows }] : [];
  }
  // 标题里正题字号最大，下方的署名跟着读。
  function readTitle(candidates: readonly BookBlock[]): ReadText[] {
    const t=candidates.find(b=>b.kind==='title' && b.refs.some(r=>/\p{Script=Han}/u.test(lineOf(r)?.text??'')));
    const rows = (t?.refs ?? []).map((r) => ({ r, l: lineOf(r) })).filter((x): x is { r: { n: number; i: number }; l: BookLine } => Boolean(x.l));
    const main = rows.filter((x) => /\p{Script=Han}/u.test(x.l.text)).sort((a, b) => b.l.z - a.l.z)[0];
    const say = main ? titleSay(main.l.text) : '';
    if (!main || !say) return [];
    const subRows = rows.filter((x) => x !== main && x.r.n === main.r.n && x.l.y1 > main.l.y1 && x.l.z >= main.l.z * 0.5 && /\p{Script=Han}/u.test(x.l.text) && !/^\d+$/.test(x.l.text.trim()));
    const sub = subRows.map((x) => x.l.text.replace(/[[\]［］〔〕【】]/g, ' ').trim().replace(/\s+/g, ','));
    return [{ no: 0, sents: [say, ...sub], line: main.r, rows: [main.r, ...subRows.map((x) => x.r)] }];
  }
  // 合篇课里保留作品之间的普通正文，读完一首才开始找下一首的题名和段。
  const firstPoem = blocks.findIndex((b) => (b.role === 'poem' || b.role === 'passage') && b.kids);
  if (firstPoem >= 0) {
    const preceding = blocks.slice(0, firstPoem), after = firstPoem + blocks[firstPoem].kids! + 1;
    const intro = preceding.some((b) => b.kind === 'para') ? bookReadTexts(pages, preceding) : readTitle(preceding);
    return [...intro, ...bookReadTexts(pages, blocks.slice(firstPoem + 1, after)), ...bookReadTexts(pages, blocks.slice(after))];
  }
  const paras = blocks.filter((b) => b.kind === 'para' && b.refs.length);
  if (!paras.length) return [];
  const out = readTitle(blocks);
  // 一行一段的诗:按节并起来
  const poem = paras.every((b) => b.refs.length === 1 && Array.from(b.text).length <= 12);
  if (poem) {
    const ys = paras.map((b) => ({ b, n: b.refs[0].n, y: lineOf(b.refs[0])?.y1 ?? 0 }));
    const gaps = ys.slice(1).flatMap((x, k) => (x.n === ys[k].n ? [x.y - ys[k].y] : [])).sort((a, b) => a - b);
    const pitch = gaps[Math.floor(gaps.length / 2)] ?? 0;
    let cur: ReadText | null = null;
    ys.forEach((x, k) => {
      const prev = ys[k - 1];
      if (!cur || !prev || prev.n !== x.n || x.y - prev.y > pitch * 1.3) { cur = { no: x.b.no ?? k + 1, sents: [], line: x.b.refs[0], rows: [] }; out.push(cur); }
      cur.sents.push(...proseSentences(x.b.text));
      cur.rows.push(...x.b.refs);
    });
    return out.filter((x) => x.sents.length);
  }
  for (const [k, b] of paras.entries()) {
    const sents = proseSentences(b.text);
    if (sents.length) out.push({ no: b.no ?? k + 1, sents, line: b.refs[0], rows: b.refs });
  }
  return out;
}

/** 舞台和单独取讲解的配音接口共用播放编号。正文的课后题没有朗读单元，
 * 只在末尾追加零截的讲解入口。句框留空，轻点和长按仍取原字，整篇合成仍用 bookReadTexts。 */
export function bookPlaybackTexts(pages: readonly BookPage[], blocks: readonly BookBlock[], layout: BookLayout = 'prose'): ReadText[] {
  const texts = bookReadTexts(pages, blocks, layout);
  if (layout === 'prose') for (const b of blocks) {
    if (!b.guide?.script.entry || b.role || !b.area) continue;
    texts.push({ guide: b.guide, area: b.area, no: b.no ?? texts.length + 1, label: b.label || b.guide.script.methods[0].name,
      line: { n: b.area.n, i: -1 }, rows: [], sents: [] });
  }
  return texts;
}

/**
 * 数学的算式、题里的空换成念法(合成照它念,页上铺色按原行和字位):6×4=□ 念「6乘4等于几」,口诀「一六得（）」念「一六得几」;
 * ÷ 除以,− 减,> 大于,别处的（）念括号,□ 方框,○ 圆圈
 * 文字层里丢了的空照位置补回(两个运算号挨着、运算号收尾)
 */
export function mathSay(text: string): string {
  const blank = '(?:□|[（(][）)])';
  return text.replace(/\s+/g, '')
    // 文字层丢了的空:两个运算号挨着、运算号收尾(9×=、8×+8)补一个方框;口诀的括号缺半边
    .replace(/(?<=[×÷+＋−])(?=[=＝×÷+＋−]|$)/g, '□').replace(/[（(]$/, '（）')
    .replace(new RegExp(`[=＝]${blank}?$`), '等于几').replace(new RegExp(`得${blank}$`), '得几')
    .replace(/个△/g, '个三角形').replace(/≈/g, '约等于').replace(/−/g, '减').replace(/(?<=[\d)）□○])[-－](?=[\d(（□○])/g, '减')
    .replace(/[×✕]/g, '乘').replace(/÷/g, '除以').replace(/[+＋]/g, '加').replace(/[=＝]/g, '等于').replace(/[>＞]/g, '大于').replace(/[<＜]/g, '小于')
    .replace(/[（(][）)]/g, '括号').replace(/□/g, '方框').replace(/[○◯]/g, '圆圈');
}

/** 题的第一行开头印着的题号(叫法里的「第 N 题」「例 N」):单独一行的整行去掉,粘在字前面的去掉 */
const dropNo = (b: BookBlock, text: string): string => {
  // 例题号照分块时一样按位数去掉(「4」后面紧跟「18袋饼干」也分得开);题号后面紧跟数的不去
  if (b.kind === 'example' && b.no !== undefined) return text.replace(new RegExp(`^\\s*(?:例\\s*)?${b.no}[.．、]?\\s*`), '');
  const n = /第\s*(\d+)\s*题$/.exec(b.label ?? '')?.[1];
  return n ? text.replace(new RegExp(`^\\s*${n}(?!\\d|[.．]\\d)[.．、]?\\s*`), '') : text;
};
/** 一截末尾没有停顿就补一个(连着合成不粘在一起):问几的补问号 */
const endStop = (t: string): string => (/[。！？!?…；;，、：:]$/.test(t) ? t : t + (/几$/.test(t) ? '？' : '。'));

/**
 * 数学点读:一道题一块(例题、做一做、练一练的一道),叫法是这一块的;只读题目:题干的行、小题和算式(sub),
 * 有 mathRead 时按指定的原行组读题干或图表条件。默认不读课题、栏目名、图里的字(group 自己的行、插图、泡泡、表格)和答案。一行里没有两个连着的汉字、也不是算式的(图上的「1只」「？支」)不读,题干折行的那一截除外;
 * 算式一个一截,照 mathSay 念;小题的叫法画着○□(文字层里丢了)就念叫法
 */
function mathReads(lineOf: (r: { n: number; i: number }) => BookLine | undefined, blocks: readonly BookBlock[]): ReadText[] {
  const skip = new Set<BookBlock['kind']>(['table', 'bubble', 'figure', 'note', 'title', 'section']);
  // 算式,和带空的一句口诀(「三六（）」「一六得（）」):一个一截
  const formula = (t: string) => (/^[\d（(□○]/.test(t) && /\d/.test(t) && /[×÷+＋−=＝]/.test(t) && !/\p{Script=Han}{2}/u.test(t)) ||
    /^[一二三四五六七八九]{2}得?(?:[（(][）)]?|□)$/u.test(t);
  const sayable = (t: string) => /\p{Script=Han}{2}|\d\p{L}*○\d/u.test(t) || formula(t);
  const out: ReadText[] = [];
  blocks.forEach((b, i) => {
    if (!b.guide && b.kind !== 'example' && b.kind !== 'problem') return;
    const segs: string[] = [], rows: BookBlock['refs'] = [], sentenceRows: ReadRow[][] = [];
    // 先在原行上切出每一句，再用念法配音。换算符、补方框都不会移动下一句的起点。
    // 分子、分母散在几行时，念的是小题名，整道小题的字行共同高亮。
    const append = (raw: string, refs: BookBlock['refs']) => {
      const text = raw.replace(/\s+/g, '');
      const spoken = endStop(mathSay(text));
      segs.push(spoken);
      const cuts = readSentences(spoken);
      const original = readSentences(text);
      const lines = refs.map(r => lineOf(r)!.text.replace(/\s+/g, ''));
      const sizes = lines.map(t => Array.from(t).length);
      const source = lines.join('');
      const first = source.indexOf(text);
      const literal = first >= 0 && cuts.length === original.length;
      let at = first > 0 ? Array.from(source.slice(0, first)).length : 0;
      rows.push(...refs);
      for (const [k, sent] of cuts.entries()) {
        const start = at;
        if (literal) at += Array.from(original[k]).length;
        if (!/[\p{L}\p{N}]/u.test(sent)) continue;
        if (!literal) { sentenceRows.push(refs); continue; }
        let offset = 0;
        const pieces: ReadRow[] = [];
        for (const [j, r] of refs.entries()) {
          const size = sizes[j];
          const a = Math.max(0, start - offset), b = Math.min(size, at - offset);
          if (a < b) pieces.push({ ...r, span: [a, b] });
          offset += size;
        }
        sentenceRows.push(pieces);
      }
    };
    let prose = '', proseRows: { n: number; i: number }[] = [];
    const flush = () => { if (prose) append(prose, proseRows); prose = ''; proseRows = []; };
    for (let j = i, end = i + (b.kids ?? 0); j <= end; j++) {
      const x = blocks[j];
      if (j > i && (x.kind === 'example' || x.kind === 'problem')) { j += x.kids ?? 0; continue; }
      if (x.mathRead) {
        flush();
        for (const { refs, say } of x.mathRead) {
          const raw = say ?? refs.map(r => {
            const text = lineOf(r)!.text;
            return j === i && r.n === b.refs[0]?.n && r.i === b.refs[0].i ? dropNo(b, text) : text;
          }).join('');
          if (raw.trim()) append(raw, refs);
        }
        if (x.kind === 'figure' || x.kind === 'table') j += x.kids ?? 0;
        continue;
      }
      if (j > i && skip.has(x.kind)) { j += x.kids ?? 0; continue; }
      if (x.kind === 'group') continue;
      const refs = x.refs.filter((r) => lineOf(r));
      if (x.kind === 'sub') {
        flush();
        // 问句后面单印的「=（）」是写算式的空,不念
        const labeled = /[○□]/.test(x.label ?? '');
        const raw = labeled ? x.label! : refs.map((r) => lineOf(r)!.text).join('').replace(/\s+/g, '').replace(/(?<=[。！？])[=＝](?:□|[（(][）)])?$/, '');
        const compact = raw.replace(/\s+/g, '');
        const spoken = x.say?.trim();
        // 数字卡片、竖式及以图代数的小题，文字层可能只剩数字或连续的运算符。
        // 只借用小题的完整念法。自动拼接的数字串、整道题的讲解都不作补读。
        const fragmented = (/^[=＝]$/.test(compact) && spoken?.endsWith('？')) || (!sayable(compact) && /\d/.test(compact)) || (/[×÷+−=]{2}/.test(compact) && /\p{Script=Han}/u.test(compact));
        if (!labeled && refs.length && fragmented && spoken && /\p{Script=Han}/u.test(spoken) && /[。！？]$/.test(spoken) && spoken !== mathSay(compact)) append(spoken, refs);
        else if (sayable(compact)) append(raw, refs);
        continue;
      }
      // 图上一样的小字(一排「酸奶」)一块里印了好几回,不念
      const short = refs.map((r) => lineOf(r)!.text.replace(/\s+/g, '')).filter((t) => /^\p{Script=Han}{1,3}$/u.test(t));
      refs.forEach((r, k) => {
        const t = (j === i && k === 0 ? dropNo(b, lineOf(r)!.text) : lineOf(r)!.text).replace(/\s+/g, '');
        if (short.filter((u) => u === t).length > 1) return;
        // 题干折到下一行的那一截(「或“×”。」)接着读;不接着的要像句话
        if (!(sayable(t) || (prose && !/[。！？]$/.test(prose) && /\p{Script=Han}/u.test(t)))) return;
        if (formula(t)) { flush(); append(t, [r]); return; }
        prose += t; proseRows.push(r);
      });
      flush();
    }
    const sents = readSentences(segs.join('')).filter((t) => /[\p{L}\p{N}]/u.test(t));
    // 原图独占的一题或数学游戏也能点播。图中没有可朗读的字时，仍用真实页框定位。
    if (!sents.length && b.guide) sents.push(b.label ?? b.guide.script.methods[0].name);
    const line = rows[0] ?? b.refs[0] ?? (b.guide && b.area ? { n: b.area.n, i: -1 } : undefined);
    if (sents.length && line) out.push({ no: out.length + 1, label: b.label ?? `第${out.length + 1}题`, sents, rows, line, ...(sentenceRows.length === sents.length ? { sentenceRows } : {}), ...(b.guide ? { guide: b.guide, area: b.area } : {}) });
  });
  return out;
}

/**
 * 科学点读:一个栏目一块(聚焦、探索、研讨、拓展,问题与想法……;叫法是栏目名,column),读段、题、资料和科学词汇的框、安全提醒和提示,
 * 不读课题、栏目名、图注、人物说的泡泡、记录表;栏目前面的开头几段自成一块。题第一行的题号去掉。
 * 没精修的书(规则分块)图里的字、表里的字也是 other:只读栏目下面一整句的(「不要被牙签扎到。」)
 */
function scienceReads(blocks: readonly BookBlock[]): ReadText[] {
  const read = (b: BookBlock, head: string | undefined): boolean =>
    ['para', 'problem', 'example', 'sub', 'group'].includes(b.kind) || (b.kind === 'bubble' && /^(?:安全|提示)/.test(b.label ?? '')) ||
    (b.kind === 'other' && Boolean(head) && /[。！？]$/.test(b.text.trim()));
  const out: ReadText[] = [];
  const up: { end: number; head?: string; skip: boolean }[] = [];
  let cur: ReadText | null = null, at: string | undefined;
  blocks.forEach((b, i) => {
    while (up.length && up[up.length - 1].end < i) up.pop();
    const outer = up[up.length - 1], head = b.head ?? outer?.head;
    const skip = Boolean(outer?.skip) || !read(b, head);
    if (b.kids) up.push({ end: i + b.kids, head, skip: skip && b.kind !== 'section' && b.kind !== 'title' });
    if (skip) return;
    // 框的小标题(资料、安全提醒、科学词汇)单成一行,后面停一下
    const text = b.kind === 'group' || b.kind === 'bubble' ? b.text.replace(/^(\p{Script=Han}{2,4})\s+/u, '$1，') : b.text;
    const sents = readSentences(dropNo(b, text)).filter((t) => /[\p{L}\p{N}]/u.test(t));
    if (!sents.length) return;
    if (!cur || head !== at) {
      at = head;
      cur = { no: out.length + 1, label: head ?? b.label ?? `第${b.no ?? out.length + 1}段`, column: true, sents: [], rows: [], line: b.refs[0] };
      out.push(cur);
    }
    cur.sents.push(...sents); cur.rows.push(...b.refs);
  });
  return out;
}

/** 识字表一册读回来的组:叫法(课号、园地名)→ 字 → 印的读音。写字表、词语表、课文借读音用(lendSounds) */
export function literacySounds(pages: readonly BookPage[], blocks: readonly BookBlock[]): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const t of bookReadTexts(pages, blocks)) {
    if (t.list !== '识字表' || !t.readings || !t.label) continue;
    const m = (out[t.label] ??= {});
    t.sents.forEach((c, i) => { if (t.readings![i] && !m[c]) m[c] = t.readings![i]; });
  }
  return out;
}

/** 这一课在识字表里是哪一组:园地照园地名;课照「<单元的种类>第<课号>课」(单元写「第一单元·阅读」),对不上种类时课号只对上一组也算 */
export function literacyLabel(list: Readonly<Record<string, unknown>>, lesson: { title: string; unit: string | null; no: string | null }): string | null {
  if (list[lesson.title]) return lesson.title;
  if (!lesson.no) return null;
  const kind = lesson.unit?.split('·').pop() ?? '';
  const exact = `${kind}第${lesson.no}课`;
  if (kind && list[exact]) return exact;
  const ends = Object.keys(list).filter((k) => k.endsWith(`第${lesson.no}课`) || k === lesson.no);
  return ends.length === 1 ? ends[0] : null;
}

/**
 * 没印拼音的字借读音(填 BookChar 的 say,回新的页,传进来的不改):写字表、词语表的一组取识字表同一叫法那组印的;
 * 别的字先取这一课在识字表那一组(own)印的,再取这一课几页里别处印的同一个字。借不到的不填(田字格不写拼音,念的时候照合成的)
 */
export function lendSounds(pages: readonly BookPage[], blocks: readonly BookBlock[], list: Readonly<Record<string, Record<string, string>>>, own: string | null): BookPage[] {
  const printed: Record<string, string> = {};
  for (const p of pages) for (const l of p.lines) for (const c of l.chars) if (c.py && !printed[c.c]) printed[c.c] = c.py;
  const byLine = new Map<string, Record<string, string>>();
  for (const b of blocks) {
    if ((b.role !== 'writing' && b.role !== 'vocabulary') || !b.label || !list[b.label]) continue;
    for (const r of b.refs) byLine.set(`${r.n}.${r.i}`, list[b.label]);
  }
  const mine = own ? list[own] ?? {} : {};
  return pages.map((p) => ({ ...p, lines: p.lines.map((l, i) => {
    const group = byLine.get(`${p.n}.${i}`);
    if (!l.chars.some((c) => !c.py && /^\p{Script=Han}$/u.test(c.c))) return l;
    return { ...l, chars: l.chars.map((c) => {
      if (c.py || !/^\p{Script=Han}$/u.test(c.c)) return c;
      const say = group ? group[c.c] : mine[c.c] ?? printed[c.c];
      return say ? { ...c, say } : c;
    }) };
  }) }));
}

/** 点读整篇一次合成的字:一块一行(标题、一段、诗的一节),块里的句连着;服务端照它合成,照 readTimes 对回块和句 */
export const readLessonText = (texts: readonly ReadText[]): string => texts.map((x) => {
  // 同一英语活动中，完整指令后面常跟一串无标点的标签，逐项留出停顿。
  if (x.lang === 'en' && x.sentenceRows) {
    return x.sents.map((s, i) => i < x.sents.length - 1 && !/[.!?,…]$/.test(s) ? s + ',' : s).join(' ');
  }
  return x.sents.join(x.lang === 'en' ? (x.list ? ', ' : ' ') : x.list || x.readings ? '、' : x.no === 0 ? '，' : '');
}).join('\n');

/** 页上标声调的拼音转为带数字的音节。轻声用 5，ü 用 v，ɡ、ɑ 按拼音字母读。 */
export function numberedPinyin(s: string): string | null {
  const marks = ['\u0304', '\u0301', '\u030c', '\u0300'];
  let tone = 5;
  const letters = s.toLowerCase().replaceAll('ɡ', 'g').replaceAll('ɑ', 'a').normalize('NFD')
    .replace(/u\u0308/g, 'v').replace(/[\u0304\u0301\u030c\u0300]/g, (mark) => { tone = marks.indexOf(mark) + 1; return ''; });
  return /^[a-z]{1,6}$/.test(letters) ? letters + tone : null;
}

// 声母取普通话呼读音，韵母单读时取对应的零声母音节。配音接口用 v 代表 ü。
const INITIAL_SOUNDS: Record<string, string> = {
  b: 'bo', p: 'po', m: 'mo', f: 'fo', d: 'de', t: 'te', n: 'ne', l: 'le', g: 'ge', k: 'ke', h: 'he',
  j: 'ji', q: 'qi', x: 'xi', zh: 'zhi', ch: 'chi', sh: 'shi', r: 'ri', z: 'zi', c: 'ci', s: 'si', y: 'yi', w: 'wu',
};
const FINAL_SOUNDS: Record<string, string> = {
  i: 'yi', u: 'wu', v: 'yu', ie: 'ye', ve: 'yue', iu: 'you', ui: 'wei', un: 'wen', vn: 'yun', in: 'yin', ing: 'ying',
};

function phoneticWords(tokens: string[], isolated: boolean): Record<string, string> {
  const sounds: Record<string, string> = {};
  for (const token of tokens) {
    const py = numberedPinyin(token);
    if (!py) continue;
    const stem = py.slice(0, -1), tone = py.slice(-1);
    const spokenTone = tone === '5' && (isolated || stem in FINAL_SOUNDS) ? '1' : tone;
    sounds[token] = INITIAL_SOUNDS[stem] ? INITIAL_SOUNDS[stem] + '5' : (FINAL_SOUNDS[stem] ?? stem) + spokenTone;
  }
  return sounds;
}

interface ReadTurn { k: number; s: number; at: number; n: number }

/** 写字表跳过没有本课读音的字。高亮和翻页必须跳过同样的字，否则后面的字会错位。 */
const inReadRows = (x: ReadText, ch: BookLine['chars'][number]): boolean =>
  x.list !== '写字表' || (Boolean(ch.py ?? ch.say) && /^\p{Script=Han}$/u.test(ch.c));

/** 跨页的段按原书字行认出每个字在哪张纸，与声音中同一个字的起点配对。 */
function pageLetters(x: ReadText, pages: readonly BookPage[]) {
  if (!pages.length || x.rows.every((r) => r.n === x.line.n)) return null;
  const letters = x.rows.flatMap((r) => {
    const p = pages.find((pg) => pg.n === r.n);
    return p?.lines[r.i]?.chars.filter((ch) => inReadRows(x, ch) && !PUNCT.test(ch.c)).map((ch) => ({ c: ch.c, page: p })) ?? [];
  });
  let at = 0;
  return (c: string) => {
    let j = at;
    while (j < letters.length && j < at + SAY_LOOK && letters[j].c !== c) j++;
    if (letters[j]?.c !== c) return undefined;
    at = j + 1;
    return letters[j].page;
  };
}

/** 合成时给了读音的字,回来的不是字,是一段一段拼音(「[zh]」「[ǎng]」,标点照样粘在前面) */
const SOUND_PIECE = /^(\p{P}*)\[[^\]]*\]$/u;

/**
 * 整篇的声音里每一句从第几毫秒起(times[k][s]):把合成回来的字(一个字一条,标点粘在后一个字前面)连成一串,
 * 句里的字(不算标点、空白)照先后一个一个对上去,句的起点 = 对上的第一个字的起点;一个字都没对上的句照前一句。
 * 句子开头的字对不上时(页上印「1928年」,合成回来是「一九二八年」),起点往前取到对上的那个字之前最近的停顿后的第一个字,
 * 没有停顿就取上一句对完的下一个字——不然从这一句起读会跳过开头的数。
 * 给了读音的字(识字表、写字表每个字都给)回来是连着的几段拼音,时间是照段数平摊的(2026-12-06 实测:不给读音回真字和真时间,
 * 给了的只回「[j][ī]、[f][ēi]」);连着的几段(中间没标点)并成一个占位,它前面是哪个字就对哪个字:只对正好轮到的那个,
 * 停顿后的占位只给一句的头一个字(一个词整个给了读音时只回一组,不让词的第二个字吃掉下一项的那组)。
 * end = 最后一个字读完
 */
export function readTimes(texts: readonly ReadText[], words: readonly { text: string; begin_time: number; end_time: number }[], pages: readonly BookPage[] = []): { times: number[][]; end: number; turns?: ReadTurn[] } {
  // pause = 这个字前面粘着标点:一个停顿后的第一个字;sound = 给了读音的字回来的那组拼音的占位
  const chars: { c: string; t: number; pause: boolean; sound?: true }[] = [];
  let pause = false, inSound = false;
  for (const w of words) {
    const piece = SOUND_PIECE.exec(w.text);
    if (piece) {
      if (piece[1]) pause = true;
      if (!inSound || piece[1]) chars.push({ c: '', t: w.begin_time, pause, sound: true });
      pause = false; inSound = true;
      continue;
    }
    inSound = false;
    for (const c of Array.from(w.text)) {
      if (PUNCT.test(c)) { pause = true; continue; }
      chars.push({ c, t: w.begin_time, pause });
      pause = false;
    }
  }
  let at = 0, prev = 0;
  const turns: ReadTurn[] = [], sources = texts.map((x) => pageLetters(x, pages));
  const times = texts.map((x, k) => x.sents.map((sent, s) => {
    let start: number | null = null, missed = false;
    const edges: ReadTurn[] = [];
    for (const c of Array.from(sent)) {
      if (PUNCT.test(c)) continue;
      const pg = sources[k]?.(c);
      let j = at;
      const sound = chars[at]?.sound && (start === null || !chars[at].pause);
      if (!sound) while (j < chars.length && j < at + SAY_LOOK && chars[j].c !== c) j++;
      if (!sound && (j >= chars.length || chars[j].c !== c)) { if (start === null) missed = true; continue; }
      if (start === null) {
        let from = j;
        if (missed) while (from > at && !chars[from].pause) from--;
        start = chars[from].t;
      }
      if (pg && pg.n !== edges.at(-1)?.n) edges.push({ k, s, at: chars[j].t, n: pg.n });
      at = j + 1;
    }
    if (edges.length > 1) turns.push(...edges);
    prev = start ?? prev;
    return prev;
  }));
  return { times, end: words.length ? words[words.length - 1].end_time : 0, ...(turns.length ? { turns } : {}) };
}

/**
 * label 是独立播放单元的叫法;box = 这一块在场景里的范围(▶ 从窗里那一块读起照它找);
 * lang = 英文;photo = 拍的英语书上的一块:哪张照片、是那张的第几块(服务端照这张照片的文字层合成那一块)
 */
export interface ReadPartInfo {
  guide?: {
    id: string; page: number;
    /** 按主讲法的起步号查独立题面。没标的各用默认框，不跟着第一问走。 */
    practiceBoxes?: Record<number, Box>;
    methods: { id: string; name: string; topic?: string; forStep?: number; starts?: Record<number, number>; captions: string[]; moving: number[]; sharing?: number[]; clips?: Record<number, { peek?: number; hint?: number; part?: number }> }[];
  };
  label?: string; list?: ReadText['list']; column?: boolean; lang?: 'en'; photo?: { src: string; u: number }; box?: Box;
}

/** 点题、重开上次写过的小问和交题核对都用同一个场景框。 */
export function bookPracticeBox(info: ReadPartInfo | undefined, start: number): Box | undefined {
  return info?.guide?.practiceBoxes?.[start] ?? info?.box;
}

/**
 * 点读的几块摆在场景里(和服务端合成时一样,照 bookReadTexts 分,第几块第几截对得上):
 * says[s] = 第 s 截在页上的框,一行一个(从这截第一个字到最后一个字,连着头上的拼音)。孩子轻点哪一截照它认(readClauseAt),正在读的那一截舞台照它铺一层学科色
 */
export interface ReadPart { no: number; sents: string[]; says: Box[][]; info: ReadPartInfo }
export function bookReadParts(pages: readonly BookPage[], sheets: readonly BookSheet[], blocks: readonly BookBlock[], layout: BookLayout = 'prose'): ReadPart[] {
  return readPartsOf(pages, sheets, bookReadTexts(pages, blocks, layout));
}
/** 切好的几块摆进场景(课本照 bookReadTexts,拍的英语书照 photoReadTexts) */
export function readPartsOf(pages: readonly BookPage[], sheets: readonly BookSheet[], texts: readonly ReadText[]): ReadPart[] {
  return texts.map((x) => {
    const says = readSays(pages, sheets, x);
    const sheet = x.area && sheetOf(sheets, x.area.n);
    const box = x.area && sheet ? toScene(sheet, ...x.area.box) : union(says.flat());
    const script = x.guide?.script;
    let practiceBoxes: Record<number, Box> | undefined;
    if (script && (script.practiceBottom !== undefined || script.practiceRows) && box && sheet) {
      const p = pages.find(p => p.n === sheet.n);
      if (p) {
        // 千分比依完整 PDF 页高换算，不能用已裁掉页脚的 sheet.height。
        const y = (row: number) => r1(sheet.top + row * p.h * sheet.s / 1000);
        if (script.practiceRows) {
          const main = script.methods[0];
          practiceBoxes = {};
          for (const [start] of main.steps.entries()) {
            const rows = guidePracticeRows(script, main, start);
            if (rows) practiceBoxes[start] = [box[0], y(rows[0]), box[2], y(rows[1])];
          }
        }
        const bottom = script.practiceBottom !== undefined ? y(script.practiceBottom) : undefined;
        if (bottom !== undefined && bottom > box[1] && bottom < box[3]) box[3] = bottom;
      }
    }
    const guide = x.guide && { id: x.guide.id, page: x.line.n, ...(practiceBoxes ? { practiceBoxes } : {}), methods: x.guide.script.methods.map(m => ({
      starts: guideStarts(x.guide!.script, m),
      ...(m.forHit ? { forStep: x.guide!.script.methods[0].steps.findIndex(s => s.hit === m.forHit) } : {}),
      id: m.id, name: m.name, ...(m.topic ? { topic: m.topic } : {}), captions: m.steps.map(s => s.caption ?? s.say), moving: movingSteps(m),
      sharing: sharingSteps(m),
      ...(m.steps.some(s => s.hintSteps || s.partSteps) ? { clips: Object.fromEntries(m.steps.flatMap((s, i) =>
        s.hintSteps || s.partSteps ? [[i, { peek: s.peekSteps, hint: s.hintSteps, part: s.partSteps }]] : [])) } : {}),
    })) };
    return { no: x.no, sents: x.sents, says, info: { ...(guide ? { guide } : {}), ...(x.label ? { label: x.label } : {}), ...(x.list ? { list: x.list } : {}), ...(x.column ? { column: true } : {}), ...(x.lang ? { lang: x.lang } : {}), ...(box ? { box: box.map(r1) as Box } : {}) } };
  });
}

/** 语文正文的题名整行都能唤出朗读。合篇各有起点，只认正题，署名仍按截点读。
 * 同行有正文或署名时，点在那些字上优先读字。园地等整块读的栏目有 label。 */
export function readTitleAt(parts: readonly ReadPart[], x: number, y: number): number | null {
  if (x < 0 || x > BOOK_W) return null;
  const k = parts.findIndex(pt => pt.no === 0 && !pt.info.label && pt.says[0]?.some(b => y >= b[1] - 8 && y <= b[3] + 8));
  if (k < 0) return null;
  const direct = readClauseAt(parts, x, y, 0);
  return !direct || (direct.k === k && direct.s === 0) ? k : null;
}

/** 手指点中的那一截:点在截的框里(四周放宽 pad,手指点不准);几截都挨得上取离框最近的;都不在 = null */
export function readClauseAt(parts: readonly ReadPart[], x: number, y: number, pad = 8): { k: number; s: number } | null {
  let best: { k: number; s: number } | null = null, d = Infinity;
  parts.forEach((pt, k) => pt.says.forEach((boxes, s) => boxes.forEach((b) => {
    const dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]);
    if (dx > pad || dy > pad) return;
    const dd = Math.hypot(dx, dy);
    if (dd < d) { d = dd; best = { k, s }; }
  })));
  return best;
}

/** 句里的字对不上时往后找几个字(句是去了空白的段文字,标题的诗题把空格换成了逗号) */
const SAY_LOOK = 6;

/**
 * 每一句在页上的框:把这一块那几行的字连成一串,句里的字照先后一个一个对上去(对不上的字跳过,往后最多找 SAY_LOOK 个),
 * 对上的字按行并成框;一句没对上一个字 = 空(不铺)
 */
function readSays(pages: readonly BookPage[], sheets: readonly BookSheet[], x: ReadText): Box[][] {
  if (x.sentenceRows) return x.sentenceRows.map(rows => refsRows(pages, sheets, rows));
  const chars: { c: string; row: number; box: Box }[] = [];
  for (const [row, ref] of x.rows.entries()) {
    const p = pages.find((pp) => pp.n === ref.n), sh = sheetOf(sheets, ref.n), l = p?.lines[ref.i];
    if (!p || !sh || !l) continue;
    const [, y1, , y2] = lineBox(sh, l);
    const py = l.chars.some((c) => c.py);
    for (const ch of l.chars) if (inReadRows(x, ch) && !/\s/.test(ch.c)) {
      const box = charBox(sh, l, ch);
      if (py) box[1] = r1(y1 - (y2 - y1) * 0.95);
      chars.push({ c: ch.c, row, box });
    }
  }
  let at = 0;
  return x.sents.map((sent) => {
    const hit = new Map<number, Box>();
    for (const c of Array.from(sent.replace(/\s+/g, ''))) {
      let j = at;
      // 合成稿为词组加的顿号、停句用的句号都可能没印在纸上。只在当前位置取标点，
      // 往后找会越过下一个词，甚至吃掉下一整句的高亮。
      if (!PUNCT.test(c)) while (j < chars.length && j < at + SAY_LOOK && chars[j].c !== c) j++;
      if (j >= chars.length || chars[j].c !== c) continue;
      const ch = chars[j], had = hit.get(ch.row);
      hit.set(ch.row, had ? union([had, ch.box])! : ch.box);
      at = j + 1;
    }
    return [...hit.values()];
  });
}

// ——— 找东西在哪 ———

/** 页号 → 这一页在场景里的位置 */
const sheetOf = (sheets: readonly BookSheet[], n: number): BookSheet | undefined => sheets.find((s) => s.n === n);

function refsBox(pages: readonly BookPage[], sheets: readonly BookSheet[], refs: readonly { n: number; i: number }[]): Box | null {
  return union(refs.flatMap((r) => {
    const p = pages.find((x) => x.n === r.n), sh = sheetOf(sheets, r.n), l = p?.lines[r.i];
    return p && sh && l ? [lineBox(sh, l)] : [];
  }));
}

/** 那几行在场景里各自的框(照行的先后):老师「看」的那一块,舞台照它一行一行刷 */
function refsRows(pages: readonly BookPage[], sheets: readonly BookSheet[], refs: readonly ReadRow[]): Box[] {
  return refs.flatMap((r) => {
    const p = pages.find((x) => x.n === r.n), sh = sheetOf(sheets, r.n), l = p?.lines[r.i];
    if (!sh || !l) return [];
    if (!r.span) return [lineBox(sh, l)];
    const chars = l.chars.filter(ch => !/\s/.test(ch.c)).slice(...r.span);
    return [chars.length ? union(chars.map(ch => charBox(sh, l, ch)))! : lineBox(sh, l)];
  });
}

/** 一块在场景里的框:有自己的框就用它,没有照那几行 */
function blockBox(pages: readonly BookPage[], sheets: readonly BookSheet[], b: BookBlock): Box | null {
  if (b.area) { const sh = sheetOf(sheets, b.area.n); return sh ? toScene(sh, ...b.area.box) : null; }
  return refsBox(pages, sheets, b.refs);
}

const PUNCT = /[\s\p{P}\p{S}]/u;
const LATIN = /[A-Za-z]/;
/** 词内的撇号、连字符跟前后的字母一起算。 */
const wordAfter = (prev?: string, before?: string): boolean =>
  !prev || (!LATIN.test(prev) && !(/['’-]/.test(prev) && before && LATIN.test(before)));

/** 照阅读顺序找字。英文词界照印着的空格、PDF 的字距和分开的文字框。 */
function stream(pages: readonly BookPage[]) {
  return pages.flatMap((p) => p.lines.flatMap((l, i) => bookChrome(p, l) ? [] : l.chars.flatMap((ch, k) => {
    if (PUNCT.test(ch.c)) return [];
    const prev = l.chars[k - 1];
    const wordStart = wordAfter(prev?.c, l.chars[k - 2]?.c) || ch.sp === true || ch.x1 - prev.x2 > l.z * 0.2;
    return [{ c: ch.c, n: p.n, i, k, wordStart, item: l.f === PHOTO_ITEM }];
  })));
}

/**
 * 同一段原文页上有好几处时先取哪处:near 里的框按先后,哪个框里有就只在那个框里挑;都没有就全部里挑。
 * latest:页号大的在前(照片按拍的先后排,新拍的在后)。同一份作业拍了几次,印的字每张都有,
 * 2026-12-06 老师圈「主要」落在最早那张上,孩子正看着最新那张,看不到圈。
 */
export interface FindPrefer { near?: readonly Box[]; latest?: boolean }

/** 英文要对上完整词界，单词和词组都不能拼进另一个词、另一张照片或独立挑出的词条。 */
function findText(pages: readonly BookPage[], sheets: readonly BookSheet[], text: string, prefer: FindPrefer = {}) {
  const english = /[A-Za-z][\s_]+[A-Za-z]/.test(text) || (LATIN.test(text) && /^[A-Za-z0-9\s\p{P}\p{S}]+$/u.test(text));
  const q = Array.from(text).flatMap((c, i, cs) => PUNCT.test(c) ? [] : [{ c, wordStart: wordAfter(cs[i - 1], cs[i - 2]) }]);
  if (!q.length) return null;
  const s = stream(pages);
  const hits: number[] = [];
  for (let at = 0; at <= s.length - q.length; at++) {
    if (s[at].c !== q[0].c) continue;
    const last = s[at + q.length - 1];
    if ((english || prefer.latest) && last.n !== s[at].n) continue;
    if (english && s[at].item && last.i !== s[at].i) continue;
    if (!q.every((ch, k) => ch.c === s[at + k].c && (!english || !LATIN.test(ch.c) || ch.wordStart === s[at + k].wordStart))) continue;
    const next = s[at + q.length];
    if (english && LATIN.test(q[q.length - 1].c) && next && LATIN.test(next.c) && !next.wordStart) continue;
    hits.push(at);
  }
  if (!hits.length) return null;
  const boxOf = (at: number) => {
    const xs = s.slice(at, at + q.length);
    let py = false;
    const refs: { n: number; i: number }[] = [];
    const pieces: Box[] = [];
    for (const x of xs) {
      const p = pages.find((pp) => pp.n === x.n)!, sh = sheetOf(sheets, x.n)!, l = p.lines[x.i], ch = l.chars[x.k];
      const b = charBox(sh, l, ch);
      if (ch.py) py = true;
      const prev = refs.at(-1);
      if (prev?.n === x.n && prev.i === x.i) pieces[pieces.length - 1] = union([pieces[pieces.length - 1], b])!;
      else { refs.push({ n: x.n, i: x.i }); pieces.push(b); }
    }
    // 填字格两侧常是两个文字框，印在同一行就合起来；真正换行仍各画一截。
    const rows: Box[] = [];
    for (const [i, b] of pieces.entries()) {
      const last = rows.at(-1);
      if (last && refs[i - 1].n === refs[i].n && b[0] >= last[2]
        && Math.min(last[3], b[3]) - Math.max(last[1], b[1]) >= Math.max(last[3] - last[1], b[3] - b[1]) / 2) {
        rows[rows.length - 1] = union([last, b])!;
      } else rows.push(b);
    }
    return { refs, rows, py, pieces };
  };
  const found = hits.map(boxOf);
  const inside = (h: (typeof found)[number], w: Box): boolean => h.pieces.every(b => b[0] < w[2] && b[2] > w[0] && b[1] < w[3] && b[3] > w[1]);
  // 同一范围里先取单个文字框，再取同一行。表头末尾的 1 和下一格的 2 也可能拼出「12」。
  const pick = (cs: typeof found) => {
    const o = prefer.latest ? [...cs].sort((a, b) => b.refs[0].n - a.refs[0].n) : cs;
    return o.find(h => h.refs.length === 1) ?? o.find(h => h.rows.length === 1) ?? o[0];
  };
  for (const w of prefer.near ?? []) {
    const local = found.filter(h => inside(h, w));
    if (local.length) return pick(local);
  }
  return pick(found);
}

/** 一个字词在哪(圈、遮用):只要这几个字的框;跨了行只取第一行那一截 */
export function bookFind(pages: readonly BookPage[], sheets: readonly BookSheet[], text: string, prefer?: FindPrefer): Box | null {
  return findText(pages, sheets, text, prefer)?.rows[0] ?? null;
}

/**
 * 指着字的记号落在哪(圈、划、加点用):box 同 bookFind;rows = 一行一截(划一句跨行时一行一条);
 * py = 这几个字头上有没有印拼音(圈要把拼音一起圈进去,不切拼音那一行)
 */
export function bookSpot(pages: readonly BookPage[], sheets: readonly BookSheet[], text: string, prefer?: FindPrefer): { box: Box; rows: Box[]; py: boolean } | null {
  const hit = findText(pages, sheets, text, prefer);
  return hit ? { box: hit.rows[0], rows: hit.rows, py: hit.py } : null;
}

/** 一块连着它里面的那几块(kids);照片、练习册的块没有 kids,只是它自己 */
const subtree = (blocks: readonly BookBlock[], k: number): BookBlock[] => blocks.slice(k, k + 1 + (blocks[k].kids ?? 0));

/** 一串块在场景里的框与字行:有字行的照行;一行字都没有的(表格、插图)照它的框,字行在框里现挑 */
function blocksBox(pages: readonly BookPage[], sheets: readonly BookSheet[], bs: readonly BookBlock[]): { box: Box; rows: Box[] } | null {
  const refs = bs.flatMap((x) => x.refs);
  const areas = bs.flatMap((x) => (x.area && (x.kind === 'group' || bs.length === 1) ? [blockBox(pages, sheets, x)] : [])).filter((b): b is Box => b !== null);
  const box = union([...(refs.length ? [refsBox(pages, sheets, refs)].filter((b): b is Box => b !== null) : []), ...areas]);
  if (!box) return null;
  return { box, rows: refs.length ? refsRows(pages, sheets, refs) : bookRows(pages, sheets, box) };
}

const RANGE = /^第?\s*(\d{1,2})\s*(?:[-–—~～到至]\s*第?\s*(\d{1,2}))?\s*(?:自然)?段$/;
const PAGE = /^第?\s*(\d{1,3})\s*页$/;
const EXAMPLE = /^例\s*(\d{1,2})$/;
const PROBLEM = /^(做一做|练一练|试一试|整理和复习)?\s*的?\s*第?\s*(\d{1,3})\s*(?:题|小题)$/;

/**
 * 老师的「看」→ 那一块(场景坐标)与给人看的名字。认这几种写法(下面几种认不出的,先照分块的叫法 label 找,再认栏目名、原话):
 *  第 6 段 / 第 6–7 段(一课的自然段)· 第 55 页(印的页码,整页)· 栏目名(日积月累;数学的做一做、练一练连着下面的题)· 标题 / 开头 · 课本上的一句原话(取它所在的几行)
 *  数学:例 2 · 练一练第 3 题(只写「第 3 题」是这一课里第一个第 3 题)。同名的栏目、例题有几处取第一处,要别的那处写原话
 *  科学:栏目名带序号(探索与实践 2,连着这个栏目下的段、表、图里的字;只写「探索与实践」是第一个)
 * rows = 这一块的字行各自的框(一句原话是每行那一截;舞台照它刷荧光,不按框去猜——跨页的框会把中间的脚注罩进去)。
 * 认不出 = null(应用不动窗,给家长端记一行)。prefer = 一句原话页上有几处时先取哪处(FindPrefer)。
 */
export function bookTarget(pages: readonly BookPage[], sheets: readonly BookSheet[], blocks: readonly BookBlock[], what: string, prefer?: FindPrefer): { label: string; box: Box; rows: Box[] } | null {
  const q = what.trim().replace(/[「」『』《》""“”]/g, '');
  const r = RANGE.exec(q);
  if (r) {
    const a = Number(r[1]), b = Number(r[2] ?? r[1]);
    const ps = blocks.filter((x) => x.kind === 'para' && x.no! >= Math.min(a, b) && x.no! <= Math.max(a, b));
    const refs = ps.flatMap((x) => x.refs);
    const box = refsBox(pages, sheets, refs);
    return box ? { label: a === b ? `第${a}段` : `第${Math.min(a, b)}–${Math.max(a, b)}段`, box, rows: refsRows(pages, sheets, refs) } : null;
  }
  const pg = PAGE.exec(q);
  if (pg) {
    const p = pages.find((x) => x.printed === Number(pg[1])), sh = p ? sheetOf(sheets, p.n) : undefined;
    return p && sh ? { label: `第${pg[1]}页`, box: [0, r1(sh.top), BOOK_W, r1(sh.top + sh.height)], rows: refsRows(pages, sheets, p.lines.flatMap((l, i) => (bookChrome(p, l) ? [] : [{ n: p.n, i }]))) } : null;
  }
  const ex = EXAMPLE.exec(q.replace(/\s/g, ''));
  if (ex) {
    const k = blocks.findIndex((x) => x.kind === 'example' && x.no === Number(ex[1]));
    const got = k >= 0 ? blocksBox(pages, sheets, subtree(blocks, k)) : null;
    return got ? { label: `例${ex[1]}`, ...got } : null;
  }
  const pr = PROBLEM.exec(q.replace(/\s/g, ''));
  if (pr) {
    // 栏目改过叫法(「例 1 的做一做」)也认:写「做一做第 2 题」找叫法以它收尾的那个栏目下的
    const k = blocks.findIndex((x) => x.kind === 'problem' && x.no === Number(pr[2]) && (!pr[1] || x.head === pr[1] || x.head?.replace(/\s/g, '').endsWith(pr[1])));
    const b = blocks[k];
    if (!b) return null;
    // 照片、练习册的题有自己的框(题里的图、要填的空都在里面);课本的题连着它里面的小题
    const box = b.kids ? blocksBox(pages, sheets, subtree(blocks, k))?.box ?? null : blockBox(pages, sheets, b);
    return box ? { label: `${b.head ?? ''}第${pr[2]}题`, box, rows: refsRows(pages, sheets, subtree(blocks, k).flatMap((x) => x.refs)) } : null;
  }
  // 分块里的叫法一字不差(不管空格;编程助手改的「例 1 的做一做第 2 题」):栏目连着下面的小块(同下面认栏目名)
  const nq = q.replace(/\s/g, '');
  const flat = (t: string): string => t.replace(/\s/g, '');
  // 「练一练第 1 题的 7×2」:套着它的那块的叫法 + 它的叫法(小题只在同一道题里不重名)
  let byLabel = nq ? blocks.findIndex((x) => x.label !== undefined && x.parent !== undefined && [flat(x.parent + x.label), flat(`${x.parent}的${x.label}`)].includes(nq)) : -1;
  if (byLabel < 0 && nq) byLabel = blocks.findIndex((x) => x.label !== undefined && flat(x.label) === nq);
  if (byLabel >= 0) {
    const got = blocksBox(pages, sheets, subtree(blocks, byLabel));
    if (got) return { label: blocks[byLabel].label!, ...got };
  }
  if (/^(标题|题目|开头|课题)$/.test(q)) {
    const t = blocks.filter((x) => x.kind === 'title' || (x.kind === 'para' && x.no === 1));
    const refs = t.flatMap((x) => x.refs);
    const box = refsBox(pages, sheets, refs);
    return box ? { label: '开头', box, rows: refsRows(pages, sheets, refs) } : null;
  }
  // 栏目名不管空格(「探索与实践 2」「探索与实践2」)
  const sq = q.replace(/\s/g, '');
  const sec = blocks.find((x) => { const h = x.head?.replace(/\s/g, '') ?? ''; return x.kind === 'section' && (h === sq || h.includes(sq) || (sq.length >= 2 && sq.includes(h))); });
  if (sec) {
    // 数学的栏目连着下面的题;科学的连着记着这个栏目的段和别的字
    const k = blocks.indexOf(sec);
    let end = k + 1;
    if (sec.kids !== undefined) end = k + 1 + sec.kids;
    else while (end < blocks.length && (blocks[end].kind === 'problem' || (blocks[end].kind !== 'section' && blocks[end].head === sec.head))) end++;
    const refs = blocks.slice(k, end).flatMap((x) => x.refs);
    const box = refsBox(pages, sheets, refs);
    return box ? { label: sec.head!, box, rows: refsRows(pages, sheets, refs) } : null;
  }
  const hit = findText(pages, sheets, q, prefer);
  if (!hit) return null;
  return { label: q.length > 12 ? `${Array.from(q).slice(0, 12).join('')}…` : q, box: refsBox(pages, sheets, hit.refs)!, rows: hit.rows };
}

/** 能弹出来的:一到四个汉字(田字格),或一个英文单词(四线三格,最多 20 个字母) */
const HANZI = /^[\u3400-\u9fff]+$/;
const EN_WORD = /^[A-Za-z][A-Za-z'-]{0,19}$/;
export const PICK_CHARS = 4;
export const pickable = (text: string): boolean => (HANZI.test(text) && Array.from(text).length <= PICK_CHARS) || EN_WORD.test(text);
/** 这一项是英文单词(浮层是四线三格,不是田字格) */
export const pickEnglish = (text: string): boolean => EN_WORD.test(text);

/** 孩子点到的是哪个字(场景坐标的一点):落在一行里(上下各宽出两成)、离哪个字最近;英文是那个字母所在的词;别的(数字、标点)= null */
export function bookPick(pages: readonly BookPage[], sheets: readonly BookSheet[], x: number, y: number): { c: string; py?: string; box: Box } | null {
  for (const p of pages) {
    const sh = sheetOf(sheets, p.n);
    if (!sh || y < sh.top || y > sh.top + sh.height) continue;
    let best: { c: string; py?: string; box: Box; d: number } | null = null;
    for (const l of p.lines) {
      const [x1, y1, x2, y2] = lineBox(sh, l);
      const pad = (y2 - y1) * 0.2;
      if (y < y1 - pad || y > y2 + pad || x < x1 - pad || x > x2 + pad) continue;
      for (let k = 0; k < l.chars.length; k++) {
        const ch = l.chars[k];
        const han = /\p{Script=Han}/u.test(ch.c);
        if (!han && !/[A-Za-z]/.test(ch.c)) continue;
        const cx = (ch.x1 + ch.x2) / 2 * sh.s;
        const box = charBox(sh, l, ch);
        if (ch.y1 !== undefined || box[1] !== y1 || box[3] !== y2) {
          const margin = (box[3] - box[1]) * 0.2;
          if (x < box[0] - margin || x > box[2] + margin || y < box[1] - margin || y > box[3] + margin) continue;
        }
        const d = Math.abs(cx - x) + Math.abs((box[1] + box[3]) / 2 - y) * 0.5;
        if (best && d >= best.d) continue;
        if (han) { const py = ch.py ?? ch.say; best = { c: ch.c, ...(py ? { py } : {}), box, d }; continue; }
        // 英文:点中一个字母就是它所在的那个词(英语课本、英语作业的照片)
        let a = k, b = k;
        while (a > 0 && /[A-Za-z'’-]/.test(l.chars[a - 1].c)) a--;
        while (b < l.chars.length - 1 && /[A-Za-z'’-]/.test(l.chars[b + 1].c)) b++;
        const word = l.chars.slice(a, b + 1).map((c) => c.c).join('').replace(/’/g, "'").replace(/^['-]+|['-]+$/g, '');
        if (EN_WORD.test(word)) best = { c: word, box: toScene(sh, l.chars[a].x1, ch.y1 ?? l.y1, l.chars[b].x2, ch.y2 ?? l.y2), d };
      }
    }
    if (best && best.d < (best.box[2] - best.box[0]) * 1.2) { const { d: _d, ...hit } = best; return hit; }
  }
  return null;
}

/**
 * 一块(场景坐标,老师「看」的那一块)里的字行:老师的「看」没带 rows(照片的第几张、新拍的照片)时舞台照它刷荧光黄。每行只取中心落在块里的字,从第一个到最后一个连成一段;
 * 行的上下就是字的上下(拼音挂在字上,不另成行);照读的顺序(从上到下、从左到右)。没有文字层(白纸、照片还没认完)= []
 */
export function bookRows(pages: readonly BookPage[], sheets: readonly BookSheet[], box: Box): Box[] {
  const out: Box[] = [];
  for (const p of pages) {
    const sh = sheetOf(sheets, p.n);
    if (!sh) continue;
    for (const l of p.lines) {
      const [, y1, , y2] = lineBox(sh, l);
      const cy = (y1 + y2) / 2;
      if (cy < box[1] || cy > box[3]) continue;
      let a = Infinity, b = -Infinity;
      for (const ch of l.chars) {
        const x1 = ch.x1 * sh.s, x2 = ch.x2 * sh.s, cx = (x1 + x2) / 2;
        if (cx < box[0] || cx > box[2]) continue;
        a = Math.min(a, x1); b = Math.max(b, x2);
      }
      if (a < b) out.push([r1(a), y1, r1(b), y2]);
    }
  }
  return out.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
}

/**
 * 窗里看得见什么(给老师的一句):哪几页、哪几段 / 哪几个栏目;一行露出一半以上才算。
 * 练习册(labels):题外最外层的块(家庭图、一组数字、字母表)都说叫法,框露出一半以上或有一行露出就算;不然孩子停在回顾页上,老师只收到「空白处」(2026-12-06 英语册)
 */
export function bookView(pages: readonly BookPage[], sheets: readonly BookSheet[], blocks: readonly BookBlock[], box: Box, unit: '页' | '张' = '页', opts: { labels?: boolean } = {}): string {
  const seen = (refs: readonly { n: number; i: number }[], b?: BookBlock): boolean => (b?.area ? areaSeen(b.area) : false) || refs.some((r) => {
    const p = pages.find((x) => x.n === r.n), sh = sheetOf(sheets, r.n), l = p?.lines[r.i];
    if (!p || !sh || !l) return false;
    const [x1, y1, x2, y2] = lineBox(sh, l);
    const w = Math.max(0, Math.min(x2, box[2]) - Math.max(x1, box[0])), h = Math.max(0, Math.min(y2, box[3]) - Math.max(y1, box[1]));
    return w * h >= 0.5 * (x2 - x1) * (y2 - y1);
  });
  // 照片上的题:题框露出一半以上才算
  const areaSeen = (a: NonNullable<BookBlock['area']>): boolean => {
    const sh = sheetOf(sheets, a.n);
    if (!sh) return false;
    const [x1, y1, x2, y2] = toScene(sh, ...a.box);
    const w = Math.max(0, Math.min(x2, box[2]) - Math.max(x1, box[0])), h = Math.max(0, Math.min(y2, box[3]) - Math.max(y1, box[1]));
    return w * h >= 0.5 * (x2 - x1) * (y2 - y1);
  };
  const shown = sheets.filter((s) => s.top < box[3] && s.top + s.height > box[1]);
  // 照片一张一张数(第 2 张),课本照印的页码
  const printed = unit === '张' ? shown.map((s) => s.n) : [...new Set(shown.map((s) => pages.find((p) => p.n === s.n)?.printed).filter((n): n is number => typeof n === 'number'))];
  const where = printed.length ? `第 ${printed.length > 1 ? `${printed[0]}–${printed[printed.length - 1]}` : printed[0]} ${unit}` : '';
  const paras = blocks.filter((b) => b.kind === 'para' && b.no !== undefined && seen(b.refs)).map((b) => b.no!);
  // 数学:例几、栏目;栏目名没露出来、只露出下面的题,说是哪个栏目第几题。练习册的例句、段落不编号,说它的叫法
  const outer = (b: BookBlock): boolean => Boolean(opts.labels && b.label && !b.parent && b.kind !== 'problem' && b.kind !== 'section' && seen(b.refs, b));
  const named = blocks.filter((b) => ((b.kind === 'section' || b.kind === 'example' || (b.kind === 'para' && b.no === undefined)) && seen(b.refs)) || outer(b))
    .map((b) => (b.kind === 'section' ? b.head : b.no !== undefined ? `例${b.no}` : b.label)).filter((s): s is string => Boolean(s));
  const probs = new Map<string, number[]>();
  for (const b of blocks) {
    if (b.role === 'exercise' || b.role === 'vocabulary' || b.role === 'literacy' || b.role === 'writing' || b.role === 'pinyin') {
      if (b.label && seen(b.readGroups?.flatMap(g => g.rows) ?? b.refs, b)) named.push(b.label);
      continue;
    }
    if (b.kind !== 'problem' || !seen(b.refs, b) || named.includes(b.head ?? '')) continue;
    if (b.no !== undefined) probs.set(b.head ?? '', [...(probs.get(b.head ?? '') ?? []), b.no]);
    else if (b.label) named.push(b.label);
  }
  const qs = [...probs].map(([h, ns]) => `${h}第 ${ns.length > 1 ? `${ns[0]}–${ns[ns.length - 1]}` : ns[0]} 题`);
  const secs = [...new Set(named), ...qs];
  const others = blocks.filter((b) => b.kind === 'other' && seen(b.refs)).length;
  const parts = [paras.length ? `第 ${paras.length > 1 ? `${paras[0]}–${paras[paras.length - 1]}` : paras[0]} 段` : '', secs.join('、'), others && !paras.length && !secs.length ? '课文后面的部分' : ''].filter(Boolean);
  return [where, parts.join(',')].filter(Boolean).join(':') || '空白处';
}

// ——— 给老师的:窗里那几块的话、孩子落的笔归到作答区 ———

/** 一块露出来没有:它的字行露出一半以上,或没有字行的(表格、插图)框露出一半以上 */
function blockSeen(pages: readonly BookPage[], sheets: readonly BookSheet[], b: BookBlock, box: Box): boolean {
  const half = (r: Box): boolean => {
    const w = Math.max(0, Math.min(r[2], box[2]) - Math.max(r[0], box[0])), h = Math.max(0, Math.min(r[3], box[3]) - Math.max(r[1], box[1]));
    return w * h >= 0.5 * (r[2] - r[0]) * (r[3] - r[1]) && r[2] > r[0];
  };
  if (b.refs.some((r) => { const p = pages.find((x) => x.n === r.n), sh = sheetOf(sheets, r.n), l = p?.lines[r.i]; return Boolean(p && sh && l && half(lineBox(sh, l))); })) return true;
  const a = !b.refs.length && b.area ? blockBox(pages, sheets, b) : null;
  return Boolean(a && half(a));
}

/** 给老师的话最多多少字:窗里一般三五道题 */
export const TEACHER_LINES_MAX = 1600;

/**
 * 窗里那几块(boxes 是场景坐标的窗:孩子停下的地方、老师「看」的那一块)只给老师的话:练什么、卡住怎么引、答案(作答区、连线的两头换成名字)、怎么看。
 * 一块里面的小块露出来了,这一块也算;没写 teacher 的块不说(规则出的分块都没有)。上下文包 board: 的「给老师的」,每轮照窗现算;答案只在这里,孩子端拿不到
 */
export function bookTeacherLines(pages: readonly BookPage[], sheets: readonly BookSheet[], blocks: readonly BookBlock[], boxes: readonly Box[]): string[] {
  const seen = blocks.map((b) => boxes.some((box) => blockSeen(pages, sheets, b, box)));
  // 小块露出来了,套着它的那几块也算露出来
  for (let k = blocks.length - 1; k >= 0; k--) if (!seen[k] && blocks[k].kids) seen[k] = seen.slice(k + 1, k + 1 + blocks[k].kids!).some(Boolean);
  const out: string[] = [];
  let size = 0;
  for (let k = 0; k < blocks.length; k++) {
    const b = blocks[k], t = b.teacher;
    if (!seen[k] || !t || !b.label) continue;
    // 答案引的格常在小块里(例题的答案写在表格的格上)
    const name = (id: string): string => blocks.slice(k, k + 1 + (b.kids ?? 0)).flatMap((x) => x.regions ?? []).find((r) => r.id === id)?.label ?? id;
    const thing = (id: string): string => b.objects?.find((o) => o.id === id)?.label ?? id;
    const answers = (t.answers ?? []).map((a) => `${a.at.map(name).join('、')}:${[...(a.ok ? [a.ok.join(' 或 ')] : []), ...(a.links ? [a.links.map(([l, r]) => `${thing(l)}—${thing(r)}`).join('、')] : []), ...(a.note ? [a.note] : [])].join(';')}`);
    // 只有答案的小题(一个算式、一句口诀)一行说完
    const lines = !t.goal && !t.hint && !t.note
      ? [`${b.label}:答案 ${answers.join(';')}`]
      : [`${b.label}${t.goal ? `:练 ${t.goal}` : ''}`, ...(t.hint ? [`  卡住了:${t.hint}`] : []), ...answers.map((a) => `  答案 ${a}`), ...(t.note ? [`  ${t.note}`] : [])];
    const n = lines.reduce((m, x) => m + x.length + 1, 0);
    if (size + n > TEACHER_LINES_MAX) { out.push('…(窗里还有,孩子挪到那里再给)'); break; }
    out.push(...lines);
    size += n;
  }
  return out;
}

/**
 * 分块里的作答区在场景里(课本的一课、练习册的几页):id = <页>.<作答区 id>(同 bookCellsOf),名字、种类、框;圈的作答区带区里能圈的物件(名字、框、画出来的中心)。
 * 名字带上它在哪一块:作答区自己的名字里没有它那块、外面几层的叫法,就接在那块的叫法后面(「第 1 题的组数」「练一练第 3 题的填空」,小题连着题「第 2 题的写「乘」的田字格」);
 * 「例 1的表格第 2 行第 3 格」本来就带着
 */
export interface SceneRegion { id: string; label: string; kind: ZoneRegion['kind']; box: Box; objects?: { label: string; box: Box; c: [number, number] }[] }
export function bookRegions(pages: readonly BookPage[], sheets: readonly BookSheet[], zones: readonly ZonePage[]): SceneRegion[] {
  const flat = (t: string): string => t.replace(/\s/g, '');
  return pages.flatMap((p) => {
    const sh = sheetOf(sheets, p.n), zp = zones.find((x) => x.page === p.n);
    if (!sh || !zp) return [];
    const kx = p.w / 1000, ky = p.h / 1000;
    const scene = (b: Box): Box => zoneSceneBox(p, sh, b);
    const out: SceneRegion[] = (zp.regions ?? []).map((r) => ({ id: `${p.n}.${r.id}`, label: r.label, kind: r.kind, box: scene(r.box) }));
    const visit = (zs: readonly Zone[], path: readonly Zone[]): void => {
      for (const z of zs) {
        const up = [...path, z];
        // 小题同名的多(一课里好几处「7×2」):接上套着它的那块,同老师「看」的写法(bookTarget)
        const owner = z.kind === 'sub' && path.length ? `${path[path.length - 1].label}的${z.label}` : z.label;
        for (const r of z.regions ?? []) {
          const objects = (z.objects ?? []).filter((o) => o.region === r.id).map((o) => ({ label: o.label, box: scene(o.box), c: [r1(o.center[0] * kx * sh.s), r1(sh.top + o.center[1] * ky * sh.s)] as [number, number] }));
          const named = up.some((y) => flat(r.label).includes(flat(y.label)));
          out.push({ id: `${p.n}.${r.id}`, label: named ? r.label : `${owner}的${r.label}`, kind: r.kind, box: scene(r.box), ...(objects.length ? { objects } : {}) });
        }
        if (z.children) visit(z.children, up);
      }
    };
    visit(zp.zones, []);
    return out;
  });
}

/**
 * 点读一块(docs/dev/课本.md):这一课分块里写了念法(say)的块在场景里的框,孩子单击落到框住那一点的最小的一块(舞台的 zoneAt);
 * 跨页的一块两页上各一个框,id 一样
 */
export interface SayZone { id: string; label: string; box: Box; /** 里面有能点读的句子:鼠标悬着不铺底色 */ quiet?: boolean }
export function bookSayZones(pages: readonly BookPage[], sheets: readonly BookSheet[], zones: readonly ZonePage[]): SayZone[] {
  return pages.flatMap((p) => {
    const sh = sheetOf(sheets, p.n), zp = zones.find((x) => x.page === p.n);
    if (!sh || !zp) return [];
    const out: SayZone[] = [];
    walkZones(zp.zones, (z) => { if (z.say) out.push({ id: z.id, label: z.label, box: zoneSceneBox(p, sh, z.box) }); });
    return out;
  });
}

/**
 * 写了念法的块常常框着能点读的句子。鼠标从句子滑到字间的空隙，这一块的底色就亮一下又收掉，来回滑成了闪，所以这种块悬着不铺。
 * 语文的句子各自能点，空隙和课文的行间一样不出声，这种块不收，免得从头念整题。拼音课要点图听整组，照旧能点。
 */
export function tapSayZones(zones: readonly SayZone[], parts: readonly ReadPart[], layout?: BookLayout): SayZone[] {
  const rows = parts.flatMap((pt) => pt.says.flat().map((b) => ({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, own: layout === 'prose' && pt.info.list !== '汉语拼音' })));
  return zones.flatMap((z) => {
    const inside = rows.filter(({ x, y }) => x >= z.box[0] && x <= z.box[2] && y >= z.box[1] && y <= z.box[3]);
    return inside.some((r) => r.own) ? [] : [inside.length ? { ...z, quiet: true } : z];
  });
}

/** 框住 (x, y) 的块里最小的那个(最里面的小块);没有 = null */
export function sayZoneAt(zones: readonly SayZone[], x: number, y: number): SayZone | null {
  let best: SayZone | null = null, area = Infinity;
  for (const z of zones) {
    if (x < z.box[0] || x > z.box[2] || y < z.box[1] || y > z.box[3]) continue;
    const a = (z.box[2] - z.box[0]) * (z.box[3] - z.box[1]);
    if (a < area) { area = a; best = z; }
  }
  return best;
}

type Point = readonly [number, number];
type Stroke = readonly Point[];
interface RingZone extends SayZone { kind: Zone['kind']; children?: RingZone[] }
interface RingSegment { text: string; box: Box }
interface RingChar { ch: string; row: number; box: Box }
interface RingPage { zones: RingZone[]; regions: Pick<SceneRegion, 'box' | 'kind'>[]; chars: RingChar[]; charHeight: number }
interface RingLoop { poly: Stroke; box: Box }
export type BookRingResult =
  | { kind: 'open' | 'tiny' | 'answer' | 'margin' }
  | (RingLoop & { kind: 'blocks' | 'many'; zones: RingZone[] })
  | (RingLoop & { kind: 'words'; cont: RingZone; segs: RingSegment[]; text: string })
  | (RingLoop & { kind: 'figure'; cont: RingZone; text: string });

/** 孩子端或完整的分块都能用。字只取印在页上的行,练习册给点字用的词条会和正文重复。 */
export function bookRingPage(p: BookPage, sh: BookSheet, zp: ZonePage): RingPage {
  const zone = (z: Zone): RingZone => ({
    id: z.id, kind: z.kind, label: z.label, box: zoneSceneBox(p, sh, z.box),
    ...(z.children ? { children: z.children.map(zone) } : {}),
  });
  const lines = p.lines.filter((l) => l.f !== PHOTO_ITEM);
  const chars = lines.flatMap((l, row) => l.chars.filter((c) => c.c.trim()).map((c) => ({
    ch: c.c, row, box: charBox(sh, l, c),
  })));
  return { zones: zp.zones.map(zone), chars, regions: bookRegions([p], [sh], [zp]), charHeight: bodySize(lines) * sh.s };
}

/** 一课铺了好几张纸,取落笔那张纸的分块和文字层。 */
export function bookRingAt(pts: Stroke, pages: readonly BookPage[], sheets: readonly BookSheet[], zones: readonly ZonePage[]) {
  const first = pts[0];
  const sheet = first && sheets.find((s) => first[1] >= s.top && first[1] <= s.top + s.height);
  const page = sheet && pages.find((p) => p.n === sheet.n);
  const zp = page && zones.find((z) => z.page === page.n);
  if (!sheet || !page || !zp) return null;
  const geometry = bookRingPage(page, sheet, zp);
  const result = bookRing(pts, geometry);
  // 在一排字或图上圈着问时，沿用题边点播的选组框。圈住整题或跨组就留给孩子选。
  const topics: { zone: string; topic: string }[] = [];
  if ('cont' in result) {
    let samples: Point[] | undefined;
    walkZones(zp.zones, z => {
      const script = z.explanation;
      if (!script?.entry || (result.cont.id !== z.id && !z.children?.some(c => c.id === result.cont.id))) return;
      for (const topic of new Set(script.methods.map(m => m.topic))) {
        const target = topic && script.targets?.[topic]?.[0];
        if (!target) continue;
        const box = zoneSceneBox(page, sheet, target);
        samples ??= ringSamples(result);
        if (pointShare(samples, p => inBox(box, p)) >= CONTAINER_SHARE) topics.push({ zone: z.id, topic });
      }
    });
  }
  return { result, charHeight: geometry.charHeight, topics };
}

// 合拢、取样和覆盖的数照「圈着问」设计稿里能画的样张。长度都是场景坐标。
const LOOP_MIN_POINTS = 5, LOOP_MIN_SIDE = 12, LOOP_GAP_SHARE = 0.15, LOOP_MAX_GAP = 40;
const CROSS_EPSILON = 1e-9, RING_CHAR_HEIGHT = 0.8;
const ZONE_GRID = 10, RING_GRID = 30;
const ANSWER_SHARE = 0.75, WHOLE_ZONE_SHARE = 0.6, WHOLE_RING_SHARE = 0.5, CONTAINER_SHARE = 0.75, TEXT_SHARE = 0.2;
export const RING_ZONE_LIMIT = 3;

const boxArea = (b: Box): number => (b[2] - b[0]) * (b[3] - b[1]);
const inBox = (b: Box, [x, y]: Point): boolean => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const pointShare = (pts: Stroke, has: (p: Point) => boolean): number => pts.filter(has).length / pts.length;
function strokeBox(pts: Stroke): Box {
  const { minX, minY, maxX, maxY } = boundsOfPoints(pts);
  return [minX, minY, maxX, maxY];
}

function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < CROSS_EPSILON) return null;
  const dx = c[0] - a[0], dy = c[1] - a[1];
  const t = (dx * sy - dy * sx) / den, u = (dx * ry - dy * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * rx, a[1] + t * ry] : null;
}

function endsMeet(pts: Stroke, box: Box, minSide: number): boolean {
  const w = box[2] - box[0], h = box[3] - box[1];
  const first = pts[0], last = pts[pts.length - 1];
  const gap = Math.hypot(last[0] - first[0], last[1] - first[1]);
  return Math.min(w, h) >= Math.max(LOOP_MIN_SIDE, minSide) && gap <= Math.min(Math.max(w, h) * LOOP_GAP_SHARE, LOOP_MAX_GAP);
}

/** 绕整笔外框中心转满一圈时,截在起笔射线上。角度带方向,折返走过的角会抵消。 */
function sweptLoop(pts: Stroke, box: Box): Stroke | null {
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  const fx = pts[0][0] - cx, fy = pts[0][1] - cy;
  let prev = 0, turns = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const ax = a[0] - cx, ay = a[1] - cy, bx = b[0] - cx, by = b[1] - cy;
    // 穿过中心的线段没有确定的扫角。
    if (Math.abs(ax * by - ay * bx) < CROSS_EPSILON && ax * bx + ay * by <= 0) return null;
    const side = fx * by - fy * bx;
    const angle = Math.atan2(side, fx * bx + fy * by);
    // atan2 在起笔反方向从 π 跳到 -π(反着画则相反)。
    if (angle - prev < -Math.PI) turns++;
    if (angle - prev > Math.PI) turns--;
    if ((turns > 0 && angle >= 0) || (turns < 0 && angle <= 0)) {
      const before = fx * ay - fy * ax;
      const t = before / (before - side);
      return [...pts.slice(0, i), [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]];
    }
    prev = angle;
  }
  return null;
}

/** 首尾挨着用整笔,交叉收笔截在交点,扫满且圈口靠近的截在第一次转满一圈处。 */
function closedStroke(pts: Stroke, minSide: number): RingLoop | { kind: 'open' | 'tiny' } {
  if (pts.length < LOOP_MIN_POINTS) return { kind: 'open' };
  const box = strokeBox(pts), w = box[2] - box[0], h = box[3] - box[1];
  if (Math.min(w, h) < minSide) return { kind: 'tiny' };
  if (endsMeet(pts, box, minSide)) return { poly: pts, box };

  const half = Math.floor(pts.length / 2);
  for (let i = pts.length - 2; i >= half; i--) {
    for (let j = 0; j < Math.min(i - 1, half); j++) {
      const p = crossing(pts[i], pts[i + 1], pts[j], pts[j + 1]);
      if (!p) continue;
      const poly = [p, ...pts.slice(j + 1, i + 1)], b = strokeBox(poly);
      if (Math.min(b[2] - b[0], b[3] - b[1]) >= minSide) return { poly, box: b };
    }
  }
  const poly = sweptLoop(pts, box);
  if (poly) {
    const b = strokeBox(poly);
    if (endsMeet(poly, b, minSide)) return { poly, box: b };
  }
  return { kind: 'open' };
}

/** 块框按横竖等分取样量「块有多少在圈里」;圈的外框按长边定方格量「圈有多少在块里」。 */
function zoneCoverage(poly: Stroke, box: Box): number {
  let hits = 0;
  for (let i = 0; i < ZONE_GRID; i++) {
    const x = box[0] + (i + 0.5) * (box[2] - box[0]) / ZONE_GRID;
    for (let j = 0; j < ZONE_GRID; j++) {
      const y = box[1] + (j + 0.5) * (box[3] - box[1]) / ZONE_GRID;
      if (insidePolygon(poly, [x, y])) hits++;
    }
  }
  return hits / (ZONE_GRID * ZONE_GRID);
}

function ringSamples({ poly, box }: RingLoop): Point[] {
  const step = Math.max(box[2] - box[0], box[3] - box[1]) / RING_GRID;
  const out: Point[] = [];
  for (let x = box[0] + step / 2; x < box[2]; x += step) {
    for (let y = box[1] + step / 2; y < box[3]; y += step) {
      if (insidePolygon(poly, [x, y])) out.push([x, y]);
    }
  }
  return out;
}

/** 一笔指着哪块、哪行字或哪处图;老师请着用笔时调用方直接走作答。返回的框和截下的圈都在场景里。 */
export function bookRing(pts: Stroke, page: RingPage): BookRingResult {
  const loop = closedStroke(pts, page.charHeight * RING_CHAR_HEIGHT);
  if ('kind' in loop) return loop;
  const answer = page.regions.some((r) => (r.kind === 'circle' || r.kind === 'draw') && pointShare(pts, (p) => inBox(r.box, p)) >= ANSWER_SHARE);
  if (answer) return { kind: 'answer' };
  const samples = ringSamples(loop);
  if (!samples.length) return { kind: 'tiny' };

  const whole: RingZone[] = [], candidates: RingZone[] = [];
  const visit = (zone: RingZone, wholeParent: boolean): void => {
    const b = zone.box, outer = loop.box;
    let covered = wholeParent;
    if (b[2] >= outer[0] && b[3] >= outer[1] && b[0] <= outer[2] && b[1] <= outer[3]) {
      candidates.push(zone);
      if (!covered && zoneCoverage(loop.poly, b) >= WHOLE_ZONE_SHARE) {
        whole.push(zone);
        covered = true;
      }
    }
    for (const child of zone.children ?? []) visit(child, covered);
  };
  for (const zone of page.zones) visit(zone, false);
  if (whole.length && pointShare(samples, (p) => whole.some((z) => inBox(z.box, p))) >= WHOLE_RING_SHARE) {
    return { kind: whole.length > RING_ZONE_LIMIT ? 'many' : 'blocks', zones: whole, ...loop };
  }
  const cont = candidates.sort((a, b) => boxArea(a.box) - boxArea(b.box)).find((z) => pointShare(samples, (p) => inBox(z.box, p)) >= CONTAINER_SHARE);
  if (!cont) return { kind: 'margin' };
  const rows = new Map<number, RingSegment>();
  for (const { ch, row, box } of page.chars) {
    const center: Point = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    if (!inBox(loop.box, center) || !insidePolygon(loop.poly, center)) continue;
    const seg = rows.get(row);
    rows.set(row, seg ? { text: seg.text + ch, box: union([seg.box, box])! } : { text: ch, box });
  }
  const segs = [...rows.values()], text = segs.map((s) => s.text).join(' / ');
  if (segs.length && pointShare(samples, (p) => segs.some((s) => inBox(s.box, p))) >= TEXT_SHARE) {
    return { kind: 'words', cont, segs, text, ...loop };
  }
  return { kind: 'figure', cont, text, ...loop };
}

/** 指着的圈给上下文包和板的日志共用的一句话;普通的笔照旧由 bookZoneInk 说明。 */
export function bookRingLine(r: BookRingResult): string {
  switch (r.kind) {
    case 'blocks': return `圈了「${r.zones.map((z) => z.label).join('」「')}」(整块)`;
    case 'many': return `圈了一大片:「${r.zones.slice(0, RING_ZONE_LIMIT).map((z) => z.label).join('」「')}」等 ${r.zones.length} 块`;
    case 'words': return `在「${r.cont.label}」里圈了「${r.text}」`;
    case 'figure': return `在「${r.cont.label}」里圈了一块图,${r.text ? `圈里有「${r.text}」` : '圈里没有字'}(看图)`;
    default: return '';
  }
}

/**
 * 孩子在页上落的笔(场景坐标)照分块的作答区(bookRegions)说成几句:一笔七成五以上的点落在哪个作答区里(几个都框住取最小的)就归它。
 * 圈的:一圈围住了区里几个物件(压着圈线的另说),没有物件的只数圈;区里的物件不同名(英语册圈 Stella、Suzy、Simon 里的一个)说每圈围住了哪几个;
 * 画的:框里几个合拢的形状;打勾的、写的:几笔。没落在哪个作答区的数一句。
 * 合没合拢、算不算围住只是大概(2026-11-20 练习册样题上核过:每排圈一圈各围住 4 个,圈到边上的、没合拢的说拿不准),写成什么样还是看窗图。最多 8 句
 */
export function bookZoneInk(regions: readonly Pick<SceneRegion, 'label' | 'kind' | 'box' | 'objects'>[], ink: readonly (readonly (readonly [number, number])[])[]): string[] {
  type Got = { r: (typeof regions)[number]; strokes: number; rings: { in: string[]; edge: string[] }[]; shapes: number; open: number };
  const got = new Map<string, Got>();
  let loose = 0;
  for (const st of ink) {
    if (!st.length) continue;
    const hit = regions.filter((r) => pointShare(st, (p) => inBox(r.box, p)) >= ANSWER_SHARE).sort((a, b) => boxArea(a.box) - boxArea(b.box))[0];
    if (!hit) { loose++; continue; }
    const g = got.get(hit.label) ?? { r: hit, strokes: 0, rings: [], shapes: 0, open: 0 };
    got.set(hit.label, g);
    g.strokes++;
    if (hit.kind !== 'circle' && hit.kind !== 'draw') continue;
    const loop = closedStroke(st, LOOP_MIN_SIDE);
    if ('kind' in loop) { g.open++; continue; }
    if (hit.kind === 'draw') { g.shapes++; continue; }
    const ring: Got['rings'][number] = { in: [], edge: [] };
    for (const o of hit.objects ?? []) {
      const dx = (o.box[2] - o.box[0]) * 0.3, dy = (o.box[3] - o.box[1]) * 0.3;
      const points: Point[] = [o.c, [o.c[0] - dx, o.c[1]], [o.c[0] + dx, o.c[1]], [o.c[0], o.c[1] - dy], [o.c[0], o.c[1] + dy]];
      const hits = points.map((p) => insidePolygon(loop.poly, p));
      if (hits.every(Boolean)) ring.in.push(o.label); else if (hits.some(Boolean)) ring.edge.push(o.label);
    }
    g.rings.push(ring);
  }
  const out: string[] = [];
  for (const g of got.values()) {
    const at = `在「${g.r.label}」`, open = g.open ? `,还有 ${g.open} 笔没合拢` : '';
    if (g.r.kind === 'circle' && g.rings.length) {
      const names = new Set((g.r.objects ?? []).map((o) => o.label));
      const edges = [...new Set(g.rings.flatMap((x) => x.edge))];
      if (names.size > 1) {
        // 物件不同名:说每圈围住了谁,不说「几个」(只说第一个物件的名字,老师会当成圈的是它)
        const one = (x: Got['rings'][number]): string => x.in.length ? `围住 ${x.in.join('、')}` : '没围住哪个';
        const rings = g.rings.length === 1 ? `,${one(g.rings[0])}` : `:${g.rings.map((x, i) => `第 ${i + 1} 圈${one(x)}`).join(',')}`;
        out.push(`${at}圈了 ${g.rings.length} 圈${rings}${edges.length ? `(${edges.join('、')}压着圈线)` : ''}${open}`);
        continue;
      }
      const what = g.r.objects?.[0]?.label;
      const edge = g.rings.reduce((n, x) => n + x.edge.length, 0);
      out.push(`${at}圈了 ${g.rings.length} 圈${what ? `,各围住 ${g.rings.map((x) => x.in.length).join('、')} 个${what}` : ''}${edge ? `(另有 ${edge} 个压着圈线)` : ''}${open}`);
    } else if (g.r.kind === 'draw') out.push(`${at}画了 ${g.shapes} 个合拢的形状${open}`);
    else if (g.r.kind === 'tick') out.push(`${at}画了 ${g.strokes} 笔(打勾的方框)`);
    else out.push(`${at}${g.r.kind === 'write' ? '写' : '画'}了 ${g.strokes} 笔`);
  }
  if (out.length && loose) out.push(`还有 ${loose} 笔不在作答区里`);
  return out.slice(0, 8).map((x) => `${x}(写成什么样看图)`);
}

/** 「59-60」「59」→ [59, 60] */
export function bookPages(v: string | undefined): number[] {
  const m = /^(\d{1,4})(?:-(\d{1,4}))?$/.exec((v ?? '').trim());
  if (!m) return [];
  const a = Number(m[1]), b = Number(m[2] ?? m[1]);
  if (b < a || b - a >= BOOK_MAX_PAGES) return [];
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}

/** 老师要看的那一块 → 窗:四周留一点边;太小就放大到页宽的三分之一为止(字够大了),太高只取上面一页多 */
export function bookFrame(box: Box | null, sheets: readonly BookSheet[]): [number, number, number, number] {
  if (!box) {
    const first = sheets[0];
    return [0, first ? first.top : 0, BOOK_W, Math.min(first ? first.height : BOOK_W * BOOK_ASPECT, BOOK_W * 0.8)];
  }
  let [x1, y1, x2, y2] = box;
  const pad = Math.max(30, (x2 - x1) * 0.05);
  x1 -= pad; x2 += pad; y1 -= pad; y2 += pad;
  const minW = BOOK_W / 3;
  if (x2 - x1 < minW) { const cx = (x1 + x2) / 2; x1 = cx - minW / 2; x2 = cx + minW / 2; }
  if (y2 - y1 > BOOK_W * 1.25) y2 = y1 + BOOK_W * 1.25;
  return [r1(x1), r1(y1), r1(x2 - x1), r1(y2 - y1)];
}
