/**
 * 第 76 页除三图外的四道题，由 probe-book-explanation.mjs --squares --page76 启动。
 * 临时家庭中真实进课、点题号跟做、画出模拟笔迹、交题。认图替身抄写数字或整张琴键答卷，判分和勋章走家庭服务。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { illustrationPlan } from '../src/schema/book-illustration.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { pageGroups, questionAnchor } from '../src/schema/book-squares.ts';
import { breakGesture, checkBodyTap, checkGuideActions, checkGuideEnding, closeGuide, touchCue, writeBlank } from './_book-squares.mjs';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { handIn, keepWritingBox, played } from './_book-hand-in.mjs';
import { reviewGuide } from './_book-guide-scroll.mjs';

// 第二空先写 36，第二次只改这一空。下排数列先交两空，再从第三个空接着学。
const pianoSheet = { work: ['7×7=49（个）', '5×7=35（个）'], answers: ['49', '35'] };
export const pageAnswers = [
  '14\n36\n42\n40', '35', '28\n49\n24\n64', '21\n42\n40\n32',
  JSON.stringify({ ...pianoSheet, work: [pianoSheet.work[0], '5×7=35'] }), JSON.stringify(pianoSheet),
  '3', '6\n5', '6\n7', '28\n35\n42\n49', '56\n48', '40\n32\n24\n16\n8',
];

// 在同一张白纸上自由落笔，刻意让两行略微错开。模拟孩子自己写，不复用示范字形、位置或笔画。
async function writeWork(page, paper, addUnit = false) {
  const strokes = {
    3: [[[0,1],[3,0],[6,1],[6,3],[2,5],[5,5],[7,7],[6,9],[3,10],[0,9]]],
    4: [[[5,0],[0,6],[7,6]], [[5,2],[5,10]]],
    5: [[[6,0],[1,0],[0,5],[3,4],[6,5],[7,8],[4,10],[0,9]]],
    7: [[[0,0],[6,0],[3,6],[2,10]]],
    9: [[[6,2],[4,0],[1,1],[0,3],[1,5],[4,5],[6,2],[5,7],[2,10]]],
    '×': [[[0,2],[6,8]], [[6,2],[0,8]]],
    '=': [[[0,4],[7,4]], [[0,7],[7,7]]],
    '（': [[[6,0],[4,2],[3,5],[4,8],[6,10]]],
    '个': [[[4,0],[2,3],[0,5]], [[4,1],[6,3],[9,5]], [[4,4],[4,10]]],
    '）': [[[1,0],[3,2],[4,5],[3,8],[1,10]]],
  };
  const b = await paper.boundingBox();
  // 在末尾的 5 旁补单位。讲评占了一行，不能再按整张白纸的高度推算上一笔在哪里。
  const last = addUnit ? await paper.locator('path').last().boundingBox() : null;
  if (addUnit) assert.ok(last?.height > 0);
  const unit = last ? last.height / 10 : Math.min(b.width / 116, b.height / 32);
  let count = 0;
  for (const [i, line] of pianoSheet.work.entries()) {
    for (const [j, c] of [...line].entries()) {
      // 第一次交卷故意漏掉第二个单位，收到提醒后只在原处补写。
      if ((i === 1 && j >= 6) !== addUnit) continue;
      for (const path of strokes[c]) {
        for (const [k, [x, y]] of path.entries()) {
          const start = last ? last.x - 50 * unit : b.x + b.width * (.12 + .03 * i);
          const middle = last ? last.y + last.height / 2 : b.y + b.height * (.25 + i * .5);
          await page.mouse.move(start + (10 * j + x) * unit, middle + (y - 5) * unit);
          if (!k) await page.mouse.down();
        }
        await page.mouse.up();
        count++;
      }
    }
  }
  return count;
}

// 读取临时课堂实际交给老师的 JPEG。原书已经印了红色竖线，检查孩子另画的横线。
async function teacherSheet(page, image, pad) {
  // 交给老师的附图下半部是完整答卷。以末行和纸宽定位，和当前滚动位置无关。
  const boxes = await pad.evaluate(root => {
    const work = root.querySelector('.bk-lesson-work').getBoundingClientRect();
    const answers = [...root.querySelectorAll('.bk-page-field')].map(el => el.getBoundingClientRect());
    const k = 600 / (work.width + 24), bottom = answers.at(-1).bottom;
    const box = r => [20 + (r.x - work.x + 12) * k, -12 + (r.y - bottom - 12) * k, r.width * k, r.height * k];
    return { work: box(work), answers: answers.map(box) };
  });
  const ink = await page.evaluate(async ({ data, boxes }) => {
    const pic = new Image();
    pic.src = 'data:image/jpeg;base64,' + data;
    await pic.decode();
    const canvas = document.createElement('canvas');
    canvas.width = pic.width; canvas.height = pic.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(pic, 0, 0);
    function pixels(x, y, w, height, mark = false) {
      const rgba = ctx.getImageData(x, y, w, height).data;
      let n = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        if (mark ? r > g + 35 && r > b + 35 : Math.max(r, g, b) < 160) n++;
      }
      return n;
    }
    let mark = 0;
    const [x, dy, w, h] = boxes.work, top = pic.height + dy;
    for (let y = 20; y < top; y++) mark = Math.max(mark, pixels(35, y, 200, 1, true));
    return { mark, work: [0, 1].map(i => pixels(x + .1*w, top + i*h/2, .8*w, h/2)),
      answers: boxes.answers.map(([x, y, w, h]) => pixels(x + .1*w, pic.height + y + .1*h, .8*w, .8*h)) };
  }, { data: readFileSync(image).toString('base64'), boxes });
  assert.ok(ink.mark > 30 && ink.work.every(n => n > 300) && ink.answers.every(n => n > 50),
    '老师看到琴键记号、两行算式和两个答数 ' + JSON.stringify(ink));
}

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

// 数一组时保留已经数过的白键、黑键。算出白键以后，才有黑键的得数。
async function pianoLayout(root, groups, expected, previous) {
  const state = await root.evaluate(el => {
    const title = el.querySelector('.bk-piano-question,.bk-lesson-heading');
    const piano = el.querySelector('svg.bk-page-piano,svg[data-keyboard]');
    const rows = [...el.querySelectorAll('.bk-piano-row')];
    const names = rows.map(r => r.querySelector('.bk-piano-kind'));
    // SVG 外框不动也可能因为移除标注导致 viewBox 改变，逐组对照第一枚白键的位置。
    const strips = [...piano.querySelectorAll(':scope > g:not(.bk-touch-cue)')];
    const content = names.length ? names : [...el.querySelectorAll('.bk-piano-work, .bk-lesson-work, .bk-page-field')];
    const anchors = [title, piano, ...content, ...strips.map(g => g.querySelector('rect'))].map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      // 选中答数时白板会让题干下方的内容向上滚动，按整卷坐标检查题序。
      return { x, y: y + (node.closest('.bk-lesson-question')?.scrollTop ?? 0), width, height };
    });
    return {
      title: title.innerText.replace(/\s/g, ''), names: names.map(n => n.innerText.trim()), anchors,
      keys: strips.map(g => g.querySelectorAll('rect').length),
      digits: rows.map(row => ['each', 'groups', 'total'].map(key =>
        row.querySelector('.bk-piano-' + key)?.innerText.trim() || '')),
    };
  });
  const { badge, heading } = illustrationPlan('76-1.2');
  assert.equal(state.title, (badge + heading).replace(/\s/g, ''), '跟学和答卷使用本次安装的题干');
  assert.deepEqual(state.keys, Array(groups).fill(12));
  const [title, piano, first, second, third] = state.anchors;
  assert.ok(state.anchors.every(r => r.width && r.height) && title.y + title.height <= piano.y + 1 &&
    piano.y + piano.height <= first.y + 1, '题干、琴键和题下内容按顺序排开 ' + JSON.stringify(state.anchors));
  if (expected) {
    assert.deepEqual(state.names, ['白键', '黑键']);
    assert.ok(first.y + first.height <= second.y && Math.abs(first.x - second.x) <= 2);
    assert.deepEqual(state.digits, expected, '跟随孩子手势和老师讲解，保留前一步，不提前亮答案');
    return;
  }
  assert.equal(await root.locator('.bk-page-field').count(), 2);
  assert.ok(first.y + first.height <= Math.min(second.y, third.y) + 1, '答句在两行算式的下面');
  assert.match((await root.innerText()).replace(/\s/g, ''), /白键.*黑键/);
  assert.equal(await root.locator('.bk-page-piano text, .bk-piano-lit, .bk-piano-row, .bk-touch-cue').count(), 0);
  // 跟学示范和随书答卷分别排版。两者的按键分组、题干与答句次序必须相同。
  if (previous) assert.equal(state.anchors.length, previous.length);
  return state.anchors;
}

export async function probePage76({ speak, page, stage, questions, tapBox, allowMaterial, dragGrid, shot, tile, failures, engine }) {
  const guide = stage.locator('.bk-page-guide'), pad = stage.locator('.bk-page-pad');
  const submit = pad.locator('.bk-page-submit'), fields = pad.locator('.bk-page-field');
  const eraser = pad.locator('.bk-paper-actions .bk-page-erase');
  const paper = pad.locator('svg.bk-lesson-work'), work = paper.locator('path');
  const marks = pad.locator('svg[data-keyboard]');
  const pencil = stage.locator('.bk-page-pencil[data-zone="76-1.2"][data-written=false]');
  const zone = n => questions[n - 1].id;
  const rows = n => pageGroups(zone(n)).map(row => row.map(id => '81.' + id));
  const field = id => pad.locator('.bk-page-field[data-cell="' + id + '"]');
  const ink = id => stage.locator('.bk-cells [data-cell="' + id + '"]');
  const strokes = locator => locator.evaluateAll(list => list.map(path => path.getAttribute('d')));
  const paths = id => strokes(ink(id));
  const writes = new Map();
  const count = new Map();
  let sent = 0, savedWork, savedMark;
  const checkMedal = async (n, expected) => {
    const selector = '.bk-square-medal[data-zone="' + zone(n) + '"]';
    if (!expected) return assert.equal(await stage.locator(selector).count(), 0);
    await stage.locator(selector + '[data-count="' + expected + '"][data-earned="' +
      (expected === rows(n).flat().length) + '"]').waitFor({ timeout: 5500 });
  };
  const start = async (n, index, box) => {
    const q = questions[n - 1].explanation;
    await tapBox(box ?? q.targets[q.methods[0].steps[index].hit][0]);
    if (n === 1 && !index) {
      await page.waitForTimeout(300);
      allowMaterial.resolve();
    }
    await checkBodyTap(page, stage, zone(n));
    const [x, y] = questionAnchor(zone(n), questions[n - 1].box);
    await tapBox([x, y, x, y]);
    // 原图绑定按需取件，等第一帧通过校验后再读取题干和可操作区域。
    await stage.locator('.bk-page-guide[data-zone="' + zone(n) + '"][data-start="' + index + '"][data-illustration]').waitFor({ timeout: 9000 });
    assert.equal(await stage.locator('.bk-guide, .bk-page-pad').count(), 0);
    // 舞台先画出题目，外层收到跨帧消息后才收起课本导航。
    await page.locator('#stage.book-squares').waitFor({ state: 'attached', timeout: 1500 });
    assert.equal(await page.locator('#st-nav:visible, #st-toc:visible, #st-go:visible').count(), 0);
  };
  const ask = async (label, n, index, writing = false) => {
    if (!speak) return;
    const q = questions[n - 1];
    const hit = q.explanation.methods[0].steps[index].hit;
    const { run, root } = await speak(label);
    const focus = q.teacher.teaching.parts.find(p => p.hit === hit).focus;
    assert.ok(run.prompt.includes(focus), focus + ' ' + run.prompt.slice(-1800));
    assert.equal(run.boards?.length, 1, run.prompt.slice(-1500));
    if (writing && n === 2) {
      assert.ok(run.prompt.includes('在无提示的答卷'), run.prompt.slice(-1500));
      await teacherSheet(page, join(root, run.boards[0]), pad);
    } else if (writing) assert.ok(run.prompt.includes('在无提示的写字格自行作答'));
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
    // 琴键、添减整列和双向数轴各验一次中途跟上，跳格从弧顶落指。
    const down = step === 1 ? cue.middle : from;
    await dragGrid(down.x, down.y, to.x - down.x, to.y - down.y);
  };
  const writing = async (n, group, active = 0, anchors) => {
    const row = rows(n)[group];
    await stage.locator('.bk-page-pad[data-zone="' + zone(n) + '"][data-group="' + group + '"]').waitFor({ timeout: 12000 });
    assert.equal(await stage.locator('.bk-page-guide, .bk-touch-cue, .bk-page-equation, .bk-page-action').count(), 0);
    await pad.locator('[data-sheet-ready]').nth(bookPlan(zone(n)).paper.rows.length - 1).waitFor();
    assert.deepEqual(await fields.evaluateAll(list => list.map(e => e.dataset.cell)), rows(n).flat(), '原题各行同时可见');
    if (await pad.locator('.bk-blank-zoom').count()) assert.equal(await field(row[active]).getAttribute('data-active'), 'true');
    if (n === 2 && savedWork) assert.ok(await submit.isEnabled(), '重进后可以请老师看看已写好的算式');
    else assert.ok(await submit.isDisabled(), '只看了示范或保留着已批旧笔时不能交卷');
    if (n === 2) {
      await pianoLayout(pad, 7, null, anchors);
      const box = await paper.boundingBox();
      assert.ok(box.width >= page.viewportSize().width * .65 && box.height >= 80, '留出老师签后仍能书写两行算式');
      assert.equal(await page.locator('#st-x:visible').count(), 0, '答卷上只留一个收起');
      const sendBox = await submit.boundingBox();
      if (savedWork) {
        const tool = await eraser.boundingBox();
        assert.ok(tool && Math.abs(sendBox.x - tool.x) < 1 && sendBox.y + sendBox.height < tool.y);
        assert.equal(await eraser.getAttribute('aria-pressed'), 'false');
      } else assert.equal(await eraser.isVisible(), false, '琴键示范结束，自己的白纸上还没写过字');
      const avatar = await page.locator('#cv-hold').boundingBox();
      if (avatar) assert.ok(Math.abs(avatar.x + avatar.width / 2 - (sendBox.x + sendBox.width / 2)) < 22 && avatar.y + avatar.height <= sendBox.y + 1);
      // 题干里可以写“每组”。讲解表头只能出现在跟学中，答卷的其他区域不能带过来。
      const text = await pad.innerText();
      assert.doesNotMatch(text, /49|35|\d\s*×/);
      assert.doesNotMatch(text.replace(await pad.locator('.bk-lesson-heading').innerText(), ''), /每组|组数|总数/);
      if (!savedWork) assert.equal(await pad.locator('.bk-lesson-work path, .bk-page-field path, [data-keyboard-mark]').count(), 0,
        '不把示范算式、得数或圈画带入作答');
    } else {
      assert.equal(await pad.locator('[data-paper-ink]').count(), 0, '填空时不附演算纸');
      const zoom = pad.locator('svg.bk-blank-zoom');
      assert.equal(await zoom.getAttribute('data-cell'), row[active]);
      assert.equal(await zoom.getAttribute('data-size'), bookPlan(zone(n)).paper.submit.widths[group], '放大格使用本册该组指定的尺寸');
    }
    const { width, height } = page.viewportSize();
    const areas = n === 2 ? [marks, paper] : [];
    if (n === 2 && savedWork) areas.push(eraser);
    for (const locator of [submit, ...row.map(field), ...areas]) {
      await locator.scrollIntoViewIfNeeded();
      const b = await locator.boundingBox();
      assert.ok(b && b.width > 35 && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height,
        '纸面、写字格和交题都应在屏内 ' + JSON.stringify(b));
    }
  };
  const watchSheet = async () => {
    const demo = step => stage.locator('.bk-page-guide[data-demo="' + step + '"]').waitFor({ timeout: 12000 });
    const equation = guide.locator('.bk-piano-work path'), answers = guide.locator('.bk-page-field path');
    await demo('white');
    await equation.first().waitFor({ state: 'attached', timeout: 3000 });
    if (engine === 'webkit') {
      const first = await strokes(equation);
      await equation.nth(first.length).waitFor({ state: 'attached', timeout: 1500 });
      assert.equal(await guide.getAttribute('data-demo'), 'white', '第一行逐笔写出');
    }
    const firstLine = await equation.count();
    assert.ok(firstLine > 1);
    assert.equal(await answers.count(), 0);
    await demo('black');
    await equation.nth(firstLine).waitFor({ state: 'attached', timeout: 1500 });
    assert.equal(await answers.count(), 0, '先列式，再写答句');
    await shot('琴键示范列式');
    await demo('answer');
    const bothLines = await equation.count();
    assert.ok(bothLines > firstLine);
    await checkGuideActions(guide);
    await demo('ready');
    const anchors = await pianoLayout(guide, 7);
    assert.equal(await guide.locator('button:visible:not(.bk-square-exit)').count(), 0);
    for (const box of await guide.locator('.bk-page-field').all()) assert.ok(await box.locator('path').count() >= 2);
    await shot('琴键完整答卷');
    await page.waitForTimeout(1850); // 讲完提示出现后，末页仍展示完整示范。
    assert.equal(await guide.getAttribute('data-demo'), 'ready');
    assert.equal(await equation.count(), bothLines);
    assert.equal(await pad.count(), 0);
    await checkMedal(2, 0);
    for (const id of rows(2)[0]) assert.equal(await ink(id).count(), 0, '只看示范不落原笔');
    return anchors;
  };
  const finishGuide = async (fromPaper = false) => {
    await stage.locator('.bk-page-guide[data-ready=true]').waitFor({ timeout: 11000 });
    const [id, start] = await guide.evaluate(el => [el.dataset.zone, Number(el.dataset.start)]);
    await checkGuideEnding(page, guide, nextGuideStart(id, start) === undefined);
    await closeGuide(page, guide, pad, fromPaper);
  };
  const independent = async (n, group, label, expected, active = 0) => {
    await stage.locator('.bk-page-guide[data-phase="fill"]:not([data-demo])').waitFor({ timeout: 12000 });
    const text = (await guide.locator('.bk-roll-current .bk-page-equation').innerText()).replace(/\s+/g, '');
    assert.match(text, expected);
    if (n === 2) await pianoLayout(guide, 7, [['7', '7', '49'], ['5', '7', '35']]);
    await shot(label + '示范');
    await checkMedal(n, 0);
    const anchors = n === 2 && await watchSheet();
    await finishGuide();
    if (n === 2) {
      await pencil.tap({ timeout: 4500 });
      await writing(n, group, active, anchors);
    } else await direct(n, group, active);
    assert.equal(await field(rows(n)[group][active]).locator('path').count(), 0, '示范不会代写');
    await shot(label + '独立作答');
  };
  const direct = async (n, group, active = 0) => {
    const id = rows(n)[group][active];
    await tapBox(questions[n - 1].regions.find(r => '81.' + r.id === id).box);
    await writing(n, group, active);
  };
  const tapPianoCell = async expectedStrokes => {
    const target = field(rows(2)[0][0]);
    const before = await strokes(target.locator('path'));
    assert.equal(before.length, expectedStrokes);
    await target.tap();
    assert.equal(await target.getAttribute('data-active'), 'true');
    assert.deepEqual(await strokes(target.locator('path')), before, '误触不留点，也不抹掉原笔');
    if (expectedStrokes) assert.equal(await submit.count(), 0, '只查看得数时不重复交卷');
    else assert.ok(await submit.isDisabled(), '误触不能交题');
  };
  const checkWork = async () => {
    await work.first().waitFor({ state: 'attached' });
    await marks.locator('path[data-keyboard-mark]').first().waitFor({ state: 'attached' });
    assert.deepEqual(await strokes(work), savedWork, '重进保留两行算式');
    assert.deepEqual(await strokes(marks.locator('path[data-keyboard-mark]')), savedMark, '重进保留琴键上的圈画');
  };
  const answerSheet = async ([white, black], [a, b]) => {
    const closeZoom = async () => {
      await pad.locator('.bk-lesson-heading span').tap();
      await pad.locator('.bk-blank-zoom').waitFor({ state: 'detached' });
    };
    await closeZoom();
    await marks.scrollIntoViewIfNeeded();
    const keys = await marks.boundingBox();
    const lines = marks.locator('path[data-keyboard-mark]');
    const mark = () => dragGrid(keys.x + keys.width * .05, keys.y + keys.height * .81, keys.width * .18, 0);
    await mark();
    // 先等宿主根据写回的笔迹切换橡皮，再读随书程序重绘的笔画，避开临时预览帧。
    await eraser.waitFor();
    await lines.first().waitFor({ state: 'attached' });
    assert.equal(await eraser.getAttribute('aria-label'), '橡皮擦');
    await eraser.tap();
    await mark();
    await eraser.waitFor({ state: 'detached', timeout: 3000 });
    await lines.first().waitFor({ state: 'detached' });
    assert.equal(await lines.count(), 0);
    assert.equal(await eraser.isVisible(), false, '琴键上唯一的记号已擦掉');
    await mark();
    await eraser.waitFor();
    await lines.first().waitFor({ state: 'attached' });
    savedMark = await strokes(lines);
    assert.equal(savedMark.length, 1);
    await paper.scrollIntoViewIfNeeded();
    const total = await writeWork(page, paper);
    savedWork = await strokes(work);
    assert.equal(savedWork.length, total, '白纸能自由写两行算式、单位');
    // 算式旁多划一笔，橡皮擦穿过它，其他笔画不受影响。
    const box = await paper.boundingBox();
    const x = box.x + .94 * box.width, y = box.y + box.height / 2;
    await dragGrid(x, y - 16, 0, 32);
    assert.equal(await work.count(), total + 1);
    await eraser.tap();
    await dragGrid(x - 15, y, 30, 0);
    assert.equal(await eraser.getAttribute('aria-pressed'), 'true', '纸上还有算式，保持橡皮状态');
    await eraser.tap();
    assert.equal(await eraser.getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await strokes(work), savedWork, '橡皮只擦划过的笔画');
    await writeBlank(page, pad, white, a);
    const savedWhite = await strokes(field(white).locator('path'));
    await submit.tap();
    await pad.locator('.bk-paper-feedback[data-state=missing]').filter({ hasText: '答句' }).waitFor({ timeout: 3000 });
    await checkWork();
    assert.deepEqual(await strokes(field(white).locator('path')), savedWhite);
    await shot('琴键漏黑键答数');
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    await reopen('琴键未交卷重进');
    await checkMedal(2, 0);
    await direct(2, 0, 1);
    const tablet = page.viewportSize();
    for (const viewport of [{ width: 390, height: 844 }, tablet]) {
      await page.setViewportSize(viewport);
      await page.waitForFunction(width => document.querySelector('#st-frame').contentWindow.innerWidth === width, viewport.width);
      await writing(2, 0, 1);
      await field(black).tap();
      await checkWork();
      await shot('琴键接着写' + viewport.width);
    }
    assert.deepEqual(await strokes(field(white).locator('path')), savedWhite, '重进保留未交卷的白键得数');
    // 从黑键这一空求助，即使在数第一组白键时收起，也要回到原答卷的黑键。
    await pad.locator('.bk-paper-number').tap();
    await stage.locator('.bk-page-guide[data-zone="76-1.2"][data-step="0"] .bk-page-action').waitFor({ timeout: 9000 });
    await closeGuide(page, guide, pad, true);
    await writing(2, 0, 1);
    await checkWork();
    assert.deepEqual(await strokes(field(white).locator('path')), savedWhite, '收起讲解后保留白键得数');
    assert.equal(await field(black).locator('path').count(), 0);
    await writeBlank(page, pad, black, b);
    await closeZoom();
    assert.ok(await submit.isEnabled(), '补全答句即可交卷');
    // 独立卷留出固定的老师签和交卷键区域。演算纸落笔不会误点交卷。
    const button = await submit.boundingBox(), surface = await paper.boundingBox();
    assert.ok(button.x + button.width <= surface.x || button.x >= surface.x + surface.width);
    await checkWork();
    const reply = await handIn(page, pad, questions[1]);
    assert.equal((await reply.json()).verdict, 'unit');
    await pad.locator('.bk-paper-feedback[data-state=retry]').filter({ hasText: '单位' }).waitFor({ timeout: 4500 });
    await checkMedal(2, 0);
    await checkWork();
    assert.ok(await submit.isDisabled(), '已经提醒过漏单位，原样重复点击不再认图');
    await shot('琴键漏单位');
    assert.equal(pageAnswers[sent++], JSON.stringify(pianoSheet));
    await paper.scrollIntoViewIfNeeded();
    const added = await keepWritingBox(paper, () => writeWork(page, paper, true));
    const before = savedWork;
    savedWork = await strokes(work);
    assert.deepEqual(savedWork.slice(0, before.length), before);
    assert.equal(savedWork.length, before.length + added);
    assert.ok(await submit.isEnabled(), '只补第二个单位即可重交');
  };
  const send = async (n, group, label, offset = 0) => {
    const retry = sent === 0;
    const transcript = pageAnswers[sent++];
    const values = n === 2 ? JSON.parse(transcript).answers : transcript.split('\n');
    const cells = rows(n)[group].slice(offset, offset + values.length);
    assert.equal(cells.length, values.length);
    if (n === 2) await answerSheet(cells, values);
    else for (const [i, id] of cells.entries()) await writeBlank(page, pad, id, values[i]);
    await shot(label + '手写');
    if (retry) await ask('口算手写', 1, 6, true);
    if (n === 2) await ask('琴键手写', 2, 0, true);
    const response = await handIn(page, pad, questions[n - 1]);
    assert.equal(response.status(), 200);
    assert.equal(new URL(response.url()).searchParams.get('zone'), zone(n));
    const data = response.request().postDataJSON();
    assert.deepEqual(data.submissions.map(item => item.cell), cells);
    if (n === 2) {
      assert.deepEqual(Object.keys(data).sort(), ['paper', 'submissions', 'work'], '琴键整题图随算式和两个答数一起交');
      assert.equal(data.work.length, savedWork.length);
      if (!speak) {
        const url = response.url();
        for (const incomplete of [{ submissions: data.submissions }, { ...data, submissions: data.submissions.slice(0, 1) }]) {
          assert.equal((await page.request.post(url, { data: incomplete })).status(), 400, '只填答句或只交一空不能代替整卷');
        }
      }
    }
    const grade = await response.json();
    assert.equal(grade.verdict, retry ? 'retry' : 'correct', JSON.stringify(grade));
    const expected = (count.get(n) ?? 0) + cells.length - (retry ? 1 : 0);
    count.set(n, expected);
    const all = rows(n).flat();
    assert.deepEqual(grade.passed, retry ? cells.filter((_, i) => i !== 1) : all.slice(0, expected));
    assert.equal(grade.medal, expected === all.length);
    assert.deepEqual(Object.keys(grade).sort(), ['feedback', 'medal', 'passed', 'verdict']);
    if (retry) {
      assert.equal(await field(cells[1]).getAttribute('data-active'), 'true');
      assert.ok(await submit.isDisabled());
      await shot('口算只改第二空');
      // 同一临时家庭里核对 HTTP 边界。旧分块、跨题、缺图和自报结果都不能送认图或改进度。
      if (!speak) {
        const url = response.url(), stale = new URL(url);
        stale.searchParams.set('revision', 'stale');
        assert.equal((await page.request.get(stale.href)).status(), 409);
        const [first] = data.submissions;
        const other = rows(2)[0][0];
        const nextRow = { ...first, cell: rows(1)[1][0] };
        for (const data of [{ ...first, answer: '14' }, { ...first, cell: other }, { submissions: [first, nextRow] }]) {
          assert.equal((await page.request.post(url, { data })).status(), 400);
        }
        const { image, fields } = data.paper;
        for (const paper of [{ image, fields: fields.slice(1) }, { image, fields: fields.slice().reverse() },
          { image: image.slice(0, -12), fields }]) {
          assert.equal((await page.request.post(url, { data: { ...data, paper } })).status(), 400,
            '整题图缺失格号、格序不符或图被截断时不能交给识图模型');
        }
        assert.equal((await page.request.put(url, { data: { cell: other, help: 'shown' } })).status(), 400);
        assert.deepEqual(await (await page.request.get(url)).json(), { passed: grade.passed, medal: false });
      }
    } else {
      await shot(label + (grade.medal ? '答卷勋章' : '部分讲评'));
      await pad.locator('.bk-page-close').tap();
      await pad.waitFor({ state: 'detached', timeout: 5000 });
      assert.equal(await stage.locator('.bk-square-result, .bk-paper-feedback').count(), 0);
    }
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
  // 接讲只保留已经完成的示范。每一格只划一次，跨到数列第二行时从新的起点开始。
  const following = async (n, i) => {
    const starts = bookPlan(zone(n)).starts;
    await stage.locator('.bk-page-guide[data-start="' + starts[i - 1] + '"][data-ready=true]').waitFor({ timeout: 14000 });
    await checkGuideEnding(page, guide, false);
    await guide.getByRole('button', { name: '下一步' }).tap();
    await guide.locator('.bk-roll-current[data-start="' + starts[i] + '"] .bk-page-action').waitFor({ timeout: 14000 });
    await checkGuideActions(guide);
    const past = guide.locator('.bk-roll-past');
    assert.deepEqual(await past.evaluateAll(els => els.map(el => Number(el.dataset.start))), starts.slice(0, i));
    assert.equal(await past.locator('button,.bk-touch-cue').count(), 0);
  };
  try {
    await start(1, 0);
    await swipe(0, 'right', '口算先试反向', true);
    await swipe(0, 'right', '口算数两列');
    const facts = illustrationPlan(zone(1)).facts;
    for (let i = 1; i < facts.length; i++) {
      await following(1, i);
      const [a, b] = facts[i - 1];
      const done = await guide.locator('.bk-roll-past .bk-page-equation').last().innerText();
      assert.equal(done.replace(/\s+/g, ''), a + '×' + b + '=' + (a * b));
      await swipe(0, 'right', '口算第' + (i + 1) + '空');
    }
    await independent(1, 0, '口算', /8×4=32/);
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
    await shot('琴键页边铅笔');
    await pencil.tap({ timeout: 4500 });
    await writing(2, 0);
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    await start(2, 0);
    await pianoLayout(guide, 1, [['', '', ''], ['', '', '']]);
    // 等跟学确认手势后再转屏，避免重排中取消刚松手的滑动。
    await swipe(0, 'right', '数白键');
    await stage.locator('.bk-page-guide[data-step="1"] .bk-page-action').waitFor();
    await page.setViewportSize({ width: 768, height: 1024 });
    await stage.locator('.bk-page-guide[data-step="1"] .bk-page-action').waitFor();
    await ask('数黑键', 2, 0);
    await pianoLayout(guide, 1, [['7', '', ''], ['', '', '']]);
    await swipe(1, 'right', '数黑键');
    if (engine === 'webkit') {
      await stage.locator('.bk-page-guide[data-step="2"] .bk-page-action').waitFor();
      await page.setViewportSize({ width: 1133, height: 712 });
    }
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
    await swipe(0, 'right', '左栏添一组');
    await swipe(1, 'left', '左栏减一组');
    await following(4, 1);
    const previous = guide.locator('.bk-roll-past');
    assert.match((await previous.locator('.bk-page-equation').innerText()).replace(/\s+/g, ''), /6×2\+6=18.*6×4−6=18.*6×3=18/);
    await reviewGuide({ page, stage, guide, q: questions[3], shot, speak, dragGrid, engine, atDemo: false });
    await swipe(0, 'right', '中栏添一组');
    await swipe(1, 'left', '中栏减一组');
    await following(4, 2);
    await closeGuide(page, guide, pad);
    // 三栏都还没答，点右栏第二空再点答卷题号，应直接讲右栏，讲完仍选中第二空。
    await direct(4, 2, 1);
    await pad.locator('.bk-paper-number').tap();
    await stage.locator('.bk-page-guide[data-zone="76-1.4"][data-start="5"]').waitFor({ timeout: 9000 });
    await swipe(0, 'left', '选空求助减一组');
    await swipe(1, 'right', '选空求助添一组');
    await finishGuide(true);
    await writing(4, 2, 1);
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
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
    for (let i = 1; i < bookPlan(zone(5)).starts.length; i++) {
      await following(5, i);
      if (i < 4) await swipe(i, 'right', '接着加七' + i);
      else await swipe(i - 4, 'left', '换行减八' + (i - 3));
    }
    await independent(5, 0, '跳到最后', /16−8=8/);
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
    const savedPencil = stage.locator('.bk-page-pencil[data-zone="76-1.2"][data-written=true]');
    // 重进时在数列题的位置，先把页边铅笔滚回视口，避开老师签和导航。
    const tip = await savedPencil.boundingBox();
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: tip.y - page.viewportSize().height * .3 });
    const starts = await played(stage.locator('.bk-board'));
    await savedPencil.tap({ timeout: 4500 });
    await pad.locator('.bk-paper-number[data-medal=true]').waitFor({ timeout: 5000 });
    assert.equal(await pad.locator('.bk-paper-feedback, .bk-paper-edit, .bk-page-submit').count(), 0);
    assert.equal(await eraser.isVisible(), false, '只读答卷不显示橡皮擦');
    await checkWork();
    await tapPianoCell(2);
    assert.equal(await played(pad), starts, '重开通过的答卷不重播讲评');
    assert.equal(await pad.locator('.bk-paper-number').getAttribute('data-medal'), 'true', '点一下答数不改笔迹或勋章');
    assert.equal(await eraser.getAttribute('aria-pressed'), 'false', '主动改卷后可以选择橡皮擦');
    await shot('保留琴键旧笔');
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    assert.deepEqual(failures, []);
    console.log(engine, '第 76 页口算、琴键整卷、添减和数列的引导、30 空批改、局部重写、退出重进与四题勋章通过');
  } catch (error) {
    await shot('整页异常');
    console.error('已提交组数', sent, '页面错误', failures);
    throw error;
  }
}
