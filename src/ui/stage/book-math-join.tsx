/** 试拼与跟学共用外边、剪线和移动轨迹。公共边用橙色标出，外面的一周用蓝色标出。 */
import { joinActions,type JoinTool } from '../../schema/book-math-join.ts';
import { MathTrial } from './book-math-trial.tsx';
const blue='#0a659f',red='#bb431f',dark='#264d68',light='#d3efea',gold='#ffdf98';
const clip=(n:number)=>Math.max(0,Math.min(n,1));
function Cut({stage:s}:{stage:number}){
  const cut='M219 66C301 91 300 134 378 137S534 177 581 274',p=clip(s-2);
  return <g strokeLinejoin="round" fill="none" strokeWidth="4" stroke={dark}>
    {[0,1].map(i=>{
      const line=i?'M219 66H581V274':'M219 66V274H581';
      const n=i?1:-1;
      return <g key={i} transform={'translate('+n*70*p+' '+(-n*32*p)+')'}>
        <path d={cut+(i?'V66Z':'H219Z')} fill={i?'#e6f1ff':light}/>
        {s>i&&<path d={line} stroke={blue} strokeWidth="7"/>}
        {p>0&&<path d={cut} stroke={red} strokeWidth="6"/>}
        <text x={i?500:302} y={i?138:228} fill={dark} fontSize="36" stroke="none" textAnchor="middle">{i?'②':'①'}</text>
      </g>;
    })}
  </g>;
}
function Attach({stage:s}:{stage:number}){
  const x=408+(1-clip(s-1))*125;
  return <g strokeWidth="4" stroke={dark} strokeLinejoin="round">
    <rect x="257" y="48" width="151" height="237" fill={light}/>
    <rect x={x} y="185" width="100" height="100" fill={gold}/>
    {s>0&&<path d={'M408 185V285M'+x+' 185V285'} stroke={red} strokeWidth="7" strokeDasharray={s>2?'10 7':undefined}/>}
    {s>3&&<path d="M257 48H408V185H508V285H257Z" fill="none" strokeWidth="7" stroke={blue}/>}
  </g>;
}
function Ring({stage:s,path}:{stage:number;path:boolean}){
  const short=path?52:86,long=260-short,h=path?1:2,p=clip(s-h);
  const x=110+short+(605-long/2-110-short)*p,y=40+(157-short/2-40)*p;
  return <g stroke={dark} strokeWidth="3.5" strokeLinejoin="round">
    {[0,1,2,3].map(i=>
      <rect key={i} x={110+short} y="40" width={long} height={short}
        transform={'rotate('+90*i+' 240 170)'} fill={s>0?[gold,'#c2e9ec','#c8ddff','#c9e5c7'][i]:light}/>)}
    {path&&s===0&&<>
      <path d="M110 40H370V300H110Z M162 92H318V248H162Z" fill={light} fillRule="evenodd"/>
    </>}
    {!path&&s>0&&<>
      <path d="M110 40H370" stroke={blue} strokeWidth="7"/>
      {s>1&&<path d={'M110 40h'+short} stroke={red} strokeWidth="7"/>}
    </>}
    {p>0&&<g transform={'translate('+x+' '+y+')'}>
      <rect width={long} height={short} fill={gold}/>
      {path&&s>2&&<>
        <rect x={long-short} width={short} height={short} fill="#ffa68a" stroke={red}/>
        <path d={'M0 '+short+'h'+(long-short)} stroke={blue} strokeWidth="7"/>
      </>}
      {!path&&<>
        <path d={'M0 0h'+long+(s>3?'M0 '+short+'h'+long:'')} stroke={blue} strokeWidth="7"/>
        <path d={'M0 0v'+short+(s>3?'M'+long+' 0v'+short:'')} stroke={red} strokeWidth="7"/>
      </>}
    </g>}
    {path&&s>3&&<>
      <rect x="162" y="92" width="156" height="156" fill="#e2f5ec" stroke={blue} strokeWidth="6"/>
      <path d="M162 92H318" stroke={blue} strokeWidth="9"/>
    </>}
  </g>;
}
export function JoinShapesPicture({tool:t,step,fraction}:{tool:JoinTool;step:number;fraction:number}){
  const s=step+fraction;
  if(t.mode==='曲线分纸')return <Cut stage={s}/>;
  if(t.mode==='贴边拼合')return <Attach stage={s}/>;
  return <Ring stage={s} path={t.mode==='方形小路'}/>;
}
export function JoinShapesLab({tool:t}:{tool:JoinTool}){
  return <MathTrial label={t.mode} moves={joinActions(t).map(a=>a[1])}>
    {(step,fraction)=><JoinShapesPicture tool={t} step={step} fraction={fraction}/>}
  </MathTrial>;
}
