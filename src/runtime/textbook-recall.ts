/**
 * 语文老师查字词、作业本田字格配图和孩子认字找课文共用。按课选分块，再按书签裁页，防止半篇课文
 * 带出下一页。只在查词时打开旧册，查到哪一课和插图位置都不写进孩子的课状态。
 */
import { join } from 'node:path';
import { bookLessonKey, bookPartPage, canonicalSubject, pickBookZones, splitBookWords, TextbookWordSchema, walkZones, type BookIndex, type BookLesson, type BookZones, type PermilleBox, type Workspace, type Zone, type ZonePage } from '../schema/index.ts';
import { lessonName, literacyLabel, literacySounds, zoneBlocks } from '../chalk/index.ts';
import { bookIndex } from '../memory/textbook-pdf.ts';
import { bookZones } from '../memory/textbook-zones.ts';
import { bookWordTables, lessonOfRow } from '../memory/textbook-words.ts';
import { tutorBooks, volume } from '../memory/textbook-shelf.ts';
import { hasSchoolProgress, readSchoolProgress } from '../memory/school-progress.ts';
import { textbookIllustration, type Illustration } from '../memory/textbook-illustration.ts';

interface Match {
  file: string;
  entry: BookLesson;
  inText: boolean;
  lesson: string;
  page: string;
  source: string;
  excerpt: string;
  rank: number;
  picture?: Illustration;
}

const inLesson = (lesson: BookLesson, n: number) => lesson.pages[0] <= n && n <= lesson.pages[1];
const isWord = (word: string) => TextbookWordSchema.safeParse(word).success;

function proseZone(z: Zone): boolean {
  if (z.kind === 'para' && !z.role) return true;
  return (z.kind === 'group' || z.kind === 'para') && (z.role === 'poem' || z.role === 'passage');
}

/** 合篇里的诗句嵌在诗组内。只沿正文往下找，避免把习题内的段落当成课文。 */
function proseIds(pages: readonly ZonePage[]) {
  const ids = new Set<string>();
  function collect(z: Zone) {
    if (!proseZone(z)) return;
    ids.add(z.id);
    z.children?.forEach(collect);
  }
  for (const p of pages) if (p.kind === '正文') p.zones.forEach(collect);
  return ids;
}

/** 课后题可以和正文同页，甚至把段落和图包在题里。只取正文标过的图，题干以下的图也排除。 */
function proseIllustration(pages: readonly ZonePage[], word: string): Illustration | undefined {
  for (const p of pages) {
    if (p.kind !== '正文' || !p.illustrations?.length || !p.zones.some(proseZone)) continue;
    for (const { words, box } of p.illustrations) {
      if (!words.includes(word)) continue;
      const overlaps = ([l, t, r, b]: PermilleBox) => l < box[2] && t < box[3] && r > box[0] && b > box[1];
      let blocked = p.regions?.some(r => overlaps(r.box)) ?? false;
      walkZones(p.zones, z => {
        // 规则分块会把课后题记成 other，不能只检查 problem 与图框是否重叠。
        const task = z.kind === 'problem' || z.kind === 'sub' || z.kind === 'example' || z.role === 'exercise' || z.kind === 'other';
        if (task && box[3] > z.box[1]) blocked = true;
        if ((!proseZone(z) && z.kind !== 'figure' && overlaps(z.box)) || z.regions?.some(r => overlaps(r.box))) blocked = true;
      });
      if (!blocked) return { page: p.page, box };
    }
  }
}

