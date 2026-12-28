/**
 * 指令解释器的可选数值快路。逐像素着色时，逐算式调用闭包会阻塞翻页。
 * 只从已链接指令中的标量、局部变量、定长像素数组和数值循环生成 WebAssembly。
 * 无线性内存，不接受任何外部字节码或导入名。每轮与解释器共用预算。
 * 不支持的运算、环境禁用 WASM 或数据类型不合，都回到原解释器。
 */
import type { PaintHost, Step } from '../../schema/animation-score.ts';

type Frame=any[];
type Reader=(f:Frame)=>any;
type Run=(f:Frame,host:PaintHost)=>boolean;
const unsupported=():never=>{throw Error('用解释器');};
const u=(n:number):number[]=>n<128?[n]:[128|(n&127),...u(n>>>7)];
const vector=(bytes:number[])=>[...u(bytes.length),...bytes];
const f64=(x:number)=>{
  const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,x,true);
  return [0x44,...new Uint8Array(v.buffer)];
};
const arithmetic:Record<string,number>={'+':0xa0,'-':0xa1,'*':0xa2,'/':0xa3};
const compare:Record<string,number>={'===':0x61,'!==':0x62,'<':0x63,'>':0x64,'<=':0x65,'>=':0x66};
const math:Record<string,number>={ceil:0x9b,floor:0x9c,sqrt:0x9f,abs:0x99,min:0xa4,max:0xa5};
const scalar=new Set(['sin','cos','exp','round','pow','hypot','atan2','ease','mix','seed',...Object.keys(math)]);
const hasPixelStore=(n:Step):boolean=>Array.isArray(n)&&(
  (typeof n[0]==='string'&&['=','*=','+=','-='].includes(n[0])&&Array.isArray(n[1])&&n[1][0]==='index')||n.some(hasPixelStore)
);
const rejected=new Set(['constructor','__proto__','prototype']);
export function pixelLoop(node:Step,resolve:(name:string)=>Reader|undefined,charge:()=>void):Run|undefined{
  if(typeof WebAssembly==='undefined'||!hasPixelStore(node))return;
  try{return build(node,resolve,charge);}
  catch{return;} // 生成阶段尚未读取任何画面或执行任何动作。
}

