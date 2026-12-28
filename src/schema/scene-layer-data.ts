/**
 * 动景图层的只读画笔表。@ 从同篇 design.art 取值，time 是朗读秒数，t 是自然秒数。
 * sheets 只绘一次，frame 每帧按顺序绘制。数值只允许下表的运算，名字只能引用前面
 * 绑定的数。重复次数、表达式深度、总画笔开销和画布像素在分配图层之前核定。
 */
import type { LandscapeDesign } from './book-scene.ts';

export type SceneLayers = {
  v: 1; renderer: 'budtip' | 'tower' | 'waterfall'; size: [unknown, unknown];
  particles?: [number, unknown]; sheets: unknown[][]; frame: unknown[][];
};
type Value = { (): number; constant?: number };
type Slot = { value: number; constant?: number };
type Scope = Map<string, Slot>;
type Stops = [number,string][];
export type LayerMark = {
  kind: 'paint'; tool: string; path: string; tone: () => string; colors: string[];
  source: string; stops: Stops; coords: Value[];
};
export type LayerStep = LayerMark
  | { kind: 'bind'; slot: Slot; read: Value }
  | { kind: 'group'; test: Value; shown: LayerStep[]; hidden: LayerStep[] }
  | { kind: 'repeat'; slot: Slot; n: number; steps: LayerStep[] }
  | { kind: 'scatter'; slots: Slot[]; steps: LayerStep[] };
type Sheet = { name: string; width: number; height: number } & (
  { kind:'paper'; colors:string[]; length:number } |
  { kind:'cut'; x:number; y:number; dark:number; white:number; margin:number; path?:string } |
  { kind:'surface'; steps: LayerStep[] }
);
function guard(test: unknown): asserts test {
  if (!test) throw new Error('动景图层有误');
}
function list(a: unknown, lo: number, hi = lo): unknown[] {
  guard(Array.isArray(a) && a.length >= lo && a.length <= hi);
  return a;
}
function integer(n: unknown, hi: number, lo = 1) {
  guard(typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi);
  return n;
}
function name(n: unknown) {
  guard(typeof n === 'string' && /^[a-z][a-zA-Z0-9]{0,23}$/.test(n));
  return n;
}
function color(c: unknown) {
  guard(typeof c === 'string' && /^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(c));
  return c;
}
function bind(scope: Scope, key: unknown, constant?: number) {
  const id = name(key), slot = { value:constant ?? 0, constant };
  guard(!scope.has(id));
  scope.set(id, slot);
  return slot;
}
// 只折叠已知常量，时间、粒子、循环序号和随机数不能在验稿时提前求值。
function constant(n: number): Value {
  guard(Number.isFinite(n));
  return Object.assign(()=>n, {constant:n});
}
function range(v:Value, lo:number, hi:number) {
  guard(v.constant === undefined || v.constant >= lo && v.constant <= hi);
}
function ease(a: number,b: number,t: number) {
  const x = Math.min(1, Math.max(0, (t-a)/(b-a)));
  return x*x*(3-2*x);
}
const arithmetic: Record<string, (a:number,b:number,c:number,d:number,e:number) => number> = {
  '-': (a,b) => a-b, '/': (a,b) => a/b, '%': (a,b) => a%b, '<': (a,b) => Number(a<b),
  pow: Math.pow, exp: Math.exp, sin: Math.sin, cos: Math.cos, round: Math.round,
  seed: n => Math.abs(Math.sin(n*337.91+13.2)*17991.27)%1,
  ease, fade: (a,b,c,d,t) => ease(a,b,t)*(1-ease(c,d,t)), if: (a,b,c) => a ? b : c,
  min: (a,b,c) => Math.min(a,b,c),
};
// 每种画笔的数值参数个数。高成本画笔另限每帧总次数。
const counts: Record<string,number[]> = {
  alpha:[1], round:[0], move:[2], rotate:[1], scale:[2], clip:[0], image:[2,4,8],
  rect:[4], dot:[4,5], circle:[3], line:[5], curve:[7], fill:[0], stroke:[1], wash:[2],
  feather:[2], grain:[4], linear:[6], radial:[7], light:[4], bloom:[4], ripple:[5],
  dragonfly:[3], willow:[6],
};
const cost: Record<string,number> = {
  willow:200, dragonfly:120, grain:120, feather:120, image:50, wash:40, clip:40, fill:40, stroke:40,
  radial:35, linear:35, light:35, bloom:35, ripple:8, scale:5, move:5, rotate:5,
};

