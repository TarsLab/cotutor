/** 口算用同一批筹码平均分，每排代表一份。估算的上下两条线分别标被除数和商，不给出精确商。 */
import { estimateBounds, groupCenter, unitGroups, type Estimate, type ShareUnits } from '../../schema/book-math-quotient.ts';

const ink = '#193f50', teal = '#087865', gold = '#ac5019', blue = '#1a689a';
type Progress = { step:number; fraction:number };
const tint = ['#c87935','#18876f','#297eaf','#74579f'];

function Token({ pos }: { pos:number }) {
  if (pos === 0) return <circle r="9" fill={tint[pos]}/>;
  if (pos === 1) return <g>
    <rect x="-5" y="-13" width="10" height="26" rx="3" fill={tint[pos]}/>
    <path d="M-5 -2H5 M-5 2H5" stroke="white" strokeWidth="1.5"/>
  </g>;
  if (pos === 2) return <g>
    <rect x="-11" y="-11" width="22" height="22" rx="3" fill={tint[pos]}/>
    <path d="M-4 -11V11 M4 -11V11 M-11 -4H11 M-11 4H11" stroke="white" strokeWidth="1.5"/>
  </g>;
  return <path d="M-12 -7L0 -14L12 -7V7L0 14L-12 7Z M-12 -7L0 0L12 -7 M0 0V14" fill={tint[pos]} stroke="#eae6f7" strokeWidth="1.6"/>;
}

export function SharesPicture({ tool, step, fraction }: Progress & { tool:ShareUnits }) {
  const parts = unitGroups(tool), n = parts.length;
  const i = Math.min(n-1,Math.floor(step/2));
  const part = parts[i], active = i * 2;
  const { amount, each, pos, unit } = part;
  const rows = tool.b, ready = step > active || fraction >= 1;
  const t = step > active + 1 ? 1 : step === active+1 ? fraction : 0;
  const dy = Math.min(67,190/rows), cols = Math.min(9,amount), lines = Math.ceil(amount/cols);
  const pitch = Math.min(36,180/lines);
  return <g fill={ink} fontSize="31" textAnchor="middle">
    {parts.map((p,k) => {
      const x = groupCenter(k,n), revealed = step > k*2 || step === k*2 && ready;
      return <g key={k}>
        <rect x={x-145} y="9" width="290" height="57" rx="15" fill={k===i?'#e1f3ee':'#f4f5f4'}
          stroke={k===i?teal:'#d7e3df'} strokeWidth="2"/>
        <text x={x} y="49" fill={k===i?teal:ink}>{step >= k*2+2
          ? '每份 ' + p.each + ' 个' + p.unit : p.value + (revealed ? ' = ' + p.amount + ' 个' + p.unit : '')}</text>
      </g>;
    })}
    <rect x="18" y="76" width="304" height="184" rx="20" fill="#fff6e7"/>
    {Array.from({length:rows},(_,k) => <rect key={k} x="421" width="345" rx={Math.min(12,dy*.22)}
      y={168+(k-rows/2)*dy+1} height={dy-2} fill={k%2?'#e8f2f6':'#e0f3ed'}/>)}
    <path d="M343 166H396 M382 152L396 166L382 180" stroke={blue} strokeWidth="5" strokeLinecap="round" fill="none"/>
    {ready && Array.from({length:amount},(_,j)=>{
      const x = 170 + (j%cols-(cols-1)/2)*30, y = 168 + (Math.floor(j/cols)-(lines-1)/2)*pitch;
      const tx = 594 + (Math.floor(j/rows)-(each-1)/2)*35, ty = 168 + (j%rows-(rows-1)/2)*dy;
      const f = Math.max(0, Math.min(1,t*1.6 - j/amount*.6));
      const scale = Math.min(1,(pitch+(dy-pitch)*f-3)/27);
      return <g key={j} transform={'translate('+(x+(tx-x)*f)+' '+(y+(ty-y)*f)+') scale('+scale+')'}><Token pos={pos}/></g>;
    })}
    {!ready && <text x="170" y="179" fontSize="39" fill={gold}>{part.value} 里有几个{unit}</text>}
    <text x="400" y="310" fill={blue}>{step >= n*2 ? '每份　' + parts.map(p=>p.share).join(' ＋ ') :
      t >= 1 ? '每份 ' + each + ' 个' + unit : '平均分成 ' + rows + ' 份，每份有几个' + unit + '？'}</text>
  </g>;
}

export function BoundsPicture({ tool, step, fraction }: Progress & { tool:Estimate }) {
  const { from,to,low,high,portion } = estimateBounds(tool);
  const x = 118+564*portion, t = step === 2 ? fraction : Number(step>2);
  return <g fill={ink} fontSize="34" textAnchor="middle">
    <path d="M118 133H682 M118 239H682" stroke="#5c7e88" strokeWidth="4"/>
    <path d={'M118 133V239 M682 133V239 M'+x+' 133V239'} stroke="#729496" strokeWidth="2.5" strokeDasharray="6 6"/>
    <text x="51" y="199" fill={teal}>÷ {tool.b}</text>
    {[from,to].map((v,i)=>{
      const cx = 118+i*564, seen=step>i || step===i && fraction>=1;
      return <g key={i}>
        <circle cx={cx} cy="133" r="12" fill={blue}/>
        <text x={cx} y="103" fill={blue}>{v}</text>
        <circle cx={cx} cy="239" r="11" fill={teal}/>
        <text x={cx} y="300" fill={teal}>{seen ? i ? high : low : '？'}</text>
      </g>;
    })}
    <path d={'M'+x+' 62V133'} stroke={gold} strokeWidth="4"/>
    <circle cx={x} cy="133" r="8" fill={gold} stroke="white" strokeWidth="2"/>
    <text x={x} y="46" fill={gold} fontSize="38">{tool.a}</text>
    <path d={'M118 239h'+564*t} stroke={teal} strokeWidth="7" strokeLinecap="round"/>
    {t>=1 && <g>
      <circle cx={x} cy="239" r="9" fill={gold} stroke="white" strokeWidth="2"/>
      <text x="400" y="303" fill={gold}>{low} ＜ {tool.a}÷{tool.b} ＜ {high}</text>
    </g>}
  </g>;
}
