/**
 * 数量关系教具按题面排实物、价签和点阵。舞台和跟学稿校验共用每排的起终点、
 * 经过的组数和示范行数。一排的标题取本步字幕，换稿时跟着字幕一起换。
 */
import { exchangeCost, relationShop, shopDemoLines, shopEntries, shopGroups } from './book-shop.ts';
import type { RelationPlan } from './book-activity.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { swipe, tap, type Point } from './book-lesson-story.ts';
import { comparePacks, type RelationModel } from './book-relations.ts';

type Model<K extends RelationModel['kind']> = Extract<RelationModel, { kind: K }>;
export type Bundle = { item: string; size: number; label?: string };
type Band = { label: string; groups: Bundle[] };
export type RelationPicture = { kind: 'relations'; index: number } & (
  | { display: 'groups'; bands: Band[] }
  | { display: 'grid'; columns: boolean; rows: number; cols: number }
  | { display: 'memory'; thought: string }
);

export function groupCenter(i: number, n: number, row: number, rows: number): Point {
  return [400 + (i - (n - 1) / 2) * Math.min(292, 748 / n), rows === 1 ? 178 : 90 + row * 166];
}
const repeat = (n: number, item: string, size = 1, label?: string) =>
  Array.from({ length: n }, () => ({ item, size, label }));

// 一排只有一组时改用点按。是否逐组报数由该问决定，单独一组也可能需要读数。
function groups(index: number) {
  const bands: Band[] = [];
  const picture: RelationPicture = { kind: 'relations', index, display: 'groups', bands };
  const plan = layout(picture);
  function line(items: Bundle[], counted = true) {
    bands.push({ label: '', groups: items });
    plan.add(items.length === 1 ? 'ready' : 'count', undefined, counted ? items.length : undefined);
  }
  function finish(demo = 1): LessonLayout {
    bands.forEach(({ groups }, i) => {
      const at = (k: number) => groupCenter(k, groups.length, i, bands.length);
      plan.frames[i].action = groups.length === 1 ? tap(...at(0)) : swipe(at(0), at(groups.length - 1));
    });
    plan.show(demo);
    return { picture, frames: plan.frames, pictureFor: lines => ({
      ...picture, bands: bands.map(({ groups }, i) => ({ label: lines[i].caption!, groups })),
    }) };
  }
  return { line, finish };
}

function compare({ packs, buy, item, units: [unit] }: Model<'compare'>, index: number) {
  const { line, finish } = groups(index);
  const { totals } = comparePacks(packs, buy);
  if (buy && index === 0) {
    line(packs.map(([size, price]) => ({ item, size, label: price + ' 元' })));
    return finish();
  }
  const last = index === packs.length;
  if (!buy && last) {
    line(totals.map((price, i) => ({ item, size: 1, label: packs[i][0] + ' ' + unit + '装，每' + unit + ' ' + price + ' 元' })));
  } else if (!buy) {
    line(repeat(packs[index][0], item));
  } else {
    const [size, price] = packs[index - 1], n = buy / size;
    line(repeat(n, item, size, price + ' 元'), n > 1);
    if (last) line(packs.map(([k], i) => ({ item, size: buy, label: k + ' ' + unit + '装，' + totals[i] + ' 元' })));
  }
  return finish(2);
}

function ask({ item, total, count, more }: Model<'ask'>, index: number) {
  const { line, finish } = groups(index);
  const price = total / count;
  if (!index) line([price, price * more].map(v => ({ item: '钱', size: 1, label: v + ' 元' })), false);
  else if (index < 4) line(repeat(count, item));
  else line(repeat(more, item, 1, price + ' 元'));
  return finish();
}

function shop(model: Model<'shop'>, index: number) {
  const m = relationShop(model), step = shopEntries(m)[index];
  const { line, finish } = groups(index);
  const unknown = exchangeCost(m)?.equivalent;
  const priced = ({ name, price }: typeof m.items[number]) => ({ item: name, size: 1, label: price + ' ' + m.money[0] });
  if (step.phase === 'intro') {
    line([...m.items.map(priced), ...(unknown ? [{ item: unknown.name, size: 1, label: '？' + m.money[0] }] : [])], false);
  } else {
    const { selected, count } = shopGroups(m, step.question);
    if (step.question.kind === 'equivalent') {
      line(repeat(count, selected[0].name));
      line(repeat(1, unknown!.name), false);
    } else if (step.phase === 'observe' || step.phase === 'ask') line(selected.map(priced), false);
    else if (selected.length > 1) line(selected.map(priced));
    else line(Array.from({ length: count }, () => priced(selected[0])));
  }
  return finish(shopDemoLines(step, 'relations'));
}

