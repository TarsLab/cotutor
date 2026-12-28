/**
 * 连页动景唯一的 Canvas 适配器。每个实例只有一张原图、本页画布和自己的画笔与缓存。
 * 只开放下面列出的绘图、数组和数学操作。DOM、原型、网络、定时器及其它课文均不可达。
 */
import { linkScore, type Animation, type PaintHost } from '../../schema/animation-score.ts';
import type { LandscapeDesign } from '../../schema/book-scene.ts';
import { beginPixelFrame, pixelLoop, pixelStorage } from './scene-pixels.ts';
import * as ink from './garden-art.ts';
import * as paint from './scene-watercolor.ts';
import * as nature from './first-nature.ts';

const set=(s:string)=>new Set(s.split(' '));
const styles=set('globalAlpha fillStyle strokeStyle lineWidth globalCompositeOperation lineCap lineJoin shadowColor shadowOffsetY shadowOffsetX shadowBlur');
const drawing=set('save restore drawImage translate fillRect scale rotate beginPath lineTo moveTo stroke fill clip createLinearGradient quadraticCurveTo createRadialGradient clearRect ellipse bezierCurveTo arc closePath rect putImageData getImageData transform createImageData setLineDash resetTransform setTransform createPattern isPointInPath roundRect strokeRect');
const paths=set('moveTo lineTo bezierCurveTo quadraticCurveTo arc rect ellipse closePath addPath');
const arrays=set('map entries forEach slice push join findIndex reduce sort includes at every flatMap');
const numbers='PI sin cos abs hypot atan2 round floor min max pow sqrt exp tanh ceil sign'.split(' ');
const fail=(key:string):never=>{throw Error('画笔未开放或超过预算 '+key);};
type V=any;
const dict=(o:object)=>Object.assign(Object.create(null),o);
function plain(v:V):V{
  if(Array.isArray(v))return v.map(plain);
  if(!v||typeof v!=='object')return v;
  return dict(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])));
}

