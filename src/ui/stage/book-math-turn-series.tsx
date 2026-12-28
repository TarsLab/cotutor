/**
 * 转动规律的演示和独立作答。答卷上的钟只印分针，拖出时针或按小时数均写同一个格。
 * 图形沿用跟学时的轮廓，圈画直接落在三幅候选图上。
 */
import { handEnd, turnAngle, turnFocus, type TurnSeries } from '../../schema/book-math-turn-series.ts';
import { mathChoice, toggleChoice, type MathBlank } from '../../schema/book-math-options.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { SpinShape } from './book-math-motion.tsx';
import { DotBoard } from './book-math-points.tsx';

const ink='#204d66',red='#c84825',c:Point=[170,170];
const hours=Array.from({length:12},(_,i)=>i+1);
function Pointer({angle,fade=false}:{angle:number;fade?:boolean}){
  return <path transform={'rotate('+angle+')'} d="M0 9V-77M-10 -73L0 -93L10 -73Z"
    stroke={red} fill={red} strokeWidth="7" strokeLinejoin="round" opacity={fade ? .25 : 1}/>;
}
function Clock({angle,previous}:{angle?:number;previous?:number}){
  return <>
    <circle r="157" stroke="#237896" strokeWidth="5" fill="#fffef9"/>
    {hours.map(h=>{
      const [x,y]=handEnd(h*30,124,[0,0]);
      return <text key={h} x={x} y={y+10} fontSize="28" fill={ink} textAnchor="middle">{h}</text>;
    })}
    <path d="M0 9V-94M-6 -92L0 -104L6 -92Z" stroke={ink} strokeWidth="5" fill={ink} strokeLinejoin="round"/>
    {previous!==undefined && <Pointer angle={previous} fade/>}
    {angle!==undefined && <Pointer angle={angle}/>}
    <circle r="8" fill={ink}/>
  </>;
}
export function TurnPicture({tool,step,fraction}:{tool:TurnSeries;step:number;fraction:number}) {
  const angle=turnAngle(tool,step,fraction), before=turnAngle(tool,step,0);
  const [x,y]=turnFocus(tool,angle,[0,0]);
  return <g transform="translate(400 170)">
    {tool.item==='clock'?<Clock angle={angle} previous={step>0?before:undefined}/>:<>
      <g transform={'rotate('+before+')'} opacity=".2"><SpinShape item={tool.item}/></g>
      <g transform={'rotate('+angle+')'}><SpinShape item={tool.item}/></g>
      <circle r="7" fill={ink}/>
      <circle cx={x} cy={y} r="8" fill={red}/>
    </>}
    <text x="-273" y="11" fontSize="31" fill={ink} textAnchor="middle">第 {Math.min(4,step+1)} 幅</text>
    <text x="266" y="11" fontSize="28" fill={ink} textAnchor="middle">{tool.item==='clock'?'看短针':tool.item==='quarter'?'看涂色处':'看直角'}</text>
  </g>;
}
export function TurnPaper({tool,blank,id,ink:strokes,disabled,onChange}:{tool:TurnSeries;blank:Extract<MathBlank,{kind:'choice'}>;
  id:string;ink:Point[][];disabled:boolean;onChange(p:Point[][]):void}) {
  const value=mathChoice(strokes,blank.choices), select=(i:number)=>onChange(toggleChoice(blank,strokes,i));
  const pressed=(i:number)=>value===blank.choices[i];
  if(tool.item==='clock')return <div className="bk-overlap-pad" style={{maxWidth:350}}>
    <p data-paper-nav>从中心拖出时针，也可以点数字。点中心收回。</p>
    <DotBoard id={id} label={blank.label} width={340} points={[...hours.map(h=>handEnd(30*h,123,c)),c]}
      name={i=>i===12?'收回时针':'指向'+(i+1)} pressed={i=>i===12?undefined:pressed(i)} radius={51} disabled={disabled}
      select={i=>i===12?onChange([]):select(i)} join={(a,b)=>{if(a===12 && b!==12 && !pressed(b))select(b);}}
      preview={(i,[x,y])=>i===12?<path data-paper-nav="" d={'M170 170L'+x+' '+y} fill="none" stroke={red} strokeWidth="5"/>:null}>
      <g transform="translate(170 170)"><Clock angle={value?30*Number(value):undefined}/></g>
    </DotBoard>
  </div>;
  const points:Point[]=[[155,145],[400,145],[645,145]];
  return <div className="bk-overlap-pad">
    <p data-paper-nav>点图形圈起来，再点一次取消。</p>
    <DotBoard id={id} label={blank.label} height={290} points={points} radius={118} disabled={disabled}
      name={i=>blank.choices[i]} pressed={pressed} select={select}>
      {points.map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
        <g transform={'rotate('+tool.options![i]+') scale(.7)'}><SpinShape item={tool.item}/></g>
        {pressed(i)&&<ellipse rx="110" ry="116" stroke="#096db2" fill="none" strokeWidth="7"/>}
      </g>)}
    </DotBoard>
  </div>;
}