export function checkSceneLayers(input: unknown, design?: LandscapeDesign) {
  guard(input && typeof input === 'object' && !Array.isArray(input) &&
    Object.keys(input).every(k => ['v','renderer','size','particles','sheets','frame'].includes(k)));
  const data = input as SceneLayers;
  guard(data.v === 1 && ['budtip','tower','waterfall'].includes(data.renderer) &&
    (!design || design.renderer === data.renderer));
  // 首次验独立文件时只确认引用语法。配对验收时逐级检查自有字段，禁止访问原型。
  function art(key: unknown, placeholder: unknown): unknown {
    guard(typeof key === 'string' && /^@[a-z][a-zA-Z0-9]{0,23}(?:\.[a-zA-Z0-9]{1,24}){0,4}$/.test(key));
    guard(!/(^@|\.)(constructor|prototype)(\.|$)/.test(key));
    if (!design) return placeholder;
    let value: unknown = design.art;
    for (const part of key.slice(1).split('.')) {
      guard(value && typeof value === 'object');
      if (Array.isArray(value) && part === 'last') value = value.at(-1);
      else {
        guard(Object.hasOwn(value,part));
        value = (value as Record<string,unknown>)[part];
      }
    }
    return value;
  }
  function path(value:unknown) {
    const p = typeof value === 'string' && value.startsWith('@') ? art(value,'M0 0Z') : value;
    guard(typeof p === 'string' && p.length <= 1500 && /^M[MmLlHhVvQqCcTtZz0-9 .,-]+$/.test(p));
    const sizes: Record<string,number> = { M:2,L:2,H:1,V:1,Q:4,C:6,T:2,Z:0 };
    for (const [,command,args] of p.matchAll(/([a-z])([^a-z]*)/ig)) {
      const count = sizes[command.toUpperCase()], tokens = args.trim().split(/[ ,]+/).filter(Boolean);
      guard(count ? tokens.length > 0 && tokens.length % count === 0 : !tokens.length);
      guard(tokens.every(s => Math.abs(Number(s)) <= 8192));
    }
    return p;
  }
  let seed = 1, n = 0;
  if (data.particles !== undefined) {
    const [s,count] = list(data.particles,2);
    seed = integer(s,1_000_000);
    n = integer(typeof count === 'string' ? art(count,600) : count,600);
  }
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const particles = Array.from({length:n}, () => [random(),random(),random(),random()]);
  let nodes = 0, operations = 0, brushes = 0, pixels = 0;
  function value(x:unknown, scope:Scope, times:number, depth = 0, fixed = false): Value {
    guard(depth <= 14 && ++nodes <= 4096 && (operations += times) <= 240_000);
    if (typeof x === 'string' && x.startsWith('@')) {
      const field = art(x,1);
      if (!design) return () => 1;
      guard(typeof field === 'number');
      x = field;
    }
    if (typeof x === 'number') {
      guard(Math.abs(x) <= 8192);
      return constant(x);
    }
    if (typeof x === 'string') {
      const slot = scope.get(x);
      guard(slot);
      return slot.constant === undefined ? () => slot.value : constant(slot.constant);
    }
    const [op,...args] = list(x,1,7);
    guard(typeof op === 'string');
    if (op === 'random') { guard(fixed && !args.length); return random; }
    if (op === 'sample') {
      guard(args.length === 2);
      const points = list(art(args[0],[[0,0],[1,1]]),2,64) as number[][];
      guard(points.every((p,i) => list(p,2).every(a=>typeof a === 'number' && Math.abs(a)<=4096) &&
        (!i || p[0]>points[i-1][0])));
      const input = value(args[1],scope,times,depth+1,fixed);
      const sample = () => {
        const x = input();
        let k = 1;
        while (k < points.length-1 && points[k][0] < x) k++;
        const [x1,y1] = points[k-1], [x2,y2] = points[k];
        return y1 + (x-x1)/(x2-x1)*(y2-y1);
      };
      return design && input.constant !== undefined ? constant(sample()) : sample;
    }
    const f = args.map(a => value(a,scope,times,depth+1,fixed));
    let calc: Value;
    if (op === '+' || op === '*') {
      guard(f.length >= 2);
      calc = op === '+' ? () => f.reduce((v,a)=>v+a(),0) : () => f.reduce((v,a)=>v*a(),1);
    } else {
      guard(Object.hasOwn(arithmetic,op) && arithmetic[op].length === f.length);
      if (op === '/' || op === '%') guard(f[1].constant !== 0);
      const fn = arithmetic[op];
      calc = () => fn(f[0](),f[1]?.(),f[2]?.(),f[3]?.(),f[4]?.());
    }
    return f.every(a => a.constant !== undefined) ? constant(calc()) : calc;
  }
  const images = new Set(['ink']);
  function block(raw:unknown, parent:Scope, times:number, depth:number, fixed:boolean): LayerStep[] {
    guard(depth <= 10);
    const scope = new Map(parent);
    const read = (a:unknown) => value(a,scope,times,0,fixed);
    const nested = (a:unknown, next = scope, total = times) => block(a,next,total,depth+1,fixed);
    return list(raw,1,128).map((step):LayerStep => {
      const [tool,...args] = list(step,1,10);
      guard(typeof tool === 'string' && ++nodes<=4096 && (brushes += times*(Object.hasOwn(cost,tool)?cost[tool]:1)) <= 24_000);
      if (tool === 'bind') {
        const [key,x] = list(args,2), v = read(x);
        range(v,-8192,8192);
        return { kind:'bind', slot:bind(scope,key,v.constant), read:v };
      }
      if (tool === 'group') return { kind:'group', test:()=>1, shown:nested(list(args,1)[0]), hidden:[] };
      if (tool === 'when') {
        const [test,yes,no] = list(args,2,3);
        return { kind:'group', test:read(test), shown:nested(yes), hidden:no === undefined ? [] : nested(no) };
      }
      if (tool === 'repeat') {
        const [key,count,body] = list(args,3), m = integer(count,600), inner = new Map(scope);
        return { kind:'repeat', slot:bind(inner,key), n:m, steps:nested(body,inner,times*m) };
      }
      if (tool === 'scatter') {
        guard(n > 0 && !fixed);
        const inner = new Map(scope), slots = ['a','b','d','e'].map(key=>bind(inner,key));
        return { kind:'scatter', slots, steps:nested(list(args,1)[0],inner,times*n) };
      }
      guard(Object.hasOwn(counts,tool));
      const mark: LayerMark = { kind:'paint', tool, source:'', path:'', tone:()=>'', stops:[], colors:[], coords:[] };
      if (tool === 'image') {
        mark.source = name(args.shift());
        guard(images.has(mark.source));
      }
      if (['clip','fill','stroke','wash'].includes(tool)) mark.path = path(args.shift());
      if (tool === 'wash') {
        mark.colors = args.splice(2).map(color);
        guard(mark.colors.length === 3);
      }
      if (['rect','dot','circle','line','curve','fill','stroke','bloom','light'].includes(tool)) {
        const c = args.shift();
        if (tool === 'bloom' || tool === 'light') guard(color(c).length === 7);
        if (Array.isArray(c)) {
          const [test,a,b] = list(c,3), choose=read(test), yes=color(a), no=color(b);
          mark.tone = () => choose() ? yes : no;
        } else { const tone = color(c); mark.tone = () => tone; }
      }
      if (tool === 'linear' || tool === 'radial') {
        mark.stops = list(args.shift(),2,8).map(stop=>{
          const [at,tone] = list(stop,2);
          guard(typeof at === 'number' && at >= 0 && at <= 1);
          return [at,color(tone)];
        });
      }
      guard(counts[tool].includes(args.length));
      const coords = args.map(read);
      coords.forEach(v=>range(v,-8192,8192));
      if (tool === 'alpha') range(coords[0],0,1);
      if (tool === 'scale') coords.forEach(v=>range(v,-16,16));
      if (['stroke','line','curve'].includes(tool)) range(coords[0],0,128);
      if (['light','radial','circle','dot'].includes(tool)) range(coords[2],0,8192);
      if (tool === 'light') range(coords[3],0,1);
      if (tool === 'dot') range(coords[3],0,8192);
      if (tool === 'willow') {
        range(coords[2],0,512);
        range(coords[4],1,4);
      }
      mark.coords = coords;
      return mark;
    });
  }
  function dimension(x:unknown) {
    const size = value(x,new Map(),1).constant;
    // 带 @ 的复合尺寸要在配对时才能求值。
    return !design && size === undefined ? 1 : integer(size,2048);
  }
  function area(w:number,h:number) {
    guard((pixels += w*h) <= 5_000_000);
  }
  const [width,height] = list(data.size,2).map(dimension);
  area(width,height);
  const sheets: Sheet[] = list(data.sheets,0,10).map(sheet => {
    const [kind,id,...args] = list(sheet,5,10), key = name(id);
    guard(!images.has(key));
    let result: Sheet;
    if (kind === 'paper') {
      const length = integer(list(args,4)[0],2048);
      result = {kind,name:key,width:750,height:Math.ceil(length*.75),length,colors:args.slice(1).map(color)};
    } else if (kind === 'cut') {
      const [x,y,w,h,dark,white,margin] = list(args,7,8).slice(0,7).map(a=>integer(a,4096,0));
      guard(w && h && dark < white && white <= 255 && (!design || (x+w<=design.art.width && y+h<=design.art.height)));
      result = {kind,name:key,width:w,height:h,x,y,dark,white,margin,path:args.length===8?path(args[7]):undefined};
    } else {
      guard(kind === 'surface' && args.length === 3);
      result = {kind,name:key,width:dimension(args[0]),height:dimension(args[1]),steps:block(args[2],new Map(),1,0,true)};
    }
    area(result.width,result.height);
    images.add(key);
    return result;
  });
  const scope:Scope = new Map();
  bind(scope,'canvasW',design ? width : undefined); bind(scope,'canvasH',design ? height : undefined);
  const time = bind(scope,'time'), t = bind(scope,'t'), distance = bind(scope,'distance'), fold = bind(scope,'fold');
  return { width,height,sheets,particles,time,t,distance,fold,frame:block(data.frame,scope,1,0,false) };
}
