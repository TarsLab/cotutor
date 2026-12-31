#!/usr/bin/env node
/**
 * 首单元原页动景验收。逐册重建真实单元，在临时家庭只签本次指定的画法。浏览器解码实际图声，
 * 朗读默认用静音替身，--readings 可指定本机朗读审校库。合篇中连续选中的子篇另走一遍连读，核对题名切换与退课清理。
 * PLAYWRIGHT_CORE=<含 node_modules 的目录> CHROME_BIN=<Chrome 可执行文件> node scripts/probe-book-opening-scenes.mjs
 *   [--browser chromium|webkit] [--out <截图目录>] [--only springswifts,peachducks] [--assets <按原件指纹分目录的素材库>]
 *   --entry 从空书签、未配老师的家庭进目录，验首篇直达、收起、翻到下一课和重访。--only 选一册的首篇。
 * 原书从相邻 cotutor-textbook 读取。讲稿仓默认 ../cotutor-textbook-guides，可用 COTUTOR_GUIDES 指定。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bookReadTexts, zoneBlocks } from '../src/chalk/index.ts';
import { buildGuideUnit, combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { bookLessonKey, pageScenes } from '../src/schema/index.ts';
import { openingRenderers } from '../src/schema/scene-renderers.ts';
import { landscapeDepth, landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { probeDir } from './_guard.mjs';
import { QUIET_ARGS } from './_quiet.mjs';
import { sceneService } from './_scene-service.mjs';

const { values: { browser: engine, out, only, assets, readings, entry: selfStudy } } = parseArgs({ options: {
  browser:{type:'string',default:'chromium'}, out:{type:'string'}, only:{type:'string'}, assets:{type:'string'}, readings:{type:'string'},
  entry:{type:'boolean'},
} });
assert.ok(process.env.PLAYWRIGHT_CORE && ['chromium','webkit'].includes(engine), '请设置 PLAYWRIGHT_CORE 并选择 chromium 或 webkit');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE,'package.json'))('playwright-core');
const project = fileURLToPath(new URL('../../',import.meta.url));
const books = join(project,'cotutor-textbook');
const guides = resolve(process.env.COTUTOR_GUIDES ?? join(project,'cotutor-textbook-guides'));
const canvas = resolve(assets ?? join(guides,'.local/first-unit-scenes'));
const json = file => JSON.parse(readFileSync(file,'utf8'));
const selected = new Set(only ? only.split(',').map(name=>name.trim()) : selfStudy ? ['willow'] : Object.keys(openingRenderers));
const tall = {width:744,height:1133}, wide = {width:1133,height:744};
if (out) mkdirSync(out,{recursive:true});

// 终端静音，仍需实际启动、停止每一段 Web Audio 循环。朗读和合篇切换都观察同一个播放器。
function watchAudio() {
  localStorage.setItem('kid-mic-ok','1');
  window.micRequests = 0;
  MediaDevices.prototype.getUserMedia = async () => {
    window.micRequests++;
    return new AudioContext().createMediaStreamDestination().stream;
  };
  window.tracks = new Set();
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(dest,...args) {
    if (!(dest instanceof AudioDestinationNode)) return connect.call(this,dest,...args);
    const mute = this.context.createGain();
    mute.gain.value = 0;
    connect.call(mute,dest);
    connect.call(this,mute,...args);
    return dest;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    start.apply(this,args);
    if (!this.loop) return;
    window.tracks.add(this);
    this.addEventListener('ended',()=>window.tracks.delete(this),{once:true});
  };
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function(when=0) {
    stop.call(this,when);
    if (when<=this.context.currentTime) window.tracks.delete(this);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function() {
    if (this.src.includes('/textbook/read?')) {
      window.reading = this;
      // 带 #t 的音轨在真正出声前 currentTime 就可能非零，等播放器进入 playing 后再跳读。
      window.started = false;
      this.addEventListener('playing', () => { window.started = true; }, {once:true});
    }
    this.muted = true;
    return play.call(this);
  };
}

// 看画时字的形状和纸上的位置都不应跟着变，另取画层确认滑杆确实驱动了画面。
function sample(c) {
  const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let a = 0, color = 0;
  for (let i=0;i<data.length;i+=97*4) {
    a = (a*31 + data[i+3]) | 0;
    color = (color*31 + data[i+1]) | 0;
  }
  return { a, color };
}

async function drag(page,x,y,to) {
  if (engine === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type,x) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x ? [{x,y}] : []});
    try {
      await touch('touchStart',x);
      for (let i=1;i<=8;i++) await touch('touchMove',x+(to-x)*i/8);
      await touch('touchEnd');
    } finally { await cdp.detach(); }
  } else {
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(to,y,{steps:8});
    await page.mouse.up();
  }
}

async function slide(page,target) {
  const range = page.locator('#landscape-distance'), box = await range.boundingBox();
  const x = box.x+12+(box.width-24)*Number(await range.inputValue())/1000, y = box.y+box.height/2;
  await drag(page,x,y,box.x+(target ? box.width-4 : 4));
  await page.waitForFunction(n=>Number(document.querySelector('#landscape-distance').value)===n,target);
  await page.locator('#landscape-follow[aria-pressed="false"]').waitFor();
  await page.waitForTimeout(250);
}

// 仅在临时浏览器中回放指定册的本机审校音轨。题名相同的合篇还须按起始张筛选。
// 只接管朗读请求。图声、画笔和题区绑定仍走临时家庭的真实安装器和 HTTP 服务。
async function useReadings(page,pdf,entry,picture) {
  const volume = pdf.grade+(pdf.volume==='上册'?'a':'b');
  const tracks = json(join(readings,'volumes',volume+'.json')).tracks.filter(t=>
    t.kind===(picture?'逐题朗读':'正文朗读') && t.lesson.replace(/^\d+\s+/,'')===entry.title &&
    t.page>=entry.pages[0] && t.page<=(picture?entry.pages[1]:entry.pages[0]));
  assert.equal(tracks.length,picture && entry.title==='春夏秋冬'?4:1,entry.title);
  const audio = tracks.map(t=>{
    assert.match(t.file,/^audio\/[a-f0-9]{2}\/[a-f0-9]{64}\.mp3$/);
    const body = readFileSync(join(readings,t.file));
    assert.equal(createHash('sha256').update(body).digest('hex'),t.sha256);
    return body;
  });
  await page.route('**/api/kid/textbook/read?*',route=>{
    const q = new URL(route.request().url()).searchParams;
    const i = Number(q.get('unit')??0), track = tracks[i];
    if (!track) return route.abort();
    if (!q.has('audio')) return route.fulfill({json:{times:track.manifest.times,end:track.duration}});
    const body = audio[i], range = route.request().headers().range?.match(/^bytes=(\d+)-(\d*)$/);
    if (!range) return route.fulfill({contentType:'audio/mpeg',body});
    const start = Number(range[1]), stop = Math.min(Number(range[2]||body.length-1),body.length-1);
    return route.fulfill({status:206,contentType:'audio/mpeg',body:body.subarray(start,stop+1),
      headers:{'accept-ranges':'bytes','content-range':'bytes '+start+'-'+stop+'/'+body.length}});
  });
}

