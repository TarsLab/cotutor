/**
 * 跟学用的图尺。量线段时零刻度随手指贴上左端，比较长短时两件文具与尺保持对齐。
 * 身高和旗杆另画示意图，旁边的参照物跟着同一比例改变大小。
 */
import { comparisons } from '../../schema/book-practice-combinations.ts';
import { cmX, rulerHome, rulerLine, unitIllustration } from '../../schema/book-length-steps.ts';
import { measureReference } from '../../schema/book-practice-lines.ts';
import { demoUnits } from '../../schema/book-practice.ts';
import type { PracticeMaterial, PracticeData } from '../../schema/book-practice-source.ts';

type Progress = { demo?: string[]; index: number; step: number; fraction: number };
const ink = '#163e4b', green = '#08766d', warm = '#aa4b0d', mint = '#d5f3eb', honey = '#ffedc9';
const progress = (step: number, f: number, s: number) => step > s ? 1 : step < s ? 0 : Math.max(f, 0);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

function Ruler({ y, marks = [] }: { y: number; marks?: number[] }) {
  return <g transform={'translate(0 ' + y + ')'}>
    <rect x={cmX(0) - 31} width={cmX(10) - cmX(0) + 61} height="89" rx="5" fill="#e8f5fb" stroke="#608698" strokeWidth="2"/>
    <text x="32" y="62" fontSize="27" fill={ink}>厘米</text>
    {range(101).map(i => <path key={i} d={'M' + cmX(i / 10) + ' 0v' + (i % 10 === 0 ? 32 : i % 5 === 0 ? 22 : 12)}
      stroke="#315971" strokeWidth={i % 10 === 0 ? 3 : 1.3}/>)}
    {range(11).map(i => <g key={i}>
      {marks.includes(i) && <rect x={cmX(i) - 25} y="35" width="50" height="48" fill={honey} rx="12"/>}
      <text x={cmX(i)} y="71" fontSize="35" fill={marks.includes(i) ? warm : ink}>{i}</text>
    </g>)}
  </g>;
}

function Comparison({ index, step, fraction, material }:
  Progress & { material: PracticeMaterial['compareLengths'] }) {
  const { pencilCm, knifeCm, words } = material, { measure } = comparisons(material)[index];
  const p = cmX(pencilCm), k = cmX(knifeCm), x = cmX(0);
  const pencil = !measure || step > 0, knife = !measure || step > 1;
  const gap = progress(step, fraction, measure ? 2 : 0);
  const marks = [0, ...(pencil ? [pencilCm] : []), ...(knife ? [knifeCm] : [])];
  return <>
    <Ruler y={219} marks={marks}/>
    <g stroke={green} strokeWidth="3" strokeDasharray="7 5">
      <path d={'M' + x + ' 12V219'}/>
      {pencil && <path d={'M' + p + ' 23V219'}/>}
      {knife && <path d={'M' + k + ' 99V219'}/>}
    </g>
    {words.icon === 'stationery' ? <>
      <g stroke="#874716" strokeWidth="2" strokeLinejoin="round">
        <path d={'M' + x + ' 32H' + (p - 69) + 'L' + p + ' 49L' + (p - 69) + ' 66H' + x + 'Z'} fill="#ffe2b7"/>
        <rect x={x} y="32" width={p - 69 - x} height="34" fill="#ee965e"/>
        <rect x={x} y="43" width={p - 69 - x} height="12" fill="#ffe8bb"/>
        <path d={'M' + p + ' 49l-20 -5v10Z'} fill={ink}/>
      </g>
      <rect x={x} y="106" width={k - x} height="48" fill="#64c8c7" stroke="#276b74" strokeWidth="2"/>
      <path d={'M' + x + ' 153h73a15 12 0 0 1 30 0Z'} fill="#78979a"/>
      <circle cx={k - 27} cy="130" r="10" fill="white" stroke="#276b74" strokeWidth="2"/>
    </> : <>
      {[p, k].map((end, i) => <g key={i} transform={'translate(' + x + ' ' + (i ? 130 : 49) + ')'}>
        <rect width={end - x} y="-22" height="44" fill={i ? mint : honey}/>
        <text x={(end - x) / 2} y="8" fill={ink} fontSize="24">{words.items[i]}</text>
      </g>)}
    </>}
    {measure && step < 2 && fraction >= 0 && <path
      d={'M' + x + ' ' + (step === 0 ? 49 : 130) + 'h' + ((step === 0 ? p : k) - x) * fraction}
      stroke={green} strokeWidth="8" strokeLinecap="round"/>}
    <g fill={ink} fontSize="36">
      {pencil && <text x="675" y="61">{pencilCm} 厘米</text>}
      {knife && <text x="675" y="142">{knifeCm} 厘米</text>}
    </g>
    {marks.map(n => <circle key={n} cx={cmX(n)} cy="219" r="7" fill={green}/>)}
    {gap > 0 && <>
      <rect x={k} y="161" width={(p - k) * gap} height="55" fill={honey}/>
      <path d={'M' + k + ' 183h' + (p - k) * gap} stroke={warm} strokeWidth="6" strokeLinecap="round"/>
      {gap === 1 && <text x="675" y="200" fill={warm} fontSize="36">差 {pencilCm - knifeCm} 厘米</text>}
    </>}
  </>;
}

