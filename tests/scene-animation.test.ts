/**
 * 随书编排的独立回归。用同一引擎切换轨迹、保留正在播放的画面，验证声明、边界、循环上限和签名分代。
 * 合成数据不需要讲稿仓、浏览器或真实教材。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { pixelLoop } from '../src/ui/stage/scene-pixels.ts';
import { ease } from '../src/ui/stage/garden-art.ts';
import { mix } from '../src/ui/stage/scene-watercolor.ts';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { linkScore, type Animation, type PaintHost } from '../src/schema/animation-score.ts';
import { checkSceneLayers, SceneLayersSchema } from '../src/schema/scene-layers.ts';
import { GuideReleaseSchema, resourceMinimum } from '../src/schema/textbook-guides.ts';
import { guideProgramMessage } from '../src/schema/guide-programs.ts';

const code = ()=>`
  import { tip } from './move.ts';
  export function createPebblesPainter(canvas,ink,art,i,firstHeight){
    let phase=0;
    return (time,elapsed,distance,manual,opacity=1)=>{
      for(let j=0;j<3;j++){
        if(j===1)continue;
        canvas.lineTo(tip(distance,j)+i, firstHeight+phase++ + opacity);
      }
    };
  }`;
function compile(delta:number) {
  return compileAnimation('pebbles',f=>f==='move.ts'?`export function tip(x,j){return x*${delta}+j;}`:code());
}
const a=compile(5), b=compile(6);
assert.notDeepEqual(a,b);
assert.deepEqual(compile(5),a);
const paths:number[][]=[];
const deny=()=>{throw Error('越界');};
const api:PaintHost={globals:{}, get:deny, put:deny, create:deny, invoke(o,k,args){
  if(k==='push'&&Array.isArray(o))return o.push(...args);
  assert.equal(k,'lineTo');paths.push(args);
}};
function start(data:Animation){
  return linkScore(data,data.renderer)(api,{},null,{},2,100);
}
const old=start(a), fresh=start(b);
old(0,0,1);fresh(0,0,1);old(0,0,1);
assert.deepEqual(paths,[[7,101],[9,102],[8,101],[10,102],[7,103],[9,104]]);
for(const src of [
  "import { tip } from '../other.ts';", "import { tip } from '/private/x';",
  "import { tip } from './pebbles-background.ts';", 'with(bad){}',
]) assert.throws(()=>compileAnimation('pebbles',()=>src+code()));
for (const instruction of [
  'fetch("x")','canvas.constructor','globalThis.document','canvas.getPrototypeOf()','ink.__proto__',
  'new Function("return 1")','canvas.toDataURL()','window.open()','document.cookie="x";globalThis.eval("x")',
]) assert.throws(()=>compileAnimation('pebbles',()=>`export function createPebblesPainter(canvas,ink){return ()=>{ ${instruction} }}`));
for(const src of ['while(true){}','function f(){f()} f()']){
  const bad=compileAnimation('pebbles',()=>`export function createPebblesPainter(){return ()=>{${src}}}`);
  assert.throws(()=>start(bad)(),/限额|过深/);
}
for(const patch of [{v:0},{score:['js','return 1']},{score:['block',['eval']]},{script:'wrong'},
    {speed:0},{renderer:'clock'},{renderer:'constructor'},{score:[NaN]}])
  assert(!SceneLayersSchema.safeParse({...a,...patch}).success);
assert.throws(()=>linkScore(a,'buds'));
checkSceneLayers(a);

const file={sha256:'c'.repeat(64),bytes:50};
const resource={kind:'pebbles',...file,targets:[{unit:'u',page:1,zone:'1-1',entry:'题目@1',anchor:file.sha256}],
  assets:{ink:file,near:file,far:file}};
const release={v:1,source:file.sha256,extractor:20,title:'样例',revision:1,commit:'b'.repeat(40),
  delivery:'batch',units:[{id:'u',title:'一',...file}],resources:[resource],programSignature:'B'.repeat(86)+'==',minCotutor:'0.6.12'};
const v3=GuideReleaseSchema.parse({...release,resources:[{...resource,animation:3}]});
assert.equal(resourceMinimum(v3.resources!), '0.6.12');
assert(!GuideReleaseSchema.safeParse(release).success);
assert.notDeepEqual(guideProgramMessage({...v3,resources:[{...v3.resources![0],animation:undefined}]}),guideProgramMessage(v3));
assert(!GuideReleaseSchema.safeParse({...v3,minCotutor:'0.6.11'}).success);
assert(!GuideReleaseSchema.safeParse({...release,resources:[{...resource,animation:3,kind:'tower'}]}).success);

// 延后按深度排序再绘制时，不能把所有建筑和树都画在循环最后一次的坐标上。
const deferred=compileAnimation('pebbles',()=>`
  export function createPebblesPainter(c){
    const stack=[];
    for (const v of [7,9]) {
      for(let j=0;j<2;j++)stack.push(()=>c.lineTo(v,j));
    }
    return ()=>{for(const draw of stack)draw();};
  }`);
paths.length=0;
start(deferred)();
assert.deepEqual(paths,[[7,0],[7,1],[9,0],[9,1]]);

// 受限数值加速与解释器逐项相等。覆盖插值、整数格寻址、边缘跳过和带小数的原图采样。
const field=compileAnimation('pebbles',()=>`
  import { mix } from './scene-watercolor.ts';
  import { ease } from './garden-art.ts';
  export function createPebblesPainter(c,data,noise){
    return ()=>{
      for (let y=0;y<8;y++) for(let x=0;x<20;x++){
        const i=y*20+x;
        if(i%5===0)continue;
        const j=Math.floor(i/4);
        const k=ease(0,1,x/20);
        data[i]+=mix(noise[j],noise[j+1],k)+Math.abs(y-3)+Math.sqrt(i);
      }
    };
  }`);
function texture(fast:boolean) {
  const source=Float32Array.from({length:41},(_,i)=>Math.cos(i)*22);
  const data=new Float32Array(160);
  let used=0;
  const input:PaintHost={...api,globals:{Math:Object.assign(Object.create(null),{floor:Math.floor,abs:Math.abs,sqrt:Math.sqrt}),
    brushes:Object.assign(Object.create(null),{mix,ease})}};
  if(fast)input.pixelLoop=(node,resolve,charge)=>{
    const run=pixelLoop(node,resolve,charge);
    return run && ((f,h)=>{const worked=run(f,h);if(worked)used++;return worked;});
  };
  const factory=linkScore(field,'pebbles');
  const draw=factory(input,{},data,source);
  assert.throws(()=>factory(input,{},data,source),/已绑定/);
  draw();draw();
  assert.equal(used,fast?2:0);
  assert.equal(data[0],0);
  assert(Number.isFinite(data[1])&&data[1]>0);
  return data;
}
assert.deepEqual(texture(true),texture(false));
