/**
 * 舞台把已检查的数值循环编成局部 WebAssembly。读写集中在同一片暂存区，
 * 避免逐像素回调 JS。小范围反复更新同一张大图时直接读写原数组。
 * 只从链接后的算式生成指令，资源包不能传入字节码、内存、导入或函数名。
 * 不支持的编排在执行前退回解释器，运行中出错则直接停笔，不能再执行一遍。
 */
import { ease } from './garden-art.ts';
import { mix, seed } from './scene-watercolor.ts';
import { scoreClosure, type PaintHost, type Step } from '../../schema/animation-score.ts';

type Frame=any[];
type Reader=(f:Frame)=>any;
type Resolve=(name:string)=>Reader|undefined;
type Run=(f:Frame,host:PaintHost)=>boolean;
type Pixels=Uint8ClampedArray|Float32Array|number[];
const unsupported=():never=>{throw Error('用解释器');};
const u=(n:number):number[]=>n<128?[n]:[128|(n&127),...u(n>>>7)];
const vector=(bytes:number[])=>[...u(bytes.length),...bytes];
const bits=new DataView(new ArrayBuffer(8));
const f64=(x:number)=>{
  bits.setFloat64(0,x,true);
  return [0x44,...new Uint8Array(bits.buffer)];
};
const arithmetic:Record<string,number>={'+':0xa0,'-':0xa1,'*':0xa2,'/':0xa3};
const compare:Record<string,number>={'===':0x61,'!==':0x62,'<':0x63,'>':0x64,'<=':0x65,'>=':0x66};
const math:Record<string,number>={ceil:0x9b,floor:0x9c,sqrt:0x9f,abs:0x99,min:0xa4,max:0xa5};
const builtins:Record<string,Function>={ease,mix,seed};
const scalar=new Set(['sin','cos','exp','round','pow','hypot','atan2','ease','mix','seed',...Object.keys(math)]);
const hasPixelStore=(n:Step):boolean=>Array.isArray(n)&&(
  (typeof n[0]==='string'&&['=','*=','+=','-='].includes(n[0])&&Array.isArray(n[1])&&n[1][0]==='index')||n.some(hasPixelStore)
);
const rejected=new Set(['constructor','__proto__','prototype']);
const pools=new WeakMap<PaintHost,WebAssembly.Memory>();
// 外层循环无法加速时，内层可能只写一个像素的几个通道。每帧限制大块拷贝总量，
// 达到上限后直接在原视图上工作，避免短循环反复搬运整张图。
const copied=new WeakMap<PaintHost,number>();
const copyLimit=64*1024*1024;
export function beginPixelFrame(host:PaintHost){copied.delete(host);}
const header=2048; // 256 个双精度参数
const pages=512; // 每个画笔至多 32 MiB，多个循环同步共用。只复制通过检查的输入，寻址不跨数组。
function memory(host:PaintHost,size:number){
  let pool=pools.get(host);
  const needed=Math.ceil(size/65536);
  if(!pool){pool=new WebAssembly.Memory({initial:needed,maximum:pages});pools.set(host,pool);}
  else if(pool.buffer.byteLength<size)pool.grow(needed-pool.buffer.byteLength/65536);
  return pool;
}

// 同一帧多次在局部范围内更新颜色、深度等缓冲时，把小数组直接分配在画笔自己的固定内存中。
// 永不 grow，避免 ImageData 或深度视图被分离。长循环的暂存区和这里不共用。
const mapped=new WeakMap<PaintHost,{pool:WebAssembly.Memory; next:number}>();
const localBounds=(n:any)=>n[0]==='loop'&&n[1]?.[1]?.[1]?.[0]==='$'&&n[2]?.[2]?.[0]==='$';
const repeated=(n:Step):boolean=>Array.isArray(n)&&((localBounds(n)&&hasPixelStore(n))||n.some(repeated));
export function pixelStorage(score:Step){
  let enabled:boolean|undefined;
  return (host:PaintHost,count:number,float=false)=>{
    if(!Number.isSafeInteger(count)||count<=0||count>500_000||typeof WebAssembly==='undefined')return;
    if(!(enabled??=repeated(score)))return;
    let arena=mapped.get(host);
    if(!arena){
      try{arena={pool:new WebAssembly.Memory({initial:32,maximum:32}),next:header};}
      catch{enabled=false;return;}
      mapped.set(host,arena);
    }
    const start=arena.next;
    if(start+4*count>arena.pool.buffer.byteLength)return;
    arena.next+=4*count;
    return float?new Float32Array(arena.pool.buffer,start,count):new Uint8ClampedArray(arena.pool.buffer,start,count*4);
  };
}

