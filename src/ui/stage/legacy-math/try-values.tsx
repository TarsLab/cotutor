/** 让孩子把自己的式子送入试值表。等式两边的数分列显示，不作正误标记。 */
import {useState} from 'react';
import type {MathBlank} from '../../../schema/book-lesson-part.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {letterMark} from '../../../schema/legacy-math/letters.ts';
import {substitution,type TryValues} from '../../../schema/legacy-math/try-values.ts';
const ink='#153e5c',teal='#096c66';
function Table({t,index,rows}:{t:TryValues;index:number;rows:number}){
  const w=588/t.columns.length;
  return <g textAnchor="middle" fill={ink}>
    {t.columns.map(({letter,name,samples},i)=>{
      const x=106+i*w;
      return <g key={i}>
        <rect x={x} y="38" width={w} height="53" fill="#d7edfb" stroke="#a2c4d3"/>
        <text x={x+w/2} y="74" fontSize={Math.min(28,(w-12)/(name.length+1.5))}>{name} {letter}</text>
        {samples.slice(0,rows).map((v,j)=><g key={j}>
          <rect x={x} y={91+j*53} width={w} height="53" fill={j===index?'#ffecc1':'#fafdfd'} stroke="#a2c4d3"/>
          <text x={x+w/2} y={128+j*53} fontSize="30">{v}</text>
        </g>)}
      </g>;
    })}
  </g>;
}
export function TryValuesPicture({tool:t,step,fraction}:{tool:TryValues;step:number;fraction:number}){
  const p=step+fraction,i=p>=4?0:p>=2?Math.min(2,1+Math.floor(2*(p-2))):0;
  const {shown,value}=substitution(t,i);
  const expression=t.given?(p<2?t.given:shown+(p>=4?' = '+value:'')):t.name;
  return <>
    <Table t={t} rows={p>=2?3:p>=1?1:0} index={i}/>
    <text x="400" y="305" fill={teal} fontSize={Math.min(32,1000/(expression?.length||1))} textAnchor="middle">{expression}</text>
  </>;
}
export function TryValuesLab({tool:t,field,input}:{tool:TryValues;field:MathBlank;input:Point[][]}){
  const [i,choose]=useState(0);
  const own=field.kind==='letterKeys'?letterMark(field,input):undefined;
  const {line,shown,value,results}=substitution(t,i,t.given??own);
  return <div data-paper-nav style={{width:'100%',maxWidth:520,textAlign:'center',overflowWrap:'anywhere',lineHeight:1.55,color:ink}}>
    <table aria-label={t.name+'试值表'} style={{tableLayout:'fixed',borderCollapse:'collapse',width:'100%',fontSize:'17px',marginBottom:8}}>
      <thead><tr>{t.columns.map(c=><th key={c.letter} style={{border:'1px solid #aec7d6',background:'#d7edfb'}}>{c.name} {c.letter}</th>)}</tr></thead>
      <tbody>{[0,1,2].map(j=><tr key={j} style={{background:j===i?'#ffecc1':'#fafdfd'}}>
        {t.columns.map(c=><td style={{border:'1px solid #aec7d6'}} key={c.letter}>{c.samples[j]}</td>)}
      </tr>)}</tbody>
    </table>
    <div className="bk-math-options">{['第一组','第二组','第三组'].map((s,j)=>
      <button type="button" key={s} onClick={()=>choose(j)} aria-pressed={i===j}>{s}</button>)}</div>
    <div>{line}</div>
    {t.given?<div>代入后　{shown}</div>:!value?<div>写下式子，再试着代入。</div>:<>
      <div>{shown}</div>
      <div style={{color:teal}}>{results?.length===2?'左边 '+results[0]+'　右边 '+results[1]:'试算得 '+value}</div>
    </>}
  </div>;
}
