/** 同一台设备轮流藏宝和找宝。只在两人都放好点后并排看两张图。每次摆放和换手都随这一题存笔。 */
import {useState} from 'react';
import {mathLessonPlan} from '../../schema/book-activity.ts';
import {mathRows} from '../../schema/book-math-options.ts';
import type {BookInk} from '../../schema/index.ts';
import {NorthArrow} from './book-math-north-arrow.tsx';
import {emptyMap,enough,landmarkInk,putDot,readLandmarks,schoolLayout,siteTitles,dotAt,
  type Dot,type Draft,type TreasurePlan} from '../../schema/book-math-treasure-plan.ts';
import './book-math-treasure-plan.css';

function Board({sites,dots,put,paper}:{paper?:boolean;sites:Dot[];dots:Dot[];put?(x:number,y:number):void}){
  return <g textAnchor="middle">
    {!paper&&<NorthArrow/>}
    {Array.from({length:25},(_,i)=>{
      const x=i%5,y=Math.floor(i/5);
      const [a,sy]=dotAt([0,x,y]);
      const b=paper?y*116+58:sy, h=paper?114:58;
      const site=sites.find(([,c,d])=>c===x&&d===y),pin=dots.find(([,c,d])=>c===x&&d===y);
      const name=site?siteTitles[site[0]]:'';
      return <g key={i} onClick={()=>put?.(x,y)} style={{cursor:put?'pointer':undefined}}>
        <rect x={a-56} y={b-h/2} width="112" height={h} rx="6" fill={name?'#d7eee1':'#f8fbf9'}
          stroke={name?'#447e66':'#acc7c0'} strokeWidth="2"/>
        {name&&<text x={a} y={b+(pin?(paper?30:18):10)} fill="#174b49" fontSize={paper?(name.length===4?26:34):(name.length===4?25:29)}
          fontWeight="600">{name}</text>}
        {pin&&<g transform={'translate('+(paper?a:a+33)+' '+(b-(paper?29:19))+')'}>
          <circle r={paper?24:18} fill="#ffdc75" stroke="#905218" strokeWidth="2"/>
          <text y={paper?12:9} fontSize={paper?34:25} fill="#633c09">{pin[0]+1}</text>
        </g>}
      </g>;
    })}
  </g>;
}
export function TreasurePlanPicture({tool,step,fraction}:{tool:TreasurePlan;step:number;fraction:number}){
  const u=step+fraction,sites=u<1?[]:u<2?schoolLayout.filter(([n])=>n===4||n===8):schoolLayout;
  const hidden=tool.mode==='交换'&&u>=4&&u<5;
  return <Board sites={sites} dots={u>=3&&!hidden?[[0,0,4]]:[]}/>;
}
type Ink=BookInk['ink'];
function copyOf(zone:string|undefined,at:(id:string)=>Ink){
  const plan=zone&&mathLessonPlan(zone);
  if(!plan)return;
  const i=mathRows(plan.parts).findIndex(p=>p.tool.kind==='treasurePlan'&&p.tool.mode==='制图');
  if(i<0||!plan.groups[i]?.length)return;
  const d=readLandmarks(at(plan.page+'.'+plan.groups[i][0]));
  if(d?.sites.length&&d.stage===0)return d;
}
export function TreasurePlanLab({tool,id,ink,at,disabled,onChange}:{
  tool:TreasurePlan;id:string;ink:Ink;at(id:string):Ink;disabled:boolean;onChange(ink:Ink):void
}){
  const d=readLandmarks(ink)??emptyMap(),{sites,pins,guesses,stage}=d;
  const [site,pickSite]=useState(4),[pin,pickPin]=useState(0),[placing,place]=useState(false);
  const peer=stage===1,review=stage===2;
  const group=peer?'guesses':placing?'pins':'sites',list=d[group];
  const index=peer?pins.some(([n])=>n===pin)?pin:pins[0][0]:placing?pin:site;
  const labels=peer||placing?Array.from({length:5},(_,i)=>i+1+'号'):siteTitles;
  const saved=!stage&&!ink.length&&copyOf(tool.copyFrom,at);
  const used=list.some(([n])=>n===index);
  const patch=(changes:Partial<Draft>)=>{if(!disabled)onChange(landmarkInk({...d,...changes}));};
  const put=(x:number,y:number)=>patch({[group]:putDot(list,index,x,y)});
  const hide=()=>{
    pickPin(Math.min(...pins.map(p=>p[0])));
    patch({stage:1,guesses:[]});
  };
  const change=(next:number)=>{if(peer||placing)pickPin(next);else pickSite(next);};
  const board=(dots:Dot[],name:string)=><svg viewBox="101 0 570 580" aria-label={name}>
    <Board paper sites={sites} dots={dots} put={disabled||review?undefined:put}/>
  </svg>;
  return <div className="bk-treasure" data-paper-cell={id}>
    <div className="bk-treasure-north">↑ 北</div>
    {review?<div className="bk-treasure-pair">
      <div>藏的位置{board(pins,'藏的位置')}</div><div>试找的位置{board(guesses,'试找的位置')}</div>
    </div>:<>
      {!peer&&<div className="bk-math-options" data-paper-nav>
        <button type="button" disabled={disabled} aria-pressed={!placing} onClick={()=>place(false)}>放地标</button>
        <button type="button" disabled={disabled} aria-pressed={placing} onClick={()=>place(true)}>标宝藏</button>
        {saved&&<button type="button" disabled={disabled} onClick={()=>patch(saved)}>带入我画的图</button>}
        {!sites.length&&<button type="button" disabled={disabled} onClick={()=>patch({sites:schoolLayout})}>用示意地标</button>}
      </div>}
      <small>{peer?'把图交给同伴，听指令，给每个编号标出位置。':'请选择'+(placing?'编号':'地标')+'，再点地图。同类标记可换位。'}</small>
      {board(peer?guesses:pins,peer?'同伴试找':'我的藏宝图')}
      <div className="bk-math-options" data-paper-nav>
        {labels.map((label,i)=>peer&&!pins.some(([n])=>n===i)?null:
          <button type="button" key={label} aria-pressed={index===i} disabled={disabled} onClick={()=>change(i)}>{label}</button>)}
      </div>
      {used&&<button data-paper-nav type="button" disabled={disabled} onClick={()=>patch({[group]:list.filter(([k])=>k!==index)})}>移去{labels[index]}</button>}
    </>}
    <div className="bk-math-options" data-paper-nav>
      {stage===0&&!enough(d)&&<small>至少摆两个地标，标一处宝藏。</small>}
      {stage===0&&enough(d)&&<button type="button" disabled={disabled} onClick={hide}>隐去宝藏，交给同伴</button>}
      {peer&&<button type="button" disabled={disabled||guesses.length!==pins.length} onClick={()=>patch({stage:2})}>两图对照</button>}
      {review&&<button type="button" disabled={disabled} onClick={hide}>再找一次</button>}
      {!!stage&&<button type="button" disabled={disabled} onClick={()=>{place(true);patch({stage:0,guesses:[]});}}>交还藏家重新布置</button>}
    </div>
  </div>;
}
