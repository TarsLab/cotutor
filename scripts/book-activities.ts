/**
 * 从整册成品提取数学舞台和家庭服务共用的静态索引。只在讲稿制作时运行，
 * 避免不同孩子或并存的课页版本覆盖进程里的题型。运行时再核对当前页是否与索引一致。
 * node scripts/book-activities.ts <整册.zones.json> [--check]
 */
import { bookPages } from '../src/chalk/index.ts';
import { readFile, writeFile } from 'node:fs/promises';
import { checkCoverage, parseZonePack } from '../src/memory/textbook-pack.ts';
import { activityProblems } from '../src/schema/book-activity-source.ts';
import { teachingProblems, zonesKidPage, type PackedZone, type Zone } from '../src/schema/index.ts';
import type { CompiledActivity } from '../src/schema/book-activity.ts';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';

const [, , path, option] = process.argv;
if (!path || option && option !== '--check') throw new Error('需要整册讲稿包路径，可选 --check');
const { content } = parseZonePack(await readFile(path, 'utf8'));
if (content.source.sha256 !== SQUARES_SOURCE || content.layout !== 'math') throw new Error('不是对应版本的人教数学二上');
checkCoverage(content);
const printed = new Set(content.pages.map(p => p.printed));
if (Array.from({ length: 100 }, (_, i) => i + 1).some(n => !printed.has(n)))
  throw new Error('请用完整的 100 页讲稿，不能用局部样包覆盖索引');
