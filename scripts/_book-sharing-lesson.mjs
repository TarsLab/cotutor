/**
 * 1～6 的表内除法，整页探针的模拟书写和操作。改用不同的分法、算式顺序和口诀，
 * 验证批改按题意核对。勾选和连线只走触屏，不给识图替身预留答案。
 */
import assert from 'node:assert/strict';
import { links } from './_book-lesson-checks.mjs';

export const sharingWriting = {
  '31-2': ['4', '4'],
  '32-2': ['16', '4', '4'],
  '32-3': ['5', '2', '8', '4', '2'],
  '35-2': ['7', '9'],
  '35-3': ['4'],
  '35-4': ['5', '3'],
  '36-1': ['2', '3'],
  '36-2': ['24', '4'],
  '37-2': ['6', '2', '6', '4', '12', '3', '4', '2', '12', '6', '2'],
  '38-2': ['3', '3'],
  '40-1': ['15', '÷', '3', '5'],
  '40-2': ['6×5=30', '30÷6=5', '30÷5=6'],
  '40-3': ['10÷2=5', '18÷6=3'],
  '41-1': ['4', '3'],
  '41-2': ['2'],
  '47-1': ['12', '3', '5', '20', '4', '8', '1', '6', '6', '4', '30', '4'],
  '47-3': ['12÷2=6', '30÷5=6', '25÷5=5'],
  '47-4': ['÷', '÷', '÷', '−', '+', '×', '÷', '×', '÷'],
  '47-5': ['4', '18', '4', '4', '6', '5'],
  '48-1': ['30÷5=6', '6'],
  '48-2': ['4×5=20', '20', '10÷2=5', '5', '10−6=4', '4'],
  '48-4': ['5×6=30', '30÷5=6'],
};

const checks = choices => async (pad, ids) => {
  const options = pad.locator('.bk-sharing-check');
  const selected = () => options.evaluateAll(items => items.filter(el => el.getAttribute('aria-pressed') === 'true')
    .map(el => Number(el.dataset.option)));
  assert.equal(await options.count(), ids.length);
  assert.deepEqual(await selected(), [], '跟学示范不能勾选孩子的选项');
  const tap = i => pad.locator('.bk-sharing-check[data-option="' + i + '"]').tap();
  // 先多勾一项，再取消它。最后没勾的选项也是孩子的作答。
  const other = ids.findIndex((_, i) => !choices.includes(i));
  await tap(other);
  assert.deepEqual(await selected(), [other]);
  await tap(other);
  assert.deepEqual(await selected(), []);
  for (const i of choices) await tap(i);
  return async () => assert.deepEqual(await selected(), choices, '所选各项应保持不变');
};

export const sharingActions = {
  '32-1': checks([0, 3]),
  '35-1': checks([1]),
  '47-2': links([2, 1]),
  '48-3': links([1, 2, 0]),
};
