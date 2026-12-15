#!/usr/bin/env node
/**
 * 统编语文二上第二单元。核对四篇儿歌的整篇朗读、两组加点字和查字典的操作，保留孩子在表里写的笔迹。
 * 朗读截数和讲解入口按原书独立列出，避免把示范算进整篇，或给自主读练加上空的讲解入口。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<playwright-core 目录> node scripts/probe-book-unit2.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'场景歌', parts:[1,4,4,4,4,0], guides:['17-5'] },
  { title:'树之歌', parts:[1,9,0], guides:['19-4'] },
  { title:'拍手歌', parts:[1,3,3,3,3,3,3,3,3,3,3,0], guides:['22-4'] },
  { title:'田家四季歌', parts:[1,5,5,5,5], guides:[] },
  { title:'语文园地二', parts:[12,11,6,17,9,13], guides:['25-2.2','26-1.1'] },
];
const transcript = '查诚字，除去部首以后还要数哪儿？给点提示就停。';

await probeUnit('第二单元', chapters, transcript, async ({
  engine, page, stage, material, next, read, readStory, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  await readStory();
  await show('17-5','sail',await entry('17-5'));
  await show('17-5','flock',page.locator('#st-guide-other'));
  await dismiss();

  await next(1);
  await readStory();
  await resize(phone);
  await show('19-4','rows',await entry('19-4'));
  await dismiss();
  await resize(tablet);

  await next(2);
  await readStory();
  for (const [topic, method] of [['大雁、老鹰、麻雀','short'], ['锦鸡、黄鹂、天鹅','bird']]) {
    await (await entry('22-4')).tap();
    const group = stage.getByRole('button',{name:topic,exact:true});
    await group.waitFor();
    assert.equal(await stage.locator('.bk-guide-topic').count(),2);
    await shot('22-4-选组');
    await show('22-4',method,group);
    assert.equal(await page.locator('#st-guide-other').isVisible(),false,'两组加点字不能互相换法');
    await dismiss();
  }
  console.log(engine,'量词换法、手机分行、加点字两组通过');

  await next(3);
  await readStory();
  await next(4);
  async function readTask(index, x, y, unit, name) {
    const at = () => point(index,x,y);
    await center((await at())[1]);
    assert.deepEqual(await read(async () => page.touchscreen.tap(...await at()),unit),[chapters[4].parts[unit]]);
    await stage.locator('.bk-say [data-say^="' + unit + '.all."]').waitFor({timeout:45000});
    assert.equal(await stage.locator('.bk-guide').count(),0);
    await shot(name);
  }
  await readTask(0,250,419,1,'25-步骤点读');
  await invite('25-2.2','strokes');
  await show('25-2.2','strokes',page.locator('#st-guide-full'));
  await dismiss();
  await show('25-2.2','route',await entry('25-2.2'));
  await dismiss();

  // 第 26 页第一行第二个格子。手写一笔后看示范再收起，整张表仍只有自己写的这一笔。
  const table = material.pages.find(p => p.printed === 26).zones.flatMap(z => z.children ?? []).find(z => z.id === '26-1.1');
  assert.equal(table.children.flatMap(z => z.regions ?? []).filter(r => r.cell === 'table').length,20);
  assert.ok(table.explanation.methods.every(m => m.steps.every(s => !s.write?.length)));
  await center((await point(1,480,160))[1]);
  const checkInk = await writeCell(1,480,160,'31.26-格9');
  await show('26-1.1','columns',await entry('26-1.1'));
  await dismiss();
  await checkInk();
  assert.equal(await stage.locator('.bk-cells [data-cell^="31.26-"]').count(),1);
  await shot('26-表格笔迹保留');
  await readTask(1,454,626,4,'26-数九歌');
  await readTask(2,510,166,5,'27-十二月花名歌');
  console.log(engine,'查字提示、手写保留和园地朗读通过');
});