async function lesson(browser,service,pdf,entry,rows) {
  const first = rows[0], combined = rows.length > 1;
  const glyphs = first.design.renderer==='sunglyphs', plum = first.design.renderer==='plumsoul';
  const picture = glyphs || first.design.renderer==='seasons';
  const insects = first.design.renderer==='insectnotes';
  const tag = engine+'-'+first.design.renderer+(combined?'-合读':'');
  console.log(tag,entry.title);
  await rememberBook(service.ws,basename(pdf.file),entry.title,new Date(),[0,0,1000,Math.round(1000*tall.height/tall.width)],bookLessonKey(entry),pdf.sha256);
  const context = await browser.newContext({viewport:tall,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await context.addInitScript(watchAudio);
  const page = await context.newPage();
  if (readings) await useReadings(page,pdf,entry,picture);
  page.setDefaultTimeout(18000);
  const stage = page.frameLocator('#st-frame'), menu = page.locator('#cv-hold[data-reader]:visible, #local-options:visible').first();
  const play = page.locator('#reader-play'), animation = page.locator('#reader-animation');
  const art = stage.locator('canvas.bk-landscape').first(), ink = stage.locator('canvas.bk-landscape-text').first();
  const errors = [];
  page.on('pageerror',e=>{ if (!/textbook\/pdf.*access control/.test(e.message)) errors.push(e.message); });
  const shot = name=>out && page.screenshot({path:join(out,tag+'-'+name+'.png')});
  const waitTracks = n=>page.waitForFunction(n=>[...window.tracks].filter(s=>s.context.state!=='closed').length===n,n);
  const media = k=>page.waitForResponse(r=>r.url().includes('/textbook/film?') && r.url().includes('play=landscape') &&
    new URL(r.url()).searchParams.get('k')===String(k));
  const unlocked = ()=>page.waitForFunction(()=>performance.now()>=(document.querySelector('#st-reader').blockedUntil ?? 0));
  const active = k=>stage.locator('.bk-say g[data-say^="'+k+'."]:not(.bk-gone)').first();
  // 四个观察位置跨三张纸。取画布的真实屏幕坐标，不能只验滑杆数值。
  async function checkInsect(part) {
    await page.locator('#landscape-stops button').nth(part).and(page.locator('[aria-pressed="true"]')).waitFor();
    const sheet = stage.locator('canvas.bk-landscape').nth([0,1,1,2][part]);
    const height = page.viewportSize().height;
    await page.waitForTimeout(530);
    const {y,width} = await sheet.boundingBox();
    const center = y + [541,191,907,349][part] * width / 1000;
    assert.ok(center>65 && center<height-20, '昆虫应在视口中 '+part+' '+center);
  }
  async function chooseInsects() {
    const buttons = page.locator('#landscape-stops button');
    assert.deepEqual(await buttons.allTextContents(),['蜻蜓','瓢虫','独角仙','蚂蚱']);
    for (const i of [0,1,2,3,2,1,0]) {
      await buttons.nth(i).tap();
      await checkInsect(i);
      await shot('点选-'+i);
      if (i===3) {
        const sheet = stage.locator('canvas.bk-landscape').nth(2);
        const box = await sheet.boundingBox(), before = await sheet.evaluate(sample);
        await drag(page,box.x+.81*box.width,box.y+.34*box.width,box.x+.15*box.width);
        await page.waitForFunction(()=>document.querySelector('#landscape-distance').value==='750');
        await checkInsect(3);
        assert.notEqual((await sheet.evaluate(sample)).color,before.color);
        assert.deepEqual(await sheet.boundingBox(),box,'横滑插图应停在当前页');
      }
    }
  }
  async function ready(response,scene) {
    const data = await response.json();
    assert.equal(data.page,scene.page);
    assert.equal(data.layers.renderer,scene.design.renderer);
    assert.deepEqual(data.design,scene.design);
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await page.locator('#landscape-distance[aria-label="'+scene.design.slider.label+'"]').waitFor();
    await art.waitFor();
    await ink.waitFor();
    await waitTracks(scene.design.sound.woods ? 8 : scene.design.sound.second ? 4 : 2);
  }
  async function chooseChapter() {
    const buttons = page.locator('#landscape-stops button');
    const labels = glyphs ? [...'日月山川水火田禾'] : ['读诗','惜画','思乡','赠画','手绢'];
    assert.deepEqual(await buttons.allTextContents(),labels);
    for (const i of [...labels.keys(),1,0]) {
      await buttons.nth(i).tap();
      await buttons.nth(i).and(page.locator('[aria-pressed="true"]')).waitFor();
      await page.waitForTimeout(450);
      const sheet = stage.locator('canvas.bk-landscape').nth(glyphs ? 0 : [0,0,1,1,2][i]);
      const { y,width } = await sheet.boundingBox();
      const center = y + (glyphs ? [366,630,900,1156][i>>1] : [287,1253,863,863,1161][i]) * width / 1000;
      assert.ok(center>65 && center<page.viewportSize().height-20, labels[i]+' 应在视口中 '+center);
      assert.equal(await page.locator('#landscape-distance').getAttribute('aria-valuetext'),labels[i]);
      await shot('点选-'+labels[i]);
      if (glyphs && i===2) {
        // 在第三幅山形上回拖，不得滑进前一幅月亮。八幅之间只能用滑杆或段名切换。
        const box = await sheet.boundingBox();
        await drag(page,box.x+.31*width,center,box.x+.08*width);
        await page.waitForFunction(()=>document.querySelector('#landscape-distance').value==='250');
        assert.equal(await page.locator('#landscape-distance').getAttribute('aria-valuetext'),'山');
      }
    }
  }
  const isTiming = r=>r.url().includes('/textbook/read?') && !r.url().includes('audio=1');
  async function readGroups(blocks) {
    if (glyphs) {
      assert.deepEqual(blocks.map(b=>b.line.n),[18]);
      assert.equal(blocks[0].pictureTitle?.n,18);
      assert.equal(blocks[0].sents.join('').replace(/[、。]/g,''),'日月山川水火田禾');
      const [timing] = await Promise.all([page.waitForResponse(isTiming),play.tap()]);
      const {times,end} = await timing.json();
      assert.equal(times[0].length,8);
      await page.waitForFunction(()=>window.started);
      const ms = (times[0][6]+times[0][7]) / 2;
      await page.evaluate(t=>{window.reading.pause();window.reading.currentTime=t/1000;},ms);
      await page.waitForFunction(()=>document.querySelector('#landscape-distance').getAttribute('aria-valuetext')==='田');
      await active(0).waitFor();
      assert.ok(end>ms);
      await shot('随读-田');
      return;
    }
    // 四组分开计时。整次只点一次播放，检查每组播放、高亮以及第二页自动入窗。
    assert.deepEqual(blocks.map(b=>b.line.n),[7,7,8,8]);
    assert.equal(blocks[0].pictureTitle?.n,7);
    assert.ok(blocks.slice(1).every(b=>!b.pictureTitle));
    assert.match(blocks[0].sents.join(''),/^春风/);
    assert.equal(await play.getAttribute('aria-label'),'从头读');
    const replies = [];
    page.on('response',r=>{ if (isTiming(r)) replies.push(r); });
    await play.tap();
    const positions = [];
    for (let k=0;k<4;k++) {
      await page.waitForFunction(i=>{
        const a = window.reading;
        return a && !a.paused && a.currentTime>.15 && new URL(a.src).searchParams.get('unit')===String(i);
      },k);
      await active(k).waitFor();
      await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
      await page.waitForTimeout(550);
      positions.push(Number(await page.locator('#landscape-distance').inputValue()));
      const box = await active(k).boundingBox();
      assert.ok(box.y>=0 && box.y+box.height<tall.height,'第'+(k+1)+'组应自动滚到窗口内');
      await shot('第'+(k+1)+'组');
    }
    await page.locator('#reader-again').waitFor();
    assert.deepEqual(replies.map(r=>new URL(r.url()).searchParams.get('unit')),['0','1','2','3']);
    const lengths = await Promise.all(replies.map(async r=>(await r.json()).times.flat().length));
    assert.deepEqual(lengths,blocks.map(b=>b.sents.length));
    assert.equal(lengths.reduce((a,b)=>a+b)+1,first.design.clock.marks.length);
    assert.ok(positions.at(-1)>positions[0],'画面应从扇面走到池塘');
    await unlocked();
    await page.locator('#reader-again').tap();
    await active(0).waitFor();
    await page.waitForFunction(()=>!window.reading.paused && new URL(window.reading.src).searchParams.get('unit')==='0');
  }
  async function readProse(pages,blocks,titles) {
    await page.locator('#reader-speeds [data-r="0.5"]').tap();
    const [timing] = await Promise.all([page.waitForResponse(isTiming),play.tap()]);
    const { times,end } = await timing.json();
    await page.waitForFunction(()=>window.started && !window.reading?.paused && window.reading?.currentTime>.08);
    for (const [i,scene] of rows.entries()) {
      const k = titles[i], clock = scene.design.clock;
      const next = blocks.findIndex((b,j)=>j>k && b.no===0 && !b.label);
      const lines = times.slice(k+1,next<0?times.length:next).flat();
      assert.equal(lines.length+2,clock.marks.length,scene.entry+' 朗读和分镜截数');
      if (i) {
        const change = media(k), at = times[k][0]/1000;
        await page.evaluate(t=>{ window.reading.currentTime=t-.55; },at);
        await ready(await change,scene);
        await page.waitForFunction(t=>window.reading.currentTime>t && !window.reading.paused,at);
      }
      // 让播放器正常跨过题名，再在正文中段停表，逐帧等待镜头跟到字幕。
      const samples = insects ? [[6,0],[26,1],[65,2],[71,2],[83,3]] : plum ? [[22],[50],[82],[90],[101],[129]] : [[Math.floor(lines.length*.63)+1]];
      for (const [cue,part] of samples) {
        const ms = lines[cue-1]+50;
        await page.evaluate(t=>{ window.reading.pause(); window.reading.currentTime=t/1000; },ms);
        const depth = landscapeDepth(landscapeTime(times,k,end,ms,clock),clock);
        await page.waitForFunction(d=>Math.abs(Number(document.querySelector('#landscape-distance').value)/1000-d)<.025,depth);
        const line = times.findLastIndex(t=>t[0]<=ms);
        const highlight = active(line+'.'+times[line].findLastIndex(at=>at<=ms));
        await highlight.waitFor();
        if (insects) {
          await checkInsect(part);
          const box = await highlight.boundingBox();
          assert.ok(box.y>=0 && box.y+box.height<tall.height,'读到的句子应与昆虫同窗');
        }
        await shot('随读-'+scene.design.renderer+(insects || plum?'-'+cue:''));
      }
      if (insects) {
        // 播放时倒回要点原句。单改媒体时间不会让播放器把高亮往回挪。
        await page.locator('#landscape-stops button').nth(1).tap();
        await checkInsect(1);
        const line = blocks[5].line, sheet = pages.find(p=>p.n===line.n);
        const box = await stage.locator('canvas.bk-page').nth(pages.at(-1).n-line.n).boundingBox();
        const { x1,x2,y1,y2 } = sheet.lines[line.i];
        await page.touchscreen.tap(box.x+box.width*(x1+.12*(x2-x1))/sheet.w,box.y+box.width*(y1+y2)/(2*sheet.w));
        await active('5.0').waitFor();
        await page.waitForFunction(()=>!window.reading.paused);
        if (await page.locator('#landscape-follow').getAttribute('aria-pressed')==='false')
          await page.locator('#landscape-follow').tap();
        await checkInsect(1);
        await shot('倒回瓢虫');
      }
      await page.evaluate(()=>window.reading.play());
    }
  }
  try {
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    const [loading] = await Promise.all([
      page.waitForResponse(r=>r.ok() && r.url().includes('/api/kid/textbook/lines?')),
      page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first().tap(),
    ]);
    const { pages,zones } = await loading.json();
    assert.equal(pages[0].n,entry.pages[0]);
    assert.deepEqual(zones.flatMap(pageScenes),[]);
    const blocks = bookReadTexts(pages,zoneBlocks(pages,zones,'prose'),'prose');
    const titles = picture ? [0] : rows.map(scene=>blocks.findIndex(b=>b.no===0 && !b.label && b.sents[0]+'@'+b.line.n===scene.entry));
    assert.ok(titles.every(k=>k>=0), '课文应有相应的单篇朗读块');
    await stage.locator('.bk-board[data-phase="ready"]').waitFor();
    // 看图识字只印题名，第一段声音直接从字词开始。合篇则要点第一首的题名，不能点总题。
    async function tapTitle() {
      const sheet = pages.find(p=>p.n===first.page);
      const block = blocks[titles[0]], title = picture ? block.pictureTitle : block.line;
      assert.equal(title?.n,sheet.n);
      const {x1,x2,y1,y2} = sheet.lines[title.i];
      const paper = stage.locator('canvas.bk-page').nth(pages.at(-1).n-first.page);
      const box = await paper.boundingBox();
      const [response] = await Promise.all([
        page.waitForResponse(r=>r.url().includes('/textbook/film?') && !r.url().includes('play=')),
        page.touchscreen.tap(box.x+box.width*(x1+x2)/(2*sheet.w),box.y+box.width*(y1+y2)/(2*sheet.w)),
      ]);
      assert.equal(new URL(response.url()).searchParams.get('k'),String(titles[0]));
      assert.equal((await response.json()).canvas,true);
    }
    if (combined || picture) await tapTitle();
    else await menu.tap();
    await animation.waitFor();
    await unlocked();
    assert.equal(await animation.getAttribute('aria-pressed'),'false');
    const [opening] = await Promise.all([media(titles[0]),animation.tap()]);
    await ready(opening,first);
    if (!combined) {
      await menu.tap();
      await page.locator('#st-reader').waitFor({state:'hidden'});
      await slide(page,1000);
      await slide(page,0);
      if (insects) await chooseInsects();
      if (plum || glyphs) await chooseChapter();
      const text = await ink.evaluate(sample), before = await art.evaluate(sample);
      assert.ok(text.a);
      const box = await ink.boundingBox();
      await shot('左端');
      await slide(page,1000);
      assert.deepEqual(await ink.evaluate(sample),text);
      if (insects) await checkInsect(3);
      else if (plum || glyphs) {
        assert.equal(await page.locator('#landscape-distance').getAttribute('aria-valuetext'),glyphs ? '禾' : '手绢');
      } else {
        assert.deepEqual(await ink.boundingBox(),box);
        assert.notEqual((await art.evaluate(sample)).color,before.color);
      }
      await shot('右端');
      for (const size of [wide,tall]) {
        await page.setViewportSize(size);
        await page.waitForFunction(w=>innerWidth===w,size.width);
        await page.waitForTimeout(680);
        assert.equal(await page.locator('#landscape-distance').inputValue(),'1000');
        await art.waitFor();
        if (insects) await checkInsect(3);
        if (size===wide) await shot('横屏');
      }
      await page.locator('#landscape-follow').tap();
      await page.locator('#landscape-follow[aria-pressed="true"]').waitFor();
      if (insects) await checkInsect(0);
      // 转屏后画框可能落在第二页，重新把题名移回窗口。
      const pageTop = (await stage.locator('canvas.bk-page').last().boundingBox()).y;
      if (pageTop < -5) {
        await stage.locator('.bk-view').dispatchEvent('wheel',{deltaY:pageTop});
        await page.waitForTimeout(500);
      }
      if (picture || insects || plum) await tapTitle();
      else await menu.tap();
      await page.locator('#reader-animation[aria-pressed="true"]').waitFor();
    }
    await unlocked();
    if (picture) await readGroups(blocks);
    else await readProse(pages,blocks,titles);
    const [home] = await Promise.all([
      page.waitForResponse(r=>r.ok() && new URL(r.url()).pathname==='/api/kid/home'),
      page.locator('#st-x').tap(),
    ]);
    await page.locator('#landscape-bar').waitFor({state:'hidden'});
    await art.waitFor({state:'detached'});
    await waitTracks(0);
    await home.finished();
    await page.locator('#tabs').waitFor();
    assert.deepEqual(errors,[]);
    console.log(tag,'通过',rows.map(s=>s.entry).join(' → '));
  } catch (error) {
    await shot('失败')?.catch(()=>{});
    throw error;
  } finally { await context.close(); }
}

// 此处不预写书签，第一步必须能从书架的日常入口到达。有画不等于有朗读，先只看再单独按朗读。
async function entrance(browser, service, entry, row, pdf) {
  const tag = engine + '-' + row.design.renderer;
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const page = await context.newPage(), errors = [], media = [];
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',request=>{
    const u = new URL(request.url());
    if (u.pathname.endsWith('/textbook/read') || u.searchParams.has('play')) media.push(u);
  });
  await page.addInitScript(watchAudio);
  if (readings) await useReadings(page,pdf,entry,['sunglyphs','seasons'].includes(row.design.renderer));
  const button = page.locator('#st-motion'), toc = page.locator('#st-toc');
  const stage = page.frameLocator('#st-frame'), art = stage.locator('canvas.bk-landscape').first();
  const cover = page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first();
  const shot = name=>out && page.screenshot({path:join(out,tag+'-入口-'+name+'.png')});
  const check = async name=>{
    await button.waitFor();
    await page.waitForTimeout(220);
    if (await toc.isVisible()) assert.ok(await page.locator('#st-ttl').evaluate(el=>
      el.clientWidth >= 2 * parseFloat(getComputedStyle(el).fontSize)),name+' 标题要能读到开头');
    for (const control of await page.locator('.top #st-motion:visible, #st-prev:visible, #st-next:visible, #st-toc:visible, #st-x:visible, #landscape-follow:visible, #landscape-mute:visible').all())
      assert.ok(await control.evaluate(el=>{
        const {x,y,width:w,height:h} = el.getBoundingClientRect();
        return x>=0 && x+w<=innerWidth+.1 && el.contains(document.elementFromPoint(x+w/2, y+h/2));
      }),name+' 按钮可点 '+await control.getAttribute('id'));
    await shot(name);
  };
  try {
    await page.goto(service.base);
    await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
    await cover.tap();
    await check('目录');
    assert.match(await button.innerText(),/看动画/);
    assert.ok((await button.innerText()).includes(entry.title));
    assert.equal(media.length,0);
    await button.tap();
    await page.locator('#local-play').waitFor();
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await art.waitFor();
    assert.equal(media.length,1);
    assert.equal(media[0].searchParams.get('play'),'landscape');
    assert.equal(media[0].searchParams.get('e'),row.entry);
    assert.equal(await page.locator('#landscape-mute').getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>window.tracks.size),0);
    for (const viewport of [null, {width:320,height:568}, {width:568,height:320}, tall, wide]) {
      if (viewport) await page.setViewportSize(viewport);
      await check(String(page.viewportSize().width));
    }
    await button.tap();
    await art.waitFor({state:'detached'});
    await check('课内');
    await button.tap();
    await art.waitFor();
    await page.locator('#st-x').tap();
    await cover.tap();
    await check('重进');
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    assert.ok((await page.locator('#st-ttl').innerText()).includes(entry.title));
    assert.deepEqual(await page.evaluate(()=>['animation','sound'].map(k=>localStorage.getItem('cotutor.kid.preference.'+k))),[null,null]);
    if (readings) {
      await button.tap();
      await art.waitFor();
      await page.locator('#local-play').tap();
      await page.waitForFunction(()=>window.started);
      await button.tap();
      await art.waitFor({state:'detached'});
      assert.ok(await page.evaluate(()=>!window.reading.paused),'收画不打断朗读');
    }
    // 只装首篇图声，下一项即使有原稿也不能借用这份资源。
    const [info] = await Promise.all([
      page.waitForResponse(r=>r.url().includes('/textbook/film?') && new URL(r.url()).searchParams.get('e')!==row.entry),
      page.locator('#st-next').tap(),
    ]);
    assert.ok(!(await info.json()).canvas);
    await button.waitFor({state:'hidden'});
    await toc.tap();
    await button.waitFor();
    assert.equal(await page.evaluate(()=>window.micRequests),0);
    assert.deepEqual(errors,[]);
    console.log(tag,'自学入口通过',row.entry);
  } catch (error) {
    await shot('失败')?.catch(()=>{});
    throw error;
  } finally { await context.close(); }
}

