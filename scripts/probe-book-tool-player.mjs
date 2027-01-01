#!/usr/bin/env node
/**
 * 只用合成帧和内存响应运行与家庭相同的 QuickJS、跟学插值和答卷滑杆。无需家庭服务、课本或会员密钥。
 * PLAYWRIGHT_CORE=<模块目录> node scripts/probe-book-tool-player.mjs [--browser chromium|webkit]
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';
import { programDefine } from './book-program-build.mjs';

const { values: { browser: engine } } = parseArgs({ options: { browser: { type: 'string', default: 'chromium' } } });
if (!process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine)) throw Error('需要 PLAYWRIGHT_CORE 和支持的浏览器');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const source = `({api, mode, params, state, event, seed}) => {
  if (api !== 2 || typeof Date !== 'undefined' || typeof Math.random !== 'undefined' || seed !== 17 || params.length !== 42) throw Error();
  const guide = mode === 'guide', x = event.type === 'change' ? Number(event.value) : event.type === 'click' ? 0 : state.x || 0;
  const angle = guide ? event.fraction * 60 - 30 : x * 30;
  const bar = ['g', {transform:'translate(20 30) rotate('+angle+' 100 100)'},
    ['line',{x1:100,y1:100,x2:100,y2:58,stroke:'#234567',strokeWidth:8}],
    ['text',{x:400,y:140},guide?event.beat+'/'+event.step:'x='+x]];
  return {state:{x},tree:guide?bar:['div',{},
    ['svg',{viewBox:'0 0 800 340'},bar],
    ['input',{type:'range',min:-1,max:1,step:.01,value:x,'aria-label':'移动',onChange:'move'}],
    ['button',{onClick:'reset'},'回正']]};
}`;
const treeSource = `({api, mode, part, picture, state, event}) => {
  if (api !== 2 || picture.tool.count !== 5 || typeof Date !== 'undefined') throw Error();
  if (mode === 'guide') {
    if (part || picture.graph.name !== 'sample' || picture.piece !== 3 || Object.keys(state).length) throw Error();
    return { state: { last: event.fraction }, tree: ['g', {},
      ['defs', {}, ['clipPath', { id: 'cover' }, ['rect', {x:5,y:5,width:600,height:300}]]],
      ['g', { clipPath: 'url(#cover)', transform:'translate(10 10)' },
       ['text', {x:150,y:25,fill:'#227700'},event.beat+'/'+event.step+'@'+event.fraction]]] };
  }
  if (!part || part.prompt !== 'test') throw Error();
  const x = event.type === 'change' ? Number(event.value) : event.type === 'click' ? 0 :
    event.type === 'keydown' ? 7 : event.type === 'pointerup' || event.type === 'pointermove' ? Math.round(event.x) :
    event.type === 'pointercancel' ? 1 : state.x || 0;
  return {state:{x}, tree:['div', {className:'bk-math-options',style:{width:'100%'}},
    ['svg',{viewBox:'0 0 800 320',style:{width:'50%', touchAction:'none'},'aria-label':'交互图',
       onPointerDown:'s',onPointerMove:'m',onPointerUp:'u',onPointerCancel:'c'},
      ['rect',{width:800,height:320,fill:'#f1f1f1'}],['text',{x:100,y:120},'v='+x]],
    ['input',{type:'range',min:0,max:800,value:x,'aria-label':'试做',onChange:'range'}],
    ['button',{onClick:'reset',onKeyDown:'key'},'复位'],
    ['select',{value:String(x===50?50:0),onChange:'pick'},['option',{value:0},'甲'],['option',{value:50},'乙']]]};
}`;
const lessonSource = `({picture,event}) => {
  if (event.type === 'open') return {state:{},tree:['span',{},'板书/'+picture.demo[0]]};
  if (event.type !== 'show') throw Error();
  const label = picture.kind ? [picture.kind,event.step,event.fraction,event.finished,(event.demo || []).join('')].join('/')
    : [picture.tool.kind,event.step,event.fraction].join('/');
  return {state:{},tree:['text',{x:50,y:60},label]};
}`;
const trialSource = `({picture,part,event,state,params}) => {
  if (!part || picture.tool.kind !== part.tool.kind || !part.blanks.length || params.length !== 42) throw Error();
  const n = (state.n || 0) + Number(event.type === 'click');
  return {state:{n},tree:['button',{onClick:'again'},'再试'+n]};
}`;
// 首帧和按下都正常，拖动时模拟解释器运行失败，避免依赖机器速度。
const interruptedTrial = `({event}) => {
  if (event.type === 'pointermove') throw Error();
  return {state:{},tree:['svg',{'aria-label':'拨一拨',width:100,height:100,onPointerDown:'start',onPointerMove:'move'},
    ['rect',{width:100,height:100,fill:'#123'}]]};
}`;
const sheetSource = `({blanks,ink,trial,event}) => {
  const pick = event?.type === 'click' ? Number(event.target.slice(4)) : 0;
  const selected = pick || ink[0]?.[0]?.[0]?.[0];
  return {v:1, state:{}, tree:{tag:'fragment', children:[
    ...(trial ? [{tag:'trial'}] : []),
    ...blanks[0].choices.map((label,i)=>({tag:'button',attrs:{'aria-pressed':selected===i+1},
      events:{click:'pick'+(i+1)},children:[label]}))]},
    ...(pick && {edits:[{cell:0,ink:[[[pick,0]]]}]})};
}`;
const { outputFiles } = await build({
  plugins: [{name: 'load-check', setup(b) {
    b.onLoad({ filter: /book-(?:instrument-paper|sheet-row)\.tsx$/ }, async ({path}) => ({
      loader: 'tsx', contents: await readFile(path, 'utf8') + '\n(globalThis.panels ??= []).push(' + JSON.stringify(path.split('/').at(-1)) + ')',
    }));
  }}],
  loader: { '.css': 'empty' },
  stdin: { resolveDir: process.cwd(), loader: 'jsx', contents: `
    import { useState } from 'react';
    import { usePaperModule } from './src/ui/stage/book-lesson-modules.ts';
    import { createRoot } from 'react-dom/client';
    import { bindBookActivities } from './src/schema/book-activity.ts';
    import { LessonGuide } from './src/ui/stage/book-lesson-entry.tsx';
    import { ExploreStart } from './src/ui/stage/book-explore-start.tsx';
    import { BookResources } from './src/ui/stage/book-resources.tsx';
    import { InstrumentHost } from './src/ui/stage/book-instrument.tsx';
    const root = createRoot(document.getElementById('app'));
    const spec = { api:2,id:'synthetic',slot:'main',modes:['guide','paper'],params:{length:42},stateVersion:1 };
    const treeSpec = {...spec, id:'tree-synthetic',slot:'frame'};
    const picture = {tool:{count:5},graph:{name:'sample'},piece:3};
    const part = {tool:{kind:'instrument',ref:treeSpec},prompt:'test',sheet:{v:1,params:{tool:picture.tool}}};
    const noop = () => {};
    const voice = { subscribe: () => noop, isPaused: () => false, prepare: noop, pause: noop, stop: noop, unlock: noop,
      after(ms,done){ done(); return noop; }, speak: async () => {} };
    window.lesson = (withTool, route) => {
      const ref = {...treeSpec, id:'lesson-synthetic', modes:['guide']};
      const picture = {kind:'objects',item:'fish',groups:2,each:2,unit:'条'};
      const done = {caption:'结束', speech:'再看一遍', phase:'show', demo:['已完成']};
      const entry = (action, end = done, views) => ({
        kind:'lesson', title:'合成试题', stage:{picture,views,...(withTool && {instrument:ref}),
          beats: action ? [{step:0, action:{gesture:'tap',from:[200,160]}},{step:1}] : [{step:1}]},
        frames:action ? [{caption:'开始', speech:'请点这里', phase:'show'},end] : [end],
      });
      const starts = route ? [15,16,17] : [15,16];
      const views = route === 'restore' ? [{notes:'notes'}, {board:'board'}] : [];
      const script = {entries:route ? starts.map((n,i) =>
        entry(n === 17, {...done,demo:['第'+n+'问']},views[i])) : [entry(false),entry(true)]};
      const plan = {layout:'objects',starts,heading:'图示',groups:[]};
      bindBookActivities(()=>({trial:plan}));
      function Follow() {
        const [start, set] = useState(!route ? 16 : route === 'chain' ? 15 : 17);
        return <LessonGuide voice={voice} zone="trial" start={start} past={route === 'direct' ? [] : starts.filter(n=>n<start)}
          script={script} onNext={set} onClose={()=>{if (withTool) throw Error('意外收起'); window.missingGuideClosed = true;}}
          onReview={noop} onProgress={noop}/>;
      }
      window.showEdition = generation => root.render(
        <BookResources query={'b=sample&generation='+generation+'&page=8&id=trial'}><Follow/></BookResources>);
      window.showEdition('rev');
    };
    const choice = {kind:'choice',label:'选一项',choices:['左','右']};
    const rows = [false,true,false,true,true].map((trial,i)=>({
      prompt:'练习'+i, lines:1, tool:{kind:'instrument',ref:trial?treeSpec:{...treeSpec,modes:['guide']}},
      blanks:i?[choice]:[], sheet:{v:1,params:{},...(i && {id:'sheet-test'})},
    }));
    const plan = {layout:'mathLesson',parts:rows,starts:[17,18,19,20,21],groups:[['a'],['b'],['c'],['d']],page:9};
    function Mixed() {
      const module = usePaperModule(plan);
      const [ink,set] = useState({});
      window.answers = ink;
      return module && <module.MathLessonPaper plan={plan} zone="9-1" groups={plan.groups} disabled={false}
        at={id=>ink[id]??[]} change={(id,data)=>set(prev=>({...prev,[id]:data}))}/>;
    }
    window.mixed = () => root.render(<BookResources query="b=sample&generation=rev&page=9&id=mixed"><Mixed/></BookResources>);
    window.explore = () => root.render(<BookResources query="b=sample&generation=rev&page=8&id=clock">
      <ExploreStart zone="clock" start={0} trial="trial-clock" voice={{...voice,peek:noop}} draft={{}} change={noop}
        plan={{badge:'1',starts:[0],parts:[{prompt:'一时等于几分？',tool:{kind:'clock'}}]}} peek="看看分针"
        onProgress={noop} onClose={()=>root.render(null)} onWrite={()=>root.render('开始作答')}/>
    </BookResources>);
    window.events = [];
    const running = new Set(), terminate = Worker.prototype.terminate;
    window.guideCount = () => running.size;
    Worker.prototype.terminate = function () { running.delete(this); return terminate.call(this); };
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data) { events.push(data.input.event?.type);
      if (data.input.mode === 'guide' && data.input.picture?.kind === 'objects') {
        running.add(this);
        window.guidePeak = Math.max(window.guidePeak || 0, running.size);
      }
      if (data.input.picture?.kind === 'objects' && data.input.event?.finished) window.finished = true;
      return send.call(this,data); };
    window.openTool = (mode, start = 3, fraction = 0, step = 2) => {
      const tool = <InstrumentHost spec={start >= 12 ? treeSpec : spec}
        picture={mode === 'guide' ? picture : undefined}
        part={mode === 'paper' ? part : undefined} mode={mode} start={start} fraction={fraction} step={step} beat={step+1}/>;
      root.render(<BookResources query="b=sample&generation=rev&page=7&id=exercise">
        {mode === 'guide' ? <svg viewBox="0 0 800 340">{tool}</svg> : mode ? tool : null}
      </BookResources>);
    };
  ` },
  define: await programDefine(), jsx: 'automatic', bundle: true, minify: true, write: false,
});
const executablePath = engine === 'chromium' ? process.env.CHROME_BIN : process.env.WEBKIT_BIN;
const browser = await playwright[engine].launch({ executablePath, args: engine === 'chromium' ? ['--use-mock-keychain'] : [] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 740 } });
  const calls = [], failures = [], reports = [];
  let sent = 0;
  page.on('pageerror', e => failures.push(e.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url()), q = url.searchParams;
    if (url.protocol === 'blob:') return route.continue(); // WebKit 也拦截本机 Worker。
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<div id="app"></div>' });
    if (url.pathname === '/api/kid/textbook/program-failure') {
      reports.push(route.request().postDataJSON());
      return route.fulfill({ json: {} });
    }
    if (url.pathname !== '/api/kid/textbook/tool') return route.abort();
    calls.push(Object.fromEntries(q));
    const starts = q.get('starts')?.split(',').map(Number);
    const n = starts?.[0] ?? Number(q.get('start'));
    if (n === 7 || (q.get('generation') === 'rev2' && q.get('slot') === 'notes')) return route.fulfill({ status: 403 });
    const code = q.get('id') === 'clock' ? interruptedTrial :
      q.get('mode') === 'answer' ? sheetSource : n >= 18 ? trialSource : n >= 15 ? lessonSource : n === 14 ? '()=>({state:{},tree:["img",{src:"https://example.test"}]})' :
      n >= 12 ? treeSource : n === 8 ? '()=>({state:{},shapes:[{kind:"html"}]})' : n === 9 ? '()=>{for(;;){}}' : source;
    const sha256 = createHash('sha256').update(code).digest('hex');
    const json = { sha256, bytes: Buffer.byteLength(code), ...(starts
      ? { grants: starts.map(start => ({ start, programTicket: 'ticket-' + start })) }
      : { programTicket: 'ticket-' + n }) };
    if (sha256 !== q.get('known')) { sent++; json.source = code; }
    return route.fulfill({ json });
  });
  await page.goto('https://tools.test/');
  await page.addScriptTag({ content: outputFiles[0].text });
  const open = (...args) => page.evaluate(args => window.openTool(...args), args);
  const angle = value => page.waitForFunction(v =>
    document.querySelector('[data-instrument-art] g, [data-instrument-trial] g')?.getAttribute('transform') === 'translate(20 30) rotate(' + v + ' 100 100)', value);
  const art = page.locator('[data-instrument-art]');
  const events = () => page.evaluate(() => window.events);
  assert.equal(calls.length, 0);
  await open('guide');
  await angle(-30);
  await open('guide', 3, .75);
  await angle(15);
  await open('guide', 3, .25);
  await angle(-15);
  assert.deepEqual(await events(), ['show','show','show']);
  await open('guide', 3, 0, 4);
  await page.getByText('5/4').waitFor();
  await open('paper', 6);
  await angle(0);
  const slider = page.getByRole('slider', { name: '移动' });
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForFunction(() => Number(document.querySelector('text').textContent.slice(2)) > .4);
  assert.equal((await events()).at(-1), 'change');
  await page.getByRole('button', { name: '回正' }).click();
  await angle(0);
  assert.equal((await events()).at(-1), 'click');
  await slider.press('ArrowRight');
  await angle(.3);
  assert.equal((await events()).at(-1), 'change');
  const beforeFailures = (await events()).length;
  assert.equal(sent, 1);
  assert.deepEqual(calls.map(x => [x.slot, x.mode, x.start, !!x.known]), [['main', 'guide', '3', false], ['main', 'paper', '6', true]]);
  await open('paper', 7);
  await page.locator('[data-paper-nav]').waitFor({ state: 'detached' });
  assert.equal(await art.count(), 0);
  await Promise.all([page.waitForRequest('**/program-failure'), open('paper', 8)]);
  // 非法画面只报一次。执行超时的空首帧允许补开一次，两次都不能留下试做入口。
  assert.deepEqual((await events()).slice(beforeFailures), ['open']);
  await open('paper', 9);
  await page.waitForFunction(n => events.length === n + 3 && !document.querySelector('[data-paper-nav]'), beforeFailures);
  assert.deepEqual((await events()).slice(beforeFailures), ['open', 'open', 'open']);
  await open('paper', 6);
  await angle(0);
  await open(null);
  await page.locator('[data-instrument-trial]').waitFor({ state: 'detached' });
  await open('guide', 12, .5);
  await page.getByText('3/2@0.5').waitFor();
  const clipId = await art.locator('clipPath').getAttribute('id');
  assert.notEqual(clipId, 'cover');
  assert.equal(await art.locator('[clip-path]').getAttribute('clip-path'), 'url(#' + clipId + ')');
  await open('guide', 12, .25);
  await page.getByText('3/2@0.25').waitFor();
  await open('guide', 12, 0, 5);
  await page.getByText('6/5@0').waitFor();
  await open('paper', 13);
  const text = page.locator('[data-instrument-trial] text');
  const value = x => page.waitForFunction(n => document.querySelector('[data-instrument-trial] text')?.textContent === 'v='+n, x);
  await value(0);
  await page.getByRole('slider').press('ArrowRight');
  await value(1);
  await page.locator('select').selectOption('50');
  await value(50);
  const reset = page.getByRole('button', { name: '复位' });
  await reset.press('ArrowRight');
  await value(7);
  await reset.click();
  await value(0);
  const plot = await page.locator('[data-instrument-trial] svg').boundingBox();
  const drag = t => page.mouse.move(plot.x + plot.width*t, plot.y + plot.height/2);
  await drag(.1);
  await page.mouse.down();
  await drag(.75);
  await page.waitForFunction(() => Number(document.querySelector('[data-instrument-trial] text').textContent.slice(2)) > 550);
  await drag(.25);
  await page.mouse.up();
  await page.waitForFunction(() => events.at(-1) === 'pointerup' &&
    Math.abs(Number(document.querySelector('[data-instrument-trial] text').textContent.slice(2)) - 200) < 4);
  await page.mouse.down();
  await drag(.9);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await value(1);
  await page.mouse.up();
  assert.equal(await text.textContent(), 'v=1');
  assert.deepEqual(calls.slice(-2).map(x => [x.mode, x.slot, !!x.known]), [['guide','frame',false],['paper','frame',true]]);
  await Promise.all([page.waitForRequest('**/program-failure'), open('paper', 14)]);
  await text.waitFor({state:'detached'});
  assert.deepEqual(reports, [{ ticket: 'ticket-8' }, { ticket: 'ticket-14' }]);
  const lesson = withTool => page.evaluate(flag => window.lesson(flag), withTool);
  await lesson(true);
  await page.getByText('objects/0/-1/false/').waitFor();
  await page.locator('.bk-roll-past').getByText('objects/1/-1/false/已完成').waitFor();
  await page.getByRole('button', { name: '请点这里' }).press('Enter');
  await page.locator('.bk-roll-current').getByText('objects/1/-1/false/已完成').waitFor();
  assert.equal(await page.evaluate(() => window.finished), true);
  // 连续三问的历史图来自先前已核验的末帧。单独点末问不借用上一轮，直接预览才逐张补画。
  const follow = async route => {
    const from = calls.length;
    await page.evaluate(route => { window.guidePeak = 0; window.lesson(true, route); }, route);
    if (route === 'chain') for (const at of [15, 16]) {
      const button = page.locator('.bk-lesson-guide[data-start="' + at + '"]').getByRole('button', { name: '下一问' });
      await button.waitFor();
      assert.deepEqual(calls.slice(from).map(r => +r.start), at === 15 ? [15] : [15, 16], '按下一问前保留示范，不取后面的教具');
      await button.click();
    }
    await page.locator('.bk-roll-current[data-start="17"]').getByRole('button', { name: '请点这里' }).waitFor();
    return () => calls.slice(from).map(r => [r.start, r.slot]);
  };
  const past = page.locator('.bk-roll-past');
  const chain = await follow('chain');
  assert.deepEqual(chain(), [['15','frame'],['16','frame'],['17','frame']]);
  assert.equal(await page.evaluate(() => window.guidePeak), 1);
  assert.deepEqual(await past.locator('[data-instrument-art]').allTextContents(),
    ['objects/1/-1/false/第15问', 'objects/1/-1/false/第16问']);
  const direct = await follow('direct');
  assert.deepEqual(direct(), [['17','frame']]);
  assert.equal(await past.count(), 0);
  const restore = await follow('restore');
  await past.getByText('板书/第16问').waitFor();
  const restored = [['17','frame'],['15','frame'],['15','notes'],['16','board']];
  assert.deepEqual(restore(), restored);
  assert.deepEqual(await page.evaluate(() => [window.guidePeak, window.guideCount()]), [2, 1]);
  await past.getByText('objects/1/1/true/第15问').waitFor();
  await past.getByText('板书/第15问').waitFor();
  // 同题换代再核验每份画面。侧注被撤权时既不能展示上一代的图，也不能堵住下一项。
  const edition = calls.length;
  await Promise.all([page.waitForRequest(r => new URL(r.url()).searchParams.get('generation') === 'rev2'),
    page.evaluate(() => window.showEdition('rev2'))]);
  await past.getByText('板书/第16问').waitFor();
  assert.deepEqual(calls.slice(edition).map(r => [r.start, r.slot]), restored);
  assert.equal(await past.getByText('板书/第15问').count(), 0);
  await page.getByRole('button', { name: '请点这里' }).press('Enter');
  await page.locator('.bk-roll-current').getByText('objects/1/-1/false/第17问').waitFor();
  await page.evaluate(() => window.mixed());
  await page.waitForFunction(() => document.querySelectorAll('[data-sheet-ready]').length === 4 &&
    document.querySelectorAll('[data-instrument-trial] button').length === 3);
  assert.equal(await page.evaluate(() => window.guideCount()), 0);
  const row = i => page.locator('[data-group="'+i+'"]');
  await row(0).getByRole('button', {name:'左'}).click();
  await row(1).getByRole('button', {name:'右'}).click();
  await row(1).locator('[aria-pressed="true"]').waitFor();
  await row(0).getByRole('button', {name:'再试0'}).click();
  await row(0).getByText('再试1').waitFor();
  assert.deepEqual(await page.evaluate(() => window.answers), { a:[[[1,0]]], b:[[[2,0]]] });
  assert.equal(await row(2).getByText('再试0').count(), 1);
  const requests = mode => calls.filter(x => x.id === 'mixed' && x.mode === mode);
  assert.deepEqual(requests('answer').map(x => x.starts), ['18,19,20,21']);
  assert.deepEqual(requests('paper').flatMap(x => (x.starts || x.start).split(',')).sort(), ['18','20','21']);
  assert.deepEqual(await page.evaluate(() => window.panels.splice(0).sort()), ['book-instrument-paper.tsx','book-sheet-row.tsx']);
  const oldCount = calls.length;
  await lesson(false);
  await page.waitForFunction(() => window.missingGuideClosed);
  assert.equal(calls.length, oldCount);
  assert.equal(await art.count(), 0);
  assert.deepEqual(await page.evaluate(() => window.panels), []);
  await page.evaluate(() => window.explore());
  const dial = page.getByLabel('拨一拨');
  await dial.hover();
  await page.mouse.down();
  await page.mouse.move(0, 0);
  await dial.waitFor({ state:'detached' });
  await page.mouse.up();
  assert.deepEqual((await events()).slice(-3), ['open','pointerdown','pointermove']);
  await page.getByText('一时等于几分？').waitFor();
  await page.getByRole('button', { name:'给点提示' }).click();
  await page.getByText('看看分针').waitFor();
  await page.getByRole('button', { name:'我来写' }).click();
  await page.getByText('开始作答').waitFor();
  assert.deepEqual(failures, []);
  console.log(engine, '随书教具跟学、回拖、试做、点选、回看、随书答卷与试做隔离、按需加载、复用、撤权、非法帧和超时通过');
} finally {
  await browser.close();
}
