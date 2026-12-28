/**
 * 用两行带亮度的顶点模拟旋转和三角形落色。与逐句执行对照，并检查确实整批执行，
 * 防止单独像素循环命中掩盖网格退化。无需教材、浏览器或固定耗时门槛。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { linkScore, type PaintHost } from '../src/schema/animation-score.ts';
import { beginPixelFrame, pixelLoop } from '../src/ui/stage/scene-pixels.ts';

const record=(v:object)=>Object.assign(Object.create(null),v);
const deny=():never=>{throw Error('画笔接口');};
const source=`
  const x=7;
  function face(a,b,c,depth,rgba){
    const area=b.x-a.x;
    if(area<0)return;
    for(let x=0;x<2;x++){
      const z=a.z+b.z+c.z;
      if(z<depth[x])continue;
      depth[x]=z;
      rgba[x]+=a.light+2*b.light+c.light;
    }
    for(let j=0;j<1;j++)rgba[2]=x;
  }
  export function createPebblesPainter(rows,depth,rgba){
    return (scale,col)=>{
      const points=rows.map(row=>row.map(({x,z})=>{
        const position=x*scale;
        return {x:position,z,light:0};
      }));
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const p=points[j][i],next=points[j][(i+1)%2];
        p.light=p.x+next.z;
      }
      for(let i=0;i<1;i++){
        const p=points[i],q=points[i+1];
        face(p[col],p[1],q[0],depth,rgba);
        face(q[0],q[1],p[1],depth,rgba);
      }
    };
  }`;
function scene(fast=true,code=source){
  const animation=compileAnimation('pebbles',()=>code);
  const hits:number[]=[],alloc:number[]=[];
  const rows=[[record({x:1,z:3}),record({x:4,z:4})],[record({x:3,z:8}),record({x:2,z:7})]];
  const depth=new Float32Array(2),rgba=new Uint8ClampedArray(4);
  const host:PaintHost={
    globals:{},get:deny,put:deny,create:deny,
    invoke(o,k,args){
      if(k!=='map'||!Array.isArray(o))return deny();
      alloc.push(o.length);
      return o.map(args[0]);
    },
    reserveGrid:n=>{alloc.push(n);},
  };
  if(fast)host.pixelLoop=(n,resolve,charge)=>{
    const kernel=pixelLoop(n,resolve,charge);
    return kernel&&((frame,h)=>{
      const start=charge(0),ran=kernel(frame,h);
      if(ran&&Array.isArray(n)&&n[0]==='block')hits.push(start-charge(0));
      return ran;
    });
  };
  const paint=linkScore(animation,animation.renderer)(host,rows,depth,rgba);
  function draw(scale:number,col:number|boolean=0){
    beginPixelFrame(host);
    depth.fill(-100);rgba.fill(0);
    paint(scale,col);
    return [[...depth],[...rgba]];
  }
  return {hits,alloc,rows,depth,rgba,draw,host};
}

// 投影、光照、光栅化，两个调用分别早退以及都执行。局部循环 x 不得遮住外层 x。
const a=scene(),b=scene(false);
for(const angle of [1,-1,0]){
  assert.deepEqual(a.draw(angle),b.draw(angle));
  assert.equal(a.rgba[2],7);
}
assert.deepEqual(a.hits,[18,18,21]); // map 6 + 光照 6 + 画笔循环 1 + 调用 2 + 每次落色 3
assert.deepEqual(a.alloc,[6,6,6]);
assert.deepEqual(b.alloc,[2,2,2,2,2,2,2,2,2]);
assert.equal(a.rows[0][0].light,undefined);
a.rows[1][0].z=b.rows[1][0].z=12;
assert.deepEqual(a.draw(2),b.draw(2));
assert.equal(a.hits.length,4);

// 形状变化时重新核对每行。多出的点不参与当前落色，仍要让解释器执行完整的 map。
a.rows[1].push(record({x:6,z:8}));
b.rows[1].push(record({x:6,z:8}));
assert.deepEqual(a.draw(3),b.draw(3));
assert.equal(a.hits.length,4);
assert.deepEqual(a.alloc.slice(-3),[2,2,3]);

// 同一列之外恰好是下一行的第一个顶点，非法下标不能跨行，失败后也不能重跑。
for(const col of [-1,.5,2,NaN,Infinity]){
  const invalid=scene();
  assert.throws(()=>invalid.draw(1,col));
  assert.deepEqual(invalid.alloc,[6]);
  assert.deepEqual([...invalid.rgba],[0,0,0,0]);
}
for(const fast of [true,false]){
  assert.throws(()=>scene(fast).draw(1,false));
  assert.throws(()=>scene(fast,source.replace('p[col]','p[false]')).draw(1));
}

// 投影表还有别的读者时保留原对象。不能内联的回调、非数值字段也必须正常回退。
const escaped=source.replace('face(q[0],q[1],p[1],depth,rgba);\n      }',
  'face(q[0],q[1],p[1],depth,rgba);\n      } rgba[3]=points[0][0].light;');
for(const code of [escaped,'function twice(v){return v*2;} '+source.replace('x*scale','twice(x)*scale')]){
  const fast=scene(true,code);
  assert.deepEqual(fast.draw(2),scene(false,code).draw(2));
  assert.deepEqual(fast.hits,[]);
}
const text=scene();
text.rows[0][0].x='1';
assert.deepEqual(text.draw(1),scene(false).draw(1));
assert.deepEqual(text.hits,[]);

// 超出本帧额度时不得把半幅画写回或绕过宿主的数组限额。
const huge=scene(true,source.replace('j<1','j<2000000'));
assert.throws(()=>huge.draw(1),/运算限额/);
assert.deepEqual([...huge.rgba],[0,0,0,0]);
const limited=scene();
limited.host.reserveGrid=deny;
assert.throws(()=>limited.draw(1),/画笔接口/);
assert.deepEqual(limited.hits,[]);

// 描边与深度共用一块内存时按真实字节区间判断，换成重叠视图后须回到顺序读写。
const edges=compileAnimation('pebbles',()=>`
  export function createPebblesPainter(){
    return (src,dst)=>{for(let i=0;i<src.length;i++)dst[i]=src[i]+1;};
  }`);
let runs=0;
const host:PaintHost={
  globals:{},get:deny,put:deny,create:deny,invoke:deny,
  pixelLoop(n,resolve,charge){
    const kernel=pixelLoop(n,resolve,charge);
    return kernel&&((frame,h)=>{
      if(!kernel(frame,h))return false;
      runs++;return true;
    });
  },
};
const outline=linkScore(edges,edges.renderer)(host);
const sheet=new Uint8ClampedArray(200),src=sheet.subarray(0,100);
src[0]=1;
outline(src,sheet.subarray(100));
assert.equal(sheet[100],2);
assert.equal(runs,1);
outline(src,sheet.subarray(1,101));
assert.equal(sheet[100],101);
assert.equal(runs,1);
