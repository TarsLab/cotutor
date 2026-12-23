/**
 * 只在真书探针的临时家庭画合成作答。核对口诀变式、口头提问、整组交卷与应用题订正。
 * 用固定抄录和开放题判断替代千问，手写原笔与交卷图仍由实际舞台生成。
 */
import assert from 'node:assert/strict';
import { reasoningPlan } from '../src/schema/book-activity.ts';
import { handIn } from './_book-hand-in.mjs';
import { writeBlank, writeLine } from './_book-squares.mjs';

// 同样答 6，第一问求行数，第二问求每行的张数。跟学用例另验手写问题在批改前不预填单位。
const rearrange = process.argv.includes('--batch');
const questions = [
  rearrange
    ? { question: '如果每行改贴6张，可以贴几行', written: '6', expression: '9×4÷6', unit: '行' }
    : { question: '共几张', written: '36', expression: '9×4', unit: '张' },
  { question: '平均每行贴几张', written: '6', expression: '36÷6', unit: '张' },
];
const typed = index => rearrange || index === 1;
const answers = {
  relay: [['45'], ['63']],
  pairs: [['18', '81', '27', '72', '36', '63', '45', '54']],
  fingers: [['54']],
  intervals: [['9', '5', '45', '米']],
  pose: questions.map(({ question, written }, i) => typed(i) ? [written] : [question, written]),
  compare: [['9×7=63', '7×9+7=70', '63', '70']],
  price: [['9×5×2=90', '90']],
  patterns: Array.from({ length: 7 }, (_, i) => {
    const n = i + 2;
    return [n + '×' + n + '=' + n*n, (n-1)**2 + '+' + (2*n-1) + '=' + n*n];
  }),
  transfer: [['3×4=12', '10÷2=5', '12', '6']],
};
export function reasoningAnswers(zone) {
  const { task } = reasoningPlan(zone);
  if (task === 'pose') return [JSON.stringify({ rows: questions.map((row, index) => ({ index, ...row, verdict: 'correct' })) })];
  const first = answers[task].flat().join('\n');
  return task === 'transfer' ? [first, first.replace('10÷2=5', '12÷2=6')] : [first];
}

export async function probeReasoning({ page, pad, zone, q, open, groups, shot }) {
  const { task, page: pdf } = reasoningPlan(zone);
  const id = key => pdf + '.' + key;
  const paper = pad.locator('.bk-answer-sheet');
  const writing = async (key, value) => {
    const surface = paper.locator('svg[data-cell="' + id(key) + '"]');
    const rect = await surface.boundingBox();
    if (await surface.getAttribute('class') === 'bk-calculate') {
      assert.ok(rect.width > .98 * page.viewportSize().width);
      rect.width *= .75;
      rect.x += rect.width / 6;
      rect.y += rect.height * .19;
      rect.height *= .62;
    }
    await writeLine(page, surface, rect, value);
  };
  const jump = async index => {
    const current = Number(await pad.getAttribute('data-group'));
    const step = current > index ? -1 : 1;
    for (let j = current; j !== index; j += step) {
      await pad.locator(step < 0 ? '.bk-group-prev' : '.bk-group-next').tap();
      await page.waitForFunction(i => Number(document.querySelector('#st-frame').contentDocument.querySelector('.bk-lesson-paper')?.dataset.group) === i, j + step);
    }
  };
  await jump(0);
  for (const [i, row] of groups.entries()) {
    await jump(i);
    console.log(zone, '自己写', i + 1);
    if (task === 'patterns') {
      const board = pad.locator('.bk-chess-facts canvas[data-ready]');
      const edges = await board.evaluate(canvas => {
        const { width: w, height: h } = canvas;
        const pixels = canvas.getContext('2d').getImageData(0, 0, w, h).data;
        const occupied = Array(w).fill(false);
        for (let p = 0; p < w * h; p++) {
          if (pixels[4 * p] - pixels[4 * p + 2] > 35) occupied[p % w] = true;
        }
        return [occupied.indexOf(true), w - 1 - occupied.lastIndexOf(true)];
      });
      assert.ok(edges.every(n => n > 0), '第' + (i + 1) + '幅棋盘两边都要裁在白边上 ' + edges);
    }
    if (task === 'fingers') await pad.locator('.bk-hands button').nth(5).tap();
    if (task === 'pose' && typed(i)) {
      await writeBlank(page, pad, id(row[0]), '共');
      await pad.locator('.bk-blank-clear').tap();
      const oral = pad.locator('input.bk-lesson-oral');
      if (i === 0) {
        await oral.fill('一共贴几张');
        assert.equal(await pad.locator('.bk-open-unit').textContent(), '张');
      }
      await oral.fill(questions[i].question);
      assert.equal(await oral.inputValue(), questions[i].question);
      await oral.press('Enter');
    }
    for (const [k, value] of answers[task][i].entries()) {
      const key = row[k + Number(task === 'fingers' || task === 'pose' && typed(i))];
      if (await paper.count()) await writing(key, value);
      else await writeBlank(page, pad, id(key), value);
    }
    if (task === 'pose') assert.equal(await pad.locator('.bk-open-unit').textContent(), typed(i) ? questions[i].unit : '');
  }
  await shot(zone + '-整题');
  const landscape = page.viewportSize();
  if (task === 'patterns') {
    const board = await pad.locator('.bk-chess-facts .bk-lesson-picture').boundingBox();
    assert.ok(board.width >= 140 && board.height >= 140, '平板第七幅图要能逐个数清八行棋子');
  }
  for (const viewport of [{ width: 768, height: 1024 }, landscape]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, viewport.width);
    await shot(zone + '-转屏' + viewport.width);
  }
  if (groups.length > 1) await jump(0);
  let response = await handIn(page, pad, q);
  assert.equal(response.request().postDataJSON().submissions.length, groups.flat().length);
  if (task === 'transfer') {
    const grade = await response.json();
    assert.equal(grade.medal, false);
    assert.ok(grade.corrections.includes(id(groups[0][1])));
    await shot(zone + '-订正');
    const old = await paper.locator('svg').first().innerHTML();
    await writing(groups[0][1], '12÷2=6');
    assert.equal(await paper.locator('svg').first().innerHTML(), old);
    response = await handIn(page, pad, q);
  }
  const grade = await response.json();
  assert.ok(grade.medal, JSON.stringify(grade));
  if (task === 'pose') {
    for (const [i, { unit, written }] of questions.entries()) {
      assert.deepEqual(grade.openAnswers[id(groups[i][1])], { unit, value: written });
    }
    assert.equal(await pad.locator('.bk-open-unit').textContent(), questions[0].unit);
  }
  await shot(zone + '-结论');
  await pad.locator('.bk-page-close').tap();
  await open(groups[0]);
  await pad.locator('.bk-paper-number[data-medal=true]').waitFor();
  for (const [i, row] of groups.entries()) {
    await jump(i);
    if (task === 'pose') assert.equal(await pad.locator('.bk-open-unit').textContent(), questions[i].unit);
    for (const key of row) {
      const cell = pad.locator('[data-cell="' + id(key) + '"]:not(.bk-blank-zoom)').first();
      if (await cell.evaluate(e => e.matches('input'))) assert.equal(await cell.inputValue(), questions[i].question);
      else if (key.endsWith('弯指')) assert.equal(await pad.locator('.bk-hands button').nth(5).getAttribute('aria-pressed'), 'true');
      else assert.ok(await cell.locator('path').count(), '重开答卷未保留 ' + key);
    }
  }
}
