/** 原表按数级排三行。保留学生选的位置，另外提供可遮住原数的两人互读和准确改写。 */
import {useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import {units,ranks} from '../../schema/book-math-place-value.ts';
import {digits,emptyEntry,entryInk,isNumeral,numberFromTable,numberUnits,readEntry,tableInk,tableSample,
  type Entry,type NumberWorkshop} from '../../schema/book-math-number-workshop.ts';
import './book-math-number-workshop.css';

export function NumberWorkshopPicture({tool,step,fraction}:{tool:NumberWorkshop;step:number;fraction:number}){
  const u=step+fraction,peer=tool.mode==='互读',convert=tool.mode==='换单位';
  const text=peer?'   620040030':tableSample, covered=peer&&u>=2.7&&u<4;
  return <g textAnchor="middle" fill="#174652" fontWeight="600">
    {ranks.map((r,k)=><text key={r} x={622-k*220} y="57" fontSize="30">{r}</text>)}
    {Array.from(text,(digit,i)=>{
      const x=400+(i-5.5)*55;
      return <g key={i}>
        <rect x={x-26} y="79" width="52" height="98" rx="6" fill={i===3&&u>=2?'#ffdf91':i<4?'#e6efff':i<8?'#dcf7e6':'#fff2d6'}
          stroke="#6b9b99" strokeWidth="2"/>
        <text x={x} y="110" fontSize="21">{units[11-i]}</text>
        <text x={x} y="159" fontSize="41">{covered&&digit.trim()?'·':digit}</text>
      </g>;
    })}
    {u>=3&&<text x="400" y="254" fontSize="36">
      {convert?'30607万':peer?covered?'同伴按读法写数':'620040030':u>=4?'6个百万':'3个亿'}
    </text>}
  </g>;
}

type Ink=BookInk['ink'];
type Props={tool:NumberWorkshop;ids:string[];table?:string[];disabled:boolean;at(id:string):Ink;change(id:string,ink:Ink):void};
function pad(disabled:boolean,put:(key:string)=>void){
  return <div className="bk-wn-pad" data-paper-nav>
    {Array.from(digits,k=><button type="button" key={k} disabled={disabled} onClick={()=>put(k)}>{k}</button>)}
  </div>;
}
function NumberTable({ids,disabled,at,change}:Props){
  const [i,point]=useState(3);
  const value=numberFromTable(ids.map(at));
  function put(s:string){
    if(disabled)return;
    // 从孩子选定的最高位开始。低位即使还没写也不填零，避免把漏写变成一个完整的例子。
    for(let j=0;j<i;j++)if(value[j]==='□'&&value.slice(0,j).trim().replaceAll('□','')==='')change(ids[j],tableInk(' '));
    change(ids[i],tableInk(s));
    if(i<11)point(i+1);
  }
  return <div className="bk-work-numbers">
    <small>点最高位，往后填。空位和零分开选。</small>
    {[2,1,0].map((n,k)=><div className="bk-wn-rank" key={n}>
      <span>{ranks[n]}</span>
      {ids.slice(k*4,k*4+4).map((id,l)=>{
        const j=k*4+l;
        return <button type="button" key={id} data-paper-cell={id} disabled={disabled} aria-pressed={i===j}
          onClick={()=>point(j)} aria-label={units[11-j]+'位'}><small>{units[11-j]}</small>
          <strong>{value[j]===' '?'　':value[j]}</strong>
        </button>;
      })}
    </div>)}
    <output>{value.trim()||'□'}</output>
    {pad(disabled,put)}
    <button data-paper-nav type="button" disabled={disabled} onClick={()=>put(' ')}>留空</button>
    <button data-paper-nav type="button" disabled={disabled} onClick={()=>{change(ids[i],[]);}}>擦去这一位</button>
    <small>选中的数位是{units[11-i]}位。读一读它表示多少。</small>
  </div>;
}

function byRank(s:string){return s.replace(/\B(?=(?:\d{4})+$)/g,' ')||'□';}
export function NumberWorkshopLab(p:Props){
  const {tool,ids,table,disabled,at,change}=p;
  if(tool.mode==='举数')return <NumberTable {...p}/>;
  const id=ids[0], a=readEntry(tool.mode,at(id))??emptyEntry, {stage,original,other}=a;
  const peer=tool.mode==='互读';
  const keep=(e:Partial<Entry>)=>{if(!disabled)change(id,entryInk({...a,...e}));};
  const word=stage?other:original;
  const write=(text:string)=>keep(stage?{other:text}:{original:text});
  const earlier=table&&numberFromTable(table.map(at)).trimStart();
  const keys=<>
    {pad(disabled||word.length>=12,c=>write(word+c))}
    <button data-paper-nav type="button" disabled={disabled||!word} onClick={()=>write(word.slice(0,-1))}>退一位</button>
  </>;
  return <div className="bk-work-numbers" data-listening={peer&&stage===1} data-paper-cell={id}>
    {!stage&&<>
      <small>{peer?'写好后读给同伴听，遮住原数再交换。':'选一个数，试着准确改写。'}</small>
      <output>{byRank(original)}</output>
      {!original&&earlier&&isNumeral(earlier)&&<button data-paper-nav type="button" disabled={disabled}
        onClick={()=>write(earlier)}>用数位表里的数</button>}
      {keys}
      {peer&&<button data-paper-nav type="button" disabled={disabled||!isNumeral(original)}
        onClick={()=>keep({stage:1})}>遮住原数</button>}
    </>}
    {peer&&stage===1&&<>
      <small>请同伴按听到的读法写数。</small>
      <output>{byRank(other)}</output>
      {keys}
      <button data-paper-nav type="button" disabled={disabled||!isNumeral(other)} onClick={()=>keep({stage:2})}>并排核对</button>
    </>}
    {peer&&stage===2&&<><small>原数和同伴听写的数</small>
      <output>{byRank(original)}</output><output>{byRank(other)}</output>
      <button data-paper-nav type="button" disabled={disabled} onClick={()=>keep({stage:1,other:''})}>再听写一次</button>
    </>}
    {!peer&&<>
      {!!stage&&<output>{byRank(original)}</output>}
      {numberUnits.map((name,i)=><button data-paper-nav key={name} type="button" disabled={disabled||!isNumeral(original)}
        aria-pressed={stage===i+1} onClick={()=>keep({stage:i+1,other:i===2?'':other})}>{name}</button>)}
      {(stage===1||stage===2)&&<><output>＝{byRank(other)}{numberUnits[stage-1]}</output>{keys}</>}
    </>}
    {!!stage&&<button data-paper-nav type="button" disabled={disabled} onClick={()=>keep({stage:0,other:''})}>重选原数</button>}
  </div>;
}
