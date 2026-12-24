/**
 * 分类与整理逐问跟学。先挑一个标准，再把同类移到一起，或给每件物品涂一个圈。
 * 二次分类始终带着第一次选出的那一批。自选标准只举例，不代填孩子的表格。
 */
import type { SortingPlan } from './book-activity.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { SortingData, SortingMaterial } from './book-sorting-source.ts';
import {
  borrow, buttonBox, byAge, byBall, byDimension, byGender, byWings, digits, extremes, garment, vegetableKind,
} from './book-sorting-material.ts';
import { chart, look, pairs, partition, range, road, sort, voteSet } from './book-sorting-scenes.ts';
export type { SortingPicture } from './book-sorting-scenes.ts';

const byShape = (items: SortingMaterial['balloons']['items'], names: string[]) =>
  partition({ item: 'balloons', items }, names, items.map(b => b.shape));
const byButton = (items: SortingMaterial['buttons']['items']) =>
  partition({ item: 'buttons', items }, ['方扣', '圆扣'], items.map(b => b.shape + '扣'));
const ends = (set: { bins: number[][] }) => extremes(set.bins.map(row => row.length)).sort((a, b) => a - b);

function balloonSteps({ items, colors, shapes }: SortingMaterial['balloons'], i: number) {
  const set = byShape(items, shapes);
  if (i < 2) return sort(set);
  if (i === 2) return chart(set, range(shapes.length));
  if (i === 3) return chart(set, ends(set), true);
  return chart(partition({ item: 'balloons', items }, colors.map(c => c + '色'), items.map(b => b.color + '色')), range(colors.length));
}

function vegetableSteps({ items, names, focus }: SortingMaterial['vegetables'], i: number) {
  const source = { item: 'vegetables', items } as const;
  if (!i) return look(source, focus, focus.map(id => items[id].name));
  const food = partition(source, names, items.map(vegetableKind));
  if (i === 6) return chart(food, range(names.length));
  if (i === 7) return chart(food, ends(food), true);
  return chart(food, [i - 1]);
}

function peopleSteps(m: SortingMaterial['people'], i: number) {
  const source = { item: 'people', items: m.items } as const;
  const ages = byAge(m);
  if (!i) return look(source, m.ages.map(age => ages.indexOf(age)), m.ages);
  if (i === 2) return sort(partition(source, m.genders, byGender(m)));
  if (i === 3) return sort(partition(source, ['抱球', '没抱球'], byBall(m)));
  return sort(partition(source, m.ages, ages));
}

function buttonSteps({ items, boxes, focus }: SortingMaterial['buttons'], i: number) {
  const source = { item: 'buttons', items } as const;
  if (!i) return look(source, focus, focus.map(id => items[id].shape + '形，' + (items[id].holes === 4 ? '四' : '两') + '孔'));
  const set = byButton(items);
  if (i === 1) return sort(set);
  const names = i === 2 ? boxes.filter(name => name.endsWith('方')) : boxes;
  return sort(partition(source, names.map(s => s + '扣'), items.map(b => buttonBox(b) + '扣'), i === 2 ? set.bins[0] : undefined));
}

function signSteps({ items, shapes, colors, compare, focus }: SortingMaterial['signs'], i: number) {
  const source = { item: 'signs', items } as const;
  if (!i) return look(source, focus, focus.map(id => items[id].shape));
  const set = partition(source, shapes, items.map(s => s.shape));
  if (i <= 3) return chart(set, [i - 1]);
  if (i === 4) return chart(set, range(shapes.length));
  if (i === 5) return sort(partition(source, colors, items.map(s => s.color)));
  return chart(set, compare, true);
}

function shapeSteps(m: SortingMaterial['shapes'], i: number) {
  const source = { item: 'shapes', items: m.items } as const;
  const figures = partition(source, ['平面', '立体'], byDimension(m));
  if (!i) return look(source, figures.bins.map(row => row[0]), figures.names.map(name => name + '图形'));
  if (i === 1) return sort(figures, 2);
  const names = m.items.map(s => s.name);
  if (i === 3) return sort(partition(source, m.flat, names, figures.bins[0]));
  const solid = partition(source, m.solid, names, figures.bins[1]);
  if (i === 2) return sort(solid);
  return chart(solid, m.compare, true);
}

