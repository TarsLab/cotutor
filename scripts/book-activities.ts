/**
 * 从整册成品提取数学舞台和家庭服务共用的静态索引。只在讲稿制作时运行，
 * 避免不同孩子或并存的课页版本覆盖进程里的题型。运行时再核对当前页是否与索引一致。
 * node scripts/book-activities.ts <整册.zones.json> [--check]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';

const [, , path, option] = process.argv;
if (!path || option && option !== '--check') throw new Error('需要整册讲稿包路径，可选 --check');
const { content } = parseZonePack(await readFile(path, 'utf8'));
const checked = option === '--check'
  ? (await import('../src/runtime/journal/book-guide-check.ts')).checkBookActivities(content)
  : undefined;
const { rows } = checked ?? activityIndex(content);
const file = new URL('../src/schema/book-activity-data.ts', import.meta.url);
const text = [
  '/** 数学互动题的公开题面和起点。由 scripts/book-activities.ts 从整册讲稿生成，不含备课和批改答案。 */',
  "import type { CompiledActivity } from './book-activity.ts';",
  'export const activities: Record<string, CompiledActivity> = {',
  ...Array.from(rows, ([key, value]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(value) + ','),
  '};', '',
].join('\n');
if (checked) {
  if (text !== await readFile(file, 'utf8')) throw new Error('互动题索引与源稿不符');
  const { lessons, pages, papers, positions, guides } = checked;
  for (const lesson of lessons) console.log(lesson);
  console.log(pages + ' 页，' + papers + ' 道可交卷，' + positions + ' 个作答位置，' + guides + ' 个只跟学');
} else await writeFile(file, text);
console.log(rows.size + ' 道互动题，' + [...rows.values()].flatMap(q => q.starts).length + ' 个起点');
