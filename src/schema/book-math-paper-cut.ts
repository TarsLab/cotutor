/**
 * 剪纸跟学和答卷试剪共用同一片底纸。折痕按展开次序排列，每次把现有的所有纸层
 * 沿同一条线反射。先折再剪时，各层剪掉的是同一块，展开时才看出缺口出现在哪里。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { drag,swipe,type Point } from './book-lesson-story.ts';
import { foldAt } from './book-math-mirror.ts';

export type Cutout=Extract<MathTool,{kind:'paperCut'}>;
type Crease={ at:Point; angle:number; name:string };
const column:Crease={at:[0,0],angle:0,name:'竖直折痕'};
const row:Crease={at:[0,0],angle:90,name:'水平折痕'};
const diagonal:Crease={at:[0,0],angle:45,name:'斜折痕'};
const hand:Crease={at:[-105,0],angle:0,name:'纸人中线'};

export function cutPattern(t:Cutout) {
  let sheet:Point[], piece:Point[], cutting:Point[][], folds:Crease[];
  if (t.model==='upper' || t.model==='lower') {
    sheet=[[-132,0],[0,0],[0,132],[-132,132]];
    const high=t.model==='upper';
    const line:Point[]=high?[[-70,0],[0,70]]:[[-70,132],[0,62]];
    cutting=[line];
    piece=high?[sheet[0],...line,sheet[2],sheet[3]]:[sheet[0],sheet[1],line[1],line[0],sheet[3]];
    folds=[column,row];
  } else if (t.model==='ring') {
    sheet=[[0,0],[144,-144],[0,-144]];
    piece=[[0,-12],[11,-15],[19,-24],[23,-35],[19,-47],[11,-54],[5,-56],[5,-62],
      [62,-62],[74,-74],[26,-74],[26,-104],[14,-104],[14,-121],[30,-121],[30,-135],[5,-135],
      [5,-104],[0,-104]];
    // 两个手臂相接的斜边留在折痕上，不画剪线。
    cutting=[piece.slice(0,9),piece.slice(9)];
    folds=[diagonal,column,row];
  } else {
    const pair=t.model!=='one', edge=pair?-105:0;
    const end=t.model==='apart'?89:105;
    const x=(n:number)=>edge+(pair?n:-n);
    sheet=[[x(0),-112],[x(105),-112],[x(105),112],[x(0),112]];
    piece=[[0,-103],[17,-99],[28,-87],[32,-72],[26,-55],[11,-44],[8,-43],[8,-29],
      [end,-29],[end,-8],[42,-8],[42,41],[24,41],[24,75],[44,75],[48,82],[48,99],
      [7,99],[7,41],[0,41]].map(([u,v])=>[x(u),v]);
    cutting=t.model==='apart' ? [piece] : [piece.slice(0,9),piece.slice(9)];
    folds=pair?[hand,column]:[column];
  }
  return {sheet,piece,cutting,folds};
}

function reflect([x,y]:Point,crease:Crease,pct:number):Point {
  const [a,b]=crease.at;
  const [u,v]=foldAt([x-a,y-b],crease.angle,pct);
  return [u+a,v+b];
}
export function paperLayers(base:Point[],folds:Crease[],open:number) {
  const copies=[base];
  for(let i=0;i<folds.length && i<open;i++){
    const pct=Math.min(1,open-i);
    copies.push(...copies.map(poly=>poly.map(p=>reflect(p,folds[i],pct))));
  }
  return copies;
}

export function cutView(t:Cutout,step:number) {
  const {sheet,piece,cutting,folds}=cutPattern(t), n=folds.length;
  const cut=step>=n+1, open=Math.max(0,n-step,step-n-1);
  const copies=paperLayers(cut?piece:sheet,folds,open);
  const paper=paperLayers(sheet,folds,open).flat();
  const bounds=(axis:number)=>{
    const a=paper.map(p=>p[axis]), min=Math.min(...a),max=Math.max(...a);
    return {mid:(min+max)/2,length:max-min};
  };
  const x=bounds(0),y=bounds(1), scale=Math.min(1.82,488/x.length,260/y.length);
  const pos=([u,v]:Point):Point=>[Math.round(400+scale*(u-x.mid)),Math.round(170+scale*(v-y.mid))];
  return {copies,cutting,scale,pos,open,cut,n,folds};
}
export function paperCutDrawing(t:Cutout,plan:LessonLayout) {
  const {folds}=cutPattern(t), n=folds.length;
  for(let i=0;i<=2*n;i++){
    if(i===n){
      const {cutting,pos}=cutView(t,i);
      const end=t.model==='one'||t.model==='apart'||t.model==='pair'?cutting[0][8]:cutting[0].at(-1)!;
      plan.frames.push({phase:'group',action:swipe(pos(cutting[0][0]),pos(end)),note:'沿标出的剪口剪开，保留相连的边'});
      continue;
    }
    const fold=i<n, crease=folds[fold?n-1-i:i-n-1];
    const [from,to]:[Point,Point]=crease.angle===90?[[400,64],[400,276]]:
      crease.angle===45?[[478,244],[322,96]]:[[510,170],[290,170]];
    const reverse=(crease===hand || t.model==='ring' && crease!==diagonal)===fold;
    plan.frames.push({phase:'move',action:reverse?drag(to,from):drag(from,to),note:(fold?'对折，留下':'沿折痕展开，检查')+crease.name});
  }
}
