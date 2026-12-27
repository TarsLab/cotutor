/** 图里数三角形和四边形。同一直线上的一列点可跨过中间点，顶点只在转弯处取。 */
import type {Point} from './book-lesson-story.ts';
import {swipe,tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {vertices,parallelPairs,rectangleSize} from './book-math-polygon.ts';
import type {ShapeHunt,ShapeLoops} from './book-math-shape-hunt-source.ts';
export type {ShapeHunt,ShapeLoops};

export const maps={
  两平行线:{ps:[[297,73],[380,73],[610,73],[171,267],[436,267],[610,267]],lines:'ABC DEF AD BE CF'},
  两方格:{ps:[[118,76],[306,76],[494,76],[682,264],[494,264],[306,264],[118,264]],lines:'ABC GFED AG AF BF CE CD'},
  斜线网:{ps:[[124,68],[262,68],[400,68],[538,68],[676,68],[538,272],[400,272],[262,272]],lines:'ABCDE HGF AH BH BG CG DG DF EF'}
} satisfies Record<string,{ps:Point[];lines:string}>;
export const letters='ABCDEFGH';
export const dots=(t:ShapeHunt,s:string)=>[...s].map(v=>maps[t.map].ps[letters.indexOf(v)]);
export const sides=(t:Pick<ShapeHunt,'shape'>)=>t.shape==='三角形'?3:4;
export function loopName(s:string) {
  return [s,[...s].reverse().join('')].flatMap(p=>[...p].map((_,i)=>p.slice(i)+p.slice(0,i))).sort()[0];
}
const memo=new Map<string,string[]>();
export function shapeSolutions(t:ShapeHunt) {
  const key=t.map+'/'+t.shape;
  const known=memo.get(key);
  if(known)return known;
  const {ps,lines}=maps[t.map];
  const connected=(a:string,b:string)=>lines.split(' ').some(l=>l.includes(a)&&l.includes(b));
  const n=sides(t),out:string[]=[];
  function visit(s:string) {
    if(s.length<n){
      for(const c of letters.slice(0,ps.length))if(!s.includes(c)&&(!s||connected(s.at(-1)!,c)))visit(s+c);
      return;
    }
    if(!connected(s[0],s.at(-1)!)||loopName(s)!==s)return;
    const path=dots(t,s);
    if(vertices(path)?.length!==n)return;
    const pairs=parallelPairs(path),size=rectangleSize(path);
    if(t.shape==='三角形'||t.shape==='平行四边形'&&pairs===2||t.shape==='梯形'&&pairs===1||
      t.shape==='长方形'&&size||t.shape==='正方形'&&size&&size[0]===size[1])out.push(s);
  }
  visit('');
  memo.set(key,out);
  return out;
}
export function huntDemo(t:ShapeHunt) {
  const rows=shapeSolutions(t);
  return [t.shape+'有'+rows.length+'个',...Array.from({length:Math.ceil(rows.length/6)},(_,i)=>rows.slice(6*i,6*i+6).join('、'))];
}
export function tracedLoops(b:ShapeLoops,ink:Point[][]) {
  const done:string[]=[],taken=new Set<string>();
  let path='';
  if(ink.length>13)return;
  for(const [i,row] of ink.entries()){
    if(!row.length||row.length>b.corners||row.some(([n,y])=>y!==0||!Number.isInteger(n)||n<1||n>b.size))return;
    const s=row.map(([n])=>letters[n-1]).join('');
    if(new Set(s).size!==s.length)return;
    if(s.length<b.corners){
      if(i!==ink.length-1)return;
      path=s;
    }else{
      const code=loopName(s);
      if(taken.has(code))return;
      taken.add(code);done.push(s);
    }
  }
  return {done,path};
}
export const traceInk=(done:string[],path=''):Point[][]=>[...done,...(path?[path]:[])].map(s=>[...s].map(c=>[letters.indexOf(c)+1,0]));
export function shapeLoopsMark(b:ShapeLoops,ink:Point[][]) {
  const v=tracedLoops(b,ink);
  if(v?.done.length&&!v.path)return v.done.map(loopName).sort().join('、');
}
export function shapeHuntDrawing(t:ShapeHunt,plan:ReturnType<typeof layout>) {
  const ps=dots(t,shapeSolutions(t)[0]);
  for(const [i,p] of ps.entries())plan.add('move',swipe(p,ps[(i+1)%ps.length]),undefined,
    i===ps.length-1?'沿最后一条边回到起点':'走到转弯的顶点');
  plan.add('result',tap(...ps[0]),undefined,'按一条边的不同取法，逐一检查是否重复或遗漏');
}
