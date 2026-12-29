/**
 * 两上五下的十三档算盘，跟学按数级示范。独立作答只放大原珠位，
 * 不先报出数字。触摸算盘和移动数位表选区用同一套从右起的档号。
 */
import type { PlaceValue } from '../../../schema/legacy-math/place-value.ts';
import { abacusGroups, beadDigit, beamX, rackValue, units } from '../../../schema/legacy-math/place-value.ts';

type Beads=NonNullable<PlaceValue['beads']>;
const frame='#805337', near='#915023', other='#4c6971', ink='#143c50';

function Rod({pair:[u,d],x,selected}:{pair:[number,number];x:number;selected:boolean}){
  return <g transform={'translate('+x+' 0)'}>
    {selected&&<rect x="-26" y="55" width="52" height="200" fill="#ffe3a5"/>}
    <line x1="0" y1="55" x2="0" y2="255" stroke={frame} strokeWidth="5"/>
    {[0,1].map(i=><rect key={i} x="-21" y={i<u?101-i*17:58+(1-i)*17} width="42"
      height="15" rx="7" fill={i<u?near:other}/>)}
    {[0,1,2,3,4].map(i=><rect key={i} x="-21" y={i<d?132+i*17:239-(4-i)*17} width="42"
      height="15" rx="7" fill={i<d?near:other}/>)}
  </g>;
}
function Frame({beads,select,group,show,read}:{beads:Beads;select?:number;group?:number;show?:number[];read?:number}){
  return <g fill={ink} textAnchor="middle" fontSize="24" fontWeight="600">
    <text x={beamX(0)} y="33">个位</text>
    <rect x="32" y="48" width="736" height="216" fill="#fffdf7" stroke={frame} strokeWidth="12" rx="5"/>
    {beads.map((pair,j)=>{
      const p=12-j,x=beamX(p), g=p>>2;
      return <g key={p}>
        <Rod x={x} pair={pair} selected={select===p||group===g}/>
        {show?.includes(g) && read!==undefined && p<=read && <text x={x} y="308">{beadDigit(pair)}</text>}
      </g>;
    })}
    <path d="M37 124H763" stroke={frame} strokeWidth="12"/>
    {[3,7,11].map(p=><circle key={p} cx={beamX(p)-27.5} cy="124" r="4" fill="#ffdaa2"/>)}
  </g>;
}
export function AbacusPicture({tool,step,fraction}:{tool:PlaceValue;step:number;fraction:number}){
  const n=rackValue(tool), high=String(n).length-1, groups=abacusGroups(n);
  return <Frame beads={tool.beads!} select={step===0?0:step===1?high:undefined} group={groups[step-2]}
    show={groups.slice(0,Math.max(0,step-2+(fraction>.85?1:0)))} read={high}/>;
}
export function Abacus({beads,selected,disabled,select}:{beads:Beads;selected:number;disabled:boolean;select(i:number):void}){
  return <div className="bk-abacus">
    <svg viewBox="0 0 800 276" aria-label="算盘，最右一档是个位">
      <Frame beads={beads} select={selected}/>
      {Array.from({length:12},(_,p)=><rect key={p} x={beamX(p)-26} y="40" width="52" height="230"
        role="button" aria-disabled={disabled} tabIndex={disabled?-1:0} aria-pressed={selected===p}
        aria-label={'放大'+units[p]+'位'} fill="transparent" onClick={()=>!disabled&&select(p)}
        onKeyDown={e=>{if(!disabled&&(e.key==='Enter'||e.key===' ')){e.preventDefault();select(p);}}}/>)}
    </svg>
    <div className="bk-abacus-zoom">
      <svg viewBox="-38 43 76 225" aria-label={'放大的'+units[selected]+'位珠子'}>
        <Rod x={0} pair={beads[12-selected]} selected={false}/>
        <path d="M-36 124H36M-36 50H36M-36 262H36" stroke={frame} strokeWidth="12"/>
      </svg>
      <div>
        <strong>{units[selected]}位</strong>
        <div>只数靠梁的珠子</div>
        <div>上珠一颗算五，下珠一颗算一</div>
        <div className="bk-math-options">
          <button type="button" disabled={disabled||selected===11} onClick={()=>select(selected+1)}>左一档</button>
          <button type="button" disabled={disabled||!selected} onClick={()=>select(selected-1)}>右一档</button>
        </div>
      </div>
    </div>
  </div>;
}