/** 表尾的课号只给已经学完的课补充出处。合篇的字词按单篇正文定位，不把整课的表摊给每一首。 */
function listedWords(index: BookIndex, zones: BookZones, word: string, through: number) {
  const found = new Map<BookLesson, string>();
  const single = Array.from(word).length === 1;
  const tables = bookWordTables(index);
  for (const row of (single ? tables.zi : tables.ci)?.rows ?? []) {
    if (!row.words.includes(word)) continue;
    const entry = row.garden ? index.lessons.find(l => l.title === row.lesson) : lessonOfRow(index.lessons, row.sec, row.no);
    if (entry && entry.pages[1] <= through) found.set(entry, single ? '写字表' : '词语表');
  }
  if (single) {
    const list = index.lessons.find(l => l.kind === 'other' && l.title === '识字表');
    if (list) {
      const pages = index.pages.filter(p => inLesson(list, p.n));
      const sounds = literacySounds(pages, zoneBlocks(pages, pickBookZones(index, zones, pages.map(p => p.n)).pages));
      for (const l of index.lessons) {
        if (l.kind === 'other' || l.pages[1] > through || found.has(l)) continue;
        const label = literacyLabel(sounds, l);
        if (label && sounds[label][word]) found.set(l, '识字表');
      }
    }
  }
  return found;
}

export function recallInBook(index: BookIndex, zones: BookZones, through: number, word: string): Match[] {
  if (!isWord(word) || index.layout !== 'prose') return [];
  const listed = listedWords(index, zones, word, through);
  const single = Array.from(word).length === 1;
  const hits: Match[] = [];
  for (const lesson of index.lessons) {
    if (lesson.kind === 'other' || lesson.pages[0] > through || index.lessons.some(l => l.parent === lesson.title && inLesson(lesson, l.pages[0]))) continue;
    const all = index.pages.filter(p => inLesson(lesson, p.n));
    const pages = all.filter(p => p.n <= through).map(p => bookPartPage(p, lesson));
    const chosen = pickBookZones(index, zones, all.map(p => p.n), lesson).pages.filter(p => p.page <= through);
    const art = lesson.kind === 'lesson' ? proseIllustration(chosen, word) : undefined;
    // 题名、园地和字词表仍可查词，只有正文命中才配图。
    const body = art && proseIds(chosen);
    const inBody: boolean[] = [];
    const blocks = zoneBlocks(pages, chosen, index.layout, body ? { onBlock: (i, id) => { inBody[i] = body.has(id); } } : {});
    let source = listed.get(lesson), excerpt = '', title = false;
    let at: number | undefined, vocabularyAt: number | undefined;
    let picture: Illustration | undefined;
    for (const [i, b] of blocks.entries()) {
      const rows = b.refs.flatMap(r => {
        const line = pages.find(p => p.n === r.n)?.lines[r.i];
        return line ? [{ n: r.n, line }] : [];
      });
      if (b.kind === 'title' || b.kind === 'para' || b.role === 'passage' || b.role === 'poem') {
        // 只拼这个段落实际印出的行，跨行、跨页的词按最后一个字所在页算。
        const text = rows.map(r => r.line.text).join('').replace(/\s/g, '');
        const k = text.indexOf(word);
        if (k >= 0 && inBody[i]) picture = art;
        if (k < 0 || (at && b.kind === 'title') || excerpt) continue;
        let end = k + word.length;
        at = rows.find(r => (end -= r.line.text.replace(/\s/g, '').length) <= 0)?.n;
        if (b.kind === 'title') title = true;
        else excerpt = text.slice(Math.max(0, k - 12), k + word.length + 12);
        continue;
      }
      for (const { n, line } of rows) {
        const literacy = b.role === 'characters' || b.role === 'literacy' ||
          (b.kind === 'other' && line.chars.length >= 3 && line.chars.every(c => c.py));
        const writing = b.role === 'models' || b.role === 'writing';
        if (single && (literacy || writing) && line.chars.some(c => c.c === word)) {
          source ??= writing ? '写字栏' : '认字栏';
          vocabularyAt ??= n;
        } else if (b.role === 'vocabulary' && splitBookWords(line.chars, line.z, false).includes(word)) {
          source ??= '词语栏';
          vocabularyAt ??= n;
        }
      }
    }
    if (!at && !source) continue;
    const n = at ?? vocabularyAt ?? lesson.pages[0];
    const printed = pages.find(p => p.n === n)?.printed;
    const page = (at || vocabularyAt ? '' : '课文起页') + (printed ? '第' + printed + '页' : 'PDF 第' + n + '页');
    hits.push({ file: index.file, entry: lesson, inText: at !== undefined, lesson: lesson.title, page, source: source ?? (title ? '题名' : '正文'), excerpt,
      rank: (source ? 4 : 0) + (picture ? 2 : 0) + Number(title), picture });
  }
  return hits;
}

