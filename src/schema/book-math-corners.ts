/**
 * 从题图上相接的直边找角。每两条不同方向、又不共线的边确定一个小于平角的角。
 * 同一顶点有多条边时先看相邻的边，再看跨过中间射线的大角。曲线的连接处也能被孩子点到。
 */
import type { MathBlank, MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { tap, type Point } from './book-lesson-story.ts';
import { directionSize, kinds, polar, type AngleName } from './book-math-angle.ts';
import { between } from './book-math-straight.ts';

export type Corners=Extract<MathTool,{kind:'corners'}>;
export type Tags=Extract<MathBlank,{kind:'tags'}>;
export type Wedge={
  v:number; a:number; b:number; type?:AngleName;
  start:number; turn:number; depth:number; at:Point; radius:number;
};
export const direction=(v:Point,a:Point)=>Math.atan2(v[1]-a[1],a[0]-v[0])*180/Math.PI;
const turnOf=(from:number,to:number)=>((to-from+540)%360)-180;
const neighbors=(t:Corners,v:number)=>t.edges.flatMap(([a,b])=>a===v?[b]:b===v?[a]:[]);

export function cornerList(t:Corners):Wedge[] {
  return t.points.flatMap((p,v)=>{
    const group:Wedge[]=[], ends=neighbors(t,v);
    for(const [i,a] of ends.entries()){
      const u=t.points[a],start=direction(p,u);
      for(const b of ends.slice(i+1)){
        const w=t.points[b], size=directionSize(p,u,w);
        if(!size) continue;
        const turn=turnOf(start,direction(p,w));
        const depth=ends.filter(j=>{
          const ratio=turnOf(start,direction(p,t.points[j]))/turn;
          return ratio>1e-7 && ratio<1-1e-7;
        }).length;
        const r=Math.min(35+depth*23,between(p,u)*.42,between(p,w)*.42);
        const at=polar(p,ends.length>2?r+13:r*.68,start+turn/2);
        group.push({v,a,b,type:size.name,start,turn,depth,radius:r,at});
      }
    }
    if(!group.length && (t.curves??[]).some(([a,,,b])=>v===a||v===b)){
      group.push({v,a:-1,b:-1,start:0,turn:0,depth:0,radius:17,at:p});
    }
    return group.sort((a,b)=>a.depth-b.depth||Math.min(a.a,a.b)-Math.min(b.a,b.b));
  });
}
/** 老师从题图上的相对位置说起，同一个顶点两侧的角再用张口方向区分。 */
export function cornerPlace(t:Corners,w:Wedge) {
  const p=t.points[w.v];
  const where=(axis:0|1)=>{
    const values=t.points.map(q=>q[axis]);
    const a=Math.min(...values), b=Math.max(...values);
    return a===b?1:Math.round(2*(p[axis]-a)/(b-a));
  };
  const pos=[['左上','上方中间','右上'],['左侧','中间','右侧'],['左下','下方中间','右下']][where(1)][where(0)];
  if(!w.type) return pos+'的连接处';
  if(neighbors(t,w.v).length<=2) return pos+'的角';
  const angle=Math.round((w.start+w.turn/2)/45);
  const side=['右','右上','上','左上','左','左下','下','右下'][(angle+8)%8];
  return pos+'顶点朝'+side+'的'+(w.depth?'合起来的角':'角');
}

export function cornerTargets(t:Corners) {
  const right=t.mode==='数直角'||t.mode==='标直角';
  return cornerList(t).flatMap((w,i)=>w.type && (!right || w.type==='直角') ? [i] : []);
}

export function cornerSteps(t:Corners):number[] {
  const list=cornerList(t);
  if (!list.length) return [];
  if(t.mode==='认角' || t.mode==='指角') return [cornerTargets(t)[0]??0];
  if(t.mode==='标直角'||t.mode==='数直角'||t.mode==='分类') return list.map((_,i)=>i);
  const ids=cornerTargets(t);
  return ids.length?ids:[0];
}

export function cornerDemo(t:Corners) {
  const n=cornerTargets(t).length;
  if(t.mode==='指角') return '先指出顶点，再指出两条边';
  if(t.mode==='认角') return n?'是角':'不是角';
  if(t.mode==='分类'){
    const list=cornerList(t);
    return kinds.map(k=>list.filter(w=>w.type===k).length+'个'+k).filter(s=>s[0]!=='0').join('，');
  }
  return n+'个'+(t.mode==='数直角'||t.mode==='标直角'?'直角':'角');
}
export function cornersDrawing(t:Corners, plan:ReturnType<typeof layout>) {
  const list=cornerList(t);
  for(const i of cornerSteps(t)){
    const w=list[i];
    plan.add('ready',tap(...w.at),undefined,w.depth?'这次把中间的小角合起来看':'先指顶点，再找组成角的两条直边');
  }
}

export type Picks=Map<number,number>;
export const noCorners:Point[][]=[[[0,54]]];
export const choseNone=(ink:Point[][])=>ink.length===1 && ink[0].length===1 && ink[0][0][0]===0 && ink[0][0][1]===54;
export function tagInk(picks:Picks):Point[][]{
  return [...picks].map(([index,color])=>[[index+1,50+color]]);
}
export function readTags(t:Tags,ink:Point[][]) {
  const picks:Picks=new Map();
  for(const row of ink){
    if(row.length!==1) return;
    const [x,y]=row[0],color=y-50;
    if(!Number.isInteger(x)||x<1||x>t.count||picks.has(x-1)||
      (t.mode==='分类'?!Number.isInteger(color)||color<1||color>3:color!==0)) return;
    picks.set(x-1,color);
  }
  if(t.mode==='指角' && picks.size>1) return;
  return picks;
}
export const tagKey=(picks:Picks)=>[...picks].sort(([x],[y])=>x-y).map(([i,c])=>String.fromCharCode(65+i)+(c||'')).join(',');
export function tagMark(t:Tags,ink:Point[][]) {
  if(choseNone(ink) && t.mode!=='分类' && t.mode!=='指角') return '没有';
  const raw=readTags(t,ink);
  if (raw?.size) return tagKey(raw);
}
export function tagAnswers(t:Corners) {
  const ids=cornerTargets(t), list=cornerList(t);
  if(!ids.length) return ['没有'];
  if(t.mode==='指角') return ids.map(i=>tagKey(new Map([[i,0]])));
  return [tagKey(new Map(ids.map(i=>[i,t.mode==='分类'?kinds.indexOf(list[i].type!)+1:0])))];
}
