#!/usr/bin/env node
/**
 * 统编语文二上第一单元。用匹配的原件、临时家庭和本机静音替身，从孩子页核对正文、跨页题和随书讲解。
 * 朗读块数和每题的播放编号独立列出，避免课后题挤进整篇配音后舞台和接口一起错。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-unit1.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'小蝌蚪找妈妈', parts:[1,5,12,13,8,12,4,0,0], guides:['4-3','4-4'] },
  { title:'我是什么', parts:[1,11,10,6,13,3,0], guides:['7-7'] },
  { title:'植物妈妈有办法', parts:[1,6,4,5,4,5,4,0], guides:['10-4'] },
  { title:'语文园地一', parts:[16,8,11,5,7,14,42], guides:['11-3.1','12-2.1'] },
  { title:'快乐读书吧 读读童话故事', parts:[1,13], guides:[] },
];
const transcript = '我看第二题的五幅图，想先比尾巴，给点提示。';

await probeUnit('第一单元', chapters, transcript, async ({
  engine, page, stage, next, read, readStory, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  await readStory();
  await invite('4-3', 'tail');
  await show('4-3','tail',page.locator('#st-guide-full'));
  await dismiss();
  await show('4-3','legs',await entry('4-3'));
  await dismiss();
  await resize(phone);
  await show('4-4','swish',await entry('4-4'));
  await dismiss();
  await resize(tablet);
  console.log(engine, '同页选题、比尾巴提示和手机动作词通过');
  await next(1);
  await readStory();
  await show('7-7','taps',await entry('7-7'));
  await show('7-7','swap',page.locator('#st-guide-other'));
  await dismiss();
  await next(2);
  await readStory();
  await show('10-4','names',await entry('10-4'));
  await show('10-4','seeds',page.locator('#st-guide-other'));
  await dismiss();

  await next(3);
  const example = () => point(0,240,784);
  await center((await example())[1]);
  assert.deepEqual(await read(async () => page.touchscreen.tap(...await example()),2), [11]);
  await stage.locator('.bk-say [data-say^="2.2."]').waitFor();
  await shot('11-例句');
  await stage.locator('.bk-say [data-say^="2.7."]').waitFor();
  await shot('12-例句');
  const all = stage.locator('.bk-say [data-say^="2.all."]');
  await all.waitFor();
  const boundary = (await point(1,0,0))[1];
  const highlight = await all.boundingBox();
  assert.ok(highlight.y < boundary && highlight.y + highlight.height > boundary, '整题朗读覆盖跨页例句');
  await entry('12-2.1');
  const checkInk = await writeCell(1, 429, 279, '17.12-格2');
  await show('12-2.1','widths',await entry('12-2.1'));
  await dismiss();
  await checkInk();
  await shot('12-笔迹保留');
  console.log(engine,'跨页例句、书写提示和保留手写通过');
  await next(4);
  await shot('15-只读原文');
  await readStory();
});
