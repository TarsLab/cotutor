/**
 * SCENE_BASELINE=<39cbe6f1 的检出目录> PLAYWRIGHT_CORE=<装有 playwright-core 的项目>
 * node scripts/probe-scene-brushes.mjs chromium|webkit <讲稿仓> <本机目录表.json> [册号或画笔名...]
 * 目录表每项含 id、book、canvas，分别为册号、含 book.json 的目录和图声目录。只读，原图不出浏览器本机回环。
 * 旧客户端的原生 TS 画法不经编译器转换。与同图、同位置的新编排逐帧比较，再独立替换画面和动作。
 * 毫秒统计包括首次按需加载，帧耗时计同步绘制调用，不含差异检测的像素读回和屏幕合成。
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
const { brushes, brushTemplate } = await import(pathToFileURL(join(baseline,'scripts/scene-brushes.mjs')));
const modules = new Map([...brushes()].map(([file,entry])=>[entry.renderer,{file,entry}]));
assert.equal(modules.size,167);
const files = new Map();
for (const name of ['baseline','stage']) {
  const resolveDir = name === 'baseline' ? join(baseline,'src/ui/stage') : stage;
  const source = readFileSync(join(resolveDir,'book-landscape.tsx'),'utf8');
  const contents = source + '\nwindow.painter=painter;window.counts=sheetCounts;';
  const compiled = await build({
    stdin:{resolveDir,loader:'tsx',contents},plugins:name==='stage'?[sceneSnapshots]:[],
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
let failed=0;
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
      const page = await browser.newPage(), chunks=[];
      let phase='入口';
      try {
        await page.route('**/*', route => {
          const path=new URL(route.request().url()).pathname;
          if (path==='/') return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
          if (path==='/ink') return route.fulfill({contentType:'image/png',body:Buffer.from(data.ink.split(',')[1],'base64')});
          const item=files.get(path);
          if (!item) return route.abort();
          if (path.startsWith('/stage/') && item.entry && item.entry!=='<stdin>') chunks.push(basename(item.entry));
          return route.fulfill({contentType:'text/javascript',body:item.body});
        });
        await page.goto('http://brush.test/');
        const count = await page.evaluate(async renderer=>{
          await import('/baseline/stdin.js');
          window.before=window.painter;
          const count=window.counts[renderer];
          await import('/stage/stdin.js');
          if (!count || window.counts[renderer]!==count) throw Error('页数变化');
          const ink=new Image(); ink.src='/ink'; await ink.decode(); window.ink=ink;
          return window.counts[renderer];
        },renderer);
        assert.deepEqual(chunks,[]);
        const frames = [0,.5,1].map(p=>[clock.end*p,clock.end*p,landscapeDepth(clock.end*p,clock),false,1,0,0]);
        frames.push([clock.end/2,clock.end+1,.82,true,1,1,426],[clock.end/2,clock.end+2,.12,true,1,0,0]);
        let maxMean=0, changed=0, pixels=0;
        const timings=[],errors=[];
        for (let i=0;i<count;i++) {
          phase='第'+(i+1)+'页';
          const result = await page.evaluate(async ({design,layers,i,frames})=>{
            const canvas=()=>document.createElement('canvas');
            const a=canvas(),b=canvas();
            const start=(f,c,x)=>f(c,window.ink,design,i,1414,x);
            const init=performance.now(), before=await start(window.before,a);
            const nextInit=performance.now(), after=await start(window.painter,b,layers);
            const timing={beforeInit:nextInit-init,afterInit:performance.now()-nextInit,before:[],after:[]};
            if (a.width!==b.width || a.height!==b.height || !a.width || !a.height) throw Error('画幅');
            const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let changed=0;
            const means=[];
            for(const args of frames) {
              const t=performance.now();
              before(...args);
              const split=performance.now();
              after(...args);
              timing.before.push(split-t);
              timing.after.push(performance.now()-split);
              const old=pixels(a), next=pixels(b);
              let delta=0;
              for(let j=0;j<old.length;j++){
                if (old[j]===next[j]) continue;
                changed++; delta+=Math.abs(old[j]-next[j]);
              }
              means.push(delta/old.length);
            }
            const size=a.width*a.height*frames.length;
            a.width=b.width=0;
            return {means,changed,timing,size};
          },{design,layers,i,frames});
          maxMean=Math.max(maxMean,...result.means);
          changed+=result.changed; pixels+=result.size;
          timings.push(result.timing);
          errors.push(result.means);
        }
        assert.deepEqual(chunks,['scene-animation.ts']);
        phase='编排变更';
        // 同一页面上的两个实例各自保留编排。用独立画布比较首帧和中段。
        const compare = ({a,b,samples})=>page.evaluate(async ({a,b,samples,design})=>{
          const open=async layers=>{
            const c=document.createElement('canvas');
            return {c,paint:await window.painter(c,window.ink,design,0,1414,layers)};
          };
          const first=await open(a), second=await open(b);
          const pixels=({c,paint},args)=>{
            paint(...args);
            return c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          };
          const result=samples.map(args=>{
            const left=pixels(first,args), right=pixels(second,args);
            if (!left.length || left.length!==right.length) throw Error('改稿画幅');
            let delta=0,n=0;
            for(let j=0;j<left.length;j++) {
              const d=Math.abs(left[j]-right[j]);
              delta+=d;
              if(d>8) n++;
            }
            return {mean:delta/left.length,n};
          });
          first.c.width=second.c.width=0;
          return result;
        },{a,b,samples,design});
        const samples=frames.slice(0,2);
        // 《鲁滨逊漂流记》开篇只画共用海浪。拖到发现脚印，才有本篇色卡绘制的沙滩。
        if (renderer==='shipwreck') samples.push([1,1,design.art.print,true,1,0,0]);
        const edited=(await compare({a:layers,b:color,samples})).reduce((n,x)=>n+x.n,0);
        const movement=motion && await compare({a:layers,b:motion,samples:[frames[0],frames[2]]});
        assert.deepEqual(chunks,['scene-animation.ts']);
        phase='旧课';
        const legacy=await compare({a:layers,b:v2,samples});
        const fallback=await compare({a:layers,b:undefined,samples});
        if (renderer==='pebbles') {
          const oldEdit=await compare({a:v2,b:{...v2,palette:v2.palette.map(recolor)},samples});
          assert(oldEdit.some(x=>x.n>1000),'旧包自定义色卡未生效');
        }
        assert.deepEqual(chunks.filter(c=>c!=='scene-legacy.ts'),['scene-animation.ts',renderer+'.json']);
        const stats={engine,id,renderer,art,count,frames:frames.length*count,pixels,changed,maxMean,edited,
          movement,legacy,fallback,chunks,timings,errors};
        console.log(JSON.stringify(stats));
        assert(maxMean<.025,'第 '+(1+errors.findIndex(page=>page.includes(maxMean)))+' 页画面偏差过大');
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
