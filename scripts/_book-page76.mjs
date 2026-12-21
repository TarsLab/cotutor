/**
 * 第 76 页除三图外的四道题，由 probe-book-explanation.mjs --squares --page76 启动。
 * 临时家庭中真实进课、按原书触点跟做、画出模拟笔迹、交题。认图替身只逐行抄写，判分和勋章走家庭服务。
 */
import assert from 'node:assert/strict';
import { pageGroups } from '../src/schema/book-squares.ts';
import { breakGesture, touchCue, writeNumber } from './_book-squares.mjs';

// 第二空先写 36，第二次只改这一空。下排数列先交两空，再从第三个空接着学。
export const pageAnswers = [
  '14\n36\n42\n40', '35', '28\n49\n24\n64', '21\n42\n40\n32', '49\n35',
  '3', '6\n5', '6\n7', '28\n35\n42\n49', '56\n48', '40\n32\n24\n16\n8',
];

// 用实际画出的列、琴键和数轴作参照。即使手势有容错，也不允许箭头落在相邻的目标上。
async function checkArt(action, cue, step, side) {
  const { gesture, from, to } = cue;
  assert.ok(to && (side === 'left' ? from.x > to.x : from.x < to.x), '方向和这一步一致');
  const targets = await action.evaluate((el, { step, side }) => {
    const svg = el.querySelector('svg');
    const offset = window.frameElement.getBoundingClientRect();
    const box = elem => {
      const { x, y, width, height } = elem.getBoundingClientRect();
      return { x: offset.x + x, y: offset.y + y, width, height };
    };
    if (svg.matches('.bk-page-dots')) {
      const columns = [...svg.querySelectorAll(':scope > g:not(.bk-touch-cue)')].map(g => box(g.querySelector('rect')));
      const group = el.closest('.bk-page-guide').dataset.zone === '76-1.4';
      if (!group) return [columns[0], columns.at(-1)];
      return side === 'right' ? columns.slice(-2) : columns.slice(-2).reverse();
    }
    if (svg.matches('.bk-page-piano')) {
      const groups = [...svg.querySelectorAll(':scope > g:not(.bk-touch-cue)')];
      if (step === 2) return [groups[0], groups.at(-1)].map(box);
      const keys = [...groups[0].querySelectorAll('rect')].map(box);
      const black = keys.filter(k => k.height < keys[0].height);
      if (step === 1) return [black[0], black.at(-1)];
      const white = keys.filter(k => k.height === keys[0].height);
      const bottom = black[0].height;
      return [white[0], white.at(-1)].map(k => ({ ...k, y: k.y + bottom, height: k.height - bottom }));
    }
    const ball = box(svg.querySelector(':scope > circle'));
    const ticks = [...svg.querySelectorAll(':scope > g:not(.bk-touch-cue) > path')].map(box).filter(p => p.width < 1);
    const x = ball.x + ball.width / 2;
    const next = side === 'left' ? Math.max(...ticks.filter(t => t.x < x - 2).map(t => t.x))
      : Math.min(...ticks.filter(t => t.x > x + 2).map(t => t.x));
    return [ball, { ...ball, x: next - ball.width / 2 }];
  }, { step, side });
  assert.equal(gesture, await action.evaluate(el => el.closest('.bk-page-guide').dataset.zone === '76-1.4' ? 'drag' : 'swipe'));
  for (const [i, p] of [from, to].entries()) {
    const r = targets[i];
    assert.ok(r && p.x >= r.x - 1 && p.x <= r.x + r.width + 1 && p.y >= r.y - 1 && p.y <= r.y + r.height + 1,
      '落点要在当前操作对象上 ' + JSON.stringify({ cue, targets }));
  }
}

