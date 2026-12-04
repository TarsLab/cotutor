/** 2026-12-04 核对统编一上原件。印刷页和零起行号只对 FIRST_CHINESE 指纹使用。
 * 插画之间的诗节、绕图续排的正文与问题分别归属。行序也是工作台与孩子朗读使用的顺序。
 */
import { bookChrome, type BookPage, type BookLesson } from '../schema/index.ts';
import type { RuleBlock } from './textbook-zones-rules.ts';

const pagesReviewed: Record<number, string> = {
  2: '栏目:0 标题:1',
  3: '段:0-2',
  4: '标题:0 图注:1 图注:2 段:3-4',
  5: '图注:0 图注:1 段:2-3',
  6: '标题:0,2 注:1 段:3-6 段:7-10 注:11',
  7: '标题:0 图注:1 图注:2 图注:3',
  8: '标题:1-2 段:3 段:4 认字:5',
  9: '标题:1-2 注:0 段:3-6 注:7-8 注:9',
  10: '认字:0 范字:1-5 题:6 提示:7-8 题:9 图注:10 图注:14 范字:13 提示:11-12',
  11: '标题:0-1 图字:3,2,4-6',
  12: '段:0-1 认字:2 范字:3-6 题:7',
  13: '标题:0-1 图字:2-9',
  14: '认字:0 范字:1-4 题:5 材料:6',
  19: '栏目:0 标题:1 提示:4,6 提示:2-3,5 提示:7,9,11 提示:8,10,12',
  60: '标题:2-3 注:1 段:4-5 段:6-8 段:9 注:10',
  61: '认字:0 范字:1-4 题:5 题:6,9 提示:7-8 题:10 材料:11-14',
  62: '标题:0-2 段:3-9',
  63: '认字:0 范字:1-4 题:5',
  64: '标题:1-2 注:0 段:3-10 注:11',
  65: '认字:0 范字:1-5 题:6 题:7 题:8',
  66: '标题:1-2 注:0 段:3-5 段:6-8 段:9-11 注:12',
  67: '段:0-2 认字:3 范字:4-8 题:9 题:10',
  73: '标题:1-2 段:3-6 认字:7 范字:8-12 题:13',
  74: '标题:1-2 注:0 段:3-6 段:7-10 注:11',
  75: '认字:0 范字:1-5 题:6 题:7 材料:8-9 题:10 材料:11-14',
  76: '标题:0-1 段:2-3 段:4-9',
  77: '认字:0 范字:1-5 题:6-7 题:8 材料:9',
  78: '标题:1-2 注:0 段:3 注:4',
  79: '段:0-4 认字:5 范字:6-10 题:11',
  84: '标题:2-3 注:1 段:4-7 认字:8 范字:9-13 注:14',
  85: '题:0 题:1 材料:2,5-7 提示:3-4',
  86: '标题:1-2 注:0 段:3-6 段:7-10 注:11',
  87: '认字:0 范字:1-4 题:5 题:6 提示:7-8',
  88: '标题:1-2 注:0 段:3-6 注:7',
  89: '段:0-5 认字:6 范字:7-10 题:11 题:12-13',
  95: '标题:2-3 注:1 段:4-6 段:7-9 段:10-12 注:13',
  96: '段:0-2 认字:3 范字:4-7 题:8 题:9 材料:10-11,14 注:12-13',
  97: '标题:1-2 注:0 段:3-8 段:9-12 注:13',
  98: '段:0-2 认字:3 范字:4-8 题:9 题:10',
  99: '标题:1-2 注:0 段:3 段:4-5 段:6-7 段:8-9 段:10-12 注:13',
  100: '认字:0 范字:1-4 题:5 题:6 材料:7 题:8 材料:9-11',
};

