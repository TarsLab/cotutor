/**
 * 只在真书探针的临时家庭画合成作答。核对口诀变式、口头提问、整题交卷与应用题订正。
 * 用固定抄录和开放题判断替代千问，手写原笔与交卷图仍由实际舞台生成。
 */
import assert from 'node:assert/strict';
import { reasoningPlan, wordPlan } from '../src/schema/book-activity.ts';
import { expectMissing, handIn } from './_book-hand-in.mjs';
import { selectedCell } from './_book-paper-scroll.mjs';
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
  pencils: [['6×4=24', '24÷8=3', '24', '3']],
  caps: [['36÷6=6', '36÷4=9', '6', '9']],
  prices: [['27÷9=3', '3+3=6', '3', '6']],
  // 每个图案少一盆，七个少七盆，验证批改能接受与示范不同的算法。
  pots: [['63÷9=7', '63-7=56', '7', '56']],
};
function planFor(zone) {
  const word = wordPlan(zone);
  return word ? { task: word.model, page: word.page } : reasoningPlan(zone);
}
export function reasoningAnswers(zone) {
  const { task } = planFor(zone);
  if (task === 'pose') return [JSON.stringify({ rows: questions.map((row, index) => ({ index, ...row, verdict: 'correct' })) })];
  if (task === 'patterns' && rearrange) {
    const [first, second, ...rest] = answers.patterns;
    return [second[0], [...first, second[1], ...rest.flat()].join('\n')];
  }
  const first = answers[task].flat().join('\n');
  return task === 'transfer' ? [first, '12÷2=6'] : [first];
}

export async function probeReasoning({ page, pad, zone, q, open, groups, shot }) {
  const { task, page: pdf } = planFor(zone);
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
  const part = i => pad.locator('.bk-paper-row[data-group="' + i + '"]');
  assert.equal(await pad.locator('.bk-paper-row').count(), groups.length, '每一行都在整题上');
  if (wordPlan(zone)) {
    const units = { pencils: ['支', '支'], caps: ['条', '个'], prices: ['元', '元'], pots: ['个图案', '盆'] };
    assert.deepEqual(await paper.locator('svg').evaluateAll(xs => xs.map(x => x.dataset.cell)), groups.flat().map(id));
    assert.deepEqual(await paper.locator('.bk-respond').evaluateAll(xs =>
      xs.map(x => x.nextElementSibling.textContent.replace(/[，。]/g, ''))), units[task], '两问答数后的单位与题意相符');
  }
  // 只答第二幅的乘法，第一幅和后五幅都留空。补写时原笔仍在全图，识图只抄其余十三格。
  const single = task === 'patterns' && rearrange ? groups[1][0] : undefined;
  if (single) {
    const original = await writeBlank(page, pad, id(single), answers.patterns[1][0]);
    const partial = await handIn(page, pad, q);
    assert.deepEqual(partial.request().postDataJSON().submissions.map(s => s.cell), [id(single)]);
    const result = await partial.json();
    assert.equal(result.verdict, 'correct', JSON.stringify(result));
    assert.deepEqual(result.passed, [id(single)]);
    assert.equal(result.medal, false);
    assert.equal(await selectedCell(pad), id(groups[1][1]), '第二幅只交乘法，讲评定位同一幅的加法格');
    const field = part(1).locator('.bk-page-field[data-cell="' + id(single) + '"]');
    assert.deepEqual(await field.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d'))), original);
    await shot(zone + '-只交第二幅乘法');
  }
  for (const [i, row] of groups.entries()) {
    console.log(zone, '自己写', i + 1);
    if (task === 'patterns') {
      const board = part(i).locator('.bk-chess-facts canvas[data-ready]');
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
      const oral = part(i).locator('input.bk-lesson-oral');
      if (i === 0) {
        await oral.fill('一共贴几张');
        assert.equal(await part(i).locator('.bk-open-unit').textContent(), '张');
      }
      await oral.fill(questions[i].question);
      assert.equal(await oral.inputValue(), questions[i].question);
      await oral.press('Enter');
      if (!i) {
        await expectMissing(page, pad, '答数');
        assert.equal(await oral.inputValue(), questions[i].question, '漏答先交不会撤掉自己的问题');
      }
    }
    for (const [k, value] of answers[task][i].entries()) {
      const key = row[k + Number(task === 'fingers' || task === 'pose' && typed(i))];
      if (key === single) continue;
      if (await paper.count()) await writing(key, value);
      else await writeBlank(page, pad, id(key), value);
    }
    if (task === 'pose') assert.equal(await part(i).locator('.bk-open-unit').textContent(), typed(i) ? questions[i].unit : '');
  }
  await shot(zone + '-整题');
  const landscape = page.viewportSize();
  if (task === 'patterns') {
    const board = await part(groups.length - 1).locator('.bk-chess-facts .bk-lesson-picture').boundingBox();
    assert.ok(board.width >= 140 && board.height >= 140, '平板第七幅图要能逐个数清八行棋子 ' + JSON.stringify(board));
  }
  for (const viewport of [{ width: 768, height: 1024 }, landscape]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, viewport.width);
    await shot(zone + '-转屏' + viewport.width);
  }
  let response = await handIn(page, pad, q);
  assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), groups.flat().filter(key => key !== single).map(id));
  if (task === 'transfer') {
    const grade = await response.json();
    assert.equal(grade.medal, false);
    assert.ok(grade.corrections.includes(id(groups[0][1])));
    await shot(zone + '-订正');
    const old = await paper.locator('svg').first().innerHTML();
    await writing(groups[0][1], '12÷2=6');
    assert.equal(await paper.locator('svg').first().innerHTML(), old);
    response = await handIn(page, pad, q);
    assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), [id(groups[0][1])], '改写车数算式只重交本处');
  }
  const grade = await response.json();
  assert.ok(grade.medal, JSON.stringify(grade));
  if (task === 'pose') {
    for (const [i, { unit, written }] of questions.entries()) {
      assert.deepEqual(grade.openAnswers[id(groups[i][1])], { unit, value: written });
      assert.equal(await part(i).locator('.bk-open-unit').textContent(), unit);
    }
  }
  await shot(zone + '-结论');
  await pad.locator('.bk-page-close').tap();
  await open(groups[0]);
  await pad.locator('.bk-paper-number[data-medal=true]').waitFor();
  for (const [i, row] of groups.entries()) {
    if (task === 'pose') assert.equal(await part(i).locator('.bk-open-unit').textContent(), questions[i].unit);
    for (const key of row) {
      const cell = pad.locator('[data-cell="' + id(key) + '"]:not(.bk-blank-zoom)').first();
      if (await cell.evaluate(e => e.matches('input'))) assert.equal(await cell.inputValue(), questions[i].question);
      else if (key.endsWith('弯指')) assert.equal(await pad.locator('.bk-hands button').nth(5).getAttribute('aria-pressed'), 'true');
      else assert.ok(await cell.locator('path').count(), '重开答卷未保留 ' + key);
    }
  }
}
