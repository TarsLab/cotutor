/**
 * 连页动景的指令检查和解释器。制包、安装和舞台使用同一个链接过程，链接时不执行任何画笔。
 * 只把有限的运算连成闭包。名称在链接时解析为局部槽位，绘图能力由舞台逐项授予。
 * 没有 JS 源码求值、全局对象查找、原型链查找、文件或网络指令。
 */
import type { SceneBrushes } from './scene-brush-data.ts';
export type Step = string | number | boolean | null | Step[];
export type Animation = { v:3; renderer:SceneBrushes['renderer']; speed:number; score:Step };

// 表达式返回数、色值、点组、局部记录、编排函数或不透明画笔。外部对象只经下列接口读写。
type Value = any;
type Frame = Value[];
type Eval = (frame:Frame)=>Value;
type PixelLoop=(frame:Frame,host:PaintHost)=>boolean;
export interface PaintHost {
  reserveGrid?:(cells:number)=>void; // 投影表消去后，仍按两层 map 的合计长度扣点组额度。
  pixelLoop?:(node:Step,resolve:(name:string)=>Eval|undefined,charge:(cost?:number,depth?:number)=>number)=>PixelLoop|undefined;
  globals:Record<string,Value>;
  get:(object:Value,key:string)=>Value;
  put:(object:Value,key:string,value:Value)=>void;
  invoke:(object:Value,key:string,args:Value[])=>Value;
  create:(name:string,args:Value[])=>Value;
}
const invalid = (why='') :never => { throw Error('动景编排无效 '+why); };
const names = (s:string)=>new Set(s.split(' '));
const globals=names('undefined Infinity NaN parseInt viewport brushes Math document Array Float32Array Number');
const constructors=names('Path2D Map WeakMap Float32Array');
const methods=names('save restore rect closePath drawImage translate fillRect scale rotate addColorStop beginPath lineTo moveTo stroke fill clip finish max createLinearGradient quadraticCurveTo createRadialGradient clearRect min ellipse reserve abs getContext bezierCurveTo arc floor putImageData map entries getImageData from sqrt forEach transform panel sin slice ceil atan2 pow margin createImageData push join start setLineDash resetTransform round exp findIndex setTransform reduce hypot sort isInteger createPattern cos roundRect body includes isPointInPath createElement padStart toString get set tanh draw strokeRect sign addPath at every delete next keys flatMap');
const assignments=names('= += *= -= ??= post++ post-- pre++ pre--');
const stop=Symbol(), next=Symbol();
const keyOf=(key:Value):string=>{
  if(typeof key!=='string'||!/^[a-zA-Z_$][\w$]{0,63}$/.test(key) || (Object.hasOwn(Object.prototype,key)&&key!=='toString') ||
      ['prototype','caller','callee','arguments'].includes(key)) invalid('名称 '+String(key).slice(0,64));
  return key;
};
const bounded=(v:Value)=>typeof v==='string'&&v.length>16384?invalid('字符串过长'):v;
const list=(x:Value):Value[]=>Array.isArray(x)?x:invalid('列表');
const branch=(x:Value):Value[]=>{const v=list(x);if(!v.length||typeof v[0]!=='string')invalid('指令');return v;};
function sequence(runs:Eval[]):Eval{
  if(runs.length===1)return runs[0];
  return f=>{
    for(let i=0;i<runs.length;i++){const r=runs[i](f);if(r!==undefined)return r;}
  };
}
const record=(v:Value)=>v && typeof v==='object' && Object.getPrototypeOf(v)===null;
const numeric=(v:Value)=>Array.isArray(v)||v instanceof Float32Array||v instanceof Uint8ClampedArray;
function readField(host:PaintHost,obj:Value,key:string) {
  if(obj==null||typeof obj==='function') return invalid('读取 '+key);
  if(record(obj))return obj[key];
  if(typeof obj==='string'||numeric(obj)) return key==='length'?obj.length:invalid(key);
  return host.get(obj,key);
}
function read(host:PaintHost,obj:Value,key:Value) {
  if(typeof key==='number' && Number.isInteger(key) && numeric(obj)) return obj[key];
  return readField(host,obj,keyOf(key));
}
function writeField(host:PaintHost,obj:Value,key:string,v:Value){
  if(record(obj))obj[key]=v;
  else host.put(obj,key,v);
}
function write(host:PaintHost,obj:Value,key:Value,v:Value){
  if(typeof key==='number'&&Number.isInteger(key)&&numeric(obj)&&key>=0&&key<obj.length){obj[key]=v;return;}
  writeField(host,obj,keyOf(key),v);
}
function call(fn:Value,args:Value[]) {
  if(typeof fn!=='function'||args.length>128) return invalid('调用');
  return fn(...args);
}

