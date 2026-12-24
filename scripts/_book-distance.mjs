/**
 * 长度和身体尺的真书验收。用非零起点和反向画线，核对保存的是刻度，转屏、改画和重进仍落在原处。
 * 图尺只帮忙观察，不给孩子代填。实测记录和有统一答案的格子使用不同的入口。
 */
import assert from 'node:assert/strict';
import { links, rowChoices } from './_book-lesson-checks.mjs';

export const distanceNotes = {
  '58-2': ['4', '1', '25'],
  '60-2': ['5', '4', '17', '18', '26', '26', '2', '10', '2', '15'],
  '64-1': ['门', '二米', '本', '二十厘米'],
  '67-3': ['6', '4'],
  '68-2': ['手长', '指长', '一百二十厘米', '三十厘米', '六十厘米', '五十厘米', '二十六厘米', '十四厘米', '六厘米'],
  '70-1': ['一手', '一指', '十五厘米', '一百二十厘米', '五十厘米', '二十厘米', '十四厘米', '一厘米'],
  '71-1': ['门', '手', '6', '84', '本', '指', '20', '20'],
};

export const distanceWriting = {
  '56-1': ['5'], '57-2': ['8'], '58-1': ['10', '100'],
  '59-1': ['4', '4'], '59-2': ['1'], '59-3': ['＞', '＝', '＜'], '59-4': ['4', '3'],
  '60-3': ['100', '3', '70'], '62-2': ['4', '3', '4'], '63-2': ['厘米', '米', '厘米'],
  '64-2': ['12', '12'], '64-3': ['厘米', '厘米', '米', '米'], '64-4': ['6'],
  '65-1': ['100', '3'], '66-1': ['3', '6'], '66-2': ['3', '6'],
  '66-3': ['3', '3', '2', '2', '2', '2', '2', '2'],
  '67-1': ['5', '6', '5'], '67-2': ['厘米', '厘米', '米', '厘米', '米', '米'], '67-4': ['6', '12'],
  '71-2': ['4', '5', '6', '7', '8'],
};

const questions = values => rowChoices('.bk-distance-question', values);
const point = (pad, n) => pad.locator('button[data-point="' + n + '"]');
const mark = (pad, id) => pad.locator('[data-cell="' + id + '"]');
async function draw(pad, dragGrid, a, b) {
  await point(pad, a).scrollIntoViewIfNeeded();
  const centers = await Promise.all([a, b].map(async n => {
    const r = await point(pad, n).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }));
  const [from, to] = centers;
  await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
}

function lines(pairs) {
  return async (pad, ids, dragGrid) => {
    assert.equal(ids.length, pairs.length);
    await draw(pad, dragGrid, 0, 1);
    assert.equal(await mark(pad, ids[0]).getAttribute('data-span'), '0,1');
    await pad.locator('.bk-distance-clear').tap();
    assert.equal(await mark(pad, ids[0]).getAttribute('data-span'), '');
    for (const [i, [a, b]] of pairs.entries()) {
      if (pairs.length > 1) await mark(pad, ids[i]).tap();
      if (i % 2) {
        await point(pad, a).tap();
        await point(pad, b).tap();
      } else await draw(pad, dragGrid, a, b);
    }
    return async () => assert.deepEqual(
      await Promise.all(ids.map(id => mark(pad, id).getAttribute('data-span'))), pairs.map(pair => pair.join(',')));
  };
}

function ticks(values) {
  return async (pad, ids, dragGrid) => {
    for (const [i, n] of values.entries()) {
      await mark(pad, ids[i]).tap();
      if (i) await point(pad, n).tap();
      else await draw(pad, dragGrid, 0, n);
    }
    return async () => assert.deepEqual(
      await pad.locator('[data-to]').evaluateAll(nodes => nodes.map(el => +el.dataset.to)), values);
  };
}

