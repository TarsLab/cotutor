/** 水瓶逐个转移，数表按原顺序显示。只在跟学最后一步画平均线，学生可以用不同路线移平。 */
import './book-math-mean-pile.css';
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {meanWork,pileX,pourInk,replayPour,type MeanPile} from '../../schema/book-math-mean-pile.ts';

const blue='#165378',gold='#aa4209',green='#00705c';
function Bottle({x,y,r,active=false}:{x:number;y:number;r:number;active?:boolean}){
  return <g transform={'translate('+x+' '+y+') scale('+r+')'} fill={active?'#f7ac47':'#9ee2ea'} stroke={active?gold:blue} strokeWidth="1.7">
    <path d="M-3 -11H3V-7L7 -2V10H-7V-2L-3 -7Z"/>
    <path d="M-4 -12H4M-7 2H7" strokeWidth="3"/>
  </g>;
}
function Bottles({x,count,bold}:{x:number;count:number;bold?:boolean}){
  const scale=Math.min(1,4/Math.max(1,Math.ceil(count/5)));
  return <g transform={'translate('+x+' 0)'}>
    {Array.from({length:count},(_,i)=><Bottle key={i} r={scale} x={(i%5-2)*20} y={224-Math.floor(i/5)*30*scale} active={bold}/>)}
    <text x="0" y="95" fontSize="30" textAnchor="middle" fill={bold?gold:blue}>{count}</text>
  </g>;
}
export function MeanPilePicture({tool,step,fraction}:{tool:MeanPile;step:number;fraction:number}){
  const {values,names,unit,mode}=tool;
  const {moves,mean,omit,total,count}=meanWork(tool),n=values.length,x=(i:number)=>pileX(n,i);
  const p=step+fraction,split=mode==='分一分',off=1+omit.length;
  const done=p>=(split?moves.length+2:off+3),max=Math.max(1,...values);
  const before=replayPour(values,pourInk(moves.slice(0,Math.max(0,step-1))))!.now;
  const current=moves[step-1],moving=current&&fraction>0&&fraction<1,held=before.slice();
  if(current&&fraction>0){held[current[0]]--;if(!moving)held[current[1]]++;}
  const y=(v:number)=>212-v*136/max;
  return <g textAnchor="middle" fontSize="25" fill={blue}>
    {names.map((name,i)=>{
      const removed=omit.slice(0,Math.max(0,Math.floor(p)-1)).includes(i);
      return <g key={name} opacity={removed?.47:1}>
        <text x={x(i)} y="268">{name}</text>
        {split?<Bottles x={x(i)} count={held[i]} bold={!!moving&&current.includes(i)}/>:<>
          <rect x={x(i)-28} y={y(values[i])} width="56" height={212-y(values[i])} fill="#9aceeb"/>
          <text x={x(i)} y={y(values[i])-11}>{values[i]}</text>
          {removed&&<path d={'M'+(x(i)-34)+' 113h68'} stroke={gold} strokeWidth="5"/>}
        </>}
      </g>;
    })}
    {moving&&<Bottle x={x(current[0])+(x(current[1])-x(current[0]))*fraction} y={132-85*Math.sin(fraction*Math.PI)} r={1.2} active/>}
    {!split&&done&&<path d={'M45 '+y(mean)+'H755'} stroke={green} strokeWidth="3.5" strokeDasharray="9 5"/>}
    {done?<text x="400" y="314" fill={green}>{split?'每份 '+mean+' '+unit:total+' ÷ '+count+' ＝ '+mean+'（'+unit+'）'}</text>:
      !split&&<g fill={gold}>{p>=off+1&&<text x="277" y="314">总数 {total}</text>}{p>=off+2&&<text x="523" y="314">份数 {count}</text>}</g>}
  </g>;
}
export function MeanPileLab({tool,id,ink,disabled,onChange}:{
  tool:MeanPile;id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void
}){
  const [chosen,set]=useState<number>();
  const {now,moves}=replayPour(tool.values,ink)??{now:tool.values,moves:[]};
  const reset=()=>set(undefined);
  return <div style={{width:'100%',maxWidth:632}} data-paper-cell={id}>
    <p data-paper-nav>先点一份取出一个，再点另一份放入。点原来那份可以取消。</p>
    <div className="bk-math-options bk-mean-bottles" data-count={tool.names.length}>
      {tool.names.map((name,i)=><button key={i} type="button" aria-label={name+'，'+now[i]+tool.unit} aria-pressed={i===chosen}
        style={{flex:'0 1 98px',padding:2,minWidth:65,maxWidth:124}} disabled={disabled||moves.length>=128||chosen===undefined&&!now[i]}
        onClick={()=>{
          if(chosen===undefined){set(i);return;}
          if(chosen!==i)onChange(pourInk([...moves,[chosen,i]]));
          reset();
        }}>
        <svg viewBox="-55 60 110 188" aria-hidden="true"><Bottles x={0} count={now[i]} bold={i===chosen}/></svg>
        {name}
      </button>)}
    </div>
    <div className="bk-math-options" data-paper-nav>
      <button type="button" disabled={disabled||!moves.length&&chosen===undefined}
        onClick={()=>chosen!==undefined?reset():onChange(ink.slice(0,-1))}>退一步</button>
      <button type="button" disabled={disabled||!moves.length&&chosen===undefined}
        onClick={()=>{reset();onChange([]);}}>重新分</button>
    </div>
  </div>;
}