function containsFunction(step:Step):boolean{
  return Array.isArray(step)&&(step[0]==='fn'||step.some(containsFunction));
}
type Captures=Map<string,{depth:number; index:number}>;
type Scope={slots:Map<string,number>; parent?:Scope; depth:number; size:{n:number}; captured?:Captures};
const inner=(s:Scope,fn=false):Scope=>({slots:new Map(),parent:s,depth:s.depth+Number(fn),size:fn?{n:1}:s.size});
function declare(s:Scope,name:string){
  if(s.slots.has(keyOf(name))||s.size.n>=2048)invalid('重复或过多的局部变量 '+name);
  const index=s.size.n++;
  s.slots.set(name,index);
  return index;
}
function slot(s:Scope,name:string,link=true){
  keyOf(name);
  for(let p:Scope|undefined=s;p;p=p.parent){
    const i=p.slots.get(name);
    if(i!==undefined){
      const depth=s.depth-p.depth;
      // 按链接时实际引用的槽位记录闭包，不在运行后重新查找可能已被同名局部变量遮住的名称。
      if(link&&depth)for(let q=s;q!==p;q=q.parent!)q.captured?.set(name,{depth:q.depth-p.depth-1,index:i});
      const frame=depth===0?(f:Frame)=>f:depth===1?(f:Frame)=>f[0]:(f:Frame)=>{
        for(let k=0;k<depth;k++) f=f[0];
        return f;
      };
      const get:Eval=depth===0?f=>f[i]:depth===1?f=>f[0][i]:depth===2?f=>f[0][0][i]:f=>frame(f)[i];
      return {i,frame,get};
    }
  }
}

