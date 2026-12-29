/** 题中标出的数才是计算依据。示意图可以移动顶点或高，切换底和高的显示，不按屏幕像素读长度。 */
import {useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {areaNumbersWork,type AreaNumbers} from '../../../schema/legacy-math/area-numbers.ts';
const ink='#163f63',teal='#007568',gold='#b45c1d';
function Plot({t,shift,part,guide=true,work=false,paper=false}:{
  t:AreaNumbers;shift:number;part:number;guide?:boolean;work?:boolean;paper?:boolean;
}){
  const {view:v,name,top,bottom,rise,unit,area}=t,tri=name==='三角形',trap=name==='梯形',square=name==='正方形';
  const rect=square||name==='长方形',down=v==='朝下',vertical=v==='竖放';
  const verticalRatio=trap?Number(top)/Number(bottom??(+top!*1.8)):1;
  const b=vertical?154/Math.max(1,verticalRatio):square?163:trap||tri?312:334,h=vertical?305:163;
  const a=tri?0:vertical?b*verticalRatio:trap?Math.max(92,Math.min(381,b*Number(top)/Number(bottom??(+top!*1.8)))):b;
  const plain=rect?0:v==='靠左'?0:v==='靠右'?b-a:v==='外高'?-b*.44:v==='左斜'?-90:
    tri?0.44*b:trap?(b-a)/2:vertical?20:83;
  const u=plain+(rect?0:shift*(vertical?39:75)),f=tri?u:Math.round((Math.max(0,u)+Math.min(b,u+a))/2);
  const z=rect?b*(shift*.4+.5):f;
  const pos=(x:number,y:number):Point=>vertical?[400+y-h/2,142+x-b/2]:[400+x-b/2,140+(h/2-y)*(down?-1:1)];
  const base=pos(0,0),end=pos(b,0),upper=pos(u,h),last=pos(u+a,h);
  const foot=pos(z,0),start=pos(z,h);
  const heightText=square?'':rise??'？',label=bottom??'？';
  const where=pos(b/2,-27),other=pos(u+a/2,h+27);
  const info=work?areaNumbersWork(t):undefined;
  const hi=vertical?pos(z-25,h/2):pos(z+(z>b*.68?-41:41),h/2);
  return <g strokeLinejoin="round" strokeLinecap="round" textAnchor="middle" fontSize={paper?37:30} fill={ink}>
    <polygon points={[base,end,last,...a?[upper]:[]].join(' ')} fill="#d9edf9" stroke={ink} strokeWidth="4"/>
    {part>0&&<>
      <path d={'M'+base+'L'+end} stroke={gold} strokeWidth="7"/>
      {trap&&<path d={'M'+upper+'L'+last} stroke={gold} strokeWidth="7"/>}
      <text x={where[0]} y={where[1]+10} fill={gold}>{label}</text>
      {trap&&<text x={other[0]} y={other[1]+10} fill={gold}>{top}</text>}
    </>}
    {part>=2&&!square&&<>
      {(z<0||z>b)&&<path d={'M'+(z<0?base:end)+'L'+foot} strokeDasharray="7 5" stroke={gold} strokeWidth="3"/>}
      {guide&&<>
        <path d={'M'+start+'L'+foot} strokeDasharray="8 5" stroke={teal} strokeWidth="4"/>
        <path d="M0 -16H16V0" fill="none" stroke={teal} strokeWidth="3.5"
          transform={'translate('+foot+') rotate('+(vertical?90:0)+') scale('+(z>b/2?-1:1)+' '+(down?-1:1)+')'}/>
        <text x={hi[0]} y={hi[1]+10} fill={teal} paintOrder="stroke" strokeWidth="4" stroke="white">{heightText}</text>
      </>}
    </>}
    {!paper&&<text x="20" y="35" textAnchor="start" fontSize="22">长度用{unit}</text>}
    {!paper&&area&&<text x="780" y="35" textAnchor="end" fontSize="23">{area}平方{unit}</text>}
    {info&&<text x="400" y="308" fill={teal} fontSize={Math.min(30,900/info.demo[1].length)}>{info.demo[part>=4?1:0]}</text>}
  </g>;
}
export function AreaNumbersPicture({tool,step,fraction}:{tool:AreaNumbers;step:number;fraction:number}){
  const p=step+fraction;
  return <Plot t={tool} shift={0} part={p} work={p>=3}/>;
}
export function AreaNumbersLab({tool}:{tool:AreaNumbers}){
  const [guide,toggle]=useState(true),[pos,move]=useState(0);
  const rect=tool.name==='长方形';
  return <div data-paper-nav style={{width:'100%',maxWidth:610,textAlign:'center',color:ink}}>
    <div style={{fontSize:'0.88em'}}>示意图　长度用{tool.unit}{tool.area&&'，面积'+tool.area+'平方'+tool.unit}</div>
    <svg role="img" aria-label={tool.name+'的底与高示意图'}
      viewBox={tool.view==='外高'?'15 -5 660 298':tool.name==='三角形'?'142 -5 535 301':'39 -5 728 301'}>
      <Plot paper t={tool} shift={pos/100} part={2} guide={guide}/>
    </svg>
    {tool.name!=='正方形'&&<>
      <label style={{display:'flex',alignItems:'center',gap:8,justifyContent:'center',flexWrap:'wrap'}}>
        {rect?'移动高':tool.name==='三角形'?'沿平行线移顶点':'平移对边'}
        <input type="range" aria-label="试着移动" min="-100" max="100" value={pos} onChange={e=>move(+e.target.value)}
          style={{accentColor:teal,width:'50%'}}/>
      </label>
      <div className="bk-math-options" style={{marginTop:8}}>
        <button type="button" aria-pressed={guide} onClick={()=>toggle(!guide)}>{guide?'隐藏高':'显示高'}</button>
        <button type="button" onClick={()=>{move(0);toggle(true);}}>还原</button>
      </div>
    </>}
  </div>;
}
