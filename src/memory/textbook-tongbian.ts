/**
 * 统编小学语文的课堂分块。规则建库时调用，纸上的行只归属一个块。题干、材料、提示和描红分开，
 * 课文保持自然段，园地的一道题可带到下一页。二上个别并栏、气泡与图中文字的读序按原件指纹校订。
 */
import { bookChrome, type BookLesson, type BookLine, type BookPage } from '../schema/index.ts';
import type { RuleBlock } from './textbook-zones-rules.ts';
import { FIRST_CHINESE } from './textbook-pinyin.ts';
import { firstGradeGarden, firstGradeLesson, referenceTable } from './textbook-first-grade.ts';

interface Row { p: BookPage; l: BookLine; i: number }
const rowsOf = (pages: readonly BookPage[]): Row[] => pages.flatMap(p => p.lines.map((l, i) => ({ p, l, i })).filter(r => !bookChrome(p, r.l)));
const ref = (r: Row) => ({ n: r.p.n, i: r.i });
const block = (kind: RuleBlock['kind'], label: string, rows: Row[], tap = false): RuleBlock =>
  ({ kind, label, text: rows.map(r => r.l.text).join(''), refs: rows.map(ref), ...(tap ? { tap } : {}) });

const marker = (r: Row) => /^[①-⑳]$/.test(r.l.text);
const footnote = (r: Row) => /^[①-⑳]./.test(r.l.text) || /^（图）/.test(r.l.text);
const smallAside = (r: Row) => /FZFS|仿宋/.test(r.l.f) && r.l.z <= 12 && !marker(r) && !footnote(r);
const instruction = (r: Row) => /FZSS|宋体|Song/i.test(r.l.f) && r.l.z >= 14 && (r.l.z < 18 || /^(?:朗读|默读|背诵)课文/.test(r.l.text));
const characterStrip = ({ l }: Row) => {
  if (l.chars.length < 3 || !/KT|楷/.test(l.f) || l.z < 14 || l.z > 21 || !/^\p{Script=Han}+$/u.test(l.text)) return false;
  const gaps = l.chars.slice(1).map((c, i) => (c.x1 - l.chars[i].x2) / l.z);
  return gaps.filter(d => d >= .22 && d <= .85).length >= gaps.length * .8 &&
    (l.chars.length >= 6 || l.chars.every(c => c.py));
};
const model = ({ p, l }: Row) => l.chars.length > 0 && l.chars.every(c => (p.cells ?? []).some(cell =>
  (cell.kind === 'model' || cell.kind === 'trace') && (c.x1 + c.x2) / 2 >= cell.x1 && (c.x1 + c.x2) / 2 <= cell.x2 &&
  (l.y1 + l.y2) / 2 >= cell.y1 && (l.y1 + l.y2) / 2 <= cell.y2));
const short = (s: string) => [...s].slice(0, 10).join('');
const isNote = (r: Row) => marker(r) || footnote(r);
const notes = (rows: Row[]) => rows.map(r => block('note', `第${r.p.printed ?? r.p.n}页${marker(r) ? '注号' : '注'}${r.l.text[0]}·${r.i + 1}`, [r]));

// PDF 的行序可能在同一排先给右栏。行高以内的小误差视为同一基线，先排这一排，再从左往右。
function paperOrder(rows: Row[]): Row[] {
  const out: Row[] = [];
  const sorted = [...rows].sort((a, b) => a.p.n - b.p.n || a.l.y2 - b.l.y2);
  for (let i = 0; i < sorted.length;) {
    const first = sorted[i++];
    const band = [first];
    while (i < sorted.length && sorted[i].p === first.p && sorted[i].l.y2 - first.l.y2 <= Math.min(4, first.l.z / 3)) band.push(sorted[i++]);
    out.push(...band.sort((a, b) => a.l.x1 - b.l.x1));
  }
  return out;
}