const rows = new Map<string, CompiledActivity>();
function visit(q: PackedZone, page: number) {
  for (const child of q.children ?? []) visit(child, page);
  const activity = q.teacher?.activity;
  if (!activity) {
    if (content.revision >= 36 && q.explanation) throw new Error(q.id + '：讲解题缺少互动配置');
    return;
  }
  const main = q.explanation?.methods[0];
  if (rows.has(q.id) || !main || !q.teacher?.teaching || !['example','column','problem'].includes(q.kind))
    throw new Error(q.id + '：无效或重复的互动题');
  const problems = activityProblems(q).concat(teachingProblems(q.teacher.teaching, q.explanation));
  if (problems.length) throw new Error(q.id + '：' + problems.join('，'));
  const starts = main.steps.flatMap((s, i) => !i || s.hit ? [i] : []);
  rows.set(q.id, { page, kind: q.kind as CompiledActivity['kind'], method: main.id, starts, ...activity });
}
// 整册已逐页覆盖。即使一页所有题都被漏掉，也应在写入索引前发现。
const interactive = new Set<number>();
for (const page of content.pages) {
  const before = rows.size;
  for (const q of page.zones) visit(q, page.page);
  if (rows.size > before) interactive.add(page.page);
  else if (content.revision >= 36 && page.printed && page.printed <= 100)
    throw new Error('第 ' + page.printed + ' 页缺少互动题');
}
if (!rows.size) throw new Error('整册讲稿没有互动配置');
const file = new URL('../src/schema/book-activity-data.ts', import.meta.url);
const text = [
  '/** 数学互动题的公开题面和起点。由 scripts/book-activities.ts 从整册讲稿生成，不含备课和批改答案。 */',
  "import type { CompiledActivity } from './book-activity.ts';",
  'export const activities: Record<string, CompiledActivity> = {',
  ...Array.from(rows, ([key, value]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(value) + ','),
  '};', '',
].join('\n');
if (option === '--check') {
  if (text !== await readFile(file, 'utf8')) throw new Error('互动题索引与源稿不符');
  // 用成品逐问走服务端路径。配置可编译，仍可能有题型缺少批改或讲解。
  const { squareContext } = await import('../src/runtime/context/book-teaching.ts');
  const { squareRule, guideOnly } = await import('../src/runtime/journal/book-grade-rules.ts');
  const { pageParts } = await import('../src/schema/book-squares.ts');
  const { lessonFrames } = await import('../src/schema/book-lesson-steps.ts');
  const { pageCues } = await import('../src/schema/book-grid-voice.ts');
  const unpack = ({ label, say, children, ...q }: PackedZone): Zone =>
    ({ ...q, label: q.id, children: children?.map(unpack) });
  const covered = new Set<number>();
  let papers = 0, positions = 0;
  for (const lesson of content.lessons.filter(l => !l.parent)) {
    const pages = bookPages(lesson.pages.join('-'));
    if (!pages.length) throw new Error(lesson.title + '：整课页数超出打开范围');
    const items = [...rows.values()].filter(q => pages.includes(q.page));
    console.log(lesson.title + '  ' + new Set(items.map(q => q.page)).size + '/' + pages.length + ' 页，' + items.length + ' 个互动条目');
    for (const n of pages) covered.add(n);
  }
  for (const page of content.pages) {
    const sheet = { page: page.page, zones: page.zones.map(unpack) };
    const kid = zonesKidPage(sheet);
    const cells = new Set<string>();
    function check(q: Zone, shown: Zone) {
      q.children?.forEach((child, i) => check(child, shown.children![i]));
      if (!q.teacher?.activity) {
        if (content.revision >= 24 && q.explanation && interactive.has(sheet.page))
          throw new Error(q.id + '：互动页缺少教学入口');
        return;
      }
      if (shown.teacher) throw new Error(q.id + '：备课不能下发给孩子');
      if (!covered.has(sheet.page)) throw new Error(q.id + '：没有整课入口');
      const rule = squareRule(sheet, q.id);
      if (rule) papers++;
      if (!rule && !guideOnly(sheet, q.id)) throw new Error(q.id + '：未通过交题规则');
      if (rule && content.revision >= 19 && (!rule.feedback || rule.feedback.complete !== q.teacher.feedback?.complete ||
          rule.feedback.retry !== q.teacher.feedback.retry))
        throw new Error(q.id + '：批改时找不到对应的整题讲评和再试提醒');
      for (const id of rule?.answers.keys() ?? []) {
        if (cells.has(id)) throw new Error(q.id + '：同页多题使用同一个作答格 ' + id);
        cells.add(id);
      }
      for (const part of pageParts(q.id)) {
        const hit = q.explanation!.methods[0].steps[part.start].hit;
        const notes = q.teacher.teaching!.parts.find(p => p.hit === hit)!;
        if (!pageCues(q.id, part.start).length) throw new Error(part.key + '：缺少跟学配音');
        if (!part.cells.length) {
          const frame = lessonFrames(q.id, part.start)[0];
          const context = frame && squareContext({ base: '讲稿核对', key: part.key, revision: '0'.repeat(16),
            square: { cell: part.key, step: frame.step, phase: frame.phase } }, [sheet]);
          if (!context?.teacher.includes('本问「' + hit + '」重点：' + notes.focus) || context.cell)
            throw new Error(part.key + '：观察步骤缺少备课或误绑答格');
        }
        for (const cell of part.cells) {
          const context = squareContext({ base: '讲稿核对', key: part.key, revision: '0'.repeat(16),
            square: { cell, phase: 'write' } }, [sheet]);
          if (!rule?.answers.has(cell) || !context?.teacher.includes('本问「' + hit + '」重点：' + notes.focus))
            throw new Error(part.key + '：写到这一格时找不到对应的备课或批改 ' + cell);
        }
      }
    }
    sheet.zones.forEach((q, i) => check(q, kid.zones[i]));
    positions += cells.size;
  }
  console.log(interactive.size + ' 页，' + papers + ' 道可交卷，' +
    positions + ' 个作答位置，' + (rows.size - papers) + ' 个只跟学');
} else await writeFile(file, text);
console.log(rows.size + ' 道互动题，' + [...rows.values()].flatMap(q => q.starts).length + ' 个起点');