async function boat(pad, ids, dragGrid) {
  const count = () => pad.locator('[data-edge]').count();
  await draw(pad, dragGrid, 0, 2);
  assert.equal(await count(), 1);
  await point(pad, 2).tap();
  await point(pad, 0).tap();
  assert.equal(await count(), 0, '反向重复连线可擦掉');
  await draw(pad, dragGrid, 1, 0);
  await draw(pad, dragGrid, 2, 0);
  await point(pad, 1).tap();
  await point(pad, 2).tap();
  const answer = mark(pad, ids.at(-1)).locator('[data-option="2"]');
  await answer.tap();
  return async () => {
    assert.equal(await count(), 3);
    assert.equal(await answer.getAttribute('aria-pressed'), 'true');
  };
}

function checks(values) {
  return async (pad, ids) => {
    const buttons = pad.locator('.bk-distance-check');
    assert.equal(await buttons.count(), ids.length);
    await buttons.first().tap();
    await buttons.first().tap();
    assert.equal(await buttons.first().getAttribute('aria-pressed'), 'false');
    for (const i of values) await buttons.nth(i).tap();
    return async () => assert.deepEqual(
      await buttons.evaluateAll(els => els.flatMap((el, i) => el.getAttribute('aria-pressed') === 'true' ? [i] : [])), values);
  };
}

async function measure(pad) {
  const buttons = pad.locator('button[data-measure]');
  assert.ok(await buttons.count());
  for (const button of await buttons.all()) {
    await button.tap();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.ok(await pad.locator('.bk-distance-map, .bk-distance-shape svg').evaluateAll(charts =>
      charts.every(svg => {
        const r = svg.getBoundingClientRect();
        return [...svg.querySelectorAll('text')].every(mark => {
          const m = mark.getBoundingClientRect();
          return m.width > 0 && m.height > 0 && m.left >= r.left && m.top >= r.top && m.right <= r.right && m.bottom <= r.bottom;
        });
      })), '斜放、横放和竖放的尺面都能读完整刻度');
    assert.equal(await pad.locator('.bk-page-field path').count(), 0, '移动图尺不能代填读数');
  }
}

async function heads(pad, ids) {
  const chart = pad.locator('.bk-body-heads');
  assert.equal(await chart.locator('text').count(), 0, '答卷不带原书图下的头长数');
  return async () => {
    assert.ok(await chart.evaluate((el, cells) => {
      const figures = el.querySelectorAll(':scope > svg > g');
      const fields = el.querySelectorAll('.bk-page-field');
      if (figures.length !== cells.length || fields.length !== cells.length) return false;
      return cells.every((id, i) => {
        const a = figures[i].getBoundingClientRect(), b = fields[i].getBoundingClientRect();
        return fields[i].dataset.cell === id && fields[i].querySelector('path') && a.bottom <= b.top
          && Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 1.5;
      });
    }, ids), '每个人物正下方都有自己的手写格，转屏和重进仍要对齐');
  };
}

export const distanceActions = {
  '55-1': questions([1, 1, 0]), '57-3': questions([0, 1, 2]), '57-4': ticks([5, 10]), '57-5': questions([1, 0, 1]),
  '58-3': checks([0, 3, 4]), '60-1': checks([1, 2]), '60-4': questions([0, 1, 2, 3]),
  '61-1': questions([0, 2, 1]), '61-2': lines([[5, 2]]), '62-1': questions([1, 0, 0, 1]),
  '62-3': boat, '62-4': lines([[2, 8]]), '62-5': ticks([3, 5, 10]), '63-1': questions([0, 1]),
  '64-4': measure, '66-3': measure,
  '67-5': lines([[1, 0], [4, 6], [1, 4], [4, 0], [6, 1], [0, 6]]),
  '68-1': questions([1, 0, 1]), '69-1': questions([0, 1]), '69-2': questions([0, 1, 1, 0, 1, 0, 1]),
  '70-2': links([2, 1, 0], 'vertical'), '71-2': heads, '72-1': questions([1, 0, 1]),
};
