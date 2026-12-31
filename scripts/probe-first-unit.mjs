/**
 * 只读相邻仓的真实首单元和 PDF，逐册在没配 AI 的临时家庭验证孩子操作、换课、服务端进度。
 * 先构建舞台，设置 PLAYWRIGHT_CORE，Chrome 可指定 CHROME_BIN。
 * node scripts/probe-first-unit.mjs [--webkit] [--only 二上,二下] [--out 截图目录]
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildGuideUnit, combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { firstUnits } from '../src/runtime/journal/first-unit-lessons.ts';
import { firstUnitSummary } from '../src/runtime/journal/first-unit.ts';
import { pageScenes, proseSteps, walkZones } from '../src/schema/index.ts';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';
import { sceneService } from './_scene-service.mjs';

const { values: { webkit, only, out } } = parseArgs({ options: {
  webkit:{ type:'boolean' }, only:{ type:'string' }, out:{ type:'string' },
} });
const engine = webkit ? 'webkit' : 'chromium';
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE,'package.json'))('playwright-core');
const project = fileURLToPath(new URL('../../', import.meta.url));
const books = join(project, 'cotutor-textbook');
const guides = resolve(process.env.COTUTOR_GUIDES ?? join(project, 'cotutor-textbook-guides'));
const json = f => JSON.parse(readFileSync(f, 'utf8'));
const wide = { width:1133, height:744 }, tall = { width:744, height:1133 };
if (out) mkdirSync(out, { recursive:true });

// 二下从合篇总课进入真实口头题，走完划读。在无通话时仍可回课本和主动试做。
async function follow(page, pack, shot) {
  let question;
  for (const p of pack.content.pages) walkZones(p.zones, z => {
    if (!question && z.prose?.task.kind === 'oral') question = z;
  });
  const stage = page.frameLocator('#st-frame');
  const mark = stage.locator('.bk-prose-marks[data-zone="' + question.id + '"] .bk-prose-entry');
  await mark.waitFor({ state:'attached' });
  const rect = await mark.boundingBox();
  await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:rect.y - 260 });
  await page.waitForTimeout(450);
  await mark.tap();
  const guide = stage.locator('.bk-prose');
  const steps = proseSteps(question.prose);
  for (const [i, step] of steps.entries()) {
    assert.equal(step.do, 'read');
    const current = stage.locator('.bk-prose[data-step="' + step.id + '"]');
    const points = await current.locator('.bk-roll-current .bk-prose-cue > path').first().evaluate(el => {
      const off = window.frameElement.getBoundingClientRect(), m = el.getScreenCTM();
      return Array.from({ length:25 }, (_, i) => {
        const p = el.getPointAtLength(el.getTotalLength() * i / 24).matrixTransform(m);
        return [off.x+p.x, off.y+p.y];
      });
    });
    await page.mouse.move(...points[0]);
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...p);
    await page.mouse.up();
    if (i + 1 < steps.length) {
      const more = guide.getByRole('button', { name:'继续' });
      await more.or(stage.locator('.bk-prose[data-step="' + steps[i+1].id + '"]')).first().waitFor();
      if (await more.isVisible()) await more.tap();
      await page.waitForTimeout(420);
    }
  }
  const action = guide.getByRole('button', { name:'自己试一试' });
  await action.waitFor();
  assert.ok(await guide.getByRole('button', { name:'回课本' }).isVisible());
  await shot('跟学结束');
  const [opened] = await Promise.all([page.waitForResponse(r => r.url().includes('/textbook/first-unit?') && r.request().postDataJSON().op === 'open'), action.tap()]);
  return opened.json();
}

async function check(browser, u) {
  const pdf = json(join(books, 'books.json')).find(b => b.sha256 === u.source);
  const dir = join(guides, 'books', pdf.key, u.source), book = json(join(dir, 'book.json'));
  const units = await Promise.all(book.units.map(unit => buildGuideUnit(join(dir, 'units', unit.id))));
  const pack = combineGuideUnits(units, u.source, units[0].content.extractor, book.revision);
  const { entry, parts } = u.lessons[0];
  const start = u.term === '二下' ? entry : parts?.[0] ?? entry;
  const row = units[0].content.pages.flatMap(pageScenes).find(s => s.entry === (parts?.[0] ?? entry));
  const canvas = join(guides, '.local/first-unit-scenes', u.source, row.entry + '.canvas.json');
  const media = new Map(existsSync(canvas) ? [[row.design.renderer, canvas]] : []);
  const service = await sceneService(probeDir('cotutor-unit-'), join(books, pdf.file), JSON.stringify(pack), media, { selfStudy:true });
  const summary = () => firstUnitSummary(service.ws.root, u.source);
  const page = await browser.newPage({ viewport:tall, hasTouch:true, isMobile:true, serviceWorkers:'block' });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('websocket', s => errors.push(s.url()));
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => { window.usedMic = true; throw Error('自学不需要麦克风'); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() { this.muted = true; return play.call(this); };
  });
  const shot = async name => { if (out) await page.screenshot({ path:join(out, [engine,u.term,name].join('-') + '.png') }); };
  const dialog = page.locator('#unit-game[open]'), entryButton = page.locator('#st-unit');
  const submit = dialog.locator('#ug-submit'), cards = dialog.locator('#ug-cards button'), targets = dialog.locator('#ug-targets button');
  const response = op => page.waitForResponse(r => r.url().includes('/textbook/first-unit?') && r.request().postDataJSON().op === op);
  const open = async button => {
    const [r] = await Promise.all([response('open'), button.tap()]);
    assert.equal(r.status(), 200);
    const body = await r.json();
    assert.doesNotMatch(JSON.stringify(body), /"answer"|"hint"|"ask"|"recall"/);
    await dialog.waitFor();
    return body;
  };
  try {
    await rememberBook(service.ws, basename(pdf.file), start.split('@')[0], new Date(), [0,0,1000,1350], start, u.source);
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first().tap();
    await entryButton.waitFor();
    assert.equal((await summary()).lessons[0].last, undefined);
    // 本地有原页素材时也走一遍动景。没有素材时仍能直接挑战。
    if (media.size) {
      await page.locator('#st-motion').waitFor();
      const [view] = await Promise.all([response('view'), page.locator('#st-motion').tap()]);
      assert.ok(view.ok() && (await summary()).lessons[0].viewed);
      await page.locator('#st-motion').tap();
    }
    let body;
    if (u.term === '二下') {
      body = await follow(page, pack, shot);
      await dialog.waitFor();
      assert.equal((await summary()).lessons[0].guided, 1);
    } else body = await open(entryButton);
    assert.equal((await summary()).challenge.status, 'new');
    const act = async (deal, i) => {
      const { game } = deal;
      if (game.kind === 'order') await cards.nth(game.cards.findIndex(c => c.id === u.game.answer[i])).tap();
      else {
        const index = u.game.cards.findIndex(c => c.id === game.cards[i].id);
        await cards.nth(i).tap();
        await targets.nth(game.targets.indexOf(u.game.answer[index])).tap();
      }
    };
    const [saved] = await Promise.all([response('save'), act(body, 0)]);
    assert.ok(saved.ok());
    await dialog.locator('#ug-back').tap();
    const again = await open(entryButton);
    assert.equal(again.deal, body.deal);
    assert.equal(again.saved.filter(Boolean).length, 1);
    assert.equal((await summary()).challenge.status, 'started');
    await page.setViewportSize(wide);
    await shot('接着做');
    await page.setViewportSize(tall);
    // 二上把最后两幅倒过来，线索只在整组提交后出现。改回去也仍是借过提示的一轮。
    const useHint = u.term === '二上';
    const end = u.game.cards.length;
    for (let i = 1; i < (useHint ? end - 2 : end); i++) await act(again, i);
    if (useHint) {
      await act(again, end - 1);
      await act(again, end - 2);
      await submit.tap();
      await dialog.getByText(u.game.hint).waitFor();
      await shot('提示');
      assert.equal((await summary()).challenge.status, 'started');
      await dialog.locator('#ug-undo').tap();
      await dialog.locator('#ug-undo').tap();
      await act(again, end - 2);
      await act(again, end - 1);
    }
    const [checked] = await Promise.all([response('check'), submit.tap()]);
    assert.deepEqual(await checked.json(), { state:'done' });
    await dialog.getByText(/下一课/).waitFor();
    assert.equal((await summary()).challenge.status, useHint ? 'assisted' : 'independent');
    await shot('完成');
    const replay = await open(dialog.locator('#ug-undo'));
    assert.notEqual(replay.deal, body.deal);
    assert.deepEqual(replay.saved, []);
    for (let i = 0; i < u.game.cards.length; i++) await act(replay, i);
    await submit.tap();
    await dialog.getByText(/下一课/).tap();
    await page.locator('#st-ttl').filter({ hasText:u.lessons[1].entry.split('@')[0] }).waitFor();
    assert.equal((await summary()).challenge.status, 'independent');
    assert.equal(await dialog.count(), 0);
    assert.ok(!await entryButton.isVisible());
    assert.equal(await page.evaluate(() => !!window.usedMic), false);
    assert.deepEqual(errors, []);
    console.log(engine, u.term, u.game.title, '通过');
  } catch (err) {
    await shot('失败');
    console.error(u.term, errors);
    throw err;
  } finally {
    await page.close();
    await service.close();
  }
}

const browser = await playwright[engine].launch(webkit ? {} : { executablePath:process.env.CHROME_BIN, args:QUIET_ARGS });
try {
  const list = firstUnits.filter(u => !only || only.split(',').includes(u.term));
  assert.ok(list.length);
  for (const unit of list) await check(browser, unit);
} finally { await browser.close(); }