export function sortingLayoutSteps({ task, material: m }: SortingData, i: number): LessonLayout {
  switch (task) {
    case 'balloons': return balloonSteps(m, i);
    case 'life': {
      const source = { item: task, items: m.items };
      const set = partition(source, ['铅笔', '橡皮'], m.items.map(s => s === '橡皮' ? s : '铅笔'));
      return sort(i ? partition(source, m.pencils, m.items, set.bins[0]) : set);
    }
    case 'leaves': {
      const source = { item: task, items: m.items }, keys = m.items.map(v => v.name);
      const ends = [m.names[0], m.names.at(-1)!];
      if (!i) return look(source, ends.map(name => keys.indexOf(name)), ends);
      return chart(partition(source, m.names, keys), [i - 1], false, m.capacity);
    }
    case 'vegetables': return vegetableSteps(m, i);
    case 'people': return peopleSteps(m, i);
    case 'clothes': {
      const source = { item: task, items: m.items }, keys = m.items.map(c => garment(c.name));
      if (i === 1) return look(source, m.focus, m.focus.map(id => keys[id]));
      return sort(partition(source, ['上衣', '裤子'], keys));
    }
    case 'animals': {
      const source = { item: task, items: m.items }, keys = byWings(m);
      if (!i) return look(source, m.focus, m.focus.map(id => keys[id]));
      const wings = partition(source, ['有翅膀', '没翅膀'], keys);
      return i === 2 ? chart(wings, [0, 1], true) : sort(wings);
    }
    case 'buttons': return buttonSteps(m, i);
    case 'pairs': return pairs(m, i);
    case 'cards': {
      const source = { item: task, items: m.items };
      const set = partition(source, m.shapes, m.items.map(c => c.shape));
      if (!i) return look(source, set.bins.slice(0, 2).map(row => row[0]), m.shapes.slice(0, 2));
      if (i === 1) return sort(set, 2);
      return sort(partition(source, m.fruits, m.items.map(c => c.fruit), set.bins[0]));
    }
    case 'vehicles': return road(m, i);
    case 'bag': {
      const source = { item: task, items: m.items };
      if (i) return look(source, m.names.map(name => m.items.indexOf(name)), m.names.map(name => '放' + name));
      return sort(partition(source, m.names, m.items));
    }
    case 'votes':
      if (!i) return look({ item: 'dots' }, [1, 0], ['一名同学', '不计入']);
      return chart(voteSet(m), i < 6 ? [i - 1] : i === 6 ? range(m.items.length) : m.compare, i >= 6, m.capacity);
    case 'shapes': return shapeSteps(m, i);
    case 'signs': return signSteps(m, i);
    case 'differences': {
      const source = { item: task, items: m.items }, keys = m.items.map(digits);
      if (i <= 1) return look(source, m.focus[i], m.focus[i].map(id => keys[id]));
      const set = partition(source, ['一位数', '两位数'], keys);
      return i === 2 ? sort(set) : sort(partition(source, ['不退位', '退位'], m.items.map(d => borrow(d) ? '退位' : '不退位'), set.bins[0]));
    }
    case 'classmates': {
      const water = partition({ item: task, items: m.items }, ['带了', '没带'], m.items.map(c => c.bottles ? '带了' : '没带'));
      return i ? chart(water, [0, 1]) : sort(water);
    }
    case 'journal': return i ? chart(byShape(m.balloons, m.shapes), range(m.shapes.length)) : sort(byButton(m.buttons));
  }
}

// 一列读完才记该列，拖放后只记已经移动的那一批。开放题的示例不占用孩子的作答格。
export function sortingReveal(plan: SortingPlan, i: number, step: number): string[] {
  const { task, fields, page } = plan;
  if (i < 0 || !fields[i] || ['animals', 'clothes', 'differences', 'shapes'].includes(task) ||
    task === 'people' && i === 3 || task === 'signs' && i === 5) return [];
  const { picture: p, frames } = sortingLayoutSteps(plan, i);
  const frame = frames[step];
  if (!frame || p.kind !== 'sorting') return [];
  let indices = frame.demo ? fields[i] : [];
  if (p.view === 'chart' && fields[i].length > 1 && !frame.demo && task !== 'leaves') indices = p.columns.slice(0, step);
  if (p.view === 'sort' && task === 'buttons' && i >= 2) indices = p.set.bins.slice(0, step).flat();
  if (p.view === 'pairs' && i === 3 && step === 1) indices = [p.picks[0]];
  if (p.view === 'road' && i === 1 && frame.demo) indices = fields[0].concat(indices);
  const ids = plan.groups.flat();
  return indices.map(index => page + '.' + ids[index]);
}