// 数一组时保留已经数过的白键、黑键。列式到手写要在同一张题面上，不能让孩子再找一遍位置。
async function pianoLayout(root, groups, expected, previous) {
  const state = await root.evaluate(el => {
    const title = el.querySelector('.bk-piano-question'), piano = el.querySelector('svg.bk-page-piano');
    const rows = [...el.querySelectorAll('.bk-piano-row')];
    const names = rows.map(r => r.querySelector('.bk-piano-kind'));
    // SVG 外框不动也可能因为移除标注导致 viewBox 改变，逐组对照第一枚白键的位置。
    const strips = [...piano.querySelectorAll(':scope > g:not(.bk-touch-cue)')];
    const anchors = [title, piano, ...names, ...strips.map(g => g.querySelector('rect'))].map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    });
    return {
      title: title.innerText.replace(/\s/g, ''), names: names.map(n => n.innerText.trim()), anchors,
      keys: strips.map(g => g.querySelectorAll('rect').length),
      digits: rows.map(row => ['each', 'groups', 'total'].map(key =>
        row.querySelector('.bk-piano-' + key)?.innerText.trim() || '')),
    };
  });
  assert.match(state.title, /7个白键.*5个黑键.*7组/);
  assert.deepEqual(state.keys, Array(groups).fill(12));
  assert.deepEqual(state.names, ['白键', '黑键']);
  const [title, piano, white, black] = state.anchors;
  assert.ok(state.anchors.every(r => r.width && r.height) && title.y + title.height <= piano.y &&
    piano.y + piano.height <= white.y && white.y + white.height <= black.y && Math.abs(white.x - black.x) <= 2,
    '题干、琴键和两行按顺序排开 ' + JSON.stringify(state.anchors));
  if (previous) {
    for (const [i, box] of state.anchors.entries()) for (const key of Object.keys(box)) {
      assert.ok(Math.abs(previous[i][key] - box[key]) <= 2, '讲解交给孩子时位置不跳 ' + JSON.stringify({ before: previous[i], box }));
    }
  }
  if (expected) assert.deepEqual(state.digits, expected, '跟随孩子手势和老师讲解，保留前一步，不提前亮答案');
  else {
    assert.equal(await root.locator('.bk-page-piano text, .bk-piano-each, .bk-piano-groups, .bk-piano-total').count(), 0);
    assert.doesNotMatch(await root.innerText(), /49|35|\d\s*×|每组|组数|总数/);
    assert.equal(await root.locator('.bk-piano-row .bk-page-field').count(), 2);
  }
  return state.anchors;
}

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
    assert.equal(await guide.locator('.bk-page-cue').count(), 0, '图下不留第二套文字指令');
    const cue = await touchCue(action);
    await checkArt(action, cue, step, side);
    const { from, to } = cue;
    if (wrong) {
      await breakGesture(page, engine, action, from, -38);
      await dragGrid(from.x, from.y, -38, 0);
      assert.equal(await action.count(), 1, '方向相反时等孩子再试一次');
      return;
    }
    await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
  };
  const writing = async (n, group, active = 0, anchors) => {
    const row = rows(n)[group];
    await stage.locator('.bk-page-pad[data-zone="' + zone(n) + '"][data-group="' + group + '"]').waitFor({ timeout: 12000 });
    assert.equal(await stage.locator('.bk-page-guide, .bk-touch-cue, .bk-page-equation, .bk-page-action').count(), 0);
    assert.deepEqual(await fields.evaluateAll(list => list.map(e => e.dataset.cell)), row);
    assert.equal(await field(row[active]).getAttribute('data-active'), 'true');
    assert.ok(await submit.isDisabled(), '只看了示范或保留着旧笔时不能交卷');
    if (n === 2) await pianoLayout(pad, 7, null, anchors);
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
    const anchors = n === 2 && await pianoLayout(guide, 7, [['7', '7', '49'], ['5', '7', '35']]);
    await shot(label + '示范');
    await checkMedal(n, 0);
    await writing(n, group, active, anchors);
    assert.equal(await field(rows(n)[group][active]).locator('path').count(), 0, '示范不会代写');
    await shot(label + '独立作答');
  };
  const direct = async (n, group, active = 0) => {
    const id = rows(n)[group][active];
    await tapBox(questions[n - 1].regions.find(r => '81.' + r.id === id).box, false);
    await writing(n, group, active);
  };
  const tapPianoCell = async expectedStrokes => {
    const target = field(rows(2)[0][0]);
    const strokes = () => target.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')));
    const before = await strokes();
    assert.equal(before.length, expectedStrokes);
    await target.tap();
    assert.equal(await target.getAttribute('data-active'), 'true');
    assert.deepEqual(await strokes(), before, '误触不留点，也不抹掉原笔');
    assert.ok(await submit.isDisabled(), '误触不能交题');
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
    await direct(2, 0, 1);
    await tapPianoCell(0);
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    await start(2, 0);
    await pianoLayout(guide, 1, [['', '', ''], ['', '', '']]);
    await swipe(0, 'right', '数白键');
    await page.setViewportSize({ width: 768, height: 1024 });
    await guide.locator('.bk-page-action').waitFor();
    await ask('数黑键', 2, 0);
    await pianoLayout(guide, 1, [['7', '', ''], ['', '', '']]);
    await swipe(1, 'right', '数黑键');
    if (engine === 'webkit') await page.setViewportSize({ width: 1133, height: 712 });
    await stage.locator('.bk-page-guide[data-step="2"] .bk-page-action').waitFor();
    await pianoLayout(guide, 7, [['7', '', ''], ['5', '', '']]);
    await swipe(2, 'right', '数七组');
    await stage.locator('.bk-page-guide[data-phase="multiply"]').waitFor();
    await pianoLayout(guide, 7, [['7', '7', ''], ['5', '7', '']]);
    await stage.locator('.bk-page-guide[data-phase="result"]').waitFor();
    await pianoLayout(guide, 7, [['7', '7', '49'], ['5', '7', '']]);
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
    await tapPianoCell(2);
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
