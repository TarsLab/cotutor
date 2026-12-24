/**
 * 原图练习的答卷按题型排版，分物、连线、翻卡和三图都按当前作答组取题图和空格。
 * 题图按讲解前的排法绘制，图上的自由圈画和括号里的手写答案分开保存。
 */
import type { IllustrationPlan } from '../../schema/book-illustration.ts';
import type { BookInk } from '../../schema/index.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { LotusLinks, PaperCrop, ShareObjects, type PaperImage } from './lesson-paper-tools.tsx';
import type { usePaperPen } from './paper-pen.ts';
import './book-page-pad.css';

type Field = (i: number) => React.ReactNode;
const figures = (['rows', 'slide', 'stair'] as const).map(mode => legacyGrid(mode).rows);
const labels = ['左图', '中图', '右图'];

function GridFigures({ marks, input: { down, move, end }, at, field }: {
  marks: string[]; input: ReturnType<typeof usePaperPen>; at(id: string): BookInk['ink']; field: Field;
}) {
  return <div className="bk-grid-columns">
    {figures.map((rows, i) => {
      const id = marks[i];
      const cols = Math.max(...rows.map(([x, count]) => x + count));
      return <div key={id}>
        <svg className="bk-grid-marks" data-cell={id} viewBox={'0 0 ' + cols * 100 + ' ' + rows.length * 100}
          style={{ width: 'min(' + cols * 9.5 + '%, ' + cols * 4.2 + 'vh)' }}
          role="img" aria-label={'在' + labels[i] + '上做记号'} onPointerDown={e => down(e, id)} onPointerMove={move}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
          {rows.map(([x, count], row) => Array.from({ length: count }, (_, col) => <rect key={row + '-' + col}
            x={(x + col) * 100} y={row * 100} width={100} height={100} fill="#ade8f1" stroke="#324f54" strokeWidth={5}/>))}
          {at(id).map((line, n) => <path key={n} d={'M' + line.join('L')} fill="none"
            stroke="#b74c1e" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round"/>)}
        </svg>
        <div className="bk-grid-answers">（{field(i)}）个</div>
      </div>;
    })}
  </div>;
}

type Row = { plan: IllustrationPlan; group: number; ids: string[]; field: Field };
export function IllustrationStem({ plan, ids, group, field, image, input, marks, layout, at, edit, onSave, pending, blocked }: Row & {
  image: PaperImage; input: ReturnType<typeof usePaperPen>; marks: string[]; layout: string;
  at(id: string): BookInk['ink']; edit(): void; onSave(id: string, strokes: BookInk['ink']): void;
  pending: boolean; blocked: boolean;
}) {
  const { pencil } = input;
  const share = { id: layout, marks: at(layout), image, blocked: blocked || pencil.erasing, onSave };
  switch (plan.task) {
    case 'apples': return group ? null :
      <ShareObjects {...share} item="apple" total={6} parts={2} sourcePicture={plan.pictures![1]!}/>;
    case 'circles': return group === 1 ? <ShareObjects {...share} item="counter" total={9} parts={3}/> : null;
    case 'grid': return <GridFigures marks={marks} input={input} at={at} field={field}/>;
    case 'links': return <LotusLinks picture={plan.pictures![0]!} key={String(pencil.erasing)}
      image={image} blocked={pending} edit={edit} pencil={pencil} ids={ids} at={at} onSave={onSave}/>;
    case 'cards': return <div className="bk-lesson-cards"><span>{plan.card[0]}</span><span>{plan.card[1]}</span></div>;
    case 'petals': {
      const [label, l, t, r, b] = plan.pictures![0]!;
      return <div className="bk-lesson-flower">
        <PaperCrop {...image} box={[l, t, r, b]} label={label} />
        {ids.map((key, i) => {
          const angle = (i + .5) * Math.PI * 2 / ids.length;
          return <div key={key} style={{ left: 50 + 43 * Math.sin(angle) + '%', top: 50 - 43 * Math.cos(angle) + '%' }}>
            {field(i)}
          </div>;
        })}
      </div>;
    }
    default: return null;
  }
}

// 一行先填答句，再写算式。答句的空在相邻两段文字之间，末三格留给除法。
const statements = {
  apples: [['每只应分', '个苹果。'], ['可以装', '袋。']],
  circles: [['24 里面有', '个 4。'], ['9 里面有 3 个', '。']],
  brushes: [['每', '支装一盒，可以装', '盒。'], ['平均装在', '个盒子里，每盒装', '支。']],
};

export function PageExercises({ plan, group, ids, field }: Row) {
  if (plan.whole && plan.task !== 'keys') {
    const { task } = plan;
    const words = task === 'apples' || task === 'circles' || task === 'brushes' ? statements[task][group] : undefined;
    const index = ids.length - 3;
    return <>
      {words && <div className="bk-lesson-statement">{words.flatMap((word, i) => [
        i > 0 && <span key={'gap' + i} className="bk-lesson-gap">（{field(i - 1)}）</span>, <span key={i}>{word}</span>,
      ])}</div>}
      <div className="bk-lesson-equation">
        {field(index)}<span>{words ? '÷' : '×'}</span>{field(index + 1)}<span>=</span>{field(index + 2)}
      </div>
    </>;
  }
  if (plan.task === 'fact' || plan.task === 'products') return <div className="bk-lesson-facts">
    {ids.map((id, i) => <div key={id}><span>{plan.facts[group * ids.length + i].join(' × ')} =</span>{field(i)}</div>)}
  </div>;
  if (plan.task === 'group') {
    const [each, count] = plan.pairs[group];
    return <div className="bk-page-equations">
      <div>{each} × {group === 2 ? field(0) : count - 1} + {each}</div>
      <div>{each} × {group === 1 ? field(0) : count + 1} − {each}</div>
      <div>{each} × {field(ids.length - 1)}</div>
    </div>;
  }
  if (plan.task === 'jump') {
    const [anchor, delta] = plan.jumps[group];
    return <div className="bk-page-numbers"><span>{[2, 1, 0].map(n => anchor - n * delta).join('，')}，</span>
      {ids.map((id, i) => <div key={id}>{field(i)}{i === ids.length - 1 ? '。' : '，'}</div>)}
    </div>;
  }
  if (plan.task === 'missing') return <div className="bk-lesson-facts">
    {ids.map((id, i) => {
      const [a, b] = plan.equations[i].replace('×', ' × ').replace('=', ' = ').split('_');
      return <div key={id}>{a && <span>{a}</span>}{field(i)}{b && <span>{b}</span>}</div>;
    })}
  </div>;
  return null;
}
