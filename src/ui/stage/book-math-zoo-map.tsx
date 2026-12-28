/** 跟学画一条路线，答卷只显示路、起终点与学生实际走过的线。辨向时每次都从狮虎山出发。 */
import {useState} from 'react';
import {NorthArrow} from './book-math-campus-map.tsx';
import {mathChoice} from '../../schema/book-math-options.ts';
import {compassNames} from '../../schema/book-math-heading-dial.ts';
import {fromHill,maxVisits,newTrip,onRoad,readZoo,zooInk,zooPoint,zooRoads,zooSample,zoos,type ZooMap} from '../../schema/book-math-zoo-map.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-zoo-map.css';

function Roads({path,ray,light=1}:{path:number[];ray?:boolean;light?:number}){
  return <g strokeLinecap="round">
    <ellipse cx="524" cy="100" rx="67" ry="32" fill="#cdeff7" transform="rotate(-23 524 100)"/>
    {zooRoads.map(([i,j])=>{
      const [x,y]=zooPoint(i),[u,v]=zooPoint(j);
      return <line key={i+'-'+j} x1={x} y1={y} x2={u} y2={v} stroke={i===4&&j===2?'#ba853c':'#81b9a6'} strokeWidth="14"/>;
    })}
    {path.slice(1).map((b,i)=>{
      const [x,y]=zooPoint(ray?4:path[i]),[u,v]=zooPoint(b);
      const pct=i===path.length-2?light:1;
      return <line key={i} x1={x} y1={y} x2={x+pct*(u-x)} y2={y+pct*(v-y)} strokeWidth="9" stroke="#ab4520"/>;
    })}
  </g>;
}
export function ZooMapPicture({tool,step,fraction}:{tool:ZooMap;step:number;fraction:number}){
  const ray=tool.mode==='辨向',route=ray?[4,...fromHill]:zooSample(tool.mode);
  const path=route.slice(0,step);
  const pct=step<=route.length?fraction:1;
  return <g><Roads path={path} ray={ray} light={pct}/><NorthArrow/>
    {zoos.map((name,i)=>{
      const [x,y]=zooPoint(i);
      return <g key={name}>
        <rect x={x-79} y={y-30} width="158" height="60" rx="14" fill={path.at(-1)===i?'#ffedac':'#edf8f1'} stroke="#247364" strokeWidth="3"/>
        <text x={x} y={y+11} fontWeight="600" fontSize={name.length===4?31:33} fill="#174d4a" textAnchor="middle">{name}</text>
      </g>;
    })}
  </g>;
}
type Ink=BookInk['ink'];
export function ZooMapLab({tool,ids,disabled,at,change}:{
  tool:ZooMap;ids:string[];disabled:boolean;at(id:string):Ink;change(id:string,ink:Ink):void;
}){
  const [choice,set]=useState<number>();
  const mode=tool.mode,orient=mode==='辨向',custom=mode==='互问';
  const directions=orient?ids.map(id=>mathChoice(at(id),compassNames)):[];
  const current=choice??directions.findIndex(v=>!v);
  const trip=orient?newTrip('互问'):readZoo(mode,at(ids[0]))??newTrip(mode);
  const {path,goal}=trip,last=path.at(-1);
  function visit(i:number){
    if(orient){set(fromHill.indexOf(i));return;}
    const work=custom&&path.length&&goal===undefined?{path,goal:i}:{path:[...path,i],goal};
    change(ids[0],zooInk(mode,work));
  }
  function canPick(i:number){
    if(orient)return fromHill.includes(i);
    if(last===undefined)return true;
    if(goal===undefined)return i!==last;
    return path.length<maxVisits&&last!==goal&&onRoad(last,i);
  }
  const undo=()=>{
    if(!orient)change(ids[0],at(ids[0]).slice(0,-1));
  };
  return <div className="bk-zoo" data-paper-cell={orient?undefined:ids[0]}>
    <small>↑ 北　{orient?'点场馆，再选方向':last===undefined?'先选出发地':goal===undefined?'再选目的地':
      last===goal?'说一说每段朝哪边走':'从'+zoos[last]+'出发，点相邻的下一站'}</small>
    <div className="bk-zoo-plan">
      <svg viewBox="49.5 -2.5 687 345" preserveAspectRatio="none" aria-hidden><Roads path={path}/></svg>
      {zoos.map((name,i)=>{
        const j=fromHill.indexOf(i);
        return <button key={name} type="button" disabled={disabled||!canPick(i)}
          data-paper-cell={orient?ids[j]:undefined} aria-pressed={orient?j!==-1&&current===j:last===i}
          data-goal={!orient&&i===goal} onClick={()=>visit(i)}>
          {name}{orient&&directions[j]&&<strong>{directions[j]}</strong>}
        </button>;
      })}
    </div>
    {orient?<div className="bk-math-options" data-paper-nav>
      {compassNames.map((name,i)=><button key={name} type="button" aria-pressed={directions[current]===name}
        disabled={disabled||current===-1} onClick={()=>{
          change(ids[current],directions[current]===name?[]:[[[i+1,0]]]);set(undefined);
        }}>{name}</button>)}
    </div>:<>
      {goal!==undefined&&<small>要到{zoos[goal]}</small>}
      <div>{path.map(n=>zoos[n]).join(' → ')}</div>
      <button data-paper-nav type="button" disabled={disabled||!at(ids[0]).length} onClick={undo}>退一步</button>
      <button data-paper-nav type="button" disabled={disabled||!at(ids[0]).length} onClick={()=>change(ids[0],[])}>重新开始</button>
    </>}
  </div>;
}