// 回忆卡只在点开后出现。开场和各行分别取题稿里的卡面。
function reflection({ opening, rows }: Model<'reflection'>, index: number) {
  const thought = index ? rows[index - 1].thought : opening;
  const plan = layout({ kind: 'relations', index, display: 'memory', thought });
  plan.add('ready', tap(400, 166));
  plan.show();
  return plan;
}

function divide({ item, total, parts, mode }: Model<'divide'>, index: number) {
  const { line, finish } = groups(index);
  const each = total / parts;
  if (mode === 'share') {
    line(repeat(each, item, parts));
    if (index === 1) line(repeat(parts, item));
    return finish(2);
  }
  line(repeat(index === 2 ? 1 : parts, item, 1, index < 2 ? '？元' : each + ' 元'), index !== 2);
  return finish(index === 1 || index === 3 ? 2 : 1);
}

function equalGroups(model: Model<'family' | 'brushes'>, index: number) {
  const { line, finish } = groups(index);
  const { each: size, groups: n, item } = model;
  if (index === 0) line(repeat(size, item));
  if (model.kind === 'family' || index > 0) line(repeat(n, item, size));
  if (index === 2) line(repeat(size, item));
  return finish();
}

function rules({ expressions, examples: [example] }: Model<'rules'>, index: number) {
  const { line, finish } = groups(index);
  if (index === expressions.length) {
    line(repeat(1, '点', example), false);
    line(repeat(example, '点'));
    return finish(2);
  }
  const { b, result } = parseArithmetic(expressions[index])!;
  line(repeat(result, '点', b), result > 1);
  return finish();
}

function split({ total, parts, token, units: [unit] }: Model<'split'>, index: number) {
  const { line, finish } = groups(index);
  line(repeat(parts, '一段', 1, '？' + unit));
  if (index) line(repeat(parts, token, total / parts));
  return finish();
}

function contrast({ item, total, parts }: Model<'contrast'>, index: number) {
  const { line, finish } = groups(index);
  line(repeat(parts, item, 1, '？元'));
  line(repeat(parts, item, 1, total / parts + ' 元'));
  return finish(index ? 2 : 1);
}

export function dotGrid({ rows, cols }: { rows: number; cols: number }) {
  const dx = Math.min(110, 594 / cols), dy = Math.min(91, 273 / rows);
  const point = (row: number, col: number): Point => [400 + (col - (cols - 1) / 2) * dx, 172 + (row - (rows - 1) / 2) * dy];
  return { point, dx, dy };
}
function draw({ cols, rows }: Model<'draw'>, index: number) {
  const columns = index % 2 === 0, { point } = dotGrid({ cols, rows });
  const plan = layout({ kind: 'relations', index, display: 'grid', columns, cols, rows });
  const x = (cols - 1) / 2, y = (rows - 1) / 2;
  if (!index) plan.add('move', swipe(point(0, 0), point(0, cols - 1)));
  plan.add('count', columns ? swipe(point(y, 0), point(y, cols - 1)) : swipe(point(0, x), point(rows - 1, x)), columns ? cols : rows);
  plan.show();
  return plan;
}

export function relationLayoutSteps({ model }: RelationPlan, index: number): LessonLayout {
  switch (model.kind) {
    case 'compare': return compare(model, index);
    case 'ask': return ask(model, index);
    case 'shop': return shop(model, index);
    case 'reflection': return reflection(model, index);
    case 'divide': return divide(model, index);
    case 'brushes': case 'family': return equalGroups(model, index);
    case 'contrast': return contrast(model, index);
    case 'rules': return rules(model, index);
    case 'split': return split(model, index);
    case 'draw': return draw(model, index);
  }
}
