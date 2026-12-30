/**
 * 复习页用真实题面和模拟手写。整张表只交一次，转录按格名顺序返回。
 * 从最后一格求助和收起各走一遍，检查长卷、白板与讲解有没有互相覆盖。
 */
import { studyPlan } from '../../cotutor-textbook-guides/tools/follow/book-plans.ts';
import assert from 'node:assert/strict';
import { pageParts, pageGroups, pageNumber } from '../src/schema/book-squares.ts';
import { divisionPositions, divisionCell } from '../../cotutor-textbook-guides/tools/follow/book-study.ts';
import { writeBlank } from './_book-squares.mjs';
import { tapBlank } from './_book-paper-scroll.mjs';
import { handIn } from './_book-hand-in.mjs';

// 两个识图区都有错式，另一行留空。先交后只改三处，防止重读已通过的整表。
const mistakes = new Map([[4, '8÷9'], [36, ''], [61, '11÷1']]);
export function studyAnswers(zone, retry = process.argv.includes('--batch')) {
  switch (zone) {
    case '86-1': return ['8 2 8 4 4 4 8 2 2 16 1 1'.replaceAll(' ', '\n')];
    case '86-2': return ['8\n7\n9\n18'];
    case '87-2': return ['四\n二十八\n三八二十四\n四十\n四九三十六'];
    case '88-1': {
      const values = divisionPositions(studyPlan('88-1').material).map(rc => divisionCell(...rc));
      return retry ? [values.map((v, i) => mistakes.get(i) ?? v).filter(Boolean).join('\n'),
        values.filter((_, i) => mistakes.has(i)).join('\n')] : [values.join('\n')];
    }
    default: return [];
  }
}

export async function studyPaper({ page, pad, shot, q, follow }) {
  const ids = pageGroups(q.id).flat().map(id => pageNumber(q.id) + '.' + id);
  const fields = pad.locator('.bk-blank-target svg.bk-page-field');
  assert.deepEqual((await fields.evaluateAll(nodes => nodes.map(el => el.dataset.cell))).sort(), ids.slice().sort());
  const values = studyAnswers(q.id, false)[0].split('\n');
  const retry = q.id === '88-1' && process.argv.includes('--batch');
  assert.equal(ids.length, values.length);
  for (const [i, cell] of ids.entries()) {
    const text = retry ? mistakes.get(i) ?? values[i] : values[i];
    if (text) await writeBlank(page, pad, cell, text);
    if (i === 0 || i === ids.length - 1) await shot(q.id + '-手写' + i);
  }
  if (q.id === '88-1' && !process.argv.includes('--batch')) {
    const view = pad.locator('.bk-lesson-question');
    const top = await view.evaluate(el => el.scrollTop);
    assert.ok(top > 10);
    await follow(q.id, pageParts(q.id)[71].start);
    assert.ok(Math.abs(top - await view.evaluate(el => el.scrollTop)) < 2);
  }
  if (retry) {
    const first = await handIn(page, pad, q);
    assert.equal(first.request().postDataJSON().submissions.length, 69);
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
  }
  const response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(item => item.cell), retry ? ids.filter((_, i) => mistakes.has(i)) : ids);
  assert.equal((await response.json()).medal, true, q.id);
  await shot(q.id + '-整张讲评');
}
