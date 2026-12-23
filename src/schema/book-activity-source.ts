/**
 * 数学题源稿里的交互约定。groups 依孩子的作答顺序列格名，fields 将每个主讲起点
 * 指到其中的一组空。讲法、题型和页码从原讲稿取得，示范答案只在家庭服务读取。
 */
import { z } from 'zod';
import type { Zone } from './zones.ts';
import { assignments, printedCells, tasks } from './book-reasoning.ts';

const position = z.number().min(0).max(1000);
const name = z.string().min(1).max(60).regex(/^[^\r\n]+$/);
const count = z.int().min(1).max(9);
const pair = z.tuple([count, count]);
const cells = {
  groups: z.array(z.array(name).min(1).max(10)).min(1).max(160),
  fields: z.array(z.array(z.int().min(0).max(1439)).min(1).max(10)).min(1).max(160),
  anchor: z.tuple([position, position]).optional(),
  pencil: position.optional(), extra: z.boolean().optional(), whole: z.boolean().optional(),
};
const headed = { ...cells, heading: name, badge: name };
const figure = { ...headed, rows: count, cols: count,
  picture: z.tuple([name, position, position, position, position]) };
export const GuideActivitySchema = z.discriminatedUnion('layout', [
  z.strictObject({ ...headed, layout: z.literal('reasoning'), task: z.enum(tasks) }),
  z.strictObject({ ...cells, layout: z.literal('custom') }),
  z.strictObject({ ...headed, layout: z.literal('array'), rows: count, cols: count, long: z.array(name) }),
  z.strictObject({ ...headed, layout: z.literal('meaning') }),
  z.strictObject({ ...headed, layout: z.literal('multiples'), motif: z.enum(['tangram', 'petals', 'plum', 'recall']),
    factor: count, gaps: z.array(name).min(1).max(9).optional(),
    lines: z.array(z.array(name).length(4)).max(16).optional() }),
  z.strictObject({ ...headed, layout: z.literal('family'), facts: z.array(z.tuple([count, count, count])).length(3) }),
  z.strictObject({ ...headed, layout: z.literal('missing') }),
  z.strictObject({ ...headed, layout: z.literal('machine') }),
  z.strictObject({ ...headed, layout: z.literal('game'), card: pair }),
  z.strictObject({ ...headed, layout: z.literal('share'), total: z.int().min(2).max(36),
    item: z.enum(['yogurt', 'honey', 'banana']), parts: z.array(count).min(1).max(9) }),
  z.strictObject({ ...headed, layout: z.literal('quotient'), withResult: z.boolean(),
    facts: z.array(z.tuple([z.int().min(1).max(81), count])).min(1).max(4), gaps: z.array(name).min(1).max(4) }),
  z.strictObject({ ...figure, layout: z.literal('baskets') }),
  z.strictObject({ ...figure, layout: z.literal('dotFacts') }),
]);
export type GuideActivity = z.infer<typeof GuideActivitySchema>;
type Item = Pick<Zone, 'kind' | 'regions' | 'teacher' | 'explanation'>;

