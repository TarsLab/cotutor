/**
 * 按周期找物体。先划出一组，点开完整组数，最后沿下面这一组数到所求位置。
 * 颜色和次序来自题面。单独画花、珠子和旗，不靠孩子认颜色字来读图。
 */
import { cycleFacts, type CycleTool } from '../../schema/book-explore-math.ts';
import { sea, ink, clay, mist, sand, steps, at, progress } from './book-explore-shapes.ts';

export function Flower({ fill }: { fill: string }) {
  return <g>{steps(6).map(i => <ellipse key={i} cy="-11" rx="8.2" ry="10.5" fill={fill} stroke="#743f2f"
    strokeOpacity=".52" transform={'rotate(' + i * 60 + ')'}/>)}<circle r="7" fill="#fff8d3" stroke={clay}/></g>;
}
function Item({ tool, i }: { tool: CycleTool; i: number }) {
  const v = tool.pattern[i % tool.pattern.length];
  const fill = v === '黄' ? '#ffdf49' : v === '红' ? '#e5425a' : v === '蓝' ? '#4ab3ef' : v === '绿' ? '#58be94' : '#fff';
  switch (tool.icon) {
    case 'flower': return <Flower fill={fill}/>;
    case 'flag': return <g stroke={ink} strokeWidth="1.8">
      <path d="M-13 25V-24"/><path d="M-13-24L17 6H-13Z" fill={fill}/></g>;
    case 'light': return <g><path d="M0-29V-16" stroke={ink} strokeWidth="4"/>
      <rect x="-9" y="-22" width="18" height="12" rx="4" fill={ink}/>
      <ellipse cy="4" rx="19" ry="17" fill={fill} stroke={ink} strokeWidth="1.6"/></g>;
    case 'shape': return <g fill="#edf8ff" stroke="#347ec5" strokeWidth="2.7">
      {v === '圆' ? <circle r="18"/> : v === '方' ? <rect x="-17" y="-17" width="34" height="34"/> :
        <path d={v === '星' ? 'M0-21L6-7 21-7 9 3 13 19 0 10-13 19-9 3-21-7-6-7Z' : 'M0-20L21 16H-21Z'}/>}
    </g>;
    case 'track': return <g>
      {steps(4).map(j => <rect key={j} x="-15" width="30" y={j * 16 - 32} height="16" stroke={ink} fill="#fff"/>)}
      <circle r="6.8" cy={(Number(v) - 1) * 16 - 24} fill="#e6324e"/></g>;
    case 'bead': return <g><circle r="20" fill={fill} stroke={ink} strokeWidth="1.4"/>
      <circle r="5" cx="-7" cy="-7" fill="white" opacity=".75"/></g>;
  }
}

export function Cycle({ tool, step, fraction }: { tool: CycleTool; step: number; fraction: number }) {
  const { ordinal, icon } = tool, { length: n, groups, remainder, place } = cycleFacts(tool);
  const dx = Math.min(82, 688 / (2 * n)), f = (i: number) => progress(step, fraction, i);
  const count = Math.ceil(f(2) * place);
  return <g fill={ink} fontSize="32">
    {f(0) > 0 && <rect x={400 - dx * n} y="17" rx="15" width={n * dx * f(0)} height="94"
      fill={mist} stroke={sea} strokeWidth="2.5" strokeDasharray="6 5"/>}
    {icon === 'bead' && <path d={'M' + (400 - dx * n) + ' 64h' + dx * 2 * n} stroke={clay} strokeWidth="2"/>}
    {steps(2 * n).map(i => <g key={i} transform={at(400 + dx * (i - n + .5), 64) + ' scale(' + Math.min(1, dx / 48) + ')'}>
      <Item tool={tool} i={i}/>
    </g>)}
    <rect x="140" y="125" width="520" height="63" rx="21" fill={sand}/>
    <text x="400" y="168" fontWeight="600">{f(1) < 1 ? '第 ' + ordinal + ' ' + (tool.unit ?? '个') :
      ordinal + ' ÷ ' + n + ' ＝ ' + groups + (remainder ? ' …… ' + remainder : '　正好分完')}</text>
    {step >= 2 && steps(n).map(i => {
      const current = count === i + 1;
      return <g key={i} transform={at(400 + (i - (n - 1) / 2) * 68, 256)}>
        <rect x="-31" y="-41" rx="14" width="62" height="82" fill={current ? sand : i < count ? mist : '#f4f8f9'}
          stroke={current ? clay : 'none'} strokeWidth="3"/>
        <Item tool={tool} i={i}/>
        <text fill={current ? clay : ink} y="68" fontSize="24">{i + 1}</text>
      </g>;
    })}
  </g>;
}
