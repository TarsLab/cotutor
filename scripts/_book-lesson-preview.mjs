/**
 * 二年级单文件探针在临时浏览器中按制稿仓的真实引用供图。仅用于本地预览，
 * 只处理本次课页的小问、槽位和跟学请求，家庭服务的安装与验签路径不变。
 */
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toolStarts } from '../src/schema/book-teaching-tool.ts';
import { walkZones } from '../src/schema/zones.ts';

export async function previewLessonTools(tab, pages, plans) {
  const bindings = new Map();
  for (const page of pages) walkZones(page.zones, q => {
    const plan = plans[q.id];
    if (!plan) return;
    q.explanation?.follow?.entries.forEach((entry, i) => {
      const ref = entry.stage?.instrument;
      if (entry.kind === 'lesson' && ref?.api === 2 && ref.modes[0] === 'guide' && ref.id.startsWith('scene-'))
        bindings.set([page.page, q.id, plan.starts[i], ref.slot].join('/'), ref);
    });
  });
  if (!bindings.size) return;
  const root = process.env.COTUTOR_GUIDES ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url));
  const { toolReader } = await import(pathToFileURL(resolve(root, 'tools/guide-audio/instruments.mjs')));
  const read = toolReader();
  await tab.route('**/api/kid/textbook/tool?*', async route => {
    const params = new URL(route.request().url()).searchParams;
    const [start] = toolStarts(params) ?? [];
    const ref = bindings.get([params.get('page'), params.get('id'), start, params.get('slot')].join('/'));
    if (!ref || params.get('mode') !== 'guide') return route.fulfill({ status: 403 });
    const bytes = read(ref.id, ref.api);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await route.fulfill({ json: { sha256, bytes: bytes.length,
      ...(params.get('known') === sha256 ? {} : { source: bytes.toString('utf8') }) } });
  });
}