const kinds: Record<string, RuleBlock['kind']> = {
  标题: 'title',
  栏目: 'section',
  图注: 'figure',
  图字: 'problem',
  段: 'para',
  注: 'note',
  认字: 'group',
  范字: 'group',
  题: 'problem',
  提示: 'bubble',
  材料: 'group',
};
const group = (p: BookPage, rows: number[], kind: RuleBlock['kind'], label: string, role?: RuleBlock['role']): RuleBlock => ({
  kind,
  label,
  ...(role ? { role } : {}),
  refs: rows.map((i) => ({ n: p.n, i })),
  text: rows.map((i) => p.lines[i].text).join(''),
  ...(['problem', 'figure', 'bubble'].includes(kind) ? { tap: true } : {}),
});
const range = (s: string) =>
  s.split(',').flatMap((part) => {
    const [a, b = a] = part.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });

/** 两张工具表都按左半张从上到下，再转到右半张。同一横格的名称与例字属于同一条。 */
export function referenceTable(p: BookPage, entry: BookLesson): RuleBlock[] {
  const rows = p.lines.map((l, i) => ({ l, i })).filter((r) => !bookChrome(p, r.l));
  const out = [group(p, [rows[0].i], 'title', entry.title)];
  for (const side of [0, 1]) {
    const cells = rows
      .slice(1)
      .filter((r) => Number(r.l.x1 > p.w / 2) === side)
      .sort((a, b) => a.l.y2 - b.l.y2);
    let at = 0;
    while (at < cells.length) {
      const row = [cells[at++]];
      while (at < cells.length && cells[at].l.y2 - row[0].l.y2 < 4) row.push(cells[at++]);
      row.sort((a, b) => a.l.x1 - b.l.x1);
      const name = row.find((r) => /FZSS/.test(r.l.f))!.l.text;
      const header = row.some((r) => r.l.text === '例字');
      out.push(
        group(
          p,
          row.map((r) => r.i),
          'table',
          header ? (side ? '右' : '左') + '栏表头' : name,
        ),
      );
    }
  }
  return out;
}

export function firstGradeLesson(pages: readonly BookPage[], entry: BookLesson): RuleBlock[] | undefined {
  if (['常用偏旁名称表', '笔画名称表'].includes(entry.title)) return referenceTable(pages[0], entry);
  if (entry.unit?.includes('汉语拼音') && entry.kind === 'lesson') return phonicsLesson(pages);
  if (!pages.every((p) => p.printed != null && pagesReviewed[p.printed])) return undefined;
  const out: RuleBlock[] = [];
  let para = 0,
    task = 0,
    question: RuleBlock | undefined;
  for (const p of pages)
    for (const spec of pagesReviewed[p.printed!].split(' ')) {
      const [name, indices] = spec.split(':'),
        rows = range(indices),
        text = p.lines[rows[0]].text;
      const no = name === '段' ? ++para : name === '题' ? ++task : undefined;
      const label =
        name === '段'
          ? '第 ' + no + ' 段'
          : name === '题'
            ? '课后第 ' + no + ' 题'
            : name === '标题'
              ? entry.title
              : name === '栏目'
                ? text
                : name === '图注'
                  ? '图注·' + text
                  : '第' + p.printed + '页' + name + '（' + (rows[0] + 1) + '）';
      const b = group(
        p,
        rows,
        kinds[name],
        label,
        name === '认字' ? 'characters' : name === '范字' ? 'models' : name === '图字' ? 'exercise' : undefined,
      );
      if (no) b.no = no;
      if (name === '材料' && question) (question.children ??= []).push(b);
      else out.push(b);
      if (name === '题') question = b;
    }
  return out;
}

// 范写区的位置照该印次四线格；同一页的音节练习与下方看图学词各有自己的入口。
const copyBand: Record<number, [number, number]> = {
  21: [570, 670],
  23: [570, 670],
  25: [248, 350],
  26: [590, 678],
  32: [588, 670],
  34: [590, 670],
  36: [590, 670],
  38: [590, 670],
  40: [590, 670],
  45: [611, 674],
  47: [606, 670],
  49: [612, 670],
  52: [336, 398],
  54: [611, 670],
};