// 只有本解释器建立的函数可以供像素循环分析。按需查外层槽位，避免复制变量后读到旧值。
type NumberSlot={owner:unknown; index:number; set:(value:number)=>void};
const closures=new WeakMap<object,{node:Step; parent:Frame; captured:Captures; globals:PaintHost['globals']}>();
export function scoreClosure(fn:unknown) {
  const item=typeof fn==='function'?closures.get(fn):undefined;
  if(!item)return;
  const locate=(name:string)=>{
    const ref=item.captured.get(name);
    if(!ref)return;
    let owner=item.parent;
    for(let i=0;i<ref.depth;i++)owner=owner[0];
    return {owner,index:ref.index};
  };
  return {
    node:item.node,
    read(name:string):Value{
      const ref=locate(name);
      if(ref)return ref.owner[ref.index];
      if(globals.has(name))return item.globals[name];
    },
    // 随机数种子等可跨次调用保留。只允许同步实际捕获的数值槽，不写全局或对象。
    writable(name:string):NumberSlot|undefined{
      const ref=locate(name);
      if(!ref)return;
      const {owner,index}=ref;
      if(typeof owner[index]!=='number')return;
      return {owner,index,set(value){
        if(typeof owner[index]!=='number'||typeof value!=='number')invalid('数值槽');
        owner[index]=value;
      }};
    },
  };
}
export function linkScore(data:Animation,renderer:string) {
  if(!data||data.v!==3||data.renderer!==renderer||typeof renderer!=='string'||!Number.isFinite(data.speed)||
      data.speed<.25||data.speed>2||Object.keys(data).some(k=>!['v','renderer','speed','score'].includes(k))) invalid('版本或篇名');
  let count=0;
  function inspect(n:Step,depth:number) {
    if(++count>42000||depth>100) invalid('指令过多或嵌套过深');
    if(Array.isArray(n)) {for(const v of n) inspect(v,depth+1);return;}
    if(n!==null&&typeof n!=='boolean'&&!(typeof n==='number'&&Number.isFinite(n))&&!(typeof n==='string'&&n.length<=8192)) invalid('常量');
  }
  inspect(data.score,0);
  let host:PaintHost, fuel=0, calls=0;
  const charge=(cost=1,depth=0)=>{
    if(calls+depth>64)invalid('调用过深');
    if(!Number.isFinite(cost)||cost<0||(fuel-=cost)<0)invalid('超过运算限额');
    return fuel;
  };
  function bind(pattern:Value,s:Scope):(f:Frame,v:Value)=>void{
    if(typeof pattern==='string'){
      const i=declare(s,pattern);
      return (f,v)=>{f[i]=v;};
    }
    const [type,...parts]=branch(pattern);
    if(type!=='items'&&type!=='fields') invalid('解构');
    const setters=parts.map((part,i)=>{
      if(!part) return;
      const [key,p,d]=list(part),k=type==='items'?i:keyOf(key),set=bind(p,s),init=expr(d,s);
      if(typeof k==='string')return (f:Frame,v:Value)=>{
        const x=readField(host,v,k);
        set(f,x===undefined?init(f):x);
      };
      return (f:Frame,v:Value)=>{const x=read(host,v,k);set(f,x===undefined?init(f):x);};
    });
    return (f,v)=>{for(const set of setters)set?.(f,v);};
  }
  function values(args:Value[],s:Scope,array=false):Eval{
    const limit=array?4096:128;
    if(args.length>limit)invalid('列表太长');
    const spread=args.map(x=>Array.isArray(x)&&x[0]==='spread');
    const parts=args.map((x,i)=>expr(spread[i]?x[1]:x,s));
    if(!spread.includes(true)){
      // 常见画布命令直接构造定长实参。每次交付新数组，宿主保留参数或嵌套回调时互不干扰。
      const [a,b,c,d,e]=parts;
      if(!array)switch(parts.length){
        case 0:return ()=>[];
        case 1:return f=>[a(f)];
        case 2:return f=>[a(f),b(f)];
        case 3:return f=>[a(f),b(f),c(f)];
        case 4:return f=>[a(f),b(f),c(f),d(f)];
        case 5:return f=>[a(f),b(f),c(f),d(f),e(f)];
      }
      return f=>{
        if(array)charge(1+parts.length/16);
        const out=new Array(parts.length);
        for(let i=0;i<parts.length;i++)out[i]=parts[i](f);
        return out;
      };
    }
    return f=>{
      const out:Value[]=[];
      parts.forEach((part,i)=>{
        const v=part(f);
        if(out.length+(spread[i]?list(v).length:1)>limit)invalid('展开过长');
        if(!spread[i])out.push(v);
        else if(list(v).length<=128)out.push(...v);
        else invalid('展开过长');
      });
      return out;
    };
  }
  function expr(n:Value,s:Scope):Eval{
    if(!Array.isArray(n)) {
      if(n===undefined)invalid('缺少表达式');
      return ()=>n;
    }
    const [op,a,b,c]=branch(n);
    if(op==='void')return ()=>undefined;
    if(op==='$'){
      const ref=slot(s,a);
      if(ref)return ref.get;
      if(!globals.has(a))invalid('未知名称 '+a);
      return ()=>host.globals[a];
    }
    if(op==='fn'){
      const sub=inner(s,true);
      const captured:Captures=sub.captured=new Map();
      const formals=list(a);
      const simple=formals.every(p=>typeof p?.[0]==='string'&&p[1]?.[0]==='void'&&!p[2]);
      const params=formals.map(p=>{
        const [pat,d,rest]=list(p),init=expr(d,sub),set=bind(pat,sub);
        return (f:Frame,args:Value[],i:number)=>set(f,rest?args.slice(i):args[i]===undefined?init(f):args[i]);
      });
      const run=statement(b,sub);
      return parent=>{
        const fn=(...args:Value[])=>{
          charge();
          if(calls>=64)invalid('调用过深');
          calls++;
          try {
            const f:Frame=[parent];
            if(simple)for(let i=0;i<params.length;i++)f[i+1]=args[i];
            else for(let i=0;i<params.length;i++)params[i](f,args,i);
            return run(f)?.value;
          } finally {calls--;}
        };
        closures.set(fn,{node:n,parent,captured,globals:host.globals});
        return fn;
      };
    }
    if(op==='object'){
      const props=n.slice(1).map(pair=>{const [key,x]=list(pair);return {key:keyOf(key),value:expr(x,s)};});
      return f=>{const obj=Object.create(null);for(const p of props)obj[p.key]=p.value(f);return obj;};
    }
    if(op==='array') return values(n.slice(1),s,true);
    if(op==='text'){
      const parts=n.slice(1).map(x=>expr(x,s));
      return f=>{let v='';for(const p of parts)v=bounded(v+p(f));return v;};
    }
    if(op==='new'){
      if(!constructors.has(a))invalid('构造');
      const args=values(n.slice(2),s);
      return f=>host.create(a,args(f));
    }
    if(assignments.has(op)){
      const [kind,obj,key]=branch(a),right=n.length===3?expr(b,s):()=>1;
      const update=(old:Value,f:Frame)=>op==='='?right(f):op==='??='?old??right(f):op==='*='?old*right(f):
        op.includes('-')?old-right(f):bounded(old+right(f));
      const post=op.startsWith('post');
      if(kind==='$'){
        const {frame,i}=slot(s,obj)??invalid('写入未声明变量 '+obj);
        if(op==='=')return f=>frame(f)[i]=right(f);
        if(op==='post++'&&n.length===2)return f=>{
          const env=frame(f),old=env[i];env[i]=bounded(old+1);return old;
        };
        return f=>{const env=frame(f),old=env[i],v=update(old,f);env[i]=v;return post?old:v;};
      }
      if(kind==='array' && op==='='){
        const refs=a.slice(1).map((v:Value)=>{
          if(branch(v)[0]!=='$')invalid('解构赋值');
          return slot(s,v[1])??invalid('未声明的解构变量');
        });
        return f=>{
          const source=list(right(f));
          refs.forEach(({frame,i}:NonNullable<ReturnType<typeof slot>>,j:number)=>{frame(f)[i]=source[j];});
          return source;
        };
      }
      if(kind==='.') {
        const object=expr(obj,s),k=keyOf(key);
        return f=>{
          const o=object(f),old=op==='='?undefined:readField(host,o,k),v=update(old,f);
          writeField(host,o,k,v);return post?old:v;
        };
      }
      if(kind!=='index')invalid('写入目标');
      const object=expr(obj,s),index=expr(key,s);
      return f=>{
        const o=object(f),k=index(f),old=op==='='?undefined:read(host,o,k),v=update(old,f);
        write(host,o,k,v);return post?old:v;
      };
    }
    const x=expr(a,s);
    if(op==='.'||op==='?.'){
      const key=keyOf(b);
      // 具名字段在链接时已检查一次。像素网格里的坐标会被重复读取数十万次。
      return f=>{const o=x(f);return op==='?.'&&o==null?undefined:readField(host,o,key);};
    }
    if(op==='call'||op==='maybeCall'){
      if(op==='call'&&n.length<=10&&!n.slice(2).some(v=>Array.isArray(v)&&v[0]==='spread')){
        const args=n.slice(2).map(v=>expr(v,s)),[a,b,c,d,e,g,h,j]=args;
        switch(args.length){
          case 0:return f=>x(f)();
          case 1:return f=>x(f)(a(f));
          case 2:return f=>x(f)(a(f),b(f));
          case 3:return f=>x(f)(a(f),b(f),c(f));
          case 4:return f=>x(f)(a(f),b(f),c(f),d(f));
          case 5:return f=>x(f)(a(f),b(f),c(f),d(f),e(f));
          case 6:return f=>x(f)(a(f),b(f),c(f),d(f),e(f),g(f));
          case 7:return f=>x(f)(a(f),b(f),c(f),d(f),e(f),g(f),h(f));
          case 8:return f=>x(f)(a(f),b(f),c(f),d(f),e(f),g(f),h(f),j(f));
        }
      }
      const args=values(n.slice(2),s);
      return f=>{const fn=x(f);return op==='maybeCall'&&fn==null?undefined:call(fn,args(f));};
    }
    if(op==='method'||op==='maybeMethod'){
      const key=keyOf(b),args=values(n.slice(3),s);
      if(!methods.has(key)) invalid('未开放的画笔方法 '+key);
      return f=>{
        const o=x(f);
        if(op==='maybeMethod'&&o==null)return;
        const params=args(f);
        return record(o)?call(o[key],params):host.invoke(o,key,params);
      };
    }
    if(op==='pre-')return f=>-x(f);
    if(op==='pre+')return f=>+x(f);
    if(op==='pre!')return f=>!x(f);
    const y=expr(b,s);
    // 在链接时选择运算，逐点绘制时少一次间接调用。字面数值无需再取槽，
    // 仍保持原表达式的运算顺序、精度、短路及字符串上限。
    switch(op){
      case 'index':return f=>read(host,x(f),y(f));
      case '?':{const z=expr(c,s);return f=>x(f)?y(f):z(f);}
      case '&&':return f=>x(f)&&y(f);
      case '||':return f=>x(f)||y(f);
      case '??':return f=>x(f)??y(f);
      case '+':return typeof a==='number'?f=>bounded(a+y(f)):typeof b==='number'?f=>bounded(x(f)+b):f=>bounded(x(f)+y(f));
      case '-':return typeof a==='number'?f=>a-y(f):typeof b==='number'?f=>x(f)-b:f=>x(f)-y(f);
      case '*':return typeof a==='number'?f=>a*y(f):typeof b==='number'?f=>x(f)*b:f=>x(f)*y(f);
      case '/':return typeof b==='number'?f=>x(f)/b:f=>x(f)/y(f);
      case '%':return typeof b==='number'?f=>x(f)%b:f=>x(f)%y(f);
      case '**':return f=>x(f)**y(f);
      case '===':return f=>x(f)===y(f);
      case '!==':return f=>x(f)!==y(f);
      case '<':return typeof b==='number'?f=>x(f)<b:f=>x(f)<y(f);
      case '>':return f=>x(f)>y(f);
      case '<=':return f=>x(f)<=y(f);
      case '>=':return f=>x(f)>=y(f);
      case '&':return f=>x(f)&y(f);
      case '|':return f=>x(f)|y(f);
      case '>>':return f=>x(f)>>y(f);
      case ',':return f=>{x(f);return y(f);};
      default:return invalid('运算 '+op);
    }
  }
  function accelerated(n:Step,s:Scope,fallback:Eval):Eval{
    let kernel:PixelLoop|undefined|null=null;
    return f=>{
      if(kernel===null)kernel=host.pixelLoop?.(n,name=>{
        const ref=slot(s,name,false);
        if(ref)return ref.get;
        if(globals.has(name))return ()=>host.globals[name];
      },charge);
      if(!kernel?.(f,host))return fallback(f);
    };
  }
  // 只有局部投影表的全部使用者都是紧随其后的扫描，才允许画笔省去中间对象。
  // 原语句仍逐条链接，包含闭包捕获、参数和字段检查，任一条件不符即原样执行。
  function statements(parts:Value[],sub:Scope){
    const body:Eval[]=[];
    let tried=false;
    for(let i=0;i<parts.length;i++){
      const n=parts[i];
      if(n[0]==='def')continue;
      const first=statement(n,sub);
      const name=n[1]?.[0],init=n[1]?.[1];
      if(tried||n[0]!=='bind'||n.length!==2||typeof name!=='string'||init?.[0]!=='method'||init[2]!=='map'||
         init[3]?.[2]?.[1]?.[2]!=='map'||parts[i+1]?.[0]!=='loop'){body.push(first);continue;}
      // 每个块最多扫描一次，避免大量相邻声明造成二次方开销。
      tried=true;
      const uses=(x:Value):boolean=>Array.isArray(x)&&((x[0]==='$'&&x[1]===name)||x.some(uses));
      let end=i+1;
      while(parts[end]?.[0]==='loop'&&uses(parts[end]))end++;
      if(end===i+1||parts.some((x,j)=>(j<=i||j>=end)&&uses(x))){body.push(first);continue;}
      const group=parts.slice(i,end),runs=[first,...group.slice(1).map(x=>statement(x,sub))];
      body.push(accelerated(['block',...group],sub,sequence(runs)));
      i=end-1;
    }
    return body;
  }
  function statement(n:Value,s:Scope):Eval{
    const [op,a,b,c,d]=branch(n);
    switch(op){
      case 'block':{
        const sub=inner(s),parts=n.slice(1),defs=parts.filter((x:Step)=>branch(x)[0]==='def');
        const ids=defs.map((x:Value)=>declare(sub,x[1]));
        const body=statements(parts,sub);
        return sequence([...defs.map((x:Value,i:number)=>{
          const make=expr(x[2],sub);
          return (f:Frame)=>{f[ids[i]]=make(f);};
        }),...body]);
      }
      case 'bind':return sequence(n.slice(1).map((part:Value)=>{
        const [pat,v]=list(part),init=expr(v,s);
        if(typeof pat==='string'){
          const i=declare(s,pat);
          return (f:Frame)=>{f[i]=init(f);};
        }
        const set=bind(pat,s);
        return (f:Frame)=>{set(f,init(f));};
      }));
      case 'do':{const run=expr(a,s);return f=>{run(f);};}
      case 'return':{const run=expr(a,s);return f=>({value:run(f)});}
      case 'fail':return ()=>invalid('图集或画幅错误');
      case 'break':return ()=>stop;
      case 'continue':return ()=>next;
      case 'if':{
        const test=expr(a,s),yes=statement(b,inner(s)),no=statement(c,inner(s));
        return f=>test(f)?yes(f):no(f);
      }
      case 'loop':{
        // 延迟绘制的闭包要保留本轮坐标。只给含闭包的循环创建逐轮环境，其余像素循环复用局部槽。
        const capture=containsFunction(d);
        const sub=inner(s,capture),init=statement(a,sub),test=expr(b,sub),update=expr(c,sub),body=statement(d,sub);
        return accelerated(n,s,f=>{
          if(capture)f=[f];
          for(init(f);test(f);update(f)){
            charge();
            const r=body(f);
            if(r===stop)break;
            if(r!==undefined&&r!==next)return r;
            if(capture)f=f.slice();
          }
        });
      }
      case 'each':{
        const capture=containsFunction(c);
        const sub=inner(s,capture),set=bind(a,sub),items=expr(b,s),body=statement(c,sub);
        return f=>{
          const vs=items(f);
          if(!Array.isArray(vs))invalid('遍历对象');
          for(const v of vs){
            charge();
            const local=capture?[f]:f;
            set(local,v);
            const r=body(local);
            if(r===stop)break;
            if(r!==undefined&&r!==next)return r;
          }
        };
      }
      default:return invalid('语句 '+op);
    }
  }
  const root=branch(data.score);
  if(root[0]!=='block'||root.length<3||branch(root.at(-1))[0]!=='return')invalid('入口');
  const start=statement(data.score,{slots:new Map(),depth:0,size:{n:1}});
  return (api:PaintHost,...args:Value[])=>{
    // 一个链接结果属于一个画布，跨页或新旧课复用原始指令即可。
    if(host)invalid('画笔已绑定');
    host=api;fuel=9_000_000;
    const paint=call(start([])?.value,args);
    if(typeof paint!=='function')invalid('缺少帧画笔');
    return (...frame:Value[])=>{fuel=2_000_000;paint(...frame);};
  };
}
