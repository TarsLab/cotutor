/** 同一张答卷依次记录个人投票、班级前六、按记录画的直条和比较。班级没有调查数据时所有记录都可以空着。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {menuSlot,menuGroups,pollChart,pollEntry,pollInk,readPoll,type LunchPoll} from '../../schema/book-math-lunch-poll.ts';
import {BarChartLab} from './book-math-bar-chart.tsx';

export function LunchPollPicture({step,fraction}:{tool:LunchPoll;step:number;fraction:number}){
  const n=step+fraction;
  const xs=[115,268,422,550,680];
  return <g textAnchor="middle" fontSize="23" fill="#184667">
    <text x="400" y="43">每人选 6 种喜欢的搭配，把全班选出的前 6 种记入表格</text>
    {['方案','配菜编号','喜欢人数','男生人数','女生人数'].map((txt,j)=><g key={txt}>
      <rect x={xs[j]-63} y="61" width="124" height="38" fill="#d7f3f7"/>
      <text x={xs[j]} y="87">{txt}</text>
      {Array.from({length:6},(_,i)=><g key={i}>
        <rect x={xs[j]-63} y={102+i*25} width="124" height="24" fill={n>=3&&j>=3?j===3?'#d5ecff':'#ffddd7':n>=2&&!i?'#ffe9a4':'#f0f6f7'}/>
        {!j&&<text x={xs[j]} y={121+i*25} fontSize="20">{i+1}</text>}
      </g>)}
    </g>)}
    {n>=4&&<text x="400" y="298">按调查结果画　每种方案一对直条　共用一把刻度尺</text>}
  </g>;
}

const sections=['我的六选','班级记录','动手画图','比一比'];
const cols=['配菜编号','喜欢人数','男生人数','女生人数'];
const graph=pollChart();
export function LunchPollLab({tool,ink,onChange,disabled}:{
  tool:LunchPoll;ink:Point[][];onChange(v:Point[][]):void;disabled:boolean
}){
  const [step,switchTo]=useState(0),[index,point]=useState<number>();
  const {fields,bars}=readPoll(ink)??readPoll([])!;
  const rows=menuGroups(tool,fields);
  const change=(k:number,next:string)=>{
    if(disabled||!pollEntry(k,next))return;
    fields[k]=next;
    onChange(pollInk(fields,bars));
  };
  const field=(i:number,label:string,title:string)=>
    <button key={i} type="button" aria-label={title} aria-pressed={index===i}
      style={{fontSize:'max(16px,.9em)',minWidth:82,padding:'0 5px'}} disabled={disabled}
      onClick={()=>point(index===i?undefined:i)}>{label} {fields[i]||'＿'}</button>;
  const keys=(from:number,len:number)=>{
    if(index===undefined||index<from||index>=from+len||disabled)return;
    const v=fields[index];
    return <div className="bk-math-options" style={{padding:6,background:'#edf7fa'}}>
      {[...menuSlot(index)?'123456789':'1234567890','退格','收起'].map(c=>{
        const next=c==='退格'?v.slice(0,-1):v+c;
        return <button type="button" key={c} disabled={c!=='收起'&&!pollEntry(index,next)}
          onClick={()=>c==='收起'?point(undefined):change(index,next)}>{c}</button>;
      })}
    </div>;
  };
  const ranking=(k:number)=> <div className="bk-math-options">
    {rows.map((_,i)=>{
      const s=String(i+1),on=fields[k].includes(s);
      return <button key={i} type="button" disabled={disabled} aria-pressed={on}
        aria-label={(k===30?'最喜欢':'蛋白质最多')+'方案'+s}
        onClick={()=>change(k,on?fields[k].replace(s,''):k===30?s:fields[k]+s)}>方案{s}</button>;
    })}
  </div>;
  return <div data-paper-nav style={{width:'100%',maxWidth:640}}>
    <p>有调查记录再填。没有记录可以留空，人数为零时填 0。</p>
    <div className="bk-math-options">
      {sections.map((s,i)=><button key={s} type="button" aria-pressed={step===i}
        onClick={()=>{switchTo(i);point(undefined);}}>{s}</button>)}
    </div>
    {step===0&&<>
      <p>从全班搭配的方案里选出喜欢的六种。每种按从小到大的顺序连写三个菜号。</p>
      <div className="bk-math-options">{rows.map((_,i)=>field(i,'第'+(i+1)+'种','个人选择'+(i+1)))}</div>
      {keys(0,6)}
    </>}
    {step===1&&<>
      <p>填全班最喜欢的六种搭配。把同一方案的男、女生人数相加，和喜欢人数对一对。</p>
      {rows.map(({at,boys,girls},i)=><div key={i} style={{marginTop:12}}>
        <div>方案 {i+1}{boys&&girls?'　'+boys+' ＋ '+girls+' ＝ '+(+boys + +girls):''}</div>
        <div className="bk-math-options">{cols.map((s,j)=>field(at+j,s,'方案'+(i+1)+s))}</div>
        {keys(at,4)}
      </div>)}
    </>}
    {step===2&&<>
      <p>一对直条对应一个方案。按记录画，画完后读回去。</p>
      <div style={{fontSize:'max(16px,.86em)'}}>{rows.map((r,i)=>
        <div key={i}>方案{i+1}　男 {r.boys||'＿'} 人　女 {r.girls||'＿'} 人</div>)}</div>
      <BarChartLab tool={graph} disabled={disabled} groups={[]} id="" paper=""
        at={()=>bars} note={(_,b)=>onChange(pollInk(fields,b))} change={()=>{}}/>
    </>}
    {step===3&&<>
      <p>你自己最喜欢班级记录中的哪种方案？</p>{ranking(30)}
      <p>在全班选出的六种里，哪种蛋白质最多？可以并列。</p>
      {rows.map(({code,protein},i)=><p key={i} style={{fontSize:'max(16px,.92em)'}}>方案{i+1}　{protein===undefined?'待记配菜编号':
        code+' 号　'+[...code].map(c=>tool.dishes[+c-1][3]).join('＋')+'＝'+protein+' 克'}</p>)}
      {ranking(31)}
    </>}
  </div>;
}
