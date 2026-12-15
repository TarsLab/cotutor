#!/usr/bin/env node
/**
 * 统编语文二上第五单元。核对同页复述换法再问仿说、两位编号的猜读提示和试读纸条，检查手机窄行选组。
 * COTUTOR_PROBE_SOUND=0 PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-unit5.mjs --pdf <原件> [--browser webkit|chromium] [--out <截图目录>]
 */
import assert from 'node:assert/strict';
import { probeUnit } from './_book-unit.mjs';

const chapters = [
  { title:'坐井观天', parts:[1,3,2,5,5,4,6,6,0], guides:['55-4'] },
  { title:'寒号鸟', parts:[1,8,3,14,6,9,9,7,9,5,0,0], guides:['59-4','59-5'] },
  { title:'我要的是葫芦', parts:[1,8,9,10,4,0], guides:['62-4'] },
  { title:'语文园地五', parts:[18,23,10,11,4,6,15,9,16], guides:['63-3.1','64-1.2'] },
];
const transcript = '第三题左边那组，热得直冒汗，给点提示就停。';

await probeUnit('第五单元', chapters, transcript, async ({
  engine, page, stage, next, read, readStory, entry, show, invite, dismiss,
  point, center, resize, tablet, phone, writeCell, shot,
}) => {
  const other = page.locator('#st-guide-other'), full = page.locator('#st-guide-full');
  async function checkWordCard({ guide, method, i, step }) {
    // 三倍速下单个词可能很快过去。在两词并排比较时核音，到试读时只能留下汉字。
    if (!step.paper && step.sounds?.length !== 2) return;
    const sounds = guide.locator('.bk-guide-sounds tspan');
    assert.deepEqual(await sounds.allTextContents(),(step.sounds ?? []).map(([,sound]) => sound));
    if (step.paper) assert.equal(await guide.locator('.bk-guide-paper').textContent(),step.paper);
    if (step.sounds?.length === 2) await shot(method + '-拼音' + i);
  }
  async function groups(id, options, count = options.length) {
    for (const [topic, method] of options) {
      await (await entry(id)).tap();
      const group = stage.getByRole('button',{name:topic,exact:true});
      await group.waitFor();
      const buttons = stage.locator('.bk-guide-topic');
      assert.equal(await buttons.count(),count);
      if (topic === options[0][0]) {
        await shot(id + '-选组');
        // 窄行照书上行距排，框不能压到另一行。按中心点要能选到原组。
        const boxes = await buttons.evaluateAll(nodes => nodes.map(el => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return { l:r.left, t:r.top, r:r.right, b:r.bottom, hit:hit === el };
        }));
        for (const [i,a] of boxes.entries()) {
          assert.ok(a.hit, id + ' 挡住了第 ' + (i+1) + ' 组');
          for (const b of boxes.slice(i+1)) {
            assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, JSON.stringify({id,a,b}));
          }
        }
      }
      await show(id,method,group,'part',id === '63-3.1' ? checkWordCard : undefined);
      assert.equal(await other.isVisible(),method === 'travel','换法只能在同组内');
      await dismiss();
    }
  }

  await readStory();
  await resize(phone);
  await groups('55-4',[['还用飞那么远吗','frog'],['天无边无际','wide'],['跳出井来看一看','invite']]);
  await resize(tablet);
  await next(1);
  await readStory();
  await show('59-4','time',await entry('59-4'));
  await show('59-4','pair',other);
  await dismiss();
  // 第二题收起后按第三题的第一种讲法播两步。接着看完整示范，不得带入第二题的备选。
  await invite('59-5','action');
  await show('59-5','action',full);
  await dismiss();
  await groups('59-5',[['得像','compare']],2);
  await next(2);
  await readStory();
  await groups('62-4',[['有几个虫子','fear'],['叶子上的虫','treat']]);
  console.log(engine,'三篇课文、对话三句、复述后跨题邀请和语气对读通过');

  await next(3);
  async function readTask(index, x, y, unit, name) {
    const at = () => point(index,x,y);
    await center((await at())[1]);
    assert.deepEqual(await read(async () => page.touchscreen.tap(...await at()),unit),[chapters[3].parts[unit]]);
    await stage.locator('.bk-say [data-say^="' + unit + '.all."]').waitFor({timeout:45000});
    assert.equal(await stage.locator('.bk-guide').count(),0);
    await shot(name);
  }
  await readTask(0,345,240,0,'63-识字加油站');
  await readTask(0,225,751,1,'63-加点字');
  await resize(phone);
  await groups('63-3.1',[
    ['口号和号叫','slogan'],['每当和当作','when'],['种子和种地','plant'],['好人和好客','like'],['分别和水分','share'],
    ['全都和首都','capital'],['教师和教书','teach'],['没有和沉没','sink'],['干枯和干活','dry'],['银行和飞行','travel'],
  ]);
  await invite('63-3.1','clues','银行这一组我想先猜意思。');
  assert.equal(await stage.locator('.bk-guide-sounds, .bk-guide-paper').count(),0);
  await show('63-3.1','clues',full,'part',checkWordCard);
  await dismiss();
  await resize(tablet);
  console.log(engine,'多音字十组、拼音、纸条和第十一法提示通过');

  await readTask(1,202,117,2,'64-猜词');
  await readTask(1,392,474,3,'64-括号');
  await readTask(1,703,744,4,'64-书写提示');
  await center((await point(1,428,663))[1]);
  const checkInk = await writeCell(1,428,663,'69.64-格6');
  await resize(phone);
  await groups('64-1.2',[['天空和气球','sky'],['池塘和荷花','pond']]);
  await resize(tablet);
  await checkInk();
  assert.equal(await stage.locator('.bk-cells [data-cell]').count(),1);
  await center((await point(1,428,663))[1]);
  await shot('64-笔迹保留');
  await readTask(2,325,160,5,'65-日积月累');
  await readTask(2,460,417,6,'65-换值日');
  await readTask(2,398,732,7,'65-借书');
  await readTask(3,353,256,8,'66-刻舟求剑');
  console.log(engine,'园地九题点读、两组填词和手写保留通过');
});
