/** 转盘的虚线留在起点。学生可以反复试转，跟学才出现角度和标记。 */
import {useState} from 'react';
import {dialWork,dialCenter,dialStep,petalSpots,type SpinDial} from '../../../schema/legacy-math/spin-dial.ts';
import {handEnd} from '../../../schema/legacy-math/turn-series.ts';
import {mathSelections,toggleChoice,type MathBlank} from '../../../schema/legacy-math/options.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {DotBoard} from './points.tsx';
const ink='#193f5a',jade='#007469',red='#b74013',gold='#e7a236';
const polar=(a:number,r:number)=>handEnd(a,r,[0,0]);
function Contour({shape}:{shape:string}){
  if(shape==='圆')return <circle r="111"/>;
  if(shape==='长方形')return <rect x="-120" y="-60" width="240" height="120"/>;
  if(shape==='正方形')return <rect x="-87" y="-87" width="174" height="174"/>;
  const n=shape==='正六边形'?6:3;
  return <polygon points={Array.from({length:n},(_,i)=>polar(i*360/n+(n===6?30:0),125)).join(' ')}/>;
}
function Face({pendulum}:{pendulum:boolean}){
  return <g stroke={ink} fill="#fffdf5">
    <circle r="137" strokeWidth="4"/>
    {Array.from({length:12},(_,i)=>{
      const [x,y]=polar(i*30,111);
      return <g key={i}>
        <path d={'M'+polar(30*i,127)+'L'+polar(30*i,137)} strokeWidth="3"/>
        <text x={x} y={y+8} fontSize="24" stroke="none" fill={ink} textAnchor="middle">{i||12}</text>
      </g>;
    })}
    {pendulum&&<path d="M0 -88V0H48" fill="none" strokeWidth="7"/>}
  </g>;
}
const petals='M0 0L-30 -90L0 -120L30 -90Z';
function Pinwheel({angle}:{angle:number}){
  return <g transform={'rotate('+angle+')'} stroke={ink} strokeWidth="2.5">
    {[red,'#87c7de','#69c698','#f7d671'].map((c,i)=><g key={i} transform={'rotate('+90*i+')'}>
      <path d="M0 0H83L42 -42Z" fill="#fff"/>
      <path d="M0 0H83V83Z" fill={c}/>
    </g>)}
  </g>;
}
function Arc({start,delta,r}:{start:number;delta:number;r:number}){
  if(Math.abs(delta)<3||Math.abs(delta)>=360)return null;
  const a=start+delta;
  return <g stroke={red} fill={red}>
    <path d={'M'+polar(start,r)+'A'+r+' '+r+' 0 '+Number(Math.abs(delta)>180)+' '+Number(delta>0)+' '+polar(a,r)} fill="none" strokeWidth="3.4"/>
    <path d="M-10 -6L4 0L-10 6Z" transform={'translate('+polar(a,r)+') rotate('+(a+(delta<0?180:0))+')'}/>
  </g>;
}
function Plot({tool,delta,done=false,chosen}:{tool:SpinDial;delta:number;done?:boolean;chosen?:number}){
  const {task:t}=tool,{start}=dialWork(tool),angle=start+delta;
  const hand=t.item==='指针',pend=t.item==='钟摆',pole=t.item==='车杆',wheel=t.item==='风车',leaf=t.item==='花瓣';
  const tip=(a:number)=>polar(a,pend?178:pole?157:90);
  return <g transform={'translate('+dialCenter(tool)+')'} fontSize="24" strokeLinejoin="round">
    {(hand||pend)&&<g transform={pend?'scale(.55)':''}><Face pendulum={pend}/></g>}
    {pole&&<>
      <rect x="-63" y="-17" width="89" height="74" rx="5" fill="#feecb9" stroke={ink} strokeWidth="3"/>
      <path d="M-37 0V-157" fill="none" stroke={gold} strokeWidth="11"/>
      <path d="M-37 0V-157" stroke={ink} strokeDasharray="13 13" strokeWidth="8"/>
      <circle cx="-37" r="7" fill={ink}/>
      <text x="-57" y="38" fill={ink}>O₁</text><text x="-9" y="38" fill={ink}>O₂</text>
    </>}
    {(hand||pend||pole)&&<>
      <path d={'M0 0L'+tip(start)} stroke={ink} strokeDasharray="6 6" strokeWidth="4"/>
      {pole&&<path d={'M0 0L'+tip(angle)} stroke={gold} strokeWidth="12"/>}
      <path d={'M0 0L'+tip(angle)} stroke={pole?ink:jade} strokeDasharray={pole?'13 13':undefined}
        strokeWidth={pole?9:6} strokeLinecap="round"/>
      {hand&&<path d="M0 -96L-8 -75H8Z" fill={jade} transform={'rotate('+angle+')'}/>}
      {pend&&<circle cx={tip(angle)[0]} cy={tip(angle)[1]} r="12" fill={jade}/>}
      <Arc start={start} delta={delta} r={pend?205:pole?132:74}/>
    </>}
    {wheel&&<>
      <path d="M0 0V145" stroke={ink} strokeWidth="11"/>
      <Pinwheel angle={angle}/><Arc start={start+23} delta={delta} r={129}/>
    </>}
    {(t.item==='三角尺'||leaf)&&<>
      <g stroke="#c7d6df" strokeWidth="1">
        {Array.from({length:11},(_,i)=><path key={i} d={'M-150 '+(30*i-150)+'h300M'+(30*i-150)+' -150v300'}/>)}
      </g>
      {leaf?<g stroke={ink} strokeWidth="2.5">
        {[0,1,2,3].map(i=><g key={i} transform={'rotate('+90*i+')'}>
          <path d={petals} fill="none"/><text x="0" y="-64" transform={'rotate('+(-90*i)+' 0 -71)'} fontSize="21" textAnchor="middle" stroke="none" fill={ink}>{i||''}</text>
        </g>)}
        <text x="-55" y="-85" fill={ink} stroke="none">A</text>
        <path d={petals} transform={'rotate('+angle+')'} fill="#7fc9cb" fillOpacity=".45" stroke={jade}/>
        {(chosen!==undefined||done&&t.number===1)&&<g transform={'translate('+[[90,-30],[120,0],[90,30]][chosen??0]+')'} stroke="none" fill={red}>
          <circle r="7"/><text x="9" y="-9">A′</text>
        </g>}
      </g>:<>
        <path d="M0 0V-150L150 0Z" stroke={ink} fill="none" strokeDasharray="6 5" strokeWidth="3"/>
        <path d="M0 0V-150L150 0ZM24 -94V-24H94Z" transform={'rotate('+angle+')'}
          fill="#a2d9df" stroke={jade} strokeWidth="3" fillRule="evenodd"/>
      </>}
    </>}
    {t.item==='重合'&&<>
      <g stroke={ink} strokeWidth="3" strokeDasharray="7 4" fill="#eaf1fa"><Contour shape={t.shape}/></g>
      <g transform={'rotate('+angle+')'} stroke={jade} strokeWidth="4" fill="#47bcb4" fillOpacity=".42">
        <Contour shape={t.shape}/>
      </g>
      <Arc start={0} delta={delta} r={142}/>
    </>}
    <circle r="6" fill={red}/>
    {!pole&&<text x="-25" y={pend?-9:25} fontSize="22" fill={ink}>O</text>}
  </g>;
}
export function SpinDialPicture({tool,step,fraction}:{tool:SpinDial;step:number;fraction:number}){
  const delta=dialStep(tool,step+fraction);
  return <><Plot tool={tool} delta={delta} done={step+fraction>=3}/>
    {tool.task.item==='重合'&&<text x="611" y="181" fill={jade} fontSize="34">{Math.round(delta)}°</text>}</>;
}
export function SpinDialLab({tool,field,id,disabled,ink:strokes,onChange}:{tool:SpinDial;field:MathBlank;id:string;
  ink:Point[][];disabled:boolean;onChange(v:Point[][]):void}){
  const t=tool.task,[value,set]=useState(0);
  if(t.item==='花瓣'&&t.number===1&&field.kind==='choice'){
    const idx=field.choices.indexOf(mathSelections(strokes,field.choices)[0]);
    return <DotBoard id={id} label="在第一瓣标出对应点" width={360} height={340} disabled={disabled}
      points={[[270,140],[300,170],[270,200]]} radius={24} name={i=>'第一瓣的'+petalSpots[i]} pressed={i=>i===idx}
      select={i=>onChange(toggleChoice(field,strokes,i))}>
      <g transform="translate(-220 0)"><Plot tool={tool} delta={0} chosen={idx<0?undefined:idx}/></g>
    </DotBoard>;
  }
  const swing=t.item==='钟摆',shaft=t.item==='车杆',clock=t.item==='指针',shape=t.item==='重合';
  const angles=shape?[0,60,90,120,180,270,360]:clock?[-30,0,30]:[-90,0,90];
  return <div data-paper-nav style={{width:'100%',maxWidth:480}}>
    <svg viewBox={shaft?'182 0 490 340':'205 0 390 340'} style={{maxHeight:290}} role="img" aria-label={t.item+'试转'}>
      <Plot tool={tool} delta={swing?dialWork(tool).delta:value}/>
    </svg>
    {!swing&&<div className="bk-math-options">
      {angles.map(a=><button type="button" key={a} disabled={disabled} aria-pressed={shape?value===a:undefined}
        onClick={()=>set(shape||!a?a:(value+a)%360)}>{!a?'复位':shape?a+'°':(a>0?'顺转':'逆转')+(clock?'一格':'90°')}</button>)}
    </div>}
    {shape&&<label style={{display:'flex',gap:10,justifyContent:'center',alignItems:'center'}}>旋转 {value}°
      <input type="range" aria-label="转动图形" min={0} max={360} step="1" value={value} disabled={disabled}
        onChange={e=>set(+e.target.value)} style={{width:'54%',minHeight:44,touchAction:'none'}}/>
    </label>}
  </div>;
}