/** 认字时请老师口头回顾。只认话题绑定册的书签，字只出现在生字栏或附表里不算。 */
export async function learnedLessons(ws: Workspace, tutor: string, file: string, char: string) {
  if (canonicalSubject(ws.config.tutors[tutor]?.subject) !== '语文' || !await hasSchoolProgress(ws.root)) return [];
  const cache = join(ws.root, '.cotutor', 'textbooks');
  const index = await bookIndex(ws.paths.textbooks, cache, file, true);
  if (!index?.sha256 || index.layout !== 'prose') return [];
  const mark = (await readSchoolProgress(ws.root, index.sha256)).current?.page;
  if (!mark || !index.pages.some(p => p.n === mark && (p.printed ?? 0) > 0)) return [];
  const zones = await bookZones(ws.paths.textbooks, cache, index, undefined, true);
  return recallInBook(index, zones, mark, char)
    .filter(hit => hit.inText && hit.entry.kind === 'lesson')
    .slice(-3).reverse().map(({ entry }) => ({ entry: bookLessonKey(entry), title: lessonName(index.lessons, entry) }));
}

/** 在学册有书签才推定同版的更早学期已学完。旧册自己有标记时仍以它为界，撤销到空也尊重。 */
export async function recallMatches(ws: Workspace, tutor: string, now: Date, word: string, readOnly = false): Promise<Match[]> {
  if (!isWord(word) || canonicalSubject(ws.config.tutors[tutor]?.subject) !== '语文') return [];
  if (!await hasSchoolProgress(ws.root)) return [];
  const shelf = await tutorBooks(ws, tutor, now);
  if (!shelf.active) return [];
  const current = volume(shelf.active);
  const earlier = shelf.all.filter(f => {
    const v = volume(f);
    return current.term && v.edition === current.edition && v.order < current.order;
  }).reverse();
  const cache = join(ws.root, '.cotutor', 'textbooks');
  const hits: Match[] = [];
  const seen = new Set<string>();
  let marked = false;
  for (const file of [shelf.active, ...earlier]) {
    try {
      const index = await bookIndex(ws.paths.textbooks, cache, file, readOnly);
      if (!index?.sha256 || seen.has(index.sha256) || index.layout !== 'prose') continue;
      seen.add(index.sha256);
      const state = await readSchoolProgress(ws.root, index.sha256);
      const mark = state.current?.page;
      if (mark && !index.pages.some(p => p.n === mark && (p.printed ?? 0) > 0)) continue;
      if (file === shelf.active) marked = !!mark;
      if (!mark && (!marked || state.revision)) continue;
      const zones = await bookZones(ws.paths.textbooks, cache, index, undefined, readOnly);
      hits.push(...recallInBook(index, zones, mark ?? Infinity, word));
    } catch { /* 一册读不到，不影响别册。 */ }
  }
  return hits.sort((a, b) => b.rank - a.rank).slice(0, 5);
}

export async function lookupTextbook(ws: Workspace, tutor: string, now: Date, word: string, readOnly = false): Promise<string> {
  const hits = await recallMatches(ws, tutor, now, word, readOnly);
  return hits.map(h => h.file.replace(/\.pdf$/i, '') + '《' + h.lesson + '》' + h.page + '（' + h.source + '）' +
    (h.excerpt ? ' …' + h.excerpt + '…' : '')).join('\n') || '按学校进度没能查到出处，孩子是否学过还不确定。';
}

export async function recallPicture(ws: Workspace, tutor: string, now: Date, word: string): Promise<Buffer | null> {
  const [hit] = await recallMatches(ws, tutor, now, word);
  return hit?.picture ? textbookIllustration(ws.paths.textbooks, hit.file, hit.picture) : null;
}