// 一人说完再读下一个气泡。首行往往缩进两个字，同一气泡的下一行与它在水平方向上相交。
function bubbles(rows: Row[]): Row[][] {
  const groups: Row[][] = [];
  for (const r of paperOrder(rows)) {
    const g = [...groups].reverse().find(group => {
      const last = group.at(-1)!;
      return last.p === r.p && r.l.y2 - last.l.y2 > r.l.z / 2 && r.l.y2 - last.l.y2 <= 2.4 * r.l.z &&
        Math.min(last.l.x2, r.l.x2) > Math.max(last.l.x1, r.l.x1);
    });
    if (g) g.push(r); else groups.push([r]);
  }
  return groups.sort((a, b) => a[0].p.n - b[0].p.n || (Math.abs(a[0].l.y2 - b[0].l.y2) < 2 * a[0].l.z ? a[0].l.x1 - b[0].l.x1 : a[0].l.y2 - b[0].l.y2));
}

function material(label: string, rows: Row[]): RuleBlock {
  return block('group', label, rows, true);
}

const columns = new Set(['识字加油站', '字词句运用', '书写提示', '日积月累', '口语交际', '我爱阅读', '快乐读书吧', '我的发现',
  '展示台', '写话', '查字典', '和大人一起读', '读读写写', '读一读，记一记', '词句段运用', '交流平台', '梳理与交流', '初试身手', '识字好方法', '快乐学拼音', '趣味语文', '用拼音']);
const sectionName = (r: Row) => {
  const s = r.l.text.replace(/^[◎◆◇]/, '').replace(/\s/g, '');
  // 栏目用独立的黑体栏标；材料框里的小字也可能正好叫「查字典」。
  if (/^FZ/.test(r.l.f) && !/HT|黑/.test(r.l.f)) return undefined;
  if (columns.has(s)) return s;
  const single = [...s].filter((_, i) => i % 2 === 0).join('');
  return columns.has(single) && [...single].map(c => c + c).join('') === s ? single : undefined;
};

// 2026-12-04 二上逐页对原件。只记录有多个合理读序的版面，不存课文。键是印刷页，值是同一组从左框到右框的行号。
const reviewedOrder: Record<number, number[][]> = {
  11: [[19, 22, 20, 23, 21, 24]],
  35: [[14, 16, 18, 15, 19, 20, 17]],
  36: [[0, 2, 3, 1, 4, 5]],
  63: [[11, 16, 12, 17, 13, 18, 14, 19, 15, 20], [21, 26, 22, 27, 23, 28, 24, 29, 25, 30]],
  92: [[8, 10, 12, 7, 9, 11, 13, 15, 17, 14, 16, 18]],
  105: [[1, 4, 7, 2, 5, 8, 3, 6, 9]],
};
function orderMaterial(rows: Row[], pilot: boolean, prompt: string): Row[] {
  const sorted = paperOrder(rows);
  if (pilot) {
    for (const p of new Set(sorted.map(r => r.p))) for (const indices of reviewedOrder[p.printed ?? 0] ?? []) {
      const items = indices.map(i => sorted.find(r => r.p === p && r.i === i));
      if (!items.every((r): r is Row => Boolean(r))) continue;
      const start = Math.min(...items.map(r => sorted.indexOf(r)));
      sorted.splice(start, items.length, ...items);
    }
  } else if (/每组.*词/.test(prompt) && sorted.length >= 4 && sorted.length % 2 === 0) {
    const half = sorted.length / 2, upper = sorted.slice(0, half), lower = sorted.slice(half);
    if (upper.every((r, i) => r.p === lower[i].p && /^\p{Script=Han}{1,8}$/u.test(r.l.text) && /^\p{Script=Han}{1,8}$/u.test(lower[i].l.text) &&
      Math.abs(r.l.y2 - upper[0].l.y2) < 3 && Math.abs(lower[i].l.y2 - lower[0].l.y2) < 3 && Math.abs(r.l.x1 - lower[i].l.x1) < r.l.z)) return upper.flatMap((r, i) => [r, lower[i]]);
  }
  return sorted;
}

