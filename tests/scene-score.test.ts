/**
 * 解释器的定长参数与局部槽位回归。记录原始画笔调用，不依赖浏览器、素材或像素加速。
 * 像素循环只能取得当前编排闭包对应的外部变量，读取时要保留每轮与每页的独立状态。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { compileAnimation } from '../src/memory/scene-compiler.ts';
import { linkScore, scoreClosure, type PaintHost } from '../src/schema/animation-score.ts';

const lines:unknown[][]=[];
const deny=():never=>{throw Error('不应访问外部对象');};
const host:PaintHost={
  globals:{Math:Object.assign(Object.create(null),{sin:Math.sin})},
  get:deny,put:deny,create:deny,
  invoke(_o,method,args){
    assert.equal(method,'lineTo');
    lines.push(args);
  },
};
function compile(code:string){
  return compileAnimation('pebbles',()=>code);
}

// 同一帧内多次调用，保留传入的数组以检查它们不会被下一笔覆盖。
const sizes=Array.from({length:11},(_,i)=>i);
const commands=sizes.map(n=>'emit('+Array(n).fill('x++').join(',')+');').join('\n');
const argumentsScore=compile(`
  export function createPebblesPainter(c){
    function emit(...values){ c.lineTo(...values); }
    function at(x,y=1){ return x*2+y; }
    function pair(x,y){ return 10*x+y; }
    return t=>{
      let x=t;
      ${commands}
      c.lineTo(at(3),at(3,4),pair(t,5),pair(t,6,7),pair(t));
      c.lineTo(x++,x++,x++,x++,x++);
    };
  }`);
linkScore(argumentsScore,'pebbles')(host,{})(2);
let start=2;
const expected=sizes.map(n=>Array.from({length:n},()=>start++));
assert.deepEqual(lines,[...expected,[7,10,25,26,NaN],[57,58,59,60,61]]);

lines.length=0;
const captures=compile(`
  export function createPebblesPainter(c,_ink,art){
    let position=0;
    const {sin}=Math;
    function value(x){return sin(x)+position;}
    return t=>{
      position=t;
      for(const {offset} of art){
        for(let i=0;i<2;i++){
          const at=()=>value(offset+i);
          c.lineTo(at,at());
        }
      }
    };
  }`);
function draw(offset:number) {
  const points=[offset,offset+1].map(x=>Object.assign(Object.create(null),{offset:x}));
  return linkScore(captures,'pebbles')(host,{},null,points);
}
const first=draw(3),second=draw(8);
first(9);second(10);first(11);
assert.equal(scoreClosure(Math.sin),undefined);
assert.equal(scoreClosure({}),undefined);
for(const [n,[fn,y]] of lines.entries()){
  const closure=scoreClosure(fn)!;
  const i=n%2, offset=(n>=4&&n<8?8:3)+(n%4>>1);
  assert(Array.isArray(closure.node)&&closure.node[0]==='fn');
  assert.equal(closure.read('offset'),offset);
  assert.equal(closure.read('i'),i);
  assert.equal(closure.read('Math'),host.globals.Math);
  const value=scoreClosure(closure.read('value'))!;
  assert.equal(value.read('sin'),Math.sin);
  assert.equal(value.read('position'),n>=4&&n<8?10:11);
  assert.equal(y,Math.sin(offset+i)+(9+Math.floor(n/4)));
}
const item=scoreClosure(lines[0][0])!;
assert.equal(item.writable('Math'),undefined);
assert.equal(item.writable('value'),undefined);
assert.equal(item.writable('position'),undefined);
const x=item.writable('i')!;
assert.notEqual(x.owner,scoreClosure(lines[1][0])!.writable('i')!.owner);
x.set(9);
assert.equal(item.read('i'),9);
assert.equal(scoreClosure(lines[1][0])!.read('i'),1);
assert.equal(scoreClosure(lines[4][0])!.read('i'),0);

// 快路从同一帧扣费。回到解释器后仍须保留循环和函数调用的限额。
const loop=compile('export function createPebblesPainter(){return ()=>{for(let i=0;i<2;i++){};};}');
const limited:PaintHost={...host,pixelLoop:(_node,_resolve,charge)=>()=>{
  assert.equal(charge(0),1_999_999);
  assert.equal(charge(1_999_998),1);
  return false;
}};
assert.throws(()=>linkScore(loop,'pebbles')(limited)(),/限额/);
linkScore(loop,'pebbles')(host)();
