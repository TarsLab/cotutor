/**
 * 二年级单文件探针仅在临时浏览器加载当前题的公开脚本。跟学按主讲起点、作答按卷面行号
 * 分开授权，合批时每行都必须指向同一作答程序。沙盒服务按教师稿摘要取本地批改脚本。
 */
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toolStarts } from '../src/schema/book-teaching-tool.ts';
import { walkZones } from '../src/schema/zones.ts';

async function lessonReader() {
  const root = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
  const { toolReader } = await import(pathToFileURL(resolve(root, 'tools/guide-audio/instruments.mjs')));
  return toolReader();
}

export async function previewLessonJudges(root, handle) {
  const { withSheetPreview } = await import('../src/runtime/journal/book-sheet-grade.ts');
  const read = await lessonReader();
  const judge = (_source, id) => id.startsWith('judge-') ? read(id, 2).toString('utf8') : undefined;
  return (req, res) => withSheetPreview(root, judge, () => handle(req, res));
}

export async function previewLessonTools(tab, pages, plans, delivery) {
  const bindings = new Map();
  // 二下的同一题可能同时用线索卡和手动教具。只给本问登记的那一个公开脚本授权。
  const motion = new Set(['time-workbench', 'time-workbench-span', 'unit-workbench', 'regroup-bench', 'zoom-workbench', 'wayfinder-trip']);
  const key = (page, zone, mode, slot, start) => JSON.stringify([String(page), zone, mode, slot, start]);
  for (const page of pages) walkZones(page.zones, q => {
    const plan = plans[q.id];
    if (!plan || plan.page !== page.page) return;
    q.explanation?.follow?.entries.forEach((entry, i) => {
      for (const [slot, id] of Object.entries(entry.stage?.views ?? {}))
        if (/^(?:trial-|page-|example-)/.test(id))
          bindings.set(key(page.page, q.id, 'paper', slot, plan.starts[i]), id);
      const ref = entry.stage?.instrument;
      if (entry.kind === 'lesson' && ref?.api === 2 && ref.modes[0] === 'guide' &&
          (ref.id.startsWith('scene-') || (ref.params.manualNext === true && motion.has(ref.id))))
        bindings.set(key(page.page, q.id, 'guide', ref.slot, plan.starts[i]), ref.id);
    });
    plan.paper?.rows.forEach(({ sheet }, i) => {
      if (sheet.id.startsWith('sheet-') && q.teacher?.paper?.rows[i]?.sheet.id === sheet.id)
        bindings.set(key(page.page, q.id, 'answer', 'answer', i), sheet.id);
    });
  });
  if (!bindings.size) return;
  const read = await lessonReader();
  await tab.route('**/api/kid/textbook/tool?*', async route => {
    const params = new URL(route.request().url()).searchParams;
    const starts = toolStarts(params);
    if (!starts || ['page', 'id', 'mode', 'slot'].some(k => params.getAll(k).length !== 1))
      return route.fulfill({ status: 403 });
    const ids = starts.map(start => bindings.get(key(params.get('page'), params.get('id'), params.get('mode'), params.get('slot'), start)));
    const [id] = ids;
    if (!id || ids.some(value => value !== id)) return route.fulfill({ status: 403 });
    const bytes = read(id, 2);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (delivery && params.get('known') !== sha256) {
      delivery.sourceBytes += bytes.length;
      delivery.sources++;
    }
    await route.fulfill({ json: { sha256, bytes: bytes.length,
      ...(starts.length > 1 && { grants: starts.map(start => ({ start })) }),
      ...(params.get('known') === sha256 ? {} : { source: bytes.toString('utf8') }) } });
  });
}
