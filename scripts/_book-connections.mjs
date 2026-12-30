/**
 * 复习页用真实题面和模拟手写。整张表只交一次，转录按格名顺序返回。
 * 右边小表和成对除法采用另一种正确顺序，首尾两区故意写错，另留一格空白。
 */
import { connectionPlan } from '../src/schema/book-activity.ts';
import assert from 'node:assert/strict';
import { pageParts, pageGroups, pageNumber } from '../src/schema/book-squares.ts';
import { productPairs, productCells } from '../src/schema/book-connections.ts';
import { writeBlank } from './_book-squares.mjs';
import { tapBlank } from './_book-paper-scroll.mjs';
import { handIn } from './_book-hand-in.mjs';

const mistakes = new Map([[4, '7'], [36, ''], [157, '81÷9=8']]);
const retry = process.argv.includes('--batch');
// 课页参数要等探针选定整册并绑定题面后才能读取。
const products = () => [
  ...productCells(connectionPlan('94-2').material).map(([r, c]) => String(r * c)),
  '20', '25', '48', ...(retry ? ['56', '54'] : ['54', '56']),
  ...productPairs().flatMap(([a, b]) => {
    const pair = [...new Set([a * b + '÷' + a + '=' + b, a * b + '÷' + b + '=' + a])];
    return retry ? pair.reverse() : pair;
  }),
];
export function productAnswers() {
  const values = products();
  return retry ? [values.map((v, i) => mistakes.get(i) ?? v).filter(Boolean).join('\n'),
    values.filter((_, i) => mistakes.has(i)).join('\n')] : [values.join('\n')];
}

// 竖屏一位数的笔迹较高。识图按 SVG 取框，任何一格被原笔撑高都会切掉笔画、混入邻格。
async function checkCells(pad) {
  const escaped = await pad.locator('.bk-product-line .bk-page-field').evaluateAll(nodes => nodes.filter(node => {
    const cell = node.closest('.bk-study-cell').getBoundingClientRect();
    const box = node.getBoundingClientRect();
    return !box.width || !box.height || box.left < cell.left || box.top < cell.top ||
      box.right > cell.right || box.bottom > cell.bottom;
  }).map(node => node.dataset.cell));
  assert.deepEqual(escaped, [], '每格笔迹和识图区都要完整落在原格内');
}

// 末行转屏仍要看得到列号和正在写的积，不能被表头或白板盖住。
async function checkTable(page, pad, shot, id) {
  const landscape = page.viewportSize();
  for (const size of [{ width: 744, height: 1047 }, { width: 813, height: 658 }, { width: 768, height: 1024 }, landscape]) {
    await page.setViewportSize(size);
    await page.waitForFunction(w => {
      const win = document.querySelector('#st-frame').contentWindow;
      if (win.innerWidth !== w) return false;
      const rect = selector => win.document.querySelector(selector)?.getBoundingClientRect();
      const head = rect('[data-paper-head]'), field = rect('.bk-blank-target[aria-pressed=true]'), desk = rect('.bk-blank-desk');
      const top = Math.max(rect('.bk-lesson-question').top, rect('[data-paper-table]').top);
      return head && field && desk && Math.abs(head.top - top) <= 1 &&
        field.top >= head.bottom - 1 && field.bottom <= desk.top + 1;
    }, size.width);
    assert.equal(await pad.locator('.bk-blank-zoom').getAttribute('data-cell'), id);
    assert.ok(await pad.locator('.bk-lesson-question').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await checkCells(pad);
    await shot('94-2-末行' + size.width);
  }
}

export async function productPaper({ page, pad, shot, q, follow }) {
  const values = products();
  const ids = pageGroups(q.id).flat().map(id => pageNumber(q.id) + '.' + id);
  const fields = pad.locator('.bk-blank-target svg.bk-page-field');
  assert.deepEqual(await fields.evaluateAll(nodes => nodes.map(el => el.dataset.cell)), ids);
  assert.equal(ids.length, values.length);
  for (const [i, cell] of ids.entries()) {
    const text = retry ? mistakes.get(i) ?? values[i] : values[i];
    if (text) await writeBlank(page, pad, cell, text);
    if (i === 71) await checkTable(page, pad, shot, cell);
    if (i === 0 || i === 76) await checkCells(pad);
    if (i === 0 || i === 76 || i === 79 || i === ids.length - 1) await shot(q.id + '-手写' + i);
  }
  if (!retry) {
    const view = pad.locator('.bk-lesson-question');
    const top = await view.evaluate(el => el.scrollTop);
    assert.ok(top > 10);
    await follow(q.id, pageParts(q.id)[15].start);
    assert.ok(Math.abs(top - await view.evaluate(el => el.scrollTop)) < 2);
  }
  if (retry) {
    const first = await handIn(page, pad, q);
    assert.equal(first.request().postDataJSON().submissions.length, 157);
    const result = await first.json();
    assert.equal(result.medal, false);
    assert.deepEqual(result.passed, ids.filter((_, i) => !mistakes.has(i)));
    for (const [i, text] of mistakes) {
      if (text) {
        await tapBlank(pad.locator('.bk-blank-target:has([data-cell="' + ids[i] + '"])'));
        await pad.locator('.bk-blank-clear').tap();
      }
      await writeBlank(page, pad, ids[i], values[i]);
    }
    // 保持末行吸顶交卷。交卷图里的列号仍须回到大表第一行上方。
    await tapBlank(pad.locator('[data-paper-table] .bk-blank-target').last());
    await pad.locator('.bk-blank-zoom[data-cell="' + ids[71] + '"]').waitFor();
    assert.ok(await pad.locator('[data-paper-head]').evaluate(head =>
      head.getBoundingClientRect().top > head.parentElement.getBoundingClientRect().top + 1), '交卷前列号已经吸顶');
  }
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(item => item.cell), retry ? ids.filter((_, i) => mistakes.has(i)) : ids);
  assert.equal((await response.json()).medal, true, q.id);
  await shot(q.id + '-整张讲评');
}