const registry = json(join(guides,'resources/books.json'));
const browser = await playwright[engine].launch(engine==='chromium'?{executablePath:process.env.CHROME_BIN,args:QUIET_ARGS}:{});
try {
  for (const pdf of json(join(books,'books.json'))) {
    if (pdf.subject!=='语文' || !registry[pdf.sha256]?.some(r=>selected.has(r))) continue;
    const dir = join(guides,'books',pdf.key,pdf.sha256), book = json(join(dir,'book.json'));
    const units = await Promise.all(book.units.map(u=>buildGuideUnit(join(dir,'units',u.id))));
    const pack = combineGuideUnits(units,pdf.sha256,units[0].content.extractor,book.revision);
    const rows = units[0].content.pages.flatMap(pageScenes).filter(s=>selected.has(s.design.renderer));
    const media = new Map(rows.map(s=>[s.design.renderer,join(canvas,pdf.sha256,s.entry+'.canvas.json')]));
    assert.ok(rows.length,book.title+' 第一单元没有相应动景');
    const service = await sceneService(probeDir('cotutor-opening-'),join(books,pdf.file),JSON.stringify(pack),media,{selfStudy});
    try {
      const {lessons} = pack.content;
      if (selfStudy) assert.equal(rows.length,1,'入口验收每册只选首篇');
      for (const row of rows) {
        const entry = lessons.find(l=>bookLessonKey(l)===row.entry);
        if (selfStudy) await entrance(browser,service,entry,row,pdf);
        else await lesson(browser,service,pdf,entry,[row]);
        selected.delete(row.design.renderer);
      }
      const unitPages = new Set(units[0].content.pages.map(p=>p.page));
      for (const parent of lessons.filter(l=>l.no && unitPages.has(l.pages[0]))) {
        const group = lessons.filter(l=>l.parent===parent.title && l.pages[0]>=parent.pages[0] && l.pages[0]<=parent.pages[1])
          .map(l=>rows.find(s=>s.entry===bookLessonKey(l)));
        const gap = group.indexOf(undefined);
        const prefix = gap<0 ? group : group.slice(0,gap);
        if (prefix.length>=2) await lesson(browser,service,pdf,parent,prefix);
      }
    } finally { await service.close(); }
  }
  assert.deepEqual([...selected],[],'指定的画法尚未登记');
} finally { await browser.close(); }
