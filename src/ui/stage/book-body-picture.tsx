/**
 * 身体尺的正面图、脚步图和头长图。手势和图中的指示线共用两端。
 * 头长图的人物从同一条底线起，每个头占一格，只供读这张图。
 */
import { endpoints, headBottom, headGap, headX, headY,
  type BodyItem, type BodyName, type BodyView } from '../../schema/book-body-points.ts';
import { ink, range, red, teal } from '../../schema/book-distance-board.ts';
import { BodyScene } from './book-body-scenes.tsx';

const skin = '#ffd5a3', edge = '#b86d40', navy = '#37597d';
function Palm() {
  return <g fill={skin} stroke={edge} strokeWidth="3" strokeLinejoin="round">
    <path d="M342 321L342 287Q302 254 300 199V132C300 108 336 108 336 132V78C336 47 376 47 376 78V49
      C376 15 432 15 432 49V84C432 49 480 49 480 84L486 200L533 146Q550 126 566 142Q577 158 558 180
      L500 255Q488 275 460 291V321"/>
    <path d="M336 132V179M376 78V172M432 84V168M342 295H460M486 200Q449 214 432 255M325 192Q361 174 411 198"
      fill="none" strokeLinecap="round"/>
  </g>;
}

function Arm() {
  return <g stroke={edge} strokeWidth="3">
    <path d="M684 263L585 188L338 169Q293 193 253 186L196 182Q176 175 199 167L155 162Q130 157 152 147
      Q130 147 130 135Q130 123 155 123Q134 107 156 104L240 103L207 82Q189 66 218 64L295 99L331 102L567 81
      Q633 67 656 119L734 222Z" fill={skin}/>
    <path d="M331 102L338 169M155 123L222 120M152 147L226 144M199 167L228 166" fill="none"/>
    <path d="M669 143L624 221L705 297L768 247Z" fill="#6aaad9" stroke={ink}/>
  </g>;
}

function Child({ arms }: { arms: boolean }) {
  return <g stroke={ink} strokeWidth="3" strokeLinejoin="round">
    {[-1, 1].map(k => <g key={k} transform={'translate(400 0) scale(' + k + ' 1)'}>
      <path d="M4 293L6 182H47L41 294Z" fill={navy}/>
      <path d="M6 289H44L59 299Q68 308 54 308H6Z" fill="#ee9350"/>
      {arms ? <>
        <path d="M79 136H248L268 122Q278 120 274 131L304 129Q312 134 303 138L316 139Q323 142 316 146
          Q330 153 316 156L308 157Q312 165 300 166H83Z" fill={skin}/>
        <path d="M45 117L121 125L122 176L36 171Z" fill={teal}/>
      </> : <>
        <path d="M54 145L67 221Q64 245 80 236Q94 231 88 211L80 139Z" fill={skin}/>
        <path d="M42 104Q72 109 74 123L85 162L47 169Z" fill={teal}/>
      </>}
    </g>)}
    <path d="M334 112Q400 89 466 112L448 198H352Z" fill="#278c82"/>
    <path d="M378 89V106Q399 127 422 106V89Z" fill={skin}/>
    <ellipse cx="400" cy="63" rx="39" ry="38" fill={skin}/>
    <path d="M361 67C349 5 447 17 439 67Q430 62 426 46Q401 64 380 54L385 46Q371 61 361 67Z" fill="#4b3d3d"/>
    <path d="M384 66V70M416 66V70M392 82Q400 89 408 82" fill="none" strokeLinecap="round"/>
  </g>;
}

// 两种步幅都以朝左的鞋尖为起点。古步图用第三只虚线鞋记下迈步前的位置。
function Shoes({ old }: { old: boolean }) {
  const shoes = old ? [140, 400, 660] : [176, 558];
  return <g fill={navy} stroke={ink} strokeWidth="3">
    {shoes.map((x, i) => <g key={x} transform={'translate(' + x + ' 228)'} opacity={i === 2 ? .38 : 1}>
      {i !== 2 && <path d={i ? 'M56-64L-77-189H3L135-86L126-28Z' : 'M57-39L123-189H204L115-30Z'}
        fill={old ? '#9d8882' : '#6a92bd'}/>}
      <path d="M0 0Q0-25 32-29L54-59Q88-38 125-51L130 0Z" fill={old ? '#524741' : '#e09e41'}/>
      <path d="M0 0H130M57-52L79-32M49-42L68-27" fill="none" strokeWidth="6" stroke="white"/>
      <path d="M0-8V22" stroke={red}/>
    </g>)}
  </g>;
}

