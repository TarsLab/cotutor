/**
 * 不规则方格图。按实际画面上的行数格，斜放时同一行的小格在底图的不同行。
 * 两块纸贴在一起的边只有一个位置。独立试描仍可点到，演示周长跳过这样的接缝。
 */
import { swipe,tap,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { along } from './book-math-straight.ts';
export type AreaGrid=Extract<MathTool,{kind:'areaGrid'}>;
type Edge={a:Point;b:Point;mid:Point;count:number};

export function gridSquares(t:AreaGrid){
  const corners:Point[][]=[];
  const project=(x:number,y:number):Point=>t.tilt?[x-y,x+y]:[x,y];
  t.pattern.forEach((row,j)=>Array.from(row).forEach((v,i)=>{
    if(v==='1')corners.push([project(i,j),project(i+1,j),project(i+1,j+1),project(i,j+1)]);
  }));
  const fit=(k:number)=>{
    const xs=corners.flat().map(p=>p[k]),a=Math.min(...xs),b=Math.max(...xs);
    return {c:(a+b)/2,w:b-a};
  };
  const x=fit(0),y=fit(1),pitch=Math.min(580/x.w,250/y.w);
  const at=([u,v]:Point):Point=>[400+(u-x.c)*pitch,170+(v-y.c)*pitch];
  const edges:Edge[]=[],location=new Map<string,Edge>();
  const tiles=corners.map(square=>{
    const points=square.map(at),center=along(points[0],points[2],.5);
    square.forEach((from,i)=>{
      const k=(i+1)%4,key=along(from,square[k],.5).join(),side=location.get(key);
      if(side){side.count++;return;}
      const a=points[i],b=points[k],edge={a,b,mid:along(a,b,.5),count:1};
      edges.push(edge);location.set(key,edge);
    });
    return {points,center};
  }).sort((a,b)=>a.center[1]-b.center[1]||a.center[0]-b.center[0]);
  const rows:number[][]=[];
  tiles.forEach(({center},i)=>{
    if(!i||center[1]!==tiles[i-1].center[1])rows.push([]);
    rows.at(-1)!.push(i);
  });
  const boundary=edges.filter(e=>e.count===1),ring:Edge[]=[];
  let next:Edge|undefined=boundary[0];
  while(next){
    const end:Point=next.b;
    ring.push(next);
    next=boundary.find(e=>!ring.includes(e)&&e.a[0]===end[0]&&e.a[1]===end[1]);
  }
  return {tiles,rows,edges,ring,boundary,side:pitch*(t.tilt?Math.SQRT2:1)};
}
export function areaGridDrawing(t:AreaGrid,plan:LessonLayout){
  const {tiles,rows,ring}=gridSquares(t);
  rows.forEach((row,i)=>{
    const p=tiles[row[0]].center,q=tiles[row.at(-1)!].center;
    plan.frames.push({phase:'group',action:row.length===1?tap(...p):swipe(p,q),note:'逐格数第'+(i+1)+'排'});
  });
  if(t.outline)plan.frames.push({phase:'move',action:tap(...ring[0].a),note:'选起点，只沿外边走一圈'});
}
