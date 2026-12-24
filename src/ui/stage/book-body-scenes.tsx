/**
 * 身体尺的生活情境。腰围、头围和树围都沿着一周回到记号。
 * 弯路上只留下随路拐弯的脚印，不能让两端间的直线冒充路程。
 */
import type { ReactNode } from 'react';
import { type BodyItem, type BodyView, loopFar, loopStart } from '../../schema/book-body-points.ts';
import { ink, range, red, teal } from '../../schema/book-distance-board.ts';

type Progress = (index: number) => number;
function Round({ view, progress, figure }: { view: BodyView; progress: Progress; figure: ReactNode }) {
  const tree = view === '树干', head = view === '头围';
  const y = head ? 43 : 187, r = head ? 41 : 50;
  const [x, mid] = loopStart, end = loopFar[0];
  return <>
    {tree ? <g stroke={ink} strokeWidth="3">
      <path d="M133 302Q197 271 178 72H266Q248 268 313 302Z" fill="#c69360"/>
      <path d="M204 258L215 114M234 124L244 270" stroke="#905f39"/>
      <path d="M195 38Q231 1 271 40Q332 39 320 78Q357 114 299 133Q235 156 216 118Q152 160 118 118Q86 84 147 64Q155 30 195 38"
        fill="#7eb751"/>
      <ellipse cx="219" cy="208" rx="46" ry="16" fill="none" stroke={red} strokeWidth="7"/>
    </g> : <g transform="translate(-185 0)">
      {figure}
      <path d={'M' + (400 - r) + ' ' + y + 'a' + r + ' 13 0 0 0 ' + (2 * r) + ' 0'} fill="none" stroke="#ffbf4c" strokeWidth="12"/>
    </g>}
    <path d={'M' + (tree ? 266 : 215 + r) + ' ' + (tree ? 208 : y) + 'L' + (x - 20) + ' ' + mid}
      stroke={ink} strokeDasharray="8 7" strokeWidth="2.4"/>
    <ellipse cx="578" cy={mid} rx="155" ry="97" fill={tree ? '#f8e1b7' : '#ffeac9'} stroke={ink} strokeWidth="2.5"/>
    {tree && [64, 94, 121].map(r => <ellipse key={r} cx="578" cy={mid} rx={r} ry={r * .58} fill="none" stroke="#c99255" strokeWidth="3"/>)}
    {[0, 1].map(j => <path key={j} d={'M' + (j ? end : x) + ' ' + mid + 'a155 97 0 0 1 ' + (j ? -310 : 310) + ' 0'}
      pathLength={1} fill="none" stroke={teal} strokeWidth="15" strokeDasharray="1 1" strokeDashoffset={1 - progress(j)}/>)}
    <circle cx={x} cy={mid} r="12" fill="#fff" stroke={red} strokeWidth="6"/>
    <text x="577" y="323" fontSize="31" fill={ink}>{progress(1) === 1 ? '回到起点' : '从记号出发'}</text>
  </>;
}

function Road({ progress }: { progress: Progress }) {
  const d = 'M85 241 C195 245 243 78 400 78 S555 253 713 238';
  const footprints = [[87, 240, -10], [151, 217, -32], [205, 178, -40], [259, 130, -34], [335, 93, -21], [400, 77, 0],
    [469, 94, 31], [528, 143, 46], [579, 197, 38], [641, 227, 18], [713, 238, 0]];
  const passed = Math.floor(3 * progress(0) + 2 * progress(1) + 2 * progress(2) + 3 * progress(3));
  return <>
    <rect x="20" y="11" width="760" height="316" fill="#e3f2d8" rx="35"/>
    <path d={d} fill="none" stroke="#a2aeb6" strokeLinecap="round" strokeWidth="96"/>
    <path d={d} fill="none" stroke="white" strokeWidth="4" strokeDasharray="18 14"/>
    {footprints.slice(0, passed + 1).map(([x, y, angle], j) => <g key={x}
      transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ') translate(0 ' + (j % 2 ? 9 : -9) + ')'} fill={teal}>
      <ellipse cx="6" rx="14" ry="9"/><ellipse cx="-12" rx="7" ry="7"/>
    </g>)}
  </>;
}

export function BodyScene(props: BodyItem & { progress: Progress; figure: ReactNode }) {
  switch (props.view) {
    case '弯路': return <Road progress={props.progress}/>;
    case '树干': case '腰围': case '头围': return <Round {...props}/>;
    case '衣裤': return <g stroke={ink} strokeWidth="4">
      <path d="M104 269V126L73 145L33 88L118 33H152Q178 95 204 33H238L316 89L283 145L244 126V269Z" fill="#76c6b9"/>
      <path d="M495 48H680L701 291H616L588 135L557 291H472Z" fill="#6084ae"/>
      <path d="M493 72H681M152 33Q178 95 204 33" fill="none" stroke="white" strokeWidth="6"/>
    </g>;
    case '上衣': return <g stroke={ink} strokeWidth="4">
      <path d="M100 188H700V218Q606 271 700 317H100Z" fill="#8cc4cb"/>
      <path d="M492 189L531 280L435 316" fill="none" stroke={teal}/>
      <path d="M115 189V317" stroke="white" strokeWidth="6"/>
    </g>;
    case '电视': return <g stroke={ink} strokeWidth="5">
      <rect x="100" y="180" width="600" height="125" rx="12" fill="#d6e9ef"/>
      <path d="M363 289H440M400 303V328M320 328H480" fill="none"/>
    </g>;
    case '锥桶': {
      const n = props.steps * 2;
      return <>
        {range(3).map(j => <g key={j} transform={'translate(' + (100 + j * 300) + ' 150)'} stroke={ink} strokeWidth="3">
          <path d="M-42-4L-10-106H10L42-4Z" fill="#f28746"/><rect x="-60" y="-8" width="120" height="14" fill="#e17439"/>
          <path d="M-19-72H19L24-52H-24Z" stroke="none" fill="white"/>
        </g>)}
        {range(n + 1).map(j => <ellipse key={j} cx={100 + j * 600 / n} cy={j % 2 ? 247 : 209} fill="#84b3a7" rx="33" ry="15"/>)}
      </>;
    }
    case '福字': return <>
      <rect x="82" y="18" width="636" height="304" rx="16" fill="#e0f3fd" stroke={ink} strokeWidth="8"/>
      <path d="M400 28L542 170L400 312L258 170Z" fill="#da3e39"/>
      <text x="400" y="213" fontSize="115" fill="#ffdf8d" fontWeight="bold">福</text>
    </>;
  }
}
