/** 制作命令和换题测试共用的公开索引格式。只写可交给舞台的题面，不带讲词和备课。 */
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
