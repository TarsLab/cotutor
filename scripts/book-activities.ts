/**
 * 用会员发布时的检查逐课核对整册数学讲稿，只读成品，不生成应用源码。
 * node scripts/book-activities.ts <整册.zones.json> [--check | --audit]
 */
import { readFile } from 'node:fs/promises';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { practicePage } from '../src/ui/stage/book-practice-questions.ts';
import { activityAudit } from './_book-activity-audit.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkBookActivities } from '../src/runtime/journal/book-guide-check.ts';

const [, , path, option, ...rest] = process.argv;
if (!path || rest.length || (option !== undefined && !['--check', '--audit'].includes(option)))
  throw new Error('需要整册讲稿包路径，可选 --check 或 --audit');
const { content } = parseZonePack(await readFile(path, 'utf8'));
const { rows, lessons, pages, papers, positions, guides } = checkBookActivities(content,
  page => new Set(practicePage(bookGuideAreas(page)).map(q => q.zone)));
const entries = [...rows.values()].reduce((n, q) => n + q.starts.length, 0);
if (option === '--audit') {
  const report = activityAudit(content);
  if (report.total.questions !== rows.size || report.total.papers !== papers || report.total.entries !== entries)
    throw new Error('源稿与家庭服务统计不符');
  console.log(JSON.stringify(report, null, 2));
} else {
  for (const lesson of lessons) console.log(lesson);
  console.log(pages + ' 页，' + papers + ' 道可交卷，' + positions + ' 个作答位置，' + guides + ' 个只跟学');
  console.log(rows.size + ' 道互动题，' + entries + ' 个起点');
}
