/** 口算用同一批筹码平均分，每排代表一份。估算的上下两条线分别标被除数和商，不给出精确商。 */
import type { MathPanel } from './book-math-pen.ts';
import { estimateBounds, groupCenter, unitGroups, type Estimate, type ShareUnits } from '../../schema/book-math-quotient.ts';

const ink = '#193f50', teal = '#087865', gold = '#ac5019', blue = '#1a689a';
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

export function SharesPicture({ pen, tool, step, fraction }: MathPanel<ShareUnits>) {
  const parts = unitGroups(tool), n = parts.length;
  const i = Math.min(n-1,Math.floor(step/2));
  const part = parts[i], active = i * 2;
  const { amount, each, pos, unit } = part;
  const rows = tool.b, ready = step > active || fraction >= 1;
  const t = step > active + 1 ? 1 : step === active+1 ? fraction : 0;
  const dy = Math.min(67,190/rows), cols = Math.min(9,amount), lines = Math.ceil(amount/cols);
  const pitch = Math.min(36,180/lines);
  return pen(0, {
    ink,
    content: parts.map((p,k) => {
        const x = groupCenter(k,n), revealed = step > k*2 || step === k*2 && ready;
        return pen(1, {
          k, x, active: k===i, stroke: k===i?teal:'#d7e3df', fill: k===i?teal:ink,
          content: step >= k*2+2
              ? '每份 ' + p.each + ' 个' + p.unit : p.value + (revealed ? ' = ' + p.amount + ' 个' + p.unit : ''),
        });
      }),
    content2: Array.from({length:rows},(_,k) => pen(2, { k, rx: Math.min(12,dy*.22), y: 168+(k-rows/2)*dy+1, height: dy-2, active: k%2 })),
    blue,
    content3: ready && Array.from({length:amount},(_,j)=>{
        const x = 170 + (j%cols-(cols-1)/2)*30, y = 168 + (Math.floor(j/cols)-(lines-1)/2)*pitch;
        const tx = 594 + (Math.floor(j/rows)-(each-1)/2)*35, ty = 168 + (j%rows-(rows-1)/2)*dy;
        const f = Math.max(0, Math.min(1,t*1.6 - j/amount*.6));
        const scale = Math.min(1,(pitch+(dy-pitch)*f-3)/27);
        return pen(3, {
          j, transform: 'translate('+(x+(tx-x)*f)+' '+(y+(ty-y)*f)+') scale('+scale+')', content: <Token pos={pos}/>,
        });
      }),
    content4: !ready && pen(4, { gold, value: part.value, unit }), blue2: blue,
    content5: step >= n*2 ? '每份　' + parts.map(p=>p.share).join(' ＋ ') :
        t >= 1 ? '每份 ' + each + ' 个' + unit : '平均分成 ' + rows + ' 份，每份有几个' + unit + '？',
  });
}

export function BoundsPicture({ pen, tool, step, fraction }: MathPanel<Estimate>) {
  const { from,to,low,high,portion } = estimateBounds(tool);
  const x = 118+564*portion, t = step === 2 ? fraction : Number(step>2);
  return pen(0, {
    ink, d: 'M118 133V239 M682 133V239 M'+x+' 133V239', teal, b: tool.b,
    content: [from,to].map((v,i)=>{
        const cx = 118+i*564, seen=step>i || step===i && fraction>=1;
        return pen(1, { i, cx, blue, cx2: cx, v, teal, content: seen ? i ? high : low : '？' });
      }),
    d2: 'M'+x+' 62V133', gold, x, gold2: gold, x2: x, a: tool.a, d3: 'M118 239h'+564*t, teal2: teal,
    content2: t>=1 && pen(2, { x, gold, low, a: tool.a, b: tool.b, high }),
  });
}
