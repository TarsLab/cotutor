/** 纸堆或米袋每十份打成一包，再用这包作下一轮的一份。答卷可单独记录实测值，收起不改书上的作答。 */
import { useState } from 'react';
import { batchCount,batchLabel,readSample,sampleInk,sampleMeasure,sampleOf,sampleUnit,
  type BatchScale } from '../../../schema/legacy-math/batch-scale.ts';
import type { Point } from '../../../schema/book-lesson-story.ts';

const ink='#14465b',green='#0a6d5f',red='#a04a11';
function Sample({paper,x,y}:{paper:boolean;x:number;y:number}){
  return <g transform={'translate('+x+' '+y+')'} strokeWidth="2">
    {paper?Array.from({length:5},(_,i)=><path key={i} transform={'translate(0 '+(11-i*5)+')'}
      d="M-36 -7l47 -7 25 13 -46 8 -26 -14v6l26 14 46 -8v-6l-46 8v6" stroke={ink} fill="#f6fcff"/>):
    <g stroke="#8b5515" fill="#ffda8d">
      <path d="M-10 -13l-6 -12 15 4 15 -4 -6 12Q38 8 23 22Q0 29 -23 22Q-37 8 -10 -13Z"/>
      <path d="M-12 -13h24" strokeWidth="5"/>
      {[-8,0,8].map((cx,i)=><ellipse key={i} cx={cx} cy={i===1?2:10} rx="5" ry="3" fill="#fffae1"/>)}
    </g>}
  </g>;
}
function Scale({t,s,i,fraction}:{t:BatchScale;s:string;i:number;fraction:number}){
  const from=Math.max(i-1,0),what=batchLabel(t),paper=t.material==='纸';
  return <g textAnchor="middle" fill={ink} fontWeight="600">
    <text x="133" y="54" fontSize="29">一份</text>
    <Sample x={133} y={160} paper={paper}/>
    <text x="133" y="240" fontSize="28">{batchCount[from]}{what}</text>
    <text x="133" y="280" fontSize="28" fill={green}>{sampleMeasure(t,s,from)}</text>
    {i===0?<g>
      <text x="513" y="151" fontSize="32">先{paper?'量一量厚度':'称一称质量'}</text>
      <text x="513" y="212" fontSize="30" fill={red}>100{what}算一份</text>
    </g>:<>
      <path d="M202 160H276l-16 -10v20l16 -10" stroke={red} fill={red} strokeWidth="3"/>
      <text x="237" y="130" fontSize="28" fill={red}>×10</text>
      <rect x="290" y="74" width="477" height="155" rx="12" fill="#eef8f2" stroke={green} strokeWidth="2"/>
      {Array.from({length:10},(_,j)=>fraction*10>j&&<Sample key={j} x={346+j%5*91} y={117+69*Math.floor(j/5)} paper={paper}/>)}
      <text x="530" y="54" fontSize="29">10 份合在一起</text>
      {fraction>.93 && <text x="530" y="279" fontSize="30" fill={green}>{batchCount[i]}{what}约{sampleMeasure(t,s,i)}</text>}
    </>}
  </g>;
}
export function BatchScalePicture({tool,step,fraction}:{tool:BatchScale;step:number;fraction:number}){
  return <Scale t={tool} s={sampleOf(tool)} i={Math.min(step,6)} fraction={fraction}/>;
}
type Props={tool:BatchScale;ink:Point[][];onChange(ink:Point[][]):void;disabled:boolean};
export function BatchScaleLab({tool:t,ink:input,onChange,disabled}:Props){
  const {s,index:i}=readSample(input)??{s:'',index:0};
  const [open,show]=useState(!!s);
  const result=sampleMeasure(t,s,i);
  const enter=(k:string)=>k==='退一位'?s.slice(0,-1):s==='0'&&k!=='.'?k:s+k;
  return <div className="bk-cutout" data-paper-nav="">
    <button type="button" aria-expanded={open} onClick={()=>show(!open)}>{open?'收起我的实测':'另用自己的测量结果试一试'}</button>
    {open&&<>
      <p>按自己的数据推算，和书上给的条件分开记。</p>
      <div aria-live="polite">100{batchLabel(t)}约 <b>{s||'□'}</b> {sampleUnit(t)}</div>
      <div className="bk-math-options">
        {[...'1234567890.','退一位'].map(k=><button key={k} type="button" disabled={disabled||
          (k==='退一位'?!s:!readSample(sampleInk(enter(k),0)))} onClick={()=>onChange(sampleInk(enter(k),0))}>{k}</button>)}
      </div>
      {result&&<>
        <svg viewBox="0 0 800 305" aria-label="每次取十份"><Scale t={t} s={s} i={i} fraction={1}/></svg>
        <div aria-live="polite" style={{display:'block',textAlign:'center'}}>{batchCount[i]}{batchLabel(t)}约{result}</div>
        <div>
          <button type="button" disabled={disabled||!i} onClick={()=>onChange(sampleInk(s,i-1))}>退一步</button>
          <button type="button" disabled={disabled||i===6} onClick={()=>onChange(sampleInk(s,i+1))}>取这样的10份</button>
        </div>
      </>}
    </>}
  </div>;
}
