/**
 * 数学答卷共用的交卷探针。临时家庭仍走正式批改和点读接口，只有识图与配音用替身。
 * 核对交卷图、认图收到的原图、直接结论、实际开始播放的音频和迟于讲评出现的勋章。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { isSortingMark, operationFor, operationPaper } from '../src/schema/book-operations.ts';
import { answerKind, bookPlan, sortingPlan } from '../src/schema/book-activity.ts';
import { practicePlan } from '../../cotutor-textbook-guides/tools/follow/book-plans.ts';
import { sortingLayouts } from '../src/schema/book-sorting-tasks.ts';
import { decodeOral, pageGroups, pageNumber } from '../src/schema/book-squares.ts';
import { gradings } from '../tests/_book-current.ts';
import { largePaper, largePaperParts } from '../src/runtime/journal/book-large-paper.ts';

export const played = paper => paper.evaluate(() => window.lessonStarts);
const runs = new WeakMap();

export function watchPapers(page, engine, out) {
  const expected = [];
  runs.set(page, { out, engine, expected, count: 0 });
  return images => assert.deepEqual(images, expected, '识图收到交卷原图且只读待批格，连线与口述只在本机核对');
}

// 回读 HTTP 请求中真正的图片，检查每个空的墨迹。局部改写只批新笔，图上仍保留旧笔和未写的空。
async function checkPaper(page, zone, request, grade) {
  const { paper, submissions, oral } = request;
  const ids = submissions.map(row => row.cell);
  if (operationPaper(zone)) {
    assert.equal(paper, undefined, '分割线和卡片按原笔核对，无需识图');
    return;
  }
  assert.ok(paper?.image?.startsWith('data:image/jpeg;base64,'), zone + ' 缺少整题交卷图');
  const jpeg = Buffer.from(paper.image.split(',')[1], 'base64');
  // capturePaper 对超过 96 格的长卷按长边取样。单列排版时改查实际格宽和格高。
  const long = paper.fields.length > 96;
  if (long) {
    assert.ok(jpeg.length >= 2 && jpeg.length <= 2 * 1024 * 1024, zone + ' 交卷图大小超出范围');
    assert.equal(jpeg.readUInt16BE(jpeg.length - 2), 0xffd9, zone + ' 交卷图缺少 JPEG 结束标记');
  }
  const run = runs.get(page);
  const rows = pageGroups(zone).map(row => row.map(id => pageNumber(zone) + '.' + id));
  const groups = rows.filter(row => row.some(id => ids.includes(id)));
  const task = practicePlan(zone)?.task;
  const sorting = sortingPlan(zone);
  const table = sorting && sortingLayouts[sorting.task].names.some(i => ids.includes(rows.flat()[i]));
  // 从公开答卷确认自拟问题所在组。直接提交的口述口诀不参与开放题识图。
  const asks = new Set(bookPlan(zone)?.paper?.rows.flatMap(({ cells, oral }) =>
    !oral || oral.send ? [] : [pageNumber(zone) + '.' + cells[oral.cell === 'question' ? 0 : oral.cell]]));
  const mixed = asks.size > 0 && rows.some(cells => !asks.has(cells[0]));
  const open = asks.size ? groups.filter(cells => asks.has(cells[0])).map(cells => ({
    index: rows.indexOf(cells), cells, question: oral ?? decodeOral(submissions.find(s => s.cell === cells[0])?.strokes),
  })) : undefined;
  if (run.out) {
    mkdirSync(run.out, { recursive: true });
    const name = [run.engine, '交卷图', String(++run.count).padStart(2, '0'), zone].join('-');
    writeFileSync(join(run.out, name + '.jpg'), jpeg);
    // 复核时使用同一张模拟图、格位顺序和模拟问句，不保存识图回复、原笔或会话信息。
    writeFileSync(join(run.out, name + '.json'), JSON.stringify({ fields: paper.fields, ids, groups: open }) + '\n');
  }
  const img = await loadImage(jpeg);
  const complete = long ? Math.max(img.width, img.height) === 3072 && Math.min(img.width, img.height) >= 32
    : img.width >= 600 && img.height > 100;
  assert.ok(complete, zone + ' 图幅不完整 ' + img.width + '×' + img.height);
  const fields = rows.flat();
  assert.ok(groups.length && ids.every(id => fields.includes(id)));
  if (zone === '74-1.3' || zone === '85-1') {
    assert.deepEqual(paper.fields, [], '连线只核对两端');
    return;
  }
  const pictureIds = task === 'matchFacts' ? rows.map(row => row[0]) : fields.filter(id => !isSortingMark(zone, id));
  assert.deepEqual(paper.fields.map(f => f.cell), pictureIds, zone + ' 交卷图按原题顺序包含全部空位，包括空白行和已有原笔的行');
  if (zone !== '74-1.3' && !(zone === '74-2' && oral)) {
    // 开放题连同听写问题一起交给模型。其他格子只抄手写笔迹。
    const written = submissions.filter(s => pictureIds.includes(s.cell));
    const transcript = open ? written : written.filter(s => answerKind(zone, s.cell) !== 'finger' && !decodeOral(s.strokes));
    const boxes = zone === '76-1.2' ? [] : transcript.map(({ cell: id }) =>
      paper.fields.find(f => f.cell === id).box.map(Math.round));
    const questions = open?.map(({ index, question }) => ({ index, question }));
    if (largePaper(paper)) {
      // 用临时家庭收到的整卷重建分区。真实送识图的字节和格位顺序都要逐份相符。
      const parts = await largePaperParts(zone, { fields: paper.fields, image: { data: jpeg, mime: 'image/jpeg' } },
        transcript.map(s => s.cell), gradings[zone]?.hints);
      assert.deepEqual(parts.flatMap(p => p.cells), ids);
      for (const [i, { image, prompt, cells }] of parts.entries()) {
        run.expected.push({ digest: createHash('sha256').update(image.data).digest('hex'), boxes: boxes.splice(0, cells.length) });
        if (run.out) {
          const name = [run.engine, '识图区', run.count, zone, i + 1].join('-');
          writeFileSync(join(run.out, name + '.jpg'), image.data);
          writeFileSync(join(run.out, name + '.txt'), prompt);
        }
      }
    } else {
      const digest = createHash('sha256').update(jpeg).digest('hex');
      if (mixed) {
        const n = transcript.length - open.length * 2;
        if (n) run.expected.push({ digest, boxes: boxes.splice(0, n) });
        if (open.length) run.expected.push({ digest, boxes, questions });
      } else if (task === 'classify' || task === 'cars' || table) run.expected.push({ digest, boxes: paper.fields.map(f => f.box) });
      else if (task !== 'matchFacts' || boxes.length) run.expected.push({ digest, boxes, ...(questions && { questions }) });
    }
  }
  const ctx = createCanvas(img.width, img.height).getContext('2d');
  ctx.drawImage(img, 0, 0);
  const inkCount = (x, y, w, h) => {
    const data = ctx.getImageData(x, y, w, h).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if (Math.max(data[i], data[i + 1], data[i + 2]) < 175) ink++;
    return ink;
  };
  if (zone === '79-1.3') {
    // 印刷题干和蛋糕图在算式上方，孩子口述的问题在下方。避开算式格的边线和「列式」标签。
    const [, t, , b] = paper.fields[0].box;
    const top = Math.floor(t * img.height / 1000), bottom = Math.ceil(b * img.height / 1000) + 4;
    const data = ctx.getImageData(0, 0, img.width, top).data;
    let first = Infinity, last = -1;
    // 每个蛋糕占一列，三颗草莓分在上、中、下。只取红色果肉，避开金色的分割线。
    const pink = new Uint8Array(img.width), plates = Array.from({ length: 7 }, () => new Uint8Array(top));
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] - data[i + 1] <= 90) continue;
      const x = i / 4 % img.width, y = Math.floor(i / (4 * img.width));
      pink[x] = 1;
      plates[Math.floor(x * plates.length / img.width)][y] = 1;
      first = Math.min(first, y);
      last = y;
    }
    assert.equal(pink.join('').match(/1{10,}/g)?.length, 7, '交卷图要保留七个蛋糕');
    for (const column of plates) assert.equal(column.join('').match(/1{10,}/g)?.length, 3, '每个蛋糕应有三颗草莓');
    const title = Math.floor(first - (last - first) * .5);
    assert.ok(title > 0 && inkCount(0, 0, img.width, title) > 500, '蛋糕图上方保留题干');
    assert.ok(oral && bottom < img.height && inkCount(0, bottom, img.width, img.height - bottom) > 500,
      '算式下方保留孩子提出的问题');
  }
  if (zone === '80-1.2') {
    for (let i = 0; i < paper.fields.length; i += 2) {
      const top = (paper.fields[i - 1]?.box[3] ?? 0) * img.height / 1000;
      assert.ok(inkCount(0, top, img.width, paper.fields[i].box[1] * img.height / 1000 - top) > 500, '每问都保留自己的条件');
      // 句号在下方，只查答数右侧的中上部。屏幕预印的单位不能跟笔迹一起入图。
      const [, y, right, bottom] = paper.fields[i + 1].box;
      const x = (right + 4) * img.width / 1000, h = (bottom - y) * img.height / 1000;
      assert.equal(inkCount(x, y * img.height / 1000 + .15 * h, img.width - x, .34 * h), 0, '只批孩子亲笔写的单位');
    }
  }
  if (zone === '75-1' || zone === '77-1') {
    const words = rows.map(row => paper.fields.find(f => f.cell === row.at(-1)).box);
    for (const [i, box] of words.entries()) {
      if (i) assert.ok(box[1] >= words[i - 1][3], '整张答卷中各行口诀从上到下不重叠');
    }
    for (const field of paper.fields.filter(f => f.cell.includes('数轴')))
      assert.ok(field.box[3] <= words[0][1], '数轴完整保留在答题表上方');
  }
  if (zone === '94-2') {
    // 首交时看卷尾，补交时列号吸顶。两张图的首行每个空上方都要有红色列号。
    for (const { cell, box: [l, t, r] } of paper.fields.slice(0, rows[0].length)) {
      const { data } = ctx.getImageData(l * img.width / 1000, 0, (r - l) * img.width / 1000, t * img.height / 1000);
      let red = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] - data[i + 1] > 55 && data[i] - data[i + 2] > 55) red++;
      assert.ok(red > 10, cell + ' 上方缺少列号');
    }
  }
  for (const { cell, box } of paper.fields) {
    const [l, t, r, b] = box;
    assert.ok(0 <= l && l < r && r <= 1000 && 0 <= t && t < b && b <= 1000, cell + ' 书写区越界');
    const w = (r - l) * img.width / 1000, h = (b - t) * img.height / 1000;
    // paper-pen.ts 的标准笔宽占格子短边的 4.5%，长卷上每格至少能容纳一像素的笔画。
    if (long) assert.ok(Math.min(w, h) >= Math.ceil(1 / .045), cell + ' 交卷图书写区过小 ' + w + '×' + h);
    if (zone === '66-3') {
      // 卷面没有量尺按钮的底色，正在量的那条边的名字也要能在格子左侧读到。
      const side = inkCount(l * img.width / 1000 - 1.5 * w, t * img.height / 1000 + .1 * h, 1.4 * w, .8 * h);
      assert.ok(side > 100, cell + ' 交卷图缺少对应的边名');
    }
    // 略过四周框线，不能把题面上的下划线当成孩子写的答案。
    const ink = inkCount(l * img.width / 1000 + .08 * w, t * img.height / 1000 + .08 * h, .84 * w, .84 * h);
    assert.equal(ink >= 4, ids.includes(cell) || grade.passed.includes(cell), cell + ' 与手写内容不符，墨迹像素 ' + ink);
  }
  if (zone === '42-1') {
    const boxes = paper.fields.map(f => f.box);
    for (const i of [0, 2, 4]) {
      assert.ok(boxes[i][3] <= boxes[i + 1][1], '每组的商在口诀上面');
      if (i) assert.ok(boxes[i - 2][2] < boxes[i][0] && boxes[i - 1][2] < boxes[i + 1][0], '三组从左到右，保留题目布局');
    }
  }
}

// 孩子补单位或写两位数时，收起老师的话不能让下一笔和上一笔错开。
export async function keepWritingBox(surface, action) {
  const before = await surface.boundingBox();
  const result = await action();
  const after = await surface.boundingBox();
  assert.ok(before && after && Object.keys(before).every(k => Math.abs(before[k] - after[k]) < 1),
    '继续写时书写区位置和尺寸稳定 ' + JSON.stringify({ before, after }));
  return result;
}

// 漏填提示由真实按钮触发，必须由孩子选「先交」才允许发送。无缺漏的题一次点按即交。
export async function sendPaper(paper) {
  await paper.locator('.bk-page-submit').tap();
  const confirm = paper.locator('.bk-paper-confirm');
  if (await confirm.isVisible()) await confirm.locator('.bk-paper-anyway').tap();
}

// 琴键的算式和答句、开放题的问题和解答需要一并判断。只写了一半时先在本机提示。
export async function expectMissing(page, paper, note) {
  const requests = [];
  const watch = r => {
    if (r.url().includes('/grid-grade?') && r.method() === 'POST') requests.push(r.url());
  };
  page.on('request', watch);
  try {
    await paper.locator('.bk-page-submit').tap();
    await paper.locator('.bk-paper-confirm .bk-paper-anyway').tap({ timeout: 2000 });
    await paper.locator('.bk-paper-feedback[data-state="missing"]').filter({ hasText: note }).waitFor({ timeout: 2000 });
    assert.deepEqual(requests, [], '没有可单独判分的内容时本机提醒，不发识图');
  } finally { page.off('request', watch); }
}

export async function handIn(page, paper, question) {
  const before = await played(paper);
  const teacher = page.locator('#cv-hold');
  const position = await teacher.isVisible() ? await teacher.boundingBox() : null;
  const submit = paper.locator('.bk-page-submit');
  const button = await submit.boundingBox();
  // 本机替身可能很快。记录界面经过的状态，避免按固定时间截屏猜测是否出现过。
  await paper.evaluate(root => {
    const check = () => {
      const state = root.querySelector('.bk-paper-feedback')?.dataset.state;
      if (state === 'checking') window.paperCheck = true;
      if (state === 'complete' && root.querySelector('.bk-paper-number[data-medal="false"]')) window.paperBeforeMedal = true;
    };
    window.paperCheck = window.paperBeforeMedal = false;
    window.paperObserver = new MutationObserver(check);
    window.paperObserver.observe(root, { childList: true, attributes: true, subtree: true });
  });
  const [response, audio] = await Promise.all([
    page.waitForResponse(async r => r.url().includes('/grid-grade?') && r.request().method() === 'POST' &&
      (!r.ok() || (await r.json()).verdict !== 'pending'), { timeout: 10500 }).then(r => {
      // 交卷被拒时不会配音，直接报告 HTTP 状态，避免被等待配音的超时掩盖。
      assert.equal(r.status(), 200, question.id + ' 交卷失败 HTTP ' + r.status());
      return r;
    }),
    page.waitForResponse(r => r.url().includes('/grid-voice?') && new URL(r.url()).searchParams.has('feedback'), { timeout: 12000 }),
    sendPaper(paper),
  ]);
  const grade = await response.json();
  await checkPaper(page, question.id, response.request().postDataJSON(), grade);
  const query = new URL(audio.url()).searchParams;
  assert.equal(query.get('tutor'), 'math-tutor');
  assert.ok(grade.feedback?.voice && grade.feedback.text);
  assert.equal(query.get('feedback'), grade.feedback.voice);
  assert.equal(audio.status(), 200);
  const state = grade.verdict === 'correct' ? grade.medal ? 'complete' : 'partial'
    : ['unclear', 'unavailable'].includes(grade.verdict) ? grade.verdict : 'retry';
  const feedback = paper.locator('.bk-paper-feedback[data-state="' + state + '"]');
  await feedback.waitFor({ timeout: 4500 });
  assert.equal(await feedback.textContent(), grade.feedback.text);
  const face = process.argv.includes('--ink-http') ? '.paper-face' : '#cv-hold';
  await page.locator('#stage.paper-feedback ' + face).waitFor({ timeout: 4500 }).catch(async error => {
    const details = await page.locator('#stage').evaluate(stage => ({
      body: document.body.className, stage: stage.className,
      faces: [...stage.querySelectorAll('.paper-face, #cv-hold')].map(el => [el.className, getComputedStyle(el).display]),
    }));
    throw new Error('讲评缺少老师头像 ' + JSON.stringify(details), { cause: error });
  });
  assert.equal(await page.locator('#stage .paper-face:visible, #stage #cv-hold:visible').count(), 1, '讲评时只显示一个老师头像');
  if (position) assert.deepEqual(await teacher.boundingBox(), position, '交卷收起白板，老师签留在原位');
  if (!grade.medal) assert.deepEqual(await submit.boundingBox(), button, '讲评出现时交卷按钮不移动');
  const notes = question.teacher?.feedback;
  assert.ok(grade.feedback.text.trim(), '这次交卷有回应');
  assert.doesNotMatch(grade.feedback.text, /[?？]|订正|对了|错了|没看清|批改失败|没法批/, '只说做法，不评判或显示故障');
  if (grade.verdict === 'unclear') assert.match(grade.feedback.text, /写清楚/);
  if (grade.verdict === 'retry' && operationFor(question.id)) assert.match(grade.feedback.text, /分法|位置/);
  const note = grade.medal ? notes?.complete : grade.verdict === 'retry' ? notes?.retry : '';
  if (!grade.openAnswers && note && !/[?？]/.test(note))
    assert.ok(grade.feedback.text.endsWith(note), question.id + ' 读本题讲评');
  await page.waitForFunction(n => document.querySelector('#st-frame').contentWindow.lessonStarts > n, before, { timeout: 4500 });
  const stages = await paper.evaluate(() => {
    window.paperObserver.disconnect();
    return { checking: window.paperCheck, beforeMedal: window.paperBeforeMedal };
  });
  assert.ok(stages.checking, '先显示老师正在看');
  assert.equal(await paper.locator('.bk-blank-zoom, .bk-paper-confirm').count(), 0, '讲评回到整题浏览，点格才重新打开白板');
  assert.equal(await paper.locator('.bk-lesson-next, .bk-only-group, .bk-group-next, .bk-group-prev').count(), 0);
  if (grade.medal) {
    assert.ok(stages.beforeMedal, '先回应，再颁章');
    await paper.locator('.bk-paper-number[data-medal=true]').waitFor({ timeout: 5000 });
    assert.equal(await paper.locator('.bk-page-submit, .bk-lesson-resume, .bk-paper-edit').count(), 0);
  }
  return response;
}
