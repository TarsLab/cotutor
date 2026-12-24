/**
 * 平均分、用小棒代替实物和包子图。第 34 页先体会每份一样多，第 42 页才借图解释商。
 * 坐标和分物顺序给舞台共用，同一轮的物品在一次手势里各去一份。
 */
import { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';

export type SharingPicture =
  | { kind: 'deal'; item: 'yogurt' | 'honey'; total: number; parts: number; intro: boolean }
  | { kind: 'sticks'; total: number; parts: number; intro: boolean }
  | { kind: 'baskets'; each: number; groups: number; mode: 'all' | 'groups' | 'each' };

export function dealLayout(total: number, parts: number) {
  const each = total / parts, pitch = 732 / parts, spacing = 706 / total;
  const source = (i: number): Point => [400 + (i - (total - 1) / 2) * spacing, 68];
  const tray = (i: number) => 400 + (i - (parts - 1) / 2) * pitch;
  const slot = (i: number): Point => [
    tray(i % parts) + (Math.floor(i / parts) - (each - 1) / 2) * ((pitch - 32) / each), 228,
  ];
  return { each, pitch, spacing, source, tray, slot };
}

export function distribute(item: 'yogurt' | 'honey' | 'banana', total: number, parts: number, intro: boolean) {
  if (item === 'banana') return sticks(total, parts, intro);
  const plan = layout({ kind: 'deal', item, total, parts, intro });
  const { source, slot, each } = dealLayout(total, parts);
  if (intro) plan.add('count', swipe(source(0), source(total - 1)));
  for (let i = 0; i < each; i++) {
    // 从本轮最靠近目标的物品起手，其他物品同步进入各自的盘子。
    const piece = i * parts + Math.floor(i * parts / each);
    plan.add('move', drag(source(piece), slot(piece)));
  }
  plan.show();
  return plan;
}

export function stickPlace(i: number, row: number, columns: number): Point {
  return [400 + (i - (columns - 1) / 2) * (690 / columns), 96 + row * 142];
}

function sticks(total: number, parts: number, intro: boolean) {
  const columns = total / 2;
  const plan = layout({ kind: 'sticks', total, parts, intro });
  const across = (row: number) => swipe(stickPlace(0, row, columns), stickPlace(columns - 1, row, columns));
  if (intro) {
    plan.add('count', across(0));
    plan.add('count', across(1));
  }
  plan.add('group', across(0));
  plan.add('group', across(1));
  plan.show();
  return plan;
}

// 笼屉总讲先写屉数再写每屉个数，单问只写这一道。画面与帮助记录共用揭晓时间。
export const basketReveal = (all: boolean, per: boolean) => all ? per ? 4 : 3 : 2;
export const basketX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * (756 / groups);
export const basketSlot = (per: boolean, all = true): Point => [all ? per ? 657 : 293 : 475, 252];
export function baskets(each: number, groups: number, index: number) {
  const all = index === 0, byCount = index === 2;
  const x = basketX(0, groups), across = swipe([x, 106], [basketX(groups - 1, groups), 106]);
  const plan = layout({ kind: 'baskets', each, groups, mode: all ? 'all' : byCount ? 'each' : 'groups' });
  if (byCount) {
    plan.add('group', across);
    plan.add('count', tap(x, 106));
  } else {
    plan.add('count', tap(x, 106));
    plan.add('group', across);
  }
  if (all) {
    plan.add('result', tap(...basketSlot(false)));
    plan.add('result', tap(...basketSlot(true)));
  }
  plan.show(all ? 3 : 1);
  return plan;
}