export function pixelLoop(node:Step,resolve:Resolve,charge:(cost?:number,depth?:number)=>number):Run|undefined{
  if(typeof WebAssembly==='undefined'||!Array.isArray(node)||(node[0]!=='block'&&!hasPixelStore(node)))return;
  const variants:Run[]=[];
  let done=false;
  return (frame,host)=>{
    // 绑定首轮的数组类型、长度和外层函数，以后每次运行前重新核对。
    for(const run of variants)if(run(frame,host))return true;
    // 同一笔触可能在不同尺寸的图层上复用。只为有限个布局专门化。
    if(done||variants.length>=6)return false;
    let run:Run;
    try{run=build(node,resolve,charge,frame,host);}
    catch{done=true;return false;}
    variants.unshift(run);
    return run(frame,host);
  };
}

function build(node:any,resolve:Resolve,charge:(cost?:number,depth?:number)=>number,sample:Frame,host:PaintHost):Run{
  const code:number[]=[], checks:((f:Frame)=>boolean)[]=[];
  const fields:number[]=[], init:number[]=[], externals=new Map<string,number>();
  const imports:Function[]=[], signatures:number[][]=[], bindings:number[]=[];
  function register(arity:number,fn:Function){
    const i=imports.push(fn)-1;
    if(i>=90)unsupported();
    signatures.push([0x60,arity,...Array(arity).fill(0x7c),1,0x7c]);
    bindings.push(1,109,1,33+i,0,i);
    return i;
  }
  const tick=register(1,(cost:number)=>{charge(cost);return 0;});
  const mod=register(2,(x:number,y:number)=>x%y),int32=register(1,(x:number)=>x|0);

  let size=0;
  const emit=(...bytes:number[])=>{if(code.length>48000)unsupported();code.push(...bytes);};
  const get=(i:number)=>emit(0x20,...u(i)),put=(i:number)=>emit(0x21,...u(i));
  const slot=()=>{if(size>=768)unsupported();return size++;};
  // 在循环内逐次判定剩余次数，仅退出和越限时跨一次 JS 边界。
  const fuel=slot(),remaining=register(0,()=>charge(0));
  init.push(0x10,remaining,0x21,fuel);
  const budget=(cost=1)=>{
    get(fuel);emit(...f64(cost),0xa1,0x22,fuel,...f64(0),0x63,0x04,0x40);
    emit(0x10,remaining);get(fuel);emit(0xa1,0x10,tick,0x1a,0x00,0x0b);
  };
  let locals=new Map<string,number>(),scope=0;
  const unique=(k:string)=>{if(locals.has(k)||typeof k!=='string')unsupported();};
  function bind(k:string){unique(k);const i=slot();locals.set(k,i);put(i);}
  function source(n:any):Reader{
    if(n[0]==='$'&&!locals.has(n[1])){
      if(batch&&!scope&&n[1]===grid?.name)unsupported();
      return resolve(n[1])??unsupported();
    }
    if(n[0]==='.'&&typeof n[2]==='string'&&!rejected.has(n[2])){
      const read=source(n[1]),k=n[2];
      return f=>{
        const v=read(f);
        if(v&&Object.getPrototypeOf(v)===null)return v[k];
        if((v instanceof Uint8ClampedArray||v instanceof Float32Array||Array.isArray(v))&&k==='length')return v.length;
        if(k==='data'&&typeof ImageData!=='undefined'&&v instanceof ImageData)return v.data;
        if(k==='canvas'&&typeof CanvasRenderingContext2D!=='undefined'&&v instanceof CanvasRenderingContext2D)return v.canvas;
        if((k==='width'||k==='height')&&typeof HTMLCanvasElement!=='undefined'&&v instanceof HTMLCanvasElement)return v[k];
      };
    }
    return unsupported();
  }
  const captures=new Map<number,NonNullable<ReturnType<typeof scoreClosure>>>();
  const writes=new Map<string,{name:string; put:number; local:number}>();
  function external(n:any){
    const key=scope+JSON.stringify(n);
    if(!externals.has(key)){
      const accessor=source(n),i=fields.length,l=slot();
      externals.set(key,l);fields.push(0);
      checks.push(f=>{
        const v=accessor(f);
        if(typeof v!=='number'&&(batch||typeof v!=='boolean'))return false;
        fields[i]=Number(v);return true;
      });
      if(i>=header/8)unsupported();
      init.push(0x41,0,0x2b,3,...u(i*8),0x21,...u(l));
    }
    get(externals.get(key)!);
  }

  // 以局部变量作扫描起点的短循环常见于三角网格，单帧会调用数千次，不能为每个三角形复制整张深度图。
  // 网格批次与描边可以一次处理整幅画，使用暂存区以便同时容纳普通数组和多个视图。
  const batch=node[0]==='block';
  const resident=!batch&&localBounds(node)?mapped.get(host)?.pool:undefined;
  const short=typeof node[2]?.[2]==='number'&&node[2][2]<=64;
  const direct=!batch&&!resident&&(short||localBounds(node)||(copied.get(host)??0)>=copyLimit);
  type Span={data:Pixels; offset:number; length:number; width:number; dirty:boolean};
  type Region={span:Span; base?:number; limit?:number};
  const spans:Span[]=[], buffers=new Map<string,Region>();
  const load=register(2,(n:number,i:number)=>spans[n].data[i]);
  const store=register(3,(n:number,i:number,v:number)=>{
    const a=spans[n].data;
    if(!Number.isInteger(i)||i<0||i>=a.length)throw Error('像素越界');
    a[i]=v;return v;
  });
  let bytesUsed=header;
  const widthOf=(v:any)=>v instanceof Uint8ClampedArray?1:v instanceof Float32Array?4:Array.isArray(v)?8:0;
  // 一个 ArrayBuffer 可包含互不相交的深度和颜色视图。只有字节区间重叠时不能分开复制。
  function overlaps(a:Pixels,b:Pixels){
    return !Array.isArray(a)&&!Array.isArray(b)&&a.buffer===b.buffer&&
      a.byteOffset<b.byteOffset+b.byteLength&&b.byteOffset<a.byteOffset+a.byteLength;
  }
  function reserve(read:Reader):Span{
    const data=read(sample),width=widthOf(data);
    if(!width||!data.length||spans.length>=48)unsupported();
    if(!resident&&spans.some(s=>overlaps(s.data,data)))unsupported();
    if(resident&&(data.buffer!==resident.buffer||data.byteOffset<header))unsupported();
    const span={data,width,length:data.length,offset:resident?data.byteOffset:direct?spans.length:bytesUsed,dirty:false};
    if(!direct&&!resident)bytesUsed+=Math.ceil(data.length*width/8)*8;
    if(bytesUsed>pages*65536)unsupported();
    checks.push(f=>{
      const v=read(f);
      if(widthOf(v)!==width||v.length!==span.length)return false;
      if(resident&&(v.buffer!==resident.buffer||v.byteOffset!==span.offset))return false;
      if(width===8)for(let i=0;i<v.length;i++)if(typeof v[i]!=='number')return false;
      span.data=v;return true;
    });
    spans.push(span);
    return span;
  }
  function region(n:any,write=false){
    const key=scope+JSON.stringify(n);
    const ref=refOf(n);
    if(!ref&&!buffers.has(key))buffers.set(key,{span:reserve(source(n))});
    const r=ref?('array' in ref?ref.array:unsupported()):buffers.get(key)!;
    if(write){
      if(r.span.width===8)unsupported();
      r.span.dirty=true;
    }
    if(r.base!==undefined&&(n[0]!=='.'||n[1][0]!=='$'||locals.get(n[1][1])!==-1))unsupported();
    return r;
  }
  // 从一组普通记录按序号取标量和图层。序号由编排计算，画布本身不能进入数值程序。
  function selectFields(pattern:any[],item:any){
    if(direct||item[0]!=='index'||scope)unsupported();
    const read=source(item[1]),list=read(sample);
    if(!Array.isArray(list)||!list.length||list.length>16)unsupported();
    const count=list.length;
    checks.push(f=>Array.isArray(read(f))&&read(f).length===count);
    const index=slot();value(item[2]);put(index);
    const columns=new Map<number,number[]>();
    for(const [key,k,def] of pattern.slice(1)){
      if(def[0]!=='void'||typeof k!=='string'||rejected.has(key))unsupported();
      unique(k);
      const access=(i:number)=>(f:Frame)=>{
        const r=read(f)[i];if(r&&Object.getPrototypeOf(r)===null)return r[key];
      };
      const values=Array.from({length:count},(_,i)=>access(i)(sample));
      if(values.every(x=>typeof x==='number')){
        const dest=slot();locals.set(k,dest);
        checks.push(f=>values.every((x,i)=>access(i)(f)===x));
        columns.set(dest,values);
      }else{
        const group=values.map((_,i)=>reserve(f=>{
          const image=access(i)(f);
          if(image&&(Object.getPrototypeOf(image)===null||typeof ImageData!=='undefined'&&image instanceof ImageData))return image.data;
        }));
        if(!group.every(s=>s.width===1))unsupported();
        group.forEach(s=>{s.dirty=true;});
        const base=slot(),limit=slot();locals.set(k,-1);
        columns.set(base,group.map(s=>s.offset));columns.set(limit,group.map(s=>s.length));
        const key=scope+JSON.stringify(['.',['$',k],'data']);
        if(buffers.has(key))unsupported();
        buffers.set(key,{span:group[0],base,limit});
      }
    }
    for(let i=0;i<count;i++){
      get(index);emit(...f64(i),0x61,0x04,0x40);
      for(const [dest,values] of columns){emit(...f64(values[i]));put(dest);}
      emit(0x05);
    }
    emit(0x00,...Array(count).fill(0x0b)); // 非法下标直接中止
  }
  // 将下标限制在本数组内。非法读取的数值计算得到 NaN，非法写入和解释器一样终止。
  const pos=slot(),result=slot();
  function index(r:Region,at:number,write:boolean){
    const {span,limit,base}=r;
    if(direct){emit(...f64(span.offset));get(at);return;}
    if(at!==pos){get(at);put(pos);}
    get(pos);emit(0x9d);get(pos);emit(0x61);get(pos);emit(...f64(0),0x66,0x71);
    get(pos);if(limit===undefined)emit(...f64(span.length));else get(limit);
    emit(0x63,0x71,0x04,0x7c);
    get(pos);emit(0xaa);
    if(span.width>1)emit(0x41,Math.log2(span.width),0x74);
    if(base!==undefined){get(base);emit(0xaa,0x6a);}
    if(!write){
      emit(...(span.width===1?[0x2d,0]:span.width===4?[0x2a,2]:[0x2b,3]),...u(base===undefined?span.offset:0));
      if(span.width!==8)emit(span.width===1?0xb8:0xbb);
      emit(0x05,...f64(NaN),0x0b);
    }
  }
  function save(target:any,v:any,op:string){
    const r=region(target[1],true);
    const at=slot();value(target[2]);put(at);
    index(r,at,true);
    if(op!=='='){index(r,at,false);if(direct)emit(0x10,load);}
    value(v);
    if(op!=='=')emit(arithmetic[op[0]]);
    if(direct){emit(0x10,store);return;}
    put(result);get(result);
    if(r.span.width===1){
      // Uint8ClampedArray 舍入到最近偶数，含恰好 .5 的分界。
      emit(...f64(255),0xa4,0x9e,0xfc,3,0x3a,0);
    }else emit(0xb6,0x38,2);
    emit(...u(r.base===undefined?r.span.offset:0));get(result);emit(0x05,0x00,0x0b);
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
  // 局部插值和噪声函数可捕获采样表。只展开直线求值、末尾返回标量的函数。
  // 解析自由变量时从定义处开始查找，调用处同名的 x、y 等不能遮蔽它们。
  type Lambda={node:any; env:Map<string,number>; from:Resolve; id:number};
  let lambdas=new Map<string,Lambda>(),depth=0,expanded=0,maxDepth=0;
  const closures=new Map<Function,Lambda>(),seenFns=new Set<string>(),compared=new Set<string>();
  function inline(fn:Lambda,args:any[]){
    const [,params,body]=fn.node;
    if(++expanded>80||params.length!==args.length)unsupported();
    const outer={locals,lambdas,resolve,scope};
    const incoming=args.map(a=>{const i=slot();value(a);put(i);return i;});
    if(++depth>8)unsupported();
    maxDepth=Math.max(maxDepth,depth);
    locals=new Map(fn.env);resolve=fn.from;scope=fn.id;lambdas=new Map();
    for(const [i,[name,d,rest]] of params.entries()){
      if(rest||d[0]!=='void'||typeof name!=='string')unsupported();
      locals.set(name,incoming[i]);
    }
    budget();
    const parts=body[0]==='block'?body.slice(1):[body];
    for(const part of parts.slice(0,-1)){
      if(part[0]!=='bind')unsupported();
      for(const [name,v] of part.slice(1)){
        if(v[0]==='fn'){
          if(lambdas.has(name)||typeof name!=='string')unsupported();
          lambdas.set(name,{node:v,env:new Map(locals),from:resolve,id:scope});
        }else{value(v);bind(name);}
      }
    }
    if(parts.at(-1)?.[0]!=='return')unsupported();
    value(parts.at(-1)[1]);
    ({locals,lambdas,resolve,scope}=outer);depth--;
  }
  function invoke(callee:any,args:any[]){
    const name=callee[0]==='$'?callee[1]:callee[0]==='.'?callee[2]:'';
    if(callee[0]==='$'&&lambdas.has(name))return inline(lambdas.get(name)!,args);
    const ref=source(callee),fn=ref(sample),tag=name+':'+args.length;
    if(typeof fn!=='function')unsupported();
    const key=scope+JSON.stringify(callee);
    if(!seenFns.has(key)){seenFns.add(key);checks.push(f=>ref(f)===fn);}
    if(!scalar.has(name)||fn!==(builtins[name]??Math[name as keyof Math])){
      // 批次只展开直接调用的画笔，顶点投影和着色表达式限于无副作用的内置数学运算。
      if(batch)unsupported();
      if(!closures.has(fn)){
        const c=scoreClosure(fn)??unsupported();
        captures.set(closures.size+1,c);
        closures.set(fn,{node:c.node,env:new Map(),from:k=>()=>c.read(k),id:closures.size+1});
      }
      return inline(closures.get(fn)!,args);
    }
    if(!args.length||args.length>8)unsupported();
    if(name==='mix'||name==='ease'){
      if(args.length!==3)unsupported();
      return interpolate(name,args);
    }
    if(name==='min'||name==='max'||args.length===1&&Object.hasOwn(math,name)){
      value(args[0]);
      if(name!=='min'&&name!=='max')emit(math[name]);
      for(const x of args.slice(1)){value(x);emit(math[name]);}
    }else{
      if(!functions.has(tag))functions.set(tag,register(args.length,fn));
      for(const arg of args)value(arg);
      emit(0x10,functions.get(tag)!);
    }
  }
  // 负槽只表示编译期引用。行、顶点、缓冲区都不能作为数值使用，也不能自行构造地址。
  type Ref={row:number}|{point:number}|{array:Region};
  const refs:Ref[]=[];
  const reference=(r:Ref)=>-1-refs.push(r);
  const deref=(id:number)=>refs[-id-2]; // -1 保留给不允许数值读取的局部对象。
  const refOf=(n:any)=>n[0]==='$'?deref(locals.get(n[1])??0):undefined;
  let grid:{read:Reader;name:string;rows:number;cols:number}|undefined;
  const columns=new Map<string,number>(),inputsByKey=new Map<string,number>();
  function column(k:string){
    return columns.get(k)??unsupported();
  }
  // 输入按字段铺成双精度列，行列分别检查。输出是本次调用的局部投影表，绝不回写原顶点。
  function pack(f:Frame,buffer:ArrayBuffer){
    const {read,rows,cols}=grid!,table=read(f);
    if(!Array.isArray(table)||table.length!==rows)return false;
    const data=new Float64Array(buffer);
    let at=0;
    for(let j=0;j<rows;j++){
      const row=table[j];
      if(!Array.isArray(row)||row.length!==cols)return false;
      for(let i=0;i<cols;i++){
        const point=row[i];
        if(!point||Object.getPrototypeOf(point)!==null)return false;
        for(const [k,offset] of inputsByKey){
          const value=point[k];
          if(typeof value!=='number')return false;
          data[offset/8+at]=value;
        }
        at++;
      }
    }
    return true;
  }
  function project(binding:any){
    const [name,map]=binding[1],outer=map[3],inner=outer?.[2]?.[1],fn=inner?.[3];
    const one=(f:any)=>f?.[0]==='fn'&&f[1].length===1&&f[1][0][1][0]==='void'&&!f[1][0][2];
    const row=outer?.[1]?.[0]?.[0],pattern=fn?.[1]?.[0]?.[0],body=fn?.[2];
    if(!host.reserveGrid||map[1]?.[0]!=='$'||map.length!==4||!one(outer)||typeof row!=='string'||outer[2][0]!=='return'||
      inner?.[0]!=='method'||inner[1]?.[0]!=='$'||inner[1][1]!==row||inner[2]!=='map'||inner.length!==4||
      !one(fn)||pattern?.[0]!=='fields'||body?.[0]!=='block'||body.at(-1)?.[0]!=='return'||
      body.at(-1)[1][0]!=='object')unsupported();
    const read=source(map[1]),v=read(sample);
    if(!Array.isArray(v)||!Array.isArray(v[0])||!v[0].length||v.length*v[0].length>65536)unsupported();
    const rows=v.length,cols=v[0].length,count=rows*cols;
    grid={read,name,rows,cols};
    const space=()=>{
      const offset=bytesUsed;bytesUsed+=count*8;
      if(bytesUsed>pages*65536||inputsByKey.size+columns.size>=32)unsupported();
      return offset;
    };
    // 两层 map 分别调用一次行回调和每个点的回调，和解释器共用调用深度与帧额度。
    maxDepth=2;budget(rows+count);
    const index=slot();
    emit(...f64(0));put(index);
    emit(0x03,0x40);
    unique(row);locals.set(row,-1);
    for(const [key,local,def] of pattern.slice(1)){
      if(def[0]!=='void'||typeof local!=='string'||rejected.has(key))unsupported();
      if(!inputsByKey.has(key))inputsByKey.set(key,space());
      get(index);emit(0xaa,0x2b,3,...u(inputsByKey.get(key)!));bind(local);
    }
    for(const part of body.slice(1,-1)){
      if(part[0]!=='bind')unsupported();
      run(part);
    }
    for(const [key,x] of body.at(-1)[1].slice(1)){
      if(columns.has(key)||rejected.has(key))unsupported();
      const offset=space();columns.set(key,offset);
      get(index);emit(0xaa);value(x);emit(0x39,3,...u(offset));
    }
    get(index);emit(...f64(8),0xa0,0x22,...u(index),...f64(count*8),0x63,0x0d,0,0x0b);
    locals.clear();
  }
  // 先限行再限列，避免超出一行的下标落在下一行或相邻的字段列。
  function checkedIndex(n:any,length:number){
    const i=slot();value(n);put(i);
    get(i);emit(0x9d);get(i);emit(0x61);get(i);emit(...f64(0),0x66,0x71);
    get(i);emit(...f64(length),0x63,0x71,0x45,0x04,0x40,0x00,0x0b);
    get(i);
  }
  function gridIndex(n:any):number{
    const [,obj,at]=n;
    const base=obj[0]==='index'?deref(gridIndex(obj)):refOf(obj);
    const i=slot();
    if(base){
      if(!('row' in base))return unsupported();
      checkedIndex(at,grid!.cols);get(base.row);emit(0xa0,...f64(8),0xa2);put(i);
      return reference({point:i});
    }
    if(!grid||obj[0]!=='$'||locals.has(obj[1])||grid.name!==obj[1])return unsupported();
    checkedIndex(at,grid.rows);emit(...f64(grid.cols),0xa2);put(i);
    return reference({row:i});
  }
  // 将一批相同画笔调用放进同一段循环。被调用者只能取顶点字段和原有视图，
  // 自由变量依然按定义处解析；早退只越过本次调用，循环和调用分别扣费。
  function paintCall(n:any){
    if(depth||scope||n[1][0]!=='$'||++expanded>80)unsupported();
    const read=source(n[1]),fn=read(sample),captured=scoreClosure(fn)??unsupported();
    const [,params,body]=captured.node as any;
    if(body[0]!=='block'||params.length!==n.length-2||!hasPixelStore(body))unsupported();
    checks.push(f=>read(f)===fn);
    const entries=new Map<string,number>();
    for(const [i,[k,d,rest]] of params.entries()){
      if(typeof k!=='string'||d[0]!=='void'||rest)unsupported();
      const arg=n[i+2];
      entries.set(k,arg[0]==='index'?gridIndex(arg):reference({array:region(arg)}));
    }
    const outer={locals,resolve,scope};
    locals=entries;resolve=k=>()=>captured.read(k);scope=-expanded;
    budget();maxDepth=Math.max(maxDepth,1);
    emit(0x02,0x40);
    for(const part of body.slice(1)){
      if(part[0]==='if'&&part[2][0]==='return'&&part[2][1][0]==='void'&&part[3].length===1&&part[3][0]==='block'){
        condition(part[1]);emit(0x0d,0);
      }else if(part[0]==='bind')run(part);
      else if(part[0]==='loop')nested(part,0);
      else unsupported();
    }
    emit(0x0b);({locals,resolve,scope}=outer);
  }
  function condition(n:any){
    const op=n[0];
    if(Object.hasOwn(compare,op)){
      if(op==='==='||op==='!=='){
        // 类型未知的局部值不能用数值比较代替严格相等。外层变量（如页码）按每次实值核对。
        const fixed=(x:any):Reader|undefined=>{
          if(!Array.isArray(x))return ()=>x;
          if(x[0]==='$'&&!locals.has(x[1])){compared.add(x[1]);return source(x);}
        };
        const a=fixed(n[1]),b=fixed(n[2]);
        if(a&&b){
          const same=a(sample)===b(sample);
          checks.push(f=>(a(f)===b(f))===same);emit(0x41,Number(same===(op==='===')));return;
        }
        const literal=(x:any)=>typeof x==='number'||(x?.[0]==='pre-'&&typeof x[1]==='number');
        const number=(x:any)=>['index','-','*','/','%','&','|','pre-'].includes(x?.[0]);
        if(!(number(n[1])&&literal(n[2])||number(n[2])&&literal(n[1])))unsupported();
      }
      value(n[1]);value(n[2]);emit(compare[op]);
    }else if(op==='&&'||op==='||'){
      condition(n[1]);emit(0x04,0x7f);
      if(op==='&&'){condition(n[2]);emit(0x05,0x41,0);}
      else{emit(0x41,1,0x05);condition(n[2]);}
      emit(0x0b);
    }else if(op==='pre!'){condition(n[1]);emit(0x45);}
    else{value(n);put(result);get(result);emit(...f64(0),0x62);get(result);get(result);emit(0x61,0x71);}
  }
  function integer(n:any){
    value(n);put(result);get(result);emit(0x99,...f64(2147483648),0x63,0x04,0x7f);
    get(result);emit(0xaa,0x05);get(result);emit(0x10,int32,0xaa,0x0b);
  }
  function value(n:any):void{
    // 批次中的标量还会用作网格下标。布尔值可以控制分支，但不可作为数值槽或下标。
    if(batch&&(typeof n==='boolean'||n?.[0]==='pre!'||Object.hasOwn(compare,n?.[0])))unsupported();
    if(typeof n==='number'||typeof n==='boolean'){emit(...f64(Number(n)));return;}
    if(!Array.isArray(n))return unsupported();
    const [op,a,b,c]=n;
    if(op==='$'&&locals.has(a)){const i=locals.get(a)!;if(i<0)unsupported();get(i);return;}
    if(op==='.'&&batch){
      const point=refOf(a);
      if(point&&'point' in point){get(point.point);emit(0xaa,0x2b,3,...u(column(b)));return;}
    }
    if(op==='$'||op==='.')return external(n);
    if(op==='index'){value(b);put(pos);index(region(a),pos,false);if(direct)emit(0x10,load);return;}
    if(op==='call')return invoke(a,n.slice(2));
    if(op==='method')return invoke(['.',a,b],n.slice(3));
    if(op==='pre-'){value(a);emit(0x9a);return;}
    if(op==='?'){condition(a);emit(0x04,0x7c);value(b);emit(0x05);value(c);emit(0x0b);return;}
    if(op==='&&'||op==='||'){
      const temp=slot();value(a);put(temp);get(temp);emit(...f64(0),0x62);get(temp);get(temp);emit(0x61,0x71);
      if(op==='||')emit(0x45);
      emit(0x04,0x7c);value(b);emit(0x05);get(temp);emit(0x0b);return;
    }
    if(Object.hasOwn(compare,op)||op==='pre!'){condition(n);emit(0xb8);return;}
    if(op==='='&&a[0]==='index'&&!depth&&!batch)return save(a,b,op);
    // 例如带数值种子的纸纹函数。只允许写自己的数值槽，完成后才把最终种子写回。
    if(op==='='&&a[0]==='$'&&depth&&!locals.has(a[1])){
      const name=a[1],key=scope+JSON.stringify(a);
      external(a);emit(0x1a);
      const local=externals.get(key)!;
      if(!writes.has(key)){
        const outer=captures.get(scope)?.writable(name)??unsupported();
        if([...writes.values()].some(w=>w.name===name))unsupported();
        writes.set(key,{name,local,put:register(1,(v:number)=>{outer.set(v);return 0;})});
      }
      value(b);emit(0x22,...u(local));return;
    }
    if(Object.hasOwn(arithmetic,op)){value(a);value(b);emit(arithmetic[op]);return;}
    if(op==='|'||op==='&'){integer(a);integer(b);emit(op==='|'?0x72:0x71,0xb7);return;}
    if(op==='%'){
      // 安全整数的正数取余用 i64，浮点及负数仍按 JS（含 -0）。
      const x=slot(),y=slot();value(a);put(x);value(b);put(y);
      for(const i of [x,y]){
        get(i);emit(0x9d);get(i);emit(0x61);get(i);emit(...f64(0),0x64,0x71);
        get(i);emit(...f64(2**53),0x63,0x71);
      }
      emit(0x71,0x04,0x7c);get(x);emit(0xb0);get(y);emit(0xb0,0x82,0xb9,0x05);
      get(x);get(y);emit(0x10,mod,0x0b);return;
    }
    unsupported();
  }
  function change(n:any){
    const [op,a,b]=n;
    if(batch&&!scope&&op==='call')return paintCall(n);
    if(batch&&!scope&&op==='='&&a[0]==='.'){
      const point=refOf(a[1]);
      if(!point||!('point' in point))return unsupported();
      get(point.point);emit(0xaa);value(b);emit(0x39,3,...u(column(a[2])));return;
    }
    if(op===','){change(a);change(b);return;}
    if(!['=','+=','*=','-=','post++','post--','pre++','pre--'].includes(op))unsupported();
    if(a[0]==='index'){
      if(b===undefined)unsupported();
      save(a,b,op);emit(0x1a);return;
    }
    if(a[0]!=='$'||!locals.has(a[1]))unsupported();
    const i=locals.get(a[1])!;
    if(i<0)unsupported();
    if(op!=='=')get(i);
    value(b===undefined?1:b);
    if(op!=='=')emit(arithmetic[op.includes('-')?'-':op==='*='?'*':'+']);
    put(i);
  }
  function nested(n:any,level:number){
    const outer=locals;
    locals=new Map(outer);run(n,level);locals=outer;
  }
  function run(n:any,level=0){
    const [op,a,b,c,d]=n;
    switch(op){
      case 'block':
        for(const part of n.slice(1)){
          if(part[0]==='loop'||part[0]==='block')nested(part,level);else run(part,level);
        }
        return;
      case 'bind':
        for(const [key,v] of n.slice(1)){
          if(Array.isArray(key)&&key[0]==='fields'){selectFields(key,v);continue;}
          if(batch&&!scope&&v[0]==='index'){unique(key);locals.set(key,gridIndex(v));continue;}
          if(v[0]==='void'&&!batch)emit(...f64(NaN));else value(v);
          bind(key);
        }
        return;
      case 'if':condition(a);emit(0x04,0x40);nested(b,level+1);emit(0x05);nested(c,level+1);emit(0x0b);return;
      case 'each':{
        // 固定的短偏移表先求值再展开，例如同时比较上方与左方的色差。
        if(b[0]!=='array'||b.length>9)unsupported();
        const incoming=b.slice(1).map((v:any)=>{const i=slot();value(v);put(i);return i;});
        budget(1+incoming.length/16);
        const outer=locals;
        for(const addr of incoming){
          budget();locals=new Map(outer);unique(a);locals.set(a,addr);
          emit(0x02,0x40);run(c);emit(0x0b);locals=outer;
        }
        return;
      }
      case 'continue':emit(0x0c,...u(level));return;
      case 'do':change(a);return;
      case 'loop':
        if(a[0]!=='bind')unsupported();
        run(a);
        emit(0x02,0x40,0x03,0x40);
        condition(b);emit(0x45,0x0d,1);budget();
        emit(0x02,0x40);nested(d,0);emit(0x0b);
        change(c);emit(0x0c,0,0x0b,0x0b);return;
      default:unsupported();
    }
  }
  if(batch){
    project(node[1]);
    for(const loop of node.slice(2))nested(loop,0);
    if(writes.size||!spans.some(s=>s.dirty))unsupported();
  }else run(node);
  emit(0x10,remaining);get(fuel);emit(0xa1,0x10,tick,0x1a);
  for(const [id,w] of writes){
    if(compared.has(w.name)||[...externals.keys()].some(k=>k!==id&&k.endsWith(JSON.stringify(['$',w.name]))))unsupported();
    get(w.local);emit(0x10,w.put,0x1a);
  }
  if(!spans.length||checks.length>256)unsupported();
  const body=vector([1,...u(size),0x7c,...init,...code,0x0b]);
  // m.mem 只在模块内部可见，模块唯一导出为无参数的循环入口。
  const bytes=new Uint8Array([0,97,115,109,1,0,0,0,
    1,...vector([signatures.length+1,...signatures.flat(),0x60,0,0]),
    2,...vector([imports.length+1,...bindings,1,109,3,109,101,109,2,1,0,...u(pages)]),
    3,...vector([1,imports.length]),7,...vector([1,1,102,0,imports.length]),10,...vector([1,...body])]);
  const m:WebAssembly.ModuleImports=Object.fromEntries(imports.map((fn,i)=>[String.fromCharCode(33+i),fn]));
  const module=new WebAssembly.Module(bytes),pool=resident??memory(host,bytesUsed);
  m.mem=pool;
  const exec=new WebAssembly.Instance(module,{m}).exports.f as ()=>void;
  let inputs=new Float64Array(pool.buffer,0,fields.length);
  return f=>{
    for(const check of checks)if(!check(f))return false;
    if(maxDepth)charge(0,maxDepth);
    if(inputs.buffer!==pool.buffer)inputs=new Float64Array(pool.buffer,0,fields.length);
    inputs.set(fields);
    if(resident||direct){exec();return true;}
    const total=(copied.get(host)??0)+2*(bytesUsed-header);
    if(total>copyLimit){copied.set(host,copyLimit);return false;}
    copied.set(host,total);
    if(grid&&!pack(f,pool.buffer))return false;
    const raw=new Uint8Array(pool.buffer,0,bytesUsed);
    for(let i=0;i<spans.length;i++){
      const {data,offset}=spans[i];
      if(Array.isArray(data))new Float64Array(raw.buffer,offset,data.length).set(data);
      else{
        // 同一组像素经不同变量别名引用时，分开复制会丢写入顺序。
        for(let j=0;j<i;j++){
          const other=spans[j].data;
          if(overlaps(other,data))return false;
        }
        raw.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),offset);
      }
    }
    if(grid)host.reserveGrid!(grid.rows*(grid.cols+1));
    exec();
    for(const {dirty,data,offset} of spans)if(dirty&&!Array.isArray(data)){
      new Uint8Array(data.buffer,data.byteOffset,data.byteLength).set(raw.subarray(offset,offset+data.byteLength));
    }
    return true;
  };
}
