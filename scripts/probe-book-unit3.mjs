#!/usr/bin/env node
/**
 * 统编语文二上第三单元。孩子页核对三篇整读、按句选组、同页第二题提示和园地跨页点读。
 * 第 36 页开头的两组字由孩子自己填。它们跟着第 35 页一起读，不能长出讲解入口或被示范覆盖。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-unit3.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'彩虹', parts:[1,2,8,7,8,0], guides:['29-5'] },
  { title:'去外婆家', parts:[1,2,5,4,9,8,1], guides:[] },
  { title:'数星星的孩子', parts:[1,9,7,9,23,4,0,0], guides:['34-2','34-3'] },
  { title:'语文园地三', parts:[20,20,8,22,7,9,29], guides:['35-3.1','36-1.2'] },
];
const transcript = '第二题，我只会说最后的结果，他是怎么想又怎么做的？给我一点提示就停。';

await probeUnit('第三单元', chapters, transcript, async ({
  engine, page, stage, next, read, readStory, waitForSay, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  async function chooseGroups(id, groups) {
    for (const [topic, method] of groups) {
      await (await entry(id)).tap();
      const group = stage.getByRole('button',{name:topic,exact:true});
      await group.waitFor();
      assert.equal(await stage.locator('.bk-guide-topic').count(),groups.length);
      await shot(id + '-选组');
      await show(id,method,group);
      assert.equal(await page.locator('#st-guide-other').isVisible(),false,'换法不能跳到另一组');
      await dismiss();
    }
  }
  await readStory();
  await resize(phone);
  // 末页取景要给字幕留空。两种讲法结束后，孩子仍留在原位置、原倍率。
  const button = await entry('29-5');
  const lastPage = () => stage.locator('canvas.bk-page').nth(1).boundingBox();
  const before = await lastPage();
  await show('29-5','actions',button);
  await show('29-5','feeling',page.locator('#st-guide-other'));
  await dismiss();
  const after = await lastPage();
  assert.ok(Math.abs(after.y - before.y) < 1 && Math.abs(after.width - before.width) < 1,JSON.stringify({before,after}));
  await shot('29-收起还原');
  await resize(tablet);
  await next(1);
  await readStory();
  await next(2);
  await readStory();
  await invite('34-3','check');
  await show('34-3','check',page.locator('#st-guide-full'));
  await dismiss();
  await show('34-3','voices',await entry('34-3'));
  await dismiss();
  await chooseGroups('34-2',[['可不是乱动','turn'],['总是隔那么远','space'],['果然是','sure']]);
  console.log(engine,'手机换法、第二题提示和第一题三句选组通过');

  await next(3);
  async function readTask(index, x, y, unit, name) {
    const at = () => point(index,x,y);
    await center((await at())[1]);
    assert.deepEqual(await read(async () => page.touchscreen.tap(...await at()),unit),[chapters[3].parts[unit]]);
    if (unit === 1) {
      await waitForSay('1.2');
      await shot('35-园圆');
      await waitForSay('1.12');
      await shot('36-进近');
    }
    const all = stage.locator('.bk-say [data-say^="' + unit + '.all."]');
    await all.waitFor({timeout:45000});
    assert.equal(await stage.locator('.bk-guide').count(),0);
    await shot(name);
    if (unit === 1) {
      const boundary = (await point(1,0,0))[1];
      const highlight = await all.boundingBox();
      assert.ok(highlight.y < boundary && highlight.y + highlight.height > boundary,'续行和题干合为一道题');
    }
  }
  await readTask(0,320,265,0,'35-识字加油站');
  await readTask(1,280,90,1,'36-从续行点读');
  await center((await point(1,256,148))[1]);
  const checkInk = await writeCell(1,256,148,'41.36-格0');
  await chooseGroups('35-3.1',[['园和圆','garden'],['只和支','measure']]);
  await show('36-1.2','pause',await entry('36-1.2'));
  await show('36-1.2','tone',page.locator('#st-guide-other'));
  await dismiss();
  await checkInk();
  assert.equal(await stage.locator('.bk-cells [data-cell]').count(),1);
  await center((await point(1,256,148))[1]);
  await shot('36-续行笔迹保留');
  await readTask(1,310,219,2,'36-标点');
  await readTask(1,300,414,3,'36-积累词句');
  await readTask(2,656,119,4,'37-小儿垂钓');
  await readTask(2,520,602,5,'37-做手工');
  await readTask(3,470,160,6,'38-闻鸡起舞');
  console.log(engine,'园地七题点读、续行手写保留、两组辨字和两种标点讲法通过');
});
