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
const source = `({mode, params, state, event, seed}) => {
  if (typeof Date !== 'undefined' || typeof Math.random !== 'undefined' || seed !== 17 || params.length !== 42) throw Error();
  const guide = mode === 'guide', x = event.type === 'commit' ? event.value : event.type === 'tap' ? 0 : state.x || 0;
  return {
    state: {x},
    shapes: [
      {kind:'path', d:'M0 200H800', stroke:'#204860'},
      {kind:'group', transform:[{kind:'translate',x:20,y:30},
          {kind:'rotate',cx:100,cy:100,angle:{input:guide?'fraction':'move',from:-30,to:30}}],
        shapes:[{kind:'line',from:[100,100],to:[100,58],stroke:'#234567',width:8},
          {kind:'circle',cx:100,cy:58,r:5,fill:'#cc3300'}]},
      {kind:'text',x:400,y:140,text:guide?event.beat+'/'+event.step:'x='+x}
    ],
    controls: guide ? [] : [{kind:'slider',min:-1,max:1,step:.01,value:x,id:'move',label:'移动'},
      {kind:'button',label:'回正',id:'reset'}]
  };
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
const { outputFiles } = await build({
  plugins: [{name: 'load-check', setup(b) {
    b.onLoad({ filter: /(?:book-(?:instrument-paper|lesson-picture|sheet-row)|legacy-math\/(?:lesson-picture|paper|controls\/\w+))\.tsx$/ }, async ({path}) => ({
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
    import { BookResources } from './src/ui/stage/book-resources.tsx';
    import { InstrumentHost } from './src/ui/stage/book-instrument.tsx';
    const root = createRoot(document.getElementById('app'));
    const spec = { api:1,id:'synthetic',slot:'main',modes:['guide','paper'],params:{length:42},stateVersion:1 };
    const treeSpec = {...spec, api:2,id:'tree-synthetic',slot:'frame'};
    const picture = {tool:{count:5},graph:{name:'sample'},piece:3};
    const part = {tool:picture.tool,prompt:'test'};
    const noop = () => {};
    const voice = { subscribe: () => noop, isPaused: () => false, prepare: noop, pause: noop, stop: noop, unlock: noop,
      after(ms,done){ done(); return noop; }, speak: async () => {} };
    window.lesson = (kind, legacy = false) => {
      const ref = {...treeSpec, id:'lesson-synthetic', modes:['guide']};
      const ordinary = kind === 'objects';
      const tool = kind === 'studyMap' ? {kind,topic:'月',rows:[{name:'日'}]} :
        kind === 'dayClock' ? {kind,view:{mode:'span',task:'作息'}} : {kind,view:{mode:'arrange',tryYear:'今年'}};
      const picture = ordinary ? {kind,item:'fish',groups:2,each:2,unit:'条'} : {kind:'mathLesson',tool,instrument:ref};
      const done = {caption:'结束', speech:'再看一遍', phase:'show', demo:['已完成']};
      const start = ordinary ? 16 : 17;
      const entry = action => ({
        kind:'lesson', title:'合成试题', stage:{picture,...(ordinary && !legacy && {instrument:ref}),
          beats: action ? [{step:0, action:{gesture:'tap',from:[200,160]}},{step:1}] : [{step:1}]},
        frames:action ? [{caption:'开始', speech:'请点这里', phase:'show'},done] : [done],
      });
      const script = {entries:ordinary ? [entry(false),entry(true)] : [entry(false)]};
      const plan = {layout:ordinary?'objects':'mathLesson',starts:ordinary?[15,start]:[start],
        parts:[{tool,instrument:ref,blanks:[]}], heading:'图示',groups:[]};
      bindBookActivities(()=>({trial:plan}));
      root.render(<BookResources query="b=sample&generation=rev&page=8&id=trial">
        <LessonGuide key={kind+legacy} voice={voice} zone="trial" start={start} past={ordinary?[15]:[]}
          script={script} onClose={()=>{throw Error('意外收起')}} onReview={noop} onProgress={noop}/>
      </BookResources>);
    };
    const choice = {kind:'choice',label:'选一项',choices:['左','右']};
    const rows = [
      {tool:{kind:'tiles'},instrument:{...treeSpec,modes:['guide']},blanks:[]},
      {tool:{kind:'stickTriangle'},instrument:treeSpec,blanks:[choice]},
      {tool:{kind:'tiles'},instrument:{...treeSpec,modes:['guide']},blanks:[{...choice,many:true}]},
      {tool:{kind:'instrument',ref:treeSpec},blanks:[choice]},
      {tool:{kind:'decimalShift'},instrument:treeSpec,blanks:[{kind:'decimalKeys',mode:'原样',label:'填数'}]},
    ];
    const plan = {layout:'mathLesson',parts:rows.map((r,i)=>({...r,prompt:'练习'+i})),starts:[17,18,19,20,21]};
    function Mixed() {
      const module = usePaperModule(plan);
      const [ink,set] = useState({});
      window.answers = ink;
      return module && <module.MathLessonPaper plan={plan} zone="9-1" groups={[[1],[2],[3],[4]]} disabled={false}
        at={id=>ink[id]??[]} change={(id,data)=>set({...ink,[id]:data})}/>;
    }
    window.mixed = () => root.render(<BookResources query="b=sample&generation=rev&page=9&id=mixed"><Mixed/></BookResources>);
    // 模拟带普通选项的混排卷。在另一卷追加分数上下格时只需再取一件能力。
    const calc = { tool:{kind:'tiles'}, prompt:'输入', blanks:[{kind:'longDigits',label:'长数'}] };
    const ratio = { tool:{kind:'fraction',asks:['top','bottom']}, prompt:'分数',
      blanks:['分子','分母'].map(label=>({kind:'digits',label})) };
    // 同一张卷保留旧试做、旧图上连线和新版配对。旧连线不受新版一一配对的交卷限制。
    const rods = { tool:{kind:'stickTriangle',lengths:[3,4,5]},prompt:'试摆',blanks:[choice] };
    const dots = ['甲','乙','丙','丁'].map((name,i)=>({name,x:i%2?600:200,y:i<2?80:260}));
    const graph = {dots,split:2,label:'连线'};
    const network = {tool:{kind:'tiles'},prompt:'连一连',blanks:[{...graph,kind:'links',rule:'match',unique:true}]};
    const match = {...network,instrument:{...treeSpec,modes:['guide']},answer:{version:1,
      slots:[{...graph,name:'line',codec:'links@1'}],views:[{kind:'links',bind:['line']}]}};
    const sheets = [[plan.parts[2],calc],[ratio,calc],[rods,network,match]].map(parts=>({
      layout:'mathLesson',parts,starts:parts.map((_,i)=>i)}));
    function Sheet({index}) {
      const plan = sheets[index], module = usePaperModule(plan);
      const [ink,set] = useState({});
      window.answers = ink;
      if (!module) return null;
      const groups = index === 2 ? [['a'],['b'],['c']] : index ? [['a','b'],['c']] : [['a'],['c']];
      window.checked = [...module.paperFields(plan,groups).checks.keys()];
      return <module.MathLessonPaper plan={plan} zone="9-2" groups={groups}
        field={(g,i)=><span data-digit={i}/>} disabled={false} at={id=>ink[id]??[]}
        change={(id,data)=>set({...ink,[id]:data})}/>;
    }
    window.sheet = index => root.render(<Sheet key={index} index={index}/>);
    window.events = [];
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data) { events.push(data.input.event.type);
      if (data.input.picture?.kind === 'objects' && data.input.event.finished) window.finished = true;
      return send.call(this,data); };
    window.openTool = (mode, start = 3, fraction = 0, step = 2) => {
      const tool = <InstrumentHost spec={start >= 12 ? treeSpec : spec}
        picture={start >= 12 && mode === 'guide' ? picture : undefined}
        part={start >= 12 && mode === 'paper' ? part : undefined} mode={mode} start={start} fraction={fraction} step={step} beat={step+1}/>;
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
    if (n === 7) return route.fulfill({ status: 403 });
    const code = n >= 18 ? trialSource : n >= 15 ? lessonSource : n === 14 ? '()=>({state:{},tree:["img",{src:"https://example.test"}]})' :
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
    document.querySelector('[data-instrument-art] g')?.getAttribute('transform') === 'translate(20 30) rotate(' + v + ' 100 100)', value);
  const art = page.locator('[data-instrument-art]');
  const events = () => page.evaluate(() => window.events);
  assert.equal(calls.length, 0);
  await open('guide');
  await angle(-30);
  await open('guide', 3, .75);
  await angle(15);
  await open('guide', 3, .25);
  await angle(-15);
  assert.deepEqual(await events(), ['show']);
  await open('guide', 3, 0, 4);
  await page.getByText('5/4').waitFor();
  await open('paper', 6);
  await angle(0);
  const slider = page.getByRole('slider', { name: '移动' });
  const box = await slider.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2, { steps: 6 });
  await page.waitForFunction(() => Number(document.querySelector('input').value) > .4);
  assert.deepEqual(await events(), ['show', 'show', 'open']);
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('text').textContent !== 'x=0');
  await page.getByRole('button', { name: '回正' }).click();
  await angle(0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2, { steps: 4 });
  await page.waitForFunction(() => Number(document.querySelector('input').value) < -.4);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await angle(0);
  await page.mouse.up();
  assert.deepEqual(await events(), ['show', 'show', 'open', 'commit', 'tap']);
  await slider.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('text').textContent !== 'x=0');
  assert.deepEqual(await events(), ['show', 'show', 'open', 'commit', 'tap', 'commit']);
  assert.equal(sent, 1);
  assert.deepEqual(calls.map(x => [x.slot, x.mode, x.start, !!x.known]), [['main', 'guide', '3', false], ['main', 'paper', '6', true]]);
  await open('paper', 7);
  await page.locator('[data-paper-nav]').waitFor({ state: 'detached' });
  assert.equal(await art.count(), 0);
  await Promise.all([page.waitForRequest('**/program-failure'), open('paper', 8)]);
  // 非法画面只报一次。执行超时的空首帧允许补开一次，两次都不能留下试做入口。
  assert.deepEqual((await events()).slice(6), ['open']);
  await open('paper', 9);
  await page.waitForFunction(() => events.length === 9 && !document.querySelector('[data-paper-nav]'));
  assert.deepEqual((await events()).slice(6), ['open', 'open', 'open']);
  await open('paper', 6);
  await angle(0);
  await open(null);
  await art.waitFor({ state: 'detached' });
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
  const lesson = (kind, legacy = false) => page.evaluate(([k,l]) => window.lesson(k,l), [kind,legacy]);
  await lesson('objects');
  await page.getByText('objects/0/-1/false/').waitFor();
  await page.locator('.bk-roll-past').getByText('objects/1/-1/false/已完成').waitFor();
  await page.getByRole('button', { name: '请点这里' }).press('Enter');
  await page.locator('.bk-roll-current').getByText('objects/1/-1/false/已完成').waitFor();
  assert.equal(await page.evaluate(() => window.finished), true);
  for (const [kind, title] of [['studyMap','画我的知识图'],['dayClock','试排一天的作息'],['almanac','排一排今年的月历']]) {
    await lesson(kind);
    await page.getByText(kind+'/1/1').waitFor();
    await page.getByText(title,{ exact:true }).click();
    const draft = page.getByRole('dialog', { name: title });
    await draft.waitFor();
    if (kind === 'studyMap') await draft.getByRole('button', { name: '手写' }).click();
    if (kind === 'dayClock') await draft.getByRole('button', { name: '记一行' }).click();
    if (kind === 'almanac') await draft.getByLabel('月份').selectOption('3');
    await draft.getByRole('button',{name:'回讲解'}).click();
    await draft.waitFor({state:'hidden'});
    await page.getByText(kind+'/1/1').waitFor();
  }
  await page.evaluate(() => window.mixed());
  await page.waitForFunction(() => document.querySelectorAll('[data-instrument-trial] button').length === 3);
  const row = i => page.locator('[data-group="'+i+'"]');
  await row(0).getByRole('button', {name:'左'}).click();
  await row(1).getByRole('button', {name:'左'}).click();
  await row(1).getByRole('button', {name:'右'}).click();
  await row(0).getByRole('button', {name:'再试0'}).click();
  await row(0).getByText('再试1').waitFor();
  assert.equal(await row(1).locator('[aria-pressed="true"]').count(), 2);
  assert.deepEqual(await page.evaluate(() => window.answers), { 1:[[[1,0]]], 2:[[[1,0]],[[2,0]]] });
  assert.deepEqual(calls.filter(x => x.id === 'mixed').map(x => x.starts), ['18,20,21']);
  assert.equal(await row(2).getByText('再试0').count(), 1);
  await row(3).locator('[data-paper-cell]').first().click();
  await row(3).getByRole('button', {name:'3',exact:true}).click();
  assert.ok(await page.evaluate(() => window.answers[4]?.length));
  assert.deepEqual(await page.evaluate(() => window.panels), ['book-instrument-paper.tsx','paper.tsx']);
  await page.evaluate(() => window.sheet(0));
  await row(1).getByRole('button', {name:'7',exact:true}).click();
  await row(0).getByRole('button', {name:'右'}).click();
  assert.ok(await page.evaluate(() => window.answers.c?.length && window.answers.a?.length));
  assert.deepEqual(await page.evaluate(() => window.panels), ['book-instrument-paper.tsx','paper.tsx','calculator.tsx']);
  await page.evaluate(() => window.sheet(1));
  await row(0).locator('.bk-math-pair').waitFor();
  assert.equal(await row(0).locator('[data-digit]').count(), 2);
  assert.deepEqual(await page.evaluate(() => window.answers), {});
  assert.deepEqual(await page.evaluate(() => window.panels.splice(0)), ['book-instrument-paper.tsx','paper.tsx','calculator.tsx','pairs.tsx']);
  await page.evaluate(() => window.sheet(2));
  await row(0).getByRole('button', {name:'试摆小棒'}).click();
  await row(0).getByRole('button', {name:'往中间转'}).click();
  assert.equal(await row(0).getByRole('slider').inputValue(),'100');
  assert.deepEqual(await page.evaluate(() => window.answers), {});
  assert.deepEqual(await page.evaluate(() => window.checked), ['c']);
  for (const n of [1,2]) {
    const points = row(n).locator('[data-link-index]');
    await points.first().click();
    await points.nth(2).click();
  }
  assert.deepEqual(await page.evaluate(() => Object.keys(window.answers).sort()), ['b','c']);
  assert.deepEqual(await page.evaluate(() => window.panels.splice(0).sort()), ['links.tsx','match.tsx','trials.tsx']);
  await page.evaluate(() => window.sheet(1));
  await row(0).locator('.bk-math-pair').waitFor();
  assert.deepEqual(await page.evaluate(() => [window.checked,window.answers,window.panels]), [[],{},[]]);
  const oldCount = calls.length;
  await lesson('objects', true);
  await page.locator('.bk-roll-current .bk-page-action').waitFor();
  assert.equal(calls.length, oldCount);
  assert.equal(await art.count(), 0);
  assert.deepEqual(await page.evaluate(() => window.panels), ['book-lesson-picture.tsx']);
  assert.deepEqual(failures, []);
  console.log(engine, '两版教具跟学、回拖、试做、点选、回看、草稿、混排答格、兼容加载、复用、撤权、非法帧和超时通过');
} finally {
  await browser.close();
}
