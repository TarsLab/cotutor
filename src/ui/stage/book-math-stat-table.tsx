/** 学合并时把原表的数据逐项移进指定行或列。自己做时只给原始数据，读表可交叉标记行列。 */
import { useState,type ReactNode } from 'react';
import { statSheets,type StatTable } from '../../schema/book-math-stat-table.ts';
import './book-math-stat-table.css';
const ink='#1c4252',teal='#0d7267';
const span=(n:number)=>Array.from({length:n+1},(_,i)=>i-1);
type Cell=ReturnType<ReturnType<typeof statSheets>['cell']>;
function Tile({place:{x,y,w,h},value,focus,header}:{
  place:Cell;value:string|number;focus?:boolean;header?:boolean;
}){
  const chars=Array.from(String(value)).reduce((count,c)=>count+(/[0-9]/.test(c) ? .61 : 1),0);
  const size=Math.min(36,(w-7)/Math.max(1,chars),h*.75);
  return <g>
    <rect x={x-w/2} y={y-h/2} width={w} height={h} fill={focus?'#ffebb4':header?'#daefe9':'#fcfeff'}
      stroke={focus?'#c78329':'#799da7'} strokeWidth={focus?3:1.8}/>
    <text x={x} y={y+size*.35} textAnchor="middle" fontSize={size} fill={header?teal:ink}>{value}</text>
  </g>;
}
export function StatTablePicture({tool:t,step,fraction}:{tool:StatTable;step:number;fraction:number}){
  const {cell}=statSheets(t);
  const items=span(t.items.length),groups=span(t.rows.length),from=t.from;
  const text=(i:number,j:number)=>i<0?(j<0?t.topic:t.items[j]):j<0?t.rows[i].name:t.rows[i].values[j];
  const s=step+fraction,p=Math.max(0,Math.min(1,s-2));
  return <g>
    {groups.flatMap(i=>items.map(j=>{
      // 移来的整行已经占住目标格时，底下不再重复排表头。
      if(p===1&&i===from)return null;
      const header=i<0||j<0;
      const focus=from===undefined?(t.byItem?step===j:step===i):s>=1&&i===from;
      return <Tile key={i+','+j} place={cell(i,j)} header={header} focus={focus}
        value={header||from===undefined?text(i,j):''}/>;
    }))}
    {from!==undefined&&<>
      {[-1,0].flatMap(i=>items.map(j=>
        <Tile key={'source'+i+','+j} place={cell(i,j,true)} header={i<0||j<0}
          value={text(i<0?-1:from,j)} focus={i===0&&(j===-1||s>=1&&j<Math.ceil((s-1)*t.items.length))}/>))}
      {p>0&&items.map(j=>{
        const a=cell(0,j,true),b=cell(from,j);
        const move=(k:keyof Cell)=>a[k]+p*(b[k]-a[k]);
        return <Tile key={j} place={{x:move('x'),y:move('y'),w:move('w'),h:move('h')}}
          value={text(from,j)} focus header={j<0}/>;
      })}
    </>}
  </g>;
}
/** 小窗口重新排同一份题设，不把别组的数据或合并表的示范带到这一问。 */
export function StatSource({tool:t,children}:{tool:StatTable;children:ReactNode}){
  const row=t.rows[t.from!];
  return <div className="bk-stat-source">
    {children}
    <div><div>{row.name}的原始数据</div>
      {t.items.map((item,i)=><span key={i}>{item} {row.values[i]}</span>)}
    </div>
  </div>;
}
/** 以项目为一格，把项目名与笔迹框绑在一起。窄屏从整行切成小组，标签跟着格子换行。 */
export function StatFields({title,items,field,vertical}:{
  title:string;items:string[];field(i:number):ReactNode;vertical?:boolean;
}){
  return <div className="bk-stat-fields" data-orientation={vertical?'column':'row'}>
    <div>{title}</div>
    <div data-items={items.length}>{items.map((item,j)=><div key={j}><span>{item}</span>{field(j)}</div>)}</div>
  </div>;
}
export function StatTableLab({tool:t}:{tool:StatTable}){
  const [group,selectGroup]=useState(-1),[item,selectItem]=useState(-1);
  const rows=t.vertical?span(t.items.length):span(t.rows.length);
  const cols=t.vertical?span(t.rows.length):span(t.items.length);
  return <div data-paper-nav="" className="bk-stat-read">
    <span>点表头，看看对应的数</span>
    <table data-wide={cols.length>4||undefined}><tbody>{rows.map(y=><tr key={y}>{cols.map(x=>{
      const i=t.vertical?x:y,j=t.vertical?y:x;
      if(i<0&&j<0)return <th key={x}>{t.topic}</th>;
      if(i<0||j<0){
        const pressed=i<0?j===item:i===group;
        return <th key={x} scope={x<0?'row':'col'}>
          <button type="button" aria-pressed={pressed}
            onClick={()=>i<0?selectItem(pressed?-1:j):selectGroup(pressed?-1:i)}>{i<0?t.items[j]:t.rows[i].name}</button>
        </th>;
      }
      return <td key={x} data-focus={Number(i===group)+Number(j===item)}>{t.rows[i].values[j]}</td>;
    })}</tr>)}</tbody></table>
  </div>;
}
