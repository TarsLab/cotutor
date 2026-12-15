#!/usr/bin/env node
/**
 * 统编语文二上第四单元。总课和单首各从目录进入，核对同页诗题、篇内点读和共享课后题的播放编号。
 * 园地只让孩子自己写。切换分组讲稿、点读跨页文章后，原笔迹仍在。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-unit4.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'7 古诗二首', parts:[1,2,4,2,4,0], guides:['41-4'] },
  { title:'登鹳雀楼', parts:[2,4], guides:[], heading:'39-2.1' },
  { title:'望庐山瀑布', parts:[2,4,0], guides:['41-4'], heading:'40-1.1' },
  { title:'黄山奇石', parts:[1,4,3,6,4,7,4,0], guides:['44-3'] },
  { title:'日月潭', parts:[1,5,8,4,8,2], guides:[] },
  { title:'葡萄沟', parts:[1,7,14,13,1,0,0], guides:['49-4','49-6'] },
  { title:'语文园地四', parts:[17,18,8,10,8,10,43], guides:['51-1.1'] },
];
const transcript = '第三题，我只会写下课了很热闹，怎么补具体？给我一点提示就停。';

await probeUnit('第四单元', chapters, transcript, async ({
  engine, page, stage, material, next, fromToc, read, readStory, waitForSay, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  // 第 49 页的着重号在文字层行框之外，词卡要避开圆点和下一行题干。
  async function checkWordCard({ index, guide, method, i, step }) {
    const nextTop = material.pages.find(p => p.printed === 49).zones.find(z => z.id === '49-5').box[1];
    const [,dots] = await point(index,0,409), [,limit] = await point(index,0,nextTop);
    const card = await guide.locator((step.sounds ? '.bk-guide-sounds' : '.bk-guide-paper') + ' rect').boundingBox();
    assert.ok(card && card.y > dots && card.y + card.height <= limit,JSON.stringify({method,i,dots,limit,card}));
    if (step.sounds) await shot(method + '-拼音' + i);
  }
  async function groups(id, options, checkStep) {
    for (const [topic, method] of options) {
      await (await entry(id)).tap();
      const group = stage.getByRole('button',{name:topic,exact:true});
      await group.waitFor();
      assert.equal(await stage.locator('.bk-guide-topic').count(),options.length);
      // 选组框的中心应能直接点到，不能隔着老师头像的透明热区。
      const box = await group.boundingBox(), sign = await page.locator('#cv-hold').boundingBox();
      const x = box.x + box.width/2, y = box.y + box.height/2;
      assert.ok(!sign || x < sign.x || x > sign.x + sign.width || y < sign.y || y > sign.y + sign.height,
        JSON.stringify({topic,box,sign}));
      await shot(id + '-选组');
      await show(id,method,group,'part',checkStep);
      assert.equal(await page.locator('#st-guide-other').isVisible(),false,'不能换到另一组');
      await dismiss();
    }
  }
  async function poem(index, y) {
    await fromToc(index);
    await readStory();
    // 单首首句的播放块号在两篇里都是 1，点一下只读这一句。
    const at = () => point(0,500,y);
    await center((await at())[1]);
    await page.touchscreen.tap(...await at());
    await stage.locator('.bk-say .bk-soft:not(.bk-gone)[data-say^="1.0."]').waitFor();
    assert.equal(await page.locator('#st-reader').isVisible(),false);
    await shot(chapters[index].title + '-只读首句');
  }
  await readStory();
  const verses = [['白日依山尽','sun'],['飞流直下三千尺','fall']];
  await groups('41-4',verses);
  await poem(1,420);
  await poem(2,373);
  // 与整课复用第 41 页，单首的讲解排在两块正文之后，不能沿用整课编号。
  await groups('41-4',verses);
  console.log(engine,'合读、两首单读和同页课后题通过');

  await next(3);
  await readStory();
  await show('44-3','shape',await entry('44-3'));
  await show('44-3','pose',page.locator('#st-guide-other'));
  await dismiss();
  await next(4);
  await readStory();
  await next(5);
  await readStory();
  await resize(phone);
  await groups('49-4',[['种葡萄','plant'],['好客','welcome'],['葡萄干','dry'],['水分','water']],checkWordCard);
  // 第一题收起后直接请老师帮第三题，不能因为之前的定格拦住新题。
  await invite('49-6','detail');
  await show('49-6','detail',page.locator('#st-guide-full'));
  await show('49-6','sum',page.locator('#st-guide-other'));
  await dismiss();
  await resize(tablet);
  console.log(engine,'三篇课文、比喻换法、多音字选组和补写提示通过');

  await next(6);
  async function readTask(index, x, y, unit, name) {
    const at = () => point(index,x,y);
    await center((await at())[1]);
    assert.deepEqual(await read(async () => page.touchscreen.tap(...await at()),unit),[chapters[6].parts[unit]]);
    if (unit === 6) {
      await waitForSay('6.3');
      await shot('52-画家乡');
      await waitForSay('6.9');
      await shot('53-接着读');
    }
    const all = stage.locator('.bk-say [data-say^="' + unit + '.all."]');
    await all.waitFor({timeout:90000});
    assert.equal(await stage.locator('.bk-guide').count(),0);
    await shot(name);
    if (unit === 6) {
      const boundary = (await point(3,0,0))[1];
      const highlight = await all.boundingBox();
      assert.ok(highlight.y < boundary && highlight.y + highlight.height > boundary,'画家乡跨页仍是一题');
    }
  }
  await readTask(0,295,478,0,'50-识字加油站');
  await center((await point(0,365,567))[1]);
  const checkInk = await writeCell(0,365,567,'55.50-格2');
  await readTask(0,228,693,1,'50-颜色词');
  await readTask(1,454,121,2,'51-猜词义');
  await groups('51-1.1',[['流连忘返','linger'],['隐蔽','hide'],['烦恼','worry']]);
  await readTask(1,312,266,3,'51-像什么');
  await readTask(1,324,721,4,'51-日积月累');
  await readTask(2,316,205,5,'52-写话');
  await readTask(3,360,80,6,'53-从续行点读');
  await checkInk();
  assert.equal(await stage.locator('.bk-cells [data-cell]').count(),1);
  await center((await point(0,365,567))[1]);
  await shot('50-手写保留');
  console.log(engine,'园地七题点读、三组猜词、手写保留和跨页通过');
});