function phonicsLesson(pages: readonly BookPage[]): RuleBlock[] {
  const result: RuleBlock[] = [];
  for (const p of pages) {
    const buckets = new Map<string, number[]>();
    const add = (key: string, i: number) => {
      const bucket = buckets.get(key) ?? [];
      bucket.push(i);
      buckets.set(key, bucket);
    };
    const n = p.printed!,
      band = copyBand[n];
    for (const [i, l] of p.lines.entries()) {
      if (bookChrome(p, l)) continue;
      if (!l.pinyin) {
        const key = /^\d+$/.test(l.text)
          ? '课号'
          : /[①-⑳]/.test(l.text)
            ? '注释'
            : /FZSS/.test(l.f)
              ? '阅读提示'
              : l.z >= 20 && l.z < 22
                ? l.chars.length >= 2 &&
                  l.chars.slice(1).every((c, k) => c.x1 - l.chars[k].x2 > l.z * 0.35 && c.x1 - l.chars[k].x2 < l.z * 0.75)
                  ? '认字栏'
                  : '儿歌题名'
                : /[。，？！：“”]/.test(l.text)
                  ? '儿歌'
                  : '看图学词';
        add(key, i);
        continue;
      }
      if (band && l.y2 >= band[0] && l.y2 <= band[1]) {
        add('范写', i);
        continue;
      }
      const x = (l.x1 + l.x2) / 2,
        y = l.y2;
      let key = '拼读音节';
      if (l.z >= 44) key = '本课字母';
      else if (n === 21 || n === 23) key = '四声' + Math.round(y / 12);
      else if (n === 24) key = y < 555 ? '两拼示范' : '带调拼读';
      else if (n === 25) key = '拼音花' + (1 + Number(x > p.w / 2) + 2 * Number(y > 150));
      else if (n === 32) key = y < 485 ? '三拼示范' : x < 182 ? '两拼音节' : x < 315 ? '三拼练习一' : '三拼练习二';
      else if (n === 34) key = x < 126 ? '两拼练习' : x < 242 ? '三拼练习' : '拼写规则';
      else if ([36, 38, 40, 49, 51, 54].includes(n) && y < 195) key = x > 300 && n === 40 ? '拼写规则' : '整体认读音节';
      else if ((n === 36 && x > 365) || (n === 38 && x > 390)) key = '整体认读音节练习';
      else if (n === 40) key = x < 277 ? '带调拼读' : '整体认读音节练习';
      else if (n === 45) key = y < 480 ? '四声' + Math.floor(x / 175) : '拼读练习' + Math.floor(x / 175);
      else if (n === 47 || n === 49)
        key = y < 475 ? '四声' + (x < 190 ? 0 : x < 341 ? 1 : 2) : '拼音花' + (n === 49 ? Number(x > 265) : x < 185 ? 0 : x < 341 ? 1 : 2);
      else if (n === 51) key = x < 226 ? '三拼练习一' : x < 411 ? '三拼练习二' : '整体认读音节练习';
      else if (n === 52) key = '拼音花' + (y < 185 ? Math.floor(x / 167) : 3 + Number(x > 245));
      else if (n === 54) key = '拼音花' + (Number(x > 245) + 2 * Number(y > 513));
      add(key, i);
    }
    const flow = [...buckets].sort(([a, as], [b, bs]) => {
      if (a === '本课字母') return -1;
      if (b === '本课字母') return 1;
      const top = (rs: number[]) => Math.min(...rs.map((i) => p.lines[i].y1)),
        left = (rs: number[]) => Math.min(...rs.map((i) => p.lines[i].x1));
      const dy = top(as) - top(bs);
      return Math.abs(dy) < 10 ? left(as) - left(bs) : dy;
    });
    let sequence = 0;
    for (const [key, rs] of flow) {
      if (key === '范写' || key === '认字栏' || key === '注释' || key === '课号' || key === '阅读提示') {
        result.push(
          group(
            p,
            rs,
            key === '阅读提示' ? 'problem' : key === '课号' ? 'title' : key === '注释' ? 'note' : 'group',
            '第' + n + '页' + key,
            key === '范写' ? 'models' : key === '认字栏' ? 'characters' : undefined,
          ),
        );
        continue;
      }
      if (key === '儿歌题名') continue;
      if (key === '儿歌') {
        const title = buckets.get('儿歌题名') ?? [];
        const heading = p.lines[title[0]]?.text || '儿歌';
        result.push({
          ...group(p, [], 'problem', heading, 'exercise'),
          children: [...(title.length ? [group(p, title, 'title', heading + '题名')] : []), group(p, rs, 'group', heading + '正文')],
        });
        continue;
      }
      let sorted = [...rs].sort((a, b) =>
        Math.abs(p.lines[a].y2 - p.lines[b].y2) < 5 ? p.lines[a].x1 - p.lines[b].x1 : p.lines[a].y2 - p.lines[b].y2,
      );
      if ((n === 34 && key === '拼写规则') || (n === 51 && key.startsWith('三拼练习'))) {
        sorted.sort((a, b) =>
          Math.abs(p.lines[a].x1 - p.lines[b].x1) < 12 ? p.lines[a].y2 - p.lines[b].y2 : p.lines[a].x1 - p.lines[b].x1,
        );
      }
      if (key.startsWith('拼音花')) {
        const centers: Record<number, string[]> = {
          25: ['b', 'p', 'm', 'f'],
          47: ['ao', 'ou', 'iu'],
          49: ['ie', 'üe'],
          52: ['an', 'en', 'in', 'un', 'ün'],
          54: ['ang', 'eng', 'ing', 'ong'],
        };
        const center = centers[n]?.[Number(key.slice(3)) - (n === 25 ? 1 : 0)];
        const mid = sorted.find((i) => p.lines[i].text === center);
        if (mid !== undefined) {
          const origin = p.lines[mid],
            angle = (i: number) =>
              (Math.atan2(p.lines[i].y2 - origin.y2, (p.lines[i].x1 + p.lines[i].x2 - origin.x1 - origin.x2) / 2) + 2.5 * Math.PI) %
              (2 * Math.PI);
          sorted = [mid, ...sorted.filter((i) => i !== mid).sort((a, b) => angle(a) - angle(b))];
        }
      }
      const role = key === '看图学词' ? 'exercise' : 'pinyin';
      const name = key.replace(/\d+$/, '');
      result.push(group(p, sorted, role === 'pinyin' ? 'group' : 'problem', '第' + n + '页' + name + '（' + ++sequence + '）', role));
    }
    if (buckets.has('儿歌题名') && !buckets.has('儿歌'))
      result.push(group(p, buckets.get('儿歌题名')!, 'group', '第' + n + '页认字栏', 'characters'));
  }
  return result;
}

