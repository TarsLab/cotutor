/**
 * 人教二上新增互动页的触屏验收。由 probe-book-explanation.mjs 在临时家庭启动。
 * --guide-blanks 只验从答格进入的补充讲法。认图和开放题判读用替身，手势、笔迹保存、配音、批改、重进原书和勋章走正式链路。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { walkZones } from '../src/schema/zones.ts';
import { pageZones, pageGroups, pageParts, extraPaper } from '../src/schema/book-squares.ts';
import { probeReasoning, reasoningAnswers } from './_book-reasoning.mjs';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { bookPlan, connectionPlan } from '../src/schema/book-activity.ts';
import { practicePlan, multiplesPlan, reasoningPlan, studyPlan, wordPlan } from '../../cotutor-textbook-guides/tools/follow/book-plans.ts';
import { reviewAnswers, reviewPaper } from './_book-review.mjs';
import { practiceAnswers, practicePaper } from './_book-practice.mjs';
import { productAnswers, productPaper } from './_book-connections.mjs';
import { studyAnswers, studyPaper } from './_book-study.mjs';
import { followFrames } from '../src/schema/book-follow.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { questionName } from '../src/schema/book-division.ts';
import { expectMissing, handIn, played } from './_book-hand-in.mjs';
import { batchAnswers, probeBatch, wrongProduct } from './_book-batch.mjs';
import { paperScroll, selectedCell, tapBlank } from './_book-paper-scroll.mjs';
import { reviewGuide } from './_book-guide-scroll.mjs';
import { jumpTrack } from './_book-jump-track.mjs';
import { checkBodyTap, checkGuideActions, checkGuideEnding, closeGuide, touchCue, writeBlank } from './_book-squares.mjs';

const batch = process.argv.includes('--batch');
const strawberries = '一共有多少颗草莓？', slices = '七个蛋糕一共有多少小块？';
// 同一份手写 3×7=21 可以回答草莓总数，不能回答小块总数。
const cakes = (batch ? [slices, strawberries] : [strawberries]).map(question => JSON.stringify({ rows: [{
  index: 0, question, written: '3×7=21', ...(question === slices
    ? { expression: '7×6', unit: '块', verdict: 'equation' }
    : { expression: '7×3', unit: '颗', verdict: 'correct' }),
}] }));

// 交换乘数，牙刷题选另一种装法，不能把示范值当成唯一解。
const rows = {
  '34-1': ['5'], '34-2': ['4'], '34-3': ['12 8 4'],
  '42-1': ['2 二 5 五 2 二'], '42-2': ['6 4'], '42-3': ['4624 6×4=24 24÷6=4'], '42-4': ['4 4 4 6 6 6 5 5 5'],
  '39-1': ['3 6 2 3', '3 6 2 3'], '39-2': ['6 24 4 6', '3 9 3 3'],
  '39-3': ['5 2 10 5 2', '2 5 10 2 5'],
  '73-4': ['14 14 14 十四', '21 21 3 21 二十一', '28 28 4 28 二十八',
    '35 35 5 35 三十五', '42 42 6 42 四十二', '49 49 四十九'],
  '74-1.1': ['28 35 42 28 35 42'], '74-1.2': ['2 7 14', '7 3 21'],
  '75-1': ['16 16 十六', '24 8×3=24 3×8=24 三八二十四', '32 8×4=32 4×8=32 四八三十二',
    '40 8×5=40 5×8=40 五八四十', '48 8×6=48 6×8=48 六八四十八', '56 8×7=56 7×8=56 七八五十六', '64 8×8=64 八八六十四'],
  '75-2': ['四十 十六 六十四 三 六 七'],
  '77-1': ['2 18 2 18 十八', '27 3 27 3 27 二十七', '36 4 36 4 36 三十六', '45 5 45 5 45 四十五',
    '54 6 54 6 54 五十四', '63 7 63 7 63 六十三', '72 8 72 8 72 七十二', '81 9 81 八十一'],
  '79-1.1': ['9 18 27 36 45 54 63 72 81'], '79-1.2': ['6 7 42', '7 9 63'],
  '79-1.4': ['7 7 8 6 8 9'],
  '81-2': ['7856 7 8 8'], '81-3.1': ['4 8 8 4 4 8'],
  '82-1': ['9 6954'], '82-3': ['4×7=28 7×4=28 28÷4=7 28÷7=4'],
};
// 可变格数的题按试稿的格序取主讲写入值，作为模拟手写和转录。家庭服务从题面另算得数。
function writtenRows(q) {
  const written = new Map(q.explanation.methods[0].steps.flatMap(s => s.write ?? []).map(w => [w.at, w.text]));
  return pageGroups(q.id).map(row => row.map(id => {
    assert.ok(written.has(id), id);
    return written.get(id);
  }));
}

const retry42 = process.argv.includes('--retry-42');
export function lessonAnswers(n, sheet) {
  const questions = new Map();
  walkZones(sheet.zones, q => questions.set(q.id, q));
  return pageZones(n + 5).flatMap(z => {
    if (practicePlan(z) || z === '97-1') return practiceAnswers(z);
    if (connectionPlan(z)) return z === '94-2' ? productAnswers() : [];
    if (n === 89 || n === 90) return reviewAnswers(z);
    if (studyPlan(z)) return studyAnswers(z);
    if (reasoningPlan(z) || wordPlan(z)) return reasoningAnswers(z);
    const q = questions.get(z);
    if (['arithmetic', 'family', 'missing', 'machine'].includes(q.teacher?.activity?.layout))
      return [writtenRows(q).flat().join('\n')];
    if (z === '84-3') return ['6 9 12 15 18 6 12 18 9 18 2 3 3 2 3 6 3'.replaceAll(' ', '\n')];
    if (z === '79-1.3') return cakes;
    if (retry42 && z === '42-1') return ['3\n二', '2\n5\n五\n2\n二'];
    const answers = rows[z]?.map(s => s.replaceAll(' ', '\n')) ?? [];
    if (batch && answers.length > 1) return batchAnswers(z, answers);
    if (z === '75-1') {
      // 三八错一式，四八漏了数轴。都只重交补写的一处。
      const [axis, ...lines] = answers[2].split('\n');
      answers.splice(1, 2, answers[1].replace('8×3=24', wrongProduct), '8×3=24', lines.join('\n'), axis);
    }
    return answers;
  });
}

// 从每道题挑一处印刷内容，覆盖题图、算式、日历、花心和卡片。81-3.2 点 28÷4 的 28。
const pageContent = {
  '98-1': [190, 71], '98-2': [244, 308], '98-3': [314, 721],
  '97-1': [210, 69], '97-2': [380, 226], '97-3': [227, 318],
  '97-4': [437, 441], '97-5': [275, 690], '97-6': [259, 799],
  '95-1': [386, 121], '95-2': [227, 574], '96-1': [270, 218], '96-2': [515, 646],
  '91-1': [514, 380], '91-2': [486, 790], '92-1': [492, 230], '92-2': [439, 533],
  '93-1': [247, 245], '93-2': [570, 720], '94-1': [491, 224], '94-2': [407, 399],
  '89-1': [193, 205], '89-2': [765, 379], '89-3': [467, 556], '89-4': [256, 708], '89-5': [315, 849],
  '90-1': [551, 103], '90-2': [787, 224], '90-3': [360, 345], '90-4': [388, 484],
  '90-5': [687, 619], '90-6': [400, 787],
  '86-1': [494, 119], '86-2': [326, 323], '86-3': [492, 623],
  '87-1': [393, 173], '87-2': [254, 469], '88-1': [269, 206], '88-2': [410, 888],
  '78-1.1': [506, 214], '78-1.2': [175, 330], '78-2': [435, 640],
  '80-1.1': [330, 89], '80-1.2': [310, 276], '80-1.3': [245, 414], '80-1.4': [185, 557], '80-1.5': [315, 731],
  '83-1': [570, 100],
  '84-1': [431, 135], '84-2': [388, 340], '84-3': [214, 500],
  '85-1': [471, 120], '85-2': [530, 519], '85-3': [480, 698], '85-4': [312, 790],
  '34-1': [345, 158], '34-2': [460, 450], '34-3': [310, 708],
  '42-1': [199, 104], '42-2': [495, 251], '42-3': [235, 701], '42-4': [193, 833],
  '39-1': [478, 194], '39-2': [274, 444], '39-3': [225, 723],
  '73-4': [282, 390], '75-1': [351, 126], '75-2': [204, 793], '77-1': [282, 263],
  '74-1.1': [194, 136], '74-1.2': [264, 295], '74-1.3': [375, 505], '74-2': [405, 860],
  '79-1.1': [479, 230], '79-1.2': [354, 410], '79-1.3': [312, 674], '79-1.4': [299, 833],
  '81-2': [258, 211], '81-3.1': [259, 518], '81-3.2': [758, 734], '81-3.3': [291, 842],
  '82-1': [275, 165], '82-2.1': [183, 339], '82-2.2': [193, 480], '82-3': [420, 779],
};

// 提问附图在课本原图下面拼接整卷。用同一张卷的实际交卷格位验原笔，不依赖此时题面滚到哪一行。
async function checkAnswerInk({ root, run }, { paper, submissions }) {
  const img = await loadImage(readFileSync(join(root, run.boards[0])));
  const full = await loadImage(Buffer.from(paper.image.split(',')[1], 'base64'));
  const ctx = createCanvas(img.width, img.height).getContext('2d');
  ctx.drawImage(img, 0, 0);
  const w = img.width - 40, h = Math.ceil(w * full.height / full.width), top = img.height - 12 - h;
  for (const { cell } of submissions) {
    const [l, t, r, b] = paper.fields.find(f => f.cell === cell).box;
    const width = (r - l) * w / 1000, height = (b - t) * h / 1000;
    const x = 20 + l * w / 1000 + width * .1, y = top + t * h / 1000 + height * .1;
    const pixels = ctx.getImageData(x, y, width * .8, height * .8).data;
    let n = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 165 && pixels[i + 1] < 165 && pixels[i + 2] < 165) n++;
    assert.ok(n >= 3, '提问时老师看得到 ' + cell + ' 的原笔，墨迹像素 ' + n);
  }
}

// 长格转屏后左右的余地更小，擦掉仍须在屏内、白框外。
async function checkClearButton(page, pad) {
  const r = await pad.locator('.bk-blank-clear:visible').boundingBox();
  const b = await pad.locator('.bk-blank-window').boundingBox();
  const { width, height } = page.viewportSize();
  assert.ok(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, '「擦掉」完整可见');
  assert.ok(r.x + r.width <= b.x || r.x >= b.x + b.width || r.y + r.height <= b.y || r.y >= b.y + b.height,
    '「擦掉」不占白框里的书写位置');
}

// 第 82 页第 1 题，检查一键清空只动下一格，再回到第一格连续擦掉 3 和 6。
async function checkWritingSpace(page, pad, box, first, shot) {
  const back = pad.locator('.bk-page-close'), number = pad.locator('.bk-paper-number');
  const close = await back.boundingBox(), no = await number.boundingBox();
  const facts = await pad.locator('.bk-division-families').boundingBox();
  assert.equal(await back.innerText(), '返回');
  assert.ok(await number.evaluate(el => {
    const css = getComputedStyle(el);
    return css.backgroundColor === 'rgba(0, 0, 0, 0)' && parseFloat(css.borderTopWidth) > 0;
  }), '题号用空心圈，保留题旁的播放入口');
  assert.ok(close.x < 32 && close.y < 32 && close.y + close.height <= no.y, '左上角返回，题号在它下方');
  assert.ok(no.x + no.width <= facts.x && no.y + no.height > facts.y && no.y < facts.y + facts.height / 3,
    '题号在第一排算式左侧');
  assert.ok(facts.y + facts.height < box.y && box.height >= page.viewportSize().height * .38, '题面和放大的书写框都能看全');
  const erase = pad.locator('.bk-blank-clear'), desk = pad.locator('.bk-blank-window');
  const r = await erase.boundingBox(), gap = box.x - r.x - r.width;
  assert.ok(gap >= 0 && gap < 48 && r.y + r.height > box.y && r.y < box.y + box.height, '右手写字时「擦掉」靠近白框左边');
  assert.deepEqual(await desk.boundingBox(), box, '「擦掉」出现不挤动白框');
  await shot('82-2.1-写完第一空');
  // 在同一张答卷上切换写字手样式，核对返回键不会跟着老师工具换边。
  const wrap = pad.locator('xpath=ancestor::*[contains(@class, "kt-wrap")]');
  await wrap.evaluate(el => el.classList.add('kt-hand-left'));
  try {
    assert.deepEqual(await back.boundingBox(), close);
    const frame = await desk.boundingBox(), leftHand = await erase.boundingBox();
    assert.ok(leftHand.x > frame.x + frame.width && leftHand.x + leftHand.width <= page.viewportSize().width);
    const title = await pad.locator('.bk-lesson-heading > span').first().boundingBox();
    assert.ok(title.x >= close.x + close.width, '左手模式的题干仍给返回留位');
  } finally {
    await wrap.evaluate(el => el.classList.remove('kt-hand-left'));
  }
  await pad.locator('.bk-blank-target').nth(1).tap();
  assert.equal(await erase.isVisible(), false, '换到未写的空就收起「擦掉」');
  assert.deepEqual(await desk.boundingBox(), box, '换空不移动白框');
  await page.mouse.move(box.x + 80, box.y + 50);
  await page.mouse.down();
  await page.mouse.move(box.x + 110, box.y + 130, { steps: 3 });
  assert.equal(await erase.isVisible(), false, '第一笔还没抬笔，不显示「擦掉」');
  await page.mouse.up();
  const tool = pad.locator('.bk-paper-actions .bk-page-erase');
  assert.equal(await tool.getAttribute('aria-label'), '橡皮擦');
  const color = () => tool.evaluate(el => getComputedStyle(el).backgroundColor);
  const off = await color();
  await tool.tap();
  assert.notEqual(await color(), off, '选中后橡皮按钮有高亮反馈');
  await erase.tap();
  assert.equal(await erase.isVisible(), false);
  assert.deepEqual(await desk.boundingBox(), box, '擦掉后白框保持原位');
  assert.equal(await desk.locator('.bk-blank-zoom path').count(), 0);
  assert.deepEqual(await pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d'))), first,
    '第一空的 63 原样保留');
  assert.equal(await tool.getAttribute('aria-pressed'), 'true', '清空下一格不改变工具');
  await pad.locator('.bk-blank-target').first().tap();
  assert.equal(await tool.getAttribute('aria-pressed'), 'true', '同一张答卷换空时仍能连续擦');
  const zoom = desk.locator('.bk-blank-zoom'), cell = await zoom.getAttribute('data-cell');
  const tip = page.frameLocator('#st-frame').locator('.ct-pencil-tip');
  // 一次移动跨过整个数字，起点和终点都不在笔画上。
  const sweep = async (from, to) => {
    await page.mouse.move(box.x + from * box.width, box.y + .4 * box.height);
    await page.mouse.down();
    await page.mouse.move(box.x + to * box.width, box.y + .4 * box.height);
    const mark = await tip.boundingBox();
    assert.ok(mark && Math.abs(mark.x + mark.width / 2 - box.x - to * box.width) < 2 &&
      Math.abs(mark.y + mark.height / 2 - box.y - .4 * box.height) < 2, '擦除范围跟随笔尖');
    assert.equal(await tool.getAttribute('aria-pressed'), 'true', '抬笔前不能切回写字');
    await page.mouse.up();
    assert.equal(await tip.isVisible(), false, '抬笔后不留橡皮光圈');
  };
  const paths = root => root.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  await page.mouse.move(box.x + .51 * box.width, box.y + .4 * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + .89 * box.width, box.y + .4 * box.height);
  assert.equal((await paths(zoom)).length, 1, '划过数字时先预览擦除');
  await desk.evaluate(el => el.ownerDocument.defaultView.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  assert.deepEqual(await paths(zoom), first, '擦到一半切出窗口，保留原来的两笔');
  assert.equal(await tip.isVisible(), false);
  await sweep(.51, .89);
  assert.deepEqual(await paths(zoom), first.slice(0, 1), '快速划过 3，只保留 6');
  assert.deepEqual(await paths(pad.locator('.bk-page-field')), await paths(zoom), '擦改后原题同步回显');
  await shot('82-2.1-橡皮保留6');
  await sweep(.11, .49);
  assert.deepEqual(await paths(zoom), []);
  assert.equal(await erase.isVisible(), false);
  assert.equal(await tool.isVisible(), false, '整张纸没有孩子的笔迹后收起橡皮擦');
  await writeBlank(page, pad, cell, '63');
  assert.equal(await tool.getAttribute('aria-pressed'), 'false', '擦完最后一笔后直接写字');
}

// 从原书直接点 28÷4 的空进入。不能再点一遍题面来激活白框，前两处的 3 和 6 要原样保留。
async function firstStroke(page, engine, pad, open, shot, learnCurrent) {
  const zoom = pad.locator('.bk-blank-zoom[data-cell="86.81-格17"]');
  const paths = root => root.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const reopen = async () => {
    await pad.locator('.bk-page-close').tap();
    await pad.waitFor({ state: 'detached' });
    await open();
    await zoom.waitFor();
  };
  const old = await paths(pad.locator('.bk-page-field'));
  assert.equal(old.length, 2);
  await reopen();
  assert.deepEqual(await paths(zoom), []);
  // 在尚未动笔的最后一空求助，讲完回到同一空，前面的笔迹不能被老师的示范替换。
  await learnCurrent();
  await zoom.waitFor();
  assert.deepEqual(await paths(zoom), []);
  assert.deepEqual(await paths(pad.locator('.bk-page-field')), old);
  await reopen();
  // 模拟首屏的 SVG 变换暂不可用。仍用浏览器实际命中白框，Chromium 用笔尖，WebKit 用鼠标。
  await zoom.evaluate(svg => { svg.getScreenCTM = () => null; });
  const box = await zoom.boundingBox();
  const pen = engine === 'chromium' && await page.context().newCDPSession(page);
  const points = [[.27,.18], [.72,.18], [.5,.58], [.42,.84]];
  try {
    for (const [i, [u, v]] of points.entries()) {
      const x = box.x + u * box.width, y = box.y + v * box.height;
      if (pen) await pen.send('Input.dispatchMouseEvent', {
        type: i ? 'mouseMoved' : 'mousePressed', pointerType: 'pen', x, y, button: i ? 'none' : 'left', buttons: 1, force: .6,
      });
      else {
        await page.mouse.move(x, y);
        if (!i) await page.mouse.down();
      }
    }
    assert.equal((await paths(zoom)).length, 1, '刚进入白框，抬笔前已能看到第一笔');
    assert.equal(await pad.locator('.bk-blank-clear').count(), 0, '第一笔抬起前不出现「擦掉」');
    if (pen) await pen.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', pointerType: 'pen', button: 'left', x: box.x + .42 * box.width, y: box.y + .84 * box.height,
    });
    else await page.mouse.up();
  } finally {
    if (pen) await pen.detach();
  }
  const saved = await paths(zoom);
  assert.equal(saved.length, 1);
  await checkClearButton(page, pad);
  await reopen();
  assert.deepEqual(await paths(zoom), saved);
  assert.deepEqual(await paths(pad.locator('.bk-page-field')), [...old, ...saved]);
  await shot('81-3.2-直接落笔重进');
  // 让浏览器把抬笔送到框外，刚才保存的 7 不能被这条未完成的笔划覆盖，也不能锁住下一格。
  await pad.locator('.bk-blank-window').evaluate(el => {
    el.setPointerCapture = () => { throw new Error('模拟无法捕获指针'); };
  });
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 120, { steps: 4 });
  assert.equal((await paths(zoom)).length, 2);
  await page.mouse.move(box.x - 12, box.y + 100);
  await page.mouse.up();
  assert.deepEqual(await paths(zoom), saved);
  await pad.locator('.bk-blank-target').first().tap();
  await pad.locator('.bk-blank-zoom[data-cell="86.81-格9"]').waitFor();
  await reopen();
}

// 从正文起笔，短划落在空内，长划穿过空和题号。用浏览器的真实命中和指针捕获，不能直接给 SVG 派事件。
async function markBook(page, stage, q, button, bookPoint, shot, engine) {
  const pen = engine === 'chromium' && await page.context().newCDPSession(page);
  const stroke = async points => {
    if (!pen) {
      await page.mouse.move(points[0].x, points[0].y);
      await page.mouse.down();
      for (const { x, y } of points.slice(1)) await page.mouse.move(x, y);
      await page.mouse.up();
      return;
    }
    for (const [i, { x, y }] of points.entries()) {
      await pen.send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed',
        pointerType: 'pen', x, y, button: i ? 'none' : 'left', buttons: 1, force: .6 });
    }
    const { x, y } = points.at(-1);
    await pen.send('Input.dispatchMouseEvent', { type: 'mouseReleased', pointerType: 'pen', button: 'left', x, y });
  };
  const ink = stage.locator('.bk-ink > path');
  const paths = () => ink.evaluateAll(ps => ps.map(p => p.getAttribute('d')));
  const tool = stage.locator('.bk-ink-tools .bk-page-erase');
  const restore = stage.getByRole('button', { name: '恢复本页笔迹' });
  const [left, t, , b] = q.regions[0].box;
  const edge = await bookPoint([left, t, left, b]);
  const n = await button.boundingBox();
  const number = { x: n.x + n.width / 2, y: n.y + n.height / 2 };
  const at = (dx, dy = 0) => ({ x: edge.x + dx, y: edge.y + dy });
  const rubShort = () => stroke([at(-11, 10), at(9, 10)]);
  try {
    assert.equal(await tool.isVisible(), false);
    await stroke([at(-52)]);
    assert.equal(await ink.count(), 0, '笔尖轻点算式不留墨点');
    await stroke([at(-3, 10), at(2, 10)]);
    assert.equal(await ink.count(), 1, '短划也留在原页');
    await stroke([at(76, -10), at(18, -10), at(-12, -10), number, { ...number, x: number.x - 36 }]);
    assert.equal(await ink.count(), 2);
    assert.ok(await ink.last().evaluate(p => p.getBoundingClientRect().width > 200), '穿过空格和题号的一笔不中断');
    await checkBodyTap(page, stage, q.id);
    await shot('81-3.2-原书圈画');
    const [short, long] = await paths();
    assert.equal(await tool.getAttribute('aria-label'), '橡皮擦');
    await tool.tap();
    assert.equal(await tool.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await paths(), [short, long], '只切换工具时不动原笔');
    await rubShort();
    await ink.nth(1).waitFor({ state: 'detached' });
    assert.deepEqual(await paths(), [long], '擦掉较早的短划，后来穿过题号的长线保留');
    assert.equal(await tool.getAttribute('aria-pressed'), 'true');
    await shot('81-3.2-原书擦短划');
    await tool.tap();
    await restore.tap();
    await ink.nth(1).waitFor({ state: 'attached' });
    assert.deepEqual((await paths()).sort(), [short, long].sort(), '恢复只补回擦掉的短划');
    await tool.tap();
    await rubShort();
    await ink.nth(1).waitFor({ state: 'detached' });
    await stroke([{ ...number, y: number.y - 20 }, number, { ...number, y: number.y + 20 }]);
    await tool.waitFor({ state: 'hidden' });
    await checkBodyTap(page, stage, q.id);
    assert.deepEqual(await paths(), [], '擦过题号不进跟学，最后一笔擦完自动收起橡皮');
    await restore.tap();
    await ink.waitFor({ state: 'attached' });
    assert.deepEqual(await paths(), [long]);
    assert.equal(await tool.getAttribute('aria-pressed'), 'false');
    await stroke([at(-35, 60), at(20, 60)]);
    assert.equal(await ink.count(), 2, '自动回笔后在下一行重新圈画');
    return paths();
  } finally {
    if (pen) await pen.detach();
  }
}

// 原书一式四格，整行原笔以首格为键。只核对 data-cell 会放过整道算式挤在首格上沿的情况。
async function bookEquations(page, stage, q, bookPoint, shot, before) {
  const plan = multiplesPlan(q.id);
  const lines = plan.lines.map(ids => {
    const [l, t] = q.regions.find(r => r.id === ids[0]).box;
    const [, , r, b] = q.regions.find(r => r.id === ids.at(-1)).box;
    return { cell: plan.page + '.' + ids[0], l, t, r, b };
  });
  assert.equal(lines.length, 11);
  const center = await bookPoint([lines[0].l, lines[0].t, lines[1].r, lines.at(-1).b]);
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: center.y - page.viewportSize().height / 2 });
  await shot('75-1-原书整式-' + (before ? '首页重进' : '返回课本'));
  const positions = [];
  for (const { cell, l, t, r, b } of lines) {
    const start = await bookPoint([l, t, l, t]), end = await bookPoint([r, b, r, b]);
    const rect = await stage.locator('.bk-cells path[data-cell="' + cell + '"]').evaluateAll(paths => {
      const boxes = paths.map(p => p.getBoundingClientRect()), frame = window.frameElement.getBoundingClientRect();
      return [Math.min(...boxes.map(p => p.left)) + frame.x, Math.min(...boxes.map(p => p.top)) + frame.y,
        Math.max(...boxes.map(p => p.right)) + frame.x, Math.max(...boxes.map(p => p.bottom)) + frame.y];
    });
    // 比较屏幕上笔迹相对原书四格的位置。重进时可以滚到不同高度，不能用绝对坐标比。
    const [x, y, right, bottom] = rect.map((v, i) => i % 2 ? (v - start.y) / (end.y - start.y) : (v - start.x) / (end.x - start.x));
    const ink = [x, y, right, bottom];
    assert.ok(right - x > .28 && bottom - y > .3 && Math.abs(right + x - 1) < .24 && Math.abs(bottom + y - 1) < .24,
      cell + ' 整道算式应居中可读 ' + JSON.stringify(ink));
    if (before) assert.ok(ink.every((v, i) => Math.abs(v - before[positions.length][i]) < .05), cell + ' 重进后原位恢复');
    positions.push(ink);
  }
  return positions;
}

export async function probeLesson({ page, stage, shot, engine, tile, mathPage, sheet, tapBox, bookPoint, dragGrid, failures, speak }) {
  page.setDefaultTimeout(12000);
  const zones = pageZones(sheet.page), qs = new Map();
  walkZones(sheet.zones, q => qs.set(q.id, q));
  const guide = stage.locator('.bk-lesson-guide'), pad = stage.locator('.bk-lesson-paper');
  const eraser = pad.locator('.bk-paper-actions .bk-page-erase');
  const medal = zone => stage.locator('.bk-square-medal[data-earned=true][data-zone="' + zone + '"]');
  const pencil = zone => stage.locator('.bk-page-pencil[data-zone="' + zone + '"]');
  const number = zone => stage.locator('.bk-page-number[data-zone="' + zone + '"]');
  const errors = [], voices = new Set();
  let originalInk, equations;
  page.on('response', res => {
    if (res.url().includes('/grid-grade?') && !res.ok()) errors.push(res.status() + ' ' + res.url());
    if (!res.url().includes('/grid-voice?')) return;
    const q = new URL(res.url()).searchParams;
    if (q.get('tutor') === 'math-tutor' && res.status() === 200) voices.add(q.get('zone'));
    else errors.push(res.status() + ' ' + res.url());
  });
  assert.deepEqual(zones, [...qs.values()].filter(q => q.explanation).map(q => q.id), '要验这一页的全部题');
  for (const zone of zones) await number(zone).waitFor({ state: 'attached' });
  // 临时家庭的配音替身返回静音 WAV。只有舞台真解码并开始播放才计数，防止仅靠无声节拍通过。
  const board = stage.locator('.bk-board');
  await shot(mathPage + '-打开');
  const gesture = async (action, frame) => {
    await action.waitFor({ timeout: 22000 });
    const { from, to } = await touchCue(action);
    if (frame.picture.kind === 'tracks' && frame.picture.jump) {
      return jumpTrack({ page, guide, action, engine, dragGrid, from, to, picture: frame.picture });
    }
    if (to) await dragGrid(from.x, from.y, to.x - from.x, to.y - from.y);
    else await page.touchscreen.tap(from.x, from.y);
  };
  // 从跟学返回时容器先出现。等各行都收到随书首帧，再比对原笔和口述。
  const ready = zone => pad.locator('[data-sheet-ready]').nth(bookPlan(zone).paper.rows.length - 1).waitFor({ timeout: 6000 });
  const paperPlace = () => pad.evaluate(el => ({
    zone: el.dataset.zone, group: el.dataset.group,
    zoom: el.querySelector('.bk-blank-zoom')?.dataset.cell ?? null,
    oral: [...el.querySelectorAll('.bk-lesson-oral')].map(input => input.value),
    ink: [...el.querySelectorAll('.bk-page-field > path, .bk-lesson-work > path')].map(p =>
      [p.ownerSVGElement.dataset.cell, p.getAttribute('d')]),
  }));
  // 长卷末行求助，白板打开或已收起都要回到原视野。短屏保证两种状态下卷面都能滚动。
  const checkLongPaper = async zone => {
    const view = pad.locator('.bk-lesson-question'), zoom = pad.locator('.bk-blank-zoom');
    const original = page.viewportSize(), cell = await zoom.getAttribute('data-cell');
    await page.setViewportSize({ width: 1024, height: 480 });
    await page.waitForFunction(() => document.querySelector('#st-frame').contentWindow.innerHeight === 480);
    await tapBlank(view.locator('.bk-times-row .bk-blank-target').last());
    for (const writing of [true, false]) {
      if (!writing) {
        await pad.locator('.bk-lesson-heading span').tap();
        await zoom.waitFor({ state: 'detached' });
        await view.evaluate(el => { el.scrollTop = (el.scrollHeight - el.clientHeight) / 2; });
      }
      const before = await paperPlace(), top = await view.evaluate(el => el.scrollTop);
      assert.equal(!!before.zoom, writing);
      assert.ok(top > 10, '长卷求助前已滚离页首');
      await pad.locator('.bk-paper-number').tap();
      await stage.locator('.bk-lesson-guide[data-zone="' + zone + '"][data-start="14"]').waitFor();
      await closeGuide(page, guide, pad, true);
      await ready(zone);
      assert.deepEqual(await paperPlace(), before, '收起讲解不改变白板开合状态');
      assert.ok(Math.abs(await view.evaluate(el => el.scrollTop) - top) <= 1, '回到长卷的原滚动位置');
    }
    await page.setViewportSize(original);
    await page.waitForFunction(h => document.querySelector('#st-frame').contentWindow.innerHeight === h, original.height);
    await tapBlank(view.locator('.bk-blank-target:has(.bk-page-field[data-cell="' + cell + '"])'));
  };
  const follow = async (zone, helpStart, pageHit) => {
    // 从课本接着学到最后，从答卷求助时记住孩子选中的格子。
    const fromPaper = helpStart !== undefined && !pageHit;
    let start = helpStart ?? 0;
    const button = pageHit ?? (fromPaper ? pad.locator('.bk-paper-number') : number(zone));
    const before = fromPaper ? await paperPlace() : await button.boundingBox();
    const history = [];
    const review = options => reviewGuide({ page, stage, guide, q: qs.get(zone), shot, speak, dragGrid, engine, ...options });
    let beforeVoice = await played(board);
    await button.tap();
    for (;;) {
      console.log(engine, zone, '跟着学', start);
      const frames = followFrames(zone, start, qs.get(zone).explanation.follow);
      const label = fromPaper ? zone + '-指定空' + start : start ? zone + '-接着学' + start : zone;
      const active = '.bk-lesson-guide[data-zone="' + zone + '"][data-start="' + start + '"]';
      if (history.length === 1) {
        // 新一组进场时轻点纸面，不应停在中途。真实上下滑动另由 reviewGuide 检查。
        await stage.locator(active + ' .bk-guide-roll').evaluate(el => {
          for (const name of ['pointerdown', 'pointerup']) {
            el.dispatchEvent(new PointerEvent(name, { pointerType: 'touch', bubbles: true }));
          }
        });
      }
      await stage.locator(active + '[data-paused=false]').waitFor();
      await checkGuideActions(guide);
      assert.equal(await guide.locator('.bk-roll-current').count(), 1);
      const past = guide.locator('.bk-roll-past');
      assert.deepEqual(await past.evaluateAll(els => els.map(el => +el.dataset.start)), history, '按讲解顺序保留本轮板书，不能重放同一空');
      assert.equal(await past.locator('button, .bk-touch-cue, .bk-roll-origin').count(), 0);
      assert.equal(await past.locator('.bk-lesson-answer').count(), history.length, '上一组留有算式或口诀');
      const facts = ['73-4', '75-1', '77-1'].includes(zone);
      assert.equal(await past.locator('.bk-roll-fact').count(), facts ? history.length : 0);
      assert.equal(await past.locator('.bk-side > svg').count(), zone === '80-1.5' ? history.length : 0);
      if (zone === '81-3.2' && start === 16) assert.match(await guide.locator('.bk-roll-current .bk-lesson-title').innerText(), /28\s*÷\s*4/);
      await shot(label + '-跟学');
      for (const frame of frames.filter(f => f.action)) {
        const action = stage.locator(active + '[data-step="' + frame.step + '"] .bk-page-action');
        if (history.length === 3 && frame.step === (frame.picture.jump ? 0 : 1)) {
          await action.waitFor({ timeout: 22000 });
          await review();
        }
        assert.equal(await action.getAttribute('aria-label', { timeout: 22000 }), frame.speech, zone + ' 跟学要用本题的讲词');
        await gesture(action, frame);
      }
      // 示范已经写出、最后一句还没讲完时，不应提前宣告结束。
      await stage.locator(active + '[data-demo=show]').waitFor({ timeout: 30000 });
      assert.equal(await guide.locator('.bk-explore-next').count(), 0, '末句未完不能换问');
      await checkGuideEnding(page, guide, false);
      await stage.locator(active + '[data-demo=ready]').waitFor({ timeout: 30000 });
      const next = fromPaper && (zone === '88-1' || zone === '94-2') ? undefined : nextGuideStart(zone, start);
      await checkGuideEnding(page, guide, next === undefined);
      const turn = guide.getByRole('button', { name: '下一问' });
      assert.equal(await turn.count(), Number(next !== undefined));
      if (history.length === 1) await review({ atDemo: true });
      assert.ok(voices.has(zone), zone + ' 请求了数学老师的配音');
      const starts = await played(board) - beforeVoice;
      const speeches = frames.reduce((n, f) => n + Number(!!f.speech) + (f.counts?.length ?? 0), 0);
      assert.ok(starts >= speeches, zone + ' 播放了 ' + starts + '/' + speeches + ' 句');
      await shot(label + '-示范');
      assert.equal(await medal(zone).count(), 0);
      if (next === undefined) {
        await page.waitForTimeout(1850); // 讲完提示出现后，仍应停在最后一张板书。
        assert.equal(await guide.getAttribute('data-demo'), 'ready');
        assert.deepEqual(await guide.locator('.bk-roll-current .bk-lesson-answer > span').allTextContents(),
          frames.at(-1).demo, zone + ' 保留最后的完整示范');
        assert.equal(await pad.count(), 0);
        if (zone === '86-1' && !fromPaper) {
          await review({ finished: true });
          await checkGuideEnding(page, guide, false);
          assert.deepEqual(await guide.locator('.bk-roll-current .bk-lesson-answer > span').allTextContents(), frames.at(-1).demo);
        }
        if (zone === '88-2') {
          await page.locator('#stage.paper-feedback').waitFor({ state: 'detached', timeout: 4000 });
          const target = guide.locator('.bk-roll-current [data-guess="5-7"]');
          await target.tap();
          assert.equal(await target.getAttribute('aria-pressed'), 'true');
          assert.equal(await target.textContent(), '？');
          assert.equal(await guide.locator('.bk-roll-current .bk-lesson-answer').textContent(), '');
          await target.tap();
          assert.equal(await target.textContent(), '35÷7');
          assert.match(await guide.locator('.bk-roll-current .bk-lesson-answer').textContent(), /35\s*÷\s*7\s*=\s*5/);
          await checkGuideEnding(page, guide, false);
        }
      }
      if (fromPaper && zone === '75-1' && next !== undefined) {
        // 从长算式求助，等下一行的箭头出现才收起，仍应回到原算式。
        await turn.tap();
        await guide.locator('.bk-roll-current[data-start="' + next + '"] .bk-page-action').waitFor({ timeout: 10000 });
      }
      if (fromPaper || next === undefined) break;
      assert.ok(next > start, '每次接着学都进入下一问');
      history.push(start);
      beforeVoice = await played(board);
      await turn.tap();
      start = next;
    }
    await closeGuide(page, guide, pad, fromPaper);
    if (fromPaper) {
      await ready(zone);
      assert.deepEqual(await paperPlace(), before, '收起回到原答卷、原格和原笔');
    }
    else {
      const after = await button.boundingBox();
      assert.ok(Math.abs(after.x - before.x) <= 1 && Math.abs(after.y - before.y) <= 1,
        zone + ' 收起回到原书同一位置 ' + JSON.stringify({ before, after }));
    }
  };
  if (process.argv.includes('--guide-blanks')) {
    // 题号会跳过已经在总讲里示范过的空。逐一从这些印刷格进入，确认求助能直达该问且能回原格。
    let seen = 0;
    for (const zone of zones) {
      const chain = new Set();
      for (let at = 0; at !== undefined; at = nextGuideStart(zone, at)) chain.add(at);
      for (const { start, cells: [id] } of pageParts(zone)) {
        if (chain.has(start)) continue;
        const field = qs.get(zone).regions.find(r => sheet.page + '.' + r.id === id);
        assert.ok(field, zone + ' 原书上找不到 ' + id);
        await tapBox(field.box);
        const zoom = pad.locator('.bk-blank-zoom[data-cell="' + id + '"]');
        await zoom.waitFor({ timeout: 6000 });
        await follow(zone, start);
        await zoom.waitFor({ timeout: 6000 });
        assert.equal(await pad.locator('.bk-page-field > path, .bk-touch-cue').count(), 0);
        await pad.locator('.bk-page-close').tap();
        await pad.waitFor({ state: 'detached' });
        seen++;
      }
    }
    assert.ok(seen, mathPage + ' 页没有另设答格讲法');
    assert.deepEqual(failures, []);
    assert.deepEqual(errors, []);
    console.log(engine, mathPage, seen + ' 处从答格直接求助并回到原格通过');
    return;
  }
  for (const zone of zones) {
    const q = qs.get(zone), [x, y] = pageContent[zone];
    await tapBox([x, y, x, y]);
    await checkBodyTap(page, stage, zone);
    assert.ok(!voices.has(zone), zone + ' 轻点正文不能触发配音');
    if (zone === '85-1') {
      // 反查入口不在题号串讲中。按真实花瓣落点验证 9、7、8，不按讲稿顺序猜图上的位置。
      const landscape = page.viewportSize();
      for (const [n, start, view] of [[9, 24, landscape], [7, 28, { width: 768, height: 1024 }], [8, 26, landscape]]) {
        await page.setViewportSize(view);
        await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, view.width);
        const hit = n + '的莲花';
        const button = stage.getByRole('button', { name: hit + '，找荷叶' });
        // WebKit 先更新窗宽，ResizeObserver 下一帧才把书页摆回转屏前的位置。
        await button.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const pos = await bookPoint(q.explanation.targets[hit][0]);
        const rect = await button.boundingBox();
        assert.ok(rect && Math.abs(pos.x - rect.x - rect.width / 2) < 2 && Math.abs(pos.y - rect.y - rect.height / 2) < 2,
          hit + ' 入口与原图对应 ' + JSON.stringify({ pos, rect }));
        await follow(zone, start, button);
      }
    }
    const button = number(zone), box = await button.boundingBox();
    // 题号可能在视口外或被老师签挡住，先把书页滚到看得见题号再用手指点。
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: box.y + box.height / 2 - page.viewportSize().height * .3 });
    if (zone === '81-3.2') originalInk = await markBook(page, stage, q, button, bookPoint, shot, engine);
    const groups = pageGroups(zone);
    const open = async ids => {
      if (extraPaper(zone)) {
        // 题号与页边铅笔可能相隔半页。Playwright 自动滚动会挪走课本的底层画布，必须由课本自己滚。
        const pen = pencil(zone), { y, height } = await pen.boundingBox();
        const screen = page.viewportSize().height;
        if (y < 86 || y + height > screen - 8)
          await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: y + height / 2 - screen * .32 });
        await pen.tap();
        assert.equal(await stage.locator('.bk-view').evaluate(el => el.scrollTop), 0, '课本只通过视窗变换滚动');
      } else await tapBox(q.regions.find(r => r.id === ids[0]).box);
      await pad.waitFor();
      await ready(zone);
    };
    const combine = batch && (groups.length > 1 || !!studyPlan(zone));
    const fromBlank = (batch && groups.length && (mathPage === 89 || mathPage === 90 || practicePlan(zone))) || combine || (batch && !!(reasoningPlan(zone) || wordPlan(zone))) || zone === '75-1' && process.argv.includes('--direct-75');
    if (!fromBlank) await follow(zone);
    if (!groups.length) {
      assert.equal(await pencil(zone).count(), 0);
      assert.equal(await medal(zone).count(), 0);
      continue;
    }
    await open(groups[0]);
    assert.equal(await pad.getAttribute('data-zone'), zone);
    const landscape = fromBlank ? { width: 1133, height: 712 } : { width: 1024, height: 768 };
    if (fromBlank) {
      await page.setViewportSize(landscape);
      await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, landscape.width);
      await pad.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    assert.equal(await pad.locator('.bk-page-field > path, .bk-lesson-work > path, .bk-touch-cue').count(), 0);
    assert.equal(await eraser.isVisible(), false, '示范、背后的原书圈画和其他题的笔迹不算这张答卷的笔迹');
    await shot(zone + '-自己写');
    if (practicePlan(zone) || zone === '97-1') {
      await practicePaper({ page, pad, shot, q, open, groups, eraser });
      await pad.locator('.bk-page-close').tap();
      await medal(zone).waitFor({ state: 'attached' });
      await shot(zone + '-勋章');
      continue;
    }
    if (zone === '94-2') {
      await productPaper({ page, pad, shot, q, follow });
      await pad.locator('.bk-page-close').tap();
      await medal(zone).waitFor({ state: 'attached' });
      await shot(zone + '-勋章');
      continue;
    }
    if (mathPage === 89 || mathPage === 90) {
      await reviewPaper({ page, pad, shot, q, open, groups, eraser });
      await pad.locator('.bk-page-close').tap();
      await medal(zone).waitFor({ state: 'attached' });
      await shot(zone + '-勋章');
      continue;
    }
    if (studyPlan(zone)) {
      // 除法表第一格也在整题讲解中。从答卷求助只讲这一格，不能等整表总结后才收尾。
      if (zone === '88-1' && !batch) await follow(zone, pageParts(zone)[2].start);
      await studyPaper({ page, pad, shot, q, follow });
      await pad.locator('.bk-page-close').tap();
      await medal(zone).waitFor({ state: 'attached' });
      await shot(zone + '-勋章');
      continue;
    }
    if (reasoningPlan(zone) || wordPlan(zone) || zone === '84-2' || zone === '84-3' || zone === '85-1') {
      if (zone === '85-1') {
        const link = async (i, destination) => {
          await pad.locator('[data-leaf="' + i + '"]').tap();
          await pad.locator('[data-flower="' + destination + '"]').tap();
        };
        await link(0, 0);
        await eraser.tap();
        await pad.locator('[data-leaf="0"]').tap();
        assert.equal(await eraser.isVisible(), false);
        // 两排可以连向同一朵花。先连错一处，保留其余十一条，只改写这条。
        for (const [i, target] of [0,0,2,1,1,2,0,0,1,1,2,1].entries()) await link(i, target);
        const wrong = await (await handIn(page, pad, q)).json();
        assert.equal(wrong.passed.length, 11);
        assert.equal(wrong.medal, false);
        await link(0, 2);
        await shot(zone + '-整题');
        const reply = await handIn(page, pad, q);
        assert.equal(reply.request().postDataJSON().submissions.length, 1);
        assert.equal((await reply.json()).medal, true);
      } else if (zone === '84-2' || zone === '84-3') {
        const writes = q.explanation.methods[0].steps.flatMap(s => s.write ?? []);
        const all = groups.flat();
        for (const key of all) await writeBlank(page, pad, sheet.page + '.' + key, writes.find(w => w.at === key).text);
        await shot(zone + '-整题');
        const response = await handIn(page, pad, q);
        assert.equal(response.request().postDataJSON().submissions.length, all.length);
        assert.equal((await response.json()).medal, true);
      } else await probeReasoning({ page, pad, stage, zone, q, open, groups, shot });
      await pad.locator('.bk-page-close').tap();
      await medal(zone).waitFor({ state: 'attached' });
      await shot(zone + '-勋章');
      continue;
    }
    const cake = zone === '79-1.3', links = zone === '74-1.3';
    assert.equal(await pad.locator('svg.bk-lesson-work').count(), 0, '列式、口诀均使用原格及通用放大格');
    assert.equal(await pad.locator('svg.bk-blank-zoom').count(), extraPaper(zone) ? 0 : 1);
    assert.equal(await pad.locator('.bk-group-nav, .bk-times-peek, .bk-times-jump, .bk-only-group').count(), 0);
    if (groups.length > 1) {
      const parts = bookPlan(zone).paper.rows;
      assert.deepEqual(await pad.locator('[data-sheet-ready]').evaluateAll(els => els.map(el => +el.dataset.group)), parts.map((_, i) => i));
      assert.deepEqual((await pad.locator('.bk-page-field').evaluateAll(els => els.map(el => el.dataset.cell))).sort(),
        groups.flat().map(id => sheet.page + '.' + id).sort(), '整题的所有空同时挂载，数轴和各行只有一份');
    }
    if (engine === 'chromium' || cake || links) {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(300);
      await shot(zone + '-竖屏');
      if (cake) assert.ok((await pad.locator('[data-plate]').count()) > 0 && await pad.locator('.bk-lesson-oral').isVisible());
      await page.setViewportSize(landscape);
      await page.waitForTimeout(300);
    }
    if (!fromBlank && multiplesPlan(zone) && groups.length > 1) {
      assert.equal(await pad.getAttribute('data-group'), '0', '看完连续示范后点原书第一空，仍从首组开始写');
      await pad.locator('.bk-page-close').tap();
      await pad.waitFor({ state: 'detached' });
      await open(groups[0]);
    }
    if (zone === '75-1') {
      await paperScroll({ page, pad, engine, zone, shot });
      await checkLongPaper(zone);
    }
    if (combine) await probeBatch({ page, pad, q, shot, rows: rows[zone] });
    else for (const [i, ids] of groups.entries()) {
      const retry = retry42 && zone === '42-1';
      const retryProduct = zone === '75-1' && i === 1;
      const missingAxis = zone === '75-1' && i === 2;
      const cells = ids.map(id => sheet.page + '.' + id);
      if (!i && extraPaper(zone)) {
        if (await pad.isVisible()) {
          await pad.locator('.bk-page-close').tap();
          await pad.waitFor({ state: 'detached' });
        }
        await open(ids);
      }
      console.log(engine, zone, '自己写', i);
      if (!cake && !links && !await pad.locator('.bk-blank-zoom').count()) {
        await tapBlank(pad.locator('.bk-blank-target:has(.bk-page-field[data-cell="' + cells[0] + '"])'));
      }
      if (mathPage === 34 || (zone === '39-1' && !i) || (zone === '39-2' && i)) {
        // 第 39 页第 2 题的上一行已经写过。整题共用同一个橡皮擦，分物本身不增加笔迹。
        const written = () => pad.locator('.bk-page-field > path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
        const before = await written();
        assert.equal(before.length > 0, zone === '39-2' && i === 1);
        const tray = pad.locator('[data-tray="0"]');
        await tray.tap();
        await pad.locator('[data-piece="0"][data-slot="0"]').waitFor();
        await pad.locator('.bk-page-close').tap();
        await pad.waitFor({ state: 'detached' });
        await open(ids);
        await pad.locator('[data-piece="0"][data-slot="0"]').waitFor();
        assert.deepEqual(await written(), before, '分物和重新打开答卷都不改动原笔');
        assert.equal(await eraser.isVisible(), before.length > 0, '橡皮擦只按整题已有的笔迹显示');
      }
      if (links) {
        const firstLeaf = pad.locator('[data-leaf="0"]'), lines = pad.locator('.bk-lesson-links svg path');
        await firstLeaf.tap();
        await pad.locator('[data-flower="0"]').tap();
        await lines.first().waitFor({state:'attached'});
        assert.equal(await lines.count(), 1);
        await eraser.tap();
        await firstLeaf.tap();
        await lines.first().waitFor({state:'detached'});
        assert.equal(await lines.count(), 0);
        assert.equal(await eraser.isVisible(), false, '最后一条连线擦掉后可以直接重连');
        await firstLeaf.tap();
        await pad.locator('[data-flower="0"]').tap();
        await lines.first().waitFor({state:'attached'});
        await eraser.tap();
        const rect = await pad.locator('.bk-lesson-links').boundingBox();
        await dragGrid(rect.x + .02 * rect.width, rect.y + .5 * rect.height, .16 * rect.width, 0);
        await lines.first().waitFor({state:'detached'});
        assert.equal(await lines.count(), 0, '从线外划过连线也能擦除');
        for (const [leaf, flower] of [1, 0, 3, 4, 2].entries()) {
          await pad.locator('[data-leaf="' + leaf + '"]').tap();
          await pad.locator('[data-flower="' + flower + '"]').tap();
        }
      } else if (zone === '74-2' || cake) {
        if (!cake) {
          await writeBlank(page, pad, sheet.page + '.' + ids[0], '28');
          await pad.locator('.bk-blank-clear').tap();
          assert.equal(await pad.locator('.bk-page-field path').count(), 0);
        }
        await pad.locator('.bk-lesson-oral').fill(cake ? strawberries : '四七二十八');
        assert.equal(await eraser.isVisible(), false, '口述文字不属于手写笔迹');
        if (cake) {
          await expectMissing(page, pad, '算式');
          await writeBlank(page, pad, cells[0], '3×7=21');
          await eraser.tap();
          const work = pad.locator('svg.bk-blank-zoom'), box = await work.boundingBox();
          await dragGrid(box.x + 2, box.y + box.height / 2, box.width - 4, 0);
          assert.ok(await work.locator('path').count() < 8);
          if (await pad.locator('.bk-blank-clear').count()) await pad.locator('.bk-blank-clear').tap();
          assert.equal(await eraser.isVisible(), false);
          assert.equal(await pad.locator('.bk-lesson-oral').inputValue(), strawberries);
          await writeBlank(page, pad, cells[0], '3×7=21');
          await follow(zone, 0);
        }
      } else {
        const values = rows[zone]?.[i].split(' ') ?? writtenRows(q)[i];
        assert.equal(values.length, ids.length);
        assert.equal(await pad.locator('.bk-page-field').count(), groups.flat().length, '同一道题的空同时挂载');
        const zoom = pad.locator('svg.bk-blank-zoom');
        const size = values.some(v => v.length === 2) ? 'wide' : 'square';
        const direct = zone === '81-3.2' && ids.length === 9;
        if (direct) {
          for (const j of [1, 4]) await writeBlank(page, pad, sheet.page + '.' + ids[j], values[j]);
          await firstStroke(page, engine, pad, () => tapBox(q.regions.find(r => r.id === ids[8]).box), shot,
            () => follow(zone, 16));
        }
        if (zone === '34-3' || zone === '42-3') {
          // 切换到最后一空，从题号求助。不应重放第一问，也不能把前一空的摆法带过来。
          await pad.locator('.bk-blank-target').last().tap();
          const last = pad.locator('.bk-blank-zoom[data-cell="' + sheet.page + '.' + ids.at(-1) + '"]');
          await last.waitFor();
          if (zone === '34-3') {
            assert.equal(await pad.locator('[data-tray]').count(), 6);
            assert.equal(await pad.locator('[data-slot="0"]').count(), 0);
            await pad.locator('[data-tray="4"]').tap();
          }
          await follow(zone, zone === '34-3' ? 6 : 4);
          await last.waitFor();
          if (zone === '34-3') {
            await pad.locator('[data-piece="0"][data-slot="4"]').waitFor();
            await pad.locator('.bk-blank-target').first().tap();
            await pad.locator('[data-piece="0"][data-slot="0"]').waitFor();
          }
        }
        if (zone === '82-1') {
          // 口诀同时关联总讲、口诀和除法。只选口诀，听完回来仍应是长格。
          await pad.locator('.bk-blank-target').last().tap();
          await follow(zone, 1);
          await pad.locator('.bk-blank-zoom[data-cell="87.82-格10"][data-size="long"]').waitFor();
        }
        const desk = zone === '82-2.1' && ids.length === 9 && await pad.locator('.bk-blank-window').boundingBox();
        if (desk) assert.equal(await pad.locator('.bk-blank-clear').isVisible(), false);
        if (retry) {
          await writeBlank(page, pad, cells[0], '3');
          await writeBlank(page, pad, cells[1], '二');
          const response = await handIn(page, pad, q);
          const grade = await response.json();
          assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), cells.slice(0, 2));
          assert.equal(grade.verdict, 'retry');
          assert.deepEqual(grade.passed, [cells[1]], '只批第一列，只通过口诀里的二');
          assert.equal(grade.medal, false);
          assert.equal(await selectedCell(pad), cells[0], '定位需要订正的商，不能选中口诀');
          await shot('42-1-只交首列商写错');
        }
        for (const [j, id] of ids.entries()) {
          if (retry && j === 1) continue;
          if (missingAxis && !j) continue;
          if (direct && [1, 4, 8].includes(j)) continue;
          const cell = sheet.page + '.' + id;
          const value = retryProduct && j === 1 ? wrongProduct : values[j];
          const written = await writeBlank(page, pad, cell, value);
          const long = value.length > 2 || (value.length === 2 && /\p{Script=Han}/u.test(value));
          assert.equal(await zoom.getAttribute('data-size'), long ? 'long' : size,
            '同组数字共用一个尺寸，整句口诀和算式用长格');
          if (desk && !j) await checkWritingSpace(page, pad, desk, written, shot);
          if (long) await checkClearButton(page, pad);
          if (zone === zones[0] && !i && !j) {
            const check = async () => {
              assert.equal(await zoom.getAttribute('data-cell'), cell);
              assert.deepEqual(await zoom.locator('path').evaluateAll(ps => ps.map(p => p.getAttribute('d'))), written);
            };
            const tablet = page.viewportSize();
            for (const viewport of [{ width: 768, height: 1024 }, tablet]) {
              await page.setViewportSize(viewport);
              await page.waitForFunction(w => document.querySelector('#st-frame').contentWindow.innerWidth === w, viewport.width);
              await check();
              if (mathPage === 81 || mathPage === 82) await checkClearButton(page, pad);
              const b = await zoom.boundingBox();
              assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= viewport.width && b.y + b.height <= viewport.height);
              await shot(zone + '-保留笔迹' + viewport.width);
            }
            await pad.locator('.bk-page-close').tap();
            await pad.waitFor({ state: 'detached' });
            await open(ids);
            if (extraPaper(zone)) {
              assert.equal(await zoom.count(), 0, '从页边铅笔进入先浏览整张答卷');
              await tapBlank(pad.locator('.bk-blank-target:has(.bk-page-field[data-cell="' + cell + '"])'));
            }
            await check();
          }
        }
        if (retryProduct) {
          const ink = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
          const before = await ink();
          await pad.locator('.bk-page-close').tap();
          await pad.waitFor({ state: 'detached' });
          // 原书把两因数、符号、积印成四小格。点最右的积也应进同一行长格。
          await tapBox(q.regions.find(r => r.id === '75-格4').box);
          await zoom.waitFor();
          assert.equal(await zoom.getAttribute('data-cell'), cells[1]);
          assert.equal(await zoom.getAttribute('data-size'), 'long');
          const part = pageParts(zone).find(p => p.cells.includes(cells[1]));
          await follow(zone, part.start);
          assert.equal(await zoom.getAttribute('data-cell'), cells[1]);
          assert.deepEqual(await ink(), before, '重进和求助不会把错式换成老师的示范');
          const response = await handIn(page, pad, q);
          const grade = await response.json();
          assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), cells);
          assert.equal(grade.verdict, 'retry');
          assert.deepEqual(cells.filter(id => !grade.passed.includes(id)), [cells[1]], '数轴、另一式和口诀都对，不能替孩子修正积');
          assert.equal(grade.medal, false);
          assert.equal(await selectedCell(pad), cells[1]);
          assert.deepEqual(await ink(), before, '讲评时保留每一笔');
          assert.ok(await pad.locator('.bk-page-submit').isDisabled());
          await shot(zone + '-整式的积写错');
          await writeBlank(page, pad, cells[1], values[1]);
        }
        if (missingAxis) {
          const partial = await handIn(page, pad, q);
          const grade = await partial.json();
          assert.deepEqual(partial.request().postDataJSON().submissions.map(s => s.cell), cells.slice(1));
          assert.equal(grade.verdict, 'correct');
          assert.equal(grade.medal, false);
          await shot(zone + '-漏写数轴');
          await page.waitForTimeout(3400);
          assert.equal(await pad.getAttribute('data-group'), String(i), '漏一空时不自动翻组');
          assert.equal(await selectedCell(pad), cells[0]);
          await writeBlank(page, pad, cells[0], values[0]);
        }
      }
      if (extraPaper(zone)) {
        const paths = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
        const original = await paths();
        await pad.locator('.bk-page-close').tap();
        await pad.waitFor({ state: 'detached' });
        await open(ids);
        if (zone === '74-1.3') assert.equal(await pad.locator('.bk-lesson-links svg path').count(), 5);
        else if (cake || zone === '74-2') assert.ok(await pad.locator('.bk-lesson-oral').inputValue());
        else assert.deepEqual(await paths(), original, '点页边铅笔重新展开后保留每个空的原笔');
      }
      await shot(zone + '-提交' + i);
      if (zone === '79-1.3') {
        const paths = () => pad.locator('.bk-page-field path').evaluateAll(ps => ps.map(p => p.getAttribute('d')));
        const before = await paths();
        assert.equal(before.length, 8);
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(300);
        assert.deepEqual(await paths(), before);
        await shot('蛋糕-转屏后');
        await page.setViewportSize({ width: 1024, height: 768 });
      }
      let spoken;
      if (speak && i === 0 && (zone === zones[0] || multiplesPlan(zone) || extraPaper(zone) && zone !== '74-2')) {
        const { run, root } = await speak(zone);
        if (zone === '74-1.3') assert.ok(run.prompt.includes('7×6连到42'));
        if (zone === '79-1.3') assert.ok(run.prompt.includes('一共有多少颗草莓'));
        if (zone === '34-1') assert.ok(run.prompt.includes('从左到右各有1、0盒，未分9盒'));
        if (zone === '39-1') assert.ok(run.prompt.includes('从左到右各有1、0个'));
        if (q.teacher?.teaching) {
          const notes = q.teacher.teaching.parts.filter(p => run.prompt.includes('本问「' + p.hit + '」重点：' + p.focus));
          assert.equal(notes.length, 1, zone + ' 只取当前小问的备课');
        }
        assert.ok(run.prompt.includes('教学重点') && run.prompt.includes('正在无提示作答') && run.boards.length);
        if (mathPage === 81 || mathPage === 82 || multiplesPlan(zone)) spoken = { root, run };
      }
      if (cake && batch) {
        const oral = pad.locator('.bk-lesson-oral');
        await oral.fill(slices);
        const wrong = await (await handIn(page, pad, q)).json();
        assert.equal(wrong.verdict, 'equation', JSON.stringify(wrong));
        assert.equal(wrong.medal, false);
        assert.equal(await pad.locator('.bk-oral-entry [data-paper-nav]').count(), 0, '算式和问题不符时不替孩子补答句');
        await shot(zone + '-换问题');
        await oral.fill(strawberries);
        assert.equal(await pad.locator('.bk-page-field path').count(), 8, '改问题保留原算式');
      }
      const response = await handIn(page, pad, q);
      if (spoken) await checkAnswerInk(spoken, response.request().postDataJSON());
      const expected = retryProduct ? [cells[1]] : missingAxis ? [cells[0]] : retry ? cells.filter((_, j) => j !== 1) : cells;
      assert.deepEqual(response.request().postDataJSON().submissions.map(s => s.cell), expected,
        '只交待批格的一份原笔，已通过的空留在图内但不重复判分');
      const result = await response.json();
      assert.equal(result.verdict, 'correct', JSON.stringify(result));
      assert.equal(result.medal, i === groups.length - 1);
      if (cake) {
        assert.deepEqual(result.openAnswers[cells[0]], { unit: '颗', value: '21' });
        assert.equal(await pad.locator('.bk-oral-entry [data-paper-nav]').textContent(), '答：21颗');
      }
      await shot(zone + '-讲评' + i);
    }
    if (await pad.isVisible()) await pad.locator('.bk-page-close').tap();
    await medal(zone).waitFor({ state: 'attached' });
    assert.equal(await medal(zone).getAttribute('aria-label'), questionName(zone) + '已通关');
    assert.equal(await stage.locator('.bk-square-result, .bk-paper-feedback').count(), 0);
    if (extraPaper(zone)) assert.equal(await pencil(zone).getAttribute('data-written'), 'true');
    await shot(zone + '-勋章');
    if (batch && zone === '75-1') equations = await bookEquations(page, stage, q, bookPoint, shot);
  }
  await page.locator('#st-x').tap();
  await page.locator('#stage.on').waitFor({ state: 'hidden' });
  await page.locator(tile).tap();
  for (const z of zones) {
    if (!pageGroups(z).length) {
      await number(z).waitFor({ state: 'attached' });
      assert.equal(await medal(z).count(), 0);
      continue;
    }
    await medal(z).waitFor({ state: 'attached' });
    if (z === '96-2') assert.equal(await stage.locator('line[data-link^="101.96-"]').count(), 10, '连线还原到原书算式和口诀两侧');
    if (z === '85-1') assert.equal(await stage.locator('line[data-link^="90.85-"]').count(), 12);
    if (z === '74-1.3') assert.equal(await stage.locator('line[data-link]').count(), 5);
    if (extraPaper(z)) assert.equal(await pencil(z).getAttribute('data-written'), 'true');
    else {
      const plan = practicePlan(z) ?? connectionPlan(z) ?? reasoningPlan(z);
      for (const id of plan ? printedCells(plan) : pageGroups(z).flat())
        await stage.locator('.bk-cells [data-cell="' + sheet.page + '.' + id + '"]').first().waitFor({ state: 'attached' });
    }
    if (z === '94-2') {
      assert.equal(await pencil(z).getAttribute('data-written'), 'true');
      const button = await pencil(z).boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: button.y - page.viewportSize().height / 2 });
      await pencil(z).tap();
      const first = pad.locator('.bk-product-pairs .bk-paper-row').first();
      await first.waitFor();
      const view = await pad.locator('.bk-lesson-question').boundingBox(), field = await first.boundingBox();
      assert.ok(Math.abs(field.y - view.y - view.height / 4) < 2, '页边铅笔直达第（4）问，首行靠上');
      assert.equal(await pad.locator('.bk-blank-zoom').count(), 0);
      assert.equal(await pad.locator('.bk-product-paper .bk-page-field:has(path)').count(), 158, '原书格和附卷都保留孩子原笔');
      await shot('94-2-重进附卷');
      await pad.locator('.bk-page-close').tap();
      await pad.waitFor({ state: 'detached' });
    }
    if (z === '79-1.3') {
      const button = await pencil(z).boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: button.y - page.viewportSize().height / 2 });
      await pencil(z).tap();
      await pad.locator('.bk-oral-entry [data-paper-nav]').waitFor();
      assert.equal(await pad.locator('.bk-oral-entry [data-paper-nav]').textContent(), '答：21颗', '从书架重进恢复孩子算式对应的答句');
      await pad.locator('.bk-page-close').tap();
      await pad.waitFor({ state: 'detached' });
    }
  }
  if (equations) await bookEquations(page, stage, qs.get('75-1'), bookPoint, shot, equations);
  if (originalInk) {
    // 交卷不碰原书上的记号。整题通过后，勋章的位置仍能从第一问重听。
    const ink = stage.locator('.bk-ink > path');
    await ink.nth(1).waitFor({ state: 'attached' });
    assert.deepEqual(await ink.evaluateAll(ps => ps.map(p => p.getAttribute('d'))), originalInk, '重进只保留擦改后两笔');
    const replay = number('81-3.2'), r = await replay.boundingBox();
    await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: r.y - 220 });
    await replay.tap();
    await stage.locator('.bk-lesson-guide[data-zone="81-3.2"][data-start="0"]').waitFor();
    await guide.locator('.bk-page-exit').tap();
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  console.log(engine, mathPage, batch ? '连续作答、交卷范围、勋章与重进通过' : '跟学、独立答卷、勋章与重进通过');
}
