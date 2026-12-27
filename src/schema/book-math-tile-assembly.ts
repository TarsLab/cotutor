/** 七巧板的格点拼法。允许换块、旋转和反面。无重叠的几块恰好铺满各顶点的凸包，才可能拼成题目要的凸四边形。 */
import type {Point} from './book-lesson-story.ts';
import {drag,tap} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import {clipping} from './book-math-quad-change.ts';
import {quadFacts} from './book-math-quad.ts';
import {parallelPairs} from './book-math-polygon.ts';
import type {TileAssembly} from './book-math-tile-assembly-source.ts';
export type {TileAssembly};

export const pieceNames=['粉大三角板','蓝大三角板','紫中三角板','橙小三角板','青小三角板','绿方板','黄平行四边形板'];
export const areaNames={2:'梯形',3:'平行四边形',4:'等腰梯形'};
const big:Point[]=[[0,0],[4,0],[0,4]],small:Point[]=[[0,0],[2,0],[0,2]];
const shapes:Point[][]=[big,big,[[0,0],[2,2],[4,0]],small,small,[[0,0],[2,0],[2,2],[0,2]],[[0,0],[2,0],[4,2],[2,2]]];
export const fieldW=10,fieldH=6;
export type Piece=[number,number,number,number];
export function piecePoints([i,r,x,y]:Piece){
  let ps=shapes[i];
  if(r>=4)ps=ps.map(([a,b])=>[-a,b]);
  for(let k=0;k<r%4;k++)ps=ps.map(([a,b])=>[-b,a]);
  const left=Math.min(...ps.map(p=>p[0])),top=Math.min(...ps.map(p=>p[1]));
  return ps.map(([a,b]):Point=>[a-left+x,b-top+y]);
}
export function placePiece(index:number,r:number,x:number,y:number):Piece {
  const ps=piecePoints([index,r,0,0]);
  const fit=(a:number,k:number,high:number)=>Math.max(0,Math.min(Math.round(a),high-Math.max(...ps.map(p=>p[k]))));
  return [index,r,fit(x,0,fieldW),fit(y,1,fieldH)];
}
export function readAssembly(ink:Point[][]){
  if(ink.length>4)return;
  const out:Piece[]=[];
  for(const row of ink){
    if(row.length!==2||row.flat().some(n=>!Number.isInteger(n)))return;
    const [[i,r],[x,y]]=row;
    if(i<1||i>7||r<1||r>8||out.some(p=>p[0]===i-1))return;
    const p=placePiece(i-1,r-1,x,y);
    if(x!==p[2]||y!==p[3])return;
    out.push(p);
  }
  return out;
}
export const assemblyInk=(ps:Piece[]):Point[][]=>ps.map(([i,r,x,y])=>[[i+1,r+1],[x,y]]);
const area2=(ps:Point[])=>Math.abs(ps.reduce((sum,[x,y],i)=>sum+x*ps[(i+1)%ps.length][1]-y*ps[(i+1)%ps.length][0],0));
function hull(points:Point[]) {
  function half(ordered:Point[]) {
    const line:Point[]=[];
    for(const [x,y]of ordered){
      while(line.length>1){
        const [a,b]=line.at(-2)!,[c,d]=line.at(-1)!;
        if((c-a)*(y-b)>(d-b)*(x-a))break;
        line.pop();
      }
      line.push([x,y]);
    }
    return line.slice(0,-1);
  }
  const ps=points.slice().sort(([x,y],[u,v])=>x-u||y-v);
  return [...half(ps),...half(ps.reverse())];
}
function filled(ps:Piece[]){
  const paths=ps.map(piecePoints),border=hull(paths.flat());
  if(border.length!==4||area2(border)!==paths.reduce((n,p)=>n+area2(p),0))return;
  if(paths.some((a,i)=>paths.slice(i+1).some(b=>area2(clipping(a,b))>1e-6)))return;
  return border;
}
export function assemblyName(ps:Piece[]){
  const q=filled(ps);
  if(q)return quadFacts(q).name;
}
export function assemblyMark(n:TileAssembly['count'],ink:Point[][]) {
  const ps=readAssembly(ink);
  if(ps?.length!==n)return;
  const q=filled(ps);
  if(!q)return '再看有没有空隙或重叠';
  const pairs=parallelPairs(q),name=quadFacts(q).name;
  return n===2&&pairs===1||n===3&&pairs===2||n===4&&name==='等腰梯形'?areaNames[n]:name;
}
export const samplePieces:Record<TileAssembly['count'],Piece[]>={
  2:[[5,0,3,2],[4,3,5,2]],
  3:[[5,0,4,2],[3,2,2,2],[4,0,6,2]],
  4:[[2,2,1,2],[3,1,3,2],[5,0,5,2],[4,3,7,2]]
};
export function tileDemo(n:TileAssembly['count']){
  return [samplePieces[n].map(p=>pieceNames[p[0]]).join('、'),n+'块板拼成'+areaNames[n]];
}
export const traySpot=(n:number):Point=>[125+92*n,49];
export const boardSpot=([x,y]:Point):Point=>[211+x*38,83+y*38];
export function tileCenter(p:Piece):Point {
  const pts=piecePoints(p);
  return [0,1].map(i=>pts.reduce((n,pt)=>n+pt[i],0)/pts.length) as Point;
}
export function tileAssemblyDrawing(t:TileAssembly,plan:ReturnType<typeof layout>) {
  const ps=samplePieces[t.count];
  for(const p of ps)plan.add('move',drag(traySpot(p[0]),boardSpot(tileCenter(p))),undefined,'取'+pieceNames[p[0]]+'，贴着格点摆好');
  plan.add('result',tap(...boardSpot(tileCenter(ps[0]))),undefined,'略去拼缝，只看外圈的边和角');
}
