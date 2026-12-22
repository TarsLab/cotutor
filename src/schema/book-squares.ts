/**
 * 人教二上原图练习。书页、舞台和交题共用分组与触点，批改答案只在家庭服务核对。
 * 纸上第 4 题按栏完成，第 1、5 题按行。作答顺序与制作时为格子编号的顺序不同。
 */
import { divisionPlans } from './book-division.ts';

export const SQUARES_SOURCE = 'b7c84671803bec668a9f581185780f2295e7fca32f0ed5147854477d1aca0f98';
export const SQUARES_PAGE = 81;
export const SQUARES_ZONE = '76-1.3';
export const SQUARES_CELLS = ['76-格0', '76-格1', '76-格2'];
// 旧答卷另存的演算笔迹。仍能读取，不属于任何一空，也不参加批改。
export const SQUARES_WORK = '81.76-方格演算';
// 三图各有一层记号，提问时只取正在看的那一幅。
export const SQUARES_MARKS = SQUARES_CELLS.map((_, i) => '81.76-方格圈画' + i);
// 琴键答卷另存两块手写区。只有答句的两个数落回原书空格，圈画不参加批改。
export const PIANO_ZONE = '76-1.2';
export const PIANO_WORK = '81.76-琴键算式';
export const PIANO_MARKS = '81.76-琴键圈画';
// 同组数字共用尺寸，整句口诀和整行算式另用长格。原书格框只用来定位。
export type BlankSize = 'square' | 'wide' | 'long';
// 演算纸以旧版 1000×360 的上沿中点为锚。宽屏两侧可扩展到负横坐标，竖屏向下扩展。
export const PAPER_INK_LIMIT = 10000;
export function paperPoint(x: number, y: number): boolean {
  return Math.abs(x) <= PAPER_INK_LIMIT && y >= 0 && y <= PAPER_INK_LIMIT;
}
export type PaperVerdict = 'correct' | 'unclear' | 'retry' | 'unit' | 'equation' | 'calculation' | 'answer' | 'unavailable';
export const PAGE_FACTS: [number, number][] = [
  [7, 2], [5, 7], [6, 7], [5, 8],
  [4, 7], [7, 7], [3, 8], [8, 8],
  [7, 3], [7, 6], [8, 5], [8, 4],
];
export type PracticeQuestion = {
  page: number; starts: number[]; groups: string[][];
  // 按整行作答的题可有一个共同的看图入口。算式、花瓣等逐格跟学，卷面顺序未必是讲解顺序。
  whole?: boolean; byGroup?: boolean; order?: number[]; intro?: boolean;
  // 每个讲解入口在同一张答卷上对应的空序号，适用于一问多空或多问一空。
  fields?: number[][];
  anchor?: [number, number]; pencil?: number; extra?: boolean;
};
function rows(page: number, first: number, width: number, count = 2) {
  return Array.from({ length: count }, (_, r) => Array.from({ length: width }, (_, c) => page + '-格' + (first + r * width + c)));
}
const pairs = [0, 2, 4, 6, 8, 10];
const exercises: Record<string, PracticeQuestion> = {
  '39-1': { page: 44, anchor: [117, 158], starts: [0, 2, 4], groups: rows(39, 0, 4), whole: true, intro: true },
  '39-2': { page: 44, anchor: [117, 421], starts: [0, 2], groups: rows(39, 8, 4), whole: true },
  '39-3': { page: 44, anchor: [117, 696], starts: [0, 2, 4], groups: rows(39, 16, 5), whole: true, intro: true },
  '74-1.1': { page: 79, anchor: [109, 137], starts: pairs, groups: rows(74, 25, 6, 1), order: [0, 3, 1, 4, 2, 5] },
  '74-1.2': { page: 79, anchor: [109, 235], starts: [0, 1, 3], groups: rows(74, 0, 3), whole: true, intro: true },
  '74-1.3': { page: 79, anchor: [109, 445], pencil: 518, extra: true, starts: [0, 2, 4, 6, 8],
    groups: [Array.from({ length: 5 }, (_, i) => '74-荷叶' + i)] },
  '74-2': { page: 79, anchor: [120, 681], pencil: 751, extra: true, starts: [0], groups: [['74-口令']] },
  '76-1.1': { page: 81, starts: PAGE_FACTS.map((_, i) => i * 2), groups: rows(76, 9, 4, 3) },
  [PIANO_ZONE]: { page: 81, starts: [0], groups: [['76-白键', '76-黑键']], whole: true },
  [SQUARES_ZONE]: { page: 81, starts: [0, 2, 5], groups: [SQUARES_CELLS] },
  '76-1.4': { page: 81, starts: [0, 2, 5], groups: [['76-格5'], ['76-格4', '76-格6'], ['76-格3', '76-格7']], byGroup: true },
  '76-1.5': { page: 81, starts: [0, 3, 5, 7, 9, 12, 14, 16, 18, 20, 22],
    groups: [4, 7].map((n, r) => Array.from({ length: n }, (_, i) => '76-数列' + (r ? '下' : '上') + (i + 1))) },
  '79-1.1': { page: 84, anchor: [117, 158], starts: [0, 1, 3, 5, 7, 9, 11, 13, 15, 17], intro: true,
    groups: [[...'一二三四五六七八九'].map(i => '79-第' + i + '瓣的积')] },
  '79-1.2': { page: 84, anchor: [117, 352], starts: [0, 2], groups: rows(79, 0, 3), whole: true },
  '79-1.3': { page: 84, anchor: [117, 652], pencil: 713, extra: true, starts: [0], groups: [['79-蛋糕']] },
  '79-1.4': { page: 84, anchor: [117, 792], starts: pairs, groups: rows(79, 6, 6, 1) },
  ...divisionPlans,
};
const question = (zone: string) => Object.hasOwn(exercises, zone) ? exercises[zone] : undefined;
export const PAGE_STARTS: Record<string, number[]> = Object.fromEntries(Object.entries(exercises).map(([id, q]) => [id, q.starts]));
export const pageNumber = (zone: string) => question(zone)?.page ?? 0;
export const pageZones = (page: number) => Object.keys(exercises).filter(zone => pageNumber(zone) === page);
export const wholeGroup = (zone: string) => !!question(zone)?.whole;
export const extraPaper = (zone: string) => !!question(zone)?.extra;
export const pencilY = (zone: string) => question(zone)?.pencil;
export const questionAnchor = (zone: string, box: number[]): [number, number] =>
  question(zone)?.anchor ?? [box[0] + 14.5, box[1] + 11.5];