function build(node:Step,resolve:(name:string)=>Reader|undefined,charge:()=>void):Run{
  const code:number[]=[], locals=new Map<string,number>(), externals=new Map<string,number>();
  const checks:((f:Frame,h:PaintHost)=>boolean)[]=[], buffers:(Uint8ClampedArray|Float32Array)[]=[];
  const fields:number[]=[], init:number[]=[];
  const imports:Function[]=[], signatures:number[][]=[], bindings:number[]=[];
  function register(arity:number,fn:Function){
    const i=imports.push(fn)-1;
    if(i>=90)unsupported();
    signatures.push([0x60,arity,...Array(arity).fill(0x7c),1,0x7c]);
    // 模块名 m，字段依次为单字节可打印字符。
    bindings.push(1,109,1,33+i,0,i);
    return i;
  }
  const tick=register(0,()=>{charge();return 0;});
  const mod=register(2,(x:number,y:number)=>x%y),or=register(2,(a:number,b:number)=>a|b),and=register(2,(a:number,b:number)=>a&b);
  const load=register(2,(n:number,i:number)=>buffers[n][i]);
  const store=register(3,(n:number,i:number,v:number)=>{buffers[n][i]=v;return v;});
  const read=register(1,(i:number)=>fields[i]);
  let size=0;
  const emit=(...bytes:number[])=>{code.push(...bytes);};
  const get=(i:number)=>emit(0x20,...u(i)),put=(i:number)=>emit(0x21,...u(i));
  const slot=()=>{if(size>=180)unsupported();return size++;};
  const keys=new Map<string,number>();
  function source(n:any):Reader{
    if(n[0]==='$'&&!locals.has(n[1]))return resolve(n[1])??unsupported();
    if(n[0]==='.'&&typeof n[2]==='string'&&!rejected.has(n[2])){
      const read=source(n[1]),k=n[2];
      return f=>{
        const v=read(f);
        if(v&&Object.getPrototypeOf(v)===null)return v[k];
        if((v instanceof Uint8ClampedArray||v instanceof Float32Array)&&k==='length')return v.length;
        if(k==='data'&&typeof ImageData!=='undefined'&&v instanceof ImageData)return v.data;
      };
    }
    return unsupported();
  }
  function buffer(n:any){
    const key=JSON.stringify(n);
    if(!keys.has(key)){
      const read=source(n),i=keys.size;
      keys.set(key,i);
      checks.push(f=>{
        const v=read(f);
        if(!(v instanceof Uint8ClampedArray||v instanceof Float32Array))return false;
        buffers[i]=v;return true;
      });
    }
    emit(...f64(keys.get(key)!));
  }
  function external(n:any){
    const key=JSON.stringify(n);
    if(!externals.has(key)){
      const accessor=source(n),i=externals.size,l=slot();
      externals.set(key,l);
      checks.push(f=>{
        const v=accessor(f);
        if(typeof v!=='number'&&typeof v!=='boolean')return false;
        fields[i]=Number(v);return true;
      });
      init.push(...f64(i),0x10,read,0x21,...u(l));
    }
    get(externals.get(key)!);
  }
  const functions=new Map<string,number>();
  // 线性插值和缓动是最频繁的逐像素运算，顺序与水彩画笔保持一致。
  function interpolate(name:string,args:any[]){
    const a=slot(),b=slot(),t=slot();
    value(args[0]);put(a);value(args[1]);put(b);value(args[2]);put(t);
    if(name==='mix'){
      get(a);get(b);get(a);emit(0xa1);get(t);emit(0xa2,0xa0);
    }else{
      get(t);get(a);emit(0xa1);get(b);get(a);emit(0xa1,0xa3,...f64(1),0xa4,...f64(0),0xa5);put(t);
      get(t);get(t);emit(0xa2,...f64(3),...f64(2));get(t);emit(0xa2,0xa1,0xa2);
    }
  }
  function invoke(callee:any,args:any[]){
    const name=callee[0]==='$'?callee[1]:callee[0]==='.'?callee[2]:'';
    if(!scalar.has(name)||!args.length||args.length>8)unsupported();
    const ref=source(callee),tag=name+':'+args.length;
    checks.push((f,h)=>ref(f)===(h.globals.Math[name]??h.globals.brushes[name]));
    if(name==='mix'||name==='ease'){
      if(args.length!==3)unsupported();
      return interpolate(name,args);
    }
    if((name==='min'||name==='max') || (args.length===1&&Object.hasOwn(math,name))){
      value(args[0]);
      if(name!=='min'&&name!=='max')emit(math[name]);
      for(const x of args.slice(1)){value(x);emit(math[name]);}
    }else{
      if(!functions.has(tag)){
        const native=(Math as any)[name];
        const fn=native??((x:number)=>Math.abs(Math.sin(x*337.91+13.2)*17991.27)%1);
        functions.set(tag,register(args.length,fn));
      }
      for(const arg of args)value(arg);
      emit(0x10,functions.get(tag)!);
    }
  }
  function condition(n:any){
    const op=n[0];
    if(Object.hasOwn(compare,op)){value(n[1]);value(n[2]);emit(compare[op]);}
    else if(op==='&&'||op==='||'){condition(n[1]);condition(n[2]);emit(op==='&&'?0x71:0x72);}
    else if(op==='pre!'){condition(n[1]);emit(0x45);}
    else{value(n);emit(...f64(0),0x62);}
  }
  function value(n:any):void{
    if(typeof n==='number'||typeof n==='boolean'){emit(...f64(Number(n)));return;}
    if(!Array.isArray(n))return unsupported();
    const [op,a,b,c]=n;
    if(op==='$'&&locals.has(a)){get(locals.get(a)!);return;}
    if(op==='$'||op==='.')return external(n);
    if(op==='index'){buffer(a);value(b);emit(0x10,load);return;}
    if(op==='call')return invoke(a,n.slice(2));
    if(op==='method')return invoke(['.',a,b],n.slice(3));
    if(op==='pre-'){value(a);emit(0x9a);return;}
    if(op==='?'){condition(a);emit(0x04,0x7c);value(b);emit(0x05);value(c);emit(0x0b);return;}
    if(Object.hasOwn(compare,op)||op==='pre!'){condition(n);emit(0xb8);return;}
    if(op==='='){
      if(a[0]!=='index')unsupported();
      buffer(a[1]);value(a[2]);value(b);emit(0x10,store);return;
    }
    if(Object.hasOwn(arithmetic,op)){value(a);value(b);emit(arithmetic[op]);return;}
    if(op==='%'||op==='|'||op==='&'){value(a);value(b);emit(0x10,op==='%'?mod:op==='|'?or:and);return;}
    unsupported();
  }
  function change(n:any){
    const [op,a,b]=n;
    if(op===','){change(a);change(b);return;}
    if(!['=','+=','*=','-=','post++','post--','pre++','pre--'].includes(op))unsupported();
    if(a[0]==='index'){
      buffer(a[1]);value(a[2]);
      if(op!=='=')value(a);
      value(b);
      if(op!=='=')emit(arithmetic[op[0]]);
      emit(0x10,store,0x1a);return;
    }
    if(a[0]!=='$'||!locals.has(a[1]))unsupported();
    const i=locals.get(a[1])!;
    if(op!=='=')get(i);
    value(b??1);
    if(op!=='=')emit(arithmetic[op.includes('-')?'-':op==='*='?'*':'+']);
    put(i);
  }
  function run(n:any,depth=0){
    const [op,a,b,c,d]=n;
    switch(op){
      case 'block':for(const part of n.slice(1))run(part,depth);return;
      case 'bind':
        for(const [key,v] of n.slice(1)){
          if(typeof key!=='string'||locals.has(key))unsupported();
          value(v);const i=slot();locals.set(key,i);put(i);
        }
        return;
      case 'if':condition(a);emit(0x04,0x40);run(b,depth+1);emit(0x05);run(c,depth+1);emit(0x0b);return;
      case 'continue':emit(0x0c,...u(depth));return;
      case 'do':change(a);return;
      case 'loop':
        if(a[0]!=='bind')unsupported();
        run(a);
        emit(0x02,0x40,0x03,0x40); // block exit，loop test
        condition(b);emit(0x45,0x0d,1,0x10,tick,0x1a);
        emit(0x02,0x40);run(d);emit(0x0b); // continue 落到步进
        change(c);emit(0x0c,0,0x0b,0x0b);return;
      default:unsupported();
    }
  }
  run(node);
  if(!keys.size||code.length>24000||checks.length>128)unsupported();
  const body=vector([1,...u(size),0x7c,...init,...code,0x0b]);
  const bytes=new Uint8Array([0,97,115,109,1,0,0,0,
    1,...vector([signatures.length+1,...signatures.flat(),0x60,0,0]),
    2,...vector([imports.length,...bindings]),
    3,...vector([1,imports.length]),7,...vector([1,1,102,0,imports.length]),10,...vector([1,...body])]);
  const m=Object.fromEntries(imports.map((fn,i)=>[String.fromCharCode(33+i),fn]));
  const exec=new WebAssembly.Instance(new WebAssembly.Module(bytes),{m}).exports.f as ()=>void;
  return (f,h)=>{
    for(const check of checks)if(!check(f,h))return false;
    exec();return true;
  };
}
