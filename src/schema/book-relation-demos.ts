/**
 * 制稿和安装时对照物品、题面数量、主讲教具和跟学示范。只核算可由条件确定的式子和数，
 * 开放题示例不限定孩子自己能提什么问题，自评不预设回答。
 */
import type { GuideActivity } from './book-activity-source.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import type { BookExplanation } from './book-explanation.ts';
import { checkDemos, type Demonstration } from './book-exercise-material.ts';
import { product, quotient } from './book-lesson-story.ts';
import { currentRelation, wordMaterial, type RelationModel } from './book-relation-source.ts';
import { comparePacks } from './book-relations.ts';
import { wordWork } from './book-word-steps.ts';

type Source<K extends GuideActivity['layout']> = Extract<GuideActivity, { layout: K }>;
const measured = (expression: string, unit: string) => expression + '（' + unit + '）';
const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '');

type Share = { total: number; each: number } | { total: number; parts: number };
const shareBySize = (total: number, each: number): Share => ({ total, each });
const shareByCount = (total: number, parts: number): Share => ({ total, parts });
const answer = (numbers: number[], ...terms: string[]) => ({ numbers, terms });

// 纸上可以重复列式或把几道式子写在同一行。只认完整等式，不能让旧算式混在新讲稿里。
function checkMain(script: BookExplanation, rows: (Demonstration | null)[], shares: Share[], groups: number[][], intermediate: string[] = []) {
  const expected = new Set([...rows.flatMap(row => row ?? []).flatMap(line => typeof line === 'string' ? [line] : []),
    ...intermediate].flatMap(line => compact(line).split(',')));
  for (const { tool, share, groups: bundle, paper } of script.methods[0].steps) {
    if (tool?.kind === 'share' && !shares.some(item => item.total === share?.total &&
      ('each' in item ? 'each' in tool && item.each === tool.each : 'parts' in tool && item.parts === tool.parts))) return false;
    if (bundle && !groups.some(([each, count]) => each === bundle.each && Math.max(bundle.from, bundle.to) <= count)) return false;
    for (const equation of compact(paper?.replaceAll('　', ',') ?? '').match(/\d+[×÷+]\d+=\d+(?:\(\p{Script=Han}+\))?/gu) ?? []) {
      if (!expected.has(equation)) return false;
    }
  }
  return checkDemos(script, rows);
}

export function publicWord(a: Source<'word'>, script: BookExplanation) {
  const m = a.material;
  if (!m || !wordMaterial.safeParse(m).success || !!m.container !== (a.model === 'pencils')) return;
  const icon = { caps: 'caterpillar', pencils: 'pencil', prices: 'pencil', pots: 'flower' }[a.model];
  if (m.icon !== 'dot' && m.icon !== icon) return;
  const plan = { ...a, material: m }, work = wordWork(plan);
  const rows = a.fields.map(([i]) => {
    const lines = work.slice(0, i + 1);
    return [...lines.map(r => measured(r.formula, r.units[0])), answer(lines.map(r => r.result), ...lines.map(r => r.result + r.units[0]))];
  });
  const [x, y, z] = a.numbers;
  const shares = a.model === 'caps' ? [shareBySize(x, y), shareByCount(x, z)] : a.model === 'prices' ? [shareByCount(x, y)] : [];
  const groups = a.model === 'pencils' ? [[x, y]] : a.model === 'pots' ? [[z, x / y]] : [];
  if (checkMain(script, rows, shares, groups)) return plan;
}

