/** 同一个整体先等分再显色，分母记录份数。比较统一左右端点，加减保留分界，成组物品显示既定的每份数。 */
import { fractionSign, type FractionTool, type Shade } from '../../schema/book-math-fraction.ts';
import { useId } from 'react';
import { Pieces, pieceSize, wholePath } from './book-math-pieces.tsx';

const ink = '#213f54', main = '#087468', fill = '#86d5c2', orange = '#ffc782', white = '#fffef8';
const range = (n: number) => Array.from({ length:n }, (_, i) => i);
type Props = { tool: FractionTool; step: number; fraction: number; piece?: Shade['shape'] };

function Written({ x, y, top, bottom }: { x: number; y: number; top?: number; bottom?: number }) {
  return <g transform={'translate(' + [x,y] + ')'} fontSize="37" fill={ink}>
    <text y="-10" fill={main}>{top ?? '？'}</text>
    <path d="M-37 0H37" stroke={ink} strokeWidth="3"/>
    <text y="39">{bottom ?? '？'}</text>
  </g>;
}

function Compare({ tool, step, fraction }: Props) {
  const { top, bottom, divisor, other } = tool;
  const sign = fractionSign(top * divisor! - other! * bottom);
  return <g>
    {[bottom,divisor!].map((n,j) => {
      const a = j ? other! : top;
      const y = 85 + j * 167;
      const visible = step > j ? a : step < j ? 0 : Math.round(fraction * a);
      return <g key={j}>
        <g transform={'translate(78,' + (y-46) + ') scale(1.24,.885)'}>
          <Pieces shape="strip" count={n} fill={i => i < visible ? j ? orange : fill : white}/>
        </g>
        <Written x={696} y={y} top={step > j ? a : undefined} bottom={n}/>
      </g>;
    })}
    {step > 1 && <path d={'M' + (78 + 545.6 * top / bottom) + ' 35V300'} stroke={main} strokeWidth="3" strokeDasharray="8 7"/>}
    <text x={696} y={185} fontSize="48" fill={main}>{step > 2 ? sign : '？'}</text>
  </g>;
}

/** 小集合按每份真实个数排点，大数用等宽的分组框。框的边数和每份数两个量分开计。 */
function Sets({ tool, step, fraction, piece }: Props) {
  const shape = piece === 'triangles' || piece === 'sticks' || piece === 'apples' || piece === 'smiles' ? piece : 'dots';
  const two = tool.asks?.includes('pair');
  const { total, bottom, top, unit = '' } = tool;
  const group = total! / bottom;
  const width = 428 / bottom, radius = Math.min(12,(width - 9)/2,80/group);
  const detail = group <= 12 && radius >= 4;
  return <g fill={ink}>
    <text x="269" y="34" fontSize="27">一共 {total} {unit}</text>
    {range(bottom).map(i => {
      const x = 55 + width * i;
      const selected = i < top && (step > 2 || step === 2 && fraction > i / top);
      const partition = step > 0 || fraction > i / bottom;
      return <g key={i}>
        {partition && <rect x={x+2} y="49" rx="10" width={width-4} height="206" fill={selected ? '#d2f2e5' : '#f7fafb'}
          stroke={selected ? main : '#98b7c4'} strokeWidth="2.4" strokeDasharray={selected ? undefined : '7 5'}/>}
        {detail ? range(group).map(j => {
          const cy = 152 + (j - (group-1)/2) * Math.min(33,180/group);
          const paint = selected ? two ? '#ff917e' : fill : two && step > 2 ? '#69b9f3' : white;
          return <g key={j} transform={'translate(' + [x + width/2,cy] + ') scale(' + radius/23 + ') translate(-28,-30)'}>
            <Pieces shape={shape} count={1} fill={() => paint} stroke={selected ? main : '#4082a4'}/>
          </g>;
        }) :
          <text x={x+width/2} y="163" fontSize={Math.min(32, width/2)}>{step > 1 ? group : '？'}</text>}
      </g>;
    })}
    <text x="269" y="301" fontSize="29" fill={main}>{step ? '平均分成 ' + bottom + ' 份' : '把它们看作一个整体'}</text>
    <rect x="498" y="40" width="287" height="225" rx="16" fill="#edf5f3"/>
    <text x="640" y="81" fontSize="26">每份有多少</text>
    <text x="640" y="128" fontSize="32" fill={main}>{step ? total + ' ÷ ' + bottom + ' = ' + (step > 1 ? group : '？') : '先分组'}</text>
    {step >= 2 && <g><text x="640" y="190" fontSize="26">取 {top} 份</text>
      <text x="640" y="237" fontSize="32" fill={main}>{group} × {top} = {step > 2 ? group * top : '？'}</text></g>}
  </g>;
}

export function FractionPicture({ tool, step, fraction, piece }: Props) {
  const clip = useId();
  if (tool.mode === 'compare') return <Compare {...{tool,step,fraction}}/>;
  if (tool.mode === 'of') return <Sets {...{tool,step,fraction,piece}}/>;
  const { view, top, bottom, other = 0, rows, mode, offset = 0 } = tool;
  const [w,h] = pieceSize(view,bottom,rows), k = Math.min(438/w,234/h);
  const pref = step > 1 ? top : step === 1 ? Math.round(fraction * top) : 0;
  const delta = step > 2 ? other : step === 2 ? Math.round(fraction * other) : 0;
  const gave = mode === 'subtract', last = mode === 'read' ? step > 1 : step > 2;
  const lit = gave ? pref - delta : pref + delta;
  const text = mode === 'add' ? '合起来' : gave ? '还剩下' : '取出';
  return <g fill={ink}>
    <g transform={'translate(' + [269-w*k/2,153-h*k/2] + ') scale(' + k + ')'}>
      <path d={wholePath(view,bottom,rows ?? 1)} fill={white} stroke="#27627b" strokeWidth={2/k}/>
      {step === 0 && <clipPath id={clip}><rect x="-2" y="-2" width={(w+4)*fraction} height={h+4}/></clipPath>}
      <g clipPath={step === 0 ? 'url(#' + clip + ')' : undefined}>
        <Pieces shape={view} count={bottom} rows={rows} fill={i => {
          if (tool.positions) return tool.positions.slice(0,lit).includes(i) ? fill : white;
          return i < offset || i >= offset + lit ? white : i < offset + top ? fill : orange;
        }}/>
      </g>
    </g>
    <text x="269" y="318" fontSize="28" fill={main}>{step ? '平均分成 ' + bottom + ' 份' : '一个整体'}</text>
    <Written x={638} y={151} top={last ? lit : undefined} bottom={step ? bottom : undefined}/>
    <text x={638} y="56" fontSize="27">{step < 2 ? '数一数' : text + '几份'}</text>
    {step > 1 && mode !== 'read' && <text x={638} y="286" fontSize="29" fill={main}>{top} {gave ? '−' : '+'} {other} = {last ? lit : '？'}</text>}
    {view === 'clock' && step > 1 && <text x="638" y="273" fontSize="29">{top} 个 5 分钟</text>}
  </g>;
}