function Figure({ view }: { view: BodyView }) {
  switch (view) {
    case '指': case '手': case '手掌宽': return <Palm/>;
    case '肘': return <Arm/>;
    case '拃': return <g fill={skin} stroke={edge} strokeWidth="4" strokeLinejoin="round">
      <path d="M346 26L324 126L243 181L169 207Q145 215 155 240Q174 252 213 233L305 207L368 185L450 186L586 238
        Q620 250 645 240C655 222 640 205 617 202L524 156L443 95L452 26"/>
      <path d="M336 177Q331 222 362 207Q379 225 395 207Q420 222 429 198L450 186Q507 221 554 209L482 159"
        strokeLinecap="round"/>
      <path d="M362 207L367 192M395 207L401 190M450 186L484 185M326 130L360 160" fill="none"/>
    </g>;
    case '脚': return <path d="M458 32L436 117Q419 163 326 176L209 199Q183 199 183 229Q187 257 262 252
      Q349 268 415 248Q490 231 540 254Q614 267 614 229Q622 207 590 151L577 32"
      stroke={edge} strokeWidth="4" fill={skin}/>;
    case '步': case '古步': return <Shoes old={view === '古步'}/>;
    case '庹': return <Child arms/>;
    default: return <Child arms={false}/>;
  }
}

type MarkedView = keyof typeof endpoints;
function Measurement({ view }: { view: MarkedView }) {
  const [a, b] = endpoints[view];
  const guide = view === '身高' ? 'M400 25H579M303 308H579' :
    view === '手' ? 'M329 24H462M329 295H462' :
    view === '肩宽' ? 'M334 85V136M466 85V136' : '';
  return <>
    <Figure view={view}/>
    {guide && <path d={guide} stroke={ink} strokeWidth="3" fill="none" strokeDasharray="6 4"/>}
    <path d={'M' + a + 'L' + b} stroke={red} strokeWidth="4" strokeDasharray="8 6"/>
    {[a, b].map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="8" fill="#fff2cd" stroke={red} strokeWidth="4"/>)}
  </>;
}
export const BodyUnit = ({ kind }: { kind: BodyName }) => <Measurement view={kind}/>;

export function HeadChart({ focus, heights }: { focus?: number; heights: number[] }) {
  return <>
    {range(9).map(n => <path key={n} d={'M24 ' + headY(n) + 'H776'} stroke={ink} strokeWidth={n ? 1.6 : 3} opacity={n ? .42 : 1}/>)}
    {heights.map((n, index) => {
      const h = (n - 1) * headGap, start = headY(n);
      return <g key={index} transform={'translate(' + headX(index) + ' ' + start + ')'} opacity={focus === undefined || focus === index ? 1 : .45}>
        <g transform={'translate(0 ' + headGap + ') scale(1 ' + h / 100 + ')'}>
          <path d="M-19 42H19L16 100H4L0 56L-4 100H-16Z" fill="#87acc7" stroke={ink} strokeWidth="1.4"/>
          <path d="M-17 5L-31 20L-38 48Q-37 54-30 50L-13 22M17 5L31 20L38 48Q37 54 30 50L13 22"
            fill={skin} stroke={ink} strokeWidth="1.4"/>
          <path d="M-9 0L-23 6L-31 19L-19 24L-17 44H17L19 24L31 19L23 6L9 0Z" fill="#68b9a9" stroke={ink} strokeWidth="1.4"/>
        </g>
        <rect x="-14" width="28" height={headGap} rx="13" fill={skin} stroke={ink} strokeWidth="1.6"/>
        <path d="M-13 12Q-14 0 0 0T14 12L7 6L0 10L-3 7Z" fill={ink}/>
        <path d="M-6 15V18M6 15V18M-4 24Q0 27 4 24" fill="none" stroke={ink} strokeWidth="2"/>
      </g>;
    })}
    {focus !== undefined && <path d={'M' + (headX(focus) - 39) + ' ' + (headBottom + 10) + 'h78'} stroke={red} strokeWidth="6"/>}
  </>;
}

type Props = { item: BodyItem; progress: (n:number) => number };
export function BodyDrawing({ item, progress }: Props) {
  const { view, x, y, scale, focus } = item;
  return <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
    {view === '头长图' ? <HeadChart focus={focus} heights={item.heights}/> : view in endpoints ? <Measurement view={view as MarkedView}/>
      : view === '古步' || view === '站姿' ? <Figure view={view}/> : <BodyScene {...item} progress={progress} figure={<Figure view={view}/>}/>}
  </g>;
}
