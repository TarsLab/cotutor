/** 盘上点按和下方文字共用选择笔迹。独立页只标参照方向和题目给的箭头，作答用另一种颜色。 */
import {dialKey,dialNames,dialPoint,compassNames,type HeadingDial} from '../../../schema/legacy-math/heading-dial.ts';
import {mathChoice,type MathBlank} from '../../../schema/legacy-math/options.ts';
import type {BookInk} from '../../../schema/index.ts';
const blue='#16567a',red='#be402b',green='#057566';
function Dial({tool:t,level,selected,pick}:{tool:HeadingDial;level:number;selected?:number;pick?(n:number):void}){
  const clock=t.mode==='读钟点',turn=t.mode==='转身',n=dialNames(t).length,ref=clock?0:t.from;
  const arrow=(i:number,color:string,r:number)=><path d={'M400 170 L389 '+(172-r+23)+' H377 L400 '+(170-r)+' L423 '+(172-r+23)+' H411Z'}
    fill={color} transform={'rotate('+(i*360/n)+' 400 170)'}/>;
  const note=clock?'正前方':turn?'面朝'+compassNames[ref]:'北';
  return <g textAnchor="middle">
    <circle cx="400" cy="170" r="144" fill="#f5f9f3" stroke="#9db9b1" strokeWidth="4"/>
    {dialNames(t).map((word,i)=>{
      const [x,y]=dialPoint(i,n,118);
      const given=i===0||!clock&&(i===ref||t.mode==='之间'&&i===(ref+2)%8);
      const active=i===selected;
      return <g key={i}>
        <path d={'M400 170L'+x+' '+y} stroke="#b7cdd1" strokeDasharray="7 5" strokeWidth="2"/>
        <circle cx={x} cy={y} r={active||given?24:13} fill={active?green:given?'#ffebc2':'#e1ecec'} stroke={active?green:'#749da1'} strokeWidth="2"/>
        {(given||active)&&<text x={x} y={y+9} fill={active?'white':i===0?red:blue} fontSize={clock||word.length===1?29:23}
          fontWeight="650">{clock?i||12:word}</text>}
      </g>;
    })}
    {level>=1&&arrow(ref,turn?red:blue,84)}
    {level>=2&&t.mode==='之间'&&arrow((t.from+2)%8,blue,84)}
    {level>=2&&clock&&arrow(t.from,red,92)}
    {selected!==undefined&&selected>=0&&arrow(selected,green,clock?67:87)}
    <circle cx="400" cy="170" r="11" fill="#154663" stroke="#fff" strokeWidth="2"/>
    <text x="177" y="158" fill={blue} fontSize="29">{note}</text>
    <text x="177" y="200" fill={blue} fontSize="27">{turn||clock?'12点钟':'在上方'}</text>
    {pick&&dialNames(t).map((_,i)=>{
      const [x,y]=dialPoint(i,n);
      return <circle key={i} cx={x} cy={y} r={clock?30:40} style={{cursor:'pointer'}} fill="transparent" onClick={()=>pick(i)}/>;
    })}
  </g>;
}
export function HeadingDialPicture({tool,step,fraction}:{tool:HeadingDial;step:number;fraction:number}){
  const progress=step+fraction;
  return <Dial tool={tool} level={progress} selected={progress>=4?dialKey(tool):undefined}/>;
}
export function HeadingDialLab({tool,blank,ink,disabled,choose}:{
  tool:HeadingDial;blank:Extract<MathBlank,{kind:'choice'}>;ink:BookInk['ink'];disabled:boolean;choose(i:number):void
}){
  const value=mathChoice(ink,blank.choices);
  return <div data-paper-nav="" style={{width:'min(100%, 465px)',margin:'0 auto',textAlign:'center'}}>
    <svg viewBox="81 0 524 340" aria-label="方向盘面" style={{width:'100%',display:'block',touchAction:'manipulation'}}>
      <Dial tool={tool} level={3} selected={value?blank.choices.indexOf(value):undefined} pick={disabled?undefined:choose}/>
    </svg>
    <small>可以点盘上的圆点，也可以在下面选。</small>
  </div>;
}
