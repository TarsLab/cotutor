/** 图尺把所选线段平放在毫米刻度上。孩子画出的斜线也按实长量，直角尺显示底边的垂线方向供比较。 */
import {useState} from 'react';
import type {Point} from '../../schema/book-lesson-story.ts';
import {rulerInfo,rulerInk,readRuler,type AreaRuler} from '../../schema/book-math-area-ruler.ts';
import {DotBoard} from './book-math-points.tsx';
const ink='#214a68',gold='#ac5516',teal='#047662';
function Figure({tool,from,to,fraction=1,mode=0,guide=false}:{
  tool:AreaRuler;from?:number;to?:number;fraction?:number;mode?:number;guide?:boolean;
}){
  const {a,b,u,h,at,shape,low,high}=rulerInfo(tool);
  const bottom=mode===0,chosen=mode===1&&a;
  const p=from===undefined?undefined:at(from,h);
  const q=from===undefined||to===undefined?undefined:at(from+(to-from)*fraction,h*(1-fraction));
  return <g strokeLinejoin="round" strokeLinecap="round">
    <polygon points={shape.join(' ')} fill="#def2fb" stroke={ink} strokeWidth="4"/>
    <path d={'M'+at(low,0)+'L'+at(high,0)} stroke={gold} strokeDasharray="10 7" strokeWidth="4"/>
    <path d={'M'+at(0,0)+'L'+at(b,0)} stroke={gold} strokeWidth={bottom?8:5}/>
    {a?<path d={'M'+at(u,h)+'L'+at(u+a,h)} stroke={teal} strokeWidth={chosen?8:5}/>:null}
    {from!==undefined&&guide&&<g data-paper-nav>
      <path d={'M'+at(from,h)+'L'+at(from,0)} fill="none" stroke="#945821" strokeDasharray="8 5" strokeWidth="3.6"/>
      <path transform={'translate('+at(from,0)+') rotate('+(tool.vertical?90:0)+') scale('+(from>b/2?-1:1)+' 1)'}
        d="M0 -46L57 0H0ZM0 -16H16V0" fill="#ffe497" stroke={gold} strokeWidth="3"/>
    </g>}
    {p&&q&&<path d={'M'+p+'L'+q} stroke={ink} strokeWidth="5" fill="none"/>}
    {p&&q&&fraction===1&&from===to&&<path transform={'translate('+q+') rotate('+(tool.vertical?90:0)+') scale('+((from??0)>b/2?-1:1)+' 1)'}
      d="M0 -15H15V0" stroke={ink} strokeWidth="3.5" fill="none"/>}
    {(p?[p]:a?[at(u,h),at(u+a,h)]:[at(u,h)]).map(([x,y],i)=><circle key={i} cx={x} cy={y} r={p?10:7.5} fill={teal}/>)}
    {q&&<circle cx={q[0]} cy={q[1]} r="9" fill={ink}/>}
  </g>;
}
function Rule({length}:{length:number}){
  const n=Math.ceil((length+2)/10)*10,unit=604/n,end=62+unit*length;
  return <g textAnchor="middle" fontSize="39" fill={ink}>
    <path d={'M62 17H'+end} stroke={gold} strokeWidth="8"/>
    <path d={'M'+end+' 7V51'} stroke={gold} strokeWidth="4"/>
    <rect x="36" y="34" width="655" height="72" fill="#fcf1c8" stroke="#ac9058" strokeWidth="2"/>
    {Array.from({length:n+1},(_,i)=>{
      const x=62+i*unit;
      return <g key={i}>
        <path d={'M'+x+' 34v'+(i%10===0?31:i%5===0?21:13)} stroke={ink} strokeWidth={i%5===0?3:2}/>
        {i%10===0&&<text x={x} y="99">{i/10}</text>}
      </g>;
    })}
    <text x="744" y="83" fontSize="36">厘米</text>
  </g>;
}
// 练习只给顶点字母，跟学才逐步标上名称。图上点边和下方多选按钮共用同一份选择。
function TrapSides({tool,p=0,selected=[],pick}:{
  tool:AreaRuler;p?:number;selected?:string[];pick?:(i:number)=>void;
}){
  const {shape:[d,c,b,a]}=rulerInfo(tool);
  const points=[a,b,c,d];
  return <g textAnchor="middle" fill={ink}>
    <polygon points={points.join(' ')} fill="#eff8fc" stroke={ink} strokeWidth={5}/>
    {points.map(([x,y],i)=>{
      const [u,v]=points[(i+1)%4],path='M'+x+' '+y+'L'+u+' '+v;
      const line=['AB','BC','CD','DA'][i],base=i%2===0;
      const show=base?p>=2:p>=3;
      const on=show||i===0&&p>=1||selected.includes(line);
      return <g key={i}>
        {on&&<path d={path} stroke={p&&base?gold:teal} strokeWidth={10} strokeLinecap="round"/>}
        <text x={x+(i===0||i===3?-29:29)} y={y+(i<2?-4:36)} fontSize={p?37:43}>{'ABCD'[i]}</text>
        {show&&<text x={(x+u)/2+(base?0:i===1?48:-48)} y={(y+v)/2+(base?i===0?-9:38:11)}
          fontSize={29} fill={base?gold:teal}>{['上底','腰','下底','腰'][i]}</text>}
        {pick&&<path d={path} stroke="transparent" strokeWidth={78} style={{pointerEvents:'stroke',cursor:'pointer'}}
          onClick={()=>pick(i)}/>}
      </g>;
    })}
  </g>;
}
export function TrapPicker({tool,selected,pick}:{tool:AreaRuler;selected:string[];pick?:(i:number)=>void}){
  return <div data-paper-nav style={{width:'min(100%,610px)',margin:'auto'}}>
    <svg role="img" aria-label={'梯形，从左上顶点开始顺时针为A、B、C、D。已选'+(selected.join('、')||'无')}
      viewBox="0 0 800 340" style={{display:'block',width:'100%',maxHeight:'38dvh'}}>
      <TrapSides tool={tool} selected={selected} pick={pick}/>
    </svg>
  </div>;
}
export function AreaRulerPicture({tool,step,fraction}:{tool:AreaRuler;step:number;fraction:number}){
  const {sample,b,h}=rulerInfo(tool),p=step+fraction;
  if(tool.identify)return <TrapSides tool={tool} p={p}/>;
  return <>
    <g transform={tool.drawOnly?'':'translate(100 -10) scale(.75)'}>
      <Figure tool={tool} from={p>=1?sample:undefined} to={p>=1?sample:undefined} guide={p>1}
        mode={p>=2?2:0} fraction={Math.min(1,Math.max(0,p-1))}/>
    </g>
    {!tool.drawOnly&&<g transform="translate(80 240) scale(.8)"><Rule length={p>=2?h:b}/></g>}
  </>;
}
export function AreaRulerLab({tool,id,ink:written,disabled,onChange}:{
  tool:AreaRuler;id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void;
}){
  const [mode,set]=useState(0),[guide,show]=useState(false);
  const {anchors,feet,at,h,a,b,low,high}=rulerInfo(tool);
  const inset=Math.max(0,Math.floor(Math.min(at(low,0)[0],at(high,0)[0],at(low,h)[0])-76));
  const dots=[...anchors.map(x=>at(x,h)),...feet.map(x=>at(x,0))].map(([x,y]):Point=>[x-inset,y]),cut=anchors.length;
  const {from,to}=readRuler(tool,written)??{};
  const draw=(start:number,foot:number)=>{
    if(start>=cut&&foot<cut)[start,foot]=[foot,start];
    if(start>=cut||foot<cut)return;
    const first=anchors[start],last=feet[foot-cut];
    onChange(rulerInk(tool,first,Math.abs(first-last)<=1?first:last));set(2);
  };
  const adjust=(d:number)=>{
    if(from!==undefined&&to!==undefined)onChange(rulerInk(tool,from,Math.max(low,Math.min(high,to+d))));
  };
  const length=mode===0?b:mode===1?a:from!==undefined&&to!==undefined?Math.hypot(h,from-to):0;
  return <div style={{width:'100%',maxWidth:640,textAlign:'center',color:ink}}>
    <div data-paper-nav>{a?'从绿边点到橙色底边':'从绿点向底边或延长线画高'}，也可以拖动。</div>
    <DotBoard width={800-2*inset} label="在图上作高" id={id} points={dots} radius={38} disabled={disabled} join={draw}
      name={i=>i<cut?'起点'+(i+1):'落点'+(i-cut+1)} pressed={i=>i<cut?from===anchors[i]:to===feet[i-cut]}
      select={i=>{
        if(i<cut)onChange(rulerInk(tool,anchors[i]));
        else if(from!==undefined||!a)draw(from!==undefined?anchors.indexOf(from):0,i);
      }}>
      <g transform={'translate('+(-inset)+' 0)'}><Figure tool={tool} from={from} to={to} mode={mode} guide={guide}/></g>
    </DotBoard>
    <div data-paper-nav>
      {!tool.drawOnly&&<>
        <div className="bk-math-options">
          {['橙色底边','上底','所画线段'].map((s,i)=>i===1&&tool.name!=='梯形'?null:
            <button type="button" key={s} disabled={i===2&&to===undefined} aria-pressed={mode===i} onClick={()=>set(i)}>量{s}</button>)}
        </div>
        {length>0&&<svg role="img" aria-label="毫米刻度尺" viewBox="0 0 800 112"><Rule length={length}/></svg>}
      </>}
      <div className="bk-math-options">
        <button type="button" aria-pressed={guide} onClick={()=>show(!guide)}>直角尺</button>
        <button type="button" disabled={disabled||to===undefined||to===low} onClick={()=>adjust(-1)}>{tool.vertical?'向上':'向左'}移</button>
        <button type="button" disabled={disabled||to===undefined||to===high} onClick={()=>adjust(1)}>{tool.vertical?'向下':'向右'}移</button>
        <button type="button" disabled={disabled||from===undefined} onClick={()=>{set(0);onChange([]);}}>重画</button>
      </div>
    </div>
  </div>;
}
