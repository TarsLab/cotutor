/** 路边、木板和池塘用同一组点段关系演示。纸面点一处栽一棵，再点可收回。空心圈表示还没种的位置。 */
import type {MathBlank} from '../../schema/book-math-lesson.ts';
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {plantInk,plantPattern,treeRowMark,type Planting,type TreeRow} from '../../schema/book-math-planting.ts';

const ink='#1d4054',sea='#32849c',leaf='#1c8561',ground='#df9956';
const seq=(n:number)=>Array.from({length:n},(_,i)=>i);
function Tree({x,y,s=1,lamp}:{x:number;y:number;s?:number;lamp?:boolean}){
  return <g transform={'translate('+x+' '+y+') scale('+s+')'}>
    <path d="M0 0V-39" stroke={lamp?ink:'#a27151'} strokeWidth="6" strokeLinecap="round"/>
    {lamp?<><circle cy="-43" r="11" fill="#ffd56a" stroke={ink} strokeWidth="2"/>
      <path d="M-14 -48H14L0 -62Z" fill={sea}/></>:
      <><path d="M-16 -21Q-36 -25 -17 -49Q-14 -71 3 -69Q20 -68 18 -51Q39 -17 9 -18Z" fill="#5fbd83" stroke={leaf} strokeWidth="2.5"/>
        <path d="M0 -15V-51M0 -32L-12 -41M0 -40L10 -48" stroke={leaf} strokeWidth="3" fill="none" strokeLinecap="round"/></>}
  </g>;
}
const pondPoint=(i:number):Point=>[185+124*Math.sin(Math.PI*i/6),184-124*Math.cos(Math.PI*i/6)];
export function PlantingPicture({tool:t,step,fraction}:{tool:Planting;step:number;fraction:number}){
  const p=step+fraction,final=p>=4;
  if(t.task==='池塘'){
    const arc=Math.min(1,Math.max(0,(p-1)/2));
    return <g textAnchor="middle" fill={ink}>
      <circle cx="185" cy="184" r="124" fill="#dcf3f9" stroke={sea} strokeWidth="5"/>
      <circle cx="185" cy="184" r="124" fill="none" stroke={ground} strokeWidth="8"
        transform="rotate(-90 185 184)" strokeDasharray={[arc*2*Math.PI*124,800].join(' ')}/>
      {seq(12).map(i=>{
        const [x,y]=pondPoint(i);
        return <g key={i}>{(i===0?p>=1:i<=12*arc)&&<Tree x={x} y={y} s={.61}/>}
          {p>=1&&i<=12*arc&&<circle cx={x} cy={y} r={i?6:9} stroke={i?'none':'white'} strokeWidth="3" fill={i?ink:'#cb611f'}/>}</g>;
      })}
      <text x="185" y="193" fontSize="25">周长120米</text>
      <text x="552" y="88" fontSize="30">每10米种一棵</text>
      {p>=1&&<text x="552" y="148" fontSize="27">从橙色的点出发</text>}
      {p>=2&&<text x="552" y="205" fontSize="27">{p>=3?'终点和起点重合':'沿着池塘走一周'}</text>}
      {final&&<text x="552" y="273" fill={leaf} fontSize="30">12段，对应12棵</text>}
    </g>;
  }
  if(t.task==='锯木'){
    const cuts=Math.min(3,Math.floor(p)),space=11*Math.max(0,p-3);
    return <g textAnchor="middle" fontSize="30" fill={ink}>
      <text x="400" y="64">沿不同的位置，逐次锯开</text>
      {seq(4).map(i=><g key={i} transform={'translate('+(100+150*i+(i-1.5)*space)+' 120)'}>
        <rect width="150" height="75" fill="#f3c37d"/>
        <path d="M0 18q75 -16 150 0M0 51q75 18 150 0" fill="none" stroke="#d4995a" strokeWidth="3"/>
        {i>0&&i<=cuts&&<path d="M0 -12V84" fill="none" stroke={ink} strokeWidth="4" strokeDasharray="8 5"/>}
      </g>)}
      <text x="400" y="274">锯{cuts}次{final?'，分成4段':''}</text>
    </g>;
  }
  const row=t.task==='补表',lamp=t.task==='路灯',test=t.task==='检验';
  const count=t.gaps??(lamp?35:test?20:4),x=(i:number)=>84+i*632/count;
  const line=(y:number,marks:string,show:number,scale:number)=><g>
    <path d={'M84 '+y+'H716'} fill="none" stroke={sea} strokeWidth="5"/>
    {seq(count).map(i=><path key={i} d={'M'+(x(i)+4)+' '+(y+13)+'H'+(x(i+1)-4)} strokeWidth="6"
      stroke={i%2?ground:'#efbf78'} opacity={p>=2||row?1:0}/>)}
    {seq(count+1).map(i=><g key={i}>
      {marks[i]==='●'&&i<=show*count&&<Tree x={x(i)} y={y} s={scale} lamp={lamp}/>}
      <circle cx={x(i)} cy={y} r={lamp?3:5} fill={i===0||i===count?ground:ink}/>
    </g>)}
  </g>;
  if(row)return <g textAnchor="middle" fill={ink} fontSize="26">
    {line(99,plantPattern(4,'只种一端'),p-1,.72)}
    {line(217,plantPattern(4,'两端不种'),p-2,.72)}
    <text x="400" y="37">同一段路，间隔没有变</text>
    <text x="400" y="154">只种一端{final?'，棵数和段数相同':''}</text>
    <text x="400" y="277">两端不种{final?'，棵数比段数少一':''}</text>
  </g>;
  const label=lamp?'两端都装灯，每隔20米一盏':t.gaps?t.gaps*5+'米，'+t.ends:'100米，每隔5米一棵';
  return <g textAnchor="middle" fill={ink} fontSize="29">
    <text x="400" y="54">{label}</text>
    {line(165,test?'':plantPattern(count,t.ends??'两端都种'),p-1,lamp ? .48 : 1)}
    {p>=1&&<text x="400" y="235">{test?'从0米到100米':lamp?'一共36盏灯':t.gaps?'每小段长5米':'先看4段，两端都种'}</text>}
    {p>=3&&<text x="400" y="299" fill={leaf}>{test?'100÷5数的是哪一部分？':lamp?'从第一盏走到最后一盏':
      final&&t.task==='首行'?'换成20段，需要21棵树':'逐段和相邻的点配一配'}</text>}
  </g>;
}

