/**
 * 用会员发布时的检查逐课核对整册数学讲稿，只读成品，不生成应用源码。
 * node scripts/book-activities.ts <整册.zones.json> [--check]
 */
import { readFile } from 'node:fs/promises';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkBookActivities } from '../src/runtime/journal/book-guide-check.ts';

const [, , path, option] = process.argv;
if (!path || option && option !== '--check') throw new Error('需要整册讲稿包路径，可选 --check');
const { content } = parseZonePack(await readFile(path, 'utf8'));
const { rows, lessons, pages, papers, positions, guides } = checkBookActivities(content);
for (const lesson of lessons) console.log(lesson);
console.log(pages + ' 页，' + papers + ' 道可交卷，' + positions + ' 个作答位置，' + guides + ' 个只跟学');
console.log(rows.size + ' 道互动题，' + [...rows.values()].flatMap(q => q.starts).length + ' 个起点');
