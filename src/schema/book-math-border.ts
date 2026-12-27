/**
 * 描一周和涂面用相同轮廓。直线在顶点处分段，曲线在题图的几个转折处分段。
 * 原笔记录实际碰到的段，内部涂色单独记。用线量曲边时只转动线段，不伸缩线长。
 */
import { tap,swipe,drag,type Point } from './book-lesson-story.ts';
import { along,between } from './book-math-straight.ts';
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export const outlines=['叶片','三角尺','钟面','纸片','星形','菱形','阶梯','爱心','三角形','正方形','斜四边形','梯形','圆'] as const;
type Item=typeof outlines[number];
export type Border=Extract<MathTool,{kind:'border'}>;
export type Paint=Extract<MathBlank,{kind:'paint'}>;
const polygon=(ps:Point[])=>ps.map((p,i)=>[p,ps[(i+1)%ps.length]]);
const sample=(f:(x:number)=>Point)=>Array.from({length:21},(_,i)=>f(i/20));
const curve=(a:Point,b:Point,c:Point,d:Point)=>sample(f=>
  along(along(along(a,b,f),along(b,c,f),f),along(along(b,c,f),along(c,d,f),f),f));

export function edgeParts(shape:Item):Point[][] {
  switch(shape){
    case '叶片':return [
      curve([90,-129],[76,-77],[125,-30],[67,28]),curve([67,28],[31,73],[-57,67],[-87,129]),
      curve([-87,129],[-88,65],[-105,14],[-58,-50]),curve([-58,-50],[-9,-111],[65,-84],[90,-129]),
    ];
    case '钟面':case '圆':return [0,1,2,3].map(k=>sample(t=>{
      const a=(k+t)*Math.PI/2;
      return [125*Math.sin(a),-125*Math.cos(a)];
    }));
    case '三角尺':return polygon([[0,-92],[195,103],[-195,103]]);
    case '三角形':return polygon([[0,-126],[150,122],[-150,122]]);
    case '纸片':return polygon([[-177,-118],[177,-118],[177,118],[-177,118]]);
    case '正方形':return polygon([[-124,-124],[124,-124],[124,124],[-124,124]]);
    case '星形':return polygon(Array.from({length:10},(_,i)=>{
      const r=i%2?53:138,a=i*Math.PI/5;
      return [r*Math.sin(a),-r*Math.cos(a)];
    }));
    case '菱形':return polygon([[0,-130],[103,0],[0,130],[-103,0]]);
    case '阶梯':return polygon([[-121,-122],[-38,-122],[-38,-25],[25,-25],[25,42],[113,42],[113,122],[-121,122]]);
    case '斜四边形':return polygon([[-80,-115],[205,-115],[80,115],[-205,115]]);
    case '梯形':return polygon([[-95,-109],[95,-109],[164,109],[-164,109]]);
    case '爱心':return [
      curve([0,-62],[30,-126],[133,-121],[133,-30]),curve([133,-30],[133,36],[39,94],[0,121]),
      curve([0,121],[-39,94],[-133,36],[-133,-30]),curve([-133,-30],[-133,-121],[-30,-126],[0,-62]),
    ];
  }
}
export const surfaceSpot=(shape:Item):Point=>shape==='阶梯'?[-70,60]:[0,0];
export const around=(shape:Item)=>edgeParts(shape).flatMap(ps=>ps.slice(0,-1));
export const edgeLength=(ps:Point[])=>ps.reduce((s,p,i)=>s+(i?between(p,ps[i-1]):0),0);
export function thread(shape:Item,open:number) {
  const row=around(shape);
  const loop=[...row,row[0]],scale=510/edgeLength(loop);
  const ps:Point[]=[[0,0]];
  for(const [i,p]of row.entries()){
    const d=loop[i+1], r=between(p,d)*scale,a=(1-open)*Math.atan2(d[1]-p[1],d[0]-p[0]);
    const [x,y]=ps[i];
    ps.push([x+Math.cos(a)*r,y+Math.sin(a)*r]);
  }
  const mid=(k:number)=>(Math.min(...ps.map(p=>p[k]))+Math.max(...ps.map(p=>p[k])))/2;
  const x=mid(0),y=mid(1);
  return ps.map(([u,v]):Point=>[u-x,v-y]);
}

export function borderDrawing(t:Border,plan:LessonLayout) {
  const ps=t.mode==='绕线'?thread(t.shape,0):around(t.shape);
  const p=([x,y]:Point):Point=>[400+x,170+y];
  const start=p(ps[0]),mid=p(ps[Math.ceil((ps.length-Number(t.mode==='绕线'))/2)]);
  plan.frames.push({phase:'ready',action:tap(...start),note:'标出起点'});
  plan.frames.push({phase:'move',action:swipe(start,mid),note:'沿外沿走过前一段'});
  plan.frames.push({phase:'move',action:swipe(mid,start),note:'顺着外沿回到起点'});
  if(t.mode==='涂面')plan.frames.push({phase:'group',action:tap(...p(surfaceSpot(t.shape))),note:'把封闭图形的内部涂满'});
  if(t.mode==='绕线')plan.frames.push({phase:'move',action:drag(start,[655,170]),note:'拉直但不拉长，测出线的长度'});
}
export const edgeInk=(list:number[]):Point[][]=>list.map(i=>[[i+1,91]]);
export function readPaint(t:Paint,ink:Point[][]){
  const n=edgeParts(t.shape).length, tags=ink.map(s=>s[0]?.[0]-1);
  if(ink.some(s=>s.length!==1||s[0][1]!==91)||new Set(tags).size!==tags.length||
    tags.some(i=>!Number.isInteger(i)||i<0||i>=n+Number(!!t.surface)))return;
  return tags;
}
export function paintMark(t:Paint,ink:Point[][]) {
  const tags=readPaint(t,ink), n=edgeParts(t.shape).length;
  if(!tags?.length)return;
  if(tags.length===n+Number(!!t.surface))return t.surface?'一周和面':'一周';
  return tags.includes(n)?'涂了面，还有边没描':tags.length===n?'只描了一周':'描了一段';
}
/** 从指尖到折线的最近距离，长边和弧段的触摸容差相同。 */
export function nearestEdge(parts:Point[][],pos:Point,limit:number) {
  let best=-1;
  parts.forEach((ps,j)=>{
    for(let i=1;i<ps.length;i++){
      const a=ps[i-1],b=ps[i];
      const q=((pos[0]-a[0])*(b[0]-a[0])+(pos[1]-a[1])*(b[1]-a[1]))/between(a,b)**2;
      const d=between(along(a,b,Math.min(1,Math.max(0,q))),pos);
      if(d<limit){limit=d;best=j;}
    }
  });
  return best;
}