function checkRelation(m: RelationModel, script: BookExplanation) {
  const check = (rows: (Demonstration | null)[], shares: Share[] = [], groups: number[][] = []) =>
    checkMain(script, rows, shares, groups);
  switch (m.kind) {
    case 'reflection': return true;
    case 'divide': case 'contrast': {
      const { total, parts } = m, each = total / parts;
      const share = m.kind === 'divide' && m.mode === 'share';
      const first = measured(quotient(total, parts), share ? m.groupUnits[0] : '元');
      const second = measured(quotient(total, each), m.kind === 'contrast' ? m.unit : m.units[0]);
      if (m.kind === 'contrast') return check([[[total]], [first, second]]);
      return share ? check([[first, [each]], [second, [parts]]], [shareBySize(total, parts), shareByCount(total, each)])
        : check([[answer([total, parts], m.item, m.units[0])], [first, [each]], [[total, each]], [second, [parts]], [measured(product(each, parts), '元')]],
          [shareByCount(total, parts), shareBySize(total, each)]);
    }
    case 'compare': {
      const { buy, packs } = m, { totals, best } = comparePacks(packs, buy);
      const bestSize = packs[best][0];
      if (!buy) {
        const prices = totals.slice().sort((a, b) => a - b);
        return check([...packs.map(([size, price], i) => [measured(quotient(price, size), '元'), [totals[i]]]),
          [answer([bestSize], m.units[0]), [prices[1] - prices[0]]]], packs.map(([size, price]) => shareByCount(price, size)));
      }
      const rows: (Demonstration | null)[] = [null];
      packs.forEach(([size, price], i) => {
        const n = buy / size;
        rows.push([n === 1 ? [size] : measured(product(price, n), '元'), i === packs.length - 1 ? answer([bestSize], m.units[0]) : [totals[i]]]);
      });
      return checkMain(script, rows, packs.map(([size]) => shareBySize(buy, size)), packs.map(([size, price]) => [price, buy / size]),
        packs.map(([size]) => measured(quotient(buy, size), '包')));
    }
    case 'ask': {
      const price = m.total / m.count;
      return check([null, [answer([m.count, m.total], m.item, m.unit)], [[price]], null,
        [[m.more, price]], [answer([m.more], m.unit)]], [shareByCount(m.total, m.count)], [[price, m.more]]);
    }
    case 'shop': {
      const { first, second, items: [[, a], [bName, b], [cName, c]], example } = m;
      const one = [measured(product(a, first), '元'), [a * first]];
      if (!m.equivalent) return check([one, [measured(quotient(second, b), m.units[bName][0])],
        [answer([example], cName), measured(quotient(example, c), m.units[cName][0])]], [shareBySize(second, b)], [[a, first]]);
      const two = [measured(product(b, second), '元'), [b * second]];
      return check([null, [[a]], one, [[b]], two, [[second]], two, [[c]], [answer([example], cName), measured(product(c, example), '元')]],
        [], [[a, first], [b, second]]);
    }
    case 'rules': {
      const examples = m.examples.map(n => quotient(n, n) + '，' + quotient(n, 1));
      return check([...m.expressions.map(expr => [expr + '=' + parseArithmetic(expr)!.result]), examples],
        [], m.expressions.map(expr => {
          const { b, result } = parseArithmetic(expr)!;
          return [b, result];
        }));
    }
    case 'family': case 'brushes': {
      const { each, groups, unit, groupUnit } = m, total = each * groups;
      const mul = measured(product(each, groups), unit);
      const byGroup = measured(quotient(total, groups), unit), bySize = measured(quotient(total, each), groupUnit);
      return m.kind === 'family' ? check([[mul], [bySize], [byGroup]], [shareBySize(total, each), shareByCount(total, groups)])
        : check([[[each]], [mul], [byGroup], [bySize]], [shareBySize(total, each), shareByCount(total, groups)]);
    }
    case 'split': return check([[[m.parts]], [measured(quotient(m.total, m.parts), m.units[0])]], [shareByCount(m.total, m.parts)]);
    case 'draw': {
      const { rows, cols } = m, total = rows * cols;
      return check([[product(rows, cols)], [product(cols, rows)], [quotient(total, rows)], [quotient(total, cols)]], [], [[total, 1]]);
    }
  }
}

export function publicRelation(a: Source<'relations'>, script: BookExplanation) {
  const model = currentRelation.safeParse(a.model);
  if (model.success && checkRelation(model.data, script)) return { ...a, model: model.data };
}
