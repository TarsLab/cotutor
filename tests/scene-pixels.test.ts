/**
 * 通用像素循环与逐指令解释逐值对照。测试不需教材，必须命中加速路径，
 * 同时核对不支持的表达式回退、复用画幅时的边界、时间预算和不同页的隔离。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { linkScore, type PaintHost } from '../src/schema/animation-score.ts';
import { pixelLoop, pixelStorage } from '../src/ui/stage/scene-pixels.ts';

const dict=(entries:object)=>Object.assign(Object.create(null),entries);
const deny=():never=>{throw Error('越界');};
const compile=(source:string)=>compileAnimation('pebbles',()=>`
  export function createPebblesPainter(src,dst,art){
    ${source}
  }`);
function harness(source:string,fast=true){
  const data=compile(source),hits:number[]=[];
  const host:PaintHost={
    globals:{Math:dict({abs:Math.abs,min:Math.min,max:Math.max,floor:Math.floor})},
    get:deny,put:deny,create:deny,invoke:deny,
  };
  if(fast)host.pixelLoop=(n,resolve,charge)=>{
    const kernel=pixelLoop(n,resolve,charge);
    return kernel&&((f,h)=>{
      const fuel=charge(0),ran=kernel(f,h);
      if(ran)hits.push(fuel-charge(0));
      return ran;
    });
  };
  return {host,hits,storage:pixelStorage(data.score),start:linkScore(data,data.renderer)};
}

// 分图层、图层偏移、铅笔边缘、数值截断和半整数取偶。交换图层次序后要重新核对地址。
function paint(fast:boolean) {
  const {host,hits,start}=harness(`
    const base=4;
    return (swap)=>{
      for(let i=0;i<src.length;i++){
        let part;
        if(i<4&& !swap || i>=4 && swap)part=0;
        else part=1;
        const {offset:top,bitmap}=art[part];
        const k=i-top;
        if(i<2){const base=3; dst[i]=base;}
        let edge=0;
        for(const d of [1,2])if(i>=d)edge=Math.max(edge,Math.abs(src[i]-src[i-d]));
        bitmap.data[k]=src[i];
        dst[i]+=edge+base;
      }
    };
  `,fast);
  const src=new Float32Array([-.5,.5,1.5,2.5,254.5,255.5,742,12.75]);
  const dst=new Float32Array(src.length);
  const slices=[0,4].map(offset=>dict({offset,bitmap:dict({data:new Uint8ClampedArray(4)})}));
  const draw=start(host,src,dst,slices);
  draw(false);
  const pixels=()=>slices.map(r=>Array.from(r.bitmap.data));
  assert.deepEqual(pixels(),[[0,0,2,2],[254,255,255,13]]);
  slices.reverse();
  draw(true);
  if(fast)assert.deepEqual(hits,[33,33]); // 每次 8 轮 + 8 张偏移表（各 1.125） + 16 个相邻点
  return [dst,pixels()];
}
assert.deepEqual(paint(true),paint(false));

// 噪声函数内的局部插值闭包和取样表。外层变量随每次调用改变，局部同名变量不串到外面。
function noise(fast:boolean){
  const {host,hits,start}=harness(`
    let seed=514;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    function smooth(a,b,x) {
      const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
      return u*u*(3-2*u);
    }
    function sample(x) {
      const i=Math.floor(x),t=smooth(0,1,x-i);
      const at=j=>src[(i+j)&7];
      return at(0)*(1-t)+at(1)*t;
    }
    return phase=>{
      for(let i=0;i<dst.length;i++){
        const x=phase+i*.61;
        dst[i]=sample(x)+random();
      }
    };`,fast);
  const dst=new Float32Array(64),draw=start(host,[3,4,8,5,3,9,-2,-3],dst);
  draw(2.75);const first=dst.slice();draw(-1.25);
  if(fast)assert.deepEqual(hits,[384,384]);
  return [first,dst];
}
assert.deepEqual(noise(true),noise(false));

// 同一笔触处理尺寸不同的图。大图触发暂存区扩容后再画小图，测试已缓存的参数视图。
const variable=harness(`
  function fill(data,n){
    for(let i=0;i<data.length;i++)data[i]=n+i%7;
  }
  return (a,b)=>{fill(a,2);fill(b,4);fill(a,3);};
`);
const small=new Uint8ClampedArray(6),large=new Uint8ClampedArray(160000);
variable.start(variable.host)(small,large);
assert.deepEqual([...small],[3,4,5,6,7,8]);
assert.equal(large[159999],4+159999%7);
assert.deepEqual(variable.hits,[6,160000,6]);

// 网格的小范围扫描共用颜色和深度内存。写出边界时不得改变紧邻的图层。
const grid=harness(`return (left,right)=>{
  for(let i=left;i<right;i++){dst[i]=src[i]*2;src[i]+=1;}
};`);
const {storage,host}=grid;
const rgba=storage(host,8),depth=storage(host,32,true),tail=storage(host,1);
assert(rgba instanceof Uint8ClampedArray && depth instanceof Float32Array && tail instanceof Uint8ClampedArray);
depth.fill(3.25);tail.fill(98);
const run=grid.start(host,depth,rgba);
run(0,8);run(3,5);
assert.deepEqual(grid.hits,[8,2]);
assert.deepEqual([...rgba.slice(0,9)],[6,6,6,8,8,6,6,6,0]);
assert.equal(depth[3],5.25);
assert.throws(()=>run(31,33));
assert.deepEqual([...tail],[98,98,98,98]);
assert.equal(storage(host,600000),undefined);
assert.notEqual(storage({...host},8)?.buffer,rgba.buffer);

// 相同底层数组的两个视图须按原语义边读边写。无法静态确认的布尔比较也回退。
const aliases=harness(`return ()=>{for(let i=1;i<4;i++)dst[i]=src[i-1]+1;};`);
const data=new Uint8ClampedArray([5,0,0,0]);
aliases.start(aliases.host,data,data.subarray())();
assert.deepEqual([...data],[5,6,7,8]);
assert.deepEqual(aliases.hits,[]);
const flag=harness(`return ()=>{for(let j=0;j<3;j++)dst[j]=(j>0)===1?22:11;};`);
flag.start(flag.host,null,data)();
assert.deepEqual([...data],[11,11,11,8]);
assert.deepEqual(flag.hits,[]);

// 复合赋值不能把带状态的下标计算两遍。执行中超限不能重跑解释器。
const once=harness(`let j=0; const step=()=>(j=j+1)-1;
  return ()=>{for(let i=0;i<3;i++)dst[step()]+=7;};`);
data.fill(1);once.start(once.host,null,data)();
assert.deepEqual([...data],[8,8,8,1]);
assert.deepEqual(once.hits,[6]);
const huge=harness(`return ()=>{for(let i=0;i<2000000;i++)dst[0]+=1;};`);
const limited=new Float32Array(1);
assert.throws(()=>huge.start(huge.host,null,limited)(),/限额/);
assert.equal(limited[0],0);

// 同一编排里由外层页码选择亮色，内层只混合三个通道。必须整体加速，避免每个像素搬一次整图。
const channels=harness(`
  function shade(page) {
    for(let i=0;i<src.length;i+=4){
      if(page===0 && i>0)for(let k=0;k<3;k++)dst[i+k]=src[i-4+k];
      dst[i+3]=255;
    }
  }
  return page=>shade(page);`);
const rgbaIn=Uint8ClampedArray.from({length:400},(_,i)=>i),rgbaOut=new Uint8ClampedArray(400);
const shade=channels.start(channels.host,rgbaIn,rgbaOut);
shade(0);assert.deepEqual([...rgbaOut.slice(4,8)],[0,1,2,255]);
rgbaOut.fill(0);shade(1);assert.deepEqual([...rgbaOut.slice(4,8)],[0,0,0,255]);
shade(0);assert.deepEqual(channels.hits,[397,100,397]);

// 短循环只应访问触及的下标。逐帧切换同一块大图中的少量三元组，不能拷贝底层视图。
const patches=harness(`return x=>{for(let i=0;i<3;i++)dst[i+x]=src[i+x]+2;};`);
const sheet=new Uint8ClampedArray(2*1024*1024);
const result=new Uint8ClampedArray(sheet.length);
const paintPatch=patches.start(patches.host,sheet,result);
const last=sheet.length-3;
sheet[last]=42;
paintPatch(0);paintPatch(last);
assert.deepEqual([...result.subarray(last)],[44,2,2]);
assert.equal(result[last-1],0);
assert.deepEqual(patches.hits,[3,3]);
