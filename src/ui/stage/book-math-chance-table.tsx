/** 一张数字卡一个位置，猜拳上下两格成一列。只整理孩子已填的频数与组合，点哪一格就从那里继续。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {chanceExample,readTableCell,tableStroke,tableSymbols,moves,type ChanceTable} from '../../schema/book-math-chance-table.ts';
const ink='#1c4059';
export function ChanceTablePicture({ pen, tool: t, step, fraction }: MathPanel<ChanceTable>) {
  const p=step+fraction,card=t.mode==='数字卡',a=chanceExample(t.mode),shown=Math.max(0,Math.min(3,p-1));
  if(card)return pen(0, {
    ink,
    content: a.keys.map((digit,i)=>pen(1, {
        i, transform: 'translate('+(91+68*i)+',138)', fill: p<1?'#edf6fb':digit==='1'||digit==='5'?'#ffe9bf':'#cdeedf',
        content: p>=3||p>=2&&'37'.includes(digit)?digit:'',
      })),
    content2: p<1?'可以有重复的数字':p<2?'3和7的张数相同':p<3?'再想最多和最少各几张':'1有5张，5有1张，3和7各2张', content3: p>=4&&pen(2),
  });
  return pen(3, {
    ink, content: [0,1].map(r=>pen(4, { r, y: 133+r*76, content: r?'女生':'男生' })),
    content2: a.keys.map((s,i)=>pen(5, {
        i, transform: 'translate('+(138+74*(i%9))+','+(122+76*Math.floor(i/9))+')',
        fill: ['#cfecfc','#feebba','#cbece2'][Math.floor(i%9/3)], ink, content: i%9<Math.floor(shown*3+.01)?s:'',
      })),
    content3: p>=4?'3 × 3 ＝ 9（种）':'看同一列上、下两个人分别出什么',
  });
}
export function ChanceTableLab({tool:t,ids,disabled,at,change}:{
  tool:ChanceTable;ids:string[];disabled:boolean;at:(id:string)=>Point[][];change:(id:string,ink:Point[][])=>void;
}){
  const [active,select]=useState(0),[lot,pick]=useState<number>();
  const card=t.mode==='数字卡',symbols=tableSymbols(t.mode);
  const row=ids.map(id=>readTableCell(t.mode,at(id)));
  const name=(i:number)=>card?'第'+(i+1)+'张':'第'+(i%9+1)+'列'+(i<9?'男生':'女生');
  function put(s:string){
    if(disabled)return;
    pick(undefined);
    change(ids[active],tableStroke(t.mode,s));
    if(!s)return;
    const order=ids.map((_,i)=>card?i:i%2*9+Math.floor(i/2)),now=order.indexOf(active);
    const next=order.slice(now+1).concat(order.slice(0,now)).find(j=>!row[j]);
    if(next!==undefined)select(next);
  }
  function cell(i:number){
    return <button key={ids[i]} type="button" data-paper-cell={ids[i]} aria-pressed={active===i}
      aria-label={name(i)+(row[i]?'，'+row[i]:'，空')} disabled={disabled}
      style={{fontSize:card?'1.13em':'1.4em',width:'100%',height:49,minWidth:0,padding:0,color:ink,
        border:active===i?'3px solid #116abe':'1px solid #5a94a8',borderRadius:7,
        background:lot===i?'#ffdb8f':active===i?'#deeeff':i<9||card?'#ffffff':'#e8f8ef'}}
      onClick={()=>select(i)}>{row[i]||'　'}</button>;
  }
  return <div style={{width:'100%',maxWidth:card?465:586,textAlign:'center',color:ink}}>
    {!card&&<div>上排男生，下排女生，一列记一组</div>}
    <div style={{display:'grid',gridTemplateColumns:card?'repeat(5,minmax(0,1fr))':'repeat(auto-fit,minmax(58px,1fr))',gap:5}}>
      {card?row.map((_,i)=>cell(i)):row.slice(0,9).map((_,i)=><div key={i} style={{display:'grid',gap:4}}>
        <span>{i+1}</span>{cell(i)}{cell(i+9)}
      </div>)}
    </div>
    <div data-paper-nav>
      <div style={{marginTop:8}}>{name(active)}　点格可修改</div>
      <div className="bk-math-options">
        {[...symbols].map((s,i)=><button type="button" disabled={disabled} key={s} onClick={()=>put(s)}>
          {card?s:moves[i]+' '+s}
        </button>)}
        <button type="button" disabled={disabled||!row[active]} onClick={()=>put('')}>清空这格</button>
      </div>
      {card&&<>
        <div style={{marginTop:6,fontSize:'.92em',overflowWrap:'anywhere'}}>
          {[...symbols].filter(s=>row.includes(s)).map(s=>s+'有'+row.filter(v=>v===s).length+'张').join('，')}
        </div>
        <div className="bk-math-options">
          <button type="button" disabled={!row.every(Boolean)} onClick={()=>pick(Math.floor(Math.random()*10))}>抽一张再放回</button>
          {lot!==undefined&&<span>抽到 {row[lot]}</span>}
        </div>
      </>}
    </div>
  </div>;
}
