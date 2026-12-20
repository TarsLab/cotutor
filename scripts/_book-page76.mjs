/**
 * 第 76 页除三图外的四道题，由 probe-book-explanation.mjs --squares --page76 启动。
 * 临时家庭中真实进课、按原书触点跟做、画出模拟笔迹、交题。认图替身只逐行抄写，判分和勋章走家庭服务。
 */
import assert from 'node:assert/strict';
import { pageGroups } from '../src/schema/book-squares.ts';
import { writeNumber } from './_book-squares.mjs';

// 第二空先写 36，第二次只改这一空。下排数列先交两空，再从第三个空接着学。
export const pageAnswers = [
  '14\n36\n42\n40', '35', '28\n49\n24\n64', '21\n42\n40\n32', '49\n35',
  '3', '6\n5', '6\n7', '28\n35\n42\n49', '56\n48', '40\n32\n24\n16\n8',
];

export async function probePage76({ speak, page, stage, questions, tapBox, allowMaterial, dragGrid, shot, tile, failures, engine }) {
  const guide = stage.locator('.bk-page-guide'), pad = stage.locator('.bk-page-pad');
  const submit = pad.locator('.bk-page-submit'), fields = pad.locator('.bk-page-field');
  const zone = n => questions[n - 1].id;
  const rows = n => pageGroups(zone(n)).map(row => row.map(id => '81.' + id));
  const field = id => pad.locator('.bk-page-field[data-cell="' + id + '"]');
  const ink = id => stage.locator('.bk-cells [data-cell="' + id + '"]');
  const paths = id => ink(id).evaluateAll(list => list.map(path => path.getAttribute('d')));
  const writes = new Map();
  const count = new Map();
  let sent = 0;
  const checkMedal = async (n, expected) => {
    const selector = '.bk-square-medal[data-zone="' + zone(n) + '"]';
    if (!expected) return assert.equal(await stage.locator(selector).count(), 0);
    await stage.locator(selector + '[data-count="' + expected + '"][data-earned="' +
      (expected === rows(n).flat().length) + '"]').waitFor({ timeout: 5500 });
  };
  const start = async (n, index, box) => {
    const q = questions[n - 1].explanation;
    await tapBox(box ?? q.targets[q.methods[0].steps[index].hit][0], false);
    if (n === 1 && !index) {
      await page.waitForTimeout(300);
      allowMaterial.resolve();
    }
    await stage.locator('.bk-page-guide[data-zone="' + zone(n) + '"][data-start="' + index + '"]').waitFor({ timeout: 9000 });
    assert.equal(await stage.locator('.bk-practice, .bk-guide, .bk-cut-panel, .bk-page-pad').count(), 0);
    assert.equal(await page.locator('#st-nav:visible, #st-toc:visible, #st-go:visible').count(), 0);
  };
  const ask = async (label, n, index, writing = false) => {
    if (!speak) return;
    const q = questions[n - 1];
    const hit = q.explanation.methods[0].steps[index].hit;
    const { run } = await speak(label);
    const focus = q.teacher.teaching.parts.find(p => p.hit === hit).focus;
    assert.ok(run.prompt.includes(focus), focus + ' ' + run.prompt.slice(-1800));
    assert.equal(run.boards?.length, 1, run.prompt.slice(-1500));
    if (writing) assert.ok(run.prompt.includes('在无提示的写字格自行作答'));
    else {
      const where = { 2: '已数过一组里的白键', 4: '先减后添', 5: '已跳2步，当前位置48' };
      assert.ok(run.prompt.includes(where[n]), run.prompt.slice(-1200));
      await stage.locator('.bk-page-guide[data-paused="false"]').waitFor({ timeout: 10000 });
    }
  };
  const swipe = async (step, side, label, wrong = false) => {
    const action = stage.locator('.bk-page-guide[data-step="' + step + '"] .bk-page-action[data-direction="' + side + '"]');
    await action.waitFor({ timeout: 10000 });
    await shot(label);
    const b = await action.boundingBox();
    const sign = (side === 'left' ? -1 : 1) * (wrong ? -1 : 1);
    await dragGrid(b.x + (.5 - sign * .27) * b.width, b.y + b.height * .5, sign * b.width * .54, b.height * .03);
    if (wrong) assert.equal(await action.count(), 1, '方向相反时等孩子再试一次');
  };
  const writing = async (n, group, active = 0) => {
    const row = rows(n)[group];
    await stage.locator('.bk-page-pad[data-zone="' + zone(n) + '"][data-group="' + group + '"]').waitFor({ timeout: 12000 });
    assert.equal(await stage.locator('.bk-page-guide, .bk-page-cue, .bk-page-equation, .bk-page-action').count(), 0);
    assert.deepEqual(await fields.evaluateAll(list => list.map(e => e.dataset.cell)), row);
    assert.equal(await field(row[active]).getAttribute('data-active'), 'true');
    assert.ok(await submit.isDisabled(), '只看了示范或保留着旧笔时不能交卷');
    const { width, height } = page.viewportSize();
    for (const locator of [submit, ...row.map(field)]) {
      const b = await locator.boundingBox();
      assert.ok(b && b.width > 35 && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height,
        '写字格和交题都应在屏内 ' + JSON.stringify(b));
    }
  };
  const independent = async (n, group, label, expected, active = 0) => {
    await stage.locator('.bk-page-guide[data-phase="fill"]').waitFor({ timeout: 12000 });
    const text = (await guide.locator('.bk-page-equation').innerText()).replace(/\s+/g, '');
    assert.match(text, expected);
    await shot(label + '示范');
    await checkMedal(n, 0);
    await writing(n, group, active);
    assert.equal(await field(rows(n)[group][active]).locator('path').count(), 0, '示范不会代写');
    await shot(label + '独立作答');
  };
  const direct = async (n, group, active = 0) => {
    const id = rows(n)[group][active];
    await tapBox(questions[n - 1].regions.find(r => '81.' + r.id === id).box, false);
    await writing(n, group, active);
  };
  const send = async (n, group, label, offset = 0) => {
    const retry = sent === 0;
    const values = pageAnswers[sent++].split('\n');
    const cells = rows(n)[group].slice(offset, offset + values.length);
    assert.equal(cells.length, values.length);
    for (const [i, id] of cells.entries()) await writeNumber(page, field(id), values[i]);
    await shot(label + '手写');
    if (retry) await ask('口算手写', 1, 6, true);
    const reply = page.waitForResponse(async r => {
      if (!r.url().includes('/api/kid/textbook/grid-grade?') || r.request().method() !== 'POST') return false;
      return !r.ok() || (await r.json()).verdict !== 'pending';
    }, { timeout: 10500 });
    await submit.tap();
    const response = await reply;
    assert.equal(response.status(), 200);
    assert.equal(new URL(response.url()).searchParams.get('zone'), zone(n));
    assert.deepEqual(response.request().postDataJSON().submissions.map(item => item.cell), cells);
    const grade = await response.json();
    assert.equal(grade.verdict, retry ? 'retry' : 'correct', JSON.stringify(grade));
    const expected = (count.get(n) ?? 0) + cells.length - (retry ? 1 : 0);
    count.set(n, expected);
    const all = rows(n).flat();
    assert.deepEqual(grade.passed, retry ? cells.filter((_, i) => i !== 1) : all.slice(0, expected));
    assert.equal(grade.medal, expected === all.length);
    assert.deepEqual(Object.keys(grade).sort(), ['medal', 'passed', 'verdict']);
    if (retry) {
      await pad.getByText('再想想这一空，写在这里').waitFor({ timeout: 4500 });
      assert.equal(await field(cells[1]).getAttribute('data-active'), 'true');
      assert.ok(await submit.isDisabled());
      await shot('口算只改第二空');
      // 同一临时家庭里核对 HTTP 边界。旧分块、跨题、跨行和自报结果都不能送认图或改进度。
      if (!speak) {
        const url = response.url(), stale = new URL(url);
        stale.searchParams.set('revision', 'stale');
        assert.equal((await page.request.get(stale.href)).status(), 409);
        const [first] = response.request().postDataJSON().submissions;
        const other = rows(2)[0][0];
        const wrongRow = { ...first, cell: rows(1)[1][0] };
        for (const data of [{ ...first, answer: '14' }, { ...first, cell: other }, { submissions: [first, wrongRow] }]) {
          assert.equal((await page.request.post(url, { data })).status(), 400);
        }
        assert.equal((await page.request.put(url, { data: { cell: other, help: 'shown' } })).status(), 400);
        assert.deepEqual(await (await page.request.get(url)).json(), { passed: grade.passed, medal: false });
      }
    } else await pad.waitFor({ state: 'detached', timeout: 5000 });
    if (!retry) await checkMedal(n, expected);
    for (const [i, id] of cells.entries()) {
      await ink(id).nth(values[i].length - 1).waitFor({ state: 'attached', timeout: 5000 });
      const saved = await paths(id);
      assert.equal(saved.length, values[i].length);
      writes.set(id, saved);
    }
    if (!retry) await shot(label + '交卷');
  };
  const reopen = async label => {
    await page.locator('#st-x').tap();
    await page.locator('#stage.on').waitFor({ state: 'hidden' });
    await page.locator(tile).tap();
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    for (const [n, total] of count) await checkMedal(n, total);
    await checkMedal(3, 0);
    for (const [id, expected] of writes) assert.deepEqual(await paths(id), expected, '退出重进保留 ' + id + ' 的原笔');
    await shot(label);
  };
  try {
    await start(1, 0);
    await swipe(0, 'right', '口算先试反向', true);
    await swipe(0, 'right', '口算数两列');
    await independent(1, 0, '口算', /7×2=14/);
    await send(1, 0, '口算首排');
    await send(1, 0, '口算改写', 1);
    await direct(1, 1, 2);
    await send(1, 1, '口算第二排');
    await direct(1, 2);
    await send(1, 2, '口算第三排');
    await start(2, 0);
    await swipe(0, 'right', '数白键');
    await page.setViewportSize({ width: 768, height: 1024 });
    await guide.locator('.bk-page-action').waitFor();
    await ask('数黑键', 2, 0);
    await swipe(1, 'right', '数黑键');
    await swipe(2, 'right', '数七组');
    await independent(2, 0, '琴键', /7×7=49.*5×7=35/);
    await send(2, 0, '琴键');
    await page.setViewportSize({ width: 1024, height: 768 });
    // 从竖屏转回横屏，等课本按新宽度还原页顶后再换算 PDF 落点。
    await stage.locator('.bk-view').evaluate(view => new Promise((resolve, reject) => {
      const until = performance.now() + 5000;
      let previous, stable = 0;
      function draw() {
        const b = view.querySelector('.bk-page').getBoundingClientRect();
        const next = [b.x, b.y, b.width].join(',');
        stable = previous === next && b.width >= 1000 ? stable + 1 : 0;
        previous = next;
        if (stable > 5) resolve();
        else if (performance.now() >= until) reject(new Error('转屏后课页位置未稳定：' + next));
        else requestAnimationFrame(draw);
      }
      draw();
    }));
    await start(4, 0, [224, 650, 274, 661]);
    await guide.locator('.bk-page-exit').tap();
    await guide.waitFor({ state: 'detached' });
    await direct(4, 0);
    await send(4, 0, '左栏');
    await direct(4, 1);
    await send(4, 1, '中栏');
    await start(4, 5, [703, 687, 718, 709]);
    await ask('右栏减一组', 4, 5);
    await swipe(0, 'left', '减一组八');
    await swipe(1, 'right', '补一组八');
    await independent(4, 2, '添减', /8×6\+8=56.*8×8−8=56.*8×7=56/);
    await send(4, 2, '右栏');
    await start(5, 0);
    await swipe(0, 'right', '往前加七');
    await independent(5, 0, '正跳', /21\+7=28/);
    await send(5, 0, '上行');
    await direct(5, 1);
    await send(5, 1, '下行前两空');
    await reopen('重进数列');
    await start(5, 14, [217, 872, 255, 892]);
    for (let i = 0; i < 3; i++) {
      if (i === 2) {
        await guide.locator('.bk-page-action').waitFor();
        await ask('倒着跳第三次', 5, 14);
      }
      await swipe(i, 'left', '往回跳' + (i + 1));
    }
    await independent(5, 1, '反跳', /48−8=40/, 2);
    await send(5, 1, '下行余下五空', 2);
    assert.equal(writes.size, 30);
    assert.equal(sent, pageAnswers.length);
    await reopen('重进四题勋章');
    await direct(2, 0, 1);
    await shot('保留琴键旧笔');
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    assert.deepEqual(failures, []);
    console.log(engine, '第 76 页口算、琴键、添减和数列的引导、30 空批改、局部重写、退出重进与四题勋章通过');
  } catch (error) {
    await shot('整页异常');
    console.error('已提交组数', sent, '页面错误', failures);
    throw error;
  }
}
