/**
 * 把三条跳格图和下面的七空排在同一张纸上。图中只印原题给出的刻度。
 * 双排荷叶沿用单排的手势、换线、橡皮擦与交卷，连线端点按朝向选花的上沿或下沿。
 */
import type { TrackPlan } from '../../schema/book-activity.ts';
import { comparisons, measures, runners } from '../../schema/book-track-steps.ts';
import { LotusLinks, PaperCrop, type LotusLayout, type LotusProps, type PaperImage } from './lesson-paper-tools.tsx';
import './book-track-paper.css';

const pond: LotusLayout = {
  flowers: 3,
  hit(x, y) {
    const column = Math.min(5, Math.max(0, Math.floor(x * 6)));
    if (y < .26 || y > .74) return column + (y > .5 ? 6 : 0);
    if (y > .32 && y < .68 && x >= .125 && x < .875) return 12 + Math.round((x - .25) * 4);
  },
  box(i) {
    if (i >= 12) {
      const x = 357 + (i - 12) * 160;
      return [x - 62, 194, x + 62, 262];
    }
    const x = 228 + i % 6 * 120.5, y = i < 6 ? 119 : 331;
    return [x - 60, y - 16, x + 60, y + 16];
  },
  point(i, other) {
    if (i < 12) {
      const y = other === undefined ? 100 : 158;
      return [(i % 6 + .5) * 1000 / 6, i < 6 ? y : 1000 - y];
    }
    const x = (i - 11) * 250;
    return other === undefined ? [x, 500] : [x + (other % 6 - 2.5) * 12, other < 6 ? 441 : 571];
  },
};

type Field = (group: number, i: number) => React.ReactNode;
type Box = [number, number, number, number];
const animals: { box: Box; exclude?: Box }[] = [
  { box: [168, 478, 251, 529], exclude: [168, 478, 210, 489] },
  { box: [167, 534, 230, 597] },
  { box: [121, 608, 288, 683], exclude: [252, 644, 288, 683] },
];
const marks = Array.from({ length: 21 }, (_, i) => i);

function Axis({ row, field, image }: { row: number; field: Field; image: PaperImage }) {
  const { name, stride, color } = runners[row];
  return <div className="bk-track-axis">
    <div><PaperCrop {...image} label={name} {...animals[row]}/><span>{name}</span></div>
    <div>
      <svg viewBox="0 0 840 48" aria-hidden="true">
        <path d="M20 45H836l-7 -4m7 4l-7 3" fill="none" stroke="#345261" strokeWidth="1.7"/>
        {marks.map(n => <path key={n} d={`M${20 + n * 40} 37v8`} stroke="#345261" strokeWidth="1.6"/>)}
        {Array.from({ length: 18 / stride }, (_, i) => {
          const x = 20 + i * 40 * stride, w = stride * 40;
          return <path key={i} d={`M${x} 39 q${w / 2} -57 ${w} 0l-10 -1m10 1l-6 -9`}
            stroke={color} fill="none" strokeWidth="2.2"/>;
        })}
      </svg>
      <div className="bk-track-marks">{marks.map(n => {
        const blank = n >= 6 && n <= 18 && n % stride === 0;
        return <span key={n} data-join={row < 2 && [6, 9, 18].includes(n) || undefined}>
          {blank ? field(row, n / stride - (row ? 1 : 2)) : n}
        </span>;
      })}</div>
    </div>
  </div>;
}

export function TrackPaper({ plan, field, ...props }: LotusProps & { plan: TrackPlan; field: Field }) {
  if (plan.layout === 'lotus') return <LotusLinks {...props} key={String(props.pencil.erasing)} layout={pond}/>;
  const gap = (g: number, i: number) => <span className="bk-lesson-gap">（{field(g, i)}）</span>;
  return <div className="bk-tracks">
    {runners.map((_, i) => <Axis key={i} row={i} field={field} image={props.image}/>)}
    <div className="bk-track-compare">
      <div>{comparisons.map(({ first, end, row }, i) => <div key={i}>
        {runners[first].name}跳{end / runners[first].stride === 1 ? '一' : ' 2 '}次相当于{runners[row].name}跳{gap(3, i)}次。
      </div>)}</div>
      <div>{measures.map(({ row, end }, i) => <div key={i}>
        {end} 里面有{gap(4, i)}个 {runners[row].stride}。
      </div>)}</div>
    </div>
  </div>;
}
