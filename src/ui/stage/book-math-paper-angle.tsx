/** 绕折痕转动一个角，镜像整张纸来更换起点。周角保留完整轨迹，允许顺时针或逆时针从起始边慢慢画。 */
import type {BookInk} from '../../schema/index.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {polar} from '../../schema/book-math-angle.ts';
import {constructionInk,readConstruction,sheetCorners,turnWays,type PaperAngle} from '../../schema/book-math-paper-angle.ts';
import {arc} from './book-math-angle.tsx';
import './book-math-paper-angle.css';

const green='#116358',hot='#b84a17',blue='#205a91';
const line=(a:Point,b:Point)=>'M'+a.join(' ')+'L'+b.join(' ');
const corner:Point=[162,285],crossing:Point=[392,55];
const sectors:[Point,number,number][]=[[crossing,180,45],[crossing,225,135],[corner,45,45],[corner,0,45]];
function Sheet({face,turn,open,chosen=-1,numbered,mark,showSmall}:{
  face:number;turn:number;open:boolean;chosen?:number;numbered?:boolean;mark?(i:number):void;showSmall?:boolean
}){
  const sx=face===1||face===2?-1:1,sy=face>=2?-1:1;
  // 正投影。移动的顶点离折痕的有向距离随二面角的余弦变化。
  const offset=115*(1-Math.cos(turn*Math.PI));
  return <g transform={'translate(400 170) scale('+sx+' '+sy+') translate(-400 -170)'} textAnchor="middle">
    <path d="M162 285L392 55H638V285Z" fill="#f7f1da" stroke={green} strokeWidth="4"/>
    <path d={'M162 285L'+(162+offset)+' '+(55+offset)+'L392 55Z'} stroke={green} strokeWidth="4"
      fill={turn===0?'#f7f1da':'#b5e6dd'}/>
    {turn===0&&!open&&<path d={line(corner,crossing)} stroke="#f7f1da" strokeWidth="7"/>}
    {turn>0||open?<path d={line(corner,crossing)} stroke={blue} strokeWidth="5" strokeDasharray="10 6"/>:
      <path d="M162 249h36v36" stroke={hot} fill="none" strokeWidth="4"/>}
    {open&&sectors.map(([p,a,w],i)=>{
      const [x,y]=polar(p,97,a+w/2),active=chosen===i;
      if(!numbered&&!active&&(!showSmall||i!==0))return null;
      return <g key={i} onClick={()=>mark?.(i)} style={{cursor:mark?'pointer':undefined}}>
        <path d={arc(p,62,a,w)+'L'+p+'Z'} stroke={active?hot:blue} strokeWidth="4" fill={active?'#ffd778':'#d2e7fb'}/>
        {numbered&&<g transform={'translate('+x+' '+y+') scale('+sx+' '+sy+')'}>
          <circle r="30" fill={active?'#ffecbc':'white'} stroke={active?hot:blue} strokeWidth="3"/>
          <text y="13" fill={active?hot:blue} fontSize="37" fontWeight="600">{i+1}</text>
        </g>}
      </g>;
    })}
  </g>;
}

function Orbit({n}:{n:number}){
  const c:Point=[400,170],p=polar(c,138,n),last=polar(c,106,n);
  const sweep=arc(c,106,0,n/2)+arc(c,106,n/2,n/2).replace(/^M[^A]+/,'');
  return <g>
    <circle cx="400" cy="170" r="106" strokeWidth="3" stroke="#7d9d9b" strokeDasharray="7 6" fill="none"/>
    {!!n&&<path d={sweep+'L400 170Z'} fill="#c8ebe1" stroke="none"/>}
    <path d="M400 170H550" stroke={blue} strokeWidth="6"/>
    {!!n&&<path d={sweep} stroke={green} strokeWidth="6" fill="none"/>}
    <path d={line(c,p)} stroke={hot} strokeDasharray="10 5" strokeWidth="6"/>
    {!!n&&<path d="M-12 -11L13 0L-12 11Z" fill={green}
      transform={'translate('+last+') rotate('+(-n-Math.sign(n)*90)+')'}/>}
    <circle cx="400" cy="170" r="7" fill={green}/>
  </g>;
}
export function PaperAnglePicture({tool,step,fraction}:{tool:PaperAngle;step:number;fraction:number}){
  const t=step+fraction;
  return tool.mode==='折角'?<Sheet face={0} turn={Math.max(0,1-Math.abs(2-t))} open={t>=3} showSmall={t>=3.5} chosen={t>=4.6?1:-1}/>:
    <Orbit n={Math.max(0,Math.min(360,(t-1)*90))}/>;
}
export function PaperAngleLab({tool,id,ink,disabled,onChange}:{
  tool:PaperAngle;id:string;ink:BookInk['ink'];disabled:boolean;onChange(ink:BookInk['ink']):void
}){
  const c=readConstruction(tool.mode,ink),face=c?.face??0,n=c?.amount??0;
  const set=(m:number,f=face)=>{if(!disabled)onChange(constructionInk(f,m));};
  const fold=tool.mode==='折角';
  return <div className="bk-paper-angle" data-paper-cell={id}>
    {fold?<>
      <small>选要折的直角，使它的两条边贴在一起。</small>
      <div className="bk-math-options" data-paper-nav>{sheetCorners.map((s,i)=><button type="button" key={s} disabled={disabled}
        aria-pressed={c?.face===i} onClick={()=>set(0,i)}>{s}</button>)}</div>
      <svg viewBox="132 26 536 288" aria-label="长方形的折痕和角">
        <Sheet face={face} turn={c&&!n?1:0} open={n>0} numbered chosen={n-2} mark={i=>set(i+2)}/>
      </svg>
      {!!n?<div className="bk-math-options" data-paper-nav>{sectors.map((_,i)=><button type="button" key={i}
        aria-pressed={n===i+2} disabled={disabled} onClick={()=>set(i+2)}>{i+1}号角</button>)}</div>:
        <button data-paper-nav type="button" disabled={disabled||!c} onClick={()=>set(1)}>展开看折痕</button>}
    </>:<>
      <div className="bk-math-options" data-paper-nav>{turnWays.map((way,i)=><button key={way} type="button" disabled={disabled}
        aria-pressed={face===i} onClick={()=>set(n,i)}>{way}</button>)}</div>
      <svg viewBox="220 0 360 340" aria-label="绕端点画角"><Orbit n={face?-n:n}/></svg>
      <output>已转过 {n}°</output>
      <input data-paper-nav type="range" aria-label="转过的度数" min={0} max={360} step={1} value={n} disabled={disabled} onChange={e=>set(+e.target.value)}/>
      <button data-paper-nav type="button" disabled={disabled||n>270} onClick={()=>set(n+90)}>再转一个直角</button>
    </>}
    <button data-paper-nav type="button" disabled={disabled||!c} onClick={()=>onChange([])}>重来</button>
  </div>;
}
