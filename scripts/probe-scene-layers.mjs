/**
 * 核对随书逐笔图层按需导入和独立回放。设置 SCENE_BASELINE 指向原生绘制的检出目录，可逐帧对照迁移前画面。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-scene-layers.mjs
 *   <chromium|webkit> <讲稿仓> <一下 .canvas.json 所在目录> <二上 .canvas.json 所在目录>
 * 只读本机素材，不落盘原图、声音或截图。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { globSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { readLandscape } from '../tests/_landscape.ts';
import { BookSceneSchema } from '../src/schema/book-scene.ts';
import { checkSceneLayers, SceneLayersSchema } from '../src/schema/scene-layers.ts';
import { landscapeDepth } from '../src/ui/kid/landscape-clock.ts';
import { QUIET_ARGS } from './_quiet.mjs';

const [engine,guides,first,second] = process.argv.slice(2);
assert(['chromium','webkit'].includes(engine) && second && process.env.PLAYWRIGHT_CORE);
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE,'package.json'))('playwright-core');
const stage = fileURLToPath(new URL('../src/ui/stage/',import.meta.url));
const bundle = await build({
  // 只给探针暴露真实选画笔的函数，不改动生产入口或本地 dist。
  stdin:{resolveDir:stage,loader:'tsx',contents:readFileSync(join(stage,'book-landscape.tsx'),'utf8')+'\nwindow.painter = painter;'},
  bundle:true,write:false,splitting:true,format:'esm',outdir:'probe',metafile:true,jsx:'automatic',
  minify:true,target:['es2020','safari15'],
});
const files = new Map(bundle.outputFiles.map(file=>[basename(file.path),file.contents]));
// 对照源码来自独立检出，当前舞台只保留随书图层的绘制入口。
const baseline = process.env.SCENE_BASELINE && resolve(process.env.SCENE_BASELINE, 'src/ui/stage');
const reference = baseline && (await build({
  stdin:{resolveDir:baseline,loader:'tsx',contents:readFileSync(join(baseline,'book-landscape.tsx'),'utf8')+'\nwindow.reference = painter;'},
  bundle:true,write:false,format:'iife',jsx:'automatic',minify:true,target:['es2020','safari15'],
})).outputFiles[0].text;
const browser = await playwright[engine].launch(engine==='chromium' ? {args:QUIET_ARGS, executablePath:process.env.CHROME_BIN} : {});
const read = file => JSON.parse(readFileSync(file,'utf8'));
try {
  for (const title of ['小池','望庐山瀑布','登鹳雀楼']) {
    const scenes = globSync(join(guides,'books/**/scenes',title+'.json'));
    assert.equal(scenes.length,1);
    const scene = BookSceneSchema.parse(read(scenes[0]));
    const {design,entry} = scene, {renderer,clock} = design;
    const layers = SceneLayersSchema.parse(read(join(guides,'resources',renderer+'.json')));
    checkSceneLayers(layers,design);
    const media = await readLandscape(join(renderer==='budtip' ? first : second,entry+'.canvas.json'),scene);
    assert(media,entry+' 的素材与讲稿不符');
    const times = [...clock.marks, ...clock.moves.map(([a,b]) => (a+b)/2), clock.end].sort((a,b)=>a-b);
    const frames = times.map(time=>[time,time,landscapeDepth(time,clock),false,1,0]);
    for (const [index,d] of [0,0.5,0.78,0.85,1,0.4,0].entries()) frames.push([clock.end/2,clock.end+index,d,true,1,1]);
    const page = await browser.newPage();
    const chunks = [];
    await page.route('**/*',route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({contentType:'text/html',body:'<script type=module src="/stdin.js"></script>'});
      const file = basename(path);
      if (!files.has(file)) return route.abort();
      const name = bundle.metafile.outputs['probe/'+file].entryPoint;
      if (name && name !== '<stdin>') chunks.push(basename(name));
      return route.fulfill({contentType:'application/javascript',body:Buffer.from(files.get(file))});
    });
    await page.goto('http://layers.test/');
    if (reference) await page.addScriptTag({content:reference});
    await assert.rejects(page.evaluate(d => window.painter(document.createElement('canvas'),null,d,0,1414), design), /动景与课文不符/);
    assert.deepEqual(chunks,[]);
    const revision = await page.evaluate(async ({src,design,layers}) => {
      const img = new Image(); img.src = src; await img.decode();
      const b = document.createElement('canvas');
      const initial = await window.painter(b,img,design,0,1414,layers);
      // 改一笔只用新图层。再画旧的活动帧时，旧笔也必须还在。
      const c = document.createElement('canvas');
      const revised = {...layers,frame:[...layers.frame,['group',[['alpha',1],['rect','#ff00ff',-4096,-4096,8192,8192]]]]};
      const draw = await window.painter(c,img,design,0,1414,revised);
      draw(0,0,0,false);
      initial(0,0,0,false);
      const magenta = canvas => Array.from(canvas.getContext('2d').getImageData(50,50,1,1).data).join() === '255,0,255,255';
      const updated = magenta(c) && !magenta(b);
      // 两套画笔从同样的空白画布起笔，避开上次绘制留在裁切边缘的半透明像素。
      const fresh = document.createElement('canvas');
      window.sample = {img,layers,b:fresh,after:await window.painter(fresh,img,design,0,1414,layers)};
      return updated;
    },{src:media.ink,design,layers});
    assert(revision,'单独更新图层且不改变活动中的旧版');
    assert.deepEqual(chunks,['scene-painter.ts']);
    const result = await page.evaluate(async ({frames,design}) => {
      const {img,layers,b,after} = window.sample;
      const a = document.createElement('canvas');
      const before = window.reference ? await window.reference(a,img,design,0,1414) : await window.painter(a,img,design,0,1414,layers);
      if (a.width !== b.width || a.height !== b.height) throw Error('画幅改变');
      const pixels = c => c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let peak = 0, changed = 0, largest = 0, total = 0, maxMean = 0;
      for (const args of frames) {
        before(...args); after(...args);
        const old = pixels(a), fresh = pixels(b);
        let count = 0, delta = 0;
        for (let i=0;i<old.length;i+=4) {
          const diff = Math.abs(old[i]-fresh[i]) + Math.abs(old[i+1]-fresh[i+1]) +
            Math.abs(old[i+2]-fresh[i+2]) + Math.abs(old[i+3]-fresh[i+3]);
          if (diff) count++;
          peak = Math.max(peak,diff);
          delta += diff;
        }
        changed += count; total += old.length/4;
        largest = Math.max(largest,count); maxMean = Math.max(maxMean,delta/old.length);
      }
      return {frames:frames.length,total,changed,largest,maxMean,peak};
    },{frames,design});
    assert.deepEqual(chunks,['scene-painter.ts']);
    console.log(engine,title,chunks,result);
    // WebKit 的渐变和纸纹在同一份画笔重绘时也有低位差异，同时限制单点和每帧均值。
    assert(result.maxMean<0.025 && result.peak<=20,'画面变化超出渐变与抗锯齿误差');
    await page.close();
  }
} finally { await browser.close(); }