function Segment({ index, step, fraction, material }:
  Progress & { material: PracticeMaterial['measure'] }) {
  const n = material.segments[index], example = measureReference(material, index);
  const y = rulerHome + (rulerLine - rulerHome) * progress(step, fraction, 1);
  const end = progress(step, fraction, 2) * n;
  const marks = end ? [0, Math.round(end)] : [0];
  const segment = (top: number, length: number, color: string) =>
    <path d={'M' + cmX(0) + ' ' + top + 'H' + cmX(length) + 'm0 -9v18M' + cmX(0) + ' ' + (top - 9) + 'v18'}
      fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"/>;
  return <>
    {segment(39, example, green)}
    <text x={example > 8 ? cmX(example / 2) : cmX(example) + 87} y={example > 8 ? 88 : 50}
      fill={green} fontSize="35">{example} 厘米</text>
    {step > 0 && <Ruler y={y} marks={marks}/>}
    {segment(rulerLine, n, ink)}
    {!step && fraction > 0 && segment(rulerLine, n * fraction, green)}
    {end > 0 && range(Math.ceil(end)).map(i => <path key={i} stroke={i % 2 ? green : warm} strokeWidth="9"
      d={'M' + cmX(i) + ' ' + rulerLine + 'H' + cmX(Math.min(i + 1, end))}/>)}
    {step > 2 && <text x="400" y="301" fontSize="44" fill={warm}>{n} 大格，长 {n} 厘米</text>}
  </>;
}

function Child() {
  return <g>
    <path d="M-18 2V-95M18 2V-95" stroke="#354d75" strokeWidth="27"/>
    <path d="M-32 -76L-43 -137L-26 -183H26L43 -137L32 -76Z" fill="#2ba7a0"/>
    <path d="M-27 -165L-56 -92M27 -165L56 -92" stroke="#f5b88c" strokeWidth="18" strokeLinecap="round"/>
    <path d="M-26 -183L-49 -142M26 -183L49 -142" stroke="#2ba7a0" strokeWidth="25"/>
    <circle cy="-213" r="38" fill="#ffd5a6"/>
    <path d="M-38 -208Q-47 -259 0 -258Q45 -258 38 -205L18 -234Q-18 -208 -38 -208" fill="#344251"/>
    <g fill={ink}><circle cx="-13" cy="-210" r="3.7"/><circle cx="13" cy="-210" r="3.7"/></g>
    <path d="M-8 -195Q0 -188 8 -195" fill="none" stroke="#a33c34" strokeWidth="3" strokeLinecap="round"/>
  </g>;
}

function Palm() {
  return <g fill="#ffdaae" stroke="#bf7950" strokeWidth="4" strokeLinejoin="round">
    <path d="M162 307V280Q133 253 133 201V102C133 79 174 79 174 102V54C174 28 218 28 218 54V35C218 11 263 11 263 35V51C263 27 307 29 307 51L319 187L350 143Q372 119 392 144Q398 153 382 181L292 280V307"/>
    <path d="M174 101L179 165M218 54L223 153M263 51L270 148" strokeLinecap="round"/>
  </g>;
}

