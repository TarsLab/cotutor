/**
 * 家长点开课本练习记录才对照当前题稿统计。只看这份原件留下作答的页，不启动识图、批改或记账。
 * 退回到草稿的作答仍算练过。只返回定位与数量，不把笔迹、答案或核对凭据带出服务。
 */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { lessonActivities, withBookActivities } from '../../memory/textbook-activities.ts';
import { bookZones } from '../../memory/textbook-zones.ts';
import { mathPractice } from '../../runtime/journal/book-grid-grade.ts';
import { readSheet } from '../../runtime/journal/book-ink.ts';
import { proseReviews } from '../../runtime/journal/book-prose.ts';
import { walkZones, type BookIndex, type Workspace } from '../../schema/index.ts';

export async function parentPractice(ws: Workspace, cache: string, index: BookIndex) {
  const math = index.layout === 'math';
  if (!math && index.layout !== 'prose') return [];
  const source = index.sha256 ?? index.sha;
  if (!/^[0-9a-f]{16,64}$/.test(source) || (math && source.length !== 64)) return [];
  const dir = join(ws.root, math ? 'book-ink' : 'book-prose', source);
  const files = new Set(await readdir(dir).catch(e => { if (e.code === 'ENOENT') return []; throw e; }));
  const pages = index.pages.filter(p => files.has(p.n + '.json'));
  if (!pages.length) return [];
  const { vault } = await bookZones(ws.paths.textbooks, cache, index, pages.map(p => p.n), true);
  const rows = [];
  for (const { n, printed } of pages) {
    const sheet = vault[n];
    if (!sheet) continue;
    const items = math
      ? await withBookActivities(lessonActivities([sheet], source), async () =>
          mathPractice(sheet, await readSheet(ws.root, source, n)), source)
      : await proseReviews(ws.root, source, sheet);
    if (!items.length) continue;
    const lesson = index.lessons.find(l => l.pages[0] <= n && n <= l.pages[1])?.title;
    const labels = new Map<string, string>();
    walkZones(sheet.zones, z => { labels.set(z.id, z.label); });
    for (const { zone, practiced, checked, pending } of items)
      rows.push({ page: n, printed, lesson, zone, label: labels.get(zone) ?? zone, practiced, checked, pending });
  }
  return rows;
}