export const pageGroups = (zone: string): string[][] => question(zone)?.groups.map(g => g.slice()) ?? [];

/** 同一问的不同触点可共用一行答卷。老师按触点找备课，批改按原页格名找原笔。 */
export function pageParts(zone: string) {
  const q = question(zone);
  if (!q) return [];
  const all = q.groups.flat();
  const pieces = q.whole || q.byGroup ? q.groups : all.map(c => [c]);
  return q.starts.map((start, i) => {
    const cells = q.fields?.[i].map(index => all[index]) ?? pieces[q.order?.[i] ?? (q.intro ? Math.max(0, i - 1) : i)];
    return { zone, start, key: q.page + '.' + zone + '/' + start, cells: cells.map(id => q.page + '.' + id) };
  });
}
export type PagePart = ReturnType<typeof pageParts>[number];

// 孩子开口时冻结画面进度。只传动作和位置，数值结论由老师从对应的备课里取。
export const SQUARE_PHASES = ['swipe', 'slide', 'turn', 'move', 'ready', 'count', 'multiply', 'result', 'fill', 'write', 'submitted',
  'fact', 'keys', 'group', 'jump'] as const;
export type SquareProgress = { phase: typeof SQUARE_PHASES[number]; row?: number; lit?: number; spoken?: number; step?: number };
export const SQUARE_HELP = ['guided', 'shown'] as const;
export type SquareHelp = typeof SQUARE_HELP[number];

// 附页按原题和作答组保存。重听示范不能覆盖孩子的摆法、圈画和演算。
export function lessonExtras(zone: string, group: number) {
  return ['草稿', '圈画', '摆放'].map(part => pageNumber(zone) + '.' + zone.replaceAll('.', '-') + '-' + part + group);
}

// 口述用输入法听写，不开第二路麦克风。和本页同一笔迹通道保存，标记点区分一笔写成的数字。
export const CAKE_QUESTION = '84.79-问题';
export function encodeOral(text: string): [number, number][][] {
  if (!text || text.length > 180) return [];
  // 每笔最多 120 点。按每段 90 个码元拆开，第二笔也带标记。
  const ink: [number, number][][] = [];
  for (let i = 0; i < text.length; i++) {
    if (i % 90 === 0) ink.push([[999, 997]]);
    ink.at(-1)!.push([text.charCodeAt(i) >> 9, text.charCodeAt(i) & 511]);
  }
  return ink;
}
export function decodeOral(ink?: [number, number][][]): string {
  if (!ink?.length || ink.length > 2 || ink.some((s, i) =>
    s.length < 2 || s.length > 91 || (i < ink.length - 1 && s.length !== 91) || s[0][0] !== 999 || s[0][1] !== 997)) return '';
  const chars = ink.flatMap(s => s.slice(1));
  if (!chars.every(([a, b]) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a < 128 && b >= 0 && b < 512)) return '';
  return String.fromCharCode(...chars.map(([a, b]) => a * 512 + b));
}
