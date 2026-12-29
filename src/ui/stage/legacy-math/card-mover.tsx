/** 原创示意图由同一整图分裁，转动和移动都在同一个格网中进行。作答时可将卡片叠到目标上比较。 */
import {useId,useState} from 'react';
import {cardWork,cardPosition,scraps,type CardMover} from '../../../schema/legacy-math/card-mover.ts';
const dark='#23374b',blue='#167895',red='#b64216';
function Picture({name}:{name:CardMover['picture']}){
  if(name==='熊猫')return <>
    <rect width="200" height="200" fill="#eef9fc"/>
    {[-1,1].map(k=><ellipse key={k} cx={100+k*57} cy={47} rx="26" ry="29" fill={dark}/>)}
    <path d="M20 113Q23 29 99 32C144 32 179 63 180 110C188 185 19 204 20 113Z" fill="#fffef2" stroke={dark} strokeWidth="3"/>
    {[-1,1].map(k=><g key={k} transform={'translate('+(100+37*k)+' 101) rotate('+(-k*29)+')'}>
      <ellipse rx="21" ry="29" fill={dark}/>
      <circle cy="-7" r="9" fill="white"/><circle cy="-8" r="6" fill={dark}/><circle cx="3" cy="-10" r="2" fill="white"/>
    </g>)}
    <path d="M88 124 Q100 119 112 124 Q100 145 88 124" fill={dark}/>
    <path d="M100 131V141Q91 151 79 140M100 141Q110 151 121 140" fill="none" stroke={dark} strokeLinecap="round" strokeWidth="4"/>
    <path d="M149 37Q164 20 168 43Q181 52 153 56Z" fill="#da9f26"/>
  </>;
  return <>
    <rect width="200" height="200" fill="#fff2d9"/>
    <g stroke="#714637" strokeWidth="5" fill="none" strokeLinecap="round">
      <path d="M0 65Q54 58 106 98T201 156M29 66Q51 42 59 11M53 73L97 37M68 80L43 120M107 99Q144 89 162 55M146 126L195 103"/>
    </g>
    {[[33,23],[73,50],[19,69],[77,108],[103,89],[143,132],[178,116]].map(([x,y],i)=>
      <g key={i} transform={'translate('+x+' '+y+')'}>
        {Array.from({length:5},(_,j)=><ellipse key={j} cy="-10" rx="8.5" ry="11" transform={'rotate('+72*j+')'} fill={i%2?'#d75d40':'#f09536'}/>)}
        <circle r="5" fill="#9e3924"/>
      </g>)}
    {[[46,158],[148,67]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+') scale('+(i?1:-1)+' 1)'}>
      <path d="M-5 -1L-32 -12L-21 7L-32 15Z" fill={dark}/><ellipse rx="16" ry="12" fill={blue}/>
      <path d="M-1 -4Q-16 -33 -23 -22L-10 1" fill="#60a68c"/>
      <path d="M14 -8L24 -4L14 -1Z" fill={red}/><circle cx="9" cy="-5" r="2.7" fill="white"/>
    </g>)}
  </>;
}
function Chip({name,part,a,x,y,active=false}:{name:CardMover['picture'];part:number;a:number;x:number;y:number;active?:boolean}){
  const id=useId(),[which,rot]=scraps[name][part];
  return <g transform={'translate('+[168+x*116,112+y*116]+') rotate('+(a+rot*90)+') scale(1.16)'}>
    <clipPath id={id}><rect x="-50" y="-50" width="100" height="100"/></clipPath>
    <g clipPath={'url(#'+id+')'}><g transform={'translate('+[-50-which%2*100,-50-Math.floor(which/2)*100]+')'}>
      <Picture name={name}/>
    </g></g>
    <rect x="-50" y="-50" width="100" height="100" stroke={active?red:blue} strokeWidth={active?3:1} fill="none"/>
  </g>;
}
function Mat({tool:t,pos,faded=false}:{tool:CardMover;pos:{x:number;y:number;a:number};faded?:boolean}){
  const {i,corner}=cardWork(t);
  return <>
    <g transform="translate(458 54) scale(1.16)"><Picture name={t.picture}/></g>
    <path d="M110 54H690V286H110ZM110 170H690M226 54V286M342 54V286M458 54V286M574 54V286" stroke={blue} fill="none" strokeWidth="2"/>
    {[0,1,2,3].map(j=><g key={j} opacity={i===j ? .2 : .76}>
      <Chip name={t.picture} part={j} a={0} x={j%2} y={Math.floor(j/2)}/>
    </g>)}
    <g opacity={faded ? .38 : 1}><Chip name={t.picture} part={i} active {...pos}/></g>
    <circle cx={168+116*(corner ? .5 : i%2)} cy={112+116*(corner ? .5 : Math.floor(i/2))} r="6" stroke="white" strokeWidth="2" fill={red}/>
    <text x="400" y="324" fontSize="25" textAnchor="middle" fill={dark}>第{t.index}张 · {corner?'绕起点格的右下角':'绕卡片中心'}试转</text>
  </>;
}
export function CardMoverPicture({tool,step,fraction}:{tool:CardMover;step:number;fraction:number}){
  return <Mat tool={tool} pos={cardPosition(tool,step+fraction)}/>;
}
export function CardMoverLab({tool:t}:{tool:CardMover}){
  const [[dx,dy,a],set]=useState([0,0,0]),[faded,toggle]=useState(false);
  const {start:[x,y],corner}=cardWork(t);
  const turn=(a%360+360)%360,px=x+dx+Number(corner&&(turn===90||turn===180)),py=y+dy+Number(corner&&turn>=180);
  const rotated=(da:number)=>{set([0,0,a+da]);toggle(false);};
  return <div style={{width:'100%',maxWidth:620}} data-paper-nav>
    <svg viewBox="88 18 624 322" role="img" aria-label={'移动第'+t.index+'张卡片'}><Mat tool={t} pos={{x:px,y:py,a}} faded={faded}/></svg>
    <div className="bk-math-options">
      {[-90,90].map(v=><button type="button" key={v} onClick={()=>rotated(v)} disabled={!!(dx||dy)}>{v===90?'顺转':'逆转'}90°</button>)}
      <button type="button" onClick={()=>rotated(-a)}>复位</button>
    </div>
    <div className="bk-math-options">
      {[[-1,0],[0,-1],[0,1],[1,0]].map(([m,n],i)=><button type="button" key={i} aria-label={'向'+'左上下右'[i]+'移一格'}
        disabled={px+m<0||px+m>4||py+n<0||py+n>1} onClick={()=>set([dx+m,dy+n,a])}>{'←↑↓→'[i]}</button>)}
      <button type="button" aria-pressed={faded} onClick={()=>toggle(!faded)}>透看</button>
    </div>
  </div>;
}