type Props={
  blanks:MathBlank[];ids:string[];disabled:boolean;
  at:(id:string)=>Point[][];change:(id:string,ink:Point[][])=>void;
};
function Row({id,b,disabled,at,change}:{id:string;b:TreeRow}&Pick<Props,'disabled'|'at'|'change'>){
  const marks=treeRowMark(b,at(id))||'○'.repeat(b.places),pond=b.places===12;
  function toggle(i:number){
    if(disabled)return;
    const m=[...marks];
    m[i]=m[i]==='●'?'○':'●';
    change(id,plantInk(m.join('')));
  }
  return <div style={{textAlign:'center',margin:'auto',width:pond?'min(100%,335px)':'min(100%,485px)'}}>
    <div>{b.label} · 点圆圈种树，再点收回</div>
    <div data-paper-cell={id}>
      <svg viewBox={pond?'0 0 370 351':'0 0 460 118'} style={{display:'block',width:'100%',touchAction:'manipulation'}}>
        {pond?<><circle cx="185" cy="184" r="124" fill="#dcf3f9" stroke={sea} strokeWidth="4"/>
          <text x="185" y="194" textAnchor="middle" fontSize="25" fill={ink}>周长120米</text></>:
          <path d="M42 81H418" stroke={sea} strokeWidth="5"/>}
        {seq(b.places).map(i=>{
          const [x,y]=pond?pondPoint(i):[42+i*376/(b.places-1),81],yes=marks[i]==='●';
          return <g key={i} role="button" tabIndex={disabled?-1:0} aria-disabled={disabled} aria-pressed={yes}
            aria-label={b.label+'位置'+(i+1)} style={{cursor:'pointer'}} onClick={()=>toggle(i)}
            onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle(i);}}}>
            {yes&&<Tree x={x} y={y} s={pond ? .7 : .96}/>}
            <circle cx={x} cy={y} r="10" strokeWidth="3" stroke={sea} fill={yes?leaf:'white'}/>
            <rect x={x-25} y={y-(pond?26:77)} width="50" height={pond?53:109} fill="transparent"
              style={{pointerEvents:'all'}}/>
          </g>;
        })}
      </svg>
    </div>
  </div>;
}
// 逆向题可以先把路缩短，锯板时每次只锯开一段。试摆不写进提交的答案。
function ShortTrial({task}:{task:Planting['task']}){
  const wood=task==='锯木',lamp=task==='路灯',test=task==='检验';
  const [count,set]=useState(wood?0:lamp?2:5);
  const [left,a]=useState(true),[right,b]=useState(true);
  const x=(i:number)=>45+370*i/Math.max(1,count-1);
  return <div data-paper-nav style={{width:'min(100%,440px)',textAlign:'center',margin:'auto'}}>
    <div>{wood?'试一试，已锯'+count+'次':lamp?'先只看'+count+'盏灯':'先画20米短路，每段5米'}</div>
    <svg role="img" aria-label={wood?'分开的木板':'短路上的点和段'} viewBox="0 0 460 113" style={{display:'block',width:'100%'}}>
      {wood?seq(count+1).map(i=>{
        const w=390/(count+1);
        return <rect key={i} x={40+i*w} y="23" width={w-10} height="64" rx="3"
          fill="#f3c37d" stroke="#b87232" strokeWidth="2"/>;
      }):<>
        <path d="M45 82H415" stroke={sea} strokeWidth="4"/>
        {seq(count).map(i=><g key={i}>
          {(i>0||left)&&(i<count-1||right)&&<Tree x={x(i)} y={82} lamp={lamp}/>}
          <circle cx={x(i)} cy="82" r="5" fill={ink}/>
          {i<count-1&&<path d={'M'+(x(i)+4)+' 95H'+(x(i+1)-4)} stroke={ground} strokeWidth="6"/>}
        </g>)}
      </>}
    </svg>
    {test?<div className="bk-math-options">
      <button type="button" aria-pressed={left} onClick={()=>a(!left)}>左端种树</button>
      <button type="button" aria-pressed={right} onClick={()=>b(!right)}>右端种树</button>
    </div>:<div className="bk-math-options">
      <button type="button" disabled={count>=(wood?4:6)} onClick={()=>set(count+1)}>{wood?'锯一次':'添一盏灯'}</button>
      <button type="button" disabled={count<=(wood?0:2)} onClick={()=>set(count-1)}>{wood?'退一步':'少一盏灯'}</button>
    </div>}
  </div>;
}
export function PlantingLab({tool,blanks,ids,...rest}:Props&{tool:Planting}){
  if(['检验','路灯','锯木'].includes(tool.task))return <ShortTrial key={tool.task} task={tool.task}/>;
  return <>{blanks.map((b,i)=>b.kind==='treeRow'?<Row key={i} id={ids[i]} b={b} {...rest}/>:null)}</>;
}