// 精修园地中并栏、气泡和插图的题。数字是印刷页内的行号，按实际教学顺序取。表格保留为找答案的材料。
const gardenOrder: Record<string, string> = {
  '15/识字加油站1': '材料:3,5-7 提示语:2,4 认字:8 范字:9-12',
  '16/书写提示1': '提示语:1,3 提示语:2,4 提示语:7,9 范字:5-6,8,10',
  '17/口语交际1': '篇题:1 材料:2-3 提示语:4 提示语:5-6 提示语:7-8',
  '28/识字加油站1': '材料:2-5 注:6 认字:7 范字:8-9',
  '29/用拼音2': '指令:0 材料:1-2 材料:3-4 材料:5-6 材料:7-8 材料:9-10 材料:11-12 图注:13',
  '29/字词句运用1': '指令:15 材料:18,21,23 材料:17,20,22 提示:16,19',
  '42/识字加油站1': '指令:3-4 篇题:2 表:5-39 认字:40 范字:41-42',
  '43/用拼音2': '指令:0 材料:1-2,7-8,14-15 材料:3-4,9-11,16-17 材料:5-6,12-13,18-19',
  '43/用拼音3': '指令:20 材料:21-22,28-29 材料:23-24,30-31 材料:25-27,32-34',
  '43/日积月累1': '材料:41-42',
  '56/识字加油站1': '材料:2,6,10 材料:3,7,11 材料:4,8,12 材料:5,9,13 范字:14,16-17 认字:15',
  '56/用拼音1': '指令:19 材料:20-21 材料:22-23 材料:24-25 材料:30,27 材料:28-29,26',
  '57/用拼音2': '指令:0 材料:6-7,1-2,10-11,15-17 材料:8-9,3-5,12-14,18-20',
  '57/用拼音4': '指令:42-43 材料:45-53,44,54-66 材料:69-92 材料:93-108 注:67-68',
  '58/字词句运用1': '指令:1 材料:4 材料:3,6,8 材料:2,5 材料:7,9',
  '58/字词句运用2': '指令:10 材料:15,11 材料:16,12 材料:17,13 材料:14,18',
  '69/字词句运用2': '指令:0-1 提示语:2,4 提示语:3,5 表:6-9',
  '70/口语交际1': '篇题:1 材料:2-3 提示语:5 提示语:4,6 提示语:7 提示语:8-10',
  '92/口语交际1': '篇题:1 材料:2-3 提示语:5 提示语:4,6 提示语:7 提示语:8-11',
  '101/识字加油站1': '指令:2 材料:5-6,3,7,4 材料:10-12 材料:13-17 提示:8-9 认字:18 范字:19-22',
  '103/口语交际1': '篇题:1 材料:2-3 提示语:5 图注:4',
};
export function firstGradeGarden(pages: readonly BookPage[], blocks: RuleBlock[]): RuleBlock[] {
  const all = (b: RuleBlock): RuleBlock['refs'] => [...b.refs, ...(b.children ?? []).flatMap(all)];
  for (const col of blocks)
    if (col.children) {
      const replacements = new Set<string>();
      const next: RuleBlock[] = [];
      for (const q of col.children) {
        const refs = all(q);
        if (q.role !== 'exercise') {
          if (!refs.every((r) => replacements.has(r.n + '/' + r.i))) next.push(q);
          continue;
        }
        const sheet = pages.find((p) => p.n === refs[0]?.n);
        const key = sheet?.printed + '/' + col.head + q.no;
        const order = gardenOrder[key];
        if (!sheet || !order) {
          next.push(q);
          continue;
        }
        const parent = group(sheet, [], 'problem', q.label!, 'exercise');
        parent.no = q.no;
        parent.children = [];
        next.push(parent);
        for (const [j, spec] of order.split(' ').entries()) {
          const [kind, runs] = spec.split(':'),
            rows = range(runs);
          rows.forEach((i) => replacements.add(sheet.n + '/' + i));
          if (kind === '指令') {
            parent.refs = rows.map((i) => ({ n: sheet.n, i }));
            parent.text = rows.map((i) => sheet.lines[i].text).join('');
            continue;
          }
          const b = group(
            sheet,
            rows,
            kind === '篇题'
              ? 'title'
              : kind === '表'
                ? 'table'
                : kind === '图注'
                  ? 'figure'
                  : kind === '注'
                    ? 'note'
                    : kind === '提示'
                      ? 'bubble'
                      : 'group',
            q.label + kind + (j + 1),
            kind === '认字' ? 'characters' : kind === '范字' ? 'models' : undefined,
          );
          if (kind === '认字') next.push(b);
          else parent.children.push(b);
        }
      }
      col.children = next;
    }
  return blocks;
}