function Footsteps() {
  return <g>
    {[102, 380].map((x, i) => <g key={i} transform={'translate(' + x + ' ' + (i ? 159 : 75) + ') scale(1 ' + (i ? 1 : -1) + ')'}>
      <path d="M0 -14Q0 -31 33 -30H50V28H32Q0 28 0 14Z" fill="#196977"/>
      <path d="M64 -29C96 -34 140 -52 152 -2C158 45 99 46 64 29Z" fill="#47aaa8"/>
      <path d="M92 -24L109 -1L92 25M114 -26L131 -1L114 25" stroke="#a3ded1" fill="none" strokeWidth="6"/>
    </g>)}
    <path d="M102 106V267M380 189V267" stroke={ink} strokeWidth="3" strokeDasharray="8 6"/>
  </g>;
}

function Pole() {
  return <g>
    <path d="M287 303V30" stroke="#8fa8b1" strokeWidth="9"/>
    <circle cx="287" cy="24" r="10" fill="#f6b83c"/>
    <path d="M282 33H156L181 68L156 103H282Z" fill="#df4e3c"/>
    <path d="M254 303H319" stroke={ink} strokeWidth="13" strokeLinecap="round"/>
    <g transform="translate(173 302) scale(.105)"><Child/></g>
    <path d="M60 310H396" stroke={green} strokeWidth="4"/>
  </g>;
}

function Units({ index, step, fraction, demo, material }:
  Progress & { material: PracticeMaterial['lengthUnits'] }) {
  const t = progress(step, fraction, 0), [label, amount] = material.scenes[index];
  const units = demoUnits(demo), unit = units.at(-1);
  const { icon, part, size, action } = unitIllustration(material, index), [x, y] = action.from;
  const [ex, ey] = action.gesture === 'tap' ? [350, 42] : action.to;
  return <>
    {icon === 'line' ? <>
      <path d={'M' + x + ' ' + y + 'L' + ex + ' ' + ey} stroke={green} strokeWidth="12" strokeLinecap="round"/>
      <circle cx={x} cy={y} r="11" fill={green}/><circle cx={ex} cy={ey} r="11" fill={green}/>
    </> : icon === 'child' ? <>
      <g transform="translate(220 300)"><Child/></g>
      <path d={size === 2 ? 'M85 302H391M220 42H385M295 102H385' : 'M85 302H391M220 42H385'}
        stroke="#739499" strokeWidth="3" strokeDasharray="7 4"/>
    </> : icon === 'palm' ? <Palm/> : icon === 'step' ? <Footsteps/> : <Pole/>}
    {!!part && <>
        <path d="M350 302V102" stroke={green} strokeWidth="9"/>
        <path d="M350 102V42" stroke={warm} strokeWidth="9"/>
        <text x="405" y="221" fill={green}>{material.scenes[index - 1][1]} {units[0] ?? '（ ）'}</text>
    </>}
    {action.gesture !== 'tap' && <>
      <path d={'M' + x + ' ' + y + 'L' + ex + ' ' + ey} stroke="#a4b9bf" strokeWidth="7" strokeLinecap="round"/>
      {t > 0 && <path d={'M' + x + ' ' + y + 'L' + (x + (ex - x) * t) + ' ' + (y + (ey - y) * t)}
        stroke={green} strokeWidth="10" strokeLinecap="round"/>}
    </>}
    <g transform={'translate(' + (icon === 'step' ? 665 : 591) + ' 163)'}>
      <rect x="-119" y="-97" width="238" height="194" rx="29" fill={step ? mint : honey}/>
      <text fill={ink} y="-31" fontSize="36">{label}</text>
      <text y="52" fontSize="51" fill={step ? green : warm}>{amount} {step && unit ? unit : '（ ）'}</text>
    </g>
  </>;
}

export function LengthIllustration(props: Progress & PracticeData) {
  if (props.task === 'measure') return <Segment {...props}/>;
  if (props.task === 'compareLengths') return <Comparison {...props}/>;
  if (props.task === 'lengthUnits') return <Units {...props}/>;
  return null;
}
