/**
 * 长度和身体尺的独立答卷。读尺时留出整把图尺，量纸书上的斜线和图形时另配同尺度的活动尺。
 * 记录自己物品的长度只在原书落笔，不在这里另设有标准答案的空。
 */
import { itemRows } from '../../schema/book-exercise-slots.ts';
import type { LengthLessonPlan } from '../../schema/book-activity.ts';
import { distanceLayouts } from '../../schema/book-distance-tasks.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import { checkInk, readCheck } from '../../schema/book-sharing-tasks.ts';
import { checkOptions, type ChoiceProps } from './book-sharing-choice.tsx';
import { DistanceDrawing } from './book-distance-drawing.tsx';
import { Crossing, Rectangles } from './book-distance-measure.tsx';
import { BodyMatches, HeadLengths } from './book-body-paper.tsx';
import './book-distance-paper.css';

export type DistanceProps = ChoiceProps & {
  plan: LengthLessonPlan; groups: string[][];
  field(g: number, i: number): React.ReactNode;
  illustrate(g: number): React.ReactNode;
};

function Questions({ plan: { task, material }, ids, at, save, edit, select, disabled, pencil, correction, illustrate }: DistanceProps) {
  return <>
    {illustrate(0)}
    {task === 'tilt' && <div>从左往右量，直尺该怎样放？在纸书上试一试。</div>}
    {'questions' in material && material.questions.map(({ ask, options }, i) => {
      const id = ids[i], answer = decodeMatch(at(id), options.length);
      return <div key={id} className="bk-distance-question" role="group" aria-label={ask}
        data-cell={id} data-focus={id === correction}>
        <span>{ask}</span>
        <div className="bk-distance-options">
          {options.map((word, n) => <button key={word} type="button" data-option={n}
            disabled={disabled} aria-pressed={answer === n} onClick={() => {
              edit();
              save(id, pencil.erasing || answer === n ? [] : encodeMatch(n, options.length));
              select(id);
            }}>{word}</button>)}
        </div>
      </div>;
    })}
  </>;
}

function Checks(props: DistanceProps) {
  const { plan: { task, material }, ids, groups, at, edit, select, save, pencil, disabled, correction, illustrate } = props;
  const multiple = checkOptions(props);
  const tick = (id: string, word: string, toggle: () => void) =>
    <button key={id} type="button" className="bk-distance-check" data-cell={id} data-focus={id === correction}
      disabled={disabled} aria-pressed={!!readCheck(at(id))} onClick={toggle}>
      {word}<span aria-hidden="true">{readCheck(at(id)) ? '✓' : ''}</span>
    </button>;
  if (task === 'readings') return <>
    {illustrate(0)}
    <div className="bk-distance-checks">
      {ids.map((id, i) => tick(id, material.rows[i].label, () => multiple.change(i)))}
    </div>
  </>;
  if (task !== 'bench') return null;
  return <div className="bk-distance-checks">
    {groups.map((row, i) => <div key={row[0]} className="bk-distance-item">
      {illustrate(i)}
      {row.map((id, j) => tick(id, '比1米' + material.items[i].options[j], () => {
        const clear = pencil.erasing || readCheck(at(id));
        if (pencil.erasing && !readCheck(at(id))) return;
        edit();
        for (const key of row) save(key, clear ? [] : checkInk(key === id));
        select(id);
      }))}
    </div>)}
  </div>;
}

function Written(props: DistanceProps) {
  const { plan: { task, material: m }, field, illustrate } = props;
  const gap = (i: number, before: string, after: string, group = 0) =>
    <div key={group + '-' + i} className="bk-distance-fill"><span>{before}</span>{field(group, i)}<span>{after}</span></div>;
  const lines = (labels: string[], unit: string) =>
    <div className="bk-distance-row">{labels.map((word, i) => gap(i, word, unit))}</div>;
  switch (task) {
    case 'centimeter': case 'pencil': return <>{illustrate(0)}{gap(0, m.item.name + '长', '厘米。')}</>;
    case 'meter': return <>
      {illustrate(0)}
      {gap(0, '每' + m.step + '厘米数一段，1米里有', '段。')}
      {gap(1, '1米＝', '厘米')}
    </>;
    case 'footprints': return <>
      {illustrate(0)}
      <div className="bk-distance-row">{gap(0, '木棍有', '个脚长。')}{gap(1, '课桌高有', '根铅笔长。')}</div>
    </>;
    case 'longest': return <>{illustrate(0)}{gap(0, '第', '号铅笔最长。')}</>;
    case 'compare': return <div className="bk-distance-compare">
      {itemRows(props.plan).flat().map(({ group, column, item }) => {
        const [a, u, b, v] = m.pairs[item];
        return gap(column, a + u, b + v, group);
      })}
    </div>;
    case 'crayon': return <>{illustrate(0)}{lines(m.items.map(o => o.name + '长'), '厘米')}</>;
    case 'cut': return <>
      {gap(0, '1米＝', '厘米')}
      {gap(1, '每段' + m.step + '厘米，剪去' + m.removed + '厘米是', '段。')}
      {gap(2, '还剩', '厘米。')}
    </>;
    case 'sides': case 'count': return <>{illustrate(0)}{lines(['左图', '中图', '右图'], '条')}</>;
    case 'units': case 'objects': case 'chooseUnit':
      return <>{itemRows(props.plan).flat().map(({ group, column, item }) => gap(column, m.examples[item].label, '。', group))}</>;
    case 'blocks': return <>{illustrate(0)}{lines(m.names.map(s => s + '有'), '条线段。')}</>;
    case 'crossing': return <><Crossing m={m}/>{gap(0, m.labels[0] + '要爬', '厘米才能吃到' + m.foods[0] + '。')}
      <div>你还能提出什么数学问题？试着说一说、解一解。</div></>;
    case 'recall': return <>{gap(0, '1米＝', '厘米')}{illustrate(0)}{gap(1, m.item.name + '长', '厘米。')}</>;
    case 'strips': return <>{illustrate(0)}{lines(m.items.map((o, j) => (j ? '右边' : '左边') + o.name + '长'), '厘米')}</>;
    case 'clip': return <><div>把图中标出的1厘米当作一段，估一估。</div>
      {illustrate(0)}{lines(m.items.map(o => o.name + '约'), '厘米')}</>;
    case 'rectangle': return <Rectangles field={field} m={m}/>;
    case 'heads': return <HeadLengths field={field} ids={props.ids} heights={m.heights}/>;
    case 'half': return <>
      <div>一根{m.object}，先用去一半，再用去剩下的一半，最后剩下{m.left}米。</div>
      {gap(0, '第一次用完后还剩', '米。')}
      {gap(1, '这根' + m.object + '原来长', '米。')}
    </>;
  }
}

export function DistancePaper(props: DistanceProps) {
  switch (distanceLayouts[props.plan.task].mode) {
    case 'select': return <Questions {...props}/>;
    case 'check': return <Checks {...props}/>;
    case 'match': return props.plan.task === 'fit' && <BodyMatches key={String(props.pencil.erasing)} {...props} m={props.plan.material}/>;
    case 'tick': case 'line': case 'join': return <DistanceDrawing {...props}/>;
    case 'digits': case 'unit': case 'sign': return <Written {...props}/>;
    case 'observe': return null;
  }
}
