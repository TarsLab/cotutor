/**
 * 练一练的点阵、圆片、等分和算式卡。演示每个手势当前走到哪里，
 * 已完成的步骤只由题目和帧序号还原，翻回旧板书时不读孩子的答卷。
 */
import type { Material } from '../../schema/book-exercise-material.ts';
import { discCount, reviewCards, reviewParts } from '../../schema/book-review.ts';
import {
  factLayout, cardOrder, cardValues, cardX, cutLines, cutPoint, discX, type ReviewPicture,
} from '../../schema/book-review-steps.ts';
import { ReviewStory } from './book-review-story.tsx';

const ink = '#173e4b', green = '#08766d', mint = '#d7f2e8', warm = '#b14d0d', honey = '#ffedc9';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
type Progress = { index: number; step: number; fraction: number };

function Facts({ index, step, fraction, material }: Progress & { material: Material['facts'] }) {
  const { cols, rows } = material, { point, lines, dx, dy } = factLayout(material);
  const vertical = index === 1, rowsGiven = index === 3;
  const size = vertical ? rows : cols, length = vertical ? cols : rows;
  const lit = (n: number) => fraction < 0 ? 0 : 1 + Math.round(fraction * (n - 1));
  const first = (n: number) => step === 0 ? lit(n) : n;
  const second = (n: number) => step < 1 ? 0 : step === 1 ? lit(n) : n;
  const each = rowsGiven ? second(size) : first(size);
  const groups = rowsGiven ? first(length) : second(length);
  return <>
    {range(groups).map(i => <rect key={i} x={92 + (vertical ? i * dx : 0)} y={11 + (vertical ? 0 : i * dy)}
      width={vertical ? dx - 3 : (cols - 1) * dx + 39} height={vertical ? (rows - 1) * dy + 38 : dy - 2} rx="16" fill={i % 2 ? mint : honey}/>)}
    {range(cols * rows).map(i => {
      const r = Math.floor(i / cols), c = i % cols;
      const [x, y] = point(r, c);
      const [group, inner] = vertical ? [c, r] : [r, c];
      const active = rowsGiven ? !r && c < each : group < groups || group === 0 && inner < each;
      return <circle key={i} cx={x} cy={y} r="13" stroke={active ? green : '#9689b5'} strokeWidth="2"
        fill={active ? '#55bbab' : '#e9e3f4'}/>;
    })}
    {range(groups).map(i => <text key={i} x={vertical ? 112 + i * dx : 56} y={vertical ? 38 : 39 + i * dy}
      fill={green} fontSize="25" stroke="white" strokeWidth="4" paintOrder="stroke">{i + 1}</text>)}
    {rowsGiven && range(each).map(i => <text key={i} x={112 + i * dx} y="38" fill="white" fontSize="22">{i + 1}</text>)}
    {lines.slice(0, index + 1).map((line, i) => <g key={i} transform={at(587, 69 + i * 68)}>
      {i === index && <rect x="-157" y="-31" width="314" height="62" rx="18" fill={mint}/>}
      <text y="12" fill={i === index ? green : ink} fontSize="37">{i === index && step < 2 ? line.replace(/\d+$/, '□') : line}</text>
    </g>)}
  </>;
}

function Discs({ index, step, fraction, material }: Progress & { material: Material['discs'] }) {
  const { sets, layers, extra } = material, { each, total } = discCount(material);
  const t = step > 0 ? 1 : Math.max(0, fraction);
  const shift = index < 2 ? 0 : index === 2 ? t : 1 - t;
  const groups = index === 3 || step >= 2 ? sets : step === 1 && fraction >= 0 ? 1 + Math.round(fraction * (sets - 1)) : 0;
  const layer = step > 0 ? 3 : fraction < 0 ? 0 : 1 + Math.round(fraction * 2);
  return <>
    {range(sets).map(i => {
      const active = index < 2 ? i === index : i < groups;
      return <g key={i} transform={at(discX(i, sets), 0)} opacity={index < 2 && i > index ? .35 : 1}>
        {active && <rect x="-39" y="66" width="78" height="177" rx="18" fill={i % 2 ? '#e1f3d4' : '#ffead6'}/>}
        {layers.map((n, layer) => <g key={layer}>{range(n).map(j =>
          <circle key={j} cx={(j - (n - 1) / 2) * 36} cy={90 + layer * 64} r="17"
            fill={i % 2 ? '#abd77e' : '#ffa15c'} strokeWidth="2" stroke={i % 2 ? '#537e3d' : '#b45b20'}/>)}</g>)}
        {i === sets - 1 && range(extra).map(j => <circle key={j} cx="58" cy={218 - j * 48 + shift * 74}
          r="17" fill="#ffa15c" stroke="#b45b20" strokeWidth="2"/>)}
        {index >= 2 && active && <text fill={green} y="35" fontSize="28">{i + 1}</text>}
      </g>;
    })}
    {index < 2 && layer > 0 && <text x="394" y="311" fontSize="38" fill={green}>
      {layers.slice(0, layer).map((n, i) => ['上面', '中间', '下面'][i] + ' ' + n + ' 个').join('，')}
    </text>}
    {index >= 2 && groups === sets && <text x="394" y="311" fontSize="40" fill={ink}>
      {each} × {sets} = {each * sets}{index === 3 && <tspan fill={warm}>，{each * sets} + {step ? extra + ' = ' + total : '□'}</tspan>}
    </text>}
  </>;
}

