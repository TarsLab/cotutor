/**
 * 七巧板、四连方都落在整数格上。答卷只存板号、朝向、外框左上角，绝不按示范位置验收。
 * 七巧板的斜边沿格线对角线。把一格分成四个三角区，可精确发现覆盖重叠与缺口。
 */
import { tangramGrid } from './book-math-tangram.ts';
import type { MathTool,MathBlank } from './book-math-lesson.ts';
import type { Point } from './book-lesson-story.ts';
import { drag,tap } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type Mosaic=Extract<MathTool,{kind:'mosaic'}>;
export type MosaicField=Extract<MathBlank,{kind:'mosaicTiles'}>;
export type Stamp=[part:number, orientation:number, left:number, top:number];
export const kits=['七巧板','小方块','拼两排','补正方形','铺长方形'] as const;
type Kit=typeof kits[number];
const shapes:Point[][]=[
  [[0,0],[1,0],[2,0],[3,0]],[[0,0],[1,0],[0,1],[1,1]],
  [[0,0],[0,1],[1,1],[2,1]],[[0,0],[1,0],[1,1],[2,1]],[[0,1],[1,1],[2,1],[1,0]],
];
export const stampNames=(kit:Kit)=>kit==='七巧板'?['橙','绿','红','粉','蓝','黄','紫']:
  kit==='小方块'?['小方块']:['一排','方块','拐弯','错开','丁字'];
