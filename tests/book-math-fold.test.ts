/**
 * 不按书里四个图背答案。穷举六个正方形沿边连好的全部拼法，换前面、改变边长、
 * 在各个折叠角度量边并检查共享边没有断开。另核对纸盒的开口、标注和退回。
 */
import assert from 'node:assert/strict';
import { type Fold, corners, foldDemo, foldStatus, sheets, faceRead, faceNames, faceMarks, putFace } from '../src/schema/legacy-math/fold.ts';
import { foldProblem } from '../src/schema/legacy-math/fold-source.ts';
import { type Vec, dot, mix, shift, projection } from '../src/schema/legacy-math/space.ts';
import { mathDrawing, mathMark, localMathBlank, type MathBlank } from '../src/schema/legacy-math/model.ts';
type XY=[number,number];
const close=(a:number,b:number)=>Math.abs(a-b)<1e-8;
const match=(a:Vec,b:Vec)=>a.every((v,i)=>close(v,b[i]));
function key(c:XY[]) {
  const x=Math.min(...c.map(p=>p[0])), y=Math.min(...c.map(p=>p[1]));
  return c.map(([i,j])=>(j-y)*10+i-x).sort((a,b)=>a-b).join(',');
}
function points(k:string):XY[] {
  return k.split(',').map(Number).map(n=>[n%10,Math.floor(n/10)]);
}
function canonical(input:XY[]) {
  const all:string[]=[];
  let p=input;
  for(let k=0;k<4;k++){
    all.push(key(p),key(p.map(([x,y])=>[-x,y])));
    p=p.map(([x,y])=>[-y,x]);
  }
  return all.sort()[0];
}
function drawn(c:XY[], i=0):Fold {
  const w=1+Math.max(...c.map(p=>p[0])),h=1+Math.max(...c.map(p=>p[1]));
  const rows=Array.from({length:h},()=>Array<string>(w).fill('.'));
  c.forEach(([x,y],n)=>{rows[y][x]=n===i?'F':'#';});
  return {kind:'fold',rows:rows.map(row=>row.join(''))};
}
const distance=(a:Vec,b:Vec)=>Math.hypot(...mix(a,b,1,-1));
function measure(t:Fold,angle:number) {
  const faces=sheets(t,angle);
  assert.equal(faces.length,6);
  for(const p of faces) {
    const [a,b,c]=corners(p);
    assert.ok(close(dot(p.n,p.n),1)&&close(dot(p.u,p.v),0));
    assert.ok(close(distance(a,b),p.w)&&close(distance(c,b),p.h));
    for (const q of faces) if (p.cell<q.cell&&Math.abs(p.x-q.x)+Math.abs(p.y-q.y)===1) {
      const sides=corners(q);
      assert.equal(corners(p).filter(v=>sides.some(w=>match(w,v))).length,2);
    }
    if (angle===1) assert.ok(match(shift(p.origin,p.n,-p.depth/2),[0,0,-(t.size?.[2]??1)/2]));
  }
  if(angle===1) {
    const vertices:Vec[]=[];
    for(const v of faces.flatMap(corners)) if(!vertices.some(w=>match(v,w))) vertices.push(v);
    assert.equal(vertices.length,8);
  }
  const camera = projection(faces.flatMap(corners),{yaw:angle*Math.PI,elevation:.4},[400,166,716,218]);
  assert.ok(faces.flatMap(corners).every(p=>{
    const [x,y]=camera.project(p);
    return x>=41.99 && x<=758.01 && y>=56.99 && y<=275.01;
  }));
}
let current=new Set(['0']);
for(let i=1;i<6;i++){
  const next=new Set<string>();
  for(const k of current) {
    const c=points(k);
    for(const [x,y] of c) for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      if(!c.some(p=>p[0]===x+a&&p[1]===y+b))next.add(key([...c,[x+a,y+b]]));
    }
  }
  current=next;
}
assert.equal(current.size,216);
const kinds=new Set<string>(), valid=new Set<string>();
for(const shape of current){
  const c=points(shape), base=drawn(c), status=foldStatus(base);
  kinds.add(canonical(c));
  if(!status.issue)valid.add(canonical(c));
  for(let i=0;i<6;i++){
    const t=drawn(c,i), a=foldStatus(t);
    assert.equal(!a.issue,!status.issue);
    if(a.issue) continue;
    assert.equal(a.joins,5);
    assert.equal(new Set(a.labels).size,6);
    assert.equal(a.labels[i],'前');
    for (const angle of [0,.36,.72,1]) measure({...t,size:[12,9,5]},angle);
  }
}
assert.equal(kinds.size,35);
assert.equal(valid.size,11);

const examples:Fold[]=[
  {kind:'fold',rows:['..#.','F###','..#.']},
  {kind:'fold',rows:['#..#','F###']},
  {kind:'fold',rows:['##..','F###']},
  {kind:'fold',rows:['F##..','..###']},
];
assert.deepEqual(examples.map(t=>foldStatus(t).issue),[undefined,'overlap','corner',undefined]);
const choice:MathBlank={kind:'choice',label:'能围成吗',choices:['能','不能']};
for (const t of examples) {
  const a=foldStatus(t), demo=[foldDemo(t)];
  assert.equal(foldProblem(t,[choice],demo,[[a.issue?'不能':'能']]),undefined);
  assert.ok(foldProblem(t,[choice],demo,[[a.issue?'能':'不能']]));
  const frames:ReturnType<typeof mathDrawing>['frames']=mathDrawing({tool:t,lines:1,prompt:'试一试',blanks:[choice]}).frames;
  assert.equal(frames.length,a.issue==='corner'?3:5);
}
const label:MathBlank={kind:'faces',label:'标出五个面'};
const appendix:Fold={kind:'fold',rows:['.#.','#F#','.#.','.#.'],size:[12,10,5]};
assert.equal(foldStatus(appendix).answer,'上左右下后');
assert.equal(foldProblem(appendix,[label],[foldDemo(appendix)],[['上左右下后']]),undefined);
assert.ok(foldProblem(appendix,[label],[foldDemo(appendix)],[['上下左右后']]));
assert.ok(foldProblem({...appendix,rows:['F.#','..#','#.#','..#']},[],[''],[]));
assert.ok(foldProblem({...appendix,rows:['##F','#F#']},[],[''],[]));
assert.ok(localMathBlank(label));
let marks:Parameters<typeof faceRead>[0]=[];
for(const [i,name] of [...'上左右下后'].entries())marks=putFace(marks,i,faceNames.indexOf(name));
assert.equal(mathMark(label,marks),'上左右下后');
assert.equal(faceRead(putFace(marks,0,1)),undefined);
assert.equal(faceRead(putFace(marks,2,0)),undefined);
assert.equal(faceMarks([[[1,21]],[[2,21]]]),undefined);
assert.equal(faceMarks([[[1,20]]]),undefined);
for (const opened of [0,1,2]) {
  const t:Fold={...examples[0],opened,size:[5,10,3]};
  const demo=[foldDemo(t)];
  const n:MathBlank={kind:'digits',label:'条数',suffix:'条'};
  assert.equal(foldProblem(t,[n],demo,[[String(7-3*opened)]]),undefined);
  assert.ok(foldProblem(t,[n],demo,[['8']]));
  assert.equal(sheets(t,1,opened).filter(p=>Math.abs(p.n[1])>.9).length,2-opened);
}
console.log('216 种有向六连方，35 种基本拼法，11 种展开图和剪边、标面核对通过');
