/**
 * 数量关系教具按题面排实物、价签和点阵。舞台和跟学稿校验共用每排的起终点、
 * 经过的组数和示范行数。一排的标题取本步字幕，换稿时跟着字幕一起换。
 */
import type { RelationPlan } from './book-activity.ts';
import { parseArithmetic } from './book-arithmetic.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import { swipe, tap, type Point } from './book-lesson-story.ts';
import { legacyRelationWords } from './book-relation-v36.ts';
import { comparePacks, type RelationModel } from './book-relations.ts';

export { reflectionEntries, reflectionRows } from './book-relations.ts';

type Model<K extends RelationModel['kind']> = Extract<RelationModel, { kind: K }>;
export type Bundle = { item: string; size: number; label?: string };
type Band = { label: string; groups: Bundle[] };
export type RelationPicture = { kind: 'relations'; index: number } & (
  | { display: 'groups'; bands: Band[] }
  | { display: 'grid'; columns: boolean }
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

function compare({ packs, buy }: Model<'compare'>, index: number) {
  const { line, finish } = groups(index);
  const { totals } = comparePacks(packs, buy);
  if (buy && index === 0) {
    line(packs.map(([size, price]) => ({ item: '袜子', size, label: price + ' 元' })));
    return finish();
  }
  const last = index === packs.length;
  if (!buy && last) {
    line(totals.map((price, i) => ({ item: '袜子', size: 1, label: packs[i][0] + ' 双装，每双 ' + price + ' 元' })));
  } else if (!buy) {
    line(repeat(packs[index][0], '袜子'));
  } else {
    const [size, price] = packs[index - 1], n = buy / size;
    line(repeat(n, '袜子', size, price + ' 元'), n > 1);
    if (last) line(packs.map(([k], i) => ({ item: '袜子', size: buy, label: k + ' 双装，' + totals[i] + ' 元' })));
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

function shop({ items, first, second, equivalent }: Model<'shop'>, index: number) {
  const { line, finish } = groups(index);
  function priced(i: number, amount: number) {
    const [item, price] = items[i];
    return repeat(amount, item, 1, price + ' 元');
  }
  if (!equivalent) {
    line(priced(index, index === 0 ? first : second / items[index][1]));
    return finish(index === 1 ? 1 : 2);
  }
  // 价签入口只看一件。等价的两问用上下两排对照，最后自编题示范买六件。
  switch (index) {
    case 0:
      line([...items.map(([item, price]) => ({ item, size: 1, label: price + ' 元' })),
        { item: equivalent, size: 1, label: '？元' }], false);
      return finish();
    case 1: case 3: case 7:
      line(priced(index === 1 ? 0 : index === 3 ? 1 : 2, 1), false);
      return finish();
    case 2: line(priced(0, first)); break;
    case 4: line(priced(1, second)); break;
    case 5: case 6:
      line(repeat(second, items[1][0]));
      line(repeat(1, equivalent), false);
      return finish(index === 5 ? 1 : 2);
    default: line(priced(2, 6));
  }
  return finish(2);
}

// 点开回忆卡才出现的卡面，题号和每一行各有一张。讲词、提问和示范由本行的跟学稿提供。
const cards = {
  campus: ['我当小导游', '我带上了……', '我说的第一句话', '我想知道……', '我发现……', '我试了这个办法', '我们一起……'],
  body: ['我量了……', '我想知道……', '我用……来量', '我发现……', '我们一起……', '我又看了看……', '我准备了……'],
  semester: ['翻开记忆', '一道想通的题', '一排排座位', '停一停，换个办法', '我试着画了一行点', '我想再问一句',
    '我又读了一遍题', '我来讲讲', '我听到的是……', '一个人数，一个人记', '下次想试试', '下次算完，我再读一遍题'],
};

function reflection({ subject }: Model<'reflection'>, index: number) {
  const thought = cards[subject ?? 'semester'][index];
  const plan = layout({ kind: 'relations', index, display: 'memory', thought });
  plan.add('ready', tap(400, 166));
  plan.show();
  return plan;
}

function divide({ item, total, parts }: Model<'divide'>, index: number) {
  const { line, finish } = groups(index);
  const each = total / parts;
  if (item === '拖把') {
    line(repeat(each, item, parts));
    if (index === 1) line(repeat(parts, item));
    return finish(2);
  }
  line(repeat(index === 2 ? 1 : parts, item, 1, index < 2 ? '？元' : each + ' 元'), index !== 2);
  return finish(index === 1 || index === 3 ? 2 : 1);
}

function equalGroups(model: Model<'family' | 'brushes'>, index: number) {
  const { line, finish } = groups(index);
  const pendants = model.kind === 'family';
  const [size, n] = pendants ? [model.each, model.groups] : [5, 6];
  const item = pendants ? '葫芦' : '笔';
  if (index === 0) line(repeat(size, item));
  if (pendants || index > 0) line(repeat(n, item, size));
  if (index === 2) line(repeat(size, item));
  return finish();
}

function rules({ expressions }: Model<'rules'>, index: number) {
  const { line, finish } = groups(index);
  if (index === expressions.length) {
    line(repeat(1, '点', 2), false);
    line(repeat(2, '点'));
    return finish(2);
  }
  const { b, result } = parseArithmetic(expressions[index])!;
  line(repeat(result, '点', b), result > 1);
  return finish();
}

function split({ total, parts }: Model<'split'>, index: number) {
  const { line, finish } = groups(index);
  line(repeat(parts, '一段', 1, '？元'));
  if (index) line(repeat(parts, '钱', total / parts));
  return finish();
}

function contrast(index: number) {
  const { line, finish } = groups(index);
  line(repeat(3, '水杯', 1, '？元'));
  line(repeat(3, '水杯', 1, '5 元'));
  return finish(index ? 2 : 1);
}

export function dotCenter(row: number, col: number): Point {
  return [235 + col * 110, 81 + row * 91];
}
function draw(index: number) {
  const columns = index % 2 === 0;
  const plan = layout({ kind: 'relations', index, display: 'grid', columns });
  if (!index) plan.add('move', swipe(dotCenter(0, 0), dotCenter(0, 3)));
  plan.add('count', columns ? swipe(dotCenter(1, 0), dotCenter(1, 3)) : swipe(dotCenter(0, 1.5), dotCenter(2, 1.5)), columns ? 4 : 3);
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
    case 'contrast': return contrast(index);
    case 'rules': return rules(model, index);
    case 'split': return split(model, index);
    case 'draw': return draw(index);
  }
}

export function relationSteps(plan: RelationPlan, index: number) {
  return legacyFrames(relationLayoutSteps(plan, index), legacyRelationWords(plan.model, index));
}
