/**
 * 原图练习的批改依据。家庭服务由题面的分组、算式和教具推算答案，再逐格校对讲稿。
 * 格子的书写次序可能与示范次序不同。翻卡换的是整张题，不能把演示的积拿来批改。
 */
import { missingFactor, type IllustrationPlan, type IllustrationTask } from '../../schema/book-illustration.ts';
import { practiceTool } from '../../schema/book-math.ts';
import { exerciseRegions } from '../../schema/book-regions.ts';
import { answerRegion } from '../../schema/book-reasoning.ts';
import type { Zone } from '../../schema/index.ts';

/** 同一行的条件、算式与答数要能组成同一种解法。示范和孩子分次写的答案共用。 */
export function illustrationRow(task: IllustrationTask, read: (string | undefined)[], expected: string[]) {
  const fits = (values: string[]) => read.every((value, i) => value === undefined || value === values[i]);
  if (task === 'brushes') {
    const total = Number(expected[2]);
    for (let each = 1; each <= total; each++) {
      const groups = total / each;
      if (Number.isInteger(groups) && fits([each, groups, total, each, groups].map(String))) return true;
    }
    return false;
  }
  if (task === 'calendar' || task === 'objects') {
    const [a, b, product] = expected;
    return +a * +b === +product && (fits(expected) || fits([b, a, product]));
  }
  return fits(expected);
}

// 换图不改数量关系的教具按图核对。能修改数值的题，所有数量从题面取得。
function values(p: IllustrationPlan) {
  const divide = (total: number, divisor: number) => [total / divisor, total, divisor, total / divisor];
  switch (p.task) {
    case 'apples': return [...divide(p.total, p.material.parts), ...divide(p.total, p.material.each)];
    case 'circles': return [...divide(p.material.each * p.berryGroups, p.material.each), ...divide(p.dotTotal, p.material.parts)];
    case 'brushes': {
      const { each, parts } = p.material;
      return [each, ...divide(p.total, each), parts, ...divide(p.total, parts)];
    }
    case 'products': case 'fact': return p.facts.map(([a, b]) => a * b);
    case 'calendar': {
      const each = p.material.columns.length;
      return p.weeks.flatMap(n => [each, n, each * n]);
    }
    case 'keys': return [p.material.white, p.material.black.length].map(n => n * p.diagram.octaves);
    case 'grid': {
      const { rows, cols, side } = p.diagram;
      return [rows * cols, rows * cols, side * side];
    }
    case 'group': return p.pairs.flatMap(([, n], i) => {
      const first = p.material.first[i];
      return first ? [n + first, n] : [n];
    });
    case 'jump': return p.jumps.flatMap(([start, delta], i) => p.groups[i].map((_, j) => start + (j + 1) * delta));
    case 'petals': return p.material.factors.map(n => p.factor * n);
    case 'objects': return p.counts.flatMap((n, i) => {
      const { each } = p.material.sets[i];
      return [each, n, each * n];
    });
    case 'missing': return p.equations.map(s => missingFactor(s)?.groups);
  }
}

export function illustrationAnswers(p: IllustrationPlan, q: Zone) {
  const steps = q.explanation?.methods[0].steps;
  if (!steps?.length) return;
  const ids = p.groups.flat();
  const writes = steps.flatMap(s => s.write ?? []);
  const regions = exerciseRegions(q);
  if (p.extra && (writes.length || regions.length)) return;
  if (p.task === 'cards') return [String(p.card[0] * p.card[1])];
  if (p.task === 'cake') {
    const { groups, berries } = p.diagram;
    return [groups + '块' + p.material.food + '，每块' + berries + p.material.fruitUnits[0] + p.material.fruit];
  }
  if (p.task === 'links') {
    const tool = practiceTool(q.explanation, 0);
    if (tool?.mode !== 'links' || tool.flowers.length !== ids.length) return;
    const last = tool.starts.at(-1)!;
    const lines = steps[last + steps[last].partSteps! - 1].links;
    if (lines?.length !== ids.length) return;
    const pairs = p.leaves.map(n => p.flowers.indexOf(p.factor * n));
    if (pairs.some((j, i) => j < 0 || lines[i][0] !== tool.leaves[i].name || lines[i][1] !== tool.flowers[j].name)) return;
    return pairs.map(String);
  }
  if (writes.length !== ids.length || regions.length !== ids.length ||
      !ids.every(id => regions.some(r => r.id === id && answerRegion(r)))) return;
  const numbers = values(p);
  if (numbers?.length !== ids.length || numbers.includes(undefined)) return;
  const byId = new Map(writes.map(w => [w.at, w.text]));
  const answers: string[] = [];
  for (const row of p.groups) {
    const actual = row.map(id => byId.get(id) ?? '');
    const expected = numbers.slice(answers.length, answers.length + row.length).map(String);
    // 主讲的装盒方式随稿，孩子可选其他能平均装完的分法。
    const valid = p.task === 'brushes' ? actual.every((v, i) => v === expected[i]) : illustrationRow(p.task, actual, expected);
    if (!valid || actual.some(v => !v)) return;
    answers.push(...actual);
  }
  return answers;
}
