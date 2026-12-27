/** 米尺上沿给出整体和放大段的实际大小，下沿按间隔数小格。百格按原图自下而上数完一列再换列。 */
import {partWork,type UnitParts} from '../../schema/book-math-unit-parts.ts';
export function UnitPartsPicture({tool:t,step,fraction}:{tool:UnitParts;step:number;fraction:number}){
  const {parts,amount}=t,{grid,bar,metre,decimal,ticks,x,unit}=partWork(t);
  const zoom=metre&&parts>10;
  const n=step+fraction-Number(zoom),selected=Math.max(0,Math.min(amount,Math.round((n-1)*amount)));
  const blue='#22597a',green='#017268',orange='#ad4e0b';
  const p=grid?560:245,y=grid?132:262;
  return <g fill={blue} textAnchor="middle" fontSize="30">
    {grid?<g>
      {Array.from({length:100},(_,i)=><rect key={i} x={61+26*Math.floor(i/10)} y={267-26*(i%10)}
        width="26" height="26" stroke="#579cbd" strokeWidth="1.5" fill={i<selected?'#77cfbe':i<amount?'#c3e4f2':'white'}/>)}
      <text x="560" y="61">每行 10 格，共 10 行</text>
    </g>:<>
      {zoom?<g>
        <text x="400" y="40" fontSize="25">1 米平均分成 {parts} 份</text>
        <rect x="85" y="57" width="630" height="20" rx="4" fill="#d7edf5"/>
        <rect x="85" y="57" width={630*ticks/parts} height="20" fill="#107765"/>
        {n>=0&&<path d={'M85 79v32M'+(85+630*ticks/parts)+' 79L715 111'} stroke="#6e9ab0" strokeDasharray="6 5" strokeWidth="2"/>}
      </g>:<text x="400" y="58">{metre?'1 米':'一个整体'}平均分成 10 份</text>}
      {n>=0&&(bar?<g>{Array.from({length:10},(_,i)=><rect x={x(i)} y="91" height="101" width="63"
        key={i} stroke="#277790" strokeWidth="2" fill={i<selected?'#69ccb7':i<amount?'#b2e2f4':'white'}/>)}</g>:<g>
        <rect x="85" y="117" width="630" height="47" fill="#e1f1f9"/>
        <rect x="85" y="117" width={x(selected)-85} height="47" fill="#74cfba"/>
        <path d="M85 117H715" fill="none" stroke={blue} strokeWidth="3"/>
        {Array.from({length:ticks+1},(_,i)=><g key={i}>
          <path d={'M'+x(i)+' 117v'+(i%5?19:38)} stroke={blue} strokeWidth="3"/>
          {i%5===0&&<text x={x(i)} y="201" fontSize="26">{i}{i===ticks&&metre?unit:''}</text>}
        </g>)}
        <path d={'M'+x(amount)+' 114l-10 -16h20Z'} fill={orange}/>
      </g>)}
    </>}
    {n>=2&&<text x={p} y={y+10} fill={green}>{metre?amount+unit:amount+'份'}</text>}
    {n>=3&&!grid&&<text x="336" y="272" fill={green}>＝</text>}
    {n>=3&&<g transform={'translate('+(grid?490:416)+','+(grid?229:y)+')'} fill={green}>
      <text x="0" y="-8">{amount}</text><path d="M-42 1h84" stroke={green} strokeWidth="3"/>
      <text x="0" y="34">{parts}</text>{metre&&<text x="62" y="10">米</text>}
    </g>}
    {n>=4&&<text x={grid?644:623} y={(grid?229:y)+12} fontSize="35" fill={orange}>＝{decimal}{metre?'米':''}</text>}
  </g>;
}
