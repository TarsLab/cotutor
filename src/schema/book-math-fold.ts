/**
 * 六个面由格子间的公共边相连。标 F 的面固定为前，沿公共边递推各面自己的右、下、外法向，
 * 开合时长和宽不变。合到直角后，六个外法向都不同才是完整的盒子。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';
import { down, front, right, dot, mix, shift, projection, type Vec } from './book-math-space.ts';

export type Fold = Extract<MathTool,{kind:'fold'}>;
type Face = {
  cell:number; x:number; y:number; w:number; h:number; depth:number; origin:Vec;
  u:Vec; v:Vec; n:Vec;
};
const normals:Vec[] = [front,right,[0,0,-1],[-1,0,0],[0,-1,0],down];
export const faceNames = ['前','右','后','左','上','下'];
export const side = (p:Face) => normals.findIndex(n=>dot(n,p.n)>.99999);
export function corners(p:Face) {
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
    shift(shift(p.origin,p.u,x*p.w/2),p.v,y*p.h/2));
}

function nextFace(p:Face, x:number,y:number,cell:number,angle:number):Face {
  const s = x-p.x || y-p.y, co=Math.cos(angle), si=Math.sin(angle)*s;
  const horizontal = x!==p.x;
  const axis = horizontal ? p.u : p.v;
  const next = mix(axis,p.n,co,-si);
  const pivot = shift(p.origin,axis,s*(horizontal?p.w:p.h)/2);
  return {cell,x,y, origin:shift(pivot,next,s*p.depth/2),
    w:horizontal?p.depth:p.w, h:horizontal?p.h:p.depth, depth:horizontal?p.w:p.h,
    u:horizontal?next:p.u, v:horizontal?p.v:next, n:mix(p.n,axis,co,si)};
}

export function sheets(t:Fold, close:number, opened=0) {
  const cells=t.rows.flatMap((row,y)=>Array.from(row,(v,x)=>({x,y,v})).filter(p=>p.v!=='.'));
  const cell=cells.findIndex(p=>p.v==='F');
  if (cell<0) return [];
  const [w,h,depth]=t.size??[1,1,1];
  const first=cells[cell];
  const queue:Face[]=[{cell,x:first.x,y:first.y,w,h,depth,origin:[0,0,0],u:right,v:down,n:front}];
  const used = new Set([cell]);
  for (const p of queue) {
    for (const [i,{x,y}] of cells.entries()) {
      if (used.has(i) || Math.abs(x-p.x)+Math.abs(y-p.y)!==1) continue;
      used.add(i);
      // 上下已有开口的纸盒只沿四个侧面围拢，打开的盖子仍连着各自的一条边。
      const loose = (opened>=1 && y<first.y) || (opened===2 && y>first.y);
      queue.push(nextFace(p,x,y,i,(loose ? 0 : close)*Math.PI/2));
    }
  }
  return queue.sort((a,b)=>a.cell-b.cell);
}

export function foldStatus(t:Fold) {
  const faces=sheets(t,1), ids=faces.map(side);
  const hinge=(a:Face,b:Face)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
  const joins=faces.reduce((sum,a)=>sum+faces.filter(b=>hinge(a,b)).length,0)/2;
  const hub=faces.find(p=>faces.filter(q=>(q.x===p.x||q.x===p.x+1)&&(q.y===p.y||q.y===p.y+1)).length===4);
  const overlap=ids.flatMap((id,i)=>ids.indexOf(id)!==ids.lastIndexOf(id)?[i]:[]);
  const issue=faces.length!==6 ? 'detached' : joins>5 ? 'corner' : overlap.length ? 'overlap' : undefined;
  const labels=ids.map(k=>faceNames[k]);
  const sides=labels.filter(name=>name!=='前');
  return {issue,hub:hub?.cell,overlap,labels,joins,answer:sides.join('')};
}
export function foldDemo(t:Fold) {
  if (t.opened!==undefined) return '还要剪开'+(7-3*t.opened)+'条边';
  const {issue}=foldStatus(t);
  if (issue==='corner') return '四个面挤在同一个顶点';
  if (issue==='overlap') return '有的面会叠在一起';
  return '能围成'+(new Set(t.size).size>1?'长方体':'正方体');
}

export function foldView(faces:Face[], close:number, turn:number, overlap:boolean) {
  return projection(faces.flatMap(corners),{
    yaw:close*(.58+turn*Math.PI), elevation:close*.41*(overlap ? 1 : Math.cos(turn*Math.PI)),
  },[400,166,716,218]);
}
export function foldDrawing(t:Fold,plan:ReturnType<typeof layout>) {
  const open=t.opened!==undefined;
  const initial=sheets(t,open?1:0,t.opened);
  const {project}=foldView(initial,open?1:0,0,false);
  const [cx,cy]=project([0,0,0]);
  plan.add('ready',tap(cx,cy),undefined,open?'先看盒子有几处开口':'先找一个固定的面');
  if (foldStatus(t).issue==='corner') {
    const hub=initial[foldStatus(t).hub!];
    const [x,y]=project(corners(hub)[2]);
    plan.add('ready',tap(x,y),undefined,'找四个面碰在一起的点');
    return;
  }
  const a:[number,number]=[154,307], b:[number,number]=[646,307];
  plan.add('move',drag(open?b:a,open?a:b),undefined,open?'沿保留的边把纸盒摊平':'沿着公共边折起来');
  plan.add('turn',swipe([526,150],[273,150]),undefined,open?'找一找连着两个面的折痕':'换到另一面看看');
  plan.add('move',drag(open?a:b,open?b:a),undefined,open?'再围回去核对剪开的边':'摊开再对照');
}

type Ink = [number,number][][];
/** 排除已经指定的前面。其余五个位置从上到下、从左到右编号，方向标记可以移到另一面。 */
export function faceMarks(ink:Ink) {
  const slots=Array<number>(5).fill(0);
  for (const stroke of ink) {
    if (stroke.length!==1) return;
    const [i,y]=stroke[0], n=y-20;
    if (!Number.isInteger(i)||i<1||i>5||slots[i-1]||!Number.isInteger(n)||n<1||n>5||slots.includes(n)) return;
    slots[i-1]=n;
  }
  return slots;
}
export function putFace(ink:Ink, slot:number, n:number):Ink {
  const marks=faceMarks(ink)??Array<number>(5).fill(0);
  if (!Number.isInteger(slot)||slot<0||slot>=5||!Number.isInteger(n)||n<0||n>5) return ink;
  const result:Ink=[];
  marks.forEach((v,i)=>{
    const next=i===slot ? n : v===n ? 0 : v;
    if (next) result.push([[i+1,20+next]]);
  });
  return result;
}
export function faceRead(ink:Ink) {
  const marks=faceMarks(ink);
  if (marks?.every(Boolean)) return marks.map(n=>faceNames[n]).join('');
}
