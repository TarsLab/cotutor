#!/usr/bin/env node
/**
 * 统编语文二上第六单元。手机上检查题边入口和原书文字，选完偏旁再问同页另一题。
 * 留言条例文空格不打开写字板，转屏后仍能看全例文，前页的练字笔迹也要保留。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-unit6.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'八角楼上', parts:[1,4,13,0], guides:['68-5'] },
  { title:'朱德的扁担', parts:[1,5,11,12,3,0], guides:['71-5'] },
  { title:'难忘的泼水节', parts:[1,2,3,10,8,8,6,2,2,0], guides:['74-6'] },
  { title:'刘胡兰', parts:[1,6,18,14,4], guides:[] },
  { title:'语文园地六', parts:[29,22,7,14,6,17], guides:['78-2.1','78-3.1','79-2.1'] },
];
const transcript = '字词句运用，清、晴、情这一行，有什么发现？给点提示就停。';

await probeUnit('第六单元', chapters, transcript, async ({
  engine, page, stage, material, next, read, readStory, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  const other = page.locator('#st-guide-other'), full = page.locator('#st-guide-full');
  // 题框里常有大片留白，按原件每一行检查按钮有没有挡字。
  async function checkEntry(id, index) {
    const button = await entry(id), box = await button.boundingBox();
    const sheet = material.pages.find(p => p.printed === Number(id.split('-')[0]));
    const [x,y] = await point(index,0,0), [r,b] = await point(index,1000,1000);
    const left = (box.x-x)*1000/(r-x), right = (box.x+box.width-x)*1000/(r-x);
    const top = (box.y-y)*1000/(b-y), bottom = (box.y+box.height-y)*1000/(b-y);
    function check(zone) {
      for (const [l,t,u,v] of zone.rows ?? []) {
        assert.ok(right <= l || left >= u || bottom <= t || top >= v,
          JSON.stringify({id,left,top,right,bottom,zone:zone.id,row:[l,t,u,v]}));
      }
      zone.children?.forEach(check);
    }
    sheet.zones.forEach(check);
    return button;
  }
  async function groups(id, index, options) {
    for (const [topic, method] of options) {
      await (await checkEntry(id,index)).tap();
      const group = stage.getByRole('button',{name:topic,exact:true});
      await group.waitFor();
      assert.equal(await stage.locator('.bk-guide-topic').count(),options.length);
      if (topic === options[0][0]) await shot(id + '-选组');
      await show(id,method,group);
      assert.equal(await other.isVisible(),false,'不能换到另一组');
      await dismiss();
    }
  }
  await readStory();
  await resize(phone);
  await groups('68-5',1,[['夜幕降临','dusk'],['寒冬腊月','winter'],['凝视和沉思','focus']]);
  for (const [index,id,first,second] of [[1,'71-5','lift','wear'],[2,'74-6','order','roles']]) {
    await resize(tablet);
    await next(index);
    await readStory();
    await resize(phone);
    await show(id,first,await checkEntry(id,2));
    await show(id,second,other);
    await dismiss();
  }
  await resize(tablet);
  await next(3);
  await readStory();
  console.log(engine,'四篇课文、词句选组、搭配和复述换法通过');

  await next(4);
  async function readTask(index, x, y, unit, name) {
    const at = () => point(index,x,y);
    await center((await at())[1]);
    assert.deepEqual(await read(async () => page.touchscreen.tap(...await at()),unit),[chapters[4].parts[unit]]);
    await stage.locator('.bk-say [data-say^="' + unit + '.all."]').waitFor({timeout:45000});
    assert.equal(await stage.locator('.bk-guide').count(),0);
    await shot(name);
  }
  await readTask(0,127,248,0,'78-识字加油站');
  await center((await point(0,367,507))[1]);
  const checkInk = await writeCell(0,367,507,'83.78-格2');
  await readTask(0,218,625,1,'78-字词句运用');
  await resize(phone);
  // 旧讲稿的组名按口头说法保留，框里的三个字按原书从上往下是幕、墓、慕。
  const { targets } = material.pages.find(p => p.printed === 78).zones.find(z => z.id === '78-2').children[0].explanation;
  assert.ok(targets.幕[0][1] < targets.墓[0][1] && targets.墓[0][1] < targets.慕[0][1]);
  await groups('78-2.1',0,[['锋、峰、蜂','ridge'],['吵、抄、炒','copy'],['慕、墓、幕','curtain']]);
  await checkEntry('78-3.1',0);
  await invite('78-3.1','sound');
  assert.equal(await stage.locator('.bk-guide-sounds').count(),0);
  // 词卡不能盖住题末两句发现或下一页的日积月累。
  const pairs = [];
  await show('78-3.1','sound',full,'part',async ({ guide, i }) => {
    const cards = guide.locator('.bk-guide-sounds');
    pairs.push(await cards.locator('text').allTextContents());
    const [,bottom] = await point(0,0,881.6), [,limit] = await point(1,0,69.9);
    const boxes = await cards.locator('rect').all();
    assert.equal(boxes.length,2);
    for (const rect of boxes) {
      const box = await rect.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= phone.width && box.y > bottom && box.y + box.height < limit,
        JSON.stringify({i,box,bottom,limit}));
    }
    await shot('78-拼音' + i);
  });
  assert.deepEqual(pairs,[['青qīng','清qīng'],['晴qíng','情qíng']]);
  assert.equal(await stage.locator('.bk-guide-sounds').count(),0);
  await show('78-3.1','shape',other);
  await dismiss();
  await checkInk();
  console.log(engine,'三组选字、同页跨题提示和换法通过');

  await resize(tablet);
  await readTask(1,376,146,2,'79-日积月累');
  // 先点留言条左上角的空格，等过双击判定再点称呼。
  await center((await point(1,450,544))[1]);
  await page.touchscreen.tap(...await point(1,450,544));
  await page.waitForTimeout(450);
  assert.equal(await stage.locator('.bk-pad-grid').isVisible(),false);
  await readTask(1,450,586,3,'79-例文点读');
  await resize(phone);
  await show('79-2.1','format',await checkEntry('79-2.1',1));
  const guide = stage.locator('.bk-guide[data-zone="79-2.1"]');
  const stop = await guide.getAttribute('data-step');
  await resize(tablet);
  assert.equal(await guide.getAttribute('data-step'),stop);
  const [left,top] = await point(1,402,515), [right,bottom] = await point(1,920,781);
  const bar = await page.locator('#st-pp').boundingBox(), cap = await page.locator('#cv-cap').boundingBox();
  assert.ok(left >= 0 && top > bar.y + bar.height && right <= tablet.width && bottom < cap.y,
    JSON.stringify({left,top,right,bottom,bar,cap}));
  await shot('79-例文转屏');
  await show('79-2.1','message',other);
  await dismiss();
  await readTask(1,381,806,4,'79-独立写话');
  await readTask(2,454,144,5,'80-王二小');
  await checkInk();
  assert.equal(await stage.locator('.bk-cells [data-cell]').count(),1);
  await center((await point(0,367,507))[1]);
  await shot('78-笔迹保留');
  console.log(engine,'园地六题点读、留言条转屏和手写保留通过');
});