function tasksFor(head: string, input: Row[], pilot: boolean): RuleBlock[] {
  const groups: Row[][] = [];
  const practice = /字词句运用|词句段运用|识字加油站|查字典|初试身手|用拼音/.test(head);
  // 年段越高题干字号越小。用本栏实际带句读的宋体指令定字号，表头和备选单字不另起题。
  const promptSize = input.find(r => /FZSS|宋体|Song/i.test(r.l.f) && r.l.z >= 12 && r.l.z < 18 &&
    /[，。！？：]/.test(r.l.text) && r.l.text.length >= 5)?.l.z;
  const promptRow = (r: Row) => (promptSize !== undefined && /FZSS|宋体|Song/i.test(r.l.f) && Math.abs(r.l.z - promptSize) < .1) || /^(?:比较每组|体会每组|读一读[，。]|比一比[，。]|查一查)/.test(r.l.text);
  const starts = (r: Row, prev: Row | undefined) => {
    if (pilot && ((r.p.printed === 25 && r.i === 11) || (r.p.printed === 65 && r.i === 16) || (r.p.printed === 79 && r.i === 27) || (r.p.printed === 106 && r.i === 8))) return true;
    if (!practice || !prev || r.l.text.length < 3 || !/[\p{Script=Han}]/u.test(r.l.text)) return false;
    if (r.l.f === prev.l.f && (!/[。！？：]$/.test(prev.l.text) || /^和同学交流[。！]$/.test(r.l.text)) && r.p === prev.p && r.l.y2 - prev.l.y2 < r.l.z * 2.4) return false;
    return promptRow(r) || /^(?:读一读|读读|想一想|说一说|写一写|试着|照样子|用部首查字法|查一查|比一比)[，。：]/.test(r.l.text);
  };
  if (pilot && head === '口语交际' && input.some(r => r.p.printed === 106)) {
    input = [...input.filter(r => r.l.x1 < r.p.w * .53 || footnote(r)), ...input.filter(r => r.l.x1 >= r.p.w * .53 && !footnote(r))];
  }
  let prev: Row | undefined;
  for (const r of input) {
    const current = groups.at(-1);
    // 题旁的气泡有时比该题题干高几像素；这些提示随同一栏保留。
    if (!current || (prev && starts(r, prev) && current.some(x => !smallAside(x)))) groups.push([r]); else current.push(r);
    if (!smallAside(r) && !isNote(r)) prev = r;
  }
  return groups.flatMap((group, k) => {
    const name = `${head}第 ${k + 1} 题`;
    const excluded = new Set<Row>();
    const take = (match: (r: Row) => boolean) => group.filter(r => !excluded.has(r) && match(r)).map(r => { excluded.add(r); return r; });
    const ns = take(isNote), models = take(model), strip = take(r => head === '识字加油站' && characterStrip(r));
    const asides = take(r => smallAside(r) && !/^[［\[〔]|^—/.test(r.l.text));
    const visible = group.filter(r => !excluded.has(r));
    const parts: RuleBlock[] = [];
    const add = (label: string, rows: Row[]) => { if (rows.length) parts.push(material(name + label, rows)); };
    const primary = visible.filter(r => !/^\d+$/.test(r.l.text) || !/LANTY/.test(r.l.f));
    const stepNos = visible.filter(r => !primary.includes(r));
    let intro: Row[] = [];
    let rest = primary;
    const title = /^(日积月累|我爱阅读|和大人一起读|口语交际|写话)$/.test(head) && primary[0]?.l.z >= 17 &&
      /^[\p{Script=Han}·]{1,18}$/u.test(primary[0].l.text) ? primary[0] : undefined;
    if (title) {
      parts.push(block('title', name + '题名', [title]));
      rest = primary.slice(1);
    }
    if (practice) {
      const firstMaterial = primary.findIndex(r => !promptRow(r));
      const cut = firstMaterial < 0 ? primary.length : firstMaterial;
      intro = primary.slice(0, cut); rest = primary.slice(cut);
    }
    // 除去并排在材料旁的说明，短文、题名和诗句各自沿原书的文字顺序。
    if (pilot && head === '写话' && group.some(r => r.p.printed === 79) && k === 0) {
      const example = rest.filter(r => !/FZSS/.test(r.l.f));
      add('题意', rest.filter(r => !example.includes(r))); add('留言条例文', example);
    } else if (pilot && head === '识字加油站' && rest.some(r => r.p.printed === 78)) {
      // 连线题的备选字和带拼音的空格属于不同列，不能按同一基线拼成答案。
      for (const [k, [left, mid, end]] of [[0, .25, .34], [.34, .52, .63], [.63, .74, 1]].entries()) {
        const col = rest.filter(r => r.l.x1 / r.p.w >= left && r.l.x1 / r.p.w < end);
        add(`第${k + 1}组左栏`, paperOrder(col.filter(r => r.l.x1 / r.p.w < mid)));
        add(`第${k + 1}组右栏`, paperOrder(col.filter(r => r.l.x1 / r.p.w >= mid)));
      }
    } else if (head === '日积月累' && rest.some(r => /^—/.test(r.l.text))) {
      const quoted: Row[][] = [];
      for (const r of rest.filter(r => /\p{Script=Han}/u.test(r.l.text) && !/FZFS/.test(r.l.f))) quoted.push([r]);
      if (quoted.length && rest.filter(r => /^—/.test(r.l.text)).length === quoted.length) {
        const authors: Row[][] = [];
        for (const r of paperOrder(rest.filter(r => /FZFS/.test(r.l.f)))) {
          if (/^—/.test(r.l.text) || !authors.length) authors.push([]); authors.at(-1)!.push(r);
        }
        quoted.forEach((q, i) => { add(`第${i + 1}句`, q); if (authors[i]) parts.push(block('title', name + `第${i + 1}句出处`, authors[i])); });
        const used = new Set([...quoted.flat(), ...authors.flat()]); ns.push(...rest.filter(r => !used.has(r)));
      } else add('材料', paperOrder(rest));
    } else if (pilot && head === '口语交际' && group.some(r => r.p.printed === 106)) {
      add('讲述要求', rest.filter(r => /FZSS/.test(r.l.f))); add('听说提示', rest.filter(r => !/FZSS/.test(r.l.f)));
    } else {
      // 查字表的表头和要查的字分开。表头留在题下，播放时只接需要查的字。
      const table = practice && promptSize ? rest.filter(r => /FZSS/.test(r.l.f) && r.l.z < promptSize) : [];
      const ordered = orderMaterial(rest.filter(r => !table.includes(r)), pilot, intro.map(r => r.l.text).join(''));
      if (table.length) parts.push(block('table', name + '表头', table));
      add('材料', ordered);
    }
    const sayAside = head === '书写提示' || head === '交流平台' || head === '梳理与交流' || !primary.length ||
      (pilot && ((head === '口语交际' && group[0].p.printed === 65 && k === 0) || (head === '写话' && group[0].p.printed === 79 && k === 0)));
    bubbles(asides).forEach((rs, i) => {
      parts.push(block(sayAside ? 'group' : 'bubble', name + (sayAside ? '提示' : '学习伙伴') + (i + 1), rs, true));
    });
    const supplements: RuleBlock[] = [];
    if (strip.length) (primary.length ? supplements : parts).push({ ...block('group', name + '认字栏', strip, true), role: 'characters' });
    if (models.length) parts.push({ ...block('group', name + '写字格', models), role: 'models' });
    if (stepNos.length) parts.push(...stepNos.map(r => block('note', name + '步骤号' + r.l.text, [r])));
    parts.push(...notes(ns));
    // 独立题的材料要有自己的行。无题干的诗歌、朗读短文、书写提示可以直接从材料点入。
    const q = block('problem', name, intro, true);
    q.role = 'exercise'; q.no = k + 1; q.children = parts;
    return [q, ...supplements];
  });
}

export function gardenBlocks(pages: readonly BookPage[], sha: string): RuleBlock[] {
  const all = rowsOf(pages), pilot = sha === '79f90d0a8dcebe62';
  const heads = all.filter(r => sectionName(r));
  if (!heads.length) return [];
  const out: RuleBlock[] = [];
  const before = all.slice(0, all.indexOf(heads[0]));
  const title = before.filter(r => !smallAside(r));
  if (title.length) out.push(block('title', title[0].l.text, title));
  heads.forEach((h, i) => {
    const head = sectionName(h)!;
    const body = [...(!i ? before.filter(smallAside) : []), ...all.slice(all.indexOf(h) + 1, heads[i + 1] ? all.indexOf(heads[i + 1]) : undefined)];
    out.push({ ...block('section', head, [h]), head, children: tasksFor(head, body, pilot) });
  });
  return sha === FIRST_CHINESE ? firstGradeGarden(pages,out) : out;
}

/** 识字单元的歌谣按纸面节距分节。插图使相邻两节的左边距和间距同时变化，仍属于同一首。 */
function songVerses(rows: Row[], entry: BookLesson): RuleBlock[] | null {
  if (!/歌$/.test(entry.title) || !entry.unit?.includes('识字')) return null;
  const verse = rows.filter(r => /KTR|楷/.test(r.l.f) && r.l.z >= 17 && r.l.z < 21 && /[，。！？]/.test(r.l.text));
  if (verse.length < 4) return null;
  const gaps = verse.slice(1).flatMap((r, i) => r.p === verse[i].p ? [r.l.y2 - verse[i].l.y2] : []).filter(n => n > 0).sort((a, b) => a - b);
  const pitch = gaps[Math.floor((gaps.length - 1) / 3)];
  const stanzas: Row[][] = [];
  for (const [i, r] of verse.entries()) {
    const last = verse[i - 1];
    if (!last || last.p !== r.p || r.l.y2 - last.l.y2 > pitch * 1.3) stanzas.push([]);
    stanzas.at(-1)!.push(r);
  }
  return stanzas.map((rs, i) => ({ ...block('para', `第 ${i + 1} 段`, rs), no: i + 1 }));
}

export function tongbianLessonBlocks(pages: readonly BookPage[], entry: BookLesson, base: RuleBlock[], sha: string): RuleBlock[] {
  if (sha === '33fbaa6f12924f7e' && entry.title === '常用偏旁名称表') return referenceTable(pages[0],entry);
  if (sha === FIRST_CHINESE) {
    const reviewed = firstGradeLesson(pages,entry);
    if (reviewed) return reviewed;
  }
  const all = rowsOf(pages);
  const byRef = new Map(all.map(r => [`${r.p.n}/${r.i}`, r]));
  const resolve = (b: RuleBlock) => b.refs.map(r => byRef.get(`${r.n}/${r.i}`)).filter((r): r is Row => Boolean(r));
  // 其他印次只接管已经认准的行。保留现有栏目、篇内正文和识别不出的行供逐册精修。
  if (sha !== '79f90d0a8dcebe62') return base.map(b => {
    if (b.kind !== 'other' || b.refs.length !== 1) return b;
    const [r] = resolve(b);
    if (!r) return b;
    const where = `第${r.p.printed ?? r.p.n}页第${r.i + 1}行`;
    if (isNote(r)) return notes([r])[0];
    if (model(r)) return { ...block('group', where + '写字格', [r]), role: 'models' };
    if (characterStrip(r)) return { ...block('group', where + '认字栏', [r], true), role: 'characters' };
    if (smallAside(r) && /^(我|你|读到|这里|原来)/.test(r.l.text)) return block('bubble', where + '学习提示', [r], true);
    if (instruction(r) && /^(朗读|默读|背诵|分角色朗读|读一读|说一说).*[。！？]$/.test(r.l.text)) return block('problem', where + '课后题', [r], true);
    return b;
  });
  if (/^快乐读书吧/.test(entry.title)) {
    const h = all.find(r => r.l.text.includes('快乐读书吧'));
    const body = all.filter(r => r !== h && !smallAside(r) && !isNote(r));
    const title = body.find(r => entry.title.includes(r.l.text) && r.l.text.length >= 2);
    if (h && title) return [block('section', '快乐读书吧', [h]), block('title', title.l.text, [title]),
      { ...block('para', '第 1 段', body.filter(r => r !== title)), no: 1 },
      ...bubbles(all.filter(smallAside)).map((rs, i) => block('bubble', `阅读提示${i + 1}`, rs, true)), ...notes(all.filter(isNote))];
    return base;
  }
  if (entry.kind !== 'lesson') return base;
  const song = songVerses(all, entry);
  const covered = new Set<Row>();
  const mark = (b: RuleBlock) => { resolve(b).forEach(r => covered.add(r)); return b; };
  const main: RuleBlock[] = [];
  for (const b of base) {
    if (b.kind === 'other') continue;
    if (b.kind === 'para' && song) continue;
    if (b.kind === 'title' && !b.head) {
      const rs = resolve(b).filter(r => !isNote(r) && (r.l.text.includes(entry.title) || /^\d+$/.test(r.l.text)));
      if (rs.length) main.push(mark(block('title', entry.title, rs)));
      else if (!resolve(b).some(isNote)) main.push(mark(b));
      continue;
    }
    main.push(mark(b));
  }
  if (song) main.push(...song.map(mark));
  const remaining = all.filter(r => !covered.has(r));
  const extras: RuleBlock[] = [];
  const take = (fn: (r: Row) => boolean) => remaining.filter(r => !covered.has(r) && fn(r)).map(r => { covered.add(r); return r; });
  extras.push(...notes(take(isNote)));
  // 页下注折行可排在下一行，字距和页脚位置与同一条注吻合。
  extras.push(...take(r => smallAside(r) && r.l.y2 > r.p.h * .84 && r.p.lines.some(l => /^[①-⑳]./.test(l.text) && l.f === r.l.f && l.y2 < r.l.y2 && r.l.y2 - l.y2 < r.l.z * 2)).map(r => block('note', `第${r.p.printed}页脚注续行${r.i + 1}`, [r])));
  const aside = take(smallAside);
  bubbles(aside).forEach((rs, i) => extras.push(block('bubble', `学习伙伴${i + 1}`, rs, true)));
  const byPage = (rs: Row[], name: string, role: 'characters' | 'models') => {
    for (const p of new Set(rs.map(r => r.p))) extras.push({ ...block('group', `第${p.printed ?? p.n}页${name}`, paperOrder(rs.filter(r => r.p === p)), role === 'characters'), role });
  };
  byPage(take(model), '写字格', 'models');
  byPage(take(characterStrip), '认字栏', 'characters');
  const undecided = all.filter(r => !covered.has(r));
  let question: RuleBlock | undefined, last: Row | undefined, qNo = 0;
  const exerciseRows: Row[] = [];
  const finish = () => {
    if (question && exerciseRows.length) (question.children ??= []).push(material(question.label + '材料', paperOrder(exerciseRows)));
    exerciseRows.length = 0;
  };
  for (const r of undecided) {
    const { l, p } = r;
    if (instruction(r)) {
      const wrapped = question && last?.p === p && last.l.f === l.f && !/[。！？：]$/.test(last.l.text) && l.y2 - last.l.y2 < 2.3 * l.z;
      if (wrapped) { question!.refs.push(ref(r)); question!.text += l.text; }
      else { finish(); question = block('problem', `课后第 ${++qNo} 题`, [r], true); extras.push(question); }
    } else if (l.text === '拓展活动') {
      finish(); question = undefined; extras.push({ ...block('section', l.text, [r]), head: l.text });
    } else if (question) exerciseRows.push(r);
    else if (/^\d{1,2}$/.test(l.text) && l.z >= 14) extras.push(block('title', '课号' + l.text, [r]));
    else if (l.z <= 14 && /^\p{Script=Han}{1,6}$/u.test(l.text) && /KT|楷/.test(l.f)) extras.push(block('figure', '图注·' + short(l.text), [r], true));
    else extras.push(block('other', short(l.text) || '文字', [r], true));
    last = r;
  }
  finish();
  // 合篇的标题、诗组和诗句靠相邻关系组织；其余材料留在合篇之后。
  return [...main, ...extras];
}