export function activityProblems(q: Item): string[] {
  const a = q.teacher?.activity;
  if (!a) return q.teacher?.feedback ? ['交卷讲评缺少互动题配置'] : [];
  const method = q.explanation?.methods[0], teaching = q.teacher?.teaching;
  if (!method || !teaching || !q.teacher?.prep?.some(p => p.method === method.id)) return ['互动题缺少主讲法或逐问备课'];
  const errors: string[] = [];
  const starts = method.steps.filter((s, i) => !i || s.hit);
  if (starts.length !== a.fields.length || starts.length !== teaching.parts.length ||
    starts.some(s => !s.hit || !teaching.parts.some(p => p.hit === s.hit)))
    errors.push('主讲起点、作答映射和逐问备课没有一一对应');
  const ids = a.groups.flat(), used = new Set(a.fields.flat());
  if (new Set(ids).size !== ids.length || used.size !== ids.length || ids.some((_, i) => !used.has(i)) ||
      a.fields.some(indices => indices.length !== new Set(indices).size ||
        !a.groups.some(group => indices.every(i => group.includes(ids[i]))))) errors.push('答题格重复、遗漏或跨组');
  // 讲稿仍逐格示范。底下印有等号的四格在孩子作答时合成一个整式，不能跨行或跨问。
  const lines = a.layout === 'multiples' ? a.lines ?? [] : [];
  const joined = new Set(lines.flatMap(line => line.slice(1)));
  if (new Set(lines.flat()).size !== lines.length * 4 || lines.some(line => {
    const row = a.groups.find(group => group.includes(line[0]));
    return !row || line.some((id, i) => row[row.indexOf(line[0]) + i] !== id) ||
      a.fields.some(ix => ix.some(i => line.includes(ids[i])) && !line.every(id => ix.includes(ids.indexOf(id))));
  }) || a.groups.some(row => row.filter(id => !joined.has(id)).length > 9)) errors.push('整行算式跨组、重复或作答格过多');
  if (a.layout === 'multiples') {
    const factor = { tangram: 7, petals: 8, recall: 8, plum: 9 }[a.motif];
    const recall = a.motif === 'recall';
    const expectedStarts = recall ? ids.length : factor + Number(a.motif === 'plum');
    if (a.factor !== factor || a.fields.length !== expectedStarts ||
        lines.length !== (a.motif === 'petals' ? 2 * factor - 5 : 0) ||
        (recall ? a.groups.length !== 1 || a.gaps?.length !== ids.length || a.gaps.some(g => !/^(_[一二三四五六七八九十得]+|[一二三四五六七八九]+_)$/.test(g))
          : a.groups.length !== factor - 1 || a.gaps)) errors.push('口诀与图组、算式或留空不符');
    if (a.fields.some((row, i) => {
      const group = recall ? [ids[i]] : a.groups[Math.min(Math.max(0, i - 1), factor - 2)];
      return !group || row.length !== group.length || row.some((index, j) => ids[index] !== group[j]);
    })) errors.push('口诀起点与对应行不符');
  }
  // 同一格可以由总讲和专讲共用，但某一步不能偷偷把答案写到下一问。
  let part = -1;
  for (const [i, step] of method.steps.entries()) {
    if (!i || step.hit) part++;
    if (step.write?.some(w => !a.fields[part]?.some(j => ids[j] === w.at))) {
      errors.push('示范写入了当前小问以外的格子');
      break;
    }
  }
  const regions = q.regions ?? [];
  const printed = printedCells(a);
  if ((a.extra && a.pencil === undefined) || regions.length !== printed.length ||
    printed.some(id => !regions.some(r => r.id === id && (r.cell === 'blank' || r.cell === 'table') && r.kind === 'write')))
    errors.push('作答格与原题不符，附卷需页边入口');
  if (a.layout === 'reasoning') {
    const def = assignments[a.task];
    if (def.groups !== a.groups.length || a.groups.some(g => g.length !== def.row.length) ||
        !!a.extra !== (def.paper === 'extra') || !!a.whole !== def.whole || def.starts !== a.fields.length)
      errors.push('独立任务与答题顺序、整组批改或讲解起点不符');
    // 两步题先写两道算式，再填答句的两个数。同组里的两问也不能错接。
    if (a.fields.some((ix, i) => {
      const step = a.task === 'transfer' ? Math.floor(i / 2) : i;
      const expected = a.task === 'compare' || a.task === 'transfer' ? [step, step + 2]
        : a.task === 'pairs' ? [i] : def.row.map((_, j) => (def.groups === 1 ? 0 : i * def.row.length) + j);
      return ix.length !== expected.length || ix.some((v, k) => v !== expected[k]);
    })) errors.push('本问没有对应到自己的算式与作答位置');
  }
  if ('picture' in a && (a.picture[1] >= a.picture[3] || a.picture[2] >= a.picture[4])) errors.push('原图范围无效');
  if (a.layout === 'share' && (a.parts.length !== ids.length || a.parts.some(n => n < 2 || a.total % n)))
    errors.push('平均分份数与总数、格数不符');
  if (a.layout === 'quotient' && (a.gaps.length !== a.facts.length || ids.length !== a.facts.length * (a.withResult ? 3 : 2) ||
    a.facts.some(([total, each]) => total % each || total / each > 9) || a.gaps.some(g => g.split('_').length !== 2)))
    errors.push('口诀题的留空与算式不符');
  if ((a.layout === 'dotFacts' && ids.length !== 3) || (a.layout === 'baskets' && ids.length !== 2))
    errors.push('图与乘除算式的格数不符');
  return errors;
}
