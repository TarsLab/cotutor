/** 制作命令和换题测试共用的公开索引格式。只写可交给舞台的题面，不带讲词和备课。 */
import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { CompiledActivity } from '../src/schema/book-activity.ts';

export function activityIndexText(rows: ReadonlyMap<string, CompiledActivity>) {
  return [
    '/** 数学互动题的公开题面和起点。由 scripts/book-activities.ts 从整册讲稿生成，不含备课和批改答案。 */',
    "import type { CompiledActivity } from './book-activity.ts';",
    'export const activities: Record<string, CompiledActivity> = {',
    ...Array.from(rows, ([key, value]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(value) + ','),
    '};', '',
  ].join('\n');
}

// 起点、笔迹和批改规则在首次装载时建表。换题测试在隔离目录先写索引，再导入家庭服务。
const loader = (root: string) => (path: string) => import(pathToFileURL(join(root, 'src', path + '.ts')).href);
export async function withActivityIndex(text: string, run: (local: ReturnType<typeof loader>, root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'cotutor-new-activity-'));
  try {
    await cp(new URL('../src', import.meta.url), join(root, 'src'), { recursive: true });
    await symlink(new URL('../node_modules', import.meta.url), join(root, 'node_modules'), 'junction');
    await writeFile(join(root, 'src/schema/book-activity-data.ts'), text);
    await run(loader(root), root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
