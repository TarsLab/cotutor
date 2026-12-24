/**
 * 分类与整理逐问跟学。先挑一个标准，再把同类移到一起，或给每件物品涂一个圈。
 * 二次分类始终带着第一次选出的那一批。自选标准只举例，不代填孩子的表格。
 */
import type { SortingPlan } from './book-activity.ts';
import { legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-sorting-v36.json' with { type: 'json' };
import {
  animals, bagItems, balloons, buttonBoxes, buttons, cards, clothes, differences, leafNames, leaves, people, shapes, signs, vegetables, vegetableNames, withWater,
} from './book-sorting-material.ts';
import { chart, look, pairs, partition, range, road, sort, voteSet } from './book-sorting-scenes.ts';
export type { SortingPicture } from './book-sorting-scenes.ts';

const balloonShapes = partition('balloons', ['花形', '心形', '椭圆形'], balloons.map(b => b.shape));
const colors = partition('balloons', ['红色', '黄色', '蓝色'], balloons.map(b => b.color + '色'));
const leafSet = partition('leaves', leafNames, leaves);
const food = partition('vegetables', vegetableNames, vegetables);
const byAge = partition('people', ['大人', '孩子'], people.map(p => p.adult ? '大人' : '孩子'));
const wardrobe = partition('clothes', ['上衣', '裤子'], clothes.map(s => s === '上衣' ? s : '裤子'));
const wings = partition('animals', ['有翅膀', '没翅膀'], animals.map(s =>
  ['猫头鹰', '鸽子', '蝴蝶', '喜鹊', '鹰'].includes(s) ? '有翅膀' : '没翅膀'));
const outlines = ['三角形', '正方形', '圆形'];
const buttonShapes = partition('buttons', ['方扣', '圆扣'], buttons.map(b => b.shape + '扣'));
const buttonColors = partition('buttons', buttonBoxes.map(name => name + '扣'), buttons.map(b => b.color + b.shape + '扣'));
const water = partition('classmates', ['带了', '没带'], withWater.map(has => has ? '带了' : '没带'));
const cardSet = partition('cards', outlines, cards.map(c => c.shape));
const roadSigns = partition('signs', ['长方形', '三角形', '圆形'], signs.map(s => s.shape));
const subtraction = partition('differences', ['一位数', '两位数'], differences.map(([, b]) => b < 10 ? '一位数' : '两位数'));
const flat = ['正方形', '长方形', '三角形', '圆'];
const figures = partition('shapes', ['平面', '立体'], shapes.map(s => flat.includes(s) ? '平面' : '立体'));

function balloonSteps(i: number) {
  if (i < 2) return sort(balloonShapes);
  if (i === 2) return chart(balloonShapes, range(3));
  if (i === 3) return chart(balloonShapes, [0, 2], true);
  return chart(colors, range(3));
}

function vegetableSteps(i: number) {
  if (!i) return look('vegetables', [0, 7, 2], ['番茄', '红椒', '青椒']);
  if (i === 6) return chart(food, range(5));
  if (i === 7) return chart(food, [0, 4], true);
  return chart(food, [i - 1]);
}

function peopleSteps(i: number) {
  if (!i) return look('people', [0, 1], ['大人', '孩子']);
  if (i === 2) return sort(partition('people', ['男', '女'], people.map(p => p.male ? '男' : '女')));
  if (i === 3) return sort(partition('people', ['抱球', '没抱球'], people.map(p => p.ball ? '抱球' : '没抱球')));
  return sort(byAge);
}

function buttonSteps(i: number) {
  if (!i) return look('buttons', [5, 2], ['方形，四孔', '圆形，两孔']);
  if (i === 1) return sort(buttonShapes);
  if (i === 2) return sort(partition('buttons', ['红方扣', '蓝方扣'], buttons.map(b => b.color + '方扣'), buttonShapes.bins[0]));
  return sort(buttonColors);
}

function signSteps(i: number) {
  if (!i) return look('signs', [0, 8], ['长方形', '圆形']);
  if (i <= 3) return chart(roadSigns, [i - 1]);
  if (i === 4) return chart(roadSigns, range(3));
  if (i === 5) return sort(partition('signs', ['蓝底', '黄底', '红圈'], signs.map(s => s.color)));
  return chart(roadSigns, [0, 2], true);
}

function shapeSteps(i: number) {
  if (!i) return look('shapes', [1, 0], ['平面图形', '立体图形']);
  if (i === 1) return sort(figures, 2);
  if (i === 3) return sort(partition('shapes', flat, shapes, figures.bins[0]));
  const solid = partition('shapes', ['正方体', '长方体', '圆柱'], shapes, figures.bins[1]);
  if (i === 2) return sort(solid);
  return chart(solid, [1, 2], true);
}

export function sortingSteps(plan: SortingPlan, i: number) {
  return legacyFrames(sortingLayoutSteps(plan, i), legacy[plan.task][i]);
}

export function sortingLayoutSteps({ task }: SortingPlan, i: number): LessonLayout {
  switch (task) {
    case 'balloons': return balloonSteps(i);
    case 'life':
      if (!i) return sort(partition('life', ['铅笔', '橡皮'], ['铅笔', '橡皮', '铅笔', '铅笔', '橡皮', '铅笔']));
      return sort(partition('life', ['蓝铅笔', '红铅笔'], ['蓝铅笔', '', '红铅笔', '蓝铅笔', '', '蓝铅笔'], [0, 2, 3, 5]));
    case 'leaves':
      if (!i) return look('leaves', [2, 0], ['宽叶', '细长叶']);
      return chart(leafSet, [i - 1]);
    case 'vegetables': return vegetableSteps(i);
    case 'people': return peopleSteps(i);
    case 'clothes':
      if (i === 1) return look('clothes', [0, 1, 6], ['上衣', '裤子', '裤子']);
      return sort(wardrobe);
    case 'animals':
      if (!i) return look('animals', [3, 2, 7], ['有翅膀', '有翅膀', '没翅膀']);
      if (i === 2) return chart(wings, [0, 1], true);
      return sort(wings);
    case 'buttons': return buttonSteps(i);
    case 'pairs': return pairs(i);
    case 'cards':
      if (!i) return look('cards', [0, 2], ['三角形', '正方形']);
      if (i === 1) return sort(cardSet, 2);
      return sort(partition('cards', ['梨', '桃', '苹果'], cards.map(c => c.fruit), cardSet.bins[0]));
    case 'vehicles': return road(i);
    case 'bag':
      if (i) return look('bag', [0, 1, 2], ['放书', '放本子', '放笔']);
      return sort(partition('bag', ['书', '本子', '笔'], bagItems));
    case 'votes':
      if (!i) return look('dots', [1, 0], ['一名同学', '不计入']);
      if (i < 6) return chart(voteSet, [i - 1]);
      return chart(voteSet, i === 6 ? range(5) : [1, 2], true);
    case 'signs': return signSteps(i);
    case 'differences':
      if (i <= 1) return look('differences', i ? [1, 9, 10] : [0, 3], i ? ['一位数', '两位数', '两位数'] : ['一位数', '两位数']);
      return i === 2 ? sort(subtraction)
        : sort(partition('differences', ['不退位', '退位'], differences.map(([a, b]) => a % 10 < b % 10 ? '退位' : '不退位'), subtraction.bins[0]));
    case 'classmates': return i ? chart(water, [0, 1]) : sort(water);
    case 'shapes': return shapeSteps(i);
    case 'journal': return i ? chart(balloonShapes, range(3)) : sort(buttonShapes);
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
  if (p.view === 'pairs' && i === 3 && step === 1) indices = [4];
  if (p.view === 'road' && i === 1 && frame.demo) indices = fields[0].concat(indices);
  const ids = plan.groups.flat();
  return indices.map(index => page + '.' + ids[index]);
}
