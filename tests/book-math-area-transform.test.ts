/** 逐帧检查刚体边长，终点用凸包面积核对恰好补齐；拉框保留边长却改变面积。 */
import assert from 'node:assert/strict';
import type {Point} from '../src/schema/book-lesson-story.ts';
import {areaTransformProblem} from '../src/schema/legacy-math/area-transform-source.ts';
import {areaChange,transformTasks,transformed} from '../src/schema/legacy-math/area-transform.ts';
const close=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-7,x+' 与 '+y);
function area(ps:Point[]){
  return Math.abs(ps.reduce((s,[x,y],i)=>{const [u,v]=ps[(i+1)%ps.length];return s+x*v-y*u;},0))/2;
}
function sides(ps:Point[]){
  return ps.map(([x,y],i)=>{const [u,v]=ps[(i+1)%ps.length];return Math.hypot(x-u,y-v);});
}
function hull(raw:Point[]){
  const pp=raw.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  function part(points:Point[]){
    const out:Point[]=[];
    for(const [x,y] of points){
      while(out.length>=2){
        const [a,b]=out.at(-2)!,[c,d]=out.at(-1)!;
        if((c-a)*(y-b)-(d-b)*(x-a)>1e-9)break;
        out.pop();
      }
      out.push([x,y]);
    }
    return out.slice(0,-1);
  }
  return [...part(pp),...part(pp.reverse())];
}
for(const task of transformTasks){
  const [keys,demo]=areaChange(task),blanks=keys.map(k=>k==='2'?{kind:'digits' as const,label:'几倍'}:{kind:'choice' as const,label:'关系',choices:[k,'其他']});
  const t={kind:'areaTransform' as const,task};
  assert.ok(!areaTransformProblem(t,blanks,demo,keys.map(k=>[k])));
  assert.ok(areaTransformProblem(t,blanks,demo,keys.map(()=>['其他'])));
  const initial=transformed(task,0),end=transformed(task,1);
  for(let j=1;j<=20;j++)for(const [i,{shape}] of transformed(task,j/20).tiles.entries()){
    const start=initial.tiles[i].shape;
    if(task!=='拉框'&&task!=='改变上底')close(area(shape),area(start));
    if(task!=='滑动顶点'&&task!=='改变上底')
      sides(shape).forEach((v,k)=>close(v,sides(start)[k]));
  }
  if(task==='拉框'){close(area(initial.tiles[0].shape),12);close(area(end.tiles[0].shape),4);}
  if(task==='分两三角'||task==='分平三')continue;
  close(area(hull(end.tiles.flatMap(x=>x.shape))),end.tiles.reduce((s,x)=>s+area(x.shape),0));
}