function adapter(canvas:HTMLCanvasElement,image:HTMLImageElement,data:Animation){
  const storage=pixelStorage(data.score);
  let pixels=0,objects=0,strokes=0,cells=0;
  function area(w:number,h:number) {
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<0||h<0||w>4096||h>4096||
        (pixels+=Math.ceil(w)*Math.ceil(h))>32_000_000||++objects>1024) fail('画幅');
  }
  function allocate(n:number) {
    if(!Number.isSafeInteger(n)||n<0||(cells+=n)>3_000_000)fail('点组');
    return n;
  }
  const pathSizes=new WeakMap<Path2D,number>();
  const pens=dict({...ink,...paint,...nature});
  for(const [k,fn] of Object.entries(pens) as [string,(...args:V[])=>V][]){
    if(['mix','seed','ease'].includes(k))continue;
    pens[k]=(...args:V[])=>{
      if(++strokes>150_000)fail('笔数');
      const [a,b,c,d,e]=args;
      switch(k){
        case 'brush':if(a!==canvas)fail(k);area(1350,1908);break;
        case 'figure':if(a!==image)fail(k);area(d-b,image.naturalHeight-c);break;
        case 'layer':area(a,b);break;
        case 'paperWash':area(750,Math.ceil(a*.75));break;
        case 'grain':area(192,192);break;
        case 'cut':area(d,e);break;
        case 'crown':area(a,a);break;
        case 'liftPaper':area(a.width,a.height);break;
        case 'willow':if(!(args[5]>0)||!(Math.abs(d/args[5])<12000))fail(k);break;
      }
      return fn(...args);
    };
  }
  const from=(src:V,fn:V)=>Array.from({length:allocate(src.length)},(v,i)=>fn(v,i));
  const viewport=Object.create(null);
  const api:PaintHost={
    pixelLoop,reserveGrid:allocate,
    globals:dict({
      undefined,Infinity,NaN,parseInt,viewport,brushes:pens,
      Math:dict(Object.fromEntries(numbers.map(k=>[k,Math[k as keyof Math]]))),
      Number,Array:dict({from}),
      Float32Array:dict({from:(v:V,fn:V)=>Float32Array.from(from(v,fn))}),
      document:dict({createElement:(tag:string)=>{
        if(tag!=='canvas')fail(tag);
        area(300,150);return document.createElement('canvas');
      }}),
    }),
    create(name,args){
      if(name==='Map')return new Map();
      if(name==='WeakMap')return new WeakMap();
      if(name==='Float32Array'){
        const n=allocate(args[0]);
        return storage(api,n,true)??new Float32Array(n);
      }
      if(name==='Path2D' && (!args.length||typeof args[0]==='string'||args[0] instanceof Path2D)){
        const size=args[0] instanceof Path2D?pathSizes.get(args[0])??1:(args[0]?.length??0)+1;
        allocate(size);
        const path=new Path2D(args[0]);
        pathSizes.set(path,size);
        return path;
      }
      return fail(name);
    },
    get(o,k){
      if(o instanceof CanvasRenderingContext2D && (styles.has(k)||k==='canvas'))return o[k as 'canvas'];
      if(o instanceof HTMLCanvasElement && (k==='width'||k==='height'))return o[k];
      if(o===image && ['width','height','naturalWidth','naturalHeight'].includes(k))return o[k];
      if(o instanceof ImageData && (k==='data'||k==='width'||k==='height'))return o[k];
      if(o instanceof Map && k==='size')return o.size;
      return fail(k);
    },
    put(o,k,v){
      if(o instanceof HTMLCanvasElement&&(k==='width'||k==='height')){
        area(k==='width'?v:o.width,k==='height'?v:o.height);o[k]=v;return;
      }
      if(o instanceof CanvasRenderingContext2D && styles.has(k)){
        if(k==='shadowBlur'&&!(v>=0&&v<=120))fail(k);
        (o as V)[k]=v;return;
      }
      fail(k);
    },
    invoke(o,k,a){
      if(o===Number && k==='isInteger')return Number.isInteger(a[0]);
      if(o instanceof CanvasRenderingContext2D && drawing.has(k)){
        if(++strokes>150_000)fail(k);
        if(k==='getImageData')area(a[2],a[3]);
        if(k==='createImageData')area(a[0],a[1]);
        if((k==='createImageData'&&a.length===2)||(k==='getImageData'&&a.length===4)){
          const [w,h]=a.slice(-2);
          const view=Number.isInteger(w)&&Number.isInteger(h)&&storage(api,w*h);
          if(view instanceof Uint8ClampedArray){
            if(k==='getImageData')view.set(o.getImageData(a[0],a[1],w,h).data);
            return new ImageData(view,w,h);
          }
        }
        return (o as V)[k](...a);
      }
      if(o instanceof HTMLCanvasElement&&k==='getContext'&&a[0]==='2d')return o.getContext('2d',a[1]);
      if(o instanceof CanvasGradient&&k==='addColorStop'){allocate(1);return o.addColorStop(a[0],a[1]);}
      if(o instanceof Path2D&&paths.has(k)){
        const size=k==='addPath'?pathSizes.get(a[0])??1:1;
        allocate(size);
        pathSizes.set(o,(pathSizes.get(o)??1)+size);
        return (o as V)[k](...a);
      }
      if((o instanceof Map||o instanceof WeakMap)&&['get','set','delete'].includes(k)){
        if(k==='set')allocate(1);
        return (o as V)[k](...a);
      }
      if(o instanceof Map&&k==='keys'){
        const keys=o.keys();
        return dict({next:()=>dict(keys.next())});
      }
      if(typeof o==='number'&&k==='toString')return o.toString(a[0]);
      if(typeof o==='string'&&k==='padStart'&&a[0]<=64)return o.padStart(a[0],a[1]);
      if((o instanceof Uint8ClampedArray||o instanceof Float32Array)&&k==='fill'){
        allocate(o.length);
        return o.fill(a[0],a[1],a[2]);
      }
      if((o instanceof Uint8ClampedArray||o instanceof Float32Array)&&k==='slice'){
        allocate(o.length);
        return o.slice(a[0],a[1]);
      }
      if(typeof o==='string'&&k==='slice')return o.slice(a[0],a[1]);
      if(Array.isArray(o)&&arrays.has(k)){
        allocate(k==='push'?a.length:o.length);
        if(k==='entries')return Array.from(o.entries());
        if(k==='flatMap')return o.flatMap((v,i)=>{
          const x=a[0](v,i,o);
          allocate(Array.isArray(x)?x.length:1);
          return x;
        });
        if(k==='join' && o.reduce((n,v)=>n+String(v).length,0)+o.length*String(a[0]??',').length>16384)fail(k);
        return (o as V)[k](...a);
      }
      return fail(k);
    },
  };
  const reset=()=>{
    beginPixelFrame(api);
    pixels=objects=strokes=cells=0;
    viewport.innerWidth=window.innerWidth;
    viewport.innerHeight=window.innerHeight;
  };
  reset();
  return {api,reset};
}

export function createAnimation(canvas:HTMLCanvasElement,image:HTMLImageElement,design:LandscapeDesign,
    offset:number,height:number,data:Animation){
  const {api,reset}=adapter(canvas,image,data);
  const draw=linkScore(data,design.renderer)(api,canvas,image,plain(design.art),offset,height);
  return (time:number,elapsed:number,...args:(number|boolean|undefined)[])=>{
    reset();
    draw(time,elapsed*data.speed,...args);
  };
}
