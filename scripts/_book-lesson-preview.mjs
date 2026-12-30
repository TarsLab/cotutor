/**
 * 二年级单文件探针仅在临时浏览器加载当前题的公开脚本。跟学按主讲起点、作答按卷面行号
 * 分开授权，合批时每行都必须指向同一作答程序。家庭服务的安装与验签路径不变。
 */
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toolStarts } from '../src/schema/book-teaching-tool.ts';
import { walkZones } from '../src/schema/zones.ts';

export async function previewLessonTools(tab, pages, plans) {
  const bindings = new Map();
  const key = (page, zone, mode, slot, start) => JSON.stringify([String(page), zone, mode, slot, start]);
  for (const page of pages) walkZones(page.zones, q => {
    const plan = plans[q.id];
    if (!plan || plan.page !== page.page) return;
    q.explanation?.follow?.entries.forEach((entry, i) => {
      const ref = entry.stage?.instrument;
      if (entry.kind === 'lesson' && ref?.api === 2 && ref.modes[0] === 'guide' && ref.id.startsWith('scene-'))
        bindings.set(key(page.page, q.id, 'guide', ref.slot, plan.starts[i]), ref.id);
    });
    plan.paper?.rows.forEach(({ sheet }, i) => {
      if (sheet.id.startsWith('sheet-') && q.teacher?.paper?.rows[i]?.sheet.id === sheet.id)
        bindings.set(key(page.page, q.id, 'answer', 'answer', i), sheet.id);
    });
  });
  if (!bindings.size) return;
  const root = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
  const { toolReader } = await import(pathToFileURL(resolve(root, 'tools/guide-audio/instruments.mjs')));
  const read = toolReader();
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
    await route.fulfill({ json: { sha256, bytes: bytes.length,
      ...(starts.length > 1 && { grants: starts.map(start => ({ start })) }),
      ...(params.get('known') === sha256 ? {} : { source: bytes.toString('utf8') }) } });
  });
}
