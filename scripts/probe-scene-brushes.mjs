/**
 * SCENE_BASELINE=<39cbe6f1 的检出目录> PLAYWRIGHT_CORE=<装有 playwright-core 的项目>
 * node scripts/probe-scene-brushes.mjs chromium|webkit <讲稿仓> <本机目录表.json> [册号或画笔名...]
 * 可增设 SCENE_PREVIOUS=<3fe77cea 的检出目录>，让原生、前版引擎和当前引擎在同一页面轮换先后次序。
 * 目录表每项含 id、book、canvas，分别为册号、含 book.json 的目录和图声目录。只读，原图不出浏览器本机回环。
 * 旧客户端的原生 TS 画法不经编译器转换。与同图、同位置的新编排逐帧比较，再独立替换画面和动作。
 * timings 每页一项，before、previous、after 分别指原生、前版、当前。Init 为导入到就绪，首张计冷开。
 * Setup 仅计导入完成后的初始化。帧耗时仅计同步绘制，不含像素读回和合成。均以毫秒记录。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { globSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sceneSnapshots } from './scene-snapshots.mjs';
import { build } from 'esbuild';
import { readLandscape } from '../src/app/http/book-film.ts';
import { BookSceneSchema } from '../src/schema/book-scene.ts';
import { checkSceneLayers } from '../src/schema/scene-layers.ts';
import { landscapeDepth } from '../src/ui/kid/landscape-clock.ts';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { QUIET_ARGS } from './_quiet.mjs';

const [engine,guides,index,...only] = process.argv.slice(2);
assert(['chromium','webkit'].includes(engine) && index && process.env.PLAYWRIGHT_CORE && process.env.SCENE_BASELINE);
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE,'package.json'))('playwright-core');
const stage = fileURLToPath(new URL('../src/ui/stage/',import.meta.url));
const baseline = resolve(process.env.SCENE_BASELINE);
const previous = process.env.SCENE_PREVIOUS && resolve(process.env.SCENE_PREVIOUS);
const { brushes, brushTemplate } = await import(pathToFileURL(join(baseline,'scripts/scene-brushes.mjs')));
const modules = new Map([...brushes()].map(([file,entry])=>[entry.renderer,{file,entry}]));
assert.equal(modules.size,167);
const files = new Map(), versions = [['before',join(baseline,'src/ui/stage')]];
if (previous) versions.push(['previous',join(previous,'src/ui/stage')]);
versions.push(['after',stage]);
for (const [name,resolveDir] of versions) {
  const source = readFileSync(join(resolveDir,'book-landscape.tsx'),'utf8');
  // 仅在探针入口的动态导入返回处打点。保留真实的分片加载、模块缓存和每页工厂调用。
  const contents = source.replace(/await import\('[^']+'\)/g,'moduleReady($&)')
    + '\nfunction moduleReady(m){window.loaded=performance.now();return m;}'
    + '\nwindow.'+name+'=painter;window.counts=sheetCounts;';
  const plugins = [];
  if (name==='after') plugins.push(sceneSnapshots);
  if (name==='previous') plugins.push((await import(pathToFileURL(join(previous,'scripts/scene-snapshots.mjs')))).sceneSnapshots);
  const compiled = await build({
    stdin:{resolveDir,loader:'tsx',contents},plugins,
    bundle:true,write:false,splitting:true,format:'esm',outdir:name,metafile:true,jsx:'automatic',
    minify:true,target:['es2020','safari15'],
  });
  for (const file of compiled.outputFiles) {
    const key=name+'/'+basename(file.path);
    files.set('/'+key,{body:Buffer.from(file.contents),entry:compiled.metafile.outputs[key].entryPoint});
  }
}
function compile(renderer, design, change = s=>s) {
  const layers = compileAnimation(renderer, file => change(readFileSync(join(guides,'resources/animation',file),'utf8')));
  assert.equal(layers.v,3);
  checkSceneLayers(layers,design);
  return layers;
}
function recolor(text) {
  // 保留原有透明度。所有试改均发生在内存里，不改讲稿仓和客户端文件。
  return text.replace(/#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\da-f])/gi, (_,s)=>
    s.length<=4 ? '#f0f'+s.slice(3) : '#ff00ff'+s.slice(6));
}
const browser = await playwright[engine].launch(engine==='chromium'?{args:QUIET_ARGS,executablePath:process.env.CHROME_BIN}:{});
const read = f => JSON.parse(readFileSync(f,'utf8'));
const checked = new Set();
let failed=0,ordinal=0;
try {
  for (const {id,book,canvas} of read(index)) {
    for (const file of globSync(join(book,'units/*/scenes/*.json')).sort()) {
      const scene = BookSceneSchema.parse(read(file)), {design}=scene, {renderer,clock}=design;
      if (only.length && !only.includes(id) && !only.includes(renderer)) continue;
      if (!modules.has(renderer)) continue; // 三篇通用画笔由 probe-scene-layers.mjs 逐笔核对。
      const layers = compile(renderer,design);
      const color = compile(renderer,design,recolor);
      // 《乌鸦喝水》把进场的横向位移缩短 80。过了进场段应回到原来的轨迹。
      const motion = renderer==='pebbles'
        ? compile(renderer,design,s=>s.replace('x+=83*(1-enter)','x+=3*(1-enter)')) : undefined;
      const old = modules.get(renderer);
      const {spec,defaults} = brushTemplate(old.file,old.entry);
      const v2 = {v:2,renderer,template:spec[0],speed:1,...defaults};
      const art = basename(file,'.json')+'@'+scene.page;
      const data = await readLandscape(join(canvas,art+'.canvas.json'),scene);
      assert.ok(data,art);
      const page = await browser.newPage(), chunks=[], priorChunks=[];
      let phase='入口';
      try {
        await page.route('**/*', route => {
          const path=new URL(route.request().url()).pathname;
          if (path==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
          if (path==='/ink') return route.fulfill({contentType:'image/png',body:Buffer.from(data.ink.split(',')[1],'base64')});
          const item=files.get(path);
          if (!item) return route.abort();
          if (item.entry && item.entry!=='<stdin>') {
            if (path.startsWith('/after/')) chunks.push(basename(item.entry));
            if (path.startsWith('/previous/')) priorChunks.push(basename(item.entry));
          }
          return route.fulfill({contentType:'text/javascript',body:item.body});
        });
        await page.goto('http://brush.test/');
        const frames = [0,.5,1].map(p=>[clock.end*p,clock.end*p,landscapeDepth(clock.end*p,clock),false,1,0,0]);
        frames.push([clock.end/2,clock.end+1,.82,true,1,1,426],[clock.end/2,clock.end+2,.12,true,1,0,0]);
        // 编排只传一次。实际浏览器先解码原图，再开始计入绘制器自身的时间。
        const count = await page.evaluate(async raw=>{
          const {design,names,warm}=window.scene=JSON.parse(raw);
          // WebKit 首次绘制离屏底纹偶有不同的颜色舍入。先填色、读回，保持教材和画笔全部冷开。
          if (warm) {
            const c=document.createElement('canvas');
            c.width=1350;c.height=1908;
            const p=c.getContext('2d',{alpha:false});
            const g=p.createLinearGradient(0,0,0,c.height);
            g.addColorStop(0,'#fff');g.addColorStop(1,'#ffedc2');
            p.fillStyle=g;p.fillRect(0,0,c.width,c.height);
            p.drawImage(c,0,0,c.width,c.height);
            p.getImageData(0,0,c.width,c.height);
            c.width=0;
          }
          let count;
          for (const name of names) {
            await import('/'+name+'/stdin.js');
            const n=window.counts[design.renderer];
            if (!n || (count && n!==count)) throw Error('页数变化');
            count=n;
          }
          const ink=new Image(); ink.src='/ink'; await ink.decode(); window.ink=ink;
          window.pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          // 绝大多数像素完全相同。逐像素跳过相同值，剩余像素仍精确比较 RGBA 四个通道。
          window.diff=(left,right)=>{
            if (!left.length || left.length!==right.length) throw Error('画幅变化');
            const a=new Uint32Array(left.buffer),b=new Uint32Array(right.buffer);
            let delta=0,changed=0,n=0;
            for(let j=0;j<a.length;j++){
              if (a[j]===b[j]) continue;
              for(let k=4*j;k<4*j+4;k++){
                const d=Math.abs(left[k]-right[k]);
                delta+=d;
                if(d) changed++;
                if(d>8) n++;
              }
            }
            return {mean:delta/left.length,changed,n};
          };
          return count;
        },JSON.stringify({design,layers,frames,warm:engine==='webkit',names:versions.map(([name])=>name),order:ordinal++}));
        assert.deepEqual(chunks,[]);
        assert.deepEqual(priorChunks,[]);
        let changed=0,pixels=0;
        const timings=[],errors=[],previousErrors=[],updateErrors=[];
        for (let i=0;i<count;i++) {
          phase='第'+(i+1)+'页';
          const result = await page.evaluate(async i=>{
            const {design,layers,frames,names,order}=window.scene;
            const rotate=n=>names.map((_,j)=>names[(j+n+i+order)%names.length]);
            const pages={},timing={};
            for(const name of rotate(0)) {
              const c=document.createElement('canvas');
              window.loaded=NaN;
              const start=performance.now();
              const paint=await window[name](c,window.ink,design,i,1414,name==='before'?undefined:layers);
              const end=performance.now();
              if (!(window.loaded>=start && window.loaded<=end)) throw Error('未捕获导入 '+name);
              timing[name+'Init']=end-start;
              timing[name+'Setup']=end-window.loaded;
              timing[name]=[];
              pages[name]={c,paint};
            }
            const {width,height}=pages.before.c;
            if (!width || !height || names.some(k=>pages[k].c.width!==width || pages[k].c.height!==height)) throw Error('画幅');
            let changed=0;
            const means=[],prior=[],updates=[];
            if (!i) window.samples=[];
            for(const [index,args] of frames.entries()) {
              for(const name of rotate(index)) {
                const {paint}=pages[name];
                const t=performance.now();
                paint(...args);
                const dt=performance.now()-t;
                timing[name].push(dt);
              }
              const old=window.pixels(pages.before.c), next=window.pixels(pages.after.c);
              const diff=window.diff(old,next);
              changed+=diff.changed;
              means.push(diff.mean);
              if (pages.previous) {
                const mid=window.pixels(pages.previous.c);
                prior.push(window.diff(old,mid).mean);
                updates.push(window.diff(mid,next).mean);
              }
              // 复用同篇首、次帧作为改色和旧课的参照，避免重复执行昂贵的图像分层。
              if (!i && (index<2 || (index===2 && design.renderer==='pebbles'))) window.samples.push(next);
            }
            for (const {c} of Object.values(pages)) c.width=0;
            return {means,prior,updates,changed,timing,size:width*height*frames.length};
          },i);
          changed+=result.changed; pixels+=result.size;
          timings.push(result.timing);
          errors.push(result.means);
          if (previous) {
            previousErrors.push(result.prior);
            updateErrors.push(result.updates);
          }
        }
        assert.deepEqual(chunks,['scene-animation.ts']);
        if (previous) assert.deepEqual(priorChunks,['scene-animation.ts']);
        phase='编排变更';
        const compare = (data,move=false)=>page.evaluate(async ({raw,move})=>{
          const {design,frames,layers}=window.scene;
          const c=document.createElement('canvas');
          const paint=await window.after(c,window.ink,design,0,1414,raw?JSON.parse(raw):undefined);
          const samples=frames.slice(0,move?3:2);
          if (design.renderer==='shipwreck') {
            // 《鲁滨逊漂流记》要拖到脚印才出现用本篇色卡画的沙滩。
            samples.push([1,1,design.art.print,true,1,0,0]);
            if (!window.samples[2]) {
              const d=document.createElement('canvas');
              const print=await window.after(d,window.ink,design,0,1414,layers);
              for(const args of samples) print(...args);
              window.samples.push(window.pixels(d));
              d.width=0;
            }
          }
          // 回放须经过相同的中间帧，水彩半透明层在有些画面上会保留前一帧的底色。
          const result=samples.map((args,j)=>{
            paint(...args);
            const {mean,n}=window.diff(window.samples[j],window.pixels(c));
            return {mean,n};
          });
          c.width=0;
          return move?[result[0],result[2]]:result;
        },{raw:JSON.stringify(data),move});
        const edited=(await compare(color)).reduce((n,x)=>n+x.n,0);
        const movement=motion && await compare(motion,true);
        assert.deepEqual(chunks,['scene-animation.ts']);
        phase='旧课';
        const legacy=await compare(v2);
        const fallback=await compare();
        if (renderer==='pebbles') {
          const oldEdit=await compare({...v2,palette:v2.palette.map(recolor)});
          assert(oldEdit.some(x=>x.n>1000),'旧包自定义色卡未生效');
        }
        assert.deepEqual(chunks.filter(c=>c!=='scene-legacy.ts'),['scene-animation.ts',renderer+'.json']);
        const maxMean=Math.max(...errors.flat());
        const stats={engine,id,renderer,art,count,frames:frames.length*count,pixels,changed,maxMean,edited,
          movement,legacy,fallback,chunks,timings,errors};
        if (previous) Object.assign(stats,{previousErrors,updateErrors,
          previousMaxMean:Math.max(...previousErrors.flat()),updateMaxMean:Math.max(...updateErrors.flat())});
        console.log(JSON.stringify(stats));
        assert(maxMean<.025,'第 '+(1+errors.findIndex(page=>page.includes(maxMean)))+' 页画面偏差过大');
        if (previous) assert(stats.previousMaxMean<.025 && stats.updateMaxMean<.025,'前版画面偏差过大');
        assert(edited>0,'替换色卡后没有观察到改变');
        if (movement) assert(movement[0].n>1000 && movement[1].mean<.025,'乌鸦进场动作未按编排改变');
        assert([...legacy,...fallback].every(x=>x.mean<.025),'旧包或旧课画面不符');
        assert(!checked.has(renderer),'同篇重复验收');
        checked.add(renderer);
      } catch (error) {
        failed++; console.error('失败',id,renderer,phase,error);
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
console.log(engine,checked.size,'篇通过',failed,'篇失败');
assert(checked.size && !failed);
if (!only.length) assert.equal(checked.size,modules.size);
for (const key of only) if (modules.has(key)) assert(checked.has(key),'缺少 '+key);