export function mat(kit:Kit):{width:number;height:number;count:number;given:Stamp[]} {
  switch(kit){
    case '七巧板':return {width:8,height:8,count:7,given:[]};
    case '小方块':return {width:4,height:4,count:4,given:[]};
    case '拼两排':return {width:4,height:2,count:2,given:[]};
    case '补正方形':return {width:4,height:4,count:2,given:[[4,1,0,1],[2,4,1,2]]};
    case '铺长方形':return {width:5,height:4,count:5,given:[]};
  }
}
export const stampSquare=([x,y]:Point):Point[]=>[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
export function tileShape(kit:Kit,[part,turn,l,t]:Stamp):Point[][]{
  const src=kit==='七巧板'?[tangramGrid[part]]:kit==='小方块'?[stampSquare([0,0])]:shapes[part].map(stampSquare);
  const raw=src.map(ps=>ps.map(([a,b]):Point=>{
    let x=turn>=4?-a:a,y=b;
    for(let i=0;i<turn%4;i++)[x,y]=[-y,x];
    return [x,y];
  }));
  const minX=Math.min(...raw.flat().map(p=>p[0])),minY=Math.min(...raw.flat().map(p=>p[1]));
  return raw.map(ps=>ps.map(([x,y])=>[x-minX+l,y-minY+t]));
}
export const tileExtent=(kit:Kit,s:Stamp):Point=>{
  const ps=tileShape(kit,s).flat();
  return [Math.max(...ps.map(p=>p[0]))-s[2],Math.max(...ps.map(p=>p[1]))-s[3]];
};
export const tileInk=(ss:Stamp[]):Point[][]=>ss.map(([i,k,x,y])=>[[i+1,k+1],[x+1,y+1]]);
export function tileRead(kit:Kit,ink:Point[][]) {
  const {count,width,height}=mat(kit),names=stampNames(kit),tiles:Stamp[]=[];
  if(ink.length>count)return;
  for(const p of ink){
    if(p.length!==2||!p.flat().every(Number.isInteger))return;
    const [[i,d],[a,b]]=p, s:Stamp=[i-1,d-1,a-1,b-1];
    if(i<1||i>names.length||d<1||d>8||a<1||b<1||kit==='七巧板'&&tiles.some(q=>q[0]===s[0]))return;
    const [w,h]=tileExtent(kit,s);
    if(a-1+w>width||b-1+h>height)return;
    tiles.push(s);
  }
  return tiles;
}

// 每块板都是凸多边形，格内四个测试点严格分属四个小三角形，不落在任何可能的边上。
const directions:Point[]=[[.5,.2],[.8,.5],[.5,.8],[.2,.5]];
function contains(ps:Point[],x:number,y:number) {
  let sign=0;
  for(const [i,[u,v]]of ps.entries()){
    const [a,b]=ps[(i+1)%ps.length], d=Math.sign((a-u)*(y-v)-(b-v)*(x-u));
    if(d*sign<0)return false;
    if(d)sign=d;
  }
  return true;
}
const id=([x,y]:Point)=>(x*2)*32+y*2;
const decode=(n:number):Point=>[Math.floor(n/32)/2,(n%32)/2];
/** 边重合就抵消。外面一圈不能分叉，也不能有第二圈。连续同向的单位边合成一条。 */
export function tileContour(kit:Kit,ss:Stamp[]) {
  const {width,height,given}=mat(kit),boundary=new Map<number,number>(),used=new Set<number>();
  function edge(a:Point,b:Point) {
    const x=id(a), y=id(b);
    if(!boundary.delete(y*1024+x))boundary.set(x*1024+y,y);
  }
  for(const s of [...given,...ss])for(const ps of tileShape(kit,s)){
    for(let x=0;x<width;x++)for(let y=0;y<height;y++){
      const grid=stampSquare([x,y]),center:Point=[x+.5,y+.5];
      for(const [k,[u,v]] of directions.entries()){
        if(!contains(ps,x+u,y+v))continue;
        const tri=(x*height+y)*4+k;
        if(used.has(tri))return {issue:'有重叠'} as const;
        used.add(tri);
        const a=grid[k],b=grid[(k+1)%4];
        edge(a,b);edge(b,center);edge(center,a);
      }
    }
  }
  const next=new Map<number,number>();
  for(const [key,end]of boundary)next.set(Math.floor(key/1024),end);
  if(next.size!==boundary.size)return {issue:'只在角上相接'} as const;
  const start=next.keys().next().value;
  if(start===undefined)return {issue:'还没有摆板'} as const;
  const row:Point[]=[];
  let at=start;
  while(next.has(at)){row.push(decode(at));const q=next.get(at)!;next.delete(at);at=q;}
  if(next.size || at!==start)return {issue:'还有空洞或分成几块'} as const;
  const corners=row.filter(([x,y],i)=>{
    const [u,v]=row[(i+row.length-1)%row.length],[a,b]=row[(i+1)%row.length];
    return (u-x)*(b-y)!==(v-y)*(a-x);
  });
  return {corners,area:used.size/4} as const;
}
export function tileMark(b:MosaicField,ink:Point[][]) {
  const ss=tileRead(b.kit,ink);
  const {width,height,count}=mat(b.kit);
  if(!ss||ss.length!==count)return;
  const c=tileContour(b.kit,ss);
  if(c.issue)return c.issue;
  if(b.kit==='七巧板')return c.corners.length+'条边';
  if(b.kit==='小方块')return '四连方';
  return c.area===width*height?'铺满':'有空格';
}

// 这些摆法只供跟学用。方格框中印着的两块是题设，在 mat 中单列。
export function mosaicSteps(t:Mosaic):Stamp[] {
  switch(t.kit) {
    case '七巧板':return t.sides===5?[[0,0,1,1],[1,0,1,1],[2,0,2,2],[3,2,4,2],[4,2,1,5],[5,0,4,1],[6,0,1,4]]:[[0,0,4,1],[1,1,2,1],[2,0,4,3],[3,2,2,3],[4,2,3,6],[5,0,2,4],[6,0,3,5]];
    case '小方块':return shapes[t.pattern??0].map(([x,y])=>[0,0,x,y]);
    case '拼两排':return [[0,0,0,0],[0,0,0,1]];
    case '补正方形':return [[0,0,0,0],[4,2,1,1]];
    case '铺长方形':return [[1,0,0,0],[1,0,0,2],[0,1,2,0],[0,1,3,0],[0,1,4,0]];
  }
}
export function mosaicPlot(kit:Kit){
  const {width:w,height:h}=mat(kit);
  const pitch=Math.min(63,264/h),x=516-w*pitch/2,y=170-h*pitch/2;
  return {pitch,origin:[x,y] as Point, start:[144,170] as Point, end:([a,b,u,v]:Stamp):Point=>{
    const [sw,sh]=tileExtent(kit,[a,b,u,v]);
    return [x+(u+sw/2)*pitch,y+(v+sh/2)*pitch];
  }};
}
export function mosaicDrawing(t:Mosaic,plan:LessonLayout) {
  const {start,end,origin,pitch}=mosaicPlot(t.kit);
  const steps=mosaicSteps(t), startCorner=tileContour(t.kit,steps).corners?.[0]??[0,0];
  for(const s of steps)plan.frames.push({phase:'move',action:drag(start,end(s)),note:'把这一块移到格子上'});
  plan.frames.push({phase:'ready',action:tap(origin[0]+startCorner[0]*pitch,origin[1]+startCorner[1]*pitch),note:'观察外边，检查接缝和空隙'});
}