function Partition({ index, step, fraction }: Progress) {
  const parts = reviewParts[index], lines = cutLines(parts), [x, y] = cutPoint(0, 0);
  const done = step >= lines.length || step + fraction === lines.length;
  const width = parts === 2 ? 220 : 110, height = parts === 8 ? 110 : 220;
  return <>
    {done && range(parts).map(i => {
      const row = Math.floor(i / 4), col = i % 4;
      return <g key={i} transform={at(x + col * width, y + row * height)}>
        <rect width={width} height={height} fill={(row + col) % 2 ? mint : honey}/>
        <text x={width / 2} y={height / 2 + 13} fill={ink} fontSize="37">{i + 1}</text>
      </g>;
    })}
    <rect x={x} y={y} width="440" height="220" stroke="#219acf" strokeWidth="3" fill="none"/>
    {lines.map(([[x, y], [a, b]], i) => {
      const t = step > i ? 1 : i === step ? Math.max(0, fraction) : 0;
      return <line key={i} x1={x} y1={y} x2={mix(x, a, t)} y2={mix(y, b, t)} stroke={green} strokeWidth="5"/>;
    })}
    {[0, 1, 2].flatMap(r => range(5).map(c => {
      const [cx, cy] = cutPoint(c, r);
      return r === 1 && c > 0 && c < 4 ? null : <circle key={r * 5 + c} cx={cx} cy={cy} r="7" fill="#168fc3"/>;
    }))}
    {!done || parts === 8 ? <g fill={ink} fontSize="36">
      <text x="650" y="148">平均分成</text><text x="650" y="211" fill={green}>{parts} 个</text>
    </g> : <g stroke={green} strokeWidth="3">
      <rect x="560" y="130" width="200" height="100" fill={mint}/>
      <path d="M560 180H760" />
      {parts === 4 && <path d="M660 130V230"/>}
      <text x="660" y="102" fill={ink} stroke="none" fontSize="28">也能这样分</text>
    </g>}
  </>;
}

function Card({ id, lit, result }: { id: number; lit: boolean; result: boolean }) {
  return <>
    <rect x="-45" y="-51" width="90" height="102" rx="12" fill={lit ? honey : mint}
      stroke={lit ? '#e79740' : '#86c7b9'} strokeWidth="2"/>
    <text y={result ? -9 : 10} fill={ink} fontSize="27">{reviewCards[id]}</text>
    {result && <text y="34" fill={lit ? warm : green} fontSize="34">{cardValues[id]}</text>}
  </>;
}

function Order({ index, step, fraction }: Progress) {
  const rank = index - reviewCards.length, now = rank < 0 ? index : cardOrder[rank];
  const t = step ? 1 : Math.max(0, fraction), moving = t > 0 && rank >= 0;
  return <>
    {reviewCards.map((_, i) => <g key={i} transform={at(cardX(i), 60)}>
      {rank > cardOrder.indexOf(i) || moving && i === now ?
        <rect x="-45" y="-51" width="90" height="102" rx="12" fill="#eff4f3"/> :
        <Card id={i} result={index > i || index === i && t > 0} lit={i === now}/>}
    </g>)}
    {rank < 0 ? <g fill={green} fontSize="50">
      <text x="400" y="243">{reviewCards[index]} = {step ? cardValues[index] : '□'}</text>
    </g> : <>
      {cardOrder.map((id, i) => <g key={id} transform={at(cardX(i), 247)}>
        <path d="M-43 56H43" stroke={i === rank ? green : '#67888b'} strokeWidth="3"/>
        {i > 0 && <text x="-56" y="7" fill={ink} fontSize="22">&lt;</text>}
        {i < rank && <Card id={id} result lit={false}/>}
      </g>)}
      {moving && <g transform={at(mix(cardX(now), cardX(rank), t), mix(60, 247, t))}><Card id={now} result lit/></g>}
    </>}
  </>;
}

export function ReviewIllustration({ picture, step, fraction }: { picture: ReviewPicture; step: number; fraction: number }) {
  const { task, index } = picture;
  const progress = { index, step, fraction };
  if (task === 'facts') return <Facts {...progress} material={picture.material}/>;
  if (task === 'discs') return <Discs {...progress} material={picture.material}/>;
  if (task === 'partition') return <Partition {...progress}/>;
  if (task === 'order') return <Order {...progress}/>;
  return <ReviewStory picture={picture} {...progress}/>;
}
