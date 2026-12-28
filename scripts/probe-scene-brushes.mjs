/**
 * PLAYWRIGHT_CORE=<装有 playwright-core 的项目> node scripts/probe-scene-brushes.mjs chromium|webkit <讲稿仓> <本机目录表.json> [册号...]
 * 目录表每项含 id、book、canvas，分别为册号、含 book.json 的目录和图声目录。只读，原图不出浏览器本机回环。
 * 用未经转换的 TS 画法作为独立参照，逐页审查随书数据、旧版回退和进入书页前后的模块请求。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { globSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { readLandscape } from '../src/app/http/book-film.ts';
import { BookSceneSchema } from '../src/schema/book-scene.ts';
import { checkSceneLayers } from '../src/schema/scene-layers.ts';
import { landscapeDepth } from '../src/ui/kid/landscape-clock.ts';
import { brushes, sceneBrushes } from './scene-brushes.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const [engine,guides,index,...only] = process.argv.slice(2);
assert(['chromium','webkit'].includes(engine) && index && process.env.PLAYWRIGHT_CORE);
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE,'package.json'))('playwright-core');
const stage = fileURLToPath(new URL('../src/ui/stage/',import.meta.url));
const source = readFileSync(join(stage,'book-landscape.tsx'),'utf8');
const entry = source + '\nwindow.painter=painter;window.counts=sheetCounts;';
const modules = new Map([...brushes()].map(([file,{renderer}])=>[renderer,file]));
const files = new Map();
for (const name of ['baseline','stage']) {
  const compiled = await build({
    stdin:{resolveDir:stage,loader:'tsx',contents:entry},plugins:name==='stage'?[sceneBrushes()]:[],
    bundle:true,write:false,splitting:true,format:'esm',outdir:name,metafile:true,jsx:'automatic',
    minify:true,target:['es2020','safari15'],
  });
  for (const file of compiled.outputFiles) {
    const key=name+'/'+basename(file.path);
    files.set('/'+key,{body:Buffer.from(file.contents),entry:compiled.metafile.outputs[key].entryPoint});
  }
}
const browser = await playwright[engine].launch(engine==='chromium'?{args:QUIET_ARGS,executablePath:process.env.CHROME_BIN}:{});
const read = f => JSON.parse(readFileSync(f,'utf8'));
let checked=0,failed=0;
try {
  for (const {id,book,canvas} of read(index)) {
    if (only.length && !only.includes(id)) continue;
    for (const file of globSync(join(book,'units/*/scenes/*.json')).sort()) {
      const scene = BookSceneSchema.parse(read(file)), {design}=scene, {renderer,clock}=design;
      if (!modules.has(renderer)) continue; // 三篇通用画笔由 probe-scene-layers.mjs 逐笔核对。
      const layers = read(join(guides,'resources',renderer+'.json'));
      checkSceneLayers(layers,design);
      const art = basename(file,'.json')+'@'+scene.page;
      const data = await readLandscape(join(canvas,art+'.canvas.json'),scene);
      assert.ok(data,art);
      const page = await browser.newPage(), chunks=[];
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
          await import('/stage/stdin.js');
          const ink=new Image(); ink.src='/ink'; await ink.decode(); window.ink=ink;
          return window.counts[renderer];
        },renderer);
        assert.deepEqual(chunks,[]);
        const frames = [0,.5,1].map(p=>[clock.end*p,clock.end*p,landscapeDepth(clock.end*p,clock),false,1,0,0]);
        frames.push([clock.end/2,clock.end+1,.82,true,1,1,426],[clock.end/2,clock.end+2,.12,true,1,0,0]);
        let maxMean=0, changed=0, pixels=0, edited=0;
        for (let i=0;i<count;i++) {
          const result = await page.evaluate(async ({design,layers,i,frames})=>{
            const canvas=()=>document.createElement('canvas');
            const a=canvas(),b=canvas();
            const start=(f,c,x)=>f(c,window.ink,design,i,1414,x);
            const before=await start(window.before,a), after=await start(window.painter,b,layers);
            if (a.width!==b.width || a.height!==b.height || !a.width || !a.height) throw Error('画幅');
            const pixels=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let changed=0,maxMean=0,edited=0;
            for(const args of frames) {
              before(...args); after(...args);
              const old=pixels(a), next=pixels(b);
              let delta=0;
              for(let j=0;j<old.length;j++){
                if (old[j]===next[j]) continue;
                changed++; delta+=Math.abs(old[j]-next[j]);
              }
              maxMean=Math.max(maxMean,delta/old.length);
            }
            if (!i) {
              // 再打开一个改色实例。修改只触及色卡，不改变原课、原图或原页的画法。
              const c=canvas();
              const revised={...layers,palette:layers.palette.map(s=>s.length<=5?'#f0f'+s.slice(4):'#ff00ff'+s.slice(7))};
              const fresh=await start(window.painter,c,revised);
              const d=canvas(), orig=await start(window.painter,d,layers);
              const samples=frames.slice(0,2);
              // 《鲁滨逊漂流记》开篇只画共用海浪。拖到发现脚印，才有本篇色卡绘制的沙滩。
              if (design.renderer==='shipwreck') samples.push([1,1,design.art.print,true,1,0,0]);
              for(const args of samples) {
                orig(...args); fresh(...args);
                const old=pixels(d), now=pixels(c);
                for(let j=0;j<old.length;j++) if(Math.abs(old[j]-now[j])>8) edited++;
              }
              c.width=d.width=0;
            }
            const size=a.width*a.height*frames.length;
            a.width=b.width=0;
            return {maxMean,changed,edited,size};
          },{design,layers,i,frames});
          maxMean=Math.max(maxMean,result.maxMean);
          changed+=result.changed; pixels+=result.size; edited+=result.edited;
        }
        assert.deepEqual(chunks,[modules.get(renderer)]);
        await page.evaluate(async design=>{
          const c=document.createElement('canvas');
          const old=await window.painter(c,window.ink,design,0,1414);
          old(0,0,0,false);
          c.width=0;
        },design);
        assert.equal(chunks.length,2);
        assert.ok(chunks[1].endsWith('legacy-scene:'+renderer));
        const stats={engine,id,renderer,art,count,frames:frames.length*count,pixels,changed,maxMean,edited};
        console.log(JSON.stringify(stats));
        assert(maxMean<.025,'画面偏差过大');
        assert(edited>0,'替换色卡后没有观察到改变');
        checked++;
      } catch (error) {
        failed++; console.error('失败',id,renderer,error);
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
console.log(engine,checked,'篇通过',failed,'篇失败');
assert(checked && !failed);
