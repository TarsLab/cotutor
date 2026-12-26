/**
 * 倍的实物图和线段图。两行共用起点与比例。求一份先平分长条再取出一段，
 * 比多少只对齐两端中相同的部分。份数、数值与单位分别显示。
 */
import { ratioFacts, type RatioTool } from '../../schema/book-explore-ratio.ts';
import { sea, ink, clay, mist, sand, steps, mix, at, progress } from './book-explore-shapes.ts';

type Shape = NonNullable<RatioTool['dots']>[number];
function Group({ n, length, shape }: { n: number; length: number; shape: Shape }) {
  if (n === 0) return null;
  const d = length / n, scale = Math.min(1, d / 45);
  const color = shape === 'yellow' ? '#ffcf34' : shape === 'blue' ? '#50a6e8' :
    shape === 'red' ? '#ee6059' : shape === 'green' ? '#6ac896' : mist;
  return <>{steps(n).map(i =>
    <g key={i} transform={at((i + .5) * d, 0) + ' scale(' + scale + ')'} stroke={ink} strokeWidth="1.6">
      {shape === 'triangle' ? <path d="M0-20L19 16H-19Z" fill="#ffab57"/>
        : shape === 'stick' ? <rect x="-5" y="-23" width="10" height="46" rx="4" fill="#67c6a5" transform="rotate(16)"/>
        : shape === 'square' ? <rect x="-17" y="-17" width="34" height="34" rx="3" fill="#ffc688"/>
        : <circle r="18" fill={color}/>}
    </g>)}</>;
}

export function Ratio({ tool, step, fraction }: { tool: RatioTool; step: number; fraction: number }) {
  const { part, make, subtract, each, times, total, result, extra, left, span, unit } = ratioFacts(tool);
  const [upper, lower] = tool.names;
  const cut = progress(step, fraction, part ? 1 : 2);
  const move = progress(step, fraction, part ? 2 : 1);
  const done = step === 3, visible = make && !done ? move && 1 + Math.floor(cut * (times - 1)) : times;
  const band = (w: number, fill: string, stroke: string, dashed = false) =>
    <rect x="2" width={Math.max(0, w - 4)} y="-28" height="56" rx="8"
      fill={fill} stroke={stroke} strokeWidth="2.5" strokeDasharray={dashed ? '7 5' : undefined}/>;
  const title = (name: string, y: number) => <text x={left - 18} y={y + 8} textAnchor="end" fill={ink}
    fontSize={Math.min(29, 132 / [...name].length)}>{name}</text>;
  const whole = total + tool.unit;
  const topText = (part && !done ? '？' : each) + (tool.firstUnit ?? tool.unit);
  const bottomText = make && !done ? times + ' 份' + (extra ? ' 另加 ' + extra + tool.unit : '') : whole;
  const first = tool.dots?.[0], second = tool.dots?.[1];
  const blocks = subtract ? 0 : Math.min(times, Math.max(0, Math.floor(cut * times), +(!part && !!move)));
  const tail = subtract ? span - unit : span - unit * times;
  return <g fontWeight="550">
    {title(upper, 84)}
    {title(lower, 211)}
    <g transform={at(left, 84)}>
      {(!part || step >= 2) && <>
        {band(unit, step ? mist : '#f5faf9', sea, part && !done)}
        {first && <Group n={each} shape={first} length={unit}/>}
        <text x={unit / 2} y="-43" fill={sea} fontSize="27">{topText}</text>
      </>}
      {part && step < 2 && <text x="26" y="10" fontSize="35" fill={sea}>？</text>}
    </g>
    <g transform={at(left, 211)}>
      <text x={span / 2} y="-46" fill={ink} fontSize="27">{bottomText}</text>
      {band(span, '#f6f8fa', part && step ? sea : '#8ba9b6', make || !!blocks)}
      {subtract && !!move && band(unit, mist, sea)}
      {(subtract || extra > 0) && cut > 0 && <g transform={at(span - tail, 0)}>
        {band(tail, sand, clay)}
        <text x={tail / 2} y="67" fill={clay} fontSize="26">{subtract ? (done ? result : '？') : extra}{tool.unit}</text>
      </g>}
      {steps(blocks).map(i => <g key={i} transform={at(i * unit, 0)}>
        {band(unit, i % 2 ? '#c5e8f4' : mist, sea)}
        <text x={unit / 2} y="67" fill={ink} fontSize="25">{i + 1}</text>
      </g>)}
      {second && <Group n={make ? visible * each : total} shape={second} length={make ? visible * unit : span}/>}
      {cut > 0 && cut < 1 && <path d={'M' + cut * span + ' -33v69'} stroke={clay} strokeWidth="4"/>}
    </g>
    {move > 0 && move < 1 && <g transform={at(left, mix(part ? 211 : 84, part ? 84 : 211, move))} opacity=".82">
      {band(unit, sand, clay)}
    </g>}
    {done && <text x="400" y="329" fontSize="28" fill={sea}>
      {subtract ? '相差 ' + result + tool.unit : extra ? times + ' 个 ' + each + ' 再加 ' + extra :
        part ? whole + ' 平均分成 ' + times + ' 份，每份 ' + topText :
        make ? '每份 ' + each + tool.unit + '，' + times + ' 份一共 ' + whole :
        total + ' 里面有 ' + times + ' 个 ' + each}
    </text>}
  </g>;
}
