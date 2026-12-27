/** 两张纸用相同的比例尺。对照格数时只突出多出的格，不在试摆里标数量。 */
import { surfacePair,unitGridActions,type UnitGrid } from '../../schema/book-math-unit-grid.ts';
import { MathTrial } from './book-math-trial.tsx';
const clamp=(x:number)=>Math.min(1,Math.max(x,0));
const warm='#b34927',cool='#126387',line='#b25e14';
export function UnitGridPicture({tool:t,step,fraction}:{tool:UnitGrid;step:number;fraction:number}){
  const {left:l,right:r,joint,unit,top}=surfacePair(t);
  const s=step+fraction,overlay=t.mode==='重叠',change=t.mode==='换单位';
  const shift=overlay?clamp(s):0,compare=clamp(s-2);
  const same=Math.min(l.n*l.m,r.n*r.m);
  return <g strokeWidth="3" textAnchor="middle">
    {[l,r].map(({x,y,n,m,w,h,size},i)=>{
      const ink=i||change?cool:warm,fill=i||change?'#c4e7f6':'#ffdfca';
      const label=change?(i?'小方格':'大方格'):i?'②':'①';
      const count=Math.round(n*m*clamp(s-i));
      return <g key={i} transform={'translate('+(x+(joint-x)*shift)+' '+y+')'}>
        <text x={w/2} y="-17" fontSize="34" fill={ink} opacity={1-shift}>{label}</text>
        <rect width={w} height={h} fill={fill} fillOpacity={overlay&&i ? .7 : 1} stroke={ink}/>
        {!overlay&&Array.from({length:count},(_,j)=><rect key={j} x={j%n*size} y={Math.floor(j/n)*size}
          width={size} height={size} stroke={ink} strokeWidth="2"
          fill={!change&&compare>0&&j>=same?'#ffcd65':i||change?'#94d4e5':'#ffbf90'}/>)}
      </g>;
    })}
    {overlay&&s>=1&&<g fill="none" strokeWidth="6">
      <rect x={joint+r.w} y={top} width={l.w-r.w} height={l.h} stroke={warm} opacity={clamp(s-1)}/>
      <rect x={joint} y={top+l.h} width={r.w} height={r.h-l.h} stroke={cool} opacity={compare}/>
    </g>}
    {change&&compare>0&&<>
      <rect x={l.x} y={top} width={unit} height={unit} fill="none" stroke={line} strokeDasharray="7 4"/>
      <rect x={l.x+(r.x-l.x)*compare} y={top} width={unit} height={unit}
        fill="#ffca65" fillOpacity=".45" stroke={line} strokeWidth="6"/>
    </>}
  </g>;
}
export function UnitGridLab({tool}:{tool:UnitGrid}){
  return <MathTrial label={tool.mode} moves={unitGridActions(tool).map(a=>a[1])}>
    {(step,fraction)=><UnitGridPicture tool={tool} step={step} fraction={fraction}/>}
  </MathTrial>;
}
